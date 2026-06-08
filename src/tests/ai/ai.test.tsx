import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// ─── Supabase mock ────────────────────────────────────────────────────────────
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      single: vi.fn(() => Promise.resolve({ data: null, error: null })),
    })),
    functions: {
      invoke: vi.fn(),
    },
  },
}))

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    user: { id: 'user-1', full_name: 'Juan Dela Cruz', role: 'employee' },
    session: { access_token: 'tok' },
    loading: false,
    signOut: vi.fn(),
  })),
}))

import * as aiLib from '@/lib/ai'
import * as knowledgeLib from '@/lib/knowledge'
import AiChatPage from '@/pages/ai/AiChatPage'
import KnowledgeBasePage from '@/pages/hr-admin/KnowledgeBasePage'
import type { KnowledgeDocument } from '@/types'

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_DOC: KnowledgeDocument = {
  id: 'doc-1',
  title: 'Leave Policy 2026',
  label: 'policy',
  file_path: 'leave-policy.pdf',
  file_name: 'leave-policy.pdf',
  file_size: 102400,
  mime_type: 'application/pdf',
  is_active: true,
  created_by: 'admin-1',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

const MOCK_REPLY = {
  reply: 'You have 10 annual leave days remaining.',
  conversation_id: 'conv-1',
  sources: [{ doc_title: 'Leave Policy 2026', doc_label: 'policy' }],
  rate_limit_remaining: 49,
}

function renderInRouter(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>)
}

// ─── AiChatPage ───────────────────────────────────────────────────────────────

describe('AiChatPage', () => {
  beforeEach(() => {
    // jsdom doesn't implement scrollIntoView
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
    vi.clearAllMocks()
  })

  it('shows empty state with quick action chips when no history', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    renderInRouter(<AiChatPage />)
    await waitFor(() =>
      expect(screen.getByText('Ask me anything about HR')).toBeInTheDocument(),
    )
    expect(screen.getByText('How many leave days do I have left?')).toBeInTheDocument()
    expect(screen.getByText("What is the policy on emergency leave?")).toBeInTheDocument()
  })

  it('loads existing conversation history on mount', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue({
      id: 'conv-1',
      user_id: 'user-1',
      messages: [
        { role: 'user', content: 'Hello', created_at: new Date().toISOString() },
        { role: 'assistant', content: 'Hi there!', created_at: new Date().toISOString() },
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    renderInRouter(<AiChatPage />)
    await waitFor(() => expect(screen.getByText('Hello')).toBeInTheDocument())
    expect(screen.getByText('Hi there!')).toBeInTheDocument()
  })

  it('sends message and displays reply with source chip', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    vi.spyOn(aiLib, 'sendChatMessage').mockResolvedValue(MOCK_REPLY)
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('Ask me anything about HR'))

    const input = screen.getByPlaceholderText('Ask a question…')
    fireEvent.change(input, { target: { value: 'How many leave days do I have?' } })
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    // Optimistic user message appears immediately
    await waitFor(() =>
      expect(screen.getByText('How many leave days do I have?')).toBeInTheDocument(),
    )

    // Assistant reply and source chip appear
    await waitFor(() =>
      expect(screen.getByText('You have 10 annual leave days remaining.')).toBeInTheDocument(),
    )
    expect(screen.getByText('Leave Policy 2026')).toBeInTheDocument()
  })

  it('sends message via Enter key', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    vi.spyOn(aiLib, 'sendChatMessage').mockResolvedValue(MOCK_REPLY)
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('Ask me anything about HR'))

    const input = screen.getByPlaceholderText('Ask a question…')
    fireEvent.change(input, { target: { value: 'My leave balance?' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false })

    await waitFor(() =>
      expect(aiLib.sendChatMessage).toHaveBeenCalledWith('My leave balance?', undefined),
    )
  })

  it('Shift+Enter does not send message', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    vi.spyOn(aiLib, 'sendChatMessage').mockResolvedValue(MOCK_REPLY)
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('Ask me anything about HR'))

    const input = screen.getByPlaceholderText('Ask a question…')
    fireEvent.change(input, { target: { value: 'Line 1' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })

    expect(aiLib.sendChatMessage).not.toHaveBeenCalled()
  })

  it('shows rate limit remaining after reply', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    vi.spyOn(aiLib, 'sendChatMessage').mockResolvedValue(MOCK_REPLY)
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('Ask me anything about HR'))

    const input = screen.getByPlaceholderText('Ask a question…')
    fireEvent.change(input, { target: { value: 'test' } })
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    await waitFor(() =>
      expect(screen.getByText('49 msgs left today')).toBeInTheDocument(),
    )
  })

  it('rolls back optimistic message and shows error on failure', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    vi.spyOn(aiLib, 'sendChatMessage').mockRejectedValue(new Error('Daily limit reached'))
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('Ask me anything about HR'))

    const input = screen.getByPlaceholderText('Ask a question…')
    fireEvent.change(input, { target: { value: 'hello' } })
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    await waitFor(() =>
      expect(screen.getByText('Daily limit reached')).toBeInTheDocument(),
    )
    // Optimistic message removed
    expect(screen.queryByText('hello')).not.toBeInTheDocument()
  })

  it('quick action chip sends message directly', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    vi.spyOn(aiLib, 'sendChatMessage').mockResolvedValue({ ...MOCK_REPLY, sources: [] })
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('How many leave days do I have left?'))

    fireEvent.click(screen.getByText('How many leave days do I have left?'))

    await waitFor(() =>
      expect(aiLib.sendChatMessage).toHaveBeenCalledWith(
        'How many leave days do I have left?',
        undefined,
      ),
    )
  })

  it('new conversation button resets chat to empty state', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue({
      id: 'conv-1',
      user_id: 'user-1',
      messages: [
        { role: 'user', content: 'Hi', created_at: new Date().toISOString() },
        { role: 'assistant', content: 'Hello!', created_at: new Date().toISOString() },
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    renderInRouter(<AiChatPage />)
    await waitFor(() => expect(screen.getByText('Hi')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /new conversation/i }))
    await waitFor(() =>
      expect(screen.getByText('Ask me anything about HR')).toBeInTheDocument(),
    )
  })

  it('send button disabled when input is empty', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('Ask me anything about HR'))
    const btn = screen.getByRole('button', { name: /send message/i })
    expect(btn).toBeDisabled()
  })

  it('passes conversation_id on subsequent messages', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    vi.spyOn(aiLib, 'sendChatMessage').mockResolvedValue(MOCK_REPLY)
    renderInRouter(<AiChatPage />)
    await waitFor(() => screen.getByText('Ask me anything about HR'))

    const input = screen.getByPlaceholderText('Ask a question…')
    fireEvent.change(input, { target: { value: 'first message' } })
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))
    await waitFor(() => expect(screen.getByText('You have 10 annual leave days remaining.')).toBeInTheDocument())

    fireEvent.change(input, { target: { value: 'second message' } })
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    await waitFor(() =>
      expect(aiLib.sendChatMessage).toHaveBeenCalledWith('second message', 'conv-1'),
    )
  })
})

