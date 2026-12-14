import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from './obligationsApi'
import type { ObligationInput, ObligationPaymentInput, ObligationUpdate } from './obligationsApi'

export const obligationKeys = {
  all: ['obligations'] as const,
}

export function useObligations() {
  return useQuery({ queryKey: obligationKeys.all, queryFn: api.listObligations })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return (withLedger = false) => {
    queryClient.invalidateQueries({ queryKey: obligationKeys.all })
    if (withLedger) {
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    }
  }
}

export function useCreateObligation() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: ObligationInput) => api.createObligation(input),
    onSuccess: () => invalidate(),
  })
}

export function useUpdateObligation() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ObligationUpdate }) =>
      api.updateObligation(id, input),
    onSuccess: () => invalidate(),
  })
}

export function useDeleteObligation() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (id: number) => api.deleteObligation(id),
    onSuccess: () => invalidate(),
  })
}

export function useAddObligationPayment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ObligationPaymentInput }) =>
      api.addObligationPayment(id, input),
    onSuccess: (_data, vars) => invalidate(!!vars.input.create_transaction),
  })
}

export function useDeleteObligationPayment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, paymentId }: { id: number; paymentId: number }) =>
      api.deleteObligationPayment(id, paymentId),
    onSuccess: () => invalidate(),
  })
}
