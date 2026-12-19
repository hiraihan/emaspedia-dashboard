import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  THEME_OPTIONS,
  getThemeOption,
  type ThemeMode,
  type ThemeOption,
} from '../hooks/useTheme';

interface ThemeToggleProps {
  theme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  compact?: boolean;
  align?: 'left' | 'right';
}

const LIGHT_THEMES = THEME_OPTIONS.filter((t) => t.polarity === 'light');
const DARK_THEMES = THEME_OPTIONS.filter((t) => t.polarity === 'dark');

function MiniThemeTile({ option }: { option: ThemeOption }) {
  const [canvas, surface, accent] = option.swatches;
  return (
    <span
      aria-hidden="true"
      className="relative w-10 h-6 rounded-[5px] overflow-hidden shrink-0 flex border"
      style={{
        backgroundColor: canvas,
        borderColor: option.polarity === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(24,24,27,0.14)',
      }}
    >
      <span
        className="w-3 h-full shrink-0 border-r"
        style={{
          backgroundColor: surface,
          borderColor: option.polarity === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(24,24,27,0.08)',
        }}
      />
      <span className="flex-1 flex flex-col justify-center gap-0.5 px-1">
        <span
          className="block h-1 w-4 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <span
          className="block h-0.5 w-3 rounded-full opacity-55"
          style={{ backgroundColor: accent }}
        />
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
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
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

  const handleSelect = (next: ThemeMode) => {
    onSelectTheme(next);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const renderGroup = (title: string, items: ThemeOption[]) => (
    <div className="space-y-0.5">
      <p className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-faint">
        {title}
      </p>
      {items.map((option) => {
        const isActive = option.id === theme;
        return (
          <button
            key={option.id}
            type="button"
            role="menuitemradio"
            aria-checked={isActive}
            onClick={() => handleSelect(option.id)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors border ${
              isActive
                ? 'bg-accent-soft border-accent-border text-accent-ink'
                : 'border-transparent text-fg-secondary hover:bg-surface-hover hover:text-fg'
            }`}
          >
            <MiniThemeTile option={option} />
            <span className="flex-1 min-w-0">
              <span className="block text-xs font-medium leading-tight truncate">
                {option.label}
              </span>
              <span
                className={`block text-[10px] leading-tight truncate mt-0.5 ${
                  isActive ? 'text-accent-ink/80' : 'text-fg-faint'
                }`}
              >
                {option.subtitle}
              </span>
            </span>
            <span className="w-4 h-4 flex items-center justify-center shrink-0">
              {isActive && <Check className="w-3.5 h-3.5 text-accent" />}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Pilih tema warna (aktif: ${activeOption.label})`}
        title={`Tema aktif: ${activeOption.label}`}
        className={`inline-flex items-center gap-2 h-9 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus:outline-none focus:ring-2 focus:ring-ring-accent/25 focus:border-ring-accent ${
          open
            ? 'bg-accent-soft border-accent-border text-accent-ink'
            : 'bg-surface border-edge text-fg-secondary hover:bg-surface-hover hover:text-fg hover:border-edge-strong'
        }`}
      >
        <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
          {activeOption.swatches.map((swatch, index) => (
            <span
              key={`${activeOption.id}-${swatch}-${index}`}
              className="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 dark:ring-white/25"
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
          role="menu"
          aria-label="Pilihan tema warna dashboard"
          className={`absolute top-full mt-2 z-50 w-[268px] max-w-[calc(100vw-2rem)] bg-surface-elevated border border-edge rounded-xl p-1.5 card-elevated shadow-xl ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-edge-subtle">
            <span className="text-[11px] font-semibold text-fg">Tema Warna</span>
            <span className="text-[10px] font-mono text-fg-faint">
              {activeOption.polarity === 'dark' ? 'Gelap' : 'Terang'} · 7 opsi
            </span>
          </div>

          <div className="max-h-[min(70vh,420px)] overflow-y-auto py-0.5 space-y-1">
            {renderGroup('Tema Terang', LIGHT_THEMES)}
            <div className="mx-2 my-1 border-t border-edge-subtle" />
            {renderGroup('Tema Gelap', DARK_THEMES)}
          </div>
        </div>
      )}
    </div>
  );
}
