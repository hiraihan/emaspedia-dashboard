package handler_test

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"path/filepath"
	"strings"
	"testing"

	"emaspedia-backend/internal/cache"
	"emaspedia-backend/internal/config"
	"emaspedia-backend/internal/db"
	"emaspedia-backend/internal/handler"
	"emaspedia-backend/internal/model"
	"emaspedia-backend/internal/repository"
	"emaspedia-backend/internal/seed"
	"emaspedia-backend/internal/service"
)

func TestAuthProtectionLoginRateLimitAndLogout(t *testing.T) {
	r := setupTestServer(t)

	// Unauthenticated requests to protected endpoints must fail with 401
	if rr := doReq(t, r, http.MethodGet, "/api/v1/dashboard/bootstrap", nil); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated bootstrap, got %d", rr.Code)
	}
	if rr := doReq(t, r, http.MethodGet, "/api/v1/users", nil); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated users list, got %d", rr.Code)
	}
	if rr := doReq(t, r, http.MethodGet, "/api/v1/auth/me", nil); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated /auth/me, got %d", rr.Code)
	}

	// Brand assets are public with immutable cache headers
	for _, path := range []string{"/assets/brand/logo-emaspedia.png", "/assets/brand/logo-only.png"} {
		rr := doReq(t, r, http.MethodGet, path, nil)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200 on %s, got %d", path, rr.Code)
		}
		if !strings.Contains(rr.Header().Get("Cache-Control"), "immutable") {
			t.Fatalf("expected immutable cache-control on %s", path)
		}
		headRR := doReq(t, r, http.MethodHead, path, nil)
		if headRR.Code != http.StatusOK {
			t.Fatalf("expected 200 on HEAD %s, got %d", path, headRR.Code)
		}
	}

	// Failed login attempts up to rate limit
	for i := 0; i < 10; i++ {
		rr := doReq(t, r, http.MethodPost, "/api/v1/auth/login", model.LoginRequest{
			Email:    "admin@emaspedia.id",
			Password: "WrongPassword!",
		})
		if rr.Code != http.StatusUnauthorized {
			t.Fatalf("attempt %d: expected 401, got %d", i+1, rr.Code)
		}
	}
	rateRR := doReq(t, r, http.MethodPost, "/api/v1/auth/login", model.LoginRequest{
		Email:    "admin@emaspedia.id",
		Password: "WrongPassword!",
	})
	if rateRR.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 after 10 failures, got %d", rateRR.Code)
	}

	// Login with second seeded admin works and sets HttpOnly cookie
	cookie := loginAsAdmin(t, r, "nadia@emaspedia.id", "Admin123!")
	if !cookie.HttpOnly {
		t.Fatal("expected HttpOnly on session cookie")
	}

	meRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/auth/me", nil)
	if meRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on /auth/me, got %d", meRR.Code)
	}
	var authResp model.AuthResponse
	if err := json.Unmarshal(meRR.Body.Bytes(), &authResp); err != nil {
		t.Fatalf("unmarshal /auth/me: %v", err)
	}
	if authResp.User.Email != "nadia@emaspedia.id" || authResp.User.Role != "admin" {
		t.Fatalf("unexpected /auth/me user: %+v", authResp.User)
	}

	// Logout invalidates the session
	logoutRR := doAuthReq(t, r, cookie, http.MethodPost, "/api/v1/auth/logout", nil)
	if logoutRR.Code != http.StatusNoContent {
		t.Fatalf("expected 204 on logout, got %d", logoutRR.Code)
	}
	afterLogoutRR := doAuthReq(t, r, cookie, http.MethodGet, "/api/v1/auth/me", nil)
	if afterLogoutRR.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 after logout, got %d", afterLogoutRR.Code)
	}
}

