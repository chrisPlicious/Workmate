export interface AiMessage {
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface AiConversation {
  id: string
  user_id: string
  messages: AiMessage[]
  created_at: string
  updated_at: string
}

export interface AiSourceRef {
  doc_title: string
  doc_label: string
}

export interface AiChatResponse {
  reply: string
  conversation_id: string
  sources: AiSourceRef[]
  rate_limit_remaining?: number
}

export interface KnowledgeChunk {
  id: string
  document_id: string
  content: string
  chunk_index: number
  created_at: string
}

export interface EmbedDocumentResponse {
  document_id: string
  chunks_created: number
}
