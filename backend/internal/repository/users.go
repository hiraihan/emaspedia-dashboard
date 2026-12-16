package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math/rand"
	"strings"
	"time"

	"emaspedia-backend/internal/model"
)

var (
	ErrUnauthorized     = errors.New("email atau kata sandi tidak valid")
	ErrRateLimited      = errors.New("terlalu banyak percobaan login gagal, coba lagi nanti")
	ErrCannotModifySelf = errors.New("tidak dapat menonaktifkan atau menghapus akun sendiri")
	ErrLastActiveAdmin  = errors.New("harus menyisakan minimal satu admin aktif")
	ErrUserInactive     = errors.New("akun admin sedang dinonaktifkan")
)

func (r *Repository) GetUserAuthByEmail(ctx context.Context, email string) (model.AdminUser, string, error) {
	var u model.AdminUser
	var activeInt int
	var createdMs int64
	var passwordHash string

	err := r.readDB.QueryRowContext(ctx, `
		SELECT id, name, email, password_hash, role, is_active, last_login_at, created_at
		FROM admin_users
		WHERE email = ?`, email,
	).Scan(&u.ID, &u.Name, &u.Email, &passwordHash, &u.Role, &activeInt, &u.LastLoginAt, &createdMs)
	if errors.Is(err, sql.ErrNoRows) {
		return model.AdminUser{}, "", ErrUnauthorized
	}
	if err != nil {
		return model.AdminUser{}, "", fmt.Errorf("query user by email: %w", err)
	}
	u.IsActive = activeInt == 1
	u.CreatedAt = model.FormatIDTimestamp(time.UnixMilli(createdMs))
	return u, passwordHash, nil
}

func (r *Repository) GetUserByID(ctx context.Context, id string) (model.AdminUser, error) {
	var u model.AdminUser
	var activeInt int
	var createdMs int64
	nowUnix := time.Now().Unix()

	err := r.readDB.QueryRowContext(ctx, `
		SELECT u.id, u.name, u.email, u.role, u.is_active, u.last_login_at, u.created_at,
		       (SELECT COUNT(*) FROM admin_sessions s WHERE s.user_id = u.id AND s.expires_at > ?)
		FROM admin_users u
		WHERE u.id = ?`, nowUnix, id,
	).Scan(&u.ID, &u.Name, &u.Email, &u.Role, &activeInt, &u.LastLoginAt, &createdMs, &u.ActiveSessionsCount)
	if errors.Is(err, sql.ErrNoRows) {
		return model.AdminUser{}, ErrNotFound
	}
	if err != nil {
		return model.AdminUser{}, fmt.Errorf("query user by id: %w", err)
	}
	u.IsActive = activeInt == 1
	u.CreatedAt = model.FormatIDTimestamp(time.UnixMilli(createdMs))
	return u, nil
}

func (r *Repository) ListUsers(ctx context.Context) ([]model.AdminUser, error) {
	nowUnix := time.Now().Unix()
	rows, err := r.readDB.QueryContext(ctx, `
		SELECT u.id, u.name, u.email, u.role, u.is_active, u.last_login_at, u.created_at,
		       (SELECT COUNT(*) FROM admin_sessions s WHERE s.user_id = u.id AND s.expires_at > ?)
		FROM admin_users u
		ORDER BY u.created_at ASC, u.rowid ASC`, nowUnix,
	)
	if err != nil {
		return nil, fmt.Errorf("query admin_users: %w", err)
	}
	defer rows.Close()

	users := make([]model.AdminUser, 0, 8)
	for rows.Next() {
		var u model.AdminUser
		var activeInt int
		var createdMs int64
		if err := rows.Scan(
			&u.ID, &u.Name, &u.Email, &u.Role, &activeInt, &u.LastLoginAt, &createdMs, &u.ActiveSessionsCount,
		); err != nil {
			return nil, fmt.Errorf("scan admin_user: %w", err)
		}
		u.IsActive = activeInt == 1
		u.CreatedAt = model.FormatIDTimestamp(time.UnixMilli(createdMs))
		users = append(users, u)
	}
	return users, rows.Err()
}

