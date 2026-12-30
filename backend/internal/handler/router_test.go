package handler_test

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"emaspedia-backend/internal/cache"
	"emaspedia-backend/internal/db"
	"emaspedia-backend/internal/handler"
	"emaspedia-backend/internal/model"
	"emaspedia-backend/internal/repository"
	"emaspedia-backend/internal/seed"
	"emaspedia-backend/internal/service"
)

func setupTestServer(t *testing.T) http.Handler {
	t.Helper()
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "test.db")
	store, err := db.Open(ctx, dbPath)
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	t.Cleanup(func() { _ = store.Close() })

	if err := seed.SeedIfEmpty(ctx, store.WriteDB); err != nil {
		t.Fatalf("seed db: %v", err)
	}
	if err := seed.SeedAdminUsersIfEmpty(ctx, store.WriteDB, "Admin123!"); err != nil {
		t.Fatalf("seed admin users: %v", err)
	}

	memCache := cache.NewStore()
	repo := repository.NewRepository(store.ReadDB, store.WriteDB)
	svc := service.NewDashboardService(repo, store.WriteDB, memCache)
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))

	assetsDir := filepath.Join("..", "..", "assets")
	return handler.NewRouter(svc, assetsDir, []string{"http://localhost:3000"}, false, logger)
}

func doReq(t *testing.T, r http.Handler, method, path string, body any, headers ...[2]string) *httptest.ResponseRecorder {
	t.Helper()
	return doAuthReq(t, r, nil, method, path, body, headers...)
}

func doAuthReq(t *testing.T, r http.Handler, cookie *http.Cookie, method, path string, body any, headers ...[2]string) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("encode body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if cookie != nil {
		req.AddCookie(cookie)
	}
	for _, h := range headers {
		req.Header.Set(h[0], h[1])
	}
	rr := httptest.NewRecorder()
	r.ServeHTTP(rr, req)
	return rr
}

func loginAsAdmin(t *testing.T, r http.Handler, email, password string) *http.Cookie {
	t.Helper()
	rr := doReq(t, r, http.MethodPost, "/api/v1/auth/login", model.LoginRequest{
		Email:    email,
		Password: password,
	})
	if rr.Code != http.StatusOK {
		t.Fatalf("login failed (%s): %d %s", email, rr.Code, rr.Body.String())
	}
	cookies := rr.Result().Cookies()
	for _, c := range cookies {
		if c.Name == "emaspedia_session" {
			return c
		}
	}
	t.Fatal("expected emaspedia_session cookie after login")
	return nil
}

func TestHealthAndBootstrapAndETag(t *testing.T) {
	r := setupTestServer(t)

	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/healthz"},
		{http.MethodGet, "/health"},
		{http.MethodGet, "/healthy"},
		{http.MethodHead, "/healthy"},
		{http.MethodGet, "/api/v1/healthy"},
	} {
		healthRR := doReq(t, r, tc.method, tc.path, nil)
		if healthRR.Code != http.StatusOK {
			t.Fatalf("expected 200 on %s %s, got %d", tc.method, tc.path, healthRR.Code)
		}
		if tc.method == http.MethodGet && tc.path == "/healthy" {
			var body struct {
				Status  string `json:"status"`
				Healthy bool   `json:"healthy"`
				Storage string `json:"storage"`
			}
			if err := json.Unmarshal(healthRR.Body.Bytes(), &body); err != nil {
				t.Fatalf("unmarshal /healthy: %v", err)
			}
			if body.Status != "ok" || !body.Healthy || body.Storage == "" {
				t.Fatalf("unexpected /healthy body: %+v", body)
			}
		}
	}

	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	rr := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("expected 200 on bootstrap, got %d: %s", rr.Code, rr.Body.String())
	}

	etag := rr.Header().Get("ETag")
	if etag == "" {
		t.Fatal("expected ETag header on bootstrap response")
	}

	var boot model.DashboardBootstrap
	if err := json.Unmarshal(rr.Body.Bytes(), &boot); err != nil {
		t.Fatalf("unmarshal bootstrap: %v", err)
	}
	if len(boot.GoldPrices) != 19 {
		t.Fatalf("expected 19 gold prices, got %d", len(boot.GoldPrices))
	}
	if len(boot.PriceHistory) != 3 {
		t.Fatalf("expected 3 price history rows, got %d", len(boot.PriceHistory))
	}
	if len(boot.CatalogProducts) != 0 {
		t.Fatalf("expected 0 catalog products, got %d", len(boot.CatalogProducts))
	}
	if len(boot.Menus) != 7 {
		t.Fatalf("expected 7 menus, got %d", len(boot.Menus))
	}
	if len(boot.Branches) != 4 {
		t.Fatalf("expected 4 branches, got %d", len(boot.Branches))
	}
	if len(boot.Testimonials) != 6 {
		t.Fatalf("expected 6 testimonials, got %d", len(boot.Testimonials))
	}
	if len(boot.ContactInquiries) != 0 {
		t.Fatalf("expected 0 seeded contact inquiries, got %d", len(boot.ContactInquiries))
	}
	if boot.UnreadInquiriesCount != 0 {
		t.Fatalf("expected 0 unread inquiries, got %d", boot.UnreadInquiriesCount)
	}
	if len(boot.MediaPresets) != 5 {
		t.Fatalf("expected 5 media presets, got %d", len(boot.MediaPresets))
	}
	if len(boot.Insights.Series) != 7 {
		t.Fatalf("expected 7 traffic points for 7d range, got %d", len(boot.Insights.Series))
	}
	if boot.Insights.Totals.Visitors != 0 {
		t.Fatalf("expected 0 actual visitors on fresh db, got %d", boot.Insights.Totals.Visitors)
	}

	rr304 := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil, [2]string{"If-None-Match", etag})
	if rr304.Code != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified for matching ETag, got %d", rr304.Code)
	}
}

