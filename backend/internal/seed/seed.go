package seed

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const (
	imgHero       = "/assets/images/hero_gold_atelier_1797324171065.jpg"
	imgRing22k    = "/assets/images/product_ring_22k_1797324173865.jpg"
	imgNecklace18 = "/assets/images/product_necklace_18k_1797324174540.jpg"
	imgBangle24k  = "/assets/images/product_bangle_24k_1797324176404.jpg"
	imgGoldbarLM  = "/assets/images/product_goldbar_lm_1797324175232.jpg"
)

// SeedAdminUsersIfEmpty creates default admin accounts only when admin_users is empty.
// It is safe to call on an already-seeded business database.
func SeedAdminUsersIfEmpty(ctx context.Context, writeDB *sql.DB, defaultPassword string) error {
	var count int
	if err := writeDB.QueryRowContext(ctx, "SELECT COUNT(*) FROM admin_users").Scan(&count); err != nil {
		return fmt.Errorf("check admin_users count: %w", err)
	}
	if count > 0 {
		return nil
	}
	if defaultPassword == "" {
		defaultPassword = "Admin123!"
	}

	hashBytes, err := bcrypt.GenerateFromPassword([]byte(defaultPassword), 12)
	if err != nil {
		return fmt.Errorf("hash default admin password: %w", err)
	}
	hash := string(hashBytes)
	now := time.Now().UnixMilli()

	tx, err := writeDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin admin seed tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	admins := []struct {
		id        string
		name      string
		email     string
		createdAt int64
	}{
		{"admin-1", "Raka Pratama", "admin@emaspedia.id", now - 2000},
		{"admin-2", "Nadia Kusuma", "nadia@emaspedia.id", now - 1000},
	}

	if len(admins) > 0 {
		var placeholders strings.Builder
		args := make([]any, 0, len(admins)*6)
		for i, a := range admins {
			if i > 0 {
				placeholders.WriteString(", ")
			}
			placeholders.WriteString("(?, ?, ?, ?, 'admin', 1, '', ?, ?)")
			args = append(args, a.id, a.name, a.email, hash, a.createdAt, a.createdAt)
		}
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO admin_users (
				id, name, email, password_hash, role, is_active, last_login_at, created_at, updated_at
			) VALUES `+placeholders.String(), args...,
		); err != nil {
			return fmt.Errorf("insert admin_users: %w", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit admin seed tx: %w", err)
	}
	return nil
}

// SeedIfEmpty populates the database with initial Emaspedia seed data when gold_prices is empty,
// migrates legacy Kencana Mas seed rows if detected, and ensures new tables are seeded if empty.
func SeedIfEmpty(ctx context.Context, writeDB *sql.DB) error {
	var count int
	if err := writeDB.QueryRowContext(ctx, "SELECT COUNT(*) FROM gold_prices").Scan(&count); err != nil {
		return fmt.Errorf("check gold_prices count: %w", err)
	}
	if count == 0 {
		return seedFresh(ctx, writeDB)
	}

	// Detect legacy Kencana Mas seed data and migrate cleanly to Emaspedia.
	var legacyMenuCount int
	if err := writeDB.QueryRowContext(ctx, "SELECT COUNT(*) FROM navigation_menus WHERE id = 'menu-katalog'").Scan(&legacyMenuCount); err == nil && legacyMenuCount > 0 {
		return ResetAndSeed(ctx, writeDB)
	}

	var siteCount, branchCount, testiCount int
	if err := writeDB.QueryRowContext(ctx, `
		SELECT
			(SELECT COUNT(*) FROM site_settings),
			(SELECT COUNT(*) FROM branches),
			(SELECT COUNT(*) FROM testimonials)
	`).Scan(&siteCount, &branchCount, &testiCount); err != nil {
		return fmt.Errorf("check incremental seed counts: %w", err)
	}
	if siteCount > 0 && branchCount > 0 && testiCount > 0 {
		return nil
	}

	tx, err := writeDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin incremental seed tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if siteCount == 0 {
		if err := insertSiteSettings(ctx, tx); err != nil {
			return err
		}
	}
	if branchCount == 0 {
		if err := insertBranches(ctx, tx); err != nil {
			return err
		}
	}
	if testiCount == 0 {
		if err := insertTestimonials(ctx, tx); err != nil {
			return err
		}
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit incremental seed tx: %w", err)
	}
	return nil
}

func seedFresh(ctx context.Context, writeDB *sql.DB) error {
	tx, err := writeDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin fresh seed tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if err := insertAllSeedData(ctx, tx); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit fresh seed tx: %w", err)
	}
	return nil
}

// ResetAndSeed clears all dashboard tables in FK-safe order and re-inserts the Emaspedia dataset.
func ResetAndSeed(ctx context.Context, writeDB *sql.DB) error {
	tx, err := writeDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin seed tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	clearTables := []string{
		"catalog_products",
		"analytics_events",
		"live_events",
		"price_history",
		"gold_prices",
		"hero_content",
		"navigation_menus",
		"traffic_points",
		"traffic_range_meta",
		"traffic_channel_meta",
		"media_assets",
		"admin_profile",
		"site_settings",
		"branches",
		"testimonials",
		"contact_inquiries",
	}
	for _, tbl := range clearTables {
		if _, err := tx.ExecContext(ctx, "DELETE FROM "+tbl); err != nil {
			return fmt.Errorf("clear table %s: %w", tbl, err)
		}
	}

	if err := insertAllSeedData(ctx, tx); err != nil {
		return err
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit seed tx: %w", err)
	}
	return nil
}

func insertAllSeedData(ctx context.Context, tx *sql.Tx) error {
	if err := insertAdminProfile(ctx, tx); err != nil {
		return err
	}
	if err := insertMediaAssets(ctx, tx); err != nil {
		return err
	}
	if err := insertGoldPrices(ctx, tx); err != nil {
		return err
	}
	if err := insertPriceHistory(ctx, tx); err != nil {
		return err
	}
	if err := insertHeroContent(ctx, tx); err != nil {
		return err
	}
	if err := insertNavigationMenus(ctx, tx); err != nil {
		return err
	}
	if err := insertTrafficMetaAndPoints(ctx, tx); err != nil {
		return err
	}
	if err := insertSiteSettings(ctx, tx); err != nil {
		return err
	}
	if err := insertBranches(ctx, tx); err != nil {
		return err
	}
	if err := insertTestimonials(ctx, tx); err != nil {
		return err
	}
	return nil
}

func insertAdminProfile(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx,
		`INSERT INTO admin_profile (id, name, role) VALUES (1, ?, ?)`,
		"Raka Pratama", "Admin Pengelola Konten",
	)
	if err != nil {
		return fmt.Errorf("insert admin_profile: %w", err)
	}
	return nil
}

func insertMediaAssets(ctx context.Context, tx *sql.Tx) error {
	assets := []struct {
		id    string
		label string
		url   string
		order int
	}{
		{"media-hero", "Cabang Utama Emaspedia", imgHero, 1},
		{"media-goldbarlm", "Logam Mulia 24K", imgGoldbarLM, 2},
		{"media-ring22k", "Perhiasan Emas 22K", imgRing22k, 3},
		{"media-necklace18k", "Perhiasan Emas 18K", imgNecklace18, 4},
		{"media-bangle24k", "Koleksi Emas 24K", imgBangle24k, 5},
	}
	var placeholders strings.Builder
	args := make([]any, 0, len(assets)*4)
	for i, a := range assets {
		if i > 0 {
			placeholders.WriteString(", ")
		}
		placeholders.WriteString("(?, ?, ?, ?)")
		args = append(args, a.id, a.label, a.url, a.order)
	}
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO media_assets (id, label, url, sort_order) VALUES `+placeholders.String(),
		args...,
	); err != nil {
		return fmt.Errorf("insert media_assets: %w", err)
	}
	return nil
}