func (r *Repository) CreateUser(ctx context.Context, name, email, passwordHash string) (model.AdminUser, error) {
	nowMs := time.Now().UnixMilli()
	id := fmt.Sprintf("admin-%d-%04d", nowMs, rand.Intn(10000))

	_, err := r.writeDB.ExecContext(ctx, `
		INSERT INTO admin_users (
			id, name, email, password_hash, role, is_active, last_login_at, created_at, updated_at
		) VALUES (?, ?, ?, ?, 'admin', 1, '', ?, ?)`,
		id, name, email, passwordHash, nowMs, nowMs,
	)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			return model.AdminUser{}, fmt.Errorf("%w: email %q sudah terdaftar", ErrConflict, email)
		}
		return model.AdminUser{}, fmt.Errorf("insert admin_user: %w", err)
	}

	return model.AdminUser{
		ID:                  id,
		Name:                name,
		Email:               email,
		Role:                "admin",
		IsActive:            true,
		LastLoginAt:         "",
		CreatedAt:           model.FormatIDTimestamp(time.UnixMilli(nowMs)),
		ActiveSessionsCount: 0,
	}, nil
}

// PatchUser updates an admin user inside a transaction, enforcing self-deactivation
// and last-active-admin safeguards, and revokes sessions when deactivated or password changes.
func (r *Repository) PatchUser(
	ctx context.Context,
	id string,
	actorUserID string,
	req model.PatchUserRequest,
	newPasswordHash *string,
) (model.AdminUser, bool, error) {
	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return model.AdminUser{}, false, fmt.Errorf("begin patch user tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var curName, curEmail, curRole, curHash, curLastLogin string
	var curActiveInt int
	var createdMs int64
	err = tx.QueryRowContext(ctx, `
		SELECT name, email, password_hash, role, is_active, last_login_at, created_at
		FROM admin_users
		WHERE id = ?`, id,
	).Scan(&curName, &curEmail, &curHash, &curRole, &curActiveInt, &curLastLogin, &createdMs)
	if errors.Is(err, sql.ErrNoRows) {
		return model.AdminUser{}, false, ErrNotFound
	}
	if err != nil {
		return model.AdminUser{}, false, fmt.Errorf("load admin_user: %w", err)
	}
	wasActive := curActiveInt == 1

	nextName := curName
	if req.Name != nil {
		nextName = strings.TrimSpace(*req.Name)
	}
	nextEmail := curEmail
	if req.Email != nil {
		nextEmail = strings.ToLower(strings.TrimSpace(*req.Email))
	}
	nextActive := wasActive
	if req.IsActive != nil {
		nextActive = *req.IsActive
	}
	nextHash := curHash
	if newPasswordHash != nil {
		nextHash = *newPasswordHash
	}

	if !nextActive && id == actorUserID {
		return model.AdminUser{}, false, ErrCannotModifySelf
	}
	if wasActive && !nextActive {
		var activeCount int
		if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users WHERE is_active = 1`).Scan(&activeCount); err != nil {
			return model.AdminUser{}, false, fmt.Errorf("count active admins: %w", err)
		}
		if activeCount <= 1 {
			return model.AdminUser{}, false, ErrLastActiveAdmin
		}
	}

	nowMs := time.Now().UnixMilli()
	if _, err := tx.ExecContext(ctx, `
		UPDATE admin_users
		SET name = ?, email = ?, password_hash = ?, is_active = ?, updated_at = ?
		WHERE id = ?`,
		nextName, nextEmail, nextHash, boolToInt(nextActive), nowMs, id,
	); err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			return model.AdminUser{}, false, fmt.Errorf("%w: email %q sudah terdaftar", ErrConflict, nextEmail)
		}
		return model.AdminUser{}, false, fmt.Errorf("update admin_user: %w", err)
	}

	sessionsRevoked := false
	if (wasActive && !nextActive) || newPasswordHash != nil {
		if _, err := tx.ExecContext(ctx, `DELETE FROM admin_sessions WHERE user_id = ?`, id); err != nil {
			return model.AdminUser{}, false, fmt.Errorf("revoke user sessions: %w", err)
		}
		sessionsRevoked = true
	}

	var activeSessions int
	if !sessionsRevoked {
		_ = tx.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM admin_sessions WHERE user_id = ? AND expires_at > ?`,
			id, time.Now().Unix(),
		).Scan(&activeSessions)
	}

	if err := tx.Commit(); err != nil {
		return model.AdminUser{}, false, fmt.Errorf("commit patch user tx: %w", err)
	}

	return model.AdminUser{
		ID:                  id,
		Name:                nextName,
		Email:               nextEmail,
		Role:                curRole,
		IsActive:            nextActive,
		LastLoginAt:         curLastLogin,
		CreatedAt:           model.FormatIDTimestamp(time.UnixMilli(createdMs)),
		ActiveSessionsCount: activeSessions,
	}, sessionsRevoked, nil
}

