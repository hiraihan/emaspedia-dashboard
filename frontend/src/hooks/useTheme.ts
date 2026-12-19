import { useCallback, useEffect, useState } from 'react';

export type ThemeMode =
  | 'light'
  | 'dark'
  | 'ivory'
  | 'sage'
  | 'emerald'
  | 'sapphire'
  | 'burgundy';

export type ThemePolarity = 'light' | 'dark';

export interface ThemeChartTokens {
  grid: string;
  tick: string;
  primary: string;
  secondary: string;
  bar: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipFg: string;
}

export interface ThemeOption {
  id: ThemeMode;
  label: string;
  subtitle: string;
  polarity: ThemePolarity;
  swatches: [string, string, string];
  chart: ThemeChartTokens;
}

export const THEME_OPTIONS: readonly ThemeOption[] = [
  {
    id: 'light',
    label: 'Terang',
    subtitle: 'Alabaster & emas antik',
    polarity: 'light',
    swatches: ['#FAFAF9', '#FFFFFF', '#966A1E'],
    chart: {
      grid: '#E4E4E7',
      tick: '#696972',
      primary: '#966A1E',
      secondary: '#52525B',
      bar: '#B4832C',
      tooltipBg: '#FFFFFF',
      tooltipBorder: '#E4E4E7',
      tooltipFg: '#18181B',
    },
  },
  {
    id: 'ivory',
    label: 'Gading Hangat',
    subtitle: 'Linen gading & perunggu',
    polarity: 'light',
    swatches: ['#F6F1E7', '#FCF9F2', '#8C5A2B'],
    chart: {
      grid: '#DDD0B8',
      tick: '#6D5C49',
      primary: '#8C5A2B',
      secondary: '#6B5A45',
      bar: '#A96F37',
      tooltipBg: '#FCF9F2',
      tooltipBorder: '#DDD0B8',
      tooltipFg: '#241D15',
    },
  },
  {
    id: 'sage',
    label: 'Zamrud Tenang',
    subtitle: 'Botani sejuk & giok tua',
    polarity: 'light',
    swatches: ['#F2F5F2', '#FAFDFB', '#1F6B50'],
    chart: {
      grid: '#CBD7CE',
      tick: '#50685D',
      primary: '#1F6B50',
      secondary: '#9E7B2E',
      bar: '#2B8565',
      tooltipBg: '#FAFDFB',
      tooltipBorder: '#CBD7CE',
      tooltipFg: '#15241D',
    },
  },
  {
    id: 'dark',
    label: 'Gelap Emas',
    subtitle: 'Obsidian & emas sampanye',
    polarity: 'dark',
    swatches: ['#0E0D0B', '#161411', '#D4AF6A'],
    chart: {
      grid: '#2A241B',
      tick: '#A89F91',
      primary: '#D4AF6A',
      secondary: '#8E8475',
      bar: '#E5C478',
      tooltipBg: '#1A1712',
      tooltipBorder: '#3B3327',
      tooltipFg: '#F6F2EA',
    },
  },
  {
    id: 'emerald',
    label: 'Zamrud Malam',
    subtitle: 'Zamrud tua & emas hangat',
    polarity: 'dark',
    swatches: ['#0A1411', '#11201B', '#E3C57E'],
    chart: {
      grid: '#223A31',
      tick: '#96B2A6',
      primary: '#E3C57E',
      secondary: '#5FC49D',
      bar: '#C9A452',
      tooltipBg: '#152620',
      tooltipBorder: '#2B483D',
      tooltipFg: '#EDF5F1',
    },
  },
  {
    id: 'sapphire',
    label: 'Safir Malam',
    subtitle: 'Biru tengah malam & emas',
    polarity: 'dark',
    swatches: ['#0A0F1A', '#121B2E', '#E4BE77'],
    chart: {
      grid: '#24334F',
      tick: '#96A9CA',
      primary: '#E4BE77',
      secondary: '#7AA6F0',
      bar: '#CFA456',
      tooltipBg: '#162138',
      tooltipBorder: '#2F4266',
      tooltipFg: '#EDF2FA',
    },
  },
  {
    id: 'burgundy',
    label: 'Delima Velvet',
    subtitle: 'Burgundi beludru & emas mawar',
    polarity: 'dark',
    swatches: ['#140B0F', '#211319', '#E6AFA0'],
    chart: {
      grid: '#3E2430',
      tick: '#B898A5',
      primary: '#E6AFA0',
      secondary: '#D98AA7',
      bar: '#CF8F7E',
      tooltipBg: '#28171E',
      tooltipBorder: '#4F2E3D',
      tooltipFg: '#F7EEF1',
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

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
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
  return 'light';
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const themeOption = getThemeOption(theme);
  const isDark = themeOption.polarity === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme, isDark]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(isValidThemeMode(next) ? next : 'light');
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
