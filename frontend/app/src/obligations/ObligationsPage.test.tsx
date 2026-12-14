import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as accountsApi from '../accounts/accountsApi'
import * as categoriesApi from '../categories/categoriesApi'
import { formatCurrency } from '../lib/format'
import * as api from './obligationsApi'
import { ObligationsPage } from './ObligationsPage'
import type { Obligation } from './obligationsApi'

function ob(partial: Partial<Obligation> & Pick<Obligation, 'id' | 'counterparty'>): Obligation {
  return {
    user_id: 1,
    direction: 'i_owe',
    description: null,
    amount: 50,
    due_date: '2026-08-05',
    account_id: 1,
    category_id: null,
    notify_enabled: true,
    notify_days_before: null,
    notes: null,
    status: 'open',
    settled_at: null,
    paid_amount: 0,
    remaining_amount: 50,
    days_until_due: 3,
    is_overdue: false,
    payments: [],
    created_at: '',
    updated_at: '',
    ...partial,
  }
}

function renderPage() {
  vi.spyOn(accountsApi, 'listAccounts').mockResolvedValue([
    {
      id: 1,
      user_id: 1,
      name: 'Checking',
      type: 'checking',
      balance: 100,
      currency: 'EUR',
      description: null,
      icon: null,
      is_active: true,
      is_linked: false,
      bank_connection_id: null,
      last_synced_at: null,
      sync_status: null,
      provider: null,
      created_at: '',
      updated_at: '',
    },
  ])
  vi.spyOn(categoriesApi, 'listCategories').mockResolvedValue([])
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ObligationsPage />
    </QueryClientProvider>,
  )
}

describe('ObligationsPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows totals per direction and urgency sections', async () => {
    vi.spyOn(api, 'listObligations').mockResolvedValue([
      ob({ id: 1, counterparty: 'Giorgos', description: 'Concert' }),
      ob({
        id: 2,
        counterparty: 'Maria',
        direction: 'owed_to_me',
        amount: 30,
        remaining_amount: 30,
        days_until_due: -2,
        is_overdue: true,
      }),
    ])
    renderPage()
    expect(await screen.findByText('Giorgos')).toBeInTheDocument()
    const totals = screen.getByRole('region', { name: 'Totals' })
    expect(within(totals).getByText(formatCurrency(50))).toBeInTheDocument()
    expect(within(totals).getByText(formatCurrency(30))).toBeInTheDocument()
    // Overdue is counted on the side it belongs to, not mixed into one red total.
    expect(within(totals).getByText('1 open')).toBeInTheDocument()
    expect(within(totals).getByText('1 overdue')).toBeInTheDocument()
    expect(screen.getByText(/^Owes you ·/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Overdue' })).toBeInTheDocument()
    expect(screen.getByText('2 days late')).toBeInTheDocument()
    expect(screen.getByText('Next 7 days')).toBeInTheDocument()
  })

  it('records a payment as a new transaction in the obligation account', async () => {
    vi.spyOn(api, 'listObligations').mockResolvedValue([ob({ id: 1, counterparty: 'Giorgos' })])
    const pay = vi
      .spyOn(api, 'addObligationPayment')
      .mockResolvedValue(ob({ id: 1, counterparty: 'Giorgos', status: 'settled' }))
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Pay' }))
    expect(await screen.findByText('Paying Giorgos. 50,00 € left to pay.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'A new transaction' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(pay).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ amount: 50, create_transaction: true, account_id: 1 }),
    )
  })
})
