// ai-chat — AI Knowledge Assistant (read-only, Phase 9)
// Auth: all authenticated users
// Requires: ANTHROPIC_API_KEY, OPENAI_API_KEY Edge Function secrets

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.32.1'

interface LeaveBalance {
  entitled_hours: number
  used_hours: number
  pending_hours: number
  leave_types: { name: string } | null
}

interface AttendanceLog {
  work_date: string
  clock_in_at: string | null
  clock_out_at: string | null
  status: string
}

interface PayslipNotification {
  metadata: { email_subject?: string } | null
  created_at: string
}

interface LeaveRequestRow {
  start_date: string
  end_date: string
  status: string
  leave_types: { name: string } | null
  users: { full_name: string; manager_id: string | null } | null
}

interface MatchedChunk {
  id: string
  document_id: string
  content: string
  chunk_index: number
  similarity: number
  doc_title: string
  doc_label: string
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SYSTEM_PROMPT = `You are MyHR Assistant, an intelligent HR assistant. You help employees with questions about their own HR data and company policies.

You have access to:
- The employee's current HR data (leave balances, attendance, payslip history)
- Company policy documents (via retrieved context)

Rules:
- Answer ONLY from the provided HR data and policy context. Never fabricate numbers or policy details.
- If information is not in the provided context, say clearly: "I don't have that information."
- For leave balances or attendance data, always quote the exact numbers provided.
- Never execute actions — this is a read-only assistant.
- When answering policy questions, cite the source document name.
- Keep responses concise and professional but approachable.
- For managers: you may see team-level aggregates in addition to personal data.
- For HR admins: you may see organisation-wide aggregates.`

async function embedQuery(text: string, apiKey: string): Promise<number[]> {
  const res = await fetch('https://api.voyageai.com/v1/embeddings', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'voyage-large-2', input: [text] }),
  })
  if (!res.ok) throw new Error(`Embedding error: ${await res.text()}`)
  const data = await res.json()
  return data.data[0].embedding
}

Deno.serve(async (req) => {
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
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token)
  if (authErr || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const { data: profile } = await supabaseAdmin
    .from('users')
    .select('id, full_name, role, department_id, manager_id')
    .eq('id', user.id)
    .single()

  if (!profile) {
    return new Response(JSON.stringify({ error: 'User profile not found' }), {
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

  // Count user messages today (each conversation.messages has alternating user/assistant entries)
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const { data: todayConvs } = await supabaseAdmin
    .from('ai_conversations')
    .select('messages')
    .eq('user_id', profile.id)
    .gte('updated_at', todayStart.toISOString())

  const userMsgCount = (todayConvs ?? []).reduce((sum, c) => {
    const msgs = c.messages as Array<{ role: string }>
    return sum + msgs.filter((m) => m.role === 'user').length
  }, 0)

  if (userMsgCount >= dailyLimit) {
    return new Response(
      JSON.stringify({ error: `Daily limit of ${dailyLimit} messages reached. Try again tomorrow.` }),
      { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }

  const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
  const openaiKey = Deno.env.get('VOYAGE_API_KEY')
  if (!anthropicKey || !openaiKey) {
    return new Response(JSON.stringify({ error: 'ANTHROPIC_API_KEY or VOYAGE_API_KEY not configured' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const body = await req.json()
  const { message, conversation_id } = body as { message: string; conversation_id?: string }

  if (!message?.trim()) {
    return new Response(JSON.stringify({ error: 'message required' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Load or create conversation
  let convId = conversation_id
  let history: Array<{ role: string; content: string; created_at: string }> = []

  if (convId) {
    const { data: conv } = await supabaseAdmin
      .from('ai_conversations')
      .select('messages')
      .eq('id', convId)
      .eq('user_id', profile.id)
      .single()
    if (conv) history = conv.messages as typeof history
  }

  // Rolling summary compaction: keep last 20 messages to bound token cost
  if (history.length > 20) {
    history = history.slice(-20)
  }

  // Gather live HR context
  const today = new Date().toISOString().split('T')[0]

  const [
    { data: leaveBalances },
    { data: recentAttendance },
    { data: recentPayslips },
  ] = await Promise.all([
    supabaseAdmin
      .from('leave_balances')
      .select('entitled_hours, used_hours, pending_hours, leave_types(name)')
      .eq('user_id', profile.id)
      .eq('year', new Date().getFullYear()),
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
  ])

  // Manager: also fetch pending team leave requests
  let teamPendingLeave: Array<{ full_name: string; leave_type: string; start_date: string; end_date: string }> = []
  if (profile.role === 'manager' || profile.role === 'hr_admin' || profile.role === 'super_admin') {
    const { data: teamLeave } = await supabaseAdmin
      .from('leave_requests')
      .select('start_date, end_date, status, leave_types(name), users!leave_requests_user_id_fkey(full_name, manager_id)')
      .eq('status', 'pending')

    if (teamLeave) {
      teamPendingLeave = (teamLeave as LeaveRequestRow[])
        .filter((r) => {
          if (profile.role === 'manager') return r.users?.manager_id === profile.id
          return true
        })
        .map((r) => ({
          full_name: r.users?.full_name ?? 'Unknown',
          leave_type: r.leave_types?.name ?? 'Leave',
          start_date: r.start_date,
          end_date: r.end_date,
        }))
    }
  }

  // Build HR context string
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

  let hrContext = `Employee: ${profile.full_name} (${profile.role})
Today: ${today}

Leave Balances (${new Date().getFullYear()}):
${leaveText}

Recent Attendance (last 7 days):
${attendText}

Recent Payslip Notifications:
${payslipText}`

  if (teamPendingLeave.length > 0) {
    hrContext += `\n\nPending Team Leave Requests (${teamPendingLeave.length}):\n` +
      teamPendingLeave.map((r) => `- ${r.full_name}: ${r.leave_type} (${r.start_date} to ${r.end_date})`).join('\n')
  }

  // Vector similarity search for relevant policy chunks
  const queryEmbedding = await embedQuery(message, openaiKey)
  const { data: chunks } = await supabaseAdmin.rpc('match_knowledge_chunks', {
    query_embedding: queryEmbedding,
    match_threshold: 0.3,
    match_count: 5,
  })

  let policyContext = ''
  const sources: Array<{ doc_title: string; doc_label: string }> = []

  if (chunks && chunks.length > 0) {
    policyContext = (chunks as MatchedChunk[])
      .map((c) => {
        const srcKey = `${c.doc_title}|${c.doc_label}`
        if (!sources.find((s) => `${s.doc_title}|${s.doc_label}` === srcKey)) {
          sources.push({ doc_title: c.doc_title, doc_label: c.doc_label })
        }
        return `[${c.doc_title}]\n${c.content}`
      })
      .join('\n\n---\n\n')
  }

  // Build Claude messages
  const anthropic = new Anthropic({ apiKey: anthropicKey })

  const userMessageContent = [
    `<hr_context>\n${hrContext}\n</hr_context>`,
    policyContext ? `<policy_context>\n${policyContext}\n</policy_context>` : '',
    `User question: ${message}`,
  ].filter(Boolean).join('\n\n')

  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    })),
    { role: 'user', content: userMessageContent },
  ]

  const response = await anthropic.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    system: [
      {
        type: 'text',
        text: SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages,
  })

  const reply = response.content[0].type === 'text' ? response.content[0].text : ''
  const now = new Date().toISOString()

  // Persist conversation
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
      reply,
      conversation_id: convId,
      sources,
      rate_limit_remaining: dailyLimit - userMsgCount - 1,
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  )

  } catch (err) {
    console.error('ai-chat error:', err)
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