func TestInsightsFilteringAndCSVExport(t *testing.T) {
	r := setupTestServer(t)
	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	// 1. Fresh DB starts cleanly with 0 actual events
	for _, tc := range []struct {
		rangeKey string
		points   int
	}{
		{"today", 8},
		{"7d", 7},
		{"30d", 6},
		{"90d", 6},
	} {
		rr := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/insights?range="+tc.rangeKey+"&channel=organic", nil)
		if rr.Code != http.StatusOK {
			t.Fatalf("insights %s failed: %d", tc.rangeKey, rr.Code)
		}
		var resp model.InsightsResponse
		if err := json.Unmarshal(rr.Body.Bytes(), &resp); err != nil {
			t.Fatalf("unmarshal insights: %v", err)
		}
		if len(resp.Series) != tc.points {
			t.Fatalf("range %s: expected %d series points, got %d", tc.rangeKey, tc.points, len(resp.Series))
		}
		if resp.Totals.Visitors != 0 || resp.Totals.TotalClicks != 0 {
			t.Fatalf("range %s: expected 0 visitors/clicks on fresh db, got %+v", tc.rangeKey, resp.Totals)
		}
	}

	// 2. Record real storefront telemetry events and verify aggregation
	for _, ev := range []model.TrackAnalyticsEventRequest{
		{EventType: "page_view", VisitorID: "vis-1", SessionID: "ses-1", Path: "/harga-emas", Channel: "organic", DeviceType: "mobile"},
		{EventType: "menu_click", VisitorID: "vis-1", SessionID: "ses-1", Path: "/harga-emas", MenuID: "menu-harga", MenuLabel: "Harga Emas", Channel: "organic", DeviceType: "mobile"},
		{EventType: "price_check", VisitorID: "vis-1", SessionID: "ses-1", Path: "/harga-emas", MenuID: "menu-harga", MenuLabel: "Cek Halaman Harga Emas", Channel: "organic", DeviceType: "mobile"},
		{EventType: "whatsapp_click", VisitorID: "vis-1", SessionID: "ses-1", Path: "/harga-emas", MenuID: "menu-harga", MenuLabel: "Konsultasi WhatsApp", Channel: "organic", DeviceType: "mobile"},
		{EventType: "page_duration", VisitorID: "vis-1", SessionID: "ses-1", Path: "/harga-emas", MenuID: "menu-harga", Channel: "organic", DeviceType: "mobile", DurationSec: 45},
	} {
		trackRR := doReq(t, r, http.MethodPost, "/api/v1/public/events/track", ev)
		if trackRR.Code != http.StatusCreated {
			t.Fatalf("track event %s failed: %d %s", ev.EventType, trackRR.Code, trackRR.Body.String())
		}
	}

	actualRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/insights?range=7d&channel=organic", nil)
	if actualRR.Code != http.StatusOK {
		t.Fatalf("actual insights failed: %d", actualRR.Code)
	}
	var actual model.InsightsResponse
	_ = json.Unmarshal(actualRR.Body.Bytes(), &actual)
	if actual.Totals.Visitors != 1 || actual.Totals.TotalClicks != 1 || actual.Totals.PriceChecks != 1 || actual.Totals.WhatsappLeads != 1 {
		t.Fatalf("unexpected actual totals: %+v", actual.Totals)
	}
	var hargaMenu *model.ComputedMenuClickItem
	for i := range actual.Menus {
		if actual.Menus[i].ID == "menu-harga" {
			hargaMenu = &actual.Menus[i]
			break
		}
	}
	if hargaMenu == nil || hargaMenu.MobileSharePct != 100 || hargaMenu.AvgDurationSec != 45 {
		t.Fatalf("unexpected menu-harga actual metrics: %+v", hargaMenu)
	}

	// 3. Additional menu clicks across multiple menus must each increment independently
	for _, ev := range []model.TrackAnalyticsEventRequest{
		{EventType: "menu_click", VisitorID: "vis-1", SessionID: "ses-1", Path: "/kalkulator", MenuID: "menu-kalkulator", MenuLabel: "Kalkulator Emas", Channel: "organic", DeviceType: "mobile"},
		{EventType: "menu_click", VisitorID: "vis-1", SessionID: "ses-1", Path: "/kontak", MenuID: "menu-kontak", MenuLabel: "Kontak", Channel: "organic", DeviceType: "mobile"},
	} {
		if tr := doReq(t, r, http.MethodPost, "/api/v1/public/events/track", ev); tr.Code != http.StatusCreated {
			t.Fatalf("track %s failed: %d", ev.MenuID, tr.Code)
		}
	}
	multiRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/insights?range=7d&channel=organic", nil)
	var multi model.InsightsResponse
	_ = json.Unmarshal(multiRR.Body.Bytes(), &multi)
	if multi.Totals.TotalClicks != 3 {
		t.Fatalf("expected totalClicks 3 across 3 menus, got %d", multi.Totals.TotalClicks)
	}
	seenMenus := make(map[string]int)
	for _, m := range multi.Menus {
		if m.ID == "menu-harga" || m.ID == "menu-kalkulator" || m.ID == "menu-kontak" {
			seenMenus[m.ID] = m.ScaledClicks
			if m.ScaledClicks != 1 || m.LiveBonus != 1 {
				t.Fatalf("expected %s scaledClicks=1 and liveBonus=1, got scaled=%d bonus=%d", m.ID, m.ScaledClicks, m.LiveBonus)
			}
		}
	}
	if len(seenMenus) != 3 {
		t.Fatalf("expected all 3 clicked menus in insights, got %+v", seenMenus)
	}

	csvRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/insights/export?range=7d&channel=all", nil)
	if csvRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on export, got %d", csvRR.Code)
	}
	if ct := csvRR.Header().Get("Content-Type"); !strings.Contains(ct, "text/csv") {
		t.Fatalf("unexpected content-type: %s", ct)
	}
	body := csvRR.Body.Bytes()
	if !bytes.HasPrefix(body, []byte{0xEF, 0xBB, 0xBF}) {
		t.Fatal("expected UTF-8 BOM in exported CSV")
	}
	if !strings.Contains(string(body), "Nama Menu,Path URL,Kategori") {
		t.Fatalf("unexpected CSV header: %s", string(body))
	}
}

func TestPublishPricesCustomKaratAndRevert(t *testing.T) {
	r := setupTestServer(t)
	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	bootRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap", nil)
	var boot model.DashboardBootstrap
	if err := json.Unmarshal(bootRR.Body.Bytes(), &boot); err != nil {
		t.Fatalf("unmarshal bootstrap: %v", err)
	}

	updated := make([]model.GoldKaratPrice, len(boot.GoldPrices))
	copy(updated, boot.GoldPrices)
	orig24Sell := updated[0].SellPrice
	updated[0].SellPrice = orig24Sell + 15000

	custom := model.GoldKaratPrice{
		ID:             "karat-custom-23k",
		Karat:          "23K",
		PurityLabel:    "95,8% Kadar 958",
		PurityRatio:    0.958,
		Category:       "Perhiasan",
		SellPrice:      1580000,
		BuybackPrice:   1465000,
		ShowOnWeb:      true,
		LockedFromBulk: false,
	}
	updated = append(updated, custom)

	pubRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: updated,
		Note:   "Test update & custom karat",
	})
	if pubRR.Code != http.StatusOK {
		t.Fatalf("publish failed: %d %s", pubRR.Code, pubRR.Body.String())
	}

	var pubResp model.PublishPricesResponse
	if err := json.Unmarshal(pubRR.Body.Bytes(), &pubResp); err != nil {
		t.Fatalf("unmarshal publish response: %v", err)
	}
	if len(pubResp.GoldPrices) != 20 {
		t.Fatalf("expected 20 karats after custom add, got %d", len(pubResp.GoldPrices))
	}
	if pubResp.GoldPrices[0].PreviousSellPrice != orig24Sell {
		t.Fatalf("expected previousSellPrice %d, got %d", orig24Sell, pubResp.GoldPrices[0].PreviousSellPrice)
	}
	if len(pubResp.PriceHistory) != 4 {
		t.Fatalf("expected 4 history entries, got %d", len(pubResp.PriceHistory))
	}

	prodRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/catalog", model.CreateCatalogProductRequest{
		Name:        "Cincin 23K Test",
		Category:    "Cincin",
		KaratID:     "karat-custom-23k",
		WeightGrams: 3.0,
		MakingFee:   200000,
		StockStatus: "Tersedia",
	})
	if prodRR.Code != http.StatusCreated {
		t.Fatalf("create product with custom karat failed: %d %s", prodRR.Code, prodRR.Body.String())
	}
	var createdProd model.CatalogProduct
	_ = json.Unmarshal(prodRR.Body.Bytes(), &createdProd)

	delFailRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: pubResp.GoldPrices[:19],
		Note:   "Should fail because karat is in use",
	})
	if delFailRR.Code != http.StatusConflict {
		t.Fatalf("expected 409 Conflict when deleting referenced custom karat, got %d", delFailRR.Code)
	}

	if rr := doAuthReq(t, r, cookie, http.MethodDelete, "/api/v1/catalog/"+createdProd.ID, nil); rr.Code != http.StatusNoContent {
		t.Fatalf("delete product failed: %d", rr.Code)
	}
	delOkRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: pubResp.GoldPrices[:19],
		Note:   "Remove unused custom karat",
	})
	if delOkRR.Code != http.StatusOK {
		t.Fatalf("expected 200 removing unused custom karat, got %d: %s", delOkRR.Code, delOkRR.Body.String())
	}

	latestHistID := pubResp.PriceHistory[0].ID
	revRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/prices/history/"+latestHistID+"/revert", nil)
	if revRR.Code != http.StatusOK {
		t.Fatalf("revert failed: %d %s", revRR.Code, revRR.Body.String())
	}
	var revResp model.PublishPricesResponse
	_ = json.Unmarshal(revRR.Body.Bytes(), &revResp)
	if revResp.GoldPrices[0].SellPrice != orig24Sell {
		t.Fatalf("expected reverted price %d, got %d", orig24Sell, revResp.GoldPrices[0].SellPrice)
	}
}

