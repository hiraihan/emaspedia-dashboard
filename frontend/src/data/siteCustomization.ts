/**
 * Shared Emaspedia Website Customization Schema & Exact Defaults.
 *
 * Parity contract:
 * - This file and `emaspedia/src/data/siteCustomization.js` MUST export the
 *   exact same `DEFAULT_SITE_CUSTOMIZATION` tree.
 * - With an empty remote customization (`{}` / `null` / `undefined`), the public
 *   website renders 100% identically to its built-in baseline.
 *
 * Image fields convention:
 * - Any `imageUrl` or `logoUrl` field defaults to `''`, which means
 *   "use the built-in bundled asset" (`logo.png`, `storefront-interior.jpg`,
 *   `xrf-analyzer.jpg`, `logo-brand.webp`, `gold-detail.jpg`).
 * - A non-empty string is treated as a URL override.
 * - Note for Hero: `home.hero.imageUrl` (when non-empty) overrides bundled
 *   `storefront-interior.jpg`; do not replace `storefront-interior.jpg` with the legacy seeded
 *   `hero.heroImage` (`/assets/images/hero_gold_atelier_1797324171065.jpg`).
 *
 * Split-accent heading convention:
 * - Headings with an accented segment are stored as `title` + `titleAccent`.
 * - A newline (`\n`) inside `title` denotes an explicit line break (`<br>`).
 *   Dashboard editors should edit multi-line `title` fields with a textarea so
 *   newlines are preserved.
 *
 * Supported template tokens (`fillTemplate(template, vars)`):
 * - Global tokens (supplied by `SiteDataContext.fillTokens(str)`):
 *   - `{year}`         — Current 4-digit year (e.g. `2026`)
 *   - `{brandName}`    — Brand name from site settings (e.g. `Emaspedia`)
 *   - `{branchCount}`  — Active visible branch count (e.g. `4`)
 *   - `{branchNames}`  — Comma-separated branch short names/cities (e.g. `Seturan, Godean, Magelang, Klaten`)
 *   - `{phone}`        — Display phone number (e.g. `0895-2917-7177`)
 *   - `{whatsapp}`     — Display WhatsApp number (e.g. `0895-2917-7177`)
 *   - `{buybackPrice}` — Formatted 1g 24K buyback reference price (e.g. `Rp 1.372.000`)
 *   - `{updatedAt}`    — Latest gold price timestamp (e.g. `16 Des 2026, 09.15 WIB`)
 *   - `{reviewCount}`  — Formatted total verified reviews (e.g. `2.340`)
 *   - `{averageRating}`— Formatted average rating with comma (e.g. `4,9`)
 * - Contextual tokens (supplied by specific components via `fillTemplate`):
 *   - Calculator WhatsApp (`whatsapp.calculatorResult`):
 *     `{type}`, `{variant}`, `{weight}`, `{value}`
 *   - Branch WhatsApp (`whatsapp.branchVisit`):
 *     `{branchName}`, `{branchCity}`, `{branchShortName}`, `{brandName}`
 *   - Contact form success (`pages.contact.form.successTitle`):
 *     `{firstName}`
 */

export const HOME_SECTION_IDS = Object.freeze([
  'hero',
  'priceTicker',
  'pricePreview',
  'features',
  'calculator',
  'testimonials',
  'aboutPreview',
  'branches',
  'contactCta',
] as const);

export type HomeSectionId = (typeof HOME_SECTION_IDS)[number];

export const SITE_ROUTES = Object.freeze([
  '/',
  '/harga-emas',
  '/kalkulator',
  '/testimoni',
  '/lokasi-cabang',
  '/tentang',
  '/kontak',
  '*',
] as const);

export type SiteRoute = (typeof SITE_ROUTES)[number];

export const CMS_ICON_NAMES = Object.freeze([
  'ArrowLeftRight',
  'Award',
  'BadgeCheck',
  'Check',
  'Clock',
  'Coins',
  'Compass',
  'Eye',
  'Gem',
  'GoldBar',
  'HandCoins',
  'Heart',
  'HeartHandshake',
  'Info',
  'Mail',
  'MapPin',
  'MessageCircle',
  'Phone',
  'Scale',
  'ScanLine',
  'ShieldCheck',
  'Sparkles',
  'Star',
  'Target',
  'TrendingUp',
  'Wallet',
] as const);

export type CmsIconName = (typeof CMS_ICON_NAMES)[number];

export interface CmsToggleItem {
  id: string;
  enabled: boolean;
}

export interface CmsTextItem extends CmsToggleItem {
  text: string;
}

export interface CmsLabelItem extends CmsToggleItem {
  label: string;
}

export interface CmsIconLabelItem extends CmsToggleItem {
  icon: CmsIconName | string;
  label: string;
}

export interface CmsIconStatItem extends CmsToggleItem {
  icon: CmsIconName | string;
  value: string;
  label: string;
}

export interface CmsKpiItem extends CmsToggleItem {
  value: string;
  label: string;
}

export interface CmsIconCardItem extends CmsToggleItem {
  icon: CmsIconName | string;
  title: string;
  description: string;
}

export interface CmsStepItem extends CmsToggleItem {
  title: string;
  description: string;
}

export interface CmsMilestoneItem extends CmsToggleItem {
  year: string;
  title: string;
  description: string;
}

export interface FooterServiceLink extends CmsToggleItem {
  label: string;
  href: string;
}

export interface HomeSectionEntry {
  id: HomeSectionId;
  enabled: boolean;
}

export interface AppearanceCustomization {
  defaultTheme: string;
  allowVisitorThemeSwitch: boolean;
  logoUrl: string;
  logoWordmark: string;
  logoSubtitle: string;
}

export interface HeaderCustomization {
  announcementLinkLabel: string;
  announcementLinkHref: string;
  showPhone: boolean;
  ctaVisible: boolean;
  ctaLabel: string;
  ctaHref: string;
  mobileCtaLabel: string;
  mobileCtaHref: string;
}

export interface SeoCustomization {
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  keywords: string;
  routeTitles: Record<SiteRoute, string>;
}

export interface FooterCustomization {
  navTitle: string;
  servicesTitle: string;
  contactTitle: string;
  serviceLinks: FooterServiceLink[];
  showWatermark: boolean;
  watermarkText: string;
  copyrightText: string;
  bottomNote: string;
}

export interface WhatsappTemplatesCustomization {
  general: string;
  priceInquiry: string;
  calculatorResult: string;
  calculatorEmpty: string;
  branchVisit: string;
}

export interface HomeHeroCustomization {
  kicker: string;
  imageUrl: string;
  imageAlt: string;
  primaryCtaHref: string;
  secondaryCtaHref: string;
  tertiaryCtaLabel: string;
  tertiaryCtaHref: string;
  miniStats: CmsIconStatItem[];
  badges: CmsIconLabelItem[];
  showPriceCard: boolean;
  priceCardLabel: string;
  priceCardLinkLabel: string;
  priceCardLinkHref: string;
}

export interface HomePriceTickerCustomization {
  badgeLabel: string;
  buybackPrefix: string;
}

