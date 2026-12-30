package model

import (
	"encoding/json"
	"fmt"
	"time"
)

var wibLocation = time.FixedZone("WIB", 7*3600)

var indonesianShortMonths = [12]string{
	"Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
	"Jul", "Agu", "Sep", "Okt", "Nov", "Des",
}

// WIBLocation returns the fixed UTC+7 timezone used for Emaspedia operational timestamps.
func WIBLocation() *time.Location {
	return wibLocation
}

// FormatIDShortDate formats a date in Indonesian short day-month format, e.g. "18 Des".
func FormatIDShortDate(t time.Time) string {
	locTime := t.In(wibLocation)
	month := indonesianShortMonths[locTime.Month()-1]
	return fmt.Sprintf("%02d %s", locTime.Day(), month)
}

// FormatIDTimestamp formats a timestamp in Indonesian short format, e.g. "15 Des 2026, 09:00".
func FormatIDTimestamp(t time.Time) string {
	locTime := t.In(wibLocation)
	month := indonesianShortMonths[locTime.Month()-1]
	return fmt.Sprintf("%02d %s %04d, %02d.%02d",
		locTime.Day(), month, locTime.Year(), locTime.Hour(), locTime.Minute())
}

// FormatIDTime formats a clock time in Indonesian HH.MM.SS format, e.g. "09.05.12".
func FormatIDTime(t time.Time) string {
	locTime := t.In(wibLocation)
	return fmt.Sprintf("%02d.%02d.%02d", locTime.Hour(), locTime.Minute(), locTime.Second())
}

// TrafficPoint represents one time-series bucket for dashboard charts.
type TrafficPoint struct {
	Label         string `json:"label"`
	Visitors      int    `json:"visitors"`
	MenuClicks    int    `json:"menuClicks"`
	PriceChecks   int    `json:"priceChecks"`
	WhatsappLeads int    `json:"whatsappLeads"`
}

// MenuClickItem represents a storefront navigation menu item and its baseline metrics.
type MenuClickItem struct {
	ID             string `json:"id"`
	Label          string `json:"label"`
	Path           string `json:"path"`
	Category       string `json:"category"`
	Clicks         int    `json:"clicks"`
	PrevClicks     int    `json:"prevClicks"`
	AvgDurationSec int    `json:"avgDurationSec"`
	MobileSharePct int    `json:"mobileSharePct"`
	VisibleOnWeb   bool   `json:"visibleOnWeb"`
	TopSubAction   string `json:"topSubAction"`
}

// ComputedMenuClickItem augments MenuClickItem with backend-aggregated range/channel metrics.
type ComputedMenuClickItem struct {
	MenuClickItem
	ScaledClicks int     `json:"scaledClicks"`
	SharePct     float64 `json:"sharePct"`
	GrowthPct    float64 `json:"growthPct"`
	LiveBonus    int     `json:"liveBonus"`
}

// GoldKaratPrice represents a gold karat sell and buyback price entry.
type GoldKaratPrice struct {
	ID                string  `json:"id"`
	Karat             string  `json:"karat"`
	PurityLabel       string  `json:"purityLabel"`
	PurityRatio       float64 `json:"purityRatio"`
	Category          string  `json:"category"`
	SellPrice         int64   `json:"sellPrice"`
	BuybackPrice      int64   `json:"buybackPrice"`
	PreviousSellPrice int64   `json:"previousSellPrice"`
	ShowOnWeb         bool    `json:"showOnWeb"`
	LockedFromBulk    bool    `json:"lockedFromBulk"`
	IsCustom          bool    `json:"isCustom"`
	UpdatedAt         string  `json:"updatedAt"`
}

// PriceHistoryEntry records an audit log entry for a gold price change.
type PriceHistoryEntry struct {
	ID              string `json:"id"`
	KaratID         string `json:"karatId"`
	Timestamp       string `json:"timestamp"`
	AdminName       string `json:"adminName"`
	Karat           string `json:"karat"`
	OldSellPrice    int64  `json:"oldSellPrice"`
	NewSellPrice    int64  `json:"newSellPrice"`
	OldBuybackPrice int64  `json:"oldBuybackPrice"`
	NewBuybackPrice int64  `json:"newBuybackPrice"`
	Note            string `json:"note"`
	CreatedAt       int64  `json:"createdAt"`
}

