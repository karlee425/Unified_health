'use client'

import { useId, type ComponentProps, type ReactNode } from 'react'
import { cx } from '@/lib/utils'

const inputBase =
  'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm transition placeholder:text-stone-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200'

/* ------------------------------------------------------------------ TextField */

type TextFieldProps = ComponentProps<'input'> & { label: string; hint?: string }

export function TextField({ label, hint, className, id, ...props }: TextFieldProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const hintId = hint ? `${fieldId}-hint` : undefined

  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input id={fieldId} aria-describedby={hintId} className={cx(inputBase, className)} {...props} />
      {hint && (
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  )
}

/* ----------------------------------------------------------- SegmentedControl */

interface SegmentedControlProps<T extends string> {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T | ''
  onChange: (value: T) => void
  hint?: string
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
}: SegmentedControlProps<T>) {
  const labelId = useId()

  return (
    <div className="space-y-1.5">
      <span id={labelId} className="block text-sm font-medium text-slate-700">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-stone-200/60 p-1"
      >
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={cx(
                'rounded-lg px-3 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300',
                selected ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-800'
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

/* ----------------------------------------------------------------- ChoiceCard */

interface ChoiceCardProps {
  type: 'radio' | 'checkbox'
  name: string
  checked: boolean
  onChange: () => void
  title: string
  description?: string
}

export function ChoiceCard({ type, name, checked, onChange, title, description }: ChoiceCardProps) {
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-sage-200',
        checked ? 'border-sage-500 bg-sage-50' : 'border-stone-200 bg-white hover:border-stone-300'
      )}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-1 h-4 w-4 shrink-0 accent-sage-600"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-800">{title}</span>
        {description && <span className="mt-0.5 block text-sm text-slate-500">{description}</span>}
      </span>
    </label>
  )
}

/* --------------------------------------------------------------------- Notice */

interface NoticeProps {
  tone?: 'gentle' | 'info'
  children: ReactNode
}

/** Soft inline message. Deliberately never red. */
export function Notice({ tone = 'gentle', children }: NoticeProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        'rounded-xl border px-4 py-3 text-sm leading-relaxed',
        tone === 'gentle'
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-sage-200 bg-sage-50 text-sage-900'
      )}
    >
      {children}
    </div>
  )
}

/* --------------------------------------------------------------------- Button */

type ButtonProps = ComponentProps<'button'> & { variant?: 'primary' | 'secondary' | 'ghost' }

const buttonVariants = {
  primary: 'bg-sage-600 text-white shadow-sm hover:bg-sage-700',
  secondary: 'border border-stone-300 bg-white text-slate-700 hover:bg-stone-50',
  ghost: 'text-slate-600 hover:bg-stone-100',
} as const

export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300 disabled:cursor-not-allowed disabled:opacity-60',
        buttonVariants[variant],
        className
      )}
      {...props}
    />
  )
}
