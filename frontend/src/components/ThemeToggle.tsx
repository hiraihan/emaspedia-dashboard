import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Moon, Palette, Sun } from 'lucide-react';
import {
  THEME_OPTIONS,
  getThemeOption,
  type ThemeMode,
  type ThemeOption,
} from '../hooks/useTheme';

export interface ThemeToggleProps {
  theme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  compact?: boolean;
  align?: 'left' | 'right';
}

type PolarityFilter = 'all' | 'light' | 'dark';

const LIGHT_THEMES = THEME_OPTIONS.filter((t) => t.polarity === 'light');
const DARK_THEMES = THEME_OPTIONS.filter((t) => t.polarity === 'dark');

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0;
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  return (Math.max(lumA, lumB) + 0.05) / (Math.min(lumA, lumB) + 0.05);
}

function isLightHex(hex: string): boolean {
  return relativeLuminance(hex) > 0.36;
}

function MiniThemeTile({ option }: { option: ThemeOption }) {
  const [sidebar, canvas, accent, secondary] = option.swatches;
  const sidebarIsLight = isLightHex(sidebar);
  const isDarkTheme = option.polarity === 'dark';
  const sidebarDotColor = contrastRatio(accent, sidebar) >= 2.8 ? accent : canvas;

  return (
    <span
      aria-hidden="true"
      className="relative w-12 h-9 rounded-md overflow-hidden shrink-0 flex border shadow-2xs"
      style={{
        backgroundColor: canvas,
        borderColor: isDarkTheme ? 'rgba(255,255,255,0.20)' : 'rgba(24,24,27,0.18)',
      }}
    >
      {/* Contrasting sidebar strip */}
      <span
        className="w-[13px] h-full shrink-0 flex flex-col items-center gap-[2.5px] py-1.5 border-r"
        style={{
          backgroundColor: sidebar,
          borderColor: sidebarIsLight ? 'rgba(24,24,27,0.18)' : 'rgba(255,255,255,0.16)',
        }}
      >
        <span
          className="block w-1.5 h-1.5 rounded-full"
          style={{
            backgroundColor: sidebarDotColor,
            boxShadow: sidebarIsLight
              ? '0 0 0 0.5px rgba(24,24,27,0.14)'
              : '0 0 0 0.5px rgba(255,255,255,0.16)',
          }}
        />
        <span
          className="block w-2 h-[2px] rounded-full"
          style={{
            backgroundColor: sidebarIsLight ? 'rgba(24,24,27,0.56)' : 'rgba(255,255,255,0.58)',
          }}
        />
        <span
          className="block w-2 h-[2px] rounded-full"
          style={{
            backgroundColor: sidebarIsLight ? 'rgba(24,24,27,0.32)' : 'rgba(255,255,255,0.34)',
          }}
        />
      </span>

      {/* Tinted canvas + ribbon + elevated card preview */}
      <span className="flex-1 flex flex-col p-[3px] gap-[3px]">
        <span
          className="block h-[2px] w-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${accent} 0%, ${secondary} 100%)`,
          }}
        />
        <span
          className="flex-1 rounded-[3px] p-[3px] flex flex-col justify-between border"
          style={{
            backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.88)',
            borderColor: isDarkTheme ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.09)',
          }}
        >
          <span
            className="block h-[3px] w-4 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <span className="flex items-center gap-[2.5px]">
            <span
              className="block h-[2.5px] flex-1 rounded-full opacity-75"
              style={{ backgroundColor: accent }}
            />
            <span
              className="block h-[2.5px] w-2.5 rounded-full"
              style={{ backgroundColor: secondary }}
            />
          </span>
        </span>
      </span>
    </span>
  );
}

