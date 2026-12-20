import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  Calculator,
  Info,
  Layers,
  MapPin,
  MessageSquareQuote,
  PhoneCall,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  CmsIconCardItem,
  CmsIconLabelItem,
  CmsIconStatItem,
  CmsLabelItem,
  CmsTextItem,
  CmsTrustStatItem,
  HomeSectionId,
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
  Toggle,
  TokenHint,
  validateSafeUrl,
  type SectionCardBadge,
} from '../primitives';

interface SectionMeta {
  title: string;
  description: string;
  icon: React.ReactNode;
}

const HOME_SECTION_META: Record<HomeSectionId, SectionMeta> = {
  hero: {
    title: 'Hero Utama',
    description: 'Kicker, gambar latar, URL CTA, mini statistik, badge & kartu harga 24K.',
    icon: <Sparkles className="w-4 h-4" />,
  },
  priceTicker: {
    title: 'Pita Harga Berjalan (Ticker)',
    description: 'Label pita harga berjalan yang tampil tepat di bawah Hero.',
    icon: <TrendingUp className="w-4 h-4" />,
  },
  trustStats: {
    title: 'Statistik Kepercayaan',
    description: 'Empat angka kunci kepercayaan pelanggan (pengalaman, XRF, tanpa surat, cabang).',
    icon: <ShieldCheck className="w-4 h-4" />,
  },
  pricePreview: {
    title: 'Pratinjau Harga Emas',
    description: 'Ringkasan harga harian, poin sorotan, kadar unggulan, dan grafik 24K.',
    icon: <BarChart3 className="w-4 h-4" />,
  },
  features: {
    title: 'Keunggulan & Standar (Features)',
    description: 'Kartu sorotan kemurnian XRF beserta daftar keunggulan layanan Emaspedia.',
    icon: <Award className="w-4 h-4" />,
  },
  calculator: {
    title: 'Seksi Kalkulator Emas',
    description: 'Copy pembuka, poin panduan, badge, dan label widget kalkulator simulasi.',
    icon: <Calculator className="w-4 h-4" />,
  },
  aboutPreview: {
    title: 'Ringkasan Tentang Kami',
    description: 'Foto & kutipan brand, dua paragraf kisah, nilai utama, serta dua tombol CTA.',
    icon: <Layers className="w-4 h-4" />,
  },
  testimonials: {
    title: 'Seksi Testimoni Pelanggan',
    description: 'Tajuk, deskripsi, label ulasan terverifikasi, dan tautan ke halaman testimoni.',
    icon: <MessageSquareQuote className="w-4 h-4" />,
  },
  branches: {
    title: 'Seksi Lokasi Cabang',
    description: 'Tajuk cabang terdekat, batas jumlah cabang tampil, ringkasan, dan catatan libur.',
    icon: <MapPin className="w-4 h-4" />,
  },
  contactCta: {
    title: 'Ajakan Konsultasi Penutup (CTA)',
    description: 'Banner penutup beranda, tombol konsultasi, telepon, dan jaminan layanan.',
    icon: <PhoneCall className="w-4 h-4" />,
  },
};

const BRANCH_TOKENS = [
  { token: '{branchCount}', label: 'Jumlah cabang' },
  { token: '{branchNames}', label: 'Daftar cabang' },
] as const;

const COMMON_KARAT_PRESETS = ['lm-antam-2026', 'k24', 'k22', 'k18', 'k16', 'k10'];

