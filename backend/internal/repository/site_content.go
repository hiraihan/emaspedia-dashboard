package repository

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/rand"
	"strings"
	"time"
	"unicode"

	"emaspedia-backend/internal/model"
)

// MaxSiteCustomizationBytes caps the PUT /api/v1/content/customization payload at 512 KiB.
const MaxSiteCustomizationBytes = 512 << 10

func (r *Repository) GetSiteSettings(ctx context.Context) (model.SiteSettings, error) {
	var s model.SiteSettings
	err := r.readDB.QueryRowContext(ctx, `
		SELECT brand_name, tagline, established, description,
		       address, phone_display, phone_href, whatsapp_display, whatsapp_href,
		       email, operational_hours, showroom_hours, maps_url,
		       instagram_url, tiktok_url, facebook_url, updated_at
		FROM site_settings
		WHERE id = 1
	`).Scan(
		&s.BrandName, &s.Tagline, &s.Established, &s.Description,
		&s.Address, &s.PhoneDisplay, &s.PhoneHref, &s.WhatsappDisplay, &s.WhatsappHref,
		&s.Email, &s.OperationalHours, &s.ShowroomHours, &s.MapsURL,
		&s.InstagramURL, &s.TiktokURL, &s.FacebookURL, &s.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.SiteSettings{}, ErrNotFound
	}
	if err != nil {
		return model.SiteSettings{}, fmt.Errorf("get site_settings: %w", err)
	}
	return s, nil
}

func (r *Repository) SaveSiteSettings(ctx context.Context, s model.SiteSettings) (model.SiteSettings, error) {
	s.BrandName = strings.TrimSpace(s.BrandName)
	s.Email = strings.TrimSpace(s.Email)
	if s.BrandName == "" {
		return model.SiteSettings{}, fmt.Errorf("%w: brandName is required", ErrInvalidInput)
	}
	if s.Email == "" || !strings.Contains(s.Email, "@") {
		return model.SiteSettings{}, fmt.Errorf("%w: valid email is required", ErrInvalidInput)
	}
	if strings.TrimSpace(s.PhoneHref) == "" && strings.TrimSpace(s.PhoneDisplay) != "" {
		s.PhoneHref = "+" + normalizeWhatsappDigits(s.PhoneDisplay)
	}
	if strings.TrimSpace(s.WhatsappHref) == "" && strings.TrimSpace(s.WhatsappDisplay) != "" {
		s.WhatsappHref = normalizeWhatsappDigits(s.WhatsappDisplay)
	}

	nowStr := model.FormatIDTimestamp(time.Now())
	_, err := r.writeDB.ExecContext(ctx, `
		UPDATE site_settings
		SET brand_name = ?, tagline = ?, established = ?, description = ?,
		    address = ?, phone_display = ?, phone_href = ?, whatsapp_display = ?, whatsapp_href = ?,
		    email = ?, operational_hours = ?, showroom_hours = ?, maps_url = ?,
		    instagram_url = ?, tiktok_url = ?, facebook_url = ?, updated_at = ?
		WHERE id = 1`,
		s.BrandName, strings.TrimSpace(s.Tagline), strings.TrimSpace(s.Established), strings.TrimSpace(s.Description),
		strings.TrimSpace(s.Address), strings.TrimSpace(s.PhoneDisplay), strings.TrimSpace(s.PhoneHref),
		strings.TrimSpace(s.WhatsappDisplay), strings.TrimSpace(s.WhatsappHref),
		s.Email, strings.TrimSpace(s.OperationalHours), strings.TrimSpace(s.ShowroomHours), strings.TrimSpace(s.MapsURL),
		strings.TrimSpace(s.InstagramURL), strings.TrimSpace(s.TiktokURL), strings.TrimSpace(s.FacebookURL), nowStr,
	)
	if err != nil {
		return model.SiteSettings{}, fmt.Errorf("update site_settings: %w", err)
	}
	return r.GetSiteSettings(ctx)
}

func hasUnsafeURLScheme(s string) bool {
	trimmed := strings.TrimFunc(s, func(r rune) bool {
		return unicode.IsSpace(r) || r < 0x20
	})
	lower := strings.ToLower(trimmed)
	return strings.HasPrefix(lower, "javascript:") ||
		strings.HasPrefix(lower, "vbscript:") ||
		strings.HasPrefix(lower, "data:text/html")
}

