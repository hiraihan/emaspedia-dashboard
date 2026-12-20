import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Upload,
  X,
} from 'lucide-react';
import {
  mergeSiteCustomization,
  type SiteCustomization,
} from '../../data/siteCustomization';

interface JsonBackupDialogProps {
  open: boolean;
  mode: 'export' | 'import';
  draft: SiteCustomization;
  onClose: () => void;
  onModeChange: (mode: 'export' | 'import') => void;
  onApplyImport: (nextDraft: SiteCustomization, changedLabels: string[]) => void;
}

type CustomizableSectionKey = Exclude<keyof SiteCustomization, 'schemaVersion'>;

const TOP_LEVEL_SECTIONS: { key: CustomizableSectionKey; label: string }[] = [
  { key: 'home', label: 'Seksi Beranda' },
  { key: 'pages', label: 'Halaman' },
  { key: 'header', label: 'Header & Navigasi' },
  { key: 'footer', label: 'Footer' },
  { key: 'appearance', label: 'Tampilan & Branding' },
  { key: 'seo', label: 'SEO & OpenGraph' },
  { key: 'whatsapp', label: 'Template WhatsApp' },
];

const MAX_IMPORT_BYTES = 512 * 1024;

function buildExportFilename(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `emaspedia-website-config-${yyyy}-${mm}-${dd}.json`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

interface PendingImportCandidate {
  fileName: string;
  fileSize: number;
  merged: SiteCustomization;
  changedSections: { key: CustomizableSectionKey; label: string }[];
}

export function JsonBackupDialog({
  open,
  mode,
  draft,
  onClose,
  onModeChange,
  onApplyImport,
}: JsonBackupDialogProps) {
  const titleId = useId();
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [exportedFile, setExportedFile] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [candidate, setCandidate] = useState<PendingImportCandidate | null>(null);

  useEffect(() => {
    if (!open) {
      setExportedFile(null);
      setImportError(null);
      setCandidate(null);
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const exportFilename = buildExportFilename();
  const exportJson = JSON.stringify(draft, null, 2);
  const exportSize = new Blob([exportJson]).size;

  const handleDownloadExport = () => {
    const blob = new Blob([exportJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportedFile(exportFilename);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImportError(null);
    setCandidate(null);

    if (file.size > MAX_IMPORT_BYTES) {
      setImportError(
        `Ukuran file melebihi batas maksimal 512 KiB (${formatBytes(file.size)}).`
      );
      return;
    }

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setImportError('File JSON harus berupa objek konfigurasi yang valid (bukan array/nilai tunggal).');
        return;
      }

      const merged = mergeSiteCustomization(parsed);
      const changedSections = TOP_LEVEL_SECTIONS.filter(
        ({ key }) => JSON.stringify(merged[key]) !== JSON.stringify(draft[key])
      );

      setCandidate({
        fileName: file.name,
        fileSize: file.size,
        merged,
        changedSections,
      });
    } catch {
      setImportError('File tidak dapat dibaca sebagai JSON yang valid. Periksa format file cadangan Anda.');
    }
  };

  const handleConfirmImport = () => {
    if (!candidate) return;
    onApplyImport(
      candidate.merged,
      candidate.changedSections.map((s) => s.label)
    );
    onClose();
  };

  const isConfirmingImport = mode === 'import' && candidate !== null;

  return (
    <div
      className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-center justify-center p-4"
      role={isConfirmingImport ? 'alertdialog' : 'dialog'}
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className="bg-surface border border-edge rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto card-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-accent-soft border border-accent-border text-accent-ink flex items-center justify-center shrink-0">
              <FileJson className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id={titleId} className="text-base font-semibold text-fg truncate">
                Cadangan Konfigurasi Website (JSON)
              </h3>
              <p className="text-xs text-fg-muted truncate">
                Ekspor atau pulihkan seluruh kustomisasi Website Studio
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog cadangan JSON"
            className="text-fg-faint hover:text-fg rounded p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="px-6 pt-5">
          <div
            role="tablist"
            aria-label="Mode cadangan JSON"
            className="grid grid-cols-2 p-1 bg-surface-inset border border-edge rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'export'}
              onClick={() => {
                setImportError(null);
                setCandidate(null);
                onModeChange('export');
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                mode === 'export'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor JSON
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'import'}
              onClick={() => {
                setExportedFile(null);
                onModeChange('import');
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                mode === 'import'
                  ? 'bg-surface-elevated text-accent-ink border-accent-border shadow-xs'
                  : 'text-fg-muted border-transparent hover:text-fg'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Impor JSON
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {mode === 'export' ? (
            <>
              <div className="rounded-xl border border-edge bg-surface-inset p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted">Nama file cadangan</span>
                  <span className="font-mono font-medium text-fg truncate">{exportFilename}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted">Ukuran perkiraan</span>
                  <span className="font-mono text-fg-secondary">{formatBytes(exportSize)}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted">Cakupan seksi</span>
                  <span className="font-mono text-accent-ink">
                    {TOP_LEVEL_SECTIONS.length} seksi studio (skema v{draft.schemaVersion})
                  </span>
                </div>
              </div>

              <p className="text-xs text-fg-muted leading-relaxed">
                File JSON berisi seluruh draf kustomisasi saat ini (Seksi Beranda, Halaman, Header &amp; Footer, Tampilan, SEO, dan Template WhatsApp). Simpan sebagai arsip sebelum melakukan perubahan besar.
              </p>

              {exportedFile && (
                <div
                  role="status"
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-positive-soft border border-positive-border text-xs text-positive font-medium"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Berhasil mengunduh {exportedFile}.</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 text-xs font-medium text-fg-secondary bg-surface-input border border-edge rounded-lg hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExport}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg btn-cta focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh File JSON
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <label
                  htmlFor={fileInputId}
                  className="block text-xs font-medium text-fg-secondary"
                >
                  Pilih file cadangan JSON (.json)
                </label>
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleFileChange(e)}
                  className="block w-full text-xs text-fg-muted file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-edge file:text-xs file:font-medium file:bg-surface-input file:text-fg hover:file:bg-surface-hover file:cursor-pointer cursor-pointer rounded-lg border border-dashed border-edge-strong bg-surface-inset p-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                />
                <p className="text-[11px] text-fg-faint">
                  File akan divalidasi dan digabung dengan nilai bawaan skema secara otomatis.
                </p>
              </div>

              {importError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger-border text-xs text-danger"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{importError}</span>
                </div>
              )}

              {candidate && (
                <div className="rounded-xl border border-accent-border bg-surface-elevated p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-fg truncate">{candidate.fileName}</span>
                    <span className="font-mono text-fg-faint shrink-0">
                      {formatBytes(candidate.fileSize)}
                    </span>
                  </div>

                  {candidate.changedSections.length === 0 ? (
                    <p className="text-xs text-fg-muted">
                      Tidak ada perbedaan antara file yang dipilih dan draf saat ini.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-fg-secondary">
                        Seksi yang akan berubah ({candidate.changedSections.length}):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {candidate.changedSections.map((sec) => (
                          <span
                            key={sec.key}
                            className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md bg-accent-soft text-accent-ink border border-accent-border"
                          >
                            {sec.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-2 pt-2 border-t border-edge-subtle text-xs text-fg-muted">
                    <AlertTriangle className="w-3.5 h-3.5 text-accent-ink shrink-0 mt-0.5" />
                    <span>
                      Impor hanya memuat konfigurasi ke <strong>draf editor</strong>. Website publik tidak akan berubah hingga Anda menekan <strong>Simpan &amp; Terbitkan</strong>.
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 text-xs font-medium text-fg-secondary bg-surface-input border border-edge rounded-lg hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!candidate}
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg btn-cta disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Muat ke Draf
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
