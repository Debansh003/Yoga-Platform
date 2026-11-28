
import { useEffect, useRef, useState } from 'react'
import {
  Bot,
  User,
  Send,
  Sparkles,
  AlertTriangle,
  RotateCcw,
  LoaderCircle,
} from 'lucide-react'
import { api } from '../lib/api'

const initialMessage = {
  id: 'intro-1',
  sender: 'assistant',
  text: 'Namaste! I am your ZenFlow AI Wellness & Yoga Advisor. I can help you build yoga routines, understand postures, and explore classes suited to your practice goals.',
}

const suggestedPrompts = [
  'Build me a 4-week yoga routine',
  'Help with lower back and hip stiffness',
  'Recommend morning yoga classes',
  'Explain pranayama techniques',
]

function Assistant() {
  const [messages, setMessages] = useState([initialMessage])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const bottomRef = useRef(null)
  const idCounter = useRef(0)
  const retryRequest = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  useEffect(() => {
    async function loadHistory() {
      try {
        const data = await api.get('/api/assistant/chat')

        if (data.history?.length) {
          setMessages(
            data.history.map((message) => ({
              id: message.id,
              sender: message.role,
              text: message.content,
            }))
          )
        }
      } catch (error) {
        setNotice(error.message || 'Could not load your conversation history.')
      }
    }

    loadHistory()
  }, [])

  async function sendMessage(text = input) {
    const trimmed = text.trim()

    if (!trimmed || isLoading) return

    const userMessage = {
      id: `user-${++idCounter.current}`,
      sender: 'user',
      text: trimmed,
    }
    const requestId =
      retryRequest.current?.message === trimmed
        ? retryRequest.current.id
        : crypto.randomUUID()

    setMessages((previous) => [...previous, userMessage])
    setInput('')
    setNotice('')
    setIsLoading(true)

    try {
      const data = await api.post('/api/assistant/chat', { message: trimmed, requestId })
      if (
        data.source !== 'gemini' ||
        typeof data.reply !== 'string' ||
        !data.reply.trim()
      ) {
        throw new Error('The AI service returned an invalid response. Please try again.')
      }

      setMessages((previous) => [
        ...previous,
        {
          id: `assistant-${++idCounter.current}`,
          sender: 'assistant',
          text: data.reply,
          modelUsed: data.modelUsed,
          suggestedClasses: data.suggestedClasses || [],
        },
      ])
      retryRequest.current = null
    } catch (error) {
      retryRequest.current = { id: requestId, message: trimmed }
      setNotice(
        error.message || 'Could not connect to the AI assistant. Try again later.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  async function clearChat() {
    try {
      await api.delete('/api/assistant/chat')

      setMessages([
        {
          ...initialMessage,
          id: `intro-${++idCounter.current}`,
          text: 'Namaste! Your conversation has been reset. How can I support your practice today?',
        },
      ])

      retryRequest.current = null
      setNotice('')
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-[#78947a]">
            YOUR PERSONAL GUIDE
          </p>
          <h1 className="text-3xl font-bold text-[#354d39] mt-2">
            AI Wellness Assistant
          </h1>
          <p className="text-sm text-gray-500 mt-2">
            Get guidance for your yoga and mindfulness practice.
          </p>
        </div>

        <button
          onClick={clearChat}
          disabled={isLoading}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#e0e7dd] text-sm text-[#58765b] hover:bg-[#f7f9f5] disabled:opacity-50"
        >
          <RotateCcw size={15} />
          Clear conversation
        </button>
      </div>

      {/* Medical disclaimer */}
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800">
        <AlertTriangle size={18} className="shrink-0 mt-0.5" />
        <p className="text-xs leading-relaxed">
          <strong>Wellness disclaimer:</strong> The assistant provides
          general yoga and wellness information, not medical diagnosis
          or treatment. Consult a qualified healthcare professional
          about injuries, persistent pain, or medical conditions.
        </p>
      </div>

      {/* Chat window */}
      <section className="bg-white border border-[#e6ebe3] rounded-3xl overflow-hidden flex flex-col h-[650px]">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#edf0eb]">
          <div className="bg-[#edf3e9] text-[#58765b] p-2.5 rounded-xl">
            <Bot size={21} />
          </div>
          <div>
            <h2 className="font-bold text-[#354d39] text-sm">
              ZenFlow AI Advisor
            </h2>
            <p className="text-xs text-gray-400">
              Yoga and wellness guidance
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1.5 text-xs text-gray-400">
            <span className="w-2 h-2 rounded-full bg-gray-300" />
            Assistant
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex items-start gap-3 ${
                message.sender === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                  message.sender === 'user'
                    ? 'bg-[#58765b] text-white'
                    : 'bg-[#edf3e9] text-[#58765b]'
                }`}
              >
                {message.sender === 'user' ? (
                  <User size={17} />
                ) : (
                  <Bot size={18} />
                )}
              </div>

              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  message.sender === 'user'
                    ? 'bg-[#58765b] text-white rounded-tr-sm'
                    : 'bg-[#f5f7f2] text-[#354d39] rounded-tl-sm'
                }`}
              >
                {message.text}
                {message.modelUsed && (
                  <p className="mt-2 text-[10px] text-gray-400">
                    Gemini · {message.modelUsed}
                  </p>
                )}

                {message.suggestedClasses?.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="font-semibold text-xs">
                      Suggested classes
                    </p>

                    {message.suggestedClasses.map((item) => (
                      <div
                        key={item.id}
                        className="bg-white border border-[#e6ebe3] rounded-xl p-3"
                      >
                        <p className="font-semibold text-[#354d39]">
                          {item.title}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {[
                            item.instructorName,
                            item.style,
                            item.level,
                            item.durationMin
                              ? `${item.durationMin} min`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-3 text-sm text-gray-400">
              <div className="w-9 h-9 rounded-full bg-[#edf3e9] text-[#58765b] flex items-center justify-center">
                <Bot size={18} />
              </div>
              <span className="flex items-center gap-2">
                <LoaderCircle size={15} className="animate-spin" />
                Preparing a response...
              </span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Suggested prompts */}
        {messages.length === 1 && (
          <div className="px-5 pb-4">
            <div className="flex items-center gap-2 mb-3 text-xs font-semibold text-[#78947a]">
              <Sparkles size={14} />
              TRY ASKING
            </div>

            <div className="flex flex-wrap gap-2">
              {suggestedPrompts.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  disabled={isLoading}
                  className="text-xs text-[#58765b] bg-[#f3f6f0] border border-[#e6ebe3] rounded-full px-3 py-2 hover:bg-[#eaf0e6] disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {notice && (
          <p className="px-5 pb-3 text-xs text-red-600">
            {notice}
          </p>
        )}

        {/* Message input */}
        <form
          onSubmit={(event) => {
            event.preventDefault()
            sendMessage()
          }}
          className="p-4 border-t border-[#edf0eb] flex items-center gap-3"
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about yoga, routines or mindfulness..."
            className="flex-1 min-w-0 bg-[#f7f9f5] border border-[#e6ebe3] rounded-xl px-4 py-3 text-sm outline-none focus:border-[#78947a]"
          />

          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="bg-[#58765b] text-white p-3 rounded-xl hover:bg-[#47634a] disabled:opacity-40"
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </form>
      </section>
    </div>
  )
}

export default Assistant
