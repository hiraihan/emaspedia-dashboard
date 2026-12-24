import React, { forwardRef, useEffect, useId, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Compass,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FileCheck,
  Gem,
  Gift,
  Globe,
  HandCoins,
  Heart,
  HeartHandshake,
  HelpCircle,
  Image as ImageIcon,
  ImageOff,
  Info,
  Layers,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Moon,
  Navigation,
  Percent,
  Phone,
  Plus,
  Quote,
  RotateCcw,
  Scale,
  ScanLine,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { MediaPreset } from '../../types/dashboard';
import { CMS_ICON_NAMES } from '../../data/siteCustomization';
import { publicAssetUrl } from '../../utils/assets';
import {
  THEME_OPTIONS,
  getThemeOption,
  type ThemeMode,
  type ThemeOption,
} from '../../hooks/useTheme';

/* -------------------------------------------------------------------------- */
/* URL Validation Helpers                                                     */
/* -------------------------------------------------------------------------- */

const UNSAFE_URL_SCHEME_RE = /^\s*(javascript|vbscript|data\s*:\s*text\/html)/i;

export function isUnsafeUrl(value: string): boolean {
  return UNSAFE_URL_SCHEME_RE.test(value);
}

export function validateSafeUrl(
  value: string,
  options?: { allowEmpty?: boolean; allowRelative?: boolean; label?: string }
): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return options?.allowEmpty === false
      ? `${options?.label ?? 'URL'} tidak boleh kosong.`
      : undefined;
  }
  if (isUnsafeUrl(trimmed)) {
    return 'URL tidak diizinkan (skema berbahaya seperti javascript: ditolak).';
  }
  const allowRelative = options?.allowRelative !== false;
  if (
    allowRelative &&
    (trimmed.startsWith('/') || trimmed.startsWith('#'))
  ) {
    return undefined;
  }
  if (/^(https?:\/\/|tel:|mailto:)/i.test(trimmed)) {
    return undefined;
  }
  return allowRelative
    ? 'Gunakan URL lengkap (https://...) atau path internal (/contoh).'
    : 'Gunakan URL lengkap yang diawali https:// atau http://.';
}

/* -------------------------------------------------------------------------- */
/* Field (shadcn-style Field anatomy with label, description, error, counter) */
/* -------------------------------------------------------------------------- */

export interface FieldProps {
  label: string;
  htmlFor?: string;
  description?: string;
  error?: string;
  required?: boolean;
  charCount?: number;
  maxChars?: number;
  recommendedMaxChars?: number;
  orientation?: 'vertical' | 'horizontal';
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function Field({
  label,
  htmlFor,
  description,
  error,
  required,
  charCount,
  maxChars,
  recommendedMaxChars,
  orientation = 'vertical',
  action,
  className = '',
  children,
}: FieldProps) {
  const hasCounter = typeof charCount === 'number';
  const counterTarget = maxChars ?? recommendedMaxChars;
  const isOverHardMax = typeof maxChars === 'number' && (charCount ?? 0) > maxChars;
  const isOverRecommended =
    !isOverHardMax &&
    typeof recommendedMaxChars === 'number' &&
    (charCount ?? 0) > recommendedMaxChars;

  const counterTone = isOverHardMax
    ? 'text-danger font-semibold'
    : isOverRecommended
      ? 'text-accent-ink font-medium'
      : 'text-fg-faint';

  if (orientation === 'horizontal') {
    return (
      <div
        data-invalid={Boolean(error) || undefined}
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="min-w-0 space-y-0.5">
          <label
            htmlFor={htmlFor}
            className="text-xs font-medium text-fg-secondary inline-flex items-center gap-1"
          >
            <span>{label}</span>
            {required && <span className="text-danger" aria-hidden="true">*</span>}
          </label>
          {description && (
            <p className="text-[11px] text-fg-muted leading-relaxed">{description}</p>
          )}
          {error && (
            <p role="alert" className="text-[11px] font-medium text-danger">
              {error}
            </p>
          )}
        </div>
        <div className="shrink-0">{children}</div>
      </div>
    );
  }

  return (
    <div
      data-invalid={Boolean(error) || undefined}
      className={`space-y-1.5 min-w-0 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium text-fg-secondary"
        >
          {label}
          {required && <span className="text-danger ml-0.5" aria-hidden="true">*</span>}
        </label>
        <div className="flex items-center gap-2">
          {action}
          {hasCounter && (
            <span className={`text-[11px] font-mono tabular-nums ${counterTone}`}>
              {charCount}
              {counterTarget ? `/${counterTarget}` : ' karakter'}
            </span>
          )}
        </div>
      </div>
      {children}
      {description && !error && (
        <p className="text-[11px] text-fg-muted leading-relaxed">{description}</p>
      )}
      {error && (
        <p role="alert" className="text-[11px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* TextInput & TextArea                                                       */
/* -------------------------------------------------------------------------- */

export interface TextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  leftIcon?: React.ReactNode;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { value, onChange, invalid, leftIcon, className = '', type = 'text', ...rest },
  ref
) {
  const borderClass = invalid
    ? 'border-danger-border focus:border-danger focus:ring-danger/20'
    : 'border-edge focus:border-ring-accent focus:ring-ring-accent/20';

  if (leftIcon) {
    return (
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-fg-faint"
        >
          {leftIcon}
        </span>
        <input
          ref={ref}
          type={type}
          value={value}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full h-9 pl-9 pr-3 text-sm bg-surface-input border ${borderClass} text-fg placeholder:text-fg-faint rounded-lg transition-colors focus:outline-none focus:ring-2 disabled:opacity-55 disabled:cursor-not-allowed ${className}`}
          {...rest}
        />
      </div>
    );
  }

