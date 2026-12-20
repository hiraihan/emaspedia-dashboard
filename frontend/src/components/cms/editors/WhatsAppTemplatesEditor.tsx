import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_SITE_CUSTOMIZATION,
  fillTemplate,
  type WhatsappTemplatesCustomization,
} from '../../../data/siteCustomization';
import type { CmsEditorProps } from '../types';
import {
  Field,
  SectionCard,
  TextArea,
  TokenHint,
} from '../primitives';

type TemplateKey = keyof WhatsappTemplatesCustomization;

interface TemplateMeta {
  key: TemplateKey;
  title: string;
  description: string;
  placeholder: string;
  allowEmptyHint?: string;
  tokens: readonly { token: string; label: string }[];
}

const TEMPLATE_ITEMS: readonly TemplateMeta[] = [
  {
    key: 'general',
    title: 'Konsultasi Umum',
    description:
      'Pesan pembuka standar saat pengunjung menghubungi WhatsApp Emaspedia untuk konsultasi umum.',
    placeholder: 'Halo {brandName}, saya ingin berkonsultasi...',
    tokens: [
      { token: '{brandName}', label: 'Nama brand' },
      { token: '{phone}', label: 'No. telepon' },
      { token: '{whatsapp}', label: 'No. WhatsApp' },
      { token: '{branchCount}', label: 'Jumlah cabang' },
      { token: '{branchNames}', label: 'Daftar cabang' },
    ],
  },
  {
    key: 'priceInquiry',
    title: 'Pertanyaan Harga Emas',
    description:
      'Digunakan untuk pesan cepat menanyakan harga beli atau buyback emas terbaru.',
    placeholder: 'Halo {brandName}, saya ingin menanyakan harga emas terbaru...',
    tokens: [
      { token: '{brandName}', label: 'Nama brand' },
      { token: '{buybackPrice}', label: 'Harga buyback 24K' },
      { token: '{updatedAt}', label: 'Waktu pembaruan' },
    ],
  },
  {
    key: 'calculatorResult',
    title: 'Hasil Kalkulator Emas',
    description:
      'Terkirim otomatis saat pengunjung menekan tombol WhatsApp setelah menghitung estimasi nilai emas.',
    placeholder:
      'Halo Emaspedia, saya ingin konsultasi estimasi {type} {variant} seberat {weight} ({value}).',
    tokens: [
      { token: '{type}', label: 'Jenis (Logam Mulia / Perhiasan)' },
      { token: '{variant}', label: 'Varian / Kadar' },
      { token: '{weight}', label: 'Berat (gram)' },
      { token: '{value}', label: 'Nilai estimasi' },
      { token: '{brandName}', label: 'Nama brand' },
    ],
  },
  {
    key: 'calculatorEmpty',
    title: 'Kalkulator (Belum Menghitung)',
    description:
      'Terkirim jika pengunjung menekan konsultasi WhatsApp di kalkulator sebelum mengisi perhitungan.',
    placeholder: 'Halo Emaspedia, saya ingin konsultasi nilai emas saya.',
    tokens: [
      { token: '{brandName}', label: 'Nama brand' },
      { token: '{buybackPrice}', label: 'Harga buyback 24K' },
    ],
  },
  {
    key: 'branchVisit',
    title: 'Kunjungan Cabang',
    description:
      'Pesan otomatis saat pengunjung mengklik tombol WhatsApp pada kartu cabang tertentu.',
    placeholder:
      'Contoh: Halo {brandName}, saya ingin menjadwalkan kunjungan ke {branchName} ({branchCity}).',
    allowEmptyHint:
      'Kosongkan jika ingin tautan WhatsApp cabang langsung membuka chat tanpa pesan otomatis (sesuai perilaku bawaan website).',
    tokens: [
      { token: '{branchName}', label: 'Nama cabang' },
      { token: '{branchCity}', label: 'Kota cabang' },
      { token: '{branchShortName}', label: 'Nama singkat cabang' },
      { token: '{brandName}', label: 'Nama brand' },
    ],
  },
];

const FALLBACK_WA_BASE = 'https://wa.me/6289529177177';

function resolveWhatsAppBaseUrl(baseHref: string, fallbackDisplay?: string): string {
  const candidates = [baseHref, fallbackDisplay ?? ''];
  for (const raw of candidates) {
    const cleaned = (raw || '').trim();
    if (!cleaned) continue;
    if (/^https?:\/\//i.test(cleaned)) {
      return cleaned;
    }
    if (/^(wa\.me|api\.whatsapp\.com)\//i.test(cleaned)) {
      return `https://${cleaned}`;
    }
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length >= 6) {
      const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
      return `https://wa.me/${normalized}`;
    }
  }
  return FALLBACK_WA_BASE;
}

