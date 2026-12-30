package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math"
	"math/rand"
	"strings"
	"time"

	"emaspedia-backend/internal/model"
)

var (
	ErrNotFound     = errors.New("resource not found")
	ErrKaratInUse   = errors.New("karat is still referenced by catalog products")
	ErrInvalidInput = errors.New("invalid input")
	ErrConflict     = errors.New("resource conflict")
)

// TrafficRangeMeta is the internal database representation of timeframe metadata.
type TrafficRangeMeta struct {
	Key          string
	Label        string
	ScaleFactor  float64
	PrevDeltaPct float64
}

// TrafficChannelMeta is the internal database representation of channel metadata.
type TrafficChannelMeta struct {
	Key   string
	Label string
	Ratio float64
}

// Repository handles all SQLite reads and transactional writes for the dashboard.
type Repository struct {
	readDB  *sql.DB
	writeDB *sql.DB
}

// NewRepository constructs a Repository backed by separate read and write SQLite pools.
func NewRepository(readDB, writeDB *sql.DB) *Repository {
	return &Repository{readDB: readDB, writeDB: writeDB}
}

func (r *Repository) Ping(ctx context.Context) error {
	return r.readDB.PingContext(ctx)
}

func (r *Repository) GetAdminProfile(ctx context.Context) (model.AdminProfile, error) {
	var profile model.AdminProfile
	err := r.readDB.QueryRowContext(ctx,
		`SELECT name, role FROM admin_profile WHERE id = 1`,
	).Scan(&profile.Name, &profile.Role)
	if errors.Is(err, sql.ErrNoRows) {
		return model.AdminProfile{Name: "Raka Pratama", Role: "Admin Pengelola Konten"}, nil
	}
	if err != nil {
		return model.AdminProfile{}, fmt.Errorf("get admin profile: %w", err)
	}
	return profile, nil
}

