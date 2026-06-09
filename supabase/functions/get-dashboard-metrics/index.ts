// get-dashboard-metrics — HR Admin aggregated dashboard metrics
// Called by hr_admin/super_admin clients via supabase.functions.invoke()
// Uses service role key to bypass RLS for org-wide aggregates

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  )

  // Verify caller is authenticated + has hr_admin or super_admin role
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token)
  if (authErr || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const { data: profile } = await supabaseAdmin
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || !['hr_admin', 'super_admin'].includes(profile.role)) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const today = new Date().toISOString().split('T')[0]

  const [
    { count: headcount },
    { count: onLeaveToday },
    { count: pendingApprovals },
    { data: attendanceToday },
    { data: onboardingProgress },
    { count: activeEmployees },
  ] = await Promise.all([
    // Headcount: active non-deleted employees
    supabaseAdmin
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true)
      .is('deleted_at', null)
      .neq('role', 'super_admin'),

    // On leave today: approved leaves covering today
    supabaseAdmin
      .from('leave_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved')
      .lte('start_date', today)
      .gte('end_date', today),

    // Pending approvals
    supabaseAdmin
      .from('leave_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),

    // Attendance today: present + late
    supabaseAdmin
      .from('attendance_logs')
      .select('status')
      .eq('work_date', today)
      .in('status', ['present', 'late', 'on_leave']),

    // Onboarding: all progress rows
    supabaseAdmin
      .from('onboarding_progress')
      .select('user_id, is_complete'),

    // Active employees (denominator for attendance rate)
    supabaseAdmin
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true)
      .is('deleted_at', null)
      .neq('role', 'super_admin'),
  ])

  // Attendance rate: (present + late) / active employees * 100
  const presentCount = (attendanceToday ?? []).filter(
    (r: { status: string }) => r.status === 'present' || r.status === 'late',
  ).length
  const total = activeEmployees ?? 1
  const attendanceRate = total > 0 ? Math.round((presentCount / total) * 100) : 0

  // Onboarding completion rate: avg per-user completion %
  const byUser = new Map<string, { total: number; done: number }>()
  for (const row of onboardingProgress ?? []) {
    if (!byUser.has(row.user_id)) byUser.set(row.user_id, { total: 0, done: 0 })
    const entry = byUser.get(row.user_id)!
    entry.total++
    if (row.is_complete) entry.done++
  }
  const completionPcts = Array.from(byUser.values()).map((e) =>
    e.total > 0 ? (e.done / e.total) * 100 : 0,
  )
  const onboardingCompletionRate =
    completionPcts.length > 0
      ? Math.round(completionPcts.reduce((a, b) => a + b, 0) / completionPcts.length)
      : 0

  const metrics = {
    headcount: headcount ?? 0,
    on_leave_today: onLeaveToday ?? 0,
    pending_approvals: pendingApprovals ?? 0,
    attendance_rate: attendanceRate,
    onboarding_completion_rate: onboardingCompletionRate,
  }

  return new Response(JSON.stringify(metrics), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
