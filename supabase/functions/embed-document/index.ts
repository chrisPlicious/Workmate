// embed-document — chunks a knowledge document and stores vector embeddings
// Auth: hr_admin / super_admin only
// Requires: OPENAI_API_KEY Edge Function secret (text-embedding-3-small, 1536 dims)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const CHUNK_SIZE = 1500    // ~375 tokens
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
  // Decode as latin1 (byte-preserving) — cap at 400KB to stay within CPU limits
  const raw = new TextDecoder('latin1').decode(
    buffer.byteLength > 400000 ? buffer.slice(0, 400000) : buffer
  )

  const parts: string[] = []
  let pos = 0

  // Iterative BT/ET scan with indexOf — no backtracking, O(n)
  while (pos < raw.length && parts.length < 2000) {
    const btIdx = raw.indexOf('BT', pos)
    if (btIdx === -1) break

    // Require whitespace before BT to avoid false positives in binary blobs
    const prev = btIdx > 0 ? raw.charCodeAt(btIdx - 1) : 10
    if (prev > 0x20) { pos = btIdx + 1; continue }

    const etIdx = raw.indexOf('ET', btIdx + 2)
    if (etIdx === -1) break

    // Skip huge blocks — binary streams (images/fonts), not text
    if (etIdx - btIdx > 4000) { pos = btIdx + 2; continue }

    const block = raw.slice(btIdx + 2, etIdx)

    // Extract parenthesised strings followed by Tj or '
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

  // Fallback: printable ASCII scrape
  return new TextDecoder('utf-8', { fatal: false }).decode(buffer)
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/ {4,}/g, ' ')
    .trim()
}

async function extractText(buffer: ArrayBuffer, mimeType: string): Promise<string> {
  if (!mimeType || mimeType === 'text/plain') {
    return new TextDecoder().decode(buffer)
  }

  if (mimeType === 'application/pdf') {
    return extractPdfText(buffer)
  }

  // Word docs and other types: best-effort UTF-8 decode
  return new TextDecoder('utf-8', { fatal: false }).decode(buffer)
}

async function embedBatch(texts: string[], apiKey: string): Promise<number[][]> {
  const res = await fetch('https://api.voyageai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: 'voyage-large-2', input: texts }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Voyage AI embeddings API error: ${err}`)
  }

  const data = await res.json()
  return (data.data as Array<{ embedding: number[] }>).map((d) => d.embedding)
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

  const { data: profile } = await supabaseAdmin.from('users').select('role').eq('id', user.id).single()
  if (!profile || !['hr_admin', 'super_admin'].includes(profile.role)) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const openaiKey = Deno.env.get('VOYAGE_API_KEY')
  if (!openaiKey) {
    return new Response(JSON.stringify({ error: 'VOYAGE_API_KEY not configured' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const body = await req.json()
  const { document_id } = body
  if (!document_id) {
    return new Response(JSON.stringify({ error: 'document_id required' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Fetch document metadata
  const { data: doc, error: docErr } = await supabaseAdmin
    .from('knowledge_documents')
    .select('*')
    .eq('id', document_id)
    .single()

  if (docErr || !doc) {
    return new Response(JSON.stringify({ error: 'Document not found' }), {
      status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Download file via signed URL
  const { data: signedData, error: signErr } = await supabaseAdmin.storage
    .from('knowledge-documents')
    .createSignedUrl(doc.file_path, 300)

  if (signErr || !signedData) {
    return new Response(JSON.stringify({ error: 'Failed to get download URL' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const fileRes = await fetch(signedData.signedUrl)
  if (!fileRes.ok) {
    return new Response(JSON.stringify({ error: 'Failed to download file' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const buffer = await fileRes.arrayBuffer()
  const rawText = await extractText(buffer, doc.mime_type ?? 'text/plain')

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

  // Delete existing chunks for this document before re-embedding
  await supabaseAdmin.from('knowledge_chunks').delete().eq('document_id', document_id)

  // Embed in batches of 20
  const BATCH = 20
  let inserted = 0

  for (let i = 0; i < chunks.length; i += BATCH) {
    const batch = chunks.slice(i, i + BATCH)
    const embeddings = await embedBatch(batch, openaiKey)

    const rows = batch.map((content, j) => ({
      document_id,
      content,
      chunk_index: i + j,
      embedding: embeddings[j],
    }))

    const { error: insertErr } = await supabaseAdmin.from('knowledge_chunks').insert(rows)
    if (insertErr) throw new Error(insertErr.message)
    inserted += batch.length
  }

  return new Response(
    JSON.stringify({ document_id, chunks_created: inserted }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  )
  } catch (err) {
    console.error('embed-document unhandled error:', err)
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
