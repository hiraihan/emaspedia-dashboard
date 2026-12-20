import { useEffect, useState } from 'react';
import { Globe, Image as ImageIcon, RotateCcw, Search, Share2 } from 'lucide-react';
import {
  DEFAULT_SITE_CUSTOMIZATION,
  SITE_ROUTES,
  type SiteRoute,
} from '../../../data/siteCustomization';
import type { CmsEditorProps } from '../types';
import {
  Field,
  FieldsetGroup,
  MediaPicker,
  SectionCard,
  TextArea,
  TextInput,
} from '../primitives';
import { publicAssetUrl } from '../../../utils/assets';

const ROUTE_META: Record<SiteRoute, { label: string; slugPreview: string }> = {
  '/': { label: 'Beranda', slugPreview: '' },
  '/harga-emas': { label: 'Harga Emas', slugPreview: ' › harga-emas' },
  '/kalkulator': { label: 'Kalkulator Emas', slugPreview: ' › kalkulator' },
  '/testimoni': { label: 'Testimoni', slugPreview: ' › testimoni' },
  '/lokasi-cabang': { label: 'Lokasi Cabang', slugPreview: ' › lokasi-cabang' },
  '/tentang': { label: 'Tentang Kami', slugPreview: ' › tentang' },
  '/kontak': { label: 'Kontak', slugPreview: ' › kontak' },
  '*': { label: 'Halaman 404 (Tidak Ditemukan)', slugPreview: ' › halaman-tidak-ditemukan' },
};

