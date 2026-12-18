package db

import (
	"context"
	"database/sql"
	_ "embed"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"runtime"

	_ "modernc.org/sqlite"
)

//go:embed migrations.sql
var migrationsSQL string

// Store wraps separate read and write SQLite connection pools tuned for WAL concurrency.
type Store struct {
	WriteDB *sql.DB
	ReadDB  *sql.DB
}

// Open initializes the SQLite database file, configures WAL pragmas on both pools,
// and applies embedded schema migrations idempotently.
func Open(ctx context.Context, dbPath string) (*Store, error) {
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

	if _, err := writeDB.ExecContext(ctx, migrationsSQL); err != nil {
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

	return &Store{
		WriteDB: writeDB,
		ReadDB:  readDB,
	}, nil
}

// Close shuts down both read and write SQLite connection pools.
func (s *Store) Close() error {
	var firstErr error
	if s.ReadDB != nil {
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

func ensureSchemaUpgrades(ctx context.Context, db *sql.DB) error {
	rows, err := db.QueryContext(ctx, `PRAGMA table_info(contact_inquiries)`)
	if err != nil {
		return fmt.Errorf("inspect contact_inquiries columns: %w", err)
	}
	defer rows.Close()

	hasWhatsapp := false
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
			return fmt.Errorf("scan table_info: %w", err)
		}
		if name == "whatsapp" {
			hasWhatsapp = true
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}

	if !hasWhatsapp {
		if _, err := db.ExecContext(ctx, `ALTER TABLE contact_inquiries ADD COLUMN whatsapp TEXT NOT NULL DEFAULT ''`); err != nil {
			return fmt.Errorf("add whatsapp column to contact_inquiries: %w", err)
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