export function HomeSectionsEditor({
  draft,
  update,
  resetSection,
  mediaPresets,
  siteSettings,
  heroContent,
}: CmsEditorProps) {
  const { home } = draft;
  const [openSections, setOpenSections] = useState<Set<HomeSectionId>>(
    () => new Set<HomeSectionId>(['hero'])
  );
  const [newKaratId, setNewKaratId] = useState('');
  const [newWeightInput, setNewWeightInput] = useState('');

  const enabledCount = home.sections.filter((s) => s.enabled).length;

  const setSectionOpen = (id: HomeSectionId, isOpen: boolean) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const expandAll = () => {
    setOpenSections(new Set(home.sections.map((s) => s.id)));
  };

  const collapseAll = () => {
    setOpenSections(new Set());
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= home.sections.length) return;
    update((d) => {
      const nextSections = [...d.home.sections];
      const [moved] = nextSections.splice(index, 1);
      nextSections.splice(target, 0, moved);
      return {
        ...d,
        home: {
          ...d.home,
          sections: nextSections,
        },
      };
    });
  };

  const toggleSectionEnabled = (id: HomeSectionId, enabled: boolean) => {
    update((d) => ({
      ...d,
      home: {
        ...d.home,
        sections: d.home.sections.map((entry) =>
          entry.id === id ? { ...entry, enabled } : entry
        ),
      },
    }));
  };

  const getSectionBadges = (id: HomeSectionId): SectionCardBadge[] => {
    switch (id) {
      case 'hero':
        return [
          {
            label: `${home.hero.miniStats.filter((i) => i.enabled !== false).length} stat · ${home.hero.badges.filter((i) => i.enabled !== false).length} badge`,
            tone: 'neutral',
          },
        ];
      case 'priceTicker':
        return [
          {
            label: heroContent.showLivePriceStrip
              ? 'Strip aktif di Hero'
              : 'Strip nonaktif di Hero',
            tone: heroContent.showLivePriceStrip ? 'positive' : 'neutral',
          },
        ];
      case 'trustStats':
        return [
          {
            label: `${home.trustStats.items.filter((i) => i.enabled !== false).length}/${home.trustStats.items.length} aktif`,
            tone: 'neutral',
          },
        ];
      case 'pricePreview':
        return [
          {
            label: `${home.pricePreview.featuredKaratIds.length} kadar unggulan`,
            tone: 'neutral',
          },
        ];
      case 'features':
        return [
          {
            label: `${home.features.items.filter((i) => i.enabled !== false).length} kartu fitur`,
            tone: 'neutral',
          },
        ];
      case 'calculator':
        return [
          {
            label: `${home.calculator.quickWeights.length} preset berat`,
            tone: 'neutral',
          },
        ];
      case 'aboutPreview':
        return [
          {
            label: `${home.aboutPreview.values.filter((i) => i.enabled !== false).length} nilai`,
            tone: 'neutral',
          },
        ];
      case 'branches':
        return [
          {
            label: `Maks ${home.branches.maxDisplayed} cabang`,
            tone: 'neutral',
          },
        ];
      case 'contactCta':
        return [
          {
            label: `${home.contactCta.assurances.filter((i) => i.enabled !== false).length} jaminan`,
            tone: 'neutral',
          },
        ];
      default:
        return [];
    }
  };

  const renderSectionBody = (id: HomeSectionId, isEnabled: boolean) => {
    const checkUrl = (val: string, allowEmpty = true) =>
      isEnabled ? validateSafeUrl(val, { allowEmpty }) : undefined;

    switch (id) {
      /* 1. HERO */
      case 'hero': {
        const sec = home.hero;
        const patchHero = (patch: Partial<typeof sec>) =>
          update((d) => ({ ...d, home: { ...d.home, hero: { ...d.home.hero, ...patch } } }));

        return (
          <div className="space-y-4">
            <div className="rounded-xl border border-accent-border bg-accent-soft/55 p-3 flex items-start gap-2.5 text-xs text-fg-secondary">
              <Info className="w-4 h-4 text-accent-ink shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                Judul utama (<span className="font-medium text-fg">"{heroContent.headline}"</span>), deskripsi, label tombol CTA, pita pengumuman, dan toggle ticker tetap dapat diubah di tab{' '}
                <span className="font-semibold text-fg">Hero &amp; Beranda</span>.
              </div>
            </div>

            <FieldsetGroup title="Identitas & Latar Hero">
              <Field
                label="Kicker / Tagline Kecil di Atas Judul"
                description={`Kosongkan untuk memakai tagline situs (${siteSettings.tagline || 'dari Profil & Kontak'}).`}
              >
                <TextInput
                  value={sec.kicker}
                  onChange={(kicker) => patchHero({ kicker })}
                  placeholder={siteSettings.tagline || 'Buyback Emas & Logam Mulia'}
                />
              </Field>

              <MediaPicker
                value={sec.imageUrl}
                onChange={(imageUrl) => patchHero({ imageUrl })}
                mediaPresets={mediaPresets}
                label="Foto Latar Hero"
                description="Kosongkan untuk mempertahankan foto cabang malam hari bawaan (storefront.webp)."
                defaultLabel="Menggunakan foto bawaan website (storefront.webp)"
                defaultPreviewUrl="/brand/storefront.webp"
                skipValidation={!isEnabled}
              />

              <Field label="Teks Alternatif Gambar (Alt Text)">
                <TextInput
                  value={sec.imageAlt}
                  onChange={(imageAlt) => patchHero({ imageAlt })}
                  placeholder="Cabang Emaspedia saat malam hari"
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label={`Tautan Tombol Utama (${heroContent.primaryCtaLabel || 'CTA 1'})`}
                  error={checkUrl(sec.primaryCtaHref, false)}
                >
                  <TextInput
                    value={sec.primaryCtaHref}
                    onChange={(primaryCtaHref) => patchHero({ primaryCtaHref })}
                    placeholder="/harga-emas"
                    invalid={Boolean(checkUrl(sec.primaryCtaHref, false))}
                  />
                </Field>
                <Field
                  label={`Tautan Tombol Sekunder (${heroContent.secondaryCtaLabel || 'CTA 2'})`}
                  error={checkUrl(sec.secondaryCtaHref, false)}
                >
                  <TextInput
                    value={sec.secondaryCtaHref}
                    onChange={(secondaryCtaHref) => patchHero({ secondaryCtaHref })}
                    placeholder="/kalkulator"
                    invalid={Boolean(checkUrl(sec.secondaryCtaHref, false))}
                  />
                </Field>
              </div>
            </FieldsetGroup>

            <FieldsetGroup
              title="Kartu Harga Ringkas di Hero"
              description="Kartu harga 1 gram 24K yang muncul melayang di sudut visual Hero."
            >
              <Toggle
                checked={sec.showPriceCard}
                onChange={(showPriceCard) => patchHero({ showPriceCard })}
                label="Tampilkan Kartu Harga 24K di Hero"
              />
              <div
                className={`grid grid-cols-1 sm:grid-cols-3 gap-3 ${
                  !sec.showPriceCard ? 'opacity-65' : ''
                }`}
              >
                <Field label="Label Harga">
                  <TextInput
                    value={sec.priceCardLabel}
                    onChange={(priceCardLabel) => patchHero({ priceCardLabel })}
                    placeholder="Harga 1 gram · 24K"
                  />
                </Field>
                <Field label="Label Tautan">
                  <TextInput
                    value={sec.priceCardLinkLabel}
                    onChange={(priceCardLinkLabel) => patchHero({ priceCardLinkLabel })}
                    placeholder="Hari ini"
                  />
                </Field>
                <Field
                  label="URL Tautan Kartu"
                  error={
                    sec.showPriceCard ? checkUrl(sec.priceCardLinkHref, false) : undefined
                  }
                >
                  <TextInput
                    value={sec.priceCardLinkHref}
                    onChange={(priceCardLinkHref) => patchHero({ priceCardLinkHref })}
                    placeholder="/harga-emas"
                    invalid={Boolean(
                      sec.showPriceCard && checkUrl(sec.priceCardLinkHref, false)
                    )}
                  />
                </Field>
              </div>
            </FieldsetGroup>

            <FieldsetGroup
              title="Mini Statistik Hero"
              description="Deretan metrik ringkas di bawah tombol CTA Hero."
            >
              <ArrayItemsEditor<CmsIconStatItem>
                items={sec.miniStats}
                onChange={(miniStats) => patchHero({ miniStats })}
                itemNoun="mini statistik"
                addLabel="Tambah Mini Statistik"
                createDefaultItem={(i) => ({
                  id: `hero-stat-${i + 1}`,
                  icon: 'Sparkles',
                  value: 'Baru',
                  label: 'Keunggulan baru',
                  enabled: true,
                })}
                getRowLabel={(item) => `${item.value || '—'} · ${item.label || 'Tanpa label'}`}
                getRowSubtitle={(item) => `Ikon: ${item.icon}`}
                renderItem={(item, _idx, updateItem) => (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <IconSelect
                      value={item.icon}
                      onChange={(icon) => updateItem({ icon })}
                    />
                    <Field label="Nilai Singkat">
                      <TextInput
                        value={item.value}
                        onChange={(value) => updateItem({ value })}
                        placeholder="6+"
                      />
                    </Field>
                    <Field label="Keterangan">
                      <TextInput
                        value={item.label}
                        onChange={(label) => updateItem({ label })}
                        placeholder="Tahun pengalaman"
                      />
                    </Field>
                  </div>
                )}
              />
            </FieldsetGroup>

            <FieldsetGroup
              title="Badge Kepercayaan Hero"
              description="Lencana kecil pada area visual Hero. Mendukung token {branchCount}."
            >
              <TokenHint tokens={BRANCH_TOKENS} />
              <ArrayItemsEditor<CmsIconLabelItem>
                items={sec.badges}
                onChange={(badges) => patchHero({ badges })}
                itemNoun="badge"
                addLabel="Tambah Badge Hero"
                createDefaultItem={(i) => ({
                  id: `hero-badge-${i + 1}`,
                  icon: 'BadgeCheck',
                  label: 'Standar Resmi',
                  enabled: true,
                })}
                getRowLabel={(item) => item.label || 'Badge tanpa label'}
                getRowSubtitle={(item) => `Ikon: ${item.icon}`}
                renderItem={(item, _idx, updateItem) => (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <IconSelect
                      value={item.icon}
                      onChange={(icon) => updateItem({ icon })}
                    />
                    <Field label="Teks Badge">
                      <TextInput
                        value={item.label}
                        onChange={(label) => updateItem({ label })}
                        placeholder="{branchCount} cabang resmi"
                      />
                    </Field>
                  </div>
                )}
              />
            </FieldsetGroup>
          </div>
        );
      }

      /* 2. PRICE TICKER */
      case 'priceTicker': {
        const sec = home.priceTicker;
        const patchTicker = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, priceTicker: { ...d.home.priceTicker, ...patch } },
          }));

        return (
          <div className="space-y-4">
            <div className="rounded-xl border border-edge bg-surface-inset/60 p-3 text-xs text-fg-muted flex items-start gap-2.5">
              <Info className="w-4 h-4 text-accent-ink shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Status tampil pita ticker juga menghormati tombol{' '}
                <span className="font-semibold text-fg">
                  Tampilkan Pita Ticker Harga Berjalan
                </span>{' '}
                di tab Hero &amp; Beranda (saat ini:{' '}
                <span className="font-semibold text-fg">
                  {heroContent.showLivePriceStrip ? 'Aktif' : 'Nonaktif'}
                </span>
                ).
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Label Badge Kiri">
                <TextInput
                  value={sec.badgeLabel}
                  onChange={(badgeLabel) => patchTicker({ badgeLabel })}
                  placeholder="Harga Hari Ini"
                />
              </Field>
              <Field label="Awalan Harga Buyback">
                <TextInput
                  value={sec.buybackPrefix}
                  onChange={(buybackPrefix) => patchTicker({ buybackPrefix })}
                  placeholder="Buyback"
                />
              </Field>
            </div>
          </div>
        );
      }

      /* 3. TRUST STATS */
      case 'trustStats': {
        const sec = home.trustStats;
        return (
          <div className="space-y-3">
            <TokenHint tokens={BRANCH_TOKENS} />
            <ArrayItemsEditor<CmsTrustStatItem>
              items={sec.items}
              onChange={(items) =>
                update((d) => ({ ...d, home: { ...d.home, trustStats: { items } } }))
              }
              itemNoun="statistik"
              addLabel="Tambah Statistik Kepercayaan"
              createDefaultItem={(i) => ({
                id: `trust-stat-${i + 1}`,
                value: '100',
                suffix: '%',
                label: 'Keunggulan baru',
                description: 'Deskripsi singkat kepercayaan pelanggan.',
                enabled: true,
              })}
              getRowLabel={(item) =>
                `${item.value}${item.suffix} — ${item.label || 'Tanpa judul'}`
              }
              getRowSubtitle={(item) => item.description}
              renderItem={(item, _idx, updateItem) => (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Nilai (Angka / Teks)">
                      <TextInput
                        value={item.value}
                        onChange={(value) => updateItem({ value })}
                        placeholder="6 atau {branchCount}"
                      />
                    </Field>
                    <Field label="Akhiran (Suffix)">
                      <TextInput
                        value={item.suffix}
                        onChange={(suffix) => updateItem({ suffix })}
                        placeholder="+ atau %"
                      />
                    </Field>
                    <Field label="Label Judul">
                      <TextInput
                        value={item.label}
                        onChange={(label) => updateItem({ label })}
                        placeholder="Tahun pengalaman"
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
          </div>
        );
      }

      /* 4. PRICE PREVIEW */
      case 'pricePreview': {
        const sec = home.pricePreview;
        const patchPP = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, pricePreview: { ...d.home.pricePreview, ...patch } },
          }));

        const addKaratId = (raw: string) => {
          const idVal = raw.trim();
          if (!idVal || sec.featuredKaratIds.includes(idVal)) return;
          patchPP({ featuredKaratIds: [...sec.featuredKaratIds, idVal] });
          setNewKaratId('');
        };

        const removeKaratId = (targetId: string) => {
          patchPP({
            featuredKaratIds: sec.featuredKaratIds.filter((k) => k !== targetId),
          });
        };

        return (
          <div className="space-y-4">
            <FieldsetGroup title="Judul & Deskripsi Seksi">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={sec.eyebrow}
                    onChange={(eyebrow) => patchPP({ eyebrow })}
                  />
                </Field>
                <Field label="Aksen Judul (Opsional)">
                  <TextInput
                    value={sec.titleAccent}
                    onChange={(titleAccent) => patchPP({ titleAccent })}
                    placeholder="Kosongkan jika tidak perlu aksen"
                  />
                </Field>
              </div>
              <Field label="Judul Utama">
                <TextInput
                  value={sec.title}
                  onChange={(title) => patchPP({ title })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={sec.description}
                  onChange={(description) => patchPP({ description })}
                />
              </Field>
            </FieldsetGroup>

            <FieldsetGroup title="Poin Sorotan (Highlights)">
              <ArrayItemsEditor<CmsTextItem>
                items={sec.highlights}
                onChange={(highlights) => patchPP({ highlights })}
                itemNoun="poin sorotan"
                addLabel="Tambah Poin Sorotan"
                createDefaultItem={(i) => ({
                  id: `pp-hl-${i + 1}`,
                  text: 'Poin keunggulan harga emas',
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

            <FieldsetGroup
              title="ID Kadar Unggulan (Featured Karat IDs)"
              description="Daftar ID harga emas dari menu Kelola Harga Emas yang ditampilkan di beranda."
            >
              <div className="flex flex-wrap gap-1.5">
                {sec.featuredKaratIds.map((kid) => (
                  <span
                    key={kid}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-soft border border-accent-border text-accent-ink text-xs font-mono"
                  >
                    {kid}
                    <button
                      type="button"
                      onClick={() => removeKaratId(kid)}
                      aria-label={`Hapus ID ${kid}`}
                      className="hover:text-danger focus:outline-none"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {sec.featuredKaratIds.length === 0 && (
                  <span className="text-xs text-fg-muted italic">
                    Belum ada kadar dipilih (website akan menggunakan 4 kadar teratas).
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[160px]">
                  <TextInput
                    value={newKaratId}
                    onChange={setNewKaratId}
                    placeholder="Tambah ID kadar (mis. k24, lm-antam-2026)"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addKaratId(newKaratId);
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => addKaratId(newKaratId)}
                  className="inline-flex items-center gap-1 h-9 px-3 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-fg-muted">
                <span className="text-fg-faint">Cepat tambah:</span>
                {COMMON_KARAT_PRESETS.filter(
                  (preset) => !sec.featuredKaratIds.includes(preset)
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => addKaratId(preset)}
                    className="px-2 py-0.5 rounded-md border border-edge bg-surface hover:bg-surface-hover font-mono text-[10.5px] text-fg-secondary"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </FieldsetGroup>

            <FieldsetGroup title="Tombol CTA & Grafik">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label Tombol CTA">
                  <TextInput
                    value={sec.ctaLabel}
                    onChange={(ctaLabel) => patchPP({ ctaLabel })}
                  />
                </Field>
                <Field label="URL Tombol CTA" error={checkUrl(sec.ctaHref, false)}>
                  <TextInput
                    value={sec.ctaHref}
                    onChange={(ctaHref) => patchPP({ ctaHref })}
                    invalid={Boolean(checkUrl(sec.ctaHref, false))}
                  />
                </Field>
                <Field label="Label Grafik">
                  <TextInput
                    value={sec.chartLabel}
                    onChange={(chartLabel) => patchPP({ chartLabel })}
                  />
                </Field>
                <Field label="Catatan Kaki Grafik">
                  <TextInput
                    value={sec.chartFootnote}
                    onChange={(chartFootnote) => patchPP({ chartFootnote })}
                  />
                </Field>
              </div>
            </FieldsetGroup>
          </div>
        );
      }

      /* 5. FEATURES */
      case 'features': {
        const sec = home.features;
        const patchFeat = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, features: { ...d.home.features, ...patch } },
          }));
        const patchSpot = (patch: Partial<typeof sec.spotlight>) =>
          patchFeat({ spotlight: { ...sec.spotlight, ...patch } });

        return (
          <div className="space-y-4">
            <FieldsetGroup title="Judul & Deskripsi Seksi">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={sec.eyebrow}
                    onChange={(eyebrow) => patchFeat({ eyebrow })}
                  />
                </Field>
                <Field label="Aksen Judul (Sorotan)">
                  <TextInput
                    value={sec.titleAccent}
                    onChange={(titleAccent) => patchFeat({ titleAccent })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul seperti di website."
              >
                <TextArea
                  rows={2}
                  value={sec.title}
                  onChange={(title) => patchFeat({ title })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={sec.description}
                  onChange={(description) => patchFeat({ description })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label Tautan Samping">
                  <TextInput
                    value={sec.linkLabel}
                    onChange={(linkLabel) => patchFeat({ linkLabel })}
                  />
                </Field>
                <Field label="URL Tautan Samping" error={checkUrl(sec.linkHref, false)}>
                  <TextInput
                    value={sec.linkHref}
                    onChange={(linkHref) => patchFeat({ linkHref })}
                    invalid={Boolean(checkUrl(sec.linkHref, false))}
                  />
                </Field>
              </div>
            </FieldsetGroup>

            <FieldsetGroup
              title="Kartu Sorotan Utama (Spotlight)"
              description="Kartu besar di sisi kiri/atas grid keunggulan."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <IconSelect
                  value={sec.spotlight.icon}
                  onChange={(icon) => patchSpot({ icon })}
                />
                <Field label="Judul Sorotan">
                  <TextInput
                    value={sec.spotlight.title}
                    onChange={(title) => patchSpot({ title })}
                  />
                </Field>
              </div>
              <MediaPicker
                value={sec.spotlight.imageUrl}
                onChange={(imageUrl) => patchSpot({ imageUrl })}
                mediaPresets={mediaPresets}
                label="Gambar Latar Sorotan"
                defaultLabel="Menggunakan foto detail emas bawaan (gold-detail.jpg)"
                skipValidation={!isEnabled}
              />
              <Field label="Deskripsi Sorotan">
                <TextArea
                  rows={3}
                  value={sec.spotlight.description}
                  onChange={(description) => patchSpot({ description })}
                />
              </Field>
              <Field label="Keterangan Bawah Kartu">
                <TextInput
                  value={sec.spotlight.footerCaption}
                  onChange={(footerCaption) => patchSpot({ footerCaption })}
                />
              </Field>
              <Field label="Tag / Label Sorotan">
                <ArrayItemsEditor<CmsLabelItem>
                  items={sec.spotlight.tags}
                  onChange={(tags) => patchSpot({ tags })}
                  itemNoun="tag"
                  addLabel="Tambah Tag"
                  createDefaultItem={(i) => ({
                    id: `spot-tag-${i + 1}`,
                    label: 'Tag Baru',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.label || 'Tag kosong'}
                  renderItem={(item, _idx, updateItem) => (
                    <Field label="Label Tag">
                      <TextInput
                        value={item.label}
                        onChange={(label) => updateItem({ label })}
                      />
                    </Field>
                  )}
                />
              </Field>
            </FieldsetGroup>

            <FieldsetGroup title="Daftar Kartu Keunggulan">
              <ArrayItemsEditor<CmsIconCardItem>
                items={sec.items}
                onChange={(items) => patchFeat({ items })}
                itemNoun="fitur"
                addLabel="Tambah Kartu Keunggulan"
                createDefaultItem={(i) => ({
                  id: `feat-custom-${i + 1}`,
                  icon: 'Sparkles',
                  title: 'Keunggulan Baru',
                  description: 'Deskripsi singkat keunggulan layanan.',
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
                      <Field label="Judul Fitur">
                        <TextInput
                          value={item.title}
                          onChange={(title) => updateItem({ title })}
                        />
                      </Field>
                    </div>
                    <Field label="Deskripsi Fitur">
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
          </div>
        );
      }

      /* 6. CALCULATOR */
      case 'calculator': {
        const sec = home.calculator;
        const patchCalc = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, calculator: { ...d.home.calculator, ...patch } },
          }));

        const addWeight = () => {
          const parsed = Number.parseFloat(newWeightInput.replace(',', '.'));
          if (!Number.isFinite(parsed) || parsed <= 0) return;
          const rounded = Math.round(parsed * 100) / 100;
          if (sec.quickWeights.includes(rounded)) {
            setNewWeightInput('');
            return;
          }
          const nextWeights = [...sec.quickWeights, rounded].sort((a, b) => a - b);
          patchCalc({ quickWeights: nextWeights });
          setNewWeightInput('');
        };

        const removeWeight = (weight: number) => {
          patchCalc({
            quickWeights: sec.quickWeights.filter((w) => w !== weight),
          });
        };

        return (
          <div className="space-y-4">
            <FieldsetGroup title="Judul, Deskripsi & CTA Seksi">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={sec.eyebrow}
                    onChange={(eyebrow) => patchCalc({ eyebrow })}
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={sec.titleAccent}
                    onChange={(titleAccent) => patchCalc({ titleAccent })}
                  />
                </Field>
              </div>
              <Field
                label="Judul Utama (mendukung baris baru)"
                description="Tekan Enter untuk memecah baris judul seperti di website."
              >
                <TextArea
                  rows={2}
                  value={sec.title}
                  onChange={(title) => patchCalc({ title })}
                />
              </Field>
              <Field label="Deskripsi">
                <TextArea
                  rows={2}
                  value={sec.description}
                  onChange={(description) => patchCalc({ description })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label Tombol CTA">
                  <TextInput
                    value={sec.ctaLabel}
                    onChange={(ctaLabel) => patchCalc({ ctaLabel })}
                  />
                </Field>
                <Field label="URL Tombol CTA" error={checkUrl(sec.ctaHref, false)}>
                  <TextInput
                    value={sec.ctaHref}
                    onChange={(ctaHref) => patchCalc({ ctaHref })}
                    invalid={Boolean(checkUrl(sec.ctaHref, false))}
                  />
                </Field>
              </div>
            </FieldsetGroup>

            <FieldsetGroup title="Langkah Singkat & Lencana Kepercayaan">
              <Field label="Poin Panduan">
                <ArrayItemsEditor<CmsTextItem>
                  items={sec.points}
                  onChange={(points) => patchCalc({ points })}
                  itemNoun="poin"
                  addLabel="Tambah Poin"
                  createDefaultItem={(i) => ({
                    id: `calc-pt-${i + 1}`,
                    text: 'Langkah simulasi baru',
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
              </Field>

              <Field label="Badge Bawah Kalkulator">
                <ArrayItemsEditor<CmsIconLabelItem>
                  items={sec.badges}
                  onChange={(badges) => patchCalc({ badges })}
                  itemNoun="badge"
                  addLabel="Tambah Badge"
                  createDefaultItem={(i) => ({
                    id: `calc-badge-${i + 1}`,
                    icon: 'ShieldCheck',
                    label: 'Perhitungan transparan',
                    enabled: true,
                  })}
                  getRowLabel={(item) => item.label || 'Badge kosong'}
                  getRowSubtitle={(item) => `Ikon: ${item.icon}`}
                  renderItem={(item, _idx, updateItem) => (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <IconSelect
                        value={item.icon}
                        onChange={(icon) => updateItem({ icon })}
                      />
                      <Field label="Label Badge">
                        <TextInput
                          value={item.label}
                          onChange={(label) => updateItem({ label })}
                        />
                      </Field>
                    </div>
                  )}
                />
              </Field>
            </FieldsetGroup>

            <FieldsetGroup
              title="Pengaturan Widget Kalkulator"
              description="Label dan preset berat ini digunakan di widget kalkulator pada Beranda maupun halaman /kalkulator."
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Kicker Widget">
                  <TextInput
                    value={sec.widgetKicker}
                    onChange={(widgetKicker) => patchCalc({ widgetKicker })}
                  />
                </Field>
                <Field label="Judul Widget">
                  <TextInput
                    value={sec.widgetTitle}
                    onChange={(widgetTitle) => patchCalc({ widgetTitle })}
                  />
                </Field>
                <Field label="Badge Widget">
                  <TextInput
                    value={sec.widgetBadge}
                    onChange={(widgetBadge) => patchCalc({ widgetBadge })}
                  />
                </Field>
              </div>

              <Field
                label="Preset Berat Cepat (gram)"
                description="Tombol pilihan berat cepat pada kalkulator (diurutkan otomatis)."
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {sec.quickWeights.map((w) => (
                      <span
                        key={w}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-soft border border-accent-border text-accent-ink text-xs font-mono tabular-nums"
                      >
                        {String(w).replace('.', ',')} g
                        <button
                          type="button"
                          onClick={() => removeWeight(w)}
                          aria-label={`Hapus berat ${w} gram`}
                          className="hover:text-danger focus:outline-none"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 max-w-xs">
                    <TextInput
                      value={newWeightInput}
                      onChange={setNewWeightInput}
                      placeholder="Mis. 3 atau 15,5"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addWeight();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={addWeight}
                      className="inline-flex items-center gap-1 h-9 px-3 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah
                    </button>
                  </div>
                </div>
              </Field>

              <Toggle
                checked={sec.allowManualPrice}
                onChange={(allowManualPrice) => patchCalc({ allowManualPrice })}
                label="Izinkan Pengunjung Memasukkan Harga Manual"
                description="Menampilkan opsi ubah harga per gram secara manual di kalkulator."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label Tombol Hitung">
                  <TextInput
                    value={sec.submitLabel}
                    onChange={(submitLabel) => patchCalc({ submitLabel })}
                  />
                </Field>
                <Field label="Label Tombol WhatsApp">
                  <TextInput
                    value={sec.whatsappCtaLabel}
                    onChange={(whatsappCtaLabel) => patchCalc({ whatsappCtaLabel })}
                  />
                </Field>
                <Field label="Judul Keadaan Kosong">
                  <TextInput
                    value={sec.emptyTitle}
                    onChange={(emptyTitle) => patchCalc({ emptyTitle })}
                  />
                </Field>
                <Field label="Deskripsi Keadaan Kosong">
                  <TextInput
                    value={sec.emptyDescription}
                    onChange={(emptyDescription) => patchCalc({ emptyDescription })}
                  />
                </Field>
              </div>

              <Field label="Disclaimer Kalkulator">
                <TextArea
                  rows={2}
                  value={sec.disclaimer}
                  onChange={(disclaimer) => patchCalc({ disclaimer })}
                />
              </Field>
            </FieldsetGroup>
          </div>
        );
      }

      /* 7. ABOUT PREVIEW */
      case 'aboutPreview': {
        const sec = home.aboutPreview;
        const patchAbout = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, aboutPreview: { ...d.home.aboutPreview, ...patch } },
          }));

        return (
          <div className="space-y-4">
            <FieldsetGroup title="Visual & Kutipan Brand">
              <MediaPicker
                value={sec.imageUrl}
                onChange={(imageUrl) => patchAbout({ imageUrl })}
                mediaPresets={mediaPresets}
                label="Gambar Seksi Tentang Kami"
                defaultLabel="Menggunakan visual brand bawaan (logo-brand.webp)"
                skipValidation={!isEnabled}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Teks Alternatif Gambar (Alt Text)">
                  <TextInput
                    value={sec.imageAlt}
                    onChange={(imageAlt) => patchAbout({ imageAlt })}
                  />
                </Field>
                <Field label="Kutipan Brand">
                  <TextInput
                    value={sec.quote}
                    onChange={(quote) => patchAbout({ quote })}
                  />
                </Field>
              </div>
            </FieldsetGroup>

            <FieldsetGroup title="Teks Kisah & Tombol CTA">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Eyebrow">
                  <TextInput
                    value={sec.eyebrow}
                    onChange={(eyebrow) => patchAbout({ eyebrow })}
                  />
                </Field>
                <Field label="Aksen Judul">
                  <TextInput
                    value={sec.titleAccent}
                    onChange={(titleAccent) => patchAbout({ titleAccent })}
                  />
                </Field>
              </div>
              <Field label="Judul Utama">
                <TextInput
                  value={sec.title}
                  onChange={(title) => patchAbout({ title })}
                />
              </Field>
              <Field label="Paragraf 1">
                <TextArea
                  rows={3}
                  value={sec.paragraph1}
                  onChange={(paragraph1) => patchAbout({ paragraph1 })}
                />
              </Field>
              <Field label="Paragraf 2">
                <TextArea
                  rows={3}
                  value={sec.paragraph2}
                  onChange={(paragraph2) => patchAbout({ paragraph2 })}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Label CTA Utama">
                  <TextInput
                    value={sec.primaryCtaLabel}
                    onChange={(primaryCtaLabel) => patchAbout({ primaryCtaLabel })}
                  />
                </Field>
                <Field label="URL CTA Utama" error={checkUrl(sec.primaryCtaHref, false)}>
                  <TextInput
                    value={sec.primaryCtaHref}
                    onChange={(primaryCtaHref) => patchAbout({ primaryCtaHref })}
                    invalid={Boolean(checkUrl(sec.primaryCtaHref, false))}
                  />
                </Field>
                <Field label="Label CTA Sekunder">
                  <TextInput
                    value={sec.secondaryCtaLabel}
                    onChange={(secondaryCtaLabel) => patchAbout({ secondaryCtaLabel })}
                  />
                </Field>
                <Field label="URL CTA Sekunder" error={checkUrl(sec.secondaryCtaHref, false)}>
                  <TextInput
                    value={sec.secondaryCtaHref}
                    onChange={(secondaryCtaHref) => patchAbout({ secondaryCtaHref })}
                    invalid={Boolean(checkUrl(sec.secondaryCtaHref, false))}
                  />
                </Field>
              </div>
            </FieldsetGroup>

            <FieldsetGroup title="Nilai Utama (Values)">
              <ArrayItemsEditor<CmsIconCardItem>
                items={sec.values}
                onChange={(values) => patchAbout({ values })}
                itemNoun="nilai"
                addLabel="Tambah Nilai Utama"
                createDefaultItem={(i) => ({
                  id: `about-prev-val-${i + 1}`,
                  icon: 'ShieldCheck',
                  title: 'Nilai Baru',
                  description: 'Penjelasan singkat nilai perusahaan.',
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
                      <Field label="Judul Nilai">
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
          </div>
        );
      }

      /* 8. TESTIMONIALS */
      case 'testimonials': {
        const sec = home.testimonials;
        const patchTesti = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, testimonials: { ...d.home.testimonials, ...patch } },
          }));

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Eyebrow">
                <TextInput
                  value={sec.eyebrow}
                  onChange={(eyebrow) => patchTesti({ eyebrow })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={sec.titleAccent}
                  onChange={(titleAccent) => patchTesti({ titleAccent })}
                />
              </Field>
            </div>
            <Field
              label="Judul Utama (mendukung baris baru)"
              description="Tekan Enter untuk memecah baris judul seperti di website."
            >
              <TextArea
                rows={2}
                value={sec.title}
                onChange={(title) => patchTesti({ title })}
              />
            </Field>
            <Field label="Deskripsi">
              <TextArea
                rows={2}
                value={sec.description}
                onChange={(description) => patchTesti({ description })}
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Label Ulasan Terverifikasi">
                <TextInput
                  value={sec.verifiedLabel}
                  onChange={(verifiedLabel) => patchTesti({ verifiedLabel })}
                  placeholder="ulasan terverifikasi"
                />
              </Field>
              <Field label="Label Tautan Semua">
                <TextInput
                  value={sec.linkLabel}
                  onChange={(linkLabel) => patchTesti({ linkLabel })}
                />
              </Field>
              <Field label="URL Tautan" error={checkUrl(sec.linkHref, false)}>
                <TextInput
                  value={sec.linkHref}
                  onChange={(linkHref) => patchTesti({ linkHref })}
                  invalid={Boolean(checkUrl(sec.linkHref, false))}
                />
              </Field>
            </div>
          </div>
        );
      }

      /* 9. BRANCHES */
      case 'branches': {
        const sec = home.branches;
        const patchBranches = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, branches: { ...d.home.branches, ...patch } },
          }));

        return (
          <div className="space-y-4">
            <TokenHint tokens={BRANCH_TOKENS} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Eyebrow">
                <TextInput
                  value={sec.eyebrow}
                  onChange={(eyebrow) => patchBranches({ eyebrow })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={sec.titleAccent}
                  onChange={(titleAccent) => patchBranches({ titleAccent })}
                />
              </Field>
            </div>
            <Field label="Judul Utama">
              <TextInput
                value={sec.title}
                onChange={(title) => patchBranches({ title })}
              />
            </Field>
            <Field label="Deskripsi">
              <TextArea
                rows={2}
                value={sec.description}
                onChange={(description) => patchBranches({ description })}
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Maksimal Cabang Tampil">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={sec.maxDisplayed}
                  onChange={(e) => {
                    const n = Number.parseInt(e.target.value, 10);
                    patchBranches({
                      maxDisplayed: Number.isFinite(n) ? Math.min(20, Math.max(1, n)) : 4,
                    });
                  }}
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20 tabular-nums"
                />
              </Field>
              <Field label="Label Tautan Semua Cabang">
                <TextInput
                  value={sec.linkLabel}
                  onChange={(linkLabel) => patchBranches({ linkLabel })}
                />
              </Field>
              <Field label="URL Tautan" error={checkUrl(sec.linkHref, false)}>
                <TextInput
                  value={sec.linkHref}
                  onChange={(linkHref) => patchBranches({ linkHref })}
                  invalid={Boolean(checkUrl(sec.linkHref, false))}
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Teks Ringkasan Cabang">
                <TextInput
                  value={sec.summaryText}
                  onChange={(summaryText) => patchBranches({ summaryText })}
                  placeholder="Hadir di {branchCount} cabang · {branchNames}"
                />
              </Field>
              <Field label="Catatan Hari Libur">
                <TextInput
                  value={sec.holidayNote}
                  onChange={(holidayNote) => patchBranches({ holidayNote })}
                />
              </Field>
            </div>
          </div>
        );
      }

      /* 10. CONTACT CTA */
      case 'contactCta': {
        const sec = home.contactCta;
        const patchCta = (patch: Partial<typeof sec>) =>
          update((d) => ({
            ...d,
            home: { ...d.home, contactCta: { ...d.home.contactCta, ...patch } },
          }));

        return (
          <div className="space-y-4">
            <MediaPicker
              value={sec.imageUrl}
              onChange={(imageUrl) => patchCta({ imageUrl })}
              mediaPresets={mediaPresets}
              label="Gambar Latar Banner CTA"
              defaultLabel="Menggunakan gambar latar bawaan (gold-detail.jpg)"
              skipValidation={!isEnabled}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Eyebrow">
                <TextInput
                  value={sec.eyebrow}
                  onChange={(eyebrow) => patchCta({ eyebrow })}
                />
              </Field>
              <Field label="Aksen Judul">
                <TextInput
                  value={sec.titleAccent}
                  onChange={(titleAccent) => patchCta({ titleAccent })}
                />
              </Field>
            </div>
            <Field label="Judul Utama">
              <TextInput
                value={sec.title}
                onChange={(title) => patchCta({ title })}
              />
            </Field>
            <Field label="Deskripsi">
              <TextArea
                rows={2}
                value={sec.description}
                onChange={(description) => patchCta({ description })}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Label Tombol Utama">
                <TextInput
                  value={sec.primaryCtaLabel}
                  onChange={(primaryCtaLabel) => patchCta({ primaryCtaLabel })}
                />
              </Field>
              <Field label="URL Tombol Utama" error={checkUrl(sec.primaryCtaHref, false)}>
                <TextInput
                  value={sec.primaryCtaHref}
                  onChange={(primaryCtaHref) => patchCta({ primaryCtaHref })}
                  invalid={Boolean(checkUrl(sec.primaryCtaHref, false))}
                />
              </Field>
            </div>

            <Toggle
              checked={sec.showPhoneCta}
              onChange={(showPhoneCta) => patchCta({ showPhoneCta })}
              label="Tampilkan Tombol Telepon Langsung"
              description={`Menampilkan tombol panggil ${siteSettings.phoneDisplay || 'nomor telepon resmi'} di samping CTA utama.`}
            />

            <FieldsetGroup title="Daftar Jaminan Layanan (Assurances)">
              <ArrayItemsEditor<CmsLabelItem>
                items={sec.assurances}
                onChange={(assurances) => patchCta({ assurances })}
                itemNoun="jaminan"
                addLabel="Tambah Jaminan"
                createDefaultItem={(i) => ({
                  id: `cta-asr-${i + 1}`,
                  label: 'Jaminan Layanan',
                  enabled: true,
                })}
                getRowLabel={(item) => item.label || 'Jaminan kosong'}
                renderItem={(item, _idx, updateItem) => (
                  <Field label="Teks Jaminan">
                    <TextInput
                      value={item.label}
                      onChange={(label) => updateItem({ label })}
                    />
                  </Field>
                )}
              />
            </FieldsetGroup>
          </div>
        );
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar: summary, expand/collapse all, reset order */}
      <div className="rounded-xl border border-edge bg-surface-elevated px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-fg">
              Susunan &amp; Konten 10 Seksi Beranda
            </h2>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-accent-soft border border-accent-border text-accent-ink tabular-nums">
              {enabledCount}/{home.sections.length} tampil
            </span>
          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            Ubah urutan dengan tombol ↑ / ↓, aktifkan atau sembunyikan seksi, lalu klik judul seksi untuk menyunting seluruh isinya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={expandAll}
            className="h-8 px-2.5 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors"
          >
            Buka Semua
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="h-8 px-2.5 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors"
          >
            Tutup Semua
          </button>
          <button
            type="button"
            onClick={() => resetSection('home.sections')}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
            Reset Urutan
          </button>
        </div>
      </div>

      {/* Ordered Section Cards */}
      <div className="space-y-3">
        {home.sections.map((entry, index) => {
          const meta = HOME_SECTION_META[entry.id];
          const isOpen = openSections.has(entry.id);

          return (
            <SectionCard
              key={entry.id}
              title={meta.title}
              description={meta.description}
              icon={meta.icon}
              open={isOpen}
              onOpenChange={(nextOpen) => setSectionOpen(entry.id, nextOpen)}
              enabled={entry.enabled}
              onEnabledChange={(enabled) => toggleSectionEnabled(entry.id, enabled)}
              onReset={() => resetSection(`home.${entry.id}`)}
              badges={[
                { label: `#${index + 1}`, tone: 'accent' },
                ...getSectionBadges(entry.id),
              ]}
              headerActions={
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveSection(index, -1)}
                    aria-label={`Pindah seksi ${meta.title} ke atas`}
                    title="Pindah seksi ke atas"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-muted hover:text-fg disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === home.sections.length - 1}
                    onClick={() => moveSection(index, 1)}
                    aria-label={`Pindah seksi ${meta.title} ke bawah`}
                    title="Pindah seksi ke bawah"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-muted hover:text-fg disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              }
            >
              {renderSectionBody(entry.id, entry.enabled)}
            </SectionCard>
          );
        })}
      </div>
    </div>
  );
}
