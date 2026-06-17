import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { sendChatMessage, confirmAction, getLatestConversation, categorizeChatError } from '@/lib/ai'
import type { AiMessage, AiSourceRef, ProposedAction } from '@/types'

interface MessageWithSources extends AiMessage {
  sources?: AiSourceRef[]
}

const LABEL_COLORS: Record<string, string> = {
  policy: 'bg-primary/10 text-primary',
  onboarding: 'bg-green-100 text-green-700',
  handbook: 'bg-secondary/10 text-secondary',
  benefits: 'bg-amber-100 text-amber-700',
}

export default function ChatWidget() {
  const location = useLocation()
  const isAiPage = location.pathname === '/ai/chat' || location.pathname.startsWith('/ai/chat')
  if (isAiPage) return null
  return <ChatWidgetInner />
}

function ChatWidgetInner() {
  const navigate = useNavigate()

  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [messages, setMessages] = useState<MessageWithSources[]>([])
  const [conversationId, setConversationId] = useState<string | undefined>()
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [pendingActions, setPendingActions] = useState<ProposedAction[]>([])
  const [error, setError] = useState<string | null>(null)
  const [lastUserMessage, setLastUserMessage] = useState<string | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [rateLimitRemaining, setRateLimitRemaining] = useState<number | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Load latest conversation once when first opened
  useEffect(() => {
    if (open && !loaded) {
      setLoaded(true)
      getLatestConversation().then((conv) => {
        if (conv && conv.messages.length > 0) {
          setConversationId(conv.id)
          setMessages(conv.messages as MessageWithSources[])
        }
      }).catch(() => {/* ignore */})
    }
  }, [open, loaded])

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, sending, pendingActions, open])

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  function handleMaximize() {
    // Navigate to full page, pass current conversation so it loads
    navigate('/ai/chat', { state: { conversationId } })
    setOpen(false)
  }

  function stopSending() {
    abortControllerRef.current?.abort()
  }

  function copyMessage(text: string, index: number) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    }).catch(() => {/* ignore */})
  }

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || sending) return

    if (pendingActions.length > 0) {
      setPendingActions([])
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Previous action cancelled. How can I help you?', created_at: new Date().toISOString() },
      ])
    }

    setMessages((prev) => [...prev, { role: 'user', content: trimmed, created_at: new Date().toISOString() }])
    setLastUserMessage(trimmed)
    setInput('')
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
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: result.reply,
          created_at: new Date().toISOString(),
          sources: result.sources.length > 0 ? result.sources : undefined,
        },
      ])
      if (result.proposed_actions?.length) setPendingActions(result.proposed_actions)
    } catch (err) {
      const chatErr = categorizeChatError(err)
      if (chatErr.kind === 'abort') {
        setMessages((prev) => prev.slice(0, -1))
      } else {
        setError(chatErr.message)
        setMessages((prev) => prev.slice(0, -1))
      }
    } finally {
      abortControllerRef.current = null
      setSending(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sending, conversationId, pendingActions])

  async function handleConfirm() {
    if (!pendingActions.length || confirming) return
    setConfirming(true)
    setError(null)

    const results: Array<{ success: boolean; message: string; follow_up_action?: import('@/types').ProposedAction }> = []
    for (const action of pendingActions) {
      try {
        const result = await confirmAction({
          action_type: action.action_type,
          args: action.args,
          idempotency_key: action.idempotency_key,
        })
        results.push({ success: true, message: result.message, follow_up_action: result.follow_up_action })
      } catch (err) {
        results.push({ success: false, message: err instanceof Error ? err.message : 'Action failed.' })
      }
    }

    const lines = results.map((r) => `${r.success ? '✅' : '❌'} ${r.message}`).join('\n')
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', content: lines, created_at: new Date().toISOString() },
    ])

    const followUp = results.find((r) => r.success && r.follow_up_action)?.follow_up_action
    setPendingActions(followUp ? [followUp] : [])

    const failed = results.filter((r) => !r.success)
    if (failed.length > 0) setError(`${failed.length} action(s) failed. See details above.`)
    setConfirming(false)
  }

  function handleCancel() {
    setPendingActions([])
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', content: 'Action cancelled. Anything else I can help with?', created_at: new Date().toISOString() },
    ])
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  return (
    <>
      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-36 lg:bottom-20 right-4 z-50 flex w-80 sm:w-96 flex-col rounded-2xl border border-outline-variant bg-white shadow-2xl overflow-hidden"
          style={{ maxHeight: 'calc(100vh - 120px)', height: '520px' }}>

          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-outline-variant bg-primary px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-white text-base">auto_awesome</span>
              <span className="text-sm font-semibold text-white">Workmate Assistant</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleMaximize}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/20 transition-colors"
                title="Open full chat"
                aria-label="Maximize chat"
              >
                <span className="material-symbols-outlined text-base">open_in_full</span>
              </button>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/20 transition-colors"
                title="Minimize"
                aria-label="Minimize chat"
              >
                <span className="material-symbols-outlined text-base">remove</span>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
            {messages.length === 0 && !sending ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-2 py-8">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <span className="material-symbols-outlined text-2xl text-primary">auto_awesome</span>
                </div>
                <p className="text-xs font-medium text-on-surface">How can I help you?</p>
                <p className="text-[11px] text-on-surface-variant">Ask about leave, attendance, policies, or file an action.</p>
              </div>
            ) : (
              messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} space-y-0.5`}>
                    <div className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'rounded-tr-sm bg-primary text-white'
                        : 'rounded-tl-sm bg-primary/5 text-on-surface'
                    }`}>
                      {msg.role === 'assistant' ? (
                        <div className="text-xs leading-relaxed [&>*:first-child]:mt-0">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({node: _n, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                              ul: ({node: _n, ...props}) => <ul className="list-disc pl-4 mb-2 space-y-0.5" {...props} />,
                              ol: ({node: _n, ...props}) => <ol className="list-decimal pl-4 mb-2 space-y-0.5" {...props} />,
                              li: ({node: _n, ...props}) => <li {...props} />,
                              strong: ({node: _n, ...props}) => <strong className="font-bold" {...props} />,
                              a: ({node: _n, ...props}) => <a className="text-primary hover:underline" {...props} />,
                              code: ({node: _n, children, ...props}) => (
                                <code className="bg-surface-variant px-1 py-0.5 rounded text-[10px] font-mono" {...props}>{children}</code>
                              ),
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
                      <button
                        onClick={() => copyMessage(msg.content, i)}
                        className="flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] text-on-surface-variant hover:bg-surface-low transition-colors"
                        title="Copy message"
                      >
                        <span className="material-symbols-outlined text-[11px]">
                          {copiedIndex === i ? 'check' : 'content_copy'}
                        </span>
                        {copiedIndex === i ? <span>Copied</span> : null}
                      </button>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1 px-1">
                        {msg.sources.map((s, si) => (
                          <span key={si} className={`rounded-full px-2 py-0.5 text-[9px] font-medium ${LABEL_COLORS[s.doc_label] ?? 'bg-gray-100 text-gray-600'}`}>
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
                <div className="rounded-2xl rounded-tl-sm bg-primary/5 px-3 py-2.5">
                  <div className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="h-1.5 w-1.5 rounded-full bg-primary/60"
                        style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                    ))}
                  </div>
                </div>
                <button
                  onClick={stopSending}
                  className="flex items-center gap-0.5 rounded-lg border border-outline-variant px-2 py-1 text-[10px] text-on-surface-variant hover:bg-surface-low transition-colors"
                  title="Stop generating"
                >
                  <span className="material-symbols-outlined text-xs">stop_circle</span>
                  Stop
                </button>
              </div>
            )}

            {/* Confirmation card */}
            {pendingActions.length > 0 && !sending && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-amber-600 text-sm">pending_actions</span>
                  <p className="text-xs font-semibold text-amber-900">
                    {pendingActions.length === 1 ? 'Confirm Action' : `Confirm ${pendingActions.length} Actions`}
                  </p>
                </div>
                {pendingActions.length === 1 ? (
                  <p className="text-[11px] text-amber-800 leading-relaxed">{pendingActions[0].summary}</p>
                ) : (
                  <ol className="space-y-1 list-none">
                    {pendingActions.map((a, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-[11px] text-amber-800">
                        <span className="shrink-0 flex h-4 w-4 items-center justify-center rounded-full bg-amber-200 text-amber-900 text-[9px] font-bold mt-0.5">{i + 1}</span>
                        <span className="leading-relaxed">{a.summary}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="flex gap-2">
                  <button onClick={handleConfirm} disabled={confirming}
                    className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50 transition-opacity">
                    {confirming
                      ? <span className="material-symbols-outlined animate-spin text-xs">progress_activity</span>
                      : <span className="material-symbols-outlined text-xs">check_circle</span>}
                    {confirming ? 'Processing…' : pendingActions.length === 1 ? 'Confirm' : 'Confirm All'}
                  </button>
                  <button onClick={handleCancel} disabled={confirming}
                    className="rounded-lg border border-outline-variant px-3 py-1.5 text-[11px] text-on-surface-variant hover:bg-surface-low disabled:opacity-50 transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-[10px] text-red-600 flex items-center justify-center gap-2">
                <span>{error}</span>
                {lastUserMessage && (
                  <button
                    onClick={() => { setError(null); send(lastUserMessage) }}
                    className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-medium bg-red-100 hover:bg-red-200 text-red-700 transition-colors"
                    title="Retry"
                  >
                    <span className="material-symbols-outlined text-[11px]">refresh</span>
                    Retry
                  </button>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="shrink-0 border-t border-outline-variant bg-white px-3 py-2">
            {rateLimitRemaining !== null && rateLimitRemaining <= 5 && rateLimitRemaining > 0 && (
              <p className="mb-1 text-center text-[9px] text-amber-600 font-medium">
                {rateLimitRemaining} message{rateLimitRemaining !== 1 ? 's' : ''} left today
              </p>
            )}
            {rateLimitRemaining === 0 ? (
              <div className="rounded-lg bg-red-50 border border-red-100 px-2 py-2 text-center text-[10px] text-red-600">
                Daily limit reached. Try again tomorrow.
              </div>
            ) : (
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask anything…"
                  rows={1}
                  disabled={sending || confirming}
                  className="flex-1 resize-none rounded-xl border border-outline-variant px-3 py-2 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 max-h-24 overflow-y-auto"
                  style={{ lineHeight: '1.5' }}
                />
                <button
                  onClick={() => send(input)}
                  disabled={!input.trim() || sending || confirming}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-white hover:opacity-90 disabled:opacity-40 transition-opacity"
                  aria-label="Send message"
                >
                  <span className="material-symbols-outlined text-sm">send</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FAB toggle button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-20 lg:bottom-4 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg hover:opacity-90 active:scale-95 transition-all"
        aria-label={open ? 'Close AI Assistant' : 'Open AI Assistant'}
        title="Workmate Assistant"
      >
        <span className="material-symbols-outlined text-2xl">
          {open ? 'close' : 'auto_awesome'}
        </span>
      </button>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-4px); }
        }
      `}</style>
    </>
  )
}