func insertGoldPrices(ctx context.Context, tx *sql.Tx) error {
	prices := []struct {
		id           string
		karat        string
		purityLabel  string
		purityRatio  float64
		category     string
		sellPrice    int64
		buybackPrice int64
		prevSell     int64
		showOnWeb    int
		locked       int
		order        int
		updatedAt    string
	}{
		// Logam Mulia (7 seri sesuai kalkulator & halaman harga emas)
		{"lm-antam-2026", "Antam 2026 - 2027", "Certicard baru", 0.9999, "Logam Mulia", 1485000, 1372000, 1472500, 1, 0, 1, "16 Des 2026, 09.15"},
		{"lm-antam-retro", "Antam Retro/Non-RM", "Kemasan tahun 2020 kebawah", 0.9999, "Logam Mulia", 1463000, 1351000, 1451000, 1, 0, 2, "16 Des 2026, 09.15"},
		{"lm-antam-old", "Antam Old", "Berbagai kemasan tahun 2025 kebawah", 0.9999, "Logam Mulia", 1440000, 1331000, 1428000, 1, 0, 3, "16 Des 2026, 09.15"},
		{"lm-harta-ubs", "Harta / UBS", "Galeri24 & ritel", 0.999, "Logam Mulia", 1455000, 1345000, 1443000, 1, 0, 4, "16 Des 2026, 09.15"},
		{"lm-galeri24", "Galeri24", "Segala jenis merk Galeri24 Pegadaian", 0.999, "Logam Mulia", 1448000, 1338000, 1436000, 1, 0, 5, "16 Des 2026, 09.15"},
		{"lm-brand-lain", "Brand lain", "Emas batangan berbagai merk kadar 99,99%", 0.999, "Logam Mulia", 1418000, 1310000, 1406000, 1, 0, 6, "16 Des 2026, 09.15"},
		{"lm-perak", "Perak", "Menerima Perak 99,99% dan Berbagai Kadar lainnya", 0.9999, "Logam Mulia", 32000, 27000, 31500, 1, 0, 7, "16 Des 2026, 09.15"},
		// Perhiasan (12 kadar karat sesuai kalkulator emaspedia)
		{"k24", "24K", "", 0.999, "Perhiasan", 1365000, 1262000, 1354000, 1, 0, 8, "16 Des 2026, 09.15"},
		{"k23", "23K", "", 0.958, "Perhiasan", 1308000, 1209000, 1297000, 1, 0, 9, "16 Des 2026, 09.15"},
		{"k22", "22K", "", 0.916, "Perhiasan", 1251000, 1157000, 1241000, 1, 0, 10, "16 Des 2026, 09.15"},
		{"k21", "21K", "", 0.875, "Perhiasan", 1194000, 1104000, 1184000, 1, 0, 11, "16 Des 2026, 09.15"},
		{"k20", "20K", "", 0.833, "Perhiasan", 1137000, 1052000, 1128000, 1, 0, 12, "16 Des 2026, 09.15"},
		{"k18", "18K", "", 0.75, "Perhiasan", 1024000, 947000, 1015000, 1, 0, 13, "16 Des 2026, 09.15"},
		{"k17", "17K", "", 0.708, "Perhiasan", 967000, 894000, 959000, 1, 0, 14, "16 Des 2026, 09.15"},
		{"k16", "16K", "", 0.667, "Perhiasan", 910000, 841000, 902000, 1, 0, 15, "16 Des 2026, 09.15"},
		{"k14", "14K", "", 0.585, "Perhiasan", 796000, 736000, 789000, 1, 0, 16, "16 Des 2026, 09.15"},
		{"k12", "12K", "", 0.50, "Perhiasan", 683000, 631000, 677000, 1, 0, 17, "16 Des 2026, 09.15"},
		{"k10", "10K", "", 0.417, "Perhiasan", 569000, 526000, 564000, 1, 0, 18, "16 Des 2026, 09.15"},
		{"k8", "8K", "", 0.333, "Perhiasan", 455000, 421000, 451000, 1, 0, 19, "16 Des 2026, 09.15"},
	}

	var placeholders strings.Builder
	args := make([]any, 0, len(prices)*12)
	for i, p := range prices {
		if i > 0 {
			placeholders.WriteString(", ")
		}
		placeholders.WriteString("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)")
		args = append(args,
			p.id, p.karat, p.purityLabel, p.purityRatio, p.category,
			p.sellPrice, p.buybackPrice, p.prevSell,
			p.showOnWeb, p.locked, p.order, p.updatedAt,
		)
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO gold_prices (
			id, karat, purity_label, purity_ratio, category,
			sell_price, buyback_price, previous_sell_price,
			show_on_web, locked_from_bulk, is_custom, sort_order, updated_at
		) VALUES `+placeholders.String(), args...,
	); err != nil {
		return fmt.Errorf("insert gold_prices: %w", err)
	}
	return nil
}

func insertPriceHistory(ctx context.Context, tx *sql.Tx) error {
	entries := []struct {
		id         string
		karatID    string
		timestamp  string
		adminName  string
		karat      string
		oldSell    int64
		newSell    int64
		oldBuyback int64
		newBuyback int64
		note       string
		createdAt  int64
	}{
		{
			"hist-1", "lm-antam-2026", "16 Des 2026, 09.15", "Raka Pratama", "Antam 2026 - 2027",
			1472500, 1485000, 1360000, 1372000,
			"Penyesuaian acuan harga emas 24K & buyback pagi", 1797412500000,
		},
		{
			"hist-2", "k22", "16 Des 2026, 09.15", "Raka Pratama", "22K",
			1241000, 1251000, 1147000, 1157000,
			"Sinkronisasi proporsional kadar perhiasan 22K", 1797412499000,
		},
		{
			"hist-3", "k18", "15 Des 2026, 15.30", "Nadia Kusuma", "18K",
			1015000, 1024000, 938000, 947000,
			"Pembaruan harga buyback perhiasan sesi sore", 1797348600000,
		},
	}

	var placeholders strings.Builder
	args := make([]any, 0, len(entries)*11)
	for i, e := range entries {
		if i > 0 {
			placeholders.WriteString(", ")
		}
		placeholders.WriteString("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
		args = append(args,
			e.id, e.karatID, e.timestamp, e.adminName, e.karat,
			e.oldSell, e.newSell, e.oldBuyback, e.newBuyback, e.note, e.createdAt,
		)
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO price_history (
			id, karat_id, timestamp, admin_name, karat,
			old_sell_price, new_sell_price, old_buyback_price, new_buyback_price,
			note, created_at
		) VALUES `+placeholders.String(), args...,
	); err != nil {
		return fmt.Errorf("insert price_history: %w", err)
	}
	return nil
}

