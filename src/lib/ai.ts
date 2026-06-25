import { supabase } from './supabase'
import type { AiChatResponse, AiConversation, ConfirmActionRequest, ConfirmActionResponse, EmbedDocumentResponse } from '@/types'

export type ChatErrorKind = 'abort' | 'rate_limit' | 'network' | 'server'

export class ChatError extends Error {
  kind: ChatErrorKind
  constructor(message: string, kind: ChatErrorKind) {
    super(message)
    this.kind = kind
  }
}

export function categorizeChatError(err: unknown): ChatError {
  if (err instanceof ChatError) return err
  const msg = err instanceof Error ? err.message : String(err)
  if (err instanceof DOMException && err.name === 'AbortError') {
    return new ChatError('Request was cancelled.', 'abort')
  }
  if (/abort/i.test(msg)) {
    return new ChatError('Request was cancelled.', 'abort')
  }
  if (/429|rate.?limit|daily.?limit/i.test(msg)) {
    const isDailyLimit = /daily.?limit/i.test(msg)
    return new ChatError(
      isDailyLimit
        ? 'Daily message limit reached. Please try again tomorrow.'
        : 'AI is busy right now. Please wait a moment and try again.',
      'rate_limit',
    )
  }
  if (/overload|temporarily overloaded/i.test(msg)) {
    return new ChatError('AI service is temporarily overloaded. Please try again in a few seconds.', 'server')
  }
  if (/network|fetch|failed to fetch|connection/i.test(msg)) {
    return new ChatError('Network error — please check your connection and try again.', 'network')
  }
  return new ChatError('Server error — something went wrong. Please try again.', 'server')
}

export async function sendChatMessage(
  message: string,
  conversationId?: string,
  signal?: AbortSignal,
): Promise<AiChatResponse> {
  const { data, error } = await supabase.functions.invoke('ai-chat', {
    body: { message, conversation_id: conversationId },
    signal,
  })
  if (error) {
    // Prefer structured error body over generic FunctionsHttpError message
    throw categorizeChatError(data?.error ? new Error(data.error as string) : error)
  }
  if (data?.error) {
    const raw = data.error as string
    if (/429|rate.?limit|daily.?limit/i.test(raw)) throw categorizeChatError(new Error(raw))
    throw new ChatError(raw, 'server')
  }
  return data.data as AiChatResponse
}

export async function loadConversation(conversationId: string): Promise<AiConversation | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase
    .from('ai_conversations')
    .select('*')
    .eq('id', conversationId)
    .eq('user_id', user.id)
    .maybeSingle()
  return data ? (data as AiConversation) : null
}

export async function getLatestConversation(): Promise<AiConversation | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase
    .from('ai_conversations')
    .select('*')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data ? (data as AiConversation) : null
}

export async function embedDocument(documentId: string): Promise<EmbedDocumentResponse> {
  const { data, error } = await supabase.functions.invoke('embed-doc', {
    body: { document_id: documentId },
  })
  if (error) throw new Error(data?.error ?? data?.message ?? error.message)
  if (data?.error) throw new Error(data.error)
  return data.data as EmbedDocumentResponse
}

export async function confirmAction(request: ConfirmActionRequest): Promise<ConfirmActionResponse> {
  const { data, error } = await supabase.functions.invoke('ai-confirm-action', {
    body: request,
  })
  if (error) throw new Error(data?.error ?? data?.message ?? error.message)
  if (data?.error) throw new Error(data.error)
  return data.data as ConfirmActionResponse
}

export async function getChunkCount(documentId: string): Promise<number> {
  const { count } = await supabase
    .from('knowledge_chunks')
    .select('id', { count: 'exact', head: true })
    .eq('document_id', documentId)
  return count ?? 0
}
