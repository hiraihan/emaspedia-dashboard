package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"emaspedia-backend/internal/cache"
	"emaspedia-backend/internal/config"
	"emaspedia-backend/internal/db"
	"emaspedia-backend/internal/handler"
	"emaspedia-backend/internal/repository"
	"emaspedia-backend/internal/seed"
	"emaspedia-backend/internal/service"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	cfg := config.Load()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	store, err := db.OpenWithTurso(ctx, cfg.DBPath, cfg.TursoDatabaseURL, cfg.TursoAuthToken)
	if err != nil {
		logger.Error("failed to initialize database", "error", err)
		os.Exit(1)
	}
	defer func() {
		if err := store.Close(); err != nil {
			logger.Error("error closing database", "error", err)
		}
	}()

	if err := seed.SeedIfEmpty(ctx, store.WriteDB); err != nil {
		logger.Error("failed to run initial seed", "error", err)
		os.Exit(1)
	}
	if err := seed.SeedAdminUsersIfEmpty(ctx, store.WriteDB, cfg.DefaultAdminPassword); err != nil {
		logger.Error("failed to seed admin users", "error", err)
		os.Exit(1)
	}

	memCache := cache.NewStore()
	if cfg.DisableInMemoryCache {
		memCache = cache.NewBypassStore()
	}
	repo := repository.NewRepository(store.ReadDB, store.WriteDB)
	svc := service.NewDashboardService(repo, store.WriteDB, memCache)
	svc.SetStorageMode(store.StorageMode())
	svc.ConfigureStatelessAuth(cfg.SessionSecret, cfg.StatelessAuthFallback)
	router := handler.NewRouter(svc, cfg.AssetsDir, cfg.CORSOrigins, cfg.CookieSecure, logger)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		logger.Info("emaspedia api server listening",
			"port", cfg.Port,
			"storage_mode", store.StorageMode(),
			"db_path", cfg.DBPath,
			"assets_dir", cfg.AssetsDir,
		)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("http server error", "error", err)
			stop()
		}
	}()

	<-ctx.Done()
	logger.Info("shutting down api server")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("graceful shutdown failed", "error", err)
	}
}
