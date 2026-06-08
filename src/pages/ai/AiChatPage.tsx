import { useEffect, useRef, useState } from 'react'
import { sendChatMessage, getLatestConversation } from '@/lib/ai'
import type { AiMessage, AiSourceRef } from '@/types'

const LABEL_COLORS: Record<string, string> = {
  policy: 'bg-blue-100 text-blue-700',
  onboarding: 'bg-green-100 text-green-700',
  handbook: 'bg-purple-100 text-purple-700',
  benefits: 'bg-amber-100 text-amber-700',
}

const QUICK_ACTIONS = [
  'How many leave days do I have left?',
  'What is the policy on emergency leave?',
  'When was my last payslip?',
  'What are my onboarding tasks?',
]

interface MessageWithSources extends AiMessage {
  sources?: AiSourceRef[]
}

export default function AiChatPage() {
  const [messages, setMessages] = useState<MessageWithSources[]>([])
  const [conversationId, setConversationId] = useState<string | undefined>()
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rateLimitRemaining, setRateLimitRemaining] = useState<number | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    loadHistory()
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  async function loadHistory() {
    setLoadingHistory(true)
    try {
      const conv = await getLatestConversation()
      if (conv && conv.messages.length > 0) {
        setConversationId(conv.id)
        setMessages(conv.messages as MessageWithSources[])
      }
    } finally {
      setLoadingHistory(false)
    }
  }

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || sending) return

    const userMsg: MessageWithSources = {
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)
    setError(null)

    try {
      const result = await sendChatMessage(trimmed, conversationId)
      setConversationId(result.conversation_id)
      if (result.rate_limit_remaining !== undefined) {
        setRateLimitRemaining(result.rate_limit_remaining)
      }

      const assistantMsg: MessageWithSources = {
        role: 'assistant',
        content: result.reply,
        created_at: new Date().toISOString(),
        sources: result.sources.length > 0 ? result.sources : undefined,
      }
      setMessages((prev) => [...prev, assistantMsg])
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong.'
      setError(msg)
      // Remove the optimistic user message on error
      setMessages((prev) => prev.slice(0, -1))
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  function startNewChat() {
    setMessages([])
    setConversationId(undefined)
    setError(null)
    setRateLimitRemaining(null)
    inputRef.current?.focus()
  }

  const isEmpty = messages.length === 0 && !loadingHistory

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-outline-variant bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">auto_awesome</span>
          <div>
            <h1 className="text-sm font-bold text-on-surface">MyHR Assistant</h1>
            <p className="text-xs text-on-surface-variant">AI-powered HR support</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {rateLimitRemaining !== null && (
            <span className="text-[10px] text-on-surface-variant">
              {rateLimitRemaining} msg{rateLimitRemaining !== 1 ? 's' : ''} left today
            </span>
          )}
          {messages.length > 0 && (
            <button
              onClick={startNewChat}
              className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-low transition-colors"
              aria-label="New conversation"
              title="New conversation"
            >
              <span className="material-symbols-outlined text-base">edit_square</span>
            </button>
          )}
        </div>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {loadingHistory ? (
          <div className="flex justify-center py-16">
            <span className="material-symbols-outlined animate-spin text-4xl text-primary">
              progress_activity
            </span>
          </div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center py-12 text-center space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <span className="material-symbols-outlined text-3xl text-primary">auto_awesome</span>
            </div>
            <div>
              <p className="font-semibold text-on-surface">Ask me anything about HR</p>
              <p className="mt-1 text-sm text-on-surface-variant">
                Leave balances, policies, payslips, onboarding tasks, and more.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {QUICK_ACTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  className="rounded-full border border-outline-variant px-3 py-1.5 text-xs text-on-surface-variant hover:border-primary hover:text-primary transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[85%] space-y-1 ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                {msg.role === 'assistant' && (
                  <div className="flex items-center gap-1 px-1">
                    <span className="material-symbols-outlined text-sm text-primary">auto_awesome</span>
                    <span className="text-[10px] font-medium text-primary">MyHR Assistant</span>
                  </div>
                )}
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'rounded-tr-sm bg-primary text-white'
                      : 'rounded-tl-sm bg-blue-50 text-on-surface'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
                {msg.sources && msg.sources.length > 0 && (
                  <div className="flex flex-wrap gap-1 px-1">
                    {msg.sources.map((s, si) => (
                      <span
                        key={si}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${LABEL_COLORS[s.doc_label] ?? 'bg-gray-100 text-gray-600'}`}
                        title={s.doc_title}
                      >
                        {s.doc_title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {/* Typing indicator */}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-tl-sm bg-blue-50 px-4 py-3">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full bg-primary/60"
                    style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex justify-center">
            <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="shrink-0 border-t border-outline-variant bg-white px-4 py-3 safe-area-pb">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question…"
            rows={1}
            disabled={sending}
            className="flex-1 resize-none rounded-xl border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 max-h-32 overflow-y-auto"
            style={{ lineHeight: '1.5' }}
          />
          <button
            onClick={() => send(input)}
            disabled={!input.trim() || sending}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white hover:opacity-90 transition-opacity disabled:opacity-40"
            aria-label="Send message"
          >
            <span className="material-symbols-outlined text-base">send</span>
          </button>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-on-surface-variant">
          AI responses are based on your live HR data and company policies. Always verify with HR for critical decisions.
        </p>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-4px); }
        }
      `}</style>
    </div>
  )
}