export interface HomePricePreviewCustomization {
  eyebrow: string;
  title: string;
  titleAccent: string;
  description: string;
  highlights: CmsTextItem[];
  featuredKaratIds: string[];
  ctaLabel: string;
  ctaHref: string;
  chartLabel: string;
  chartFootnote: string;
  tableEyebrow: string;
  tableTitle: string;
  tableDescription: string;
  tableDisclaimer: string;
}

export interface HomeFeaturesSpotlightCustomization {
  icon: CmsIconName | string;
  imageUrl: string;
  title: string;
  description: string;
  tags: CmsLabelItem[];
  footerCaption: string;
}

export interface HomeFeaturesCustomization {
  eyebrow: string;
  title: string;
  titleAccent: string;
  description: string;
  linkLabel: string;
  linkHref: string;
  spotlight: HomeFeaturesSpotlightCustomization;
  items: CmsIconCardItem[];
}

export interface HomeCalculatorCustomization {
  eyebrow: string;
  title: string;
  titleAccent: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  points: CmsTextItem[];
  badges: CmsIconLabelItem[];
  widgetKicker: string;
  widgetTitle: string;
  widgetBadge: string;
  quickWeights: number[];
  allowManualPrice: boolean;
  submitLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  whatsappCtaLabel: string;
  disclaimer: string;
}

export interface HomeAboutPreviewCustomization {
  imageUrl: string;
  imageAlt: string;
  quote: string;
  eyebrow: string;
  title: string;
  titleAccent: string;
  paragraph1: string;
  paragraph2: string;
  values: CmsIconCardItem[];
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
}

export interface HomeTestimonialsCustomization {
  eyebrow: string;
  title: string;
  titleAccent: string;
  description: string;
  verifiedLabel: string;
  linkLabel: string;
  linkHref: string;
}

export interface HomeBranchesCustomization {
  eyebrow: string;
  title: string;
  titleAccent: string;
  description: string;
  linkLabel: string;
  linkHref: string;
  maxDisplayed: number;
  summaryText: string;
  holidayNote: string;
}

export interface HomeContactCtaCustomization {
  imageUrl: string;
  eyebrow: string;
  title: string;
  titleAccent: string;
  description: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  showPhoneCta: boolean;
  assurances: CmsLabelItem[];
}

export interface HomeCustomization {
  sections: HomeSectionEntry[];
  hero: HomeHeroCustomization;
  priceTicker: HomePriceTickerCustomization;
  pricePreview: HomePricePreviewCustomization;
  features: HomeFeaturesCustomization;
  calculator: HomeCalculatorCustomization;
  aboutPreview: HomeAboutPreviewCustomization;
  testimonials: HomeTestimonialsCustomization;
  branches: HomeBranchesCustomization;
  contactCta: HomeContactCtaCustomization;
}

export interface GoldPricePageCustomization {
  hero: {
    eyebrow: string;
    breadcrumb: string;
    title: string;
    titleAccent: string;
    description: string;
    syncedPillLabel: string;
    fallbackPillLabel: string;
  };
  chartTitle: string;
  chartFootnote: string;
  table: {
    eyebrow: string;
    title: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
    disclaimer: string;
  };
  infoCards: CmsIconCardItem[];
  bottomCta: {
    title: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
  };
}

export interface CalculatorPageCustomization {
  hero: {
    eyebrow: string;
    breadcrumb: string;
    title: string;
    titleAccent: string;
    description: string;
    pills: CmsIconLabelItem[];
  };
  guideTitle: string;
  steps: CmsStepItem[];
  priceGuideTitle: string;
  priceGuideFootnote: string;
  noteTitle: string;
  noteBody: string;
  sidebarCtaLabel: string;
  sidebarCtaHref: string;
  appraisalCta: {
    icon: CmsIconName | string;
    title: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
  };
}

export interface AboutPageCustomization {
  hero: {
    eyebrow: string;
    breadcrumb: string;
    title: string;
    titleAccent: string;
    description: string;
    kpis: CmsKpiItem[];
  };
  story: {
    imageUrl: string;
    imageAlt: string;
    quote: string;
    eyebrow: string;
    title: string;
    titleAccent: string;
    paragraph1: string;
    paragraph2: string;
    paragraph3: string;
    primaryCtaLabel: string;
    primaryCtaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
  };
  servicesSection: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    description: string;
    items: CmsIconCardItem[];
    perks: CmsTextItem[];
  };
  xrfSection: {
    imageUrl: string;
    imageAlt: string;
    overlayTitle: string;
    overlayDescription: string;
    eyebrow: string;
    title: string;
    titleAccent: string;
    description: string;
    points: CmsStepItem[];
    primaryCtaLabel: string;
    primaryCtaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
  };
  visionMission: {
    eyebrow: string;
    title: string;
    description: string;
    visionLabel: string;
    visionText: string;
    missionLabel: string;
    missions: CmsTextItem[];
  };
  valuesSection: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    description: string;
    items: CmsIconCardItem[];
  };
  journey: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    description: string;
    periodLabel: string;
    milestones: CmsMilestoneItem[];
  };
  commitment: {
    imageUrl: string;
    eyebrow: string;
    title: string;
    titleAccent: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
    badgeText: string;
  };
}

export interface BranchesPageCustomization {
  hero: {
    eyebrow: string;
    breadcrumb: string;
    title: string;
    titleAccent: string;
    description: string;
    pills: CmsIconLabelItem[];
  };
  flagshipCardLabel: string;
  flagshipMapsLinkLabel: string;
  mapCoordinates: string;
  privateVisit: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    description: string;
    checklist: CmsTextItem[];
    primaryCtaLabel: string;
    primaryCtaHref: string;
  };
  servicesSection: {
    eyebrow: string;
    title: string;
    description: string;
    items: CmsIconCardItem[];
  };
}

export interface TestimonialsPageCustomization {
  hero: {
    eyebrow: string;
    breadcrumb: string;
    title: string;
    titleAccent: string;
    description: string;
    verifiedBadgeLabel: string;
  };
  summaryTitle: string;
  summarySubtitle: string;
  summaryFootnote: string;
  stories: {
    eyebrow: string;
    title: string;
    description: string;
  };
  bottomCta: {
    title: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
  };
}

export interface ContactPageCustomization {
  hero: {
    eyebrow: string;
    breadcrumb: string;
    title: string;
    titleAccent: string;
    description: string;
    pills: CmsIconLabelItem[];
  };
  socialTitle: string;
  socialSubtitle: string;
  quickResponseTitle: string;
  quickResponsePrefix: string;
  quickResponseSuffix: string;
  mapCardEyebrow: string;
  mapCardTitle: string;
  mapCardCtaLabel: string;
  mapFootnote: string;
  form: {
    eyebrow: string;
    title: string;
    badge: string;
    consentText: string;
    submitLabel: string;
    successTitle: string;
    successBody: string;
    successBadge: string;
    successResetLabel: string;
  };
}

export interface NotFoundPageCustomization {
  eyebrow: string;
  code: string;
  title: string;
  description: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  contactPrefix: string;
  contactLinkLabel: string;
  contactLinkHref: string;
  contactSuffix: string;
}

export interface PagesCustomization {
  goldPrice: GoldPricePageCustomization;
  calculator: CalculatorPageCustomization;
  about: AboutPageCustomization;
  branches: BranchesPageCustomization;
  testimonials: TestimonialsPageCustomization;
  contact: ContactPageCustomization;
  notFound: NotFoundPageCustomization;
}

