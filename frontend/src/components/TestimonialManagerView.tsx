import { useMemo, useState } from 'react';
import {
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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-[#2A241B]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA]">
            Testimoni Pelanggan
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#A89F91]">
            Kelola ulasan pelanggan Emaspedia yang tampil di halaman Beranda dan halaman Testimoni website.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-[#1A1712] border border-zinc-200 dark:border-[#2E271D] flex items-center gap-2 text-xs">
            <Star className="w-4 h-4 fill-[#B4832C] text-[#B4832C] dark:fill-[#E5C478] dark:text-[#E5C478]" />
            <span className="font-mono font-semibold text-zinc-900 dark:text-[#E5C478]">
              {avgRating.toFixed(1)}/5
            </span>
            <span className="text-zinc-500 dark:text-[#8E8475]">
              ({testimonials.filter((t) => t.showOnWeb).length} aktif)
            </span>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Testimoni
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center justify-between px-4 py-3 bg-[#FBF8F1] dark:bg-[#211C13] border border-[#E6D2A8] dark:border-[#D4AF6A]/35 rounded-lg text-sm text-zinc-900 dark:text-[#F6F2EA]"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 text-[#966A1E] dark:text-[#E5C478]" />
            {toast}
          </span>
          <button
            type="button"
            onClick={onOpenPreview}
            className="text-xs font-medium text-[#966A1E] dark:text-[#E5C478] underline hover:text-[#785315]"
          >
            Lihat di Pratinjau
          </button>
        </div>
      )}

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-100 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg self-start">
          {['Semua', ...branchOptions].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBranchFilter(b)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                branchFilter === b
                  ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                  : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
              }`}
            >
              {b === 'Semua' ? 'Semua Cabang' : b}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#8E8475] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau kutipan..."
            aria-label="Cari testimoni"
            className="h-9 pl-8 pr-3 w-full sm:w-64 text-xs bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
          />
        </div>
      </div>

      {/* Testimonials List */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl p-10 text-center text-sm text-zinc-500 dark:text-[#A89F91]">
          Tidak ada testimoni yang sesuai dengan filter saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <article
              key={item.id}
              className={`bg-white dark:bg-[#161411] border rounded-xl p-6 flex flex-col justify-between gap-4 ${
                item.showOnWeb
                  ? 'border-zinc-200 dark:border-[#2A241B]'
                  : 'border-zinc-200/60 dark:border-[#241F17] opacity-75'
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
                            ? 'fill-[#B4832C] text-[#B4832C] dark:fill-[#E5C478] dark:text-[#E5C478]'
                            : 'text-zinc-300 dark:text-[#3B3327]'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleVisible(item)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border ${
                      item.showOnWeb
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                        : 'bg-zinc-100 dark:bg-[#1D1A15] text-zinc-500 dark:text-[#8E8475] border-zinc-200 dark:border-[#2E271D]'
                    }`}
                  >
                    {item.showOnWeb ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    {item.showOnWeb ? 'Tampil' : 'Sembunyi'}
                  </button>
                </div>

                <p className="text-sm text-zinc-800 dark:text-[#F6F2EA] leading-relaxed">
                  &ldquo;{item.quote}&rdquo;
                </p>

                {item.highlight && (
                  <p className="text-xs font-medium text-[#966A1E] dark:text-[#E5C478] border-l-2 border-[#D4AF6A] pl-2.5">
                    {item.highlight}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-zinc-100 dark:border-[#241F17] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-[#F6F2EA] truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-[#8E8475] truncate">
                    {item.role} · {item.city} · Cabang {item.branch}
                  </p>
                  <p className="text-[10px] font-mono text-zinc-400 dark:text-[#6C6356] mt-0.5">
                    {item.date}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Ubah testimoni ${item.name}`}
                    className="p-1.5 text-zinc-500 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#E5C478] rounded-md hover:bg-zinc-100 dark:hover:bg-[#1D1A15]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    aria-label={`Hapus testimoni ${item.name}`}
                    className="p-1.5 text-zinc-400 dark:text-[#787063] hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30"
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
          className="fixed inset-0 z-50 bg-zinc-950/40 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="testimonial-modal-title"
        >
          <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2C251B] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-[#241F17] flex items-center justify-between">
              <h3 id="testimonial-modal-title" className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                {editing ? `Ubah Testimoni ${editing.name}` : 'Tambah Testimoni Pelanggan'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#F6F2EA]"
                aria-label="Tutup modal testimoni"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Nama Pelanggan
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Profesi / Peran
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pengusaha"
                    value={form.role}
                    onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Kota
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Cabang
                  </label>
                  <select
                    value={form.branch}
                    onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  >
                    {branchOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Rating (1–5)
                  </label>
                  <select
                    value={form.rating}
                    onChange={(e) => setForm((p) => ({ ...p, rating: Number(e.target.value) }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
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
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Kutipan Ulasan
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.quote}
                  onChange={(e) => setForm((p) => ({ ...p, quote: e.target.value }))}
                  className="w-full p-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Sorotan Singkat (Highlight)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Buyback cepat, adil, dan tanpa biaya tersembunyi."
                  value={form.highlight}
                  onChange={(e) => setForm((p) => ({ ...p, highlight: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Periode Ulasan
                </label>
                <input
                  type="text"
                  placeholder="Desember 2026"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-[#D6CEC0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showOnWeb}
                  onChange={(e) => setForm((p) => ({ ...p, showOnWeb: e.target.checked }))}
                  className="rounded border-zinc-300 dark:border-[#30281E]"
                />
                Tampilkan testimoni ini di website publik
              </label>

              <div className="pt-4 border-t border-zinc-100 dark:border-[#241F17] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 px-4 text-xs font-medium text-zinc-600 dark:text-[#A89F91]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-4 text-xs font-medium rounded-lg text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold disabled:opacity-50"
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
