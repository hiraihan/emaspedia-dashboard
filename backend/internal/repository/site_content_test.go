package repository_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"path/filepath"
	"strings"
	"testing"

	"emaspedia-backend/internal/db"
	"emaspedia-backend/internal/repository"
	"emaspedia-backend/internal/seed"
)

func setupTestRepo(t *testing.T) (*repository.Repository, *db.Store) {
	t.Helper()
	ctx := context.Background()
	store, err := db.Open(ctx, filepath.Join(t.TempDir(), "repo.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	t.Cleanup(func() { _ = store.Close() })

	if err := seed.SeedIfEmpty(ctx, store.WriteDB); err != nil {
		t.Fatalf("seed db: %v", err)
	}
	return repository.NewRepository(store.ReadDB, store.WriteDB), store
}

func TestSiteCustomizationFallbackOnCorruptOrEmptyDBValue(t *testing.T) {
	ctx := context.Background()
	repo, store := setupTestRepo(t)

	badValues := []any{
		"",
		"   ",
		"null",
		"[]",
		"123",
		`"plain-string"`,
		"{corrupt",
		"{} {}",
		nil,
	}

	for _, val := range badValues {
		if val == nil {
			// Skip NULL if column is NOT NULL; verify empty/invalid strings below.
			continue
		}
		if _, err := store.WriteDB.ExecContext(ctx, `UPDATE site_settings SET customization_json = ? WHERE id = 1`, val); err != nil {
			t.Fatalf("update customization_json=%v: %v", val, err)
		}
		got, err := repo.GetSiteCustomization(ctx)
		if err != nil {
			t.Fatalf("GetSiteCustomization(%v) returned error: %v", val, err)
		}
		if string(got) != "{}" {
			t.Fatalf("GetSiteCustomization(%v) = %q, want {}", val, string(got))
		}
	}
}

func TestSiteCustomizationValidationAndSizeBoundary(t *testing.T) {
	ctx := context.Background()
	repo, _ := setupTestRepo(t)

	invalidPayloads := []struct {
		name string
		raw  string
	}{
		{"empty", ""},
		{"whitespace", "   "},
		{"malformed", "{bad"},
		{"trailing_garbage", `{"a":1} {"b":2}`},
		{"null", "null"},
		{"array", `[1,2,3]`},
		{"string", `"hello"`},
		{"number", "42"},
		{"bool", "true"},
		{"js_direct", `{"url":"javascript:alert(1)"}`},
		{"js_mixed_whitespace", `{"nested":{"href":" \t\nJaVaScRiPt:void(0)"}}`},
		{"js_control_char", "{\"href\":\"\\u0000javascript:alert(1)\"}"},
		{"vbs_array", `{"items":[{"href":"  VbScRiPt:msgbox(1)"}]}`},
		{"data_html_direct", `{"ogImage":"data:text/html,<script>alert(1)</script>"}`},
		{"data_html_upper_base64", `{"a":[["  DATA:TEXT/HTML;base64,PHNjcmlwdD4="]]}`},
		{"duplicate_shadowed_unsafe", `{"href":"javascript:alert(1)","href":"https://emaspedia.id"}`},
	}

	for _, tc := range invalidPayloads {
		t.Run(tc.name, func(t *testing.T) {
			_, err := repo.SaveSiteCustomization(ctx, json.RawMessage(tc.raw))
			if !errors.Is(err, repository.ErrInvalidInput) {
				t.Fatalf("expected ErrInvalidInput for %s, got %v", tc.name, err)
			}
		})
	}

	// Exact 512 KiB boundary passes; 512 KiB + 1 byte fails.
	prefix := `{"pad":"`
	suffix := `"}`
	exactLen := repository.MaxSiteCustomizationBytes - len(prefix) - len(suffix)
	exactPayload := prefix + strings.Repeat("a", exactLen) + suffix
	if len(exactPayload) != repository.MaxSiteCustomizationBytes {
		t.Fatalf("expected exact payload len %d, got %d", repository.MaxSiteCustomizationBytes, len(exactPayload))
	}
	saved, err := repo.SaveSiteCustomization(ctx, json.RawMessage(exactPayload))
	if err != nil {
		t.Fatalf("expected exact 512 KiB payload to succeed, got %v", err)
	}
	if len(saved) != repository.MaxSiteCustomizationBytes {
		t.Fatalf("expected saved len %d, got %d", repository.MaxSiteCustomizationBytes, len(saved))
	}

	overPayload := prefix + strings.Repeat("a", exactLen+1) + suffix
	if _, err := repo.SaveSiteCustomization(ctx, json.RawMessage(overPayload)); !errors.Is(err, repository.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for 512 KiB + 1 byte payload, got %v", err)
	}

	// Safe strings (data:image, mid-string mentions, safe URLs with query params, keys) must pass.
	safePayload := `{
		"appearance": {"logoUrl": "data:image/png;base64,iVBORw0KGgo=", "defaultTheme": "sakura"},
		"seo": {"metaDescription": "Pelajari tentang javascript: tips & trik"},
		"links": ["https://emaspedia.id/go?next=javascript:ok", "/kontak"],
		"javascript:key": "safe-value"
	}`
	savedSafe, err := repo.SaveSiteCustomization(ctx, json.RawMessage(safePayload))
	if err != nil {
		t.Fatalf("expected safe payload to pass, got %v", err)
	}
	if !bytes.Contains(savedSafe, []byte(`"defaultTheme":"sakura"`)) {
		t.Fatalf("unexpected saved payload: %s", string(savedSafe))
	}

	// Saving SiteSettings must NOT overwrite customization_json.
	settings, err := repo.GetSiteSettings(ctx)
	if err != nil {
		t.Fatalf("GetSiteSettings: %v", err)
	}
	settings.Tagline = "Updated Tagline"
	if _, err := repo.SaveSiteSettings(ctx, settings); err != nil {
		t.Fatalf("SaveSiteSettings: %v", err)
	}
	after, err := repo.GetSiteCustomization(ctx)
	if err != nil {
		t.Fatalf("GetSiteCustomization after SaveSiteSettings: %v", err)
	}
	if !bytes.Contains(after, []byte(`"defaultTheme":"sakura"`)) {
		t.Fatalf("expected customization preserved after SaveSiteSettings, got %s", string(after))
	}
}
