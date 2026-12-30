import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, RefreshCw } from 'lucide-react';
import type { GoldKaratPrice, PriceHistoryEntry } from '../types/dashboard';
import { getThemeOption, type ThemeMode } from '../hooks/useTheme';
import { getPriceHistory } from '../services/api';
import { stripPurityPercent } from '../utils/format';
import {
  PRICE_CHART_RANGES,
  buildPriceChartData,
  formatAxisIDR,
  formatPriceIDR,
  formatSignedIDR,
  formatSignedPct,
  formatWibShortDate,
  formatWibTime,
  mergeKaratHistory,
  type PriceChartRange,
  type PriceDeltaBar,
  type PriceLinePoint,
} from '../utils/priceChart';

interface GoldPriceChangeChartProps {
  publishedPrices: GoldKaratPrice[];
  recentHistory: PriceHistoryEntry[];
  theme?: ThemeMode;
}

type ChartViewMode = 'price' | 'delta';

interface TooltipBoxColors {
  bg: string;
  border: string;
  fg: string;
  muted: string;
}

function PriceLineTooltip({
  active,
  payload,
  colors,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: PriceLinePoint }>;
  colors: TooltipBoxColors;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;

  return (
    <div
      className="rounded-lg px-3.5 py-2.5 text-xs max-w-[260px]"
      style={{
        backgroundColor: colors.bg,
        border: `1px solid ${colors.border}`,
        color: colors.fg,
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.14)',
      }}
    >
      <p className="text-[11px]" style={{ color: colors.muted }}>
        {pt.timestamp}
      </p>
      <p className="mt-1 text-sm font-semibold font-mono tabular-nums">
        {formatPriceIDR(pt.price)}
        <span className="text-[11px] font-sans font-normal" style={{ color: colors.muted }}>
          {' '}
          /gr
        </span>
      </p>
      {pt.kind === 'change' && pt.delta !== undefined && (
        <>
          <p className="mt-1 font-mono tabular-nums text-[11px]">
            <span
              className={
                pt.delta > 0
                  ? 'text-positive'
                  : pt.delta < 0
                    ? 'text-danger'
                    : 'text-fg-muted'
              }
            >
              {formatSignedIDR(pt.delta)}
              {pt.deltaPct !== null && pt.deltaPct !== undefined
                ? ` (${formatSignedPct(pt.deltaPct)})`
                : ''}
            </span>
            <span className="font-sans" style={{ color: colors.muted }}>
              {' '}
              vs sebelumnya
            </span>
          </p>
          {(pt.adminName || pt.note) && (
            <div
              className="mt-1.5 pt-1.5 text-[11px] space-y-0.5"
              style={{ borderTop: `1px solid ${colors.border}`, color: colors.muted }}
            >
              {pt.adminName && <p>Oleh {pt.adminName}</p>}
              {pt.note && <p className="line-clamp-2">{pt.note}</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DeltaBarTooltip({
  active,
  payload,
  colors,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: PriceDeltaBar }>;
  colors: TooltipBoxColors;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const bar = payload[0].payload;

  return (
    <div
      className="rounded-lg px-3.5 py-2.5 text-xs max-w-[260px]"
      style={{
        backgroundColor: colors.bg,
        border: `1px solid ${colors.border}`,
        color: colors.fg,
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.14)',
      }}
    >
      <p className="text-[11px]" style={{ color: colors.muted }}>
        {bar.timestamp}
      </p>
      <p
        className={`mt-1 text-sm font-semibold font-mono tabular-nums ${
          bar.delta > 0 ? 'text-positive' : bar.delta < 0 ? 'text-danger' : 'text-fg-muted'
        }`}
      >
        {formatSignedIDR(bar.delta)}
        {bar.deltaPct !== null ? ` (${formatSignedPct(bar.deltaPct)})` : ''}
      </p>
      <p className="mt-1 font-mono tabular-nums text-[11px]" style={{ color: colors.muted }}>
        {formatPriceIDR(bar.oldPrice)} → {formatPriceIDR(bar.newPrice)}
      </p>
      {(bar.adminName || bar.note) && (
        <div
          className="mt-1.5 pt-1.5 text-[11px] space-y-0.5"
          style={{ borderTop: `1px solid ${colors.border}`, color: colors.muted }}
        >
          {bar.adminName && <p>Oleh {bar.adminName}</p>}
          {bar.note && <p className="line-clamp-2">{bar.note}</p>}
        </div>
      )}
    </div>
  );
}

export function GoldPriceChangeChart({
  publishedPrices,
  recentHistory,
  theme = 'light',
}: GoldPriceChangeChartProps) {
  const defaultKaratId =
    publishedPrices.find((p) => p.id === 'lm-antam-2026')?.id ??
    publishedPrices[0]?.id ??
    '';

  const [selectedKaratId, setSelectedKaratId] = useState<string>(defaultKaratId);
  const [range, setRange] = useState<PriceChartRange>('30d');
  const [viewMode, setViewMode] = useState<ChartViewMode>('price');
  const rawGradientId = useId();

  const [remoteHistory, setRemoteHistory] = useState<PriceHistoryEntry[]>([]);
  const [fetchedForKaratId, setFetchedForKaratId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  // Keep selection valid if the active karat is removed from publishedPrices.
  useEffect(() => {
    if (!publishedPrices.some((p) => p.id === selectedKaratId)) {
      setSelectedKaratId(defaultKaratId);
    }
  }, [publishedPrices, selectedKaratId, defaultKaratId]);

  const selectedKarat = useMemo(
    () => publishedPrices.find((p) => p.id === selectedKaratId) ?? publishedPrices[0] ?? null,
    [publishedPrices, selectedKaratId]
  );

  // Signal for refetching full karat history whenever parent receives new audit entries.
  const latestHistorySignature = useMemo(() => {
    const head = recentHistory[0];
    return `${recentHistory.length}:${head?.id ?? ''}:${head?.createdAt ?? 0}`;
  }, [recentHistory]);

  const fetchHistory = useCallback(
    async (karatId: string, signal: AbortSignal) => {
      if (!karatId) return;
      setIsLoading(true);
      setLoadError(null);
      try {
        const rows = await getPriceHistory({ karatId, limit: 500 }, signal);
        if (signal.aborted) return;
        setRemoteHistory(rows);
        setFetchedForKaratId(karatId);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Riwayat harga untuk grafik tidak dapat dimuat.'
        );
      } finally {
        if (!signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!selectedKarat) return;
    const controller = new AbortController();
    void fetchHistory(selectedKarat.id, controller.signal);
    return () => controller.abort();
  }, [selectedKarat, latestHistorySignature, retryToken, fetchHistory]);

  const mergedHistory = useMemo(() => {
    if (!selectedKarat) return [];
    const activeRemote = fetchedForKaratId === selectedKarat.id ? remoteHistory : [];
    return mergeKaratHistory(activeRemote, recentHistory, selectedKarat);
  }, [selectedKarat, fetchedForKaratId, remoteHistory, recentHistory]);

  const chartData = useMemo(() => {
    if (!selectedKarat) return null;
    return buildPriceChartData(selectedKarat, mergedHistory, range);
  }, [selectedKarat, mergedHistory, range]);

  const themeOption = getThemeOption(theme);
  const chartTokens = themeOption.chart;
  const isDarkTheme = themeOption.polarity === 'dark';
  const areaGradientId = `price-change-area-${themeOption.id}-${rawGradientId.replace(/:/g, '')}`;
  const tooltipColors: TooltipBoxColors = {
    bg: chartTokens.tooltipBg,
    border: chartTokens.tooltipBorder,
    fg: chartTokens.tooltipFg,
    muted: chartTokens.tick,
  };

  if (!selectedKarat || !chartData) {
    return null;
  }

  const showInitialSkeleton =
    isLoading && fetchedForKaratId !== selectedKarat.id && mergedHistory.length === 0;
  const showSparseDots = chartData.changeCount > 0 && chartData.changeCount <= 12;
  const cleanPurity = stripPurityPercent(selectedKarat.purityLabel);
  const hasHistoryInRange = chartData.changeCount > 0;
  const deltaPositive = chartData.netChange > 0;
  const deltaNegative = chartData.netChange < 0;

  return (
    <section
      aria-label="Grafik Perubahan Harga Emas"
      className="bg-surface border border-edge rounded-xl overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="px-5 sm:px-6 py-4 bg-card-header border-b border-edge-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-fg leading-snug">
            Perubahan Harga Emas
          </h2>
          <p className="text-xs text-fg-muted mt-0.5 truncate">
            {selectedKarat.karat}
            {cleanPurity ? ` (${cleanPurity})` : ''} · {chartData.rangeMeta.label}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
          <select
            aria-label="Pilih karat untuk grafik perubahan harga"
            value={selectedKarat.id}
            onChange={(e) => setSelectedKaratId(e.target.value)}
            className="h-8 min-w-0 flex-1 sm:flex-none sm:max-w-[200px] px-2.5 text-xs font-medium text-fg bg-surface-input border border-edge rounded-md focus:outline-none focus:ring-2 focus:ring-ring-accent/30 focus:border-ring-accent"
          >
            {publishedPrices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.karat}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Mode tampilan grafik"
            className="inline-flex items-center h-8 p-0.5 bg-surface-inset border border-edge rounded-md shrink-0"
          >
            {(
              [
                { key: 'price', label: 'Harga' },
                { key: 'delta', label: 'Selisih' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                aria-pressed={viewMode === opt.key}
                onClick={() => setViewMode(opt.key)}
                className={`h-full px-2.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                  viewMode === opt.key
                    ? 'bg-surface-elevated text-fg border border-edge'
                    : 'text-fg-muted border border-transparent hover:text-fg'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Rentang waktu grafik harga emas"
            className="inline-flex items-center h-8 p-0.5 bg-surface-inset border border-edge rounded-md shrink-0"
          >
            {PRICE_CHART_RANGES.map((opt) => (
              <button
                key={opt.key}
                type="button"
                aria-pressed={range === opt.key}
                onClick={() => setRange(opt.key)}
                className={`h-full px-2.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                  range === opt.key
                    ? 'bg-surface-elevated text-fg border border-edge'
                    : 'text-fg-muted border border-transparent hover:text-fg'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inline Typographic Summary Strip (no boxed KPI tiles, no icons, tabular figures) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-edge-subtle">
        <div className="col-span-2 sm:col-span-1 order-1 px-5 sm:px-6 py-4 border-b lg:border-b-0 sm:border-r border-edge-subtle min-w-0">
          <p className="text-xs text-fg-muted">Harga terpublikasi</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-fg leading-tight whitespace-nowrap">
            {formatPriceIDR(chartData.currentPrice)}
            <span className="text-xs font-sans font-normal text-fg-muted"> /gr</span>
          </p>
          <p className="mt-1 text-[11px] text-fg-muted">
            Diperbarui {selectedKarat.updatedAt || '—'}
          </p>
        </div>

        <div className="order-2 px-5 sm:px-6 py-4 border-b lg:border-b-0 border-r sm:border-r-0 lg:border-r border-edge-subtle min-w-0">
          <p className="text-xs text-fg-muted">Perubahan periode</p>
          <p
            className={`mt-1 text-lg font-semibold font-mono tabular-nums leading-tight whitespace-nowrap ${
              !hasHistoryInRange
                ? 'text-fg-muted'
                : deltaPositive
                  ? 'text-positive'
                  : deltaNegative
                    ? 'text-danger'
                    : 'text-fg'
            }`}
          >
            {hasHistoryInRange ? formatSignedIDR(chartData.netChange) : 'Rp0'}
          </p>
          <p className="mt-1 text-[11px] text-fg-muted tabular-nums">
            {hasHistoryInRange && chartData.netChangePct !== null
              ? `${formatSignedPct(chartData.netChangePct)} vs awal periode`
              : 'Belum ada pembanding'}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 order-4 sm:order-3 px-5 sm:px-6 py-4 sm:border-r border-edge-subtle min-w-0">
          <p className="text-xs text-fg-muted">Tertinggi · Terendah</p>
          {hasHistoryInRange && chartData.high !== null && chartData.low !== null ? (
            <div className="mt-1 grid grid-cols-2 sm:grid-cols-1 gap-x-4 gap-y-0.5 text-xs font-mono tabular-nums">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-sans text-[11px] text-fg-muted">Tinggi</span>
                <span className="font-medium text-fg whitespace-nowrap">
                  {formatPriceIDR(chartData.high)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-sans text-[11px] text-fg-muted">Rendah</span>
                <span className="font-medium text-fg whitespace-nowrap">
                  {formatPriceIDR(chartData.low)}
                </span>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-1 text-lg font-medium text-fg-faint leading-tight">—</p>
              <p className="mt-1 text-[11px] text-fg-muted">
                Menunggu pembaruan harga
              </p>
            </>
          )}
        </div>

        <div className="order-3 sm:order-4 px-5 sm:px-6 py-4 border-b sm:border-b-0 border-edge-subtle min-w-0">
          <p className="text-xs text-fg-muted">Pembaruan tercatat</p>
          <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-fg leading-tight">
            {chartData.changeCount}
            <span className="text-xs font-sans font-normal text-fg-muted"> kali</span>
          </p>
          <p className="mt-1 text-[11px] text-fg-muted">
            {chartData.rangeMeta.windowLabel}
          </p>
        </div>
      </div>

      {/* Inline Error Banner (keeps chart frame intact) */}
      {loadError && (
        <div
          role="alert"
          className="px-5 sm:px-6 py-2.5 bg-danger-soft border-b border-danger-border flex items-center justify-between gap-3 text-xs text-danger"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Gagal memuat riwayat lengkap: {loadError}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="inline-flex items-center gap-1 font-medium underline underline-offset-2 shrink-0 hover:opacity-80"
          >
            <RefreshCw className="w-3 h-3" />
            Coba lagi
          </button>
        </div>
      )}

      {/* Plot Body */}
      <div className="px-4 sm:px-6 pt-5 pb-4">
        {showInitialSkeleton ? (
          <div
            className="h-[264px] w-full flex flex-col justify-between py-3"
            aria-busy="true"
            aria-label="Memuat grafik perubahan harga emas"
          >
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="w-full h-px bg-edge-subtle" />
            ))}
          </div>
        ) : viewMode === 'price' ? (
          <div className="h-[264px] sm:h-[288px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={chartData.linePoints}
                margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id={areaGradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={chartTokens.primary}
                      stopOpacity={isDarkTheme ? 0.30 : 0.22}
                    />
                    <stop
                      offset="60%"
                      stopColor={chartTokens.primary}
                      stopOpacity={isDarkTheme ? 0.10 : 0.06}
                    />
                    <stop offset="100%" stopColor={chartTokens.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke={chartTokens.grid}
                  strokeOpacity={0.75}
                />
                <XAxis
                  type="number"
                  dataKey="t"
                  domain={chartData.timeDomain}
                  ticks={chartData.timeTicks}
                  tickFormatter={(val: number) =>
                    chartData.isShortSpan ? formatWibTime(val) : formatWibShortDate(val)
                  }
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTokens.tick, fontSize: 11.5 }}
                  tickMargin={10}
                  minTickGap={36}
                />
                <YAxis
                  domain={chartData.priceScale.domain}
                  ticks={chartData.priceScale.ticks}
                  tickFormatter={(val: number) =>
                    formatAxisIDR(val, chartData.priceScale.step, false)
                  }
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTokens.tick, fontSize: 11.5 }}
                  width={60}
                />
                {hasHistoryInRange && (
                  <ReferenceLine
                    y={chartData.openingPrice}
                    stroke={chartTokens.secondary}
                    strokeDasharray="3 3"
                    strokeOpacity={0.75}
                    label={{
                      value: 'Awal',
                      position: 'insideTopRight',
                      fill: chartTokens.tick,
                      fontSize: 11,
                    }}
                  />
                )}
                <Tooltip
                  cursor={{
                    stroke: chartTokens.secondary,
                    strokeDasharray: '3 3',
                    strokeOpacity: 0.65,
                  }}
                  content={<PriceLineTooltip colors={tooltipColors} />}
                />
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke={chartTokens.primary}
                  strokeWidth={2.2}
                  fill={`url(#${areaGradientId})`}
                  isAnimationActive={false}
                  dot={
                    showSparseDots
                      ? (props) => {
                          const { cx, cy, payload, index } = props;
                          if (
                            payload?.kind !== 'change' ||
                            typeof cx !== 'number' ||
                            typeof cy !== 'number'
                          ) {
                            return <g key={`empty-${index}`} />;
                          }
                          return (
                            <circle
                              key={`change-dot-${index}`}
                              cx={cx}
                              cy={cy}
                              r={3.5}
                              fill={chartTokens.primary}
                              stroke="var(--theme-surface)"
                              strokeWidth={2}
                            />
                          );
                        }
                      : false
                  }
                  activeDot={{
                    r: 5,
                    fill: chartTokens.primary,
                    stroke: 'var(--theme-surface)',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : chartData.deltaBars.length === 0 ? (
          <div className="h-[264px] sm:h-[288px] w-full flex flex-col justify-center">
            <div className="w-full h-px bg-edge-strong" />
            <p className="mt-4 text-center text-xs text-fg-muted">
              Belum ada selisih perubahan harga tercatat untuk {selectedKarat.karat}{' '}
              {chartData.rangeMeta.windowLabel}.
            </p>
          </div>
        ) : (
          <div className="h-[264px] sm:h-[288px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={chartData.deltaBars}
                margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke={chartTokens.grid}
                  strokeOpacity={0.75}
                />
                <XAxis
                  dataKey="shortLabel"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTokens.tick, fontSize: 11.5 }}
                  tickMargin={10}
                  minTickGap={16}
                />
                <YAxis
                  domain={chartData.deltaScale.domain}
                  ticks={chartData.deltaScale.ticks}
                  tickFormatter={(val: number) =>
                    formatAxisIDR(val, chartData.deltaScale.step, true)
                  }
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTokens.tick, fontSize: 11.5 }}
                  width={60}
                />
                <ReferenceLine y={0} stroke={chartTokens.tick} strokeOpacity={0.6} strokeWidth={1} />
                <Tooltip
                  cursor={{ fill: 'var(--theme-surface-hover)' }}
                  content={<DeltaBarTooltip colors={tooltipColors} />}
                />
                <Bar
                  dataKey="delta"
                  maxBarSize={36}
                  radius={0}
                  isAnimationActive={false}
                >
                  {chartData.deltaBars.map((bar) => (
                    <Cell
                      key={bar.id}
                      fill={
                        bar.delta > 0
                          ? 'var(--theme-positive)'
                          : 'var(--theme-danger)'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Quiet Factual Caption Footnote */}
        <div className="mt-3 pt-3 border-t border-edge-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-fg-muted">
          <p>
            {hasHistoryInRange && chartData.latestChange ? (
              <>
                Sumber riwayat publikasi aktual ({chartData.changeCount} perubahan).
                {chartData.changeCount === 1
                  ? ' Publikasikan pembaruan berikutnya untuk memperpanjang tren.'
                  : ` Perubahan terakhir ${chartData.latestChange.timestamp}.`}
              </>
            ) : (
              <>
                Belum ada perubahan harga tercatat untuk {selectedKarat.karat}{' '}
                {chartData.rangeMeta.windowLabel}. Garis datar menunjukkan harga publik saat ini{' '}
                <span className="font-mono tabular-nums text-fg">
                  {formatPriceIDR(chartData.currentPrice)}
                </span>
                /gr.
              </>
            )}
          </p>
          {isLoading && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-fg-faint shrink-0">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Menyinkronkan riwayat
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
