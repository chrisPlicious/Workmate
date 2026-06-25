// ai-confirm-action — Execute a confirmed AI-proposed HR action
// Auth: all authenticated users
// Requires: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders as buildCors } from '../_shared/cors.ts'

const AUDIT_ACTION_MAP: Record<string, string> = {
  submit_leave_request: 'leave_request_created',
  endorse_leave_request: 'leave_request_endorsed',
  cancel_leave_request: 'leave_request_cancelled',
  clock_in: 'attendance_clocked_in',
  clock_out: 'attendance_clocked_out',
  approve_leave: 'leave_request_approved',
  reject_leave: 'leave_request_rejected',
  submit_leave_request_for_employee: 'leave_request_created_for_employee',
  allocate_leave_credits: 'leave_credits_allocated',
  bulk_allocate_leave_credits: 'leave_credits_bulk_allocated',
}

const ENTITY_TYPE_MAP: Record<string, string> = {
  submit_leave_request: 'leave_requests',
  endorse_leave_request: 'leave_requests',
  cancel_leave_request: 'leave_requests',
  clock_in: 'attendance_logs',
  clock_out: 'attendance_logs',
  approve_leave: 'leave_requests',
  reject_leave: 'leave_requests',
  submit_leave_request_for_employee: 'leave_requests',
  allocate_leave_credits: 'leave_balances',
  bulk_allocate_leave_credits: 'leave_balances',
}

const MANAGER_ACTIONS = new Set(['approve_leave', 'reject_leave'])
const HR_ADMIN_ACTIONS = new Set(['submit_leave_request_for_employee', 'allocate_leave_credits', 'bulk_allocate_leave_credits'])

const REQUIRED_ARGS: Record<string, string[]> = {
  submit_leave_request: ['leave_type_id', 'start_date', 'end_date', 'leave_type_name'],
  endorse_leave_request: ['leave_request_id', 'leave_summary'],
  cancel_leave_request: ['leave_request_id', 'leave_summary'],
  clock_in: [],
  clock_out: [],
  approve_leave: ['leave_request_id', 'leave_summary', 'employee_name'],
  reject_leave: ['leave_request_id', 'leave_summary', 'employee_name'],
  submit_leave_request_for_employee: ['target_employee_id', 'leave_type_id', 'start_date', 'end_date', 'leave_type_name', 'target_employee_name'],
  allocate_leave_credits: ['target_employee_id', 'leave_type_id', 'year', 'entitled_hours', 'leave_type_name', 'target_employee_name'],
  bulk_allocate_leave_credits: ['employee_ids', 'employee_names', 'leave_type_id', 'leave_type_name', 'year', 'entitled_hours'],
}

