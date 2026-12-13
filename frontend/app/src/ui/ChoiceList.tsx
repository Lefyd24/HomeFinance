import { cn } from '@/lib/utils'

export interface Choice<T extends string> {
  value: T
  label: string
}

/**
 * A radio group whose whole row is the target (at least 44px tall), so it is
 * easy to hit with a thumb. Native radios underneath keep keyboard and screen
 * reader behaviour; the legend sits inside the box rather than on its border.
 */
export function ChoiceList<T extends string>({
  name,
  legend,
  value,
  onChange,
  choices,
  error,
  className,
}: {
  name: string
  legend: string
  value: T | null
  onChange: (value: T) => void
  choices: Choice<T>[]
  error?: string | null
  className?: string
}) {
  return (
    <fieldset
      className={cn(
        'flex flex-col gap-1.5',
        error && 'rounded-lg outline outline-1 outline-offset-4 outline-destructive',
        className,
      )}
    >
      <legend className="float-start mb-1.5 w-full text-sm font-medium">{legend}</legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className={cn(
            'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors',
            'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50',
            value === choice.value
              ? 'border-primary bg-primary/8'
              : 'border-border hover:bg-muted/50',
          )}
        >
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
            className="size-4 shrink-0 accent-primary"
          />
          <span>{choice.label}</span>
        </label>
      ))}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </fieldset>
  )
}
