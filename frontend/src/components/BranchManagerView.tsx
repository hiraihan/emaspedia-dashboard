import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Branch,
  BranchHour,
  CreateBranchPayload,
  PatchBranchPayload,
} from '../types/dashboard';

interface BranchManagerViewProps {
  branches: Branch[];
  onCreateBranch: (payload: CreateBranchPayload) => Promise<Branch>;
  onPatchBranch: (id: string, payload: PatchBranchPayload) => Promise<Branch>;
  onDeleteBranch: (id: string) => Promise<void>;
  onReorderBranches: (branchIds: string[]) => Promise<void>;
  onOpenPreview: () => void;
}

const emptyForm = (): CreateBranchPayload => ({
  name: '',
  shortName: '',
  city: '',
  region: '',
  address: '',
  addressNote: '',
  hours: [{ days: 'Senin – Jumat', time: '09.30 – 19.00' }],
  whatsapp: '',
  mapsUrl: '',
  tag: 'Cabang Resmi',
  isFlagship: false,
  showOnWeb: true,
});

export function BranchManagerView({
  branches,
  onCreateBranch,
  onPatchBranch,
  onDeleteBranch,
  onReorderBranches,
  onOpenPreview,
}: BranchManagerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('Semua');
  const [toast, setToast] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [form, setForm] = useState<CreateBranchPayload>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null);

  const isFilterActive = regionFilter !== 'Semua' || searchQuery.trim().length > 0;

  const regions = useMemo(() => {
    const unique = Array.from(new Set(branches.map((b) => b.region).filter(Boolean)));
    return ['Semua', ...unique];
  }, [branches]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((b) => {
      if (regionFilter !== 'Semua' && b.region !== regionFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.region.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q)
      );
    });
  }, [branches, regionFilter, searchQuery]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const openCreate = () => {
    setEditingBranch(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (b: Branch) => {
    setEditingBranch(b);
    setForm({
      name: b.name,
      shortName: b.shortName,
      city: b.city,
      region: b.region,
      address: b.address,
      addressNote: b.addressNote,
      hours: b.hours.length > 0 ? b.hours.map((h) => ({ ...h })) : [{ days: '', time: '' }],
      whatsapp: b.whatsapp,
      whatsappHref: b.whatsappHref,
      mapsUrl: b.mapsUrl,
      tag: b.tag,
      isFlagship: b.isFlagship,
      showOnWeb: b.showOnWeb,
    });
    setModalOpen(true);
  };

  const updateHourRow = (idx: number, field: keyof BranchHour, value: string) => {
    setForm((prev) => ({
      ...prev,
      hours: prev.hours.map((h, i) => (i === idx ? { ...h, [field]: value } : h)),
    }));
  };

  const addHourRow = () => {
    setForm((prev) => ({
      ...prev,
      hours: [...prev.hours, { days: '', time: '' }],
    }));
  };

  const removeHourRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      hours: prev.hours.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedHours = form.hours
      .map((h) => ({ days: h.days.trim(), time: h.time.trim() }))
      .filter((h) => h.days || h.time);

    const payload: CreateBranchPayload = {
      ...form,
      name: form.name.trim(),
      shortName: form.shortName.trim() || form.city.trim(),
      city: form.city.trim(),
      region: form.region.trim(),
      address: form.address.trim(),
      addressNote: form.addressNote.trim(),
      whatsapp: form.whatsapp.trim(),
      mapsUrl: form.mapsUrl.trim(),
      tag: form.tag.trim() || (form.isFlagship ? 'Cabang Utama' : 'Cabang Resmi'),
      hours: cleanedHours.length > 0 ? cleanedHours : [{ days: 'Senin – Sabtu', time: '09.30 – 17.00' }],
    };

    setIsSubmitting(true);
    try {
      if (editingBranch) {
        const updated = await onPatchBranch(editingBranch.id, payload);
        showToast(`Cabang "${updated.name}" berhasil diperbarui.`);
      } else {
        const created = await onCreateBranch(payload);
        showToast(`Cabang "${created.name}" berhasil ditambahkan ke website.`);
      }
      setModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleVisible = async (b: Branch) => {
    await onPatchBranch(b.id, { showOnWeb: !b.showOnWeb });
    showToast(
      !b.showOnWeb
        ? `Cabang "${b.name}" ditampilkan di website.`
        : `Cabang "${b.name}" disembunyikan dari website.`
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      await onDeleteBranch(deleteTarget.id);
      showToast(`Cabang "${deleteTarget.name}" telah dihapus.`);
      setDeleteTarget(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMoveBranch = async (index: number, direction: -1 | 1) => {
    if (isFilterActive || isReordering) return;
    const target = index + direction;
    if (target < 0 || target >= branches.length) return;
    const nextOrder = branches.map((b) => b.id);
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(target, 0, moved);
    setIsReordering(true);
    try {
      await onReorderBranches(nextOrder);
      showToast('Urutan cabang berhasil diperbarui.');
    } catch {
      // Rollback and error banner are handled by parent
    } finally {
      setIsReordering(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-edge">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            Lokasi Cabang Emaspedia
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Kelola cabang resmi, alamat lengkap, jam operasional, tautan Google Maps, dan nomor WhatsApp cabang yang tampil di website.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 self-start lg:self-auto btn-cta"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Cabang
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center justify-between px-4 py-3 bg-accent-soft border border-accent-border rounded-lg text-sm text-fg"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 text-accent-ink" />
            {toast}
          </span>
          <button
            type="button"
            onClick={onOpenPreview}
            className="text-xs font-medium text-accent-ink underline hover:opacity-80"
          >
            Lihat di Pratinjau
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-surface-inset border border-edge rounded-lg self-start">
          {regions.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegionFilter(r)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                regionFilter === r
                  ? 'bg-surface-elevated text-accent-ink shadow-xs border border-accent-border'
                  : 'text-fg-muted hover:text-fg border border-transparent'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-fg-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari cabang atau alamat..."
            aria-label="Cari cabang"
            className="h-9 pl-8 pr-3 w-full sm:w-64 text-xs bg-surface-input border border-edge rounded-lg text-fg placeholder:text-fg-faint focus:outline-none focus:border-ring-accent"
          />
        </div>
      </div>

      {/* Branches Grid */}
      {filtered.length === 0 ? (
        <div className="bg-surface border border-edge rounded-xl p-10 text-center text-sm text-fg-muted card-elevated">
          Tidak ada cabang yang sesuai dengan filter saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((branch, idx) => (
            <article
              key={branch.id}
              className={`bg-surface border rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors card-elevated ${
                branch.showOnWeb
                  ? branch.isFlagship
                    ? 'border-edge border-t-2 border-t-card-top-accent'
                    : 'border-edge'
                  : 'border-edge-subtle opacity-75'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border ${
                          branch.isFlagship
                            ? 'bg-accent-soft text-accent-ink border-accent-border'
                            : 'bg-secondary-soft text-secondary-ink border-secondary-border'
                        }`}
                      >
                        {branch.isFlagship && <Sparkles className="w-3 h-3" />}
                        {branch.tag}
                      </span>
                      <span className="text-xs font-mono text-fg-faint">
                        {branch.city} · Wilayah {branch.region}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold text-fg">
                      {branch.name}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleVisible(branch)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors shrink-0 ${
                      branch.showOnWeb
                        ? 'bg-positive-soft text-positive border-positive-border'
                        : 'bg-surface-inset text-fg-faint border-edge'
                    }`}
                  >
                    {branch.showOnWeb ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {branch.showOnWeb ? 'Tampil di Web' : 'Disembunyikan'}
                  </button>
                </div>

                <div className="flex items-start gap-2.5 text-xs text-fg-secondary leading-relaxed">
                  <MapPin className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <div>
                    <p>{branch.address}</p>
                    {branch.addressNote && (
                      <p className="mt-1 italic text-fg-faint">{branch.addressNote}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-edge-subtle text-xs">
                  <div className="flex items-start gap-2 text-fg-muted">
                    <Clock className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <div className="space-y-1 flex-1">
                      {branch.hours.map((h, i) => (
                        <div key={`${h.days}-${i}`} className="flex justify-between gap-2">
                          <span>{h.days}</span>
                          <span className="font-mono text-fg">{h.time}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-fg-secondary">
                      <MessageCircle className="w-3.5 h-3.5 text-accent shrink-0" />
                      <span className="font-mono">{branch.whatsapp}</span>
                    </div>
                    {branch.mapsUrl && (
                      <a
                        href={branch.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:underline"
                      >
                        Buka Google Maps
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-edge-subtle">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isFilterActive || isReordering || idx === 0}
                    onClick={() => void handleMoveBranch(idx, -1)}
                    aria-label={`Naikkan urutan cabang ${branch.name}`}
                    title={
                      isFilterActive
                        ? 'Nonaktifkan filter & pencarian untuk mengubah urutan'
                        : 'Naikkan urutan cabang'
                    }
                    className="p-1.5 text-fg-faint hover:text-accent-ink hover:bg-surface-hover border border-edge bg-surface-inset rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isFilterActive || isReordering || idx === filtered.length - 1}
                    onClick={() => void handleMoveBranch(idx, 1)}
                    aria-label={`Turunkan urutan cabang ${branch.name}`}
                    title={
                      isFilterActive
                        ? 'Nonaktifkan filter & pencarian untuk mengubah urutan'
                        : 'Turunkan urutan cabang'
                    }
                    className="p-1.5 text-fg-faint hover:text-accent-ink hover:bg-surface-hover border border-edge bg-surface-inset rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(branch)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-fg-secondary bg-surface-inset hover:bg-surface-hover border border-edge rounded-lg transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Ubah Cabang
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(branch)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-danger bg-danger-soft hover:border-danger border border-danger-border rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="branch-modal-title"
        >
          <div className="bg-surface border border-edge rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto card-elevated">
            <div className="sticky top-0 z-10 px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between">
              <h3 id="branch-modal-title" className="text-base font-semibold text-fg">
                {editingBranch ? `Ubah ${editingBranch.name}` : 'Tambah Cabang Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-fg-faint hover:text-fg"
                aria-label="Tutup modal cabang"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Nama Cabang
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Emaspedia Solo"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Nama Singkat
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Solo"
                    value={form.shortName}
                    onChange={(e) => setForm((p) => ({ ...p, shortName: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Kota / Area
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Seturan, Sleman"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Wilayah Filter
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Sleman / Magelang / Klaten"
                    value={form.region}
                    onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Label Cabang
                  </label>
                  <input
                    type="text"
                    placeholder="Cabang Resmi"
                    value={form.tag}
                    onChange={(e) => setForm((p) => ({ ...p, tag: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Alamat Lengkap
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full p-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Patokan / Catatan Lokasi (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pertigaan Pohon Ringin MAN 1..."
                  value={form.addressNote}
                  onChange={(e) => setForm((p) => ({ ...p, addressNote: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="0895-2917-7177"
                    value={form.whatsapp}
                    onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
                    className="w-full h-9 px-3 text-sm font-mono bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Tautan Google Maps
                  </label>
                  <input
                    type="url"
                    placeholder="https://maps.app.goo.gl/..."
                    value={form.mapsUrl}
                    onChange={(e) => setForm((p) => ({ ...p, mapsUrl: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
              </div>

              {/* Operational hours list */}
              <div className="space-y-2 pt-2 border-t border-edge-subtle">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-fg-secondary">
                    Jadwal Jam Operasional
                  </label>
                  <button
                    type="button"
                    onClick={addHourRow}
                    className="text-xs font-medium text-accent-ink hover:underline"
                  >
                    + Tambah Baris Jam
                  </button>
                </div>
                <div className="space-y-2">
                  {form.hours.map((h, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Senin – Jumat"
                        value={h.days}
                        onChange={(e) => updateHourRow(idx, 'days', e.target.value)}
                        className="flex-1 h-8 px-2.5 text-xs bg-surface-input border border-edge text-fg rounded-md focus:outline-none focus:border-ring-accent"
                      />
                      <input
                        type="text"
                        placeholder="09.30 – 19.00"
                        value={h.time}
                        onChange={(e) => updateHourRow(idx, 'time', e.target.value)}
                        className="w-40 h-8 px-2.5 text-xs font-mono bg-surface-input border border-edge text-fg rounded-md focus:outline-none focus:border-ring-accent"
                      />
                      {form.hours.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeHourRow(idx)}
                          className="p-1.5 text-fg-faint hover:text-danger transition-colors"
                          aria-label="Hapus baris jam"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-fg-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFlagship}
                    onChange={(e) => setForm((p) => ({ ...p, isFlagship: e.target.checked }))}
                    className="rounded border-edge-strong accent-[var(--theme-accent-solid)]"
                  />
                  Tandai sebagai Cabang Utama (Flagship)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-fg-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.showOnWeb}
                    onChange={(e) => setForm((p) => ({ ...p, showOnWeb: e.target.checked }))}
                    className="rounded border-edge-strong accent-[var(--theme-accent-solid)]"
                  />
                  Tampilkan di website publik
                </label>
              </div>

              <div className="pt-4 border-t border-edge-subtle flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 px-4 text-xs font-medium text-fg-muted hover:text-fg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-4 text-xs font-semibold rounded-lg btn-cta disabled:opacity-50"
                >
                  {isSubmitting ? 'Menyimpan...' : editingBranch ? 'Simpan Perubahan' : 'Tambahkan Cabang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-edge rounded-xl w-full max-w-sm card-elevated overflow-hidden">
            <div className="p-6 space-y-3">
              <h3 className="text-base font-semibold text-fg">
                Hapus Cabang &ldquo;{deleteTarget.name}&rdquo;?
              </h3>
              <p className="text-xs text-fg-muted leading-relaxed">
                Cabang ini tidak akan lagi muncul di halaman Lokasi Cabang pada website Emaspedia.
              </p>
            </div>
            <div className="px-6 py-3.5 bg-card-header border-t border-edge-subtle flex justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDeleteTarget(null)}
                className="h-8 px-3 text-xs font-medium text-fg-muted hover:text-fg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmDelete()}
                className="h-8 px-3.5 text-xs font-semibold rounded-lg bg-danger-soft text-danger border border-danger-border hover:border-danger disabled:opacity-50 transition-colors"
              >
                {isSubmitting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