func TestHeroMenusCatalogEventsAndResetSeed(t *testing.T) {
	r := setupTestServer(t)
	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	heroRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/content/hero", model.HeroContentConfig{
		AnnouncementEnabled: false,
		AnnouncementText:    "Promo Baru",
		Headline:            "Headline Baru",
		Subheadline:         "Subheadline Baru",
		PrimaryCtaLabel:     "Cek Harga",
		SecondaryCtaLabel:   "Katalog",
		HeroImage:           "/assets/images/hero_gold_atelier_1797324171065.jpg",
		ShowLivePriceStrip:  true,
	})
	if heroRR.Code != http.StatusOK {
		t.Fatalf("save hero failed: %d %s", heroRR.Code, heroRR.Body.String())
	}

	newLabel := "Harga Emas Live"
	visible := false
	menuRR := doAuthReq(t, r, cookie, http.MethodPatch, "/api/v1/menus/menu-harga", model.PatchMenuRequest{
		Label:        &newLabel,
		VisibleOnWeb: &visible,
	})
	if menuRR.Code != http.StatusOK {
		t.Fatalf("patch menu failed: %d", menuRR.Code)
	}

	clickRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/events/menu-click", model.TrackMenuClickRequest{
		MenuID:    "menu-harga",
		MenuLabel: "Harga Emas Live",
		Source:    "Pratinjau Live",
	})
	if clickRR.Code != http.StatusCreated {
		t.Fatalf("track menu click failed: %d", clickRR.Code)
	}

	insRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/insights?range=7d&channel=all", nil)
	var ins model.InsightsResponse
	_ = json.Unmarshal(insRR.Body.Bytes(), &ins)
	if len(ins.LiveEvents) != 1 {
		t.Fatalf("expected 1 live event, got %d", len(ins.LiveEvents))
	}
	var foundMenu bool
	for _, m := range ins.Menus {
		if m.ID == "menu-harga" {
			foundMenu = true
			if m.LiveBonus != 1 {
				t.Fatalf("expected liveBonus 1 for menu-harga, got %d", m.LiveBonus)
			}
		}
	}
	if !foundMenu {
		t.Fatal("menu-harga not found in insights")
	}

	prodCreateRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/catalog", model.CreateCatalogProductRequest{
		Name:        "Antam Test 5g",
		Category:    "Logam Mulia",
		KaratID:     "lm-antam-2026",
		WeightGrams: 5.0,
		MakingFee:   50000,
		StockStatus: "Tersedia",
	})
	if prodCreateRR.Code != http.StatusCreated {
		t.Fatalf("create catalog product failed: %d %s", prodCreateRR.Code, prodCreateRR.Body.String())
	}
	var createdProd model.CatalogProduct
	_ = json.Unmarshal(prodCreateRR.Body.Bytes(), &createdProd)

	const workers = 12
	var wg sync.WaitGroup
	wg.Add(workers)
	for i := 0; i < workers; i++ {
		go func() {
			defer wg.Done()
			rr := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/events/product-click", model.TrackProductClickRequest{
				ProductID: createdProd.ID,
			})
			if rr.Code != http.StatusOK {
				t.Errorf("concurrent product click failed: %d", rr.Code)
			}
		}()
	}
	wg.Wait()

	catRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/catalog", nil)
	var prods []model.CatalogProduct
	_ = json.Unmarshal(catRR.Body.Bytes(), &prods)
	for _, p := range prods {
		if p.ID == createdProd.ID && p.ClicksCount != workers {
			t.Fatalf("expected %s clicks %d, got %d", createdProd.ID, workers, p.ClicksCount)
		}
	}

	resetRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/admin/reset-seed", nil)
	if resetRR.Code != http.StatusOK {
		t.Fatalf("reset seed failed: %d %s", resetRR.Code, resetRR.Body.String())
	}
	var resetBoot model.DashboardBootstrap
	_ = json.Unmarshal(resetRR.Body.Bytes(), &resetBoot)
	if resetBoot.HeroContent.Headline != "Rekomendasi Tempat Jual Emas Berani Harga Tinggi" {
		t.Fatalf("hero headline not reset: %s", resetBoot.HeroContent.Headline)
	}
	if len(resetBoot.LiveEvents) != 0 {
		t.Fatalf("expected 0 live events after reset, got %d", len(resetBoot.LiveEvents))
	}
}

func TestPublicEndpointsAndEmaspediaContentCRUD(t *testing.T) {
	r := setupTestServer(t)

	// 1. Public site-data is accessible without auth and supports ETag 304
	pubRR := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil)
	if pubRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on public site-data, got %d: %s", pubRR.Code, pubRR.Body.String())
	}
	pubEtag := pubRR.Header().Get("ETag")
	if pubEtag == "" {
		t.Fatal("expected ETag on public site-data")
	}
	var pubData model.PublicSiteData
	if err := json.Unmarshal(pubRR.Body.Bytes(), &pubData); err != nil {
		t.Fatalf("unmarshal public site-data: %v", err)
	}
	if len(pubData.Menus) != 7 || len(pubData.GoldPrices) != 19 || len(pubData.Branches) != 4 || len(pubData.Testimonials) != 6 {
		t.Fatalf("unexpected public site-data counts: menus=%d prices=%d branches=%d testi=%d",
			len(pubData.Menus), len(pubData.GoldPrices), len(pubData.Branches), len(pubData.Testimonials))
	}
	if pubData.Site.BrandName != "Emaspedia" {
		t.Fatalf("expected brandName Emaspedia, got %q", pubData.Site.BrandName)
	}

	pub304 := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil, [2]string{"If-None-Match", pubEtag})
	if pub304.Code != http.StatusNotModified {
		t.Fatalf("expected 304 for matching public ETag, got %d", pub304.Code)
	}

	// 2. Public menu click tracking increments insights with source "Website Publik"
	clickRR := doReq(t, r, http.MethodPost, "/api/v1/public/events/menu-click", model.TrackMenuClickRequest{
		MenuID:    "menu-kalkulator",
		MenuLabel: "Kalkulator Emas",
	})
	if clickRR.Code != http.StatusCreated {
		t.Fatalf("expected 201 on public menu click, got %d: %s", clickRR.Code, clickRR.Body.String())
	}
	var ev model.LiveEventLog
	_ = json.Unmarshal(clickRR.Body.Bytes(), &ev)
	if ev.Source != "Website Publik" {
		t.Fatalf("expected source 'Website Publik', got %q", ev.Source)
	}

	// 3. Public contact form creates inquiry visible to admin
	badContactRR := doReq(t, r, http.MethodPost, "/api/v1/public/contact", model.CreatePublicContactRequest{
		Name:     "Tari Maharani",
		Whatsapp: "abc123",
		Subject:  "Konsultasi Buyback 10 Gram",
		Message:  "Saya ingin menanyakan harga buyback Antam 2026 10 gram hari ini.",
	})
	if badContactRR.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on invalid whatsapp contact, got %d: %s", badContactRR.Code, badContactRR.Body.String())
	}

	contactRR := doReq(t, r, http.MethodPost, "/api/v1/public/contact", model.CreatePublicContactRequest{
		Name:     "Tari Maharani",
		Whatsapp: "0812-9988-7766",
		Subject:  "Konsultasi Buyback 10 Gram",
		Message:  "Saya ingin menanyakan harga buyback Antam 2026 10 gram hari ini.",
	})
	if contactRR.Code != http.StatusCreated {
		t.Fatalf("expected 201 on public contact, got %d: %s", contactRR.Code, contactRR.Body.String())
	}
	var createdInq model.ContactInquiry
	_ = json.Unmarshal(contactRR.Body.Bytes(), &createdInq)
	if createdInq.Whatsapp != "0812-9988-7766" {
		t.Fatalf("expected created inquiry whatsapp 0812-9988-7766, got %q", createdInq.Whatsapp)
	}

	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	insRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/insights?range=7d&channel=all", nil)
	var ins model.InsightsResponse
	_ = json.Unmarshal(insRR.Body.Bytes(), &ins)
	var calcFound bool
	for _, m := range ins.Menus {
		if m.ID == "menu-kalkulator" && m.LiveBonus == 1 {
			calcFound = true
		}
	}
	if !calcFound {
		t.Fatal("expected menu-kalkulator liveBonus=1 after public click")
	}

	inqListRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/inquiries", nil)
	if inqListRR.Code != http.StatusOK {
		t.Fatalf("list inquiries failed: %d", inqListRR.Code)
	}
	var inqs []model.ContactInquiry
	_ = json.Unmarshal(inqListRR.Body.Bytes(), &inqs)
	if len(inqs) != 1 || inqs[0].ID != createdInq.ID || inqs[0].Whatsapp != "0812-9988-7766" {
		t.Fatalf("expected new inquiry first in list with whatsapp (len=%d, got=%+v)", len(inqs), inqs)
	}

	newStatus := "dibalas"
	newNote := "Sudah dibalas via WhatsApp"
	patchInqRR := doAuthReq(t, r, cookie, http.MethodPatch, "/api/v1/inquiries/"+createdInq.ID, model.PatchInquiryRequest{
		Status:    &newStatus,
		AdminNote: &newNote,
	})
	if patchInqRR.Code != http.StatusOK {
		t.Fatalf("patch inquiry failed: %d %s", patchInqRR.Code, patchInqRR.Body.String())
	}
	if delInqRR := doAuthReq(t, r, cookie, http.MethodDelete, "/api/v1/inquiries/"+createdInq.ID, nil); delInqRR.Code != http.StatusNoContent {
		t.Fatalf("delete inquiry failed: %d", delInqRR.Code)
	}

	// 4. Admin CRUD for site settings, branches, testimonials, and menu reorder reflects on public site-data
	siteUpdate := pubData.Site
	siteUpdate.Tagline = "Buyback Emas XRF Terpercaya"
	siteRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/content/site", siteUpdate)
	if siteRR.Code != http.StatusOK {
		t.Fatalf("save site settings failed: %d %s", siteRR.Code, siteRR.Body.String())
	}

	branchRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/branches", model.CreateBranchRequest{
		Name:     "Emaspedia Solo",
		City:     "Surakarta",
		Region:   "Solo",
		Address:  "Jl. Slamet Riyadi No. 120, Surakarta",
		Whatsapp: "0812-3456-7890",
	})
	if branchRR.Code != http.StatusCreated {
		t.Fatalf("create branch failed: %d %s", branchRR.Code, branchRR.Body.String())
	}
	var createdBranch model.Branch
	_ = json.Unmarshal(branchRR.Body.Bytes(), &createdBranch)

	testiRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/testimonials", model.CreateTestimonialRequest{
		Name:        "Bima Sakti",
		Role:        "Karyawan",
		City:        "Sleman",
		Branch:      "Seturan",
		Rating:      5,
		Quote:       "Proses uji kadar XRF cepat dan transparan sekali.",
		Highlight:   "Cepat dan transparan.",
		AvatarIndex: 2,
	})
	if testiRR.Code != http.StatusCreated {
		t.Fatalf("create testimonial failed: %d %s", testiRR.Code, testiRR.Body.String())
	}
	var createdTesti model.Testimonial
	_ = json.Unmarshal(testiRR.Body.Bytes(), &createdTesti)

	reordered := []string{"menu-harga", "menu-beranda", "menu-kalkulator", "menu-cabang", "menu-testimoni", "menu-tentang", "menu-kontak"}
	reordRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/menus/reorder", model.ReorderMenusRequest{
		MenuIDs: reordered,
	})
	if reordRR.Code != http.StatusOK {
		t.Fatalf("reorder menus failed: %d %s", reordRR.Code, reordRR.Body.String())
	}

	pubAfterRR := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil)
	var pubAfter model.PublicSiteData
	_ = json.Unmarshal(pubAfterRR.Body.Bytes(), &pubAfter)
	if pubAfter.Site.Tagline != "Buyback Emas XRF Terpercaya" {
		t.Fatalf("expected updated tagline on public site-data, got %q", pubAfter.Site.Tagline)
	}
	if len(pubAfter.Branches) != 5 || len(pubAfter.Testimonials) != 7 {
		t.Fatalf("expected 5 branches and 7 testimonials on public site-data, got %d and %d", len(pubAfter.Branches), len(pubAfter.Testimonials))
	}
	if pubAfter.Menus[0].ID != "menu-harga" {
		t.Fatalf("expected reordered first menu 'menu-harga', got %q", pubAfter.Menus[0].ID)
	}

	// Clean up created branch & testimonial
	if rr := doAuthReq(t, r, cookie, http.MethodDelete, "/api/v1/branches/"+createdBranch.ID, nil); rr.Code != http.StatusNoContent {
		t.Fatalf("delete branch failed: %d", rr.Code)
	}
	if rr := doAuthReq(t, r, cookie, http.MethodDelete, "/api/v1/testimonials/"+createdTesti.ID, nil); rr.Code != http.StatusNoContent {
		t.Fatalf("delete testimonial failed: %d", rr.Code)
	}
}