export interface SiteCustomization {
  schemaVersion: number;
  appearance: AppearanceCustomization;
  header: HeaderCustomization;
  seo: SeoCustomization;
  footer: FooterCustomization;
  whatsapp: WhatsappTemplatesCustomization;
  home: HomeCustomization;
  pages: PagesCustomization;
}

export type SiteCustomizationKey = keyof SiteCustomization;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      deepFreeze(value[i]);
    }
    return Object.freeze(value) as unknown as T;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  for (let i = 0; i < keys.length; i += 1) {
    deepFreeze(record[keys[i]]);
  }
  return Object.freeze(value);
}

function deepClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepClone(item)) as unknown as T;
  }
  const record = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  const keys = Object.keys(record);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    result[key] = deepClone(record[key]);
  }
  return result as T;
}

export const DEFAULT_SITE_CUSTOMIZATION: SiteCustomization = deepFreeze<SiteCustomization>({
  schemaVersion: 1,

  appearance: {
    defaultTheme: 'light',
    allowVisitorThemeSwitch: true,
    logoUrl: '',
    logoWordmark: 'EMASPEDIA',
    logoSubtitle: 'Logam Mulia',
  },

  header: {
    announcementLinkLabel: '',
    announcementLinkHref: '',
    showPhone: true,
    ctaVisible: true,
    ctaLabel: 'Konsultasi',
    ctaHref: '/kontak',
    mobileCtaLabel: 'Hubungi Emaspedia',
    mobileCtaHref: '/kontak',
  },

  seo: {
    metaDescription:
      'Emaspedia — buyback emas & logam mulia, jual emas terpercaya. Sejak 2020 melayani Seturan, Godean, Magelang, dan Klaten dengan uji kadar XRF, harga emas transparan, serta kalkulator nilai emas.',
    ogTitle: 'Emaspedia — Buyback Emas & Logam Mulia Terpercaya',
    ogDescription:
      'Buyback emas & logam mulia, jual emas terpercaya. Uji kadar XRF, harga transparan, dan empat cabang di Seturan, Godean, Magelang, serta Klaten.',
    ogImage: '',
    keywords: '',
    routeTitles: {
      '/': 'Emaspedia — Buyback Emas & Logam Mulia Terpercaya',
      '/harga-emas': 'Harga Emas Hari Ini — Emaspedia',
      '/kalkulator': 'Kalkulator Nilai Emas — Emaspedia',
      '/testimoni': 'Testimoni Pelanggan — Emaspedia',
      '/lokasi-cabang': 'Lokasi Cabang — Emaspedia',
      '/tentang': 'Tentang Kami — Emaspedia',
      '/kontak': 'Kontak — Emaspedia',
      '*': 'Halaman Tidak Ditemukan — Emaspedia',
    },
  },

  footer: {
    navTitle: 'Navigasi',
    servicesTitle: 'Layanan',
    contactTitle: 'Hubungi Kami',
    serviceLinks: [
      { id: 'svc-gold-price', label: 'Harga Emas Hari Ini', href: '/harga-emas', enabled: true },
      { id: 'svc-calculator', label: 'Kalkulator Nilai Emas', href: '/kalkulator', enabled: true },
      { id: 'svc-buyback', label: 'Buyback & Tukar Tambah', href: '/kontak', enabled: true },
      { id: 'svc-xrf', label: 'Sertifikasi Kemurnian XRF', href: '/tentang', enabled: true },
    ],
    showWatermark: true,
    watermarkText: 'EMASPEDIA',
    copyrightText: '© {year} Emaspedia. Seluruh hak cipta dilindungi.',
    bottomNote: 'Harga acuan per gram Emaspedia.',
  },

  whatsapp: {
    general: 'Halo {brandName}, saya ingin berkonsultasi mengenai layanan jual beli dan buyback emas.',
    priceInquiry: 'Halo {brandName}, saya ingin menanyakan harga emas terbaru hari ini.',
    calculatorResult:
      'Halo Emaspedia, saya ingin konsultasi estimasi {type} {variant} seberat {weight} ({value}).',
    calculatorEmpty: 'Halo Emaspedia, saya ingin konsultasi nilai emas saya.',
    branchVisit: '',
  },

  home: {
    sections: [
      { id: 'hero', enabled: true },
      { id: 'priceTicker', enabled: true },
      { id: 'pricePreview', enabled: true },
      { id: 'calculator', enabled: true },
      { id: 'features', enabled: true },
      { id: 'branches', enabled: true },
      { id: 'testimonials', enabled: true },
      { id: 'aboutPreview', enabled: true },
      { id: 'contactCta', enabled: true },
    ],

    hero: {
      kicker: '',
      imageUrl: '',
      imageAlt: 'Interior gerai Emaspedia dengan logo di dinding',
      primaryCtaHref: '#tabel-harga',
      secondaryCtaHref: '/kalkulator',
      tertiaryCtaLabel: 'Cek Lokasi Terdekat Kami',
      tertiaryCtaHref: '/lokasi-cabang',
      miniStats: [
        { id: 'hero-stat-fast', icon: 'Clock', value: 'Transaksi', label: '15 menit dana cair', enabled: true },
        { id: 'hero-stat-xrf', icon: 'ScanLine', value: 'Mesin XRF', label: 'Cek kadar gratis', enabled: true },
        {
          id: 'hero-stat-nosurat',
          icon: 'Gem',
          value: 'Perhiasan / Batangan',
          label: 'Terima segala kondisi emas',
          enabled: true,
        },
        { id: 'hero-stat-exp', icon: 'Heart', value: '8+', label: 'Terpercaya lebih dari 8 tahun', enabled: true },
        {
          id: 'hero-stat-price',
          icon: 'TrendingUp',
          value: 'Harga tinggi',
          label: 'Bandingkan di tempat lain, harga yang lain',
          enabled: true,
        },
        {
          id: 'hero-stat-privacy',
          icon: 'ShieldCheck',
          value: 'Keamanan',
          label: 'Menjaga privasi customer',
          enabled: true,
        },
      ],
      badges: [],
      showPriceCard: true,
      priceCardLabel: 'Harga 1 gram · 24K',
      priceCardLinkLabel: 'Hari ini',
      priceCardLinkHref: '/harga-emas',
    },

    priceTicker: {
      badgeLabel: 'Harga Hari Ini',
      buybackPrefix: 'Buyback',
    },

    pricePreview: {
      eyebrow: 'Harga Emas Hari Ini',
      title: 'Harga yang jujur, diperbarui setiap hari.',
      titleAccent: '',
      description:
        'Kami menampilkan harga beli dan buyback per gram untuk logam mulia dan perhiasan berdampingan, tanpa kejutan.',
      highlights: [
        {
          id: 'pp-hl-1',
          text: 'Harga beli dan buyback yang transparan untuk semua kadar',
          enabled: true,
        },
        {
          id: 'pp-hl-2',
          text: 'Riwayat pergerakan harga hingga satu tahun',
          enabled: true,
        },
        {
          id: 'pp-hl-3',
          text: 'Pembaruan acuan harga langsung dari dashboard Emaspedia',
          enabled: true,
        },
      ],
      featuredKaratIds: ['lm-antam-2026', 'k24', 'k22', 'k18'],
      ctaLabel: 'Lihat Semua Kadar',
      ctaHref: '/harga-emas',
      chartLabel: 'Emas 24K / gram',
      chartFootnote: '*Acuan harga resmi per gram dari dashboard Emaspedia.',
      tableEyebrow: 'Pricelist Update Hari Ini',
      tableTitle: 'Harga Emas Perhiasan & Logam Mulia',
      tableDescription:
        'Kami pastikan harga kami tertinggi dibandingkan tempat lain, negosiasikan apabila diperlukan.',
      tableDisclaimer:
        'Seluruh harga merupakan acuan per gram. Konfirmasi transaksi final dilakukan oleh advisor Emaspedia.',
    },

    features: {
      eyebrow: 'Mengapa Emaspedia',
      title: 'Standar yang membedakan\nsebuah',
      titleAccent: 'warisan.',
      description:
        'Kami percaya kemewahan sejati lahir dari ketenangan: harga yang jelas, kualitas yang bisa dibuktikan, dan layanan yang tidak terburu-buru.',
      linkLabel: 'Kenali standar kami',
      linkHref: '/tentang',
      spotlight: {
        icon: 'ScanLine',
        imageUrl: '',
        title: 'Mesin XRF, cek kadar gratis',
        description:
          'Setiap emas yang Anda bawa diuji kadar dengan mesin XRF di depan mata Anda — tanpa biaya, tanpa merusak perhiasan, dan hasilnya bisa langsung Anda lihat. Kadar dan berat menjadi dasar perhitungan yang jujur, bukan perkiraan.',
        tags: [
          { id: 'spot-tag-1', label: 'XRF Analyzer', enabled: true },
          { id: 'spot-tag-2', label: 'Cek Kadar Gratis', enabled: true },
          { id: 'spot-tag-3', label: 'Tanpa Merusak Emas', enabled: true },
        ],
        footerCaption: 'Uji kadar akurat · gratis untuk Anda',
      },
      items: [
        {
          id: 'feat-fast',
          icon: 'Clock',
          title: 'Transaksi 15 menit, dana cair',
          description:
            'Setelah kadar dan berat disepakati, proses pembayaran berlangsung cepat — sekitar 15 menit dan dana langsung cair, tunai maupun transfer. Tidak perlu menunggu berjam-jam untuk menjual emas Anda.',
          enabled: true,
        },
        {
          id: 'feat-gold',
          icon: 'Gem',
          title: 'Perhiasan / Batangan',
          description:
            'Kami menerima perhiasan, logam mulia batangan, maupun emas dalam kondisi apa pun — dengan atau tanpa surat. Semua dihitung berdasarkan kadar dan berat, bukan bentuk fisiknya.',
          enabled: true,
        },
        {
          id: 'feat-trust',
          icon: 'Heart',
          title: '8+ Terpercaya lebih dari 8 tahun',
          description:
            'Lebih dari 8 tahun melayani jual-beli emas di Seturan, Godean, Magelang, dan Klaten. Kepercayaan pelanggan dibangun dari transaksi yang jelas, harga terbuka, dan layanan yang konsisten.',
          enabled: true,
        },
        {
          id: 'feat-price',
          icon: 'TrendingUp',
          title: 'Harga tinggi',
          description:
            'Harga beli emas kami bersaing dan mengikuti pergerakan harga pasar harian. Bandingkan di tempat lain — kami siap menunjukkan perhitungannya secara terbuka di depan Anda.',
          enabled: true,
        },
        {
          id: 'feat-secure',
          icon: 'ShieldCheck',
          title: 'Keamanan, menjaga privasi customer',
          description:
            'Transaksi dilakukan di ruang cabang yang nyaman dan diskusi bersifat privat. Data serta nominal transaksi Anda dijaga kerahasiaannya — kami fokus pada kebutuhan Anda, bukan sekadar jual-beli.',
          enabled: true,
        },
      ],
    },

    calculator: {
      eyebrow: 'Kalkulator Emas',
      title: 'Perkirakan Nilai Emas Anda',
      titleAccent: 'Dalam Hitungan Detik',
      description:
        'Kalkulator emas di bawah ini mengikuti harga realtime toko kami di semua cabang.',
      ctaLabel: 'Buka Kalkulator Lengkap',
      ctaHref: '/kalkulator',
      points: [
        {
          id: 'calc-pt-1',
          text: 'Pilih logam mulia batangan atau perhiasan sesuai kadar Anda.',
          enabled: true,
        },
        {
          id: 'calc-pt-2',
          text: 'Masukkan berat — boleh pakai koma, misalnya 10,5 gram.',
          enabled: true,
        },
        {
          id: 'calc-pt-3',
          text: 'Lihat estimasi nilai, lalu lanjut konsultasi via WhatsApp.',
          enabled: true,
        },
      ],
      badges: [
        { id: 'calc-badge-1', icon: 'ShieldCheck', label: 'Perhitungan transparan', enabled: true },
        { id: 'calc-badge-2', icon: 'Gem', label: 'Standar kadar nasional', enabled: true },
        { id: 'calc-badge-3', icon: 'Sparkles', label: 'Estimasi tanpa biaya', enabled: true },
      ],
      widgetKicker: 'Simulasi Nilai',
      widgetTitle: 'Kalkulator Emas',
      widgetBadge: 'Logam mulia & perhiasan',
      quickWeights: [0.5, 1, 2, 5, 10, 25, 50, 100],
      allowManualPrice: true,
      submitLabel: 'Hitung Estimasi',
      emptyTitle: 'Nilai emas Anda',
      emptyDescription:
        'Pilih logam mulia atau perhiasan, isi berat, lalu tekan hitung untuk melihat estimasi.',
      whatsappCtaLabel: 'Konsultasi via WhatsApp',
      disclaimer:
        'Estimasi bukan penawaran final. Harga transaksi dikonfirmasi oleh advisor Emaspedia.',
    },

    aboutPreview: {
      imageUrl: '',
      imageAlt: 'Logo Emaspedia — buyback emas & logam mulia',
      quote: '“Kemurnian adalah janji, bukan sekadar klaim.”',
      eyebrow: 'Tentang Emaspedia',
      title: 'Bukan sekadar toko emas.',
      titleAccent: 'Sebuah rumah untuk nilai Anda.',
      paragraph1:
        'Berdiri sejak 2020, Emaspedia lahir dari keyakinan sederhana: emas seharusnya dapat dimiliki dengan tenang. Kami memadukan pengetahuan pasar, uji kadar XRF, dan layanan yang personal — agar setiap keputusan Anda terasa yakin.',
      paragraph2:
        'Dari emas batangan untuk investasi hingga perhiasan untuk momen istimewa, setiap koleksi dipilih dengan cermat dan disertai panduan yang jujur. Kami juga menerima emas perhiasan dan logam mulia dalam kondisi apa pun — tanpa surat sekalipun — dengan harga yang dihitung dari kadar dan berat.',
      values: [
        {
          id: 'about-prev-val-1',
          icon: 'ShieldCheck',
          title: 'Integritas',
          description: 'Setiap angka dan sertifikat dapat dipertanggungjawabkan.',
          enabled: true,
        },
        {
          id: 'about-prev-val-2',
          icon: 'Gem',
          title: 'Kemurnian',
          description: 'Standar fine gold yang diuji kadar dengan mesin XRF.',
          enabled: true,
        },
        {
          id: 'about-prev-val-3',
          icon: 'HeartHandshake',
          title: 'Warisan',
          description: 'Membantu Anda membangun nilai untuk generasi berikutnya.',
          enabled: true,
        },
      ],
      primaryCtaLabel: 'Kisah Kami',
      primaryCtaHref: '/tentang',
      secondaryCtaLabel: 'Kunjungi Cabang',
      secondaryCtaHref: '/lokasi-cabang',
    },

    testimonials: {
      eyebrow: 'Testimoni Pelanggan',
      title: 'Kepercayaan yang\ntumbuh dari',
      titleAccent: 'pengalaman.',
      description:
        'Cerita nyata dari mereka yang telah menjadikan Emaspedia bagian dari rencana dan momen berharga.',
      verifiedLabel: 'ulasan terverifikasi',
      linkLabel: 'Semua testimoni',
      linkHref: '/testimoni',
    },

    branches: {
      eyebrow: 'Lokasi Cabang',
      title: 'Kami Tunggu Kedatangan Anda di',
      titleAccent: 'Cabang Terdekat Kami',
      description:
        'Ruang private yang aman dan nyaman untuk berkonsultasi, edukasi, dan mengecek kadar secara gratis sebelum memutuskan menjual emas Anda di tempat kami.',
      linkLabel: 'Semua cabang',
      linkHref: '/lokasi-cabang',
      maxDisplayed: 4,
      summaryText: 'Hadir di {branchCount} cabang · {branchNames}',
      holidayNote: 'Jadwal dapat berubah pada hari libur nasional',
    },

    contactCta: {
      imageUrl: '',
      eyebrow: 'Mulai Perjalanan Anda',
      title: 'Mari mulai langkah pertama',
      titleAccent: 'menuju emas Anda.',
      description:
        'Konsultasi privat tanpa biaya bersama advisor Emaspedia. Kami akan membantu Anda memahami pilihan, bukan mendorong keputusan.',
      primaryCtaLabel: 'Jadwalkan Konsultasi',
      primaryCtaHref: '/kontak',
      showPhoneCta: true,
      assurances: [
        { id: 'cta-asr-1', label: 'Uji Kadar XRF', enabled: true },
        { id: 'cta-asr-3', label: 'Buyback hari yang sama', enabled: true },
      ],
    },
  },

  pages: {
    goldPrice: {
      hero: {
        eyebrow: 'Harga Emas Hari Ini',
        breadcrumb: 'Harga Emas',
        title: 'Harga yang jelas,\nuntuk keputusan yang',
        titleAccent: 'tenang.',
        description:
          'Daftar lengkap harga beli dan buyback per gram untuk seluruh seri Logam Mulia dan kadar Perhiasan resmi Emaspedia.',
        syncedPillLabel: 'Tersinkron dengan dashboard Emaspedia',
        fallbackPillLabel: 'Acuan harga Emaspedia per gram',
      },
      chartTitle: 'Pergerakan Harga · 24K / gram',
      chartFootnote: 'Grafik pergerakan acuan 24K per gram untuk referensi pemantauan tren.',
      table: {
        eyebrow: 'Daftar Harga Lengkap',
        title: 'Harga emas per kadar & seri',
        description:
          'Seluruh seri Logam Mulia dan kadar Perhiasan per gram sesuai pembaruan resmi dari dashboard Emaspedia.',
        ctaLabel: 'Hitung nilai emas',
        ctaHref: '/kalkulator',
        disclaimer:
          'Seluruh harga merupakan acuan per gram. Konfirmasi transaksi final dilakukan oleh advisor Emaspedia.',
      },
      infoCards: [
        {
          id: 'gp-info-buy',
          icon: 'TrendingUp',
          title: 'Harga beli',
          description:
            'Harga yang berlaku saat Anda membeli emas dari Emaspedia, sudah termasuk standar kualitas dan sertifikasi.',
          enabled: true,
        },
        {
          id: 'gp-info-buyback',
          icon: 'ShieldCheck',
          title: 'Harga buyback',
          description:
            'Harga pembelian kembali oleh Emaspedia. Transparan, tanpa potongan tersembunyi, dan dibayarkan pada hari yang sama.',
          enabled: true,
        },
        {
          id: 'gp-info-update',
          icon: 'Clock',
          title: 'Waktu pembaruan',
          description:
            'Acuan harga diperbarui secara berkala dari dashboard Emaspedia untuk menjaga transparansi di seluruh cabang.',
          enabled: true,
        },
      ],
      bottomCta: {
        title: 'Ingin menghitung nilai emas Anda?',
        description:
          'Gunakan kalkulator simulasi untuk memperkirakan nilai berdasarkan berat dan kadar.',
        ctaLabel: 'Buka Kalkulator',
        ctaHref: '/kalkulator',
      },
    },

    calculator: {
      hero: {
        eyebrow: 'Kalkulator Emas',
        breadcrumb: 'Kalkulator Emas',
        title: 'Nilai emas Anda,\ndalam',
        titleAccent: 'satu perhitungan.',
        description:
          'Perkirakan nilai logam mulia batangan maupun perhiasan berdasarkan kategori, berat, dan harga acuan per gram. Semua perhitungan dilakukan langsung di perangkat Anda menggunakan data simulasi.',
        pills: [
          {
            id: 'calc-pill-1',
            icon: 'ShieldCheck',
            label: 'Tanpa biaya · tanpa data pribadi',
            enabled: true,
          },
          {
            id: 'calc-pill-2',
            icon: 'Sparkles',
            label: 'Acuan buyback {buybackPrice}/gram',
            enabled: true,
          },
        ],
      },
      guideTitle: 'Panduan singkat',
      steps: [
        {
          id: 'calc-step-1',
          title: 'Pilih jenis emas',
          description:
            'Logam mulia batangan (Antam, UBS, Harta) atau perhiasan sesuai kadar karat.',
          enabled: true,
        },
        {
          id: 'calc-step-2',
          title: 'Masukkan berat',
          description: 'Tentukan berat dalam gram — boleh pakai koma, misalnya 10,5 gram.',
          enabled: true,
        },
        {
          id: 'calc-step-3',
          title: 'Lihat estimasi',
          description: 'Nilai dihitung dari berat × harga acuan kategori yang Anda pilih.',
          enabled: true,
        },
      ],
      priceGuideTitle: 'Acuan buyback',
      priceGuideFootnote: 'Per gram · acuan Emaspedia',
      noteTitle: 'Catatan',
      noteBody:
        'Hasil kalkulator adalah estimasi untuk membantu perencanaan. Nilai transaksi final ditentukan setelah verifikasi fisik dan konfirmasi harga oleh advisor Emaspedia.',
      sidebarCtaLabel: 'Lihat Harga Emas',
      sidebarCtaHref: '/harga-emas',
      appraisalCta: {
        icon: 'ScanLine',
        title: 'Butuh penilaian yang lebih personal?',
        description:
          'Bawa koleksi Anda ke cabang kami untuk diuji kadar dengan mesin XRF dan dinilai langsung oleh appraiser. Konsultasi privat, tanpa kewajiban membeli.',
        ctaLabel: 'Temukan Cabang',
        ctaHref: '/lokasi-cabang',
      },
    },

    about: {
      hero: {
        eyebrow: 'Tentang Kami',
        breadcrumb: 'Tentang Kami',
        title: 'Kemilau yang lahir\ndari',
        titleAccent: 'kepercayaan.',
        description:
          'Buyback emas & logam mulia, jual emas terpercaya. Sejak 2020, Emaspedia melayani Seturan, Godean, Magelang, dan Klaten dengan uji kadar XRF serta harga yang bisa dijelaskan.',
        kpis: [
          { id: 'about-kpi-1', value: '2020', label: 'Tahun berdiri', enabled: true },
          { id: 'about-kpi-2', value: '{branchCount}', label: 'Cabang resmi', enabled: true },
          { id: 'about-kpi-3', value: 'XRF', label: 'Uji kadar', enabled: true },
        ],
      },
      story: {
        imageUrl: '',
        imageAlt: 'Logo Emaspedia — buyback emas & logam mulia',
        quote: '“Kemurnian adalah janji, bukan sekadar klaim.”',
        eyebrow: 'Kisah Kami',
        title: 'Dimulai dari satu\nkeyakinan',
        titleAccent: 'sederhana.',
        paragraph1:
          'Pendiri Emaspedia membuka cabang pertama di Seturan pada 2020 setelah melihat banyak orang membeli emas tanpa benar-benar memahami apa yang mereka miliki. Harga sering berubah tanpa penjelasan, dan nilai buyback kerap menjadi kejutan. Dari pengalaman itu, Emaspedia hadir sebagai portal edukasi, informasi, dan layanan buyback emas perhiasan serta logam mulia segala kondisi.',
        paragraph2:
          'Kami memilih arah yang berbeda: menjelaskan dengan sabar, menguji kadar dengan mesin XRF, menampilkan harga dua arah, dan membangun hubungan jangka panjang. Dari satu cabang kecil di Seturan, Emaspedia tumbuh menjadi rumah emas dengan empat cabang resmi — berpusat di Kios Emaspedia Seturan, Sleman, serta hadir di Godean, Magelang, dan Klaten.',
        paragraph3:
          'Hari ini, prinsipnya tetap sama — emas yang baik layak disertai penjelasan dan pembuktian yang baik.',
        primaryCtaLabel: 'Kunjungi Cabang',
        primaryCtaHref: '/lokasi-cabang',
        secondaryCtaLabel: 'Hubungi Kami',
        secondaryCtaHref: '/kontak',
      },
      servicesSection: {
        eyebrow: 'Layanan Kami',
        title: 'Ada yang bisa kami',
        titleAccent: 'bantu?',
        description:
          'Solusi cepat, mudah, aman, dan terpercaya untuk kebutuhan emas Anda — mulai dari menjual emas tanpa surat hingga jual beli logam mulia.',
        items: [
          {
            id: 'about-svc-1',
            icon: 'HandCoins',
            title: 'Jual emas segala kondisi',
            description:
              'Perhiasan emas, emas tanpa surat, surat luar kota atau luar negeri, emas rusak berbagai kadar, hingga batangan bermerk maupun non-merk — kami beli sesuai kadar dan berat, tanpa potongan.',
            enabled: true,
          },
          {
            id: 'about-svc-2',
            icon: 'Coins',
            title: 'Jual beli logam mulia',
            description:
              'Melayani jual beli logam mulia Antam, UBS, Dinar, King Halim, Gift Series, dan emas batangan lain dengan harga pasaran hari ini.',
            enabled: true,
          },
          {
            id: 'about-svc-3',
            icon: 'ScanLine',
            title: 'Cek kadar & timbang gratis',
            description:
              'Timbang digital dilakukan di depan Anda dan kadar emas diuji dengan mesin XRF — gratis saat berkunjung ke cabang.',
            enabled: true,
          },
          {
            id: 'about-svc-4',
            icon: 'Wallet',
            title: 'Pembayaran aman & COD',
            description:
              'Pembayaran tunai atau transfer M-Banking langsung di lokasi (BCA, BNI, Mandiri, BRI, BSI). Layanan COD tersedia untuk area Yogyakarta–Jawa Tengah.',
            enabled: true,
          },
        ],
        perks: [
          {
            id: 'about-perk-1',
            text: 'Harga terbaik sesuai kadar, bukan jenis, kondisi, atau model',
            enabled: true,
          },
          { id: 'about-perk-2', text: 'Timbang digital di depan Anda', enabled: true },
          { id: 'about-perk-3', text: 'Toko fisik nyata di Google Maps', enabled: true },
          { id: 'about-perk-4', text: 'Cek kadar & timbang gratis', enabled: true },
        ],
      },
      xrfSection: {
        imageUrl: '',
        imageAlt: 'Pengujian kadar emas dengan mesin XRF di Emaspedia',
        overlayTitle: 'XRF Gold Analyzer',
        overlayDescription: 'Kadar dibaca langsung dari logam, tanpa merusak emas Anda.',
        eyebrow: 'Uji Kadar XRF',
        title: 'Kemurnian yang bisa',
        titleAccent: 'Anda lihat sendiri.',
        description:
          'Kami tidak meminta Anda percaya pada klaim. Setiap emas yang masuk ke Emaspedia diuji kadar dengan mesin XRF, dan hasilnya dapat Anda saksikan langsung di cabang.',
        points: [
          {
            id: 'xrf-pt-1',
            title: 'Akurasi kadar',
            description:
              'Mesin XRF membaca komposisi logam mulia dan perhiasan hingga kadar sepersekian persen.',
            enabled: true,
          },
          {
            id: 'xrf-pt-2',
            title: 'Tanpa merusak emas',
            description:
              'Pengujian non-destruktif — bentuk, berat, dan kilau koleksi Anda tetap utuh setelah diuji.',
            enabled: true,
          },
          {
            id: 'xrf-pt-3',
            title: 'Hasil di depan Anda',
            description:
              'Pengujian dilakukan saat Anda berada di cabang, dan hasilnya menjadi dasar perhitungan buyback.',
            enabled: true,
          },
        ],
        primaryCtaLabel: 'Uji di Cabang Terdekat',
        primaryCtaHref: '/lokasi-cabang',
        secondaryCtaLabel: 'Tanya Advisor',
        secondaryCtaHref: '/kontak',
      },
      visionMission: {
        eyebrow: 'Visi & Misi',
        title: 'Arah yang kami jaga.',
        description:
          'Bukan sekadar menjadi besar, tetapi menjadi tempat yang layak dipercaya untuk nilai keluarga.',
        visionLabel: 'Visi',
        visionText:
          'Menjadi rumah emas paling dipercaya di Indonesia — tempat setiap keluarga dapat menyimpan dan mewariskan nilai dengan tenang.',
        missionLabel: 'Misi',
        missions: [
          {
            id: 'mission-1',
            text: 'Menyediakan emas bersertifikat dengan proses verifikasi yang jelas dan dapat dipertanggungjawabkan.',
            enabled: true,
          },
          {
            id: 'mission-2',
            text: 'Menghadirkan pengalaman membeli dan menjual emas yang tenang, personal, dan bebas tekanan.',
            enabled: true,
          },
          {
            id: 'mission-3',
            text: 'Mendampingi pelanggan memahami emas sebagai bagian dari perencanaan nilai jangka panjang.',
            enabled: true,
          },
        ],
      },
      valuesSection: {
        eyebrow: 'Nilai Perusahaan',
        title: 'Empat prinsip yang\ntidak kami',
        titleAccent: 'kompromikan.',
        description:
          'Nilai-nilai ini menjadi dasar setiap keputusan — dari memilih pemasok hingga menyusun kalimat dalam halaman ini.',
        items: [
          {
            id: 'about-val-1',
            icon: 'Scale',
            title: 'Integritas',
            description:
              'Kami menyampaikan apa adanya — termasuk risiko, biaya, dan batasan dari setiap produk.',
            enabled: true,
          },
          {
            id: 'about-val-2',
            icon: 'Gem',
            title: 'Kemurnian',
            description:
              'Setiap gram diuji kadar dengan mesin XRF. Standar fine gold bukan slogan, melainkan proses yang kami jalankan.',
            enabled: true,
          },
          {
            id: 'about-val-3',
            icon: 'Eye',
            title: 'Transparansi',
            description:
              'Harga beli dan buyback ditampilkan terbuka. Tidak ada angka yang disembunyikan di balik kalimat.',
            enabled: true,
          },
          {
            id: 'about-val-4',
            icon: 'HeartHandshake',
            title: 'Warisan',
            description:
              'Kami membantu Anda membangun nilai yang dapat diteruskan, bukan sekadar transaksi sesaat.',
            enabled: true,
          },
        ],
      },
      journey: {
        eyebrow: 'Perjalanan Kami',
        title: 'Tumbuh perlahan,\nmenjaga',
        titleAccent: 'standar.',
        description:
          'Kami tidak mengejar jumlah cabang tercepat. Kami memilih tumbuh bersama kepercayaan pelanggan.',
        periodLabel: '2020 — 2026',
        milestones: [
          {
            id: 'ms-2020',
            year: '2020',
            title: 'Lahir di Seturan',
            description:
              'Emaspedia membuka cabang pertama di Seturan, Sleman, dengan satu prinsip: harga harus bisa dijelaskan.',
            enabled: true,
          },
          {
            id: 'ms-2022',
            year: '2022',
            title: 'Uji kadar XRF',
            description:
              'Kami menghadirkan mesin XRF agar setiap kadar emas dapat diverifikasi langsung di depan pelanggan, tanpa merusak koleksi.',
            enabled: true,
          },
          {
            id: 'ms-2023',
            year: '2023',
            title: 'Cabang Godean',
            description:
              'Cabang kedua hadir di Godean, memperluas layanan konsultasi privat dan buyback bagi pelanggan Sleman.',
            enabled: true,
          },
          {
            id: 'ms-2025',
            year: '2025',
            title: 'Magelang & Klaten',
            description:
              'Jaringan Emaspedia hadir di Magelang dan Klaten, memperluas layanan buyback emas & logam mulia di Jawa Tengah dan DIY.',
            enabled: true,
          },
          {
            id: 'ms-2026',
            year: '2026',
            title: 'Empat cabang, satu standar',
            description:
              'Hari ini, Emaspedia melayani empat cabang dengan standar uji kadar XRF serta buyback emas & logam mulia yang terpercaya.',
            enabled: true,
          },
        ],
      },
      commitment: {
        imageUrl: '',
        eyebrow: 'Komitmen Emaspedia',
        title: 'Emas terbaik tidak hanya dinilai dari kilaunya,',
        titleAccent: 'tetapi dari cara ia diperoleh.',
        description:
          'Kami menjaga rantai pasok, verifikasi, dan layanan purna jual dengan standar yang sama seperti kami memilih setiap koleksi.',
        ctaLabel: 'Mulai Konsultasi',
        ctaHref: '/kontak',
        badgeText: 'Uji Kadar XRF · 100%',
      },
    },

    branches: {
      hero: {
        eyebrow: 'Lokasi Cabang',
        breadcrumb: 'Lokasi Cabang',
        title: 'Cabang kami,\ndekat dengan',
        titleAccent: 'Anda.',
        description:
          'Cabang resmi Emaspedia di {branchNames}. Setiap kunjungan dapat dijadwalkan agar waktu Anda digunakan sebaik mungkin.',
        pills: [
          { id: 'br-pill-1', icon: 'MapPin', label: '{branchCount} cabang resmi', enabled: true },
          { id: 'br-pill-2', icon: 'Clock', label: 'Jam operasional per cabang', enabled: true },
        ],
      },
      flagshipCardLabel: 'Cabang Utama · Pusat',
      flagshipMapsLinkLabel: 'Buka Google Maps',
      mapCoordinates: '6°12′S 106°49′E',
      privateVisit: {
        eyebrow: 'Kunjungan Privat',
        title: 'Waktu Anda layak',
        titleAccent: 'mendapat perhatian penuh.',
        description:
          'Jadwalkan kunjungan dan tim kami akan menyiapkan koleksi yang sesuai dengan minat Anda. Tanpa antre, tanpa tekanan untuk membeli.',
        checklist: [
          { id: 'pv-chk-1', text: 'Ruang konsultasi privat', enabled: true },
          { id: 'pv-chk-2', text: 'Hasil uji XRF di depan Anda', enabled: true },
          { id: 'pv-chk-3', text: 'Layanan buyback hari yang sama', enabled: true },
        ],
        primaryCtaLabel: 'Jadwalkan Kunjungan',
        primaryCtaHref: '/kontak',
      },
      servicesSection: {
        eyebrow: 'Layanan Cabang',
        title: 'Lebih dari sekadar tempat membeli.',
        description:
          'Setiap cabang Emaspedia dirancang untuk memberikan pengalaman yang tenang, personal, dan terbukti kadar.',
        items: [
          {
            id: 'br-svc-1',
            icon: 'Sparkles',
            title: 'Konsultasi privat',
            description:
              'Ruang tenang untuk membahas tujuan, produk, dan alokasi emas bersama advisor.',
            enabled: true,
          },
          {
            id: 'br-svc-2',
            icon: 'ShieldCheck',
            title: 'Buyback di tempat',
            description:
              'Kadar diuji dengan mesin XRF dan penawaran nilai disampaikan transparan di depan Anda.',
            enabled: true,
          },
          {
            id: 'br-svc-3',
            icon: 'ScanLine',
            title: 'Uji kadar XRF',
            description:
              'Pengujian non-destruktif untuk logam mulia maupun perhiasan, hasilnya bisa langsung dilihat.',
            enabled: true,
          },
        ],
      },
    },

    testimonials: {
      hero: {
        eyebrow: 'Testimoni Pelanggan',
        breadcrumb: 'Testimoni',
        title: 'Kepercayaan yang\nhadir dari',
        titleAccent: 'pengalaman.',
        description:
          'Kami tidak meminta pelanggan untuk sekadar membeli. Kami ingin mereka merasa yakin. Inilah cerita mereka.',
        verifiedBadgeLabel: 'Pelanggan terverifikasi',
      },
      summaryTitle: 'Rating keseluruhan',
      summarySubtitle: 'Berdasarkan {reviewCount} ulasan terverifikasi',
      summaryFootnote: 'Ulasan dikumpulkan dari pelanggan cabang',
      stories: {
        eyebrow: 'Semua Cerita',
        title: 'Mereka yang telah mempercayakan nilainya.',
        description:
          'Setiap testimoni adalah pengingat bagi kami untuk terus menjaga standar — dari harga hingga pelayanan.',
      },
      bottomCta: {
        title: 'Sudah memiliki pengalaman dengan Emaspedia?',
        description: 'Ceritakan kepada kami. Masukan Anda membantu kami menjaga standar layanan.',
        ctaLabel: 'Bagikan Pengalaman',
        ctaHref: '/kontak',
      },
    },

    contact: {
      hero: {
        eyebrow: 'Kontak',
        breadcrumb: 'Kontak',
        title: 'Mari berbicara\ntentang',
        titleAccent: 'emas Anda.',
        description:
          'Pertanyaan tentang koleksi, buyback, atau perencanaan emas? Tim kami siap membantu dengan penjelasan yang tenang dan jelas.',
        pills: [
          { id: 'cnt-pill-1', icon: 'Clock', label: 'Respons dalam 1×24 jam kerja', enabled: true },
          { id: 'cnt-pill-2', icon: 'ShieldCheck', label: 'Konsultasi tanpa biaya', enabled: true },
        ],
      },
      socialTitle: 'Media Sosial',
      socialSubtitle: 'Ikuti koleksi dan kabar terbaru kami.',
      quickResponseTitle: 'Butuh respons lebih cepat?',
      quickResponsePrefix: 'Hubungi layanan pelanggan kami di',
      quickResponseSuffix: 'pada jam operasional.',
      mapCardEyebrow: 'Cabang Utama · Pusat',
      mapCardTitle: 'Kios Emaspedia Seturan',
      mapCardCtaLabel: 'Buka Google Maps',
      mapFootnote: 'Tombol di atas membuka lokasi Kios Emaspedia Seturan langsung di Google Maps.',
      form: {
        eyebrow: 'Formulir Kontak',
        title: 'Ada yang bisa kami bantu?',
        badge: 'Terhubung ke Tim',
        consentText:
          'Dengan mengirim pesan, Anda menyetujui penggunaan data untuk keperluan respons oleh advisor Emaspedia.',
        submitLabel: 'Kirim Pesan',
        successTitle: 'Terima kasih, {firstName}.',
        successBody:
          'Pesan Anda telah diteruskan ke dashboard tim Emaspedia. Advisor kami akan meninjau dan merespons melalui nomor WhatsApp yang Anda berikan.',
        successBadge: 'Terkirim ke sistem Emaspedia',
        successResetLabel: 'Tulis Pesan Lain',
      },
    },

    notFound: {
      eyebrow: 'Halaman tidak ditemukan',
      code: '404',
      title: 'Sepertinya halaman ini telah berpindah.',
      description:
        'Tautan yang Anda tuju tidak tersedia. Mari kembali dan temukan informasi harga emas atau koleksi Emaspedia lainnya.',
      primaryCtaLabel: 'Kembali ke Beranda',
      primaryCtaHref: '/',
      secondaryCtaLabel: 'Lihat Harga Emas',
      secondaryCtaHref: '/harga-emas',
      contactPrefix: 'Atau kunjungi',
      contactLinkLabel: 'halaman kontak',
      contactLinkHref: '/kontak',
      contactSuffix: 'untuk berbicara dengan tim kami.',
    },
  },
});

