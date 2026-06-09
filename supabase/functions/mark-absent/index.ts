// mark-absent — daily cron Edge Function
// Schedule: run after attendance_cutoff_time each day (e.g. "0 2 * * *" for 10:00 Asia/Manila = 02:00 UTC)
// Calls mark_absent_for_today() which inserts absent rows for employees with no clock-in and no approved leave.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  // Reject non-POST requests
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  )

  const { data, error } = await supabase.rpc('mark_absent_for_today')

  if (error) {
    console.error('mark_absent_for_today failed:', error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  console.log(`mark-absent: ${data} rows inserted`)
  return new Response(JSON.stringify({ marked_absent: data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
