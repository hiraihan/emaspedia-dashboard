import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpRight,
  Calculator,
  Check,
  Lock,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { GoldKaratPrice, PriceHistoryEntry } from '../types/dashboard';
import { formatIDR, stripPurityPercent } from '../utils/format';

interface GoldPriceManagerViewProps {
  publishedPrices: GoldKaratPrice[];
  priceHistory: PriceHistoryEntry[];
  onPublishPrices: (updatedPrices: GoldKaratPrice[], note: string) => Promise<void>;
  onRevertHistory: (entry: PriceHistoryEntry) => Promise<void>;
}

interface KaratFormState {
  karat: string;
  purityLabel: string;
  purityPercent: string;
  category: 'Logam Mulia' | 'Perhiasan';
  sellPrice: number;
  buybackPrice: number;
  showOnWeb: boolean;
  lockedFromBulk: boolean;
}

function buildDefaultCustomKarat(base24K?: GoldKaratPrice): KaratFormState {
  const sell = base24K ? Math.round((base24K.sellPrice * 0.75) / 1000) * 1000 : 0;
  const buyback = base24K ? Math.round((base24K.buybackPrice * 0.75) / 1000) * 1000 : 0;
  return {
    karat: '',
    purityLabel: '',
    purityPercent: '75',
    category: 'Perhiasan',
    sellPrice: sell,
    buybackPrice: buyback,
    showOnWeb: true,
    lockedFromBulk: false,
  };
}

function buildFormFromRow(row: GoldKaratPrice): KaratFormState {
  return {
    karat: row.karat,
    purityLabel: row.purityLabel,
    purityPercent: String(Number((row.purityRatio * 100).toFixed(2))),
    category: row.category,
    sellPrice: row.sellPrice,
    buybackPrice: row.buybackPrice,
    showOnWeb: row.showOnWeb,
    lockedFromBulk: row.lockedFromBulk,
  };
}

