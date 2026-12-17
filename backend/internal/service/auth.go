package service

import (
	"context"
	"fmt"
	"strings"
	"time"

	"emaspedia-backend/internal/auth"
	"emaspedia-backend/internal/model"
	"emaspedia-backend/internal/repository"
)

const (
	defaultSessionDuration  = 24 * time.Hour
	rememberSessionDuration = 7 * 24 * time.Hour
)

func (s *DashboardService) Login(
	ctx context.Context,
	req model.LoginRequest,
	userAgent string,
	ipAddress string,
) (model.AdminUser, string, time.Time, error) {
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" || req.Password == "" {
		return model.AdminUser{}, "", time.Time{}, repository.ErrUnauthorized
	}

	limitKey := ipAddress + "|" + email
	if !s.loginLimiter.Allow(limitKey) {
		return model.AdminUser{}, "", time.Time{}, repository.ErrRateLimited
	}

	user, passwordHash, err := s.repo.GetUserAuthByEmail(ctx, email)
	if err != nil {
		s.loginLimiter.RecordFailure(limitKey)
		return model.AdminUser{}, "", time.Time{}, repository.ErrUnauthorized
	}

	if !auth.VerifyPassword(passwordHash, req.Password) {
		s.loginLimiter.RecordFailure(limitKey)
		return model.AdminUser{}, "", time.Time{}, repository.ErrUnauthorized
	}

	if !user.IsActive {
		return model.AdminUser{}, "", time.Time{}, repository.ErrUserInactive
	}

	s.loginLimiter.Reset(limitKey)

	ttl := defaultSessionDuration
	if req.RememberMe {
		ttl = rememberSessionDuration
	}
	expiresAt := time.Now().Add(ttl)

	var (
		rawToken  string
		tokenHash string
	)
	if s.sessionSecret != "" {
		rawToken, tokenHash, err = auth.GenerateSignedToken(user, expiresAt.Unix(), s.sessionSecret)
	} else {
		rawToken, tokenHash, err = auth.GenerateToken()
	}
	if err != nil {
		return model.AdminUser{}, "", time.Time{}, fmt.Errorf("generate session token: %w", err)
	}

	lastLogin, err := s.repo.CreateSession(ctx, user.ID, tokenHash, userAgent, ipAddress, expiresAt.Unix())
	if err != nil {
		return model.AdminUser{}, "", time.Time{}, err
	}
	user.LastLoginAt = lastLogin
	user.ActiveSessionsCount++

	s.sessionCache.Set(tokenHash, user, expiresAt.Unix())
	return user, rawToken, expiresAt, nil
}

func (s *DashboardService) Authenticate(ctx context.Context, rawToken string) (model.AdminUser, error) {
	if strings.TrimSpace(rawToken) == "" {
		return model.AdminUser{}, repository.ErrUnauthorized
	}
	tokenHash := auth.HashToken(rawToken)
	nowUnix := time.Now().Unix()

	if s.sessionCache.IsRevoked(tokenHash, nowUnix) {
		return model.AdminUser{}, repository.ErrUnauthorized
	}

	if user, ok := s.sessionCache.Get(tokenHash, nowUnix); ok {
		return user, nil
	}

	user, expiresAt, err := s.repo.GetSessionUser(ctx, tokenHash, nowUnix)
	if err == nil {
		s.sessionCache.Set(tokenHash, user, expiresAt)
		return user, nil
	}

	if !s.statelessAuthFallback || s.sessionSecret == "" {
		return model.AdminUser{}, err
	}

	claims, ok := auth.VerifySignedToken(rawToken, s.sessionSecret, nowUnix)
	if !ok {
		return model.AdminUser{}, repository.ErrUnauthorized
	}

	resolvedUser := model.AdminUser{
		ID:       claims.UserID,
		Name:     claims.Name,
		Email:    claims.Email,
		Role:     claims.Role,
		IsActive: true,
	}
	if dbUser, _, lookupErr := s.repo.GetUserAuthByEmail(ctx, strings.ToLower(claims.Email)); lookupErr == nil {
		if !dbUser.IsActive {
			return model.AdminUser{}, repository.ErrUnauthorized
		}
		resolvedUser = dbUser
	}

	s.sessionCache.Set(tokenHash, resolvedUser, claims.ExpiresAt)
	return resolvedUser, nil
}

