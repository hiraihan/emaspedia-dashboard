package handler

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"emaspedia-backend/internal/auth"
	"emaspedia-backend/internal/model"
	"emaspedia-backend/internal/repository"
	"emaspedia-backend/internal/service"
)

// NewRouter constructs the HTTP router with middleware, static asset serving, and all API routes.
func NewRouter(
	svc *service.DashboardService,
	assetsDir string,
	corsOrigins []string,
	cookieSecure bool,
	logger *slog.Logger,
) http.Handler {
	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(slogMiddleware(logger))
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(15 * time.Second))
	r.Use(corsMiddleware(corsOrigins))
	r.Use(middleware.Compress(5))

	h := &apiHandler{
		svc:          svc,
		assetsDir:    assetsDir,
		cookieSecure: cookieSecure,
		logger:       logger,
	}

	r.Get("/healthz", h.handleHealth)
	r.Head("/healthz", h.handleHealth)
	r.Get("/health", h.handleHealth)
	r.Head("/health", h.handleHealth)
	r.Get("/healthy", h.handleHealth)
	r.Head("/healthy", h.handleHealth)
	r.Get("/assets/images/*", h.handleStaticSubdir("images"))
	r.Head("/assets/images/*", h.handleStaticSubdir("images"))
	r.Get("/assets/brand/*", h.handleStaticSubdir("brand"))
	r.Head("/assets/brand/*", h.handleStaticSubdir("brand"))

	r.Route("/api/v1", func(api chi.Router) {
		api.Get("/health", h.handleHealth)
		api.Head("/health", h.handleHealth)
		api.Get("/healthy", h.handleHealth)
		api.Head("/healthy", h.handleHealth)

		// Public storefront endpoints (read-only site data, contact form, click telemetry)
		api.Route("/public", func(pub chi.Router) {
			pub.Get("/site-data", h.handleGetPublicSiteData)
			pub.Get("/price-history", h.handleGetPublicPriceHistory)
			pub.Post("/contact", h.handleCreatePublicContact)
			pub.Post("/events/menu-click", h.handleTrackPublicMenuClick)
			pub.Post("/events/track", h.handleTrackPublicAnalyticsEvent)
		})

		// Public authentication endpoints
		api.Post("/auth/login", h.handleLogin)
		api.Get("/auth/me", h.handleMe)
		api.Post("/auth/logout", h.handleLogout)

		// Protected admin routes
		api.Group(func(protected chi.Router) {
			protected.Use(h.requireAdmin)

			protected.Get("/dashboard/bootstrap", h.handleBootstrap)
			protected.Get("/insights", h.handleGetInsights)
			protected.Get("/insights/export", h.handleExportInsightsCSV)

			protected.Get("/prices", h.handleGetPrices)
			protected.Put("/prices/publish", h.handlePublishPrices)
			protected.Get("/prices/history", h.handleGetPriceHistory)
			protected.Post("/prices/history/{id}/revert", h.handleRevertPriceHistory)

			protected.Get("/content/hero", h.handleGetHero)
			protected.Put("/content/hero", h.handleSaveHero)
			protected.Get("/content/site", h.handleGetSiteSettings)
			protected.Put("/content/site", h.handleSaveSiteSettings)
			protected.Get("/content/customization", h.handleGetSiteCustomization)
			protected.Put("/content/customization", h.handleSaveSiteCustomization)

			protected.Get("/catalog", h.handleGetCatalog)
			protected.Post("/catalog", h.handleCreateCatalog)
			protected.Patch("/catalog/{id}", h.handlePatchCatalog)
			protected.Delete("/catalog/{id}", h.handleDeleteCatalog)

			protected.Get("/menus", h.handleGetMenus)
			protected.Put("/menus/reorder", h.handleReorderMenus)
			protected.Patch("/menus/{id}", h.handlePatchMenu)

			protected.Get("/branches", h.handleGetBranches)
			protected.Post("/branches", h.handleCreateBranch)
			protected.Put("/branches/reorder", h.handleReorderBranches)
			protected.Patch("/branches/{id}", h.handlePatchBranch)
			protected.Delete("/branches/{id}", h.handleDeleteBranch)

			protected.Get("/testimonials", h.handleGetTestimonials)
			protected.Post("/testimonials", h.handleCreateTestimonial)
			protected.Put("/testimonials/reorder", h.handleReorderTestimonials)
			protected.Patch("/testimonials/{id}", h.handlePatchTestimonial)
			protected.Delete("/testimonials/{id}", h.handleDeleteTestimonial)

			protected.Get("/inquiries", h.handleGetInquiries)
			protected.Patch("/inquiries/{id}", h.handlePatchInquiry)
			protected.Delete("/inquiries/{id}", h.handleDeleteInquiry)

			protected.Get("/media/presets", h.handleGetMediaPresets)

			protected.Post("/events/menu-click", h.handleTrackMenuClick)
			protected.Post("/events/product-click", h.handleTrackProductClick)

			protected.Post("/admin/reset-seed", h.handleResetSeed)

			protected.Get("/users", h.handleListUsers)
			protected.Post("/users", h.handleCreateUser)
			protected.Patch("/users/{id}", h.handlePatchUser)
			protected.Delete("/users/{id}", h.handleDeleteUser)
		})
	})

	return r
}

