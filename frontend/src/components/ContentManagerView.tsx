import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import type {
  HeroContentConfig,
  MenuClickItem,
  SiteSettings,
} from '../types/dashboard';
import { publicAssetUrl } from '../utils/assets';
import { formatNumberID } from '../utils/format';

interface ContentManagerViewProps {
  heroContent: HeroContentConfig;
  siteSettings: SiteSettings;
  menuClicks: MenuClickItem[];
  onSaveHero: (next: HeroContentConfig) => Promise<void>;
  onSaveSite: (next: SiteSettings) => Promise<void>;
  onPatchMenu: (
    id: string,
    payload: Partial<Pick<MenuClickItem, 'label' | 'visibleOnWeb'>>
  ) => Promise<void>;
  onReorderMenus: (menuIds: string[]) => Promise<void>;
  onOpenPreview: () => void;
}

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

export function ContentManagerView({
  heroContent,
  siteSettings,
  menuClicks,
  onSaveHero,
  onSaveSite,
  onPatchMenu,
  onReorderMenus,
  onOpenPreview,
}: ContentManagerViewProps) {
  const [activeTab, setActiveTab] = useState<'banner' | 'menus' | 'site'>('banner');
  const [heroDraft, setHeroDraft] = useState<HeroContentConfig>(heroContent);
  const [siteDraft, setSiteDraft] = useState<SiteSettings>(siteSettings);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [menuLabelDrafts, setMenuLabelDrafts] = useState<Record<string, string>>({});
  const menuDebounceRefs = useRef<Record<string, number>>({});

  useEffect(() => {
    setHeroDraft(heroContent);
  }, [heroContent]);

  useEffect(() => {
    setSiteDraft(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    for (const m of menuClicks) {
      nextDrafts[m.id] = m.label;
    }
    setMenuLabelDrafts(nextDrafts);
  }, [menuClicks]);

  useEffect(() => {
    const timers = menuDebounceRefs.current;
    const [headlinePrimary, headlineAccent] = splitHeadline(heroDraft.headline);

  return () => {
      for (const timer of Object.values(timers)) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 3500);
  };

  const handleSaveHero = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSaveHero(heroDraft);
      showToast('Konten hero & pita pengumuman website Emaspedia berhasil diperbarui.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSaveSite(siteDraft);
      showToast('Profil brand, kontak, dan tautan sosial Emaspedia berhasil disimpan.');
    } finally {
      setIsSubmitting(false);
    }
  };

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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-[#2A241B]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-[#F6F2EA]">
            Beranda, Navigasi &amp; Profil Website
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#A89F91]">
            Atur tampilan halaman depan Emaspedia, susunan 7 menu navigasi website, serta informasi kontak dan media sosial resmi.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center p-1 bg-zinc-100 dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#2E271D] rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('banner')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'banner'
                  ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                  : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
              }`}
            >
              Hero &amp; Beranda
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('menus')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'menus'
                  ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                  : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
              }`}
            >
              Menu Navigasi ({menuClicks.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('site')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'site'
                  ? 'bg-white dark:bg-[#2A2318] text-zinc-900 dark:text-[#E5C478] shadow-xs dark:border dark:border-[#D4AF6A]/25'
                  : 'text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]'
              }`}
            >
              Profil &amp; Kontak
            </button>
          </div>
        </div>
      </div>

      {savedToast && (
        <div
          role="status"
          className="flex items-center justify-between px-4 py-3 bg-[#FBF8F1] dark:bg-[#211C13] border border-[#E6D2A8] dark:border-[#D4AF6A]/35 rounded-lg text-sm text-zinc-900 dark:text-[#F6F2EA]"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Check className="w-4 h-4 text-[#966A1E] dark:text-[#E5C478]" />
            {savedToast}
          </span>
          <button
            type="button"
            onClick={onOpenPreview}
            className="text-xs font-medium text-[#966A1E] dark:text-[#E5C478] underline hover:text-[#785315] dark:hover:text-[#F2D590]"
          >
            Lihat di Pratinjau Website
          </button>
        </div>
      )}

      {/* TAB 1: Hero & Beranda */}
      {activeTab === 'banner' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveHero(e)}
            className="xl:col-span-7 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl p-6 space-y-5"
          >
            <div className="pb-4 border-b border-zinc-100 dark:border-[#241F17]">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                Pengaturan Hero &amp; Pita Informasi
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#A89F91] mt-0.5">
                Perubahan teks akan langsung diterapkan pada halaman depan website Emaspedia.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <label className="text-sm font-medium text-zinc-900 dark:text-[#F6F2EA]">
                    Pita Pengumuman Atas
                  </label>
                  <p className="text-xs text-zinc-500 dark:text-[#A89F91]">
                    Tampilkan informasi jam pembaruan harga atau pengumuman di atas navigasi website.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={heroDraft.announcementEnabled}
                  onClick={() =>
                    setHeroDraft((h) => ({ ...h, announcementEnabled: !h.announcementEnabled }))
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    heroDraft.announcementEnabled
                      ? 'bg-zinc-900 dark:bg-[#D4AF6A]'
                      : 'bg-zinc-200 dark:bg-[#2E271D]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#14110B] transition-transform ${
                      heroDraft.announcementEnabled ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {heroDraft.announcementEnabled && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1.5">
                    Teks Pita Pengumuman
                  </label>
                  <input
                    type="text"
                    value={heroDraft.announcementText}
                    onChange={(e) =>
                      setHeroDraft((h) => ({ ...h, announcementText: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1.5">
                  Judul Utama Hero (Headline)
                </label>
                <input
                  type="text"
                  required
                  value={heroDraft.headline}
                  onChange={(e) => setHeroDraft((h) => ({ ...h, headline: e.target.value }))}
                  className="w-full h-10 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1.5">
                  Deskripsi Pendukung
                </label>
                <textarea
                  rows={3}
                  value={heroDraft.subheadline}
                  onChange={(e) => setHeroDraft((h) => ({ ...h, subheadline: e.target.value }))}
                  className="w-full p-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1.5">
                    Tombol Utama (Ke /harga-emas)
                  </label>
                  <input
                    type="text"
                    value={heroDraft.primaryCtaLabel}
                    onChange={(e) =>
                      setHeroDraft((h) => ({ ...h, primaryCtaLabel: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1.5">
                    Tombol Sekunder (Ke /kalkulator)
                  </label>
                  <input
                    type="text"
                    value={heroDraft.secondaryCtaLabel}
                    onChange={(e) =>
                      setHeroDraft((h) => ({ ...h, secondaryCtaLabel: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-zinc-100 dark:border-[#241F17]">
                <div>
                  <label className="text-sm font-medium text-zinc-900 dark:text-[#F6F2EA]">
                    Tampilkan Pita Ticker Harga Berjalan di Beranda
                  </label>
                  <p className="text-xs text-zinc-500 dark:text-[#A89F91]">
                    Menampilkan ringkasan harga emas per berat di bawah section Hero.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={heroDraft.showLivePriceStrip}
                  onClick={() =>
                    setHeroDraft((h) => ({ ...h, showLivePriceStrip: !h.showLivePriceStrip }))
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    heroDraft.showLivePriceStrip
                      ? 'bg-zinc-900 dark:bg-[#D4AF6A]'
                      : 'bg-zinc-200 dark:bg-[#2E271D]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#14110B] transition-transform ${
                      heroDraft.showLivePriceStrip ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-100 dark:border-[#241F17] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setHeroDraft(heroContent)}
                className="h-9 px-4 text-xs font-medium text-zinc-600 dark:text-[#A89F91] hover:text-zinc-900 dark:hover:text-[#F6F2EA]"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-9 px-4 text-xs font-medium rounded-lg transition-all disabled:opacity-50 text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan Hero'}
              </button>
            </div>
          </form>

          {/* Compact Visual Preview */}
          <div className="xl:col-span-5 bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-[#241F17] flex items-center justify-between">
              <span className="text-sm font-semibold text-zinc-900 dark:text-[#F6F2EA]">
                Pratinjau Ringkas Hero Emaspedia
              </span>
              <button
                type="button"
                onClick={onOpenPreview}
                className="text-xs font-medium text-[#966A1E] dark:text-[#E5C478] hover:text-[#785315] dark:hover:text-[#F2D590]"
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
                src={publicAssetUrl('/brand/storefront.webp')}
                alt="Latar depan cabang Emaspedia"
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

      {/* TAB 2: Website Navigation Menus */}
      {activeTab === 'menus' && (
        <section className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl overflow-hidden">
          <div className="p-6 pb-4 border-b border-zinc-200 dark:border-[#241F17]">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
              Susunan Menu Navigasi Website Emaspedia
            </h2>
            <p className="text-xs text-zinc-500 dark:text-[#A89F91] mt-0.5">
              Ubah label, atur urutan tampil, atau sembunyikan menu di Navbar &amp; Footer website sambil membandingkan jumlah kliknya.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-[#241F17] bg-zinc-50/70 dark:bg-[#1A1712] text-xs font-medium text-zinc-500 dark:text-[#A89F91]">
                  <th className="py-3 pl-6 pr-2 w-20">Urutan</th>
                  <th className="py-3 px-3">Label Menu di Website</th>
                  <th className="py-3 px-3">Rute Website</th>
                  <th className="py-3 px-3">Kelompok</th>
                  <th className="py-3 px-3 text-right">Klik (7 Hari)</th>
                  <th className="py-3 pl-3 pr-6 text-right">Tampilkan di Web</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-[#221D16] text-sm">
                {menuClicks.map((menu, idx) => (
                  <tr key={menu.id} className="hover:bg-zinc-50/60 dark:hover:bg-[#1E1A14]">
                    <td className="py-3 pl-6 pr-2">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveMenu(idx, -1)}
                          aria-label={`Naikkan urutan ${menu.label}`}
                          className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-[#E5C478] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === menuClicks.length - 1}
                          onClick={() => moveMenu(idx, 1)}
                          aria-label={`Turunkan urutan ${menu.label}`}
                          className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-[#E5C478] disabled:opacity-30"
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
                        className="h-8 px-2.5 w-56 text-sm font-medium text-zinc-900 dark:text-[#F6F2EA] bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] rounded-md focus:outline-none focus:border-[#B4832C] dark:focus:border-[#D4AF6A]"
                      />
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-zinc-500 dark:text-[#8E8475]">
                      {menu.path}
                    </td>
                    <td className="py-3 px-3 text-xs text-zinc-600 dark:text-[#A89F91]">
                      {menu.category}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-medium text-zinc-900 dark:text-[#E5C478]">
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
                          menu.visibleOnWeb
                            ? 'bg-zinc-900 dark:bg-[#D4AF6A]'
                            : 'bg-zinc-200 dark:bg-[#2E271D]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#14110B] transition-transform ${
                            menu.visibleOnWeb ? 'translate-x-4.5' : 'translate-x-1'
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

      {/* TAB 3: Site Profile, Contact & Socials */}
      {activeTab === 'site' && (
        <form
          onSubmit={(e) => void handleSaveSite(e)}
          className="bg-white dark:bg-[#161411] border border-zinc-200 dark:border-[#2A241B] rounded-xl p-6 space-y-6"
        >
          <div className="pb-4 border-b border-zinc-100 dark:border-[#241F17]">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F6F2EA]">
              Profil Brand, Kontak &amp; Media Sosial Emaspedia
            </h2>
            <p className="text-xs text-zinc-500 dark:text-[#A89F91] mt-0.5">
              Data ini otomatis digunakan pada Footer, Navbar, Kalkulator WhatsApp, dan halaman Kontak website.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Nama Brand
              </label>
              <input
                type="text"
                required
                value={siteDraft.brandName}
                onChange={(e) => setSiteDraft((s) => ({ ...s, brandName: e.target.value }))}
                className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Tagline
              </label>
              <input
                type="text"
                value={siteDraft.tagline}
                onChange={(e) => setSiteDraft((s) => ({ ...s, tagline: e.target.value }))}
                className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Tahun Berdiri
              </label>
              <input
                type="text"
                value={siteDraft.established}
                onChange={(e) => setSiteDraft((s) => ({ ...s, established: e.target.value }))}
                className="w-full h-9 px-3 text-sm font-mono bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
              Deskripsi Singkat Footer
            </label>
            <textarea
              rows={2}
              value={siteDraft.description}
              onChange={(e) => setSiteDraft((s) => ({ ...s, description: e.target.value }))}
              className="w-full p-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
              Alamat Cabang Utama (Seturan)
            </label>
            <input
              type="text"
              value={siteDraft.address}
              onChange={(e) => setSiteDraft((s) => ({ ...s, address: e.target.value }))}
              className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Telepon Tampil
              </label>
              <input
                type="text"
                value={siteDraft.phoneDisplay}
                onChange={(e) => setSiteDraft((s) => ({ ...s, phoneDisplay: e.target.value }))}
                className="w-full h-9 px-3 text-sm font-mono bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                WhatsApp Pusat (Tampil)
              </label>
              <input
                type="text"
                value={siteDraft.whatsappDisplay}
                onChange={(e) => setSiteDraft((s) => ({ ...s, whatsappDisplay: e.target.value }))}
                className="w-full h-9 px-3 text-sm font-mono bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Email Resmi
              </label>
              <input
                type="email"
                required
                value={siteDraft.email}
                onChange={(e) => setSiteDraft((s) => ({ ...s, email: e.target.value }))}
                className="w-full h-9 px-3 text-sm font-mono bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Jam Operasional Utama
              </label>
              <input
                type="text"
                value={siteDraft.operationalHours}
                onChange={(e) => setSiteDraft((s) => ({ ...s, operationalHours: e.target.value }))}
                className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Jam Operasional Akhir Pekan
              </label>
              <input
                type="text"
                value={siteDraft.showroomHours}
                onChange={(e) => setSiteDraft((s) => ({ ...s, showroomHours: e.target.value }))}
                className="w-full h-9 px-3 text-sm bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Google Maps Pusat
              </label>
              <input
                type="url"
                value={siteDraft.mapsUrl}
                onChange={(e) => setSiteDraft((s) => ({ ...s, mapsUrl: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Instagram URL
              </label>
              <input
                type="url"
                value={siteDraft.instagramUrl}
                onChange={(e) => setSiteDraft((s) => ({ ...s, instagramUrl: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                TikTok URL
              </label>
              <input
                type="url"
                value={siteDraft.tiktokUrl}
                onChange={(e) => setSiteDraft((s) => ({ ...s, tiktokUrl: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-[#D6CEC0] mb-1">
                Facebook URL
              </label>
              <input
                type="url"
                value={siteDraft.facebookUrl}
                onChange={(e) => setSiteDraft((s) => ({ ...s, facebookUrl: e.target.value }))}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-[#1D1A15] border border-zinc-200 dark:border-[#30281E] text-zinc-900 dark:text-[#F6F2EA] rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100 dark:border-[#241F17] flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setSiteDraft(siteSettings)}
              className="h-9 px-4 text-xs font-medium text-zinc-600 dark:text-[#A89F91]"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-9 px-4 text-xs font-medium rounded-lg text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-gradient-to-b dark:from-[#E5C67E] dark:to-[#B88933] dark:text-[#14110B] dark:font-semibold disabled:opacity-50"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Profil & Kontak'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
