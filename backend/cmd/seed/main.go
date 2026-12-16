package main

import (
	"context"
	"flag"
	"log"

	"emaspedia-backend/internal/config"
	"emaspedia-backend/internal/db"
	"emaspedia-backend/internal/seed"
)

func main() {
	reset := flag.Bool("reset", false, "wipe existing data and re-insert initial seed")
	flag.Parse()

	cfg := config.Load()
	ctx := context.Background()

	store, err := db.Open(ctx, cfg.DBPath)
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	defer store.Close()

	if *reset {
		if err := seed.ResetAndSeed(ctx, store.WriteDB); err != nil {
			log.Fatalf("reset and seed: %v", err)
		}
		if err := seed.SeedAdminUsersIfEmpty(ctx, store.WriteDB, cfg.DefaultAdminPassword); err != nil {
			log.Fatalf("seed admin users: %v", err)
		}
		log.Printf("database %s reset and seeded successfully", cfg.DBPath)
		return
	}

	if err := seed.SeedIfEmpty(ctx, store.WriteDB); err != nil {
		log.Fatalf("seed if empty: %v", err)
	}
	if err := seed.SeedAdminUsersIfEmpty(ctx, store.WriteDB, cfg.DefaultAdminPassword); err != nil {
		log.Fatalf("seed admin users: %v", err)
	}
	log.Printf("database %s checked/seeded successfully", cfg.DBPath)
}
