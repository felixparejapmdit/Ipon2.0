import { useEffect, useId, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'

export const cn = (...parts: readonly (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-gold text-on-gold hover:brightness-[1.06] active:brightness-95',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-surface-2',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'bg-loss text-on-loss hover:brightness-110',
}
const BUTTON =
  'inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold whitespace-nowrap transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { readonly variant?: Variant | undefined }

export function Button({ variant = 'secondary', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(BUTTON, VARIANTS[variant], className)} {...props} />
}

export function LinkButton({ variant = 'secondary', className, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { readonly variant?: Variant | undefined }) {
  return <a className={cn(BUTTON, VARIANTS[variant], className)} {...props} />
}

export function IconButton({ label, icon: Icon, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { readonly label: string; readonly icon: LucideIcon }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn('inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink active:scale-95', className)}
      {...props}
    >
      <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
    </button>
  )
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-6', className)} {...props}>
      {children}
    </section>
  )
}

type Tone = 'neutral' | 'gain' | 'loss' | 'warn' | 'info' | 'gold'
const TONES: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted',
  gain: 'bg-gain-soft text-gain',
  loss: 'bg-loss-soft text-loss',
  warn: 'bg-warn-soft text-warn',
  info: 'bg-accent-soft text-accent-ink',
  gold: 'bg-gold-soft text-gold-ink',
}

export function Badge({ tone = 'neutral', className, children }: { readonly tone?: Tone; readonly className?: string | undefined; readonly children: ReactNode }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', TONES[tone], className)}>{children}</span>
}

export function PageHeader({ title, eyebrow, description, actions }: { readonly title: string; readonly eyebrow?: ReactNode; readonly description?: ReactNode; readonly actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 sm:mb-7">
      <div className="min-w-0">
        {eyebrow !== undefined && <p className="mb-1 text-sm font-medium text-muted">{eyebrow}</p>}
        <h1 className="font-wide text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[34px]">{title}</h1>
        {description !== undefined && <p className="mt-1.5 max-w-prose text-[15px] text-muted">{description}</p>}
      </div>
      {actions !== undefined && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ title, action }: { readonly title: string; readonly action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-base font-semibold">{title}</h2>
      {action}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, actions }: { readonly icon: LucideIcon; readonly title: string; readonly children?: ReactNode; readonly actions?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-gold-soft text-gold-ink">
        <Icon aria-hidden="true" className="size-6" strokeWidth={1.8} />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children !== undefined && <p className="mt-1.5 max-w-sm text-[15px] text-muted">{children}</p>}
      {actions !== undefined && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}

export function Skeleton({ className }: { readonly className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-xl bg-surface-2', className)} />
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { readonly label: string; readonly hint?: string | undefined; readonly error?: string | undefined }

export function Field({ label, hint, error, className, id, ...input }: FieldProps) {
  const generated = useId()
  const fieldId = id ?? generated
  const describedBy = [hint !== undefined && error === undefined ? `${fieldId}-hint` : '', error !== undefined ? `${fieldId}-error` : ''].filter(Boolean).join(' ')
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={fieldId} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy === '' ? undefined : describedBy}
        className={cn(
          'min-h-12 w-full rounded-xl border bg-bg px-3.5 text-base text-ink placeholder:text-subtle transition focus:border-focus',
          error !== undefined ? 'border-loss' : 'border-line-strong',
        )}
        {...input}
      />
      {hint !== undefined && error === undefined && (
        <p id={`${fieldId}-hint`} className="text-[13px] text-subtle">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={`${fieldId}-error`} className="text-[13px] font-medium text-loss">
          {error}
        </p>
      )}
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  name,
  value,
  options,
  onChange,
}: {
  readonly label: string
  readonly name: string
  readonly value: T
  readonly options: readonly { readonly value: T; readonly label: string; readonly tone?: 'gain' | 'loss' }[]
  readonly onChange: (value: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line-strong bg-bg p-1">
        {options.map((option) => (
          <label key={option.value} className="relative">
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="peer sr-only" />
            <span
              className={cn(
                'flex min-h-10 items-center justify-center rounded-lg px-3 text-[15px] font-semibold text-muted transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
                option.tone === 'gain' && 'peer-checked:bg-gain-soft peer-checked:text-gain',
                option.tone === 'loss' && 'peer-checked:bg-loss-soft peer-checked:text-loss',
                option.tone === undefined && 'peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-card',
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Switch({ label, description, checked, onChange }: { readonly label: string; readonly description?: string; readonly checked: boolean; readonly onChange: (checked: boolean) => void }) {
  const id = useId()
  return (
    <label htmlFor={id} className="flex min-h-12 items-center justify-between gap-4 py-1">
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        {description !== undefined && <span className="block text-sm text-muted">{description}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-gold peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
      />
    </label>
  )
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  readonly open: boolean
  readonly onClose: () => void
  readonly title: string
  readonly description?: ReactNode
  readonly children: ReactNode
  readonly footer?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog === null) return
    if (open && !dialog.open) {
      dialog.showModal()
      // showModal focuses the first control; a sheet can point at a safer one (Cancel) with data-autofocus.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    } else if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="sheet m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl border border-line bg-surface p-0 text-ink shadow-2xl sm:m-auto sm:max-w-lg sm:rounded-3xl"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-start gap-3 border-b border-line px-5 pb-3 pt-4">
          <div className="min-w-0 flex-1 pt-1.5">
            <h2 id={titleId} className="text-lg font-semibold leading-tight">
              {title}
            </h2>
            {description !== undefined && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          <IconButton label="Close" icon={X} onClick={onClose} className="-mr-2" />
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer !== undefined && <div className="border-t border-line px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">{footer}</div>}
      </div>
    </dialog>
  )
}
