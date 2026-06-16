-- RAG tuning — 2026-06-16
-- Raises default match_threshold from 0.3 → 0.7 to reduce low-confidence
-- noise in RAG results, and adds an optional filter_label parameter so
-- callers can scope retrieval to a single knowledge-document label.
-- Signature is fully backward-compatible: the three original positional
-- parameters (query_embedding, match_threshold, match_count) are unchanged;
-- filter_label is appended last with DEFAULT NULL so existing callers that
-- pass named or positional args are unaffected.

CREATE OR REPLACE FUNCTION public.match_knowledge_chunks(
  query_embedding  vector(1536),
  match_threshold  float   DEFAULT 0.7,
  match_count      int     DEFAULT 5,
  filter_label     text    DEFAULT NULL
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
    AND (filter_label IS NULL OR kd.label = filter_label)
  ORDER BY kc.embedding <=> query_embedding
  LIMIT match_count;
$$;
