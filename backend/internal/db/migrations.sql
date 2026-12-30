CREATE TABLE IF NOT EXISTS gold_prices (
    id TEXT PRIMARY KEY,
    karat TEXT NOT NULL,
    purity_label TEXT NOT NULL,
    purity_ratio REAL NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Logam Mulia', 'Perhiasan')),
    sell_price INTEGER NOT NULL,
    buyback_price INTEGER NOT NULL,
    previous_sell_price INTEGER NOT NULL,
    show_on_web INTEGER NOT NULL DEFAULT 1,
    locked_from_bulk INTEGER NOT NULL DEFAULT 0,
    is_custom INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gold_prices_sort ON gold_prices(sort_order);

CREATE TABLE IF NOT EXISTS price_history (
    id TEXT PRIMARY KEY,
    karat_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    admin_name TEXT NOT NULL,
    karat TEXT NOT NULL,
    old_sell_price INTEGER NOT NULL,
    new_sell_price INTEGER NOT NULL,
    old_buyback_price INTEGER NOT NULL,
    new_buyback_price INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_price_history_created ON price_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_price_history_karat_created ON price_history(karat_id, created_at DESC);

CREATE TABLE IF NOT EXISTS hero_content (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    announcement_enabled INTEGER NOT NULL DEFAULT 1,
    announcement_text TEXT NOT NULL,
    headline TEXT NOT NULL,
    subheadline TEXT NOT NULL,
    primary_cta_label TEXT NOT NULL,
    secondary_cta_label TEXT NOT NULL,
    hero_image TEXT NOT NULL,
    show_live_price_strip INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS catalog_products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sku TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL CHECK (category IN ('Cincin', 'Kalung', 'Gelang', 'Logam Mulia')),
    karat_id TEXT NOT NULL REFERENCES gold_prices(id),
    weight_grams REAL NOT NULL,
    making_fee INTEGER NOT NULL,
    stock_status TEXT NOT NULL CHECK (stock_status IN ('Tersedia', 'Stok Terbatas', 'Habis')),
    featured INTEGER NOT NULL DEFAULT 1,
    image TEXT NOT NULL,
    clicks_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_catalog_created ON catalog_products(created_at DESC);

CREATE TABLE IF NOT EXISTS navigation_menus (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    path TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Utama', 'Konversi', 'Informasi')),
    clicks INTEGER NOT NULL DEFAULT 0,
    prev_clicks INTEGER NOT NULL DEFAULT 0,
    avg_duration_sec INTEGER NOT NULL DEFAULT 0,
    mobile_share_pct INTEGER NOT NULL DEFAULT 70,
    visible_on_web INTEGER NOT NULL DEFAULT 1,
    top_sub_action TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_menus_sort ON navigation_menus(sort_order);

CREATE TABLE IF NOT EXISTS traffic_points (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    range_key TEXT NOT NULL,
    label TEXT NOT NULL,
    visitors INTEGER NOT NULL,
    menu_clicks INTEGER NOT NULL,
    price_checks INTEGER NOT NULL,
    whatsapp_leads INTEGER NOT NULL,
    sort_order INTEGER NOT NULL,
    UNIQUE (range_key, sort_order)
);

CREATE TABLE IF NOT EXISTS traffic_range_meta (
    range_key TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    scale_factor REAL NOT NULL,
    prev_delta_pct REAL NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS traffic_channel_meta (
    channel_key TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    ratio REAL NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS live_events (
    id TEXT PRIMARY KEY,
    time_label TEXT NOT NULL,
    menu_id TEXT NOT NULL,
    menu_label TEXT NOT NULL,
    source TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_live_events_created ON live_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_live_events_menu ON live_events(menu_id);

CREATE TABLE IF NOT EXISTS media_assets (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    url TEXT NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL,
    role TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
    is_active INTEGER NOT NULL DEFAULT 1,
    last_login_at TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_users_created ON admin_users(created_at DESC);

CREATE TABLE IF NOT EXISTS admin_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    user_agent TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires ON admin_sessions(expires_at);

CREATE TABLE IF NOT EXISTS site_settings (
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
    updated_at TEXT NOT NULL,
    customization_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS branches (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    city TEXT NOT NULL,
    region TEXT NOT NULL,
    address TEXT NOT NULL,
    address_note TEXT NOT NULL DEFAULT '',
    hours_json TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    whatsapp_href TEXT NOT NULL,
    maps_url TEXT NOT NULL DEFAULT '',
    tag TEXT NOT NULL DEFAULT 'Cabang Resmi',
    is_flagship INTEGER NOT NULL DEFAULT 0,
    show_on_web INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_branches_sort ON branches(sort_order);

CREATE TABLE IF NOT EXISTS testimonials (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    city TEXT NOT NULL,
    branch TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    quote TEXT NOT NULL,
    highlight TEXT NOT NULL,
    date_label TEXT NOT NULL,
    avatar_index INTEGER NOT NULL DEFAULT 1,
    show_on_web INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_testimonials_sort ON testimonials(sort_order);

CREATE TABLE IF NOT EXISTS contact_inquiries (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    whatsapp TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'dibaca', 'dibalas')),
    admin_note TEXT NOT NULL DEFAULT '',
    created_at_label TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_inquiries_created ON contact_inquiries(created_at DESC);

CREATE TABLE IF NOT EXISTS analytics_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'menu_click', 'price_check', 'whatsapp_click', 'page_duration')),
    visitor_id TEXT NOT NULL,
    session_id TEXT NOT NULL DEFAULT '',
    path TEXT NOT NULL DEFAULT '/',
    menu_id TEXT NOT NULL DEFAULT '',
    menu_label TEXT NOT NULL DEFAULT '',
    channel TEXT NOT NULL DEFAULT 'organic' CHECK (channel IN ('organic', 'instagram', 'whatsapp')),
    device_type TEXT NOT NULL DEFAULT 'desktop' CHECK (device_type IN ('mobile', 'desktop')),
    duration_sec INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'Website Publik',
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_menu_created ON analytics_events(menu_id, created_at DESC);
