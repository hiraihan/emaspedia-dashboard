/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  BarChart3,
  Coins,
  ExternalLink,
  FileEdit,
  Inbox,
  LogOut,
  MapPin,
  Menu,
  MessageSquareQuote,
  RefreshCw,
  RotateCcw,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminUser,
  Branch,
  ContactInquiry,
  CreateBranchPayload,
  CreateTestimonialPayload,
  CreateUserPayload,
  DashboardSection,
  GoldKaratPrice,
  HeroContentConfig,
  InsightsResponse,
  LiveEventLog,
  MenuClickItem,
  PatchBranchPayload,
  PatchInquiryPayload,
  PatchTestimonialPayload,
  PatchUserPayload,
  PriceHistoryEntry,
  SiteSettings,
  Testimonial,
} from './types/dashboard';
import {
  ApiError,
  createBranch,
  createTestimonial,
  createUser,
  deleteBranch,
  deleteInquiry,
  deleteTestimonial,
  deleteUser,
  getBootstrap,
  getInquiries,
  getMe,
  getUsers,
  logout,
  patchBranch,
  patchInquiry,
  patchMenu,
  patchTestimonial,
  patchUser,
  publishPrices,
  reorderMenus,
  resetSeed,
  revertPriceHistory,
  saveHeroContent,
  saveSiteSettings,
  trackMenuClick,
} from './services/api';
import { formatIDR } from './utils/format';
import { publicAssetUrl } from './utils/assets';
import { useTheme } from './hooks/useTheme';
import { ThemeToggle } from './components/ThemeToggle';
import { SplashScreen } from './components/SplashScreen';
import { LoginView } from './components/LoginView';
import { WebInsightsView } from './components/WebInsightsView';
import { GoldPriceManagerView } from './components/GoldPriceManagerView';
import { ContentManagerView } from './components/ContentManagerView';
import { BranchManagerView } from './components/BranchManagerView';
import { TestimonialManagerView } from './components/TestimonialManagerView';
import { InquiriesManagerView } from './components/InquiriesManagerView';
import { LiveStorefrontPreview } from './components/LiveStorefrontPreview';
import { UserManagerView } from './components/UserManagerView';

type AuthState = 'splash' | 'unauthenticated' | 'authenticated';

