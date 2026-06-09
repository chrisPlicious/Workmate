-- Phase 9 — AI Knowledge Assistant
-- Risk: 🟢 Low — new extension + new tables; no existing data modified

-- pgvector extension (idempotent)
CREATE EXTENSION IF NOT EXISTS vector;

-- knowledge_chunks: text chunks with vector embeddings for RAG
CREATE TABLE public.knowledge_chunks (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  uuid        NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  content      text        NOT NULL,
  embedding    vector(1536),
  chunk_index  integer     NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_knowledge_chunks_document ON public.knowledge_chunks(document_id);
-- HNSW index for fast cosine similarity search
CREATE INDEX idx_knowledge_chunks_embedding ON public.knowledge_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- ai_conversations: persists multi-turn chat history per user session
CREATE TABLE public.ai_conversations (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  messages   jsonb       NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_conversations_user    ON public.ai_conversations(user_id);
CREATE INDEX idx_ai_conversations_updated ON public.ai_conversations(user_id, updated_at DESC);

CREATE TRIGGER trg_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.knowledge_chunks  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations  ENABLE ROW LEVEL SECURITY;

-- knowledge_chunks: all authenticated can read (RAG via Edge Function with service role inserts)
CREATE POLICY "knowledge_chunks_select" ON public.knowledge_chunks
  FOR SELECT TO authenticated USING (true);

-- ai_conversations: user owns their own; hr_admin/super_admin can read all
CREATE POLICY "ai_conversations_select" ON public.ai_conversations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() IN ('hr_admin', 'super_admin'));

CREATE POLICY "ai_conversations_insert" ON public.ai_conversations
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "ai_conversations_update" ON public.ai_conversations
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- match_knowledge_chunks: vector similarity search RPC
-- Called by ai-chat Edge Function (service role bypasses RLS)
CREATE OR REPLACE FUNCTION public.match_knowledge_chunks(
  query_embedding vector(1536),
  match_threshold float   DEFAULT 0.3,
  match_count     int     DEFAULT 5
)
RETURNS TABLE (
  id          uuid,
  document_id uuid,
  content     text,
  chunk_index int,
  similarity  float,
  doc_title   text,
  doc_label   text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    kc.id,
    kc.document_id,
    kc.content,
    kc.chunk_index,
    1 - (kc.embedding <=> query_embedding) AS similarity,
    kd.title  AS doc_title,
    kd.label  AS doc_label
  FROM knowledge_chunks kc
  JOIN knowledge_documents kd ON kd.id = kc.document_id
  WHERE kd.is_active = true
    AND kc.embedding IS NOT NULL
    AND 1 - (kc.embedding <=> query_embedding) > match_threshold
  ORDER BY kc.embedding <=> query_embedding
  LIMIT match_count;
$$;
