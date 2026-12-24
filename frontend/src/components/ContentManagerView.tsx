import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import type {
  HeroContentConfig,
  MediaPreset,
  MenuClickItem,
  SiteSettings,
} from '../types/dashboard';
import {
  DEFAULT_SITE_CUSTOMIZATION,
  mergeSiteCustomization,
  type SiteCustomization,
  type SiteCustomizationKey,
} from '../data/siteCustomization';
import { publicAssetUrl } from '../utils/assets';
import { formatNumberID } from '../utils/format';
import { isUnsafeUrl, MediaPicker } from './cms/primitives';
import {
  AppearanceEditor,
  HeaderFooterEditor,
  HomeSectionsEditor,
  PagesEditor,
  SeoEditor,
  WhatsAppTemplatesEditor,
} from './cms/editors';
import type { CmsEditorProps } from './cms/types';
import { StudioSaveBar, type DirtySectionItem } from './cms/StudioSaveBar';
import { JsonBackupDialog } from './cms/JsonBackupDialog';
import { StudioPreviewPane } from './cms/StudioPreviewPane';

type StudioTabId =
  | 'banner'
  | 'menus'
  | 'site'
  | 'home'
  | 'pages'
  | 'headerFooter'
  | 'appearance'
  | 'seo'
  | 'whatsapp';

interface ContentManagerViewProps {
  heroContent: HeroContentConfig;
  siteSettings: SiteSettings;
  siteCustomization?: unknown;
  mediaPresets: MediaPreset[];
  menuClicks: MenuClickItem[];
  syncVersion?: number;
  onSaveHero: (next: HeroContentConfig) => Promise<void>;
  onSaveSite: (next: SiteSettings) => Promise<void>;
  onSaveCustomization: (next: Record<string, unknown>) => Promise<void>;
  onPatchMenu: (
    id: string,
    payload: Partial<Pick<MenuClickItem, 'label' | 'visibleOnWeb'>>
  ) => Promise<void>;
  onReorderMenus: (menuIds: string[]) => Promise<void>;
  onOpenPreview: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
}

const STUDIO_CUSTOMIZATION_TABS: readonly StudioTabId[] = [
  'home',
  'pages',
  'headerFooter',
  'appearance',
  'seo',
  'whatsapp',
];

const CUSTOMIZATION_SECTIONS: {
  key: Exclude<SiteCustomizationKey, 'schemaVersion'>;
  label: string;
  tabId: StudioTabId;
}[] = [
  { key: 'home', label: 'Seksi Beranda', tabId: 'home' },
  { key: 'pages', label: 'Halaman', tabId: 'pages' },
  { key: 'header', label: 'Header', tabId: 'headerFooter' },
  { key: 'footer', label: 'Footer', tabId: 'headerFooter' },
  { key: 'appearance', label: 'Tampilan', tabId: 'appearance' },
  { key: 'seo', label: 'SEO', tabId: 'seo' },
  { key: 'whatsapp', label: 'WhatsApp', tabId: 'whatsapp' },
];

function splitHeadline(text: string): [string, string] {
  const raw = String(text ?? '').trim();
  const nlIndex = raw.indexOf('\n');
  if (nlIndex > 0) {
    return [raw.slice(0, nlIndex).trim(), raw.slice(nlIndex + 1).trim()];
  }
  const commaIndex = raw.indexOf(',');
  if (commaIndex > 0 && commaIndex < raw.length - 1) {
    return [raw.slice(0, commaIndex + 1).trim(), raw.slice(commaIndex + 1).trim()];
  }
  return [raw, ''];
}

function cloneValue<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function resetCustomizationAtPath(
  draft: SiteCustomization,
  defaults: SiteCustomization,
  path: string
): SiteCustomization {
  const segments = path
    .split('.')
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length === 0) {
    return cloneValue(defaults);
  }

  let defaultTarget: unknown = defaults;
  for (const segment of segments) {
    if (
      defaultTarget &&
      typeof defaultTarget === 'object' &&
      segment in (defaultTarget as Record<string, unknown>)
    ) {
      defaultTarget = (defaultTarget as Record<string, unknown>)[segment];
    } else {
      return draft;
    }
  }

  const clonedDefault = cloneValue(defaultTarget);

  const setImmutable = (node: unknown, idx: number): unknown => {
    if (idx === segments.length) return clonedDefault;
    const key = segments[idx];
    const nextObj =
      node && typeof node === 'object' && !Array.isArray(node)
        ? { ...(node as Record<string, unknown>) }
        : {};
    nextObj[key] = setImmutable(nextObj[key], idx + 1);
    return nextObj;
  };

  return setImmutable(draft, 0) as SiteCustomization;
}

