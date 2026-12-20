package db

import (
	"context"
	"database/sql"
	"path/filepath"
	"strings"
	"testing"

	"github.com/tursodatabase/libsql-client-go/sqliteparserutils"
)

func TestPrepareTursoConnectorFormats(t *testing.T) {
	cases := []struct {
		name  string
		url   string
		token string
	}{
		{
			name:  "plain libsql url and token",
			url:   "libsql://emaspedia-test.turso.io",
			token: "eyJhbGciOiJFZERTQSJ9.test.sig",
		},
		{
			name:  "quoted url and token with whitespace",
			url:   `  "libsql://emaspedia-test.turso.io"  `,
			token: ` 'eyJhbGciOiJFZERTQSJ9.test.sig' `,
		},
		{
			name:  "url with query auth_token and empty separate token",
			url:   "libsql://emaspedia-test.turso.io?auth_token=inline-token-123",
			token: "",
		},
		{
			name:  "hostname without scheme",
			url:   "emaspedia-test.turso.io",
			token: "token-xyz",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			conn, err := prepareTursoConnector(tc.url, tc.token)
			if err != nil {
				t.Fatalf("prepareTursoConnector(%q) unexpected error: %v", tc.url, err)
			}
			if conn == nil {
				t.Fatal("expected non-nil driver.Connector")
			}
		})
	}

	if _, err := prepareTursoConnector("   ", "token"); err == nil {
		t.Fatal("expected error for empty Turso URL")
	}
}

func TestMigrationsSQLSplitsCleanlyForLibSQL(t *testing.T) {
	stmts, _ := sqliteparserutils.SplitStatement(migrationsSQL)
	if len(stmts) < 20 {
		t.Fatalf("expected at least 20 migration statements, got %d", len(stmts))
	}
	hasAnalytics := false
	for _, s := range stmts {
		if strings.Contains(s, "analytics_events") {
			hasAnalytics = true
			break
		}
	}
	if !hasAnalytics {
		t.Fatal("expected analytics_events statement in migrationsSQL")
	}
	hasCustomizationCol := false
	for _, s := range stmts {
		if strings.Contains(s, "site_settings") && strings.Contains(s, "customization_json") {
			hasCustomizationCol = true
			break
		}
	}
	if !hasCustomizationCol {
		t.Fatal("expected customization_json column on site_settings in migrationsSQL")
	}
}

func TestSiteSettingsCustomizationMigrationPreservesExistingRow(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "legacy_site_settings.db")

	legacyDB, err := sql.Open("sqlite", dbPath)
	if err != nil {
		t.Fatalf("open legacy sqlite: %v", err)
	}
	_, err = legacyDB.ExecContext(ctx, `
		CREATE TABLE site_settings (
			id INTEGER PRIMARY KEY CHECK (id = 1),
			brand_name TEXT NOT NULL,
			tagline TEXT NOT NULL,
			established TEXT NOT NULL,
			description TEXT NOT NULL,
			address TEXT NOT NULL,
			phone_display TEXT NOT NULL,
			phone_href TEXT NOT NULL,
			whatsapp_display TEXT NOT NULL,
			whatsapp_href TEXT NOT NULL,
			email TEXT NOT NULL,
			operational_hours TEXT NOT NULL,
			showroom_hours TEXT NOT NULL,
			maps_url TEXT NOT NULL,
			instagram_url TEXT NOT NULL,
			tiktok_url TEXT NOT NULL,
			facebook_url TEXT NOT NULL,
			updated_at TEXT NOT NULL
		);
		INSERT INTO site_settings (
			id, brand_name, tagline, established, description,
			address, phone_display, phone_href, whatsapp_display, whatsapp_href,
			email, operational_hours, showroom_hours, maps_url,
			instagram_url, tiktok_url, facebook_url, updated_at
		) VALUES (
			1, 'Emaspedia Legacy', 'Tagline Lama', '2020', 'Deskripsi Lama',
			'Jl. Legacy No. 1', '0811-0000-0000', '+6281100000000', '0811-0000-0000', '6281100000000',
			'legacy@emaspedia.id', 'Senin - Jumat', 'Sabtu', 'https://maps.example.com',
			'https://ig.example.com', 'https://tt.example.com', 'https://fb.example.com', '01 Des 2026, 08.00'
		);
	`)
	if err != nil {
		t.Fatalf("seed legacy site_settings: %v", err)
	}
	_ = legacyDB.Close()

	store, err := Open(ctx, dbPath)
	if err != nil {
		t.Fatalf("Open on legacy DB failed: %v", err)
	}
	defer store.Close()

	var brandName, email, customJSON string
	if err := store.ReadDB.QueryRowContext(ctx,
		`SELECT brand_name, email, customization_json FROM site_settings WHERE id = 1`,
	).Scan(&brandName, &email, &customJSON); err != nil {
		t.Fatalf("query upgraded site_settings: %v", err)
	}
	if brandName != "Emaspedia Legacy" || email != "legacy@emaspedia.id" {
		t.Fatalf("existing row not preserved: brand=%q email=%q", brandName, email)
	}
	if customJSON != "{}" {
		t.Fatalf("expected default customization_json '{}', got %q", customJSON)
	}

	// Re-running ensureSchemaUpgrades must be idempotent.
	if err := ensureSchemaUpgrades(ctx, store.WriteDB); err != nil {
		t.Fatalf("second ensureSchemaUpgrades call failed: %v", err)
	}
}

