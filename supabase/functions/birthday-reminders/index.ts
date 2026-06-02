// birthday-reminders — daily cron Edge Function
// Schedule: "0 1 * * *" (01:00 UTC = 09:00 Asia/Manila)
// Calls create_birthday_reminders() which inserts birthday and work-anniversary
// notifications for employees whose birthday/hire_date matches today.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  )

  const { data, error } = await supabase.rpc('create_birthday_reminders')

  if (error) {
    console.error('create_birthday_reminders failed:', error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  console.log(`birthday-reminders: ${data} notifications created`)
  return new Response(JSON.stringify({ created: data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