// PublicPriceHistoryEntry exposes non-sensitive gold price change points for the public website.
type PublicPriceHistoryEntry struct {
	ID           string `json:"id"`
	KaratID      string `json:"karatId"`
	Timestamp    string `json:"timestamp"`
	Karat        string `json:"karat"`
	OldSellPrice int64  `json:"oldSellPrice"`
	NewSellPrice int64  `json:"newSellPrice"`
	CreatedAt    int64  `json:"createdAt"`
}

// HeroContentConfig stores storefront hero banner and announcement settings.
type HeroContentConfig struct {
	AnnouncementEnabled bool   `json:"announcementEnabled"`
	AnnouncementText    string `json:"announcementText"`
	Headline            string `json:"headline"`
	Subheadline         string `json:"subheadline"`
	PrimaryCtaLabel     string `json:"primaryCtaLabel"`
	SecondaryCtaLabel   string `json:"secondaryCtaLabel"`
	HeroImage           string `json:"heroImage"`
	ShowLivePriceStrip  bool   `json:"showLivePriceStrip"`
}

// CatalogProduct represents a storefront jewelry or bullion catalog item.
type CatalogProduct struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	SKU         string  `json:"sku"`
	Category    string  `json:"category"`
	KaratID     string  `json:"karatId"`
	WeightGrams float64 `json:"weightGrams"`
	MakingFee   int64   `json:"makingFee"`
	StockStatus string  `json:"stockStatus"`
	Featured    bool    `json:"featured"`
	Image       string  `json:"image"`
	ClicksCount int     `json:"clicksCount"`
}

// LiveEventLog represents a menu click recorded from the storefront or live preview.
type LiveEventLog struct {
	ID        string `json:"id"`
	Time      string `json:"time"`
	MenuID    string `json:"menuId"`
	MenuLabel string `json:"menuLabel"`
	Source    string `json:"source"`
}

// MediaPreset represents a selectable studio image asset.
type MediaPreset struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	URL   string `json:"url"`
}

// AdminProfile describes the active dashboard administrator.
type AdminProfile struct {
	Name string `json:"name"`
	Role string `json:"role"`
}

// RangeOptionMeta describes an analytics timeframe filter option.
type RangeOptionMeta struct {
	Key          string  `json:"key"`
	Label        string  `json:"label"`
	PrevDeltaPct float64 `json:"prevDeltaPct"`
}

// ChannelOptionMeta describes an analytics traffic channel filter option.
type ChannelOptionMeta struct {
	Key   string `json:"key"`
	Label string `json:"label"`
}

// InsightsTotals contains aggregated KPI metrics for the selected range & channel.
type InsightsTotals struct {
	Visitors          int     `json:"visitors"`
	VisitorsDeltaPct  float64 `json:"visitorsDeltaPct"`
	TotalClicks       int     `json:"totalClicks"`
	PriceChecks       int     `json:"priceChecks"`
	WhatsappLeads     int     `json:"whatsappLeads"`
	AvgClicksPerVisit float64 `json:"avgClicksPerVisit"`
	WaConvRate        float64 `json:"waConvRate"`
}

// InsightsResponse is the response payload for GET /api/v1/insights.
type InsightsResponse struct {
	Range        string                  `json:"range"`
	Channel      string                  `json:"channel"`
	RangeLabel   string                  `json:"rangeLabel"`
	ChannelLabel string                  `json:"channelLabel"`
	Series       []TrafficPoint          `json:"series"`
	Totals       InsightsTotals          `json:"totals"`
	Menus        []ComputedMenuClickItem `json:"menus"`
	LiveEvents   []LiveEventLog          `json:"liveEvents"`
	Ranges       []RangeOptionMeta       `json:"ranges"`
	Channels     []ChannelOptionMeta     `json:"channels"`
}