func TestUserManagementSafeguardsAndSessionRevocation(t *testing.T) {
	r := setupTestServer(t)
	rakaCookie := loginAsAdmin(t, r, "admin@emaspedia.id", "Admin123!")

	// List users returns 2 seeded admins without password hash
	listRR := doAuthReq(t, r, rakaCookie, http.MethodGet, "/api/v1/users", nil)
	if listRR.Code != http.StatusOK {
		t.Fatalf("list users failed: %d", listRR.Code)
	}
	if strings.Contains(listRR.Body.String(), "passwordHash") {
		t.Fatal("response must not contain passwordHash")
	}
	var users []model.AdminUser
	if err := json.Unmarshal(listRR.Body.Bytes(), &users); err != nil {
		t.Fatalf("unmarshal users: %v", err)
	}
	if len(users) != 2 {
		t.Fatalf("expected 2 seeded admins, got %d", len(users))
	}

	// Create a new admin user
	createRR := doAuthReq(t, r, rakaCookie, http.MethodPost, "/api/v1/users", model.CreateUserRequest{
		Name:     "Sinta Wijaya",
		Email:    "sinta@emaspedia.id",
		Password: "PasswordBaru123!",
		Role:     "admin",
	})
	if createRR.Code != http.StatusCreated {
		t.Fatalf("create user failed: %d %s", createRR.Code, createRR.Body.String())
	}
	var created model.AdminUser
	_ = json.Unmarshal(createRR.Body.Bytes(), &created)

	// New admin can log in and publish price (recording their name in price_history)
	sintaCookie := loginAsAdmin(t, r, "sinta@emaspedia.id", "PasswordBaru123!")
	bootRR := doAuthReq(t, r, sintaCookie, http.MethodGet, "/api/v1/dashboard/bootstrap", nil)
	var boot model.DashboardBootstrap
	_ = json.Unmarshal(bootRR.Body.Bytes(), &boot)

	boot.GoldPrices[0].SellPrice += 5000
	pubRR := doAuthReq(t, r, sintaCookie, http.MethodPut, "/api/v1/prices/publish", model.PublishPricesRequest{
		Prices: boot.GoldPrices,
		Note:   "Update oleh Sinta",
	})
	if pubRR.Code != http.StatusOK {
		t.Fatalf("publish by new admin failed: %d", pubRR.Code)
	}
	var pubResp model.PublishPricesResponse
	_ = json.Unmarshal(pubRR.Body.Bytes(), &pubResp)
	if pubResp.PriceHistory[0].AdminName != "Sinta Wijaya" {
		t.Fatalf("expected history adminName 'Sinta Wijaya', got %q", pubResp.PriceHistory[0].AdminName)
	}

	// Safeguard: cannot deactivate or delete self
	inactive := false
	selfDeactRR := doAuthReq(t, r, rakaCookie, http.MethodPatch, "/api/v1/users/admin-1", model.PatchUserRequest{
		IsActive: &inactive,
	})
	if selfDeactRR.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 self-deactivation, got %d", selfDeactRR.Code)
	}
	selfDelRR := doAuthReq(t, r, rakaCookie, http.MethodDelete, "/api/v1/users/admin-1", nil)
	if selfDelRR.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 self-delete, got %d", selfDelRR.Code)
	}

	// Deactivating Sinta immediately revokes her active session
	deactRR := doAuthReq(t, r, rakaCookie, http.MethodPatch, "/api/v1/users/"+created.ID, model.PatchUserRequest{
		IsActive: &inactive,
	})
	if deactRR.Code != http.StatusOK {
		t.Fatalf("deactivate user failed: %d", deactRR.Code)
	}
	if rr := doAuthReq(t, r, sintaCookie, http.MethodGet, "/api/v1/auth/me", nil); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected deactivated user session to return 401, got %d", rr.Code)
	}

	// Resetting password on Nadia also revokes Nadia's active session
	nadiaCookie := loginAsAdmin(t, r, "nadia@emaspedia.id", "Admin123!")
	newPass := "NadiaReset99!"
	resetPassRR := doAuthReq(t, r, rakaCookie, http.MethodPatch, "/api/v1/users/admin-2", model.PatchUserRequest{
		Password: &newPass,
	})
	if resetPassRR.Code != http.StatusOK {
		t.Fatalf("reset password failed: %d", resetPassRR.Code)
	}
	if rr := doAuthReq(t, r, nadiaCookie, http.MethodGet, "/api/v1/auth/me", nil); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected old session after password reset to return 401, got %d", rr.Code)
	}

	// Deleting Sinta succeeds, and deactivating Nadia leaves only Raka active
	if rr := doAuthReq(t, r, rakaCookie, http.MethodDelete, "/api/v1/users/"+created.ID, nil); rr.Code != http.StatusNoContent {
		t.Fatalf("delete user failed: %d", rr.Code)
	}
	if rr := doAuthReq(t, r, rakaCookie, http.MethodPatch, "/api/v1/users/admin-2", model.PatchUserRequest{
		IsActive: &inactive,
	}); rr.Code != http.StatusOK {
		t.Fatalf("deactivate admin-2 failed: %d", rr.Code)
	}

	// Now Raka is the last active admin -> deleting or deactivating via another request is blocked
	// Test reset-seed preserves admin users and keeps current session valid
	resetSeedRR := doAuthReq(t, r, rakaCookie, http.MethodPost, "/api/v1/admin/reset-seed", nil)
	if resetSeedRR.Code != http.StatusOK {
		t.Fatalf("reset-seed failed: %d", resetSeedRR.Code)
	}
	if rr := doAuthReq(t, r, rakaCookie, http.MethodGet, "/api/v1/auth/me", nil); rr.Code != http.StatusOK {
		t.Fatalf("expected session to remain valid after reset-seed, got %d", rr.Code)
	}
	afterUsersRR := doAuthReq(t, r, rakaCookie, http.MethodGet, "/api/v1/users", nil)
	var afterUsers []model.AdminUser
	_ = json.Unmarshal(afterUsersRR.Body.Bytes(), &afterUsers)
	if len(afterUsers) != 2 {
		t.Fatalf("expected admin_users to be preserved after reset-seed (got %d)", len(afterUsers))
	}
}

