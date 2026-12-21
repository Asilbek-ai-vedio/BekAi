import { useEffect, useRef, useState } from 'react'
import { X, Send, MessageCircle, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'

interface SupportChatModalProps {
  open: boolean
  onClose: () => void
}

interface SupportMsg {
  id: string
  sender: 'user' | 'admin'
  text: string
  created_at: string
}

export function SupportChatModal({ open, onClose }: SupportChatModalProps) {
  const { user } = useAuth()
  const [messages, setMessages] = useState<SupportMsg[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const userName = user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'Foydalanuvchi'

  useEffect(() => {
    if (!open || !user?.email) return

    const load = async () => {
      setLoading(true)
      const { data } = await supabase
        .from('support_messages')
        .select('id, sender, text, created_at')
        .eq('user_email', user.email)
        .order('created_at', { ascending: true })
      if (data) setMessages(data as SupportMsg[])
      setLoading(false)
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
    }

    load()

    const channel = supabase
      .channel(`support-chat-${user.email}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `user_email=eq.${user.email}` },
        (payload) => {
          const newMsg = payload.new as SupportMsg
          setMessages((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]))
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [open, user?.email])

  if (!open) return null

  async function sendMessage() {
    const clean = text.trim()
    if (!clean || sending || !user?.email) return
    setText('')
    setSending(true)
    const { data } = await supabase
      .from('support_messages')
      .insert({
        user_email: user.email,
        user_name: userName,
        sender: 'user',
        text: clean,
        is_read: false,
      })
      .select('id, sender, text, created_at')
      .single()

    if (data) {
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as SupportMsg]))
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
    }
    setSending(false)
  }

  return (
    <div className="fixed inset-0 z-50 bg-gray-950 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-gray-800 bg-gray-900">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-50">Admin bilan chat</h2>
            <p className="text-[11px] text-emerald-400">Onlayn yordam xizmati</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg bg-gray-800 text-zinc-300 hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-16 text-zinc-500 text-xs">
            Admin bilan suhbatni boshlang — savol yoki muammoingizni yozib qoldiring.
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${
                  m.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : 'bg-gray-900 text-zinc-200 border border-gray-800 rounded-bl-sm'
                }`}
              >
                {m.sender === 'admin' && (
                  <p className="text-[10px] font-bold text-blue-400 mb-0.5">Admin</p>
                )}
                <p className="whitespace-pre-wrap">{m.text}</p>
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t border-gray-800 bg-gray-900 flex items-center gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Adminga xabar yozing..."
          className="flex-1 bg-gray-950 border border-gray-800 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={sendMessage}
          disabled={!text.trim() || sending}
          className="w-11 h-11 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 flex items-center justify-center shrink-0"
        >
          <Send className="w-4.5 h-4.5 text-white" />
        </button>
      </div>
    </div>
  )
}