// DashboardBootstrap aggregates all initial dashboard state in a single round-trip.
type DashboardBootstrap struct {
	AdminProfile         AdminProfile        `json:"adminProfile"`
	GoldPrices           []GoldKaratPrice    `json:"goldPrices"`
	PriceHistory         []PriceHistoryEntry `json:"priceHistory"`
	HeroContent          HeroContentConfig   `json:"heroContent"`
	SiteSettings         SiteSettings        `json:"siteSettings"`
	SiteCustomization    json.RawMessage     `json:"siteCustomization"`
	CatalogProducts      []CatalogProduct    `json:"catalogProducts"`
	Menus                []MenuClickItem     `json:"menus"`
	Branches             []Branch            `json:"branches"`
	Testimonials         []Testimonial       `json:"testimonials"`
	ContactInquiries     []ContactInquiry    `json:"contactInquiries"`
	UnreadInquiriesCount int                 `json:"unreadInquiriesCount"`
	Insights             InsightsResponse    `json:"insights"`
	LiveEvents           []LiveEventLog      `json:"liveEvents"`
	MediaPresets         []MediaPreset       `json:"mediaPresets"`
}

// SiteSettings stores global Emaspedia brand, contact, hours, and social links.
type SiteSettings struct {
	BrandName        string `json:"brandName"`
	Tagline          string `json:"tagline"`
	Established      string `json:"established"`
	Description      string `json:"description"`
	Address          string `json:"address"`
	PhoneDisplay     string `json:"phoneDisplay"`
	PhoneHref        string `json:"phoneHref"`
	WhatsappDisplay  string `json:"whatsappDisplay"`
	WhatsappHref     string `json:"whatsappHref"`
	Email            string `json:"email"`
	OperationalHours string `json:"operationalHours"`
	ShowroomHours    string `json:"showroomHours"`
	MapsURL          string `json:"mapsUrl"`
	InstagramURL     string `json:"instagramUrl"`
	TiktokURL        string `json:"tiktokUrl"`
	FacebookURL      string `json:"facebookUrl"`
	UpdatedAt        string `json:"updatedAt"`
}

// BranchHour represents an operational hours slot for a branch.
type BranchHour struct {
	Days string `json:"days"`
	Time string `json:"time"`
}

// Branch represents a physical Emaspedia branch location.
type Branch struct {
	ID           string       `json:"id"`
	Name         string       `json:"name"`
	ShortName    string       `json:"shortName"`
	City         string       `json:"city"`
	Region       string       `json:"region"`
	Address      string       `json:"address"`
	AddressNote  string       `json:"addressNote"`
	Hours        []BranchHour `json:"hours"`
	Whatsapp     string       `json:"whatsapp"`
	WhatsappHref string       `json:"whatsappHref"`
	MapsURL      string       `json:"mapsUrl"`
	Tag          string       `json:"tag"`
	IsFlagship   bool         `json:"isFlagship"`
	ShowOnWeb    bool         `json:"showOnWeb"`
	SortOrder    int          `json:"sortOrder"`
}

// CreateBranchRequest is the payload for POST /api/v1/branches.
type CreateBranchRequest struct {
	Name         string       `json:"name"`
	ShortName    string       `json:"shortName"`
	City         string       `json:"city"`
	Region       string       `json:"region"`
	Address      string       `json:"address"`
	AddressNote  string       `json:"addressNote"`
	Hours        []BranchHour `json:"hours"`
	Whatsapp     string       `json:"whatsapp"`
	WhatsappHref string       `json:"whatsappHref"`
	MapsURL      string       `json:"mapsUrl"`
	Tag          string       `json:"tag"`
	IsFlagship   bool         `json:"isFlagship"`
	ShowOnWeb    *bool        `json:"showOnWeb"`
}

// PatchBranchRequest is the payload for PATCH /api/v1/branches/{id}.
type PatchBranchRequest struct {
	Name         *string      `json:"name"`
	ShortName    *string      `json:"shortName"`
	City         *string      `json:"city"`
	Region       *string      `json:"region"`
	Address      *string      `json:"address"`
	AddressNote  *string      `json:"addressNote"`
	Hours        []BranchHour `json:"hours"`
	Whatsapp     *string      `json:"whatsapp"`
	WhatsappHref *string      `json:"whatsappHref"`
	MapsURL      *string      `json:"mapsUrl"`
	Tag          *string      `json:"tag"`
	IsFlagship   *bool        `json:"isFlagship"`
	ShowOnWeb    *bool        `json:"showOnWeb"`
}