func (s *DashboardService) Logout(ctx context.Context, rawToken string) error {
	if strings.TrimSpace(rawToken) == "" {
		return nil
	}
	tokenHash := auth.HashToken(rawToken)
	s.sessionCache.RevokeToken(tokenHash, time.Now().Add(rememberSessionDuration).Unix())
	return s.repo.DeleteSessionByTokenHash(ctx, tokenHash)
}

func (s *DashboardService) ListUsers(ctx context.Context) ([]model.AdminUser, error) {
	return s.repo.ListUsers(ctx)
}

func (s *DashboardService) CreateUser(ctx context.Context, req model.CreateUserRequest) (model.AdminUser, error) {
	name := strings.TrimSpace(req.Name)
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if name == "" {
		return model.AdminUser{}, fmt.Errorf("%w: nama admin wajib diisi", repository.ErrInvalidInput)
	}
	if !isValidEmail(email) {
		return model.AdminUser{}, fmt.Errorf("%w: format email tidak valid", repository.ErrInvalidInput)
	}
	if len(req.Password) < 8 {
		return model.AdminUser{}, fmt.Errorf("%w: kata sandi minimal 8 karakter", repository.ErrInvalidInput)
	}
	if req.Role != "" && req.Role != "admin" {
		return model.AdminUser{}, fmt.Errorf("%w: peran hanya mendukung admin", repository.ErrInvalidInput)
	}

	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		return model.AdminUser{}, fmt.Errorf("hash user password: %w", err)
	}
	return s.repo.CreateUser(ctx, name, email, hash)
}

func (s *DashboardService) PatchUser(
	ctx context.Context,
	id string,
	actorUserID string,
	req model.PatchUserRequest,
) (model.AdminUser, error) {
	if req.Name != nil && strings.TrimSpace(*req.Name) == "" {
		return model.AdminUser{}, fmt.Errorf("%w: nama admin tidak boleh kosong", repository.ErrInvalidInput)
	}
	if req.Email != nil && !isValidEmail(strings.ToLower(strings.TrimSpace(*req.Email))) {
		return model.AdminUser{}, fmt.Errorf("%w: format email tidak valid", repository.ErrInvalidInput)
	}

	var newPasswordHash *string
	if req.Password != nil && *req.Password != "" {
		if len(*req.Password) < 8 {
			return model.AdminUser{}, fmt.Errorf("%w: kata sandi minimal 8 karakter", repository.ErrInvalidInput)
		}
		h, err := auth.HashPassword(*req.Password)
		if err != nil {
			return model.AdminUser{}, fmt.Errorf("hash updated password: %w", err)
		}
		newPasswordHash = &h
	}

	updated, _, err := s.repo.PatchUser(ctx, id, actorUserID, req, newPasswordHash)
	if err != nil {
		return model.AdminUser{}, err
	}

	// Always invalidate cached sessions for this user so updated name/email/status/password take effect immediately.
	s.sessionCache.InvalidateUser(id)
	return updated, nil
}

func (s *DashboardService) DeleteUser(ctx context.Context, id, actorUserID string) error {
	if err := s.repo.DeleteUser(ctx, id, actorUserID); err != nil {
		return err
	}
	s.sessionCache.InvalidateUser(id)
	return nil
}

func isValidEmail(email string) bool {
	at := strings.IndexByte(email, '@')
	if at <= 0 || at >= len(email)-3 {
		return false
	}
	domain := email[at+1:]
	dot := strings.IndexByte(domain, '.')
	return dot > 0 && dot < len(domain)-1
}