function buildWhatsAppTestHref(
  baseHref: string,
  text: string,
  fallbackDisplay?: string
): { href: string; displayBase: string } {
  const safeBase = resolveWhatsAppBaseUrl(baseHref, fallbackDisplay);
  const displayBase = safeBase.replace(/^https?:\/\//i, '');
  const trimmedText = text.trim();
  if (!trimmedText) {
    return { href: safeBase, displayBase };
  }
  const separator = safeBase.includes('?') ? '&' : '?';
  return {
    href: `${safeBase}${separator}text=${encodeURIComponent(trimmedText)}`,
    displayBase,
  };
}

export function WhatsAppTemplatesEditor({
  draft,
  update,
  resetSection,
  siteSettings,
}: CmsEditorProps) {
  const { whatsapp } = draft;
  const textareaRefs = useRef<Partial<Record<TemplateKey, HTMLTextAreaElement | null>>>({});
  const [copiedKey, setCopiedKey] = useState<TemplateKey | null>(null);

  const sampleVars: Record<string, string> = {
    year: String(new Date().getFullYear()),
    brandName: siteSettings.brandName || 'Emaspedia',
    branchCount: '4',
    branchNames: 'Seturan, Godean, Magelang, Klaten',
    phone: siteSettings.phoneDisplay || '0895-2917-7177',
    whatsapp: siteSettings.whatsappDisplay || '0895-2917-7177',
    buybackPrice: 'Rp 1.372.000',
    updatedAt: 'Hari ini, 09.15 WIB',
    reviewCount: '2.340',
    averageRating: '4,9',
    type: 'Logam Mulia',
    variant: 'Antam 24K',
    weight: '5 gram',
    value: 'Rp 6.860.000',
    branchName: 'Kios Emaspedia Seturan',
    branchCity: 'Sleman',
    branchShortName: 'Seturan',
  };

  const setTemplateValue = (key: TemplateKey, value: string) => {
    update((d) => ({
      ...d,
      whatsapp: {
        ...d.whatsapp,
        [key]: value,
      },
    }));
  };

  const insertTokenAtCursor = (key: TemplateKey, token: string) => {
    const el = textareaRefs.current[key];
    const current = whatsapp[key] ?? '';

    if (!el) {
      const sep = current && !current.endsWith(' ') ? ' ' : '';
      setTemplateValue(key, `${current}${sep}${token}`);
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const nextValue = `${current.slice(0, start)}${token}${current.slice(end)}`;
    setTemplateValue(key, nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const nextCaret = start + token.length;
      el.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const handleCopyPreview = (key: TemplateKey, rendered: string) => {
    if (!rendered) return;
    void navigator.clipboard?.writeText(rendered).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    });
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Template Pesan WhatsApp Otomatis"
        description="Sesuaikan teks pesan awal yang terisi saat pengunjung menekan tombol WhatsApp dari kalkulator, cabang, maupun CTA."
        icon={<MessageCircle className="w-4 h-4" />}
        defaultOpen
        onReset={() => resetSection('whatsapp')}
        badges={[
          { label: `${TEMPLATE_ITEMS.length} template`, tone: 'accent' },
          {
            label: siteSettings.whatsappDisplay || 'WA aktif',
            tone: 'positive',
          },
        ]}
      >
        <div className="space-y-4">
          {TEMPLATE_ITEMS.map((item) => {
            const rawTemplate = whatsapp[item.key] ?? '';
            const renderedPreview = rawTemplate.trim()
              ? fillTemplate(rawTemplate, sampleVars)
              : '';
            const { href: testHref, displayBase } = buildWhatsAppTestHref(
              siteSettings.whatsappHref,
              renderedPreview,
              siteSettings.whatsappDisplay
            );
            const isDefault =
              rawTemplate === DEFAULT_SITE_CUSTOMIZATION.whatsapp[item.key];

            return (
              <div
                key={item.key}
                className="rounded-xl border border-edge bg-surface-elevated p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-fg">{item.title}</h4>
                    <p className="text-xs text-fg-muted mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() =>
                        setTemplateValue(
                          item.key,
                          DEFAULT_SITE_CUSTOMIZATION.whatsapp[item.key]
                        )
                      }
                      className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset template
                    </button>
                  )}
                </div>

                <Field
                  label="Isi Template Pesan"
                  charCount={rawTemplate.length}
                  description={item.allowEmptyHint}
                >
                  <TextArea
                    ref={(node) => {
                      textareaRefs.current[item.key] = node;
                    }}
                    rows={3}
                    value={rawTemplate}
                    onChange={(next) => setTemplateValue(item.key, next)}
                    placeholder={item.placeholder}
                  />
                </Field>

                <TokenHint
                  prefix="Klik untuk sisipkan di posisi kursor:"
                  tokens={item.tokens}
                  onInsert={(token) => insertTokenAtCursor(item.key, token)}
                />

                {/* Live Rendered Bubble Preview + Test Link */}
                <div className="rounded-xl border border-edge-subtle bg-surface-inset/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-fg-secondary">
                      <Sparkles className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />
                      Pratinjau Pesan (dengan contoh data)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {renderedPreview && (
                        <button
                          type="button"
                          onClick={() => handleCopyPreview(item.key, renderedPreview)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors"
                        >
                          {copiedKey === item.key ? (
                            <>
                              <Check className="w-3 h-3 text-positive" />
                              Tersalin
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Salin
                            </>
                          )}
                        </button>
                      )}
                      <a
                        href={testHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-semibold rounded-md border border-positive-border bg-positive-soft text-positive hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                      >
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        Uji di WhatsApp
                      </a>
                    </div>
                  </div>

                  {renderedPreview ? (
                    <div className="flex justify-end">
                      <div className="max-w-full sm:max-w-[85%] rounded-2xl rounded-tr-sm border border-positive-border bg-positive-soft px-3.5 py-2.5 text-xs text-fg leading-relaxed whitespace-pre-wrap break-words shadow-2xs">
                        {renderedPreview}
                        <div className="mt-1 text-right text-[10px] font-mono text-fg-faint">
                          Pratinjau · {siteSettings.whatsappDisplay || 'WhatsApp'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-fg-muted italic">
                      Tanpa teks otomatis — tombol WhatsApp akan membuka ruang obrolan kosong ke{' '}
                      <span className="font-mono text-fg-secondary">
                        {displayBase}
                      </span>
                      .
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
