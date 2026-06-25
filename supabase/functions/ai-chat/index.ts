// ai-chat — AI Knowledge + Transactional Assistant (Phase 10)
// Auth: all authenticated users
// Requires: ANTHROPIC_API_KEY, VOYAGE_API_KEY Edge Function secrets

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.32.1'

import type {
  AttendanceLog,
  CalendarRow,
  ConversationMessage,
  EmployeeListItem,
  LeaveBalance,
  LeaveType,
  MatchedChunk,
  PayslipNotification,
  PendingLeaveRequest,
  ProposedAction,
  TeamPendingLeave,
} from './types.ts'
import { SYSTEM_PROMPT } from './system-prompt.ts'
import { READ_ONLY_TOOLS, TOOLS } from './tools.ts'
import { buildActionSummary, embedQuery, withRetry } from './utils.ts'
import { executeReadOnlyTool } from './tool-handlers.ts'
import { corsHeaders as buildCors } from '../_shared/cors.ts'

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
    .select('id, full_name, role, department_id, manager_id')
    .eq('id', user.id)
    .single()

  if (!profile) {
    return new Response(JSON.stringify({ data: null, error: 'User profile not found' }), {
      status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Rate limit check
  const { data: settings } = await supabaseAdmin
    .from('company_settings')
    .select('ai_rate_limit_per_user_per_day, timezone')
    .single()

  const dailyLimit = settings?.ai_rate_limit_per_user_per_day ?? 50
  const timezone = settings?.timezone ?? 'Asia/Manila'

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const { data: todayConvs } = await supabaseAdmin
    .from('ai_conversations')
    .select('messages')
    .eq('user_id', profile.id)
    .gte('updated_at', todayStart.toISOString())

  const userMsgCount = (todayConvs ?? []).reduce((sum, c) => {
    const msgs = c.messages as ConversationMessage[]
    return sum + msgs.filter((m) => m.role === 'user').length
  }, 0)

  if (userMsgCount >= dailyLimit) {
    return new Response(
      JSON.stringify({ data: null, error: `Daily limit of ${dailyLimit} messages reached. Try again tomorrow.` }),
      { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }

  const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
  const voyageKey = Deno.env.get('VOYAGE_API_KEY')
  if (!anthropicKey || !voyageKey) {
    return new Response(JSON.stringify({ data: null, error: 'ANTHROPIC_API_KEY or VOYAGE_API_KEY not configured' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const body = await req.json()
  const { message, conversation_id } = body as { message: string; conversation_id?: string }

  if (!message?.trim()) {
    return new Response(JSON.stringify({ data: null, error: 'message required' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Load or create conversation
  let convId = conversation_id
  let history: ConversationMessage[] = []

  if (convId) {
    const { data: conv } = await supabaseAdmin
      .from('ai_conversations')
      .select('messages')
      .eq('id', convId)
      .eq('user_id', profile.id)
      .single()
    if (conv) history = conv.messages as ConversationMessage[]
  }

  // Rolling summary compaction: keep last 20 messages, always starting on a user turn
  if (history.length > 20) {
    history = history.slice(-20)
  }
  while (history.length > 0 && history[0].role !== 'user') {
    history = history.slice(1)
  }

  const today = new Date().toISOString().split('T')[0]
  const isManagerOrAbove = profile.role === 'manager' || profile.role === 'hr_admin' || profile.role === 'super_admin'

  const currentYear = new Date().getFullYear()

  // Fetch all HR context in parallel
  const [
    { data: leaveBalances },
    { data: recentAttendance },
    { data: recentPayslips },
    { data: leaveTypes },
    { data: myPendingRequests },
    { data: todayAttendance },
    { data: calendarEvents },
  ] = await Promise.all([
    supabaseAdmin
      .from('leave_balances')
      .select('entitled_hours, used_hours, pending_hours, leave_types(name)')
      .eq('user_id', profile.id)
      .eq('year', currentYear),
    supabaseAdmin
      .from('attendance_logs')
      .select('work_date, clock_in_at, clock_out_at, status')
      .eq('user_id', profile.id)
      .gte('work_date', new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0])
      .order('work_date', { ascending: false }),
    supabaseAdmin
      .from('notifications')
      .select('metadata, created_at')
      .eq('user_id', profile.id)
      .eq('type', 'payslip')
      .order('created_at', { ascending: false })
      .limit(3),
    supabaseAdmin
      .from('leave_types')
      .select('id, name, allows_half_day, date_direction, min_advance_days, requires_credits')
      .eq('is_active', true)
      .order('name'),
    supabaseAdmin
      .from('leave_requests')
      .select('id, start_date, end_date, status, leave_types(name)')
      .eq('user_id', profile.id)
      .in('status', ['draft', 'pending_checker1', 'pending_checker2', 'pending_approver'])
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('attendance_logs')
      .select('work_date, clock_in_at, clock_out_at, status')
      .eq('user_id', profile.id)
      .eq('work_date', today)
      .maybeSingle(),
    supabaseAdmin
      .from('calendar')
      .select('holiday_date, name, event_type, is_tentative')
      .gte('holiday_date', `${currentYear}-01-01`)
      .lte('holiday_date', `${currentYear}-12-31`)
      .order('holiday_date'),
  ])

  // Manager/HR: fetch employee list so Claude can resolve names to IDs for onboarding tools
  let employeeList: EmployeeListItem[] = []
  if (isManagerOrAbove) {
    const { data: empData } = await supabaseAdmin
      .from('users')
      .select('id, full_name, department:departments!department_id(name)')
      .eq('is_active', true)
      .order('full_name')
    employeeList = (empData ?? []) as EmployeeListItem[]
  }

  // Fetch team pending leave requests scoped to the stage this role can action
  let teamPendingLeave: Array<{ id: string; full_name: string; leave_type: string; start_date: string; end_date: string }> = []
  if (isManagerOrAbove) {
    // Each role sees only the stage they approve
    const pendingStatus =
      profile.role === 'hr_admin' ? 'pending_checker1'
      : profile.role === 'manager' ? 'pending_checker2'
      : 'pending_approver' // super_admin / ceo

    const { data: teamLeave } = await supabaseAdmin
      .from('leave_requests')
      .select('id, start_date, end_date, leave_types(name), users!leave_requests_user_id_fkey(full_name, manager_id)')
      .eq('status', pendingStatus)

    if (teamLeave) {
      teamPendingLeave = (teamLeave as TeamPendingLeave[])
        .filter((r) => {
          if (profile.role === 'manager') return r.users?.manager_id === profile.id
          return true
        })
        .map((r) => ({
          id: r.id,
          full_name: r.users?.full_name ?? 'Unknown',
          leave_type: r.leave_types?.name ?? 'Leave',
          start_date: r.start_date,
          end_date: r.end_date,
        }))
    }
  }

  // Build HR context string
  const calendarText = ((calendarEvents ?? []) as CalendarRow[])
    .map((e) => `${e.holiday_date} ${e.name} (${e.event_type})${e.is_tentative ? ' (tentative)' : ''}`)
    .join('\n') || 'No calendar events.'

  const leaveText = ((leaveBalances ?? []) as LeaveBalance[])
    .map((b) => {
      const remaining = b.entitled_hours - b.used_hours - b.pending_hours
      return `${b.leave_types?.name}: ${remaining}h remaining (${b.used_hours}h used, ${b.pending_hours}h pending of ${b.entitled_hours}h entitled)`
    })
    .join('\n') || 'No leave balance data.'

  const attendText = ((recentAttendance ?? []) as AttendanceLog[])
    .slice(0, 5)
    .map((a) => `${a.work_date}: ${a.status}${a.clock_in_at ? ` (in: ${new Date(a.clock_in_at).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: timezone })})` : ''}`)
    .join('\n') || 'No recent attendance records.'

  const payslipText = ((recentPayslips ?? []) as PayslipNotification[])
    .map((n) => `${new Date(n.created_at).toLocaleDateString('en-PH')}: ${n.metadata?.email_subject ?? 'Payslip received'}`)
    .join('\n') || 'No payslip notifications found.'

  const leaveTypesText = ((leaveTypes ?? []) as LeaveType[])
    .map((t) => {
      const advanceNote = t.min_advance_days > 0 ? `, min_advance_days: ${t.min_advance_days}` : ''
      const creditsNote = !t.requires_credits ? ', requires_credits: false (no balance needed — file anytime)' : ''
      return `- ${t.name} (id: ${t.id}, date_direction: ${t.date_direction}${advanceNote}${creditsNote})`
    })
    .join('\n') || 'No leave types available.'

  const LEAVE_STATUS_LABEL: Record<string, string> = {
    draft: 'Draft (can withdraw)',
    pending_checker1: 'Awaiting HR',
    pending_checker2: 'Awaiting Manager',
    pending_approver: 'Awaiting CEO',
  }
  const myPendingText = ((myPendingRequests ?? []) as PendingLeaveRequest[])
    .map((r) => `- ${r.leave_types?.name} ${r.start_date} to ${r.end_date} [${LEAVE_STATUS_LABEL[r.status] ?? r.status}] (id: ${r.id})`)
    .join('\n') || 'No active leave requests.'

  const todayLog = todayAttendance as AttendanceLog | null
  const clockStatus = todayLog
    ? todayLog.clock_out_at
      ? `Clocked in at ${new Date(todayLog.clock_in_at!).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: timezone })}, clocked out at ${new Date(todayLog.clock_out_at).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: timezone })}`
      : `Clocked in at ${new Date(todayLog.clock_in_at!).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', timeZone: timezone })} — not yet clocked out`
    : 'Not clocked in today'

  let hrContext = `Employee: ${profile.full_name} (${profile.role})
Today: ${today}

Leave Balances (${currentYear}):
${leaveText}

Available Leave Types (use these IDs for submit_leave_request):
${leaveTypesText}

Your Active Leave Requests (Draft = use ID for endorse_leave_request to send for approval, or cancel_leave_request to withdraw):
${myPendingText}

Today's Attendance: ${clockStatus}

Recent Attendance (last 7 days):
${attendText}

Recent Payslip Notifications:
${payslipText}

Company Calendar (${currentYear}):
${calendarText}`

  if (teamPendingLeave.length > 0) {
    hrContext += `\n\nTeam Pending Leave Requests (use IDs for approve_leave/reject_leave):\n` +
      teamPendingLeave.map((r) => `- ${r.full_name}: ${r.leave_type} ${r.start_date} to ${r.end_date} (id: ${r.id})`).join('\n')
  } else if (isManagerOrAbove) {
    hrContext += '\n\nTeam Pending Leave Requests: None'
  }

  if (employeeList.length > 0) {
    hrContext += `\n\nEmployees (use employee_id for get_employee_onboarding_progress and target_employee_id for HR leave filing / credit allocation; department shown for scoping "all X department" requests):\n` +
      employeeList.map((e) => `- ${e.full_name} (id: ${e.id}, department: ${e.department?.name ?? 'Unassigned'})`).join('\n')
  }

  // Vector similarity search for relevant policy chunks
  // Multi-turn RAG: include previous user message for better follow-up retrieval
  const prevUserMsg = [...history].reverse().find((m) => m.role === 'user')?.content
  const embeddingInput = prevUserMsg ? `${prevUserMsg}\n${message}` : message

  let queryEmbedding: number[]
  try {
    queryEmbedding = await withRetry(() => embedQuery(embeddingInput, voyageKey))
  } catch {
    queryEmbedding = []
  }

  let chunks: MatchedChunk[] | null = null
  if (queryEmbedding.length > 0) {
    try {
      const { data: rpcChunks } = await withRetry(() =>
        supabaseAdmin.rpc('match_knowledge_chunks', {
          query_embedding: queryEmbedding,
          match_threshold: 0.72,
          match_count: 5,
        })
      )
      chunks = rpcChunks
    } catch {
      chunks = null
    }
  }

  let policyContext = ''
  const sources: Array<{ doc_title: string; doc_label: string }> = []

  if (chunks && chunks.length > 0) {
    policyContext = (chunks as MatchedChunk[])
      .map((c) => {
        return `[${c.doc_title}]\n${c.content}`
      })
      .join('\n\n---\n\n')

    // Only populate sources when chunks were actually injected into policy_context
    if (policyContext) {
      for (const c of chunks as MatchedChunk[]) {
        const srcKey = `${c.doc_title}|${c.doc_label}`
        if (!sources.find((s) => `${s.doc_title}|${s.doc_label}` === srcKey)) {
          sources.push({ doc_title: c.doc_title, doc_label: c.doc_label })
        }
      }
    }
  }

  // Build Claude messages
  const anthropic = new Anthropic({ apiKey: anthropicKey })

  const userMessageContent = [
    `<hr_context>\n${hrContext}\n</hr_context>`,
    policyContext ? `<policy_context>\n${policyContext}\n</policy_context>` : '',
    `User message: ${message}`,
  ].filter(Boolean).join('\n\n')

  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessageContent },
  ]

  // Use sonnet for tool-calling accuracy (per Phase 10 plan notes)
  // max_tokens raised from 1024: bulk actions (e.g. allocate credits for a whole department)
  // can require dozens of tool_use blocks in one response — 1024 truncated mid-array.
  const response = await withRetry(() => anthropic.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 8192,
    temperature: 0.3,
    system: [
      {
        type: 'text',
        text: SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    tools: TOOLS,
    messages,
  }))

  // Extract text and ALL tool_use blocks
  const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text')
  const toolUseBlocks = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
  const transactionalBlocks = toolUseBlocks.filter((b) => !READ_ONLY_TOOLS.has(b.name))
  const readOnlyBlocks = toolUseBlocks.filter((b) => READ_ONLY_TOOLS.has(b.name))

  let reply = textBlock?.text ?? (toolUseBlocks.length > 0
    ? `I've prepared the following action for your confirmation:`
    : 'I encountered an unexpected response format.')

  let proposedActions: ProposedAction[] | undefined

  if (readOnlyBlocks.length > 0 && transactionalBlocks.length === 0) {
    // All tool calls are read-only — execute all in parallel, provide all results
    const toolResults = await Promise.all(
      readOnlyBlocks.map(async (block) => {
        const result = await executeReadOnlyTool(
          block.name,
          block.input as Record<string, unknown>,
          profile.id,
          profile.role,
          supabaseAdmin,
        )
        return { type: 'tool_result' as const, tool_use_id: block.id, content: result }
      })
    )

    const messagesWithResult: Anthropic.MessageParam[] = [
      ...messages,
      { role: 'assistant', content: response.content },
      { role: 'user', content: toolResults },
    ]

    const response2 = await withRetry(() => anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 8192,
      temperature: 0.3,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      tools: TOOLS,
      messages: messagesWithResult,
    }))

    const textBlock2 = response2.content.find((b): b is Anthropic.TextBlock => b.type === 'text')
    reply = textBlock2?.text ?? toolResults.map((r) => r.content).join('\n\n')
  } else if (transactionalBlocks.length > 0) {
    // One or more transactional tools — propose ALL for user confirmation.
    // Defense in depth: drop any block missing a required field (e.g. from a
    // response truncated by max_tokens) instead of proposing a malformed action.
    const requiredByTool = new Map(TOOLS.map((t) => [t.name, t.input_schema.required ?? []]))
    const validBlocks = transactionalBlocks.filter((block) => {
      const input = block.input as Record<string, unknown>
      const required = requiredByTool.get(block.name) ?? []
      return required.every((key) => input[key] !== undefined && input[key] !== null && input[key] !== '')
    })
    const droppedCount = transactionalBlocks.length - validBlocks.length

    proposedActions = validBlocks.map((block) => ({
      action_type: block.name,
      args: block.input as Record<string, unknown>,
      idempotency_key: crypto.randomUUID(),
      summary: buildActionSummary(block.name, block.input as Record<string, unknown>),
    }))

    if (droppedCount > 0) {
      reply += `\n\n⚠️ ${droppedCount} action(s) couldn't be prepared due to an incomplete response — please ask me to try again, ideally in a smaller batch.`
    }
  }

  const now = new Date().toISOString()

  // Store only text in history (never store tool_use blocks — they confuse subsequent Claude calls)
  const updatedHistory = [
    ...history,
    { role: 'user', content: message, created_at: now },
    { role: 'assistant', content: reply, created_at: now },
  ]

  if (convId) {
    await supabaseAdmin
      .from('ai_conversations')
      .update({ messages: updatedHistory })
      .eq('id', convId)
  } else {
    const { data: newConv } = await supabaseAdmin
      .from('ai_conversations')
      .insert({ user_id: profile.id, messages: updatedHistory })
      .select('id')
      .single()
    convId = newConv?.id
  }

  return new Response(
    JSON.stringify({
      data: {
        reply,
        conversation_id: convId,
        sources,
        rate_limit_remaining: dailyLimit - userMsgCount - 1,
        ...(proposedActions?.length ? { proposed_actions: proposedActions } : {}),
      },
      error: null,
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  )

  } catch (err) {
    console.error('ai-chat error:', err)
    const status = (err as { status?: number })?.status
    if (status === 429) {
      return new Response(
        JSON.stringify({ data: null, error: 'AI rate limit reached. Please wait a moment and try again.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }
    if (status === 529) {
      return new Response(
        JSON.stringify({ data: null, error: 'AI service is temporarily overloaded. Please try again in a few seconds.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }
    return new Response(
      JSON.stringify({ data: null, error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