Deno.serve(async (req) => {
  const corsHeaders = buildCors(req)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  )

  // Auth
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response(JSON.stringify({ data: null, error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token)
  if (authErr || !user) {
    return new Response(JSON.stringify({ data: null, error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const { data: profile } = await supabaseAdmin
    .from('users')
    .select('id, full_name, role')
    .eq('id', user.id)
    .single()

  if (!profile) {
    return new Response(JSON.stringify({ data: null, error: 'User profile not found' }), {
      status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const body = await req.json()
  const { action_type, args, idempotency_key } = body as {
    action_type: string
    args: Record<string, unknown>
    idempotency_key: string
  }

  if (!action_type || !idempotency_key || !AUDIT_ACTION_MAP[action_type]) {
    return new Response(JSON.stringify({ data: null, error: 'Invalid action_type or missing idempotency_key' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Role guard
  const isManagerOrAbove = ['manager', 'hr_admin', 'ceo', 'super_admin'].includes(profile.role)
  const isHrAdminOrAbove = ['hr_admin', 'super_admin'].includes(profile.role)
  if (MANAGER_ACTIONS.has(action_type) && !isManagerOrAbove) {
    return new Response(JSON.stringify({ data: null, error: 'Insufficient permissions for this action' }), {
      status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  if (HR_ADMIN_ACTIONS.has(action_type) && !isHrAdminOrAbove) {
    return new Response(JSON.stringify({ data: null, error: 'Insufficient permissions for this action' }), {
      status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Idempotency check: look for existing audit log with this key
  const { data: existingLog } = await supabaseAdmin
    .from('audit_logs')
    .select('id, entity_id')
    .eq('actor_id', profile.id)
    .eq('source', 'ai_assistant')
    .contains('before', { idempotency_key })
    .maybeSingle()

  if (existingLog) {
    return new Response(
      JSON.stringify({ data: { success: true, message: 'Action already completed.', entity_id: existingLog.entity_id }, error: null }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }

  // User-level client for RPC calls (preserves auth.uid() context in DB functions)
  const supabaseUser = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    },
  )

  const missingArgs = (REQUIRED_ARGS[action_type] ?? []).filter(
    (k) => args[k] === undefined || args[k] === null || args[k] === '',
  )
  if (missingArgs.length > 0) {
    return new Response(JSON.stringify({ data: null, error: `Missing required args: ${missingArgs.join(', ')}` }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  let entityId: string | null = null
  let resultMessage = ''
  let followUpAction: { action_type: string; args: Record<string, unknown>; idempotency_key: string; summary: string } | null = null

  // Execute action
  switch (action_type) {
    case 'submit_leave_request': {
      const { data, error } = await supabaseUser.rpc('submit_leave_request', {
        p_leave_type_id: args.leave_type_id,
        p_start_date: args.start_date,
        p_end_date: args.end_date,
        p_start_time: args.start_time,
        p_end_time: args.end_time,
        p_reason: args.reason ?? null,
        p_attachment_url: null,
      })
      if (error) throw new Error(error.message)
      entityId = data as string
      const timeWindow = args.start_time && args.end_time ? ` (${args.start_time}–${args.end_time})` : ''
      resultMessage = `Your ${args.leave_type_name} request (${args.start_date} to ${args.end_date}${timeWindow}) has been saved as a draft.`
      followUpAction = {
        action_type: 'endorse_leave_request',
        args: {
          leave_request_id: entityId,
          leave_summary: `${args.leave_type_name} ${args.start_date} to ${args.end_date}${timeWindow}`,
        },
        idempotency_key: crypto.randomUUID(),
        summary: `Endorse to HR (Checker 1) now?`,
      }
      break
    }

    case 'endorse_leave_request': {
      const { error } = await supabaseUser.rpc('endorse_leave_request', {
        p_request_id: args.leave_request_id,
      })
      if (error) throw new Error(error.message)
      entityId = args.leave_request_id as string
      resultMessage = `Your leave request (${args.leave_summary}) has been endorsed to HR for approval.`
      break
    }

    case 'cancel_leave_request': {
      const { error } = await supabaseUser.rpc('cancel_leave_request', {
        p_request_id: args.leave_request_id,
      })
      if (error) throw new Error(error.message)
      entityId = args.leave_request_id as string
      resultMessage = `Your leave request (${args.leave_summary}) has been cancelled.`
      break
    }

    case 'clock_in': {
      const { data, error } = await supabaseUser.rpc('clock_in', {
        p_location_lat: null,
        p_location_lng: null,
      })
      if (error) throw new Error(error.message)
      entityId = data as string
      const now = new Date().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Manila' })
      resultMessage = `You've been clocked in at ${now}.`
      break
    }

    case 'clock_out': {
      const { error } = await supabaseUser.rpc('clock_out')
      if (error) throw new Error(error.message)
      const now = new Date().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Manila' })
      resultMessage = `You've been clocked out at ${now}. Have a great rest of your day!`
      break
    }

    case 'approve_leave': {
      const { error } = await supabaseUser.rpc('approve_leave_request', {
        p_request_id: args.leave_request_id,
        p_comment: args.comment ?? null,
      })
      if (error) throw new Error(error.message)
      entityId = args.leave_request_id as string
      resultMessage = `${args.employee_name}'s leave request (${args.leave_summary}) has been approved. They will be notified.`
      break
    }

    case 'reject_leave': {
      const { error } = await supabaseUser.rpc('reject_leave_request', {
        p_request_id: args.leave_request_id,
        p_comment: args.comment ?? null,
      })
      if (error) throw new Error(error.message)
      entityId = args.leave_request_id as string
      resultMessage = `${args.employee_name}'s leave request (${args.leave_summary}) has been rejected. They will be notified.`
      break
    }

    case 'submit_leave_request_for_employee': {
      const { data, error } = await supabaseUser.rpc('submit_leave_request_for_employee', {
        p_target_user_id: args.target_employee_id,
        p_leave_type_id: args.leave_type_id,
        p_start_date: args.start_date,
        p_end_date: args.end_date,
        p_start_time: args.start_time,
        p_end_time: args.end_time,
        p_reason: args.reason ?? null,
        p_attachment_url: null,
      })
      if (error) throw new Error(error.message)
      entityId = data as string
      const timeWindow = args.start_time && args.end_time ? ` (${args.start_time}–${args.end_time})` : ''
      resultMessage = `${args.leave_type_name} leave filed for ${args.target_employee_name} from ${args.start_date} to ${args.end_date}${timeWindow}. The request has been submitted for approval.`
      break
    }

    case 'allocate_leave_credits': {
      // Routed through a SECURITY DEFINER RPC (user-scoped client) so the DB
      // re-authorizes via current_user_role(), keeping RLS as the backstop
      // instead of writing with the service-role client.
      const { data, error } = await supabaseUser.rpc('allocate_leave_credits', {
        p_target_user_id: args.target_employee_id,
        p_leave_type_id: args.leave_type_id,
        p_year: args.year,
        p_entitled_hours: args.entitled_hours,
      })
      if (error) throw new Error(error.message)
      entityId = data as string
      resultMessage = `${args.entitled_hours}h of ${args.leave_type_name} allocated to ${args.target_employee_name} for ${args.year}.`
      break
    }

    case 'bulk_allocate_leave_credits': {
      const employeeIds = args.employee_ids as string[]
      const employeeNames = args.employee_names as string[]
      const leaveTypeId = args.leave_type_id as string
      const leaveTypeName = args.leave_type_name as string
      const year = args.year as number
      const entitledHours = args.entitled_hours as number

      const results = await Promise.all(
        employeeIds.map(async (empId, i) => {
          const empName = (employeeNames[i] ?? empId) as string
          const { error } = await supabaseUser.rpc('allocate_leave_credits', {
            p_target_user_id: empId,
            p_leave_type_id: leaveTypeId,
            p_year: year,
            p_entitled_hours: entitledHours,
          })
          return { empName, success: !error, errorMsg: error?.message }
        })
      )

      const succeeded = results.filter((r) => r.success)
      const failed = results.filter((r) => !r.success)

      entityId = leaveTypeId
      if (failed.length === 0) {
        resultMessage = `${entitledHours}h of ${leaveTypeName} allocated to all ${succeeded.length} employees for ${year}.`
      } else {
        const failNames = failed.map((r) => r.empName).join(', ')
        resultMessage = `${entitledHours}h of ${leaveTypeName} allocated to ${succeeded.length}/${employeeIds.length} employees for ${year}. Failed: ${failNames}.`
      }
      break
    }

    default:
      return new Response(JSON.stringify({ data: null, error: 'Unknown action type' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
  }

  // Write audit log (includes idempotency_key in before for dedup)
  await supabaseAdmin.from('audit_logs').insert({
    actor_id: profile.id,
    action: AUDIT_ACTION_MAP[action_type],
    entity_type: ENTITY_TYPE_MAP[action_type],
    entity_id: entityId,
    before: { idempotency_key },
    after: { action_type, args, result_message: resultMessage },
    source: 'ai_assistant',
    ip: req.headers.get('x-forwarded-for') ?? null,
  })

  return new Response(
    JSON.stringify({
      data: {
        success: true,
        message: resultMessage,
        entity_id: entityId,
        ...(followUpAction ? { follow_up_action: followUpAction } : {}),
      },
      error: null,
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  )

  } catch (err) {
    console.error('ai-confirm-action error:', err)
    const msg = err instanceof Error ? err.message : 'Internal server error'
    return new Response(
      JSON.stringify({ data: null, error: msg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