const VALID_SECTION_ID_SET = new Set<string>(HOME_SECTION_IDS);

function reconcileHomeSections(remoteSections: unknown): HomeSectionEntry[] {
  if (!Array.isArray(remoteSections)) {
    return deepClone(DEFAULT_SITE_CUSTOMIZATION.home.sections);
  }

  const seen = new Set<string>();
  const result: HomeSectionEntry[] = [];

  for (let i = 0; i < remoteSections.length; i += 1) {
    const entry = remoteSections[i];
    if (!isPlainObject(entry) || typeof entry.id !== 'string') {
      continue;
    }
    if (!VALID_SECTION_ID_SET.has(entry.id) || seen.has(entry.id)) {
      continue;
    }
    seen.add(entry.id);
    result.push({
      id: entry.id as HomeSectionId,
      enabled: typeof entry.enabled === 'boolean' ? entry.enabled : true,
    });
  }

  const defaults = DEFAULT_SITE_CUSTOMIZATION.home.sections;
  for (let i = 0; i < defaults.length; i += 1) {
    const fallback = defaults[i];
    if (!seen.has(fallback.id)) {
      result.push({ id: fallback.id, enabled: fallback.enabled });
    }
  }

  return result;
}

function mergeNode<T>(defaultVal: T, remoteVal: unknown): T {
  if (Array.isArray(defaultVal)) {
    return (Array.isArray(remoteVal) ? deepClone(remoteVal) : deepClone(defaultVal)) as unknown as T;
  }

  if (isPlainObject(defaultVal)) {
    const source = isPlainObject(remoteVal) ? remoteVal : null;
    const merged: Record<string, unknown> = {};
    const keys = Object.keys(defaultVal);
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      merged[key] = mergeNode(
        (defaultVal as Record<string, unknown>)[key],
        source ? source[key] : undefined,
      );
    }
    return merged as T;
  }

  if (typeof defaultVal === 'number') {
    return (
      typeof remoteVal === 'number' && Number.isFinite(remoteVal) ? remoteVal : defaultVal
    ) as unknown as T;
  }

  if (typeof remoteVal === typeof defaultVal) {
    return remoteVal as T;
  }

  return defaultVal;
}

