import { useEffect, useMemo, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons'
import { Dialog } from '../ui/Dialog'
import { Select } from '../ui/Select'
import { formatCurrency, formatDate, todayIsoDate } from '../lib/format'
import { listTransactions } from '../transactions/transactionsApi'
import { useCategories } from '../categories/useCategories'
import { ChoiceList } from '../ui/ChoiceList'
import { useRecordRecurringPayment } from './useRecurring'
import { amountDue, type RecurringExpense } from './recurringApi'
import { carryChoiceLabel } from './carryChoiceLabel'

type CarryChoice = 'carry' | 'drop' | null
// Float amounts: differences under half a cent are rounding, not overpayment.
const EPS = 0.005

const NONE = '__none__'
const today = () => todayIsoDate()

function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

function createPaySchema(t: (key: string) => string) {
  return z.object({
    amount: z.coerce.number<number>().nonnegative(t('markPaid.validation.amountPositive')),
    payment_date: z.string().min(1, t('markPaid.validation.paymentDateRequired')),
    transaction_id: z.string(),
    notes: z.string().optional(),
  })
}

type PayForm = z.infer<ReturnType<typeof createPaySchema>>

export function MarkPaidDialog({
  open,
  onOpenChange,
  expense,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  expense: RecurringExpense | null
}) {
  const { t } = useTranslation(['recurring', 'common'])
  const paySchema = useMemo(() => createPaySchema(t), [t])
  const recordPayment = useRecordRecurringPayment()
  const { data: categories = [] } = useCategories()
  const isIncome =
    expense?.category_id != null &&
    categories.find((c) => c.id === expense.category_id)?.type === 'income'
  const txnType = isIncome ? 'income' : 'expense'
  const { data: txnList } = useQuery({
    queryKey: ['transactions', { forRecurringPay: true, type: txnType }],
    queryFn: () => listTransactions({ per_page: 200, page: 1, type: txnType }),
    enabled: open,
  })
  const [carryChoice, setCarryChoice] = useState<CarryChoice>(null)
  const [carryError, setCarryError] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PayForm>({
    resolver: zodResolver(paySchema) as never,
    defaultValues: {
      amount: 0,
      payment_date: today(),
      transaction_id: NONE,
      notes: '',
    },
  })

  useEffect(() => {
    if (!open || !expense) return
    setCarryChoice(null)
    setCarryError(false)
    reset({
      amount: amountDue(expense),
      payment_date: today(),
      transaction_id: NONE,
      notes: '',
    })
  }, [open, expense, reset])

  const txnOptions = [
    { value: NONE, label: t('markPaid.noTransactionLink') },
    ...(txnList?.items ?? []).slice(0, 60).map((txn) => ({
      value: String(txn.id),
      label: t('markPaid.transactionOption', {
        date: formatDate(parseLocalDate(txn.date.slice(0, 10))),
        description: txn.description,
        amount: formatCurrency(txn.amount),
      }),
    })),
  ]

  const due = expense ? amountDue(expense) : 0
  const credit = expense?.credit_balance ?? 0
  const paidRaw = Number(watch('amount'))
  const paid = Number.isFinite(paidRaw) ? paidRaw : 0
  const excess = Math.round((paid - due) * 100) / 100
  const overpaid = excess > EPS

  const onSubmit = handleSubmit(async (data) => {
    if (!expense) return
    if (data.amount <= 0 && due > 0) {
      toast.error(t('markPaid.validation.amountPositive'))
      return
    }
    if (overpaid && carryChoice == null) {
      setCarryError(true)
      return
    }
    try {
      await recordPayment.mutateAsync({
        id: expense.id,
        input: {
          amount: data.amount,
          payment_date: data.payment_date,
          transaction_id: data.transaction_id === NONE ? null : Number(data.transaction_id),
          notes: data.notes?.trim() ? data.notes.trim() : null,
          carry_over_excess: overpaid && carryChoice === 'carry',
        },
      })
      toast.success(
        overpaid && carryChoice === 'carry'
          ? t('markPaid.toastCredit', { amount: formatCurrency(excess) })
          : t('markPaid.toastSuccess'),
      )
      onOpenChange(false)
    } catch {
      toast.error(t('markPaid.toastError'))
    }
  })

  const isPending = isSubmitting || recordPayment.isPending

  return (
    <Dialog
      open={open}
      title={t('markPaid.title')}
      description={
        expense
          ? t('markPaid.descriptionFor', { name: expense.name })
          : t('markPaid.descriptionGeneric')
      }
      icon={CheckmarkCircle02Icon}
      tone="in"
      onOpenChange={onOpenChange}
      className="sm:max-w-md"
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
          <Button type="submit" form="mark-paid-form" disabled={isPending || !expense}>
            {isPending ? t('markPaid.saving') : t('markPaid.submit')}
          </Button>
        </>
      }
    >
      <form id="mark-paid-form" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="pay-amount">{t('markPaid.fields.amountPaid')}</Label>
          <Input id="pay-amount" type="number" step="0.01" min="0" {...register('amount')} />
          {errors.amount && <p className="text-destructive text-sm">{errors.amount.message}</p>}
          {credit > EPS && expense && (
            <p className="text-xs text-muted-foreground">
              {t('markPaid.creditApplied', {
                credit: formatCurrency(Math.min(credit, expense.amount)),
                full: formatCurrency(expense.amount),
                due: formatCurrency(due),
              })}
            </p>
          )}
        </div>

        {overpaid && (
          <ChoiceList
            name="carry-choice"
            legend={t('markPaid.overpaid.question', {
              excess: formatCurrency(excess),
              due: formatCurrency(due),
            })}
            value={carryChoice}
            onChange={(choice) => {
              setCarryChoice(choice)
              setCarryError(false)
            }}
            choices={[
              {
                value: 'carry',
                label: expense ? carryChoiceLabel(t, expense, excess) : '',
              },
              { value: 'drop', label: t('markPaid.overpaid.drop') },
            ]}
            error={carryError ? t('markPaid.overpaid.required') : null}
          />
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="pay-date">{t('markPaid.fields.paymentDate')}</Label>
          <Input id="pay-date" type="date" {...register('payment_date')} />
          {errors.payment_date && (
            <p className="text-destructive text-sm">{errors.payment_date.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label>{t('markPaid.fields.linkTransaction')}</Label>
          <Controller
            control={control}
            name="transaction_id"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  // The bank already knows what was paid: use it.
                  const txn = txnList?.items.find((item) => String(item.id) === value)
                  if (txn) setValue('amount', Math.abs(txn.amount))
                }}
                options={txnOptions}
                placeholder={t('markPaid.noTransactionLink')}
              />
            )}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="pay-notes">{t('markPaid.fields.notes')}</Label>
          <Input
            id="pay-notes"
            placeholder={t('markPaid.fields.notesPlaceholder')}
            {...register('notes')}
          />
        </div>
      </form>
    </Dialog>
  )
}
