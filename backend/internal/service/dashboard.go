package service

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"

	"time"

	"emaspedia-backend/internal/auth"
	"emaspedia-backend/internal/cache"
	"emaspedia-backend/internal/model"
	"emaspedia-backend/internal/repository"
	"emaspedia-backend/internal/seed"
)

// DashboardService coordinates business logic, read-through caching, and cache invalidation.
type DashboardService struct {
	repo                  *repository.Repository
	writeDB               *sql.DB
	cache                 *cache.Store
	sessionCache          *auth.SessionCache
	loginLimiter          *auth.LoginRateLimiter
	sessionSecret         string
	statelessAuthFallback bool
	storageMode           string
	storageError          string
}

// NewDashboardService creates a DashboardService.
func NewDashboardService(repo *repository.Repository, writeDB *sql.DB, store *cache.Store) *DashboardService {
	return &DashboardService{
		repo:         repo,
		writeDB:      writeDB,
		cache:        store,
		sessionCache: auth.NewSessionCache(60 * time.Second),
		loginLimiter: auth.NewLoginRateLimiter(5*time.Minute, 10),
		storageMode:  "sqlite-local",
	}
}

// SetStorageMode sets the reported database storage mode (e.g. "turso", "sqlite-local", "sqlite-ephemeral").
func (s *DashboardService) SetStorageMode(mode string) {
	if strings.TrimSpace(mode) != "" {
		s.storageMode = mode
	}
}

// StorageMode returns the active database storage mode.
func (s *DashboardService) StorageMode() string {
	if s.storageMode == "" {
		return "sqlite-local"
	}
	return s.storageMode
}

// SetStorageError records a sanitized database initialization fallback error, if any.
func (s *DashboardService) SetStorageError(msg string) {
	s.storageError = strings.TrimSpace(msg)
}

// StorageError returns any sanitized storage initialization error recorded at startup.
func (s *DashboardService) StorageError() string {
	return s.storageError
}

// ConfigureStatelessAuth enables signed session tokens and optional stateless fallback across serverless instances.
func (s *DashboardService) ConfigureStatelessAuth(secret string, enabled bool) {
	s.sessionSecret = secret
	s.statelessAuthFallback = enabled
}

func (s *DashboardService) Health(ctx context.Context) error {
	return s.repo.Ping(ctx)
}

func (s *DashboardService) GetBootstrapJSON(ctx context.Context, rangeKey, channelKey string) ([]byte, string, error) {
	rk, ck := normalizeInsightsParams(rangeKey, channelKey)
	key := fmt.Sprintf("bootstrap:%s:%s", rk, ck)
	tags := []string{"bootstrap", "prices", "history", "hero", "catalog", "menus", "insights", "media", "site", "customization", "branches", "testimonials", "inquiries"}

	return s.cache.GetOrLoad(key, tags, func() ([]byte, error) {
		adminProfile, err := s.repo.GetAdminProfile(ctx)
		if err != nil {
			return nil, err
		}
		goldPrices, err := s.repo.GetGoldPrices(ctx)
		if err != nil {
			return nil, err
		}
		priceHistory, err := s.repo.GetPriceHistory(ctx, 30, "")
		if err != nil {
			return nil, err
		}
		heroContent, err := s.repo.GetHeroContent(ctx)
		if err != nil {
			return nil, err
		}
		siteSettings, err := s.repo.GetSiteSettings(ctx)
		if err != nil {
			return nil, err
		}
		siteCustomization, err := s.repo.GetSiteCustomization(ctx)
		if err != nil {
			return nil, err
		}
		if len(siteCustomization) == 0 {
			siteCustomization = json.RawMessage("{}")
		}
		catalogProducts, err := s.repo.GetCatalogProducts(ctx)
		if err != nil {
			return nil, err
		}
		menus, err := s.repo.GetMenus(ctx)
		if err != nil {
			return nil, err
		}
		branches, err := s.repo.GetBranches(ctx, false)
		if err != nil {
			return nil, err
		}
		testimonials, err := s.repo.GetTestimonials(ctx, false)
		if err != nil {
			return nil, err
		}
		inquiries, err := s.repo.GetContactInquiries(ctx)
		if err != nil {
			return nil, err
		}
		unreadCount, err := s.repo.CountUnreadInquiries(ctx)
		if err != nil {
			return nil, err
		}
		mediaPresets, err := s.repo.GetMediaPresets(ctx)
		if err != nil {
			return nil, err
		}
		insights, err := s.computeInsights(ctx, rk, ck, "", "clicks")
		if err != nil {
			return nil, err
		}

		payload := model.DashboardBootstrap{
			AdminProfile:         adminProfile,
			GoldPrices:           goldPrices,
			PriceHistory:         priceHistory,
			HeroContent:          heroContent,
			SiteSettings:         siteSettings,
			SiteCustomization:    siteCustomization,
			CatalogProducts:      catalogProducts,
			Menus:                menus,
			Branches:             branches,
			Testimonials:         testimonials,
			ContactInquiries:     inquiries,
			UnreadInquiriesCount: unreadCount,
			Insights:             insights,
			LiveEvents:           insights.LiveEvents,
			MediaPresets:         mediaPresets,
		}
		return json.Marshal(payload)
	})
}

