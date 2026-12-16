package config

import (
	"os"
	"strings"
)

// Config holds runtime configuration for the Emaspedia API server.
type Config struct {
	Port                 string
	DBPath               string
	AssetsDir            string
	CORSOrigins          []string
	DefaultAdminPassword string
	CookieSecure         bool
}

// Load reads server configuration from environment variables with sensible defaults.
func Load() Config {
	port := getEnv("PORT", "8080")
	dbPath := getEnv("DB_PATH", "./data/emaspedia.db")
	assetsDir := getEnv("ASSETS_DIR", "./assets")
	rawOrigins := getEnv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173")
	defaultAdminPassword := getEnv("DEFAULT_ADMIN_PASSWORD", "Admin123!")
	cookieSecure := parseBool(os.Getenv("COOKIE_SECURE"))

	var origins []string
	for _, part := range strings.Split(rawOrigins, ",") {
		trimmed := strings.TrimSpace(part)
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	return Config{
		Port:                 port,
		DBPath:               dbPath,
		AssetsDir:            assetsDir,
		CORSOrigins:          origins,
		DefaultAdminPassword: defaultAdminPassword,
		CookieSecure:         cookieSecure,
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
