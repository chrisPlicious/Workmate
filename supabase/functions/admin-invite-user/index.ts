import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors })
  }

  const anonClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  )

  const { data: { user: caller } } = await anonClient.auth.getUser()
  if (!caller) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors })

  const { data: callerProfile } = await anonClient
    .from('users').select('role').eq('id', caller.id).single()

  if (!callerProfile || !['hr_admin', 'super_admin'].includes(callerProfile.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403, headers: cors })
  }

  const serviceRoleKey = Deno.env.get('SERVICE_ROLE_KEY')
  if (!serviceRoleKey) {
    console.error('[admin-invite-user] SERVICE_ROLE_KEY secret not set')
    return Response.json({ error: 'Server misconfiguration: SERVICE_ROLE_KEY not set' }, { status: 500, headers: cors })
  }

  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    serviceRoleKey,
  )

  const body = await req.json()
  const { email, full_name, role, department_id, manager_id, position, phone, hire_date, birthday } = body

  if (!email || !full_name) {
    return Response.json({ error: 'email and full_name are required' }, { status: 400, headers: cors })
  }

  // email_confirm: true — admin auto-confirms so user can reset password via forgot-password flow
  // password required by Supabase auth API when creating without OTP flow
  const tempPassword = crypto.randomUUID() + crypto.randomUUID()
  const { data: { user: newUser }, error: createErr } = await adminClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { full_name, role: role ?? 'employee' },
  })

  if (createErr || !newUser) {
    return Response.json({ error: createErr?.message ?? 'Failed to create user' }, { status: 400, headers: cors })
  }

  const { data: profile, error: updateErr } = await adminClient
    .from('users')
    .update({ role, department_id, manager_id, position, phone, hire_date, birthday })
    .eq('id', newUser.id)
    .select()
    .single()

  if (updateErr) {
    return Response.json({ error: updateErr.message }, { status: 400, headers: cors })
  }

  await anonClient.rpc('write_audit', {
    p_action: 'employee.create',
    p_entity_type: 'user',
    p_entity_id: newUser.id,
    p_before: null,
    p_after: { email, full_name, role },
  })

  return Response.json({ data: profile }, { headers: cors })
})