interface NavItem {
  id: DashboardSection;
  label: string;
  breadcrumb: string;
  icon: typeof BarChart3;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Analitik & Harga',
    items: [
      {
        id: 'insights',
        label: 'Insight Website',
        breadcrumb: 'Insight Website',
        icon: BarChart3,
      },
      {
        id: 'prices',
        label: 'Harga Emas & Kalkulator',
        breadcrumb: 'Harga Emas & Kalkulator',
        icon: Coins,
      },
    ],
  },
  {
    title: 'Kelola Website',
    items: [
      {
        id: 'content',
        label: 'Beranda & Navigasi',
        breadcrumb: 'Beranda, Navigasi & Profil',
        icon: FileEdit,
      },
      {
        id: 'branches',
        label: 'Lokasi Cabang',
        breadcrumb: 'Lokasi Cabang',
        icon: MapPin,
      },
      {
        id: 'testimonials',
        label: 'Testimoni',
        breadcrumb: 'Testimoni Pelanggan',
        icon: MessageSquareQuote,
      },
      {
        id: 'inquiries',
        label: 'Pesan Masuk',
        breadcrumb: 'Pesan Masuk Website',
        icon: Inbox,
      },
    ],
  },
  {
    title: 'Sistem',
    items: [
      {
        id: 'preview',
        label: 'Pratinjau Website',
        breadcrumb: 'Pratinjau Website Emaspedia',
        icon: ExternalLink,
      },
      {
        id: 'users',
        label: 'Kelola User',
        breadcrumb: 'Kelola User Admin',
        icon: Users,
      },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const { theme, isDark, toggleTheme } = useTheme();
  const [authState, setAuthState] = useState<AuthState>('splash');
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<DashboardSection>('insights');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [goldPrices, setGoldPrices] = useState<GoldKaratPrice[]>([]);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryEntry[]>([]);
  const [heroContent, setHeroContent] = useState<HeroContentConfig | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [menuClicks, setMenuClicks] = useState<MenuClickItem[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [contactInquiries, setContactInquiries] = useState<ContactInquiry[]>([]);
  const [initialInsights, setInitialInsights] = useState<InsightsResponse | null>(null);
  const [liveEvents, setLiveEvents] = useState<LiveEventLog[]>([]);
  const [insightsVersion, setInsightsVersion] = useState(0);
  const [previewSyncVersion, setPreviewSyncVersion] = useState(0);

  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoadingInquiries, setIsLoadingInquiries] = useState(false);
  const lastInquiriesFetchRef = useRef(0);

  const handleSessionExpired = useCallback((err: unknown): boolean => {
    if (err instanceof ApiError && err.status === 401) {
      setCurrentUser(null);
      setAuthNotice('Sesi Anda telah berakhir, silakan masuk kembali.');
      setAuthState('unauthenticated');
      return true;
    }
    return false;
  }, []);

  const applyBootstrap = useCallback((data: Awaited<ReturnType<typeof getBootstrap>>) => {
    setGoldPrices(data.goldPrices);
    setPriceHistory(data.priceHistory);
    setHeroContent(data.heroContent);
    setSiteSettings(data.siteSettings);
    setMenuClicks(data.menus);
    setBranches(data.branches);
    setTestimonials(data.testimonials);
    setContactInquiries(data.contactInquiries);
    setInitialInsights(data.insights);
    setLiveEvents(data.liveEvents);
    setInsightsVersion((v) => v + 1);
  }, []);

  const loadDashboard = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const data = await getBootstrap('7d', 'all', signal);
        applyBootstrap(data);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        if (handleSessionExpired(err)) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data dashboard dari server.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [applyBootstrap, handleSessionExpired]
  );

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoadingUsers(true);
      try {
        const list = await getUsers(signal);
        setAdminUsers(list);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        if (handleSessionExpired(err)) return;
        setActionError(
          err instanceof Error ? err.message : 'Gagal memuat daftar akun admin.'
        );
      } finally {
        setIsLoadingUsers(false);
      }
    },
    [handleSessionExpired]
  );

  const loadInquiries = useCallback(
    async (options?: { signal?: AbortSignal; silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (!silent) {
        setIsLoadingInquiries(true);
      }
      try {
        const list = await getInquiries(options?.signal);
        setContactInquiries(list);
        lastInquiriesFetchRef.current = Date.now();
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        if (handleSessionExpired(err)) return;
        if (!silent) {
          setActionError(
            err instanceof Error ? err.message : 'Gagal memuat pesan masuk website.'
          );
        }
      } finally {
        if (!silent) {
          setIsLoadingInquiries(false);
        }
      }
    },
    [handleSessionExpired]
  );

  // Initial session check during splash screen
  useEffect(() => {
    const controller = new AbortController();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minSplashMs = reducedMotion ? 150 : 950;
    const minDelay = new Promise<void>((resolve) => {
      window.setTimeout(resolve, minSplashMs);
    });

    (async () => {
      try {
        const [me] = await Promise.all([getMe(controller.signal), minDelay]);
        if (controller.signal.aborted) return;
        setCurrentUser(me.user);
        setAuthNotice(null);
        setAuthState('authenticated');
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        await minDelay;
        if (controller.signal.aborted) return;
        setCurrentUser(null);
        setAuthState('unauthenticated');
      }
    })();

    return () => controller.abort();
  }, []);

  // Hydrate dashboard data once authenticated
  useEffect(() => {
    if (authState !== 'authenticated') return;
    const controller = new AbortController();
    void loadDashboard(controller.signal);
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [authState, loadDashboard, loadUsers]);

  // Refresh users when entering the users tab
  useEffect(() => {
    if (authState === 'authenticated' && activeSection === 'users') {
      const controller = new AbortController();
      void loadUsers(controller.signal);
      return () => controller.abort();
    }
  }, [authState, activeSection, loadUsers]);

  // Refresh inquiries when opening the inquiries tab
  useEffect(() => {
    if (authState === 'authenticated' && activeSection === 'inquiries') {
      const controller = new AbortController();
      void loadInquiries({ signal: controller.signal });
      return () => controller.abort();
    }
  }, [authState, activeSection, loadInquiries]);

  // Keep unread inquiry badge and inbox fresh on window focus, tab switch, and periodic polling
  useEffect(() => {
    if (authState !== 'authenticated') return;

    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastInquiriesFetchRef.current >= 1_000) {
        void loadInquiries({ silent: true });
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadInquiries({ silent: true });
      }
    }, 30_000);

    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.clearInterval(intervalId);
    };
  }, [authState, loadInquiries]);

  const handleLoginSuccess = (user: AdminUser) => {
    setCurrentUser(user);
    setAuthNotice(null);
    setActionError(null);
    setActiveSection('insights');
    setAuthState('authenticated');
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // Clear local session state regardless of network failure
    } finally {
      setIsLoggingOut(false);
      setShowLogoutModal(false);
    }
    setCurrentUser(null);
    setAdminUsers([]);
    setAuthNotice(null);
    setActionError(null);
    setMobileNavOpen(false);
    setAuthState('unauthenticated');
  };

  const handlePublishPrices = async (updatedPrices: GoldKaratPrice[], note: string) => {
    setActionError(null);
    try {
      const res = await publishPrices(updatedPrices, note);
      setGoldPrices(res.goldPrices);
      setPriceHistory(res.priceHistory);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal mempublikasikan harga.';
      setActionError(msg);
      throw err;
    }
  };

  const handleRevertHistory = async (entry: PriceHistoryEntry) => {
    setActionError(null);
    try {
      const res = await revertPriceHistory(entry.id);
      setGoldPrices(res.goldPrices);
      setPriceHistory(res.priceHistory);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal memulihkan harga.';
      setActionError(msg);
      throw err;
    }
  };

  const handleSaveHero = async (nextHero: HeroContentConfig) => {
    setActionError(null);
    try {
      const saved = await saveHeroContent(nextHero);
      setHeroContent(saved);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan konten banner.';
      setActionError(msg);
      throw err;
    }
  };

  const handleSaveSite = async (nextSite: SiteSettings) => {
    setActionError(null);
    try {
      const saved = await saveSiteSettings(nextSite);
      setSiteSettings(saved);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan profil website.';
      setActionError(msg);
      throw err;
    }
  };

  const handlePatchMenu = async (
    id: string,
    payload: Partial<Pick<MenuClickItem, 'label' | 'visibleOnWeb'>>
  ) => {
    setActionError(null);
    try {
      const updated = await patchMenu(id, payload);
      setMenuClicks((prev) => prev.map((m) => (m.id === id ? updated : m)));
      setInsightsVersion((v) => v + 1);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui menu.';
      setActionError(msg);
      throw err;
    }
  };

  const handleReorderMenus = async (menuIds: string[]) => {
    setActionError(null);
    try {
      const updated = await reorderMenus(menuIds);
      setMenuClicks(updated);
      setInsightsVersion((v) => v + 1);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal mengurutkan menu.';
      setActionError(msg);
      throw err;
    }
  };

  const handleCreateBranch = async (payload: CreateBranchPayload) => {
    setActionError(null);
    try {
      const created = await createBranch(payload);
      setBranches((prev) => [...prev, created]);
      setPreviewSyncVersion((v) => v + 1);
      return created;
    } catch (err) {
      if (handleSessionExpired(err)) throw err;
      const msg = err instanceof Error ? err.message : 'Gagal menambah cabang.';
      setActionError(msg);
      throw err;
    }
  };

  const handlePatchBranch = async (id: string, payload: PatchBranchPayload) => {
    setActionError(null);
    try {
      const updated = await patchBranch(id, payload);
      setBranches((prev) => prev.map((b) => (b.id === id ? updated : b)));
      setPreviewSyncVersion((v) => v + 1);
      return updated;
    } catch (err) {
      if (handleSessionExpired(err)) throw err;
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui cabang.';
      setActionError(msg);
      throw err;
    }
  };

  const handleDeleteBranch = async (id: string) => {
    setActionError(null);
    try {
      await deleteBranch(id);
      setBranches((prev) => prev.filter((b) => b.id !== id));
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal menghapus cabang.';
      setActionError(msg);
      throw err;
    }
  };

  const handleCreateTestimonial = async (payload: CreateTestimonialPayload) => {
    setActionError(null);
    try {
      const created = await createTestimonial(payload);
      setTestimonials((prev) => [...prev, created]);
      setPreviewSyncVersion((v) => v + 1);
      return created;
    } catch (err) {
      if (handleSessionExpired(err)) throw err;
      const msg = err instanceof Error ? err.message : 'Gagal menambah testimoni.';
      setActionError(msg);
      throw err;
    }
  };

  const handlePatchTestimonial = async (id: string, payload: PatchTestimonialPayload) => {
    setActionError(null);
    try {
      const updated = await patchTestimonial(id, payload);
      setTestimonials((prev) => prev.map((t) => (t.id === id ? updated : t)));
      setPreviewSyncVersion((v) => v + 1);
      return updated;
    } catch (err) {
      if (handleSessionExpired(err)) throw err;
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui testimoni.';
      setActionError(msg);
      throw err;
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    setActionError(null);
    try {
      await deleteTestimonial(id);
      setTestimonials((prev) => prev.filter((t) => t.id !== id));
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal menghapus testimoni.';
      setActionError(msg);
      throw err;
    }
  };

  const handlePatchInquiry = async (id: string, payload: PatchInquiryPayload) => {
    setActionError(null);
    try {
      const updated = await patchInquiry(id, payload);
      setContactInquiries((prev) => prev.map((q) => (q.id === id ? updated : q)));
      return updated;
    } catch (err) {
      if (handleSessionExpired(err)) throw err;
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui pesan.';
      setActionError(msg);
      throw err;
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    setActionError(null);
    try {
      await deleteInquiry(id);
      setContactInquiries((prev) => prev.filter((q) => q.id !== id));
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal menghapus pesan.';
      setActionError(msg);
      throw err;
    }
  };

  const handleTrackMenuClick = async (menuId: string, menuLabel: string) => {
    try {
      const ev = await trackMenuClick(menuId, menuLabel, 'Pratinjau Live');
      setLiveEvents((prev) => [ev, ...prev.slice(0, 29)]);
      setInsightsVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      setActionError(err instanceof Error ? err.message : 'Gagal mencatat klik menu.');
    }
  };

  const handleCreateAdminUser = async (payload: CreateUserPayload) => {
    setActionError(null);
    try {
      const created = await createUser(payload);
      setAdminUsers((prev) => [...prev, created]);
      return created;
    } catch (err) {
      if (handleSessionExpired(err)) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : 'Gagal membuat akun admin.';
      setActionError(msg);
      throw err;
    }
  };

  const handlePatchAdminUser = async (id: string, payload: PatchUserPayload) => {
    setActionError(null);
    try {
      const updated = await patchUser(id, payload);
      setAdminUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
      if (currentUser && currentUser.id === id) {
        setCurrentUser(updated);
      }
      return updated;
    } catch (err) {
      if (handleSessionExpired(err)) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui akun admin.';
      setActionError(msg);
      throw err;
    }
  };

  const handleDeleteAdminUser = async (id: string) => {
    setActionError(null);
    try {
      await deleteUser(id);
      setAdminUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal menghapus akun admin.';
      setActionError(msg);
      throw err;
    }
  };

  const handleResetDemo = async () => {
    setActionError(null);
    setIsResetting(true);
    try {
      const fresh = await resetSeed();
      applyBootstrap(fresh);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      setActionError(err instanceof Error ? err.message : 'Gagal mengatur ulang data awal.');
    } finally {
      setIsResetting(false);
    }
  };

  const currentNav = ALL_NAV_ITEMS.find((item) => item.id === activeSection) ?? ALL_NAV_ITEMS[0];
  const base24K = goldPrices.find((p) => p.id === 'lm-antam-2026') ?? goldPrices[0];
  const unreadInquiriesCount = contactInquiries.filter((q) => q.status === 'baru').length;

  const selectSection = (section: DashboardSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  return (
    <AnimatePresence mode="wait">
      {authState === 'splash' ? (
        <SplashScreen key="splash" />
      ) : authState === 'unauthenticated' ? (
        <LoginView
          key="login"
          notice={authNotice}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSuccess={handleLoginSuccess}
        />
      ) : (
        <div
          key="dashboard"
          className="min-h-screen flex bg-[#FAFAF9] dark:bg-[#0E0D0B] dark-gold-glow text-zinc-900 dark:text-[#F6F2EA]"
        >
          {/* Mobile Sidebar Backdrop */}
          {mobileNavOpen && (
            <div
              className="fixed inset-0 z-40 bg-zinc-950/40 dark:bg-black/70 lg:hidden"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
          )}

          {/* Left Sidebar Navigation (256px) */}
          <aside
            className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white dark:bg-[#13110E] border-r border-zinc-200 dark:border-[#2A241B] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
              mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Brand Wordmark + Emblem */}
              <div className="h-16 px-5 shrink-0 flex items-center justify-between border-b border-zinc-200 dark:border-[#2A241B]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={publicAssetUrl('/brand/logo-only.png')}
                    alt="Logo Emaspedia"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <span className="font-serif text-xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA] whitespace-nowrap">
                    Emaspedia
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="lg:hidden p-1 text-zinc-500 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]"
                  aria-label="Tutup navigasi"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pb-4">
              {/* Main Navigation */}
              <nav className="p-4 space-y-5" aria-label="Menu utama dashboard">
                {NAV_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 dark:text-[#787063]">
                      {group.title}
                    </p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectSection(item.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap border ${
                            isActive
                              ? 'bg-[#FBF8F1] text-[#785315] border-[#E6D2A8]/60 dark:bg-[#D4AF6A]/12 dark:text-[#E8CA82] dark:border-[#D4AF6A]/30'
                              : 'border-transparent text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA] hover:bg-zinc-50 dark:hover:bg-[#1D1A15]'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? 'text-[#966A1E] dark:text-[#E5C478]'
                                  : 'text-zinc-400 dark:text-[#787063]'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.id === 'inquiries' && unreadInquiriesCount > 0 && (
                            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[10px] font-mono font-semibold rounded-full bg-[#966A1E] text-white dark:bg-[#D4AF6A] dark:text-[#14110B]">
                              {unreadInquiriesCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>

              {/* Compact Reference Price Summary */}
              <div className="mx-4 mt-2 p-3 rounded-xl border border-zinc-200/80 dark:border-[#D4AF6A]/25 bg-zinc-50/70 dark:bg-[#1A1712]">
                <p className="text-xs text-zinc-500 dark:text-[#A89F91]">
                  Acuan 24K · {base24K?.karat ?? 'Antam 2026'}
                </p>
                <p className="mt-1 text-base font-semibold font-mono tabular-nums text-zinc-900 dark:text-[#E5C478]">
                  {base24K ? formatIDR(base24K.sellPrice) : '-'}
                  <span className="text-xs font-sans font-normal text-zinc-500 dark:text-[#8E8475]"> /gr</span>
                </p>
                <p className="mt-0.5 text-[11px] font-mono text-zinc-600 dark:text-[#C5BDB0]">
                  Buyback {base24K ? formatIDR(base24K.buybackPrice) : '-'}
                </p>
                <p className="mt-0.5 text-[10px] font-mono text-zinc-400 dark:text-[#787063]">
                  Diperbarui {base24K?.updatedAt ?? '-'}
                </p>
              </div>
              </div>
            </div>

            {/* Footer Account, Logout & Reset Action */}
            <div className="p-4 border-t border-zinc-200 dark:border-[#2A241B] space-y-2.5">
              <div className="px-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-[#F6F2EA] truncate">
                    {currentUser?.name ?? 'Administrator'}
                  </p>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium bg-[#FBF8F1] dark:bg-[#252015] text-[#785315] dark:text-[#E5C478] border border-[#E6D2A8] dark:border-[#D4AF6A]/35 rounded shrink-0">
                    <Shield className="w-2.5 h-2.5" />
                    Admin
                  </span>
                </div>
                <p className="text-[11px] font-mono text-zinc-500 dark:text-[#8E8475] truncate mt-0.5">
                  {currentUser?.email ?? '-'}
                </p>
              </div>

              <button
                type="button"
                disabled={isResetting || isLoading}
                onClick={() => void handleResetDemo()}
                className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium text-zinc-600 dark:text-[#C5BDB0] hover:text-zinc-900 dark:hover:text-[#F6F2EA] bg-zinc-50 dark:bg-[#1D1A15] hover:bg-zinc-100 dark:hover:bg-[#262119] border border-zinc-200 dark:border-[#2E271D] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
                {isResetting ? 'Mengatur Ulang...' : 'Atur Ulang Data Awal'}
              </button>

              <button
                type="button"
                onClick={() => setShowLogoutModal(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium text-red-700 dark:text-red-300 hover:text-red-800 dark:hover:text-red-200 bg-red-50/70 dark:bg-red-950/35 hover:bg-red-50 dark:hover:bg-red-950/55 border border-red-200/80 dark:border-red-500/30 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Sesi
              </button>
            </div>
          </aside>

          {/* Main Content Column */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Top Bar Contract: Breadcrumb on Left, Theme Toggle + Primary Action on Right */}
            <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#13110E]/90 backdrop-blur-xs border-b border-zinc-200 dark:border-[#2A241B] px-6 lg:px-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  className="lg:hidden p-1.5 -ml-1.5 text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA] rounded-md"
                  aria-label="Buka menu navigasi"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2 text-sm truncate">
                  <span className="text-zinc-500 dark:text-[#8E8475] hidden sm:inline">Emaspedia</span>
                  <span className="text-zinc-300 dark:text-[#3B3327] hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-[#F6F2EA] truncate">
                    {currentNav.breadcrumb}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <ThemeToggle theme={theme} onToggle={toggleTheme} />
                {activeSection === 'prices' ? (
                  <button
                    type="button"
                    onClick={() => setActiveSection('preview')}
                    className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold dark:hover:from-[#EED394] dark:hover:to-[#C8983E] dark:shadow-[0_2px_12px_rgba(212,175,106,0.2)]"
                  >
                    Pratinjau Harga di Web
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveSection('prices')}
                    className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold dark:hover:from-[#EED394] dark:hover:to-[#C8983E] dark:shadow-[0_2px_12px_rgba(212,175,106,0.2)]"
                  >
                    Kelola Harga Emas
                  </button>
                )}
              </div>
            </header>

            {/* Workspace Viewport */}
            <main className="flex-1 p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
              {actionError && (
                <div
                  role="alert"
                  className="mb-6 flex items-center justify-between gap-3 px-4 py-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/35 rounded-lg text-sm text-red-800 dark:text-red-300"
                >
                  <span className="inline-flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {actionError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    className="text-red-500 dark:text-red-300 hover:text-red-800 dark:hover:text-red-200"
                    aria-label="Tutup pesan galat"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {activeSection === 'users' ? (
                <UserManagerView
                  users={adminUsers}
                  currentUserId={currentUser?.id ?? ''}
                  isLoading={isLoadingUsers}
                  onCreateUser={handleCreateAdminUser}
                  onPatchUser={handlePatchAdminUser}
                  onDeleteUser={handleDeleteAdminUser}
                />
              ) : isLoading ? (
                <div
                  className="space-y-6 animate-pulse"
                  aria-busy="true"
                  aria-label="Memuat dashboard"
                >
                  <div className="h-12 w-72 bg-zinc-200/70 dark:bg-[#231F18] rounded-lg" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-28 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl" />
                    ))}
                  </div>
                  <div className="h-80 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl" />
                </div>
              ) : loadError || !initialInsights || !heroContent || !siteSettings ? (
                <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl p-8 text-center space-y-4">
                  <AlertCircle className="w-8 h-8 text-red-500 dark:text-red-400 mx-auto" />
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                      Tidak dapat terhubung ke API Dashboard
                    </h2>
                    <p className="text-sm text-zinc-600 dark:text-[#A89F91] mt-1">
                      {loadError ?? 'Pastikan server backend sedang berjalan.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadDashboard()}
                    className="inline-flex items-center gap-2 h-9 px-4 text-xs font-medium rounded-lg text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Coba Lagi
                  </button>
                </div>
              ) : (
                <>
                  {activeSection === 'insights' && (
                    <WebInsightsView
                      initialInsights={initialInsights}
                      liveEvents={liveEvents}
                      refreshKey={insightsVersion}
                      isDark={isDark}
                      onOpenPreview={() => setActiveSection('preview')}
                    />
                  )}

                  {activeSection === 'prices' && (
                    <GoldPriceManagerView
                      publishedPrices={goldPrices}
                      priceHistory={priceHistory}
                      onPublishPrices={handlePublishPrices}
                      onRevertHistory={handleRevertHistory}
                    />
                  )}

                  {activeSection === 'content' && (
                    <ContentManagerView
                      heroContent={heroContent}
                      siteSettings={siteSettings}
                      menuClicks={menuClicks}
                      onSaveHero={handleSaveHero}
                      onSaveSite={handleSaveSite}
                      onPatchMenu={handlePatchMenu}
                      onReorderMenus={handleReorderMenus}
                      onOpenPreview={() => setActiveSection('preview')}
                    />
                  )}

                  {activeSection === 'branches' && (
                    <BranchManagerView
                      branches={branches}
                      onCreateBranch={handleCreateBranch}
                      onPatchBranch={handlePatchBranch}
                      onDeleteBranch={handleDeleteBranch}
                      onOpenPreview={() => setActiveSection('preview')}
                    />
                  )}

                  {activeSection === 'testimonials' && (
                    <TestimonialManagerView
                      testimonials={testimonials}
                      branches={branches}
                      onCreateTestimonial={handleCreateTestimonial}
                      onPatchTestimonial={handlePatchTestimonial}
                      onDeleteTestimonial={handleDeleteTestimonial}
                      onOpenPreview={() => setActiveSection('preview')}
                    />
                  )}

                  {activeSection === 'inquiries' && (
                    <InquiriesManagerView
                      inquiries={contactInquiries}
                      isRefreshing={isLoadingInquiries}
                      onRefresh={() => void loadInquiries()}
                      onPatchInquiry={handlePatchInquiry}
                      onDeleteInquiry={handleDeleteInquiry}
                    />
                  )}

                  {activeSection === 'preview' && (
                    <LiveStorefrontPreview
                      heroContent={heroContent}
                      siteSettings={siteSettings}
                      goldPrices={goldPrices}
                      menuClicks={menuClicks}
                      branches={branches}
                      testimonials={testimonials}
                      syncVersion={previewSyncVersion}
                      onTrackMenuClick={(menuId, menuLabel) =>
                        void handleTrackMenuClick(menuId, menuLabel)
                      }
                      onGoToInsights={() => setActiveSection('insights')}
                    />
                  )}
                </>
              )}
            </main>
          </div>

          {/* Logout Confirmation Modal */}
          {showLogoutModal && (
            <div
              className="fixed inset-0 z-50 bg-zinc-950/40 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="logout-confirm-title"
              onClick={() => {
                if (!isLoggingOut) setShowLogoutModal(false);
              }}
            >
              <div
                className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2C251B] rounded-xl w-full max-w-sm shadow-xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-6 py-4 border-b border-zinc-200 dark:border-[#241F17] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200/80 dark:border-red-500/35 text-red-700 dark:text-red-300 flex items-center justify-center shrink-0">
                      <LogOut className="w-4 h-4" />
                    </div>
                    <h3 id="logout-confirm-title" className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                      Keluar dari Sesi Admin?
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => setShowLogoutModal(false)}
                    className="text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#F6F2EA] disabled:opacity-40"
                    aria-label="Tutup konfirmasi keluar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 space-y-2">
                  <p className="text-sm text-zinc-600 dark:text-[#A89F91] leading-relaxed">
                    Anda akan keluar dari akun{' '}
                    <span className="font-mono text-xs font-medium text-zinc-900 dark:text-[#E5C478]">
                      {currentUser?.email ?? '-'}
                    </span>
                    . Perubahan yang belum dipublikasikan tidak akan tersimpan.
                  </p>
                </div>

                <div className="px-6 py-4 bg-zinc-50 dark:bg-[#13110E] border-t border-zinc-200 dark:border-[#241F17] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => setShowLogoutModal(false)}
                    className="h-9 px-4 text-xs font-medium text-zinc-700 dark:text-[#C5BDB0] bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg hover:bg-zinc-50 dark:hover:bg-[#262119] disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => void handleLogout()}
                    className="h-9 px-4 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                  >
                    {isLoggingOut ? 'Keluar...' : 'Ya, Keluar'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