func (s *DashboardService) GetInsightsJSON(ctx context.Context, rangeKey, channelKey, search, sortBy string) ([]byte, string, error) {
	rk, ck := normalizeInsightsParams(rangeKey, channelKey)
	sb := normalizeSortBy(sortBy)
	trimmedSearch := strings.TrimSpace(search)

	key := fmt.Sprintf("insights:%s:%s:%s:%s", rk, ck, strings.ToLower(trimmedSearch), sb)
	tags := []string{"insights", "menus"}

	return s.cache.GetOrLoad(key, tags, func() ([]byte, error) {
		resp, err := s.computeInsights(ctx, rk, ck, trimmedSearch, sb)
		if err != nil {
			return nil, err
		}
		return json.Marshal(resp)
	})
}

func (s *DashboardService) ExportInsightsCSV(ctx context.Context, rangeKey, channelKey, search, sortBy string) ([]byte, string, error) {
	rk, ck := normalizeInsightsParams(rangeKey, channelKey)
	sb := normalizeSortBy(sortBy)
	insights, err := s.computeInsights(ctx, rk, ck, strings.TrimSpace(search), sb)
	if err != nil {
		return nil, "", err
	}

	var buf bytes.Buffer
	// UTF-8 BOM for Excel compatibility.
	buf.Write([]byte{0xEF, 0xBB, 0xBF})

	w := csv.NewWriter(&buf)
	_ = w.Write([]string{
		"Nama Menu",
		"Path URL",
		"Kategori",
		"Jumlah Klik",
		"Proporsi (%)",
		"Pertumbuhan (%)",
		"Durasi Rata-rata (detik)",
	})
	for _, m := range insights.Menus {
		_ = w.Write([]string{
			m.Label,
			m.Path,
			m.Category,
			strconv.Itoa(m.ScaledClicks),
			fmt.Sprintf("%.1f", m.SharePct),
			fmt.Sprintf("%.1f", m.GrowthPct),
			strconv.Itoa(m.AvgDurationSec),
		})
	}
	w.Flush()
	if err := w.Error(); err != nil {
		return nil, "", err
	}

	filename := fmt.Sprintf("insight-website-emaspedia-%s.csv", rk)
	return buf.Bytes(), filename, nil
}

func (s *DashboardService) GetPricesJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("prices:all", []string{"prices"}, func() ([]byte, error) {
		prices, err := s.repo.GetGoldPrices(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(prices)
	})
}

func (s *DashboardService) GetPriceHistoryJSON(ctx context.Context, limit int, karatID string) ([]byte, string, error) {
	if limit <= 0 {
		limit = 30
	} else if limit > 500 {
		limit = 500
	}
	trimmedKaratID := strings.TrimSpace(karatID)
	key := fmt.Sprintf("history:%d:%s", limit, trimmedKaratID)
	return s.cache.GetOrLoad(key, []string{"history"}, func() ([]byte, error) {
		entries, err := s.repo.GetPriceHistory(ctx, limit, trimmedKaratID)
		if err != nil {
			return nil, err
		}
		return json.Marshal(entries)
	})
}

func (s *DashboardService) GetPublicPriceHistoryJSON(ctx context.Context, limit int, karatID string) ([]byte, string, error) {
	if limit <= 0 {
		limit = 200
	} else if limit > 500 {
		limit = 500
	}
	trimmedKaratID := strings.TrimSpace(karatID)
	key := fmt.Sprintf("public:history:%d:%s", limit, trimmedKaratID)
	return s.cache.GetOrLoad(key, []string{"public", "prices", "history"}, func() ([]byte, error) {
		entries, err := s.repo.GetPublicPriceHistory(ctx, limit, trimmedKaratID)
		if err != nil {
			return nil, err
		}
		return json.Marshal(entries)
	})
}

func (s *DashboardService) PublishPrices(ctx context.Context, req model.PublishPricesRequest, adminName string) (model.PublishPricesResponse, error) {
	if strings.TrimSpace(adminName) == "" {
		if profile, err := s.repo.GetAdminProfile(ctx); err == nil && profile.Name != "" {
			adminName = profile.Name
		} else {
			adminName = "Raka Pratama"
		}
	}
	resp, err := s.repo.PublishPrices(ctx, req.Prices, req.Note, adminName)
	if err != nil {
		return model.PublishPricesResponse{}, err
	}
	s.cache.Invalidate("prices", "history", "bootstrap", "public")
	return resp, nil
}