func TestStaticImageServing(t *testing.T) {
	r := setupTestServer(t)

	imgRR := doReq(t, r, http.MethodGet, "/assets/images/hero_gold_atelier_1797324171065.jpg", nil)
	if imgRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on image asset, got %d", imgRR.Code)
	}
	if cc := imgRR.Header().Get("Cache-Control"); !strings.Contains(cc, "immutable") {
		t.Fatalf("expected immutable Cache-Control header, got %q", cc)
	}

	travRR := doReq(t, r, http.MethodGet, "/assets/images/../../go.mod", nil)
	if travRR.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on path traversal, got %d", travRR.Code)
	}
}

func TestGoldPriceFullCRUD(t *testing.T) {
	r := setupTestServer(t)
	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	bootRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap", nil)
	if bootRR.Code != http.StatusOK {
		t.Fatalf("bootstrap failed: %d", bootRR.Code)
	}
	var boot model.DashboardBootstrap
	if err := json.Unmarshal(bootRR.Body.Bytes(), &boot); err != nil {
		t.Fatalf("unmarshal bootstrap: %v", err)
	}
	initialCount := len(boot.GoldPrices)
	if initialCount < 2 {
		t.Fatalf("expected at least 2 seeded gold prices, got %d", initialCount)
	}

	// 1. Update full metadata of a seeded karat (k18), reorder it to index 0, and remove an unused seeded karat (k8).
	var targetIdx int = -1
	var removeIdx int = -1
	for i, p := range boot.GoldPrices {
		if p.ID == "k18" {
			targetIdx = i
		}
		if p.ID == "k8" {
			removeIdx = i
		}
	}
	if targetIdx == -1 || removeIdx == -1 {
		t.Fatalf("expected seeded karats k18 and k8 in bootstrap")
	}

	edited := boot.GoldPrices[targetIdx]
	edited.Karat = "18K Premium"
	edited.PurityLabel = "Kadar 75,5% · Pilihan"
	edited.PurityRatio = 0.755
	edited.Category = "Logam Mulia"
	edited.SellPrice += 25000
	edited.BuybackPrice += 20000
	edited.ShowOnWeb = true
	edited.LockedFromBulk = true

	reordered := make([]model.GoldKaratPrice, 0, initialCount-1)
	reordered = append(reordered, edited)
	for i, p := range boot.GoldPrices {
		if i == targetIdx || i == removeIdx {
			continue
		}
		reordered = append(reordered, p)
	}

	pubRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: reordered,
		Note:   "Test full metadata update, reorder, and seeded delete",
	})
	if pubRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on full CRUD publish, got %d: %s", pubRR.Code, pubRR.Body.String())
	}
	var pubResp model.PublishPricesResponse
	if err := json.Unmarshal(pubRR.Body.Bytes(), &pubResp); err != nil {
		t.Fatalf("unmarshal publish response: %v", err)
	}
	if len(pubResp.GoldPrices) != initialCount-1 {
		t.Fatalf("expected %d karats after deleting seeded k8, got %d", initialCount-1, len(pubResp.GoldPrices))
	}
	first := pubResp.GoldPrices[0]
	if first.ID != "k18" || first.Karat != "18K Premium" || first.PurityLabel != "Kadar 75,5% · Pilihan" ||
		first.PurityRatio != 0.755 || first.Category != "Logam Mulia" || !first.LockedFromBulk {
		t.Fatalf("unexpected updated first karat: %+v", first)
	}

	// Verify public site-data reflects the metadata update, reorder, and deletion.
	siteRR := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil)
	if siteRR.Code != http.StatusOK {
		t.Fatalf("public site-data failed: %d", siteRR.Code)
	}
	var siteData model.PublicSiteData
	if err := json.Unmarshal(siteRR.Body.Bytes(), &siteData); err != nil {
		t.Fatalf("unmarshal site-data: %v", err)
	}
	if len(siteData.GoldPrices) == 0 || siteData.GoldPrices[0].ID != "k18" || siteData.GoldPrices[0].Karat != "18K Premium" {
		t.Fatalf("expected public site-data first karat to be updated k18, got %+v", siteData.GoldPrices[0])
	}
	for _, p := range siteData.GoldPrices {
		if p.ID == "k8" {
			t.Fatalf("expected deleted seeded karat k8 to be absent from public site-data")
		}
	}

	// 2. Validation checks: empty list and invalid purity ratio.
	emptyRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: []model.GoldKaratPrice{},
		Note:   "Should reject empty prices",
	})
	if emptyRR.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 Bad Request on empty prices, got %d", emptyRR.Code)
	}

	badPurity := reordered
	badPurity[0].PurityRatio = 1.5
	badPurityRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: badPurity,
		Note:   "Should reject invalid purity ratio",
	})
	if badPurityRR.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 Bad Request on purityRatio > 1, got %d", badPurityRR.Code)
	}
}