func validateJSONStringValues(raw []byte) error {
	type container struct {
		kind      rune
		expectKey bool
	}

	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()

	var stack []container
	for {
		tok, err := dec.Token()
		if errors.Is(err, io.EOF) {
			return nil
		}
		if err != nil {
			return fmt.Errorf("%w: invalid JSON customization payload", ErrInvalidInput)
		}

		if d, ok := tok.(json.Delim); ok && (d == '}' || d == ']') {
			if len(stack) > 0 {
				stack = stack[:len(stack)-1]
			}
			if len(stack) > 0 && stack[len(stack)-1].kind == '{' {
				stack[len(stack)-1].expectKey = true
			}
			continue
		}

		if len(stack) > 0 && stack[len(stack)-1].kind == '{' && stack[len(stack)-1].expectKey {
			stack[len(stack)-1].expectKey = false
			continue
		}

		if d, ok := tok.(json.Delim); ok {
			switch d {
			case '{':
				stack = append(stack, container{kind: '{', expectKey: true})
			case '[':
				stack = append(stack, container{kind: '[', expectKey: false})
			}
			continue
		}

		if s, ok := tok.(string); ok && hasUnsafeURLScheme(s) {
			return fmt.Errorf("%w: unsafe URL scheme is not allowed in customization", ErrInvalidInput)
		}

		if len(stack) > 0 && stack[len(stack)-1].kind == '{' {
			stack[len(stack)-1].expectKey = true
		}
	}
}

func validateCustomizationJSON(raw json.RawMessage) (json.RawMessage, error) {
	if len(raw) > MaxSiteCustomizationBytes {
		return nil, fmt.Errorf("%w: customization payload exceeds 512 KiB limit", ErrInvalidInput)
	}
	trimmed := bytes.TrimSpace(raw)
	if len(trimmed) == 0 {
		return nil, fmt.Errorf("%w: customization payload must be a JSON object", ErrInvalidInput)
	}

	var val any
	dec := json.NewDecoder(bytes.NewReader(trimmed))
	dec.UseNumber()
	if err := dec.Decode(&val); err != nil {
		return nil, fmt.Errorf("%w: invalid JSON customization payload", ErrInvalidInput)
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return nil, fmt.Errorf("%w: invalid JSON customization payload", ErrInvalidInput)
	}

	obj, ok := val.(map[string]any)
	if !ok || obj == nil {
		return nil, fmt.Errorf("%w: customization payload must be a JSON object", ErrInvalidInput)
	}

	if err := validateJSONStringValues(trimmed); err != nil {
		return nil, err
	}

	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(obj); err != nil {
		return nil, fmt.Errorf("encode customization: %w", err)
	}
	encoded := bytes.TrimSuffix(buf.Bytes(), []byte("\n"))
	if len(encoded) > MaxSiteCustomizationBytes {
		return nil, fmt.Errorf("%w: customization payload exceeds 512 KiB limit", ErrInvalidInput)
	}
	return json.RawMessage(encoded), nil
}

func normalizeStoredCustomization(raw string) json.RawMessage {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return json.RawMessage("{}")
	}

	var val any
	dec := json.NewDecoder(strings.NewReader(trimmed))
	dec.UseNumber()
	if err := dec.Decode(&val); err != nil {
		return json.RawMessage("{}")
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return json.RawMessage("{}")
	}
	obj, ok := val.(map[string]any)
	if !ok || obj == nil {
		return json.RawMessage("{}")
	}

	var compacted bytes.Buffer
	if err := json.Compact(&compacted, []byte(trimmed)); err != nil {
		return json.RawMessage("{}")
	}
	return json.RawMessage(compacted.Bytes())
}

func (r *Repository) GetSiteCustomization(ctx context.Context) (json.RawMessage, error) {
	var raw sql.NullString
	err := r.readDB.QueryRowContext(ctx, `
		SELECT customization_json
		FROM site_settings
		WHERE id = 1
	`).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return json.RawMessage("{}"), nil
	}
	if err != nil {
		return nil, fmt.Errorf("get site_settings customization: %w", err)
	}
	if !raw.Valid {
		return json.RawMessage("{}"), nil
	}
	return normalizeStoredCustomization(raw.String), nil
}

func (r *Repository) SaveSiteCustomization(ctx context.Context, raw json.RawMessage) (json.RawMessage, error) {
	normalized, err := validateCustomizationJSON(raw)
	if err != nil {
		return nil, err
	}

	nowStr := model.FormatIDTimestamp(time.Now())
	res, err := r.writeDB.ExecContext(ctx, `
		UPDATE site_settings
		SET customization_json = ?, updated_at = ?
		WHERE id = 1`,
		string(normalized), nowStr,
	)
	if err != nil {
		return nil, fmt.Errorf("update site_settings customization: %w", err)
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return nil, err
	}
	if affected == 0 {
		return nil, ErrNotFound
	}
	return r.GetSiteCustomization(ctx)
}

