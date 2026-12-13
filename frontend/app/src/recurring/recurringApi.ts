import { apiFetch } from '../lib/apiClient'

export interface RecurringExpense {
  id: number
  user_id: number
  name: string
  amount: number
  category_id: number | null
  account_id: number | null
  recurrence_interval: number
  recurrence_unit: 'days' | 'weeks' | 'months'
  start_date: string
  next_due_date: string
  notes: string | null
  is_active: boolean
  notify_enabled: boolean
  notify_days_before: number | null
  /** Overpayment carried into the next payment. */
  credit_balance?: number
  /** What the next payment costs once credit is applied. */
  amount_due?: number
  days_until_due?: number | null
  is_overdue?: boolean
  created_at: string
  updated_at: string
}

export interface RecurringExpenseInput {
  name: string
  amount: number
  category_id?: number | null
  account_id?: number | null
  recurrence_interval: number
  recurrence_unit: 'days' | 'weeks' | 'months'
  start_date: string
  next_due_date: string
  notes?: string | null
  is_active?: boolean
  notify_enabled?: boolean
  notify_days_before?: number | null
}

export type RecurringExpenseUpdate = Partial<RecurringExpenseInput>

export interface RecurringPaymentInput {
  amount: number
  payment_date: string
  transaction_id?: number | null
  notes?: string | null
  /** Paid more than was due: keep the excess as credit for the next payment. */
  carry_over_excess?: boolean
}

export interface RecurringPayment {
  id: number
  recurring_expense_id: number
  user_id: number
  amount: number
  payment_date: string
  transaction_id: number | null
  notes: string | null
  credit_used?: number
  credit_added?: number
  created_at: string
}

export interface LinkedTransactionRow {
  payment_id: number
  payment_date: string
  amount: number
  transaction_id: number | null
  description: string
  transaction_date: string
  category_id: number | null
  category_name: string | null
  category_color: string | null
  account_id: number | null
  account_name: string | null
  notes: string | null
  credit_used?: number
  credit_added?: number
}

export interface LinkedTransactionsResponse {
  recurring_expense: {
    id: number
    name: string
    amount: number
    recurrence_interval: number
    recurrence_unit: string
    next_due_date: string
    credit_balance?: number
    amount_due?: number
    category_id: number | null
    account_id: number | null
  }
  transactions: LinkedTransactionRow[]
  summary: {
    total_paid: number
    payment_count: number
    last_payment_date: string | null
  }
}

export interface UpcomingRecurringPayment {
  recurring_expense_id: number
  name: string
  category_name?: string | null
  /** Amount due after credit. */
  amount: number
  full_amount?: number
  credit_balance?: number
  due_date: string
  days_until_due: number
  is_overdue: boolean
}

/** What the next payment costs, falling back for responses without credit fields. */
export function amountDue(expense: RecurringExpense): number {
  return expense.amount_due ?? Math.max(expense.amount - (expense.credit_balance ?? 0), 0)
}

/**
 * What carrying `excess` over does to the payments after this one.
 * Mirrors RecurringExpense.apply_payment_credit on the server: this payment
 * uses up existing credit (up to one full amount), then the excess is added,
 * and the resulting credit is spent payment by payment until it runs out.
 *
 * `covered` is how many following payments it pays in full; `next` is what
 * the first payment it does not fully cover will cost.
 */
export function carryPlan(
  expense: RecurringExpense,
  excess: number,
): { covered: number; next: number } {
  const amount = expense.amount
  const credit = expense.credit_balance ?? 0
  const creditAfter = Math.max(credit - amount, 0) + Math.max(excess, 0)
  if (amount <= 0) return { covered: 0, next: 0 }
  // The epsilon keeps 40/20 at exactly 2 despite float rounding.
  const covered = Math.floor(creditAfter / amount + 1e-9)
  const next = Math.round((amount - (creditAfter - covered * amount)) * 100) / 100
  return { covered, next: Math.max(next, 0) }
}

export function listRecurringExpenses(activeOnly = false): Promise<RecurringExpense[]> {
  const qs = activeOnly ? '?active_only=true' : ''
  return apiFetch<RecurringExpense[]>(`/recurring-expenses/${qs}`)
}

export function listUpcomingRecurringPayments(days = 15): Promise<UpcomingRecurringPayment[]> {
  return apiFetch<UpcomingRecurringPayment[]>(`/recurring-expenses/upcoming?days=${days}`)
}

export function createRecurringExpense(input: RecurringExpenseInput): Promise<RecurringExpense> {
  return apiFetch<RecurringExpense>('/recurring-expenses/', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateRecurringExpense(
  id: number,
  input: RecurringExpenseUpdate,
): Promise<RecurringExpense> {
  return apiFetch<RecurringExpense>(`/recurring-expenses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function deleteRecurringExpense(id: number): Promise<void> {
  return apiFetch<void>(`/recurring-expenses/${id}`, { method: 'DELETE' })
}

export function setRecurringExpenseActive(id: number, active: boolean): Promise<RecurringExpense> {
  return updateRecurringExpense(id, { is_active: active })
}

export function recordRecurringPayment(
  id: number,
  input: RecurringPaymentInput,
): Promise<RecurringPayment> {
  return apiFetch<RecurringPayment>(`/recurring-expenses/${id}/payments`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export type RecurringPaymentUpdate = Partial<
  Pick<RecurringPaymentInput, 'amount' | 'payment_date' | 'notes'>
>

export function updateRecurringPayment(
  expenseId: number,
  paymentId: number,
  input: RecurringPaymentUpdate,
): Promise<RecurringPayment> {
  return apiFetch<RecurringPayment>(`/recurring-expenses/${expenseId}/payments/${paymentId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function deleteRecurringPayment(
  expenseId: number,
  paymentId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/recurring-expenses/${expenseId}/payments/${paymentId}`, {
    method: 'DELETE',
  })
}

export function getLinkedTransactions(
  id: number,
  skip = 0,
  limit = 50,
): Promise<LinkedTransactionsResponse> {
  return apiFetch<LinkedTransactionsResponse>(
    `/recurring-expenses/${id}/transactions?skip=${skip}&limit=${limit}`,
  )
}
