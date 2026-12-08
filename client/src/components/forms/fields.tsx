import * as React from 'react';
import { Minus, Plus, Search } from 'lucide-react';
import { Input, Textarea } from '@/components/ui/input';
import { Label, FieldHint, FieldError } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { formatMoney } from '@/utils/money';
import { cn } from '@/lib/utils';

/**
 * Reusable form wrappers combining label, field, hint and error in a
 * consistent layout. Works with React Hook Form + Zod via plain props —
 * no dependency on global store; state stays local to consumers.
 */

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FieldShell({ id, label, hint, error, required, children, className }: FieldShellProps): JSX.Element {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden className="ml-0.5 text-accent">
            *
          </span>
        )}
        {required && <span className="sr-only">(wajib)</span>}
      </Label>
      {children}
      {hint && !error && <FieldHint id={`${id}-hint`}>{hint}</FieldHint>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

/* ── TextField ───────────────────────────────────────────────────────── */

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function TextField({ label, hint, error, id, required, className, ...props }: TextFieldProps): JSX.Element {
  const inputId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} required={required}>
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        required={required}
        className={className}
        {...props}
      />
    </FieldShell>
  );
}

/* ── CurrencyField ───────────────────────────────────────────────────── */

export interface CurrencyFieldProps {
  label: string;
  /** RM value as a decimal string, e.g. "12.50". */
  value: string;
  onChangeValue: (rmValue: string) => void;
  /** Converts a decimal RM string to integer sen without rounding drift. */
  toSen?: (rmValue: string) => number;
  hint?: string;
  error?: string;
  id?: string;
  required?: boolean;
  min?: string;
  max?: string;
}

/** Default sen conversion: parses decimal RM and multiplies by 100 exactly. */
export function rmStringToSen(rmValue: string): number {
  const trimmed = rmValue.trim();
  if (trimmed.length === 0) return 0;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) return Number.NaN;
  const amount = BigInt(match[1]!) * 100n + BigInt((match[2] ?? '').padEnd(2, '0') || '0');
  return amount <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(amount) : Number.NaN;
}

export function CurrencyField({
  label,
  value,
  onChangeValue,
  hint,
  error,
  id,
  required,
  min = '0',
  max,
}: CurrencyFieldProps): JSX.Element {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} required={required}>
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-body font-semibold text-muted-foreground"
        >
          RM
        </span>
        <Input
          id={inputId}
          inputMode="decimal"
          type="number"
          step="0.01"
          min={min}
          max={max}
          required={required}
          aria-invalid={error ? true : undefined}
          className="pl-12 tabular-nums"
          value={value}
          onChange={(event) => onChangeValue(event.target.value)}
        />
      </div>
    </FieldShell>
  );
}

/* ── QuantityField ───────────────────────────────────────────────────── */

export interface QuantityFieldProps {
  label: string;
  value: number;
  onChangeValue: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  error?: string;
  id?: string;
}

export function QuantityField({
  label,
  value,
  onChangeValue,
  min = 0,
  max = 999,
  step = 1,
  hint,
  error,
  id,
}: QuantityFieldProps): JSX.Element {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  const clamp = (next: number) => Math.max(min, Math.min(max, next));
  const setFromInput = (raw: string) => {
    const parsed = Number(raw);
    if (Number.isInteger(parsed) || raw === '') {
      onChangeValue(raw === '' ? min : clamp(parsed));
    }
  };
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error}>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Kurangkan ${label}`}
          disabled={value <= min}
          onClick={() => onChangeValue(clamp(value - step))}
        >
          <Minus aria-hidden />
        </Button>
        <Input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => setFromInput(event.target.value)}
          className="w-20 text-center tabular-nums"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Tambah ${label}`}
          disabled={value >= max}
          onClick={() => onChangeValue(clamp(value + step))}
        >
          <Plus aria-hidden />
        </Button>
      </div>
    </FieldShell>
  );
}

/* ── PercentageField ─────────────────────────────────────────────────── */

export interface PercentageFieldProps {
  label: string;
  value: number;
  onChangeValue: (value: number) => void;
  /** Valid range, defaults 0–100. */
  min?: number;
  max?: number;
  hint?: string;
  error?: string;
  id?: string;
}

export function PercentageField({
  label,
  value,
  onChangeValue,
  min = 0,
  max = 100,
  hint,
  error,
  id,
}: PercentageFieldProps): JSX.Element {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  const clamp = (next: number) => Math.max(min, Math.min(max, next));
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error}>
      <div className="relative">
        <Input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            onChangeValue(event.target.value === '' ? min : Number.isFinite(parsed) ? clamp(parsed) : value);
          }}
          className="pr-9 text-right tabular-nums"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground"
        >
          %
        </span>
      </div>
    </FieldShell>
  );
}

/* ── SelectField ─────────────────────────────────────────────────────── */

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  hint?: string;
  error?: string;
  id?: string;
  required?: boolean;
}

export function SelectField({
  label,
  value,
  onValueChange,
  options,
  placeholder,
  hint,
  error,
  id,
  required,
}: SelectFieldProps): JSX.Element {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} required={required}>
      <Select value={value} onValueChange={onValueChange} required={required}>
        <SelectTrigger id={inputId} aria-invalid={error ? true : undefined}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldShell>
  );
}

/* ── SearchField ─────────────────────────────────────────────────────── */

export interface SearchFieldProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  className?: string;
}

export function SearchField({ label, value, onValueChange, placeholder, id, className }: SearchFieldProps): JSX.Element {
  const inputId = id ?? 'search-field';
  return (
    <div className={cn('relative', className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        id={inputId}
        type="search"
        role="searchbox"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className="pl-12"
      />
    </div>
  );
}

/* ── TextareaField ───────────────────────────────────────────────────── */

export interface TextareaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function TextareaField({ label, hint, error, id, required, ...props }: TextareaFieldProps): JSX.Element {
  const inputId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} required={required}>
      <Textarea id={inputId} required={required} {...props} />
    </FieldShell>
  );
}

/* ── FormSection ─────────────────────────────────────────────────────── */

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}): JSX.Element {
  return (
    <fieldset className={cn('flex flex-col gap-4', className)}>
      <legend className="mb-2 flex flex-col gap-0.5">
        <span className="text-section-heading">{title}</span>
        {description && <span className="text-small-text text-muted-foreground">{description}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

/** Re-export for consumers converting RM strings to sen. */
export { formatMoney };
