import { Info, LayoutTemplate, PanelBottom } from 'lucide-react';
import {
  fillTemplate,
  type FooterLink,
} from '../../../data/siteCustomization';
import type { CmsEditorProps } from '../types';
import {
  ArrayItemsEditor,
  Field,
  FieldsetGroup,
  SectionCard,
  TextArea,
  TextInput,
  Toggle,
  TokenHint,
  validateSafeUrl,
} from '../primitives';

const COPYRIGHT_TOKENS = [
  { token: '{year}', label: 'Tahun saat ini' },
  { token: '{brandName}', label: 'Nama brand' },
] as const;

export function HeaderFooterEditor({
  draft,
  update,
  resetSection,
  siteSettings,
  heroContent,
}: CmsEditorProps) {
  const { header, footer } = draft;

  const patchHeader = (patch: Partial<typeof header>) => {
    update((d) => ({
      ...d,
      header: {
        ...d.header,
        ...patch,
      },
    }));
  };

  const patchFooter = (patch: Partial<typeof footer>) => {
    update((d) => ({
      ...d,
      footer: {
        ...d.footer,
        ...patch,
      },
    }));
  };

  const renderedCopyright = fillTemplate(footer.copyrightText, {
    year: String(new Date().getFullYear()),
    brandName: siteSettings.brandName || 'Emaspedia',
  });

  const activeFooterLinks =
    footer.navLinks.filter((l) => l.enabled !== false).length +
    footer.secondaryLinks.filter((l) => l.enabled !== false).length;

  return (
    <div className="space-y-4">
      {/* Header & Navigasi Atas */}
      <SectionCard
        title="Header & Navigasi Atas"
        description="Atur tautan pita pengumuman, visibilitas nomor telepon, dan tombol ajakan (CTA) pada bilah navigasi."
        icon={<LayoutTemplate className="w-4 h-4" />}
        defaultOpen
        onReset={() => resetSection('header')}
        badges={[
          {
            label: header.ctaVisible ? `CTA: ${header.ctaLabel || 'Aktif'}` : 'CTA disembunyikan',
            tone: header.ctaVisible ? 'accent' : 'neutral',
          },
          {
            label: header.showPhone ? 'WhatsApp tampil' : 'WhatsApp disembunyikan',
            tone: header.showPhone ? 'positive' : 'neutral',
          },
        ]}
      >
        {/* Reference to Hero tab for announcement toggle/text */}
        <div className="rounded-xl border border-accent-border bg-accent-soft/60 p-3.5 flex items-start gap-3">
          <Info className="w-4 h-4 text-accent-ink shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0 space-y-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-fg">
                Pita Pengumuman Atas
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] font-medium rounded-full border ${
                  heroContent.announcementEnabled
                    ? 'bg-positive-soft text-positive border-positive-border'
                    : 'bg-surface-inset text-fg-muted border-edge'
                }`}
              >
                {heroContent.announcementEnabled ? 'Aktif di tab Hero' : 'Nonaktif di tab Hero'}
              </span>
            </div>
            <p className="text-fg-secondary leading-relaxed">
              Tombol aktif/nonaktif dan teks pita pengumuman tetap dikelola di tab{' '}
              <span className="font-semibold text-fg">Hero &amp; Beranda</span>.
              {heroContent.announcementText ? (
                <>
                  {' '}Teks saat ini:{' '}
                  <span className="italic text-fg">"{heroContent.announcementText}"</span>.
                </>
              ) : null}{' '}
              Di bawah ini Anda dapat menambahkan tautan opsional di samping teks pengumuman.
            </p>
          </div>
        </div>

        <FieldsetGroup
          title="Tautan Opsional Pita Pengumuman"
          description="Tampil di sebelah teks pita pengumuman bila keduanya diisi dan pita pengumuman aktif."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Label Tautan Pengumuman"
              description="Kosongkan jika pita pengumuman hanya menampilkan teks."
            >
              <TextInput
                value={header.announcementLinkLabel}
                onChange={(announcementLinkLabel) =>
                  patchHeader({ announcementLinkLabel })
                }
                placeholder="Lihat Harga Hari Ini →"
              />
            </Field>
            <Field
              label="URL Tujuan Pengumuman"
              error={
                heroContent.announcementEnabled && header.announcementLinkHref.trim()
                  ? validateSafeUrl(header.announcementLinkHref)
                  : undefined
              }
            >
              <TextInput
                value={header.announcementLinkHref}
                onChange={(announcementLinkHref) =>
                  patchHeader({ announcementLinkHref })
                }
                placeholder="/harga-emas atau https://..."
                invalid={Boolean(
                  heroContent.announcementEnabled &&
                    header.announcementLinkHref.trim() &&
                    validateSafeUrl(header.announcementLinkHref)
                )}
              />
            </Field>
          </div>
        </FieldsetGroup>

        <FieldsetGroup
          title="Aksi Bilah Navigasi Desktop"
          description="Kontrol nomor telepon dan tombol utama di sisi kanan navbar desktop."
        >
          <Toggle
            checked={header.showPhone}
            onChange={(showPhone) => patchHeader({ showPhone })}
            label="Tampilkan Kontak WhatsApp di Header"
            description={`Menampilkan WhatsApp cabang utama (${siteSettings.whatsappDisplay || '0895-2917-7177'}) di sebelah tombol CTA pada layar lebar.`}
          />

          <div className="pt-3 border-t border-edge-subtle space-y-3.5">
            <Toggle
              checked={header.ctaVisible}
              onChange={(ctaVisible) => patchHeader({ ctaVisible })}
              label="Tampilkan Tombol CTA Utama Desktop"
              description="Tombol ajakan di ujung kanan bilah navigasi."
            />

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-4 transition-opacity ${
                !header.ctaVisible ? 'opacity-65' : ''
              }`}
            >
              <Field
                label="Label Tombol CTA Desktop"
                error={
                  header.ctaVisible && !header.ctaLabel.trim()
                    ? 'Label tombol CTA disarankan tidak kosong saat ditampilkan.'
                    : undefined
                }
              >
                <TextInput
                  value={header.ctaLabel}
                  onChange={(ctaLabel) => patchHeader({ ctaLabel })}
                  placeholder="Konsultasi"
                />
              </Field>
              <Field
                label="Tautan Tombol CTA Desktop"
                error={
                  header.ctaVisible
                    ? validateSafeUrl(header.ctaHref, { allowEmpty: false, label: 'Tautan CTA' })
                    : undefined
                }
              >
                <TextInput
                  value={header.ctaHref}
                  onChange={(ctaHref) => patchHeader({ ctaHref })}
                  placeholder="/kontak"
                  invalid={Boolean(
                    header.ctaVisible &&
                      validateSafeUrl(header.ctaHref, { allowEmpty: false })
                  )}
                />
              </Field>
            </div>
          </div>
        </FieldsetGroup>

        <FieldsetGroup
          title="Tombol CTA Menu Seluler"
          description="Tombol utama di bagian bawah laci navigasi pada layar ponsel."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Label Tombol CTA Seluler">
              <TextInput
                value={header.mobileCtaLabel}
                onChange={(mobileCtaLabel) => patchHeader({ mobileCtaLabel })}
                placeholder="Hubungi Emaspedia"
              />
            </Field>
            <Field
              label="Tautan Tombol CTA Seluler"
              error={validateSafeUrl(header.mobileCtaHref, { allowEmpty: true })}
            >
              <TextInput
                value={header.mobileCtaHref}
                onChange={(mobileCtaHref) => patchHeader({ mobileCtaHref })}
                placeholder="/kontak"
                invalid={Boolean(
                  validateSafeUrl(header.mobileCtaHref, { allowEmpty: true })
                )}
              />
            </Field>
          </div>
        </FieldsetGroup>
      </SectionCard>

      {/* Footer Website */}
      <SectionCard
        title="Footer Website"
        description="Judul kolom footer, daftar tautan layanan, watermark besar, hak cipta, dan catatan bawah."
        icon={<PanelBottom className="w-4 h-4" />}
        defaultOpen
        onReset={() => resetSection('footer')}
        badges={[
          { label: `${activeFooterLinks} tautan aktif`, tone: 'accent' },
          {
            label: footer.showWatermark ? 'Watermark aktif' : 'Watermark nonaktif',
            tone: footer.showWatermark ? 'positive' : 'neutral',
          },
        ]}
      >
        <FieldsetGroup
          title="Deskripsi & Judul Kolom Footer"
          description="Paragraf singkat di bawah logo serta label tajuk kolom tautan dan informasi kontak."
        >
          <Field label="Deskripsi Brand di Footer">
            <TextArea
              rows={3}
              value={footer.description}
              onChange={(description) => patchFooter({ description })}
              placeholder="Emaspedia rekomendasi dari tahun 2020..."
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Judul Kolom Layanan / Navigasi">
              <TextInput
                value={footer.navTitle}
                onChange={(navTitle) => patchFooter({ navTitle })}
                placeholder="Layanan Kami"
              />
            </Field>
            <Field label="Judul Kolom Kontak">
              <TextInput
                value={footer.contactTitle}
                onChange={(contactTitle) => patchFooter({ contactTitle })}
                placeholder="Hubungi Kami"
              />
            </Field>
          </div>
        </FieldsetGroup>

        <FieldsetGroup
          title="Tautan Kolom Kiri (Navigasi Utama Footer)"
          description="Tautan cepat di kolom pertama di bawah judul Layanan Kami."
        >
          <ArrayItemsEditor<FooterLink>
            items={footer.navLinks}
            onChange={(navLinks) => patchFooter({ navLinks })}
            itemNoun="tautan navigasi"
            addLabel="Tambah Tautan Kiri"
            emptyMessage="Belum ada tautan pada kolom kiri footer."
            createDefaultItem={(index) => ({
              id: `fnav-custom-${index + 1}`,
              label: 'Tautan Baru',
              href: '/',
              enabled: true,
            })}
            getRowLabel={(item) => item.label || 'Tautan tanpa label'}
            getRowSubtitle={(item) => item.href || 'Belum ada URL'}
            renderItem={(item, _idx, updateItem) => {
              const isEnabled = item.enabled !== false;
              const hrefErr = isEnabled
                ? validateSafeUrl(item.href, { allowEmpty: false, label: 'URL tautan' })
                : undefined;
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field
                    label="Label Tautan"
                    error={
                      isEnabled && !item.label.trim()
                        ? 'Label tautan tidak boleh kosong.'
                        : undefined
                    }
                  >
                    <TextInput
                      value={item.label}
                      onChange={(label) => updateItem({ label })}
                      placeholder="Beranda Utama"
                    />
                  </Field>
                  <Field label="URL Tujuan" error={hrefErr}>
                    <TextInput
                      value={item.href}
                      onChange={(href) => updateItem({ href })}
                      placeholder="/harga-emas atau https://..."
                      invalid={Boolean(hrefErr)}
                    />
                  </Field>
                </div>
              );
            }}
          />
        </FieldsetGroup>

        <FieldsetGroup
          title="Tautan Kolom Kanan (Tautan Sekunder Footer)"
          description="Tautan tambahan di kolom kedua footer (mis. Lokasi Cabang, Kontak, Tentang, FAQ)."
        >
          <ArrayItemsEditor<FooterLink>
            items={footer.secondaryLinks}
            onChange={(secondaryLinks) => patchFooter({ secondaryLinks })}
            itemNoun="tautan sekunder"
            addLabel="Tambah Tautan Kanan"
            emptyMessage="Belum ada tautan pada kolom kanan footer."
            createDefaultItem={(index) => ({
              id: `fsec-custom-${index + 1}`,
              label: 'Tautan Baru',
              href: '/kontak',
              enabled: true,
            })}
            getRowLabel={(item) => item.label || 'Tautan tanpa label'}
            getRowSubtitle={(item) => item.href || 'Belum ada URL'}
            renderItem={(item, _idx, updateItem) => {
              const isEnabled = item.enabled !== false;
              const hrefErr = isEnabled
                ? validateSafeUrl(item.href, { allowEmpty: false, label: 'URL tautan' })
                : undefined;
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field
                    label="Label Tautan"
                    error={
                      isEnabled && !item.label.trim()
                        ? 'Label tautan tidak boleh kosong.'
                        : undefined
                    }
                  >
                    <TextInput
                      value={item.label}
                      onChange={(label) => updateItem({ label })}
                      placeholder="Tanya Jawab Customer"
                    />
                  </Field>
                  <Field label="URL Tujuan" error={hrefErr}>
                    <TextInput
                      value={item.href}
                      onChange={(href) => updateItem({ href })}
                      placeholder="/#faq atau /kontak"
                      invalid={Boolean(hrefErr)}
                    />
                  </Field>
                </div>
              );
            }}
          />
        </FieldsetGroup>

        <FieldsetGroup
          title="Watermark, Hak Cipta & Catatan Bawah"
          description="Elemen penutup di bagian paling bawah website publik."
        >
          <Toggle
            checked={footer.showWatermark}
            onChange={(showWatermark) => patchFooter({ showWatermark })}
            label="Tampilkan Watermark Tipografi Besar"
            description="Menampilkan nama merek berukuran besar di latar belakang bagian bawah footer."
          />

          <div className={!footer.showWatermark ? 'opacity-65' : ''}>
            <Field
              label="Teks Watermark"
              description="Disarankan singkat dan huruf kapital, misalnya EMASPEDIA."
            >
              <TextInput
                value={footer.watermarkText}
                onChange={(watermarkText) => patchFooter({ watermarkText })}
                placeholder="EMASPEDIA"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-edge-subtle">
            <Field
              label="Teks Hak Cipta (Copyright)"
              description={`Hasil tampil: ${renderedCopyright}`}
            >
              <TextInput
                value={footer.copyrightText}
                onChange={(copyrightText) => patchFooter({ copyrightText })}
                placeholder="© {year} Emaspedia. Seluruh hak cipta dilindungi."
              />
              <div className="pt-1.5">
                <TokenHint
                  tokens={COPYRIGHT_TOKENS}
                  onInsert={(token) =>
                    patchFooter({
                      copyrightText: `${footer.copyrightText}${footer.copyrightText.endsWith(' ') || !footer.copyrightText ? '' : ' '}${token}`,
                    })
                  }
                />
              </div>
            </Field>

            <Field
              label="Catatan Kanan Bawah (Opsional)"
              description="Disimpan untuk kompatibilitas konfigurasi; footer terbaru hanya menampilkan hak cipta."
            >
              <TextInput
                value={footer.bottomNote}
                onChange={(bottomNote) => patchFooter({ bottomNote })}
                placeholder="Kosongkan untuk tampilan standar"
              />
            </Field>
          </div>
        </FieldsetGroup>
      </SectionCard>
    </div>
  );
}