type apiHandler struct {
	svc          *service.DashboardService
	assetsDir    string
	cookieSecure bool
	logger       *slog.Logger
}

func extractSessionToken(r *http.Request) string {
	authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
	if len(authHeader) > 7 && strings.EqualFold(authHeader[:7], "Bearer ") {
		if token := strings.TrimSpace(authHeader[7:]); token != "" {
			return token
		}
	}
	cookie, err := r.Cookie(auth.SessionCookieName)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(cookie.Value)
}

func (h *apiHandler) cookieSameSite() http.SameSite {
	if h.cookieSecure {
		return http.SameSiteNoneMode
	}
	return http.SameSiteLaxMode
}

func (h *apiHandler) requireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := extractSessionToken(r)
		if token == "" {
			writeError(w, http.StatusUnauthorized, "Sesi tidak valid atau telah berakhir")
			return
		}
		user, err := h.svc.Authenticate(r.Context(), token)
		if err != nil {
			writeError(w, http.StatusUnauthorized, "Sesi tidak valid atau telah berakhir")
			return
		}
		ctx := auth.WithUser(r.Context(), user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func (h *apiHandler) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req model.LoginRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	user, rawToken, expiresAt, err := h.svc.Login(r.Context(), req, r.UserAgent(), r.RemoteAddr)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    rawToken,
		Path:     "/",
		Expires:  expiresAt,
		MaxAge:   int(time.Until(expiresAt).Seconds()),
		HttpOnly: true,
		SameSite: h.cookieSameSite(),
		Secure:   h.cookieSecure,
	})
	writeJSON(w, http.StatusOK, model.AuthResponse{User: user, Token: rawToken})
}

func (h *apiHandler) handleMe(w http.ResponseWriter, r *http.Request) {
	token := extractSessionToken(r)
	if token == "" {
		writeError(w, http.StatusUnauthorized, "Belum masuk")
		return
	}
	user, err := h.svc.Authenticate(r.Context(), token)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "Sesi tidak valid atau telah berakhir")
		return
	}
	writeJSON(w, http.StatusOK, model.AuthResponse{User: user})
}

func (h *apiHandler) handleLogout(w http.ResponseWriter, r *http.Request) {
	if token := extractSessionToken(r); token != "" {
		_ = h.svc.Logout(r.Context(), token)
	}
	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    "",
		Path:     "/",
		Expires:  time.Unix(0, 0),
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: h.cookieSameSite(),
		Secure:   h.cookieSecure,
	})
	w.WriteHeader(http.StatusNoContent)
}

func (h *apiHandler) handleListUsers(w http.ResponseWriter, r *http.Request) {
	users, err := h.svc.ListUsers(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, users)
}