/**
 * Deeply merges a remote customization payload over `DEFAULT_SITE_CUSTOMIZATION`.
 *
 * - Plain objects merge recursively over defaults.
 * - Arrays: if remote provides a real array, it replaces the default array (cloned);
 *   otherwise the default array is used.
 * - `home.sections` is reconciled: keeps stored valid order & enabled flags, drops
 *   unknown or duplicate section IDs, and appends any missing default section IDs.
 * - Tolerates `null`, `undefined`, `{}`, and unexpected/garbage types without throwing.
 */
export function mergeSiteCustomization(remote: unknown): SiteCustomization {
  const merged = mergeNode(DEFAULT_SITE_CUSTOMIZATION, remote);
  merged.schemaVersion = DEFAULT_SITE_CUSTOMIZATION.schemaVersion;
  const remoteSections =
    isPlainObject(remote) && isPlainObject(remote.home) ? remote.home.sections : undefined;
  merged.home.sections = reconcileHomeSections(remoteSections);
  return merged;
}

/**
 * Replaces `{key}` tokens in `template` using values from `vars`.
 * Unknown tokens (or `undefined`/`null` values) are left intact.
 */
export function fillTemplate(
  template: string | null | undefined,
  vars?: Record<string, string | number | boolean | null | undefined> | null,
): string {
  if (template === null || template === undefined) {
    return '';
  }
  const str = String(template);
  if (!vars || typeof vars !== 'object') {
    return str;
  }
  return str.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(vars, key)) {
      return match;
    }
    const val = vars[key];
    if (val === undefined || val === null) {
      return match;
    }
    return String(val);
  });
}
