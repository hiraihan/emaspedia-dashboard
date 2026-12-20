import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  MoreVertical,
  RotateCcw,
  Save,
  Undo2,
  Upload,
  X,
} from 'lucide-react';

export interface DirtySectionItem {
  key: string;
  label: string;
  tabId: string;
}

interface StudioSaveBarProps {
  dirtySections: DirtySectionItem[];
  isSaving: boolean;
  onSave: () => Promise<void>;
  onDiscard: () => void;
  onResetAll: () => void;
  onOpenExport: () => void;
  onOpenImport: () => void;
  onJumpToTab: (tabId: string) => void;
}

export function StudioSaveBar({
  dirtySections,
  isSaving,
  onSave,
  onDiscard,
  onResetAll,
  onOpenExport,
  onOpenImport,
  onJumpToTab,
}: StudioSaveBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'discard' | 'resetAll' | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isDirty = dirtySections.length > 0;

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!confirmAction) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        setConfirmAction(null);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [confirmAction, isSaving]);

  const handleConfirm = () => {
    if (confirmAction === 'discard') {
      onDiscard();
    } else if (confirmAction === 'resetAll') {
      onResetAll();
    }
    setConfirmAction(null);
  };

  return (
    <>
      <div
        role="region"
        aria-label="Bilah penyimpanan kustomisasi website"
        className={`sticky bottom-4 z-20 rounded-xl border px-4 py-3 bg-surface-elevated card-elevated shadow-lg transition-colors ${
          isDirty ? 'border-accent-border' : 'border-edge'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Status & dirty section quick-jump chips */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-2 text-xs font-semibold ${
                isDirty ? 'text-accent-ink' : 'text-fg-muted'
              }`}
            >
              {isDirty ? (
                <span className="h-2 w-2 rounded-full bg-accent-solid shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-positive shrink-0" aria-hidden="true" />
              )}
              {isDirty
                ? `${dirtySections.length} perubahan belum disimpan`
                : 'Semua perubahan tersimpan'}
            </span>

            {isDirty && (
              <div className="flex flex-wrap items-center gap-1.5">
                {dirtySections.map((sec) => (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => onJumpToTab(sec.tabId)}
                    className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md bg-accent-soft text-accent-ink border border-accent-border hover:bg-surface-active transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              disabled={!isDirty || isSaving}
              onClick={() => setConfirmAction('discard')}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-fg-secondary bg-surface-input hover:bg-surface-hover border border-edge rounded-lg transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Batalkan
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Aksi cadangan dan reset kustomisasi"
                disabled={isSaving}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center h-9 w-9 text-fg-secondary bg-surface-input hover:bg-surface-hover border border-edge rounded-lg transition-colors disabled:opacity-45 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Menu cadangan dan reset"
                  className="absolute right-0 bottom-full mb-2 w-56 rounded-xl bg-surface-elevated border border-edge card-elevated shadow-lg py-1.5 z-30"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenExport();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-hover transition-colors text-left focus:outline-none focus-visible:bg-surface-hover"
                  >
                    <Download className="w-3.5 h-3.5 text-accent-ink shrink-0" />
                    Ekspor JSON
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenImport();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-fg hover:bg-surface-hover transition-colors text-left focus:outline-none focus-visible:bg-surface-hover"
                  >
                    <Upload className="w-3.5 h-3.5 text-accent-ink shrink-0" />
                    Impor JSON
                  </button>
                  <div className="my-1.5 border-t border-edge-subtle" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmAction('resetAll');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-danger hover:bg-danger-soft transition-colors text-left focus:outline-none focus-visible:bg-danger-soft"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    Reset semua ke default
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!isDirty || isSaving}
              onClick={() => void onSave()}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg btn-cta transition-all disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {isSaving ? 'Menyimpan...' : 'Simpan & Terbitkan'}
            </button>
          </div>
        </div>
      </div>

      {/* Controlled AlertDialog for destructive draft actions */}
      {confirmAction !== null && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="studio-confirm-title"
          aria-describedby="studio-confirm-desc"
          onClick={() => {
            if (!isSaving) setConfirmAction(null);
          }}
        >
          <div
            className="bg-surface border border-edge rounded-xl w-full max-w-md card-elevated overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-danger-soft border border-danger-border text-danger flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 id="studio-confirm-title" className="text-base font-semibold text-fg">
                  {confirmAction === 'discard'
                    ? 'Batalkan Semua Perubahan Draf?'
                    : 'Reset Semua Kustomisasi ke Default?'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                aria-label="Tutup dialog konfirmasi"
                className="text-fg-faint hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-2">
              <p id="studio-confirm-desc" className="text-sm text-fg-muted leading-relaxed">
                {confirmAction === 'discard'
                  ? 'Semua perubahan yang belum disimpan di Website Studio akan dikembalikan ke versi terakhir yang tersimpan di server.'
                  : 'Seluruh draf kustomisasi (Seksi Beranda, Halaman, Header & Footer, Tampilan, SEO, dan WhatsApp) akan diisi ulang dengan bawaan Emaspedia. Perubahan baru akan aktif di website publik setelah Anda klik "Simpan & Terbitkan".'}
              </p>
            </div>

            <div className="px-6 py-4 bg-card-header border-t border-edge-subtle flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="h-9 px-4 text-xs font-medium text-fg-secondary bg-surface-input border border-edge rounded-lg hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="h-9 px-4 text-xs font-semibold text-danger bg-danger-soft border border-danger-border hover:border-danger rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
              >
                {confirmAction === 'discard' ? 'Ya, Batalkan Perubahan' : 'Ya, Reset ke Default'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
