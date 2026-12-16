import type {
  AdminUser,
  Branch,
  CatalogProduct,
  ContactInquiry,
  CreateBranchPayload,
  CreateTestimonialPayload,
  CreateUserPayload,
  DashboardBootstrap,
  GoldKaratPrice,
  HeroContentConfig,
  InsightsResponse,
  LiveEventLog,
  LoginPayload,
  MenuClickItem,
  PatchBranchPayload,
  PatchInquiryPayload,
  PatchTestimonialPayload,
  PatchUserPayload,
  PriceHistoryEntry,
  SiteSettings,
  Testimonial,
  TimeRangeKey,
  TrafficChannel,
} from '../types/dashboard';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!res.ok) {
    let message = `Permintaan gagal (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) {
        message = data.error;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export function getMe(signal?: AbortSignal): Promise<{ user: AdminUser }> {
  return apiRequest<{ user: AdminUser }>('/api/v1/auth/me', { signal });
}

export function login(payload: LoginPayload): Promise<{ user: AdminUser }> {
  return apiRequest<{ user: AdminUser }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logout(): Promise<void> {
  return apiRequest<void>('/api/v1/auth/logout', {
    method: 'POST',
  });
}

export function getUsers(signal?: AbortSignal): Promise<AdminUser[]> {
  return apiRequest<AdminUser[]>('/api/v1/users', { signal });
}

export function createUser(payload: CreateUserPayload): Promise<AdminUser> {
  return apiRequest<AdminUser>('/api/v1/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function patchUser(id: string, payload: PatchUserPayload): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/api/v1/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteUser(id: string): Promise<void> {
  return apiRequest<void>(`/api/v1/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function getBootstrap(
  range: TimeRangeKey = '7d',
  channel: TrafficChannel = 'all',
  signal?: AbortSignal
): Promise<DashboardBootstrap> {
  const params = new URLSearchParams({ range, channel });
  return apiRequest<DashboardBootstrap>(`/api/v1/dashboard/bootstrap?${params.toString()}`, {
    signal,
  });
}

export function getInsights(
  params: {
    range: TimeRangeKey;
    channel: TrafficChannel;
    search?: string;
    sort?: 'clicks' | 'growth' | 'duration';
  },
  signal?: AbortSignal
): Promise<InsightsResponse> {
  const qs = new URLSearchParams({
    range: params.range,
    channel: params.channel,
    sort: params.sort ?? 'clicks',
  });
  if (params.search?.trim()) {
    qs.set('search', params.search.trim());
  }
  return apiRequest<InsightsResponse>(`/api/v1/insights?${qs.toString()}`, { signal });
}

export function getInsightsExportUrl(
  range: TimeRangeKey,
  channel: TrafficChannel,
  search?: string,
  sort?: 'clicks' | 'growth' | 'duration'
): string {
  const qs = new URLSearchParams({
    range,
    channel,
    sort: sort ?? 'clicks',
  });
  if (search?.trim()) {
    qs.set('search', search.trim());
  }
  return `${API_BASE}/api/v1/insights/export?${qs.toString()}`;
}

export function publishPrices(
  prices: GoldKaratPrice[],
  note: string
): Promise<{ goldPrices: GoldKaratPrice[]; priceHistory: PriceHistoryEntry[] }> {
  return apiRequest<{ goldPrices: GoldKaratPrice[]; priceHistory: PriceHistoryEntry[] }>(
    '/api/v1/prices/publish',
    {
      method: 'PUT',
      body: JSON.stringify({ prices, note }),
    }
  );
}

export function revertPriceHistory(
  historyId: string
): Promise<{ goldPrices: GoldKaratPrice[]; priceHistory: PriceHistoryEntry[] }> {
  return apiRequest<{ goldPrices: GoldKaratPrice[]; priceHistory: PriceHistoryEntry[] }>(
    `/api/v1/prices/history/${encodeURIComponent(historyId)}/revert`,
    {
      method: 'POST',
    }
  );
}

export function saveHeroContent(hero: HeroContentConfig): Promise<HeroContentConfig> {
  return apiRequest<HeroContentConfig>('/api/v1/content/hero', {
    method: 'PUT',
    body: JSON.stringify(hero),
  });
}

export interface CreateCatalogProductPayload {
  name: string;
  sku?: string;
  category: CatalogProduct['category'];
  karatId: string;
  weightGrams: number;
  makingFee: number;
  stockStatus: CatalogProduct['stockStatus'];
  featured?: boolean;
  image: string;
}

export function createCatalogProduct(
  payload: CreateCatalogProductPayload
): Promise<CatalogProduct> {
  return apiRequest<CatalogProduct>('/api/v1/catalog', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function patchCatalogProduct(
  id: string,
  payload: Partial<
    Pick<
      CatalogProduct,
      'name' | 'category' | 'karatId' | 'weightGrams' | 'makingFee' | 'stockStatus' | 'featured' | 'image'
    >
  >
): Promise<CatalogProduct> {
  return apiRequest<CatalogProduct>(`/api/v1/catalog/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteCatalogProduct(id: string): Promise<void> {
  return apiRequest<void>(`/api/v1/catalog/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function patchMenu(
  id: string,
  payload: Partial<Pick<MenuClickItem, 'label' | 'visibleOnWeb'>>
): Promise<MenuClickItem> {
  return apiRequest<MenuClickItem>(`/api/v1/menus/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function reorderMenus(menuIds: string[]): Promise<MenuClickItem[]> {
  return apiRequest<MenuClickItem[]>('/api/v1/menus/reorder', {
    method: 'PUT',
    body: JSON.stringify({ menuIds }),
  });
}

export function saveSiteSettings(site: SiteSettings): Promise<SiteSettings> {
  return apiRequest<SiteSettings>('/api/v1/content/site', {
    method: 'PUT',
    body: JSON.stringify(site),
  });
}

export function createBranch(payload: CreateBranchPayload): Promise<Branch> {
  return apiRequest<Branch>('/api/v1/branches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function patchBranch(id: string, payload: PatchBranchPayload): Promise<Branch> {
  return apiRequest<Branch>(`/api/v1/branches/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteBranch(id: string): Promise<void> {
  return apiRequest<void>(`/api/v1/branches/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createTestimonial(payload: CreateTestimonialPayload): Promise<Testimonial> {
  return apiRequest<Testimonial>('/api/v1/testimonials', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function patchTestimonial(
  id: string,
  payload: PatchTestimonialPayload
): Promise<Testimonial> {
  return apiRequest<Testimonial>(`/api/v1/testimonials/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTestimonial(id: string): Promise<void> {
  return apiRequest<void>(`/api/v1/testimonials/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function patchInquiry(
  id: string,
  payload: PatchInquiryPayload
): Promise<ContactInquiry> {
  return apiRequest<ContactInquiry>(`/api/v1/inquiries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteInquiry(id: string): Promise<void> {
  return apiRequest<void>(`/api/v1/inquiries/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function trackMenuClick(
  menuId: string,
  menuLabel: string,
  source: LiveEventLog['source'] = 'Pratinjau Live'
): Promise<LiveEventLog> {
  return apiRequest<LiveEventLog>('/api/v1/events/menu-click', {
    method: 'POST',
    body: JSON.stringify({ menuId, menuLabel, source }),
  });
}

export function trackProductClick(productId: string): Promise<CatalogProduct> {
  return apiRequest<CatalogProduct>('/api/v1/events/product-click', {
    method: 'POST',
    body: JSON.stringify({ productId }),
  });
}

export function resetSeed(): Promise<DashboardBootstrap> {
  return apiRequest<DashboardBootstrap>('/api/v1/admin/reset-seed', {
    method: 'POST',
  });
}
