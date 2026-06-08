// embed-document — chunks a knowledge document and stores vector embeddings
// Auth: hr_admin / super_admin only
// Uses raw fetch (no supabase-js SDK) to stay within edge function memory limits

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

function extractPdfText(buffer: ArrayBuffer): string {
  // Cap at 400KB to stay within CPU limits
  const raw = new TextDecoder('latin1').decode(
    buffer.byteLength > 400000 ? buffer.slice(0, 400000) : buffer
  )

  const parts: string[] = []
  let pos = 0

  // Iterative BT/ET scan with indexOf — O(n), no backtracking
  while (pos < raw.length && parts.length < 2000) {
    const btIdx = raw.indexOf('BT', pos)
    if (btIdx === -1) break

    const prev = btIdx > 0 ? raw.charCodeAt(btIdx - 1) : 10
    if (prev > 0x20) { pos = btIdx + 1; continue }

    const etIdx = raw.indexOf('ET', btIdx + 2)
    if (etIdx === -1) break

    if (etIdx - btIdx > 4000) { pos = btIdx + 2; continue }

    const block = raw.slice(btIdx + 2, etIdx)
    let i = 0
    while (i < block.length) {
      if (block[i] !== '(') { i++; continue }
      let j = i + 1
      while (j < block.length) {
        if (block[j] === '\\') { j += 2; continue }
        if (block[j] === ')') break
        j++
      }
      const str = block.slice(i + 1, j)
        .replace(/\\n/g, '\n').replace(/\\r/g, '').replace(/\\t/g, ' ').replace(/\\(.)/g, '$1')
      const after = block.slice(j + 1, j + 12).trimStart()
      if (after.startsWith('Tj') || after.startsWith("'")) {
        const clean = str.replace(/[^\x20-\x7E\n]/g, '')
        if (clean.trim().length > 1) parts.push(clean)
      }
      i = j + 1
    }

    pos = etIdx + 2
  }

  if (parts.length > 0) {
    return parts.join(' ').replace(/ {2,}/g, ' ').trim()
  }

  return new TextDecoder('utf-8', { fatal: false }).decode(buffer)
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/ {4,}/g, ' ')
    .trim()
}

function extractText(buffer: ArrayBuffer, mimeType: string): string {
  if (!mimeType || mimeType === 'text/plain') {
    return new TextDecoder().decode(buffer)
  }
  if (mimeType === 'application/pdf') {
    return extractPdfText(buffer)
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(buffer)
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

    // Fetch document metadata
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

    // Get signed URL
    const signRes = await fetch(
      `${SUPA_URL}/storage/v1/object/sign/knowledge-documents/${doc.file_path}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SERVICE_KEY}`,
          'apikey': SERVICE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ expiresIn: 300 }),
      },
    )
    if (!signRes.ok) {
      const signErr = await signRes.text()
      throw new Error(`Failed to get download URL: ${signRes.status} ${signErr}`)
    }
    const signJson = await signRes.json()
    const signedURL = signJson.signedURL ?? signJson.signedUrl ?? signJson.signed_url ?? ''
    if (!signedURL) throw new Error(`No signedURL in response: ${JSON.stringify(signJson)}`)
    // signedURL is relative to /storage/v1, e.g. /object/sign/bucket/path?token=xxx
    const downloadUrl = signedURL.startsWith('http')
      ? signedURL
      : `${SUPA_URL}/storage/v1${signedURL.startsWith('/') ? signedURL : '/' + signedURL}`

    // Download file
    const fileRes = await fetch(downloadUrl)
    if (!fileRes.ok) {
      const dlErr = await fileRes.text()
      throw new Error(`Failed to download file: ${fileRes.status} ${dlErr.slice(0, 200)}`)
    }

    const buffer = await fileRes.arrayBuffer()
    const rawText = extractText(buffer, doc.mime_type ?? 'text/plain')

    if (!rawText.trim()) {
      return new Response(JSON.stringify({ error: 'No text extracted from document' }), {
        status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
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
