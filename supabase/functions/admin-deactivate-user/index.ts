// admin-deactivate-user — soft-delete an employee AND revoke their auth access.
// Auth: hr_admin / super_admin only.
// Mirrors admin-invite-user's role gate. Soft-deletes the public.users row and
// bans the auth.users account so the terminated employee can no longer sign in
// or mint new JWTs (existing access tokens expire on their own short TTL).
// Required secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SERVICE_ROLE_KEY.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

// ~100 years — effectively permanent. Reactivation lifts the ban explicitly.
const BAN_DURATION = '876000h'

Deno.serve(async (req) => {
  const cors = corsHeaders(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return Response.json({ data: null, error: 'Unauthorized' }, { status: 401, headers: cors })
  }

  const anonClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  )

  const { data: { user: caller } } = await anonClient.auth.getUser()
  if (!caller) return Response.json({ data: null, error: 'Unauthorized' }, { status: 401, headers: cors })

  const { data: callerProfile } = await anonClient
    .from('users').select('role').eq('id', caller.id).single()

  if (!callerProfile || !['hr_admin', 'super_admin'].includes(callerProfile.role)) {
    return Response.json({ data: null, error: 'Forbidden' }, { status: 403, headers: cors })
  }

  const serviceRoleKey = Deno.env.get('SERVICE_ROLE_KEY')
  if (!serviceRoleKey) {
    console.error('[admin-deactivate-user] SERVICE_ROLE_KEY secret not set')
    return Response.json({ data: null, error: 'Server misconfiguration' }, { status: 500, headers: cors })
  }

  const adminClient = createClient(Deno.env.get('SUPABASE_URL')!, serviceRoleKey)

  let id = ''
  try {
    const body = await req.json()
    id = String(body?.id ?? '')
  } catch {
    return Response.json({ data: null, error: 'Invalid request body' }, { status: 400, headers: cors })
  }
  if (!id) return Response.json({ data: null, error: 'id is required' }, { status: 400, headers: cors })

  if (id === caller.id) {
    return Response.json({ data: null, error: 'You cannot deactivate your own account' }, { status: 400, headers: cors })
  }

  // 1. Soft-delete the profile row.
  const { error: updateErr } = await adminClient
    .from('users')
    .update({ is_active: false, deleted_at: new Date().toISOString() })
    .eq('id', id)

  if (updateErr) {
    console.error('[admin-deactivate-user] soft-delete failed:', updateErr.message)
    return Response.json({ data: null, error: 'Failed to deactivate employee' }, { status: 400, headers: cors })
  }

  // 2. Revoke auth access — ban the account so they cannot log in or refresh.
  const { error: banErr } = await adminClient.auth.admin.updateUserById(id, {
    ban_duration: BAN_DURATION,
  })
  if (banErr) {
    // Profile is already soft-deleted; surface the partial failure for retry.
    console.error('[admin-deactivate-user] auth ban failed:', banErr.message)
    return Response.json(
      { error: 'Employee soft-deleted but auth revoke failed — please retry' },
      { status: 502, headers: cors },
    )
  }

  await anonClient.rpc('write_audit', {
    p_action: 'employee.deactivate',
    p_entity_type: 'user',
    p_entity_id: id,
    p_before: null,
    p_after: { is_active: false, auth_revoked: true },
  })

  return Response.json({ data: { id, deactivated: true }, error: null }, { headers: cors })
})
