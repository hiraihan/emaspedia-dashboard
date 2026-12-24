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
  MediaPreset,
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
  reorderBranches,
  reorderMenus,
  reorderTestimonials,
  resetSeed,
  revertPriceHistory,
  saveHeroContent,
  saveSiteCustomization,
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
  const { theme, isDark, setTheme } = useTheme();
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
  const [siteCustomization, setSiteCustomization] = useState<unknown>({});
  const [mediaPresets, setMediaPresets] = useState<MediaPreset[]>([]);
  const [hasUnsavedContentChanges, setHasUnsavedContentChanges] = useState(false);
  const [pendingSection, setPendingSection] = useState<DashboardSection | null>(null);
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
    setSiteCustomization(data.siteCustomization ?? {});
    setMediaPresets(data.mediaPresets ?? []);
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

  const handleSaveCustomization = async (nextCustomization: Record<string, unknown>) => {
    setActionError(null);
    try {
      const saved = await saveSiteCustomization(nextCustomization);
      setSiteCustomization(saved);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan kustomisasi website.';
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

  const handleReorderBranches = async (branchIds: string[]) => {
    setActionError(null);
    const previous = branches;
    const byId = new Map(previous.map((b) => [b.id, b]));
    const optimistic = branchIds
      .map((id, idx) => {
        const item = byId.get(id);
        return item ? { ...item, sortOrder: idx } : null;
      })
      .filter((item): item is Branch => item !== null);
    if (optimistic.length === previous.length) {
      setBranches(optimistic);
    }
    try {
      const updated = await reorderBranches(branchIds);
      setBranches(updated);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      setBranches(previous);
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal mengurutkan cabang.';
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

  const handleReorderTestimonials = async (testimonialIds: string[]) => {
    setActionError(null);
    const previous = testimonials;
    const byId = new Map(previous.map((t) => [t.id, t]));
    const optimistic = testimonialIds
      .map((id, idx) => {
        const item = byId.get(id);
        return item ? { ...item, sortOrder: idx } : null;
      })
      .filter((item): item is Testimonial => item !== null);
    if (optimistic.length === previous.length) {
      setTestimonials(optimistic);
    }
    try {
      const updated = await reorderTestimonials(testimonialIds);
      setTestimonials(updated);
      setPreviewSyncVersion((v) => v + 1);
    } catch (err) {
      setTestimonials(previous);
      if (handleSessionExpired(err)) return;
      const msg = err instanceof Error ? err.message : 'Gagal mengurutkan testimoni.';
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
      setHasUnsavedContentChanges(false);
      setPreviewSyncVersion((v) => v + 1);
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
    if (activeSection === 'content' && section !== 'content' && hasUnsavedContentChanges) {
      setPendingSection(section);
      setMobileNavOpen(false);
      return;
    }
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  const confirmLeaveSection = () => {
    if (!pendingSection) return;
    setHasUnsavedContentChanges(false);
    setActiveSection(pendingSection);
    setPendingSection(null);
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
          onSelectTheme={setTheme}
          onSuccess={handleLoginSuccess}
        />
      ) : (
        <div
          key="dashboard"
          className="min-h-screen flex bg-canvas theme-glow text-fg"
        >
          {/* Mobile Sidebar Backdrop */}
          {mobileNavOpen && (
            <div
              className="fixed inset-0 z-40 bg-backdrop lg:hidden"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
          )}

          {/* Left Sidebar Navigation (256px) */}
          <aside
            className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-sidebar text-sidebar-fg border-r border-sidebar-border flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
              mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Brand Wordmark + Emblem */}
              <div className="h-16 px-5 shrink-0 flex items-center justify-between border-b border-sidebar-border">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={publicAssetUrl('/brand/logo-only.png')}
                    alt="Logo Emaspedia"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block font-serif text-lg font-semibold leading-tight tracking-tight text-sidebar-fg whitespace-nowrap">
                      Emaspedia
                    </span>
                    <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-sidebar-accent leading-tight">
                      Admin Suite
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="lg:hidden p-1 text-sidebar-muted hover:text-sidebar-fg transition-colors"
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
                    <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-faint">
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
                              ? 'bg-sidebar-active-bg text-sidebar-active-fg border-sidebar-active-border font-semibold'
                              : 'border-transparent text-sidebar-muted hover:text-sidebar-fg hover:bg-sidebar-hover'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-sidebar-active-fg' : 'text-sidebar-faint'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.id === 'inquiries' && unreadInquiriesCount > 0 && (
                            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[10px] font-mono font-semibold rounded-full bg-accent-solid text-accent-solid-fg ring-1 ring-sidebar-active-border">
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
              <div className="mx-4 mt-2 p-3 rounded-xl border border-sidebar-card-border bg-sidebar-card-bg">
                <p className="text-xs text-sidebar-muted">
                  Acuan 24K · {base24K?.karat ?? 'Antam 2026 - 2027'}
                </p>
                <p className="mt-1 text-base font-semibold font-mono tabular-nums text-sidebar-accent">
                  {base24K ? formatIDR(base24K.sellPrice) : '-'}
                  <span className="text-xs font-sans font-normal text-sidebar-muted"> /gr</span>
                </p>
                <p className="mt-0.5 text-[11px] font-mono text-sidebar-fg">
                  Buyback {base24K ? formatIDR(base24K.buybackPrice) : '-'}
                </p>
                <p className="mt-0.5 text-[10px] font-mono text-sidebar-faint">
                  Diperbarui {base24K?.updatedAt ?? '-'}
                </p>
              </div>
              </div>
            </div>

            {/* Footer Account, Logout & Reset Action */}
            <div className="p-4 border-t border-sidebar-border space-y-2.5">
              <div className="px-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-sidebar-fg truncate">
                    {currentUser?.name ?? 'Administrator'}
                  </p>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium bg-sidebar-card-bg text-sidebar-accent border border-sidebar-card-border rounded shrink-0">
                    <Shield className="w-2.5 h-2.5" />
                    Admin
                  </span>
                </div>
                <p className="text-[11px] font-mono text-sidebar-faint truncate mt-0.5">
                  {currentUser?.email ?? '-'}
                </p>
              </div>

              <button
                type="button"
                disabled={isResetting || isLoading}
                onClick={() => void handleResetDemo()}
                className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium text-sidebar-fg bg-sidebar-card-bg hover:bg-sidebar-hover border border-sidebar-card-border rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
                {isResetting ? 'Mengatur Ulang...' : 'Atur Ulang Data Awal'}
              </button>

              <button
                type="button"
                onClick={() => setShowLogoutModal(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium text-danger bg-danger-soft border border-danger-border hover:border-danger rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Sesi
              </button>
            </div>
          </aside>

          {/* Main Content Column */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Top Bar Contract: Breadcrumb on Left, Theme Toggle + Primary Action on Right */}
            <header className="sticky top-0 z-30 bg-topbar/95 backdrop-blur-xs border-b border-topbar-border">
              <div className="h-[3px] w-full topbar-ribbon" aria-hidden="true" />
              <div className="h-[61px] px-6 lg:px-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(true)}
                    className="lg:hidden p-1.5 -ml-1.5 text-fg-muted hover:text-fg rounded-md"
                    aria-label="Buka menu navigasi"
                  >
                    <Menu className="w-5 h-5" />
                  </button>

                  <div className="flex items-center gap-2 text-sm truncate">
                    <span className="text-fg-muted hidden sm:inline">Emaspedia</span>
                    <span className="text-edge-strong hidden sm:inline" aria-hidden="true">
                      /
                    </span>
                    <span className="font-semibold text-fg truncate">
                      {currentNav.breadcrumb}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <ThemeToggle theme={theme} onSelectTheme={setTheme} align="right" />
                  {activeSection === 'prices' ? (
                    <button
                      type="button"
                      onClick={() => selectSection('preview')}
                      className="btn-cta inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0"
                    >
                      Pratinjau Harga di Web
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectSection('prices')}
                      className="btn-cta inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0"
                    >
                      Kelola Harga Emas
                    </button>
                  )}
                </div>
              </div>
            </header>

            {/* Workspace Viewport */}
            <main className="flex-1 p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
              {actionError && (
                <div
                  role="alert"
                  className="mb-6 flex items-center justify-between gap-3 px-4 py-3 bg-danger-soft border border-danger-border rounded-lg text-sm text-danger"
                >
                  <span className="inline-flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {actionError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    className="text-danger/80 hover:text-danger transition-colors"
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
                  <div className="h-12 w-72 bg-edge/70 rounded-lg" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-28 bg-surface border border-edge rounded-xl" />
                    ))}
                  </div>
                  <div className="h-80 bg-surface border border-edge rounded-xl" />
                </div>
              ) : loadError || !initialInsights || !heroContent || !siteSettings ? (
                <div className="bg-surface border border-edge rounded-xl p-8 text-center space-y-4 card-elevated">
                  <AlertCircle className="w-8 h-8 text-danger mx-auto" />
                  <div>
                    <h2 className="text-base font-semibold text-fg">
                      Tidak dapat terhubung ke API Dashboard
                    </h2>
                    <p className="text-sm text-fg-muted mt-1">
                      {loadError ?? 'Pastikan server backend sedang berjalan.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadDashboard()}
                    className="btn-cta inline-flex items-center gap-2 h-9 px-4 text-xs font-semibold rounded-lg transition-all"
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
                      theme={theme}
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
                      siteCustomization={siteCustomization}
                      mediaPresets={mediaPresets}
                      menuClicks={menuClicks}
                      syncVersion={previewSyncVersion}
                      onSaveHero={handleSaveHero}
                      onSaveSite={handleSaveSite}
                      onSaveCustomization={handleSaveCustomization}
                      onPatchMenu={handlePatchMenu}
                      onReorderMenus={handleReorderMenus}
                      onOpenPreview={() => selectSection('preview')}
                      onDirtyChange={setHasUnsavedContentChanges}
                    />
                  )}

                  {activeSection === 'branches' && (
                    <BranchManagerView
                      branches={branches}
                      onCreateBranch={handleCreateBranch}
                      onPatchBranch={handlePatchBranch}
                      onDeleteBranch={handleDeleteBranch}
                      onReorderBranches={handleReorderBranches}
                      onOpenPreview={() => selectSection('preview')}
                    />
                  )}

                  {activeSection === 'testimonials' && (
                    <TestimonialManagerView
                      testimonials={testimonials}
                      branches={branches}
                      onCreateTestimonial={handleCreateTestimonial}
                      onPatchTestimonial={handlePatchTestimonial}
                      onDeleteTestimonial={handleDeleteTestimonial}
                      onReorderTestimonials={handleReorderTestimonials}
                      onOpenPreview={() => selectSection('preview')}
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
                      siteCustomization={siteCustomization}
                      goldPrices={goldPrices}
                      menuClicks={menuClicks}
                      branches={branches}
                      testimonials={testimonials}
                      syncVersion={previewSyncVersion}
                      onTrackMenuClick={(menuId, menuLabel) =>
                        void handleTrackMenuClick(menuId, menuLabel)
                      }
                      onGoToInsights={() => selectSection('insights')}
                    />
                  )}
                </>
              )}
            </main>
          </div>

          {/* Unsaved Changes Navigation Guard Modal */}
          {pendingSection !== null && (
            <div
              className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="unsaved-nav-title"
              aria-describedby="unsaved-nav-desc"
              onClick={() => setPendingSection(null)}
            >
              <div
                className="bg-surface border border-edge rounded-xl w-full max-w-sm card-elevated overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-danger-soft border border-danger-border text-danger flex items-center justify-center shrink-0">
                      <AlertCircle className="w-4 h-4" />
                    </div>
                    <h3 id="unsaved-nav-title" className="text-base font-semibold text-fg">
                      Perubahan Belum Disimpan
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingSection(null)}
                    className="text-fg-faint hover:text-fg"
                    aria-label="Tutup peringatan navigasi"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6">
                  <p id="unsaved-nav-desc" className="text-sm text-fg-muted leading-relaxed">
                    Anda memiliki perubahan yang belum disimpan di Website Studio. Jika berpindah halaman sekarang, perubahan draf akan hilang.
                  </p>
                </div>

                <div className="px-6 py-4 bg-card-header border-t border-edge-subtle flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingSection(null)}
                    className="h-9 px-4 text-xs font-medium text-fg-secondary bg-surface-input border border-edge rounded-lg hover:bg-surface-hover"
                  >
                    Tetap di Studio
                  </button>
                  <button
                    type="button"
                    onClick={confirmLeaveSection}
                    className="h-9 px-4 text-xs font-semibold text-danger bg-danger-soft border border-danger-border hover:border-danger rounded-lg transition-colors"
                  >
                    Tinggalkan
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Logout Confirmation Modal */}
          {showLogoutModal && (
            <div
              className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="logout-confirm-title"
              onClick={() => {
                if (!isLoggingOut) setShowLogoutModal(false);
              }}
            >
              <div
                className="bg-surface border border-edge rounded-xl w-full max-w-sm card-elevated overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-danger-soft border border-danger-border text-danger flex items-center justify-center shrink-0">
                      <LogOut className="w-4 h-4" />
                    </div>
                    <h3 id="logout-confirm-title" className="text-base font-semibold text-fg">
                      Keluar dari Sesi Admin?
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => setShowLogoutModal(false)}
                    className="text-fg-faint hover:text-fg disabled:opacity-40"
                    aria-label="Tutup konfirmasi keluar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 space-y-2">
                  <p className="text-sm text-fg-muted leading-relaxed">
                    Anda akan keluar dari akun{' '}
                    <span className="font-mono text-xs font-medium text-accent-ink">
                      {currentUser?.email ?? '-'}
                    </span>
                    . Perubahan yang belum dipublikasikan tidak akan tersimpan.
                  </p>
                </div>

                <div className="px-6 py-4 bg-card-header border-t border-edge-subtle flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => setShowLogoutModal(false)}
                    className="h-9 px-4 text-xs font-medium text-fg-secondary bg-surface-input border border-edge rounded-lg hover:bg-surface-hover disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => void handleLogout()}
                    className="h-9 px-4 text-xs font-semibold text-danger bg-danger-soft border border-danger-border hover:border-danger rounded-lg transition-colors disabled:opacity-50"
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