export function GoldPriceManagerView({
  publishedPrices,
  priceHistory,
  onPublishPrices,
  onRevertHistory,
}: GoldPriceManagerViewProps) {
  const [draftPrices, setDraftPrices] = useState<GoldKaratPrice[]>(publishedPrices);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'Logam Mulia' | 'Perhiasan'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [customBulkDelta, setCustomBulkDelta] = useState('10000');
  const [publishNote, setPublishNote] = useState('');
  const [justPublishedMsg, setJustPublishedMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraftPrices(publishedPrices);
  }, [publishedPrices]);

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingKaratId, setEditingKaratId] = useState<string | null>(null);
  const [karatForm, setKaratForm] = useState<KaratFormState>(() =>
    buildDefaultCustomKarat(publishedPrices[0])
  );
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GoldKaratPrice | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [simKaratId, setSimKaratId] = useState<string>(publishedPrices[0]?.id ?? 'lm-antam-2026');
  const [simMode, setSimMode] = useState<'buy' | 'buyback'>('buy');
  const [simGrams, setSimGrams] = useState<string>('5');
  const [simMakingFee, setSimMakingFee] = useState<string>('150000');

  const dirtyCount = useMemo(() => {
    const draftIds = new Set(draftPrices.map((p) => p.id));
    const deletedCount = publishedPrices.filter((p) => !draftIds.has(p.id)).length;
    const pubKeptOrder = publishedPrices
      .filter((p) => draftIds.has(p.id))
      .map((p) => p.id);
    const draftKeptOrder = draftPrices
      .filter((p) => publishedPrices.some((pub) => pub.id === p.id))
      .map((p) => p.id);
    const hasReorder = draftKeptOrder.some((id, idx) => pubKeptOrder[idx] !== id);

    const modifiedOrAddedCount = draftPrices.reduce((count, draft) => {
      const pub = publishedPrices.find((p) => p.id === draft.id);
      if (!pub) return count + 1;
      const changed =
        pub.karat !== draft.karat ||
        pub.purityLabel !== draft.purityLabel ||
        Math.abs(pub.purityRatio - draft.purityRatio) > 1e-6 ||
        pub.category !== draft.category ||
        pub.sellPrice !== draft.sellPrice ||
        pub.buybackPrice !== draft.buybackPrice ||
        pub.showOnWeb !== draft.showOnWeb ||
        pub.lockedFromBulk !== draft.lockedFromBulk;
      return changed ? count + 1 : count;
    }, 0);

    return deletedCount + modifiedOrAddedCount + (hasReorder ? 1 : 0);
  }, [draftPrices, publishedPrices]);

  const base24K = draftPrices.find((p) => p.id === 'lm-antam-2026') ?? draftPrices[0];

  const updateRowField = (
    id: string,
    field: 'sellPrice' | 'buybackPrice' | 'showOnWeb' | 'lockedFromBulk',
    value: number | boolean
  ) => {
    setDraftPrices((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const applyBulkAdjustment = (deltaPerGram24K: number) => {
    if (!base24K) return;
    const newBaseSell = Math.max(100000, base24K.sellPrice + deltaPerGram24K);
    const newBaseBuyback = Math.max(50000, base24K.buybackPrice + deltaPerGram24K);

    setDraftPrices((prev) =>
      prev.map((row) => {
        if (row.id === base24K.id) {
          return {
            ...row,
            sellPrice: newBaseSell,
            buybackPrice: newBaseBuyback,
          };
        }
        if (row.lockedFromBulk) return row;
        const proportionalDelta = Math.round((deltaPerGram24K * row.purityRatio) / 1000) * 1000;
        return {
          ...row,
          sellPrice: Math.max(50000, row.sellPrice + proportionalDelta),
          buybackPrice: Math.max(25000, row.buybackPrice + proportionalDelta),
        };
      })
    );
  };

  const syncFromBase24K = () => {
    if (!base24K) return;
    setDraftPrices((prev) =>
      prev.map((row) => {
        if (row.id === base24K.id || row.lockedFromBulk) return row;
        const computedSell = Math.round((base24K.sellPrice * row.purityRatio) / 1000) * 1000;
        const computedBuyback = Math.round((base24K.buybackPrice * row.purityRatio) / 1000) * 1000;
        return {
          ...row,
          sellPrice: computedSell,
          buybackPrice: computedBuyback,
        };
      })
    );
  };

  const handlePublish = async () => {
    const noteToUse =
      publishNote.trim() || 'Pembaruan daftar harga emas harian oleh admin';
    setIsSaving(true);
    try {
      await onPublishPrices(draftPrices, noteToUse);
      setPublishNote('');
      setJustPublishedMsg('Harga emas berhasil dipublikasikan ke website.');
      window.setTimeout(() => setJustPublishedMsg(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = () => {
    setDraftPrices(publishedPrices);
  };

  const openCreateModal = () => {
    setKaratForm(buildDefaultCustomKarat(base24K));
    setEditingKaratId(null);
    setModalError(null);
    setModalMode('create');
  };

  const openEditModal = (row: GoldKaratPrice) => {
    setKaratForm(buildFormFromRow(row));
    setEditingKaratId(row.id);
    setModalError(null);
    setModalMode('edit');
  };

  const closeModal = () => {
    if (isSaving) return;
    setModalMode(null);
    setEditingKaratId(null);
    setModalError(null);
  };

  const handleComputeFromBase24K = () => {
    if (!base24K) return;
    const pct = parseFloat(karatForm.purityPercent);
    if (Number.isNaN(pct) || pct <= 0 || pct > 100) {
      setModalError('Masukkan persentase kemurnian antara 1% hingga 100% terlebih dahulu.');
      return;
    }
    const ratio = pct / 100;
    setModalError(null);
    setKaratForm((f) => ({
      ...f,
      sellPrice: Math.max(50000, Math.round((base24K.sellPrice * ratio) / 1000) * 1000),
      buybackPrice: Math.max(25000, Math.round((base24K.buybackPrice * ratio) / 1000) * 1000),
    }));
  };

  const handleSaveKaratModal = async (publishImmediately: boolean) => {
    const trimmedKarat = karatForm.karat.trim();
    if (!trimmedKarat) {
      setModalError('Nama karat atau seri emas wajib diisi.');
      return;
    }
    const parsedPct = parseFloat(karatForm.purityPercent);
    if (Number.isNaN(parsedPct) || parsedPct <= 0 || parsedPct > 100) {
      setModalError('Kemurnian (%) harus berada di antara 0,1% hingga 100%.');
      return;
    }
    const sellPrice = Math.max(0, Math.round(Number(karatForm.sellPrice) || 0));
    const buybackPrice = Math.max(0, Math.round(Number(karatForm.buybackPrice) || 0));
    if (sellPrice < 0 || buybackPrice < 0) {
      setModalError('Nominal harga tidak boleh negatif.');
      return;
    }

    const purityRatio = Math.min(1, Math.max(0.001, Number((parsedPct / 100).toFixed(4))));
    const purityLabel = karatForm.purityLabel.trim();
    const nowStr = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    let nextPrices: GoldKaratPrice[];
    if (modalMode === 'edit' && editingKaratId) {
      nextPrices = draftPrices.map((row) =>
        row.id === editingKaratId
          ? {
              ...row,
              karat: trimmedKarat,
              purityLabel,
              purityRatio,
              category: karatForm.category,
              sellPrice,
              buybackPrice,
              showOnWeb: karatForm.showOnWeb,
              lockedFromBulk: karatForm.lockedFromBulk,
              updatedAt: nowStr,
            }
          : row
      );
    } else {
      const created: GoldKaratPrice = {
        id: `karat-custom-${Date.now()}`,
        karat: trimmedKarat,
        purityLabel,
        purityRatio,
        category: karatForm.category,
        sellPrice,
        buybackPrice,
        previousSellPrice: sellPrice,
        showOnWeb: karatForm.showOnWeb,
        lockedFromBulk: karatForm.lockedFromBulk,
        isCustom: true,
        updatedAt: nowStr,
      };
      nextPrices = [...draftPrices, created];
    }

    if (!publishImmediately) {
      setDraftPrices(nextPrices);
      setModalMode(null);
      setEditingKaratId(null);
      setModalError(null);
      return;
    }

    const cleanLabel = stripPurityPercent(purityLabel);
    const actionNote =
      modalMode === 'edit'
        ? `Memperbarui varian ${trimmedKarat}${cleanLabel ? ` (${cleanLabel})` : ''}`
        : `Menambahkan varian ${trimmedKarat}${cleanLabel ? ` (${cleanLabel})` : ''}`;

    setIsSaving(true);
    setModalError(null);
    try {
      await onPublishPrices(nextPrices, publishNote.trim() || actionNote);
      setPublishNote('');
      setModalMode(null);
      setEditingKaratId(null);
      setJustPublishedMsg(
        modalMode === 'edit'
          ? `Varian ${trimmedKarat} berhasil diperbarui dan dipublikasikan.`
          : `Varian ${trimmedKarat} berhasil ditambahkan dan dipublikasikan.`
      );
      window.setTimeout(() => setJustPublishedMsg(null), 4000);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan harga emas.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleMoveRow = (id: string, direction: -1 | 1) => {
    setDraftPrices((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const handleConfirmDelete = async (publishImmediately: boolean) => {
    if (!deleteTarget || draftPrices.length <= 1) return;
    const removed = deleteTarget;
    const nextPrices = draftPrices.filter((p) => p.id !== removed.id);

    if (!publishImmediately) {
      setDraftPrices(nextPrices);
      if (simKaratId === removed.id && nextPrices[0]) {
        setSimKaratId(nextPrices[0].id);
      }
      setDeleteTarget(null);
      setDeleteError(null);
      return;
    }

    setIsSaving(true);
    setDeleteError(null);
    try {
      await onPublishPrices(
        nextPrices,
        publishNote.trim() || `Menghapus varian ${removed.karat}`
      );
      if (simKaratId === removed.id && nextPrices[0]) {
        setSimKaratId(nextPrices[0].id);
      }
      setPublishNote('');
      setDeleteTarget(null);
      setJustPublishedMsg(`Varian ${removed.karat} berhasil dihapus dan daftar diperbarui.`);
      window.setTimeout(() => setJustPublishedMsg(null), 4000);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Gagal menghapus varian. Pastikan karat tidak sedang dipakai oleh katalog produk.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRevert = async (entry: PriceHistoryEntry) => {
    setIsSaving(true);
    try {
      await onRevertHistory(entry);
      setJustPublishedMsg(`Harga ${entry.karat} dipulihkan ke ${formatIDR(entry.oldSellPrice)}.`);
      window.setTimeout(() => setJustPublishedMsg(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredPrices = useMemo(() => {
    return draftPrices.filter((row) => {
      if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        row.karat.toLowerCase().includes(q) ||
        stripPurityPercent(row.purityLabel).toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q)
      );
    });
  }, [draftPrices, categoryFilter, searchQuery]);

  const simSelectedRow = draftPrices.find((p) => p.id === simKaratId) ?? draftPrices[0];
  const simWeightVal = Math.max(0, parseFloat(simGrams) || 0);
  const simFeeVal = simMode === 'buy' ? Math.max(0, parseInt(simMakingFee, 10) || 0) : 0;
  const simUnitRate = simSelectedRow
    ? simMode === 'buy'
      ? simSelectedRow.sellPrice
      : simSelectedRow.buybackPrice
    : 0;
  const simGoldSubtotal = simWeightVal * simUnitRate;
  const simGrandTotal = simGoldSubtotal + simFeeVal;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-edge">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            Kelola Harga Emas Berdasarkan Karat
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Atur harga beli dan buyback per gram untuk logam mulia serta kadar perhiasan. Perubahan langsung sinkron ke halaman Harga Emas (/harga-emas) dan Kalkulator (/kalkulator) website.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-accent-ink bg-surface-inset border border-accent-border rounded-lg hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Karat
          </button>

          <button
            type="button"
            onClick={() => void handlePublish()}
            disabled={dirtyCount === 0 || isSaving}
            className={`inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              dirtyCount > 0 && !isSaving
                ? 'btn-cta'
                : 'bg-surface-inset text-fg-faint border border-edge cursor-not-allowed'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            {isSaving
              ? 'Menyimpan...'
              : dirtyCount > 0
                ? `Publikasikan (${dirtyCount} perubahan)`
                : 'Semua Tersimpan'}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {justPublishedMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-3 bg-accent-soft border border-accent-border rounded-lg text-sm text-fg"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 text-accent-ink" />
            {justPublishedMsg}
          </span>
          <button
            type="button"
            onClick={() => setJustPublishedMsg(null)}
            className="text-fg-muted hover:text-fg transition-colors"
            aria-label="Tutup pemberitahuan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Benchmark & Bulk Adjustment Strip */}
      <section className="bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl p-6 card-elevated">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="text-xs font-medium text-fg-muted">
              Harga Acuan Utama · 24K (LM)
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="inline-flex items-baseline gap-2 whitespace-nowrap">
                <span className="text-2xl font-semibold font-mono tabular-nums text-accent-ink">
                  {base24K ? formatIDR(base24K.sellPrice) : '-'}
                </span>
                <span className="text-xs text-fg-faint">/ gram jual</span>
              </span>
              <span className="text-sm font-mono tabular-nums text-fg-secondary whitespace-nowrap">
                Buyback {base24K ? formatIDR(base24K.buybackPrice) : '-'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-fg-muted mr-1">Sesuaikan serentak:</span>
            {[-10000, -5000, 5000, 10000, 25000].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => applyBulkAdjustment(delta)}
                className="h-8 px-2.5 text-xs font-mono tabular-nums font-medium text-secondary-ink bg-secondary-soft border border-secondary-border rounded-md hover:bg-accent-soft hover:text-accent-ink hover:border-accent-border transition-colors whitespace-nowrap shrink-0"
              >
                {delta > 0 ? `+${delta / 1000}rb` : `${delta / 1000}rb`}
              </button>
            ))}

            <div className="flex items-center gap-1.5 ml-1">
              <input
                type="number"
                step={1000}
                value={customBulkDelta}
                onChange={(e) => setCustomBulkDelta(e.target.value)}
                aria-label="Nominal penyesuaian massal rupiah"
                className="h-8 w-24 px-2.5 text-xs font-mono tabular-nums bg-surface-input border border-edge text-fg rounded-md focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
              />
              <button
                type="button"
                onClick={() => {
                  const n = parseInt(customBulkDelta, 10);
                  if (!Number.isNaN(n) && n !== 0) applyBulkAdjustment(n);
                }}
                className="h-8 px-3 text-xs font-semibold text-accent-solid-fg bg-accent-solid hover:bg-accent-solid-hover rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Terapkan
              </button>
            </div>

            <button
              type="button"
              onClick={syncFromBase24K}
              title="Hitung ulang seluruh karat yang tidak dikunci secara proporsional dari harga 24K"
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-secondary-ink bg-secondary-soft border border-secondary-border rounded-md hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Hitung Proporsional
            </button>
          </div>
        </div>

        {/* Unsaved Draft Action Bar */}
        {dirtyCount > 0 && (
          <div className="mt-5 pt-4 border-t border-edge-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="text-xs font-medium text-accent-ink whitespace-nowrap">
                {dirtyCount} perubahan belum dipublikasikan
              </span>
              <input
                type="text"
                value={publishNote}
                onChange={(e) => setPublishNote(e.target.value)}
                placeholder="Catatan pembaruan (misal: Penyesuaian harga sesi siang)..."
                aria-label="Catatan riwayat perubahan harga"
                className="flex-1 max-w-md h-8 px-3 text-xs bg-surface-input border border-edge text-fg placeholder:text-fg-faint rounded-md focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDiscard}
                className="h-8 px-3 text-xs font-medium text-fg-muted hover:text-fg whitespace-nowrap transition-colors"
              >
                Batalkan
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handlePublish()}
                className="h-8 px-3.5 text-xs font-semibold rounded-md whitespace-nowrap disabled:opacity-50 btn-cta"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan & Publikasikan'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Main Editable Karat Price Table */}
      <section className="bg-surface border border-edge rounded-xl overflow-hidden card-elevated">
        <div className="p-6 pb-4 bg-card-header border-b border-edge-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-surface-inset border border-edge rounded-lg self-start">
            {(['all', 'Logam Mulia', 'Perhiasan'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                    : 'text-fg-muted border-transparent hover:text-fg'
                }`}
              >
                {cat === 'all' ? 'Semua Kadar' : cat}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-fg-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari karat (misal 24K, 18K)..."
              aria-label="Cari kadar karat emas"
              className="h-8 pl-8 pr-3 w-56 text-xs bg-surface-input border border-edge rounded-lg text-fg placeholder:text-fg-faint focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-edge-subtle bg-surface-table-head text-xs font-medium text-fg-muted">
                <th className="py-3 pl-6 pr-3">Karat &amp; Kemurnian</th>
                <th className="py-3 px-3 text-right">Harga Jual / gram (Rp)</th>
                <th className="py-3 px-3 text-right">Harga Buyback / gram (Rp)</th>
                <th className="py-3 px-3 text-right">Selisih Spread</th>
                <th className="py-3 px-3 text-right">Perubahan</th>
                <th className="py-3 px-3 text-center">Kunci</th>
                <th className="py-3 px-3 text-center">Tampil di Web</th>
                <th className="py-3 pl-3 pr-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge-subtle text-sm">
              {filteredPrices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-6 text-center text-sm text-fg-muted">
                    Tidak ada kadar karat yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredPrices.map((row) => {
                  const spread = row.sellPrice - row.buybackPrice;
                  const spreadPct = row.sellPrice > 0 ? (spread / row.sellPrice) * 100 : 0;
                  const diff = row.sellPrice - row.previousSellPrice;
                  const cleanPurityLabel = stripPurityPercent(row.purityLabel);
                  const pubIdx = publishedPrices.findIndex((p) => p.id === row.id);
                  const draftIdx = draftPrices.findIndex((p) => p.id === row.id);
                  const pub = pubIdx >= 0 ? publishedPrices[pubIdx] : undefined;
                  const isRowModified =
                    !pub ||
                    pub.karat !== row.karat ||
                    pub.purityLabel !== row.purityLabel ||
                    Math.abs(pub.purityRatio - row.purityRatio) > 1e-6 ||
                    pub.category !== row.category ||
                    pub.sellPrice !== row.sellPrice ||
                    pub.buybackPrice !== row.buybackPrice ||
                    pub.showOnWeb !== row.showOnWeb ||
                    pub.lockedFromBulk !== row.lockedFromBulk ||
                    (draftPrices.length === publishedPrices.length && pubIdx !== draftIdx);
                  const canReorder = categoryFilter === 'all' && !searchQuery.trim();
                  const canDelete = draftPrices.length > 1;

                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        isRowModified
                          ? 'bg-surface-active'
                          : 'hover:bg-surface-hover'
                      }`}
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-fg">
                            {row.karat}
                          </span>
                          {isRowModified && (
                            <span className="text-[11px] font-medium text-accent-ink">
                              · Diubah
                            </span>
                          )}
                        </div>
                        <div className="text-xs mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex px-1.5 py-0.5 text-[10px] font-medium rounded border ${
                              row.category === 'Logam Mulia'
                                ? 'bg-accent-soft text-accent-ink border-accent-border'
                                : 'bg-secondary-soft text-secondary-ink border-secondary-border'
                            }`}
                          >
                            {row.category}
                          </span>
                          {cleanPurityLabel && (
                            <span className="text-fg-muted">{cleanPurityLabel}</span>
                          )}
                        </div>
                      </td>

                      {/* Editable Sell Price */}
                      <td className="py-3.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateRowField(row.id, 'sellPrice', Math.max(50000, row.sellPrice - 1000))
                            }
                            aria-label={`Kurangi harga jual ${row.karat} sebesar Rp 1.000`}
                            className="w-7 h-8 inline-flex items-center justify-center text-fg-faint hover:text-accent-ink hover:bg-surface-hover rounded transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            step={1000}
                            value={row.sellPrice}
                            onChange={(e) =>
                              updateRowField(
                                row.id,
                                'sellPrice',
                                Math.max(0, parseInt(e.target.value, 10) || 0)
                              )
                            }
                            aria-label={`Harga jual per gram ${row.karat}`}
                            className="h-8 w-32 px-2.5 text-right font-mono tabular-nums text-sm font-medium text-accent-ink bg-surface-input border border-edge rounded-md focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                          />
                          <button
                            type="button"
                            onClick={() => updateRowField(row.id, 'sellPrice', row.sellPrice + 1000)}
                            aria-label={`Tambah harga jual ${row.karat} sebesar Rp 1.000`}
                            className="w-7 h-8 inline-flex items-center justify-center text-fg-faint hover:text-accent-ink hover:bg-surface-hover rounded transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>

                      {/* Editable Buyback Price */}
                      <td className="py-3.5 px-3 text-right">
                        <input
                          type="number"
                          step={1000}
                          value={row.buybackPrice}
                          onChange={(e) =>
                            updateRowField(
                              row.id,
                              'buybackPrice',
                              Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          aria-label={`Harga buyback per gram ${row.karat}`}
                          className="h-8 w-32 px-2.5 text-right font-mono tabular-nums text-sm text-fg bg-surface-input border border-edge rounded-md focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                        />
                      </td>

                      {/* Spread */}
                      <td className="py-3.5 px-3 text-right">
                        <div className="font-mono tabular-nums text-xs font-medium text-fg">
                          {formatIDR(spread)}
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-fg-faint">
                          {spreadPct.toFixed(1)}%
                        </div>
                      </td>

                      {/* Delta vs previous published */}
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {diff > 0 ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-positive-soft border border-positive-border font-medium text-positive whitespace-nowrap">
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                            Naik {formatIDR(diff).replace('Rp', '').trim()}
                          </span>
                        ) : diff < 0 ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-danger-soft border border-danger-border font-medium text-danger whitespace-nowrap">
                            <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                            Turun {formatIDR(Math.abs(diff)).replace('Rp', '').trim()}
                          </span>
                        ) : (
                          <span className="text-fg-faint">Tetap</span>
                        )}
                      </td>

                      {/* Lock from bulk adjustment */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            updateRowField(row.id, 'lockedFromBulk', !row.lockedFromBulk)
                          }
                          title={
                            row.lockedFromBulk
                              ? 'Terkunci dari penyesuaian massal'
                              : 'Ikut penyesuaian massal'
                          }
                          aria-label={`Kunci penyesuaian massal untuk ${row.karat}`}
                          className={`p-1.5 rounded-md border transition-colors ${
                            row.lockedFromBulk
                              ? 'text-accent-ink bg-accent-soft border-accent-border'
                              : 'text-fg-faint border-transparent hover:text-fg hover:bg-surface-hover'
                          }`}
                        >
                          {row.lockedFromBulk ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>

                      {/* Web Visibility Toggle */}
                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex items-center justify-center gap-2.5">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={row.showOnWeb}
                            aria-label={`Tampilkan ${row.karat} di website`}
                            onClick={() => updateRowField(row.id, 'showOnWeb', !row.showOnWeb)}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                              row.showOnWeb
                                ? 'bg-accent-solid'
                                : 'bg-edge'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                                row.showOnWeb
                                  ? 'translate-x-4.5 bg-accent-solid-fg'
                                  : 'translate-x-1 bg-fg-muted'
                              }`}
                            />
                          </button>
                          <span className="text-xs text-fg-muted w-14 text-left">
                            {row.showOnWeb ? 'Tampil' : 'Sembunyi'}
                          </span>
                        </div>
                      </td>

                      {/* Row CRUD & Reorder Actions */}
                      <td className="py-3.5 pl-3 pr-6 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveRow(row.id, -1)}
                            disabled={!canReorder || draftIdx <= 0}
                            title={
                              canReorder
                                ? 'Geser ke atas'
                                : 'Kosongkan filter & pencarian untuk mengubah urutan'
                            }
                            aria-label={`Geser ${row.karat} ke atas`}
                            className="p-1.5 rounded-md text-fg-faint hover:text-fg hover:bg-surface-hover disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveRow(row.id, 1)}
                            disabled={!canReorder || draftIdx === -1 || draftIdx >= draftPrices.length - 1}
                            title={
                              canReorder
                                ? 'Geser ke bawah'
                                : 'Kosongkan filter & pencarian untuk mengubah urutan'
                            }
                            aria-label={`Geser ${row.karat} ke bawah`}
                            className="p-1.5 rounded-md text-fg-faint hover:text-fg hover:bg-surface-hover disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            title="Edit karat, kemurnian, kategori & harga"
                            aria-label={`Edit ${row.karat}`}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-medium text-accent-ink bg-surface-inset border border-edge hover:bg-accent-soft hover:border-accent-border transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(row);
                            }}
                            disabled={!canDelete}
                            title={
                              canDelete
                                ? `Hapus ${row.karat}`
                                : 'Minimal harus tersisa 1 daftar harga emas'
                            }
                            aria-label={`Hapus ${row.karat}`}
                            className="p-1.5 rounded-md text-fg-faint hover:text-danger hover:bg-danger-soft disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom 2-Column Utility Section: Live Calculator + Price Audit Log */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Price Margin / Transaction Simulator */}
        <div className="xl:col-span-5 bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl overflow-hidden card-elevated">
          <div className="flex items-center justify-between gap-2 px-6 py-4 bg-card-header border-b border-edge-subtle">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-accent-ink" />
              <h2 className="text-base font-semibold text-fg">
                Simulasi Harga Pelanggan
              </h2>
            </div>

            <div className="inline-flex items-center p-0.5 bg-surface-inset border border-edge rounded-md">
              <button
                type="button"
                onClick={() => setSimMode('buy')}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                  simMode === 'buy'
                    ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                    : 'text-fg-muted border-transparent hover:text-fg'
                }`}
              >
                Beli
              </button>
              <button
                type="button"
                onClick={() => setSimMode('buyback')}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                  simMode === 'buyback'
                    ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                    : 'text-fg-muted border-transparent hover:text-fg'
                }`}
              >
                Buyback
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1.5">
                Pilih Kadar Karat
              </label>
              <select
                value={simKaratId}
                onChange={(e) => setSimKaratId(e.target.value)}
                className="w-full h-9 px-3 text-sm text-fg bg-surface-input border border-edge rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
              >
                {draftPrices.map((p) => {
                  const cleanLabel = stripPurityPercent(p.purityLabel);
                  return (
                    <option key={p.id} value={p.id}>
                      {cleanLabel ? `${p.karat} — ${cleanLabel}` : p.karat}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1.5">
                Berat Emas (gram)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={simGrams}
                onChange={(e) => setSimGrams(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono tabular-nums text-fg bg-surface-input border border-edge rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
              />
            </div>

            {simMode === 'buy' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  Ongkos Pembuatan / Sertifikat (Rp)
                </label>
                <input
                  type="number"
                  step="10000"
                  min="0"
                  value={simMakingFee}
                  onChange={(e) => setSimMakingFee(e.target.value)}
                  className="w-full h-9 px-3 text-sm font-mono tabular-nums text-fg bg-surface-input border border-edge rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                />
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-edge-subtle space-y-2 text-xs">
            <div className="flex justify-between text-fg-muted">
              <span>Harga per gram ({simSelectedRow?.karat})</span>
              <span className="font-mono tabular-nums text-fg">
                {formatIDR(simUnitRate)}
              </span>
            </div>
            <div className="flex justify-between text-fg-muted">
              <span>Nilai emas ({simWeightVal} gr)</span>
              <span className="font-mono tabular-nums text-fg">
                {formatIDR(simGoldSubtotal)}
              </span>
            </div>
            {simMode === 'buy' && (
              <div className="flex justify-between text-fg-muted">
                <span>Ongkos pembuatan</span>
                <span className="font-mono tabular-nums text-fg">
                  {formatIDR(simFeeVal)}
                </span>
              </div>
            )}
            <div className="flex justify-between items-baseline p-3.5 mt-3 rounded-lg bg-accent-soft border border-accent-border">
              <span className="text-sm font-medium text-accent-ink">
                {simMode === 'buy' ? 'Estimasi Total Bayar' : 'Estimasi Terima Buyback'}
              </span>
              <span className="text-xl font-semibold font-mono tabular-nums text-accent-ink">
                {formatIDR(simGrandTotal)}
              </span>
            </div>
          </div>
          </div>
        </div>

        {/* Audit History Log */}
        <div className="xl:col-span-7 bg-surface border border-edge rounded-xl overflow-hidden card-elevated">
          <div className="p-6 pb-4 bg-card-header border-b border-edge-subtle">
            <h2 className="text-base font-semibold text-fg">
              Riwayat Pembaruan Harga
            </h2>
            <p className="text-xs text-fg-muted mt-0.5">
              Catatan publikasi perubahan harga emas beserta opsi pemulihan cepat.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-table-head text-xs font-medium text-fg-muted">
                  <th className="py-2.5 pl-6 pr-3">Waktu &amp; Admin</th>
                  <th className="py-2.5 px-3">Karat</th>
                  <th className="py-2.5 px-3 text-right">Harga Lama → Baru</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle text-xs">
                {priceHistory.slice(0, 7).map((entry) => (
                  <tr key={entry.id} className="hover:bg-surface-hover transition-colors">
                    <td className="py-3 pl-6 pr-3">
                      <div className="font-medium text-fg">
                        {entry.adminName}
                      </div>
                      <div className="text-fg-faint font-mono text-[11px] mt-0.5">
                        {entry.timestamp}
                      </div>
                      {entry.note && (
                        <div className="text-fg-muted mt-0.5 line-clamp-1">
                          {entry.note}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex px-2 py-0.5 rounded bg-secondary-soft text-secondary-ink border border-secondary-border font-semibold">
                        {entry.karat}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <span className="text-fg-faint line-through mr-1.5">
                        {formatIDR(entry.oldSellPrice).replace('Rp', '').trim()}
                      </span>
                      <span className="font-medium text-fg">
                        {formatIDR(entry.newSellPrice)}
                      </span>
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleRevert(entry)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-accent-ink whitespace-nowrap disabled:opacity-50 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Pulihkan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Modal: Create / Edit Karat */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="karat-modal-title"
        >
          <div className="bg-surface border border-edge-strong rounded-xl w-full max-w-lg card-elevated overflow-hidden">
            <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between">
              <div>
                <h3 id="karat-modal-title" className="text-base font-semibold text-fg">
                  {modalMode === 'edit'
                    ? `Edit Varian ${karatForm.karat || 'Emas'}`
                    : 'Tambah Varian Karat / Seri Emas'}
                </h3>
                <p className="text-xs text-fg-faint mt-0.5">
                  Atur nama karat/seri, persentase kemurnian, kategori, dan tarif per gram.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="text-fg-faint hover:text-fg disabled:opacity-50 transition-colors"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveKaratModal(true);
              }}
              className="p-6 space-y-4"
            >
              {modalError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-lg text-xs font-medium bg-danger-soft border border-danger-border text-danger"
                >
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Nama Karat / Seri
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 23K atau Antam 2026"
                    value={karatForm.karat}
                    onChange={(e) =>
                      setKaratForm((f) => ({ ...f, karat: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg placeholder:text-fg-faint rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Kemurnian (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max="100"
                    required
                    value={karatForm.purityPercent}
                    onChange={(e) =>
                      setKaratForm((f) => ({
                        ...f,
                        purityPercent: e.target.value,
                      }))
                    }
                    className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-surface-input border border-edge text-fg placeholder:text-fg-faint rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Label Kadar / Keterangan
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Certicard baru / Non-RM"
                    value={karatForm.purityLabel}
                    onChange={(e) =>
                      setKaratForm((f) => ({ ...f, purityLabel: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg placeholder:text-fg-faint rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Kategori
                  </label>
                  <select
                    value={karatForm.category}
                    onChange={(e) =>
                      setKaratForm((f) => ({
                        ...f,
                        category: e.target.value as 'Logam Mulia' | 'Perhiasan',
                      }))
                    }
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                  >
                    <option value="Perhiasan">Perhiasan</option>
                    <option value="Logam Mulia">Logam Mulia</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-fg-secondary">
                    Tarif per Gram
                  </span>
                  {base24K && (
                    <button
                      type="button"
                      onClick={handleComputeFromBase24K}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-ink hover:underline"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Hitung dari acuan 24K × Kemurnian
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-fg-faint mb-1">
                      Harga Jual / gr (Rp)
                    </label>
                    <input
                      type="number"
                      step="1000"
                      min="0"
                      required
                      value={karatForm.sellPrice}
                      onChange={(e) =>
                        setKaratForm((f) => ({
                          ...f,
                          sellPrice: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-fg-faint mb-1">
                      Harga Buyback / gr (Rp)
                    </label>
                    <input
                      type="number"
                      step="1000"
                      min="0"
                      required
                      value={karatForm.buybackPrice}
                      onChange={(e) =>
                        setKaratForm((f) => ({
                          ...f,
                          buybackPrice: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-edge bg-surface-inset cursor-pointer">
                  <input
                    type="checkbox"
                    checked={karatForm.showOnWeb}
                    onChange={(e) =>
                      setKaratForm((f) => ({ ...f, showOnWeb: e.target.checked }))
                    }
                    className="h-4 w-4 rounded accent-[var(--theme-accent-solid)]"
                  />
                  <span className="text-xs font-medium text-fg-secondary">
                    Tampilkan di website
                  </span>
                </label>
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-edge bg-surface-inset cursor-pointer">
                  <input
                    type="checkbox"
                    checked={karatForm.lockedFromBulk}
                    onChange={(e) =>
                      setKaratForm((f) => ({ ...f, lockedFromBulk: e.target.checked }))
                    }
                    className="h-4 w-4 rounded accent-[var(--theme-accent-solid)]"
                  />
                  <span className="text-xs font-medium text-fg-secondary">
                    Kunci dari penyesuaian massal
                  </span>
                </label>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-end gap-2 border-t border-edge-subtle">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="h-9 px-3.5 text-xs font-medium text-fg-muted hover:text-fg disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSaveKaratModal(false)}
                  className="h-9 px-3.5 text-xs font-medium rounded-lg border border-edge text-accent-ink bg-surface-inset hover:bg-surface-hover disabled:opacity-50 transition-colors"
                >
                  Simpan ke Draf
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-9 px-4 text-xs font-semibold rounded-lg btn-cta disabled:opacity-50"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan & Publikasikan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-karat-title"
        >
          <div className="bg-surface border border-edge-strong rounded-xl w-full max-w-md card-elevated overflow-hidden">
            <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between">
              <h3 id="delete-karat-title" className="text-base font-semibold text-fg">
                Hapus Varian {deleteTarget.karat}?
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
                className="text-fg-faint hover:text-fg disabled:opacity-50 transition-colors"
                aria-label="Tutup dialog hapus"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {(() => {
                const cleanLabel = stripPurityPercent(deleteTarget.purityLabel);
                const meta = cleanLabel
                  ? `${cleanLabel} · ${deleteTarget.category}`
                  : deleteTarget.category;
                return (
                  <p className="text-sm text-fg-muted">
                    Varian <strong className="text-fg">{deleteTarget.karat}</strong> ({meta}) akan dihapus dari daftar harga emas dan website jika dipublikasikan.
                  </p>
                );
              })()}

              {deleteError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-lg text-xs font-medium bg-danger-soft border border-danger-border text-danger"
                >
                  {deleteError}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteError(null);
                  }}
                  className="h-9 px-3.5 text-xs font-medium text-fg-muted hover:text-fg disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleConfirmDelete(false)}
                  className="h-9 px-3.5 text-xs font-medium rounded-lg border border-edge text-fg-secondary bg-surface-inset hover:bg-surface-hover disabled:opacity-50 transition-colors"
                >
                  Hapus di Draf
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleConfirmDelete(true)}
                  className="h-9 px-4 text-xs font-semibold rounded-lg bg-danger-soft text-danger border border-danger-border hover:border-danger disabled:opacity-50 transition-colors"
                >
                  {isSaving ? 'Menghapus...' : 'Hapus & Publikasikan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
