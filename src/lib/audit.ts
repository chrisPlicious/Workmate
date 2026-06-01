import { supabase } from './supabase'
import type { AuditSource } from '@/types'

export async function writeAudit(params: {
  action: string
  entityType: string
  entityId: string
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
  source?: AuditSource
}): Promise<void> {
  const { error } = await supabase.rpc('write_audit', {
    p_action: params.action,
    p_entity_type: params.entityType,
    p_entity_id: params.entityId,
    p_before: params.before ?? null,
    p_after: params.after ?? null,
    p_source: params.source ?? 'web',
  })
  if (error) {
    console.error('[audit] write failed:', error.message)
  }
}