// Testimonial represents a customer review displayed on Emaspedia.
type Testimonial struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Role        string `json:"role"`
	City        string `json:"city"`
	Branch      string `json:"branch"`
	Rating      int    `json:"rating"`
	Quote       string `json:"quote"`
	Highlight   string `json:"highlight"`
	Date        string `json:"date"`
	AvatarIndex int    `json:"avatarIndex"`
	ShowOnWeb   bool   `json:"showOnWeb"`
	SortOrder   int    `json:"sortOrder"`
}

// CreateTestimonialRequest is the payload for POST /api/v1/testimonials.
type CreateTestimonialRequest struct {
	Name        string `json:"name"`
	Role        string `json:"role"`
	City        string `json:"city"`
	Branch      string `json:"branch"`
	Rating      int    `json:"rating"`
	Quote       string `json:"quote"`
	Highlight   string `json:"highlight"`
	Date        string `json:"date"`
	AvatarIndex int    `json:"avatarIndex"`
	ShowOnWeb   *bool  `json:"showOnWeb"`
}

// PatchTestimonialRequest is the payload for PATCH /api/v1/testimonials/{id}.
type PatchTestimonialRequest struct {
	Name        *string `json:"name"`
	Role        *string `json:"role"`
	City        *string `json:"city"`
	Branch      *string `json:"branch"`
	Rating      *int    `json:"rating"`
	Quote       *string `json:"quote"`
	Highlight   *string `json:"highlight"`
	Date        *string `json:"date"`
	AvatarIndex *int    `json:"avatarIndex"`
	ShowOnWeb   *bool   `json:"showOnWeb"`
}

// TestimonialDistribution represents percentage share per star rating.
type TestimonialDistribution struct {
	Stars   int     `json:"stars"`
	Percent float64 `json:"percent"`
}

// TestimonialSummary aggregates rating metrics for the public website.
type TestimonialSummary struct {
	Average      float64                   `json:"average"`
	Total        int                       `json:"total"`
	Distribution []TestimonialDistribution `json:"distribution"`
}

// ContactInquiry represents a contact form submission from the public website.
type ContactInquiry struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Whatsapp  string `json:"whatsapp"`
	Email     string `json:"email,omitempty"`
	Subject   string `json:"subject"`
	Message   string `json:"message"`
	Status    string `json:"status"`
	AdminNote string `json:"adminNote"`
	CreatedAt string `json:"createdAt"`
}

// CreatePublicContactRequest is the payload for POST /api/v1/public/contact.
type CreatePublicContactRequest struct {
	Name     string `json:"name"`
	Whatsapp string `json:"whatsapp"`
	Email    string `json:"email,omitempty"`
	Subject  string `json:"subject"`
	Message  string `json:"message"`
}

// PatchInquiryRequest is the payload for PATCH /api/v1/inquiries/{id}.
type PatchInquiryRequest struct {
	Status    *string `json:"status"`
	AdminNote *string `json:"adminNote"`
}

// ReorderMenusRequest is the payload for PUT /api/v1/menus/reorder.
type ReorderMenusRequest struct {
	MenuIDs []string `json:"menuIds"`
}

// ReorderBranchesRequest is the payload for PUT /api/v1/branches/reorder.
type ReorderBranchesRequest struct {
	BranchIDs []string `json:"branchIds"`
}

// ReorderTestimonialsRequest is the payload for PUT /api/v1/testimonials/reorder.
type ReorderTestimonialsRequest struct {
	TestimonialIDs []string `json:"testimonialIds"`
}

// PublicSiteData aggregates all public website configuration and content in one cacheable payload.
type PublicSiteData struct {
	Hero               HeroContentConfig  `json:"hero"`
	Site               SiteSettings       `json:"site"`
	Customization      json.RawMessage    `json:"customization"`
	Menus              []MenuClickItem    `json:"menus"`
	GoldPrices         []GoldKaratPrice   `json:"goldPrices"`
	Branches           []Branch           `json:"branches"`
	Testimonials       []Testimonial      `json:"testimonials"`
	TestimonialSummary TestimonialSummary `json:"testimonialSummary"`
}

// PublishPricesRequest is the payload for PUT /api/v1/prices/publish.
type PublishPricesRequest struct {
	Prices []GoldKaratPrice `json:"prices"`
	Note   string           `json:"note"`
}

