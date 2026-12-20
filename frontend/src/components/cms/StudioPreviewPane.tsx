import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  EyeOff,
  Globe,
  Monitor,
  RefreshCw,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { SITE_ROUTES, type SiteCustomization, type SiteRoute } from '../../data/siteCustomization';
import type { HeroContentConfig, SiteSettings } from '../../types/dashboard';

export const PUBLIC_WEB_URL =
  (import.meta.env.VITE_PUBLIC_WEB_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:5173';

export function resolvePublicWebOrigin(baseUrl: string = PUBLIC_WEB_URL): string {
  try {
    return new URL(baseUrl, window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
}

const PREVIEW_ROUTES = SITE_ROUTES.filter((r): r is Exclude<SiteRoute, '*'> => r !== '*');

const ROUTE_LABELS: Record<Exclude<SiteRoute, '*'>, string> = {
  '/': 'Beranda (/)',
  '/harga-emas': 'Harga Emas (/harga-emas)',
  '/kalkulator': 'Kalkulator (/kalkulator)',
  '/testimoni': 'Testimoni (/testimoni)',
  '/lokasi-cabang': 'Lokasi Cabang (/lokasi-cabang)',
  '/tentang': 'Tentang Kami (/tentang)',
  '/kontak': 'Kontak (/kontak)',
};

const DESKTOP_LOGICAL_WIDTH = 1440;
const MOBILE_LOGICAL_WIDTH = 390;

interface StudioPreviewPaneProps {
  customization: SiteCustomization;
  hero: HeroContentConfig;
  site: SiteSettings;
  syncVersion: number;
  onCollapse?: () => void;
  onOpenFullPreview?: () => void;
}

function StudioPreviewPaneInner({
  customization,
  hero,
  site,
  syncVersion,
  onCollapse,
  onOpenFullPreview,
}: StudioPreviewPaneProps) {
  const deferredCustomization = useDeferredValue(customization);
  const deferredHero = useDeferredValue(hero);
  const deferredSite = useDeferredValue(site);
  const isStale =
    customization !== deferredCustomization ||
    hero !== deferredHero ||
    site !== deferredSite;

  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [activeRoute, setActiveRoute] = useState<Exclude<SiteRoute, '*'>>('/');
  const [liveStatus, setLiveStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [iframeReady, setIframeReady] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [stageWidth, setStageWidth] = useState(420);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const targetOrigin = useMemo(() => resolvePublicWebOrigin(PUBLIC_WEB_URL), []);
  const iframeSrc = `${PUBLIC_WEB_URL}${activeRoute}`;

  const latestPayloadRef = useRef({
    customization: deferredCustomization,
    hero: deferredHero,
    site: deferredSite,
  });

  latestPayloadRef.current = {
    customization: deferredCustomization,
    hero: deferredHero,
    site: deferredSite,
  };

  const sendDraftToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        {
          type: 'emaspedia:preview-draft',
          payload: latestPayloadRef.current,
        },
        targetOrigin
      );
    } catch {
      // Ignore cross-origin postMessage errors if iframe is navigating or unreachable
    }
  }, [targetOrigin]);

  const probeLiveSite = useCallback(async () => {
    setLiveStatus('checking');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    try {
      await fetch(PUBLIC_WEB_URL, {
        mode: 'no-cors',
        signal: controller.signal,
      });
      setLiveStatus('online');
    } catch {
      setLiveStatus('offline');
      setIframeReady(false);
    } finally {
      window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    void probeLiveSite();
  }, [probeLiveSite]);

  // Measure preview stage width for responsive CSS transform scaling
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.floor(el.clientWidth);
      if (next > 0) setStageWidth(next);
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Listen for emaspedia:preview-ready from iframe (validate origin)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== targetOrigin) return;
      const data = event.data as { type?: unknown } | null;
      if (data && typeof data === 'object' && data.type === 'emaspedia:preview-ready') {
        setIframeReady(true);
        setLiveStatus('online');
        sendDraftToIframe();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [targetOrigin, sendDraftToIframe]);

  // Debounced (~150ms) live draft streaming on changes
  useEffect(() => {
    if (liveStatus !== 'online') return;
    const timer = window.setTimeout(() => {
      sendDraftToIframe();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [
    deferredCustomization,
    deferredHero,
    deferredSite,
    activeRoute,
    iframeKey,
    liveStatus,
    sendDraftToIframe,
  ]);

  // Keep existing emaspedia:refresh after save
  useEffect(() => {
    if (syncVersion <= 0 || liveStatus !== 'online') return;
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'emaspedia:refresh' },
        targetOrigin
      );
    } catch {
      // Ignore postMessage errors
    }
    const timer = window.setTimeout(() => {
      sendDraftToIframe();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [syncVersion, liveStatus, targetOrigin, sendDraftToIframe]);

  const handleReload = () => {
    setIframeReady(false);
    setIframeKey((k) => k + 1);
    if (liveStatus === 'offline') {
      void probeLiveSite();
    }
  };

  const logicalWidth =
    viewport === 'desktop' ? DESKTOP_LOGICAL_WIDTH : MOBILE_LOGICAL_WIDTH;
  const scale = stageWidth > 0 ? Math.min(1, stageWidth / logicalWidth) : 0.3;
  const targetVisualHeight = viewport === 'desktop' ? 540 : 650;
  const logicalHeight = Math.max(
    viewport === 'desktop' ? 900 : 650,
    Math.round(targetVisualHeight / Math.max(scale, 0.2))
  );
  const scaledWidth = Math.max(1, Math.round(logicalWidth * scale));
  const scaledHeight = Math.max(1, Math.round(logicalHeight * scale));

  const enabledSectionsCount = deferredCustomization.home.sections.filter(
    (s) => s.enabled
  ).length;
  const activeRouteTitle =
    deferredCustomization.seo.routeTitles[activeRoute] || site.brandName;

  return (
    <aside
      aria-label="Pratinjau live Website Studio"
      className="bg-surface border border-edge rounded-xl overflow-hidden card-elevated"
    >
      {/* Pane Header */}
      <div className="px-4 py-3 bg-card-header border-b border-edge-subtle space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="w-4 h-4 text-accent-ink shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-fg truncate">
              Pratinjau Live Draf
            </span>
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded-full border shrink-0 ${
                liveStatus === 'online'
                  ? 'bg-positive-soft text-positive border-positive-border'
                  : liveStatus === 'checking'
                    ? 'bg-surface-inset text-fg-muted border-edge'
                    : 'bg-danger-soft text-danger border-danger-border'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  liveStatus === 'online'
                    ? 'bg-positive'
                    : liveStatus === 'checking'
                      ? 'bg-fg-faint'
                      : 'bg-danger'
                }`}
                aria-hidden="true"
              />
              {liveStatus === 'online'
                ? isStale
                  ? 'Menyelaraskan...'
                  : iframeReady
                    ? 'Live'
                    : 'Memuat'
                : liveStatus === 'checking'
                  ? 'Memeriksa'
                  : 'Offline'}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleReload}
              aria-label="Muat ulang pratinjau live"
              title="Muat ulang pratinjau"
              className="p-1.5 text-fg-muted hover:text-fg hover:bg-surface-hover rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <a
              href={iframeSrc}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka halaman pratinjau di tab baru"
              title="Buka di tab baru"
              className="p-1.5 text-fg-muted hover:text-fg hover:bg-surface-hover rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {onCollapse && (
              <button
                type="button"
                onClick={onCollapse}
                aria-label="Sembunyikan panel pratinjau"
                title="Sembunyikan pratinjau"
                className="p-1.5 text-fg-muted hover:text-fg hover:bg-surface-hover rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Controls: Viewport Toggle + Route Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Ukuran layar pratinjau"
            className="inline-flex items-center p-0.5 bg-surface-inset border border-edge rounded-lg shrink-0"
          >
            <button
              type="button"
              aria-pressed={viewport === 'desktop'}
              onClick={() => setViewport('desktop')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                viewport === 'desktop'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Monitor className="w-3 h-3" />
              Desktop
            </button>
            <button
              type="button"
              aria-pressed={viewport === 'mobile'}
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                viewport === 'mobile'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              Seluler
            </button>
          </div>

          <select
            value={activeRoute}
            onChange={(e) => {
              setIframeReady(false);
              setActiveRoute(e.target.value as Exclude<SiteRoute, '*'>);
            }}
            aria-label="Pilih rute halaman pratinjau"
            className="flex-1 min-w-[140px] h-8 px-2.5 text-xs bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
          >
            {PREVIEW_ROUTES.map((route) => (
              <option key={route} value={route}>
                {ROUTE_LABELS[route]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stage Area */}
      <div className="p-3 bg-surface-inset/70">
        <div ref={stageRef} className="w-full overflow-hidden">
          {liveStatus === 'offline' ? (
            <div className="rounded-xl border border-edge bg-surface p-5 text-center space-y-4">
              <div className="w-10 h-10 rounded-full bg-surface-inset border border-edge text-fg-muted flex items-center justify-center mx-auto">
                <WifiOff className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-fg">
                  Pratinjau Website Publik Tidak Terjangkau
                </h3>
                <p className="text-xs text-fg-muted leading-relaxed">
                  Server website publik di{' '}
                  <code className="font-mono px-1 py-0.5 rounded bg-surface-inset border border-edge text-fg-secondary">
                    {PUBLIC_WEB_URL}
                  </code>{' '}
                  sedang tidak aktif. Perubahan draf tetap tersimpan di editor dan dapat diterbitkan seperti biasa.
                </p>
              </div>

              {/* Compact Draft Summary while offline */}
              <div className="rounded-lg border border-edge-subtle bg-surface-inset p-3 text-left space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg-muted">Judul Rute ({activeRoute})</span>
                  <span className="font-medium text-fg truncate max-w-[190px]">
                    {activeRouteTitle}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg-muted">Tema Default Publik</span>
                  <span className="font-mono text-accent-ink">
                    {deferredCustomization.appearance.defaultTheme}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg-muted">Seksi Beranda Aktif</span>
                  <span className="font-mono text-fg-secondary">
                    {enabledSectionsCount}/{deferredCustomization.home.sections.length}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void probeLiveSite()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-accent-ink bg-accent-soft border border-accent-border rounded-lg hover:bg-surface-active transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Coba Hubungkan Ulang
                </button>
                {onOpenFullPreview && (
                  <button
                    type="button"
                    onClick={onOpenFullPreview}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-fg-secondary bg-surface-input border border-edge rounded-lg hover:bg-surface-hover transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    Pratinjau Terintegrasi
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-1 text-[10.5px] font-mono text-fg-faint">
                <span className="truncate">{iframeSrc}</span>
                <span className="shrink-0">
                  {logicalWidth}px · {Math.round(scale * 100)}%
                </span>
              </div>

              <div
                className={`mx-auto overflow-hidden border border-edge bg-surface shadow-sm ${
                  viewport === 'mobile' ? 'rounded-[22px] border-[4px] border-edge-strong' : 'rounded-lg'
                }`}
                style={{ width: scaledWidth, height: scaledHeight }}
              >
                <iframe
                  key={`${iframeSrc}-${iframeKey}`}
                  ref={iframeRef}
                  src={iframeSrc}
                  title="Pratinjau Live Website Emaspedia"
                  onLoad={sendDraftToIframe}
                  style={{
                    width: logicalWidth,
                    height: logicalHeight,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top left',
                  }}
                  className="block border-0 bg-surface"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

export const StudioPreviewPane = memo(StudioPreviewPaneInner);
