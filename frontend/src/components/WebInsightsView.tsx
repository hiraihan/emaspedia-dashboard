import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  Smartphone,
  Monitor,
  Minus,
} from 'lucide-react';
import type {
  InsightsResponse,
  LiveEventLog,
  TimeRangeKey,
  TrafficChannel,
} from '../types/dashboard';
import { getThemeOption, type ThemeMode } from '../hooks/useTheme';
import { downloadInsightsCSV, getInsights } from '../services/api';
import { formatDuration, formatNumberID } from '../utils/format';

interface WebInsightsViewProps {
  initialInsights: InsightsResponse;
  liveEvents: LiveEventLog[];
  refreshKey: number;
  isDark: boolean;
  theme?: ThemeMode;
  onOpenPreview: () => void;
}

export function WebInsightsView({
  initialInsights,
  liveEvents,
  refreshKey,
  isDark,
  theme,
  onOpenPreview,
}: WebInsightsViewProps) {
  const [range, setRange] = useState<TimeRangeKey>(initialInsights.range);
  const [channel, setChannel] = useState<TrafficChannel>(initialInsights.channel);
  const [insights, setInsights] = useState<InsightsResponse>(initialInsights);
  const [isFetching, setIsFetching] = useState(false);

  const [chartMode, setChartMode] = useState<'traffic' | 'conversion'>('traffic');
  const [searchMenu, setSearchMenu] = useState('');
  const [sortBy, setSortBy] = useState<'clicks' | 'growth' | 'duration'>('clicks');
  const [selectedMenuId, setSelectedMenuId] = useState<string>(
    initialInsights.menus[0]?.id ?? 'menu-harga'
  );
  const lastFetchedAtRef = useRef(0);

  useEffect(() => {
    setInsights(initialInsights);
  }, [initialInsights]);

  const fetchLatestInsights = useCallback(
    async (options?: { signal?: AbortSignal; silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (!silent) {
        setIsFetching(true);
      }
      try {
        const res = await getInsights({ range, channel }, options?.signal);
        setInsights(res);
        lastFetchedAtRef.current = Date.now();
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error('Failed to fetch insights:', err);
        }
      } finally {
        if (!silent && !options?.signal?.aborted) {
          setIsFetching(false);
        }
      }
    },
    [range, channel]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchLatestInsights({ signal: controller.signal });
    return () => controller.abort();
  }, [fetchLatestInsights, refreshKey]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetchedAtRef.current >= 1_000) {
        void fetchLatestInsights({ silent: true });
      }
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchLatestInsights({ silent: true });
      }
    }, 30_000);
    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.clearInterval(intervalId);
    };
  }, [fetchLatestInsights]);

  const computedMenus = useMemo(() => {
    const q = searchMenu.trim().toLowerCase();
    return insights.menus
      .filter((m) => {
        if (!q) return true;
        return (
          m.label.toLowerCase().includes(q) ||
          m.path.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'growth') return b.growthPct - a.growthPct;
        if (sortBy === 'duration') return b.avgDurationSec - a.avgDurationSec;
        return b.scaledClicks - a.scaledClicks;
      });
  }, [insights.menus, searchMenu, sortBy]);

  const selectedMenu =
    computedMenus.find((m) => m.id === selectedMenuId) ?? computedMenus[0] ?? null;

  const displayedLiveEvents = insights.liveEvents.length > 0 ? insights.liveEvents : liveEvents;
  const chartData = insights.series;
  const totals = insights.totals;

  // Dynamic Recharts theme tokens driven by the active 17-theme preset
  const activeTheme = theme ?? (isDark ? 'dark' : 'light');
  const themeOption = getThemeOption(activeTheme);
  const chart = themeOption.chart;
  const chartIsDark = themeOption.polarity === 'dark';
  const gridStroke = chart.grid;
  const tickFill = chart.tick;
  const primaryStroke = chart.primary;
  const secondaryStroke = chart.secondary;
  const primaryBarFill = chart.bar;
  const secondaryBarFill = chart.barSecondary;
  const tooltipStyle = {
    backgroundColor: chart.tooltipBg,
    border: `1px solid ${chart.tooltipBorder}`,
    borderRadius: '8px',
    color: chart.tooltipFg,
    fontSize: '12px',
    padding: '10px 14px',
  };

  const handleExportCSV = () => {
    void downloadInsightsCSV(range, channel, searchMenu, sortBy).catch(() => {
      // Export failure is silent/non-fatal in UI
    });
  };

  return (
    <div className="space-y-8">
      {/* Section Header & Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-edge">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            Ringkasan Insight Website
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Pantau jumlah pengunjung, menu navigasi paling banyak diklik, serta interaksi pengecekan harga emas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Timeframe segmented control */}
          <div
            className="inline-flex items-center p-1 bg-surface-inset border border-edge rounded-lg"
            role="group"
            aria-label="Rentang waktu analitik"
          >
            {insights.ranges.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  range === opt.key
                    ? 'bg-surface-elevated text-accent-ink shadow-xs border border-accent-border'
                    : 'text-fg-muted hover:text-fg border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Channel filter select */}
          <select
            aria-label="Filter kanal trafik"
            value={channel}
            onChange={(e) => setChannel(e.target.value as TrafficChannel)}
            className="h-9 px-3 text-xs font-medium text-fg bg-surface-input border border-edge rounded-lg focus:outline-none focus:ring-2 focus:ring-ring-accent/30 focus:border-ring-accent"
          >
            {insights.channels.map((ch) => (
              <option key={ch.key} value={ch.key}>
                {ch.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void fetchLatestInsights()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-fg-secondary bg-surface-input border border-edge rounded-lg hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-accent-ink bg-surface-input border border-accent-border rounded-lg hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip — Elevated with top accent edge & primary/secondary/positive hierarchy */}
      <section
        aria-label="Metrik Utama Pengunjung"
        className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-edge card-elevated overflow-hidden transition-opacity ${
          isFetching ? 'opacity-80' : 'opacity-100'
        }`}
      >
        <div className="p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-fg-muted">Total Pengunjung Website</p>
            <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-fg font-mono tabular-nums">
            {formatNumberID(totals.visitors)}
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            {totals.visitorsDeltaPct > 0 ? (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-positive-soft border border-positive-border font-medium text-positive tabular-nums">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +{totals.visitorsDeltaPct.toFixed(1).replace('.', ',')}%
              </span>
            ) : totals.visitorsDeltaPct < 0 ? (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-danger-soft border border-danger-border font-medium text-danger tabular-nums">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {totals.visitorsDeltaPct.toFixed(1).replace('.', ',')}%
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 font-medium text-fg-faint tabular-nums">
                <Minus className="w-3.5 h-3.5" />
                0,0%
              </span>
            )}
            <span className="text-fg-faint" aria-hidden="true">·</span>
            <span className="text-fg-faint">vs periode sebelumnya</span>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-fg-muted">Total Klik Menu &amp; Navigasi</p>
            <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-secondary-ink font-mono tabular-nums">
            {formatNumberID(totals.totalClicks)}
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-fg-faint">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-secondary-soft border border-secondary-border font-mono tabular-nums font-medium text-secondary-ink">
              {totals.avgClicksPerVisit.toFixed(2).replace('.', ',')}
            </span>
            <span>klik rata-rata per kunjungan</span>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-fg-muted">Cek Tabel Harga Emas</p>
            <span className="w-2 h-2 rounded-full bg-accent-solid shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-accent-ink font-mono tabular-nums">
            {formatNumberID(totals.priceChecks)}
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-accent-soft border border-accent-border font-medium text-accent-ink tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5 text-accent" />
              {totals.visitors > 0
                ? ((totals.priceChecks / totals.visitors) * 100).toFixed(1).replace('.', ',')
                : '0'}
              %
            </span>
            <span className="text-fg-faint" aria-hidden="true">·</span>
            <span className="text-fg-faint">dari total pengunjung</span>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-fg-muted">Klik Konsultasi WhatsApp</p>
            <span className="w-2 h-2 rounded-full bg-positive shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-fg font-mono tabular-nums">
            {formatNumberID(totals.whatsappLeads)}
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-positive-soft border border-positive-border font-mono tabular-nums font-medium text-positive">
              {totals.waConvRate.toFixed(1).replace('.', ',')}%
            </span>
            <span className="text-fg-faint" aria-hidden="true">·</span>
            <span className="text-fg-faint">rasio konversi ke admin</span>
          </div>
        </div>
      </section>

      {/* Main Traffic & Clicks Chart */}
      <section className="bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl overflow-hidden card-elevated">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5 bg-card-header border-b border-edge-subtle">
          <div>
            <h2 className="text-base font-semibold text-fg">
              {chartMode === 'traffic'
                ? 'Tren Pengunjung Website & Klik Menu'
                : 'Perbandingan Cek Harga Emas & Klik WhatsApp'}
            </h2>
            <p className="text-xs text-fg-muted mt-0.5">
              Periode {insights.rangeLabel} · Kanal {insights.channelLabel}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-4 text-xs text-fg-muted">
              {chartMode === 'traffic' ? (
                <>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2.5 h-1 rounded-full inline-block"
                      style={{ backgroundColor: primaryStroke }}
                    />
                    Klik Menu
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2.5 h-1 rounded-full inline-block"
                      style={{ backgroundColor: secondaryStroke }}
                    />
                    Pengunjung Unik
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] inline-block"
                      style={{ backgroundColor: primaryBarFill }}
                    />
                    Cek Harga Emas
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] inline-block"
                      style={{ backgroundColor: secondaryBarFill }}
                    />
                    Klik WhatsApp
                  </span>
                </>
              )}
            </div>

            <div className="inline-flex items-center p-1 bg-surface-inset border border-edge rounded-lg">
              <button
                type="button"
                onClick={() => setChartMode('traffic')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'traffic'
                    ? 'bg-surface-elevated text-accent-ink shadow-xs border border-accent-border'
                    : 'text-fg-muted hover:text-fg border border-transparent'
                }`}
              >
                Kunjungan &amp; Klik
              </button>
              <button
                type="button"
                onClick={() => setChartMode('conversion')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'conversion'
                    ? 'bg-surface-elevated text-accent-ink shadow-xs border border-accent-border'
                    : 'text-fg-muted hover:text-fg border border-transparent'
                }`}
              >
                Minat Beli
              </button>
            </div>
          </div>
        </div>

        <div className="p-6">
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'traffic' ? (
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="themeClicksFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryStroke} stopOpacity={chartIsDark ? 0.30 : 0.22} />
                    <stop offset="95%" stopColor={primaryStroke} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="themeVisitorsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={secondaryStroke} stopOpacity={chartIsDark ? 0.22 : 0.15} />
                    <stop offset="95%" stopColor={secondaryStroke} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickFill, fontSize: 12 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickFill, fontSize: 12, fontFamily: 'JetBrains Mono' }}
                  width={54}
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `${(val / 1000).toFixed(1)}rb` : String(val)
                  }
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{ fontFamily: 'JetBrains Mono', padding: '2px 0' }}
                  labelStyle={{ color: tickFill, marginBottom: '4px', fontWeight: 500 }}
                  formatter={(value, name) => [
                    formatNumberID(Number(value ?? 0)),
                    name === 'menuClicks' ? 'Klik Menu' : 'Pengunjung Unik',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="menuClicks"
                  stroke={primaryStroke}
                  strokeWidth={2}
                  fill="url(#themeClicksFill)"
                  activeDot={{
                    r: 5,
                    fill: primaryStroke,
                    stroke: 'var(--theme-surface)',
                    strokeWidth: 2,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="visitors"
                  stroke={secondaryStroke}
                  strokeWidth={2}
                  fill="url(#themeVisitorsFill)"
                  activeDot={{
                    r: 5,
                    fill: secondaryStroke,
                    stroke: 'var(--theme-surface)',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            ) : (
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickFill, fontSize: 12 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickFill, fontSize: 12, fontFamily: 'JetBrains Mono' }}
                  width={54}
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `${(val / 1000).toFixed(1)}rb` : String(val)
                  }
                />
                <Tooltip
                  cursor={{ fill: 'var(--theme-accent-soft)' }}
                  contentStyle={tooltipStyle}
                  itemStyle={{ fontFamily: 'JetBrains Mono', padding: '2px 0' }}
                  labelStyle={{ color: tickFill, marginBottom: '4px', fontWeight: 500 }}
                  formatter={(value, name) => [
                    formatNumberID(Number(value ?? 0)),
                    name === 'priceChecks' ? 'Cek Harga Emas' : 'Klik WhatsApp',
                  ]}
                />
                <Bar dataKey="priceChecks" fill={primaryBarFill} radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="whatsappLeads" fill={secondaryBarFill} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
        </div>
      </section>

      {/* Menu Click Analytics Table + Selected Menu Inspector */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Ranked Menu Clicks Table */}
        <div className="xl:col-span-8 bg-surface border border-edge rounded-xl overflow-hidden card-elevated">
          <div className="p-6 pb-4 bg-card-header border-b border-edge-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Performa Klik Menu Website
              </h2>
              <p className="text-xs text-fg-muted mt-0.5">
                Pilih salah satu menu untuk melihat distribusi perangkat dan interaksi terpopuler.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-fg-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchMenu}
                  onChange={(e) => setSearchMenu(e.target.value)}
                  placeholder="Cari menu..."
                  aria-label="Cari menu website"
                  className="h-8 pl-8 pr-3 w-44 text-xs bg-surface-input border border-edge rounded-lg text-fg placeholder:text-fg-faint focus:outline-none focus:bg-surface-elevated focus:border-ring-accent"
                />
              </div>
              <select
                aria-label="Urutkan performa menu"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'clicks' | 'growth' | 'duration')}
                className="h-8 px-2.5 text-xs text-fg bg-surface-input border border-edge rounded-lg focus:outline-none focus:border-ring-accent"
              >
                <option value="clicks">Klik Tertinggi</option>
                <option value="growth">Pertumbuhan</option>
                <option value="duration">Durasi Terlama</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-edge-subtle text-xs font-medium text-fg-muted bg-surface-table-head">
                  <th className="py-3 pl-6 pr-3">Menu Navigasi</th>
                  <th className="py-3 px-3 text-right">Jumlah Klik</th>
                  <th className="py-3 px-3 w-40">Proporsi</th>
                  <th className="py-3 px-3 text-right">Tren</th>
                  <th className="py-3 pl-3 pr-6 text-right">Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle text-sm">
                {computedMenus.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-sm text-fg-muted">
                      Tidak ada menu yang cocok dengan pencarian &ldquo;{searchMenu}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  computedMenus.map((item) => {
                    const isSelected = selectedMenu?.id === item.id;
                    const isPositive = item.growthPct > 0.5;
                    const isNegative = item.growthPct < -0.5;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedMenuId(item.id)}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-surface-active'
                            : 'hover:bg-surface-hover'
                        }`}
                      >
                        <td className="py-3.5 pl-6 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-fg">
                              {item.label}
                            </span>
                            {item.liveBonus > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] font-mono font-medium rounded bg-accent-soft text-accent-ink border border-accent-border">
                                +{item.liveBonus} baru
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-fg-faint mt-0.5 flex items-center gap-1.5">
                            <span className="font-mono text-[11px]">{item.path}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex px-1.5 py-0.25 text-[10px] font-medium rounded bg-secondary-soft text-secondary-ink border border-secondary-border">
                              {item.category}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-fg">
                          {formatNumberID(item.scaledClicks)}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-1.5 bg-surface-inset rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-accent-solid to-secondary rounded-full transition-all duration-300"
                                style={{ width: `${Math.min(100, item.sharePct * 2.2)}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums text-fg-muted w-10 text-right">
                              {item.sharePct.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs">
                          <span
                            className={`inline-flex items-center justify-end gap-0.5 font-medium ${
                              isPositive
                                ? 'text-positive'
                                : isNegative
                                  ? 'text-danger'
                                  : 'text-fg-faint'
                            }`}
                          >
                            {isPositive ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : isNegative ? (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            ) : (
                              <Minus className="w-3 h-3" />
                            )}
                            {item.growthPct > 0 ? '+' : ''}
                            {item.growthPct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums text-xs text-fg-muted">
                          {formatDuration(item.avgDurationSec)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 4 cols: Selected Menu Detail + Live Preview Event Stream */}
        <div className="xl:col-span-4 bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl divide-y divide-edge overflow-hidden card-elevated">
          {selectedMenu && (
            <div className="p-6 space-y-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-fg-muted">Detail Menu</p>
                  <span className="inline-flex px-2 py-0.5 text-[10px] font-medium rounded bg-secondary-soft text-secondary-ink border border-secondary-border">
                    {selectedMenu.category}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-fg mt-1.5">
                  {selectedMenu.label}
                </h3>
                <p className="text-xs font-mono text-fg-faint mt-0.5">
                  {selectedMenu.path}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-edge-subtle">
                <div>
                  <p className="text-xs text-fg-muted">Total Klik</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-fg mt-1">
                    {formatNumberID(selectedMenu.scaledClicks)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-fg-muted">Kontribusi Klik</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-accent-ink mt-1">
                    {selectedMenu.sharePct.toFixed(1)}%
                  </p>
                </div>
              </div>

              {/* Mobile vs Desktop breakdown */}
              <div className="space-y-2.5 pt-2 border-t border-edge-subtle">
                {selectedMenu.scaledClicks === 0 && selectedMenu.mobileSharePct === 0 ? (
                  <>
                    <div className="flex items-center justify-between text-xs text-fg-faint">
                      <span>Distribusi Perangkat</span>
                      <span>Belum ada data perangkat</span>
                    </div>
                    <div className="h-2 w-full bg-surface-inset rounded-full overflow-hidden" />
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs text-fg-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-accent" />
                        Seluler ({selectedMenu.mobileSharePct}%)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5 text-secondary" />
                        Desktop ({100 - selectedMenu.mobileSharePct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-surface-inset rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-accent-solid"
                        style={{ width: `${selectedMenu.mobileSharePct}%` }}
                      />
                      <div
                        className="h-full bg-secondary"
                        style={{ width: `${100 - selectedMenu.mobileSharePct}%` }}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="pt-2 border-t border-edge-subtle">
                <p className="text-xs text-fg-muted">
                  Interaksi Lanjutan Terbanyak
                </p>
                <p className="text-sm font-medium text-fg mt-1">
                  {selectedMenu.topSubAction}
                </p>
              </div>
            </div>
          )}

          {/* Live click simulation feed from Storefront Preview */}
          <div className="p-6 space-y-3 bg-card-header/40">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-fg">
                Aktivitas Pengunjung Live
              </h4>
              <button
                type="button"
                onClick={onOpenPreview}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:opacity-80 whitespace-nowrap shrink-0"
              >
                Uji di Web
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {displayedLiveEvents.length === 0 ? (
              <p className="text-xs text-fg-muted leading-relaxed">
                Belum ada aktivitas pengunjung tercatat. Kunjungi website Emaspedia atau gunakan{' '}
                <button
                  type="button"
                  onClick={onOpenPreview}
                  className="underline text-accent-ink hover:opacity-80"
                >
                  Pratinjau Website
                </button>{' '}
                untuk melihat aktivitas aktual masuk secara langsung di sini.
              </p>
            ) : (
              <ul className="divide-y divide-edge-subtle text-xs">
                {displayedLiveEvents.slice(0, 5).map((ev) => (
                  <li key={ev.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-medium text-fg truncate">
                        {ev.menuLabel}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] rounded border shrink-0 ${
                          ev.source === 'Website Publik'
                            ? 'bg-positive-soft text-positive border-positive-border'
                            : 'bg-secondary-soft text-secondary-ink border-secondary-border'
                        }`}
                      >
                        {ev.source === 'Website Publik' ? 'Web' : 'Pratinjau'}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-fg-faint shrink-0">
                      {ev.time}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