// PublishPricesResponse returns the updated prices and audit history.
type PublishPricesResponse struct {
	GoldPrices   []GoldKaratPrice    `json:"goldPrices"`
	PriceHistory []PriceHistoryEntry `json:"priceHistory"`
}

// CreateCatalogProductRequest is the payload for POST /api/v1/catalog.
type CreateCatalogProductRequest struct {
	Name        string  `json:"name"`
	SKU         string  `json:"sku"`
	Category    string  `json:"category"`
	KaratID     string  `json:"karatId"`
	WeightGrams float64 `json:"weightGrams"`
	MakingFee   int64   `json:"makingFee"`
	StockStatus string  `json:"stockStatus"`
	Featured    *bool   `json:"featured"`
	Image       string  `json:"image"`
}

// PatchCatalogProductRequest is the payload for PATCH /api/v1/catalog/{id}.
type PatchCatalogProductRequest struct {
	Name        *string  `json:"name"`
	Category    *string  `json:"category"`
	KaratID     *string  `json:"karatId"`
	WeightGrams *float64 `json:"weightGrams"`
	MakingFee   *int64   `json:"makingFee"`
	StockStatus *string  `json:"stockStatus"`
	Featured    *bool    `json:"featured"`
	Image       *string  `json:"image"`
}

// PatchMenuRequest is the payload for PATCH /api/v1/menus/{id}.
type PatchMenuRequest struct {
	Label        *string `json:"label"`
	VisibleOnWeb *bool   `json:"visibleOnWeb"`
}

// TrackMenuClickRequest is the payload for POST /api/v1/events/menu-click.
type TrackMenuClickRequest struct {
	MenuID    string `json:"menuId"`
	MenuLabel string `json:"menuLabel"`
	Source    string `json:"source"`
}

// TrackProductClickRequest is the payload for POST /api/v1/events/product-click.
type TrackProductClickRequest struct {
	ProductID string `json:"productId"`
}

// TrackAnalyticsEventRequest is the payload for POST /api/v1/public/events/track.
type TrackAnalyticsEventRequest struct {
	EventType   string `json:"eventType"`
	VisitorID   string `json:"visitorId"`
	SessionID   string `json:"sessionId"`
	Path        string `json:"path"`
	MenuID      string `json:"menuId"`
	MenuLabel   string `json:"menuLabel"`
	Channel     string `json:"channel"`
	DeviceType  string `json:"deviceType"`
	DurationSec int    `json:"durationSec"`
}

// AnalyticsEventRow represents one raw event row queried for insights aggregation.
type AnalyticsEventRow struct {
	EventType   string
	VisitorID   string
	Path        string
	MenuID      string
	MenuLabel   string
	Channel     string
	DeviceType  string
	DurationSec int
	CreatedAtMs int64
}

// APIError is a uniform JSON error envelope.
type APIError struct {
	Error string `json:"error"`
}

// AdminUser represents a dashboard administrator account (never exposes password hash).
type AdminUser struct {
	ID                  string `json:"id"`
	Name                string `json:"name"`
	Email               string `json:"email"`
	Role                string `json:"role"`
	IsActive            bool   `json:"isActive"`
	LastLoginAt         string `json:"lastLoginAt"`
	CreatedAt           string `json:"createdAt"`
	ActiveSessionsCount int    `json:"activeSessionsCount"`
}

// LoginRequest is the payload for POST /api/v1/auth/login.
type LoginRequest struct {
	Email      string `json:"email"`
	Password   string `json:"password"`
	RememberMe bool   `json:"rememberMe"`
}

// AuthResponse is returned by login and /auth/me endpoints.
type AuthResponse struct {
	User  AdminUser `json:"user"`
	Token string    `json:"token,omitempty"`
}

// CreateUserRequest is the payload for POST /api/v1/users.
type CreateUserRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Role     string `json:"role"`
}

// PatchUserRequest is the payload for PATCH /api/v1/users/{id}.
type PatchUserRequest struct {
	Name     *string `json:"name"`
	Email    *string `json:"email"`
	Password *string `json:"password"`
	IsActive *bool   `json:"isActive"`
}