func (s *DashboardService) RevertPriceHistory(ctx context.Context, historyID string, adminName string) (model.PublishPricesResponse, error) {
	if strings.TrimSpace(adminName) == "" {
		if profile, err := s.repo.GetAdminProfile(ctx); err == nil && profile.Name != "" {
			adminName = profile.Name
		} else {
			adminName = "Raka Pratama"
		}
	}
	resp, err := s.repo.RevertPriceHistory(ctx, historyID, adminName)
	if err != nil {
		return model.PublishPricesResponse{}, err
	}
	s.cache.Invalidate("prices", "history", "bootstrap", "public")
	return resp, nil
}

func (s *DashboardService) GetHeroContentJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("hero:1", []string{"hero"}, func() ([]byte, error) {
		cfg, err := s.repo.GetHeroContent(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(cfg)
	})
}

func (s *DashboardService) SaveHeroContent(ctx context.Context, cfg model.HeroContentConfig) (model.HeroContentConfig, error) {
	updated, err := s.repo.SaveHeroContent(ctx, cfg)
	if err != nil {
		return model.HeroContentConfig{}, err
	}
	s.cache.Invalidate("hero", "bootstrap", "public")
	return updated, nil
}

func (s *DashboardService) GetCatalogJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("catalog:all", []string{"catalog"}, func() ([]byte, error) {
		products, err := s.repo.GetCatalogProducts(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(products)
	})
}

func (s *DashboardService) CreateCatalogProduct(ctx context.Context, req model.CreateCatalogProductRequest) (model.CatalogProduct, error) {
	created, err := s.repo.CreateCatalogProduct(ctx, req)
	if err != nil {
		return model.CatalogProduct{}, err
	}
	s.cache.Invalidate("catalog", "bootstrap")
	return created, nil
}

func (s *DashboardService) PatchCatalogProduct(ctx context.Context, id string, req model.PatchCatalogProductRequest) (model.CatalogProduct, error) {
	updated, err := s.repo.PatchCatalogProduct(ctx, id, req)
	if err != nil {
		return model.CatalogProduct{}, err
	}
	s.cache.Invalidate("catalog", "bootstrap")
	return updated, nil
}

func (s *DashboardService) DeleteCatalogProduct(ctx context.Context, id string) error {
	if err := s.repo.DeleteCatalogProduct(ctx, id); err != nil {
		return err
	}
	s.cache.Invalidate("catalog", "bootstrap")
	return nil
}

func (s *DashboardService) GetMenusJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("menus:all", []string{"menus"}, func() ([]byte, error) {
		menus, err := s.repo.GetMenus(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(menus)
	})
}

func (s *DashboardService) PatchMenu(ctx context.Context, id string, req model.PatchMenuRequest) (model.MenuClickItem, error) {
	updated, err := s.repo.PatchMenu(ctx, id, req)
	if err != nil {
		return model.MenuClickItem{}, err
	}
	s.cache.Invalidate("menus", "insights", "bootstrap", "public")
	return updated, nil
}

func (s *DashboardService) ReorderMenus(ctx context.Context, req model.ReorderMenusRequest) ([]model.MenuClickItem, error) {
	menus, err := s.repo.ReorderMenus(ctx, req.MenuIDs)
	if err != nil {
		return nil, err
	}
	s.cache.Invalidate("menus", "insights", "bootstrap", "public")
	return menus, nil
}

func (s *DashboardService) GetSiteSettingsJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("site:1", []string{"site"}, func() ([]byte, error) {
		cfg, err := s.repo.GetSiteSettings(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(cfg)
	})
}

func (s *DashboardService) SaveSiteSettings(ctx context.Context, cfg model.SiteSettings) (model.SiteSettings, error) {
	updated, err := s.repo.SaveSiteSettings(ctx, cfg)
	if err != nil {
		return model.SiteSettings{}, err
	}
	s.cache.Invalidate("site", "bootstrap", "public")
	return updated, nil
}

func (s *DashboardService) GetSiteCustomizationJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("customization:1", []string{"customization", "site"}, func() ([]byte, error) {
		raw, err := s.repo.GetSiteCustomization(ctx)
		if err != nil {
			return nil, err
		}
		if len(raw) == 0 {
			return []byte("{}"), nil
		}
		return []byte(raw), nil
	})
}

func (s *DashboardService) SaveSiteCustomization(ctx context.Context, raw json.RawMessage) (json.RawMessage, error) {
	updated, err := s.repo.SaveSiteCustomization(ctx, raw)
	if err != nil {
		return nil, err
	}
	s.cache.Invalidate("customization", "site", "bootstrap", "public")
	return updated, nil
}

