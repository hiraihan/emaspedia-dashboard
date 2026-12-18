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
import { downloadInsightsCSV, getInsights } from '../services/api';
import { formatDuration, formatNumberID } from '../utils/format';

interface WebInsightsViewProps {
  initialInsights: InsightsResponse;
  liveEvents: LiveEventLog[];
  refreshKey: number;
  isDark: boolean;
  onOpenPreview: () => void;
}

export function WebInsightsView({
  initialInsights,
  liveEvents,
  refreshKey,
  isDark,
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

  // Dynamic Recharts theme tokens
  const gridStroke = isDark ? '#262119' : '#F4F4F5';
  const tickFill = isDark ? '#9E9586' : '#71717A';
  const goldStroke = isDark ? '#E5C478' : '#B4832C';
  const secondaryStroke = isDark ? '#E7E2D8' : '#18181B';
  const secondaryBarFill = isDark ? '#6B6256' : '#27272A';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1A1712' : '#18181B',
    border: isDark ? '1px solid rgba(212, 175, 106, 0.35)' : 'none',
    borderRadius: '8px',
    color: '#F6F2EA',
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
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-[#2A241B]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA]">
            Ringkasan Insight Website
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#A89F91]">
            Pantau jumlah pengunjung, menu navigasi paling banyak diklik, serta interaksi pengecekan harga emas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Timeframe segmented control */}
          <div
            className="inline-flex items-center p-1 bg-zinc-100 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg"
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
                    ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                    : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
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
            className="h-9 px-3 text-xs font-medium text-zinc-800 dark:text-[#F6F2EA] bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#B4832C]/30 dark:focus:ring-[#D4AF6A]/30 focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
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
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg hover:bg-zinc-50 dark:hover:bg-[#262119] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-zinc-700 dark:text-[#E5C478] bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#D4AF6A]/30 rounded-lg hover:bg-zinc-50 dark:hover:bg-[#262118] hover:text-zinc-900 dark:hover:text-[#F6F2EA] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip — Single elevation, hairline divided */}
      <section
        aria-label="Metrik Utama Pengunjung"
        className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-[#241F17] transition-opacity ${
          isFetching ? 'opacity-80' : 'opacity-100'
        }`}
      >
        <div className="p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-[#A89F91]">Total Pengunjung Website</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA] font-mono tabular-nums">
            {formatNumberID(totals.visitors)}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {totals.visitorsDeltaPct > 0 ? (
              <span className="inline-flex items-center gap-0.5 font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +{totals.visitorsDeltaPct.toFixed(1).replace('.', ',')}%
              </span>
            ) : totals.visitorsDeltaPct < 0 ? (
              <span className="inline-flex items-center gap-0.5 font-medium text-red-600 dark:text-red-400 tabular-nums">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {totals.visitorsDeltaPct.toFixed(1).replace('.', ',')}%
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 font-medium text-zinc-500 dark:text-[#8E8475] tabular-nums">
                <Minus className="w-3.5 h-3.5" />
                0,0%
              </span>
            )}
            <span className="text-zinc-400 dark:text-[#4A4134]" aria-hidden="true">·</span>
            <span className="text-zinc-500 dark:text-[#8E8475]">vs periode sebelumnya</span>
          </div>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-[#A89F91]">Total Klik Menu &amp; Navigasi</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA] font-mono tabular-nums">
            {formatNumberID(totals.totalClicks)}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#8E8475]">
            <span className="font-mono tabular-nums font-medium text-zinc-800 dark:text-[#E5C478]">
              {totals.avgClicksPerVisit.toFixed(2).replace('.', ',')}
            </span>
            <span>klik rata-rata per kunjungan</span>
          </div>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-[#A89F91]">Cek Tabel Harga Emas</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-[#E5C478] font-mono tabular-nums">
            {formatNumberID(totals.priceChecks)}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-0.5 font-medium text-[#966A1E] dark:text-[#D4AF6A] tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5" />
              {totals.visitors > 0
                ? ((totals.priceChecks / totals.visitors) * 100).toFixed(1).replace('.', ',')
                : '0'}
              %
            </span>
            <span className="text-zinc-400 dark:text-[#4A4134]" aria-hidden="true">·</span>
            <span className="text-zinc-500 dark:text-[#8E8475]">dari total pengunjung</span>
          </div>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-[#A89F91]">Klik Konsultasi WhatsApp</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA] font-mono tabular-nums">
            {formatNumberID(totals.whatsappLeads)}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            <span className="font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
              {totals.waConvRate.toFixed(1).replace('.', ',')}%
            </span>
            <span className="text-zinc-400 dark:text-[#4A4134]" aria-hidden="true">·</span>
            <span className="text-zinc-500 dark:text-[#8E8475]">rasio konversi ke admin</span>
          </div>
        </div>
      </section>

      {/* Main Traffic & Clicks Chart */}
      <section className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-100 dark:border-[#241F17]">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
              {chartMode === 'traffic'
                ? 'Tren Pengunjung Website & Klik Menu'
                : 'Perbandingan Cek Harga Emas & Klik WhatsApp'}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-[#A89F91] mt-0.5">
              Periode {insights.rangeLabel} · Kanal {insights.channelLabel}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-4 text-xs text-zinc-600 dark:text-[#A89F91]">
              {chartMode === 'traffic' ? (
                <>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-0.5 bg-[#B4832C] dark:bg-[#E5C478] inline-block" />
                    Klik Menu
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-0.5 bg-zinc-900 dark:bg-[#E7E2D8] inline-block" />
                    Pengunjung Unik
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 bg-[#B4832C] dark:bg-[#E5C478] rounded-[2px] inline-block" />
                    Cek Harga Emas
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 bg-zinc-800 dark:bg-[#6B6256] rounded-[2px] inline-block" />
                    Klik WhatsApp
                  </span>
                </>
              )}
            </div>

            <div className="inline-flex items-center p-1 bg-zinc-100 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg">
              <button
                type="button"
                onClick={() => setChartMode('traffic')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'traffic'
                    ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                    : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
                }`}
              >
                Kunjungan &amp; Klik
              </button>
              <button
                type="button"
                onClick={() => setChartMode('conversion')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'conversion'
                    ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                    : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
                }`}
              >
                Minat Beli
              </button>
            </div>
          </div>
        </div>

        <div className="h-[300px] w-full pt-6">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'traffic' ? (
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="goldClicksFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={goldStroke} stopOpacity={isDark ? 0.28 : 0.18} />
                    <stop offset="95%" stopColor={goldStroke} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="inkVisitorsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={secondaryStroke} stopOpacity={isDark ? 0.14 : 0.1} />
                    <stop offset="95%" stopColor={secondaryStroke} stopOpacity={0.0} />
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
                  labelStyle={{ color: '#A89F91', marginBottom: '4px', fontWeight: 500 }}
                  formatter={(value, name) => [
                    formatNumberID(Number(value ?? 0)),
                    name === 'menuClicks' ? 'Klik Menu' : 'Pengunjung Unik',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="menuClicks"
                  stroke={goldStroke}
                  strokeWidth={2}
                  fill="url(#goldClicksFill)"
                  activeDot={{
                    r: 5,
                    fill: goldStroke,
                    stroke: isDark ? '#161411' : '#FFFFFF',
                    strokeWidth: 2,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="visitors"
                  stroke={secondaryStroke}
                  strokeWidth={2}
                  fill="url(#inkVisitorsFill)"
                  activeDot={{
                    r: 5,
                    fill: secondaryStroke,
                    stroke: isDark ? '#161411' : '#FFFFFF',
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
                  cursor={{ fill: isDark ? 'rgba(212, 175, 106, 0.08)' : '#F4F4F5' }}
                  contentStyle={tooltipStyle}
                  itemStyle={{ fontFamily: 'JetBrains Mono', padding: '2px 0' }}
                  labelStyle={{ color: '#A89F91', marginBottom: '4px', fontWeight: 500 }}
                  formatter={(value, name) => [
                    formatNumberID(Number(value ?? 0)),
                    name === 'priceChecks' ? 'Cek Harga Emas' : 'Klik WhatsApp',
                  ]}
                />
                <Bar dataKey="priceChecks" fill={goldStroke} radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="whatsappLeads" fill={secondaryBarFill} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Menu Click Analytics Table + Selected Menu Inspector */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Ranked Menu Clicks Table */}
        <div className="xl:col-span-8 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl overflow-hidden">
          <div className="p-6 pb-4 border-b border-zinc-200 dark:border-[#241F17] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                Performa Klik Menu Website
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#A89F91] mt-0.5">
                Pilih salah satu menu untuk melihat distribusi perangkat dan interaksi terpopuler.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#8E8475] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchMenu}
                  onChange={(e) => setSearchMenu(e.target.value)}
                  placeholder="Cari menu..."
                  aria-label="Cari menu website"
                  className="h-8 pl-8 pr-3 w-44 text-xs bg-zinc-50 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:bg-white dark:focus:bg-[#221E18] focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>
              <select
                aria-label="Urutkan performa menu"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'clicks' | 'growth' | 'duration')}
                className="h-8 px-2.5 text-xs text-zinc-700 dark:text-[#F6F2EA] bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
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
                <tr className="border-b border-zinc-200 dark:border-[#241F17] text-xs font-medium text-zinc-500 dark:text-[#A89F91] bg-zinc-50/70 dark:bg-[#1A1712]">
                  <th className="py-3 pl-6 pr-3">Menu Navigasi</th>
                  <th className="py-3 px-3 text-right">Jumlah Klik</th>
                  <th className="py-3 px-3 w-40">Proporsi</th>
                  <th className="py-3 px-3 text-right">Tren</th>
                  <th className="py-3 pl-3 pr-6 text-right">Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-[#221D16] text-sm">
                {computedMenus.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-sm text-zinc-500 dark:text-[#A89F91]">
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
                            ? 'bg-[#FBF8F1] dark:bg-[#D4AF6A]/10'
                            : 'hover:bg-zinc-50 dark:hover:bg-[#1E1A14]'
                        }`}
                      >
                        <td className="py-3.5 pl-6 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-zinc-900 dark:text-[#F6F2EA]">
                              {item.label}
                            </span>
                            {item.liveBonus > 0 && (
                              <span className="text-[11px] font-mono text-[#966A1E] dark:text-[#E5C478]">
                                +{item.liveBonus} baru
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-[#8E8475] mt-0.5 flex items-center gap-1.5">
                            <span className="font-mono text-[11px]">{item.path}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.category}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-zinc-900 dark:text-[#F6F2EA]">
                          {formatNumberID(item.scaledClicks)}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-1.5 bg-zinc-100 dark:bg-[#262017] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#B4832C] dark:bg-[#D4AF6A] rounded-full transition-all duration-300"
                                style={{ width: `${Math.min(100, item.sharePct * 2.2)}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums text-zinc-600 dark:text-[#A89F91] w-10 text-right">
                              {item.sharePct.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs">
                          <span
                            className={`inline-flex items-center justify-end gap-0.5 font-medium ${
                              isPositive
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : isNegative
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-zinc-500 dark:text-[#8E8475]'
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
                        <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums text-xs text-zinc-600 dark:text-[#A89F91]">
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
        <div className="xl:col-span-4 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl divide-y divide-zinc-200 dark:divide-[#241F17]">
          {selectedMenu && (
            <div className="p-6 space-y-5">
              <div>
                <p className="text-xs text-zinc-500 dark:text-[#A89F91]">
                  Detail Menu · {selectedMenu.category}
                </p>
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-[#F6F2EA] mt-1">
                  {selectedMenu.label}
                </h3>
                <p className="text-xs font-mono text-zinc-500 dark:text-[#8E8475] mt-0.5">
                  {selectedMenu.path}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-zinc-100 dark:border-[#241F17]">
                <div>
                  <p className="text-xs text-zinc-500 dark:text-[#A89F91]">Total Klik</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-zinc-900 dark:text-[#F6F2EA] mt-1">
                    {formatNumberID(selectedMenu.scaledClicks)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 dark:text-[#A89F91]">Kontribusi Klik</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#966A1E] dark:text-[#E5C478] mt-1">
                    {selectedMenu.sharePct.toFixed(1)}%
                  </p>
                </div>
              </div>

              {/* Mobile vs Desktop breakdown */}
              <div className="space-y-2.5 pt-2 border-t border-zinc-100 dark:border-[#241F17]">
                {selectedMenu.scaledClicks === 0 && selectedMenu.mobileSharePct === 0 ? (
                  <>
                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-[#8E8475]">
                      <span>Distribusi Perangkat</span>
                      <span>Belum ada data perangkat</span>
                    </div>
                    <div className="h-2 w-full bg-zinc-100 dark:bg-[#262017] rounded-full overflow-hidden" />
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-[#A89F91]">
                      <span className="inline-flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-zinc-500 dark:text-[#D4AF6A]" />
                        Seluler ({selectedMenu.mobileSharePct}%)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5 text-zinc-500 dark:text-[#8E8475]" />
                        Desktop ({100 - selectedMenu.mobileSharePct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-zinc-100 dark:bg-[#262017] rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-zinc-900 dark:bg-[#D4AF6A]"
                        style={{ width: `${selectedMenu.mobileSharePct}%` }}
                      />
                      <div
                        className="h-full bg-[#D4AF6A] dark:bg-[#493E2F]"
                        style={{ width: `${100 - selectedMenu.mobileSharePct}%` }}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="pt-2 border-t border-zinc-100 dark:border-[#241F17]">
                <p className="text-xs text-zinc-500 dark:text-[#A89F91]">
                  Interaksi Lanjutan Terbanyak
                </p>
                <p className="text-sm font-medium text-zinc-900 dark:text-[#F6F2EA] mt-1">
                  {selectedMenu.topSubAction}
                </p>
              </div>
            </div>
          )}

          {/* Live click simulation feed from Storefront Preview */}
          <div className="p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                Aktivitas Pengunjung Live
              </h4>
              <button
                type="button"
                onClick={onOpenPreview}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#966A1E] dark:text-[#E5C478] hover:text-[#785315] dark:hover:text-[#F2D590] whitespace-nowrap shrink-0"
              >
                Uji di Web
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {displayedLiveEvents.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-[#A89F91] leading-relaxed">
                Belum ada aktivitas pengunjung tercatat. Kunjungi website Emaspedia atau gunakan{' '}
                <button
                  type="button"
                  onClick={onOpenPreview}
                  className="underline text-zinc-800 dark:text-[#E5C478] hover:text-[#966A1E]"
                >
                  Pratinjau Website
                </button>{' '}
                untuk melihat aktivitas aktual masuk secara langsung di sini.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-[#221D16] text-xs">
                {displayedLiveEvents.slice(0, 5).map((ev) => (
                  <li key={ev.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-medium text-zinc-800 dark:text-[#F6F2EA] truncate">
                        {ev.menuLabel}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] rounded border shrink-0 ${
                          ev.source === 'Website Publik'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-zinc-100 dark:bg-[#1D1A15] text-zinc-600 dark:text-[#A89F91] border-zinc-200 dark:border-[#2E271D]'
                        }`}
                      >
                        {ev.source === 'Website Publik' ? 'Web' : 'Pratinjau'}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-[#8E8475] shrink-0">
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
