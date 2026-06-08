import { supabase } from './supabase'
import { extractTextFromFile } from './extractText'
import type { KnowledgeDocument, KnowledgeDocumentLabel } from '@/types'

export async function getDocumentChunkCount(documentId: string): Promise<number> {
  const { count } = await supabase
    .from('knowledge_chunks')
    .select('id', { count: 'exact', head: true })
    .eq('document_id', documentId)
  return count ?? 0
}

function throwPg(error: { message: string }): never {
  throw new Error(error.message)
}

export async function listKnowledgeDocuments(activeOnly = true): Promise<KnowledgeDocument[]> {
  let query = supabase.from('knowledge_documents').select('*').order('created_at', { ascending: false })
  if (activeOnly) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throwPg(error)
  return (data ?? []) as KnowledgeDocument[]
}

export async function uploadKnowledgeDocument(
  file: File,
  meta: { title: string; label: KnowledgeDocumentLabel },
): Promise<KnowledgeDocument> {
  // Extract text client-side before upload — failure aborts cleanly before storage write
  const extractedText = await extractTextFromFile(file)

  const filePath = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`

  const { error: uploadErr } = await supabase.storage
    .from('knowledge-documents')
    .upload(filePath, file)
  if (uploadErr) throwPg(uploadErr)

  const { data, error } = await supabase
    .from('knowledge_documents')
    .insert({
      title: meta.title,
      label: meta.label,
      file_path: filePath,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type,
      extracted_text: extractedText,
    })
    .select()
    .single()
  if (error) throwPg(error)
  return data as KnowledgeDocument
}

export async function toggleKnowledgeDocument(id: string, isActive: boolean): Promise<void> {
  const { error } = await supabase
    .from('knowledge_documents')
    .update({ is_active: isActive })
    .eq('id', id)
  if (error) throwPg(error)
}

export async function deleteKnowledgeDocument(id: string, filePath: string): Promise<void> {
  await supabase.storage.from('knowledge-documents').remove([filePath])
  const { error } = await supabase.from('knowledge_documents').delete().eq('id', id)
  if (error) throwPg(error)
}

export async function getDocumentDownloadUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('knowledge-documents')
    .createSignedUrl(filePath, 3600)
  if (error) throwPg(error)
  return data.signedUrl
}
