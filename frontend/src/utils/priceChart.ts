import type { GoldKaratPrice, PriceHistoryEntry } from '../types/dashboard';

export type PriceChartRange = '7d' | '30d' | '90d' | 'all';

export interface PriceChartRangeMeta {
  key: PriceChartRange;
  shortLabel: string;
  label: string;
  windowLabel: string;
  durationMs: number | null;
}

export const PRICE_CHART_RANGES: readonly PriceChartRangeMeta[] = [
  { key: '7d', shortLabel: '7H', label: '7 hari terakhir', windowLabel: 'dalam 7 hari terakhir', durationMs: 7 * 86_400_000 },
  { key: '30d', shortLabel: '30H', label: '30 hari terakhir', windowLabel: 'dalam 30 hari terakhir', durationMs: 30 * 86_400_000 },
  { key: '90d', shortLabel: '90H', label: '90 hari terakhir', windowLabel: 'dalam 90 hari terakhir', durationMs: 90 * 86_400_000 },
  { key: 'all', shortLabel: 'Semua', label: 'seluruh riwayat tercatat', windowLabel: 'di seluruh riwayat', durationMs: null },
] as const;

export interface PriceLinePoint {
  t: number;
  price: number;
  kind: 'opening' | 'change' | 'current';
  timestamp: string;
  adminName?: string;
  note?: string;
  prevPrice?: number;
  delta?: number;
  deltaPct?: number | null;
}

export interface PriceDeltaBar {
  id: string;
  index: number;
  shortLabel: string;
  timestamp: string;
  adminName: string;
  note: string;
  oldPrice: number;
  newPrice: number;
  delta: number;
  deltaPct: number | null;
}

export interface NiceScale {
  domain: [number, number];
  ticks: number[];
  step: number;
}

export interface BuiltPriceChartData {
  rangeMeta: PriceChartRangeMeta;
  currentPrice: number;
  openingPrice: number;
  netChange: number;
  netChangePct: number | null;
  high: number | null;
  low: number | null;
  changeCount: number;
  latestChange: PriceHistoryEntry | null;
  linePoints: PriceLinePoint[];
  timeDomain: [number, number];
  timeTicks: number[];
  priceScale: NiceScale;
  deltaBars: PriceDeltaBar[];
  deltaScale: NiceScale;
  isShortSpan: boolean;
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const wibDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
});

const wibDateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const wibTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatWibShortDate(ms: number): string {
  return wibDateFormatter.format(new Date(ms));
}

export function formatWibDateTime(ms: number): string {
  return wibDateTimeFormatter.format(new Date(ms)).replace(':', '.');
}

export function formatWibTime(ms: number): string {
  return wibTimeFormatter.format(new Date(ms)).replace(':', '.');
}

const wibTimeSecFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export function formatWibTimeSec(ms: number): string {
  return wibTimeSecFormatter.format(new Date(ms)).replace(/:/g, '.');
}

export function formatPriceIDR(value: number): string {
  const rounded = Math.round(value);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return `${rounded < 0 ? '−' : ''}Rp${absFormatted}`;
}

export function formatSignedIDR(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) return 'Rp0';
  const sign = rounded > 0 ? '+' : '−';
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return `${sign}Rp${absFormatted}`;
}

export function formatSignedPct(pct: number): string {
  const rounded = Math.round(pct * 100) / 100;
  if (rounded === 0) return '0,00%';
  const sign = rounded > 0 ? '+' : '−';
  return `${sign}${Math.abs(rounded).toFixed(2).replace('.', ',')}%`;
}

export function formatAxisIDR(value: number, step: number, signed = false): string {
  const rounded = Math.round(value);
  if (rounded === 0) return '0';

  const prefix = signed ? (rounded > 0 ? '+' : '−') : rounded < 0 ? '−' : '';
  const abs = Math.abs(rounded);

  if (abs >= 1_000_000 && step >= 10_000 && step % 10_000 === 0) {
    const decimals = step % 100_000 === 0 ? 1 : 2;
    return `${prefix}${(abs / 1_000_000).toFixed(decimals).replace('.', ',')}jt`;
  }

  if (abs >= 1_000) {
    if (step >= 1_000) {
      return `${prefix}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(abs / 1000))}rb`;
    }
    return `${prefix}${(abs / 1_000).toFixed(1).replace('.', ',')}rb`;
  }

  return `${prefix}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(abs)}`;
}

const NICE_STEP_CANDIDATES = [
  500, 1_000, 2_000, 2_500, 5_000,
  10_000, 20_000, 25_000, 50_000,
  100_000, 200_000, 250_000, 500_000,
  1_000_000, 2_000_000, 5_000_000,
];