func insertHeroContent(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, `
		INSERT INTO hero_content (
			id, announcement_enabled, announcement_text, headline, subheadline,
			primary_cta_label, secondary_cta_label, hero_image, show_live_price_strip, updated_at
		) VALUES (1, 0, ?, ?, ?, ?, ?, ?, 1, ?)`,
		"Harga buyback emas diperbarui harian pukul 09.00 WIB · Uji kadar XRF gratis di 4 cabang Emaspedia",
		"Kemilau yang abadi, nilai yang bertumbuh.",
		"Buyback emas & logam mulia, jual emas terpercaya. Sejak 2020, Emaspedia melayani Seturan, Godean, Magelang, dan Klaten dengan uji kadar XRF, harga transparan, serta standar kemurnian 99,99%.",
		"Lihat Harga Emas",
		"Hitung Emas",
		imgHero,
		"16 Des 2026, 09.15",
	)
	if err != nil {
		return fmt.Errorf("insert hero_content: %w", err)
	}
	return nil
}

func insertNavigationMenus(ctx context.Context, tx *sql.Tx) error {
	menus := []struct {
		id           string
		label        string
		path         string
		category     string
		clicks       int
		prevClicks   int
		avgDuration  int
		mobileShare  int
		visibleOnWeb int
		topSubAction string
		order        int
	}{
		{"menu-beranda", "Beranda", "/", "Utama", 0, 0, 0, 0, 1, "Lihat Ticker & Ringkasan Harga 24K", 1},
		{"menu-harga", "Harga Emas", "/harga-emas", "Utama", 0, 0, 0, 0, 1, "Cek Tabel Harga Beli & Buyback per Gram", 2},
		{"menu-kalkulator", "Kalkulator Emas", "/kalkulator", "Konversi", 0, 0, 0, 0, 1, "Simulasi Buyback Logam Mulia & Perhiasan", 3},
		{"menu-testimoni", "Testimoni", "/testimoni", "Informasi", 0, 0, 0, 0, 1, "Baca Ulasan Pelanggan Terverifikasi", 4},
		{"menu-cabang", "Lokasi Cabang", "/lokasi-cabang", "Konversi", 0, 0, 0, 0, 1, "Buka Google Maps & WhatsApp Cabang", 5},
		{"menu-tentang", "Tentang Kami", "/tentang", "Informasi", 0, 0, 0, 0, 1, "Pelajari Proses Uji Kadar XRF", 6},
		{"menu-kontak", "Kontak", "/kontak", "Konversi", 0, 0, 0, 0, 1, "Kirim Formulir & Konsultasi WhatsApp", 7},
	}

	var placeholders strings.Builder
	args := make([]any, 0, len(menus)*11)
	for i, m := range menus {
		if i > 0 {
			placeholders.WriteString(", ")
		}
		placeholders.WriteString("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
		args = append(args,
			m.id, m.label, m.path, m.category, m.clicks, m.prevClicks,
			m.avgDuration, m.mobileShare, m.visibleOnWeb, m.topSubAction, m.order,
		)
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO navigation_menus (
			id, label, path, category, clicks, prev_clicks,
			avg_duration_sec, mobile_share_pct, visible_on_web, top_sub_action, sort_order
		) VALUES `+placeholders.String(), args...,
	); err != nil {
		return fmt.Errorf("insert navigation_menus: %w", err)
	}
	return nil
}

func insertSiteSettings(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, `
		INSERT INTO site_settings (
			id, brand_name, tagline, established, description,
			address, phone_display, phone_href, whatsapp_display, whatsapp_href,
			email, operational_hours, showroom_hours, maps_url,
			instagram_url, tiktok_url, facebook_url, updated_at, customization_json
		) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}')`,
		"Emaspedia",
		"Buyback Emas & Logam Mulia",
		"2020",
		"Buyback emas & logam mulia, jual emas terpercaya. Sejak 2020, Emaspedia melayani Seturan, Godean, Magelang, dan Klaten dengan uji kadar XRF, harga transparan, serta layanan buyback yang adil.",
		"Kios Emaspedia Seturan, Jl. Selokan Mataram, Kledokan, Caturtunggal, Kec. Depok, Kabupaten Sleman, DIY 55281",
		"0895-2917-7177",
		"+6289529177177",
		"0895-2917-7177",
		"6289529177177",
		"emaspedia38@gmail.com",
		"Seturan · Senin – Jumat, 09.30 – 19.00 WIB",
		"Sabtu 09.30 – 18.00 · Minggu 09.30 – 17.00 WIB",
		"https://maps.app.goo.gl/pgEvxEXUZeGoVT52A?g_st=ac",
		"https://instagram.com/emaspedia",
		"https://tiktok.com/@emaspedia",
		"https://www.facebook.com/emaspediaCom",
		"16 Des 2026, 09.15",
	)
	if err != nil {
		return fmt.Errorf("insert site_settings: %w", err)
	}
	return nil
}

