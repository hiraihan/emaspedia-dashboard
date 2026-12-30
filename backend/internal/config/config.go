package config

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"strings"
)

// Config holds runtime configuration for the Emaspedia API server.
type Config struct {
	Port                  string
	DBPath                string
	TursoDatabaseURL      string
	TursoAuthToken        string
	AssetsDir             string
	CORSOrigins           []string
	DefaultAdminPassword  string
	CookieSecure          bool
	SessionSecret         string
	StatelessAuthFallback bool
	IsServerless          bool
	DisableInMemoryCache  bool
}

// Load reads server configuration from environment variables with sensible defaults.
func Load() Config {
	isServerless := os.Getenv("VERCEL") != "" || os.Getenv("VERCEL_ENV") != "" || os.Getenv("AWS_LAMBDA_FUNCTION_NAME") != ""

	defaultDBPath := "./data/emaspedia.db"
	if isServerless {
		defaultDBPath = "/tmp/emaspedia.db"
	}

	port := getEnv("PORT", "8080")
	dbPath := getEnv("DB_PATH", defaultDBPath)
	tursoURL := getEnv("TURSO_DATABASE_URL", "")
	if tursoURL == "" {
		if dbURL := getEnv("DATABASE_URL", ""); strings.HasPrefix(dbURL, "libsql://") || strings.HasPrefix(dbURL, "https://") || strings.HasPrefix(dbURL, "http://") {
			tursoURL = dbURL
		}
	}
	tursoToken := getEnv("TURSO_AUTH_TOKEN", "")

	assetsDir := getEnv("ASSETS_DIR", "./assets")
	rawOrigins := getEnv("CORS_ORIGINS", "https://hiraihan.github.io,https://emaspedia.vercel.app,https://emaspedia-dashboard.vercel.app,http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173")
	defaultAdminPassword := getEnv("DEFAULT_ADMIN_PASSWORD", "Admin123!")

	cookieSecure := isServerless
	if rawCookieSecure := strings.TrimSpace(os.Getenv("COOKIE_SECURE")); rawCookieSecure != "" {
		cookieSecure = parseBool(rawCookieSecure)
	}

	sessionSecret := getEnv("SESSION_SECRET", "")
	if sessionSecret == "" {
		sum := sha256.Sum256([]byte("emaspedia-session-v1:" + defaultAdminPassword))
		sessionSecret = hex.EncodeToString(sum[:])
	}

	statelessAuthFallback := isServerless
	if rawFallback := strings.TrimSpace(os.Getenv("STATELESS_AUTH_FALLBACK")); rawFallback != "" {
		statelessAuthFallback = parseBool(rawFallback)
	}

	disableCache := isServerless || tursoURL != ""
	if rawDisableCache := strings.TrimSpace(os.Getenv("DISABLE_MEMORY_CACHE")); rawDisableCache != "" {
		disableCache = parseBool(rawDisableCache)
	}

	var origins []string
	for _, part := range strings.Split(rawOrigins, ",") {
		trimmed := strings.TrimSpace(part)
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	return Config{
		Port:                  port,
		DBPath:                dbPath,
		TursoDatabaseURL:      tursoURL,
		TursoAuthToken:        tursoToken,
		AssetsDir:             assetsDir,
		CORSOrigins:           origins,
		DefaultAdminPassword:  defaultAdminPassword,
		CookieSecure:          cookieSecure,
		SessionSecret:         sessionSecret,
		StatelessAuthFallback: statelessAuthFallback,
		IsServerless:          isServerless,
		DisableInMemoryCache:  disableCache,
	}
}

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func parseBool(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "1", "true", "yes":
		return true
	default:
		return false
	}
}
