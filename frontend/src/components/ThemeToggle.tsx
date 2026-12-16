import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  compact?: boolean;
}

export function ThemeToggle({ theme, onToggle, compact = false }: ThemeToggleProps) {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
      title={isDark ? 'Mode Terang' : 'Mode Gelap Emas'}
      className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-900 dark:bg-[#1D1A15] dark:border-[#D4AF6A]/30 dark:text-[#E5C478] dark:hover:bg-[#262118] dark:hover:border-[#D4AF6A]/50"
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-[#E5C478]" />
          {!compact && <span>Terang</span>}
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-[#966A1E]" />
          {!compact && <span>Gelap</span>}
        </>
      )}
    </button>
  );
}