func (r *Repository) DeleteUser(ctx context.Context, id, actorUserID string) error {
	if id == actorUserID {
		return ErrCannotModifySelf
	}

	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin delete user tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var activeInt int
	err = tx.QueryRowContext(ctx, `SELECT is_active FROM admin_users WHERE id = ?`, id).Scan(&activeInt)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("load user for delete: %w", err)
	}

	if activeInt == 1 {
		var activeCount int
		if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM admin_users WHERE is_active = 1`).Scan(&activeCount); err != nil {
			return fmt.Errorf("count active admins: %w", err)
		}
		if activeCount <= 1 {
			return ErrLastActiveAdmin
		}
	}

	if _, err := tx.ExecContext(ctx, `DELETE FROM admin_users WHERE id = ?`, id); err != nil {
		return fmt.Errorf("delete admin_user: %w", err)
	}

	return tx.Commit()
}

func (r *Repository) CreateSession(
	ctx context.Context,
	userID, tokenHash, userAgent, ipAddress string,
	expiresAt int64,
) (string, error) {
	now := time.Now()
	nowMs := now.UnixMilli()
	nowUnix := now.Unix()
	lastLogin := model.FormatIDTimestamp(now)
	sessID := fmt.Sprintf("sess-%d-%04d", now.UnixNano(), rand.Intn(10000))

	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return "", fmt.Errorf("begin create session tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.ExecContext(ctx, `DELETE FROM admin_sessions WHERE expires_at <= ?`, nowUnix); err != nil {
		return "", fmt.Errorf("prune expired sessions: %w", err)
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO admin_sessions (id, user_id, token_hash, user_agent, ip_address, expires_at, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		sessID, userID, tokenHash, userAgent, ipAddress, expiresAt, nowMs,
	); err != nil {
		return "", fmt.Errorf("insert admin_session: %w", err)
	}

	if _, err := tx.ExecContext(ctx, `
		UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?`,
		lastLogin, nowMs, userID,
	); err != nil {
		return "", fmt.Errorf("update last_login_at: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return "", fmt.Errorf("commit create session tx: %w", err)
	}
	return lastLogin, nil
}

func (r *Repository) GetSessionUser(ctx context.Context, tokenHash string, nowUnix int64) (model.AdminUser, int64, error) {
	var u model.AdminUser
	var activeInt int
	var createdMs, expiresAt int64

	err := r.readDB.QueryRowContext(ctx, `
		SELECT u.id, u.name, u.email, u.role, u.is_active, u.last_login_at, u.created_at, s.expires_at
		FROM admin_sessions s
		JOIN admin_users u ON u.id = s.user_id
		WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1`,
		tokenHash, nowUnix,
	).Scan(&u.ID, &u.Name, &u.Email, &u.Role, &activeInt, &u.LastLoginAt, &createdMs, &expiresAt)
	if errors.Is(err, sql.ErrNoRows) {
		return model.AdminUser{}, 0, ErrUnauthorized
	}
	if err != nil {
		return model.AdminUser{}, 0, fmt.Errorf("query session user: %w", err)
	}
	u.IsActive = activeInt == 1
	u.CreatedAt = model.FormatIDTimestamp(time.UnixMilli(createdMs))
	return u, expiresAt, nil
}

func (r *Repository) DeleteSessionByTokenHash(ctx context.Context, tokenHash string) error {
	_, err := r.writeDB.ExecContext(ctx, `DELETE FROM admin_sessions WHERE token_hash = ?`, tokenHash)
	if err != nil {
		return fmt.Errorf("delete session: %w", err)
	}
	return nil
}