func (s *DashboardService) GetBranchesJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("branches:all", []string{"branches"}, func() ([]byte, error) {
		list, err := s.repo.GetBranches(ctx, false)
		if err != nil {
			return nil, err
		}
		return json.Marshal(list)
	})
}

func (s *DashboardService) CreateBranch(ctx context.Context, req model.CreateBranchRequest) (model.Branch, error) {
	created, err := s.repo.CreateBranch(ctx, req)
	if err != nil {
		return model.Branch{}, err
	}
	s.cache.Invalidate("branches", "bootstrap", "public")
	return created, nil
}

func (s *DashboardService) PatchBranch(ctx context.Context, id string, req model.PatchBranchRequest) (model.Branch, error) {
	updated, err := s.repo.PatchBranch(ctx, id, req)
	if err != nil {
		return model.Branch{}, err
	}
	s.cache.Invalidate("branches", "bootstrap", "public")
	return updated, nil
}

func (s *DashboardService) DeleteBranch(ctx context.Context, id string) error {
	if err := s.repo.DeleteBranch(ctx, id); err != nil {
		return err
	}
	s.cache.Invalidate("branches", "bootstrap", "public")
	return nil
}

func (s *DashboardService) ReorderBranches(ctx context.Context, req model.ReorderBranchesRequest) ([]model.Branch, error) {
	branches, err := s.repo.ReorderBranches(ctx, req.BranchIDs)
	if err != nil {
		return nil, err
	}
	s.cache.Invalidate("branches", "bootstrap", "public")
	return branches, nil
}

func (s *DashboardService) GetTestimonialsJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("testimonials:all", []string{"testimonials"}, func() ([]byte, error) {
		list, err := s.repo.GetTestimonials(ctx, false)
		if err != nil {
			return nil, err
		}
		return json.Marshal(list)
	})
}

func (s *DashboardService) CreateTestimonial(ctx context.Context, req model.CreateTestimonialRequest) (model.Testimonial, error) {
	created, err := s.repo.CreateTestimonial(ctx, req)
	if err != nil {
		return model.Testimonial{}, err
	}
	s.cache.Invalidate("testimonials", "bootstrap", "public")
	return created, nil
}

func (s *DashboardService) PatchTestimonial(ctx context.Context, id string, req model.PatchTestimonialRequest) (model.Testimonial, error) {
	updated, err := s.repo.PatchTestimonial(ctx, id, req)
	if err != nil {
		return model.Testimonial{}, err
	}
	s.cache.Invalidate("testimonials", "bootstrap", "public")
	return updated, nil
}

func (s *DashboardService) DeleteTestimonial(ctx context.Context, id string) error {
	if err := s.repo.DeleteTestimonial(ctx, id); err != nil {
		return err
	}
	s.cache.Invalidate("testimonials", "bootstrap", "public")
	return nil
}

func (s *DashboardService) ReorderTestimonials(ctx context.Context, req model.ReorderTestimonialsRequest) ([]model.Testimonial, error) {
	testimonials, err := s.repo.ReorderTestimonials(ctx, req.TestimonialIDs)
	if err != nil {
		return nil, err
	}
	s.cache.Invalidate("testimonials", "bootstrap", "public")
	return testimonials, nil
}

func (s *DashboardService) GetInquiriesJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("inquiries:all", []string{"inquiries"}, func() ([]byte, error) {
		list, err := s.repo.GetContactInquiries(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(list)
	})
}

func (s *DashboardService) PatchInquiry(ctx context.Context, id string, req model.PatchInquiryRequest) (model.ContactInquiry, error) {
	updated, err := s.repo.PatchContactInquiry(ctx, id, req)
	if err != nil {
		return model.ContactInquiry{}, err
	}
	s.cache.Invalidate("inquiries", "bootstrap")
	return updated, nil
}

func (s *DashboardService) DeleteInquiry(ctx context.Context, id string) error {
	if err := s.repo.DeleteContactInquiry(ctx, id); err != nil {
		return err
	}
	s.cache.Invalidate("inquiries", "bootstrap")
	return nil
}

