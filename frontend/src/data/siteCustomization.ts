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

export interface CmsFaqItem extends CmsToggleItem {
  question: string;
  answer: string;
}

export interface FooterLink extends CmsToggleItem {
  label: string;
  href: string;
}

export type FooterServiceLink = FooterLink;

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
  description: string;
  navTitle: string;
  contactTitle: string;
  navLinks: FooterLink[];
  secondaryLinks: FooterLink[];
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
  showChart: boolean;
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

export interface HomeFaqCustomization {
  eyebrow: string;
  title: string;
  items: CmsFaqItem[];
  closingNote: string;
  closingCtaLabel: string;
}

export interface HomeAboutPreviewCustomization {
  imageUrl: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  titleAccent: string;
  paragraph1: string;
  paragraph2: string;
  faq: HomeFaqCustomization;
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
  showChart: boolean;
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
  };
  servicesSection: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    description: string;
    items: CmsIconCardItem[];
    perks: CmsTextItem[];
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
    description:
      'Emaspedia rekomendasi dari tahun 2020. Tempat terpercaya, aman, nyaman, jual beli emas terdekat dengan harga berani paling tinggi menggunakan metode modern pengecekan penimbangan lebih detail dan akurat.',
    navTitle: 'Layanan Kami',
    contactTitle: 'Hubungi Kami',
    navLinks: [
      { id: 'fnav-home', label: 'Beranda Utama', href: '/', enabled: true },
      { id: 'fnav-gold-price', label: 'Harga Emas Hari Ini', href: '/harga-emas', enabled: true },
      { id: 'fnav-calculator', label: 'Kalkulator Emas', href: '/kalkulator', enabled: true },
      { id: 'fnav-testimoni', label: 'Testimoni', href: '/testimoni', enabled: true },
    ],
    secondaryLinks: [
      { id: 'fsec-branches', label: 'Lokasi Cabang Kami', href: '/lokasi-cabang', enabled: true },
      { id: 'fsec-contact', label: 'Kontak Kami', href: '/kontak', enabled: true },
      { id: 'fsec-about', label: 'Tentang Kami', href: '/tentang', enabled: true },
      { id: 'fsec-faq', label: 'Tanya Jawab Customer', href: '/#faq', enabled: true },
    ],
    showWatermark: true,
    watermarkText: 'EMASPEDIA',
    copyrightText: '© {year} Emaspedia. Seluruh hak cipta dilindungi.',
    bottomNote: '',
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
      kicker: 'Buyback Perhiasan Emas & Logam Mulia',
      imageUrl: '',
      imageAlt: 'Interior gerai Emaspedia dengan logo di dinding',
      primaryCtaHref: '#tabel-harga',
      secondaryCtaHref: '/kalkulator',
      tertiaryCtaLabel: 'Cek Lokasi Terdekat Kami',
      tertiaryCtaHref: '/lokasi-cabang',
      miniStats: [
        { id: 'hero-stat-fast', icon: 'Clock', value: 'Transaksi Cepat', label: '15 menit dana cair', enabled: true },
        {
          id: 'hero-stat-nosurat',
          icon: 'Gem',
          value: 'Emas & Logam Mulia',
          label: 'Terima segala jenis dan kondisi emas',
          enabled: true,
        },
        {
          id: 'hero-stat-price',
          icon: 'TrendingUp',
          value: 'Harga Tinggi',
          label: 'Bandingkan harga kami, dari tempat lain',
          enabled: true,
        },
        { id: 'hero-stat-xrf', icon: 'ScanLine', value: 'Mesin XRF', label: 'Metode cek kadar alat canggih', enabled: true },
        {
          id: 'hero-stat-trust',
          icon: 'Heart',
          value: 'Transparan Terpercaya',
          label: 'Pengecekan, timbang berat langsung di depan Anda',
          enabled: true,
        },
        {
          id: 'hero-stat-privacy',
          icon: 'ShieldCheck',
          value: 'Keamanan',
          label: 'Transaksi aman & nyaman',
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
    },

    pricePreview: {
      eyebrow: 'Harga Emas Hari Ini',
      title: 'Harga Emas Tertinggi Update Setiap Hari',
      titleAccent: '',
      description: 'Kami menampilkan harga beli perhiasan emas dan logam mulia dengan transparan.',
      highlights: [],
      featuredKaratIds: ['lm-antam-2026', 'k24', 'k22', 'k18'],
      ctaLabel: 'Lihat Semua Kadar',
      ctaHref: '/harga-emas',
      showChart: true,
      chartLabel: 'Emas 24K / gram',
      chartFootnote: '*Acuan harga resmi per gram dari dashboard Emaspedia.',
      tableEyebrow: 'Pricelist Update Hari Ini',
      tableTitle: 'Harga Emas Perhiasan & Logam Mulia',
      tableDescription:
        'Kami pastikan harga kami tertinggi dibandingkan tempat lain, negosiasikan apabila diperlukan.',
      tableDisclaimer:
        'Seluruh harga merupakan acuan per gram. Konfirmasi harga lebih lanjut dengan menghubungi admin Emaspedia.',
    },

    features: {
      eyebrow: 'Mengapa Mempercayakan Emaspedia',
      title: 'Kami Hadir Memberikan Nilai Lebih Tentang',
      titleAccent: 'Investasi, Jual & Beli Emas & Logam Mulia',
      description:
        'Emaspedia bukan hanya tentang jual beli emas tetapi kami memberikan edukasi saran investasi jangka panjang yang benar-benar aman dan menguntungkan buat Anda yang sedang merencanakan masa depan yang lebih baik',
      linkLabel: 'Selengkapnya',
      linkHref: '/tentang',
      spotlight: {
        icon: 'ScanLine',
        imageUrl: '',
        title: 'Mesin Canggih XRF Terbaru',
        description:
          'Pengecekan kadar di tempat. Kami menggunakan mesin XRF terbaru — lebih detail dan akurat, jadi hasil dari uji kadar emas Anda adalah nilai pasti, bukan ilmu perkiraan.',
        tags: [
          { id: 'spot-tag-1', label: 'XRF Analyzer', enabled: true },
          { id: 'spot-tag-2', label: 'Cek Kadar Gratis', enabled: true },
          { id: 'spot-tag-3', label: 'Tanpa Merusak Emas', enabled: true },
        ],
        footerCaption: 'Uji kadar akurat · gratis untuk Anda',
      },
      items: [
        {
          id: 'feat-price',
          icon: 'TrendingUp',
          title: 'Harga Tinggi 100% Tanpa Potongan',
          description:
            'Perhiasan dan emas Anda kami beli dengan harga tinggi sesuai pasaran kadar hari ini. Jika ada yang lebih tinggi dari kami, silakan negosiasikan langsung di kios cabang terdekat di kota Anda.',
          enabled: true,
        },
        {
          id: 'feat-trust',
          icon: 'Heart',
          title: 'Transparansi, Kepercayaan & Pengalaman',
          description:
            'Sudah lebih dari 6 tahun Emaspedia melayani customer, memberikan edukasi dan layanan bersama tim Emaspedia yang sangat paham dan mengenal arti sebuah nilai emas dan logam mulia.',
          enabled: true,
        },
        {
          id: 'feat-secure',
          icon: 'ShieldCheck',
          title: 'Keamanan & Kenyamanan',
          description:
            'Emaspedia berkomitmen memberikan rasa aman dan nyaman saat Anda bertransaksi dan berkunjung di kios-kios kami.',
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
        { id: 'calc-badge-2', icon: 'Gem', label: 'Standar kadar internasional dunia', enabled: true },
        { id: 'calc-badge-3', icon: 'Sparkles', label: 'Estimasi tanpa biaya', enabled: true },
      ],
      widgetKicker: 'Simulasi Nilai',
      widgetTitle: 'Kalkulator Emas',
      widgetBadge: 'Logam mulia & perhiasan',
      quickWeights: [0.5, 1, 2, 5, 10, 25, 50, 100],
      allowManualPrice: true,
      submitLabel: 'Hitung Estimasi',
      emptyTitle: 'Nilai Emas Anda',
      emptyDescription:
        'Pilih logam mulia atau perhiasan, isi berat, lalu tekan hitung untuk melihat estimasi.',
      whatsappCtaLabel: 'Konsultasi via WhatsApp',
      disclaimer:
        'Estimasi bukan penawaran final. Harga transaksi dikonfirmasi oleh advisor Emaspedia.',
    },

    aboutPreview: {
      imageUrl: '',
      imageAlt: 'Logo Emaspedia — buyback emas & logam mulia',
      eyebrow: 'Tentang Kami',
      title: 'Emaspedia Edukasi & Pusat',
      titleAccent: 'Jual Beli Emas Logam Mulia',
      paragraph1:
        'Emaspedia hadir untuk mempermudah, membantu, dan memberikan pengalaman dalam jual beli emas yang lebih baik.',
      paragraph2:
        'Dipercaya semua toko kami dari tahun 2020, terbukti memberikan nilai lebih, rasa aman, nyaman, dan kejujuran kepada semua customer kami.',
      faq: {
        eyebrow: 'FAQ',
        title: 'Tanya Jawab Yang Mungkin Bisa Membantu Calon Customer Kami',
        items: [
          {
            id: 'faq-1',
            question: 'Apakah Bisa Menjual Emas Tanpa Surat?',
            answer:
              'Iya, bisa. Semua jenis dan kondisi emas, dengan surat maupun tanpa surat, kami terima dengan harga tertinggi hari ini, 100% tanpa potongan.',
            enabled: true,
          },
          {
            id: 'faq-2',
            question: 'Apakah Emaspedia Menerima Batangan Logam Mulia Dan Perak Tanpa Surat?',
            answer:
              'Iya, sangat benar sekali. Kami menerima segala jenis batangan logam mulia berbagai merek dan perak dengan harga mengikuti pasaran emas dunia.',
            enabled: true,
          },
          {
            id: 'faq-3',
            question: 'Pengecekan Kadar Menggunakan Metode Apa?',
            answer:
              'Pengecekan kadar emas dan perak dilakukan di tempat. Kami menggunakan mesin XRF terbaru dengan tingkat akurasi tinggi, tanpa merusak logam tersebut.',
            enabled: true,
          },
          {
            id: 'faq-4',
            question: 'Apa Saja Syarat Menjual Emas Di Emaspedia?',
            answer:
              'Tentunya wajib membawa identitas diri, umur minimal 21 tahun, dan perhiasan emas atau logam mulia tersebut benar milik pribadi, bukan dari hasil kejahatan atau tindak kriminal.',
            enabled: true,
          },
          {
            id: 'faq-5',
            question: 'Bagaimana Untuk Pembayaran Saat Transaksi?',
            answer:
              'Setelah perhiasan dan logam mulia kita cek, kita timbang, lalu estimasi harga. Jika deal, uang langsung saat itu juga kita transfer ke nomor rekening sesuai dengan identitas diri sendiri yang Anda bawa.',
            enabled: true,
          },
          {
            id: 'faq-6',
            question: 'Apakah Bisa COD Untuk Proses Jual Emas?',
            answer:
              'Ya, sangat bisa. Bagi Anda yang sedang sibuk atau repot untuk keluar rumah, tim dari Emaspedia akan ke rumah Anda atau lokasi yang aman dan nyaman untuk bertransaksi emas sesuai dengan kesepakatan.',
            enabled: true,
          },
          {
            id: 'faq-7',
            question: 'Bisa Tebus Gadai Dan Jual Langsung?',
            answer:
              'Sangat bisa, dan itu membantu Anda jika perhiasan atau emas logam mulia masih di Pegadaian. Kita bantu tebus lalu dijual ke tempat kami. Jadi Anda tidak perlu mengeluarkan biaya untuk penebusan di Pegadaian.',
            enabled: true,
          },
        ],
        closingNote:
          'Ada pertanyaan lain yang mungkin masih perlu Anda tanyakan atau sampaikan dan komunikasikan kepada kami? Silakan hubungi admin dari Emaspedia sesuai lokasi cabang kami.',
        closingCtaLabel: 'Hubungi Admin',
      },
      primaryCtaLabel: 'Selengkapnya',
      primaryCtaHref: '/tentang',
      secondaryCtaLabel: 'Kunjungi Cabang',
      secondaryCtaHref: '/lokasi-cabang',
    },

    testimonials: {
      eyebrow: 'Testimoni Pelanggan',
      title: 'Kepercayaan Yang\nTumbuh Dari',
      titleAccent: 'Pengalaman.',
      description:
        'Cerita nyata dari mereka yang telah menjadikan Emaspedia bagian dari rencana dan momen berharga.',
      verifiedLabel: 'ulasan terverifikasi',
      linkLabel: 'Semua testimoni',
      linkHref: '/testimoni',
    },

    branches: {
      eyebrow: 'Lokasi Cabang',
      title: 'Kami Tunggu Kedatangan Anda Di',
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
      eyebrow: 'Kesimpulan',
      title: 'Lahir Tercipta Dari Kejujuran,',
      titleAccent: 'Kepercayaan Dan Nilai Dari Sebuah Pengalaman.',
      description:
        'Emaspedia sangat melarang keras dan tidak menerima emas perhiasan logam mulia dari tindak kejahatan.',
      primaryCtaLabel: 'Kontak Kami',
      primaryCtaHref: '/kontak',
      showPhoneCta: true,
      assurances: [],
    },
  },

  pages: {
    goldPrice: {
      hero: {
        eyebrow: 'Harga Emas Hari Ini',
        breadcrumb: 'Harga Emas',
        title: 'Harga Yang Jelas,\nUntuk Keputusan Yang',
        titleAccent: 'Tenang.',
        description:
          'Daftar lengkap harga beli per gram untuk seluruh seri Logam Mulia dan kadar Perhiasan resmi Emaspedia.',
        syncedPillLabel: 'Tersinkron dengan dashboard Emaspedia',
        fallbackPillLabel: 'Acuan harga Emaspedia per gram',
      },
      showChart: true,
      chartTitle: 'Pergerakan Harga · 24K / Gram',
      chartFootnote: 'Grafik pergerakan acuan 24K per gram untuk referensi pemantauan tren.',
      table: {
        eyebrow: 'Daftar Harga Lengkap',
        title: 'Harga Emas Per Kadar & Seri',
        description:
          'Seluruh seri Logam Mulia dan kadar Perhiasan per gram sesuai pembaruan resmi dari dashboard Emaspedia.',
        ctaLabel: 'Hitung nilai emas',
        ctaHref: '/kalkulator',
        disclaimer:
          'Seluruh harga merupakan acuan per gram. Konfirmasi harga lebih lanjut dengan menghubungi admin Emaspedia.',
      },
      infoCards: [
        {
          id: 'gp-info-buy',
          icon: 'TrendingUp',
          title: 'Harga Beli Per Gram',
          description:
            'Harga yang berlaku saat Anda membeli emas dari Emaspedia, sudah termasuk standar kualitas dan sertifikasi.',
          enabled: true,
        },
        {
          id: 'gp-info-update',
          icon: 'Clock',
          title: 'Waktu Pembaruan',
          description:
            'Acuan harga diperbarui secara berkala dari dashboard Emaspedia untuk menjaga transparansi di seluruh cabang.',
          enabled: true,
        },
      ],
      bottomCta: {
        title: 'Ingin Menghitung Nilai Emas Anda?',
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
        title: 'Nilai Emas Anda,\nDalam',
        titleAccent: 'Satu Perhitungan.',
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
            label: 'Acuan harga beli Emaspedia per gram',
            enabled: true,
          },
        ],
      },
      guideTitle: 'Panduan Singkat',
      steps: [
        {
          id: 'calc-step-1',
          title: 'Pilih Jenis Emas',
          description:
            'Logam mulia batangan (Antam, UBS, Harta) atau perhiasan sesuai kadar karat.',
          enabled: true,
        },
        {
          id: 'calc-step-2',
          title: 'Masukkan Berat',
          description: 'Tentukan berat dalam gram — boleh pakai koma, misalnya 10,5 gram.',
          enabled: true,
        },
        {
          id: 'calc-step-3',
          title: 'Lihat Estimasi',
          description: 'Nilai dihitung dari berat × harga acuan kategori yang Anda pilih.',
          enabled: true,
        },
      ],
      priceGuideTitle: 'Harga Beli Per Gram',
      priceGuideFootnote: 'Per gram · acuan Emaspedia',
      noteTitle: 'Catatan',
      noteBody:
        'Hasil kalkulator adalah estimasi untuk membantu perencanaan. Nilai transaksi final ditentukan setelah verifikasi fisik dan konfirmasi harga oleh advisor Emaspedia.',
      sidebarCtaLabel: 'Lihat Harga Emas',
      sidebarCtaHref: '/harga-emas',
      appraisalCta: {
        icon: 'ScanLine',
        title: 'Butuh Penilaian Yang Lebih Personal?',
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
        title: 'Emaspedia Edukasi & Pusat',
        titleAccent: 'Jual Beli Emas Logam Mulia',
        description:
          'Emaspedia hadir untuk mempermudah, membantu, dan memberikan pengalaman dalam jual beli emas yang lebih baik.',
      },
      servicesSection: {
        eyebrow: 'Layanan Kami',
        title: 'Emaspedia Tempat Jual Emas',
        titleAccent: 'Segala Kondisi',
        description:
          'Solusi cepat, mudah, aman, dan terpercaya untuk mengenal, menjual, membeli, dan edukasi tentang Perhiasan Emas dan Logam Mulia.',
        items: [
          {
            id: 'about-svc-1',
            icon: 'HandCoins',
            title: 'Terima Emas Segala Kondisi',
            description:
              'Kami menerima perhiasan emas rusak, patah, surat hilang dengan berbagai kondisi, 100% tanpa potongan.',
            enabled: true,
          },
          {
            id: 'about-svc-2',
            icon: 'GoldBar',
            title: 'Terima Emas Logam Mulia',
            description:
              'Kami melayani jual beli emas logam mulia berbagai merek Antam, UBS, Dinar, King Halim, dan ataupun tanpa merek tetap kita terima dengan harga tertinggi terbaik hari ini.',
            enabled: true,
          },
          {
            id: 'about-svc-3',
            icon: 'Gem',
            title: 'Terima Logam Perak / Silver',
            description:
              'Emaspedia juga menerima perhiasan dan batangan perak atau silver dengan berbagai kadar, kondisi surat maupun non-surat, dengan harga terbaik tertinggi sesuai pasaran hari ini.',
            enabled: true,
          },
          {
            id: 'about-svc-4',
            icon: 'Wallet',
            title: 'Bisa Tebus Gadai',
            description:
              'Emaspedia juga membantu Anda saat akan menjual perhiasan ataupun logam mulia, tetapi barang masih di Pegadaian. Bisa kita bantu tebuskan lalu dihitung untuk dijual di tempat kami.',
            enabled: true,
          },
          {
            id: 'about-svc-5',
            icon: 'ScanLine',
            title: 'Cek Kadar & Timbang Gratis',
            description:
              'Jangan kuatir, di tempat kami cek kadar dan timbang gratis. Jadi, sebelum memutuskan untuk menjual barang Anda, bisa dicek terlebih dahulu untuk mengetahui berat dan estimasi total nilai perhiasan dan logam mulia Anda.',
            enabled: true,
          },
          {
            id: 'about-svc-6',
            icon: 'Clock',
            title: 'Proses Transaksi 15 Menit',
            description:
              'Kami menjamin semua proses transaksi di tempat kami sangat cepat, aman, nyaman, dan akurat tanpa customer menunggu berjam-jam hanya untuk menjual emas dan logam mulia. Kurang lebih 15 menit transaksi dan proses uang cair langsung ke rekening Anda.',
            enabled: true,
          },
          {
            id: 'about-svc-7',
            icon: 'MapPin',
            title: 'COD ke Lokasi Anda',
            description:
              'Layanan yang sangat membantu bagi Anda yang mungkin sedang sibuk atau repot untuk keluar rumah. Kami, pihak dari Emaspedia, siap datang ke rumah Anda untuk proses transaksi jual emas.',
            enabled: true,
          },
          {
            id: 'about-svc-8',
            icon: 'ArrowLeftRight',
            title: 'Jual Beli Logam Mulia',
            description:
              'Emaspedia juga melayani jual dan beli berbagai merek logam mulia mulai dari Antam, UBS, dan merek lainnya.',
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
    },

    branches: {
      hero: {
        eyebrow: 'Lokasi Cabang',
        breadcrumb: 'Lokasi Cabang',
        title: 'Cabang Kami,\nDekat Dengan',
        titleAccent: 'Anda.',
        description:
          'Cabang resmi Emaspedia di {branchNames}. Setiap kunjungan dapat dijadwalkan agar waktu Anda digunakan sebaik mungkin.',
        pills: [
          { id: 'br-pill-1', icon: 'MapPin', label: '{branchCount} cabang resmi', enabled: true },
          { id: 'br-pill-2', icon: 'Clock', label: 'Jam operasional per cabang', enabled: true },
        ],
      },
    },

    testimonials: {
      hero: {
        eyebrow: 'Testimoni Pelanggan',
        breadcrumb: 'Testimoni',
        title: 'Kepercayaan Yang\nHadir Dari',
        titleAccent: 'Pengalaman.',
        description:
          'Ulasan review jujur dari para Customer kami, bukti dari Layanan Emaspedia yang selalu mengedepankan kualitas pelayanan bukan soal Keuntungan semata.',
        verifiedBadgeLabel: 'Pelanggan terverifikasi',
      },
      summaryTitle: 'Rating Keseluruhan',
      summarySubtitle: 'Berdasarkan {reviewCount} ulasan terverifikasi',
      summaryFootnote: 'Ulasan dikumpulkan dari pelanggan cabang',
      stories: {
        eyebrow: 'Semua Cerita',
        title: 'Mereka Yang Telah Mempercayakan Nilainya.',
        description:
          'Setiap testimoni adalah pengingat bagi kami untuk terus menjaga standar — dari harga hingga pelayanan.',
      },
      bottomCta: {
        title: 'Sudah Memiliki Pengalaman Dengan Emaspedia?',
        description: 'Ceritakan kepada kami. Masukan Anda membantu kami menjaga standar layanan.',
        ctaLabel: 'Bagikan Pengalaman',
        ctaHref: '/kontak',
      },
    },

    contact: {
      hero: {
        eyebrow: 'Kontak Emaspedia',
        breadcrumb: 'Kontak',
        title: 'Beritahukan Apa Yang',
        titleAccent: 'Bisa Kami Bantu',
        description:
          'Tim Berpengalaman dari Emaspedia sangat siap membantu kebutuhan Customer, Informasi Harga, Edukasi, Jual dan beli tentang Emas Perhiasan Logam Mulia.',
        pills: [
          { id: 'cnt-pill-1', icon: 'Clock', label: 'Respons Admin Cepat', enabled: true },
          { id: 'cnt-pill-2', icon: 'ShieldCheck', label: 'Konsultasi Gratis', enabled: true },
          { id: 'cnt-pill-3', icon: 'HeartHandshake', label: 'Admin Ramah dan Komunikatif', enabled: true },
        ],
      },
      socialTitle: 'Media Sosial',
      socialSubtitle: 'Ikuti Media Sosial Kami Untuk Mendapatkan Informasi Seputar Update Emas.',
      quickResponseTitle: 'Butuh Respons Lebih Cepat?',
      quickResponsePrefix: 'Hubungi layanan pelanggan kami di',
      quickResponseSuffix: 'pada jam operasional.',
      form: {
        eyebrow: 'Formulir Kontak',
        title: 'Ada Yang Bisa Kami Bantu?',
        badge: 'Terhubung ke Tim',
        consentText:
          'Dengan mengirim pesan, Anda menyetujui penggunaan data untuk keperluan respons oleh advisor Emaspedia.',
        submitLabel: 'Kirim Pesan',
        successTitle: 'Terima Kasih, {firstName}.',
        successBody:
          'Pesan Anda telah diteruskan ke dashboard tim Emaspedia. Advisor kami akan meninjau dan merespons melalui nomor WhatsApp yang Anda berikan.',
        successBadge: 'Terkirim ke sistem Emaspedia',
        successResetLabel: 'Tulis Pesan Lain',
      },
    },

    notFound: {
      eyebrow: 'Halaman tidak ditemukan',
      code: '404',
      title: 'Sepertinya Halaman Ini Telah Berpindah.',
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
