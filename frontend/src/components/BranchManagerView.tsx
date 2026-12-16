import { useMemo, useState } from 'react';
import {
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
  onOpenPreview,
}: BranchManagerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('Semua');
  const [toast, setToast] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [form, setForm] = useState<CreateBranchPayload>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null);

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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-[#2A241B]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA]">
            Lokasi Cabang Emaspedia
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#A89F91]">
            Kelola cabang resmi, alamat lengkap, jam operasional, tautan Google Maps, dan nomor WhatsApp cabang yang tampil di website.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 self-start lg:self-auto text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Cabang
        </button>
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

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-100 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg self-start">
          {regions.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegionFilter(r)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                regionFilter === r
                  ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                  : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#8E8475] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari cabang atau alamat..."
            aria-label="Cari cabang"
            className="h-9 pl-8 pr-3 w-full sm:w-64 text-xs bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg text-zinc-900 dark:text-[#F6F2EA] placeholder:text-zinc-400 dark:placeholder:text-[#787063] focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
          />
        </div>
      </div>

      {/* Branches Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl p-10 text-center text-sm text-zinc-500 dark:text-[#A89F91]">
          Tidak ada cabang yang sesuai dengan filter saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((branch) => (
            <article
              key={branch.id}
              className={`bg-white dark:bg-[#161411] border rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors ${
                branch.showOnWeb
                  ? 'border-zinc-200 dark:border-[#2A241B]'
                  : 'border-zinc-200/60 dark:border-[#241F17] opacity-75'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border ${
                          branch.isFlagship
                            ? 'bg-[#FBF8F1] dark:bg-[#272014] text-[#785315] dark:text-[#E5C478] border-[#E6D2A8] dark:border-[#D4AF6A]/40'
                            : 'bg-zinc-50 dark:bg-[#1D1A15] text-zinc-600 dark:text-[#A89F91] border-zinc-200 dark:border-[#2E271D]'
                        }`}
                      >
                        {branch.isFlagship && <Sparkles className="w-3 h-3" />}
                        {branch.tag}
                      </span>
                      <span className="text-xs font-mono text-zinc-500 dark:text-[#8E8475]">
                        {branch.city} · Wilayah {branch.region}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                      {branch.name}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleVisible(branch)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors shrink-0 ${
                      branch.showOnWeb
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                        : 'bg-zinc-100 dark:bg-[#1D1A15] text-zinc-500 dark:text-[#8E8475] border-zinc-200 dark:border-[#2E271D]'
                    }`}
                  >
                    {branch.showOnWeb ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {branch.showOnWeb ? 'Tampil di Web' : 'Disembunyikan'}
                  </button>
                </div>

                <div className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-[#C5BDB0] leading-relaxed">
                  <MapPin className="w-4 h-4 text-[#966A1E] dark:text-[#D4AF6A] shrink-0 mt-0.5" />
                  <div>
                    <p>{branch.address}</p>
                    {branch.addressNote && (
                      <p className="mt-1 italic text-zinc-500 dark:text-[#8E8475]">{branch.addressNote}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-zinc-100 dark:border-[#241F17] text-xs">
                  <div className="flex items-start gap-2 text-zinc-600 dark:text-[#A89F91]">
                    <Clock className="w-3.5 h-3.5 text-[#966A1E] dark:text-[#D4AF6A] shrink-0 mt-0.5" />
                    <div className="space-y-1 flex-1">
                      {branch.hours.map((h, i) => (
                        <div key={`${h.days}-${i}`} className="flex justify-between gap-2">
                          <span>{h.days}</span>
                          <span className="font-mono text-zinc-800 dark:text-[#F6F2EA]">{h.time}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-zinc-700 dark:text-[#D6CEC0]">
                      <MessageCircle className="w-3.5 h-3.5 text-[#966A1E] dark:text-[#D4AF6A] shrink-0" />
                      <span className="font-mono">{branch.whatsapp}</span>
                    </div>
                    {branch.mapsUrl && (
                      <a
                        href={branch.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#966A1E] dark:text-[#E5C478] hover:underline"
                      >
                        Buka Google Maps
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-[#241F17]">
                <button
                  type="button"
                  onClick={() => openEdit(branch)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] bg-zinc-50 dark:bg-[#1D1A15] hover:bg-zinc-100 dark:hover:bg-[#262119] border border-zinc-200 dark:border-[#2E271D] rounded-lg transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Ubah Cabang
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(branch)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50/70 dark:bg-red-950/35 hover:bg-red-100 dark:hover:bg-red-950/55 border border-red-200/80 dark:border-red-500/30 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/40 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="branch-modal-title"
        >
          <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2C251B] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#161411] border-b border-zinc-200 dark:border-[#241F17] flex items-center justify-between">
              <h3 id="branch-modal-title" className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                {editingBranch ? `Ubah ${editingBranch.name}` : 'Tambah Cabang Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-zinc-400 dark:text-[#8E8475] hover:text-zinc-700 dark:hover:text-[#F6F2EA]"
                aria-label="Tutup modal cabang"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Nama Cabang
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Emaspedia Solo"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Nama Singkat
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Solo"
                    value={form.shortName}
                    onChange={(e) => setForm((p) => ({ ...p, shortName: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Kota / Area
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Seturan, Sleman"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Wilayah Filter
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Sleman / Magelang / Klaten"
                    value={form.region}
                    onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Label Cabang
                  </label>
                  <input
                    type="text"
                    placeholder="Cabang Resmi"
                    value={form.tag}
                    onChange={(e) => setForm((p) => ({ ...p, tag: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Alamat Lengkap
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full p-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                  Patokan / Catatan Lokasi (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pertigaan Pohon Ringin MAN 1..."
                  value={form.addressNote}
                  onChange={(e) => setForm((p) => ({ ...p, addressNote: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="0895-2917-7177"
                    value={form.whatsapp}
                    onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
                    className="w-full h-9 px-3 text-sm font-mono bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                    Tautan Google Maps
                  </label>
                  <input
                    type="url"
                    placeholder="https://maps.app.goo.gl/..."
                    value={form.mapsUrl}
                    onChange={(e) => setForm((p) => ({ ...p, mapsUrl: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              {/* Operational hours list */}
              <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-[#241F17]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-700 dark:text-[#D6CEC0]">
                    Jadwal Jam Operasional
                  </label>
                  <button
                    type="button"
                    onClick={addHourRow}
                    className="text-xs font-medium text-[#966A1E] dark:text-[#E5C478] hover:underline"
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
                        className="flex-1 h-8 px-2.5 text-xs bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-md"
                      />
                      <input
                        type="text"
                        placeholder="09.30 – 19.00"
                        value={h.time}
                        onChange={(e) => updateHourRow(idx, 'time', e.target.value)}
                        className="w-40 h-8 px-2.5 text-xs font-mono bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-md"
                      />
                      {form.hours.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeHourRow(idx)}
                          className="p-1.5 text-zinc-400 hover:text-red-500"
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
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-[#D6CEC0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFlagship}
                    onChange={(e) => setForm((p) => ({ ...p, isFlagship: e.target.checked }))}
                    className="rounded border-zinc-300 dark:border-[#30281E]"
                  />
                  Tandai sebagai Cabang Utama (Flagship)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-[#D6CEC0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.showOnWeb}
                    onChange={(e) => setForm((p) => ({ ...p, showOnWeb: e.target.checked }))}
                    className="rounded border-zinc-300 dark:border-[#30281E]"
                  />
                  Tampilkan di website publik
                </label>
              </div>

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
          className="fixed inset-0 z-50 bg-zinc-950/40 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2C251B] rounded-xl w-full max-w-sm shadow-xl overflow-hidden">
            <div className="p-6 space-y-3">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                Hapus Cabang &ldquo;{deleteTarget.name}&rdquo;?
              </h3>
              <p className="text-xs text-zinc-600 dark:text-[#A89F91] leading-relaxed">
                Cabang ini tidak akan lagi muncul di halaman Lokasi Cabang pada website Emaspedia.
              </p>
            </div>
            <div className="px-6 py-3.5 bg-zinc-50 dark:bg-[#1A1712] border-t border-zinc-200 dark:border-[#241F17] flex justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDeleteTarget(null)}
                className="h-8 px-3 text-xs font-medium text-zinc-600 dark:text-[#A89F91]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmDelete()}
                className="h-8 px-3.5 text-xs font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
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
