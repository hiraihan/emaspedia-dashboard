import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Branch,
  CreateTestimonialPayload,
  PatchTestimonialPayload,
  Testimonial,
} from '../types/dashboard';

interface TestimonialManagerViewProps {
  testimonials: Testimonial[];
  branches: Branch[];
  onCreateTestimonial: (payload: CreateTestimonialPayload) => Promise<Testimonial>;
  onPatchTestimonial: (id: string, payload: PatchTestimonialPayload) => Promise<Testimonial>;
  onDeleteTestimonial: (id: string) => Promise<void>;
  onReorderTestimonials: (testimonialIds: string[]) => Promise<void>;
  onOpenPreview: () => void;
}

const emptyTestimonial = (defaultBranch: string): CreateTestimonialPayload => ({
  name: '',
  role: '',
  city: 'Sleman',
  branch: defaultBranch,
  rating: 5,
  quote: '',
  highlight: '',
  date: 'Desember 2026',
  avatarIndex: 1,
  showOnWeb: true,
});

export function TestimonialManagerView({
  testimonials,
  branches,
  onCreateTestimonial,
  onPatchTestimonial,
  onDeleteTestimonial,
  onReorderTestimonials,
  onOpenPreview,
}: TestimonialManagerViewProps) {
  const defaultBranchName = branches[0]?.shortName ?? 'Seturan';
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('Semua');
  const [toast, setToast] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Testimonial | null>(null);
  const [form, setForm] = useState<CreateTestimonialPayload>(() => emptyTestimonial(defaultBranchName));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReordering, setIsReordering] = useState(false);

  const isFilterActive = branchFilter !== 'Semua' || searchQuery.trim().length > 0;

  const branchOptions = useMemo(() => {
    const fromBranches = branches.map((b) => b.shortName).filter(Boolean);
    const fromTestimonials = testimonials.map((t) => t.branch).filter(Boolean);
    return Array.from(new Set([...fromBranches, ...fromTestimonials]));
  }, [branches, testimonials]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return testimonials.filter((t) => {
      if (branchFilter !== 'Semua' && t.branch !== branchFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.quote.toLowerCase().includes(q) ||
        t.highlight.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q)
      );
    });
  }, [testimonials, branchFilter, searchQuery]);

  const avgRating = useMemo(() => {
    const visible = testimonials.filter((t) => t.showOnWeb);
    if (visible.length === 0) return 4.9;
    const sum = visible.reduce((acc, t) => acc + t.rating, 0);
    return Math.round((sum / visible.length) * 10) / 10;
  }, [testimonials]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyTestimonial(branchOptions[0] ?? 'Seturan'));
    setModalOpen(true);
  };

  const openEdit = (item: Testimonial) => {
    setEditing(item);
    setForm({
      name: item.name,
      role: item.role,
      city: item.city,
      branch: item.branch,
      rating: item.rating,
      quote: item.quote,
      highlight: item.highlight,
      date: item.date,
      avatarIndex: item.avatarIndex,
      showOnWeb: item.showOnWeb,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload: CreateTestimonialPayload = {
        ...form,
        name: form.name.trim(),
        role: form.role.trim() || 'Pelanggan',
        city: form.city.trim() || 'Sleman',
        branch: form.branch.trim() || defaultBranchName,
        quote: form.quote.trim(),
        highlight: form.highlight.trim() || 'Pelayanan jujur dan transparan.',
        date: form.date.trim() || 'Desember 2026',
      };
      if (editing) {
        const updated = await onPatchTestimonial(editing.id, payload);
        showToast(`Testimoni dari "${updated.name}" diperbarui.`);
      } else {
        const created = await onCreateTestimonial(payload);
        showToast(`Testimoni dari "${created.name}" ditambahkan ke website.`);
      }
      setModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleVisible = async (t: Testimonial) => {
    await onPatchTestimonial(t.id, { showOnWeb: !t.showOnWeb });
    showToast(
      !t.showOnWeb
        ? `Testimoni "${t.name}" ditampilkan di website.`
        : `Testimoni "${t.name}" disembunyikan.`
    );
  };

  const handleDelete = async (t: Testimonial) => {
    await onDeleteTestimonial(t.id);
    showToast(`Testimoni "${t.name}" dihapus.`);
  };

  const handleMoveTestimonial = async (index: number, direction: -1 | 1) => {
    if (isFilterActive || isReordering) return;
    const target = index + direction;
    if (target < 0 || target >= testimonials.length) return;
    const nextOrder = testimonials.map((t) => t.id);
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(target, 0, moved);
    setIsReordering(true);
    try {
      await onReorderTestimonials(nextOrder);
      showToast('Urutan testimoni berhasil diperbarui.');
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
            Testimoni Pelanggan
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Kelola ulasan pelanggan Emaspedia yang tampil di halaman Beranda dan halaman Testimoni website.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-lg bg-accent-soft border border-accent-border flex items-center gap-2 text-xs">
            <Star className="w-4 h-4 fill-accent text-accent" />
            <span className="font-mono font-semibold text-accent-ink">
              {avgRating.toFixed(1)}/5
            </span>
            <span className="text-fg-muted">
              ({testimonials.filter((t) => t.showOnWeb).length} aktif)
            </span>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 btn-cta"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Testimoni
          </button>
        </div>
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

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-surface-inset border border-edge rounded-lg self-start">
          {['Semua', ...branchOptions].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBranchFilter(b)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                branchFilter === b
                  ? 'bg-surface-elevated text-accent-ink shadow-xs border border-accent-border'
                  : 'text-fg-muted hover:text-fg border border-transparent'
              }`}
            >
              {b === 'Semua' ? 'Semua Cabang' : b}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-fg-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau kutipan..."
            aria-label="Cari testimoni"
            className="h-9 pl-8 pr-3 w-full sm:w-64 text-xs bg-surface-input border border-edge rounded-lg text-fg placeholder:text-fg-faint focus:outline-none focus:border-ring-accent"
          />
        </div>
      </div>

      {/* Testimonials List */}
      {filtered.length === 0 ? (
        <div className="bg-surface border border-edge rounded-xl p-10 text-center text-sm text-fg-muted card-elevated">
          Tidak ada testimoni yang sesuai dengan filter saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item, idx) => (
            <article
              key={item.id}
              className={`bg-surface border rounded-xl p-6 flex flex-col justify-between gap-4 card-elevated ${
                item.showOnWeb
                  ? 'border-edge border-t-2 border-t-card-top-accent'
                  : 'border-edge-subtle opacity-75'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5" aria-label={`Rating ${item.rating} dari 5`}>
                    {Array.from({ length: 5 }, (_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${
                          idx < item.rating
                            ? 'fill-accent text-accent'
                            : 'text-edge-strong'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleVisible(item)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border transition-colors ${
                      item.showOnWeb
                        ? 'bg-positive-soft text-positive border-positive-border'
                        : 'bg-surface-inset text-fg-faint border-edge'
                    }`}
                  >
                    {item.showOnWeb ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    {item.showOnWeb ? 'Tampil' : 'Sembunyi'}
                  </button>
                </div>

                <p className="text-sm text-fg leading-relaxed">
                  &ldquo;{item.quote}&rdquo;
                </p>

                {item.highlight && (
                  <p className="text-xs font-medium text-accent-ink border-l-2 border-accent pl-2.5">
                    {item.highlight}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-edge-subtle flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-fg truncate">
                    {item.name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-fg-faint">
                    <span className="truncate">
                      {item.role} · {item.city}
                    </span>
                    <span className="inline-flex px-1.5 py-0.25 text-[10px] font-medium rounded bg-secondary-soft text-secondary-ink border border-secondary-border">
                      Cabang {item.branch}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-fg-faint mt-1">
                    {item.date}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={isFilterActive || isReordering || idx === 0}
                    onClick={() => void handleMoveTestimonial(idx, -1)}
                    aria-label={`Naikkan urutan testimoni ${item.name}`}
                    title={
                      isFilterActive
                        ? 'Nonaktifkan filter & pencarian untuk mengubah urutan'
                        : 'Naikkan urutan testimoni'
                    }
                    className="p-1.5 text-fg-faint hover:text-accent-ink rounded-md hover:bg-surface-hover transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isFilterActive || isReordering || idx === filtered.length - 1}
                    onClick={() => void handleMoveTestimonial(idx, 1)}
                    aria-label={`Turunkan urutan testimoni ${item.name}`}
                    title={
                      isFilterActive
                        ? 'Nonaktifkan filter & pencarian untuk mengubah urutan'
                        : 'Turunkan urutan testimoni'
                    }
                    className="p-1.5 text-fg-faint hover:text-accent-ink rounded-md hover:bg-surface-hover transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Ubah testimoni ${item.name}`}
                    className="p-1.5 text-fg-muted hover:text-accent-ink rounded-md hover:bg-surface-hover"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    aria-label={`Hapus testimoni ${item.name}`}
                    className="p-1.5 text-fg-faint hover:text-danger rounded-md hover:bg-danger-soft transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal: Add / Edit Testimonial */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="testimonial-modal-title"
        >
          <div className="bg-surface border border-edge rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto card-elevated">
            <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between">
              <h3 id="testimonial-modal-title" className="text-base font-semibold text-fg">
                {editing ? `Ubah Testimoni ${editing.name}` : 'Tambah Testimoni Pelanggan'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-fg-faint hover:text-fg"
                aria-label="Tutup modal testimoni"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Nama Pelanggan
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Profesi / Peran
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pengusaha"
                    value={form.role}
                    onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Kota
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Cabang
                  </label>
                  <select
                    value={form.branch}
                    onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  >
                    {branchOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1">
                    Rating (1–5)
                  </label>
                  <select
                    value={form.rating}
                    onChange={(e) => setForm((p) => ({ ...p, rating: Number(e.target.value) }))}
                    className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Bintang
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Kutipan Ulasan
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.quote}
                  onChange={(e) => setForm((p) => ({ ...p, quote: e.target.value }))}
                  className="w-full p-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Sorotan Singkat (Highlight)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Buyback cepat, adil, dan tanpa biaya tersembunyi."
                  value={form.highlight}
                  onChange={(e) => setForm((p) => ({ ...p, highlight: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Periode Ulasan
                </label>
                <input
                  type="text"
                  placeholder="Desember 2026"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-fg-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showOnWeb}
                  onChange={(e) => setForm((p) => ({ ...p, showOnWeb: e.target.checked }))}
                  className="rounded border-edge-strong accent-[var(--theme-accent-solid)]"
                />
                Tampilkan testimoni ini di website publik
              </label>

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
                  {isSubmitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambahkan Testimoni'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
