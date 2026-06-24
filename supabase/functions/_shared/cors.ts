// Shared CORS helper — restricts Access-Control-Allow-Origin to known app origins.
//
// Allowed origins come from the ALLOWED_ORIGINS secret (comma-separated list of
// full origins, e.g. "https://app.example.com,http://localhost:5173").
// When the secret is UNSET, falls back to '*' so existing deployments (including
// local dev) keep working — set the secret to activate the restriction.
//
// Usage inside a handler:
//   const cors = corsHeaders(req)
//   if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

const allowList: string[] = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  }
  if (allowList.length === 0) {
    headers['Access-Control-Allow-Origin'] = '*'
  } else if (allowList.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  // unknown origin: omit header — browser blocks the cross-origin request
  return headers
}
