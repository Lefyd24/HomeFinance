import { apiFetch } from '../lib/apiClient'

export type ObligationDirection = 'i_owe' | 'owed_to_me'
export type ObligationStatus = 'open' | 'settled' | 'cancelled'

export interface ObligationPayment {
  id: number
  obligation_id: number
  amount: number
  payment_date: string
  transaction_id: number | null
  notes: string | null
  created_at: string
}

export interface Obligation {
  id: number
  user_id: number
  direction: ObligationDirection
  counterparty: string
  description: string | null
  amount: number
  due_date: string | null
  account_id: number | null
  category_id: number | null
  notify_enabled: boolean
  notify_days_before: number | null
  notes: string | null
  status: ObligationStatus
  settled_at: string | null
  paid_amount: number
  remaining_amount: number
  days_until_due: number | null
  is_overdue: boolean
  payments: ObligationPayment[]
  created_at: string
  updated_at: string
}

export interface ObligationInput {
  direction: ObligationDirection
  counterparty: string
  description?: string | null
  amount: number
  due_date?: string | null
  account_id?: number | null
  category_id?: number | null
  notify_enabled?: boolean
  notify_days_before?: number | null
  notes?: string | null
}

export type ObligationUpdate = Partial<ObligationInput> & { status?: 'open' | 'cancelled' }

export interface ObligationPaymentInput {
  amount: number
  payment_date: string
  notes?: string | null
  transaction_id?: number | null
  create_transaction?: boolean
  account_id?: number | null
}

export function listObligations(): Promise<Obligation[]> {
  return apiFetch<Obligation[]>('/obligations/')
}

export function createObligation(input: ObligationInput): Promise<Obligation> {
  return apiFetch<Obligation>('/obligations/', { method: 'POST', body: JSON.stringify(input) })
}

export function updateObligation(id: number, input: ObligationUpdate): Promise<Obligation> {
  return apiFetch<Obligation>(`/obligations/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function deleteObligation(id: number): Promise<void> {
  return apiFetch<void>(`/obligations/${id}`, { method: 'DELETE' })
}

export function addObligationPayment(
  id: number,
  input: ObligationPaymentInput,
): Promise<Obligation> {
  return apiFetch<Obligation>(`/obligations/${id}/payments`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function deleteObligationPayment(id: number, paymentId: number): Promise<Obligation> {
  return apiFetch<Obligation>(`/obligations/${id}/payments/${paymentId}`, { method: 'DELETE' })
}
