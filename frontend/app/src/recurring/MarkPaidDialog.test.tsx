import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as categoriesApi from '../categories/categoriesApi'
import * as transactionsApi from '../transactions/transactionsApi'
import * as recurringApi from './recurringApi'
import { MarkPaidDialog } from './MarkPaidDialog'
import type { RecurringExpense } from './recurringApi'

const base: RecurringExpense = {
  id: 3,
  user_id: 1,
  name: 'Gym',
  amount: 20,
  category_id: null,
  account_id: null,
  recurrence_interval: 1,
  recurrence_unit: 'months',
  start_date: '2026-01-01',
  next_due_date: '2026-08-01',
  notes: null,
  is_active: true,
  notify_enabled: false,
  notify_days_before: null,
  credit_balance: 0,
  amount_due: 20,
  created_at: '',
  updated_at: '',
}

function renderDialog(expense: RecurringExpense) {
  vi.spyOn(categoriesApi, 'listCategories').mockResolvedValue([])
  vi.spyOn(transactionsApi, 'listTransactions').mockResolvedValue({
    items: [],
    total: 0,
    page: 1,
    per_page: 200,
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MarkPaidDialog open onOpenChange={() => {}} expense={expense} />
    </QueryClientProvider>,
  )
}

describe('MarkPaidDialog overpayment', () => {
  afterEach(() => vi.restoreAllMocks())

  it('asks what to do with the extra and sends the choice', async () => {
    const record = vi.spyOn(recurringApi, 'recordRecurringPayment').mockResolvedValue({
      id: 1,
      recurring_expense_id: 3,
      user_id: 1,
      amount: 30,
      payment_date: '2026-08-01',
      transaction_id: null,
      notes: null,
      created_at: '',
    })
    const user = userEvent.setup()
    renderDialog(base)

    const amount = screen.getByLabelText('Amount paid (€)')
    expect(amount).toHaveValue(20)
    expect(screen.queryByText(/What should happen to the extra/)).not.toBeInTheDocument()

    await user.clear(amount)
    await user.type(amount, '30')
    expect(await screen.findByText(/What should happen to the extra/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mark as paid' }))
    expect(await screen.findByText('Choose what to do with the extra amount.')).toBeInTheDocument()
    expect(record).not.toHaveBeenCalled()

    await user.click(screen.getByRole('radio', { name: /Deduct .* from the next payment/ }))
    await user.click(screen.getByRole('button', { name: 'Mark as paid' }))
    expect(record).toHaveBeenCalledWith(
      3,
      expect.objectContaining({ amount: 30, carry_over_excess: true }),
    )
  })

  it('defaults to the amount due after credit', async () => {
    renderDialog({ ...base, credit_balance: 10, amount_due: 10 })
    expect(screen.getByLabelText('Amount paid (€)')).toHaveValue(10)
    expect(screen.getByText(/credit from an earlier overpayment is applied/)).toBeInTheDocument()
  })
})
