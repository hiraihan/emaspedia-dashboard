export type DashboardSection =
  | 'insights'
  | 'prices'
  | 'content'
  | 'branches'
  | 'testimonials'
  | 'inquiries'
  | 'preview'
  | 'users';

export type TimeRangeKey = 'today' | '7d' | '30d' | '90d';

export type TrafficChannel = 'all' | 'organic' | 'instagram' | 'whatsapp';

export interface TrafficPoint {
  label: string;
  visitors: number;
  menuClicks: number;
  priceChecks: number;
  whatsappLeads: number;
}

export interface MenuClickItem {
  id: string;
  label: string;
  path: string;
  category: 'Utama' | 'Konversi' | 'Informasi';
  clicks: number;
  prevClicks: number;
  avgDurationSec: number;
  mobileSharePct: number;
  visibleOnWeb: boolean;
  topSubAction: string;
}

export interface ComputedMenuClickItem extends MenuClickItem {
  scaledClicks: number;
  sharePct: number;
  growthPct: number;
  liveBonus: number;
}

export interface GoldKaratPrice {
  id: string;
  karat: string;
  purityLabel: string;
  purityRatio: number; // e.g. 0.9999 for 24K LM, 0.75 for 18K
  category: 'Logam Mulia' | 'Perhiasan';
  sellPrice: number;
  buybackPrice: number;
  previousSellPrice: number;
  showOnWeb: boolean;
  lockedFromBulk: boolean;
  isCustom?: boolean;
  updatedAt: string;
}

export interface PriceHistoryEntry {
  id: string;
  karatId: string;
  timestamp: string;
  adminName: string;
  karat: string;
  oldSellPrice: number;
  newSellPrice: number;
  oldBuybackPrice: number;
  newBuybackPrice: number;
  note: string;
  createdAt: number;
}

export interface HeroContentConfig {
  announcementEnabled: boolean;
  announcementText: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  heroImage: string;
  showLivePriceStrip: boolean;
}

export interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  category: 'Cincin' | 'Kalung' | 'Gelang' | 'Logam Mulia';
  karatId: string;
  weightGrams: number;
  makingFee: number;
  stockStatus: 'Tersedia' | 'Stok Terbatas' | 'Habis';
  featured: boolean;
  image: string;
  clicksCount: number;
}

export interface LiveEventLog {
  id: string;
  time: string;
  menuId: string;
  menuLabel: string;
  source: 'Pratinjau Live' | 'Website Publik';
}

export interface MediaPreset {
  id: string;
  label: string;
  url: string;
}

export interface AdminProfile {
  name: string;
  role: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'admin';
  isActive: boolean;
  lastLoginAt: string;
  createdAt: string;
  activeSessionsCount: number;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: 'admin';
}

export interface PatchUserPayload {
  name?: string;
  email?: string;
  password?: string;
  isActive?: boolean;
}

export interface RangeOptionMeta {
  key: TimeRangeKey;
  label: string;
  prevDeltaPct: number;
}

export interface ChannelOptionMeta {
  key: TrafficChannel;
  label: string;
}

export interface InsightsTotals {
  visitors: number;
  visitorsDeltaPct: number;
  totalClicks: number;
  priceChecks: number;
  whatsappLeads: number;
  avgClicksPerVisit: number;
  waConvRate: number;
}

export interface InsightsResponse {
  range: TimeRangeKey;
  channel: TrafficChannel;
  rangeLabel: string;
  channelLabel: string;
  series: TrafficPoint[];
  totals: InsightsTotals;
  menus: ComputedMenuClickItem[];
  liveEvents: LiveEventLog[];
  ranges: RangeOptionMeta[];
  channels: ChannelOptionMeta[];
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  established: string;
  description: string;
  address: string;
  phoneDisplay: string;
  phoneHref: string;
  whatsappDisplay: string;
  whatsappHref: string;
  email: string;
  operationalHours: string;
  showroomHours: string;
  mapsUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
  updatedAt: string;
}

export interface BranchHour {
  days: string;
  time: string;
}

export interface Branch {
  id: string;
  name: string;
  shortName: string;
  city: string;
  region: string;
  address: string;
  addressNote: string;
  hours: BranchHour[];
  whatsapp: string;
  whatsappHref: string;
  mapsUrl: string;
  tag: string;
  isFlagship: boolean;
  showOnWeb: boolean;
  sortOrder: number;
}

export interface CreateBranchPayload {
  name: string;
  shortName: string;
  city: string;
  region: string;
  address: string;
  addressNote: string;
  hours: BranchHour[];
  whatsapp: string;
  whatsappHref?: string;
  mapsUrl: string;
  tag: string;
  isFlagship: boolean;
  showOnWeb: boolean;
}

export type PatchBranchPayload = Partial<CreateBranchPayload>;

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  city: string;
  branch: string;
  rating: number;
  quote: string;
  highlight: string;
  date: string;
  avatarIndex: number;
  showOnWeb: boolean;
  sortOrder: number;
}

export interface CreateTestimonialPayload {
  name: string;
  role: string;
  city: string;
  branch: string;
  rating: number;
  quote: string;
  highlight: string;
  date: string;
  avatarIndex: number;
  showOnWeb: boolean;
}

export type PatchTestimonialPayload = Partial<CreateTestimonialPayload>;

export type InquiryStatus = 'baru' | 'dibaca' | 'dibalas';

export interface ContactInquiry {
  id: string;
  name: string;
  whatsapp: string;
  email?: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  adminNote: string;
  createdAt: string;
}

export interface PatchInquiryPayload {
  status?: InquiryStatus;
  adminNote?: string;
}

export interface DashboardBootstrap {
  adminProfile: AdminProfile;
  goldPrices: GoldKaratPrice[];
  priceHistory: PriceHistoryEntry[];
  heroContent: HeroContentConfig;
  siteSettings: SiteSettings;
  catalogProducts: CatalogProduct[];
  menus: MenuClickItem[];
  branches: Branch[];
  testimonials: Testimonial[];
  contactInquiries: ContactInquiry[];
  unreadInquiriesCount: number;
  insights: InsightsResponse;
  liveEvents: LiveEventLog[];
  mediaPresets: MediaPreset[];
  siteCustomization?: unknown;
}
