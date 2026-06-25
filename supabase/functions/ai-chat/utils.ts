export async function withRetry<T>(
  fn: () => Promise<T>,
  { attempts = 3, baseDelayMs = 200 }: { attempts?: number; baseDelayMs?: number } = {},
): Promise<T> {
  let lastErr: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (err) {
      lastErr = err
      // Don't retry rate-limit or bad-request errors — they won't resolve within the retry window
      const status = (err as { status?: number })?.status
      if (status === 429 || status === 400) throw err
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(3, i)))
      }
    }
  }
  throw lastErr
}

export async function embedQuery(text: string, apiKey: string): Promise<number[]> {
  const res = await fetch('https://api.voyageai.com/v1/embeddings', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'voyage-large-2', input: [text] }),
  })
  if (!res.ok) throw new Error(`Embedding error: ${await res.text()}`)
  const data = await res.json()
  return data.data[0].embedding
}

export function buildActionSummary(name: string, input: Record<string, unknown>): string {
  switch (name) {
    case 'submit_leave_request': {
      const timeWindow = input.start_time && input.end_time ? ` (${input.start_time}–${input.end_time})` : ''
      return `Submit ${input.leave_type_name}: ${input.start_date} to ${input.end_date}${timeWindow}${input.reason ? ` — "${input.reason}"` : ''}`
    }
    case 'endorse_leave_request':
      return `Endorse leave to HR: ${input.leave_summary}`
    case 'cancel_leave_request':
      return `Withdraw leave: ${input.leave_summary}`
    case 'clock_in':
      return 'Clock in now'
    case 'clock_out':
      return 'Clock out now'
    case 'approve_leave':
      return `Approve ${input.employee_name}'s leave: ${input.leave_summary}${input.comment ? ` — "${input.comment}"` : ''}`
    case 'reject_leave':
      return `Reject ${input.employee_name}'s leave: ${input.leave_summary} — Reason: "${input.comment}"`
    case 'submit_leave_request_for_employee': {
      const timeWindow = input.start_time && input.end_time ? ` (${input.start_time}–${input.end_time})` : ''
      return `File ${input.leave_type_name} for ${input.target_employee_name}: ${input.start_date} to ${input.end_date}${timeWindow}${input.reason ? ` — "${input.reason}"` : ''}`
    }
    case 'allocate_leave_credits':
      return `Allocate ${input.entitled_hours}h of ${input.leave_type_name} credits to ${input.target_employee_name} for ${input.year}`
    case 'bulk_allocate_leave_credits': {
      const count = Array.isArray(input.employee_ids) ? input.employee_ids.length : '?'
      return `Allocate ${input.entitled_hours}h of ${input.leave_type_name} to ${count} employee(s) for ${input.year}`
    }
    default:
      return `Execute: ${name}`
  }
}
