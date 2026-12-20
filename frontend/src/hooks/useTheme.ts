import { useCallback, useEffect, useState } from 'react';

export type ThemeMode =
  | 'light'
  | 'dark'
  | 'ivory'
  | 'sage'
  | 'emerald'
  | 'sapphire'
  | 'burgundy'
  | 'scarlet'
  | 'turquoise'
  | 'lavender'
  | 'sakura'
  | 'nordic'
  | 'ember'
  | 'canary'
  | 'chartreuse'
  | 'twilight'
  | 'orchid';

export type ThemePolarity = 'light' | 'dark';

export interface ThemeCanvaSource {
  name: string;
  url: string;
  hexes: [string, string, string, string];
}

export interface ThemeChartTokens {
  grid: string;
  tick: string;
  primary: string;
  secondary: string;
  bar: string;
  barSecondary: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipFg: string;
}

export interface ThemeOption {
  id: ThemeMode;
  label: string;
  subtitle: string;
  polarity: ThemePolarity;
  swatches: [string, string, string, string];
  canvaSource?: ThemeCanvaSource;
  chart: ThemeChartTokens;
}

export const DEFAULT_THEME: ThemeMode = 'light';

export const THEME_OPTIONS: readonly ThemeOption[] = [
  {
    id: 'light',
    label: 'Terang Klasik',
    subtitle: 'Alabaster bersih & emas antik',
    polarity: 'light',
    swatches: ['#FFFFFF', '#FAFAF9', '#8F631A', '#52525B'],
    chart: {
      grid: '#E4E4E7',
      tick: '#63636D',
      primary: '#8F631A',
      secondary: '#52525B',
      bar: '#B4832C',
      barSecondary: '#71717A',
      tooltipBg: '#FFFFFF',
      tooltipBorder: '#D4D4D8',
      tooltipFg: '#18181B',
    },
  },
  {
    id: 'dark',
    label: 'Gelap Emas',
    subtitle: 'Obsidian murni & emas sampanye',
    polarity: 'dark',
    swatches: ['#141210', '#0E0D0B', '#D8B36C', '#A89F91'],
    chart: {
      grid: '#2E281F',
      tick: '#9A9081',
      primary: '#D8B36C',
      secondary: '#A89F91',
      bar: '#E5C478',
      barSecondary: '#8F8576',
      tooltipBg: '#1F1C17',
      tooltipBorder: '#42392B',
      tooltipFg: '#F6F2EA',
    },
  },
  {
    id: 'ivory',
    label: 'Gading Rempah',
    subtitle: 'Espresso tua, perkamen & kayu manis',
    polarity: 'light',
    swatches: ['#3D2414', '#EFE0C6', '#9A4719', '#6B5062'],
    chart: {
      grid: '#D0B68C',
      tick: '#6D513B',
      primary: '#9A4719',
      secondary: '#6B5062',
      bar: '#BC5B24',
      barSecondary: '#85667B',
      tooltipBg: '#FFFDF8',
      tooltipBorder: '#B39362',
      tooltipFg: '#24160C',
    },
  },
  {
    id: 'sage',
    label: 'Botani Zaitun',
    subtitle: 'Hijau zaitun tua, lumut & linen herbal',
    polarity: 'light',
    swatches: ['#253A18', '#E6EFD8', '#406A1C', '#8E6B15'],
    chart: {
      grid: '#BDD0A4',
      tick: '#526B3E',
      primary: '#406A1C',
      secondary: '#8E6B15',
      bar: '#558728',
      barSecondary: '#B08922',
      tooltipBg: '#FCFDF9',
      tooltipBorder: '#9BB67B',
      tooltipFg: '#17240E',
    },
  },
  {
    id: 'emerald',
    label: 'Zamrud Tropis',
    subtitle: 'Hutan zamrud dalam & giok bercahaya',
    polarity: 'dark',
    swatches: ['#073626', '#0B241C', '#2ED693', '#7CE87E'],
    chart: {
      grid: '#215946',
      tick: '#7CBFA3',
      primary: '#34E59F',
      secondary: '#7CE87E',
      bar: '#25C887',
      barSecondary: '#67D669',
      tooltipBg: '#153D30',
      tooltipBorder: '#2E755D',
      tooltipFg: '#ECFBF4',
    },
  },
  {
    id: 'sapphire',
    label: 'Safir Tengah Malam',
    subtitle: 'Biru kobalt dalam & langit elektrik',
    polarity: 'dark',
    swatches: ['#0D2F63', '#0B1E3D', '#52A4FF', '#5CE1F5'],
    chart: {
      grid: '#244A8A',
      tick: '#84ACE0',
      primary: '#5CAEFF',
      secondary: '#5CE1F5',
      bar: '#4898F5',
      barSecondary: '#43CCE0',
      tooltipBg: '#173466',
      tooltipBorder: '#3362B0',
      tooltipFg: '#EEF5FF',
    },
  },
  {
    id: 'burgundy',
    label: 'Delima Beludru',
    subtitle: 'Anggur garnet tua & rubi karmin',
    polarity: 'dark',
    swatches: ['#4F1123', '#2C0A14', '#FF6B7F', '#F5B89A'],
    chart: {
      grid: '#6E233A',
      tick: '#C78DA0',
      primary: '#FF6B7F',
      secondary: '#F5B89A',
      bar: '#F2556C',
      barSecondary: '#E8A280',
      tooltipBg: '#471425',
      tooltipBorder: '#8A304C',
      tooltipFg: '#FDF0F3',
    },
  },
  {
    id: 'scarlet',
    label: 'Skarlet Klasik',
    subtitle: 'Merah skarlet, toska tua & krem antik',
    polarity: 'light',
    swatches: ['#961B15', '#FAF9E6', '#C72820', '#00756F'],
    canvaSource: {
      name: 'Varsity Brights',
      url: 'https://www.canva.com/colors/color-palettes/varsity-brights/',
      hexes: ['#7F662A', '#FBFBE3', '#00827B', '#DF362D'],
    },
    chart: {
      grid: '#D6D1AA',
      tick: '#695844',
      primary: '#C72820',
      secondary: '#00756F',
      bar: '#DF362D',
      barSecondary: '#00827B',
      tooltipBg: '#FFFFFF',
      tooltipBorder: '#B8B082',
      tooltipFg: '#211912',
    },
  },
  {
    id: 'turquoise',
    label: 'Laguna Toska',
    subtitle: 'Pirus laguna, kabut akuatik & flamingo',
    polarity: 'light',
    swatches: ['#1D4E54', '#D8F2F4', '#007885', '#C9244A'],
    canvaSource: {
      name: 'Lounging in Comfort',
      url: 'https://www.canva.com/colors/color-palettes/lounging-in-comfort/',
      hexes: ['#DCDED9', '#00C3D3', '#EE3A5F', '#356C72'],
    },
    chart: {
      grid: '#9FD1D7',
      tick: '#3B6B73',
      primary: '#007885',
      secondary: '#C9244A',
      bar: '#008B9A',
      barSecondary: '#E02E56',
      tooltipBg: '#FBFEFF',
      tooltipBorder: '#73B7BF',
      tooltipFg: '#0E262A',
    },
  },
  {
    id: 'lavender',
    label: 'Lavender Wisteria',
    subtitle: 'Ungu lilac lembut, wisteria & persik hangat',
    polarity: 'light',
    swatches: ['#3C1C5B', '#EDE0F7', '#6E30B8', '#BA4C29'],
    canvaSource: {
      name: 'Edible Pansies',
      url: 'https://www.canva.com/colors/color-palettes/edible-pansies/',
      hexes: ['#E1C2F0', '#F6F5F0', '#F89070', '#3C1C5B'],
    },
    chart: {
      grid: '#C9ADE0',
      tick: '#644487',
      primary: '#6E30B8',
      secondary: '#BA4C29',
      bar: '#8A4AD6',
      barSecondary: '#E06D4A',
      tooltipBg: '#FEFCFF',
      tooltipBorder: '#AC86CC',
      tooltipFg: '#211133',
    },
  },
  {
    id: 'sakura',
    label: 'Sakura Mekar',
    subtitle: 'Kelopak sakura, rosewood & biru periwinkle',
    polarity: 'light',
    swatches: ['#631B36', '#FCE4EE', '#C21C54', '#4E5B94'],
    canvaSource: {
      name: 'First Cherry Bloom',
      url: 'https://www.canva.com/colors/color-palettes/first-cherry-bloom/',
      hexes: ['#EEE5E0', '#989FC0', '#D5245F', '#591F20'],
    },
    chart: {
      grid: '#E5B0C7',
      tick: '#753E55',
      primary: '#C21C54',
      secondary: '#4E5B94',
      bar: '#D5245F',
      barSecondary: '#6E7BB8',
      tooltipBg: '#FFFDFE',
      tooltipBorder: '#D189A9',
      tooltipFg: '#290F1A',
    },
  },
  {
    id: 'nordic',
    label: 'Monokrom Nordik',
    subtitle: 'Perak baja arsitektural & grafit dingin',
    polarity: 'light',
    swatches: ['#C8D0DA', '#DFE4EA', '#2E3D4C', '#665A52'],
    canvaSource: {
      name: 'Future Monotone',
      url: 'https://www.canva.com/colors/color-palettes/future-monotone/',
      hexes: ['#EDEFF3', '#8B9496', '#796D64', '#4E433F'],
    },
    chart: {
      grid: '#B5C0CC',
      tick: '#546170',
      primary: '#2E3D4C',
      secondary: '#665A52',
      bar: '#4A5E72',
      barSecondary: '#796D64',
      tooltipBg: '#FAFBFD',
      tooltipBorder: '#92A1B2',
      tooltipFg: '#1B2128',
    },
  },
  {
    id: 'ember',
    label: 'Bara Vulkanik',
    subtitle: 'Oranye bara api, basal gelap & embun sejuk',
    polarity: 'dark',
    swatches: ['#451A0B', '#251009', '#FF6A2B', '#A5D4C2'],
    canvaSource: {
      name: 'Autumn Stroll',
      url: 'https://www.canva.com/colors/color-palettes/autumn-stroll/',
      hexes: ['#1C0601', '#E13D00', '#C1D5CA', '#B99D71'],
    },
    chart: {
      grid: '#662D1A',
      tick: '#C4957F',
      primary: '#FF7538',
      secondary: '#A5D4C2',
      bar: '#F55E1E',
      barSecondary: '#89C2AC',
      tooltipBg: '#401C11',
      tooltipBorder: '#823B23',
      tooltipFg: '#FFF3EC',
    },
  },
  {
    id: 'canary',
    label: 'Surya Sabak',
    subtitle: 'Kuning kenari elektrik, batu sabak & kirmizi',
    polarity: 'dark',
    swatches: ['#214247', '#15262B', '#F8DF2C', '#F25C68'],
    canvaSource: {
      name: 'Against Autumn Fields',
      url: 'https://www.canva.com/colors/color-palettes/against-autumn-fields/',
      hexes: ['#F8CF2C', '#15141A', '#335155', '#AB202A'],
    },
    chart: {
      grid: '#335B64',
      tick: '#83AEB5',
      primary: '#F8DF2C',
      secondary: '#F25C68',
      bar: '#E8CE1C',
      barSecondary: '#E04855',
      tooltipBg: '#233F46',
      tooltipBorder: '#447682',
      tooltipFg: '#F2FAFA',
    },
  },
  {
    id: 'chartreuse',
    label: 'Sitrus Limau',
    subtitle: 'Limau neon elektrik & umber zaitun gelap',
    polarity: 'dark',
    swatches: ['#313B0E', '#1B210B', '#C7EE26', '#EBF094'],
    canvaSource: {
      name: 'Citrus Treats',
      url: 'https://www.canva.com/colors/color-palettes/citrus-treats/',
      hexes: ['#787D12', '#567C09', '#BCC41C', '#EBF094'],
    },
    chart: {
      grid: '#4B5C20',
      tick: '#A5B876',
      primary: '#C7EE26',
      secondary: '#EBF094',
      bar: '#B5DB1A',
      barSecondary: '#D8DF6E',
      tooltipBg: '#2E3913',
      tooltipBorder: '#637A2A',
      tooltipFg: '#F7FBE8',
    },
  },
  {
    id: 'twilight',
    label: 'Senja Indigo',
    subtitle: 'Indigo senja, periwinkle & rembulan krem',
    polarity: 'dark',
    swatches: ['#2E2866', '#1E1A42', '#B19FF9', '#EAD59F'],
    canvaSource: {
      name: 'Twilight Leaf Cluster',
      url: 'https://www.canva.com/colors/color-palettes/twilight-leaf-cluster/',
      hexes: ['#EAD59F', '#B19FF9', '#4F476F', '#8490A0'],
    },
    chart: {
      grid: '#51438A',
      tick: '#A093CC',
      primary: '#B19FF9',
      secondary: '#EAD59F',
      bar: '#9E88F5',
      barSecondary: '#DFC582',
      tooltipBg: '#352A63',
      tooltipBorder: '#6958AD',
      tooltipFg: '#F5F2FF',
    },
  },
  {
    id: 'orchid',
    label: 'Anggrek Neon',
    subtitle: 'Plum malam, magenta elektrik & perak lilac',
    polarity: 'dark',
    swatches: ['#480952', '#26062E', '#F553C2', '#E4E2EA'],
    canvaSource: {
      name: 'Silently Perched',
      url: 'https://www.canva.com/colors/color-palettes/silently-perched/',
      hexes: ['#E4E2EA', '#2B003A', '#CC088A', '#2C2B27'],
    },
    chart: {
      grid: '#61217D',
      tick: '#BC8CC4',
      primary: '#F759C5',
      secondary: '#E4E2EA',
      bar: '#E838B0',
      barSecondary: '#C6C0D6',
      tooltipBg: '#3B104F',
      tooltipBorder: '#7D2E9E',
      tooltipFg: '#FAF2FC',
    },
  },
] as const;

const THEME_STORAGE_KEY = 'emaspedia_theme';

const VALID_THEMES = new Set<ThemeMode>(THEME_OPTIONS.map((option) => option.id));

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && VALID_THEMES.has(value as ThemeMode);
}

export function getThemeOption(theme: ThemeMode): ThemeOption {
  return THEME_OPTIONS.find((option) => option.id === theme) ?? THEME_OPTIONS[0];
}

export function applyTheme(theme: ThemeMode): void {
  const safeTheme = isValidThemeMode(theme) ? theme : DEFAULT_THEME;
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = safeTheme;
    if (getThemeOption(safeTheme).polarity === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, safeTheme);
    } catch {
      // Ignore storage errors
    }
  }
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeMode(saved)) {
      return saved;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_THEME;
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const themeOption = getThemeOption(theme);
  const isDark = themeOption.polarity === 'dark';

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(isValidThemeMode(next) ? next : DEFAULT_THEME);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (getThemeOption(prev).polarity === 'dark' ? 'light' : 'dark'));
  }, []);

  return {
    theme,
    themeOption,
    isDark,
    setTheme,
    toggleTheme,
    themes: THEME_OPTIONS,
  };
}
