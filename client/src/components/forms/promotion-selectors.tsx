import * as React from 'react';
import { Plus, Trash2, GripVertical, Sparkles, Percent, Gift, Layers, ShoppingCart, BadgePercent } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { IconContainer } from '@/components/ui/icon-container';
import { cn } from '@/lib/utils';

/**
 * Promotion selection foundation (Step 08 will build on this).
 *
 * SAMPLE_PROMOTION_TYPES are development demonstration options for the
 * showcase only — NOT the production promotion knowledge base. Actual rules
 * and calculations arrive in later steps.
 */

export interface PromotionTypeOption {
  id: string;
  name: string;
  /** i18n key fragment for the short explanation. */
  descriptionKey: string;
  /** Lucide icon component. */
  icon: React.ComponentType<{ className?: string }>;
  category: string;
}

export const SAMPLE_PROMOTION_TYPES: PromotionTypeOption[] = [
  { id: 'combo-jimat', name: 'Combo Jimat', descriptionKey: 'combo', icon: Layers, category: 'combo' },
  { id: 'beli1-free1', name: 'Beli 1 Percuma 1', descriptionKey: 'bogo', icon: Gift, category: 'bundle' },
  { id: 'tambah-murah', name: 'Tambah Murah', descriptionKey: 'addon', icon: ShoppingCart, category: 'addon' },
  { id: 'beli-banyak', name: 'Beli Banyak, Jimat', descriptionKey: 'bulk', icon: BadgePercent, category: 'bulk' },
  { id: 'hadiah', name: 'Hadiah Percuma', descriptionKey: 'gift', icon: Percent, category: 'gift' },
];

export interface PromotionTypeSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Defaults to the sample development options. */
  options?: PromotionTypeOption[];
  placeholder?: string;
  className?: string;
}

/** Promotion dropdown showing name, icon, short explanation and category. */
export function PromotionTypeSelect({
  value,
  onValueChange,
  options = SAMPLE_PROMOTION_TYPES,
  placeholder = 'Pilih jenis promosi',
  className,
}: PromotionTypeSelectProps): JSX.Element {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger className={cn('min-h-14', className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="w-[22rem] max-w-[calc(100vw-32px)]">
        {options.map((option) => {
          const Icon = option.icon;
          return (
            <SelectItem key={option.id} value={option.id} className="min-h-16 py-2.5">
              <span className="flex items-center gap-3 py-0.5 text-left">
                <IconContainer variant="orange" size="sm">
                  <Icon aria-hidden />
                </IconContainer>
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{option.name}</span>
                  <span className="truncate text-caption text-muted-foreground">
                    {option.category}
                  </span>
                </span>
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

/* ── SearchableOptionList ────────────────────────────────────────────── */

export interface SearchableOption<T extends { id: string; label: string }> {
  option: T;
  selected: boolean;
}

export function SearchableOptionList<T extends { id: string; label: string }>({
  options,
  selectedIds,
  onToggle,
  emptyMessage = 'Tiada pilihan ditemui',
  className,
}: {
  options: T[];
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  emptyMessage?: string;
  className?: string;
}): JSX.Element {
  const [query, setQuery] = React.useState('');
  const filtered = options.filter((option) => option.label.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <input
        type="search"
        aria-label="Cari pilihan"
        placeholder="Cari..."
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="flex h-11 w-full rounded-[var(--radius-input)] border border-input bg-brand-cream-light px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div role="listbox" aria-label="Pilihan" aria-multiselectable className="flex max-h-56 flex-col gap-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="p-3 text-small-text text-muted-foreground">{emptyMessage}</p>
        ) : (
          filtered.map((option) => {
            const selected = selectedIds.has(option.id);
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onToggle(option.id)}
                className={cn(
                  'flex min-h-11 items-center justify-between rounded-[var(--radius-badge)] px-3 text-left text-small-text font-medium transition-colors hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  selected && 'bg-brand-cream font-semibold',
                )}
              >
                {option.label}
                {selected && <Sparkles className="size-4 text-accent" aria-label="Dipilih" />}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ── CategorySelector (single-select chips) ──────────────────────────── */

export function CategorySelector({
  categories,
  value,
  onValueChange,
  className,
}: {
  categories: Array<{ id: string; label: string }>;
  value: string;
  onValueChange: (id: string) => void;
  className?: string;
}): JSX.Element {
  return (
    <div role="radiogroup" aria-label="Kategori" className={cn('flex flex-wrap gap-2', className)}>
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          role="radio"
          aria-checked={value === category.id}
          onClick={() => onValueChange(category.id)}
          className={cn(
            'min-h-11 rounded-[var(--radius-pill)] px-4 text-small-text font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === category.id
              ? 'bg-primary text-primary-foreground'
              : 'bg-card text-foreground hover:bg-brand-cream',
          )}
        >
          {category.label}
        </button>
      ))}
    </div>
  );
}

/* ── MultiSelect ─────────────────────────────────────────────────────── */

export function MultiSelect<T extends { id: string; label: string }>({
  label,
  options,
  selectedIds,
  onToggle,
  className,
}: {
  label: string;
  options: T[];
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  className?: string;
}): JSX.Element {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-small-heading">{label}</span>
      <SearchableOptionList options={options} selectedIds={selectedIds} onToggle={onToggle} />
    </div>
  );
}

/* ── Dynamic list helpers ────────────────────────────────────────────── */

export function DynamicFieldContainer({ children, className }: { children: React.ReactNode; className?: string }): JSX.Element {
  return <div className={cn('flex items-start gap-2 rounded-[var(--radius-card-sm)] bg-card p-3', className)}>{children}</div>;
}

export function AddItemButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }): JSX.Element {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} disabled={disabled} className="self-start">
      <Plus aria-hidden />
      {label}
    </Button>
  );
}

export function RemoveItemButton({ label, onClick }: { label: string; onClick: () => void }): JSX.Element {
  return (
    <Button type="button" variant="ghost" size="icon-sm" aria-label={label} onClick={onClick} className="text-destructive">
      <Trash2 aria-hidden />
    </Button>
  );
}

/** Visual drag handle; actual reorder logic arrives with Step 08. */
export function ReorderableSection({ children, handleLabel = 'Susun semula', className }: { children: React.ReactNode; handleLabel?: string; className?: string }): JSX.Element {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span
        aria-hidden
        title={handleLabel}
        className="flex h-11 w-8 cursor-grab items-center justify-center text-muted-foreground"
      >
        <GripVertical className="size-5" />
      </span>
      <div className="flex-1">{children}</div>
    </div>
  );
}