func insertBranches(ctx context.Context, tx *sql.Tx) error {
	type hourItem struct {
		Days string `json:"days"`
		Time string `json:"time"`
	}
	branches := []struct {
		id          string
		name        string
		shortName   string
		city        string
		region      string
		address     string
		addressNote string
		hours       []hourItem
		whatsapp    string
		waHref      string
		mapsURL     string
		tag         string
		isFlagship  int
		order       int
	}{
		{
			id:         "branch-seturan",
			name:       "Kios Emaspedia Seturan",
			shortName:  "Seturan",
			city:       "Seturan, Sleman",
			region:     "Sleman",
			address:    "Jl. Selokan Mataram, Kledokan, Caturtunggal, Kec. Depok, Kabupaten Sleman, Daerah Istimewa Yogyakarta 55281",
			hours:      []hourItem{{"Senin – Jumat", "09.30 – 19.00"}, {"Sabtu", "09.30 – 18.00"}, {"Minggu", "09.30 – 17.00"}},
			whatsapp:   "0895-2917-7177",
			waHref:     "6289529177177",
			mapsURL:    "https://maps.app.goo.gl/pgEvxEXUZeGoVT52A?g_st=ac",
			tag:        "Cabang Utama",
			isFlagship: 1,
			order:      1,
		},
		{
			id:         "branch-godean",
			name:       "Emaspedia Godean",
			shortName:  "Godean",
			city:       "Godean, Sleman",
			region:     "Sleman",
			address:    "Jl. Godean – Ngapak – Kentheng KM 7,5, Area Sawah, Sidomoyo, Kec. Godean, Kabupaten Sleman, DIY",
			hours:      []hourItem{{"Senin – Sabtu", "09.30 – 17.00"}},
			whatsapp:   "0851-8700-5700",
			waHref:     "6285187005700",
			mapsURL:    "https://maps.app.goo.gl/Gp8zeP9dQR6v8iLi9",
			tag:        "Cabang Resmi",
			isFlagship: 0,
			order:      2,
		},
		{
			id:         "branch-magelang",
			name:       "Emaspedia Magelang",
			shortName:  "Magelang",
			city:       "Magelang",
			region:     "Magelang",
			address:    "Jl. Ahmad Yani No. 212, Kedungsari, Kec. Magelang Utara, Kota Magelang, Jawa Tengah 56116",
			hours:      []hourItem{{"Senin – Jumat", "09.00 – 19.00"}, {"Sabtu – Minggu", "09.00 – 17.00"}},
			whatsapp:   "0897-7508-989",
			waHref:     "628977508989",
			mapsURL:    "https://maps.app.goo.gl/DrBXosUjTf1KRRbs8?g_st=ic",
			tag:        "Cabang Resmi",
			isFlagship: 0,
			order:      3,
		},
		{
			id:          "branch-klaten",
			name:        "Emaspedia Klaten",
			shortName:   "Klaten",
			city:        "Klaten",
			region:      "Klaten",
			address:     "Jl. Dr. Setiabudi No. 181, Morangan, Karanganom, Kec. Klaten Utara, Kabupaten Klaten, Jawa Tengah",
			addressNote: "Pertigaan Pohon Ringin MAN 1 Klaten, jalan ke utara 300 m, kanan jalan.",
			hours:       []hourItem{{"Senin – Jumat", "09.00 – 19.00"}, {"Sabtu", "09.00 – 17.00"}},
			whatsapp:    "0851-2257-7577",
			waHref:      "6285122577577",
			mapsURL:     "https://share.google/3sgdxIo7yYxAx0hXB",
			tag:         "Cabang Resmi",
			isFlagship:  0,
			order:       4,
		},
	}

	now := time.Now().UnixMilli()
	var placeholders strings.Builder
	args := make([]any, 0, len(branches)*15)
	for i, b := range branches {
		hoursBytes, err := json.Marshal(b.hours)
		if err != nil {
			return fmt.Errorf("marshal branch hours %s: %w", b.id, err)
		}
		if i > 0 {
			placeholders.WriteString(", ")
		}
		placeholders.WriteString("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)")
		args = append(args,
			b.id, b.name, b.shortName, b.city, b.region, b.address, b.addressNote,
			string(hoursBytes), b.whatsapp, b.waHref, b.mapsURL, b.tag,
			b.isFlagship, b.order, now+int64(b.order),
		)
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO branches (
			id, name, short_name, city, region, address, address_note,
			hours_json, whatsapp, whatsapp_href, maps_url, tag,
			is_flagship, show_on_web, sort_order, created_at
		) VALUES `+placeholders.String(), args...,
	); err != nil {
		return fmt.Errorf("insert branches: %w", err)
	}
	return nil
}

func insertTestimonials(ctx context.Context, tx *sql.Tx) error {
	items := []struct {
		id          string
		name        string
		role        string
		city        string
		branch      string
		rating      int
		quote       string
		highlight   string
		dateLabel   string
		avatarIndex int
		order       int
	}{
		{
			"testi-1", "Anindya Prameswari", "Pengusaha", "Sleman", "Seturan", 5,
			"Saya membeli emas batangan pertama di Emaspedia tiga tahun lalu dan prosesnya masih terasa istimewa hingga kini. Penjelasan kadar, sertifikat, sampai simulasi buyback disampaikan dengan sangat transparan.",
			"Pelayanan yang sabar dan sangat transparan.", "November 2026", 1, 1,
		},
		{
			"testi-2", "Raka Wijaya", "Arsitek", "Sleman", "Godean", 5,
			"Sebagai pembeli pemula, saya tidak pernah merasa didorong untuk membeli lebih banyak. Tim Emaspedia justru membantu saya memahami perbedaan kadar dan cara menyimpan emas dengan benar.",
			"Tempat terbaik untuk belajar sebelum berinvestasi.", "Oktober 2026", 2, 2,
		},
		{
			"testi-3", "Sinta Maharani", "Konsultan Keuangan", "Magelang", "Magelang", 5,
			"Harga buyback-nya jelas dan tidak berbelit. Saya menjual sebagian koleksi untuk kebutuhan renovasi, dan dana masuk di hari yang sama. Ini standar layanan yang saya harapkan dari brand premium.",
			"Buyback cepat, adil, dan tanpa biaya tersembunyi.", "November 2026", 3, 3,
		},
		{
			"testi-4", "Dimas Aditya", "Dosen", "Klaten", "Klaten", 4,
			"Ruangan cabangnya tenang dan privat, sangat nyaman untuk berdiskusi. Proses uji kadar XRF-nya juga terbuka, jadi saya tahu persis nilai emas saya. Satu-satunya catatan, saya berharap jadwal konsultasi akhir pekan bisa lebih panjang.",
			"Cabang privat dengan proses uji kadar yang terbuka.", "September 2026", 4, 4,
		},
		{
			"testi-5", "Nadia Kusuma", "Dokter", "Sleman", "Seturan", 5,
			"Saya mengoleksi perhiasan emas untuk dikenakan sehari-hari, dan kualitas finishing-nya luar biasa. Sertifikat digital memudahkan saya merapikan koleksi dan keluarga besar juga bisa melihat riwayat kepemilikannya.",
			"Kualitas finishing yang benar-benar premium.", "Agustus 2026", 5, 5,
		},
		{
			"testi-6", "Bagas Pratama", "Wirausaha", "Sleman", "Godean", 5,
			"Layanan konsultasi investasinya membantu sekali. Saya diberikan perbandingan produk, bukan janji keuntungan. Emaspedia terasa seperti penasihat keuangan yang bisa dipercaya untuk jangka panjang.",
			"Dipercaya karena jujur dan tidak berlebihan.", "Juli 2026", 6, 6,
		},
	}

	now := time.Now().UnixMilli()
	var placeholders strings.Builder
	args := make([]any, 0, len(items)*12)
	for i, t := range items {
		if i > 0 {
			placeholders.WriteString(", ")
		}
		placeholders.WriteString("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)")
		args = append(args,
			t.id, t.name, t.role, t.city, t.branch, t.rating, t.quote, t.highlight,
			t.dateLabel, t.avatarIndex, t.order, now+int64(t.order),
		)
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO testimonials (
			id, name, role, city, branch, rating, quote, highlight,
			date_label, avatar_index, show_on_web, sort_order, created_at
		) VALUES `+placeholders.String(), args...,
	); err != nil {
		return fmt.Errorf("insert testimonials: %w", err)
	}
	return nil
}