export function ThemeToggle({
  theme,
  onSelectTheme,
  compact = false,
  align = 'right',
}: ThemeToggleProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<PolarityFilter>('all');
  const [shiftX, setShiftX] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const activeOption = getThemeOption(theme);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Keep popover safely within horizontal viewport bounds on every screen width
  useLayoutEffect(() => {
    if (!open) {
      setShiftX(0);
      return;
    }

    const updateClamp = () => {
      const el = popoverRef.current;
      if (!el) return;
      const prevTransform = el.style.transform;
      el.style.transform = 'translateX(0px)';
      const rect = el.getBoundingClientRect();
      el.style.transform = prevTransform;

      const gutter = 16;
      let nextShift = 0;
      if (rect.left < gutter) {
        nextShift = gutter - rect.left;
      } else if (rect.right > window.innerWidth - gutter) {
        nextShift = window.innerWidth - gutter - rect.right;
      }
      setShiftX(Math.round(nextShift));
    };

    updateClamp();
    window.addEventListener('resize', updateClamp);
    return () => window.removeEventListener('resize', updateClamp);
  }, [open, align]);

  const handleToggleOpen = () => {
    setOpen((prev) => {
      if (!prev) {
        setFilter('all');
      }
      return !prev;
    });
  };

  const handleFilterChange = (nextFilter: PolarityFilter) => {
    setFilter(nextFilter);
    scrollBodyRef.current?.scrollTo({ top: 0 });
  };

  const handleSelect = (next: ThemeMode) => {
    onSelectTheme(next);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const filterTabs: { id: PolarityFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Semua', count: THEME_OPTIONS.length },
    { id: 'light', label: 'Terang', count: LIGHT_THEMES.length },
    { id: 'dark', label: 'Gelap', count: DARK_THEMES.length },
  ];

  const renderGridSection = (title: string, items: ThemeOption[]) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between px-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-faint">
          {title}
        </p>
        <span className="text-[10px] font-mono text-fg-faint">{items.length}</span>
      </div>
      <div
        role="radiogroup"
        aria-label={title}
        className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
      >
        {items.map((option) => {
          const isActive = option.id === theme;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              data-theme-option={option.id}
              onClick={() => handleSelect(option.id)}
              className={`group w-full flex items-start gap-2.5 p-2 rounded-xl text-left transition-all border focus:outline-none focus:ring-2 focus:ring-ring-accent/30 ${
                isActive
                  ? 'bg-accent-soft border-accent-border text-accent-ink shadow-xs'
                  : 'bg-surface border-edge-subtle text-fg hover:bg-surface-hover hover:border-edge-strong'
              }`}
            >
              <MiniThemeTile option={option} />

              <span className="flex-1 min-w-0">
                <span className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-xs font-semibold leading-tight truncate ${
                      isActive ? 'text-accent-ink' : 'text-fg'
                    }`}
                  >
                    {option.label}
                  </span>
                  {isActive && (
                    <span className="w-4 h-4 rounded-full bg-accent-solid text-accent-solid-fg inline-flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </span>

                <span
                  title={option.subtitle}
                  className={`block text-[10px] leading-snug truncate mt-0.5 ${
                    isActive ? 'text-accent-ink/80' : 'text-fg-muted'
                  }`}
                >
                  {option.subtitle}
                </span>

                <span className="mt-1.5 flex items-center gap-1.5 min-w-0">
                  {/* Crisp 4-swatch color strip */}
                  <span
                    aria-hidden="true"
                    className="inline-flex h-2 w-12 rounded-full overflow-hidden ring-1 ring-black/15 dark:ring-white/20 shrink-0"
                  >
                    {option.swatches.map((swatch, idx) => (
                      <span
                        key={`${option.id}-strip-${idx}`}
                        className="flex-1 h-full"
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </span>

                  {option.canvaSource ? (
                    <span
                      title={`Canva: ${option.canvaSource.name} (${option.canvaSource.hexes.join(', ')})`}
                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-medium leading-none truncate border ${
                        isActive
                          ? 'bg-surface/80 text-accent-ink border-accent-border'
                          : 'bg-surface-inset text-fg-muted border-edge-subtle'
                      }`}
                    >
                      <span className="truncate">{option.canvaSource.name}</span>
                    </span>
                  ) : (
                    <span
                      className={`text-[9.5px] font-medium leading-none truncate ${
                        isActive ? 'text-accent-ink/75' : 'text-fg-faint'
                      }`}
                    >
                      {option.id === 'light' || option.id === 'dark' ? 'Klasik' : 'Emaspedia'}
                    </span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Pilih tema warna (aktif: ${activeOption.label})`}
        title={`Tema aktif: ${activeOption.label}`}
        className={`inline-flex items-center gap-2 h-9 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus:outline-none focus:ring-2 focus:ring-ring-accent/25 focus:border-ring-accent ${
          open
            ? 'bg-accent-soft border-accent-border text-accent-ink'
            : 'bg-surface border-edge text-fg-secondary hover:bg-surface-hover hover:text-fg hover:border-edge-strong'
        }`}
      >
        <span
          aria-hidden="true"
          className="inline-flex h-3.5 w-10 rounded-[4px] overflow-hidden ring-1 ring-black/15 dark:ring-white/25 shrink-0"
        >
          {activeOption.swatches.map((swatch, index) => (
            <span
              key={`${activeOption.id}-${swatch}-${index}`}
              className="flex-1 h-full"
              style={{ backgroundColor: swatch }}
            />
          ))}
        </span>
        {!compact && <span className="hidden sm:inline">{activeOption.label}</span>}
        <ChevronDown
          className={`w-3.5 h-3.5 text-fg-faint transition-transform duration-150 ${
            open ? 'rotate-180 text-accent' : ''
          }`}
        />
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Pilihan tema warna dashboard"
          style={shiftX !== 0 ? { transform: `translateX(${shiftX}px)` } : undefined}
          className={`absolute top-full mt-2 z-50 w-[min(560px,calc(100vw-2rem))] max-h-[calc(100vh-5.5rem)] flex flex-col overflow-hidden bg-surface-elevated border border-edge rounded-xl card-elevated shadow-2xl ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {/* Sticky Header + Polarity Filter Tabs */}
          <div className="sticky top-0 z-10 shrink-0 px-3.5 pt-3 pb-2.5 bg-surface-elevated border-b border-edge-subtle space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-md bg-accent-soft border border-accent-border text-accent inline-flex items-center justify-center shrink-0">
                  <Palette className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-fg leading-tight">
                    Tema Warna Dashboard
                  </span>
                  <span className="block text-[10px] text-fg-faint leading-tight truncate">
                    Aktif: {activeOption.label}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-accent-soft text-accent-ink border border-accent-border shrink-0">
                {THEME_OPTIONS.length} tema
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Filter tema berdasarkan mode"
              className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-surface-inset border border-edge-subtle"
            >
              {filterTabs.map((tab) => {
                const isSelected = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-polarity-filter={tab.id}
                    onClick={() => handleFilterChange(tab.id)}
                    className={`inline-flex items-center justify-center gap-1.5 h-7 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-accent-solid text-accent-solid-fg shadow-xs'
                        : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
                    }`}
                  >
                    {tab.id === 'light' && <Sun className="w-3 h-3 shrink-0" />}
                    {tab.id === 'dark' && <Moon className="w-3 h-3 shrink-0" />}
                    <span>{tab.label}</span>
                    <span
                      className={`inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded-full text-[10px] font-mono ${
                        isSelected
                          ? 'bg-black/15 text-accent-solid-fg'
                          : 'bg-surface text-fg-faint border border-edge-subtle'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable 2-column theme grid */}
          <div
            ref={scrollBodyRef}
            className="flex-1 min-h-0 max-h-[min(540px,76vh)] overflow-y-auto overscroll-contain scroll-smooth p-2.5 space-y-3"
          >
            {(filter === 'all' || filter === 'light') &&
              renderGridSection('Tema Terang', LIGHT_THEMES)}
            {filter === 'all' && <div className="border-t border-edge-subtle" />}
            {(filter === 'all' || filter === 'dark') &&
              renderGridSection('Tema Gelap', DARK_THEMES)}
          </div>
        </div>
      )}
    </div>
  );
}