func TestPriceHistoryFilteringAndFields(t *testing.T) {
	r := setupTestServer(t)
	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	bootRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap", nil)
	if bootRR.Code != http.StatusOK {
		t.Fatalf("bootstrap failed: %d", bootRR.Code)
	}
	var boot model.DashboardBootstrap
	if err := json.Unmarshal(bootRR.Body.Bytes(), &boot); err != nil {
		t.Fatalf("unmarshal bootstrap: %v", err)
	}

	// Publish two sequential updates for lm-antam-2026 so we verify ordering, karatId, and createdAt.
	prices := append([]model.GoldKaratPrice(nil), boot.GoldPrices...)
	prices[0].SellPrice += 10000
	if rr := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: prices,
		Note:   "Update 1",
	}); rr.Code != http.StatusOK {
		t.Fatalf("publish 1 failed: %d %s", rr.Code, rr.Body.String())
	}

	prices[0].SellPrice -= 4000
	if rr := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: prices,
		Note:   "Update 2",
	}); rr.Code != http.StatusOK {
		t.Fatalf("publish 2 failed: %d %s", rr.Code, rr.Body.String())
	}

	histRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/prices/history?karatId=lm-antam-2026&limit=500", nil)
	if histRR.Code != http.StatusOK {
		t.Fatalf("get filtered price history failed: %d %s", histRR.Code, histRR.Body.String())
	}
	var filtered []model.PriceHistoryEntry
	if err := json.Unmarshal(histRR.Body.Bytes(), &filtered); err != nil {
		t.Fatalf("unmarshal filtered history: %v", err)
	}
	if len(filtered) != 3 {
		t.Fatalf("expected 3 history rows for lm-antam-2026, got %d", len(filtered))
	}
	for i, e := range filtered {
		if e.KaratID != "lm-antam-2026" {
			t.Fatalf("expected karatId lm-antam-2026 at %d, got %q", i, e.KaratID)
		}
		if e.CreatedAt <= 0 {
			t.Fatalf("expected positive createdAt at %d, got %d", i, e.CreatedAt)
		}
		if i > 0 && filtered[i-1].CreatedAt < e.CreatedAt {
			t.Fatalf("expected descending createdAt order at %d", i)
		}
	}

	// Ensure cache key differentiates by karatId.
	otherRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/prices/history?karatId=k18&limit=500", nil)
	if otherRR.Code != http.StatusOK {
		t.Fatalf("get k18 price history failed: %d", otherRR.Code)
	}
	var k18Hist []model.PriceHistoryEntry
	if err := json.Unmarshal(otherRR.Body.Bytes(), &k18Hist); err != nil {
		t.Fatalf("unmarshal k18 history: %v", err)
	}
	if len(k18Hist) != 1 || k18Hist[0].KaratID != "k18" {
		t.Fatalf("expected 1 k18 row, got %+v", k18Hist)
	}

	// Empty karat filter returns empty JSON array, not null.
	emptyRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/prices/history?karatId=does-not-exist&limit=500", nil)
	if emptyRR.Code != http.StatusOK {
		t.Fatalf("get empty price history failed: %d", emptyRR.Code)
	}
	if strings.TrimSpace(emptyRR.Body.String()) != "[]" {
		t.Fatalf("expected [] for unknown karatId, got %s", emptyRR.Body.String())
	}

	// Limit clamping above 500 still succeeds.
	clampRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/prices/history?limit=9999", nil)
	if clampRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on clamped limit, got %d", clampRR.Code)
	}

	// Public price-history endpoint exposes only non-sensitive fields for visible karats.
	pubHistRR := doReq(t, r, http.MethodGet, "/api/v1/public/price-history?karatId=lm-antam-2026&limit=500", nil)
	if pubHistRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on public price-history, got %d: %s", pubHistRR.Code, pubHistRR.Body.String())
	}
	rawBody := pubHistRR.Body.String()
	for _, forbidden := range []string{"adminName", "buybackPrice", "\"note\""} {
		if strings.Contains(rawBody, forbidden) {
			t.Fatalf("public price-history must not expose %s, got: %s", forbidden, rawBody)
		}
	}
	var pubRows []model.PublicPriceHistoryEntry
	if err := json.Unmarshal(pubHistRR.Body.Bytes(), &pubRows); err != nil {
		t.Fatalf("unmarshal public price-history: %v", err)
	}
	if len(pubRows) != 3 {
		t.Fatalf("expected 3 public rows for lm-antam-2026, got %d", len(pubRows))
	}

	// Hide lm-antam-2026 from web and confirm public price-history omits it after cache invalidation.
	prices[0].ShowOnWeb = false
	if rr := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: prices,
		Note:   "Hide 24K temporarily",
	}); rr.Code != http.StatusOK {
		t.Fatalf("hide 24K failed: %d %s", rr.Code, rr.Body.String())
	}
	hiddenRR := doReq(t, r, http.MethodGet, "/api/v1/public/price-history?karatId=lm-antam-2026&limit=500", nil)
	if hiddenRR.Code != http.StatusOK {
		t.Fatalf("expected 200 checking hidden karat history, got %d", hiddenRR.Code)
	}
	if strings.TrimSpace(hiddenRR.Body.String()) != "[]" {
		t.Fatalf("expected [] for hidden karat, got %s", hiddenRR.Body.String())
	}
}

func TestLegacyContactInquiriesSchemaUpgrade(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "legacy.db")

	legacyDB, err := sql.Open("sqlite", dbPath)
	if err != nil {
		t.Fatalf("open legacy sqlite: %v", err)
	}
	_, err = legacyDB.ExecContext(ctx, `
		CREATE TABLE contact_inquiries (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			email TEXT NOT NULL,
			subject TEXT NOT NULL,
			message TEXT NOT NULL,
			status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'dibaca', 'dibalas')),
			admin_note TEXT NOT NULL DEFAULT '',
			created_at_label TEXT NOT NULL,
			created_at INTEGER NOT NULL
		);
		INSERT INTO contact_inquiries (id, name, email, subject, message, status, admin_note, created_at_label, created_at)
		VALUES ('inq-old', 'Pelanggan Lama', 'lama@example.com', 'Tanya Harga', 'Apakah cabang Seturan buka hari Minggu?', 'baru', '', '10 Des 2026, 09.00', 1000);
	`)
	if err != nil {
		t.Fatalf("create legacy table: %v", err)
	}
	_ = legacyDB.Close()

	store, err := db.Open(ctx, dbPath)
	if err != nil {
		t.Fatalf("db.Open failed on legacy DB: %v", err)
	}
	defer store.Close()

	repo := repository.NewRepository(store.ReadDB, store.WriteDB)
	created, err := repo.CreateContactInquiry(ctx, model.CreatePublicContactRequest{
		Name:     "Siti Rahma",
		Whatsapp: "0813-2244-5566",
		Subject:  "Konsultasi Buyback",
		Message:  "Saya ingin konsultasi buyback logam mulia 5 gram.",
	})
	if err != nil {
		t.Fatalf("CreateContactInquiry on upgraded DB failed: %v", err)
	}
	if created.Whatsapp != "0813-2244-5566" {
		t.Fatalf("expected whatsapp 0813-2244-5566, got %q", created.Whatsapp)
	}

	inqs, err := repo.GetContactInquiries(ctx)
	if err != nil {
		t.Fatalf("GetContactInquiries failed: %v", err)
	}
	if len(inqs) != 2 {
		t.Fatalf("expected 2 inquiries after upgrade, got %d", len(inqs))
	}
	if inqs[1].Email != "lama@example.com" {
		t.Fatalf("expected legacy inquiry email preserved, got %q", inqs[1].Email)
	}
}

func doRawAuthReq(t *testing.T, r http.Handler, cookie *http.Cookie, method, path string, rawBody []byte, headers ...[2]string) *httptest.ResponseRecorder {
	t.Helper()
	var bodyReader io.Reader
	if rawBody != nil {
		bodyReader = bytes.NewReader(rawBody)
	}
	req := httptest.NewRequest(method, path, bodyReader)
	if rawBody != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if cookie != nil {
		req.AddCookie(cookie)
	}
	for _, h := range headers {
		req.Header.Set(h[0], h[1])
	}
	rr := httptest.NewRecorder()
	r.ServeHTTP(rr, req)
	return rr
}

