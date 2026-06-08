import { supabase } from './supabase'
import type { AiChatResponse, AiConversation, ConfirmActionRequest, ConfirmActionResponse, EmbedDocumentResponse } from '@/types'

export async function sendChatMessage(
  message: string,
  conversationId?: string,
): Promise<AiChatResponse> {
  const { data, error } = await supabase.functions.invoke('ai-chat', {
    body: { message, conversation_id: conversationId },
  })
  if (error) throw new Error(error.message)
  if (data?.error) throw new Error(data.error)
  return data as AiChatResponse
}

export async function loadConversation(conversationId: string): Promise<AiConversation | null> {
  const { data } = await supabase
    .from('ai_conversations')
    .select('*')
    .eq('id', conversationId)
    .maybeSingle()
  return data ? (data as AiConversation) : null
}

export async function getLatestConversation(): Promise<AiConversation | null> {
  const { data } = await supabase
    .from('ai_conversations')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data ? (data as AiConversation) : null
}

export async function embedDocument(documentId: string): Promise<EmbedDocumentResponse> {
  const { data, error } = await supabase.functions.invoke('embed-doc', {
    body: { document_id: documentId },
  })
  if (error) throw new Error(error.message)
  if (data?.error) throw new Error(data.error)
  return data as EmbedDocumentResponse
}

export async function confirmAction(request: ConfirmActionRequest): Promise<ConfirmActionResponse> {
  const { data, error } = await supabase.functions.invoke('ai-confirm-action', {
    body: request,
  })
  if (error) throw new Error(error.message)
  if (data?.error) throw new Error(data.error)
  return data as ConfirmActionResponse
}

export async function getChunkCount(documentId: string): Promise<number> {
  const { count } = await supabase
    .from('knowledge_chunks')
    .select('id', { count: 'exact', head: true })
    .eq('document_id', documentId)
  return count ?? 0
}
