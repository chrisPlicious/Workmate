// embed-document — chunks a knowledge document and stores vector embeddings
// Auth: hr_admin / super_admin only
// Uses raw fetch (no supabase-js SDK) to stay within edge function memory limits
// Text extraction is done client-side at upload time; this function reads extracted_text directly.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const CHUNK_SIZE = 1500
const CHUNK_OVERLAP = 200

function chunkText(text: string): string[] {
  const chunks: string[] = []
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  let start = 0

  while (start < clean.length) {
    let end = Math.min(start + CHUNK_SIZE, clean.length)

    if (end < clean.length) {
      const paraBreak = clean.lastIndexOf('\n\n', end)
      const sentBreak = clean.lastIndexOf('. ', end)
      const mid = start + CHUNK_SIZE / 2
      if (paraBreak > mid) end = paraBreak
      else if (sentBreak > mid) end = sentBreak + 1
    }

    const chunk = clean.slice(start, end).trim()
    if (chunk.length > 50) chunks.push(chunk)
    start = end - CHUNK_OVERLAP
    if (start >= clean.length) break
  }

  return chunks
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const SUPA_URL = Deno.env.get('SUPABASE_URL') ?? ''
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const VOYAGE_KEY = Deno.env.get('VOYAGE_API_KEY')

    if (!VOYAGE_KEY) {
      return new Response(JSON.stringify({ error: 'VOYAGE_API_KEY not configured' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Auth
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const token = authHeader.replace('Bearer ', '')

    const userRes = await fetch(`${SUPA_URL}/auth/v1/user`, {
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': SERVICE_KEY },
    })
    if (!userRes.ok) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const { id: userId } = await userRes.json()

    // Role check
    const profileRes = await fetch(
      `${SUPA_URL}/rest/v1/users?select=role&id=eq.${userId}&limit=1`,
      { headers: { 'Authorization': `Bearer ${SERVICE_KEY}`, 'apikey': SERVICE_KEY } },
    )
    const profiles = await profileRes.json()
    if (!profiles[0] || !['hr_admin', 'super_admin'].includes(profiles[0].role)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { document_id } = await req.json()
    if (!document_id) {
      return new Response(JSON.stringify({ error: 'document_id required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Fetch document metadata (includes extracted_text)
    const docRes = await fetch(
      `${SUPA_URL}/rest/v1/knowledge_documents?select=*&id=eq.${document_id}&limit=1`,
      { headers: { 'Authorization': `Bearer ${SERVICE_KEY}`, 'apikey': SERVICE_KEY } },
    )
    const docs = await docRes.json()
    const doc = docs[0]
    if (!doc) {
      return new Response(JSON.stringify({ error: 'Document not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Use pre-extracted text stored at upload time — no file download needed
    const rawText: string = doc.extracted_text ?? ''
    if (!rawText.trim()) {
      return new Response(
        JSON.stringify({ error: 'Document has no extracted text — re-upload the document' }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const chunks = chunkText(rawText)
    if (chunks.length === 0) {
      return new Response(JSON.stringify({ error: 'Document too short to embed' }), {
        status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Delete existing chunks
    await fetch(`${SUPA_URL}/rest/v1/knowledge_chunks?document_id=eq.${document_id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${SERVICE_KEY}`, 'apikey': SERVICE_KEY },
    })

    // Embed and insert in batches
    const BATCH = 10
    let inserted = 0

    for (let i = 0; i < chunks.length; i += BATCH) {
      const batch = chunks.slice(i, i + BATCH)

      const embRes = await fetch('https://api.voyageai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${VOYAGE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model: 'voyage-large-2', input: batch }),
      })
      if (!embRes.ok) {
        const err = await embRes.text()
        throw new Error(`Voyage AI error: ${err}`)
      }
      const embData = await embRes.json()
      const embeddings = (embData.data as Array<{ embedding: number[] }>).map((d) => d.embedding)

      const rows = batch.map((content, j) => ({
        document_id,
        content,
        chunk_index: i + j,
        embedding: embeddings[j],
      }))

      const insRes = await fetch(`${SUPA_URL}/rest/v1/knowledge_chunks`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SERVICE_KEY}`,
          'apikey': SERVICE_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        },
        body: JSON.stringify(rows),
      })
      if (!insRes.ok) {
        const err = await insRes.text()
        throw new Error(`Insert error: ${err}`)
      }
      inserted += batch.length
    }

    return new Response(
      JSON.stringify({ document_id, chunks_created: inserted }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    console.error('embed-document error:', err)
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
