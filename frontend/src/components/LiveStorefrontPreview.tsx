import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Calculator,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gem,
  Globe,
  Layers,
  MapPin,
  Monitor,
  Phone,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import type {
  Branch,
  GoldKaratPrice,
  HeroContentConfig,
  MenuClickItem,
  SiteSettings,
  Testimonial,
} from '../types/dashboard';
import { formatIDR, stripPurityPercent } from '../utils/format';
import { publicAssetUrl } from '../utils/assets';
import { fillTemplate, mergeSiteCustomization } from '../data/siteCustomization';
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
  const [lastTracked, setLastTracked] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const targetOrigin = useMemo(() => resolvePublicWebOrigin(DEFAULT_PUBLIC_WEB_URL), []);
  const customization = useMemo(
    () => mergeSiteCustomization(siteCustomization),
    [siteCustomization]
  );

  const visibleMenus = useMemo(
    () => menuClicks.filter((m) => m.visibleOnWeb),
    [menuClicks]
  );
  const visiblePrices = useMemo(
    () => goldPrices.filter((p) => p.showOnWeb),
    [goldPrices]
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
  const visibleTestimonials = useMemo(
    () => testimonials.filter((t) => t.showOnWeb).slice(0, 3),
    [testimonials]
  );
  const baseLM =
    visiblePrices.find((p) => p.id === 'lm-antam-2026') ?? visiblePrices[0];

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
      buyback: row.buybackPrice,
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
            className={`w-full bg-[#0B0B0B] text-white border border-edge rounded-xl overflow-hidden transition-all duration-300 ${
              viewport === 'mobile' ? 'max-w-[390px]' : 'max-w-full'
            }`}
          >
            {/* Browser Bar */}
            <div className="px-4 py-2.5 bg-zinc-950 border-b border-white/10 flex items-center justify-between gap-4 text-xs text-zinc-400">
              <span className="font-mono text-[11px] text-zinc-300 truncate">
                https://emaspedia.id{activePath === '/' ? '' : activePath}
              </span>
              <span className="text-[11px] text-[#F2D675] whitespace-nowrap">
                Pratinjau terintegrasi · sinkron dashboard
              </span>
            </div>

            {/* Announcement Strip */}
            {heroContent.announcementEnabled && heroContent.announcementText && (
              <div className="bg-[#0B0B0B] text-[#F2D675] text-[10.5px] font-mono tracking-[0.06em] py-1.5 px-4 text-center border-b border-[#D4AF37]/20">
                {heroContent.announcementText}
              </div>
            )}

            {/* Authentic Emaspedia Navbar */}
            <header className="px-5 lg:px-7 h-[68px] border-b border-white/[0.07] flex items-center justify-between gap-3 bg-[#0B0B0B]/95">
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
                  <span className="text-[13.5px] font-semibold tracking-[0.22em] text-white uppercase">
                    {(customization.appearance.logoWordmark || siteSettings.brandName).toUpperCase()}
                  </span>
                  <span className="mt-1 text-[7px] font-medium tracking-[0.28em] text-[#B8B8B8]/80 uppercase">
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
                      className="inline-flex h-8 shrink-0 items-center rounded-full px-2.5 text-[12px] text-[#B8B8B8]/85 hover:bg-white/[0.05] hover:text-white whitespace-nowrap transition-colors"
                    >
                      {menu.label}
                    </button>
                  ))}
                </nav>
              )}

              <div className="flex shrink-0 items-center gap-2.5">
                {viewport === 'desktop' && customization.header.showPhone && (
                  <span className="hidden xl:inline-flex items-center gap-1.5 font-mono text-[11px] text-[#B8B8B8]/80 whitespace-nowrap">
                    <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                    {siteSettings.phoneDisplay}
                  </span>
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
              <nav className="px-4 py-2 border-b border-white/10 flex items-center gap-3 overflow-x-auto bg-[#151515]">
                {visibleMenus.map((menu) => (
                  <button
                    key={menu.id}
                    type="button"
                    onClick={() => triggerClick(menu.id, menu.label, menu.path)}
                    className="text-xs font-medium text-[#B8B8B8] hover:text-[#F2D675] whitespace-nowrap shrink-0"
                  >
                    {menu.label}
                  </button>
                ))}
              </nav>
            )}

            {/* Authentic Full-Bleed Storefront Hero */}
            <section className="relative overflow-hidden bg-[#0B0B0B]">
              <img
                src={
                  customization.home.hero.imageUrl.trim()
                    ? publicAssetUrl(customization.home.hero.imageUrl.trim())
                    : publicAssetUrl('/brand/storefront.webp')
                }
                alt={customization.home.hero.imageAlt || 'Cabang Emaspedia'}
                className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
              />
              <div
                className="absolute inset-0 bg-gradient-to-b from-[#0B0B0B]/85 via-[#0B0B0B]/45 to-[#0B0B0B]"
                aria-hidden="true"
              />
              <div
                className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-[#0B0B0B]/90 via-[#0B0B0B]/45 to-transparent"
                aria-hidden="true"
              />

              <div className="relative p-6 sm:p-10 space-y-8">
                <div className="max-w-2xl">
                  <p className="inline-flex items-center gap-2 font-mono text-[10px] font-medium tracking-[0.16em] text-[#F2D675] uppercase">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                    {siteSettings.tagline}
                  </p>
                  <h2 className="mt-4 text-3xl sm:text-4xl lg:text-[2.75rem] font-medium leading-[1.08] tracking-[-0.03em] text-white">
                    {headlinePrimary}
                    {headlineAccent && (
                      <span className="block mt-1 italic bg-gradient-to-r from-[#F7E7A8] via-[#F2D675] to-[#AA8428] bg-clip-text text-transparent">
                        {headlineAccent}
                      </span>
                    )}
                  </h2>
                </div>

                <div
                  className={`grid gap-6 items-end ${
                    viewport === 'mobile' ? 'grid-cols-1' : 'lg:grid-cols-[1.15fr_0.85fr]'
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
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-6">
                      {[
                        { icon: Gem, val: '6+', label: 'Tahun pengalaman' },
                        { icon: ScanLine, val: 'XRF', label: 'Uji kadar' },
                        { icon: ShieldCheck, val: '99,99%', label: 'Kemurnian emas' },
                      ].map((s) => {
                        const Icon = s.icon;
                        return (
                          <div key={s.label} className="flex items-start gap-2">
                            <Icon className="w-4 h-4 text-[#D4AF37]/80 mt-0.5" />
                            <div>
                              <p className="text-sm font-semibold text-white leading-none">{s.val}</p>
                              <p className="mt-1 font-mono text-[8.5px] tracking-[0.08em] text-[#B8B8B8]/70 uppercase">
                                {s.label}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {baseLM && (
                    <div className="justify-self-start lg:justify-self-end rounded-xl border border-white/10 bg-[#0C0C0C]/75 backdrop-blur-md px-5 py-4 flex items-center gap-5">
                      <div>
                        <p className="font-mono text-[8.5px] tracking-[0.14em] text-[#B8B8B8]/70 uppercase">
                          Harga 1 gram · 24K
                        </p>
                        <p className="mt-1.5 text-xl font-medium text-white font-mono tabular-nums">
                          {formatIDR(baseLM.sellPrice)}
                        </p>
                      </div>
                      <span className="h-9 w-px bg-white/10" aria-hidden="true" />
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#F2D675]">
                          <TrendingUp className="w-3 h-3" />
                          Buyback {formatIDR(baseLM.buybackPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={() => triggerClick('menu-harga', 'Hari ini')}
                          className="block font-mono text-[9px] uppercase tracking-wider text-white/60 hover:text-[#F2D675]"
                        >
                          Hari ini →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* PriceTicker Strip */}
            {heroContent.showLivePriceStrip && tickerItems.length > 0 && (
              <div className="border-y border-white/[0.07] bg-[#0E0E0E] px-5 py-3 flex items-center gap-5 overflow-x-auto">
                <span className="inline-flex items-center gap-2 font-mono text-[9px] tracking-[0.14em] text-[#D4AF37] uppercase shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                  Harga Hari Ini
                </span>
                {tickerItems.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-2 text-[11px] font-mono shrink-0 whitespace-nowrap"
                  >
                    <span className="text-[#B8B8B8]/80 uppercase">{item.label}</span>
                    <span className="text-white/95 font-medium">{formatIDR(item.sell)}</span>
                    <span className="text-[#F2D675]">Buyback {formatIDR(item.buyback)}</span>
                  </span>
                ))}
              </div>
            )}

            {/* TrustStats Bar */}
            <div
              className={`border-b border-white/[0.06] px-6 sm:px-10 py-8 grid gap-6 ${
                viewport === 'mobile' ? 'grid-cols-2' : 'grid-cols-4'
              }`}
            >
              {[
                { val: '6+', label: 'Tahun pengalaman' },
                { val: '100%', label: 'Emas diuji XRF' },
                { val: '99,99%', label: 'Kemurnian emas' },
                { val: String(visibleBranches.length), label: 'Cabang resmi' },
              ].map((st) => (
                <div key={st.label}>
                  <p className="text-2xl sm:text-3xl font-medium bg-gradient-to-r from-[#F7E7A8] via-[#F2D675] to-[#AA8428] bg-clip-text text-transparent">
                    {st.val}
                  </p>
                  <p className="mt-1.5 font-mono text-[9px] tracking-[0.14em] text-[#B8B8B8]/70 uppercase">
                    {st.label}
                  </p>
                </div>
              ))}
            </div>

            {/* Live Gold Price Table Section */}
            <div className="p-6 sm:p-10 border-b border-white/[0.06] bg-[#0E0E0E]">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
                <div>
                  <p className="font-mono text-[9px] tracking-[0.14em] text-[#D4AF37] uppercase">
                    Harga Emas &amp; Kalkulator
                  </p>
                  <h3 className="mt-1 text-xl font-medium text-white">
                    Harga yang jujur, diperbarui setiap hari.
                  </h3>
                </div>

                <div className="inline-flex items-center p-1 bg-white/[0.04] border border-white/10 rounded-full self-start">
                  {(['all', 'Logam Mulia', 'Perhiasan'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setPriceTab(tab);
                        triggerClick(
                          'menu-harga',
                          `Filter Harga (${tab === 'all' ? 'Semua' : tab})`
                        );
                      }}
                      className={`px-3 py-1 text-[11px] font-medium rounded-full transition-colors whitespace-nowrap ${
                        priceTab === tab
                          ? 'bg-[#D4AF37] text-[#0B0B0B]'
                          : 'text-[#B8B8B8] hover:text-white'
                      }`}
                    >
                      {tab === 'all' ? 'Semua' : tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto border border-[#D4AF37]/20 rounded-2xl bg-[#151515]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#B8B8B8]/70 font-mono text-[10px] uppercase">
                      <th className="py-3 px-4">Kadar / Seri</th>
                      <th className="py-3 px-4 text-right">Harga Beli / gr</th>
                      <th className="py-3 px-4 text-right">Buyback / gr</th>
                      <th className="py-3 px-4 text-right">Tren</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredPrices.map((row) => {
                      const diff = row.sellPrice - row.previousSellPrice;
                      const cleanPurityLabel = stripPurityPercent(row.purityLabel);
                      return (
                        <tr key={row.id} className="hover:bg-[#D4AF37]/[0.04]">
                          <td className="py-3 px-4">
                            <span className="font-medium text-white">{row.karat}</span>
                            {cleanPurityLabel && (
                              <>
                                <span className="text-white/25 mx-1.5">·</span>
                                <span className="text-[#B8B8B8]/70">{cleanPurityLabel}</span>
                              </>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F2D675]">
                            {formatIDR(row.sellPrice)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-white/80">
                            {formatIDR(row.buybackPrice)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {diff > 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-emerald-400">
                                <ArrowUpRight className="w-3 h-3" />+
                                {formatIDR(diff).replace('Rp', '').trim()}
                              </span>
                            ) : diff < 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-red-400">
                                <ArrowDownRight className="w-3 h-3" />-
                                {formatIDR(Math.abs(diff)).replace('Rp', '').trim()}
                              </span>
                            ) : (
                              <span className="text-white/40">Tetap</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Active Branches Section */}
            <div className="p-6 sm:p-10 border-b border-white/[0.06] bg-[#0B0B0B]">
              <div className="flex items-center justify-between gap-4 mb-5">
                <div>
                  <p className="font-mono text-[9px] tracking-[0.14em] text-[#D4AF37] uppercase">
                    Lokasi Cabang
                  </p>
                  <h3 className="mt-1 text-xl font-medium text-white">
                    Temui kami di cabang terdekat ({visibleBranches.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => triggerClick('menu-cabang', 'Lokasi Cabang')}
                  className="text-xs font-mono text-[#F2D675] hover:underline whitespace-nowrap"
                >
                  Semua cabang →
                </button>
              </div>

              <div
                className={`grid gap-4 ${
                  viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {visibleBranches.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-[#D4AF37]/20 bg-[#151515] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider ${
                          b.isFlagship
                            ? 'bg-gradient-to-r from-[#F2D675] to-[#AA8428] text-[#0B0B0B]'
                            : 'border border-white/15 text-white/75'
                        }`}
                      >
                        {b.isFlagship && <Sparkles className="w-2.5 h-2.5" />}
                        {b.tag}
                      </span>
                      <p className="font-mono text-[9px] text-[#D4AF37] uppercase">{b.city}</p>
                      <h4 className="text-sm font-medium text-white">{b.name}</h4>
                      <p className="text-[11px] text-[#B8B8B8]/70 line-clamp-2">{b.address}</p>
                    </div>
                    <div className="pt-2 border-t border-white/[0.07] space-y-1 text-[10.5px] text-[#B8B8B8]/80">
                      {b.hours[0] && (
                        <p className="flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-[#D4AF37]/70" />
                          <span>
                            {b.hours[0].days}: {b.hours[0].time}
                          </span>
                        </p>
                      )}
                      <p className="font-mono text-[#F2D675]">WA {b.whatsapp}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Testimonials Section */}
            <div className="p-6 sm:p-10 border-b border-white/[0.06] bg-[#0E0E0E]">
              <div className="flex items-center justify-between gap-4 mb-5">
                <div>
                  <p className="font-mono text-[9px] tracking-[0.14em] text-[#D4AF37] uppercase">
                    Testimoni Pelanggan
                  </p>
                  <h3 className="mt-1 text-xl font-medium text-white">
                    Kepercayaan yang tumbuh dari pengalaman.
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => triggerClick('menu-testimoni', 'Testimoni')}
                  className="text-xs font-mono text-[#F2D675] hover:underline whitespace-nowrap"
                >
                  Semua testimoni →
                </button>
              </div>

              <div className={`grid gap-4 ${viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'}`}>
                {visibleTestimonials.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-[#D4AF37]/20 bg-[#151515] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: t.rating }, (_, i) => (
                          <Star key={i} className="w-3 h-3 fill-[#D4AF37] text-[#D4AF37]" />
                        ))}
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-white/85 line-clamp-3">
                        &ldquo;{t.quote}&rdquo;
                      </p>
                      <p className="mt-3 border-l border-[#D4AF37]/40 pl-2.5 font-mono text-[10px] text-[#F2D675]/80">
                        {t.highlight}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1 font-medium text-white">
                        {t.name}
                        <BadgeCheck className="w-3 h-3 text-[#D4AF37]" />
                      </span>
                      <span className="text-[#B8B8B8]/60">Cabang {t.branch}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Compact Emaspedia Footer */}
            <footer className="p-6 sm:p-10 bg-[#0B0B0B] text-xs text-[#B8B8B8]/70">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.07]">
                <div>
                  <p className="font-semibold tracking-[0.22em] text-white uppercase">
                    {siteSettings.brandName.toUpperCase()}
                  </p>
                  <p className="mt-1.5 max-w-md text-[11px] leading-relaxed">
                    {siteSettings.description}
                  </p>
                </div>
                <div className="space-y-1 text-[11px] font-mono">
                  <p className="text-white/80">{siteSettings.email}</p>
                  <p className="text-[#F2D675]">{siteSettings.phoneDisplay}</p>
                  <p className="flex items-center gap-1.5 text-[#B8B8B8]/60">
                    <MapPin className="w-3 h-3 text-[#D4AF37]" />
                    {siteSettings.operationalHours}
                  </p>
                </div>
              </div>
              <p className="pt-4 text-[10.5px] text-[#B8B8B8]/40">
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
