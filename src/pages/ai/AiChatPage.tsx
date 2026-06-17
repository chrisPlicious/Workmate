import { useEffect, useRef, useState, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { sendChatMessage, getLatestConversation, loadConversation, confirmAction, categorizeChatError } from '@/lib/ai'
import type { AiMessage, AiSourceRef, ProposedAction } from '@/types'

const LABEL_COLORS: Record<string, string> = {
  policy: 'bg-primary/10 text-primary',
  onboarding: 'bg-green-100 text-green-700',
  handbook: 'bg-secondary/10 text-secondary',
  benefits: 'bg-amber-100 text-amber-700',
}

const QUICK_ACTIONS = [
  'How many leave days do I have left?',
  'I want to file a leave request',
  'Clock me in for today',
  'What is the company leave policy?',
]

interface MessageWithSources extends AiMessage {
  sources?: AiSourceRef[]
}

export default function AiChatPage() {
  const location = useLocation()
  const widgetConversationId = (location.state as { conversationId?: string } | null)?.conversationId

  const [messages, setMessages] = useState<MessageWithSources[]>([])
  const [conversationId, setConversationId] = useState<string | undefined>(widgetConversationId)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rateLimitRemaining, setRateLimitRemaining] = useState<number | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [pendingActions, setPendingActions] = useState<ProposedAction[]>([])
  const [lastUserMessage, setLastUserMessage] = useState<string | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    loadHistory()
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending, pendingActions])

  async function loadHistory() {
    setLoadingHistory(true)
    try {
      // If maximized from widget, load that specific conversation
      if (widgetConversationId) {
        const conv = await loadConversation(widgetConversationId)
        if (conv && conv.messages.length > 0) {
          setConversationId(conv.id)
          setMessages(conv.messages as MessageWithSources[])
          return
        }
      }
      const conv = await getLatestConversation()
      if (conv && conv.messages.length > 0) {
        setConversationId(conv.id)
        setMessages(conv.messages as MessageWithSources[])
      }
    } finally {
      setLoadingHistory(false)
    }
  }

  function stopSending() {
    abortControllerRef.current?.abort()
  }

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || sending) return

    // Implicitly cancel any pending actions if user sends a new message
    if (pendingActions.length > 0) {
      setPendingActions([])
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Previous action cancelled. How can I help you?', created_at: new Date().toISOString() },
      ])
    }

    const userMsg: MessageWithSources = {
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMsg])
    setLastUserMessage(trimmed)
    setInput('')
    if (inputRef.current) inputRef.current.style.height = 'auto'
    setSending(true)
    setError(null)

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const result = await sendChatMessage(trimmed, conversationId, controller.signal)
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

      if (result.proposed_actions?.length) {
        setPendingActions(result.proposed_actions)
      }
    } catch (err) {
      const chatErr = categorizeChatError(err)
      if (chatErr.kind === 'abort') {
        // User cancelled — silently roll back the optimistic message
        setMessages((prev) => prev.slice(0, -1))
      } else {
        setError(chatErr.message)
        setMessages((prev) => prev.slice(0, -1))
      }
    } finally {
      abortControllerRef.current = null
      setSending(false)
      inputRef.current?.focus()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sending, conversationId, pendingActions])

  async function handleConfirm() {
    if (!pendingActions.length || confirming) return
    setConfirming(true)
    setError(null)

    const results: Array<{ success: boolean; message: string }> = []
    for (const action of pendingActions) {
      try {
        const result = await confirmAction({
          action_type: action.action_type,
          args: action.args,
          idempotency_key: action.idempotency_key,
        })
        results.push({ success: true, message: result.message })
      } catch (err) {
        results.push({ success: false, message: err instanceof Error ? err.message : 'Action failed.' })
      }
    }

    const failed = results.filter((r) => !r.success)
    if (failed.length === results.length) {
      // All failed — keep card visible so user can retry
      setError(failed.length === 1 ? failed[0].message : `${failed.length} action(s) failed.`)
    } else {
      setPendingActions([])
      const lines = results.map((r) => `${r.success ? '✅' : '❌'} ${r.message}`).join('\n')
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: lines, created_at: new Date().toISOString() },
      ])
      if (failed.length > 0) {
        setError(`${failed.length} action(s) failed.`)
      }
    }
    setConfirming(false)
  }

  function handleCancel() {
    setPendingActions([])
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', content: 'Action cancelled. Is there anything else I can help you with?', created_at: new Date().toISOString() },
    ])
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  function copyMessage(text: string, index: number) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    }).catch(() => {/* ignore clipboard errors */})
  }

  function startNewChat() {
    setMessages([])
    setConversationId(undefined)
    setError(null)
    setRateLimitRemaining(null)
    setPendingActions([])
    setLastUserMessage(null)
    setCopiedIndex(null)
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
            <h1 className="text-sm font-bold text-on-surface">Workmate Assistant</h1>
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
                Leave balances, policies, file leave, clock in, and more.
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
                    <span className="text-[10px] font-medium text-primary">Workmate Assistant</span>
                  </div>
                )}
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'rounded-tr-sm bg-primary text-white'
                      : 'rounded-tl-sm bg-primary/5 text-on-surface'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <div className="text-sm leading-relaxed text-on-surface [&>*:first-child]:mt-0">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({node: _n, ...props}) => <p className="mb-3 last:mb-0" {...props} />,
                          ul: ({node: _n, ...props}) => <ul className="list-disc pl-5 mb-3 space-y-1" {...props} />,
                          ol: ({node: _n, ...props}) => <ol className="list-decimal pl-5 mb-3 space-y-1" {...props} />,
                          li: ({node: _n, ...props}) => <li className="" {...props} />,
                          strong: ({node: _n, ...props}) => <strong className="font-bold text-on-surface" {...props} />,
                          h1: ({node: _n, ...props}) => <h1 className="text-base font-bold mb-2 mt-4 text-on-surface" {...props} />,
                          h2: ({node: _n, ...props}) => <h2 className="text-sm font-bold mb-2 mt-3 text-on-surface" {...props} />,
                          h3: ({node: _n, ...props}) => <h3 className="text-sm font-semibold mb-2 mt-3 text-on-surface" {...props} />,
                          a: ({node: _n, ...props}) => <a className="text-primary hover:underline" {...props} />,
                          code: ({node: _n, className, children, ...props}) => {
                            const match = /language-(\w+)/.exec(className || '')
                            const codeText = String(children).replace(/\n$/, '')
                            if (match) {
                              return (
                                <div className="relative group/code my-2">
                                  <button
                                    onClick={() => { navigator.clipboard.writeText(codeText).catch(() => {}) }}
                                    className="absolute top-1 right-1 hidden group-hover/code:flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] bg-white/80 text-on-surface-variant hover:bg-white transition-colors"
                                    title="Copy code"
                                  >
                                    <span className="material-symbols-outlined text-[12px]">content_copy</span>
                                  </button>
                                  <code className={`${className} block bg-surface-variant rounded p-2 text-xs font-mono overflow-x-auto`} {...props}>
                                    {children}
                                  </code>
                                </div>
                              )
                            }
                            return (
                              <code className="bg-surface-variant px-1.5 py-0.5 rounded text-xs font-mono" {...props}>
                                {children}
                              </code>
                            )
                          }
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
                {msg.role === 'assistant' && (
                  <div className="flex items-center gap-1 px-1">
                    <button
                      onClick={() => copyMessage(msg.content, i)}
                      className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] text-on-surface-variant hover:bg-surface-low transition-colors"
                      title="Copy message"
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {copiedIndex === i ? 'check' : 'content_copy'}
                      </span>
                      {copiedIndex === i ? <span>Copied</span> : null}
                    </button>
                  </div>
                )}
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

        {/* Typing indicator + Stop button */}
        {sending && (
          <div className="flex justify-start items-center gap-2">
            <div className="rounded-2xl rounded-tl-sm bg-primary/5 px-4 py-3">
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
            <button
              onClick={stopSending}
              className="flex items-center gap-1 rounded-lg border border-outline-variant px-2.5 py-1.5 text-xs text-on-surface-variant hover:bg-surface-low transition-colors"
              title="Stop generating"
            >
              <span className="material-symbols-outlined text-sm">stop_circle</span>
              Stop
            </button>
          </div>
        )}

        {/* Action confirmation card */}
        {pendingActions.length > 0 && !sending && (
          <div className="flex justify-start">
            <div className="max-w-[90%] w-full rounded-2xl rounded-tl-sm border border-amber-200 bg-amber-50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-600 text-base">pending_actions</span>
                <p className="text-sm font-semibold text-amber-900">
                  {pendingActions.length === 1 ? 'Confirm Action' : `Confirm ${pendingActions.length} Actions`}
                </p>
              </div>
              {pendingActions.length === 1 ? (
                <p className="text-sm text-amber-800 leading-relaxed">{pendingActions[0].summary}</p>
              ) : (
                <ol className="space-y-1.5 list-none">
                  {pendingActions.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-amber-800">
                      <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold mt-0.5">{i + 1}</span>
                      <span className="leading-relaxed">{a.summary}</span>
                    </li>
                  ))}
                </ol>
              )}
              <div className="flex gap-2">
                <button
                  onClick={handleConfirm}
                  disabled={confirming}
                  className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {confirming ? (
                    <span className="material-symbols-outlined animate-spin text-sm">progress_activity</span>
                  ) : (
                    <span className="material-symbols-outlined text-sm">check_circle</span>
                  )}
                  {confirming ? 'Processing…' : pendingActions.length === 1 ? 'Confirm' : 'Confirm All'}
                </button>
                <button
                  onClick={handleCancel}
                  disabled={confirming}
                  className="rounded-lg border border-outline-variant px-4 py-2 text-sm text-on-surface-variant hover:bg-surface-low disabled:opacity-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex justify-center">
            <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-2 text-xs text-red-600 flex items-center gap-2">
              <span>{error}</span>
              {lastUserMessage && (
                <button
                  onClick={() => { setError(null); send(lastUserMessage) }}
                  className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium bg-red-100 hover:bg-red-200 text-red-700 transition-colors"
                  title="Retry last message"
                >
                  <span className="material-symbols-outlined text-[12px]">refresh</span>
                  Retry
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="shrink-0 border-t border-outline-variant bg-white px-4 py-3 safe-area-pb">
        {rateLimitRemaining !== null && rateLimitRemaining <= 5 && rateLimitRemaining > 0 && (
          <p className="mb-1.5 text-center text-[10px] text-amber-600 font-medium">
            {rateLimitRemaining} message{rateLimitRemaining !== 1 ? 's' : ''} left today
          </p>
        )}
        {rateLimitRemaining === 0 ? (
          <div className="rounded-xl bg-red-50 border border-red-100 px-3 py-2.5 text-center text-xs text-red-600">
            Daily message limit reached. Please try again tomorrow.
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question or request an action…"
              rows={1}
              disabled={sending || confirming}
              className="flex-1 resize-none rounded-xl border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 max-h-56 overflow-y-auto"
              style={{ lineHeight: '1.5' }}
            />
            <button
              onClick={() => send(input)}
              disabled={!input.trim() || sending || confirming}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white hover:opacity-90 transition-opacity disabled:opacity-40"
              aria-label="Send message"
            >
              <span className="material-symbols-outlined text-base">send</span>
            </button>
          </div>
        )}
        <p className="mt-1.5 text-center text-[10px] text-on-surface-variant">
          AI responses are based on your live HR data and company policies. Always confirm before taking actions.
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
