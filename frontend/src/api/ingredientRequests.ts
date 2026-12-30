import { apiFetch } from './clients'

export type RequestStatus = 'pending' | 'approved' | 'rejected'

export type IngredientRequestInput = {
  name: string
  unit: string
  category?: string
}

type RequestUser = {
  _id: string
  name?: string
  email?: string
}

export type IngredientRequest = IngredientRequestInput & {
  _id: string
  status: RequestStatus
  requestedBy: RequestUser | string | null
  reviewedBy?: RequestUser | string | null
  reviewedAt?: string
  createdAt: string
  updatedAt: string
}

export function createIngredientRequest(input: IngredientRequestInput) {
  return apiFetch<IngredientRequest>('/api/ingredient-requests', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function getIngredientRequests() {
  return apiFetch<IngredientRequest[]>('/api/ingredient-requests')
}

export function approveIngredientRequest(id: string) {
  return apiFetch<{ message: string; request: IngredientRequest }>(
    `/api/ingredient-requests/${id}/approve`,
    { method: 'POST' }
  )
}

export function rejectIngredientRequest(id: string) {
  return apiFetch<{ message: string; request: IngredientRequest }>(
    `/api/ingredient-requests/${id}/reject`,
    { method: 'POST' }
  )
}