func (h *apiHandler) handleCreateUser(w http.ResponseWriter, r *http.Request) {
	var req model.CreateUserRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := h.svc.CreateUser(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

func (h *apiHandler) handlePatchUser(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	actor, _ := auth.UserFromContext(r.Context())
	var req model.PatchUserRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.PatchUser(r.Context(), id, actor.ID, req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleDeleteUser(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	actor, _ := auth.UserFromContext(r.Context())
	if err := h.svc.DeleteUser(r.Context(), id, actor.ID); err != nil {
		h.handleServiceError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *apiHandler) handleHealth(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.Health(r.Context()); err != nil {
		writeError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}
	if r.Method == http.MethodHead {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(http.StatusOK)
		return
	}
	payload := map[string]any{
		"status":  "ok",
		"healthy": true,
		"storage": h.svc.StorageMode(),
	}
	if errMsg := h.svc.StorageError(); errMsg != "" {
		payload["storageError"] = errMsg
	}
	writeJSON(w, http.StatusOK, payload)
}

func (h *apiHandler) handleStaticSubdir(subdir string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		rel := chi.URLParam(r, "*")
		clean := filepath.Clean("/" + rel)
		if clean == "/" || strings.Contains(clean, "..") {
			http.NotFound(w, r)
			return
		}

		subRoot := filepath.Join(h.assetsDir, subdir)
		absRoot, err := filepath.Abs(subRoot)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		target := filepath.Join(absRoot, strings.TrimPrefix(clean, "/"))
		absTarget, err := filepath.Abs(target)
		if err != nil || !strings.HasPrefix(absTarget, absRoot+string(filepath.Separator)) {
			http.NotFound(w, r)
			return
		}

		info, err := os.Stat(absTarget)
		if err != nil || info.IsDir() {
			http.NotFound(w, r)
			return
		}

		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		http.ServeFile(w, r, absTarget)
	}
}

func (h *apiHandler) handleBootstrap(w http.ResponseWriter, r *http.Request) {
	rangeKey := r.URL.Query().Get("range")
	channelKey := r.URL.Query().Get("channel")
	payload, etag, err := h.svc.GetBootstrapJSON(r.Context(), rangeKey, channelKey)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleGetInsights(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	payload, etag, err := h.svc.GetInsightsJSON(
		r.Context(),
		q.Get("range"),
		q.Get("channel"),
		q.Get("search"),
		q.Get("sort"),
	)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleExportInsightsCSV(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	csvBytes, filename, err := h.svc.ExportInsightsCSV(
		r.Context(),
		q.Get("range"),
		q.Get("channel"),
		q.Get("search"),
		q.Get("sort"),
	)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="`+filename+`"`)
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(csvBytes)
}

func (h *apiHandler) handleGetPrices(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetPricesJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handlePublishPrices(w http.ResponseWriter, r *http.Request) {
	var req model.PublishPricesRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	actor, _ := auth.UserFromContext(r.Context())
	resp, err := h.svc.PublishPrices(r.Context(), req, actor.Name)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *apiHandler) handleGetPriceHistory(w http.ResponseWriter, r *http.Request) {
	limit := 30
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil {
			limit = parsed
		}
	}
	karatID := r.URL.Query().Get("karatId")
	payload, etag, err := h.svc.GetPriceHistoryJSON(r.Context(), limit, karatID)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleRevertPriceHistory(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	actor, _ := auth.UserFromContext(r.Context())
	resp, err := h.svc.RevertPriceHistory(r.Context(), id, actor.Name)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *apiHandler) handleGetHero(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetHeroContentJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleSaveHero(w http.ResponseWriter, r *http.Request) {
	var req model.HeroContentConfig
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.SaveHeroContent(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleGetCatalog(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetCatalogJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleCreateCatalog(w http.ResponseWriter, r *http.Request) {
	var req model.CreateCatalogProductRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := h.svc.CreateCatalogProduct(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

func (h *apiHandler) handlePatchCatalog(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var req model.PatchCatalogProductRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.PatchCatalogProduct(r.Context(), id, req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleDeleteCatalog(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := h.svc.DeleteCatalogProduct(r.Context(), id); err != nil {
		h.handleServiceError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *apiHandler) handleGetMenus(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetMenusJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handlePatchMenu(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var req model.PatchMenuRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.PatchMenu(r.Context(), id, req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleReorderMenus(w http.ResponseWriter, r *http.Request) {
	var req model.ReorderMenusRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	menus, err := h.svc.ReorderMenus(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, menus)
}

func (h *apiHandler) handleGetSiteSettings(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetSiteSettingsJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleSaveSiteSettings(w http.ResponseWriter, r *http.Request) {
	var req model.SiteSettings
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.SaveSiteSettings(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleGetSiteCustomization(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetSiteCustomizationJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleSaveSiteCustomization(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(r.Body, repository.MaxSiteCustomizationBytes+1))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if len(raw) > repository.MaxSiteCustomizationBytes {
		writeError(w, http.StatusBadRequest, "customization payload exceeds 512 KiB limit")
		return
	}
	updated, err := h.svc.SaveSiteCustomization(r.Context(), json.RawMessage(raw))
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleGetBranches(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetBranchesJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleCreateBranch(w http.ResponseWriter, r *http.Request) {
	var req model.CreateBranchRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := h.svc.CreateBranch(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

func (h *apiHandler) handlePatchBranch(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var req model.PatchBranchRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.PatchBranch(r.Context(), id, req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleDeleteBranch(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := h.svc.DeleteBranch(r.Context(), id); err != nil {
		h.handleServiceError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *apiHandler) handleReorderBranches(w http.ResponseWriter, r *http.Request) {
	var req model.ReorderBranchesRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	branches, err := h.svc.ReorderBranches(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, branches)
}

func (h *apiHandler) handleGetTestimonials(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetTestimonialsJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleCreateTestimonial(w http.ResponseWriter, r *http.Request) {
	var req model.CreateTestimonialRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := h.svc.CreateTestimonial(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

func (h *apiHandler) handlePatchTestimonial(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var req model.PatchTestimonialRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.PatchTestimonial(r.Context(), id, req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleDeleteTestimonial(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := h.svc.DeleteTestimonial(r.Context(), id); err != nil {
		h.handleServiceError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *apiHandler) handleReorderTestimonials(w http.ResponseWriter, r *http.Request) {
	var req model.ReorderTestimonialsRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	testimonials, err := h.svc.ReorderTestimonials(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, testimonials)
}

func (h *apiHandler) handleGetInquiries(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetInquiriesJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handlePatchInquiry(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var req model.PatchInquiryRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.PatchInquiry(r.Context(), id, req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleDeleteInquiry(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := h.svc.DeleteInquiry(r.Context(), id); err != nil {
		h.handleServiceError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *apiHandler) handleGetPublicSiteData(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetPublicSiteDataJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleGetPublicPriceHistory(w http.ResponseWriter, r *http.Request) {
	limit := 200
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil {
			limit = parsed
		}
	}
	karatID := r.URL.Query().Get("karatId")
	payload, etag, err := h.svc.GetPublicPriceHistoryJSON(r.Context(), limit, karatID)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleCreatePublicContact(w http.ResponseWriter, r *http.Request) {
	var req model.CreatePublicContactRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := h.svc.CreatePublicContact(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

func (h *apiHandler) handleTrackPublicMenuClick(w http.ResponseWriter, r *http.Request) {
	var req model.TrackMenuClickRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	ev, err := h.svc.TrackPublicMenuClick(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, ev)
}

func (h *apiHandler) handleTrackPublicAnalyticsEvent(w http.ResponseWriter, r *http.Request) {
	var req model.TrackAnalyticsEventRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	ev, err := h.svc.TrackPublicAnalyticsEvent(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, ev)
}

func (h *apiHandler) handleGetMediaPresets(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.GetMediaPresetsJSON(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeCachedJSON(w, r, payload, etag)
}

func (h *apiHandler) handleTrackMenuClick(w http.ResponseWriter, r *http.Request) {
	var req model.TrackMenuClickRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	ev, err := h.svc.TrackMenuClick(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, ev)
}

func (h *apiHandler) handleTrackProductClick(w http.ResponseWriter, r *http.Request) {
	var req model.TrackProductClickRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := h.svc.TrackProductClick(r.Context(), req)
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *apiHandler) handleResetSeed(w http.ResponseWriter, r *http.Request) {
	payload, etag, err := h.svc.ResetSeed(r.Context())
	if err != nil {
		h.handleServiceError(w, err)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("ETag", etag)
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(payload)
}

func (h *apiHandler) handleServiceError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, repository.ErrUnauthorized):
		writeError(w, http.StatusUnauthorized, err.Error())
	case errors.Is(err, repository.ErrUserInactive):
		writeError(w, http.StatusForbidden, err.Error())
	case errors.Is(err, repository.ErrRateLimited):
		writeError(w, http.StatusTooManyRequests, err.Error())
	case errors.Is(err, repository.ErrNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, repository.ErrInvalidInput), errors.Is(err, repository.ErrCannotModifySelf):
		writeError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, repository.ErrKaratInUse), errors.Is(err, repository.ErrConflict), errors.Is(err, repository.ErrLastActiveAdmin):
		writeError(w, http.StatusConflict, err.Error())
	default:
		h.logger.Error("internal server error", "error", err)
		writeError(w, http.StatusInternalServerError, "internal server error")
	}
}

func decodeJSON(r *http.Request, dst any) error {
	defer r.Body.Close()
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 2<<20))
	if err := dec.Decode(dst); err != nil {
		return errors.New("invalid JSON request body")
	}
	return nil
}

func writeCachedJSON(w http.ResponseWriter, r *http.Request, payload []byte, etag string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("ETag", etag)
	if match := r.Header.Get("If-None-Match"); match != "" && match == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(payload)
}

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, model.APIError{Error: msg})
}

func slogMiddleware(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			ww := middleware.NewWrapResponseWriter(w, r.ProtoMajor)
			next.ServeHTTP(ww, r)
			logger.Info("http_request",
				"method", r.Method,
				"path", r.URL.Path,
				"status", ww.Status(),
				"bytes", ww.BytesWritten(),
				"duration_ms", float64(time.Since(start).Microseconds())/1000.0,
			)
		})
	}
}

func corsMiddleware(allowedOrigins []string) func(http.Handler) http.Handler {
	allowedSet := make(map[string]struct{}, len(allowedOrigins))
	allowAll := false
	for _, o := range allowedOrigins {
		if o == "*" {
			allowAll = true
		}
		allowedSet[o] = struct{}{}
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")
			if origin != "" {
				_, ok := allowedSet[origin]
				if allowAll || ok {
					w.Header().Set("Access-Control-Allow-Origin", origin)
					w.Header().Set("Access-Control-Allow-Credentials", "true")
					w.Header().Set("Vary", "Origin")
					w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
					w.Header().Set("Access-Control-Allow-Headers", "Content-Type, If-None-Match, Authorization")
					w.Header().Set("Access-Control-Expose-Headers", "ETag, Content-Disposition")
				}
			}
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
