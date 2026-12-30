import { apiFetch } from './clients'

export type AuditAction =
  | 'ingredient_created'
  | 'ingredient_updated'
  | 'ingredient_merged'
  | 'ingredient_deleted'
  | 'request_approved'
  | 'request_rejected'

export interface AuditLog {
  _id: string
  user: {
    _id: string
    name?: string
    email?: string
  } | null
  action: AuditAction
  createdAt: string
  updatedAt: string
}

export function getAuditLogs(): Promise<AuditLog[]> {
  return apiFetch<AuditLog[]>('/api/audit-logs')
}