func insertTrafficMetaAndPoints(ctx context.Context, tx *sql.Tx) error {
	ranges := []struct {
		key       string
		label     string
		factor    float64
		prevDelta float64
		order     int
	}{
		{"today", "Hari Ini", 1.0, 0.0, 1},
		{"7d", "7 Hari", 1.0, 0.0, 2},
		{"30d", "30 Hari", 1.0, 0.0, 3},
		{"90d", "90 Hari", 1.0, 0.0, 4},
	}
	var rangePlaceholders strings.Builder
	rangeArgs := make([]any, 0, len(ranges)*5)
	for i, r := range ranges {
		if i > 0 {
			rangePlaceholders.WriteString(", ")
		}
		rangePlaceholders.WriteString("(?, ?, ?, ?, ?)")
		rangeArgs = append(rangeArgs, r.key, r.label, r.factor, r.prevDelta, r.order)
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO traffic_range_meta (range_key, label, scale_factor, prev_delta_pct, sort_order)
		VALUES `+rangePlaceholders.String(), rangeArgs...,
	); err != nil {
		return fmt.Errorf("insert traffic_range_meta: %w", err)
	}

	channels := []struct {
		key   string
		label string
		ratio float64
		order int
	}{
		{"all", "Semua Kanal", 1.0, 1},
		{"organic", "Pencarian & Langsung", 1.0, 2},
		{"instagram", "Instagram", 1.0, 3},
		{"whatsapp", "WhatsApp", 1.0, 4},
	}
	var chanPlaceholders strings.Builder
	chanArgs := make([]any, 0, len(channels)*4)
	for i, c := range channels {
		if i > 0 {
			chanPlaceholders.WriteString(", ")
		}
		chanPlaceholders.WriteString("(?, ?, ?, ?)")
		chanArgs = append(chanArgs, c.key, c.label, c.ratio, c.order)
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO traffic_channel_meta (channel_key, label, ratio, sort_order)
		VALUES `+chanPlaceholders.String(), chanArgs...,
	); err != nil {
		return fmt.Errorf("insert traffic_channel_meta: %w", err)
	}
	return nil
}
