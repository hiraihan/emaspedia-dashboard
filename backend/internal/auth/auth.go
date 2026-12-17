package auth

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"

	"emaspedia-backend/internal/model"
)

const SessionCookieName = "emaspedia_session"

type contextKey struct{}

// WithUser attaches the authenticated AdminUser to the request context.
func WithUser(ctx context.Context, user model.AdminUser) context.Context {
	return context.WithValue(ctx, contextKey{}, user)
}

// UserFromContext retrieves the authenticated AdminUser from the request context.
func UserFromContext(ctx context.Context) (model.AdminUser, bool) {
	u, ok := ctx.Value(contextKey{}).(model.AdminUser)
	return u, ok
}

// GenerateToken produces a cryptographically random 32-byte raw token and its SHA-256 hex hash.
func GenerateToken() (raw string, hash string, err error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", "", err
	}
	raw = base64.RawURLEncoding.EncodeToString(buf)
	return raw, HashToken(raw), nil
}

// TokenClaims represents the signed payload embedded in stateless session tokens.
type TokenClaims struct {
	UserID    string `json:"uid"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	Role      string `json:"role"`
	ExpiresAt int64  `json:"exp"`
	Nonce     string `json:"jti"`
}

// GenerateSignedToken creates an HMAC-SHA256 signed token carrying user claims and its SHA-256 hash.
func GenerateSignedToken(user model.AdminUser, expiresAt int64, secret string) (raw string, hash string, err error) {
	nonceBuf := make([]byte, 16)
	if _, err := rand.Read(nonceBuf); err != nil {
		return "", "", err
	}
	claims := TokenClaims{
		UserID:    user.ID,
		Email:     user.Email,
		Name:      user.Name,
		Role:      user.Role,
		ExpiresAt: expiresAt,
		Nonce:     base64.RawURLEncoding.EncodeToString(nonceBuf),
	}
	claimsJSON, err := json.Marshal(claims)
	if err != nil {
		return "", "", err
	}
	payload := base64.RawURLEncoding.EncodeToString(claimsJSON)
	sig := signPayload(payload, secret)
	raw = payload + "." + sig
	return raw, HashToken(raw), nil
}

// VerifySignedToken validates an HMAC-SHA256 signed token and checks expiration.
func VerifySignedToken(rawToken, secret string, nowUnix int64) (TokenClaims, bool) {
	if secret == "" {
		return TokenClaims{}, false
	}
	parts := strings.Split(rawToken, ".")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return TokenClaims{}, false
	}
	expectedSig := signPayload(parts[0], secret)
	if !hmac.Equal([]byte(parts[1]), []byte(expectedSig)) {
		return TokenClaims{}, false
	}
	claimsJSON, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return TokenClaims{}, false
	}
	var claims TokenClaims
	if err := json.Unmarshal(claimsJSON, &claims); err != nil {
		return TokenClaims{}, false
	}
	if claims.UserID == "" || claims.Email == "" || claims.ExpiresAt <= nowUnix {
		return TokenClaims{}, false
	}
	return claims, true
}

func signPayload(payload, secret string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// HashToken returns the SHA-256 hex digest of a raw session token.
func HashToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

// HashPassword hashes a plaintext password using bcrypt with cost 12.
func HashPassword(password string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// VerifyPassword compares a bcrypt password hash against a candidate plaintext password.
func VerifyPassword(hash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

type cachedSession struct {
	user        model.AdminUser
	expiresAt   int64
	cachedUntil time.Time
}

// SessionCache is a thread-safe short-TTL in-memory cache mapping tokenHash -> authenticated user.
type SessionCache struct {
	mu      sync.RWMutex
	entries map[string]cachedSession
	byUser  map[string]map[string]struct{}
	revoked map[string]int64
	ttl     time.Duration
}

// NewSessionCache creates a SessionCache with the given TTL (defaults to 60s if <= 0).
func NewSessionCache(ttl time.Duration) *SessionCache {
	if ttl <= 0 {
		ttl = 60 * time.Second
	}
	return &SessionCache{
		entries: make(map[string]cachedSession),
		byUser:  make(map[string]map[string]struct{}),
		revoked: make(map[string]int64),
		ttl:     ttl,
	}
}

func (c *SessionCache) Get(tokenHash string, nowUnix int64) (model.AdminUser, bool) {
	now := time.Now()
	c.mu.RLock()
	item, ok := c.entries[tokenHash]
	c.mu.RUnlock()
	if !ok {
		return model.AdminUser{}, false
	}
	if now.After(item.cachedUntil) || item.expiresAt <= nowUnix {
		c.InvalidateToken(tokenHash)
		return model.AdminUser{}, false
	}
	return item.user, true
}

func (c *SessionCache) Set(tokenHash string, user model.AdminUser, expiresAt int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.entries[tokenHash] = cachedSession{
		user:        user,
		expiresAt:   expiresAt,
		cachedUntil: time.Now().Add(c.ttl),
	}
	set, ok := c.byUser[user.ID]
	if !ok {
		set = make(map[string]struct{})
		c.byUser[user.ID] = set
	}
	set[tokenHash] = struct{}{}
}

func (c *SessionCache) InvalidateToken(tokenHash string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if item, ok := c.entries[tokenHash]; ok {
		if set, exists := c.byUser[item.user.ID]; exists {
			delete(set, tokenHash)
			if len(set) == 0 {
				delete(c.byUser, item.user.ID)
			}
		}
		delete(c.entries, tokenHash)
	}
}

func (c *SessionCache) InvalidateUser(userID string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if set, ok := c.byUser[userID]; ok {
		for tokenHash := range set {
			delete(c.entries, tokenHash)
		}
		delete(c.byUser, userID)
	}
}

func (c *SessionCache) RevokeToken(tokenHash string, expiresAt int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if item, ok := c.entries[tokenHash]; ok {
		if set, exists := c.byUser[item.user.ID]; exists {
			delete(set, tokenHash)
			if len(set) == 0 {
				delete(c.byUser, item.user.ID)
			}
		}
		delete(c.entries, tokenHash)
	}
	c.revoked[tokenHash] = expiresAt
}

func (c *SessionCache) IsRevoked(tokenHash string, nowUnix int64) bool {
	c.mu.RLock()
	exp, ok := c.revoked[tokenHash]
	c.mu.RUnlock()
	if !ok {
		return false
	}
	if exp <= nowUnix {
		c.mu.Lock()
		if curExp, stillThere := c.revoked[tokenHash]; stillThere && curExp <= nowUnix {
			delete(c.revoked, tokenHash)
		}
		c.mu.Unlock()
		return false
	}
	return true
}

func (c *SessionCache) Clear() {
	c.mu.Lock()
	c.entries = make(map[string]cachedSession)
	c.byUser = make(map[string]map[string]struct{})
	c.revoked = make(map[string]int64)
	c.mu.Unlock()
}

// LoginRateLimiter limits repeated failed login attempts using an in-memory sliding window.
type LoginRateLimiter struct {
	mu          sync.Mutex
	attempts    map[string][]time.Time
	window      time.Duration
	maxFailures int
}

// NewLoginRateLimiter constructs a LoginRateLimiter (default 10 failures per 5 minutes).
func NewLoginRateLimiter(window time.Duration, maxFailures int) *LoginRateLimiter {
	if window <= 0 {
		window = 5 * time.Minute
	}
	if maxFailures <= 0 {
		maxFailures = 10
	}
	return &LoginRateLimiter{
		attempts:    make(map[string][]time.Time),
		window:      window,
		maxFailures: maxFailures,
	}
}

func (l *LoginRateLimiter) Allow(key string) bool {
	now := time.Now()
	cutoff := now.Add(-l.window)

	l.mu.Lock()
	defer l.mu.Unlock()

	list := pruneWindow(l.attempts[key], cutoff)
	if len(list) == 0 {
		delete(l.attempts, key)
		return true
	}
	l.attempts[key] = list
	return len(list) < l.maxFailures
}

func (l *LoginRateLimiter) RecordFailure(key string) {
	now := time.Now()
	cutoff := now.Add(-l.window)

	l.mu.Lock()
	defer l.mu.Unlock()

	list := pruneWindow(l.attempts[key], cutoff)
	list = append(list, now)
	l.attempts[key] = list
}

func (l *LoginRateLimiter) Reset(key string) {
	l.mu.Lock()
	delete(l.attempts, key)
	l.mu.Unlock()
}

func pruneWindow(items []time.Time, cutoff time.Time) []time.Time {
	if len(items) == 0 {
		return nil
	}
	idx := 0
	for idx < len(items) && items[idx].Before(cutoff) {
		idx++
	}
	if idx == len(items) {
		return nil
	}
	return items[idx:]
}