func TestSiteCustomizationEndpointsValidationCachingAndResetSeed(t *testing.T) {
	r := setupTestServer(t)

	// 1. Unauthenticated access to new admin endpoints must return 401.
	for _, tc := range []struct {
		method string
		path   string
		body   []byte
	}{
		{http.MethodGet, "/api/v1/content/customization", nil},
		{http.MethodPut, "/api/v1/content/customization", []byte(`{"schemaVersion":1}`)},
		{http.MethodPut, "/api/v1/branches/reorder", []byte(`{"branchIds":["branch-seturan"]}`)},
		{http.MethodPut, "/api/v1/testimonials/reorder", []byte(`{"testimonialIds":["testi-1"]}`)},
	} {
		rr := doRawAuthReq(t, r, nil, tc.method, tc.path, tc.body)
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401 for unauthenticated %s %s, got %d", tc.method, tc.path, rr.Code)
		}
	}

	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	// 2. Default {} exposure across GET /content/customization, /dashboard/bootstrap, and /public/site-data.
	custRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/content/customization", nil)
	if custRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET customization, got %d: %s", custRR.Code, custRR.Body.String())
	}
	if strings.TrimSpace(custRR.Body.String()) != "{}" {
		t.Fatalf("expected default customization '{}', got %q", custRR.Body.String())
	}
	custETag1 := custRR.Header().Get("ETag")
	if custETag1 == "" {
		t.Fatal("expected ETag on GET /api/v1/content/customization")
	}
	if rr304 := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/content/customization", nil, [2]string{"If-None-Match", custETag1}); rr304.Code != http.StatusNotModified {
		t.Fatalf("expected 304 on matching customization ETag, got %d", rr304.Code)
	}

	bootRR1 := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil)
	if bootRR1.Code != http.StatusOK {
		t.Fatalf("bootstrap failed: %d", bootRR1.Code)
	}
	bootETag1 := bootRR1.Header().Get("ETag")
	var boot1 model.DashboardBootstrap
	if err := json.Unmarshal(bootRR1.Body.Bytes(), &boot1); err != nil {
		t.Fatalf("unmarshal bootstrap: %v", err)
	}
	if string(bytes.TrimSpace(boot1.SiteCustomization)) != "{}" {
		t.Fatalf("expected default bootstrap siteCustomization '{}', got %q", string(boot1.SiteCustomization))
	}

	pubRR1 := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil)
	if pubRR1.Code != http.StatusOK {
		t.Fatalf("public site-data failed: %d", pubRR1.Code)
	}
	pubETag1 := pubRR1.Header().Get("ETag")
	var pub1 model.PublicSiteData
	if err := json.Unmarshal(pubRR1.Body.Bytes(), &pub1); err != nil {
		t.Fatalf("unmarshal public site-data: %v", err)
	}
	if string(bytes.TrimSpace(pub1.Customization)) != "{}" {
		t.Fatalf("expected default public customization '{}', got %q", string(pub1.Customization))
	}

	// 3. PUT validation failures must return 400 with {"error":"..."} shape.
	oversized := `{"pad":"` + strings.Repeat("x", repository.MaxSiteCustomizationBytes) + `"}`
	badCases := []struct {
		name string
		body []byte
	}{
		{"empty_body", []byte{}},
		{"malformed_json", []byte(`{"a":`)},
		{"array_not_object", []byte(`[1,2,3]`)},
		{"null_not_object", []byte(`null`)},
		{"string_scalar", []byte(`"hello"`)},
		{"number_scalar", []byte(`123`)},
		{"bool_scalar", []byte(`false`)},
		{"exceeds_512kib", []byte(oversized)},
		{"javascript_scheme", []byte(`{"header":{"ctaHref":"javascript:alert(1)"}}`)},
		{"javascript_trimmed_mixed_case", []byte(`{"home":{"hero":{"cta":"  \tJaVaScRiPt:void(0)"}}}`)},
		{"vbscript_nested_array", []byte(`{"footer":{"navLinks":[{"id":"1","href":"  vbscript:msgbox(1)"}]}}`)},
		{"data_text_html_nested", []byte(`{"seo":{"ogImage":"  DATA:TEXT/HTML;base64,PHNjcmlwdD4="}}`)},
	}
	for _, tc := range badCases {
		t.Run("invalid_"+tc.name, func(t *testing.T) {
			rr := doRawAuthReq(t, r, cookie, http.MethodPut, "/api/v1/content/customization", tc.body)
			if rr.Code != http.StatusBadRequest {
				t.Fatalf("expected 400 for %s, got %d: %s", tc.name, rr.Code, rr.Body.String())
			}
			var apiErr model.APIError
			if err := json.Unmarshal(rr.Body.Bytes(), &apiErr); err != nil || strings.TrimSpace(apiErr.Error) == "" {
				t.Fatalf("expected JSON error shape for %s, got %q", tc.name, rr.Body.String())
			}
		})
	}

	// Failed PUTs must leave stored customization untouched.
	afterBadRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/content/customization", nil)
	if strings.TrimSpace(afterBadRR.Body.String()) != "{}" {
		t.Fatalf("expected customization still '{}' after invalid PUTs, got %q", afterBadRR.Body.String())
	}

	// 4. PUT happy path persists object and invalidates bootstrap & public ETags.
	validPayload := `{
		"schemaVersion": 1,
		"appearance": {"defaultTheme": "sakura", "allowVisitorThemeSwitch": false},
		"header": {"ctaLabel": "Konsultasi Gratis", "ctaHref": "/kontak"},
		"footer": {"copyrightText": "© {year} Emaspedia", "secondaryLinks": [{"id": "s1", "label": "Tanya Jawab", "href": "https://emaspedia.id/harga?a=1&b=2", "enabled": true}]},
		"seo": {"ogImage": "data:image/png;base64,iVBORw0KGgo=", "routeTitles": {"/": "Emaspedia Custom"}}
	}`
	putRR := doRawAuthReq(t, r, cookie, http.MethodPut, "/api/v1/content/customization", []byte(validPayload))
	if putRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on valid PUT customization, got %d: %s", putRR.Code, putRR.Body.String())
	}
	var savedMap map[string]any
	if err := json.Unmarshal(putRR.Body.Bytes(), &savedMap); err != nil {
		t.Fatalf("unmarshal PUT response: %v", err)
	}
	appMap, _ := savedMap["appearance"].(map[string]any)
	if appMap["defaultTheme"] != "sakura" {
		t.Fatalf("unexpected PUT response appearance: %+v", appMap)
	}

	// GET /content/customization reflects update and new ETag.
	custRR2 := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/content/customization", nil, [2]string{"If-None-Match", custETag1})
	if custRR2.Code != http.StatusOK {
		t.Fatalf("expected 200 (not 304) on GET customization after PUT, got %d", custRR2.Code)
	}
	if custRR2.Header().Get("ETag") == custETag1 {
		t.Fatal("expected customization ETag to change after PUT")
	}

	// Bootstrap reflects siteCustomization and changed ETag.
	bootRR2 := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil, [2]string{"If-None-Match", bootETag1})
	if bootRR2.Code != http.StatusOK {
		t.Fatalf("expected 200 (not 304) on bootstrap after customization PUT, got %d", bootRR2.Code)
	}
	if bootRR2.Header().Get("ETag") == bootETag1 {
		t.Fatal("expected bootstrap ETag to change after customization PUT")
	}
	var boot2 model.DashboardBootstrap
	if err := json.Unmarshal(bootRR2.Body.Bytes(), &boot2); err != nil {
		t.Fatalf("unmarshal updated bootstrap: %v", err)
	}
	if !strings.Contains(string(boot2.SiteCustomization), `"defaultTheme":"sakura"`) {
		t.Fatalf("expected updated siteCustomization in bootstrap, got %s", string(boot2.SiteCustomization))
	}

	// Public site-data reflects customization and changed ETag.
	pubRR2 := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil, [2]string{"If-None-Match", pubETag1})
	if pubRR2.Code != http.StatusOK {
		t.Fatalf("expected 200 (not 304) on public site-data after customization PUT, got %d", pubRR2.Code)
	}
	if pubRR2.Header().Get("ETag") == pubETag1 {
		t.Fatal("expected public site-data ETag to change after customization PUT")
	}
	var pub2 model.PublicSiteData
	if err := json.Unmarshal(pubRR2.Body.Bytes(), &pub2); err != nil {
		t.Fatalf("unmarshal updated public site-data: %v", err)
	}
	if !strings.Contains(string(pub2.Customization), `"defaultTheme":"sakura"`) {
		t.Fatalf("expected updated customization in public site-data, got %s", string(pub2.Customization))
	}

	// 5. POST /api/v1/admin/reset-seed clears customization back to {}.
	resetRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/admin/reset-seed", nil)
	if resetRR.Code != http.StatusOK {
		t.Fatalf("reset-seed failed: %d %s", resetRR.Code, resetRR.Body.String())
	}
	var resetBoot model.DashboardBootstrap
	if err := json.Unmarshal(resetRR.Body.Bytes(), &resetBoot); err != nil {
		t.Fatalf("unmarshal reset bootstrap: %v", err)
	}
	if string(bytes.TrimSpace(resetBoot.SiteCustomization)) != "{}" {
		t.Fatalf("expected reset-seed siteCustomization '{}', got %q", string(resetBoot.SiteCustomization))
	}

	pubAfterReset := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil)
	var pub3 model.PublicSiteData
	_ = json.Unmarshal(pubAfterReset.Body.Bytes(), &pub3)
	if string(bytes.TrimSpace(pub3.Customization)) != "{}" {
		t.Fatalf("expected public customization '{}' after reset-seed, got %q", string(pub3.Customization))
	}
}

