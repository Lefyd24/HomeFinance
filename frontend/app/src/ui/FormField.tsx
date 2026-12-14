import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/**
 * One labelled form field: label, control, optional hint, optional error.
 *
 * Every form in the app had this shape spelled out by hand (a `flex-col` div,
 * a `Label`, the control, a `text-destructive` paragraph), with the spacing,
 * the error size and the required marker drifting from form to form. This is
 * that block, once.
 *
 * When `htmlFor` is given and the control is a single element, the hint and
 * error are wired to it with `aria-describedby`, and an error sets
 * `aria-invalid` so the field draws its own red edge. Controls rendered through
 * a react-hook-form `Controller` keep working; they simply don't get the
 * wiring injected.
 */
export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  labelAside,
  className,
  children,
}: {
  label: ReactNode
  htmlFor?: string
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  /** Small trailing content on the label row (a counter, a "Clear" link). */
  labelAside?: ReactNode
  className?: string
  children: ReactNode
}) {
  const autoId = useId()
  const base = htmlFor ?? autoId
  const hintId = hint ? `${base}-hint` : undefined
  const errorId = error ? `${base}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  let control = children
  if (htmlFor && Children.count(children) === 1 && isValidElement(children)) {
    const element = children as ReactElement<Record<string, unknown>>
    const existing = element.props['aria-describedby'] as string | undefined
    control = cloneElement(element, {
      'aria-describedby': [existing, describedBy].filter(Boolean).join(' ') || undefined,
      ...(error ? { 'aria-invalid': true } : {}),
    })
  }

  return (
    <div data-slot="form-field" className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex min-h-5 items-baseline justify-between gap-2">
        <Label htmlFor={htmlFor}>
          {label}
          {required && (
            <span className="text-destructive" aria-hidden>
              *
            </span>
          )}
        </Label>
        {labelAside}
      </div>
      {control}
      {hint && (
        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}

/** The red line under a field, or under a whole form for a submit failure. */
export function FieldError({
  id,
  children,
  className,
}: {
  id?: string
  children: ReactNode
  className?: string
}) {
  return (
    <p id={id} role="alert" className={cn('text-xs font-medium text-destructive', className)}>
      {children}
    </p>
  )
}

/**
 * Side-by-side fields from `sm` up, stacked on phones. `cols={3}` adds a
 * third column only from `lg`, where a dialog is wide enough to hold it.
 */
export function FormGrid({
  cols = 2,
  className,
  children,
}: {
  cols?: 2 | 3
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-4 sm:grid-cols-2',
        cols === 3 && 'lg:grid-cols-3',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * A titled group of fields inside a long form. A quiet heading and a hairline
 * above, rather than a box: boxes inside a dialog inside a page is one frame
 * too many.
 */
export function FormSection({
  title,
  description,
  className,
  children,
}: {
  title: ReactNode
  description?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-4 border-t pt-4 first:border-t-0 first:pt-0', className)}>
      <div className="flex flex-col gap-0.5">
        <legend className="eyebrow float-start w-full">{title}</legend>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </fieldset>
  )
}