func TestBearerTokenAuthAndGitHubPagesCORS(t *testing.T) {
	r := setupTestServer(t)

	// Login returns non-empty token alongside user
	loginRR := doReq(t, r, http.MethodPost, "/api/v1/auth/login", model.LoginRequest{
		Email:    "admin@emaspedia.id",
		Password: "Admin123!",
	})
	if loginRR.Code != http.StatusOK {
		t.Fatalf("login failed: %d %s", loginRR.Code, loginRR.Body.String())
	}
	var loginResp model.AuthResponse
	if err := json.Unmarshal(loginRR.Body.Bytes(), &loginResp); err != nil {
		t.Fatalf("unmarshal login response: %v", err)
	}
	if loginResp.Token == "" {
		t.Fatal("expected non-empty token in login response")
	}

	authHeader := [2]string{"Authorization", "Bearer " + loginResp.Token}

	// Bearer token authenticates /auth/me without cookies
	meRR := doReq(t, r, http.MethodGet, "/api/v1/auth/me", nil, authHeader)
	if meRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on Bearer /auth/me, got %d", meRR.Code)
	}

	// Bearer token authenticates protected endpoints without cookies
	usersRR := doReq(t, r, http.MethodGet, "/api/v1/users", nil, authHeader)
	if usersRR.Code != http.StatusOK {
		t.Fatalf("expected 200 on Bearer /users, got %d", usersRR.Code)
	}

	// Bearer token works for logout and invalidates the token
	logoutRR := doReq(t, r, http.MethodPost, "/api/v1/auth/logout", nil, authHeader)
	if logoutRR.Code != http.StatusNoContent {
		t.Fatalf("expected 204 on Bearer logout, got %d", logoutRR.Code)
	}
	afterLogoutRR := doReq(t, r, http.MethodGet, "/api/v1/auth/me", nil, authHeader)
	if afterLogoutRR.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 after Bearer logout, got %d", afterLogoutRR.Code)
	}

	// Default config on Vercel includes /tmp DB path, secure cookies, and GitHub Pages CORS
	t.Setenv("VERCEL", "1")
	t.Setenv("DB_PATH", "")
	t.Setenv("CORS_ORIGINS", "")
	t.Setenv("COOKIE_SECURE", "")
	cfg := config.Load()
	if cfg.DBPath != "/tmp/emaspedia.db" {
		t.Fatalf("expected /tmp/emaspedia.db on Vercel, got %q", cfg.DBPath)
	}
	if !cfg.CookieSecure {
		t.Fatal("expected CookieSecure=true on Vercel")
	}

	corsRouter := handler.NewRouter(nil, "", cfg.CORSOrigins, cfg.CookieSecure, slog.New(slog.NewTextHandler(io.Discard, nil)))
	preflightRR := doReq(
		t,
		corsRouter,
		http.MethodOptions,
		"/api/v1/auth/login",
		nil,
		[2]string{"Origin", "https://hiraihan.github.io"},
		[2]string{"Access-Control-Request-Method", "POST"},
		[2]string{"Access-Control-Request-Headers", "Content-Type, Authorization"},
	)
	if preflightRR.Code != http.StatusNoContent {
		t.Fatalf("expected 204 on CORS preflight, got %d", preflightRR.Code)
	}
	if got := preflightRR.Header().Get("Access-Control-Allow-Origin"); got != "https://hiraihan.github.io" {
		t.Fatalf("expected Allow-Origin https://hiraihan.github.io, got %q", got)
	}
	if got := preflightRR.Header().Get("Access-Control-Allow-Headers"); !strings.Contains(got, "Authorization") {
		t.Fatalf("expected Allow-Headers to include Authorization, got %q", got)
	}
}

