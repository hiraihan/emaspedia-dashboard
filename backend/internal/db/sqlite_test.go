package db

import (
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
}