func (r *Repository) ReorderMenus(ctx context.Context, menuIDs []string) ([]model.MenuClickItem, error) {
	if len(menuIDs) == 0 {
		return nil, fmt.Errorf("%w: menuIds cannot be empty", ErrInvalidInput)
	}

	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin reorder menus tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	seen := make(map[string]struct{}, len(menuIDs))
	for idx, id := range menuIDs {
		trimmed := strings.TrimSpace(id)
		if trimmed == "" {
			return nil, fmt.Errorf("%w: empty menu id", ErrInvalidInput)
		}
		if _, dup := seen[trimmed]; dup {
			continue
		}
		seen[trimmed] = struct{}{}
		if _, err := tx.ExecContext(ctx, `UPDATE navigation_menus SET sort_order = ? WHERE id = ?`, idx+1, trimmed); err != nil {
			return nil, fmt.Errorf("update menu sort_order %s: %w", trimmed, err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit reorder menus tx: %w", err)
	}
	return r.GetMenus(ctx)
}

func (r *Repository) GetBranches(ctx context.Context, onlyVisible bool) ([]model.Branch, error) {
	query := `
		SELECT id, name, short_name, city, region, address, address_note,
		       hours_json, whatsapp, whatsapp_href, maps_url, tag,
		       is_flagship, show_on_web, sort_order
		FROM branches`
	if onlyVisible {
		query += ` WHERE show_on_web = 1`
	}
	query += ` ORDER BY sort_order ASC, created_at ASC`

	rows, err := r.readDB.QueryContext(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("query branches: %w", err)
	}
	defer rows.Close()

	branches := make([]model.Branch, 0, 8)
	for rows.Next() {
		var b model.Branch
		var hoursJSON string
		var isFlagship, showOnWeb int
		if err := rows.Scan(
			&b.ID, &b.Name, &b.ShortName, &b.City, &b.Region, &b.Address, &b.AddressNote,
			&hoursJSON, &b.Whatsapp, &b.WhatsappHref, &b.MapsURL, &b.Tag,
			&isFlagship, &showOnWeb, &b.SortOrder,
		); err != nil {
			return nil, fmt.Errorf("scan branch: %w", err)
		}
		b.IsFlagship = isFlagship == 1
		b.ShowOnWeb = showOnWeb == 1
		if err := json.Unmarshal([]byte(hoursJSON), &b.Hours); err != nil || b.Hours == nil {
			b.Hours = []model.BranchHour{}
		}
		branches = append(branches, b)
	}
	return branches, rows.Err()
}

func (r *Repository) CreateBranch(ctx context.Context, req model.CreateBranchRequest) (model.Branch, error) {
	name := strings.TrimSpace(req.Name)
	city := strings.TrimSpace(req.City)
	region := strings.TrimSpace(req.Region)
	address := strings.TrimSpace(req.Address)
	if name == "" || city == "" || region == "" || address == "" {
		return model.Branch{}, fmt.Errorf("%w: name, city, region, and address are required", ErrInvalidInput)
	}
	shortName := strings.TrimSpace(req.ShortName)
	if shortName == "" {
		shortName = city
	}
	whatsapp := strings.TrimSpace(req.Whatsapp)
	waHref := strings.TrimSpace(req.WhatsappHref)
	if waHref == "" {
		waHref = normalizeWhatsappDigits(whatsapp)
	}
	tag := strings.TrimSpace(req.Tag)
	if tag == "" {
		if req.IsFlagship {
			tag = "Cabang Utama"
		} else {
			tag = "Cabang Resmi"
		}
	}
	hours := req.Hours
	if len(hours) == 0 {
		hours = []model.BranchHour{{Days: "Senin – Sabtu", Time: "09.30 – 17.00"}}
	}
	hoursBytes, err := json.Marshal(hours)
	if err != nil {
		return model.Branch{}, fmt.Errorf("marshal branch hours: %w", err)
	}

	showOnWeb := true
	if req.ShowOnWeb != nil {
		showOnWeb = *req.ShowOnWeb
	}

	var maxOrder int
	_ = r.readDB.QueryRowContext(ctx, `SELECT COALESCE(MAX(sort_order), 0) FROM branches`).Scan(&maxOrder)
	sortOrder := maxOrder + 1

	nowMs := time.Now().UnixMilli()
	id := fmt.Sprintf("branch-%d-%04d", nowMs, rand.Intn(10000))

	_, err = r.writeDB.ExecContext(ctx, `
		INSERT INTO branches (
			id, name, short_name, city, region, address, address_note,
			hours_json, whatsapp, whatsapp_href, maps_url, tag,
			is_flagship, show_on_web, sort_order, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, name, shortName, city, region, address, strings.TrimSpace(req.AddressNote),
		string(hoursBytes), whatsapp, waHref, strings.TrimSpace(req.MapsURL), tag,
		boolToInt(req.IsFlagship), boolToInt(showOnWeb), sortOrder, nowMs,
	)
	if err != nil {
		return model.Branch{}, fmt.Errorf("insert branch: %w", err)
	}

	return model.Branch{
		ID:           id,
		Name:         name,
		ShortName:    shortName,
		City:         city,
		Region:       region,
		Address:      address,
		AddressNote:  strings.TrimSpace(req.AddressNote),
		Hours:        hours,
		Whatsapp:     whatsapp,
		WhatsappHref: waHref,
		MapsURL:      strings.TrimSpace(req.MapsURL),
		Tag:          tag,
		IsFlagship:   req.IsFlagship,
		ShowOnWeb:    showOnWeb,
		SortOrder:    sortOrder,
	}, nil
}

func (r *Repository) PatchBranch(ctx context.Context, id string, req model.PatchBranchRequest) (model.Branch, error) {
	var cur model.Branch
	var hoursJSON string
	var isFlagship, showOnWeb int
	err := r.readDB.QueryRowContext(ctx, `
		SELECT id, name, short_name, city, region, address, address_note,
		       hours_json, whatsapp, whatsapp_href, maps_url, tag,
		       is_flagship, show_on_web, sort_order
		FROM branches
		WHERE id = ?`, id,
	).Scan(
		&cur.ID, &cur.Name, &cur.ShortName, &cur.City, &cur.Region, &cur.Address, &cur.AddressNote,
		&hoursJSON, &cur.Whatsapp, &cur.WhatsappHref, &cur.MapsURL, &cur.Tag,
		&isFlagship, &showOnWeb, &cur.SortOrder,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.Branch{}, ErrNotFound
	}
	if err != nil {
		return model.Branch{}, fmt.Errorf("load branch: %w", err)
	}
	cur.IsFlagship = isFlagship == 1
	cur.ShowOnWeb = showOnWeb == 1
	_ = json.Unmarshal([]byte(hoursJSON), &cur.Hours)

	if req.Name != nil {
		v := strings.TrimSpace(*req.Name)
		if v == "" {
			return model.Branch{}, fmt.Errorf("%w: name cannot be empty", ErrInvalidInput)
		}
		cur.Name = v
	}
	if req.ShortName != nil {
		v := strings.TrimSpace(*req.ShortName)
		if v != "" {
			cur.ShortName = v
		}
	}
	if req.City != nil {
		v := strings.TrimSpace(*req.City)
		if v == "" {
			return model.Branch{}, fmt.Errorf("%w: city cannot be empty", ErrInvalidInput)
		}
		cur.City = v
	}
	if req.Region != nil {
		v := strings.TrimSpace(*req.Region)
		if v == "" {
			return model.Branch{}, fmt.Errorf("%w: region cannot be empty", ErrInvalidInput)
		}
		cur.Region = v
	}
	if req.Address != nil {
		v := strings.TrimSpace(*req.Address)
		if v == "" {
			return model.Branch{}, fmt.Errorf("%w: address cannot be empty", ErrInvalidInput)
		}
		cur.Address = v
	}
	if req.AddressNote != nil {
		cur.AddressNote = strings.TrimSpace(*req.AddressNote)
	}
	if req.Hours != nil {
		cur.Hours = req.Hours
	}
	if req.Whatsapp != nil {
		cur.Whatsapp = strings.TrimSpace(*req.Whatsapp)
		if req.WhatsappHref == nil {
			cur.WhatsappHref = normalizeWhatsappDigits(cur.Whatsapp)
		}
	}
	if req.WhatsappHref != nil {
		cur.WhatsappHref = strings.TrimSpace(*req.WhatsappHref)
	}
	if req.MapsURL != nil {
		cur.MapsURL = strings.TrimSpace(*req.MapsURL)
	}
	if req.Tag != nil {
		v := strings.TrimSpace(*req.Tag)
		if v != "" {
			cur.Tag = v
		}
	}
	if req.IsFlagship != nil {
		cur.IsFlagship = *req.IsFlagship
	}
	if req.ShowOnWeb != nil {
		cur.ShowOnWeb = *req.ShowOnWeb
	}

	newHoursBytes, err := json.Marshal(cur.Hours)
	if err != nil {
		return model.Branch{}, fmt.Errorf("marshal branch hours: %w", err)
	}

	_, err = r.writeDB.ExecContext(ctx, `
		UPDATE branches
		SET name = ?, short_name = ?, city = ?, region = ?, address = ?, address_note = ?,
		    hours_json = ?, whatsapp = ?, whatsapp_href = ?, maps_url = ?, tag = ?,
		    is_flagship = ?, show_on_web = ?
		WHERE id = ?`,
		cur.Name, cur.ShortName, cur.City, cur.Region, cur.Address, cur.AddressNote,
		string(newHoursBytes), cur.Whatsapp, cur.WhatsappHref, cur.MapsURL, cur.Tag,
		boolToInt(cur.IsFlagship), boolToInt(cur.ShowOnWeb), cur.ID,
	)
	if err != nil {
		return model.Branch{}, fmt.Errorf("update branch: %w", err)
	}
	return cur, nil
}

func (r *Repository) DeleteBranch(ctx context.Context, id string) error {
	res, err := r.writeDB.ExecContext(ctx, `DELETE FROM branches WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete branch: %w", err)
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

func (r *Repository) ReorderBranches(ctx context.Context, branchIDs []string) ([]model.Branch, error) {
	if len(branchIDs) == 0 {
		return nil, fmt.Errorf("%w: branchIds cannot be empty", ErrInvalidInput)
	}

	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin reorder branches tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	rows, err := tx.QueryContext(ctx, `SELECT id FROM branches ORDER BY sort_order ASC, created_at ASC`)
	if err != nil {
		return nil, fmt.Errorf("query existing branches: %w", err)
	}
	existingOrder := make([]string, 0, len(branchIDs))
	existingSet := make(map[string]struct{}, len(branchIDs))
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			_ = rows.Close()
			return nil, fmt.Errorf("scan existing branch id: %w", err)
		}
		existingOrder = append(existingOrder, id)
		existingSet[id] = struct{}{}
	}
	if err := rows.Err(); err != nil {
		_ = rows.Close()
		return nil, err
	}
	_ = rows.Close()

	seen := make(map[string]struct{}, len(branchIDs))
	ordered := make([]string, 0, len(existingOrder))
	for _, id := range branchIDs {
		trimmed := strings.TrimSpace(id)
		if trimmed == "" {
			return nil, fmt.Errorf("%w: empty branch id", ErrInvalidInput)
		}
		if _, dup := seen[trimmed]; dup {
			return nil, fmt.Errorf("%w: duplicate branch id %q", ErrInvalidInput, trimmed)
		}
		if _, exists := existingSet[trimmed]; !exists {
			return nil, fmt.Errorf("%w: unknown branch id %q", ErrInvalidInput, trimmed)
		}
		seen[trimmed] = struct{}{}
		ordered = append(ordered, trimmed)
	}
	for _, id := range existingOrder {
		if _, ok := seen[id]; !ok {
			ordered = append(ordered, id)
		}
	}

	for idx, id := range ordered {
		if _, err := tx.ExecContext(ctx, `UPDATE branches SET sort_order = ? WHERE id = ?`, idx+1, id); err != nil {
			return nil, fmt.Errorf("update branch sort_order %s: %w", id, err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit reorder branches tx: %w", err)
	}
	return r.GetBranches(ctx, false)
}

func (r *Repository) GetTestimonials(ctx context.Context, onlyVisible bool) ([]model.Testimonial, error) {
	query := `
		SELECT id, name, role, city, branch, rating, quote, highlight,
		       date_label, avatar_index, show_on_web, sort_order
		FROM testimonials`
	if onlyVisible {
		query += ` WHERE show_on_web = 1`
	}
	query += ` ORDER BY sort_order ASC, created_at DESC`

	rows, err := r.readDB.QueryContext(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("query testimonials: %w", err)
	}
	defer rows.Close()

	items := make([]model.Testimonial, 0, 8)
	for rows.Next() {
		var t model.Testimonial
		var showOnWeb int
		if err := rows.Scan(
			&t.ID, &t.Name, &t.Role, &t.City, &t.Branch, &t.Rating, &t.Quote, &t.Highlight,
			&t.Date, &t.AvatarIndex, &showOnWeb, &t.SortOrder,
		); err != nil {
			return nil, fmt.Errorf("scan testimonial: %w", err)
		}
		t.ShowOnWeb = showOnWeb == 1
		items = append(items, t)
	}
	return items, rows.Err()
}

func (r *Repository) CreateTestimonial(ctx context.Context, req model.CreateTestimonialRequest) (model.Testimonial, error) {
	name := strings.TrimSpace(req.Name)
	quote := strings.TrimSpace(req.Quote)
	if name == "" || quote == "" {
		return model.Testimonial{}, fmt.Errorf("%w: name and quote are required", ErrInvalidInput)
	}
	if req.Rating < 1 || req.Rating > 5 {
		return model.Testimonial{}, fmt.Errorf("%w: rating must be between 1 and 5", ErrInvalidInput)
	}
	avatarIdx := req.AvatarIndex
	if avatarIdx < 1 || avatarIdx > 6 {
		avatarIdx = 1
	}
	dateLabel := strings.TrimSpace(req.Date)
	if dateLabel == "" {
		dateLabel = "Desember 2026"
	}
	showOnWeb := true
	if req.ShowOnWeb != nil {
		showOnWeb = *req.ShowOnWeb
	}

	var maxOrder int
	_ = r.readDB.QueryRowContext(ctx, `SELECT COALESCE(MAX(sort_order), 0) FROM testimonials`).Scan(&maxOrder)
	sortOrder := maxOrder + 1

	nowMs := time.Now().UnixMilli()
	id := fmt.Sprintf("testi-%d-%04d", nowMs, rand.Intn(10000))

	_, err := r.writeDB.ExecContext(ctx, `
		INSERT INTO testimonials (
			id, name, role, city, branch, rating, quote, highlight,
			date_label, avatar_index, show_on_web, sort_order, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, name, strings.TrimSpace(req.Role), strings.TrimSpace(req.City), strings.TrimSpace(req.Branch),
		req.Rating, quote, strings.TrimSpace(req.Highlight),
		dateLabel, avatarIdx, boolToInt(showOnWeb), sortOrder, nowMs,
	)
	if err != nil {
		return model.Testimonial{}, fmt.Errorf("insert testimonial: %w", err)
	}

	return model.Testimonial{
		ID:          id,
		Name:        name,
		Role:        strings.TrimSpace(req.Role),
		City:        strings.TrimSpace(req.City),
		Branch:      strings.TrimSpace(req.Branch),
		Rating:      req.Rating,
		Quote:       quote,
		Highlight:   strings.TrimSpace(req.Highlight),
		Date:        dateLabel,
		AvatarIndex: avatarIdx,
		ShowOnWeb:   showOnWeb,
		SortOrder:   sortOrder,
	}, nil
}

func (r *Repository) PatchTestimonial(ctx context.Context, id string, req model.PatchTestimonialRequest) (model.Testimonial, error) {
	var cur model.Testimonial
	var showOnWeb int
	err := r.readDB.QueryRowContext(ctx, `
		SELECT id, name, role, city, branch, rating, quote, highlight,
		       date_label, avatar_index, show_on_web, sort_order
		FROM testimonials
		WHERE id = ?`, id,
	).Scan(
		&cur.ID, &cur.Name, &cur.Role, &cur.City, &cur.Branch, &cur.Rating, &cur.Quote, &cur.Highlight,
		&cur.Date, &cur.AvatarIndex, &showOnWeb, &cur.SortOrder,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.Testimonial{}, ErrNotFound
	}
	if err != nil {
		return model.Testimonial{}, fmt.Errorf("load testimonial: %w", err)
	}
	cur.ShowOnWeb = showOnWeb == 1

	if req.Name != nil {
		v := strings.TrimSpace(*req.Name)
		if v == "" {
			return model.Testimonial{}, fmt.Errorf("%w: name cannot be empty", ErrInvalidInput)
		}
		cur.Name = v
	}
	if req.Role != nil {
		cur.Role = strings.TrimSpace(*req.Role)
	}
	if req.City != nil {
		cur.City = strings.TrimSpace(*req.City)
	}
	if req.Branch != nil {
		cur.Branch = strings.TrimSpace(*req.Branch)
	}
	if req.Rating != nil {
		if *req.Rating < 1 || *req.Rating > 5 {
			return model.Testimonial{}, fmt.Errorf("%w: rating must be between 1 and 5", ErrInvalidInput)
		}
		cur.Rating = *req.Rating
	}
	if req.Quote != nil {
		v := strings.TrimSpace(*req.Quote)
		if v == "" {
			return model.Testimonial{}, fmt.Errorf("%w: quote cannot be empty", ErrInvalidInput)
		}
		cur.Quote = v
	}
	if req.Highlight != nil {
		cur.Highlight = strings.TrimSpace(*req.Highlight)
	}
	if req.Date != nil {
		cur.Date = strings.TrimSpace(*req.Date)
	}
	if req.AvatarIndex != nil {
		if *req.AvatarIndex >= 1 && *req.AvatarIndex <= 6 {
			cur.AvatarIndex = *req.AvatarIndex
		}
	}
	if req.ShowOnWeb != nil {
		cur.ShowOnWeb = *req.ShowOnWeb
	}

	_, err = r.writeDB.ExecContext(ctx, `
		UPDATE testimonials
		SET name = ?, role = ?, city = ?, branch = ?, rating = ?, quote = ?,
		    highlight = ?, date_label = ?, avatar_index = ?, show_on_web = ?
		WHERE id = ?`,
		cur.Name, cur.Role, cur.City, cur.Branch, cur.Rating, cur.Quote,
		cur.Highlight, cur.Date, cur.AvatarIndex, boolToInt(cur.ShowOnWeb), cur.ID,
	)
	if err != nil {
		return model.Testimonial{}, fmt.Errorf("update testimonial: %w", err)
	}
	return cur, nil
}

func (r *Repository) DeleteTestimonial(ctx context.Context, id string) error {
	res, err := r.writeDB.ExecContext(ctx, `DELETE FROM testimonials WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete testimonial: %w", err)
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

func (r *Repository) ReorderTestimonials(ctx context.Context, testimonialIDs []string) ([]model.Testimonial, error) {
	if len(testimonialIDs) == 0 {
		return nil, fmt.Errorf("%w: testimonialIds cannot be empty", ErrInvalidInput)
	}

	tx, err := r.writeDB.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin reorder testimonials tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	rows, err := tx.QueryContext(ctx, `SELECT id FROM testimonials ORDER BY sort_order ASC, created_at DESC`)
	if err != nil {
		return nil, fmt.Errorf("query existing testimonials: %w", err)
	}
	existingOrder := make([]string, 0, len(testimonialIDs))
	existingSet := make(map[string]struct{}, len(testimonialIDs))
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			_ = rows.Close()
			return nil, fmt.Errorf("scan existing testimonial id: %w", err)
		}
		existingOrder = append(existingOrder, id)
		existingSet[id] = struct{}{}
	}
	if err := rows.Err(); err != nil {
		_ = rows.Close()
		return nil, err
	}
	_ = rows.Close()

	seen := make(map[string]struct{}, len(testimonialIDs))
	ordered := make([]string, 0, len(existingOrder))
	for _, id := range testimonialIDs {
		trimmed := strings.TrimSpace(id)
		if trimmed == "" {
			return nil, fmt.Errorf("%w: empty testimonial id", ErrInvalidInput)
		}
		if _, dup := seen[trimmed]; dup {
			return nil, fmt.Errorf("%w: duplicate testimonial id %q", ErrInvalidInput, trimmed)
		}
		if _, exists := existingSet[trimmed]; !exists {
			return nil, fmt.Errorf("%w: unknown testimonial id %q", ErrInvalidInput, trimmed)
		}
		seen[trimmed] = struct{}{}
		ordered = append(ordered, trimmed)
	}
	for _, id := range existingOrder {
		if _, ok := seen[id]; !ok {
			ordered = append(ordered, id)
		}
	}

	for idx, id := range ordered {
		if _, err := tx.ExecContext(ctx, `UPDATE testimonials SET sort_order = ? WHERE id = ?`, idx+1, id); err != nil {
			return nil, fmt.Errorf("update testimonial sort_order %s: %w", id, err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit reorder testimonials tx: %w", err)
	}
	return r.GetTestimonials(ctx, false)
}

func (r *Repository) GetContactInquiries(ctx context.Context) ([]model.ContactInquiry, error) {
	rows, err := r.readDB.QueryContext(ctx, `
		SELECT id, name, whatsapp, email, subject, message, status, admin_note, created_at_label
		FROM contact_inquiries
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, fmt.Errorf("query contact_inquiries: %w", err)
	}
	defer rows.Close()

	items := make([]model.ContactInquiry, 0, 16)
	for rows.Next() {
		var q model.ContactInquiry
		if err := rows.Scan(
			&q.ID, &q.Name, &q.Whatsapp, &q.Email, &q.Subject, &q.Message, &q.Status, &q.AdminNote, &q.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan contact_inquiry: %w", err)
		}
		items = append(items, q)
	}
	return items, rows.Err()
}

func (r *Repository) CountUnreadInquiries(ctx context.Context) (int, error) {
	var count int
	err := r.readDB.QueryRowContext(ctx, `SELECT COUNT(*) FROM contact_inquiries WHERE status = 'baru'`).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("count unread inquiries: %w", err)
	}
	return count, nil
}

func isValidWhatsappNumber(raw string) bool {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return false
	}
	digitCount := 0
	for _, r := range trimmed {
		switch {
		case unicode.IsDigit(r):
			digitCount++
		case r == ' ' || r == '+' || r == '-' || r == '(' || r == ')':
		default:
			return false
		}
	}
	return digitCount >= 9 && digitCount <= 15
}

func (r *Repository) CreateContactInquiry(ctx context.Context, req model.CreatePublicContactRequest) (model.ContactInquiry, error) {
	name := strings.TrimSpace(req.Name)
	whatsapp := strings.TrimSpace(req.Whatsapp)
	email := strings.TrimSpace(req.Email)
	subject := strings.TrimSpace(req.Subject)
	message := strings.TrimSpace(req.Message)

	if len([]rune(name)) < 2 {
		return model.ContactInquiry{}, fmt.Errorf("%w: nama minimal 2 karakter", ErrInvalidInput)
	}
	if !isValidWhatsappNumber(whatsapp) {
		return model.ContactInquiry{}, fmt.Errorf("%w: nomor WhatsApp tidak valid (minimal 9 digit angka)", ErrInvalidInput)
	}
	if len([]rune(subject)) < 3 {
		return model.ContactInquiry{}, fmt.Errorf("%w: subjek minimal 3 karakter", ErrInvalidInput)
	}
	if len([]rune(message)) < 10 {
		return model.ContactInquiry{}, fmt.Errorf("%w: pesan minimal 10 karakter", ErrInvalidInput)
	}

	now := time.Now()
	nowStr := model.FormatIDTimestamp(now)
	nowMs := now.UnixMilli()
	id := fmt.Sprintf("inq-%d-%04d", nowMs, rand.Intn(10000))

	_, err := r.writeDB.ExecContext(ctx, `
		INSERT INTO contact_inquiries (
			id, name, whatsapp, email, subject, message, status, admin_note, created_at_label, created_at
		) VALUES (?, ?, ?, ?, ?, ?, 'baru', '', ?, ?)`,
		id, name, whatsapp, email, subject, message, nowStr, nowMs,
	)
	if err != nil {
		return model.ContactInquiry{}, fmt.Errorf("insert contact_inquiry: %w", err)
	}

	return model.ContactInquiry{
		ID:        id,
		Name:      name,
		Whatsapp:  whatsapp,
		Email:     email,
		Subject:   subject,
		Message:   message,
		Status:    "baru",
		AdminNote: "",
		CreatedAt: nowStr,
	}, nil
}

func (r *Repository) PatchContactInquiry(ctx context.Context, id string, req model.PatchInquiryRequest) (model.ContactInquiry, error) {
	var cur model.ContactInquiry
	err := r.readDB.QueryRowContext(ctx, `
		SELECT id, name, whatsapp, email, subject, message, status, admin_note, created_at_label
		FROM contact_inquiries
		WHERE id = ?`, id,
	).Scan(
		&cur.ID, &cur.Name, &cur.Whatsapp, &cur.Email, &cur.Subject, &cur.Message, &cur.Status, &cur.AdminNote, &cur.CreatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.ContactInquiry{}, ErrNotFound
	}
	if err != nil {
		return model.ContactInquiry{}, fmt.Errorf("load contact_inquiry: %w", err)
	}

	if req.Status != nil {
		st := strings.TrimSpace(*req.Status)
		if st != "baru" && st != "dibaca" && st != "dibalas" {
			return model.ContactInquiry{}, fmt.Errorf("%w: invalid status %q", ErrInvalidInput, st)
		}
		cur.Status = st
	}
	if req.AdminNote != nil {
		cur.AdminNote = strings.TrimSpace(*req.AdminNote)
	}

	_, err = r.writeDB.ExecContext(ctx, `
		UPDATE contact_inquiries
		SET status = ?, admin_note = ?
		WHERE id = ?`,
		cur.Status, cur.AdminNote, cur.ID,
	)
	if err != nil {
		return model.ContactInquiry{}, fmt.Errorf("update contact_inquiry: %w", err)
	}
	return cur, nil
}

func (r *Repository) DeleteContactInquiry(ctx context.Context, id string) error {
	res, err := r.writeDB.ExecContext(ctx, `DELETE FROM contact_inquiries WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete contact_inquiry: %w", err)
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

func normalizeWhatsappDigits(raw string) string {
	var b strings.Builder
	for _, r := range raw {
		if unicode.IsDigit(r) {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	if strings.HasPrefix(digits, "0") {
		digits = "62" + digits[1:]
	}
	return digits
}