export function ContentManagerView({
  heroContent,
  siteSettings,
  siteCustomization,
  mediaPresets,
  menuClicks,
  syncVersion = 0,
  onSaveHero,
  onSaveSite,
  onSaveCustomization,
  onPatchMenu,
  onReorderMenus,
  onOpenPreview,
  onDirtyChange,
}: ContentManagerViewProps) {
  const savedCustomization = useMemo(
    () => mergeSiteCustomization(siteCustomization),
    [siteCustomization]
  );

  const [activeTab, setActiveTab] = useState<StudioTabId>('banner');
  const [heroDraft, setHeroDraft] = useState<HeroContentConfig>(heroContent);
  const [siteDraft, setSiteDraft] = useState<SiteSettings>(siteSettings);
  const [customDraft, setCustomDraft] = useState<SiteCustomization>(() => savedCustomization);

  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [customSaveError, setCustomSaveError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingCustom, setIsSavingCustom] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [heroPreviewImgBroken, setHeroPreviewImgBroken] = useState(false);

  const [backupDialogOpen, setBackupDialogOpen] = useState(false);
  const [backupDialogMode, setBackupDialogMode] = useState<'export' | 'import'>('export');

  const [menuLabelDrafts, setMenuLabelDrafts] = useState<Record<string, string>>({});
  const menuDebounceRefs = useRef<Record<string, number>>({});
  const toastTimerRef = useRef<number | null>(null);

  // Guard draft re-sync so background refetches never clobber unsaved edits
  const heroPropJson = useMemo(() => JSON.stringify(heroContent), [heroContent]);
  const prevHeroPropJsonRef = useRef(heroPropJson);
  const forceSyncHeroRef = useRef(false);

  useEffect(() => {
    if (heroPropJson === prevHeroPropJsonRef.current) return;
    const wasClean = JSON.stringify(heroDraft) === prevHeroPropJsonRef.current;
    prevHeroPropJsonRef.current = heroPropJson;
    if (wasClean || forceSyncHeroRef.current) {
      forceSyncHeroRef.current = false;
      setHeroDraft(heroContent);
    }
  }, [heroContent, heroPropJson, heroDraft]);

  const sitePropJson = useMemo(() => JSON.stringify(siteSettings), [siteSettings]);
  const prevSitePropJsonRef = useRef(sitePropJson);
  const forceSyncSiteRef = useRef(false);

  useEffect(() => {
    if (sitePropJson === prevSitePropJsonRef.current) return;
    const wasClean = JSON.stringify(siteDraft) === prevSitePropJsonRef.current;
    prevSitePropJsonRef.current = sitePropJson;
    if (wasClean || forceSyncSiteRef.current) {
      forceSyncSiteRef.current = false;
      setSiteDraft(siteSettings);
    }
  }, [siteSettings, sitePropJson, siteDraft]);

  const savedCustomJson = useMemo(
    () => JSON.stringify(savedCustomization),
    [savedCustomization]
  );
  const prevSavedCustomJsonRef = useRef(savedCustomJson);
  const forceSyncCustomRef = useRef(false);

  useEffect(() => {
    if (savedCustomJson === prevSavedCustomJsonRef.current) return;
    const wasClean = JSON.stringify(customDraft) === prevSavedCustomJsonRef.current;
    prevSavedCustomJsonRef.current = savedCustomJson;
    if (wasClean || forceSyncCustomRef.current) {
      forceSyncCustomRef.current = false;
      setCustomDraft(savedCustomization);
    }
  }, [savedCustomization, savedCustomJson, customDraft]);

  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    for (const m of menuClicks) {
      nextDrafts[m.id] = m.label;
    }
    setMenuLabelDrafts(nextDrafts);
  }, [menuClicks]);

  useEffect(() => {
    setHeroPreviewImgBroken(false);
  }, [heroDraft.heroImage]);

  useEffect(() => {
    const timers = menuDebounceRefs.current;
    return () => {
      for (const timer of Object.values(timers)) {
        window.clearTimeout(timer);
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Dirty tracking per top-level customization section + legacy drafts
  const dirtySections = useMemo<DirtySectionItem[]>(() => {
    return CUSTOMIZATION_SECTIONS.filter(
      ({ key }) =>
        JSON.stringify(customDraft[key]) !== JSON.stringify(savedCustomization[key])
    ).map(({ key, label, tabId }) => ({ key, label, tabId }));
  }, [customDraft, savedCustomization]);

  const dirtyTabSet = useMemo(() => {
    const set = new Set<StudioTabId>();
    for (const sec of dirtySections) {
      set.add(sec.tabId as StudioTabId);
    }
    return set;
  }, [dirtySections]);

  const isHeroDirty = useMemo(
    () => JSON.stringify(heroDraft) !== heroPropJson,
    [heroDraft, heroPropJson]
  );
  const isSiteDirty = useMemo(
    () => JSON.stringify(siteDraft) !== sitePropJson,
    [siteDraft, sitePropJson]
  );
  const isAnyDirty = dirtySections.length > 0 || isHeroDirty || isSiteDirty;

  // Propagate dirty state to App shell for route-switch guard
  useEffect(() => {
    onDirtyChange?.(isAnyDirty);
  }, [isAnyDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  // Browser beforeunload guard when any edits are unsaved
  useEffect(() => {
    if (!isAnyDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isAnyDirty]);

  const showToast = useCallback((msg: string) => {
    setSavedToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setSavedToast(null), 4000);
  }, []);

  const handleSaveHero = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      forceSyncHeroRef.current = true;
      await onSaveHero(heroDraft);
      showToast('Konten hero & pita pengumuman website Emaspedia berhasil diperbarui.');
    } catch {
      forceSyncHeroRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      forceSyncSiteRef.current = true;
      await onSaveSite(siteDraft);
      showToast('Profil brand, kontak, dan tautan sosial Emaspedia berhasil disimpan.');
    } catch {
      forceSyncSiteRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateHeroDraft = useCallback(
    (updater: (prev: HeroContentConfig) => HeroContentConfig) => {
      forceSyncHeroRef.current = false;
      setHeroDraft(updater);
    },
    []
  );

  const updateSiteDraft = useCallback(
    (updater: (prev: SiteSettings) => SiteSettings) => {
      forceSyncSiteRef.current = false;
      setSiteDraft(updater);
    },
    []
  );

  const updateCustomization = useCallback(
    (mutator: (draft: SiteCustomization) => SiteCustomization) => {
      forceSyncCustomRef.current = false;
      setCustomSaveError(null);
      setCustomDraft((prev) => mutator(prev));
    },
    []
  );

  const resetSection = useCallback(
    (path: string) => {
      forceSyncCustomRef.current = false;
      setCustomSaveError(null);
      setCustomDraft((prev) =>
        resetCustomizationAtPath(prev, DEFAULT_SITE_CUSTOMIZATION, path)
      );
      showToast('Seksi dikembalikan ke default pada draf. Klik "Simpan & Terbitkan" untuk menerapkan.');
    },
    [showToast]
  );

  const handleSaveCustomization = useCallback(async () => {
    setIsSavingCustom(true);
    setCustomSaveError(null);
    try {
      forceSyncCustomRef.current = true;
      const mergedPayload = mergeSiteCustomization(customDraft);
      await onSaveCustomization(mergedPayload as unknown as Record<string, unknown>);
      showToast('Kustomisasi Website Studio berhasil disimpan & diterbitkan.');
    } catch (err) {
      forceSyncCustomRef.current = false;
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan kustomisasi website. Periksa kembali isian Anda.';
      setCustomSaveError(msg);
    } finally {
      setIsSavingCustom(false);
    }
  }, [customDraft, onSaveCustomization, showToast]);

  const handleDiscardCustomization = useCallback(() => {
    forceSyncCustomRef.current = false;
    setCustomSaveError(null);
    setCustomDraft(savedCustomization);
    showToast('Perubahan draf kustomisasi dibatalkan.');
  }, [savedCustomization, showToast]);

  const handleResetAllCustomization = useCallback(() => {
    forceSyncCustomRef.current = false;
    setCustomSaveError(null);
    setCustomDraft(cloneValue(DEFAULT_SITE_CUSTOMIZATION));
    showToast('Seluruh draf kustomisasi direset ke default. Klik "Simpan & Terbitkan" untuk menerapkan.');
  }, [showToast]);

  const handleApplyJsonImport = useCallback(
    (nextDraft: SiteCustomization, changedLabels: string[]) => {
      forceSyncCustomRef.current = false;
      setCustomSaveError(null);
      setCustomDraft(nextDraft);
      if (changedLabels.length > 0) {
        showToast(
          `Konfigurasi JSON dimuat ke draf (${changedLabels.join(', ')}). Klik "Simpan & Terbitkan" untuk menerbitkan.`
        );
      } else {
        showToast('Konfigurasi JSON sama dengan draf saat ini.');
      }
    },
    [showToast]
  );

  const toggleMenuVisibility = (menu: MenuClickItem) => {
    void onPatchMenu(menu.id, { visibleOnWeb: !menu.visibleOnWeb });
  };

  const handleMenuLabelChange = (id: string, label: string) => {
    setMenuLabelDrafts((prev) => ({ ...prev, [id]: label }));
    if (menuDebounceRefs.current[id]) {
      window.clearTimeout(menuDebounceRefs.current[id]);
    }
    menuDebounceRefs.current[id] = window.setTimeout(() => {
      const trimmed = label.trim();
      if (trimmed) {
        void onPatchMenu(id, { label: trimmed });
      }
    }, 450);
  };

  const handleMenuLabelBlur = (id: string) => {
    if (menuDebounceRefs.current[id]) {
      window.clearTimeout(menuDebounceRefs.current[id]);
      delete menuDebounceRefs.current[id];
    }
    const draft = (menuLabelDrafts[id] ?? '').trim();
    const current = menuClicks.find((m) => m.id === id)?.label ?? '';
    if (draft && draft !== current) {
      void onPatchMenu(id, { label: draft });
    }
  };

  const moveMenu = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= menuClicks.length) return;
    const nextOrder = menuClicks.map((m) => m.id);
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(target, 0, moved);
    void onReorderMenus(nextOrder);
  };

  const [headlinePrimary, headlineAccent] = splitHeadline(heroDraft.headline);
  const isStudioTab = STUDIO_CUSTOMIZATION_TABS.includes(activeTab);

  const heroImageTrimmed = heroDraft.heroImage.trim();
  const compactHeroImageSrc =
    heroImageTrimmed && !isUnsafeUrl(heroImageTrimmed) && !heroPreviewImgBroken
      ? publicAssetUrl(heroImageTrimmed)
      : publicAssetUrl('/brand/storefront-interior.jpg');

  const editorProps: CmsEditorProps = useMemo(
    () => ({
      draft: customDraft,
      update: updateCustomization,
      resetSection,
      mediaPresets,
      siteSettings: siteDraft,
      heroContent: heroDraft,
    }),
    [customDraft, updateCustomization, resetSection, mediaPresets, siteDraft, heroDraft]
  );

  const tabs: { id: StudioTabId; label: string; isDirty: boolean }[] = [
    { id: 'banner', label: 'Hero & Beranda', isDirty: isHeroDirty },
    { id: 'menus', label: `Menu Navigasi (${menuClicks.length})`, isDirty: false },
    { id: 'site', label: 'Profil & Kontak', isDirty: isSiteDirty },
    { id: 'home', label: 'Seksi Beranda', isDirty: dirtyTabSet.has('home') },
    { id: 'pages', label: 'Halaman', isDirty: dirtyTabSet.has('pages') },
    { id: 'headerFooter', label: 'Header & Footer', isDirty: dirtyTabSet.has('headerFooter') },
    { id: 'appearance', label: 'Tampilan', isDirty: dirtyTabSet.has('appearance') },
    { id: 'seo', label: 'SEO', isDirty: dirtyTabSet.has('seo') },
    { id: 'whatsapp', label: 'WhatsApp', isDirty: dirtyTabSet.has('whatsapp') },
  ];

  const renderActiveStudioEditor = () => {
    switch (activeTab) {
      case 'home':
        return <HomeSectionsEditor {...editorProps} />;
      case 'pages':
        return <PagesEditor {...editorProps} />;
      case 'headerFooter':
        return <HeaderFooterEditor {...editorProps} />;
      case 'appearance':
        return <AppearanceEditor {...editorProps} />;
      case 'seo':
        return <SeoEditor {...editorProps} />;
      case 'whatsapp':
        return <WhatsAppTemplatesEditor {...editorProps} />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4 pb-6 border-b border-edge">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">
              Beranda, Navigasi &amp; Profil Website
            </h1>
            <p className="mt-1 text-sm text-fg-muted">
              Atur tampilan halaman depan Emaspedia, susunan 7 menu navigasi website, informasi kontak resmi, serta seluruh kustomisasi Website Studio.
            </p>
          </div>

          {isStudioTab && (
            <button
              type="button"
              aria-pressed={showLivePreview}
              onClick={() => setShowLivePreview((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg border transition-colors self-start lg:self-auto shrink-0 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                showLivePreview
                  ? 'bg-accent-soft text-accent-ink border-accent-border'
                  : 'bg-surface-input text-fg-secondary border-edge hover:bg-surface-hover'
              }`}
            >
              {showLivePreview ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              {showLivePreview ? 'Sembunyikan Pratinjau' : 'Tampilkan Pratinjau Live'}
            </button>
          )}
        </div>

        {/* Studio Tab Bar */}
        <div
          role="tablist"
          aria-label="Bagian Kelola Website"
          className="flex flex-wrap items-center gap-1 p-1 bg-surface-inset border border-edge rounded-xl"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                  isActive
                    ? 'bg-surface-elevated text-accent-ink shadow-xs border border-accent-border'
                    : 'text-fg-muted hover:text-fg border border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                {tab.isDirty && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-accent-solid shrink-0"
                    aria-label="Ada perubahan belum disimpan"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {savedToast && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-3 bg-accent-soft border border-accent-border rounded-lg text-sm text-fg"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 text-accent-ink shrink-0" />
            {savedToast}
          </span>
          <button
            type="button"
            onClick={onOpenPreview}
            className="text-xs font-medium text-accent-ink underline hover:opacity-80 shrink-0"
          >
            Lihat di Pratinjau Website
          </button>
        </div>
      )}

      {/* TAB 1: Hero & Beranda (existing workflow preserved + Hero MediaPicker) */}
      {activeTab === 'banner' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveHero(e)}
            className="xl:col-span-7 bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl overflow-hidden card-elevated"
          >
            <div className="px-6 py-4 bg-card-header border-b border-edge-subtle">
              <h2 className="text-base font-semibold text-fg">
                Pengaturan Hero &amp; Pita Informasi
              </h2>
              <p className="text-xs text-fg-muted mt-0.5">
                Perubahan teks akan langsung diterapkan pada halaman depan website Emaspedia.
              </p>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label className="text-sm font-medium text-fg">
                      Pita Pengumuman Atas
                    </label>
                    <p className="text-xs text-fg-muted">
                      Tampilkan informasi jam pembaruan harga atau pengumuman di atas navigasi website.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={heroDraft.announcementEnabled}
                    onClick={() =>
                      updateHeroDraft((h) => ({ ...h, announcementEnabled: !h.announcementEnabled }))
                    }
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      heroDraft.announcementEnabled ? 'bg-accent-solid' : 'bg-edge'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                        heroDraft.announcementEnabled
                          ? 'translate-x-4.5 bg-accent-solid-fg'
                          : 'translate-x-1 bg-fg-muted'
                      }`}
                    />
                  </button>
                </div>

                {heroDraft.announcementEnabled && (
                  <div>
                    <label className="block text-xs font-medium text-fg-secondary mb-1.5">
                      Teks Pita Pengumuman
                    </label>
                    <input
                      type="text"
                      value={heroDraft.announcementText}
                      onChange={(e) =>
                        updateHeroDraft((h) => ({ ...h, announcementText: e.target.value }))
                      }
                      className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1.5">
                    Judul Utama Hero (Headline)
                  </label>
                  <input
                    type="text"
                    required
                    value={heroDraft.headline}
                    onChange={(e) => updateHeroDraft((h) => ({ ...h, headline: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-secondary mb-1.5">
                    Deskripsi Pendukung
                  </label>
                  <textarea
                    rows={3}
                    value={heroDraft.subheadline}
                    onChange={(e) => updateHeroDraft((h) => ({ ...h, subheadline: e.target.value }))}
                    className="w-full p-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-fg-secondary mb-1.5">
                      Tombol Utama (Ke /harga-emas)
                    </label>
                    <input
                      type="text"
                      value={heroDraft.primaryCtaLabel}
                      onChange={(e) =>
                        updateHeroDraft((h) => ({ ...h, primaryCtaLabel: e.target.value }))
                      }
                      className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-fg-secondary mb-1.5">
                      Tombol Sekunder (Ke /kalkulator)
                    </label>
                    <input
                      type="text"
                      value={heroDraft.secondaryCtaLabel}
                      onChange={(e) =>
                        updateHeroDraft((h) => ({ ...h, secondaryCtaLabel: e.target.value }))
                      }
                      className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-edge-subtle">
                  <MediaPicker
                    value={heroDraft.heroImage}
                    onChange={(nextUrl) =>
                      updateHeroDraft((h) => ({ ...h, heroImage: nextUrl }))
                    }
                    mediaPresets={mediaPresets}
                    label="Gambar Latar Hero"
                    description="Pilih foto studio bawaan atau masukkan URL gambar khusus untuk latar Hero."
                    defaultLabel="Menggunakan gambar latar bawaan (storefront-interior.jpg)"
                    defaultPreviewUrl={publicAssetUrl('/brand/storefront-interior.jpg')}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 pt-3 border-t border-edge-subtle">
                  <div>
                    <label className="text-sm font-medium text-fg">
                      Tampilkan Pita Ticker Harga Berjalan di Beranda
                    </label>
                    <p className="text-xs text-fg-muted">
                      Menampilkan ringkasan harga emas per berat di bawah section Hero.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={heroDraft.showLivePriceStrip}
                    onClick={() =>
                      updateHeroDraft((h) => ({ ...h, showLivePriceStrip: !h.showLivePriceStrip }))
                    }
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      heroDraft.showLivePriceStrip ? 'bg-accent-solid' : 'bg-edge'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                        heroDraft.showLivePriceStrip
                          ? 'translate-x-4.5 bg-accent-solid-fg'
                          : 'translate-x-1 bg-fg-muted'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-edge-subtle flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setHeroDraft(heroContent)}
                  className="h-9 px-4 text-xs font-medium text-fg-muted hover:text-fg"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-4 text-xs font-semibold rounded-lg transition-all disabled:opacity-50 btn-cta"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan Hero'}
                </button>
              </div>
            </div>
          </form>

          {/* Compact Visual Preview */}
          <div className="xl:col-span-5 bg-surface border border-edge rounded-xl overflow-hidden card-elevated">
            <div className="px-6 py-4 bg-card-header border-b border-edge-subtle flex items-center justify-between">
              <span className="text-sm font-semibold text-fg">
                Pratinjau Ringkas Hero Emaspedia
              </span>
              <button
                type="button"
                onClick={onOpenPreview}
                className="text-xs font-medium text-accent-ink hover:opacity-80"
              >
                Buka Pratinjau Penuh
              </button>
            </div>

            {heroDraft.announcementEnabled && (
              <div className="bg-[#0B0B0B] text-[#F2D675] text-[10.5px] font-mono px-4 py-1.5 text-center truncate border-b border-[#D4AF37]/20">
                {heroDraft.announcementText}
              </div>
            )}

            <div className="relative bg-[#0B0B0B] text-white p-6 space-y-4 overflow-hidden">
              <img
                src={compactHeroImageSrc}
                alt="Latar depan cabang Emaspedia"
                onError={() => setHeroPreviewImgBroken(true)}
                className="absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0B0B0B] via-[#0B0B0B]/70 to-[#0B0B0B]/40"
                aria-hidden="true"
              />
              <div className="relative space-y-3">
                <p className="inline-flex items-center gap-2 font-mono text-[9.5px] tracking-[0.16em] text-[#F2D675] uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                  {siteSettings.tagline}
                </p>
                <h3 className="text-2xl font-medium leading-[1.1] tracking-[-0.03em] text-balance">
                  {headlinePrimary}
                  {headlineAccent && (
                    <span className="block mt-1 italic bg-gradient-to-r from-[#F7E7A8] via-[#F2D675] to-[#AA8428] bg-clip-text text-transparent">
                      {headlineAccent}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-white/75 leading-relaxed line-clamp-3">
                  {heroDraft.subheadline}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <span className="px-4 py-2 text-xs font-medium bg-gradient-to-r from-[#F2D675] via-[#D4AF37] to-[#AA8428] text-[#0B0B0B] rounded-full">
                    {heroDraft.primaryCtaLabel}
                  </span>
                  <span className="px-4 py-2 text-xs font-medium border border-white/20 bg-white/[0.04] text-white rounded-full">
                    {heroDraft.secondaryCtaLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Website Navigation Menus (untouched workflow) */}
      {activeTab === 'menus' && (
        <section className="bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl overflow-hidden card-elevated">
          <div className="p-6 pb-4 bg-card-header border-b border-edge-subtle">
            <h2 className="text-base font-semibold text-fg">
              Susunan Menu Navigasi Website Emaspedia
            </h2>
            <p className="text-xs text-fg-muted mt-0.5">
              Ubah label, atur urutan tampil, atau sembunyikan menu di Navbar &amp; Footer website sambil membandingkan jumlah kliknya.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-table-head text-xs font-medium text-fg-muted">
                  <th className="py-3 pl-6 pr-2 w-20">Urutan</th>
                  <th className="py-3 px-3">Label Menu di Website</th>
                  <th className="py-3 px-3">Rute Website</th>
                  <th className="py-3 px-3">Kelompok</th>
                  <th className="py-3 px-3 text-right">Klik (7 Hari)</th>
                  <th className="py-3 pl-3 pr-6 text-right">Tampilkan di Web</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle text-sm">
                {menuClicks.map((menu, idx) => (
                  <tr key={menu.id} className="hover:bg-surface-hover">
                    <td className="py-3 pl-6 pr-2">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveMenu(idx, -1)}
                          aria-label={`Naikkan urutan ${menu.label}`}
                          className="p-1 text-fg-faint hover:text-accent-ink disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === menuClicks.length - 1}
                          onClick={() => moveMenu(idx, 1)}
                          aria-label={`Turunkan urutan ${menu.label}`}
                          className="p-1 text-fg-faint hover:text-accent-ink disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="text"
                        value={menuLabelDrafts[menu.id] ?? menu.label}
                        onChange={(e) => handleMenuLabelChange(menu.id, e.target.value)}
                        onBlur={() => handleMenuLabelBlur(menu.id)}
                        aria-label={`Ubah label menu ${menu.path}`}
                        className="h-8 px-2.5 w-56 text-sm font-medium text-fg bg-surface-input border border-edge rounded-md focus:outline-none focus:border-ring-accent"
                      />
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-fg-faint">
                      {menu.path}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <span className="inline-flex px-2 py-0.5 text-[11px] font-medium rounded bg-secondary-soft text-secondary-ink border border-secondary-border">
                        {menu.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-medium text-accent-ink">
                      {formatNumberID(menu.clicks)}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={menu.visibleOnWeb}
                        aria-label={`Tampilkan menu ${menu.label}`}
                        onClick={() => toggleMenuVisibility(menu)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          menu.visibleOnWeb ? 'bg-accent-solid' : 'bg-edge'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            menu.visibleOnWeb
                              ? 'translate-x-4.5 bg-accent-solid-fg'
                              : 'translate-x-1 bg-fg-muted'
                          }`}
                        />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Site Profile, Contact & Socials (untouched workflow) */}
      {activeTab === 'site' && (
        <form
          onSubmit={(e) => void handleSaveSite(e)}
          className="bg-surface border border-edge border-t-2 border-t-card-top-accent rounded-xl overflow-hidden card-elevated"
        >
          <div className="px-6 py-4 bg-card-header border-b border-edge-subtle">
            <h2 className="text-base font-semibold text-fg">
              Profil Brand, Kontak &amp; Media Sosial Emaspedia
            </h2>
            <p className="text-xs text-fg-muted mt-0.5">
              Data ini otomatis digunakan pada Footer, Navbar, Kalkulator WhatsApp, dan halaman Kontak website.
            </p>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Nama Brand
                </label>
                <input
                  type="text"
                  required
                  value={siteDraft.brandName}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, brandName: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Tagline
                </label>
                <input
                  type="text"
                  value={siteDraft.tagline}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, tagline: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Tahun Berdiri
                </label>
                <input
                  type="text"
                  value={siteDraft.established}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, established: e.target.value }))}
                  className="w-full h-9 px-3 text-sm font-mono bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                Deskripsi Singkat Footer
              </label>
              <textarea
                rows={2}
                value={siteDraft.description}
                onChange={(e) => updateSiteDraft((s) => ({ ...s, description: e.target.value }))}
                className="w-full p-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                Alamat Cabang Utama (Seturan)
              </label>
              <input
                type="text"
                value={siteDraft.address}
                onChange={(e) => updateSiteDraft((s) => ({ ...s, address: e.target.value }))}
                className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Telepon Tampil
                </label>
                <input
                  type="text"
                  value={siteDraft.phoneDisplay}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, phoneDisplay: e.target.value }))}
                  className="w-full h-9 px-3 text-sm font-mono bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  WhatsApp Pusat (Tampil)
                </label>
                <input
                  type="text"
                  value={siteDraft.whatsappDisplay}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, whatsappDisplay: e.target.value }))}
                  className="w-full h-9 px-3 text-sm font-mono bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Email Resmi
                </label>
                <input
                  type="email"
                  required
                  value={siteDraft.email}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, email: e.target.value }))}
                  className="w-full h-9 px-3 text-sm font-mono bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Jam Operasional Utama
                </label>
                <input
                  type="text"
                  value={siteDraft.operationalHours}
                  onChange={(e) =>
                    updateSiteDraft((s) => ({ ...s, operationalHours: e.target.value }))
                  }
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Jam Operasional Akhir Pekan
                </label>
                <input
                  type="text"
                  value={siteDraft.showroomHours}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, showroomHours: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Google Maps Pusat
                </label>
                <input
                  type="url"
                  value={siteDraft.mapsUrl}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, mapsUrl: e.target.value }))}
                  className="w-full h-9 px-3 text-xs bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Instagram URL
                </label>
                <input
                  type="url"
                  value={siteDraft.instagramUrl}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, instagramUrl: e.target.value }))}
                  className="w-full h-9 px-3 text-xs bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  TikTok URL
                </label>
                <input
                  type="url"
                  value={siteDraft.tiktokUrl}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, tiktokUrl: e.target.value }))}
                  className="w-full h-9 px-3 text-xs bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-secondary mb-1">
                  Facebook URL
                </label>
                <input
                  type="url"
                  value={siteDraft.facebookUrl}
                  onChange={(e) => updateSiteDraft((s) => ({ ...s, facebookUrl: e.target.value }))}
                  className="w-full h-9 px-3 text-xs bg-surface-input border border-edge text-fg rounded-lg focus:outline-none focus:border-ring-accent"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-edge-subtle flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSiteDraft(siteSettings)}
                className="h-9 px-4 text-xs font-medium text-fg-muted hover:text-fg"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-9 px-4 text-xs font-semibold rounded-lg btn-cta disabled:opacity-50"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Profil & Kontak'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TABS 4–9: Website Studio Editors + Collapsible Split-Pane Live Preview */}
      {isStudioTab && (
        <div
          className={
            showLivePreview
              ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start'
              : 'space-y-6'
          }
        >
          <div
            className={
              showLivePreview ? 'xl:col-span-7 min-w-0 space-y-6' : 'min-w-0 space-y-6'
            }
          >
            {renderActiveStudioEditor()}
          </div>

          {showLivePreview && (
            <div className="xl:col-span-5 xl:sticky xl:top-20 min-w-0">
              <StudioPreviewPane
                customization={customDraft}
                hero={heroDraft}
                site={siteDraft}
                syncVersion={syncVersion}
                onCollapse={() => setShowLivePreview(false)}
                onOpenFullPreview={onOpenPreview}
              />
            </div>
          )}
        </div>
      )}

      {/* Inline error notice for customization save failures */}
      {customSaveError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 bg-danger-soft border border-danger-border rounded-lg text-sm text-danger"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {customSaveError}
          </span>
          <button
            type="button"
            onClick={() => setCustomSaveError(null)}
            aria-label="Tutup galat penyimpanan kustomisasi"
            className="text-danger/80 hover:text-danger transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sticky Website Studio Save Bar (visible on all Studio tabs or whenever customization is dirty) */}
      {(isStudioTab || dirtySections.length > 0) && (
        <StudioSaveBar
          dirtySections={dirtySections}
          isSaving={isSavingCustom}
          onSave={handleSaveCustomization}
          onDiscard={handleDiscardCustomization}
          onResetAll={handleResetAllCustomization}
          onOpenExport={() => {
            setBackupDialogMode('export');
            setBackupDialogOpen(true);
          }}
          onOpenImport={() => {
            setBackupDialogMode('import');
            setBackupDialogOpen(true);
          }}
          onJumpToTab={(tabId) => setActiveTab(tabId as StudioTabId)}
        />
      )}

      {/* JSON Backup Export / Import Dialog */}
      <JsonBackupDialog
        open={backupDialogOpen}
        mode={backupDialogMode}
        draft={customDraft}
        onClose={() => setBackupDialogOpen(false)}
        onModeChange={setBackupDialogMode}
        onApplyImport={handleApplyJsonImport}
      />
    </div>
  );
}
