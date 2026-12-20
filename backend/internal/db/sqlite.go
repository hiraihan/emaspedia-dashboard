package db

import (
	"context"
	"database/sql"
	"database/sql/driver"
	_ "embed"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/tursodatabase/libsql-client-go/libsql"
	_ "modernc.org/sqlite"
)

//go:embed migrations.sql
var migrationsSQL string

// Store wraps separate read and write SQLite connection pools tuned for WAL concurrency,
// or a shared remote Turso (libSQL) pool.
type Store struct {
	WriteDB     *sql.DB
	ReadDB      *sql.DB
	sharedPool  bool
	storageMode string
}

// StorageMode returns the active database backend mode (e.g. "turso", "sqlite-local", "sqlite-ephemeral").
func (s *Store) StorageMode() string {
	if s == nil || s.storageMode == "" {
		return "sqlite-local"
	}
	return s.storageMode
}

// Open initializes a local SQLite database file, configures WAL pragmas on both pools,
// and applies embedded schema migrations idempotently.
func Open(ctx context.Context, dbPath string) (*Store, error) {
	return OpenWithTurso(ctx, dbPath, "", "")
}

// OpenWithTurso connects to remote Turso (libSQL) when tursoURL is non-empty,
// otherwise falls back to local SQLite at dbPath.
func OpenWithTurso(ctx context.Context, dbPath, tursoURL, tursoToken string) (*Store, error) {
	if cleanEnvValue(tursoURL) != "" {
		connector, err := prepareTursoConnector(tursoURL, tursoToken)
		if err != nil {
			return nil, fmt.Errorf("invalid turso configuration: %w", err)
		}
		remoteDB := sql.OpenDB(connector)
		remoteDB.SetMaxOpenConns(10)
		remoteDB.SetMaxIdleConns(0)
		remoteDB.SetConnMaxLifetime(time.Minute)

		if err := remoteDB.PingContext(ctx); err != nil {
			_ = remoteDB.Close()
			return nil, fmt.Errorf("ping turso db: %w", err)
		}

		if err := initTursoSchema(ctx, remoteDB); err != nil {
			_ = remoteDB.Close()
			return nil, err
		}

		return &Store{
			WriteDB:     remoteDB,
			ReadDB:      remoteDB,
			sharedPool:  true,
			storageMode: "turso",
		}, nil
	}

	if dbPath == "" {
		return nil, fmt.Errorf("dbPath must not be empty")
	}

	if dbPath != ":memory:" {
		dir := filepath.Dir(dbPath)
		if dir != "" && dir != "." {
			if err := os.MkdirAll(dir, 0o755); err != nil {
				return nil, fmt.Errorf("create db directory %q: %w", dir, err)
			}
		}
	}

	writeDSN := buildDSN(dbPath, false)
	writeDB, err := sql.Open("sqlite", writeDSN)
	if err != nil {
		return nil, fmt.Errorf("open write db: %w", err)
	}
	writeDB.SetMaxOpenConns(1)
	writeDB.SetMaxIdleConns(1)

	if err := writeDB.PingContext(ctx); err != nil {
		_ = writeDB.Close()
		return nil, fmt.Errorf("ping write db: %w", err)
	}

	if err := execMigrations(ctx, writeDB, migrationsSQL); err != nil {
		_ = writeDB.Close()
		return nil, fmt.Errorf("apply migrations: %w", err)
	}

	if err := ensureSchemaUpgrades(ctx, writeDB); err != nil {
		_ = writeDB.Close()
		return nil, fmt.Errorf("upgrade schema: %w", err)
	}

	readDSN := buildDSN(dbPath, true)
	readDB, err := sql.Open("sqlite", readDSN)
	if err != nil {
		_ = writeDB.Close()
		return nil, fmt.Errorf("open read db: %w", err)
	}

	maxRead := runtime.NumCPU() * 2
	if maxRead < 4 {
		maxRead = 4
	}
	readDB.SetMaxOpenConns(maxRead)
	readDB.SetMaxIdleConns(maxRead / 2)

	if err := readDB.PingContext(ctx); err != nil {
		_ = readDB.Close()
		_ = writeDB.Close()
		return nil, fmt.Errorf("ping read db: %w", err)
	}

	mode := "sqlite-local"
	if strings.HasPrefix(dbPath, "/tmp/") {
		mode = "sqlite-ephemeral"
	}

	return &Store{
		WriteDB:     writeDB,
		ReadDB:      readDB,
		storageMode: mode,
	}, nil
}