func (r *Repository) GetGoldPrices(ctx context.Context) ([]model.GoldKaratPrice, error) {
	rows, err := r.readDB.QueryContext(ctx, `
		SELECT id, karat, purity_label, purity_ratio, category,
		       sell_price, buyback_price, previous_sell_price,
		       show_on_web, locked_from_bulk, is_custom, updated_at
		FROM gold_prices
		ORDER BY sort_order ASC, rowid ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("query gold_prices: %w", err)
	}
	defer rows.Close()

	prices := make([]model.GoldKaratPrice, 0, 12)
	for rows.Next() {
		var p model.GoldKaratPrice
		var showOnWeb, lockedFromBulk, isCustom int
		if err := rows.Scan(
			&p.ID, &p.Karat, &p.PurityLabel, &p.PurityRatio, &p.Category,
			&p.SellPrice, &p.BuybackPrice, &p.PreviousSellPrice,
			&showOnWeb, &lockedFromBulk, &isCustom, &p.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan gold_price: %w", err)
		}
		p.ShowOnWeb = showOnWeb == 1
		p.LockedFromBulk = lockedFromBulk == 1
		p.IsCustom = isCustom == 1
		prices = append(prices, p)
	}
	return prices, rows.Err()
}

func (r *Repository) GetPriceHistory(ctx context.Context, limit int, karatID string) ([]model.PriceHistoryEntry, error) {
	if limit <= 0 {
		limit = 30
	} else if limit > 500 {
		limit = 500
	}
	trimmedKaratID := strings.TrimSpace(karatID)

	var (
		rows *sql.Rows
		err  error
	)
	if trimmedKaratID != "" {
		rows, err = r.readDB.QueryContext(ctx, `
			SELECT id, karat_id, timestamp, admin_name, karat,
			       old_sell_price, new_sell_price, old_buyback_price, new_buyback_price,
			       note, created_at
			FROM price_history
			WHERE karat_id = ?
			ORDER BY created_at DESC
			LIMIT ?
		`, trimmedKaratID, limit)
	} else {
		rows, err = r.readDB.QueryContext(ctx, `
			SELECT id, karat_id, timestamp, admin_name, karat,
			       old_sell_price, new_sell_price, old_buyback_price, new_buyback_price,
			       note, created_at
			FROM price_history
			ORDER BY created_at DESC
			LIMIT ?
		`, limit)
	}
	if err != nil {
		return nil, fmt.Errorf("query price_history: %w", err)
	}
	defer rows.Close()

	entries := make([]model.PriceHistoryEntry, 0, min(limit, 64))
	for rows.Next() {
		var e model.PriceHistoryEntry
		if err := rows.Scan(
			&e.ID, &e.KaratID, &e.Timestamp, &e.AdminName, &e.Karat,
			&e.OldSellPrice, &e.NewSellPrice, &e.OldBuybackPrice, &e.NewBuybackPrice,
			&e.Note, &e.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan price_history: %w", err)
		}
		entries = append(entries, e)
	}
	return entries, rows.Err()
}

func (r *Repository) GetPublicPriceHistory(ctx context.Context, limit int, karatID string) ([]model.PublicPriceHistoryEntry, error) {
	if limit <= 0 {
		limit = 200
	} else if limit > 500 {
		limit = 500
	}
	trimmedKaratID := strings.TrimSpace(karatID)

	var (
		rows *sql.Rows
		err  error
	)
	if trimmedKaratID != "" {
		rows, err = r.readDB.QueryContext(ctx, `
			SELECT ph.id, ph.karat_id, ph.timestamp, ph.karat,
			       ph.old_sell_price, ph.new_sell_price, ph.created_at
			FROM price_history ph
			INNER JOIN gold_prices gp ON gp.id = ph.karat_id
			WHERE gp.show_on_web = 1 AND ph.karat_id = ?
			ORDER BY ph.created_at DESC
			LIMIT ?
		`, trimmedKaratID, limit)
	} else {
		rows, err = r.readDB.QueryContext(ctx, `
			SELECT ph.id, ph.karat_id, ph.timestamp, ph.karat,
			       ph.old_sell_price, ph.new_sell_price, ph.created_at
			FROM price_history ph
			INNER JOIN gold_prices gp ON gp.id = ph.karat_id
			WHERE gp.show_on_web = 1
			ORDER BY ph.created_at DESC
			LIMIT ?
		`, limit)
	}
	if err != nil {
		return nil, fmt.Errorf("query public price_history: %w", err)
	}
	defer rows.Close()

	entries := make([]model.PublicPriceHistoryEntry, 0, min(limit, 64))
	for rows.Next() {
		var e model.PublicPriceHistoryEntry
		if err := rows.Scan(
			&e.ID, &e.KaratID, &e.Timestamp, &e.Karat,
			&e.OldSellPrice, &e.NewSellPrice, &e.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan public price_history: %w", err)
		}
		entries = append(entries, e)
	}
	return entries, rows.Err()
}

// PublishPrices atomically persists price updates, custom karat additions/deletions,
// and audit log entries inside a single SQLite transaction.
func (r *Repository) PublishPrices(
	ctx context.Context,
	incoming []model.GoldKaratPrice,
	note string,
	adminName string,
) (model.PublishPricesResponse, error) {
	if len(incoming) == 0 {
		return model.PublishPricesResponse{}, fmt.Errorf("%w: prices list cannot be empty", ErrInvalidInput)
	}

	if strings.TrimSpace(note) == "" {
		note = "Pembaruan daftar harga emas harian oleh admin"
	}
	if strings.TrimSpace(adminName) == "" {
		adminName = "Raka Pratama"
	}

	now := time.Now()
	nowStr := model.FormatIDTimestamp(now)
	nowMs := now.UnixMilli()

	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("begin publish prices tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	type existingPrice struct {
		karat          string
		purityLabel    string
		purityRatio    float64
		category       string
		sellPrice      int64
		buybackPrice   int64
		prevSell       int64
		showOnWeb      bool
		lockedFromBulk bool
		sortOrder      int
		updatedAt      string
	}
	existingMap := make(map[string]existingPrice)
	rows, err := tx.QueryContext(ctx, `
		SELECT id, karat, purity_label, purity_ratio, category,
		       sell_price, buyback_price, previous_sell_price,
		       show_on_web, locked_from_bulk, sort_order, updated_at
		FROM gold_prices
	`)
	if err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("load existing gold_prices: %w", err)
	}
	for rows.Next() {
		var id string
		var ep existingPrice
		var showInt, lockInt int
		if err := rows.Scan(
			&id, &ep.karat, &ep.purityLabel, &ep.purityRatio, &ep.category,
			&ep.sellPrice, &ep.buybackPrice, &ep.prevSell,
			&showInt, &lockInt, &ep.sortOrder, &ep.updatedAt,
		); err != nil {
			rows.Close()
			return model.PublishPricesResponse{}, fmt.Errorf("scan existing gold_price: %w", err)
		}
		ep.showOnWeb = showInt == 1
		ep.lockedFromBulk = lockInt == 1
		existingMap[id] = ep
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return model.PublishPricesResponse{}, err
	}
	rows.Close()

	incomingIDs := make(map[string]struct{}, len(incoming))
	for _, p := range incoming {
		if strings.TrimSpace(p.ID) == "" || strings.TrimSpace(p.Karat) == "" {
			return model.PublishPricesResponse{}, fmt.Errorf("%w: karat id and label are required", ErrInvalidInput)
		}
		if p.PurityRatio <= 0 || p.PurityRatio > 1 {
			return model.PublishPricesResponse{}, fmt.Errorf("%w: purity ratio must be between 0 and 1", ErrInvalidInput)
		}
		if p.Category != "Logam Mulia" && p.Category != "Perhiasan" {
			return model.PublishPricesResponse{}, fmt.Errorf("%w: invalid category %q", ErrInvalidInput, p.Category)
		}
		if p.SellPrice < 0 || p.BuybackPrice < 0 {
			return model.PublishPricesResponse{}, fmt.Errorf("%w: prices must be non-negative", ErrInvalidInput)
		}
		incomingIDs[p.ID] = struct{}{}
	}

	// Delete karats omitted from payload, rejecting if referenced by catalog_products.
	for id, ep := range existingMap {
		if _, kept := incomingIDs[id]; !kept {
			var refCount int
			if err := tx.QueryRowContext(ctx,
				`SELECT COUNT(*) FROM catalog_products WHERE karat_id = ?`, id,
			).Scan(&refCount); err != nil {
				return model.PublishPricesResponse{}, fmt.Errorf("check karat references: %w", err)
			}
			if refCount > 0 {
				return model.PublishPricesResponse{}, fmt.Errorf("%w: %s", ErrKaratInUse, ep.karat)
			}
			if _, err := tx.ExecContext(ctx, `DELETE FROM gold_prices WHERE id = ?`, id); err != nil {
				return model.PublishPricesResponse{}, fmt.Errorf("delete karat %s: %w", id, err)
			}
		}
	}

	for idx, p := range incoming {
		sortOrder := idx + 1
		showInt := boolToInt(p.ShowOnWeb)
		lockInt := boolToInt(p.LockedFromBulk)
		karat := strings.TrimSpace(p.Karat)
		purityLabel := strings.TrimSpace(p.PurityLabel)

		if prev, exists := existingMap[p.ID]; exists {
			prevSell := prev.prevSell
			updatedAt := prev.updatedAt

			if prev.sellPrice != p.SellPrice || prev.buybackPrice != p.BuybackPrice {
				prevSell = prev.sellPrice
				updatedAt = nowStr

				histID := fmt.Sprintf("hist-%d-%04d-%s", nowMs+int64(idx), rand.Intn(10000), p.ID)
				if _, err := tx.ExecContext(ctx, `
					INSERT INTO price_history (
						id, karat_id, timestamp, admin_name, karat,
						old_sell_price, new_sell_price, old_buyback_price, new_buyback_price,
						note, created_at
					) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
					histID, p.ID, nowStr, adminName, karat,
					prev.sellPrice, p.SellPrice, prev.buybackPrice, p.BuybackPrice,
					note, nowMs+int64(idx),
				); err != nil {
					return model.PublishPricesResponse{}, fmt.Errorf("insert price_history: %w", err)
				}
			} else if prev.karat != karat ||
				prev.purityLabel != purityLabel ||
				math.Abs(prev.purityRatio-p.PurityRatio) > 1e-6 ||
				prev.category != p.Category ||
				prev.showOnWeb != p.ShowOnWeb ||
				prev.lockedFromBulk != p.LockedFromBulk ||
				prev.sortOrder != sortOrder {
				updatedAt = nowStr
			}

			if _, err := tx.ExecContext(ctx, `
				UPDATE gold_prices
				SET karat = ?, purity_label = ?, purity_ratio = ?, category = ?,
				    sell_price = ?, buyback_price = ?, previous_sell_price = ?,
				    show_on_web = ?, locked_from_bulk = ?, sort_order = ?, updated_at = ?
				WHERE id = ?`,
				karat, purityLabel, p.PurityRatio, p.Category,
				p.SellPrice, p.BuybackPrice, prevSell,
				showInt, lockInt, sortOrder, updatedAt, p.ID,
			); err != nil {
				return model.PublishPricesResponse{}, fmt.Errorf("update gold_price %s: %w", p.ID, err)
			}
		} else {
			if _, err := tx.ExecContext(ctx, `
				INSERT INTO gold_prices (
					id, karat, purity_label, purity_ratio, category,
					sell_price, buyback_price, previous_sell_price,
					show_on_web, locked_from_bulk, is_custom, sort_order, updated_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
				p.ID, karat, purityLabel, p.PurityRatio, p.Category,
				p.SellPrice, p.BuybackPrice, p.SellPrice,
				showInt, lockInt, sortOrder, nowStr,
			); err != nil {
				return model.PublishPricesResponse{}, fmt.Errorf("insert custom gold_price %s: %w", p.ID, err)
			}
		}
	}

	// Keep the latest 1000 history rows so per-karat charts retain multi-week trends.
	if _, err := tx.ExecContext(ctx, `
		DELETE FROM price_history
		WHERE id NOT IN (SELECT id FROM price_history ORDER BY created_at DESC LIMIT 1000)
	`); err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("trim price_history: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("commit publish prices tx: %w", err)
	}

	prices, err := r.GetGoldPrices(ctx)
	if err != nil {
		return model.PublishPricesResponse{}, err
	}
	history, err := r.GetPriceHistory(ctx, 30, "")
	if err != nil {
		return model.PublishPricesResponse{}, err
	}

	return model.PublishPricesResponse{
		GoldPrices:   prices,
		PriceHistory: history,
	}, nil
}

// RevertPriceHistory restores a karat's sell and buyback price to the old values recorded
// in the specified history entry and logs the revert action.
func (r *Repository) RevertPriceHistory(
	ctx context.Context,
	historyID string,
	adminName string,
) (model.PublishPricesResponse, error) {
	if strings.TrimSpace(adminName) == "" {
		adminName = "Raka Pratama"
	}

	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("begin revert tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var karatID, karat, origTimestamp string
	var oldSell, oldBuyback int64
	err = tx.QueryRowContext(ctx, `
		SELECT karat_id, karat, timestamp, old_sell_price, old_buyback_price
		FROM price_history
		WHERE id = ?
	`, historyID).Scan(&karatID, &karat, &origTimestamp, &oldSell, &oldBuyback)
	if errors.Is(err, sql.ErrNoRows) {
		return model.PublishPricesResponse{}, ErrNotFound
	}
	if err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("lookup price_history: %w", err)
	}

	var currentID string
	var currentSell, currentBuyback int64
	err = tx.QueryRowContext(ctx, `
		SELECT id, sell_price, buyback_price
		FROM gold_prices
		WHERE id = ? OR karat = ?
		LIMIT 1
	`, karatID, karat).Scan(&currentID, &currentSell, &currentBuyback)
	if errors.Is(err, sql.ErrNoRows) {
		return model.PublishPricesResponse{}, ErrNotFound
	}
	if err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("lookup target karat: %w", err)
	}

	now := time.Now()
	nowStr := model.FormatIDTimestamp(now)
	nowMs := now.UnixMilli()

	if _, err := tx.ExecContext(ctx, `
		UPDATE gold_prices
		SET previous_sell_price = ?, sell_price = ?, buyback_price = ?, updated_at = ?
		WHERE id = ?`,
		currentSell, oldSell, oldBuyback, nowStr, currentID,
	); err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("revert gold_price: %w", err)
	}

	if currentSell != oldSell || currentBuyback != oldBuyback {
		revertHistID := fmt.Sprintf("hist-%d-%04d-revert-%s", nowMs, rand.Intn(10000), currentID)
		note := fmt.Sprintf("Pemulihan harga dari riwayat %s", origTimestamp)
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO price_history (
				id, karat_id, timestamp, admin_name, karat,
				old_sell_price, new_sell_price, old_buyback_price, new_buyback_price,
				note, created_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			revertHistID, currentID, nowStr, adminName, karat,
			currentSell, oldSell, currentBuyback, oldBuyback,
			note, nowMs,
		); err != nil {
			return model.PublishPricesResponse{}, fmt.Errorf("insert revert history: %w", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return model.PublishPricesResponse{}, fmt.Errorf("commit revert tx: %w", err)
	}

	prices, err := r.GetGoldPrices(ctx)
	if err != nil {
		return model.PublishPricesResponse{}, err
	}
	history, err := r.GetPriceHistory(ctx, 30, "")
	if err != nil {
		return model.PublishPricesResponse{}, err
	}

	return model.PublishPricesResponse{
		GoldPrices:   prices,
		PriceHistory: history,
	}, nil
}

func (r *Repository) GetHeroContent(ctx context.Context) (model.HeroContentConfig, error) {
	var h model.HeroContentConfig
	var annEnabled, showStrip int
	err := r.readDB.QueryRowContext(ctx, `
		SELECT announcement_enabled, announcement_text, headline, subheadline,
		       primary_cta_label, secondary_cta_label, hero_image, show_live_price_strip
		FROM hero_content
		WHERE id = 1
	`).Scan(
		&annEnabled, &h.AnnouncementText, &h.Headline, &h.Subheadline,
		&h.PrimaryCtaLabel, &h.SecondaryCtaLabel, &h.HeroImage, &showStrip,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.HeroContentConfig{}, ErrNotFound
	}
	if err != nil {
		return model.HeroContentConfig{}, fmt.Errorf("get hero_content: %w", err)
	}
	h.AnnouncementEnabled = annEnabled == 1
	h.ShowLivePriceStrip = showStrip == 1
	return h, nil
}

func (r *Repository) SaveHeroContent(ctx context.Context, cfg model.HeroContentConfig) (model.HeroContentConfig, error) {
	if strings.TrimSpace(cfg.Headline) == "" {
		return model.HeroContentConfig{}, fmt.Errorf("%w: headline is required", ErrInvalidInput)
	}
	nowStr := model.FormatIDTimestamp(time.Now())
	_, err := r.writeDB.ExecContext(ctx, `
		UPDATE hero_content
		SET announcement_enabled = ?, announcement_text = ?, headline = ?, subheadline = ?,
		    primary_cta_label = ?, secondary_cta_label = ?, hero_image = ?, show_live_price_strip = ?,
		    updated_at = ?
		WHERE id = 1`,
		boolToInt(cfg.AnnouncementEnabled), cfg.AnnouncementText, cfg.Headline, cfg.Subheadline,
		cfg.PrimaryCtaLabel, cfg.SecondaryCtaLabel, cfg.HeroImage, boolToInt(cfg.ShowLivePriceStrip),
		nowStr,
	)
	if err != nil {
		return model.HeroContentConfig{}, fmt.Errorf("update hero_content: %w", err)
	}
	return r.GetHeroContent(ctx)
}

func (r *Repository) GetCatalogProducts(ctx context.Context) ([]model.CatalogProduct, error) {
	rows, err := r.readDB.QueryContext(ctx, `
		SELECT id, name, sku, category, karat_id, weight_grams, making_fee,
		       stock_status, featured, image, clicks_count
		FROM catalog_products
		ORDER BY created_at DESC, rowid ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("query catalog_products: %w", err)
	}
	defer rows.Close()

	products := make([]model.CatalogProduct, 0, 16)
	for rows.Next() {
		var p model.CatalogProduct
		var featured int
		if err := rows.Scan(
			&p.ID, &p.Name, &p.SKU, &p.Category, &p.KaratID, &p.WeightGrams,
			&p.MakingFee, &p.StockStatus, &featured, &p.Image, &p.ClicksCount,
		); err != nil {
			return nil, fmt.Errorf("scan catalog_product: %w", err)
		}
		p.Featured = featured == 1
		products = append(products, p)
	}
	return products, rows.Err()
}

