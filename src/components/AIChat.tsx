import { useEffect, useState } from 'react'
import { Send, Sparkles, Crown, Loader2, Lock } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'

interface ChatMsg {
  role: 'user' | 'assistant'
  text: string
}

interface AIChatProps {
  onOpenPricing: () => void
}

const FREE_LIMIT = 10

export function AIChat({ onOpenPricing }: AIChatProps) {
  const { user, settings } = useAuth()
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [isVip, setIsVip] = useState(false)
  const [hasApprovedPlan, setHasApprovedPlan] = useState(false)
  const [checking, setChecking] = useState(true)

  const storageKey = `bek-ai-chat-count-${user?.email || 'guest'}`
  const [usedCount, setUsedCount] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(storageKey) || '0')
    } catch {
      return 0
    }
  })

  useEffect(() => {
    async function checkAccess() {
      if (!user?.email) return
      setChecking(true)
      const [{ data: uRow }, { data: pRow }] = await Promise.all([
        supabase.from('users').select('is_vip').eq('email', user.email).maybeSingle(),
        supabase
          .from('payments')
          .select('id')
          .eq('user_email', user.email)
          .eq('status', 'approved')
          .limit(1)
          .maybeSingle(),
      ])
      setIsVip(Boolean(uRow?.is_vip))
      setHasApprovedPlan(Boolean(pRow?.id))
      setChecking(false)
    }
    checkAccess()
  }, [user?.email])

  const credits = Number(settings?.credits ?? 0)
  const isUnlimited = isVip || (hasApprovedPlan && credits > 0)
  const remaining = Math.max(0, FREE_LIMIT - usedCount)
  const locked = !checking && !isUnlimited && remaining <= 0

  async function handleSend(preset?: string) {
    const text = (preset ?? input).trim()
    if (!text || sending || locked) return

    if (settings?.is_blocked) {
      setMessages((m) => [...m, { role: 'assistant', text: 'Sizning akkauntingiz bloklangan.' }])
      return
    }

    const nextMessages: ChatMsg[] = [...messages, { role: 'user', text }]
    setMessages(nextMessages)
    setInput('')
    setSending(true)

    try {
      const { data, error } = await supabase.functions.invoke('ai-chat', {
        body: { messages: nextMessages.slice(-12) },
      })

      if (error || !data?.reply) throw new Error('Javob olinmadi')

      setMessages((m) => [...m, { role: 'assistant', text: data.reply }])

      if (!isUnlimited) {
        const nextCount = usedCount + 1
        setUsedCount(nextCount)
        try {
          localStorage.setItem(storageKey, String(nextCount))
        } catch {
          /* ignore */
        }
      }
    } catch {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: 'Aloqada xatolik yuz berdi. Qayta urinib koʻring.' },
      ])
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="px-4 py-2 bg-gray-900/60 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs text-zinc-300">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>BEK AI Maslahatchi</span>
        </div>
        {isUnlimited ? (
          <span className="flex items-center gap-1 text-[11px] font-semibold text-purple-300 bg-purple-500/15 border border-purple-500/30 px-2.5 py-0.5 rounded-full">
            <Crown className="w-3 h-3" /> {isVip ? 'VIP Tekin' : 'Tarif faol (Tekin)'}
          </span>
        ) : (
          <span className="text-[11px] font-medium text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
            {hasApprovedPlan && credits <= 0 ? 'Tangalar tugagan' : `Bepul savollar: ${remaining}/${FREE_LIMIT}`}
          </span>
        )}
      </div>

      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">AI Maslahatchi</h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-xs">
              Gapiruvchi mevalar, AI hikoyalar yoki Reels ssenariysi boʻyicha savolingizni yozing.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 w-full max-w-xs">
            {[
              'Gapiruvchi mevalar uchun 5 ta kulgili gʻoya ber',
              'AI hikoyalar uchun qiziqarli mavzu yozib ber',
              'BEK AI ilovasi narxlari va imkoniyatlari qanday?',
            ].map((q) => (
              <button
                key={q}
                onClick={() => handleSend(q)}
                disabled={locked}
                className="text-left text-xs text-zinc-200 bg-gray-900 border border-gray-700 hover:border-blue-500/50 disabled:opacity-40 rounded-xl px-3.5 py-2.5 transition"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : 'bg-gray-900 text-zinc-200 rounded-bl-sm border border-gray-700'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="bg-gray-900 border border-gray-700 rounded-2xl px-4 py-2.5 flex items-center gap-2">
                <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                <span className="text-xs text-zinc-400">Javob yozilmoqda...</span>
              </div>
            </div>
          )}
        </div>
      )}

      {locked ? (
        <div className="p-3 border-t border-gray-800 bg-gray-900/90">
          <button
            onClick={onOpenPricing}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-semibold py-3.5 rounded-xl shadow-lg"
          >
            <Lock className="w-4 h-4" />
            {hasApprovedPlan && credits <= 0
              ? 'Tarif tangalari tugadi — Yangi tarif olish'
              : '10 ta bepul savol tugadi — Tarif olish'}
          </button>
        </div>
      ) : (
        <div className="flex items-end gap-2 px-3 pb-3 pt-2 border-t border-gray-800/60">
          <div className="flex-1 flex items-center rounded-2xl bg-gray-900 border border-gray-700 px-4 py-2.5">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Savolingizni yozing..."
              className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none"
            />
          </div>
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || sending}
            className="shrink-0 w-10 h-10 rounded-full bg-blue-600 disabled:opacity-40 flex items-center justify-center"
          >
            <Send className="w-4.5 h-4.5 text-white" />
          </button>
        </div>
      )}
    </div>
  )
}