func (s *DashboardService) GetPublicSiteDataJSON(ctx context.Context) ([]byte, string, error) {
	tags := []string{"public", "prices", "hero", "menus", "site", "customization", "branches", "testimonials"}
	return s.cache.GetOrLoad("public:site-data", tags, func() ([]byte, error) {
		hero, err := s.repo.GetHeroContent(ctx)
		if err != nil {
			return nil, err
		}
		site, err := s.repo.GetSiteSettings(ctx)
		if err != nil {
			return nil, err
		}
		customization, err := s.repo.GetSiteCustomization(ctx)
		if err != nil {
			return nil, err
		}
		if len(customization) == 0 {
			customization = json.RawMessage("{}")
		}
		allMenus, err := s.repo.GetMenus(ctx)
		if err != nil {
			return nil, err
		}
		visibleMenus := make([]model.MenuClickItem, 0, len(allMenus))
		for _, m := range allMenus {
			if m.VisibleOnWeb {
				visibleMenus = append(visibleMenus, m)
			}
		}

		allPrices, err := s.repo.GetGoldPrices(ctx)
		if err != nil {
			return nil, err
		}
		visiblePrices := make([]model.GoldKaratPrice, 0, len(allPrices))
		for _, p := range allPrices {
			if p.ShowOnWeb {
				visiblePrices = append(visiblePrices, p)
			}
		}

		branches, err := s.repo.GetBranches(ctx, true)
		if err != nil {
			return nil, err
		}
		testimonials, err := s.repo.GetTestimonials(ctx, true)
		if err != nil {
			return nil, err
		}

		summary := computeTestimonialSummary(testimonials)
		payload := model.PublicSiteData{
			Hero:               hero,
			Site:               site,
			Customization:      customization,
			Menus:              visibleMenus,
			GoldPrices:         visiblePrices,
			Branches:           branches,
			Testimonials:       testimonials,
			TestimonialSummary: summary,
		}
		return json.Marshal(payload)
	})
}

func (s *DashboardService) CreatePublicContact(ctx context.Context, req model.CreatePublicContactRequest) (model.ContactInquiry, error) {
	created, err := s.repo.CreateContactInquiry(ctx, req)
	if err != nil {
		return model.ContactInquiry{}, err
	}
	_, _, _ = s.repo.RecordAnalyticsEvent(ctx, model.TrackAnalyticsEventRequest{
		EventType:  "whatsapp_click",
		VisitorID:  "contact-" + created.ID,
		Path:       "/kontak",
		MenuID:     "menu-kontak",
		MenuLabel:  "Formulir Konsultasi",
		Channel:    "organic",
		DeviceType: "desktop",
	}, "Website Publik")
	s.cache.Invalidate("inquiries", "insights", "bootstrap")
	return created, nil
}

func (s *DashboardService) TrackPublicAnalyticsEvent(ctx context.Context, req model.TrackAnalyticsEventRequest) (model.LiveEventLog, error) {
	ev, _, err := s.repo.RecordAnalyticsEvent(ctx, req, "Website Publik")
	if err != nil {
		return model.LiveEventLog{}, err
	}
	s.cache.Invalidate("insights", "bootstrap")
	return ev, nil
}

func (s *DashboardService) TrackPublicMenuClick(ctx context.Context, req model.TrackMenuClickRequest) (model.LiveEventLog, error) {
	req.Source = "Website Publik"
	if len(req.MenuID) > 64 {
		req.MenuID = req.MenuID[:64]
	}
	if len(req.MenuLabel) > 120 {
		req.MenuLabel = req.MenuLabel[:120]
	}
	return s.TrackMenuClick(ctx, req)
}

func computeTestimonialSummary(visible []model.Testimonial) model.TestimonialSummary {
	const historicalBase = 2334
	const historicalSum = 2334 * 4.9

	var visibleSum float64
	starCounts := [6]int{0, 9, 14, 23, 140, 2148} // baseline historical counts totaling 2334
	for _, t := range visible {
		if t.Rating >= 1 && t.Rating <= 5 {
			visibleSum += float64(t.Rating)
			starCounts[t.Rating]++
		}
	}

	total := historicalBase + len(visible)
	avg := 4.9
	if total > 0 {
		rawAvg := (historicalSum + visibleSum) / float64(total)
		avg = math.Round(rawAvg*10) / 10
	}

	dist := make([]model.TestimonialDistribution, 0, 5)
	for stars := 5; stars >= 1; stars-- {
		pct := 0.0
		if total > 0 {
			pct = math.Round((float64(starCounts[stars])/float64(total))*1000) / 10
		}
		dist = append(dist, model.TestimonialDistribution{
			Stars:   stars,
			Percent: pct,
		})
	}

	return model.TestimonialSummary{
		Average:      avg,
		Total:        total,
		Distribution: dist,
	}
}

func (s *DashboardService) GetMediaPresetsJSON(ctx context.Context) ([]byte, string, error) {
	return s.cache.GetOrLoad("media:presets", []string{"media"}, func() ([]byte, error) {
		presets, err := s.repo.GetMediaPresets(ctx)
		if err != nil {
			return nil, err
		}
		return json.Marshal(presets)
	})
}