func TestBranchesAndTestimonialsReorder(t *testing.T) {
	r := setupTestServer(t)
	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	bootBefore := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil)
	bootETagBefore := bootBefore.Header().Get("ETag")
	pubBefore := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil)
	pubETagBefore := pubBefore.Header().Get("ETag")

	// 1. Bad branch reorder requests -> 400.
	for _, tc := range []struct {
		name string
		ids  []string
	}{
		{"empty", []string{}},
		{"blank_id", []string{"branch-seturan", "   "}},
		{"duplicate_id", []string{"branch-seturan", "branch-godean", "branch-seturan"}},
		{"unknown_id", []string{"branch-seturan", "branch-unknown"}},
	} {
		rr := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/branches/reorder", model.ReorderBranchesRequest{BranchIDs: tc.ids})
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("branches reorder %s: expected 400, got %d: %s", tc.name, rr.Code, rr.Body.String())
		}
		var apiErr model.APIError
		if err := json.Unmarshal(rr.Body.Bytes(), &apiErr); err != nil || apiErr.Error == "" {
			t.Fatalf("branches reorder %s: expected error JSON, got %q", tc.name, rr.Body.String())
		}
	}

	// 2. Valid branch reorder persists across list, bootstrap, and public site-data, and bumps ETags.
	newBranchOrder := []string{"branch-klaten", "branch-magelang", "branch-godean", "branch-seturan"}
	reordBranchRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/branches/reorder", model.ReorderBranchesRequest{
		BranchIDs: newBranchOrder,
	})
	if reordBranchRR.Code != http.StatusOK {
		t.Fatalf("branches reorder failed: %d %s", reordBranchRR.Code, reordBranchRR.Body.String())
	}
	var reorderedBranches []model.Branch
	if err := json.Unmarshal(reordBranchRR.Body.Bytes(), &reorderedBranches); err != nil {
		t.Fatalf("unmarshal reordered branches: %v", err)
	}
	if len(reorderedBranches) != len(newBranchOrder) {
		t.Fatalf("expected %d branches, got %d", len(newBranchOrder), len(reorderedBranches))
	}
	for i, wantID := range newBranchOrder {
		if reorderedBranches[i].ID != wantID || reorderedBranches[i].SortOrder != i+1 {
			t.Fatalf("branch[%d] = (%s, sort=%d), want (%s, sort=%d)",
				i, reorderedBranches[i].ID, reorderedBranches[i].SortOrder, wantID, i+1)
		}
	}

	bootAfterBranch := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil, [2]string{"If-None-Match", bootETagBefore})
	if bootAfterBranch.Code != http.StatusOK || bootAfterBranch.Header().Get("ETag") == bootETagBefore {
		t.Fatalf("expected bootstrap ETag invalidated after branch reorder, status=%d", bootAfterBranch.Code)
	}
	var bootB model.DashboardBootstrap
	_ = json.Unmarshal(bootAfterBranch.Body.Bytes(), &bootB)
	if bootB.Branches[0].ID != "branch-klaten" || bootB.Branches[3].ID != "branch-seturan" {
		t.Fatalf("bootstrap branches not in new order: %+v", bootB.Branches)
	}

	pubAfterBranch := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil, [2]string{"If-None-Match", pubETagBefore})
	if pubAfterBranch.Code != http.StatusOK || pubAfterBranch.Header().Get("ETag") == pubETagBefore {
		t.Fatalf("expected public ETag invalidated after branch reorder, status=%d", pubAfterBranch.Code)
	}
	var pubB model.PublicSiteData
	_ = json.Unmarshal(pubAfterBranch.Body.Bytes(), &pubB)
	if pubB.Branches[0].ID != "branch-klaten" || pubB.Branches[3].ID != "branch-seturan" {
		t.Fatalf("public branches not in new order: %+v", pubB.Branches)
	}

	bootETagMid := bootAfterBranch.Header().Get("ETag")
	pubETagMid := pubAfterBranch.Header().Get("ETag")

	// 3. Bad testimonial reorder requests -> 400.
	for _, tc := range []struct {
		name string
		ids  []string
	}{
		{"empty", []string{}},
		{"blank_id", []string{"testi-1", ""}},
		{"duplicate_id", []string{"testi-1", "testi-2", "testi-1"}},
		{"unknown_id", []string{"testi-1", "testi-999"}},
	} {
		rr := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/testimonials/reorder", model.ReorderTestimonialsRequest{TestimonialIDs: tc.ids})
		if rr.Code != http.StatusBadRequest {
			t.Fatalf("testimonials reorder %s: expected 400, got %d: %s", tc.name, rr.Code, rr.Body.String())
		}
		var apiErr model.APIError
		if err := json.Unmarshal(rr.Body.Bytes(), &apiErr); err != nil || apiErr.Error == "" {
			t.Fatalf("testimonials reorder %s: expected error JSON, got %q", tc.name, rr.Body.String())
		}
	}

	// 4. Valid testimonial reorder persists across list, bootstrap, and public site-data, and bumps ETags.
	newTestiOrder := []string{"testi-6", "testi-5", "testi-4", "testi-3", "testi-2", "testi-1"}
	reordTestiRR := doAuthReq(t, r, cookie, http.MethodPut, "/api/v1/testimonials/reorder", model.ReorderTestimonialsRequest{
		TestimonialIDs: newTestiOrder,
	})
	if reordTestiRR.Code != http.StatusOK {
		t.Fatalf("testimonials reorder failed: %d %s", reordTestiRR.Code, reordTestiRR.Body.String())
	}
	var reorderedTestis []model.Testimonial
	if err := json.Unmarshal(reordTestiRR.Body.Bytes(), &reorderedTestis); err != nil {
		t.Fatalf("unmarshal reordered testimonials: %v", err)
	}
	if len(reorderedTestis) != len(newTestiOrder) {
		t.Fatalf("expected %d testimonials, got %d", len(newTestiOrder), len(reorderedTestis))
	}
	for i, wantID := range newTestiOrder {
		if reorderedTestis[i].ID != wantID || reorderedTestis[i].SortOrder != i+1 {
			t.Fatalf("testimonial[%d] = (%s, sort=%d), want (%s, sort=%d)",
				i, reorderedTestis[i].ID, reorderedTestis[i].SortOrder, wantID, i+1)
		}
	}

	bootAfterTesti := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil, [2]string{"If-None-Match", bootETagMid})
	if bootAfterTesti.Code != http.StatusOK || bootAfterTesti.Header().Get("ETag") == bootETagMid {
		t.Fatalf("expected bootstrap ETag invalidated after testimonial reorder, status=%d", bootAfterTesti.Code)
	}
	var bootT model.DashboardBootstrap
	_ = json.Unmarshal(bootAfterTesti.Body.Bytes(), &bootT)
	if bootT.Testimonials[0].ID != "testi-6" || bootT.Testimonials[5].ID != "testi-1" {
		t.Fatalf("bootstrap testimonials not in new order: %+v", bootT.Testimonials)
	}

	pubAfterTesti := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil, [2]string{"If-None-Match", pubETagMid})
	if pubAfterTesti.Code != http.StatusOK || pubAfterTesti.Header().Get("ETag") == pubETagMid {
		t.Fatalf("expected public ETag invalidated after testimonial reorder, status=%d", pubAfterTesti.Code)
	}
	var pubT model.PublicSiteData
	_ = json.Unmarshal(pubAfterTesti.Body.Bytes(), &pubT)
	if pubT.Testimonials[0].ID != "testi-6" || pubT.Testimonials[5].ID != "testi-1" {
		t.Fatalf("public testimonials not in new order: %+v", pubT.Testimonials)
	}
}