export function SeoEditor({
  draft,
  update,
  resetSection,
  mediaPresets,
  siteSettings,
}: CmsEditorProps) {
  const { seo } = draft;
  const [previewRoute, setPreviewRoute] = useState<SiteRoute>('/');
  const [ogImgBroken, setOgImgBroken] = useState(false);

  useEffect(() => {
    setOgImgBroken(false);
  }, [seo.ogImage]);

  const patchSeo = (patch: Partial<typeof seo>) => {
    update((d) => ({
      ...d,
      seo: {
        ...d.seo,
        ...patch,
      },
    }));
  };

  const patchRouteTitle = (route: SiteRoute, title: string) => {
    update((d) => ({
      ...d,
      seo: {
        ...d.seo,
        routeTitles: {
          ...d.seo.routeTitles,
          [route]: title,
        },
      },
    }));
  };

  const activeRouteTitle =
    seo.routeTitles[previewRoute] || seo.ogTitle || siteSettings.brandName || 'Emaspedia';
  const activeMetaDesc =
    seo.metaDescription ||
    siteSettings.description ||
    'Buyback emas & logam mulia terpercaya.';
  const activeOgTitle = seo.ogTitle || seo.routeTitles['/'] || 'Emaspedia';
  const activeOgDesc = seo.ogDescription || activeMetaDesc;
  const trimmedOgImage = seo.ogImage.trim();

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-edge bg-surface-elevated px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-fg">
            SEO, Open Graph &amp; Judul Halaman
          </h2>
          <p className="text-xs text-fg-muted mt-0.5">
            Optimalkan meta deskripsi, kartu bagikan WhatsApp/media sosial, serta judul tab browser untuk setiap rute.
          </p>
        </div>
        <button
          type="button"
          onClick={() => resetSection('seo')}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
          Kembalikan Default SEO
        </button>
      </div>

      {/* Live Previews (Google SERP + WhatsApp / Social Share Card) */}
      <SectionCard
        title="Pratinjau Pencarian Google & Kartu Bagikan"
        description="Lihat bagaimana tautan Emaspedia tampil di hasil pencarian Google dan saat dibagikan ke WhatsApp atau media sosial."
        icon={<Globe className="w-4 h-4" />}
        defaultOpen
        badges={[
          { label: `Rute: ${ROUTE_META[previewRoute].label}`, tone: 'accent' },
        ]}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {SITE_ROUTES.filter((r) => r !== '*').map((route) => {
            const active = previewRoute === route;
            return (
              <button
                key={route}
                type="button"
                aria-pressed={active}
                onClick={() => setPreviewRoute(route)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                  active
                    ? 'bg-accent-soft border-accent-border text-accent-ink'
                    : 'bg-surface border-edge text-fg-muted hover:text-fg hover:bg-surface-hover'
                }`}
              >
                {ROUTE_META[route].label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Google SERP Preview */}
          <div className="rounded-xl border border-edge bg-surface-elevated p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-edge-subtle">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-fg-secondary">
                <Search className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />
                Pratinjau Google SERP
              </span>
              <span className="text-[10.5px] font-mono text-fg-faint tabular-nums">
                Judul {activeRouteTitle.length}/60 · Desk {activeMetaDesc.length}/160
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-full bg-accent-soft border border-accent-border text-accent-ink text-[10px] font-bold flex items-center justify-center shrink-0"
                >
                  {(siteSettings.brandName || 'E').slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-medium text-fg truncate">
                    {siteSettings.brandName || 'Emaspedia'}
                  </div>
                  <div className="text-[11px] text-fg-muted truncate font-mono">
                    https://emaspedia.id{ROUTE_META[previewRoute].slugPreview}
                  </div>
                </div>
              </div>

              <div className="text-[15px] font-semibold text-accent-ink leading-snug line-clamp-2 pt-0.5">
                {activeRouteTitle}
              </div>

              <p className="text-xs text-fg-muted leading-relaxed line-clamp-3">
                {activeMetaDesc}
              </p>
            </div>
          </div>

          {/* WhatsApp / Open Graph Share Preview */}
          <div className="rounded-xl border border-edge bg-surface-elevated p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-edge-subtle">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-fg-secondary">
                <Share2 className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />
                Pratinjau Bagikan WhatsApp / Sosial
              </span>
              <span className="text-[10.5px] font-mono text-fg-faint">Open Graph</span>
            </div>

            <div className="rounded-lg border border-edge overflow-hidden bg-surface">
              <div className="h-28 w-full bg-surface-inset border-b border-edge-subtle flex items-center justify-center overflow-hidden">
                {trimmedOgImage && !ogImgBroken ? (
                  <img
                    src={publicAssetUrl(trimmedOgImage)}
                    alt={activeOgTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setOgImgBroken(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 text-fg-faint px-4 text-center">
                    <ImageIcon className="w-5 h-5" aria-hidden="true" />
                    <span className="text-[11px]">
                      {trimmedOgImage
                        ? 'Gambar OG gagal dimuat'
                        : 'Menggunakan gambar OG bawaan website'}
                    </span>
                  </div>
                )}
              </div>
              <div className="p-3 space-y-1">
                <div className="text-[10.5px] font-mono uppercase tracking-wider text-fg-faint">
                  emaspedia.id
                </div>
                <div className="text-xs font-semibold text-fg line-clamp-1">
                  {activeOgTitle}
                </div>
                <p className="text-[11.5px] text-fg-muted leading-snug line-clamp-2">
                  {activeOgDesc}
                </p>
              </div>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Meta Description, Open Graph & Keywords */}
      <SectionCard
        title="Meta Deskripsi, Open Graph & Kata Kunci"
        description="Metadata global yang dibaca mesin pencari dan kartu pratinjau media sosial."
        icon={<Search className="w-4 h-4" />}
        defaultOpen
        onReset={() =>
          patchSeo({
            metaDescription: DEFAULT_SITE_CUSTOMIZATION.seo.metaDescription,
            ogTitle: DEFAULT_SITE_CUSTOMIZATION.seo.ogTitle,
            ogDescription: DEFAULT_SITE_CUSTOMIZATION.seo.ogDescription,
            ogImage: DEFAULT_SITE_CUSTOMIZATION.seo.ogImage,
            keywords: DEFAULT_SITE_CUSTOMIZATION.seo.keywords,
          })
        }
        badges={[
          {
            label: `${seo.metaDescription.length}/160 kar`,
            tone: seo.metaDescription.length > 160 ? 'danger' : 'positive',
          },
        ]}
      >
        <Field
          label="Meta Description"
          description="Ringkasan website di hasil pencarian Google. Idealnya maksimal 160 karakter."
          charCount={seo.metaDescription.length}
          recommendedMaxChars={160}
        >
          <TextArea
            rows={3}
            value={seo.metaDescription}
            onChange={(metaDescription) => patchSeo({ metaDescription })}
            placeholder="Emaspedia — buyback emas & logam mulia..."
          />
        </Field>

        <FieldsetGroup
          title="Open Graph (WhatsApp, Facebook, X)"
          description="Judul, deskripsi, dan gambar pratinjau saat tautan dibagikan."
        >
          <Field
            label="OG Title"
            description="Judul utama pada kartu bagikan. Idealnya maksimal 60 karakter."
            charCount={seo.ogTitle.length}
            recommendedMaxChars={60}
          >
            <TextInput
              value={seo.ogTitle}
              onChange={(ogTitle) => patchSeo({ ogTitle })}
              placeholder="Emaspedia — Buyback Emas & Logam Mulia Terpercaya"
            />
          </Field>

          <Field
            label="OG Description"
            description="Deskripsi singkat di bawah OG Title. Idealnya maksimal 160 karakter."
            charCount={seo.ogDescription.length}
            recommendedMaxChars={160}
          >
            <TextArea
              rows={2}
              value={seo.ogDescription}
              onChange={(ogDescription) => patchSeo({ ogDescription })}
              placeholder="Buyback emas & logam mulia, uji kadar XRF..."
            />
          </Field>

          <MediaPicker
            value={seo.ogImage}
            onChange={(ogImage) => patchSeo({ ogImage })}
            mediaPresets={mediaPresets}
            label="OG Image (1200×630 disarankan)"
            description="Kosongkan untuk mempertahankan tag og:image bawaan index.html."
            defaultLabel="Menggunakan gambar OG bawaan website"
          />
        </FieldsetGroup>

        <Field
          label="Kata Kunci (Keywords)"
          description="Opsional. Pisahkan dengan koma, misal: buyback emas, logam mulia, harga emas jogja, uji kadar XRF."
        >
          <TextInput
            value={seo.keywords}
            onChange={(keywords) => patchSeo({ keywords })}
            placeholder="buyback emas, logam mulia, harga emas hari ini"
          />
        </Field>
      </SectionCard>

      {/* Per-Route Titles */}
      <SectionCard
        title="Judul Tab Browser per Halaman (Route Titles)"
        description="Tentukan tag <title> unik untuk setiap rute website. Disarankan 50–60 karakter."
        icon={<Globe className="w-4 h-4" />}
        defaultOpen
        onReset={() => resetSection('seo.routeTitles')}
        badges={[{ label: `${SITE_ROUTES.length} rute`, tone: 'neutral' }]}
      >
        <div className="space-y-3.5">
          {SITE_ROUTES.map((route) => {
            const titleVal = seo.routeTitles[route] ?? '';
            const meta = ROUTE_META[route];
            const isPreviewed = previewRoute === route;
            return (
              <Field
                key={route}
                label={meta.label}
                charCount={titleVal.length}
                recommendedMaxChars={60}
                action={
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-surface-inset border border-edge text-fg-faint">
                      {route}
                    </span>
                    {route !== '*' && (
                      <button
                        type="button"
                        onClick={() => setPreviewRoute(route)}
                        className={`text-[10.5px] font-medium px-2 py-0.5 rounded-md border transition-colors ${
                          isPreviewed
                            ? 'bg-accent-soft border-accent-border text-accent-ink'
                            : 'bg-surface border-edge text-fg-muted hover:text-fg'
                        }`}
                      >
                        {isPreviewed ? 'Dipratinjau' : 'Pratinjau'}
                      </button>
                    )}
                  </div>
                }
              >
                <TextInput
                  value={titleVal}
                  onChange={(nextTitle) => patchRouteTitle(route, nextTitle)}
                  placeholder={`${meta.label} — Emaspedia`}
                />
              </Field>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