func (s *DashboardService) TrackMenuClick(ctx context.Context, req model.TrackMenuClickRequest) (model.LiveEventLog, error) {
	ev, err := s.repo.RecordMenuClick(ctx, req)
	if err != nil {
		return model.LiveEventLog{}, err
	}
	s.cache.Invalidate("insights", "bootstrap")
	return ev, nil
}

func (s *DashboardService) TrackProductClick(ctx context.Context, req model.TrackProductClickRequest) (model.CatalogProduct, error) {
	updated, err := s.repo.RecordProductClick(ctx, req.ProductID)
	if err != nil {
		return model.CatalogProduct{}, err
	}
	s.cache.Invalidate("catalog", "bootstrap")
	return updated, nil
}

func (s *DashboardService) ResetSeed(ctx context.Context) ([]byte, string, error) {
	if err := seed.ResetAndSeed(ctx, s.writeDB); err != nil {
		return nil, "", err
	}
	s.cache.FlushAll()
	return s.GetBootstrapJSON(ctx, "7d", "all")
}

type insightBucket struct {
	label   string
	startMs int64
	endMs   int64
}

func buildInsightBuckets(rangeKey string, now time.Time) ([]insightBucket, int64, int64, int64) {
	loc := model.WIBLocation()
	nowWIB := now.In(loc)
	todayStart := time.Date(nowWIB.Year(), nowWIB.Month(), nowWIB.Day(), 0, 0, 0, 0, loc)

	switch rangeKey {
	case "today":
		buckets := make([]insightBucket, 0, 8)
		for i := 0; i < 8; i++ {
			bStart := todayStart.Add(time.Duration(i*3) * time.Hour)
			bEnd := bStart.Add(3 * time.Hour)
			buckets = append(buckets, insightBucket{
				label:   fmt.Sprintf("%02d:00", bStart.Hour()),
				startMs: bStart.UnixMilli(),
				endMs:   bEnd.UnixMilli(),
			})
		}
		curStart := todayStart.UnixMilli()
		curEnd := todayStart.Add(24 * time.Hour).UnixMilli()
		prevStart := todayStart.Add(-24 * time.Hour).UnixMilli()
		return buckets, prevStart, curStart, curEnd

	case "30d":
		curStartTime := todayStart.AddDate(0, 0, -29)
		buckets := make([]insightBucket, 0, 6)
		for i := 0; i < 6; i++ {
			bStart := curStartTime.AddDate(0, 0, i*5)
			bEnd := bStart.AddDate(0, 0, 5)
			buckets = append(buckets, insightBucket{
				label:   model.FormatIDShortDate(bStart),
				startMs: bStart.UnixMilli(),
				endMs:   bEnd.UnixMilli(),
			})
		}
		curStart := curStartTime.UnixMilli()
		curEnd := todayStart.AddDate(0, 0, 1).UnixMilli()
		prevStart := curStartTime.AddDate(0, 0, -30).UnixMilli()
		return buckets, prevStart, curStart, curEnd

	case "90d":
		curStartTime := todayStart.AddDate(0, 0, -89)
		buckets := make([]insightBucket, 0, 6)
		for i := 0; i < 6; i++ {
			bStart := curStartTime.AddDate(0, 0, i*15)
			bEnd := bStart.AddDate(0, 0, 15)
			buckets = append(buckets, insightBucket{
				label:   model.FormatIDShortDate(bStart),
				startMs: bStart.UnixMilli(),
				endMs:   bEnd.UnixMilli(),
			})
		}
		curStart := curStartTime.UnixMilli()
		curEnd := todayStart.AddDate(0, 0, 1).UnixMilli()
		prevStart := curStartTime.AddDate(0, 0, -90).UnixMilli()
		return buckets, prevStart, curStart, curEnd

	default: // "7d"
		curStartTime := todayStart.AddDate(0, 0, -6)
		buckets := make([]insightBucket, 0, 7)
		for i := 0; i < 7; i++ {
			bStart := curStartTime.AddDate(0, 0, i)
			bEnd := bStart.AddDate(0, 0, 1)
			buckets = append(buckets, insightBucket{
				label:   model.FormatIDShortDate(bStart),
				startMs: bStart.UnixMilli(),
				endMs:   bEnd.UnixMilli(),
			})
		}
		curStart := curStartTime.UnixMilli()
		curEnd := todayStart.AddDate(0, 0, 1).UnixMilli()
		prevStart := curStartTime.AddDate(0, 0, -7).UnixMilli()
		return buckets, prevStart, curStart, curEnd
	}
}

func computePercentDelta(current, previous int) float64 {
	if current == 0 && previous == 0 {
		return 0
	}
	if previous == 0 {
		return 100
	}
	return math.Round(((float64(current-previous)/float64(previous))*100.0)*10) / 10
}

