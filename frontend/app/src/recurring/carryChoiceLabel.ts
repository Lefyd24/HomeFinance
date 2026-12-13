import type { TFunction } from 'i18next'
import { formatCurrency } from '../lib/format'
import { carryPlan, type RecurringExpense } from './recurringApi'

/**
 * The "carry it over" option, worded for what will actually happen: a small
 * extra comes off the next payment, a large one covers whole payments first.
 */
export function carryChoiceLabel(
  t: TFunction<'recurring'>,
  expense: RecurringExpense,
  excess: number,
): string {
  const { covered, next } = carryPlan(expense, excess)
  const extra = formatCurrency(excess)
  if (covered === 0) return t('markPaid.overpaid.carry', { excess: extra, next: formatCurrency(next) })
  // The payment after the covered ones costs the full amount: nothing is left over.
  if (next >= expense.amount - 0.005) {
    return t('markPaid.overpaid.carryCovers', { excess: extra, count: covered })
  }
  return t('markPaid.overpaid.carryCoversPlus', {
    excess: extra,
    count: covered,
    next: formatCurrency(next),
  })
}
