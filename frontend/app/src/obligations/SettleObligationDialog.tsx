import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog } from '../ui/Dialog'
import { ChoiceList } from '../ui/ChoiceList'
import { Select } from '../ui/Select'
import { useActiveAccounts } from '../accounts/useAccounts'
import { listTransactions } from '../transactions/transactionsApi'
import { formatCurrency, formatDate, localDate, todayIsoDate } from '../lib/format'
import { ApiError } from '../lib/apiClient'
import { useAddObligationPayment } from './useObligations'
import type { Obligation } from './obligationsApi'

type Mode = 'create' | 'link' | 'none'

export function SettleObligationDialog({
  open,
  onOpenChange,
  obligation,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  obligation: Obligation | null
}) {
  const { t } = useTranslation(['obligations', 'common'])
  const addPayment = useAddObligationPayment()
  const { data: accounts = [] } = useActiveAccounts()
  // Initial values come from the obligation; the parent remounts this
  // component (key) for each obligation instead of resetting in an effect.
  const [amount, setAmount] = useState(() => String(obligation?.remaining_amount ?? ''))
  const [date, setDate] = useState(todayIsoDate())
  const [mode, setMode] = useState<Mode>(() => (obligation?.account_id != null ? 'create' : 'none'))
  const [accountId, setAccountId] = useState(() =>
    obligation?.account_id != null ? String(obligation.account_id) : '',
  )
  const [transactionId, setTransactionId] = useState('')
  const [notes, setNotes] = useState('')

  const txType = obligation?.direction === 'owed_to_me' ? 'income' : 'expense'
  const { data: txnList } = useQuery({
    queryKey: ['transactions', { forObligation: true, type: txType }],
    queryFn: () => listTransactions({ per_page: 100, page: 1, type: txType }),
    enabled: open && mode === 'link',
  })

  if (!obligation) return null

  const parsed = Number.parseFloat(amount)
  const tooMuch = Number.isFinite(parsed) && parsed > obligation.remaining_amount + 0.005
  const invalid =
    !Number.isFinite(parsed) ||
    parsed <= 0 ||
    tooMuch ||
    !date ||
    (mode === 'create' && !accountId) ||
    (mode === 'link' && !transactionId)

  const accountOptions = accounts
    .filter((a) => a.type !== 'investment')
    .map((a) => ({ value: String(a.id), label: a.name }))
  const txnOptions = (txnList?.items ?? []).map((txn) => ({
    value: String(txn.id),
    label: `${formatDate(localDate(txn.date))} — ${txn.description} (${formatCurrency(txn.amount)})`,
  }))

  const submit = async () => {
    if (invalid) return
    try {
      await addPayment.mutateAsync({
        id: obligation.id,
        input: {
          amount: parsed,
          payment_date: date,
          notes: notes.trim() || null,
          create_transaction: mode === 'create',
          account_id: mode === 'create' ? Number(accountId) : null,
          transaction_id: mode === 'link' ? Number(transactionId) : null,
        },
      })
      const settled = parsed >= obligation.remaining_amount - 0.005
      toast.success(settled ? t('settle.toastSettled') : t('settle.toastPartial'))
      onOpenChange(false)
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.status === 400
          ? t('settle.toastRejected')
          : t('settle.toastError'),
      )
    }
  }

  const iOwe = obligation.direction === 'i_owe'

  return (
    <Dialog
      open={open}
      title={iOwe ? t('settle.titlePay') : t('settle.titleReceive')}
      description={t(iOwe ? 'settle.descriptionPay' : 'settle.descriptionReceive', {
        name: obligation.counterparty,
        remaining: formatCurrency(obligation.remaining_amount),
      })}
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
            disabled={addPayment.isPending}
          >
            {t('common:actions.cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={invalid || addPayment.isPending}>
            {addPayment.isPending ? t('form.saving') : t('settle.submit')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="settle-amount">{t('settle.amount')}</Label>
            <Input
              id="settle-amount"
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={tooMuch || undefined}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="settle-date">{t('settle.date')}</Label>
            <Input
              id="settle-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
        {tooMuch && (
          <p className="text-destructive text-sm">
            {t('settle.tooMuch', { remaining: formatCurrency(obligation.remaining_amount) })}
          </p>
        )}

        <ChoiceList
          name="settle-mode"
          legend={t('settle.recordAs')}
          value={mode}
          onChange={setMode}
          choices={(['create', 'link', 'none'] as const).map((value) => ({
            value,
            label: t(`settle.modes.${value}`),
          }))}
        />

        {mode === 'create' && (
          <div className="flex flex-col gap-2">
            <Label>{iOwe ? t('settle.fromAccount') : t('settle.intoAccount')}</Label>
            <Select
              value={accountId}
              onValueChange={setAccountId}
              options={accountOptions}
              placeholder={t('settle.chooseAccount')}
            />
          </div>
        )}
        {mode === 'link' && (
          <div className="flex flex-col gap-2">
            <Label>{t('settle.transaction')}</Label>
            <Select
              value={transactionId}
              onValueChange={(value) => {
                setTransactionId(value)
                const txn = txnList?.items.find((item) => String(item.id) === value)
                if (txn) {
                  setAmount(String(Math.min(Math.abs(txn.amount), obligation.remaining_amount)))
                }
              }}
              options={txnOptions}
              placeholder={t('settle.chooseTransaction')}
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="settle-notes">{t('form.fields.notes')}</Label>
          <Input id="settle-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
    </Dialog>
  )
}