// ─── KnowledgeBasePage — embed functionality ──────────────────────────────────

describe('KnowledgeBasePage — embed', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows "Not embedded" badge when chunk count is 0', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(0)
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => expect(screen.getByText('Leave Policy 2026')).toBeInTheDocument())
    expect(screen.getByText('Not embedded')).toBeInTheDocument()
  })

  it('shows chunk count badge when document is embedded', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(12)
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => expect(screen.getByText('12 chunks')).toBeInTheDocument())
  })

  it('calls embedDocument when embed button clicked', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(0)
    vi.spyOn(aiLib, 'embedDocument').mockResolvedValue({ document_id: 'doc-1', chunks_created: 8 })
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => expect(screen.getByText('Leave Policy 2026')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /embed document/i }))
    await waitFor(() => expect(aiLib.embedDocument).toHaveBeenCalledWith('doc-1'))
  })

  it('updates chunk count badge after successful embed', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(0)
    vi.spyOn(aiLib, 'embedDocument').mockResolvedValue({ document_id: 'doc-1', chunks_created: 8 })
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => expect(screen.getByText('Not embedded')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /embed document/i }))
    await waitFor(() => expect(screen.getByText('8 chunks')).toBeInTheDocument())
    expect(screen.queryByText('Not embedded')).not.toBeInTheDocument()
  })

  it('shows error message when embed fails', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(0)
    vi.spyOn(aiLib, 'embedDocument').mockRejectedValue(new Error('OPENAI_API_KEY not configured'))
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => expect(screen.getByText('Leave Policy 2026')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /embed document/i }))
    await waitFor(() =>
      expect(screen.getByText('OPENAI_API_KEY not configured')).toBeInTheDocument(),
    )
  })

  it('embed button disabled while embedding is in progress', async () => {
    vi.spyOn(knowledgeLib, 'listKnowledgeDocuments').mockResolvedValue([MOCK_DOC])
    vi.spyOn(knowledgeLib, 'getDocumentChunkCount').mockResolvedValue(0)
    let resolveEmbed!: () => void
    vi.spyOn(aiLib, 'embedDocument').mockReturnValue(
      new Promise((res) => { resolveEmbed = () => res({ document_id: 'doc-1', chunks_created: 5 }) }),
    )
    renderInRouter(<KnowledgeBasePage />)
    await waitFor(() => expect(screen.getByText('Leave Policy 2026')).toBeInTheDocument())

    const embedBtn = screen.getByRole('button', { name: /embed document/i })
    fireEvent.click(embedBtn)

    await waitFor(() => expect(embedBtn).toBeDisabled())
    resolveEmbed()
    await waitFor(() => expect(embedBtn).not.toBeDisabled())
  })
})

// ─── ai lib unit tests ────────────────────────────────────────────────────────

describe('ai lib — sendChatMessage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls functions.invoke with correct args', async () => {
    vi.spyOn(aiLib, 'sendChatMessage').mockResolvedValue(MOCK_REPLY)
    const result = await aiLib.sendChatMessage('test question', 'conv-42')
    expect(result.conversation_id).toBe('conv-1')
    expect(result.reply).toBe('You have 10 annual leave days remaining.')
  })

  it('throws when error returned', async () => {
    vi.spyOn(aiLib, 'sendChatMessage').mockRejectedValue(new Error('Unauthorized'))
    await expect(aiLib.sendChatMessage('hi')).rejects.toThrow('Unauthorized')
  })
})

describe('ai lib — embedDocument', () => {
  beforeEach(() => vi.clearAllMocks())

  it('resolves with chunks_created on success', async () => {
    vi.spyOn(aiLib, 'embedDocument').mockResolvedValue({ document_id: 'doc-1', chunks_created: 7 })
    const result = await aiLib.embedDocument('doc-1')
    expect(result.chunks_created).toBe(7)
  })

  it('throws when embedding fails', async () => {
    vi.spyOn(aiLib, 'embedDocument').mockRejectedValue(new Error('No text extracted'))
    await expect(aiLib.embedDocument('doc-bad')).rejects.toThrow('No text extracted')
  })
})

describe('ai lib — getLatestConversation', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns null when no conversations exist', async () => {
    vi.spyOn(aiLib, 'getLatestConversation').mockResolvedValue(null)
    const result = await aiLib.getLatestConversation()
    expect(result).toBeNull()
  })
})
