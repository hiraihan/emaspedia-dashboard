import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Globe,
  Layers,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  Moon,
  RefreshCw,
  Smartphone,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import type {
  Branch,
  GoldKaratPrice,
  HeroContentConfig,
  MenuClickItem,
  SiteSettings,
  Testimonial,
} from '../types/dashboard';
import { formatIDR } from '../utils/format';
import { publicAssetUrl } from '../utils/assets';
import { fillTemplate, mergeSiteCustomization } from '../data/siteCustomization';
import { renderCmsIcon } from './cms/primitives';
import { resolvePublicWebOrigin } from './cms/StudioPreviewPane';

interface LiveStorefrontPreviewProps {
  heroContent: HeroContentConfig;
  siteSettings: SiteSettings;
  siteCustomization?: unknown;
  goldPrices: GoldKaratPrice[];
  menuClicks: MenuClickItem[];
  branches: Branch[];
  testimonials: Testimonial[];
  syncVersion?: number;
  onTrackMenuClick: (menuId: string, menuLabel: string) => void;
  onGoToInsights: () => void;
}

const DEFAULT_PUBLIC_WEB_URL =
  (import.meta.env.VITE_PUBLIC_WEB_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:5173';

function splitHeadline(text: string): [string, string] {
  const raw = String(text ?? '').trim();
  const nlIndex = raw.indexOf('\n');
  if (nlIndex > 0) {
    return [raw.slice(0, nlIndex).trim(), raw.slice(nlIndex + 1).trim()];
  }
  const commaIndex = raw.indexOf(',');
  if (commaIndex > 0 && commaIndex < raw.length - 1) {
    return [raw.slice(0, commaIndex + 1).trim(), raw.slice(commaIndex + 1).trim()];
  }
  return [raw, ''];
}

export function LiveStorefrontPreview({
  heroContent,
  siteSettings,
  siteCustomization,
  goldPrices,
  menuClicks,
  branches,
  testimonials,
  syncVersion = 0,
  onTrackMenuClick,
  onGoToInsights,
}: LiveStorefrontPreviewProps) {
  const [previewMode, setPreviewMode] = useState<'live' | 'integrated'>('live');
  const [liveStatus, setLiveStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [activePath, setActivePath] = useState<string>('/');
  const [priceTab, setPriceTab] = useState<'all' | 'Logam Mulia' | 'Perhiasan'>('all');
  const [themeOverride, setThemeOverride] = useState<'light' | 'dark' | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string>('first');
  const [lastTracked, setLastTracked] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const targetOrigin = useMemo(() => resolvePublicWebOrigin(DEFAULT_PUBLIC_WEB_URL), []);
  const customization = useMemo(
    () => mergeSiteCustomization(siteCustomization),
    [siteCustomization]
  );

  const previewTheme: 'light' | 'dark' =
    themeOverride ?? (customization.appearance.defaultTheme === 'dark' ? 'dark' : 'light');
  const isLight = previewTheme === 'light';

  const visibleMenus = useMemo(
    () => menuClicks.filter((m) => m.visibleOnWeb),
    [menuClicks]
  );
  const visiblePrices = useMemo(
    () => goldPrices.filter((p) => p.showOnWeb),
    [goldPrices]
  );
  const priceCounts = useMemo(
    () => ({
      all: visiblePrices.length,
      lm: visiblePrices.filter((p) => p.category === 'Logam Mulia').length,
      perhiasan: visiblePrices.filter((p) => p.category === 'Perhiasan').length,
    }),
    [visiblePrices]
  );
  const filteredPrices = useMemo(
    () =>
      priceTab === 'all'
        ? visiblePrices
        : visiblePrices.filter((p) => p.category === priceTab),
    [visiblePrices, priceTab]
  );
  const visibleBranches = useMemo(
    () => branches.filter((b) => b.showOnWeb),
    [branches]
  );
  const displayedBranches = useMemo(() => {
    const limit = customization.home.branches.maxDisplayed || 4;
    return visibleBranches.slice(0, limit);
  }, [visibleBranches, customization.home.branches.maxDisplayed]);
  const visibleTestimonials = useMemo(
    () => testimonials.filter((t) => t.showOnWeb).slice(0, 3),
    [testimonials]
  );
  const baseLM =
    visiblePrices.find((p) => p.id === 'lm-antam-2026') ?? visiblePrices[0];

  const previewTokenVars = useMemo(() => {
    const branchNames =
      visibleBranches
        .map((b) => b.shortName || b.city)
        .filter(Boolean)
        .join(', ') || 'Seturan, Godean, Magelang, dan Klaten';
    return {
      year: String(new Date().getFullYear()),
      brandName: siteSettings.brandName || 'Emaspedia',
      branchCount: String(visibleBranches.length),
      branchNames,
      phone: siteSettings.phoneDisplay || '0895-2917-7177',
      whatsapp: siteSettings.whatsappDisplay || '0895-2917-7177',
      buybackPrice: baseLM ? formatIDR(baseLM.buybackPrice) : 'Rp 1.372.000',
      updatedAt: baseLM?.updatedAt ? `${baseLM.updatedAt} WIB` : 'Hari ini',
      reviewCount: String(testimonials.length),
      averageRating: '4,9',
    };
  }, [visibleBranches, siteSettings, baseLM, testimonials.length]);

  const fillPreviewTokens = (text: string) => fillTemplate(text, previewTokenVars);
  const isHomeSectionEnabled = (id: string) => {
    const entry = customization.home.sections.find((s) => s.id === id);
    return entry ? entry.enabled : true;
  };
  const safeCustomImageUrl = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed || /^(?:javascript|vbscript|data\s*:\s*text\/html):/i.test(trimmed)) return '';
    return publicAssetUrl(trimmed);
  };

  const heroCfg = customization.home.hero;
  const heroKickerText = fillPreviewTokens(heroCfg.kicker).trim() || siteSettings.tagline;
  const heroTertiaryCtaLabel = fillPreviewTokens(heroCfg.tertiaryCtaLabel).trim();
  const visibleHeroStats = heroCfg.miniStats.filter((s) => s.enabled !== false);
  const visibleHeroBadges = heroCfg.badges.filter((b) => b.enabled !== false);
  const featuresCfg = customization.home.features;
  const visibleFeatureTags = featuresCfg.spotlight.tags.filter((t) => t.enabled !== false);
  const visibleFeatures = featuresCfg.items.filter((f) => f.enabled !== false);
  const aboutCfg = customization.home.aboutPreview;
  const faqCfg = aboutCfg.faq;
  const visibleFaqItems = faqCfg.items.filter(
    (item) => item.enabled !== false && (item.question || item.answer)
  );
  const activeFaqId = openFaqId === 'first' ? (visibleFaqItems[0]?.id ?? null) : openFaqId;
  const contactCtaCfg = customization.home.contactCta;
  const visibleFooterNav = customization.footer.navLinks.filter(
    (l) => l.enabled !== false && l.label.trim()
  );
  const visibleFooterSecondary = customization.footer.secondaryLinks.filter(
    (l) => l.enabled !== false && l.label.trim()
  );
  const featureSpotlightImg = safeCustomImageUrl(featuresCfg.spotlight.imageUrl);
  const contactCtaImg = safeCustomImageUrl(contactCtaCfg.imageUrl);

  const [headlinePrimary, headlineAccent] = splitHeadline(heroContent.headline);

  const probeLiveSite = useCallback(async (autoSwitchOnFail: boolean) => {
    setLiveStatus('checking');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    try {
      await fetch(DEFAULT_PUBLIC_WEB_URL, {
        mode: 'no-cors',
        signal: controller.signal,
      });
      setLiveStatus('online');
      if (!autoSwitchOnFail) {
        setPreviewMode('live');
      }
    } catch {
      setLiveStatus('offline');
      if (autoSwitchOnFail) {
        setPreviewMode('integrated');
      }
    } finally {
      window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    void probeLiveSite(true);
  }, [probeLiveSite]);

  useEffect(() => {
    if (previewMode === 'live' && liveStatus === 'online' && syncVersion > 0) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'emaspedia:refresh' }, targetOrigin);
    }
  }, [syncVersion, previewMode, liveStatus, targetOrigin]);

  const handleReloadIframe = () => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'emaspedia:refresh' }, targetOrigin);
    setIframeKey((k) => k + 1);
  };

  const triggerClick = (menuId: string, label: string, path?: string) => {
    onTrackMenuClick(menuId, label);
    setLastTracked(`Tercatat +1 klik pada "${label}"`);
    if (path && previewMode === 'live') {
      setActivePath(path);
    }
  };

  const iframeSrc = `${DEFAULT_PUBLIC_WEB_URL}${activePath.startsWith('/') ? activePath : '/'}`;

  const tickerItems = useMemo(() => {
    return visiblePrices.map((row) => ({
      id: row.id,
      label: row.karat,
      sell: row.sellPrice,
    }));
  }, [visiblePrices]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-edge">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            Pratinjau Website Emaspedia
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Lihat tampilan website asli Emaspedia secara langsung atau gunakan pratinjau terintegrasi saat server web publik tidak aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastTracked && (
            <div className="inline-flex items-center gap-2 text-xs text-fg bg-accent-soft border border-accent-border px-3 py-1.5 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-accent-ink shrink-0" />
              <span>{lastTracked}</span>
              <button
                type="button"
                onClick={onGoToInsights}
                className="font-medium text-accent-ink underline ml-1 whitespace-nowrap"
              >
                Cek Insight
              </button>
            </div>
          )}

          {/* Mode Toggle: Website Asli (Live) vs Pratinjau Terintegrasi */}
          <div className="inline-flex items-center p-1 bg-surface-inset border border-edge rounded-lg">
            <button
              type="button"
              onClick={() => {
                setPreviewMode('live');
                if (liveStatus === 'offline') {
                  void probeLiveSite(false);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                previewMode === 'live'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Website Asli (Live)
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('integrated')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                previewMode === 'integrated'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Pratinjau Terintegrasi
            </button>
          </div>

          {/* Viewport Toggle */}
          <div className="inline-flex items-center p-1 bg-surface-inset border border-edge rounded-lg">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                viewport === 'desktop'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                viewport === 'mobile'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Seluler
            </button>
          </div>

          {previewMode === 'live' && (
            <button
              type="button"
              onClick={handleReloadIframe}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-accent-ink bg-surface-inset border border-accent-border rounded-lg hover:bg-surface-hover transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Muat Ulang
            </button>
          )}

          <a
            href={iframeSrc}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg btn-cta whitespace-nowrap"
          >
            Buka Website Live
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Offline Fallback Notice when Live Server isn't running */}
      {liveStatus === 'offline' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg bg-accent-soft border border-accent-border text-xs text-fg">
          <p className="leading-relaxed">
            Server website publik (<span className="font-mono">{DEFAULT_PUBLIC_WEB_URL}</span>) belum aktif, sehingga menampilkan{' '}
            <span className="font-semibold">Pratinjau Terintegrasi</span>. Jalankan{' '}
            <code className="px-1.5 py-0.5 rounded bg-surface-inset border border-edge font-mono">
              npm run dev
            </code>{' '}
            di folder <span className="font-mono">emaspedia</span> untuk melihat iframe website asli.
          </p>
          <button
            type="button"
            onClick={() => void probeLiveSite(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium text-accent-ink bg-surface border border-accent-border hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            Coba Hubungkan Live
          </button>
        </div>
      )}

      {/* MODE 1: Real Live Website Iframe */}
      {previewMode === 'live' && (
        <div className="space-y-3">
          {/* Route Switcher Bar */}
          <div className="flex flex-wrap items-center gap-2 bg-surface border border-edge rounded-xl px-4 py-2.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-fg-faint mr-1">
              Rute Halaman:
            </span>
            {visibleMenus.map((menu) => {
              const isActive = activePath === menu.path;
              return (
                <button
                  key={menu.id}
                  type="button"
                  onClick={() => setActivePath(menu.path)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-accent-soft text-accent-ink border-accent-border'
                      : 'text-fg-muted border-transparent hover:bg-surface-hover hover:text-fg'
                  }`}
                >
                  {menu.label}
                </button>
              );
            })}
          </div>

          <div className="flex justify-center">
            <div
              className={`w-full bg-[#0B0B0B] border overflow-hidden transition-all duration-300 shadow-lg ${
                viewport === 'mobile'
                  ? 'max-w-[390px] rounded-[28px] border-[6px] border-edge-strong'
                  : 'max-w-full rounded-xl border-edge'
              }`}
            >
              <div className="px-4 py-2 bg-zinc-900 border-b border-white/10 flex items-center justify-between gap-4 text-xs text-zinc-400">
                <span className="font-mono text-[11px] text-zinc-300 truncate">{iframeSrc}</span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Live Website
                </span>
              </div>
              <iframe
                key={`${iframeSrc}-${iframeKey}`}
                ref={iframeRef}
                src={iframeSrc}
                title="Pratinjau Website Asli Emaspedia"
                className={`w-full bg-[#0B0B0B] border-0 ${
                  viewport === 'mobile' ? 'h-[760px]' : 'h-[820px]'
                }`}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: Faithful Integrated Emaspedia Storefront Preview */}
      {previewMode === 'integrated' && (
        <div className="flex justify-center">
          <div
            className={`w-full border border-edge rounded-xl overflow-hidden transition-all duration-300 ${
              isLight ? 'bg-[#FAF8F3] text-[#1A1713]' : 'bg-[#0B0B0B] text-white'
            } ${viewport === 'mobile' ? 'max-w-[390px]' : 'max-w-full'}`}
          >
            {/* Browser Bar */}
            <div
              className={`px-4 py-2.5 border-b flex items-center justify-between gap-4 text-xs ${
                isLight
                  ? 'bg-[#F1ECE2] border-[#1A1713]/10 text-[#665F54]'
                  : 'bg-zinc-950 border-white/10 text-zinc-400'
              }`}
            >
              <span
                className={`font-mono text-[11px] truncate ${
                  isLight ? 'text-[#2B261F]' : 'text-zinc-300'
                }`}
              >
                https://emaspedia.id{activePath === '/' ? '' : activePath}
              </span>
              <span
                className={`text-[11px] whitespace-nowrap ${
                  isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                }`}
              >
                Pratinjau terintegrasi · sinkron dashboard
              </span>
            </div>

            {/* Announcement Strip */}
            {heroContent.announcementEnabled && heroContent.announcementText && (
              <div
                className={`text-[10.5px] font-mono tracking-[0.06em] py-1.5 px-4 text-center border-b ${
                  isLight
                    ? 'bg-[#FBF3DA] text-[#7B5D10] border-[#B88C24]/25'
                    : 'bg-[#0B0B0B] text-[#F2D675] border-[#D4AF37]/20'
                }`}
              >
                {fillPreviewTokens(heroContent.announcementText)}
              </div>
            )}

            {/* Authentic Emaspedia Navbar */}
            <header
              className={`px-5 lg:px-7 h-[68px] border-b flex items-center justify-between gap-3 ${
                isLight
                  ? 'border-[#1A1713]/[0.08] bg-[#FAF8F3]/95'
                  : 'border-white/[0.07] bg-[#0B0B0B]/95'
              }`}
            >
              <div className="inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap">
                <img
                  src={
                    customization.appearance.logoUrl.trim()
                      ? publicAssetUrl(customization.appearance.logoUrl.trim())
                      : publicAssetUrl('/brand/logo-only.png')
                  }
                  alt="Logo Emaspedia"
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="flex flex-col leading-none">
                  <span
                    className={`text-[13.5px] font-semibold tracking-[0.22em] uppercase ${
                      isLight ? 'text-[#1A1713]' : 'text-white'
                    }`}
                  >
                    {(customization.appearance.logoWordmark || siteSettings.brandName).toUpperCase()}
                  </span>
                  <span
                    className={`mt-1 text-[7px] font-medium tracking-[0.28em] uppercase ${
                      isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/80'
                    }`}
                  >
                    {customization.appearance.logoSubtitle || 'Logam Mulia'}
                  </span>
                </div>
              </div>

              {viewport === 'desktop' && (
                <nav
                  className="flex min-w-0 items-center justify-center gap-0.5 overflow-x-auto"
                  aria-label="Navigasi pratinjau website"
                >
                  {visibleMenus.map((menu) => (
                    <button
                      key={menu.id}
                      type="button"
                      onClick={() => triggerClick(menu.id, menu.label, menu.path)}
                      className={`inline-flex h-8 shrink-0 items-center rounded-full px-2.5 text-[12px] whitespace-nowrap transition-colors ${
                        isLight
                          ? 'text-[#5C5449] hover:bg-[#1A1713]/[0.05] hover:text-[#1A1713]'
                          : 'text-[#B8B8B8]/85 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      {menu.label}
                    </button>
                  ))}
                </nav>
              )}

              <div className="flex shrink-0 items-center gap-2">
                {viewport === 'desktop' && customization.header.showPhone && (
                  <span
                    className={`hidden xl:inline-flex items-center gap-1.5 font-mono text-[11px] whitespace-nowrap ${
                      isLight ? 'text-[#5C5449]' : 'text-[#B8B8B8]/80'
                    }`}
                  >
                    <MessageCircle
                      className={`w-3.5 h-3.5 ${isLight ? 'text-[#9A7418]' : 'text-[#D4AF37]'}`}
                    />
                    {siteSettings.whatsappDisplay}
                  </span>
                )}
                {customization.appearance.allowVisitorThemeSwitch !== false && (
                  <button
                    type="button"
                    onClick={() => setThemeOverride(isLight ? 'dark' : 'light')}
                    aria-label={isLight ? 'Ganti pratinjau ke Dark Mode' : 'Ganti pratinjau ke Light Mode'}
                    aria-pressed={!isLight}
                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      isLight
                        ? 'border-[#1A1713]/15 bg-white text-[#3F3931] hover:border-[#B88C24]/50'
                        : 'border-[#D4AF37]/35 bg-[#D4AF37]/12 text-[#F2D675]'
                    }`}
                  >
                    {isLight ? (
                      <Moon className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <Sun className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span className={viewport === 'mobile' ? 'sr-only' : 'inline'}>
                      {isLight ? 'Dark Mode' : 'Light Mode'}
                    </span>
                  </button>
                )}
                {customization.header.ctaVisible && (
                  <button
                    type="button"
                    onClick={() =>
                      triggerClick('menu-kontak', customization.header.ctaLabel || 'Konsultasi')
                    }
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 text-[11.5px] font-medium rounded-full bg-gradient-to-r from-[#F2D675] via-[#D4AF37] to-[#AA8428] text-[#0B0B0B] whitespace-nowrap shrink-0"
                  >
                    {customization.header.ctaLabel || 'Konsultasi'}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </header>

            {/* Mobile Nav Strip */}
            {viewport === 'mobile' && (
              <nav
                className={`px-4 py-2 border-b flex items-center gap-3 overflow-x-auto ${
                  isLight
                    ? 'border-[#1A1713]/10 bg-[#F3EFE6]'
                    : 'border-white/10 bg-[#151515]'
                }`}
              >
                {visibleMenus.map((menu) => (
                  <button
                    key={menu.id}
                    type="button"
                    onClick={() => triggerClick(menu.id, menu.label, menu.path)}
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      isLight
                        ? 'text-[#5C5449] hover:text-[#8C6A16]'
                        : 'text-[#B8B8B8] hover:text-[#F2D675]'
                    }`}
                  >
                    {menu.label}
                  </button>
                ))}
              </nav>
            )}

            {/* Authentic Framed Brand-Panel Hero */}
            {isHomeSectionEnabled('hero') && (
              <section className="px-4 sm:px-6 pt-5 pb-4">
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#12110F]">
                  <img
                    src={
                      safeCustomImageUrl(heroCfg.imageUrl) ||
                      publicAssetUrl('/brand/storefront-interior.jpg')
                    }
                    alt={
                      fillPreviewTokens(heroCfg.imageAlt) ||
                      'Interior gerai Emaspedia dengan logo di dinding'
                    }
                    className={`absolute inset-y-0 right-0 h-full object-cover object-[center_45%] ${
                      viewport === 'mobile' ? 'w-full opacity-40' : 'w-[64%] opacity-85'
                    }`}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#12110F] via-[#12110F]/88 to-transparent"
                    aria-hidden="true"
                  />
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#12110F] via-[#12110F]/45 to-transparent"
                    aria-hidden="true"
                  />

                  <div className="relative p-6 sm:p-10 space-y-8">
                    <div className="max-w-2xl">
                      <p className="inline-flex items-center gap-2 font-mono text-[10px] font-medium tracking-[0.16em] text-[#F2D675] uppercase">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                        {heroKickerText}
                      </p>
                      <h2 className="mt-4 text-3xl sm:text-4xl lg:text-[2.6rem] font-medium leading-[1.08] tracking-[-0.03em] text-white">
                        {headlinePrimary}
                        {headlineAccent && (
                          <span className="block mt-1 text-[#F2D675]">
                            {headlineAccent}
                          </span>
                        )}
                      </h2>
                    </div>

                    <div
                      className={`grid gap-6 items-end ${
                        viewport === 'mobile' ? 'grid-cols-1' : 'lg:grid-cols-[1.2fr_0.8fr]'
                      }`}
                    >
                      <div>
                        <p className="max-w-[46ch] text-[13px] leading-[1.8] text-white/75">
                          {heroContent.subheadline}
                        </p>

                        <div className="mt-5 flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => triggerClick('menu-harga', heroContent.primaryCtaLabel)}
                            className="inline-flex items-center gap-2 h-10 px-5 text-xs font-medium rounded-full bg-gradient-to-r from-[#F2D675] via-[#D4AF37] to-[#AA8428] text-[#0B0B0B]"
                          >
                            {heroContent.primaryCtaLabel}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              triggerClick('menu-kalkulator', heroContent.secondaryCtaLabel)
                            }
                            className="inline-flex items-center gap-2 h-10 px-5 text-xs font-medium rounded-full border border-white/15 bg-white/[0.04] text-white hover:border-[#D4AF37]/40"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            {heroContent.secondaryCtaLabel}
                          </button>
                          {heroTertiaryCtaLabel && (
                            <button
                              type="button"
                              onClick={() => triggerClick('menu-cabang', heroTertiaryCtaLabel)}
                              className="inline-flex items-center gap-2 h-10 px-5 text-xs font-medium rounded-full border border-white/15 bg-white/[0.04] text-white hover:border-[#D4AF37]/40"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              {heroTertiaryCtaLabel}
                            </button>
                          )}
                        </div>

                        {visibleHeroStats.length > 0 && (
                          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4">
                            {visibleHeroStats.map((s) => (
                              <div key={s.id} className="flex items-start gap-2">
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#F2D675]">
                                  {renderCmsIcon(s.icon, 'w-3.5 h-3.5')}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-white leading-tight">
                                    {fillPreviewTokens(s.value)}
                                  </p>
                                  <p className="mt-0.5 font-mono text-[8.5px] leading-snug tracking-[0.06em] text-[#B8B8B8]/75 uppercase">
                                    {fillPreviewTokens(s.label)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {visibleHeroBadges.length > 0 && (
                          <div className="mt-5 flex flex-wrap items-center gap-2">
                            {visibleHeroBadges.map((badge) => (
                              <span
                                key={badge.id}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-2.5 py-1 font-mono text-[9.5px] font-medium tracking-[0.06em] text-[#F2D675] uppercase"
                              >
                                {renderCmsIcon(badge.icon, 'w-3 h-3')}
                                {fillPreviewTokens(badge.label)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {baseLM && heroCfg.showPriceCard !== false && (
                        <div className="justify-self-start lg:justify-self-end rounded-xl border border-white/10 border-t-2 border-t-[#D4AF37] bg-[#0C0C0C]/75 backdrop-blur-md px-5 py-4 flex items-center gap-5">
                          <div>
                            <p className="font-mono text-[8.5px] tracking-[0.14em] text-[#B8B8B8]/70 uppercase">
                              {fillPreviewTokens(heroCfg.priceCardLabel) || 'Harga 1 gram · 24K'}
                            </p>
                            <p className="mt-1.5 text-xl font-medium text-white font-mono tabular-nums">
                              {formatIDR(baseLM.sellPrice)}
                            </p>
                          </div>
                          <span className="h-9 w-px bg-white/10" aria-hidden="true" />
                          <button
                            type="button"
                            onClick={() =>
                              triggerClick(
                                'menu-harga',
                                fillPreviewTokens(heroCfg.priceCardLinkLabel) || 'Hari ini'
                              )
                            }
                            className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-white/75 hover:text-[#F2D675]"
                          >
                            {fillPreviewTokens(heroCfg.priceCardLinkLabel) || 'Hari ini'}
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* PriceTicker Strip */}
            {isHomeSectionEnabled('priceTicker') &&
              heroContent.showLivePriceStrip &&
              tickerItems.length > 0 && (
                <div
                  className={`border-y px-5 py-3 flex items-center gap-5 overflow-x-auto ${
                    isLight
                      ? 'border-[#1A1713]/10 bg-[#F3EFE6]'
                      : 'border-white/[0.07] bg-[#0E0E0E]'
                  }`}
                >
                  <span
                    className={`inline-flex items-center gap-2 font-mono text-[9px] tracking-[0.14em] uppercase shrink-0 ${
                      isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                    {fillPreviewTokens(customization.home.priceTicker.badgeLabel) || 'Harga Hari Ini'}
                  </span>
                  {tickerItems.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-2 text-[11px] font-mono shrink-0 whitespace-nowrap"
                    >
                      <span
                        className={`uppercase ${
                          isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/80'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span
                        className={`font-medium ${
                          isLight ? 'text-[#1A1713]' : 'text-white/95'
                        }`}
                      >
                        {formatIDR(item.sell)}
                      </span>
                    </span>
                  ))}
                </div>
              )}

            {/* Live Gold Price Table Section */}
            {isHomeSectionEnabled('pricePreview') && (
              <div
                className={`p-6 sm:p-10 border-b ${
                  isLight
                    ? 'border-[#1A1713]/10 bg-[#F3EFE6]'
                    : 'border-white/[0.06] bg-[#0E0E0E]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
                  <div>
                    <p
                      className={`font-mono text-[9px] tracking-[0.14em] uppercase ${
                        isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                      }`}
                    >
                      {fillPreviewTokens(customization.home.pricePreview.tableEyebrow)}
                    </p>
                    <h3
                      className={`mt-1 text-xl font-medium ${
                        isLight ? 'text-[#1A1713]' : 'text-white'
                      }`}
                    >
                      {fillPreviewTokens(customization.home.pricePreview.tableTitle)}
                    </h3>
                    {customization.home.pricePreview.tableDescription && (
                      <p
                        className={`mt-1 text-xs ${
                          isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/75'
                        }`}
                      >
                        {fillPreviewTokens(customization.home.pricePreview.tableDescription)}
                      </p>
                    )}
                  </div>

                  <div
                    className={`inline-flex items-center p-1 border rounded-full self-start ${
                      isLight
                        ? 'bg-white border-[#1A1713]/10'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    {(
                      [
                        { key: 'all', label: `Semua (${priceCounts.all})` },
                        { key: 'Logam Mulia', label: `Logam Mulia (${priceCounts.lm})` },
                        { key: 'Perhiasan', label: `Perhiasan (${priceCounts.perhiasan})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => {
                          setPriceTab(tab.key);
                          triggerClick(
                            'menu-harga',
                            `Filter Harga (${tab.key === 'all' ? 'Semua' : tab.key})`
                          );
                        }}
                        className={`px-3 py-1 text-[11px] font-medium rounded-full transition-colors whitespace-nowrap ${
                          priceTab === tab.key
                            ? 'bg-[#D4AF37] text-[#0B0B0B]'
                            : isLight
                              ? 'text-[#665F54] hover:text-[#1A1713]'
                              : 'text-[#B8B8B8] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`overflow-x-auto border border-t-2 border-t-[#D4AF37] rounded-2xl ${
                    isLight
                      ? 'border-[#1A1713]/12 bg-white'
                      : 'border-[#D4AF37]/20 bg-[#151515]'
                  }`}
                >
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr
                        className={`border-b font-mono text-[10px] uppercase ${
                          isLight
                            ? 'border-[#1A1713]/10 bg-[#FAF8F3] text-[#665F54]'
                            : 'border-white/10 text-[#B8B8B8]/70'
                        }`}
                      >
                        <th className="py-3 px-4">Kadar</th>
                        <th className="py-3 px-4 text-right">Harga Beli/gram</th>
                        <th className="py-3 px-4 text-right">Kalkulator</th>
                      </tr>
                    </thead>
                    <tbody
                      className={`divide-y ${
                        isLight ? 'divide-[#1A1713]/[0.07]' : 'divide-white/[0.06]'
                      }`}
                    >
                      {filteredPrices.map((row) => (
                        <tr
                          key={row.id}
                          className={
                            isLight ? 'hover:bg-[#FAF6EA]' : 'hover:bg-[#D4AF37]/[0.04]'
                          }
                        >
                          <td className="py-3 px-4">
                            <span
                              className={`block font-medium ${
                                isLight ? 'text-[#1A1713]' : 'text-white'
                              }`}
                            >
                              {row.karat}
                            </span>
                            {row.purityLabel && (
                              <span
                                className={`mt-0.5 block text-[11px] ${
                                  isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/70'
                                }`}
                              >
                                {row.purityLabel}
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                              isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                            }`}
                          >
                            {formatIDR(row.sellPrice)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => triggerClick('menu-kalkulator', `Hitung ${row.karat}`)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium uppercase transition-colors ${
                                isLight
                                  ? 'border-[#B88C24]/40 bg-[#FBF3DA] text-[#8C6A16] hover:bg-[#D4AF37] hover:text-[#0B0B0B]'
                                  : 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F2D675] hover:bg-[#D4AF37] hover:text-[#0B0B0B]'
                              }`}
                            >
                              <Calculator className="w-3 h-3" />
                              Hitung
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {customization.home.pricePreview.tableDisclaimer && (
                  <p
                    className={`mt-3 text-[11px] ${
                      isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/70'
                    }`}
                  >
                    {fillPreviewTokens(customization.home.pricePreview.tableDisclaimer)}
                  </p>
                )}
              </div>
            )}

            {/* Features Spotlight XRF + Cards */}
            {isHomeSectionEnabled('features') && (
              <div
                className={`p-6 sm:p-10 border-b ${
                  isLight
                    ? 'border-[#1A1713]/10 bg-[#FAF8F3]'
                    : 'border-white/[0.06] bg-[#0B0B0B]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div className="max-w-2xl">
                    <p
                      className={`font-mono text-[9px] tracking-[0.14em] uppercase ${
                        isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                      }`}
                    >
                      {fillPreviewTokens(featuresCfg.eyebrow)}
                    </p>
                    <h3
                      className={`mt-1 text-xl font-medium leading-snug ${
                        isLight ? 'text-[#1A1713]' : 'text-white'
                      }`}
                    >
                      {fillPreviewTokens(featuresCfg.title)}{' '}
                      {featuresCfg.titleAccent && (
                        <span className={isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'}>
                          {fillPreviewTokens(featuresCfg.titleAccent)}
                        </span>
                      )}
                    </h3>
                  </div>
                  {featuresCfg.linkLabel && (
                    <button
                      type="button"
                      onClick={() => triggerClick('menu-tentang', featuresCfg.linkLabel)}
                      className={`text-xs font-mono hover:underline whitespace-nowrap self-start sm:self-auto ${
                        isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                      }`}
                    >
                      {fillPreviewTokens(featuresCfg.linkLabel)} →
                    </button>
                  )}
                </div>

                {/* Dark Brand-Panel Spotlight Card */}
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#12110F] p-6 sm:p-7">
                  {featureSpotlightImg && (
                    <>
                      <img
                        src={featureSpotlightImg}
                        alt=""
                        className="absolute inset-y-0 right-0 h-full w-3/5 object-cover opacity-55"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#12110F] via-[#12110F]/85 to-transparent"
                        aria-hidden="true"
                      />
                    </>
                  )}
                  <div className="relative max-w-md space-y-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#F2D675]">
                      {renderCmsIcon(featuresCfg.spotlight.icon, 'w-5 h-5')}
                    </span>
                    <h4 className="text-lg font-medium text-white">
                      {fillPreviewTokens(featuresCfg.spotlight.title)}
                    </h4>
                    <p className="text-xs leading-relaxed text-white/75">
                      {fillPreviewTokens(featuresCfg.spotlight.description)}
                    </p>
                    {visibleFeatureTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {visibleFeatureTags.map((tag) => (
                          <span
                            key={tag.id}
                            className="rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-2.5 py-1 font-mono text-[9.5px] font-medium text-[#F2D675]"
                          >
                            {fillPreviewTokens(tag.label)}
                          </span>
                        ))}
                      </div>
                    )}
                    {featuresCfg.spotlight.footerCaption && (
                      <p className="pt-2 font-mono text-[9.5px] tracking-[0.08em] text-[#B8B8B8]/75 uppercase">
                        {fillPreviewTokens(featuresCfg.spotlight.footerCaption)}
                      </p>
                    )}
                  </div>
                </div>

                {visibleFeatures.length > 0 && (
                  <div
                    className={`mt-4 grid gap-4 ${
                      viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'
                    }`}
                  >
                    {visibleFeatures.map((feat, idx) => (
                      <div
                        key={feat.id}
                        className={`rounded-2xl border p-5 ${
                          isLight
                            ? 'border-[#1A1713]/10 bg-white'
                            : 'border-[#D4AF37]/20 bg-[#151515]'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <span
                            className={`grid h-9 w-9 place-items-center rounded-lg border ${
                              isLight
                                ? 'border-[#1A1713]/10 bg-[#FAF8F3] text-[#8C6A16]'
                                : 'border-white/10 bg-white/[0.04] text-[#F2D675]'
                            }`}
                          >
                            {renderCmsIcon(feat.icon, 'w-4 h-4')}
                          </span>
                          <span
                            className={`font-mono text-[10px] ${
                              isLight ? 'text-[#8C8375]' : 'text-[#B8B8B8]/50'
                            }`}
                          >
                            {String(idx + 2).padStart(2, '0')}
                          </span>
                        </div>
                        <h4
                          className={`mt-4 text-sm font-medium ${
                            isLight ? 'text-[#1A1713]' : 'text-white'
                          }`}
                        >
                          {fillPreviewTokens(feat.title)}
                        </h4>
                        <p
                          className={`mt-1.5 text-[11.5px] leading-relaxed ${
                            isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/75'
                          }`}
                        >
                          {fillPreviewTokens(feat.description)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Active Branches Section */}
            {isHomeSectionEnabled('branches') && (
              <div
                className={`p-6 sm:p-10 border-b ${
                  isLight
                    ? 'border-[#1A1713]/10 bg-[#F3EFE6]'
                    : 'border-white/[0.06] bg-[#0B0B0B]'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <p
                      className={`font-mono text-[9px] tracking-[0.14em] uppercase ${
                        isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                      }`}
                    >
                      {fillPreviewTokens(customization.home.branches.eyebrow) || 'Lokasi Cabang'}
                    </p>
                    <h3
                      className={`mt-1 text-xl font-medium ${
                        isLight ? 'text-[#1A1713]' : 'text-white'
                      }`}
                    >
                      {fillPreviewTokens(customization.home.branches.title)}{' '}
                      {customization.home.branches.titleAccent && (
                        <span className={isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'}>
                          {fillPreviewTokens(customization.home.branches.titleAccent)}
                        </span>
                      )}{' '}
                      ({displayedBranches.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerClick('menu-cabang', 'Lokasi Cabang')}
                    className={`text-xs font-mono hover:underline whitespace-nowrap ${
                      isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                    }`}
                  >
                    {fillPreviewTokens(customization.home.branches.linkLabel) || 'Semua cabang'} →
                  </button>
                </div>

                <div
                  className={`grid gap-4 ${
                    viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-4'
                  }`}
                >
                  {displayedBranches.map((b) => (
                    <div
                      key={b.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                        isLight
                          ? 'border-[#1A1713]/10 bg-white'
                          : 'border-[#D4AF37]/20 bg-[#151515]'
                      }`}
                    >
                      <div className="space-y-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider ${
                            b.isFlagship
                              ? 'bg-gradient-to-r from-[#F2D675] to-[#AA8428] text-[#0B0B0B]'
                              : isLight
                                ? 'border border-[#1A1713]/15 text-[#5C5449]'
                                : 'border border-white/15 text-white/75'
                          }`}
                        >
                          {b.isFlagship && <Sparkles className="w-2.5 h-2.5" />}
                          {b.tag}
                        </span>
                        <p
                          className={`font-mono text-[9px] uppercase ${
                            isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                          }`}
                        >
                          {b.city}
                        </p>
                        <h4
                          className={`text-sm font-medium ${
                            isLight ? 'text-[#1A1713]' : 'text-white'
                          }`}
                        >
                          {b.name}
                        </h4>
                        <p
                          className={`text-[11px] line-clamp-2 ${
                            isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/70'
                          }`}
                        >
                          {b.address}
                        </p>
                      </div>
                      <div
                        className={`pt-2 border-t space-y-1 text-[10.5px] ${
                          isLight
                            ? 'border-[#1A1713]/[0.08] text-[#5C5449]'
                            : 'border-white/[0.07] text-[#B8B8B8]/80'
                        }`}
                      >
                        {b.hours[0] && (
                          <p className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3 text-[#D4AF37]/80" />
                            <span>
                              {b.hours[0].days}: {b.hours[0].time}
                            </span>
                          </p>
                        )}
                        <p
                          className={`font-mono ${
                            isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                          }`}
                        >
                          WA {b.whatsapp}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Testimonials Section */}
            {isHomeSectionEnabled('testimonials') && (
              <div
                className={`p-6 sm:p-10 border-b ${
                  isLight
                    ? 'border-[#1A1713]/10 bg-[#FAF8F3]'
                    : 'border-white/[0.06] bg-[#0E0E0E]'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <p
                      className={`font-mono text-[9px] tracking-[0.14em] uppercase ${
                        isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                      }`}
                    >
                      {fillPreviewTokens(customization.home.testimonials.eyebrow) || 'Testimoni Pelanggan'}
                    </p>
                    <h3
                      className={`mt-1 text-xl font-medium ${
                        isLight ? 'text-[#1A1713]' : 'text-white'
                      }`}
                    >
                      {fillPreviewTokens(customization.home.testimonials.title).replace(/\n/g, ' ')}{' '}
                      {customization.home.testimonials.titleAccent && (
                        <span className={isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'}>
                          {fillPreviewTokens(customization.home.testimonials.titleAccent)}
                        </span>
                      )}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerClick('menu-testimoni', 'Testimoni')}
                    className={`text-xs font-mono hover:underline whitespace-nowrap ${
                      isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                    }`}
                  >
                    {fillPreviewTokens(customization.home.testimonials.linkLabel) || 'Semua testimoni'} →
                  </button>
                </div>

                <div className={`grid gap-4 ${viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'}`}>
                  {visibleTestimonials.map((t) => (
                    <div
                      key={t.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                        isLight
                          ? 'border-[#1A1713]/10 bg-white'
                          : 'border-[#D4AF37]/20 bg-[#151515]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: t.rating }, (_, i) => (
                            <Star key={i} className="w-3 h-3 fill-[#D4AF37] text-[#D4AF37]" />
                          ))}
                        </div>
                        <p
                          className={`mt-3 text-xs leading-relaxed line-clamp-3 ${
                            isLight ? 'text-[#2B261F]' : 'text-white/85'
                          }`}
                        >
                          &ldquo;{t.quote}&rdquo;
                        </p>
                        <p
                          className={`mt-3 border-l pl-2.5 font-mono text-[10px] ${
                            isLight
                              ? 'border-[#B88C24]/50 text-[#8C6A16]'
                              : 'border-[#D4AF37]/40 text-[#F2D675]/80'
                          }`}
                        >
                          {t.highlight}
                        </p>
                      </div>
                      <div
                        className={`pt-3 border-t flex items-center justify-between text-[11px] ${
                          isLight ? 'border-[#1A1713]/[0.08]' : 'border-white/[0.07]'
                        }`}
                      >
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isLight ? 'text-[#1A1713]' : 'text-white'
                          }`}
                        >
                          {t.name}
                          <BadgeCheck className="w-3 h-3 text-[#D4AF37]" />
                        </span>
                        <span className={isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]/60'}>
                          Cabang {t.branch}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AboutPreview + FAQ Accordion */}
            {isHomeSectionEnabled('aboutPreview') && (
              <div
                className={`p-6 sm:p-10 border-b ${
                  isLight
                    ? 'border-[#1A1713]/10 bg-[#F3EFE6]'
                    : 'border-white/[0.06] bg-[#0B0B0B]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div className="max-w-2xl">
                    <p
                      className={`font-mono text-[9px] tracking-[0.14em] uppercase ${
                        isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                      }`}
                    >
                      {fillPreviewTokens(aboutCfg.eyebrow)}
                    </p>
                    <h3
                      className={`mt-1 text-xl font-medium ${
                        isLight ? 'text-[#1A1713]' : 'text-white'
                      }`}
                    >
                      {fillPreviewTokens(aboutCfg.title)}{' '}
                      {aboutCfg.titleAccent && (
                        <span className={isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'}>
                          {fillPreviewTokens(aboutCfg.titleAccent)}
                        </span>
                      )}
                    </h3>
                    {aboutCfg.paragraph1 && (
                      <p
                        className={`mt-2 text-xs leading-relaxed ${
                          isLight ? 'text-[#5C5449]' : 'text-[#B8B8B8]/75'
                        }`}
                      >
                        {fillPreviewTokens(aboutCfg.paragraph1)}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {aboutCfg.primaryCtaLabel && (
                      <button
                        type="button"
                        onClick={() => triggerClick('menu-tentang', aboutCfg.primaryCtaLabel)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-medium ${
                          isLight
                            ? 'border-[#1A1713]/15 bg-white text-[#1A1713]'
                            : 'border-white/15 bg-white/[0.04] text-white'
                        }`}
                      >
                        {fillPreviewTokens(aboutCfg.primaryCtaLabel)}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                    {aboutCfg.secondaryCtaLabel && (
                      <button
                        type="button"
                        onClick={() => triggerClick('menu-cabang', aboutCfg.secondaryCtaLabel)}
                        className={`text-xs font-mono hover:underline whitespace-nowrap ${
                          isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                        }`}
                      >
                        {fillPreviewTokens(aboutCfg.secondaryCtaLabel)} →
                      </button>
                    )}
                  </div>
                </div>

                {visibleFaqItems.length > 0 && (
                  <div
                    className={`grid gap-6 ${
                      viewport === 'mobile' ? 'grid-cols-1' : 'lg:grid-cols-[0.75fr_1.25fr]'
                    }`}
                  >
                    <div>
                      {faqCfg.eyebrow && (
                        <p
                          className={`font-mono text-[9px] tracking-[0.14em] uppercase ${
                            isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                          }`}
                        >
                          {fillPreviewTokens(faqCfg.eyebrow)}
                        </p>
                      )}
                      {faqCfg.title && (
                        <h4
                          className={`mt-2 text-lg font-medium leading-snug ${
                            isLight ? 'text-[#1A1713]' : 'text-white'
                          }`}
                        >
                          {fillPreviewTokens(faqCfg.title)}
                        </h4>
                      )}
                    </div>
                    <div
                      className={`overflow-hidden rounded-2xl border border-t-2 border-t-[#D4AF37] ${
                        isLight
                          ? 'border-[#1A1713]/10 bg-white'
                          : 'border-[#D4AF37]/20 bg-[#151515]'
                      }`}
                    >
                      {visibleFaqItems.slice(0, 4).map((item, idx) => {
                        const isOpen = activeFaqId === item.id;
                        return (
                          <div
                            key={item.id}
                            className={`border-b last:border-0 ${
                              isLight ? 'border-[#1A1713]/[0.07]' : 'border-white/[0.06]'
                            }`}
                          >
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                              className="flex w-full items-start gap-3 px-4 py-3 text-left"
                            >
                              <span
                                className={`font-mono text-[10px] mt-0.5 ${
                                  isLight ? 'text-[#8C6A16]' : 'text-[#D4AF37]'
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span
                                className={`flex-1 text-xs font-medium ${
                                  isLight ? 'text-[#1A1713]' : 'text-white'
                                }`}
                              >
                                {fillPreviewTokens(item.question)}
                              </span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                  isOpen ? 'rotate-180' : ''
                                } ${isLight ? 'text-[#665F54]' : 'text-[#B8B8B8]'}`}
                              />
                            </button>
                            {isOpen && (
                              <p
                                className={`px-4 pb-3.5 pl-10 text-[11.5px] leading-relaxed ${
                                  isLight ? 'text-[#5C5449]' : 'text-[#B8B8B8]/80'
                                }`}
                              >
                                {fillPreviewTokens(item.answer)}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ContactCTA Dark Brand-Panel Banner */}
            {isHomeSectionEnabled('contactCta') && (
              <section className="px-4 sm:px-6 py-6">
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#12110F] px-6 py-12 text-center">
                  {contactCtaImg && (
                    <>
                      <img
                        src={contactCtaImg}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover opacity-35"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 bg-[#12110F]/70"
                        aria-hidden="true"
                      />
                    </>
                  )}
                  <div className="relative max-w-2xl mx-auto space-y-4">
                    {contactCtaCfg.eyebrow && (
                      <p className="inline-flex items-center gap-2 font-mono text-[9.5px] tracking-[0.14em] text-[#F2D675] uppercase">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                        {fillPreviewTokens(contactCtaCfg.eyebrow)}
                      </p>
                    )}
                    <h3 className="text-2xl sm:text-3xl font-medium leading-tight text-white">
                      {fillPreviewTokens(contactCtaCfg.title)}{' '}
                      {contactCtaCfg.titleAccent && (
                        <span className="block text-[#F2D675]">
                          {fillPreviewTokens(contactCtaCfg.titleAccent)}
                        </span>
                      )}
                    </h3>
                    {contactCtaCfg.description && (
                      <p className="text-xs leading-relaxed text-white/75 max-w-lg mx-auto">
                        {fillPreviewTokens(contactCtaCfg.description)}
                      </p>
                    )}
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                      {contactCtaCfg.primaryCtaLabel && (
                        <button
                          type="button"
                          onClick={() => triggerClick('menu-kontak', contactCtaCfg.primaryCtaLabel)}
                          className="inline-flex items-center gap-1.5 h-9 px-5 text-xs font-medium rounded-full bg-gradient-to-r from-[#F2D675] via-[#D4AF37] to-[#AA8428] text-[#0B0B0B]"
                        >
                          {fillPreviewTokens(contactCtaCfg.primaryCtaLabel)}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {contactCtaCfg.showPhoneCta !== false && (
                        <button
                          type="button"
                          onClick={() => triggerClick('menu-kontak', 'WhatsApp ContactCTA')}
                          className="inline-flex items-center gap-1.5 h-9 px-5 text-xs font-medium rounded-full border border-white/15 bg-white/[0.04] text-white"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                          WhatsApp {siteSettings.whatsappDisplay}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Authentic 2-Column-Links Emaspedia Footer */}
            <footer
              className={`p-6 sm:p-10 border-t text-xs ${
                isLight
                  ? 'border-[#1A1713]/10 bg-white text-[#665F54]'
                  : 'border-white/[0.07] bg-[#0B0B0B] text-[#B8B8B8]/70'
              }`}
            >
              <div
                className={`grid gap-8 pb-6 border-b ${
                  isLight ? 'border-[#1A1713]/10' : 'border-white/[0.07]'
                } ${viewport === 'mobile' ? 'grid-cols-2' : 'lg:grid-cols-[1.4fr_0.85fr_0.95fr_1.1fr]'}`}
              >
                <div className={viewport === 'mobile' ? 'col-span-2' : ''}>
                  <p
                    className={`font-semibold tracking-[0.22em] uppercase ${
                      isLight ? 'text-[#1A1713]' : 'text-white'
                    }`}
                  >
                    {siteSettings.brandName.toUpperCase()}
                  </p>
                  <p className="mt-2 max-w-sm text-[11px] leading-relaxed">
                    {fillPreviewTokens(customization.footer.description) || siteSettings.description}
                  </p>
                </div>

                <div>
                  <p
                    className={`font-mono text-[9.5px] font-medium tracking-[0.14em] uppercase ${
                      isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                    }`}
                  >
                    {fillPreviewTokens(customization.footer.navTitle || 'Layanan Kami')}
                  </p>
                  <ul className="mt-3 space-y-1.5 text-[11px]">
                    {visibleFooterNav.map((link) => (
                      <li key={link.id}>{fillPreviewTokens(link.label)}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p
                    className="invisible font-mono text-[9.5px] font-medium tracking-[0.14em] uppercase"
                    aria-hidden="true"
                  >
                    Layanan
                  </p>
                  <ul className="mt-3 space-y-1.5 text-[11px]">
                    {visibleFooterSecondary.map((link) => (
                      <li key={link.id}>{fillPreviewTokens(link.label)}</li>
                    ))}
                  </ul>
                </div>

                <div className={viewport === 'mobile' ? 'col-span-2' : ''}>
                  <p
                    className={`font-mono text-[9.5px] font-medium tracking-[0.14em] uppercase ${
                      isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'
                    }`}
                  >
                    {fillPreviewTokens(customization.footer.contactTitle || 'Hubungi Kami')}
                  </p>
                  <ul className="mt-3 space-y-2 text-[11px]">
                    <li className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#D4AF37]" />
                      <span className="leading-relaxed">{siteSettings.address}</span>
                    </li>
                    <li className="flex items-center gap-2 font-mono">
                      <MessageCircle className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
                      <span className={isLight ? 'text-[#8C6A16]' : 'text-[#F2D675]'}>
                        WhatsApp {siteSettings.whatsappDisplay}
                      </span>
                    </li>
                    <li className="flex items-center gap-2 font-mono">
                      <Mail className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
                      <span className={isLight ? 'text-[#2B261F]' : 'text-white/80'}>
                        {siteSettings.email}
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
              <p
                className={`pt-4 text-[10.5px] ${
                  isLight ? 'text-[#8C8375]' : 'text-[#B8B8B8]/40'
                }`}
              >
                {fillTemplate(customization.footer.copyrightText, {
                  year: new Date().getFullYear(),
                  brandName: siteSettings.brandName,
                })}
              </p>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
