import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Inbox,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  ContactInquiry,
  InquiryStatus,
  PatchInquiryPayload,
} from '../types/dashboard';

interface InquiriesManagerViewProps {
  inquiries: ContactInquiry[];
  isRefreshing?: boolean;
  onRefresh?: () => void;
  onPatchInquiry: (id: string, payload: PatchInquiryPayload) => Promise<ContactInquiry>;
  onDeleteInquiry: (id: string) => Promise<void>;
}

function buildWhatsappReplyUrl(rawPhone: string, name: string, subject: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  const text = `Halo ${name}, terima kasih telah menghubungi Emaspedia terkait "${subject}".`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

const STATUS_META: Record<InquiryStatus, { label: string; badgeClass: string }> = {
  baru: {
    label: 'Baru',
    badgeClass:
      'bg-accent-soft text-accent-ink border-accent-border',
  },
  dibaca: {
    label: 'Dibaca',
    badgeClass:
      'bg-surface-inset text-fg-secondary border-edge',
  },
  dibalas: {
    label: 'Dibalas',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  },
};

export function InquiriesManagerView({
  inquiries,
  isRefreshing = false,
  onRefresh,
  onPatchInquiry,
  onDeleteInquiry,
}: InquiriesManagerViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(inquiries[0]?.id ?? '');
  const [noteDraft, setNoteDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      all: inquiries.length,
      baru: inquiries.filter((i) => i.status === 'baru').length,
      dibaca: inquiries.filter((i) => i.status === 'dibaca').length,
      dibalas: inquiries.filter((i) => i.status === 'dibalas').length,
    };
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.whatsapp ?? '').toLowerCase().includes(q) ||
        (item.email ?? '').toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, statusFilter, searchQuery]);

  const selected = useMemo(
    () => filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  useEffect(() => {
    setNoteDraft(selected?.adminNote ?? '');
  }, [selected?.id, selected?.adminNote]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const handleStatusChange = async (id: string, status: InquiryStatus) => {
    setIsSaving(true);
    try {
      await onPatchInquiry(id, { status });
      showToast(`Status pesan diubah menjadi "${STATUS_META[status].label}".`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setIsSaving(true);
    try {
      await onPatchInquiry(selected.id, { adminNote: noteDraft });
      showToast('Catatan internal admin tersimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await onDeleteInquiry(id);
    showToast('Pesan dihapus dari kotak masuk.');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-edge">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            Pesan Masuk Website
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Pesan dan permintaan konsultasi yang dikirim pengunjung melalui formulir halaman Kontak di website Emaspedia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-edge bg-surface-input text-fg-secondary hover:bg-surface-hover transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          )}
          <div className="inline-flex items-center p-1 bg-surface-inset border border-edge rounded-lg">
            {(['all', 'baru', 'dibaca', 'dibalas'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === key
                    ? 'bg-surface-elevated text-accent-ink shadow-xs border border-accent-border'
                    : 'text-fg-muted hover:text-fg border border-transparent'
                }`}
              >
                {key === 'all' ? 'Semua' : STATUS_META[key].label} ({counts[key]})
              </button>
            ))}
          </div>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 px-4 py-3 bg-accent-soft border border-accent-border rounded-lg text-sm font-medium text-fg"
        >
          <Check className="w-4 h-4 text-accent-ink" />
          {toast}
        </div>
      )}

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Inquiry list */}
        <div className="xl:col-span-5 bg-surface border border-edge rounded-xl overflow-hidden">
          <div className="p-4 border-b border-edge-subtle">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-fg-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pengirim, nomor WhatsApp, atau subjek..."
                aria-label="Cari pesan masuk"
                className="h-9 pl-8 pr-3 w-full text-xs bg-surface-input border border-edge rounded-lg text-fg placeholder:text-fg-faint focus:outline-none focus:border-ring-accent"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-fg-muted">
              <Inbox className="w-7 h-7 mx-auto mb-2 opacity-40" />
              Tidak ada pesan dalam filter ini.
            </div>
          ) : (
            <ul className="divide-y divide-edge-subtle">
              {filtered.map((item) => {
                const isSelected = selected?.id === item.id;
                const meta = STATUS_META[item.status];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left p-4 transition-colors ${
                        isSelected
                          ? 'bg-surface-active'
                          : 'hover:bg-surface-hover'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-fg truncate">
                          {item.name}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium rounded border shrink-0 ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-fg-secondary mt-1 truncate">
                        {item.subject}
                      </p>
                      <p className="text-xs text-fg-muted mt-1 line-clamp-1">
                        {item.message}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] font-mono text-fg-faint">
                        <span className="truncate">{item.whatsapp || item.email || '-'}</span>
                        <span className="shrink-0">{item.createdAt}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Selected Inquiry Inspector */}
        <div className="xl:col-span-7 bg-surface border border-edge rounded-xl p-6">
          {!selected ? (
            <div className="py-16 text-center text-sm text-fg-muted">
              Pilih salah satu pesan di sebelah kiri untuk membaca isi lengkap dan memperbarui status tindak lanjut.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-edge-subtle">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border ${
                        STATUS_META[selected.status].badgeClass
                      }`}
                    >
                      {STATUS_META[selected.status].label}
                    </span>
                    <span className="text-xs font-mono text-fg-faint">
                      {selected.createdAt}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-fg">
                    {selected.subject}
                  </h2>
                  <p className="text-xs text-fg-muted mt-1">
                    Dari <span className="font-medium text-fg">{selected.name}</span> ·{' '}
                    {(() => {
                      const waUrl = selected.whatsapp
                        ? buildWhatsappReplyUrl(selected.whatsapp, selected.name, selected.subject)
                        : null;
                      if (waUrl) {
                        return (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-accent-ink hover:underline"
                          >
                            {selected.whatsapp}
                          </a>
                        );
                      }
                      if (selected.email) {
                        return (
                          <a
                            href={`mailto:${selected.email}`}
                            className="font-mono text-accent-ink hover:underline"
                          >
                            {selected.email}
                          </a>
                        );
                      }
                      return <span className="font-mono">-</span>;
                    })()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(() => {
                    const waUrl = selected.whatsapp
                      ? buildWhatsappReplyUrl(selected.whatsapp, selected.name, selected.subject)
                      : null;
                    if (waUrl) {
                      return (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            if (selected.status === 'baru') {
                              void handleStatusChange(selected.id, 'dibalas');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg btn-cta"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Balas WhatsApp
                        </a>
                      );
                    }
                    if (selected.email) {
                      return (
                        <a
                          href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`}
                          onClick={() => {
                            if (selected.status === 'baru') {
                              void handleStatusChange(selected.id, 'dibalas');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg btn-cta"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Balas Email
                        </a>
                      );
                    }
                    return null;
                  })()}
                  <button
                    type="button"
                    onClick={() => void handleDelete(selected.id)}
                    aria-label="Hapus pesan ini"
                    className="h-8 px-2.5 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50/70 dark:bg-red-950/35 hover:bg-red-100 dark:hover:bg-red-950/55 border border-red-200/80 dark:border-red-500/30 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-surface-inset border border-edge-subtle text-sm text-fg leading-relaxed whitespace-pre-wrap">
                {selected.message}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-fg-muted">
                  Ubah Status Penanganan
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['baru', 'dibaca', 'dibalas'] as InquiryStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={isSaving || selected.status === st}
                      onClick={() => void handleStatusChange(selected.id, st)}
                      className={`h-8 px-3 text-xs font-medium rounded-lg border transition-colors ${
                        selected.status === st
                          ? 'bg-accent-solid text-accent-solid-fg border-transparent font-semibold'
                          : 'bg-surface-input text-fg-secondary border-edge hover:bg-surface-hover'
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={(e) => void handleSaveNote(e)} className="space-y-3 pt-4 border-t border-edge-subtle">
                <label className="block text-xs font-medium text-fg-secondary">
                  Catatan Internal Tim Emaspedia
                </label>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Catat hasil tindak lanjut, cabang tujuan, atau nomor WhatsApp yang menghubungi..."
                  className="w-full p-3 text-sm bg-surface-input border border-edge text-fg placeholder:text-fg-faint rounded-lg focus:outline-none focus:border-ring-accent"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="h-8 px-3.5 text-xs font-semibold rounded-lg btn-cta disabled:opacity-50"
                  >
                    {isSaving ? 'Menyimpan...' : 'Simpan Catatan'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
