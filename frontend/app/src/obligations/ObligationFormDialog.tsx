import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { HugeiconsIcon } from '@hugeicons/react'
import { Agreement01Icon, ArrowDown01Icon } from '@hugeicons/core-free-icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog } from '../ui/Dialog'
import { Select } from '../ui/Select'
import { useActiveAccounts } from '../accounts/useAccounts'
import { useCategories } from '../categories/useCategories'
import { useCreateObligation, useUpdateObligation } from './useObligations'
import type { Obligation, ObligationDirection } from './obligationsApi'

const NONE = '__none__'

function createSchema(t: (key: string) => string) {
  return z.object({
    direction: z.enum(['i_owe', 'owed_to_me']),
    counterparty: z.string().trim().min(1, t('form.validation.counterpartyRequired')).max(200),
    description: z.string().max(2000).optional(),
    amount: z.coerce.number<number>().positive(t('form.validation.amountPositive')),
    due_date: z.string(),
    account_id: z.string(),
    category_id: z.string(),
    notify_enabled: z.boolean(),
    notify_days_before: z.string().optional(),
    notes: z.string().optional(),
  })
}

type FormValues = z.infer<ReturnType<typeof createSchema>>

function defaults(direction: ObligationDirection = 'i_owe'): FormValues {
  return {
    direction,
    counterparty: '',
    description: '',
    // Empty, not 0: a pre-filled zero has to be deleted before typing.
    amount: '' as unknown as number,
    due_date: '',
    account_id: NONE,
    category_id: NONE,
    notify_enabled: true,
    notify_days_before: '',
    notes: '',
  }
}

function fromObligation(o: Obligation): FormValues {
  return {
    direction: o.direction,
    counterparty: o.counterparty,
    description: o.description ?? '',
    amount: o.amount,
    due_date: o.due_date?.slice(0, 10) ?? '',
    account_id: o.account_id != null ? String(o.account_id) : NONE,
    category_id: o.category_id != null ? String(o.category_id) : NONE,
    notify_enabled: o.notify_enabled,
    notify_days_before: o.notify_days_before != null ? String(o.notify_days_before) : '',
    notes: o.notes ?? '',
  }
}