func TestInitTursoSchemaUpgradesExistingDatabaseWithAnalyticsTable(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "existing_turso_sim.db")

	rawDB, err := sql.Open("sqlite", dbPath)
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	defer rawDB.Close()
	rawDB.SetMaxOpenConns(1)

	// Simulate an existing production Turso DB: analytics_events ALREADY exists,
	// while site_settings lacks customization_json and contact_inquiries lacks whatsapp.
	_, err = rawDB.ExecContext(ctx, `
		CREATE TABLE analytics_events (
			id TEXT PRIMARY KEY,
			event_type TEXT NOT NULL,
			visitor_id TEXT NOT NULL,
			created_at INTEGER NOT NULL
		);
		CREATE TABLE contact_inquiries (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			email TEXT NOT NULL DEFAULT '',
			subject TEXT NOT NULL,
			message TEXT NOT NULL,
			status TEXT NOT NULL DEFAULT 'baru',
			admin_note TEXT NOT NULL DEFAULT '',
			created_at_label TEXT NOT NULL,
			created_at INTEGER NOT NULL
		);
		INSERT INTO contact_inquiries (id, name, email, subject, message, status, admin_note, created_at_label, created_at)
		VALUES ('inq-turso-1', 'Budi', 'budi@example.com', 'Halo', 'Pesan lama turso', 'baru', '', '01 Des 2026', 100);
		CREATE TABLE site_settings (
			id INTEGER PRIMARY KEY CHECK (id = 1),
			brand_name TEXT NOT NULL,
			tagline TEXT NOT NULL,
			established TEXT NOT NULL,
			description TEXT NOT NULL,
			address TEXT NOT NULL,
			phone_display TEXT NOT NULL,
			phone_href TEXT NOT NULL,
			whatsapp_display TEXT NOT NULL,
			whatsapp_href TEXT NOT NULL,
			email TEXT NOT NULL,
			operational_hours TEXT NOT NULL,
			showroom_hours TEXT NOT NULL,
			maps_url TEXT NOT NULL,
			instagram_url TEXT NOT NULL,
			tiktok_url TEXT NOT NULL,
			facebook_url TEXT NOT NULL,
			updated_at TEXT NOT NULL
		);
		INSERT INTO site_settings (
			id, brand_name, tagline, established, description,
			address, phone_display, phone_href, whatsapp_display, whatsapp_href,
			email, operational_hours, showroom_hours, maps_url,
			instagram_url, tiktok_url, facebook_url, updated_at
		) VALUES (
			1, 'Emaspedia Turso', 'Tagline Turso', '2020', 'Desc',
			'Seturan', '0895', '+62895', '0895', '62895',
			'halo@emaspedia.id', '09-19', '09-18', '', '', '', '', '10 Des 2026'
		);
	`)
	if err != nil {
		t.Fatalf("setup simulated existing turso db: %v", err)
	}

	if err := initTursoSchema(ctx, rawDB); err != nil {
		t.Fatalf("initTursoSchema on existing db failed: %v", err)
	}

	var brandName, customJSON string
	if err := rawDB.QueryRowContext(ctx, `SELECT brand_name, customization_json FROM site_settings WHERE id = 1`).Scan(&brandName, &customJSON); err != nil {
		t.Fatalf("query upgraded site_settings on turso sim: %v", err)
	}
	if brandName != "Emaspedia Turso" || customJSON != "{}" {
		t.Fatalf("unexpected upgraded site_settings: brand=%q custom=%q", brandName, customJSON)
	}

	var inqName, inqWa string
	if err := rawDB.QueryRowContext(ctx, `SELECT name, whatsapp FROM contact_inquiries WHERE id = 'inq-turso-1'`).Scan(&inqName, &inqWa); err != nil {
		t.Fatalf("query upgraded contact_inquiries on turso sim: %v", err)
	}
	if inqName != "Budi" || inqWa != "" {
		t.Fatalf("unexpected upgraded contact_inquiries: name=%q wa=%q", inqName, inqWa)
	}

	// Idempotent on subsequent cold starts.
	if err := initTursoSchema(ctx, rawDB); err != nil {
		t.Fatalf("second initTursoSchema failed: %v", err)
	}
}

func TestInitTursoSchemaFreshDatabase(t *testing.T) {
	ctx := context.Background()
	rawDB, err := sql.Open("sqlite", filepath.Join(t.TempDir(), "fresh_turso_sim.db"))
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	defer rawDB.Close()
	rawDB.SetMaxOpenConns(1)

	if err := initTursoSchema(ctx, rawDB); err != nil {
		t.Fatalf("initTursoSchema on fresh db failed: %v", err)
	}

	var hasAnalytics int
	if err := rawDB.QueryRowContext(ctx, `SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='analytics_events'`).Scan(&hasAnalytics); err != nil || hasAnalytics != 1 {
		t.Fatalf("expected analytics_events table on fresh turso db, got count=%d err=%v", hasAnalytics, err)
	}

	rows, err := rawDB.QueryContext(ctx, `PRAGMA table_info(site_settings)`)
	if err != nil {
		t.Fatalf("PRAGMA table_info(site_settings): %v", err)
	}
	defer rows.Close()
	found := false
	for rows.Next() {
		var cid, notNull, pk int
		var name, colType string
		var dflt sql.NullString
		if err := rows.Scan(&cid, &name, &colType, &notNull, &dflt, &pk); err != nil {
			t.Fatalf("scan: %v", err)
		}
		if name == "customization_json" {
			found = true
		}
	}
	if !found {
		t.Fatal("expected customization_json column on fresh turso site_settings")
	}
}
