-- Phase 9 fix: add extracted_text column for client-side PDF extraction
ALTER TABLE public.knowledge_documents ADD COLUMN IF NOT EXISTS extracted_text text;