export function ObligationFormDialog({
  open,
  onOpenChange,
  obligation = null,
  initialDirection = 'i_owe',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  obligation?: Obligation | null
  initialDirection?: ObligationDirection
}) {
  const { t } = useTranslation(['obligations', 'common'])
  const schema = useMemo(() => createSchema(t), [t])
  const create = useCreateObligation()
  const update = useUpdateObligation()
  const { data: accounts = [] } = useActiveAccounts()
  const { data: categories = [] } = useCategories()
  const isEditing = obligation != null

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: defaults(),
  })

  useEffect(() => {
    if (!open) return
    reset(obligation ? fromObligation(obligation) : defaults(initialDirection))
  }, [open, obligation, initialDirection, reset])

  const direction = watch('direction')
  // Show the tucked-away fields straight away when editing one that uses them.
  const hasExtras = !!(obligation?.category_id || obligation?.notes)
  const notifyEnabled = watch('notify_enabled')

  const accountOptions = [
    { value: NONE, label: t('form.none') },
    ...accounts
      .filter((a) => a.type !== 'investment')
      .map((a) => ({ value: String(a.id), label: a.name })),
  ]
  const wantedType = direction === 'i_owe' ? 'expense' : 'income'
  const categoryOptions = [
    { value: NONE, label: t('form.none') },
    ...categories
      .filter((c) => c.type === wantedType)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ value: String(c.id), label: c.name })),
  ]

  const onSubmit = handleSubmit(async (data) => {
    const days = data.notify_days_before ? Number.parseInt(data.notify_days_before, 10) : null
    const input = {
      direction: data.direction,
      counterparty: data.counterparty.trim(),
      description: data.description?.trim() || null,
      amount: data.amount,
      due_date: data.due_date || null,
      account_id: data.account_id === NONE ? null : Number(data.account_id),
      category_id: data.category_id === NONE ? null : Number(data.category_id),
      notify_enabled: data.notify_enabled,
      notify_days_before: data.notify_enabled && days != null && !Number.isNaN(days) ? days : null,
      notes: data.notes?.trim() || null,
    }
    try {
      if (isEditing && obligation) {
        await update.mutateAsync({ id: obligation.id, input })
        toast.success(t('toast.updated'))
      } else {
        await create.mutateAsync(input)
        toast.success(t('toast.created'))
      }
      onOpenChange(false)
    } catch {
      toast.error(isEditing ? t('toast.updateError') : t('toast.createError'))
    }
  })

  const isPending = isSubmitting || create.isPending || update.isPending

  return (
    <Dialog
      open={open}
      title={isEditing ? t('form.titleEdit') : t('form.titleCreate')}
      description={t('form.description')}
      icon={Agreement01Icon}
      tone={direction === 'i_owe' ? 'out' : 'in'}
      onOpenChange={onOpenChange}
      className="sm:max-w-xl"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" form="obligation-form" disabled={isPending}>
            {isPending ? t('form.saving') : isEditing ? t('form.save') : t('form.add')}
          </Button>
        </>
      }
    >
      <form id="obligation-form" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Controller
          control={control}
          name="direction"
          render={({ field }) => (
            <Tabs value={field.value} onValueChange={field.onChange} className="w-full">
              <TabsList fullWidth aria-label={t('form.fields.direction')}>
                <TabsTrigger value="i_owe" className="flex-1">
                  {t('direction.i_owe')}
                </TabsTrigger>
                <TabsTrigger value="owed_to_me" className="flex-1">
                  {t('direction.owed_to_me')}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ob-counterparty">
              {direction === 'i_owe' ? t('form.fields.toWhom') : t('form.fields.fromWhom')}
            </Label>
            <Input
              id="ob-counterparty"
              placeholder={t('form.fields.counterpartyPlaceholder')}
              {...register('counterparty')}
            />
            {errors.counterparty && (
              <p className="text-destructive text-sm">{errors.counterparty.message}</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ob-amount">{t('form.fields.amount')}</Label>
            <Input
              id="ob-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="0,00"
              {...register('amount')}
            />
            {errors.amount && <p className="text-destructive text-sm">{errors.amount.message}</p>}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="ob-description">{t('form.fields.description')}</Label>
          <Input
            id="ob-description"
            placeholder={t('form.fields.descriptionPlaceholder')}
            {...register('description')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ob-due">{t('form.fields.dueDate')}</Label>
            <Input id="ob-due" type="date" {...register('due_date')} />
          </div>
          <div className="flex flex-col gap-2">
            <Label>
              {direction === 'i_owe' ? t('form.fields.fromAccount') : t('form.fields.intoAccount')}
            </Label>
            <Controller
              control={control}
              name="account_id"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  options={accountOptions}
                  placeholder={t('form.none')}
                />
              )}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <Controller
              control={control}
              name="notify_enabled"
              render={({ field }) => (
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
              )}
            />
            <span className="text-sm font-medium">{t('form.fields.remind')}</span>
          </label>
          {notifyEnabled && (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Input
                id="ob-notify-days"
                type="number"
                inputMode="numeric"
                min={0}
                max={90}
                placeholder="3"
                aria-label={t('form.fields.daysBefore')}
                className="w-16 tabular-nums"
                {...register('notify_days_before')}
              />
              {t('form.fields.daysBeforeSuffix')}
            </span>
          )}
        </div>

        <details className="group rounded-lg border px-3 py-2" open={hasExtras}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            {t('form.more')}
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              strokeWidth={2}
              aria-hidden="true"
              className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <div className="flex flex-col gap-4 pt-2 pb-1">
            <div className="flex flex-col gap-2">
              <Label>{t('form.fields.category')}</Label>
              <Controller
                control={control}
                name="category_id"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    options={categoryOptions}
                    placeholder={t('form.none')}
                  />
                )}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ob-notes">{t('form.fields.notes')}</Label>
              <Textarea id="ob-notes" rows={2} {...register('notes')} />
            </div>
          </div>
        </details>
      </form>
    </Dialog>
  )
}
