import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calculator,
  Compass,
  FileText,
  Mail,
  MapPin,
  MessageSquareQuote,
  RotateCcw,
  ScanLine,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  DEFAULT_SITE_CUSTOMIZATION,
  type CmsIconCardItem,
  type CmsIconLabelItem,
  type CmsKpiItem,
  type CmsMilestoneItem,
  type CmsStepItem,
  type CmsTextItem,
  type PagesCustomization,
} from '../../../data/siteCustomization';
import type { CmsEditorProps } from '../types';
import {
  ArrayItemsEditor,
  Field,
  FieldsetGroup,
  IconSelect,
  MediaPicker,
  SectionCard,
  TextArea,
  TextInput,
  TokenHint,
  validateSafeUrl,
} from '../primitives';

type PageKey = keyof PagesCustomization;

interface PageTabMeta {
  key: PageKey;
  label: string;
  route: string;
  description: string;
  icon: React.ReactNode;
}

const PAGE_TABS: readonly PageTabMeta[] = [
  {
    key: 'goldPrice',
    label: 'Harga Emas',
    route: '/harga-emas',
    description: 'Hero halaman harga, grafik 24K, tabel harga lengkap, kartu info, dan CTA bawah.',
    icon: <TrendingUp className="w-3.5 h-3.5" />,
  },
  {
    key: 'calculator',
    label: 'Kalkulator',
    route: '/kalkulator',
    description: 'Hero kalkulator, langkah panduan, sidebar catatan acuan, dan CTA penilaian cabang.',
    icon: <Calculator className="w-3.5 h-3.5" />,
  },
  {
    key: 'about',
    label: 'Tentang Kami',
    route: '/tentang',
    description: 'Hero KPI, kisah kami, layanan, seksi XRF, visi & misi, nilai, perjalanan, komitmen.',
    icon: <BookOpen className="w-3.5 h-3.5" />,
  },
  {
    key: 'branches',
    label: 'Lokasi Cabang',
    route: '/lokasi-cabang',
    description: 'Hero cabang, label flagship & peta, kunjungan privat, serta layanan cabang.',
    icon: <MapPin className="w-3.5 h-3.5" />,
  },
  {
    key: 'testimonials',
    label: 'Testimoni',
    route: '/testimoni',
    description: 'Hero testimoni, ringkasan rating, tajuk daftar cerita, dan CTA bagikan pengalaman.',
    icon: <MessageSquareQuote className="w-3.5 h-3.5" />,
  },
  {
    key: 'contact',
    label: 'Kontak',
    route: '/kontak',
    description: 'Hero kontak, kartu sosial, respons cepat, peta lokasi, dan label formulir kontak.',
    icon: <Mail className="w-3.5 h-3.5" />,
  },
  {
    key: 'notFound',
    label: 'Halaman 404',
    route: '*',
    description: 'Teks dan tombol navigasi saat pengunjung membuka tautan yang tidak tersedia.',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
];

export function PagesEditor({
  draft,
  update,
  resetSection,
  mediaPresets,
}: CmsEditorProps) {
  const [activePage, setActivePage] = useState<PageKey>('goldPrice');
  const { pages } = draft;
  const activeMeta = PAGE_TABS.find((t) => t.key === activePage) ?? PAGE_TABS[0];

  const renderPageContent = () => {
    switch (activePage) {
      /* ================================================================== */
      /* 1. HALAMAN HARGA EMAS (/harga-emas)                                */
      /* ================================================================== */
      case 'goldPrice': {
        const p = pages.goldPrice;
        const patch = (next: Partial<typeof p>) =>
          update((d) => ({
            ...d,
            pages: { ...d.pages, goldPrice: { ...d.pages.goldPrice, ...next } },
          }));

        return (
          <div className="space-y-4">
            <SectionCard
              title="Hero Halaman Harga Emas"
              icon={<TrendingUp className="w-4 h-4" />}
              defaultOpen
              onReset={() => resetSection('pages.goldPrice.hero')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.hero.eyebrow}
                    onChange={(eyebrow) => patch({ hero: { ...p.hero, eyebrow } })}
                  />
                </Field>
                <Field label="Breadcrumb">
                  <TextInput
                    value={p.hero.breadcrumb}
                    onChange={(breadcrumb) => patch({ hero: { ...p.hero, breadcrumb } })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Gunakan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.hero.title}
                  onChange={(title) => patch({ hero: { ...p.hero, title } })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={p.hero.titleAccent}
                  onChange={(titleAccent) => patch({ hero: { ...p.hero, titleAccent } })}
                />
              </Field>
              <Field label="Deskripsi Hero">
                <TextArea
                  rows={2}
                  value={p.hero.description}
                  onChange={(description) => patch({ hero: { ...p.hero, description } })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label Pill Tersinkron Live">
                  <TextInput
                    value={p.hero.syncedPillLabel}
                    onChange={(syncedPillLabel) =>
                      patch({ hero: { ...p.hero, syncedPillLabel } })
                    }
                  />
                </Field>
                <Field label="Label Pill Fallback (Offline)">
                  <TextInput
                    value={p.hero.fallbackPillLabel}
                    onChange={(fallbackPillLabel) =>
                      patch({ hero: { ...p.hero, fallbackPillLabel } })
                    }
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard
              title="Grafik & Tabel Harga Lengkap"
              icon={<FileText className="w-4 h-4" />}
              defaultOpen
              onReset={() => {
                const def = DEFAULT_SITE_CUSTOMIZATION.pages.goldPrice;
                patch({
                  chartTitle: def.chartTitle,
                  chartFootnote: def.chartFootnote,
                  table: { ...def.table },
                });
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Judul Grafik">
                  <TextInput
                    value={p.chartTitle}
                    onChange={(chartTitle) => patch({ chartTitle })}
                  />
                </Field>
                <Field label="Catatan Kaki Grafik">
                  <TextInput
                    value={p.chartFootnote}
                    onChange={(chartFootnote) => patch({ chartFootnote })}
                  />
                </Field>
              </div>

              <FieldsetGroup title="Seksi Tabel Daftar Harga">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Eyebrow Tabel">
                    <TextInput
                      value={p.table.eyebrow}
                      onChange={(eyebrow) => patch({ table: { ...p.table, eyebrow } })}
                    />
                  </Field>
                  <Field label="Judul Tabel">
                    <TextInput
                      value={p.table.title}
                      onChange={(title) => patch({ table: { ...p.table, title } })}
                    />
                  </Field>
                </div>
                <Field label="Deskripsi Tabel">
                  <TextArea
                    rows={2}
                    value={p.table.description}
                    onChange={(description) =>
                      patch({ table: { ...p.table, description } })
                    }
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Label Tombol CTA Tabel">
                    <TextInput
                      value={p.table.ctaLabel}
                      onChange={(ctaLabel) => patch({ table: { ...p.table, ctaLabel } })}
                    />
                  </Field>
                  <Field
                    label="URL Tombol CTA Tabel"
                    error={validateSafeUrl(p.table.ctaHref, { allowEmpty: false })}
                  >
                    <TextInput
                      value={p.table.ctaHref}
                      onChange={(ctaHref) => patch({ table: { ...p.table, ctaHref } })}
                      invalid={Boolean(
                        validateSafeUrl(p.table.ctaHref, { allowEmpty: false })
                      )}
                    />
                  </Field>
                </div>
                <Field label="Disclaimer Tabel">
                  <TextArea
                    rows={2}
                    value={p.table.disclaimer}
                    onChange={(disclaimer) =>
                      patch({ table: { ...p.table, disclaimer } })
                    }
                  />
                </Field>
              </FieldsetGroup>
            </SectionCard>

            <SectionCard
              title="Kartu Edukasi & CTA Penutup"
              icon={<Sparkles className="w-4 h-4" />}
              onReset={() => {
                const def = DEFAULT_SITE_CUSTOMIZATION.pages.goldPrice;
                patch({
                  infoCards: def.infoCards.map((item) => ({ ...item })),
                  bottomCta: { ...def.bottomCta },
                });
              }}
              badges={[{ label: `${p.infoCards.length} kartu`, tone: 'neutral' }]}
            >
              <FieldsetGroup title="Kartu Informasi (Harga Beli, Buyback, Pembaruan)">
                <ArrayItemsEditor<CmsIconCardItem>
                  items={p.infoCards}
                  onChange={(infoCards) => patch({ infoCards })}
                  itemNoun="kartu info"
                  addLabel="Tambah Kartu Informasi"
                  createDefaultItem={(i) => ({
                    id: `gp-info-${i + 1}`,
                    icon: 'Info',
                    title: 'Informasi Baru',
                    description: 'Penjelasan singkat untuk pengunjung.',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.title || 'Kartu tanpa judul'}
                  getRowSubtitle={(item) => item.description}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <IconSelect
                          value={item.icon}
                          onChange={(icon) => updateItem({ icon })}
                        />
                        <Field label="Judul Kartu">
                          <TextInput
                            value={item.title}
                            onChange={(title) => updateItem({ title })}
                          />
                        </Field>
                      </div>
                      <Field label="Deskripsi Kartu">
                        <TextArea
                          rows={2}
                          value={item.description}
                          onChange={(description) => updateItem({ description })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </FieldsetGroup>

              <FieldsetGroup title="Banner CTA Bawah Halaman">
                <Field label="Judul CTA">
                  <TextInput
                    value={p.bottomCta.title}
                    onChange={(title) =>
                      patch({ bottomCta: { ...p.bottomCta, title } })
                    }
                  />
                </Field>
                <Field label="Deskripsi CTA">
                  <TextArea
                    rows={2}
                    value={p.bottomCta.description}
                    onChange={(description) =>
                      patch({ bottomCta: { ...p.bottomCta, description } })
                    }
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Label Tombol">
                    <TextInput
                      value={p.bottomCta.ctaLabel}
                      onChange={(ctaLabel) =>
                        patch({ bottomCta: { ...p.bottomCta, ctaLabel } })
                      }
                    />
                  </Field>
                  <Field
                    label="URL Tombol"
                    error={validateSafeUrl(p.bottomCta.ctaHref, { allowEmpty: false })}
                  >
                    <TextInput
                      value={p.bottomCta.ctaHref}
                      onChange={(ctaHref) =>
                        patch({ bottomCta: { ...p.bottomCta, ctaHref } })
                      }
                      invalid={Boolean(
                        validateSafeUrl(p.bottomCta.ctaHref, { allowEmpty: false })
                      )}
                    />
                  </Field>
                </div>
              </FieldsetGroup>
            </SectionCard>
          </div>
        );
      }

      /* ================================================================== */
      /* 2. HALAMAN KALKULATOR (/kalkulator)                                */
      /* ================================================================== */
      case 'calculator': {
        const p = pages.calculator;
        const patch = (next: Partial<typeof p>) =>
          update((d) => ({
            ...d,
            pages: { ...d.pages, calculator: { ...d.pages.calculator, ...next } },
          }));

        return (
          <div className="space-y-4">
            <SectionCard
              title="Hero Halaman Kalkulator"
              icon={<Calculator className="w-4 h-4" />}
              defaultOpen
              onReset={() => resetSection('pages.calculator.hero')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.hero.eyebrow}
                    onChange={(eyebrow) => patch({ hero: { ...p.hero, eyebrow } })}
                  />
                </Field>
                <Field label="Breadcrumb">
                  <TextInput
                    value={p.hero.breadcrumb}
                    onChange={(breadcrumb) => patch({ hero: { ...p.hero, breadcrumb } })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Gunakan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.hero.title}
                  onChange={(title) => patch({ hero: { ...p.hero, title } })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={p.hero.titleAccent}
                  onChange={(titleAccent) => patch({ hero: { ...p.hero, titleAccent } })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={3}
                  value={p.hero.description}
                  onChange={(description) => patch({ hero: { ...p.hero, description } })}
                />
              </Field>

              <FieldsetGroup title="Pill Informasi Hero">
                <TokenHint
                  tokens={[{ token: '{buybackPrice}', label: 'Acuan buyback 24K' }]}
                />
                <ArrayItemsEditor<CmsIconLabelItem>
                  items={p.hero.pills}
                  onChange={(pills) => patch({ hero: { ...p.hero, pills } })}
                  itemNoun="pill"
                  addLabel="Tambah Pill"
                  createDefaultItem={(i) => ({
                    id: `calc-pill-${i + 1}`,
                    icon: 'Sparkles',
                    label: 'Info singkat kalkulator',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.label || 'Pill kosong'}
                  getRowSubtitle={(item) => `Ikon: ${item.icon}`}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <IconSelect
                        value={item.icon}
                        onChange={(icon) => updateItem({ icon })}
                      />
                      <Field label="Teks Pill">
                        <TextInput
                          value={item.label}
                          onChange={(label) => updateItem({ label })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </FieldsetGroup>
            </SectionCard>

            <SectionCard
              title="Panduan Langkah & Sidebar Acuan"
              icon={<FileText className="w-4 h-4" />}
              defaultOpen
              onReset={() => {
                const def = DEFAULT_SITE_CUSTOMIZATION.pages.calculator;
                patch({
                  guideTitle: def.guideTitle,
                  steps: def.steps.map((s) => ({ ...s })),
                  priceGuideTitle: def.priceGuideTitle,
                  priceGuideFootnote: def.priceGuideFootnote,
                  noteTitle: def.noteTitle,
                  noteBody: def.noteBody,
                  sidebarCtaLabel: def.sidebarCtaLabel,
                  sidebarCtaHref: def.sidebarCtaHref,
                });
              }}
            >
              <Field label="Judul Panduan Singkat">
                <TextInput
                  value={p.guideTitle}
                  onChange={(guideTitle) => patch({ guideTitle })}
                />
              </Field>

              <Field label="Daftar Langkah Simulasi">
                <ArrayItemsEditor<CmsStepItem>
                  items={p.steps}
                  onChange={(steps) => patch({ steps })}
                  itemNoun="langkah"
                  addLabel="Tambah Langkah"
                  createDefaultItem={(i) => ({
                    id: `calc-step-${i + 1}`,
                    title: `Langkah ${i + 1}`,
                    description: 'Penjelasan langkah simulasi.',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.title || 'Langkah tanpa judul'}
                  getRowSubtitle={(item) => item.description}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="space-y-3">
                      <Field label="Judul Langkah">
                        <TextInput
                          value={item.title}
                          onChange={(title) => updateItem({ title })}
                        />
                      </Field>
                      <Field label="Deskripsi">
                        <TextArea
                          rows={2}
                          value={item.description}
                          onChange={(description) => updateItem({ description })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </Field>

              <FieldsetGroup title="Panel Acuan Buyback & Catatan Sidebar">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Judul Acuan Buyback">
                    <TextInput
                      value={p.priceGuideTitle}
                      onChange={(priceGuideTitle) => patch({ priceGuideTitle })}
                    />
                  </Field>
                  <Field label="Catatan Kaki Acuan">
                    <TextInput
                      value={p.priceGuideFootnote}
                      onChange={(priceGuideFootnote) => patch({ priceGuideFootnote })}
                    />
                  </Field>
                </div>
                <Field label="Judul Catatan">
                  <TextInput
                    value={p.noteTitle}
                    onChange={(noteTitle) => patch({ noteTitle })}
                  />
                </Field>
                <Field label="Isi Catatan">
                  <TextArea
                    rows={3}
                    value={p.noteBody}
                    onChange={(noteBody) => patch({ noteBody })}
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Label CTA Sidebar">
                    <TextInput
                      value={p.sidebarCtaLabel}
                      onChange={(sidebarCtaLabel) => patch({ sidebarCtaLabel })}
                    />
                  </Field>
                  <Field
                    label="URL CTA Sidebar"
                    error={validateSafeUrl(p.sidebarCtaHref, { allowEmpty: false })}
                  >
                    <TextInput
                      value={p.sidebarCtaHref}
                      onChange={(sidebarCtaHref) => patch({ sidebarCtaHref })}
                      invalid={Boolean(
                        validateSafeUrl(p.sidebarCtaHref, { allowEmpty: false })
                      )}
                    />
                  </Field>
                </div>
              </FieldsetGroup>
            </SectionCard>

            <SectionCard
              title="CTA Penilaian XRF di Cabang"
              icon={<ScanLine className="w-4 h-4" />}
              onReset={() => resetSection('pages.calculator.appraisalCta')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <IconSelect
                  value={p.appraisalCta.icon}
                  onChange={(icon) =>
                    patch({ appraisalCta: { ...p.appraisalCta, icon } })
                  }
                />
                <Field label="Judul Banner">
                  <TextInput
                    value={p.appraisalCta.title}
                    onChange={(title) =>
                      patch({ appraisalCta: { ...p.appraisalCta, title } })
                    }
                  />
                </Field>
              </div>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.appraisalCta.description}
                  onChange={(description) =>
                    patch({ appraisalCta: { ...p.appraisalCta, description } })
                  }
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label Tombol">
                  <TextInput
                    value={p.appraisalCta.ctaLabel}
                    onChange={(ctaLabel) =>
                      patch({ appraisalCta: { ...p.appraisalCta, ctaLabel } })
                    }
                  />
                </Field>
                <Field
                  label="URL Tombol"
                  error={validateSafeUrl(p.appraisalCta.ctaHref, { allowEmpty: false })}
                >
                  <TextInput
                    value={p.appraisalCta.ctaHref}
                    onChange={(ctaHref) =>
                      patch({ appraisalCta: { ...p.appraisalCta, ctaHref } })
                    }
                    invalid={Boolean(
                      validateSafeUrl(p.appraisalCta.ctaHref, { allowEmpty: false })
                    )}
                  />
                </Field>
              </div>
            </SectionCard>
          </div>
        );
      }

      /* ================================================================== */
      /* 3. HALAMAN TENTANG KAMI (/tentang)                                 */
      /* ================================================================== */
      case 'about': {
        const p = pages.about;
        const patch = (next: Partial<typeof p>) =>
          update((d) => ({
            ...d,
            pages: { ...d.pages, about: { ...d.pages.about, ...next } },
          }));

        return (
          <div className="space-y-4">
            {/* Hero */}
            <SectionCard
              title="Hero & KPI Tentang Kami"
              icon={<BookOpen className="w-4 h-4" />}
              defaultOpen
              onReset={() => resetSection('pages.about.hero')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.hero.eyebrow}
                    onChange={(eyebrow) => patch({ hero: { ...p.hero, eyebrow } })}
                  />
                </Field>
                <Field label="Breadcrumb">
                  <TextInput
                    value={p.hero.breadcrumb}
                    onChange={(breadcrumb) => patch({ hero: { ...p.hero, breadcrumb } })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.hero.title}
                  onChange={(title) => patch({ hero: { ...p.hero, title } })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={p.hero.titleAccent}
                  onChange={(titleAccent) => patch({ hero: { ...p.hero, titleAccent } })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={3}
                  value={p.hero.description}
                  onChange={(description) => patch({ hero: { ...p.hero, description } })}
                />
              </Field>

              <FieldsetGroup title="Kartu KPI Ringkas">
                <TokenHint tokens={[{ token: '{branchCount}', label: 'Jumlah cabang' }]} />
                <ArrayItemsEditor<CmsKpiItem>
                  items={p.hero.kpis}
                  onChange={(kpis) => patch({ hero: { ...p.hero, kpis } })}
                  itemNoun="KPI"
                  addLabel="Tambah KPI"
                  createDefaultItem={(i) => ({
                    id: `about-kpi-${i + 1}`,
                    value: '100%',
                    label: 'Metrik baru',
                    enabled: true,
                  })}
                  getRowLabel={(item) => `${item.value || '—'} · ${item.label || 'KPI'}`}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Nilai">
                        <TextInput
                          value={item.value}
                          onChange={(value) => updateItem({ value })}
                        />
                      </Field>
                      <Field label="Label">
                        <TextInput
                          value={item.label}
                          onChange={(label) => updateItem({ label })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </FieldsetGroup>
            </SectionCard>

            {/* Story */}
            <SectionCard
              title="Kisah Kami (Story)"
              icon={<Sparkles className="w-4 h-4" />}
              onReset={() => resetSection('pages.about.story')}
            >
              <MediaPicker
                value={p.story.imageUrl}
                onChange={(imageUrl) => patch({ story: { ...p.story, imageUrl } })}
                mediaPresets={mediaPresets}
                label="Gambar Seksi Kisah"
                defaultLabel="Menggunakan gambar brand bawaan (logo-brand.webp)"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Alt Text Gambar">
                  <TextInput
                    value={p.story.imageAlt}
                    onChange={(imageAlt) => patch({ story: { ...p.story, imageAlt } })}
                  />
                </Field>
                <Field label="Kutipan">
                  <TextInput
                    value={p.story.quote}
                    onChange={(quote) => patch({ story: { ...p.story, quote } })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.story.eyebrow}
                    onChange={(eyebrow) => patch({ story: { ...p.story, eyebrow } })}
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.story.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ story: { ...p.story, titleAccent } })
                    }
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.story.title}
                  onChange={(title) => patch({ story: { ...p.story, title } })}
                />
              </Field>
              <Field label="Paragraf 1">
                <TextArea
                  rows={3}
                  value={p.story.paragraph1}
                  onChange={(paragraph1) => patch({ story: { ...p.story, paragraph1 } })}
                />
              </Field>
              <Field label="Paragraf 2">
                <TextArea
                  rows={3}
                  value={p.story.paragraph2}
                  onChange={(paragraph2) => patch({ story: { ...p.story, paragraph2 } })}
                />
              </Field>
              <Field label="Paragraf 3">
                <TextArea
                  rows={2}
                  value={p.story.paragraph3}
                  onChange={(paragraph3) => patch({ story: { ...p.story, paragraph3 } })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label CTA Utama">
                  <TextInput
                    value={p.story.primaryCtaLabel}
                    onChange={(primaryCtaLabel) =>
                      patch({ story: { ...p.story, primaryCtaLabel } })
                    }
                  />
                </Field>
                <Field
                  label="URL CTA Utama"
                  error={validateSafeUrl(p.story.primaryCtaHref, { allowEmpty: false })}
                >
                  <TextInput
                    value={p.story.primaryCtaHref}
                    onChange={(primaryCtaHref) =>
                      patch({ story: { ...p.story, primaryCtaHref } })
                    }
                    invalid={Boolean(
                      validateSafeUrl(p.story.primaryCtaHref, { allowEmpty: false })
                    )}
                  />
                </Field>
                <Field label="Label CTA Sekunder">
                  <TextInput
                    value={p.story.secondaryCtaLabel}
                    onChange={(secondaryCtaLabel) =>
                      patch({ story: { ...p.story, secondaryCtaLabel } })
                    }
                  />
                </Field>
                <Field
                  label="URL CTA Sekunder"
                  error={validateSafeUrl(p.story.secondaryCtaHref, { allowEmpty: false })}
                >
                  <TextInput
                    value={p.story.secondaryCtaHref}
                    onChange={(secondaryCtaHref) =>
                      patch({ story: { ...p.story, secondaryCtaHref } })
                    }
                    invalid={Boolean(
                      validateSafeUrl(p.story.secondaryCtaHref, { allowEmpty: false })
                    )}
                  />
                </Field>
              </div>
            </SectionCard>

            {/* Services Section */}
            <SectionCard
              title="Layanan Kami & Daftar Keunggulan"
              icon={<Award className="w-4 h-4" />}
              onReset={() => resetSection('pages.about.servicesSection')}
              badges={[{ label: `${p.servicesSection.items.length} layanan`, tone: 'neutral' }]}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.servicesSection.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ servicesSection: { ...p.servicesSection, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.servicesSection.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ servicesSection: { ...p.servicesSection, titleAccent } })
                    }
                  />
                </Field>
              </div>
              <Field label="Judul Utama">
                <TextInput
                  value={p.servicesSection.title}
                  onChange={(title) =>
                    patch({ servicesSection: { ...p.servicesSection, title } })
                  }
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.servicesSection.description}
                  onChange={(description) =>
                    patch({ servicesSection: { ...p.servicesSection, description } })
                  }
                />
              </Field>

              <FieldsetGroup title="Kartu Layanan">
                <ArrayItemsEditor<CmsIconCardItem>
                  items={p.servicesSection.items}
                  onChange={(items) =>
                    patch({ servicesSection: { ...p.servicesSection, items } })
                  }
                  itemNoun="layanan"
                  addLabel="Tambah Layanan"
                  createDefaultItem={(i) => ({
                    id: `about-svc-${i + 1}`,
                    icon: 'HandCoins',
                    title: 'Layanan Baru',
                    description: 'Deskripsi layanan Emaspedia.',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.title || 'Layanan tanpa judul'}
                  getRowSubtitle={(item) => item.description}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <IconSelect
                          value={item.icon}
                          onChange={(icon) => updateItem({ icon })}
                        />
                        <Field label="Judul Layanan">
                          <TextInput
                            value={item.title}
                            onChange={(title) => updateItem({ title })}
                          />
                        </Field>
                      </div>
                      <Field label="Deskripsi">
                        <TextArea
                          rows={2}
                          value={item.description}
                          onChange={(description) => updateItem({ description })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </FieldsetGroup>

              <FieldsetGroup title="Daftar Poin Keuntungan (Perks)">
                <ArrayItemsEditor<CmsTextItem>
                  items={p.servicesSection.perks}
                  onChange={(perks) =>
                    patch({ servicesSection: { ...p.servicesSection, perks } })
                  }
                  itemNoun="poin"
                  addLabel="Tambah Poin Keuntungan"
                  createDefaultItem={(i) => ({
                    id: `about-perk-${i + 1}`,
                    text: 'Keuntungan layanan baru',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.text || 'Poin kosong'}
                  renderItem={(item, _idx, updateItem) => (
                    <Field label="Teks Poin">
                      <TextInput
                        value={item.text}
                        onChange={(text) => updateItem({ text })}
                      />
                    </Field>
                  )}
                />
              </FieldsetGroup>
            </SectionCard>

            {/* XRF Section */}
            <SectionCard
              title="Seksi Uji Kadar XRF"
              icon={<ScanLine className="w-4 h-4" />}
              onReset={() => resetSection('pages.about.xrfSection')}
            >
              <MediaPicker
                value={p.xrfSection.imageUrl}
                onChange={(imageUrl) =>
                  patch({ xrfSection: { ...p.xrfSection, imageUrl } })
                }
                mediaPresets={mediaPresets}
                label="Foto Mesin XRF"
                defaultLabel="Menggunakan foto XRF bawaan (xrf-analyzer.jpg)"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Alt Text Foto">
                  <TextInput
                    value={p.xrfSection.imageAlt}
                    onChange={(imageAlt) =>
                      patch({ xrfSection: { ...p.xrfSection, imageAlt } })
                    }
                  />
                </Field>
                <Field label="Judul Overlay Foto">
                  <TextInput
                    value={p.xrfSection.overlayTitle}
                    onChange={(overlayTitle) =>
                      patch({ xrfSection: { ...p.xrfSection, overlayTitle } })
                    }
                  />
                </Field>
              </div>
              <Field label="Deskripsi Overlay Foto">
                <TextInput
                  value={p.xrfSection.overlayDescription}
                  onChange={(overlayDescription) =>
                    patch({ xrfSection: { ...p.xrfSection, overlayDescription } })
                  }
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.xrfSection.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ xrfSection: { ...p.xrfSection, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.xrfSection.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ xrfSection: { ...p.xrfSection, titleAccent } })
                    }
                  />
                </Field>
              </div>
              <Field label="Judul Utama">
                <TextInput
                  value={p.xrfSection.title}
                  onChange={(title) =>
                    patch({ xrfSection: { ...p.xrfSection, title } })
                  }
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.xrfSection.description}
                  onChange={(description) =>
                    patch({ xrfSection: { ...p.xrfSection, description } })
                  }
                />
              </Field>

              <FieldsetGroup title="Poin Keunggulan XRF">
                <ArrayItemsEditor<CmsStepItem>
                  items={p.xrfSection.points}
                  onChange={(points) =>
                    patch({ xrfSection: { ...p.xrfSection, points } })
                  }
                  itemNoun="poin XRF"
                  addLabel="Tambah Poin XRF"
                  createDefaultItem={(i) => ({
                    id: `xrf-pt-${i + 1}`,
                    title: 'Keunggulan XRF',
                    description: 'Penjelasan keunggulan pengujian XRF.',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.title || 'Poin tanpa judul'}
                  getRowSubtitle={(item) => item.description}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="space-y-3">
                      <Field label="Judul Poin">
                        <TextInput
                          value={item.title}
                          onChange={(title) => updateItem({ title })}
                        />
                      </Field>
                      <Field label="Deskripsi">
                        <TextArea
                          rows={2}
                          value={item.description}
                          onChange={(description) => updateItem({ description })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </FieldsetGroup>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label CTA Utama">
                  <TextInput
                    value={p.xrfSection.primaryCtaLabel}
                    onChange={(primaryCtaLabel) =>
                      patch({ xrfSection: { ...p.xrfSection, primaryCtaLabel } })
                    }
                  />
                </Field>
                <Field
                  label="URL CTA Utama"
                  error={validateSafeUrl(p.xrfSection.primaryCtaHref, { allowEmpty: false })}
                >
                  <TextInput
                    value={p.xrfSection.primaryCtaHref}
                    onChange={(primaryCtaHref) =>
                      patch({ xrfSection: { ...p.xrfSection, primaryCtaHref } })
                    }
                    invalid={Boolean(
                      validateSafeUrl(p.xrfSection.primaryCtaHref, { allowEmpty: false })
                    )}
                  />
                </Field>
                <Field label="Label CTA Sekunder">
                  <TextInput
                    value={p.xrfSection.secondaryCtaLabel}
                    onChange={(secondaryCtaLabel) =>
                      patch({ xrfSection: { ...p.xrfSection, secondaryCtaLabel } })
                    }
                  />
                </Field>
                <Field
                  label="URL CTA Sekunder"
                  error={validateSafeUrl(p.xrfSection.secondaryCtaHref, {
                    allowEmpty: false,
                  })}
                >
                  <TextInput
                    value={p.xrfSection.secondaryCtaHref}
                    onChange={(secondaryCtaHref) =>
                      patch({ xrfSection: { ...p.xrfSection, secondaryCtaHref } })
                    }
                    invalid={Boolean(
                      validateSafeUrl(p.xrfSection.secondaryCtaHref, { allowEmpty: false })
                    )}
                  />
                </Field>
              </div>
            </SectionCard>

            {/* Vision & Mission */}
            <SectionCard
              title="Visi & Misi"
              icon={<Compass className="w-4 h-4" />}
              onReset={() => resetSection('pages.about.visionMission')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.visionMission.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ visionMission: { ...p.visionMission, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Judul Seksi">
                  <TextInput
                    value={p.visionMission.title}
                    onChange={(title) =>
                      patch({ visionMission: { ...p.visionMission, title } })
                    }
                  />
                </Field>
              </div>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.visionMission.description}
                  onChange={(description) =>
                    patch({ visionMission: { ...p.visionMission, description } })
                  }
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label Kartu Visi">
                  <TextInput
                    value={p.visionMission.visionLabel}
                    onChange={(visionLabel) =>
                      patch({ visionMission: { ...p.visionMission, visionLabel } })
                    }
                  />
                </Field>
                <Field label="Label Kartu Misi">
                  <TextInput
                    value={p.visionMission.missionLabel}
                    onChange={(missionLabel) =>
                      patch({ visionMission: { ...p.visionMission, missionLabel } })
                    }
                  />
                </Field>
              </div>
              <Field label="Teks Visi">
                <TextArea
                  rows={2}
                  value={p.visionMission.visionText}
                  onChange={(visionText) =>
                    patch({ visionMission: { ...p.visionMission, visionText } })
                  }
                />
              </Field>
              <Field label="Daftar Poin Misi">
                <ArrayItemsEditor<CmsTextItem>
                  items={p.visionMission.missions}
                  onChange={(missions) =>
                    patch({ visionMission: { ...p.visionMission, missions } })
                  }
                  itemNoun="misi"
                  addLabel="Tambah Poin Misi"
                  createDefaultItem={(i) => ({
                    id: `mission-${i + 1}`,
                    text: 'Poin misi baru Emaspedia.',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.text || 'Misi kosong'}
                  renderItem={(item, _idx, updateItem) => (
                    <Field label="Isi Misi">
                      <TextArea
                        rows={2}
                        value={item.text}
                        onChange={(text) => updateItem({ text })}
                      />
                    </Field>
                  )}
                />
              </Field>
            </SectionCard>

            {/* Values Section */}
            <SectionCard
              title="Nilai Perusahaan"
              icon={<Award className="w-4 h-4" />}
              onReset={() => resetSection('pages.about.valuesSection')}
              badges={[{ label: `${p.valuesSection.items.length} prinsip`, tone: 'neutral' }]}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.valuesSection.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ valuesSection: { ...p.valuesSection, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.valuesSection.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ valuesSection: { ...p.valuesSection, titleAccent } })
                    }
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.valuesSection.title}
                  onChange={(title) =>
                    patch({ valuesSection: { ...p.valuesSection, title } })
                  }
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.valuesSection.description}
                  onChange={(description) =>
                    patch({ valuesSection: { ...p.valuesSection, description } })
                  }
                />
              </Field>
              <ArrayItemsEditor<CmsIconCardItem>
                items={p.valuesSection.items}
                onChange={(items) =>
                  patch({ valuesSection: { ...p.valuesSection, items } })
                }
                itemNoun="nilai"
                addLabel="Tambah Nilai Perusahaan"
                createDefaultItem={(i) => ({
                  id: `about-val-${i + 1}`,
                  icon: 'Scale',
                  title: 'Prinsip Baru',
                  description: 'Penjelasan prinsip perusahaan.',
                  enabled: true,
                })}
                getRowLabel={(item) => item.title || 'Nilai tanpa judul'}
                getRowSubtitle={(item) => item.description}
                renderItem={(item, _idx, updateItem) => (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <IconSelect
                        value={item.icon}
                        onChange={(icon) => updateItem({ icon })}
                      />
                      <Field label="Judul Prinsip">
                        <TextInput
                          value={item.title}
                          onChange={(title) => updateItem({ title })}
                        />
                      </Field>
                    </div>
                    <Field label="Deskripsi">
                      <TextArea
                        rows={2}
                        value={item.description}
                        onChange={(description) => updateItem({ description })}
                      />
                    </Field>
                  </div>
                )}
              />
            </SectionCard>

            {/* Journey / Milestones */}
            <SectionCard
              title="Perjalanan & Tonggak Sejarah (Journey)"
              icon={<BookOpen className="w-4 h-4" />}
              onReset={() => resetSection('pages.about.journey')}
              badges={[{ label: `${p.journey.milestones.length} tonggak`, tone: 'neutral' }]}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.journey.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ journey: { ...p.journey, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.journey.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ journey: { ...p.journey, titleAccent } })
                    }
                  />
                </Field>
                <Field label="Label Rentang Tahun">
                  <TextInput
                    value={p.journey.periodLabel}
                    onChange={(periodLabel) =>
                      patch({ journey: { ...p.journey, periodLabel } })
                    }
                    placeholder="2020 — 2026"
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.journey.title}
                  onChange={(title) => patch({ journey: { ...p.journey, title } })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.journey.description}
                  onChange={(description) =>
                    patch({ journey: { ...p.journey, description } })
                  }
                />
              </Field>
              <ArrayItemsEditor<CmsMilestoneItem>
                items={p.journey.milestones}
                onChange={(milestones) =>
                  patch({ journey: { ...p.journey, milestones } })
                }
                itemNoun="tonggak"
                addLabel="Tambah Tonggak Sejarah"
                createDefaultItem={(i) => ({
                  id: `ms-${2026 + i}`,
                  year: String(new Date().getFullYear()),
                  title: 'Tonggak Baru',
                  description: 'Deskripsi pencapaian baru.',
                  enabled: true,
                })}
                getRowLabel={(item) => `${item.year || '—'} · ${item.title || 'Tonggak'}`}
                getRowSubtitle={(item) => item.description}
                renderItem={(item, _idx, updateItem) => (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Field label="Tahun">
                        <TextInput
                          value={item.year}
                          onChange={(year) => updateItem({ year })}
                        />
                      </Field>
                      <Field label="Judul" className="sm:col-span-2">
                        <TextInput
                          value={item.title}
                          onChange={(title) => updateItem({ title })}
                        />
                      </Field>
                    </div>
                    <Field label="Deskripsi">
                      <TextArea
                        rows={2}
                        value={item.description}
                        onChange={(description) => updateItem({ description })}
                      />
                    </Field>
                  </div>
                )}
              />
            </SectionCard>

            {/* Commitment Banner */}
            <SectionCard
              title="Banner Komitmen Emaspedia"
              icon={<Sparkles className="w-4 h-4" />}
              onReset={() => resetSection('pages.about.commitment')}
            >
              <MediaPicker
                value={p.commitment.imageUrl}
                onChange={(imageUrl) =>
                  patch({ commitment: { ...p.commitment, imageUrl } })
                }
                mediaPresets={mediaPresets}
                label="Gambar Latar Komitmen"
                defaultLabel="Menggunakan foto detail emas bawaan (gold-detail.jpg)"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.commitment.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ commitment: { ...p.commitment, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Teks Badge">
                  <TextInput
                    value={p.commitment.badgeText}
                    onChange={(badgeText) =>
                      patch({ commitment: { ...p.commitment, badgeText } })
                    }
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Judul Utama">
                  <TextInput
                    value={p.commitment.title}
                    onChange={(title) =>
                      patch({ commitment: { ...p.commitment, title } })
                    }
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.commitment.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ commitment: { ...p.commitment, titleAccent } })
                    }
                  />
                </Field>
              </div>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.commitment.description}
                  onChange={(description) =>
                    patch({ commitment: { ...p.commitment, description } })
                  }
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label CTA">
                  <TextInput
                    value={p.commitment.ctaLabel}
                    onChange={(ctaLabel) =>
                      patch({ commitment: { ...p.commitment, ctaLabel } })
                    }
                  />
                </Field>
                <Field
                  label="URL CTA"
                  error={validateSafeUrl(p.commitment.ctaHref, { allowEmpty: false })}
                >
                  <TextInput
                    value={p.commitment.ctaHref}
                    onChange={(ctaHref) =>
                      patch({ commitment: { ...p.commitment, ctaHref } })
                    }
                    invalid={Boolean(
                      validateSafeUrl(p.commitment.ctaHref, { allowEmpty: false })
                    )}
                  />
                </Field>
              </div>
            </SectionCard>
          </div>
        );
      }

      /* ================================================================== */
      /* 4. HALAMAN LOKASI CABANG (/lokasi-cabang)                          */
      /* ================================================================== */
      case 'branches': {
        const p = pages.branches;
        const patch = (next: Partial<typeof p>) =>
          update((d) => ({
            ...d,
            pages: { ...d.pages, branches: { ...d.pages.branches, ...next } },
          }));

        return (
          <div className="space-y-4">
            <SectionCard
              title="Hero & Peta Cabang"
              icon={<MapPin className="w-4 h-4" />}
              defaultOpen
              onReset={() => {
                const def = DEFAULT_SITE_CUSTOMIZATION.pages.branches;
                patch({
                  hero: {
                    ...def.hero,
                    pills: def.hero.pills.map((item) => ({ ...item })),
                  },
                  flagshipCardLabel: def.flagshipCardLabel,
                  flagshipMapsLinkLabel: def.flagshipMapsLinkLabel,
                  mapCoordinates: def.mapCoordinates,
                });
              }}
            >
              <TokenHint
                tokens={[
                  { token: '{branchCount}', label: 'Jumlah cabang' },
                  { token: '{branchNames}', label: 'Daftar cabang' },
                ]}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.hero.eyebrow}
                    onChange={(eyebrow) => patch({ hero: { ...p.hero, eyebrow } })}
                  />
                </Field>
                <Field label="Breadcrumb">
                  <TextInput
                    value={p.hero.breadcrumb}
                    onChange={(breadcrumb) => patch({ hero: { ...p.hero, breadcrumb } })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.hero.title}
                  onChange={(title) => patch({ hero: { ...p.hero, title } })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={p.hero.titleAccent}
                  onChange={(titleAccent) => patch({ hero: { ...p.hero, titleAccent } })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.hero.description}
                  onChange={(description) => patch({ hero: { ...p.hero, description } })}
                />
              </Field>

              <FieldsetGroup title="Pill Informasi Hero">
                <ArrayItemsEditor<CmsIconLabelItem>
                  items={p.hero.pills}
                  onChange={(pills) => patch({ hero: { ...p.hero, pills } })}
                  itemNoun="pill"
                  addLabel="Tambah Pill"
                  createDefaultItem={(i) => ({
                    id: `br-pill-${i + 1}`,
                    icon: 'MapPin',
                    label: 'Info cabang',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.label || 'Pill kosong'}
                  getRowSubtitle={(item) => `Ikon: ${item.icon}`}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <IconSelect
                        value={item.icon}
                        onChange={(icon) => updateItem({ icon })}
                      />
                      <Field label="Teks Pill">
                        <TextInput
                          value={item.label}
                          onChange={(label) => updateItem({ label })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </FieldsetGroup>

              <FieldsetGroup title="Label Kartu Peta & Cabang Utama">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Field label="Label Cabang Utama">
                    <TextInput
                      value={p.flagshipCardLabel}
                      onChange={(flagshipCardLabel) => patch({ flagshipCardLabel })}
                    />
                  </Field>
                  <Field label="Label Tautan Maps">
                    <TextInput
                      value={p.flagshipMapsLinkLabel}
                      onChange={(flagshipMapsLinkLabel) =>
                        patch({ flagshipMapsLinkLabel })
                      }
                    />
                  </Field>
                  <Field
                    label="Label Koordinat Peta (Opsional / Legacy)"
                    description="Website kini memakai embed Google Maps asli per cabang."
                  >
                    <TextInput
                      value={p.mapCoordinates}
                      onChange={(mapCoordinates) => patch({ mapCoordinates })}
                    />
                  </Field>
                </div>
              </FieldsetGroup>
            </SectionCard>

            <SectionCard
              title="Kunjungan Privat (Private Visit)"
              icon={<Sparkles className="w-4 h-4" />}
              defaultOpen
              onReset={() => resetSection('pages.branches.privateVisit')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.privateVisit.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ privateVisit: { ...p.privateVisit, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.privateVisit.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ privateVisit: { ...p.privateVisit, titleAccent } })
                    }
                  />
                </Field>
              </div>
              <Field label="Judul Utama">
                <TextInput
                  value={p.privateVisit.title}
                  onChange={(title) =>
                    patch({ privateVisit: { ...p.privateVisit, title } })
                  }
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.privateVisit.description}
                  onChange={(description) =>
                    patch({ privateVisit: { ...p.privateVisit, description } })
                  }
                />
              </Field>
              <Field label="Daftar Checklist Kunjungan">
                <ArrayItemsEditor<CmsTextItem>
                  items={p.privateVisit.checklist}
                  onChange={(checklist) =>
                    patch({ privateVisit: { ...p.privateVisit, checklist } })
                  }
                  itemNoun="checklist"
                  addLabel="Tambah Poin Checklist"
                  createDefaultItem={(i) => ({
                    id: `pv-chk-${i + 1}`,
                    text: 'Fasilitas kunjungan baru',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.text || 'Item kosong'}
                  renderItem={(item, _idx, updateItem) => (
                    <Field label="Teks Checklist">
                      <TextInput
                        value={item.text}
                        onChange={(text) => updateItem({ text })}
                      />
                    </Field>
                  )}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label CTA Utama">
                  <TextInput
                    value={p.privateVisit.primaryCtaLabel}
                    onChange={(primaryCtaLabel) =>
                      patch({ privateVisit: { ...p.privateVisit, primaryCtaLabel } })
                    }
                  />
                </Field>
                <Field
                  label="URL CTA Utama"
                  error={validateSafeUrl(p.privateVisit.primaryCtaHref, {
                    allowEmpty: false,
                  })}
                >
                  <TextInput
                    value={p.privateVisit.primaryCtaHref}
                    onChange={(primaryCtaHref) =>
                      patch({ privateVisit: { ...p.privateVisit, primaryCtaHref } })
                    }
                    invalid={Boolean(
                      validateSafeUrl(p.privateVisit.primaryCtaHref, {
                        allowEmpty: false,
                      })
                    )}
                  />
                </Field>
              </div>
            </SectionCard>

            <SectionCard
              title="Layanan di Setiap Cabang"
              icon={<Award className="w-4 h-4" />}
              onReset={() => resetSection('pages.branches.servicesSection')}
              badges={[{ label: `${p.servicesSection.items.length} layanan`, tone: 'neutral' }]}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.servicesSection.eyebrow}
                    onChange={(eyebrow) =>
                      patch({ servicesSection: { ...p.servicesSection, eyebrow } })
                    }
                  />
                </Field>
                <Field label="Judul Seksi">
                  <TextInput
                    value={p.servicesSection.title}
                    onChange={(title) =>
                      patch({ servicesSection: { ...p.servicesSection, title } })
                    }
                  />
                </Field>
              </div>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.servicesSection.description}
                  onChange={(description) =>
                    patch({ servicesSection: { ...p.servicesSection, description } })
                  }
                />
              </Field>
              <ArrayItemsEditor<CmsIconCardItem>
                items={p.servicesSection.items}
                onChange={(items) =>
                  patch({ servicesSection: { ...p.servicesSection, items } })
                }
                itemNoun="layanan cabang"
                addLabel="Tambah Layanan Cabang"
                createDefaultItem={(i) => ({
                  id: `br-svc-${i + 1}`,
                  icon: 'Sparkles',
                  title: 'Layanan Cabang Baru',
                  description: 'Deskripsi singkat layanan di cabang.',
                  enabled: true,
                })}
                getRowLabel={(item) => item.title || 'Layanan tanpa judul'}
                getRowSubtitle={(item) => item.description}
                renderItem={(item, _idx, updateItem) => (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <IconSelect
                        value={item.icon}
                        onChange={(icon) => updateItem({ icon })}
                      />
                      <Field label="Judul Layanan">
                        <TextInput
                          value={item.title}
                          onChange={(title) => updateItem({ title })}
                        />
                      </Field>
                    </div>
                    <Field label="Deskripsi">
                      <TextArea
                        rows={2}
                        value={item.description}
                        onChange={(description) => updateItem({ description })}
                      />
                    </Field>
                  </div>
                )}
              />
            </SectionCard>
          </div>
        );
      }

      /* ================================================================== */
      /* 5. HALAMAN TESTIMONI (/testimoni)                                  */
      /* ================================================================== */
      case 'testimonials': {
        const p = pages.testimonials;
        const patch = (next: Partial<typeof p>) =>
          update((d) => ({
            ...d,
            pages: { ...d.pages, testimonials: { ...d.pages.testimonials, ...next } },
          }));

        return (
          <div className="space-y-4">
            <SectionCard
              title="Hero & Ringkasan Rating Testimoni"
              icon={<MessageSquareQuote className="w-4 h-4" />}
              defaultOpen
              onReset={() => {
                const def = DEFAULT_SITE_CUSTOMIZATION.pages.testimonials;
                patch({
                  hero: { ...def.hero },
                  summaryTitle: def.summaryTitle,
                  summarySubtitle: def.summarySubtitle,
                  summaryFootnote: def.summaryFootnote,
                });
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.hero.eyebrow}
                    onChange={(eyebrow) => patch({ hero: { ...p.hero, eyebrow } })}
                  />
                </Field>
                <Field label="Breadcrumb">
                  <TextInput
                    value={p.hero.breadcrumb}
                    onChange={(breadcrumb) => patch({ hero: { ...p.hero, breadcrumb } })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.hero.title}
                  onChange={(title) => patch({ hero: { ...p.hero, title } })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Aksen Judul">
                  <TextInput
                    value={p.hero.titleAccent}
                    onChange={(titleAccent) =>
                      patch({ hero: { ...p.hero, titleAccent } })
                    }
                  />
                </Field>
                <Field label="Label Badge Terverifikasi">
                  <TextInput
                    value={p.hero.verifiedBadgeLabel}
                    onChange={(verifiedBadgeLabel) =>
                      patch({ hero: { ...p.hero, verifiedBadgeLabel } })
                    }
                  />
                </Field>
              </div>
              <Field label="Deskripsi Hero">
                <TextArea
                  rows={2}
                  value={p.hero.description}
                  onChange={(description) => patch({ hero: { ...p.hero, description } })}
                />
              </Field>

              <FieldsetGroup title="Kartu Ringkasan Rating">
                <TokenHint tokens={[{ token: '{reviewCount}', label: 'Total ulasan' }]} />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Field label="Judul Ringkasan">
                    <TextInput
                      value={p.summaryTitle}
                      onChange={(summaryTitle) => patch({ summaryTitle })}
                    />
                  </Field>
                  <Field label="Subjudul Ringkasan">
                    <TextInput
                      value={p.summarySubtitle}
                      onChange={(summarySubtitle) => patch({ summarySubtitle })}
                    />
                  </Field>
                  <Field label="Catatan Kaki">
                    <TextInput
                      value={p.summaryFootnote}
                      onChange={(summaryFootnote) => patch({ summaryFootnote })}
                    />
                  </Field>
                </div>
              </FieldsetGroup>
            </SectionCard>

            <SectionCard
              title="Tajuk Daftar Cerita & CTA Penutup"
              icon={<Sparkles className="w-4 h-4" />}
              defaultOpen
              onReset={() => {
                const def = DEFAULT_SITE_CUSTOMIZATION.pages.testimonials;
                patch({
                  stories: { ...def.stories },
                  bottomCta: { ...def.bottomCta },
                });
              }}
            >
              <FieldsetGroup title="Seksi Semua Cerita">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Eyebrow">
                    <TextInput
                      value={p.stories.eyebrow}
                      onChange={(eyebrow) =>
                        patch({ stories: { ...p.stories, eyebrow } })
                      }
                    />
                  </Field>
                  <Field label="Judul">
                    <TextInput
                      value={p.stories.title}
                      onChange={(title) => patch({ stories: { ...p.stories, title } })}
                    />
                  </Field>
                </div>
                <Field label="Deskripsi">
                  <TextArea
                    rows={2}
                    value={p.stories.description}
                    onChange={(description) =>
                      patch({ stories: { ...p.stories, description } })
                    }
                  />
                </Field>
              </FieldsetGroup>

              <FieldsetGroup title="CTA Bagikan Pengalaman">
                <Field label="Judul CTA">
                  <TextInput
                    value={p.bottomCta.title}
                    onChange={(title) =>
                      patch({ bottomCta: { ...p.bottomCta, title } })
                    }
                  />
                </Field>
                <Field label="Deskripsi CTA">
                  <TextArea
                    rows={2}
                    value={p.bottomCta.description}
                    onChange={(description) =>
                      patch({ bottomCta: { ...p.bottomCta, description } })
                    }
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Label Tombol">
                    <TextInput
                      value={p.bottomCta.ctaLabel}
                      onChange={(ctaLabel) =>
                        patch({ bottomCta: { ...p.bottomCta, ctaLabel } })
                      }
                    />
                  </Field>
                  <Field
                    label="URL Tombol"
                    error={validateSafeUrl(p.bottomCta.ctaHref, { allowEmpty: false })}
                  >
                    <TextInput
                      value={p.bottomCta.ctaHref}
                      onChange={(ctaHref) =>
                        patch({ bottomCta: { ...p.bottomCta, ctaHref } })
                      }
                      invalid={Boolean(
                        validateSafeUrl(p.bottomCta.ctaHref, { allowEmpty: false })
                      )}
                    />
                  </Field>
                </div>
              </FieldsetGroup>
            </SectionCard>
          </div>
        );
      }

      /* ================================================================== */
      /* 6. HALAMAN KONTAK (/kontak)                                        */
      /* ================================================================== */
      case 'contact': {
        const p = pages.contact;
        const patch = (next: Partial<typeof p>) =>
          update((d) => ({
            ...d,
            pages: { ...d.pages, contact: { ...d.pages.contact, ...next } },
          }));

        return (
          <div className="space-y-4">
            <SectionCard
              title="Hero Halaman Kontak"
              icon={<Mail className="w-4 h-4" />}
              defaultOpen
              onReset={() => resetSection('pages.contact.hero')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={p.hero.eyebrow}
                    onChange={(eyebrow) => patch({ hero: { ...p.hero, eyebrow } })}
                  />
                </Field>
                <Field label="Breadcrumb">
                  <TextInput
                    value={p.hero.breadcrumb}
                    onChange={(breadcrumb) => patch({ hero: { ...p.hero, breadcrumb } })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul."
              >
                <TextArea
                  rows={2}
                  value={p.hero.title}
                  onChange={(title) => patch({ hero: { ...p.hero, title } })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={p.hero.titleAccent}
                  onChange={(titleAccent) => patch({ hero: { ...p.hero, titleAccent } })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={p.hero.description}
                  onChange={(description) => patch({ hero: { ...p.hero, description } })}
                />
              </Field>

              <FieldsetGroup title="Pill Jaminan Kontak">
                <ArrayItemsEditor<CmsIconLabelItem>
                  items={p.hero.pills}
                  onChange={(pills) => patch({ hero: { ...p.hero, pills } })}
                  itemNoun="pill"
                  addLabel="Tambah Pill"
                  createDefaultItem={(i) => ({
                    id: `cnt-pill-${i + 1}`,
                    icon: 'Clock',
                    label: 'Respons cepat',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.label || 'Pill kosong'}
                  getRowSubtitle={(item) => `Ikon: ${item.icon}`}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <IconSelect
                        value={item.icon}
                        onChange={(icon) => updateItem({ icon })}
                      />
                      <Field label="Teks Pill">
                        <TextInput
                          value={item.label}
                          onChange={(label) => updateItem({ label })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </FieldsetGroup>
            </SectionCard>

            <SectionCard
              title="Kartu Sosial, Respons Cepat & Peta"
              icon={<MapPin className="w-4 h-4" />}
              defaultOpen
              onReset={() => {
                const def = DEFAULT_SITE_CUSTOMIZATION.pages.contact;
                patch({
                  socialTitle: def.socialTitle,
                  socialSubtitle: def.socialSubtitle,
                  quickResponseTitle: def.quickResponseTitle,
                  quickResponsePrefix: def.quickResponsePrefix,
                  quickResponseSuffix: def.quickResponseSuffix,
                  mapCardEyebrow: def.mapCardEyebrow,
                  mapCardTitle: def.mapCardTitle,
                  mapCardCtaLabel: def.mapCardCtaLabel,
                  mapFootnote: def.mapFootnote,
                });
              }}
            >
              <FieldsetGroup title="Media Sosial & Kotak Respons Cepat">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Judul Kartu Sosial">
                    <TextInput
                      value={p.socialTitle}
                      onChange={(socialTitle) => patch({ socialTitle })}
                    />
                  </Field>
                  <Field label="Subjudul Kartu Sosial">
                    <TextInput
                      value={p.socialSubtitle}
                      onChange={(socialSubtitle) => patch({ socialSubtitle })}
                    />
                  </Field>
                </div>
                <Field label="Judul Kotak Respons Cepat">
                  <TextInput
                    value={p.quickResponseTitle}
                    onChange={(quickResponseTitle) => patch({ quickResponseTitle })}
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Teks Sebelum Nomor Telepon">
                    <TextInput
                      value={p.quickResponsePrefix}
                      onChange={(quickResponsePrefix) => patch({ quickResponsePrefix })}
                    />
                  </Field>
                  <Field label="Teks Setelah Nomor Telepon">
                    <TextInput
                      value={p.quickResponseSuffix}
                      onChange={(quickResponseSuffix) => patch({ quickResponseSuffix })}
                    />
                  </Field>
                </div>
              </FieldsetGroup>

              <FieldsetGroup title="Kartu Peta Lokasi">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Field label="Eyebrow Peta">
                    <TextInput
                      value={p.mapCardEyebrow}
                      onChange={(mapCardEyebrow) => patch({ mapCardEyebrow })}
                    />
                  </Field>
                  <Field label="Judul Kartu Peta">
                    <TextInput
                      value={p.mapCardTitle}
                      onChange={(mapCardTitle) => patch({ mapCardTitle })}
                    />
                  </Field>
                  <Field label="Label Tombol Peta">
                    <TextInput
                      value={p.mapCardCtaLabel}
                      onChange={(mapCardCtaLabel) => patch({ mapCardCtaLabel })}
                    />
                  </Field>
                </div>
                <Field label="Catatan Kaki Peta">
                  <TextInput
                    value={p.mapFootnote}
                    onChange={(mapFootnote) => patch({ mapFootnote })}
                  />
                </Field>
              </FieldsetGroup>
            </SectionCard>

            <SectionCard
              title="Formulir Kontak & Pesan Sukses"
              icon={<FileText className="w-4 h-4" />}
              defaultOpen
              onReset={() => resetSection('pages.contact.form')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Eyebrow Formulir">
                  <TextInput
                    value={p.form.eyebrow}
                    onChange={(eyebrow) => patch({ form: { ...p.form, eyebrow } })}
                  />
                </Field>
                <Field label="Judul Formulir">
                  <TextInput
                    value={p.form.title}
                    onChange={(title) => patch({ form: { ...p.form, title } })}
                  />
                </Field>
                <Field label="Badge Status">
                  <TextInput
                    value={p.form.badge}
                    onChange={(badge) => patch({ form: { ...p.form, badge } })}
                  />
                </Field>
              </div>
              <Field label="Teks Persetujuan (Consent)">
                <TextArea
                  rows={2}
                  value={p.form.consentText}
                  onChange={(consentText) =>
                    patch({ form: { ...p.form, consentText } })
                  }
                />
              </Field>
              <Field label="Label Tombol Kirim">
                <TextInput
                  value={p.form.submitLabel}
                  onChange={(submitLabel) =>
                    patch({ form: { ...p.form, submitLabel } })
                  }
                />
              </Field>

              <FieldsetGroup title="Tampilan Setelah Pesan Terkirim">
                <TokenHint
                  tokens={[{ token: '{firstName}', label: 'Nama depan pengirim' }]}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Judul Sukses">
                    <TextInput
                      value={p.form.successTitle}
                      onChange={(successTitle) =>
                        patch({ form: { ...p.form, successTitle } })
                      }
                      placeholder="Terima kasih, {firstName}."
                    />
                  </Field>
                  <Field label="Badge Sukses">
                    <TextInput
                      value={p.form.successBadge}
                      onChange={(successBadge) =>
                        patch({ form: { ...p.form, successBadge } })
                      }
                    />
                  </Field>
                </div>
                <Field label="Isi Pesan Sukses">
                  <TextArea
                    rows={2}
                    value={p.form.successBody}
                    onChange={(successBody) =>
                      patch({ form: { ...p.form, successBody } })
                    }
                  />
                </Field>
                <Field label="Label Tombol Kirim Pesan Lain">
                  <TextInput
                    value={p.form.successResetLabel}
                    onChange={(successResetLabel) =>
                      patch({ form: { ...p.form, successResetLabel } })
                    }
                  />
                </Field>
              </FieldsetGroup>
            </SectionCard>
          </div>
        );
      }

      /* ================================================================== */
      /* 7. HALAMAN 404 (NotFound)                                          */
      /* ================================================================== */
      case 'notFound': {
        const p = pages.notFound;
        const patch = (next: Partial<typeof p>) =>
          update((d) => ({
            ...d,
            pages: { ...d.pages, notFound: { ...d.pages.notFound, ...next } },
          }));

        return (
          <SectionCard
            title="Halaman Tidak Ditemukan (404)"
            description="Tampil otomatis saat pengunjung mengakses alamat yang tidak terdaftar."
            icon={<AlertTriangle className="w-4 h-4" />}
            defaultOpen
            onReset={() => resetSection('pages.notFound')}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Eyebrow" className="sm:col-span-2">
                <TextInput
                  value={p.eyebrow}
                  onChange={(eyebrow) => patch({ eyebrow })}
                />
              </Field>
              <Field label="Kode Status">
                <TextInput
                  value={p.code}
                  onChange={(code) => patch({ code })}
                  placeholder="404"
                />
              </Field>
            </div>
            <Field label="Judul Utama">
              <TextInput value={p.title} onChange={(title) => patch({ title })} />
            </Field>
            <Field label="Deskripsi">
              <TextArea
                rows={2}
                value={p.description}
                onChange={(description) => patch({ description })}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Label Tombol Utama">
                <TextInput
                  value={p.primaryCtaLabel}
                  onChange={(primaryCtaLabel) => patch({ primaryCtaLabel })}
                />
              </Field>
              <Field
                label="URL Tombol Utama"
                error={validateSafeUrl(p.primaryCtaHref, { allowEmpty: false })}
              >
                <TextInput
                  value={p.primaryCtaHref}
                  onChange={(primaryCtaHref) => patch({ primaryCtaHref })}
                  invalid={Boolean(
                    validateSafeUrl(p.primaryCtaHref, { allowEmpty: false })
                  )}
                />
              </Field>
              <Field label="Label Tombol Sekunder">
                <TextInput
                  value={p.secondaryCtaLabel}
                  onChange={(secondaryCtaLabel) => patch({ secondaryCtaLabel })}
                />
              </Field>
              <Field
                label="URL Tombol Sekunder"
                error={validateSafeUrl(p.secondaryCtaHref, { allowEmpty: false })}
              >
                <TextInput
                  value={p.secondaryCtaHref}
                  onChange={(secondaryCtaHref) => patch({ secondaryCtaHref })}
                  invalid={Boolean(
                    validateSafeUrl(p.secondaryCtaHref, { allowEmpty: false })
                  )}
                />
              </Field>
            </div>

            <FieldsetGroup title="Baris Tautan Bantuan Bawah">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Teks Pembuka">
                  <TextInput
                    value={p.contactPrefix}
                    onChange={(contactPrefix) => patch({ contactPrefix })}
                  />
                </Field>
                <Field label="Label Tautan Kontak">
                  <TextInput
                    value={p.contactLinkLabel}
                    onChange={(contactLinkLabel) => patch({ contactLinkLabel })}
                  />
                </Field>
                <Field
                  label="URL Tautan Kontak"
                  error={validateSafeUrl(p.contactLinkHref, { allowEmpty: false })}
                >
                  <TextInput
                    value={p.contactLinkHref}
                    onChange={(contactLinkHref) => patch({ contactLinkHref })}
                    invalid={Boolean(
                      validateSafeUrl(p.contactLinkHref, { allowEmpty: false })
                    )}
                  />
                </Field>
                <Field label="Teks Penutup">
                  <TextInput
                    value={p.contactSuffix}
                    onChange={(contactSuffix) => patch({ contactSuffix })}
                  />
                </Field>
              </div>
            </FieldsetGroup>
          </SectionCard>
        );
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation for the 7 pages */}
      <div className="rounded-xl border border-edge bg-surface-elevated p-3 space-y-3">
        <div
          role="tablist"
          aria-label="Pilih halaman website untuk diedit"
          className="flex flex-wrap items-center gap-1.5"
        >
          {PAGE_TABS.map((tab) => {
            const isSelected = activePage === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActivePage(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                  isSelected
                    ? 'bg-accent-soft border-accent-border text-accent-ink shadow-2xs'
                    : 'bg-surface border-edge text-fg-muted hover:text-fg hover:bg-surface-hover'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-edge-subtle">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-fg">
                Halaman {activeMeta.label}
              </h2>
              <span className="px-2 py-0.5 text-[10.5px] font-mono rounded-md bg-surface-inset border border-edge text-fg-faint">
                {activeMeta.route}
              </span>
            </div>
            <p className="text-xs text-fg-muted mt-0.5">{activeMeta.description}</p>
          </div>

          <button
            type="button"
            onClick={() => resetSection(`pages.${activePage}`)}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
            Reset Halaman {activeMeta.label}
          </button>
        </div>
      </div>

      {/* Active Page Content */}
      <div role="tabpanel" aria-label={`Editor halaman ${activeMeta.label}`}>
        {renderPageContent()}
      </div>
    </div>
  );
}
