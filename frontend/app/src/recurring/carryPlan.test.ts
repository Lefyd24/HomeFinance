import { describe, expect, it } from 'vitest'
import i18next from '../i18n/config'
import { formatCurrency } from '../lib/format'
import { carryChoiceLabel } from './carryChoiceLabel'
import { carryPlan, type RecurringExpense } from './recurringApi'

const bill = (credit = 0) =>
  ({ amount: 20, credit_balance: credit }) as RecurringExpense

describe('carryPlan', () => {
  it('takes a small extra off the next payment', () => {
    expect(carryPlan(bill(), 10)).toEqual({ covered: 0, next: 10 })
  })

  it('covers whole payments first when the extra is larger than one', () => {
    // paid 2.1x a 20 bill: 22 extra covers one payment, then 2 off the one after
    expect(carryPlan(bill(), 22)).toEqual({ covered: 1, next: 18 })
    expect(carryPlan(bill(), 40)).toEqual({ covered: 2, next: 20 })
  })

  it('counts credit left over from before', () => {
    // 30 credit: this payment uses 20, 10 remains, plus 5 extra
    expect(carryPlan(bill(30), 5)).toEqual({ covered: 0, next: 5 })
  })
})

describe('carryChoiceLabel', () => {
  const t = i18next.getFixedT('en', 'recurring')

  it('says how far the extra reaches', () => {
    expect(carryChoiceLabel(t, bill(), 10)).toBe(
      `Deduct ${formatCurrency(10)} from the next payment (next one: ${formatCurrency(10)})`,
    )
    expect(carryChoiceLabel(t, bill(), 22)).toBe(
      `Use ${formatCurrency(22)} to cover the next payment in full, and the one after will be ${formatCurrency(18)}`,
    )
    expect(carryChoiceLabel(t, bill(), 40)).toBe(
      `Use ${formatCurrency(40)} to cover the next 2 payments in full`,
    )
  })
})