// Close shuts down read and write database connection pools.
func (s *Store) Close() error {
	var firstErr error
	if !s.sharedPool && s.ReadDB != nil {
		if err := s.ReadDB.Close(); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	if s.WriteDB != nil {
		if err := s.WriteDB.Close(); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	return firstErr
}

func execMigrations(ctx context.Context, db *sql.DB, rawSQL string) error {
	for _, chunk := range strings.Split(rawSQL, ";") {
		stmt := strings.TrimSpace(chunk)
		if stmt == "" {
			continue
		}
		if _, err := db.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("exec %q: %w", stmt, err)
		}
	}
	return nil
}

func cleanEnvValue(raw string) string {
	v := strings.TrimSpace(raw)
	if len(v) >= 2 {
		if (v[0] == '"' && v[len(v)-1] == '"') || (v[0] == '\'' && v[len(v)-1] == '\'') {
			v = strings.TrimSpace(v[1 : len(v)-1])
		}
	}
	return v
}

func prepareTursoConnector(rawURL, rawToken string) (driver.Connector, error) {
	cleanURL := cleanEnvValue(rawURL)
	if cleanURL == "" {
		return nil, fmt.Errorf("turso database url is empty")
	}
	if !strings.Contains(cleanURL, "://") {
		cleanURL = "libsql://" + cleanURL
	}

	u, err := url.Parse(cleanURL)
	if err != nil {
		return nil, err
	}

	token := cleanEnvValue(rawToken)
	if token == "" {
		q := u.Query()
		for _, key := range []string{"authToken", "auth_token", "jwt"} {
			if val := cleanEnvValue(q.Get(key)); val != "" {
				token = val
				break
			}
		}
	}
	u.RawQuery = ""

	var opts []libsql.Option
	if token != "" {
		opts = append(opts, libsql.WithAuthToken(token))
	}
	return libsql.NewConnector(u.String(), opts...)
}

func initTursoSchema(ctx context.Context, remoteDB *sql.DB) error {
	var hasAnalytics int
	if err := remoteDB.QueryRowContext(
		ctx,
		`SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'analytics_events'`,
	).Scan(&hasAnalytics); err != nil {
		return fmt.Errorf("check turso schema: %w", err)
	}

	if hasAnalytics == 0 {
		if _, err := remoteDB.ExecContext(ctx, migrationsSQL); err != nil {
			if fallbackErr := execMigrations(ctx, remoteDB, migrationsSQL); fallbackErr != nil {
				return fmt.Errorf("apply turso migrations: %w", fallbackErr)
			}
		}
	}

	if err := ensureSchemaUpgrades(ctx, remoteDB); err != nil {
		return fmt.Errorf("upgrade turso schema: %w", err)
	}
	return nil
}

func ensureSchemaUpgrades(ctx context.Context, db *sql.DB) error {
	if err := ensureColumn(
		ctx,
		db,
		"contact_inquiries",
		"whatsapp",
		`ALTER TABLE contact_inquiries ADD COLUMN whatsapp TEXT NOT NULL DEFAULT ''`,
	); err != nil {
		return err
	}
	if err := ensureColumn(
		ctx,
		db,
		"site_settings",
		"customization_json",
		`ALTER TABLE site_settings ADD COLUMN customization_json TEXT NOT NULL DEFAULT '{}'`,
	); err != nil {
		return err
	}
	return nil
}

func ensureColumn(ctx context.Context, db *sql.DB, tableName, columnName, alterSQL string) error {
	rows, err := db.QueryContext(ctx, fmt.Sprintf(`PRAGMA table_info(%s)`, tableName))
	if err != nil {
		return fmt.Errorf("inspect %s columns: %w", tableName, err)
	}
	defer rows.Close()

	colCount := 0
	hasCol := false
	for rows.Next() {
		var (
			cid        int
			name       string
			colType    string
			notNull    int
			defaultVal sql.NullString
			pk         int
		)
		if err := rows.Scan(&cid, &name, &colType, &notNull, &defaultVal, &pk); err != nil {
			return fmt.Errorf("scan table_info(%s): %w", tableName, err)
		}
		colCount++
		if name == columnName {
			hasCol = true
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	_ = rows.Close()

	if colCount > 0 && !hasCol {
		if _, err := db.ExecContext(ctx, alterSQL); err != nil {
			return fmt.Errorf("add %s column to %s: %w", columnName, tableName, err)
		}
	}
	return nil
}

func buildDSN(dbPath string, readOnly bool) string {
	params := url.Values{}
	params.Add("_pragma", "journal_mode(WAL)")
	params.Add("_pragma", "synchronous(NORMAL)")
	params.Add("_pragma", "busy_timeout(5000)")
	params.Add("_pragma", "foreign_keys(ON)")
	params.Add("_pragma", "cache_size(-64000)")
	params.Add("_pragma", "temp_store(MEMORY)")
	params.Add("_pragma", "mmap_size(268435456)")
	if readOnly {
		params.Add("_pragma", "query_only(ON)")
	}
	return fmt.Sprintf("file:%s?%s", dbPath, params.Encode())
}