  return (
    <input
      ref={ref}
      type={type}
      value={value}
      aria-invalid={invalid || undefined}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full h-9 px-3 text-sm bg-surface-input border ${borderClass} text-fg placeholder:text-fg-faint rounded-lg transition-colors focus:outline-none focus:ring-2 disabled:opacity-55 disabled:cursor-not-allowed ${className}`}
      {...rest}
    />
  );
});

export interface TextAreaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { value, onChange, invalid, className = '', rows = 3, ...rest },
  ref
) {
  const borderClass = invalid
    ? 'border-danger-border focus:border-danger focus:ring-danger/20'
    : 'border-edge focus:border-ring-accent focus:ring-ring-accent/20';

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      aria-invalid={invalid || undefined}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full p-3 text-sm bg-surface-input border ${borderClass} text-fg placeholder:text-fg-faint rounded-lg leading-relaxed transition-colors resize-y focus:outline-none focus:ring-2 disabled:opacity-55 disabled:cursor-not-allowed ${className}`}
      {...rest}
    />
  );
});

/* -------------------------------------------------------------------------- */
/* Toggle (accessible role="switch" with aria-checked)                        */
/* -------------------------------------------------------------------------- */

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  ariaLabel?: string;
  disabled?: boolean;
  id?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  ariaLabel,
  disabled = false,
  id,
  size = 'md',
  className = '',
}: ToggleProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;

  const trackDims = size === 'sm' ? 'h-4.5 w-8' : 'h-5 w-9';
  const thumbDims = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  const thumbTranslate =
    size === 'sm'
      ? checked
        ? 'translate-x-4 bg-accent-solid-fg'
        : 'translate-x-0.5 bg-fg-muted'
      : checked
        ? 'translate-x-4.5 bg-accent-solid-fg'
        : 'translate-x-0.5 bg-fg-muted';

  const switchButton = (
    <button
      id={switchId}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={!label ? ariaLabel : undefined}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={`relative inline-flex ${trackDims} shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 disabled:cursor-not-allowed ${
        checked
          ? 'bg-accent-solid border-accent-solid'
          : 'bg-surface-inset border-edge-strong'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block ${thumbDims} transform rounded-full transition-transform ${thumbTranslate}`}
      />
    </button>
  );

  if (!label) {
    return switchButton;
  }

  return (
    <div className={`flex items-start justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <label
          htmlFor={switchId}
          className="text-sm font-medium text-fg cursor-pointer select-none"
        >
          {label}
        </label>
        {description && (
          <p className="text-xs text-fg-muted mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>
      <div className="pt-0.5 shrink-0">{switchButton}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* SectionCard (collapsible accordion with aria-expanded, badges, reset)      */
/* -------------------------------------------------------------------------- */

export interface SectionCardBadge {
  label: string;
  tone?: 'neutral' | 'accent' | 'positive' | 'danger';
}

export interface SectionCardProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  badges?: SectionCardBadge[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  enabled?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
  enabledLabel?: string;
  onReset?: () => void;
  resetLabel?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

const BADGE_TONE_CLASSES: Record<NonNullable<SectionCardBadge['tone']>, string> = {
  neutral: 'bg-surface-inset text-fg-muted border-edge',
  accent: 'bg-accent-soft text-accent-ink border-accent-border',
  positive: 'bg-positive-soft text-positive border-positive-border',
  danger: 'bg-danger-soft text-danger border-danger-border',
};

export function SectionCard({
  title,
  description,
  icon,
  badges = [],
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  enabled,
  onEnabledChange,
  enabledLabel,
  onReset,
  resetLabel = 'Kembalikan Default',
  headerActions,
  children,
  className = '',
}: SectionCardProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const headerId = useId();
  const panelId = useId();

  const toggleOpen = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  const isDisabledSection = enabled === false;

  return (
    <section
      className={`bg-surface border border-edge rounded-xl overflow-hidden card-elevated transition-opacity ${
        isDisabledSection ? 'opacity-85' : ''
      } ${className}`}
    >
      <div className="px-4 sm:px-5 py-3.5 bg-card-header border-b border-edge-subtle flex flex-wrap items-center justify-between gap-3">
        <button
          id={headerId}
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={toggleOpen}
          className="flex-1 min-w-[200px] flex items-center gap-3 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent rounded-lg py-0.5 -ml-1 pl-1"
        >
          <span
            aria-hidden="true"
            className={`w-6 h-6 rounded-md bg-surface-inset border border-edge flex items-center justify-center text-fg-muted group-hover:text-fg transition-transform shrink-0 ${
              isOpen ? 'rotate-180 text-accent-ink border-accent-border bg-accent-soft' : ''
            }`}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </span>

          {icon && (
            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-lg bg-accent-soft border border-accent-border text-accent-ink flex items-center justify-center shrink-0"
            >
              {icon}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-fg truncate">{title}</h3>
              {isDisabledSection && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-full border bg-surface-inset text-fg-faint border-edge">
                  <EyeOff className="w-2.5 h-2.5" />
                  Tersembunyi
                </span>
              )}
              {badges.map((badge, idx) => (
                <span
                  key={`${badge.label}-${idx}`}
                  className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium rounded-full border ${
                    BADGE_TONE_CLASSES[badge.tone ?? 'neutral']
                  }`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
            {description && (
              <p className="text-xs text-fg-muted mt-0.5 line-clamp-1">{description}</p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {headerActions}

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              title={`Kembalikan ${title} ke bawaan`}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
            >
              <RotateCcw className="w-3.5 h-3.5 text-fg-muted" />
              <span className="hidden sm:inline">{resetLabel}</span>
            </button>
          )}

          {typeof enabled === 'boolean' && onEnabledChange && (
            <div className="flex items-center gap-2 pl-2 border-l border-edge-subtle">
              <span className="text-[11px] font-medium text-fg-muted hidden md:inline">
                {enabledLabel ?? (enabled ? 'Tampil' : 'Sembunyi')}
              </span>
              <Toggle
                checked={enabled}
                onChange={onEnabledChange}
                ariaLabel={`Tampilkan bagian ${title}`}
                size="sm"
              />
            </div>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={headerId}
          className="p-4 sm:p-5 space-y-5 bg-surface"
        >
          {isDisabledSection && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-surface-inset border border-edge text-xs text-fg-muted">
              <EyeOff className="w-4 h-4 shrink-0 text-fg-faint" />
              <span>
                Bagian ini sedang disembunyikan dari website publik. Anda tetap dapat mengedit kontennya; validasi kolom dilewati selama bagian disembunyikan.
              </span>
            </div>
          )}
          {children}
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* ArrayItemsEditor<T> (Payload RowLabel + Puck defaultItemProps pattern)     */
/* -------------------------------------------------------------------------- */

export interface ArrayItemBase {
  id: string;
  enabled?: boolean;
}

export interface ArrayItemsEditorProps<T extends ArrayItemBase> {
  items: T[];
  onChange: (nextItems: T[]) => void;
  createDefaultItem: (index: number) => T;
  getRowLabel: (item: T, index: number) => string;
  getRowSubtitle?: (item: T, index: number) => string | undefined;
  renderItem: (
    item: T,
    index: number,
    updateItem: (patch: Partial<T> | ((prev: T) => T)) => void
  ) => React.ReactNode;
  addLabel?: string;
  emptyMessage?: string;
  itemNoun?: string;
  supportsEnabled?: boolean;
  allowDuplicate?: boolean;
  allowAddRemove?: boolean;
  maxItems?: number;
  minItems?: number;
  defaultExpandedIds?: string[];
}

export function ArrayItemsEditor<T extends ArrayItemBase>({
  items,
  onChange,
  createDefaultItem,
  getRowLabel,
  getRowSubtitle,
  renderItem,
  addLabel = 'Tambah Item',
  emptyMessage = 'Belum ada item. Klik tombol di bawah untuk menambahkan.',
  itemNoun = 'item',
  supportsEnabled = true,
  allowDuplicate = true,
  allowAddRemove = true,
  maxItems,
  minItems = 0,
  defaultExpandedIds = [],
}: ArrayItemsEditorProps<T>) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(defaultExpandedIds)
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleUpdate = (index: number, patch: Partial<T> | ((prev: T) => T)) => {
    const next = items.map((entry, i) => {
      if (i !== index) return entry;
      return typeof patch === 'function' ? patch(entry) : { ...entry, ...patch };
    });
    onChange(next);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  const handleAdd = () => {
    if (typeof maxItems === 'number' && items.length >= maxItems) return;
    const created = createDefaultItem(items.length);
    const existingIds = new Set(items.map((item) => item.id));
    let safeId = created.id || `${itemNoun}-${Date.now()}`;
    while (existingIds.has(safeId)) {
      safeId = `${created.id || itemNoun}-${Math.random().toString(36).slice(2, 6)}`;
    }
    const itemWithUniqueId: T = { ...created, id: safeId };
    onChange([...items, itemWithUniqueId]);
    setExpandedIds((prev) => new Set(prev).add(safeId));
  };

  const handleDuplicate = (index: number) => {
    if (typeof maxItems === 'number' && items.length >= maxItems) return;
    const source = items[index];
    const existingIds = new Set(items.map((item) => item.id));
    let copyId = `${source.id}-salinan`;
    let suffix = 2;
    while (existingIds.has(copyId)) {
      copyId = `${source.id}-salinan-${suffix++}`;
    }
    const cloned: T = {
      ...(typeof structuredClone === 'function'
        ? structuredClone(source)
        : (JSON.parse(JSON.stringify(source)) as T)),
      id: copyId,
    };
    const next = [...items];
    next.splice(index + 1, 0, cloned);
    onChange(next);
    setExpandedIds((prev) => new Set(prev).add(copyId));
  };

  const handleDelete = (index: number) => {
    if (items.length <= minItems) return;
    const removed = items[index];
    const next = items.filter((_, i) => i !== index);
    onChange(next);
    setConfirmDeleteId(null);
    setExpandedIds((prev) => {
      if (!prev.has(removed.id)) return prev;
      const copy = new Set(prev);
      copy.delete(removed.id);
      return copy;
    });
  };

  const canAdd =
    allowAddRemove && (typeof maxItems !== 'number' || items.length < maxItems);
  const canDelete = allowAddRemove && items.length > minItems;

  return (
    <div className="space-y-2.5">
      {items.length === 0 ? (
        <div className="px-4 py-6 rounded-lg border border-dashed border-edge-strong bg-surface-inset/60 text-center space-y-2">
          <p className="text-xs text-fg-muted">{emptyMessage}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => {
            const isExpanded = expandedIds.has(item.id);
            const isRowEnabled = item.enabled !== false;
            const rowTitle = getRowLabel(item, index) || `${itemNoun} #${index + 1}`;
            const rowSubtitle = getRowSubtitle?.(item, index);
            const isConfirmingDelete = confirmDeleteId === item.id;

            return (
              <div
                key={item.id}
                className={`rounded-lg border transition-colors ${
                  isExpanded
                    ? 'border-accent-border bg-surface'
                    : 'border-edge bg-surface-elevated'
                } ${!isRowEnabled ? 'opacity-75' : ''}`}
              >
                <div className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(item.id)}
                    className="flex-1 min-w-[160px] flex items-center gap-2.5 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent rounded-md py-0.5"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className={`w-4 h-4 shrink-0 text-fg-muted transition-transform ${
                        isExpanded ? 'rotate-180 text-accent-ink' : ''
                      }`}
                    />
                    <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-surface-inset border border-edge text-fg-faint shrink-0">
                      #{index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-fg truncate">
                          {rowTitle}
                        </span>
                        {supportsEnabled && !isRowEnabled && (
                          <span className="px-1.5 py-0.2 text-[10px] font-medium rounded-full bg-surface-inset border border-edge text-fg-faint shrink-0">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      {rowSubtitle && (
                        <p className="text-[11px] text-fg-muted truncate">{rowSubtitle}</p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {supportsEnabled && (
                      <div className="mr-1">
                        <Toggle
                          checked={isRowEnabled}
                          onChange={(checked) =>
                            handleUpdate(index, { enabled: checked } as Partial<T>)
                          }
                          ariaLabel={`Aktifkan ${rowTitle}`}
                          size="sm"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => handleMove(index, -1)}
                      aria-label={`Pindah ${rowTitle} ke atas`}
                      title="Pindah ke atas"
                      className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-muted hover:text-fg disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === items.length - 1}
                      onClick={() => handleMove(index, 1)}
                      aria-label={`Pindah ${rowTitle} ke bawah`}
                      title="Pindah ke bawah"
                      className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-muted hover:text-fg disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    {allowDuplicate && canAdd && (
                      <button
                        type="button"
                        onClick={() => handleDuplicate(index)}
                        aria-label={`Duplikasi ${rowTitle}`}
                        title="Duplikasi item"
                        className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-muted hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {canDelete &&
                      (isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1 ml-1 pl-1.5 border-l border-edge">
                          <button
                            type="button"
                            onClick={() => handleDelete(index)}
                            className="h-7 px-2 text-[11px] font-semibold rounded-md bg-danger-soft text-danger border border-danger-border hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-danger"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-7 px-2 text-[11px] font-medium rounded-md border border-edge bg-surface text-fg-muted hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Hapus ${rowTitle}`}
                          title="Hapus item"
                          className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-edge bg-surface hover:bg-danger-soft hover:border-danger-border text-fg-muted hover:text-danger transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-danger"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-3.5 py-3.5 border-t border-edge-subtle bg-surface-inset/35 space-y-3.5">
                    {renderItem(item, index, (patch) => handleUpdate(index, patch))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canAdd && (
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1.5 h-8.5 px-3 text-xs font-medium rounded-lg border border-dashed border-accent-border bg-accent-soft/60 hover:bg-accent-soft text-accent-ink transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
        >
          <Plus className="w-3.5 h-3.5" />
          {addLabel}
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MediaPicker (presets + custom URL + live preview + fallback + reset '')    */
/* -------------------------------------------------------------------------- */

export interface MediaPickerProps {
  value: string;
  onChange: (nextUrl: string) => void;
  mediaPresets: MediaPreset[];
  label?: string;
  description?: string;
  defaultLabel?: string;
  defaultPreviewUrl?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  skipValidation?: boolean;
}

function PresetThumbnail({ preset, active, onSelect }: {
  preset: MediaPreset;
  active: boolean;
  onSelect: () => void;
}) {
  const [broken, setBroken] = useState(false);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`group relative flex flex-col rounded-lg overflow-hidden border text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
        active
          ? 'border-accent-border bg-accent-soft ring-1 ring-ring-accent/40'
          : 'border-edge bg-surface hover:border-edge-strong hover:bg-surface-hover'
      }`}
    >
      <div className="relative h-14 w-full bg-surface-inset overflow-hidden flex items-center justify-center">
        {!broken ? (
          <img
            src={publicAssetUrl(preset.url)}
            alt={preset.label}
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
          />
        ) : (
          <ImageOff className="w-4 h-4 text-fg-faint" aria-hidden="true" />
        )}
        {active && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 w-4.5 h-4.5 rounded-full bg-accent-solid text-accent-solid-fg flex items-center justify-center shadow-xs"
          >
            <Check className="w-2.5 h-2.5" />
          </span>
        )}
      </div>
      <span className="px-2 py-1 text-[10.5px] font-medium text-fg-secondary truncate w-full">
        {preset.label}
      </span>
    </button>
  );
}

export function MediaPicker({
  value,
  onChange,
  mediaPresets,
  label = 'Gambar',
  description,
  defaultLabel = 'Menggunakan gambar bawaan website',
  defaultPreviewUrl,
  placeholder = 'https://... atau /assets/images/...',
  error,
  disabled = false,
  skipValidation = false,
}: MediaPickerProps) {
  const inputId = useId();
  const [previewBroken, setPreviewBroken] = useState(false);
  const [defaultBroken, setDefaultBroken] = useState(false);

  const trimmed = value.trim();
  const urlValidationError =
    !skipValidation && trimmed ? validateSafeUrl(trimmed) : undefined;
  const displayError = skipValidation ? undefined : (error ?? urlValidationError);
  const canRenderCustomPreview = Boolean(trimmed) && !isUnsafeUrl(trimmed);

  useEffect(() => {
    setPreviewBroken(false);
  }, [trimmed]);

  useEffect(() => {
    setDefaultBroken(false);
  }, [defaultPreviewUrl]);

  return (
    <Field
      label={label}
      htmlFor={inputId}
      description={description}
      error={displayError}
      action={
        trimmed ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border border-edge bg-surface hover:bg-surface-hover text-fg-secondary hover:text-fg transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" />
            Pakai bawaan
          </button>
        ) : (
          <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-surface-inset border border-edge text-fg-faint">
            Bawaan aktif
          </span>
        )
      }
    >
      <div className="space-y-3 rounded-xl border border-edge bg-surface-elevated p-3">
        {/* Live Preview + URL Input */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative w-full sm:w-32 h-22 rounded-lg overflow-hidden border border-edge bg-surface-inset shrink-0 flex items-center justify-center">
            {canRenderCustomPreview ? (
              !previewBroken ? (
                <img
                  src={publicAssetUrl(trimmed)}
                  alt={label}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1 p-2 text-center text-danger">
                  <ImageOff className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[10px] font-medium leading-tight">
                    Gambar gagal dimuat
                  </span>
                </div>
              )
            ) : defaultPreviewUrl && !defaultBroken ? (
              <>
                <img
                  src={publicAssetUrl(defaultPreviewUrl)}
                  alt={defaultLabel}
                  referrerPolicy="no-referrer"
                  onError={() => setDefaultBroken(true)}
                  className="w-full h-full object-cover opacity-85"
                />
                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 text-[9.5px] font-medium rounded bg-surface/90 text-fg border border-edge">
                  Bawaan
                </span>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-1 p-2 text-center text-fg-faint">
                <ImageIcon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] leading-tight">Gambar bawaan</span>
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <TextInput
              id={inputId}
              value={value}
              onChange={onChange}
              placeholder={placeholder}
              invalid={Boolean(displayError)}
              disabled={disabled}
            />
            <p className="text-[11px] text-fg-muted leading-snug">
              {trimmed
                ? previewBroken
                  ? 'Pratinjau tidak dapat dimuat. Pastikan URL gambar valid dan dapat diakses publik.'
                  : 'Menggunakan gambar kustom. Kosongkan atau klik "Pakai bawaan" untuk kembali ke aset asli.'
                : defaultLabel}
            </p>
          </div>
        </div>

        {/* Preset Thumbnails */}
        {mediaPresets.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-edge-subtle">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-fg-faint">
              Pilih dari galeri studio ({mediaPresets.length})
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {mediaPresets.map((preset) => (
                <PresetThumbnail
                  key={preset.id}
                  preset={preset}
                  active={trimmed === preset.url}
                  onSelect={() => {
                    if (!disabled) onChange(preset.url);
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </Field>
  );
}

/* -------------------------------------------------------------------------- */
/* IconSelect (Lucide icon map + searchable picker)                           */
/* -------------------------------------------------------------------------- */

function GoldBar({ className = 'w-4 h-4', ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M8.5 5h7l5.2 12.2a1.2 1.2 0 0 1-1.1 1.8H4.4a1.2 1.2 0 0 1-1.1-1.8z" />
      <path d="M6.5 10.5h11" />
    </svg>
  );
}

type CmsIconComponent = LucideIcon | React.ComponentType<React.SVGProps<SVGSVGElement>>;

export const CMS_ICON_MAP: Record<string, CmsIconComponent> = {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Crown,
  Eye,
  FileCheck,
  Gem,
  Gift,
  Globe,
  GoldBar,
  HandCoins,
  Heart,
  HeartHandshake,
  HelpCircle,
  Info,
  Layers,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Percent,
  Phone,
  Quote,
  RotateCcw,
  Scale,
  ScanLine,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Target,
  TrendingDown,
  TrendingUp,
  User,
  Wallet,
  Zap,
};

export function renderCmsIcon(name: string, className = 'w-4 h-4'): React.ReactNode {
  const Icon = CMS_ICON_MAP[name] ?? Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}

/* -------------------------------------------------------------------------- */
/* FieldsetGroup & TokenHint (Sanity-style fieldsets + token discovery)       */
/* -------------------------------------------------------------------------- */

export interface FieldsetGroupProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function FieldsetGroup({
  title,
  description,
  action,
  children,
  className = '',
}: FieldsetGroupProps) {
  return (
    <fieldset
      className={`rounded-xl border border-edge-subtle bg-surface-inset/40 p-3.5 sm:p-4 space-y-3.5 min-w-0 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-edge-subtle">
        <div className="min-w-0">
          <legend className="text-xs font-semibold uppercase tracking-wider text-fg-secondary">
            {title}
          </legend>
          {description && (
            <p className="text-[11px] text-fg-muted mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="space-y-3.5">{children}</div>
    </fieldset>
  );
}

export interface TokenHintProps {
  tokens: readonly { token: string; label: string }[];
  onInsert?: (token: string) => void;
  prefix?: string;
}

export function TokenHint({
  tokens,
  onInsert,
  prefix = 'Token dinamis:',
}: TokenHintProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-fg-muted">
      <span className="text-fg-faint font-medium">{prefix}</span>
      {tokens.map((t) =>
        onInsert ? (
          <button
            key={t.token}
            type="button"
            title={t.label}
            onClick={() => onInsert(t.token)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-accent-border bg-accent-soft text-accent-ink hover:bg-surface-active font-mono text-[10.5px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent"
          >
            <span>{t.token}</span>
            <span className="font-sans text-[10px] opacity-80">· {t.label}</span>
          </button>
        ) : (
          <span
            key={t.token}
            title={t.label}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-edge bg-surface-inset text-fg-secondary font-mono text-[10.5px]"
          >
            <span>{t.token}</span>
          </span>
        )
      )}
    </div>
  );
}

export interface IconSelectProps {
  value: string;
  onChange: (iconName: string) => void;
  iconNames?: readonly string[];
  label?: string;
  description?: string;
  disabled?: boolean;
}

export function IconSelect({
  value,
  onChange,
  iconNames = CMS_ICON_NAMES,
  label = 'Ikon',
  description,
  disabled = false,
}: IconSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerId = useId();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return iconNames;
    return iconNames.filter((name) => name.toLowerCase().includes(q));
  }, [iconNames, query]);

  const ActiveIcon = CMS_ICON_MAP[value] ?? Sparkles;

  return (
    <Field label={label} htmlFor={triggerId} description={description}>
      <div className="space-y-2">
        <button
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="w-full h-9 px-3 rounded-lg border border-edge bg-surface-input hover:bg-surface-hover text-fg text-sm flex items-center justify-between gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent disabled:opacity-55"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-accent-soft border border-accent-border text-accent-ink flex items-center justify-center shrink-0">
              <ActiveIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="font-mono text-xs truncate">{value || 'Sparkles'}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`w-4 h-4 text-fg-muted shrink-0 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div className="rounded-xl border border-edge bg-surface-elevated p-2.5 space-y-2 shadow-sm">
            <div className="flex items-center gap-1.5">
              <div className="flex-1">
                <TextInput
                  value={query}
                  onChange={setQuery}
                  placeholder="Cari nama ikon..."
                  leftIcon={<Search className="w-3.5 h-3.5" />}
                  aria-label="Cari ikon"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setQuery('');
                }}
                aria-label="Tutup pemilih ikon"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-edge bg-surface hover:bg-surface-hover text-fg-muted hover:text-fg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {filtered.length === 0 ? (
              <p className="text-xs text-fg-muted text-center py-3">
                Ikon tidak ditemukan.
              </p>
            ) : (
              <div
                role="radiogroup"
                aria-label="Daftar ikon"
                className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1.5 max-h-48 overflow-y-auto pr-0.5"
              >
                {filtered.map((name) => {
                  const IconComp = CMS_ICON_MAP[name] ?? Sparkles;
                  const isSelected = name === value;
                  return (
                    <button
                      key={name}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        onChange(name);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`flex flex-col items-center justify-center gap-1 p-2 rounded-lg border text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent ${
                        isSelected
                          ? 'bg-accent-soft border-accent-border text-accent-ink'
                          : 'bg-surface border-edge-subtle text-fg-secondary hover:bg-surface-hover hover:border-edge-strong hover:text-fg'
                      }`}
                    >
                      <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="text-[10px] font-mono truncate max-w-full">
                        {name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </Field>
  );
}

/* -------------------------------------------------------------------------- */
/* ThemeSelect (all 27 Canva themes from THEME_OPTIONS with swatches)         */
/* -------------------------------------------------------------------------- */

export interface ThemeSelectProps {
  value: string;
  onChange: (themeId: ThemeMode) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}

type ThemePolarityFilter = 'all' | 'light' | 'dark';

function ThemeCard({
  option,
  active,
  disabled,
  onSelect,
}: {
  option: ThemeOption;
  active: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      disabled={disabled}
      onClick={onSelect}
      className={`group w-full flex flex-col gap-2 p-2.5 rounded-xl border text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent disabled:opacity-55 ${
        active
          ? 'bg-accent-soft border-accent-border text-accent-ink shadow-xs'
          : 'bg-surface border-edge hover:bg-surface-hover hover:border-edge-strong text-fg'
      }`}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-1" aria-hidden="true">
          {option.swatches.map((hex, i) => (
            <span
              key={`${option.id}-sw-${i}`}
              className="w-4 h-4 rounded-full border border-edge-strong shrink-0"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>

        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-surface-inset border border-edge text-fg-muted shrink-0">
          {option.polarity === 'dark' ? (
            <Moon className="w-2.5 h-2.5" aria-hidden="true" />
          ) : (
            <Sun className="w-2.5 h-2.5" aria-hidden="true" />
          )}
          {option.polarity === 'dark' ? 'Gelap' : 'Terang'}
        </span>
      </div>

      <div className="flex items-start justify-between gap-2 w-full min-w-0">
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">{option.label}</div>
          <div className="text-[11px] text-fg-muted truncate mt-0.5">
            {option.subtitle}
          </div>
        </div>
        {active && (
          <span
            aria-hidden="true"
            className="w-5 h-5 rounded-full bg-accent-solid text-accent-solid-fg flex items-center justify-center shrink-0 mt-0.5"
          >
            <Check className="w-3 h-3" />
          </span>
        )}
      </div>
    </button>
  );
}

export function ThemeSelect({
  value,
  onChange,
  label = 'Tema Default Website Publik',
  description,
  disabled = false,
}: ThemeSelectProps) {
  const [filter, setFilter] = useState<ThemePolarityFilter>('all');
  const [search, setSearch] = useState('');

  const activeTheme = getThemeOption((value as ThemeMode) || 'dark');
  const lightCount = useMemo(
    () => THEME_OPTIONS.filter((t) => t.polarity === 'light').length,
    []
  );
  const darkCount = THEME_OPTIONS.length - lightCount;

  const visibleThemes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return THEME_OPTIONS.filter((opt) => {
      if (filter !== 'all' && opt.polarity !== filter) return false;
      if (!q) return true;
      return (
        opt.label.toLowerCase().includes(q) ||
        opt.subtitle.toLowerCase().includes(q) ||
        opt.id.toLowerCase().includes(q)
      );
    });
  }, [filter, search]);

  const tabs: { id: ThemePolarityFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Semua', count: THEME_OPTIONS.length },
    { id: 'dark', label: 'Gelap', count: darkCount },
    { id: 'light', label: 'Terang', count: lightCount },
  ];

  return (
    <Field
      label={label}
      description={description}
      action={
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent-ink">
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            {activeTheme.swatches.slice(0, 3).map((hex, i) => (
              <span
                key={`active-sw-${i}`}
                className="w-2.5 h-2.5 rounded-full border border-edge-strong"
                style={{ backgroundColor: hex }}
              />
            ))}
          </span>
          {activeTheme.label}
        </span>
      }
    >
      <div className="space-y-3 rounded-xl border border-edge bg-surface-elevated p-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-surface-inset border border-edge self-start">
            {tabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    active
                      ? 'bg-surface-elevated text-accent-ink border border-accent-border shadow-2xs'
                      : 'text-fg-muted hover:text-fg border border-transparent'
                  }`}
                >
                  {tab.label}{' '}
                  <span className="text-[10.5px] font-mono opacity-75">
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="w-full sm:w-52">
            <TextInput
              value={search}
              onChange={setSearch}
              placeholder="Cari tema..."
              leftIcon={<Search className="w-3.5 h-3.5" />}
              aria-label="Cari tema website"
            />
          </div>
        </div>

        {visibleThemes.length === 0 ? (
          <p className="text-xs text-fg-muted text-center py-6">
            Tidak ada tema yang cocok dengan "{search}".
          </p>
        ) : (
          <div
            role="radiogroup"
            aria-label={label}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto pr-0.5"
          >
            {visibleThemes.map((opt) => (
              <ThemeCard
                key={opt.id}
                option={opt}
                active={opt.id === activeTheme.id}
                disabled={disabled}
                onSelect={() => onChange(opt.id)}
              />
            ))}
          </div>
        )}
      </div>
    </Field>
  );
}