function pickNiceStep(rawSpan: number, targetIntervals: number): number {
  const safeSpan = Math.max(rawSpan, 1_000);
  const ideal = safeSpan / Math.max(1, targetIntervals);
  for (const candidate of NICE_STEP_CANDIDATES) {
    if (candidate >= ideal) return candidate;
  }
  const magnitude = Math.pow(10, Math.floor(Math.log10(ideal)));
  const norm = ideal / magnitude;
  if (norm <= 1) return magnitude;
  if (norm <= 2) return 2 * magnitude;
  if (norm <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

export function computePriceScale(minVal: number, maxVal: number): NiceScale {
  if (minVal === maxVal) {
    const basePad = Math.max(2_000, Math.round(minVal * 0.015));
    const step = pickNiceStep(basePad * 2, 2);
    const center = Math.round(minVal / step) * step;
    let low = Math.max(0, center - step * 2);
    let high = center + step * 2;
    if (low === minVal) low = Math.max(0, low - step);
    if (high === maxVal) high = high + step;
    const ticks: number[] = [];
    for (let v = low; v <= high; v += step) {
      ticks.push(v);
    }
    return { domain: [low, high], ticks, step };
  }

  const rawSpan = maxVal - minVal;
  const step = pickNiceStep(rawSpan, 4);
  let low = Math.floor(minVal / step) * step;
  let high = Math.ceil(maxVal / step) * step;

  // Keep visible breathing room so lines never sit flush on plot edges.
  if (low >= minVal) low -= step;
  if (high <= maxVal) high += step;
  if (low < 0) low = 0;

  // Re-step if padding pushed us beyond 7 ticks.
  let finalStep = step;
  if ((high - low) / finalStep > 6) {
    finalStep = pickNiceStep(high - low, 4);
    low = Math.max(0, Math.floor((minVal - finalStep * 0.25) / finalStep) * finalStep);
    high = Math.ceil((maxVal + finalStep * 0.25) / finalStep) * finalStep;
    if (low >= minVal && low >= finalStep) low -= finalStep;
    if (high <= maxVal) high += finalStep;
  }

  const ticks: number[] = [];
  for (let v = low; v <= high; v += finalStep) {
    ticks.push(v);
  }
  return { domain: [low, high], ticks, step: finalStep };
}

export function computeSignedScale(values: number[]): NiceScale {
  const maxAbs = values.reduce((acc, v) => Math.max(acc, Math.abs(v)), 0);
  if (maxAbs === 0) {
    return { domain: [-5_000, 5_000], ticks: [-5_000, 0, 5_000], step: 5_000 };
  }
  const step = pickNiceStep(maxAbs * 2, 4);
  let bound = Math.ceil(maxAbs / step) * step;
  if (bound <= maxAbs) bound += step;
  const ticks: number[] = [];
  for (let v = -bound; v <= bound; v += step) {
    ticks.push(v);
  }
  return { domain: [-bound, bound], ticks, step };
}

function computeTimeTicks(startMs: number, endMs: number, targetCount = 5): number[] {
  const span = Math.max(1, endMs - startMs);
  if (targetCount <= 2) return [startMs, endMs];
  const step = span / (targetCount - 1);
  const ticks: number[] = [];
  for (let i = 0; i < targetCount; i += 1) {
    ticks.push(Math.round(startMs + step * i));
  }
  return ticks;
}

export function mergeKaratHistory(
  remote: PriceHistoryEntry[],
  recent: PriceHistoryEntry[],
  karat: GoldKaratPrice
): PriceHistoryEntry[] {
  const matchesKarat = (entry: PriceHistoryEntry): boolean => {
    if (entry.karatId) return entry.karatId === karat.id;
    return entry.karat === karat.karat;
  };

  const byId = new Map<string, PriceHistoryEntry>();
  for (const entry of remote) {
    if (matchesKarat(entry)) byId.set(entry.id, entry);
  }
  for (const entry of recent) {
    if (matchesKarat(entry) && !byId.has(entry.id)) {
      byId.set(entry.id, entry);
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.id.localeCompare(b.id);
  });
}

export function buildPriceChartData(
  karat: GoldKaratPrice,
  mergedHistory: PriceHistoryEntry[],
  range: PriceChartRange,
  nowMs: number = Date.now()
): BuiltPriceChartData {
  const rangeMeta =
    PRICE_CHART_RANGES.find((r) => r.key === range) ?? PRICE_CHART_RANGES[1];

  const maxHistoryTs = mergedHistory.reduce(
    (max, entry) => Math.max(max, entry.createdAt || 0),
    0
  );
  const effectiveNow = Math.max(nowMs, maxHistoryTs);

  const inRange =
    rangeMeta.durationMs === null
      ? mergedHistory
      : mergedHistory.filter((entry) => entry.createdAt >= effectiveNow - rangeMeta.durationMs!);

  const sellChanges = inRange.filter(
    (entry) => entry.oldSellPrice !== entry.newSellPrice && entry.createdAt > 0
  );

  const currentPrice = karat.sellPrice;
  const hasChanges = sellChanges.length > 0;

  const openingPrice = hasChanges ? sellChanges[0].oldSellPrice : currentPrice;
  const netChange = hasChanges ? currentPrice - openingPrice : 0;
  const netChangePct =
    hasChanges && openingPrice > 0 ? (netChange / openingPrice) * 100 : null;

  let domainStart: number;
  let domainEnd: number;

  if (rangeMeta.durationMs !== null) {
    domainStart = effectiveNow - rangeMeta.durationMs;
    domainEnd = effectiveNow;
  } else if (hasChanges) {
    const firstTs = sellChanges[0].createdAt;
    const rawSpan = Math.max(effectiveNow - firstTs, DAY_MS);
    const padBefore = Math.max(6 * HOUR_MS, Math.round(rawSpan * 0.14));
    domainStart = firstTs - padBefore;
    domainEnd = effectiveNow - firstTs < 60_000 ? firstTs + 6 * HOUR_MS : effectiveNow;
  } else {
    domainStart = effectiveNow - 30 * DAY_MS;
    domainEnd = effectiveNow;
  }

  const isShortSpan = domainEnd - domainStart <= 36 * HOUR_MS;

  const linePoints: PriceLinePoint[] = [
    {
      t: domainStart,
      price: openingPrice,
      kind: 'opening',
      timestamp:
        rangeMeta.durationMs === null
          ? `Sebelum ${formatWibShortDate(sellChanges[0]?.createdAt ?? domainStart)}`
          : `Awal periode (${formatWibShortDate(domainStart)})`,
    },
  ];

  let lastT = domainStart;
  for (const entry of sellChanges) {
    const t = Math.max(entry.createdAt, lastT + 1);
    lastT = t;
    const delta = entry.newSellPrice - entry.oldSellPrice;
    const deltaPct =
      entry.oldSellPrice > 0 ? (delta / entry.oldSellPrice) * 100 : null;

    linePoints.push({
      t,
      price: entry.newSellPrice,
      kind: 'change',
      timestamp: entry.timestamp || formatWibDateTime(t),
      adminName: entry.adminName,
      note: entry.note,
      prevPrice: entry.oldSellPrice,
      delta,
      deltaPct,
    });
  }

  if (domainEnd > lastT) {
    linePoints.push({
      t: domainEnd,
      price: currentPrice,
      kind: 'current',
      timestamp: 'Harga terpublikasi saat ini',
    });
  }

  const allValues = linePoints.map((p) => p.price);
  const high = hasChanges ? Math.max(...allValues) : null;
  const low = hasChanges ? Math.min(...allValues) : null;
  const priceScale = computePriceScale(Math.min(...allValues), Math.max(...allValues));

  const rawDeltaLabels = sellChanges.map((entry) =>
    isShortSpan ? formatWibTime(entry.createdAt) : formatWibShortDate(entry.createdAt)
  );
  const labelCounts = new Map<string, number>();
  for (const label of rawDeltaLabels) {
    labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  }
  const withTimeLabels = sellChanges.map((entry, index) => {
    const base = rawDeltaLabels[index];
    if ((labelCounts.get(base) ?? 0) <= 1) return base;
    return isShortSpan ? formatWibTimeSec(entry.createdAt) : formatWibTime(entry.createdAt);
  });
  const timeLabelCounts = new Map<string, number>();
  for (const label of withTimeLabels) {
    timeLabelCounts.set(label, (timeLabelCounts.get(label) ?? 0) + 1);
  }

  const deltaBars: PriceDeltaBar[] = sellChanges.map((entry, index) => {
    const delta = entry.newSellPrice - entry.oldSellPrice;
    const deltaPct =
      entry.oldSellPrice > 0 ? (delta / entry.oldSellPrice) * 100 : null;
    const candidate = withTimeLabels[index];
    const shortLabel =
      (timeLabelCounts.get(candidate) ?? 0) > 1
        ? `#${index + 1}`
        : candidate;
    return {
      id: entry.id,
      index,
      shortLabel,
      timestamp: entry.timestamp || formatWibDateTime(entry.createdAt),
      adminName: entry.adminName,
      note: entry.note,
      oldPrice: entry.oldSellPrice,
      newPrice: entry.newSellPrice,
      delta,
      deltaPct,
    };
  });

  const deltaScale = computeSignedScale(deltaBars.map((b) => b.delta));
  const timeTicks = computeTimeTicks(domainStart, domainEnd, 5);
  const latestChange = hasChanges ? sellChanges[sellChanges.length - 1] : null;

  return {
    rangeMeta,
    currentPrice,
    openingPrice,
    netChange,
    netChangePct,
    high,
    low,
    changeCount: sellChanges.length,
    latestChange,
    linePoints,
    timeDomain: [domainStart, domainEnd],
    timeTicks,
    priceScale,
    deltaBars,
    deltaScale,
    isShortSpan,
  };
}