func TestLegacySiteSettingsMigrationThroughHTTP(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "legacy_http.db")

	// 1. Create a realistic seeded DB, then downgrade site_settings to the pre-upgrade schema
	// (no customization_json column) with custom data to simulate an existing production database.
	initStore, err := db.Open(ctx, dbPath)
	if err != nil {
		t.Fatalf("open initial db: %v", err)
	}
	if err := seed.SeedIfEmpty(ctx, initStore.WriteDB); err != nil {
		t.Fatalf("seed initial db: %v", err)
	}
	if err := seed.SeedAdminUsersIfEmpty(ctx, initStore.WriteDB, "Admin123!"); err != nil {
		t.Fatalf("seed admin users: %v", err)
	}
	_, err = initStore.WriteDB.ExecContext(ctx, `
		DROP TABLE site_settings;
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
			1, 'Emaspedia Existing', 'Tagline Existing', '2020', 'Desc',
			'Seturan', '0895-2917-7177', '+6289529177177', '0895-2917-7177', '6289529177177',
			'halo@emaspedia.id', '09.30 - 19.00', '09.30 - 18.00', '', '', '', '', '10 Des 2026'
		);
	`)
	if err != nil {
		t.Fatalf("downgrade site_settings: %v", err)
	}
	_ = initStore.Close()

	// 2. Re-open as server startup does: db.Open + SeedIfEmpty + HTTP router.
	store, err := db.Open(ctx, dbPath)
	if err != nil {
		t.Fatalf("db.Open on legacy db failed: %v", err)
	}
	defer store.Close()
	if err := seed.SeedIfEmpty(ctx, store.WriteDB); err != nil {
		t.Fatalf("SeedIfEmpty on upgraded db failed: %v", err)
	}

	repo := repository.NewRepository(store.ReadDB, store.WriteDB)
	svc := service.NewDashboardService(repo, store.WriteDB, cache.NewStore())
	r := handler.NewRouter(svc, filepath.Join("..", "..", "assets"), []string{"http://localhost:3000"}, false, slog.New(slog.NewTextHandler(io.Discard, nil)))

	// 3. Public site-data preserves existing site settings row and defaults customization to {}.
	pubRR := doReq(t, r, http.MethodGet, "/api/v1/public/site-data", nil)
	if pubRR.Code != http.StatusOK {
		t.Fatalf("public site-data on upgraded db failed: %d %s", pubRR.Code, pubRR.Body.String())
	}
	var pubData model.PublicSiteData
	if err := json.Unmarshal(pubRR.Body.Bytes(), &pubData); err != nil {
		t.Fatalf("unmarshal public site-data: %v", err)
	}
	if pubData.Site.BrandName != "Emaspedia Existing" {
		t.Fatalf("expected preserved brandName 'Emaspedia Existing', got %q", pubData.Site.BrandName)
	}
	if string(bytes.TrimSpace(pubData.Customization)) != "{}" {
		t.Fatalf("expected default '{}' after migration, got %q", string(pubData.Customization))
	}

	// 4. Admin can read bootstrap and write customization onto the upgraded DB.
	cookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")
	bootRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/dashboard/bootstrap", nil)
	if bootRR.Code != http.StatusOK {
		t.Fatalf("bootstrap on upgraded db failed: %d %s", bootRR.Code, bootRR.Body.String())
	}
	var boot model.DashboardBootstrap
	if err := json.Unmarshal(bootRR.Body.Bytes(), &boot); err != nil {
		t.Fatalf("unmarshal bootstrap: %v", err)
	}
	if boot.SiteSettings.BrandName != "Emaspedia Existing" || string(bytes.TrimSpace(boot.SiteCustomization)) != "{}" {
		t.Fatalf("unexpected upgraded bootstrap: brand=%q custom=%q", boot.SiteSettings.BrandName, string(boot.SiteCustomization))
	}

	putRR := doRawAuthReq(t, r, cookie, http.MethodPut, "/api/v1/content/customization", []byte(`{"schemaVersion":1,"appearance":{"defaultTheme":"nordic"}}`))
	if putRR.Code != http.StatusOK {
		t.Fatalf("PUT customization on upgraded db failed: %d %s", putRR.Code, putRR.Body.String())
	}
	if !strings.Contains(putRR.Body.String(), `"defaultTheme":"nordic"`) {
		t.Fatalf("unexpected PUT customization response: %s", putRR.Body.String())
	}
}

func loginBenchCookie(b *testing.B, r http.Handler) *http.Cookie {
	b.Helper()
	var buf bytes.Buffer
	_ = json.NewEncoder(&buf).Encode(model.LoginRequest{
		Email:    "admin@emaspedia.id",
		Password: "Admin123!",
	})
	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", &buf)
	req.Header.Set("Content-Type", "application/json")
	rr := httptest.NewRecorder()
	r.ServeHTTP(rr, req)
	if rr.Code != http.StatusOK {
		b.Fatalf("bench login failed: %d", rr.Code)
	}
	for _, c := range rr.Result().Cookies() {
		if c.Name == "emaspedia_session" {
			return c
		}
	}
	b.Fatal("missing session cookie")
	return nil
}

func BenchmarkBootstrapCached(b *testing.B) {
	ctx := context.Background()
	store, err := db.Open(ctx, filepath.Join(b.TempDir(), "bench.db"))
	if err != nil {
		b.Fatal(err)
	}
	defer store.Close()
	if err := seed.SeedIfEmpty(ctx, store.WriteDB); err != nil {
		b.Fatal(err)
	}
	if err := seed.SeedAdminUsersIfEmpty(ctx, store.WriteDB, "Admin123!"); err != nil {
		b.Fatal(err)
	}

	svc := service.NewDashboardService(
		repository.NewRepository(store.ReadDB, store.WriteDB),
		store.WriteDB,
		cache.NewStore(),
	)
	r := handler.NewRouter(svc, filepath.Join("..", "..", "assets"), nil, false, slog.New(slog.NewTextHandler(io.Discard, nil)))
	cookie := loginBenchCookie(b, r)

	warmReq := httptest.NewRequest(http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil)
	warmReq.AddCookie(cookie)
	warmRR := httptest.NewRecorder()
	r.ServeHTTP(warmRR, warmReq)
	if warmRR.Code != http.StatusOK {
		b.Fatalf("warmup failed: %d", warmRR.Code)
	}

	b.ResetTimer()
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/dashboard/bootstrap?range=7d&channel=all", nil)
		req.AddCookie(cookie)
		rr := httptest.NewRecorder()
		r.ServeHTTP(rr, req)
		if rr.Code != http.StatusOK {
			b.Fatalf("unexpected status: %d", rr.Code)
		}
	}
}

func BenchmarkInsightsCached(b *testing.B) {
	ctx := context.Background()
	store, err := db.Open(ctx, filepath.Join(b.TempDir(), "bench.db"))
	if err != nil {
		b.Fatal(err)
	}
	defer store.Close()
	if err := seed.SeedIfEmpty(ctx, store.WriteDB); err != nil {
		b.Fatal(err)
	}
	if err := seed.SeedAdminUsersIfEmpty(ctx, store.WriteDB, "Admin123!"); err != nil {
		b.Fatal(err)
	}

	svc := service.NewDashboardService(
		repository.NewRepository(store.ReadDB, store.WriteDB),
		store.WriteDB,
		cache.NewStore(),
	)
	r := handler.NewRouter(svc, filepath.Join("..", "..", "assets"), nil, false, slog.New(slog.NewTextHandler(io.Discard, nil)))
	cookie := loginBenchCookie(b, r)

	warmReq := httptest.NewRequest(http.MethodGet, "/api/v1/insights?range=7d&channel=all", nil)
	warmReq.AddCookie(cookie)
	warmRR := httptest.NewRecorder()
	r.ServeHTTP(warmRR, warmReq)

	b.ResetTimer()
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/insights?range=7d&channel=all", nil)
		req.AddCookie(cookie)
		rr := httptest.NewRecorder()
		r.ServeHTTP(rr, req)
		if rr.Code != http.StatusOK {
			b.Fatalf("unexpected status: %d", rr.Code)
		}
	}
}