func (s *DashboardService) computeInsights(ctx context.Context, rangeKey, channelKey, search, sortBy string) (model.InsightsResponse, error) {
	rangeMetas, channelMetas, err := s.repo.GetTrafficMeta(ctx)
	if err != nil {
		return model.InsightsResponse{}, err
	}

	selectedRange := repository.TrafficRangeMeta{Key: "7d", Label: "7 Hari", ScaleFactor: 1.0, PrevDeltaPct: 0}
	for _, rm := range rangeMetas {
		if rm.Key == rangeKey {
			selectedRange = rm
		}
	}

	selectedChannel := repository.TrafficChannelMeta{Key: "all", Label: "Semua Kanal", Ratio: 1.0}
	channelsOut := make([]model.ChannelOptionMeta, 0, len(channelMetas))
	for _, cm := range channelMetas {
		channelsOut = append(channelsOut, model.ChannelOptionMeta{
			Key:   cm.Key,
			Label: cm.Label,
		})
		if cm.Key == channelKey {
			selectedChannel = cm
		}
	}

	now := time.Now()
	loc := model.WIBLocation()
	nowWIB := now.In(loc)
	todayStartMs := time.Date(nowWIB.Year(), nowWIB.Month(), nowWIB.Day(), 0, 0, 0, 0, loc).UnixMilli()

	buckets, prevStartMs, curStartMs, curEndMs := buildInsightBuckets(selectedRange.Key, now)

	events, err := s.repo.GetAnalyticsEventsBetween(ctx, prevStartMs, curEndMs, selectedChannel.Key)
	if err != nil {
		return model.InsightsResponse{}, err
	}

	liveEvents, _, _, err := s.repo.GetLiveEventsAndCounts(ctx, 30)
	if err != nil {
		return model.InsightsResponse{}, err
	}

	bucketVisitors := make([]map[string]struct{}, len(buckets))
	for i := range bucketVisitors {
		bucketVisitors[i] = make(map[string]struct{})
	}
	series := make([]model.TrafficPoint, len(buckets))
	for i, b := range buckets {
		series[i] = model.TrafficPoint{Label: b.label}
	}

	curVisitorsSet := make(map[string]struct{})
	prevVisitorsSet := make(map[string]struct{})
	var clicksTotal, priceChecksTotal, waLeadsTotal int

	menuCurClicks := make(map[string]int)
	menuPrevClicks := make(map[string]int)
	todayMenuClicks := make(map[string]int)
	menuDurationSum := make(map[string]int)
	menuDurationCount := make(map[string]int)
	menuMobileEvents := make(map[string]int)
	menuDeviceTotal := make(map[string]int)

	for _, ev := range events {
		if ev.CreatedAtMs < curStartMs {
			if ev.EventType != "page_duration" && ev.VisitorID != "" {
				prevVisitorsSet[ev.VisitorID] = struct{}{}
			}
			if ev.EventType == "menu_click" && ev.MenuID != "" {
				menuPrevClicks[ev.MenuID]++
			}
			continue
		}

		// Current period event
		if ev.EventType != "page_duration" && ev.VisitorID != "" {
			curVisitorsSet[ev.VisitorID] = struct{}{}
		}

		if ev.MenuID != "" {
			switch ev.EventType {
			case "menu_click":
				menuCurClicks[ev.MenuID]++
				if ev.CreatedAtMs >= todayStartMs {
					todayMenuClicks[ev.MenuID]++
				}
				menuDeviceTotal[ev.MenuID]++
				if ev.DeviceType == "mobile" {
					menuMobileEvents[ev.MenuID]++
				}
			case "page_view":
				menuDeviceTotal[ev.MenuID]++
				if ev.DeviceType == "mobile" {
					menuMobileEvents[ev.MenuID]++
				}
			case "page_duration":
				if ev.DurationSec > 0 {
					menuDurationSum[ev.MenuID] += ev.DurationSec
					menuDurationCount[ev.MenuID]++
				}
			}
		}

		switch ev.EventType {
		case "menu_click":
			clicksTotal++
		case "price_check":
			priceChecksTotal++
		case "whatsapp_click":
			waLeadsTotal++
		}

		// Assign to time bucket
		for idx, b := range buckets {
			if ev.CreatedAtMs >= b.startMs && ev.CreatedAtMs < b.endMs {
				if ev.EventType != "page_duration" && ev.VisitorID != "" {
					bucketVisitors[idx][ev.VisitorID] = struct{}{}
				}
				switch ev.EventType {
				case "menu_click":
					series[idx].MenuClicks++
				case "price_check":
					series[idx].PriceChecks++
				case "whatsapp_click":
					series[idx].WhatsappLeads++
				}
				break
			}
		}
	}

	for i := range series {
		series[i].Visitors = len(bucketVisitors[i])
	}

	visitorsTotal := len(curVisitorsSet)
	prevVisitorsTotal := len(prevVisitorsSet)
	visitorsDeltaPct := computePercentDelta(visitorsTotal, prevVisitorsTotal)

	var avgClicksPerVisit, waConvRate float64
	if visitorsTotal > 0 {
		avgClicksPerVisit = float64(clicksTotal) / float64(visitorsTotal)
		waConvRate = (float64(waLeadsTotal) / float64(visitorsTotal)) * 100.0
	}

	totals := model.InsightsTotals{
		Visitors:          visitorsTotal,
		VisitorsDeltaPct:  visitorsDeltaPct,
		TotalClicks:       clicksTotal,
		PriceChecks:       priceChecksTotal,
		WhatsappLeads:     waLeadsTotal,
		AvgClicksPerVisit: avgClicksPerVisit,
		WaConvRate:        waConvRate,
	}

	rangesOut := make([]model.RangeOptionMeta, 0, len(rangeMetas))
	for _, rm := range rangeMetas {
		delta := 0.0
		if rm.Key == selectedRange.Key {
			delta = visitorsDeltaPct
		}
		rangesOut = append(rangesOut, model.RangeOptionMeta{
			Key:          rm.Key,
			Label:        rm.Label,
			PrevDeltaPct: delta,
		})
	}

	rawMenus, err := s.repo.GetMenus(ctx)
	if err != nil {
		return model.InsightsResponse{}, err
	}

	scaledMenus := make([]model.ComputedMenuClickItem, 0, len(rawMenus))
	grandTotal := 0
	for _, m := range rawMenus {
		curClicks := menuCurClicks[m.ID]
		prevClicks := menuPrevClicks[m.ID]
		avgDur := 0
		if cnt := menuDurationCount[m.ID]; cnt > 0 {
			avgDur = int(math.Round(float64(menuDurationSum[m.ID]) / float64(cnt)))
		}
		mobilePct := 0
		if devTotal := menuDeviceTotal[m.ID]; devTotal > 0 {
			mobilePct = int(math.Round((float64(menuMobileEvents[m.ID]) / float64(devTotal)) * 100.0))
		}
		m.Clicks = curClicks
		m.PrevClicks = prevClicks
		m.AvgDurationSec = avgDur
		m.MobileSharePct = mobilePct

		grandTotal += curClicks
		scaledMenus = append(scaledMenus, model.ComputedMenuClickItem{
			MenuClickItem: m,
			ScaledClicks:  curClicks,
			GrowthPct:     computePercentDelta(curClicks, prevClicks),
			LiveBonus:     todayMenuClicks[m.ID],
		})
	}

	q := strings.ToLower(search)
	filteredMenus := make([]model.ComputedMenuClickItem, 0, len(scaledMenus))
	for _, m := range scaledMenus {
		if grandTotal > 0 {
			m.SharePct = (float64(m.ScaledClicks) / float64(grandTotal)) * 100.0
		} else {
			m.SharePct = 0
		}
		if q != "" {
			if !strings.Contains(strings.ToLower(m.Label), q) &&
				!strings.Contains(strings.ToLower(m.Path), q) &&
				!strings.Contains(strings.ToLower(m.Category), q) {
				continue
			}
		}
		filteredMenus = append(filteredMenus, m)
	}

	sort.SliceStable(filteredMenus, func(i, j int) bool {
		switch sortBy {
		case "growth":
			return filteredMenus[i].GrowthPct > filteredMenus[j].GrowthPct
		case "duration":
			return filteredMenus[i].AvgDurationSec > filteredMenus[j].AvgDurationSec
		default:
			return filteredMenus[i].ScaledClicks > filteredMenus[j].ScaledClicks
		}
	})

	return model.InsightsResponse{
		Range:        selectedRange.Key,
		Channel:      selectedChannel.Key,
		RangeLabel:   selectedRange.Label,
		ChannelLabel: selectedChannel.Label,
		Series:       series,
		Totals:       totals,
		Menus:        filteredMenus,
		LiveEvents:   liveEvents,
		Ranges:       rangesOut,
		Channels:     channelsOut,
	}, nil
}

func normalizeInsightsParams(rangeKey, channelKey string) (string, string) {
	switch rangeKey {
	case "today", "7d", "30d", "90d":
	default:
		rangeKey = "7d"
	}
	switch channelKey {
	case "all", "organic", "instagram", "whatsapp":
	default:
		channelKey = "all"
	}
	return rangeKey, channelKey
}

func normalizeSortBy(sortBy string) string {
	switch sortBy {
	case "growth", "duration", "clicks":
		return sortBy
	default:
		return "clicks"
	}
}