func (r *Repository) CreateCatalogProduct(ctx context.Context, req model.CreateCatalogProductRequest) (model.CatalogProduct, error) {
	name := strings.TrimSpace(req.Name)
	if name == "" {
		return model.CatalogProduct{}, fmt.Errorf("%w: product name is required", ErrInvalidInput)
	}
	if !isValidProductCategory(req.Category) {
		return model.CatalogProduct{}, fmt.Errorf("%w: invalid category %q", ErrInvalidInput, req.Category)
	}
	stockStatus := req.StockStatus
	if stockStatus == "" {
		stockStatus = "Tersedia"
	}
	if !isValidStockStatus(stockStatus) {
		return model.CatalogProduct{}, fmt.Errorf("%w: invalid stockStatus %q", ErrInvalidInput, stockStatus)
	}
	if req.WeightGrams <= 0 {
		return model.CatalogProduct{}, fmt.Errorf("%w: weightGrams must be positive", ErrInvalidInput)
	}
	if req.MakingFee < 0 {
		return model.CatalogProduct{}, fmt.Errorf("%w: makingFee must be non-negative", ErrInvalidInput)
	}

	var karatExists int
	if err := r.readDB.QueryRowContext(ctx, `SELECT COUNT(*) FROM gold_prices WHERE id = ?`, req.KaratID).Scan(&karatExists); err != nil {
		return model.CatalogProduct{}, fmt.Errorf("check karatId: %w", err)
	}
	if karatExists == 0 {
		return model.CatalogProduct{}, fmt.Errorf("%w: karatId %q not found", ErrInvalidInput, req.KaratID)
	}

	nowMs := time.Now().UnixMilli()
	id := fmt.Sprintf("prod-%d-%04d", nowMs, rand.Intn(10000))
	sku := strings.TrimSpace(req.SKU)
	if sku == "" {
		sku = fmt.Sprintf("KM-%d", 1000+rand.Intn(9000))
	}
	featured := true
	if req.Featured != nil {
		featured = *req.Featured
	}
	image := strings.TrimSpace(req.Image)
	if image == "" {
		image = "/assets/images/product_ring_22k_1797324173865.jpg"
	}

	_, err := r.writeDB.ExecContext(ctx, `
		INSERT INTO catalog_products (
			id, name, sku, category, karat_id, weight_grams, making_fee,
			stock_status, featured, image, clicks_count, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
		id, name, sku, req.Category, req.KaratID, req.WeightGrams, req.MakingFee,
		stockStatus, boolToInt(featured), image, nowMs,
	)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			return model.CatalogProduct{}, fmt.Errorf("%w: SKU %q already exists", ErrConflict, sku)
		}
		return model.CatalogProduct{}, fmt.Errorf("insert catalog_product: %w", err)
	}

	return model.CatalogProduct{
		ID:          id,
		Name:        name,
		SKU:         sku,
		Category:    req.Category,
		KaratID:     req.KaratID,
		WeightGrams: req.WeightGrams,
		MakingFee:   req.MakingFee,
		StockStatus: stockStatus,
		Featured:    featured,
		Image:       image,
		ClicksCount: 0,
	}, nil
}

func (r *Repository) PatchCatalogProduct(ctx context.Context, id string, req model.PatchCatalogProductRequest) (model.CatalogProduct, error) {
	var cur model.CatalogProduct
	var featuredInt int
	err := r.readDB.QueryRowContext(ctx, `
		SELECT id, name, sku, category, karat_id, weight_grams, making_fee,
		       stock_status, featured, image, clicks_count
		FROM catalog_products
		WHERE id = ?`, id,
	).Scan(
		&cur.ID, &cur.Name, &cur.SKU, &cur.Category, &cur.KaratID, &cur.WeightGrams,
		&cur.MakingFee, &cur.StockStatus, &featuredInt, &cur.Image, &cur.ClicksCount,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.CatalogProduct{}, ErrNotFound
	}
	if err != nil {
		return model.CatalogProduct{}, fmt.Errorf("load catalog_product: %w", err)
	}
	cur.Featured = featuredInt == 1

	if req.Name != nil {
		trimmed := strings.TrimSpace(*req.Name)
		if trimmed == "" {
			return model.CatalogProduct{}, fmt.Errorf("%w: name cannot be empty", ErrInvalidInput)
		}
		cur.Name = trimmed
	}
	if req.Category != nil {
		if !isValidProductCategory(*req.Category) {
			return model.CatalogProduct{}, fmt.Errorf("%w: invalid category", ErrInvalidInput)
		}
		cur.Category = *req.Category
	}
	if req.KaratID != nil {
		var karatExists int
		if err := r.readDB.QueryRowContext(ctx, `SELECT COUNT(*) FROM gold_prices WHERE id = ?`, *req.KaratID).Scan(&karatExists); err != nil {
			return model.CatalogProduct{}, err
		}
		if karatExists == 0 {
			return model.CatalogProduct{}, fmt.Errorf("%w: karatId not found", ErrInvalidInput)
		}
		cur.KaratID = *req.KaratID
	}
	if req.WeightGrams != nil {
		if *req.WeightGrams <= 0 {
			return model.CatalogProduct{}, fmt.Errorf("%w: weightGrams must be positive", ErrInvalidInput)
		}
		cur.WeightGrams = *req.WeightGrams
	}
	if req.MakingFee != nil {
		if *req.MakingFee < 0 {
			return model.CatalogProduct{}, fmt.Errorf("%w: makingFee must be non-negative", ErrInvalidInput)
		}
		cur.MakingFee = *req.MakingFee
	}
	if req.StockStatus != nil {
		if !isValidStockStatus(*req.StockStatus) {
			return model.CatalogProduct{}, fmt.Errorf("%w: invalid stockStatus", ErrInvalidInput)
		}
		cur.StockStatus = *req.StockStatus
	}
	if req.Featured != nil {
		cur.Featured = *req.Featured
	}
	if req.Image != nil {
		cur.Image = *req.Image
	}

	_, err = r.writeDB.ExecContext(ctx, `
		UPDATE catalog_products
		SET name = ?, category = ?, karat_id = ?, weight_grams = ?, making_fee = ?,
		    stock_status = ?, featured = ?, image = ?
		WHERE id = ?`,
		cur.Name, cur.Category, cur.KaratID, cur.WeightGrams, cur.MakingFee,
		cur.StockStatus, boolToInt(cur.Featured), cur.Image, cur.ID,
	)
	if err != nil {
		return model.CatalogProduct{}, fmt.Errorf("update catalog_product: %w", err)
	}
	return cur, nil
}

func (r *Repository) DeleteCatalogProduct(ctx context.Context, id string) error {
	res, err := r.writeDB.ExecContext(ctx, `DELETE FROM catalog_products WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete catalog_product: %w", err)
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *Repository) GetMenus(ctx context.Context) ([]model.MenuClickItem, error) {
	rows, err := r.readDB.QueryContext(ctx, `
		SELECT id, label, path, category, clicks, prev_clicks,
		       avg_duration_sec, mobile_share_pct, visible_on_web, top_sub_action
		FROM navigation_menus
		ORDER BY sort_order ASC, rowid ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("query navigation_menus: %w", err)
	}
	defer rows.Close()

	menus := make([]model.MenuClickItem, 0, 8)
	for rows.Next() {
		var m model.MenuClickItem
		var visible int
		if err := rows.Scan(
			&m.ID, &m.Label, &m.Path, &m.Category, &m.Clicks, &m.PrevClicks,
			&m.AvgDurationSec, &m.MobileSharePct, &visible, &m.TopSubAction,
		); err != nil {
			return nil, fmt.Errorf("scan navigation_menu: %w", err)
		}
		m.VisibleOnWeb = visible == 1
		menus = append(menus, m)
	}
	return menus, rows.Err()
}

func (r *Repository) PatchMenu(ctx context.Context, id string, req model.PatchMenuRequest) (model.MenuClickItem, error) {
	var m model.MenuClickItem
	var visible int
	err := r.readDB.QueryRowContext(ctx, `
		SELECT id, label, path, category, clicks, prev_clicks,
		       avg_duration_sec, mobile_share_pct, visible_on_web, top_sub_action
		FROM navigation_menus
		WHERE id = ?`, id,
	).Scan(
		&m.ID, &m.Label, &m.Path, &m.Category, &m.Clicks, &m.PrevClicks,
		&m.AvgDurationSec, &m.MobileSharePct, &visible, &m.TopSubAction,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.MenuClickItem{}, ErrNotFound
	}
	if err != nil {
		return model.MenuClickItem{}, fmt.Errorf("load menu: %w", err)
	}
	m.VisibleOnWeb = visible == 1

	if req.Label != nil {
		trimmed := strings.TrimSpace(*req.Label)
		if trimmed == "" {
			return model.MenuClickItem{}, fmt.Errorf("%w: menu label cannot be empty", ErrInvalidInput)
		}
		m.Label = trimmed
	}
	if req.VisibleOnWeb != nil {
		m.VisibleOnWeb = *req.VisibleOnWeb
	}

	_, err = r.writeDB.ExecContext(ctx, `
		UPDATE navigation_menus
		SET label = ?, visible_on_web = ?
		WHERE id = ?`,
		m.Label, boolToInt(m.VisibleOnWeb), m.ID,
	)
	if err != nil {
		return model.MenuClickItem{}, fmt.Errorf("update navigation_menu: %w", err)
	}
	return m, nil
}

func (r *Repository) GetMediaPresets(ctx context.Context) ([]model.MediaPreset, error) {
	rows, err := r.readDB.QueryContext(ctx, `
		SELECT id, label, url FROM media_assets ORDER BY sort_order ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("query media_assets: %w", err)
	}
	defer rows.Close()

	presets := make([]model.MediaPreset, 0, 8)
	for rows.Next() {
		var p model.MediaPreset
		if err := rows.Scan(&p.ID, &p.Label, &p.URL); err != nil {
			return nil, fmt.Errorf("scan media_asset: %w", err)
		}
		presets = append(presets, p)
	}
	return presets, rows.Err()
}

func (r *Repository) GetTrafficMeta(ctx context.Context) ([]TrafficRangeMeta, []TrafficChannelMeta, error) {
	rRows, err := r.readDB.QueryContext(ctx, `
		SELECT range_key, label, scale_factor, prev_delta_pct
		FROM traffic_range_meta
		ORDER BY sort_order ASC
	`)
	if err != nil {
		return nil, nil, fmt.Errorf("query traffic_range_meta: %w", err)
	}
	defer rRows.Close()

	ranges := make([]TrafficRangeMeta, 0, 4)
	for rRows.Next() {
		var rm TrafficRangeMeta
		if err := rRows.Scan(&rm.Key, &rm.Label, &rm.ScaleFactor, &rm.PrevDeltaPct); err != nil {
			return nil, nil, fmt.Errorf("scan traffic_range_meta: %w", err)
		}
		ranges = append(ranges, rm)
	}
	if err := rRows.Err(); err != nil {
		return nil, nil, err
	}

	cRows, err := r.readDB.QueryContext(ctx, `
		SELECT channel_key, label, ratio
		FROM traffic_channel_meta
		ORDER BY sort_order ASC
	`)
	if err != nil {
		return nil, nil, fmt.Errorf("query traffic_channel_meta: %w", err)
	}
	defer cRows.Close()

	channels := make([]TrafficChannelMeta, 0, 4)
	for cRows.Next() {
		var cm TrafficChannelMeta
		if err := cRows.Scan(&cm.Key, &cm.Label, &cm.Ratio); err != nil {
			return nil, nil, fmt.Errorf("scan traffic_channel_meta: %w", err)
		}
		channels = append(channels, cm)
	}
	return ranges, channels, cRows.Err()
}

func (r *Repository) GetTrafficPoints(ctx context.Context, rangeKey string) ([]model.TrafficPoint, error) {
	rows, err := r.readDB.QueryContext(ctx, `
		SELECT label, visitors, menu_clicks, price_checks, whatsapp_leads
		FROM traffic_points
		WHERE range_key = ?
		ORDER BY sort_order ASC
	`, rangeKey)
	if err != nil {
		return nil, fmt.Errorf("query traffic_points: %w", err)
	}
	defer rows.Close()

	points := make([]model.TrafficPoint, 0, 8)
	for rows.Next() {
		var pt model.TrafficPoint
		if err := rows.Scan(&pt.Label, &pt.Visitors, &pt.MenuClicks, &pt.PriceChecks, &pt.WhatsappLeads); err != nil {
			return nil, fmt.Errorf("scan traffic_point: %w", err)
		}
		points = append(points, pt)
	}
	return points, rows.Err()
}

func (r *Repository) GetLiveEventsAndCounts(ctx context.Context, limit int) ([]model.LiveEventLog, map[string]int, int, error) {
	if limit <= 0 || limit > 100 {
		limit = 30
	}

	rows, err := r.readDB.QueryContext(ctx, `
		SELECT id, time_label, menu_id, menu_label, source
		FROM live_events
		ORDER BY created_at DESC
		LIMIT ?
	`, limit)
	if err != nil {
		return nil, nil, 0, fmt.Errorf("query live_events: %w", err)
	}
	defer rows.Close()

	events := make([]model.LiveEventLog, 0, limit)
	for rows.Next() {
		var ev model.LiveEventLog
		if err := rows.Scan(&ev.ID, &ev.Time, &ev.MenuID, &ev.MenuLabel, &ev.Source); err != nil {
			return nil, nil, 0, fmt.Errorf("scan live_event: %w", err)
		}
		events = append(events, ev)
	}
	if err := rows.Err(); err != nil {
		return nil, nil, 0, err
	}

	cRows, err := r.readDB.QueryContext(ctx, `
		SELECT menu_id, COUNT(*)
		FROM live_events
		GROUP BY menu_id
	`)
	if err != nil {
		return nil, nil, 0, fmt.Errorf("query live_events counts: %w", err)
	}
	defer cRows.Close()

	counts := make(map[string]int)
	totalCount := 0
	for cRows.Next() {
		var menuID string
		var cnt int
		if err := cRows.Scan(&menuID, &cnt); err != nil {
			return nil, nil, 0, fmt.Errorf("scan live_event count: %w", err)
		}
		counts[menuID] = cnt
		totalCount += cnt
	}
	return events, counts, totalCount, cRows.Err()
}

// RecordMenuClick inserts a persistent live_event row and mirrors it into analytics_events.
func (r *Repository) RecordMenuClick(ctx context.Context, req model.TrackMenuClickRequest) (model.LiveEventLog, error) {
	menuID := strings.TrimSpace(req.MenuID)
	menuLabel := strings.TrimSpace(req.MenuLabel)
	if menuID == "" || menuLabel == "" {
		return model.LiveEventLog{}, fmt.Errorf("%w: menuId and menuLabel are required", ErrInvalidInput)
	}
	source := strings.TrimSpace(req.Source)
	if source == "" {
		source = "Pratinjau Live"
	}

	now := time.Now()
	nowNano := now.UnixNano()
	nowMs := now.UnixMilli()
	id := fmt.Sprintf("ev-%d-%04d", nowNano, rand.Intn(10000))
	ev := model.LiveEventLog{
		ID:        id,
		Time:      model.FormatIDTime(now),
		MenuID:    menuID,
		MenuLabel: menuLabel,
		Source:    source,
	}

	_, err := r.writeDB.ExecContext(ctx, `
		INSERT INTO live_events (id, time_label, menu_id, menu_label, source, created_at)
		VALUES (?, ?, ?, ?, ?, ?)`,
		ev.ID, ev.Time, ev.MenuID, ev.MenuLabel, ev.Source, nowNano,
	)
	if err != nil {
		return model.LiveEventLog{}, fmt.Errorf("insert live_event: %w", err)
	}

	visitorID := "web-" + id
	if source == "Pratinjau Live" {
		visitorID = "preview-" + id
	}
	_, _ = r.writeDB.ExecContext(ctx, `
		INSERT INTO analytics_events (
			id, event_type, visitor_id, session_id, path, menu_id, menu_label, channel, device_type, duration_sec, source, created_at
		) VALUES (?, 'menu_click', ?, '', ?, ?, ?, 'organic', 'desktop', 0, ?, ?)`,
		"an-"+id, visitorID, resolveMenuPath(menuID), menuID, menuLabel, source, nowMs,
	)

	return ev, nil
}

// RecordAnalyticsEvent persists an actual storefront analytics event and, when applicable, a live feed item.
func (r *Repository) RecordAnalyticsEvent(ctx context.Context, req model.TrackAnalyticsEventRequest, source string) (model.LiveEventLog, bool, error) {
	eventType := strings.TrimSpace(req.EventType)
	switch eventType {
	case "page_view", "menu_click", "price_check", "whatsapp_click", "page_duration":
	default:
		return model.LiveEventLog{}, false, fmt.Errorf("%w: unsupported eventType %q", ErrInvalidInput, eventType)
	}

	path := strings.TrimSpace(req.Path)
	if path == "" {
		path = "/"
	}
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	if len(path) > 160 {
		path = path[:160]
	}

	inferredID, inferredLabel := resolveMenuMetaFromPath(path)
	menuID := strings.TrimSpace(req.MenuID)
	if menuID == "" {
		menuID = inferredID
	}
	menuLabel := strings.TrimSpace(req.MenuLabel)
	if menuLabel == "" {
		menuLabel = inferredLabel
	}

	channel := strings.ToLower(strings.TrimSpace(req.Channel))
	switch channel {
	case "instagram", "whatsapp":
	default:
		channel = "organic"
	}

	deviceType := strings.ToLower(strings.TrimSpace(req.DeviceType))
	if deviceType != "mobile" {
		deviceType = "desktop"
	}

	durationSec := req.DurationSec
	if durationSec < 0 {
		durationSec = 0
	}
	if durationSec > 3600 {
		durationSec = 3600
	}

	if strings.TrimSpace(source) == "" {
		source = "Website Publik"
	}

	now := time.Now()
	nowMs := now.UnixMilli()
	nowNano := now.UnixNano()
	randSuffix := rand.Intn(10000)

	visitorID := strings.TrimSpace(req.VisitorID)
	if visitorID == "" {
		visitorID = fmt.Sprintf("anon-%d-%04d", nowMs, randSuffix)
	}
	if len(visitorID) > 64 {
		visitorID = visitorID[:64]
	}
	sessionID := strings.TrimSpace(req.SessionID)
	if len(sessionID) > 64 {
		sessionID = sessionID[:64]
	}
	if len(menuID) > 64 {
		menuID = menuID[:64]
	}
	if len(menuLabel) > 120 {
		menuLabel = menuLabel[:120]
	}

	eventID := fmt.Sprintf("an-%d-%04d", nowNano, randSuffix)
	_, err := r.writeDB.ExecContext(ctx, `
		INSERT INTO analytics_events (
			id, event_type, visitor_id, session_id, path, menu_id, menu_label, channel, device_type, duration_sec, source, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		eventID, eventType, visitorID, sessionID, path, menuID, menuLabel, channel, deviceType, durationSec, source, nowMs,
	)
	if err != nil {
		return model.LiveEventLog{}, false, fmt.Errorf("insert analytics_event: %w", err)
	}

	if eventType == "page_duration" {
		return model.LiveEventLog{}, false, nil
	}

	liveLabel := menuLabel
	switch eventType {
	case "page_view":
		liveLabel = "Kunjungi " + menuLabel
	case "price_check":
		if liveLabel == "" {
			liveLabel = "Cek Harga Emas"
		}
	case "whatsapp_click":
		if liveLabel == "" {
			liveLabel = "Klik Konsultasi WhatsApp"
		}
	}
	if len(liveLabel) > 120 {
		liveLabel = liveLabel[:120]
	}

	ev := model.LiveEventLog{
		ID:        fmt.Sprintf("ev-%d-%04d", nowNano, randSuffix),
		Time:      model.FormatIDTime(now),
		MenuID:    menuID,
		MenuLabel: liveLabel,
		Source:    source,
	}
	_, err = r.writeDB.ExecContext(ctx, `
		INSERT INTO live_events (id, time_label, menu_id, menu_label, source, created_at)
		VALUES (?, ?, ?, ?, ?, ?)`,
		ev.ID, ev.Time, ev.MenuID, ev.MenuLabel, ev.Source, nowNano,
	)
	if err != nil {
		return model.LiveEventLog{}, false, fmt.Errorf("insert live_event from analytics: %w", err)
	}
	return ev, true, nil
}

// GetAnalyticsEventsBetween queries recorded analytics events in [startMs, endMs).
func (r *Repository) GetAnalyticsEventsBetween(ctx context.Context, startMs, endMs int64, channelKey string) ([]model.AnalyticsEventRow, error) {
	query := `
		SELECT event_type, visitor_id, path, menu_id, menu_label, channel, device_type, duration_sec, created_at
		FROM analytics_events
		WHERE created_at >= ? AND created_at < ?`
	args := []any{startMs, endMs}

	if channelKey != "" && channelKey != "all" {
		query += ` AND channel = ?`
		args = append(args, channelKey)
	}
	query += ` ORDER BY created_at ASC`

	rows, err := r.readDB.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query analytics_events: %w", err)
	}
	defer rows.Close()

	events := make([]model.AnalyticsEventRow, 0, 64)
	for rows.Next() {
		var ev model.AnalyticsEventRow
		if err := rows.Scan(
			&ev.EventType, &ev.VisitorID, &ev.Path, &ev.MenuID, &ev.MenuLabel,
			&ev.Channel, &ev.DeviceType, &ev.DurationSec, &ev.CreatedAtMs,
		); err != nil {
			return nil, fmt.Errorf("scan analytics_event: %w", err)
		}
		events = append(events, ev)
	}
	return events, rows.Err()
}

func resolveMenuMetaFromPath(path string) (string, string) {
	switch path {
	case "/", "":
		return "menu-beranda", "Beranda"
	case "/harga-emas":
		return "menu-harga", "Harga Emas"
	case "/kalkulator":
		return "menu-kalkulator", "Kalkulator Emas"
	case "/testimoni":
		return "menu-testimoni", "Testimoni"
	case "/lokasi-cabang":
		return "menu-cabang", "Lokasi Cabang"
	case "/tentang":
		return "menu-tentang", "Tentang Kami"
	case "/kontak":
		return "menu-kontak", "Kontak"
	default:
		return "menu-beranda", "Beranda"
	}
}

func resolveMenuPath(menuID string) string {
	switch menuID {
	case "menu-harga":
		return "/harga-emas"
	case "menu-kalkulator":
		return "/kalkulator"
	case "menu-testimoni":
		return "/testimoni"
	case "menu-cabang":
		return "/lokasi-cabang"
	case "menu-tentang":
		return "/tentang"
	case "menu-kontak":
		return "/kontak"
	default:
		return "/"
	}
}

// RecordProductClick atomically increments clicks_count for a catalog product.
func (r *Repository) RecordProductClick(ctx context.Context, productID string) (model.CatalogProduct, error) {
	if strings.TrimSpace(productID) == "" {
		return model.CatalogProduct{}, fmt.Errorf("%w: productId is required", ErrInvalidInput)
	}

	var p model.CatalogProduct
	var featured int
	err := r.writeDB.QueryRowContext(ctx, `
		UPDATE catalog_products
		SET clicks_count = clicks_count + 1
		WHERE id = ?
		RETURNING id, name, sku, category, karat_id, weight_grams, making_fee,
		          stock_status, featured, image, clicks_count`,
		productID,
	).Scan(
		&p.ID, &p.Name, &p.SKU, &p.Category, &p.KaratID, &p.WeightGrams,
		&p.MakingFee, &p.StockStatus, &featured, &p.Image, &p.ClicksCount,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.CatalogProduct{}, ErrNotFound
	}
	if err != nil {
		return model.CatalogProduct{}, fmt.Errorf("increment product click: %w", err)
	}
	p.Featured = featured == 1
	return p, nil
}

func boolToInt(v bool) int {
	if v {
		return 1
	}
	return 0
}

func isValidProductCategory(c string) bool {
	switch c {
	case "Cincin", "Kalung", "Gelang", "Logam Mulia":
		return true
	default:
		return false
	}
}

func isValidStockStatus(s string) bool {
	switch s {
	case "Tersedia", "Stok Terbatas", "Habis":
		return true
	default:
		return false
	}
}