func setupStatelessInstance(t *testing.T, secret string) http.Handler {
	t.Helper()
	ctx := context.Background()
	store, err := db.Open(ctx, filepath.Join(t.TempDir(), "instance.db"))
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

	svc := service.NewDashboardService(
		repository.NewRepository(store.ReadDB, store.WriteDB),
		store.WriteDB,
		cache.NewStore(),
	)
	svc.ConfigureStatelessAuth(secret, true)
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	return handler.NewRouter(svc, filepath.Join("..", "..", "assets"), []string{"https://hiraihan.github.io"}, true, logger)
}

func TestStatelessSignedTokenAcrossInstances(t *testing.T) {
	const sharedSecret = "test-secret"
	instanceA := setupStatelessInstance(t, sharedSecret)
	instanceB := setupStatelessInstance(t, sharedSecret)

	// Log in on Instance A
	loginRR := doReq(t, instanceA, http.MethodPost, "/api/v1/auth/login", model.LoginRequest{
		Email:    "admin@emaspedia.id",
		Password: "Admin123!",
	})
	if loginRR.Code != http.StatusOK {
		t.Fatalf("login on instance A failed: %d %s", loginRR.Code, loginRR.Body.String())
	}
	var loginResp model.AuthResponse
	if err := json.Unmarshal(loginRR.Body.Bytes(), &loginResp); err != nil {
		t.Fatalf("unmarshal login response: %v", err)
	}
	if loginResp.Token == "" {
		t.Fatal("expected non-empty signed token")
	}

	authHeader := [2]string{"Authorization", "Bearer " + loginResp.Token}

	// Instance B has a completely separate DB without the session row, yet verifies the signed token
	for _, path := range []string{
		"/api/v1/auth/me",
		"/api/v1/dashboard/bootstrap?range=7d&channel=all",
		"/api/v1/users",
	} {
		rr := doReq(t, instanceB, http.MethodGet, path, nil, authHeader)
		if rr.Code != http.StatusOK {
			t.Fatalf("expected 200 on instance B %s, got %d (%s)", path, rr.Code, rr.Body.String())
		}
	}

	// Tampered token on Instance B must fail with 401
	tamperedHeader := [2]string{"Authorization", "Bearer " + loginResp.Token + "x"}
	if rr := doReq(t, instanceB, http.MethodGet, "/api/v1/auth/me", nil, tamperedHeader); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for tampered token on instance B, got %d", rr.Code)
	}

	// Logout on Instance A revokes the token on Instance A immediately
	if rr := doReq(t, instanceA, http.MethodPost, "/api/v1/auth/logout", nil, authHeader); rr.Code != http.StatusNoContent {
		t.Fatalf("expected 204 on instance A logout, got %d", rr.Code)
	}
	if rr := doReq(t, instanceA, http.MethodGet, "/api/v1/auth/me", nil, authHeader); rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 after logout on instance A, got %d", rr.Code)
	}
}
