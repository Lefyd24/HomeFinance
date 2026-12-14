import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog } from '../ui/Dialog'
import { Select } from '../ui/Select'
import { useCategories } from '../categories/useCategories'
import { useCreateBudget, useUpdateBudget } from './useBudgets'
import type { Budget } from './budgetsApi'
import { FormField, FormGrid } from '@/ui/FormField'

function createBudgetSchema(t: (key: string) => string) {
  return z.object({
    name: z.string().min(1, t('form.validation.nameRequired')).max(100),
    amount: z.coerce.number<number>().positive(t('form.validation.amountPositive')),
    period: z.enum(['monthly', 'yearly', 'custom']),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    category_ids: z.array(z.number()),
  })
}

type BudgetForm = z.infer<ReturnType<typeof createBudgetSchema>>

function toDateInput(value: string | null | undefined): string {
  if (!value) return ''
  return value.includes('T') ? value.split('T')[0]! : value.slice(0, 10)
}

interface BudgetFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  budget?: Budget | null
}

export function BudgetFormDialog({ open, onOpenChange, budget }: BudgetFormDialogProps) {
  const { t } = useTranslation('budgets')
  const budgetSchema = useMemo(() => createBudgetSchema(t), [t])
  const isEdit = !!budget
  const createBudget = useCreateBudget()
  const updateBudget = useUpdateBudget()
  const { data: categories = [] } = useCategories()
  const expenseCategories = categories.filter((c) => c.type === 'expense')

  const PERIOD_OPTIONS = [
    { value: 'monthly', label: t('period.monthly') },
    { value: 'yearly', label: t('period.yearly') },
    { value: 'custom', label: t('period.custom') },
  ]

  const {
    register,
    control,
    watch,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BudgetForm>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      name: '',
      amount: 0,
      period: 'monthly',
      start_date: '',
      end_date: '',
      category_ids: [],
    },
  })

  useEffect(() => {
    if (!open) return
    if (budget) {
      reset({
        name: budget.name,
        amount: budget.amount,
        period: budget.period,
        start_date: toDateInput(budget.start_date),
        end_date: toDateInput(budget.end_date),
        category_ids: budget.category_ids ?? [],
      })
    } else {
      reset({
        name: '',
        amount: 0,
        period: 'monthly',
        start_date: '',
        end_date: '',
        category_ids: [],
      })
    }
  }, [open, budget, reset])

  const categoryIds = watch('category_ids')

  const toggleCategory = (id: number, checked: boolean) => {
    const next = checked ? [...categoryIds, id] : categoryIds.filter((c) => c !== id)
    setValue('category_ids', next, { shouldDirty: true })
  }

  const onSubmit = handleSubmit(async (data) => {
    const payload = {
      name: data.name,
      amount: data.amount,
      period: data.period,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
      category_ids: data.category_ids,
    }
    try {
      if (isEdit && budget) {
        await updateBudget.mutateAsync({ id: budget.id, input: payload })
        toast.success(t('toasts.updated'))
      } else {
        await createBudget.mutateAsync(payload)
        toast.success(t('toasts.created'))
      }
      onOpenChange(false)
    } catch {
      toast.error(isEdit ? t('toasts.updateError') : t('toasts.createError'))
    }
  })

  return (
    <Dialog
      open={open}
      title={isEdit ? t('form.editTitle') : t('form.createTitle')}
      onOpenChange={onOpenChange}
      className="sm:max-w-lg"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormField label={t('form.name')} htmlFor="budget-name" error={errors.name?.message}>
          <Input id="budget-name" {...register('name')} />
        </FormField>

        <FormGrid>
          <FormField label={t('form.amount')} htmlFor="budget-amount" error={errors.amount?.message}>
            <Input id="budget-amount" type="number" step="0.01" inputMode="decimal" {...register('amount')} />
          </FormField>

          <FormField label={t('form.period')}>
            <Controller
              control={control}
              name="period"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  options={PERIOD_OPTIONS}
                  placeholder={t('form.selectPeriod')}
                />
              )}
            />
          </FormField>
        </FormGrid>

        <FormGrid>
          <FormField label={t('form.startDate')} htmlFor="start-date">
            <Input id="start-date" type="date" {...register('start_date')} />
          </FormField>
          <FormField label={t('form.endDate')} htmlFor="end-date">
            <Input id="end-date" type="date" {...register('end_date')} />
          </FormField>
        </FormGrid>

        <FormField label={t('form.categories')}>
          {expenseCategories.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('form.noExpenseCategories')}</p>
          ) : (
            <ScrollArea className="h-40 rounded-lg border border-border">
              <div className="flex flex-col gap-1 p-2">
                {expenseCategories.map((cat) => {
                  const checked = categoryIds.includes(cat.id)
                  return (
                    <label
                      key={cat.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/60"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => toggleCategory(cat.id, value === true)}
                        aria-label={cat.name}
                      />
                      <span className="text-sm">{cat.name}</span>
                    </label>
                  )
                })}
              </div>
            </ScrollArea>
          )}
        </FormField>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isEdit ? t('form.submitUpdate') : t('form.submitCreate')}
        </Button>
      </form>
    </Dialog>
  )
}
