import { useEffect, useState } from 'react';
import { Gem, Lock, Palette, RotateCcw, Sparkles, Unlock } from 'lucide-react';
import { DEFAULT_SITE_CUSTOMIZATION } from '../../../data/siteCustomization';
import type { CmsEditorProps } from '../types';
import {
  Field,
  FieldsetGroup,
  MediaPicker,
  SectionCard,
  TextInput,
  ThemeSelect,
  Toggle,
} from '../primitives';
import { getThemeOption, type ThemeMode } from '../../../hooks/useTheme';
import { publicAssetUrl } from '../../../utils/assets';

export function AppearanceEditor({
  draft,
  update,
  resetSection,
  mediaPresets,
}: CmsEditorProps) {
  const { appearance } = draft;
  const [logoPreviewBroken, setLogoPreviewBroken] = useState(false);

  const selectedTheme = getThemeOption(
    (appearance.defaultTheme as ThemeMode) || 'light'
  );

  useEffect(() => {
    setLogoPreviewBroken(false);
  }, [appearance.logoUrl]);

  const patchAppearance = (
    patch: Partial<typeof appearance>
  ) => {
    update((d) => ({
      ...d,
      appearance: {
        ...d.appearance,
        ...patch,
      },
    }));
  };

  const resolvedLogoSrc = appearance.logoUrl.trim()
    ? publicAssetUrl(appearance.logoUrl.trim())
    : publicAssetUrl('/brand/logo-only.png');

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-edge bg-surface-elevated px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-fg">
            Tampilan, Tema &amp; Identitas Brand
          </h2>
          <p className="text-xs text-fg-muted mt-0.5">
            Atur tema default pengunjung, kunci tema, logo kustom, dan wordmark website publik.
          </p>
        </div>
        <button
          type="button"
          onClick={() => resetSection('appearance')}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
          Kembalikan Default Tampilan
        </button>
      </div>

      {/* Tema Publik */}
      <SectionCard
        title="Tema & Pengaturan Warna Website"
        description="Tentukan tema warna awal yang dilihat pengunjung website publik Emaspedia."
        icon={<Palette className="w-4 h-4" />}
        defaultOpen
        onReset={() =>
          patchAppearance({
            defaultTheme: DEFAULT_SITE_CUSTOMIZATION.appearance.defaultTheme,
            allowVisitorThemeSwitch:
              DEFAULT_SITE_CUSTOMIZATION.appearance.allowVisitorThemeSwitch,
          })
        }
        badges={[
          { label: selectedTheme.label, tone: 'accent' },
          {
            label: appearance.allowVisitorThemeSwitch
              ? 'Pengunjung bisa ganti tema'
              : 'Tema terkunci',
            tone: appearance.allowVisitorThemeSwitch ? 'positive' : 'neutral',
          },
        ]}
      >
        <ThemeSelect
          value={appearance.defaultTheme}
          onChange={(nextTheme) => patchAppearance({ defaultTheme: nextTheme })}
          label="Tema Default Website Publik"
          description="Tema ini dipakai saat pengunjung pertama kali membuka website, atau sepanjang waktu jika pergantian tema pengunjung dimatikan."
        />

        <div className="pt-3 border-t border-edge-subtle">
          <Toggle
            checked={appearance.allowVisitorThemeSwitch}
            onChange={(checked) =>
              patchAppearance({ allowVisitorThemeSwitch: checked })
            }
            label="Izinkan pengunjung mengganti tema sendiri"
            description="Menampilkan tombol pemilih tema di bilah navigasi desktop & seluler. Nonaktifkan jika ingin semua pengunjung selalu melihat tema default di atas."
          />
        </div>
      </SectionCard>

      {/* Identitas Logo & Wordmark */}
      <SectionCard
        title="Logo & Wordmark Navigasi"
        description="Atur logo kustom, nama wordmark utama, dan sublabel kecil di header serta footer website."
        icon={<Sparkles className="w-4 h-4" />}
        defaultOpen
        onReset={() =>
          patchAppearance({
            logoUrl: DEFAULT_SITE_CUSTOMIZATION.appearance.logoUrl,
            logoWordmark: DEFAULT_SITE_CUSTOMIZATION.appearance.logoWordmark,
            logoSubtitle: DEFAULT_SITE_CUSTOMIZATION.appearance.logoSubtitle,
          })
        }
        badges={[
          {
            label: appearance.logoUrl.trim() ? 'Logo kustom' : 'Logo bawaan',
            tone: appearance.logoUrl.trim() ? 'accent' : 'neutral',
          },
        ]}
      >
        <MediaPicker
          value={appearance.logoUrl}
          onChange={(logoUrl) => patchAppearance({ logoUrl })}
          mediaPresets={mediaPresets}
          label="Gambar Logo (Opsional)"
          description="Kosongkan untuk tetap memakai logo asli bawaan website."
          defaultLabel="Menggunakan logo bawaan website (logo.png)"
          defaultPreviewUrl="/brand/logo-only.png"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            label="Wordmark Utama"
            description="Teks merek utama di samping logo pada header & footer."
            charCount={appearance.logoWordmark.length}
            recommendedMaxChars={24}
          >
            <TextInput
              value={appearance.logoWordmark}
              onChange={(logoWordmark) => patchAppearance({ logoWordmark })}
              placeholder="EMASPEDIA"
            />
          </Field>

          <Field
            label="Sublabel Logo"
            description="Teks keterangan singkat tepat di bawah wordmark."
            charCount={appearance.logoSubtitle.length}
            recommendedMaxChars={28}
          >
            <TextInput
              value={appearance.logoSubtitle}
              onChange={(logoSubtitle) => patchAppearance({ logoSubtitle })}
              placeholder="Logam Mulia"
            />
          </Field>
        </div>

        {/* Live Brand Preview */}
        <FieldsetGroup
          title="Pratinjau Ringkas Identitas & Tema"
          description="Gambaran tampilan logo di bilah navigasi bersama palet tema yang dipilih."
        >
          <div className="rounded-xl border border-edge bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl border border-edge bg-surface-inset flex items-center justify-center overflow-hidden shrink-0">
                {!logoPreviewBroken ? (
                  <img
                    src={resolvedLogoSrc}
                    alt={appearance.logoWordmark || 'Logo Emaspedia'}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoPreviewBroken(true)}
                    className="w-8 h-8 object-contain"
                  />
                ) : (
                  <Gem className="w-5 h-5 text-accent" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-serif font-semibold tracking-[0.14em] text-fg uppercase truncate">
                  {appearance.logoWordmark || 'EMASPEDIA'}
                </div>
                {appearance.logoSubtitle && (
                  <div className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-accent-ink truncate">
                    {appearance.logoSubtitle}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-edge bg-surface-elevated">
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  {selectedTheme.swatches.map((hex, i) => (
                    <span
                      key={`prev-sw-${i}`}
                      className="w-3 h-3 rounded-full border border-edge-strong"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <span className="text-xs font-medium text-fg">
                  {selectedTheme.label}
                </span>
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-edge bg-surface-inset text-[11px] font-medium text-fg-secondary">
                {appearance.allowVisitorThemeSwitch ? (
                  <>
                    <Unlock className="w-3 h-3 text-positive" aria-hidden="true" />
                    Pemilih tema aktif
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3 text-fg-muted" aria-hidden="true" />
                    Tema dikunci
                  </>
                )}
              </span>
            </div>
          </div>
        </FieldsetGroup>
      </SectionCard>
    </div>
  );
}
