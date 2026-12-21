import { useEffect, useState } from 'react'
import { Bell, ArrowLeft } from 'lucide-react'
import { supabase, NotificationRow } from '@/lib/supabase'

interface NotificationsBellProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: NotificationRow[]
}

const READ_KEY = 'bek-ai-read-notifs'

export function NotificationsBell({ open, onOpenChange, items }: NotificationsBellProps) {
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(READ_KEY) || '[]')
    } catch {
      return []
    }
  })

  const unreadCount = items.filter((n) => !readIds.includes(n.id)).length

  useEffect(() => {
    if (open && items.length > 0) {
      const allIds = Array.from(new Set([...readIds, ...items.map((n) => n.id)]))
      setReadIds(allIds)
      try {
        localStorage.setItem(READ_KEY, JSON.stringify(allIds))
      } catch {
        /* ignore */
      }
    }
  }, [open, items])

  return (
    <>
      <button
        onClick={() => onOpenChange(true)}
        className="relative w-9 h-9 rounded-lg hover:bg-gray-800 flex items-center justify-center transition-colors"
        aria-label="Bildirishnomalar"
      >
        <Bell className="w-5 h-5 text-zinc-200" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-blue-500 ring-2 ring-gray-900" />
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-[#0A0E17] flex flex-col">
          <header className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-800 bg-gray-900">
            <button
              onClick={() => onOpenChange(false)}
              className="flex items-center gap-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 active:scale-95 px-3.5 py-2 text-sm font-semibold text-white transition-all"
            >
              <ArrowLeft className="w-5 h-5 text-blue-400" />
              Orqaga
            </button>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-400" />
              Bildirishnomalar
            </h2>
          </header>

          <div className="flex-1 overflow-y-auto p-4 max-w-xl w-full mx-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <Bell className="w-10 h-10 text-zinc-700 mb-3" />
                <p className="text-sm text-zinc-400">Hozircha bildirishnomalar yoʻq</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {items.map((n) => (
                  <li key={n.id} className="rounded-2xl bg-gray-900 border border-gray-800 p-4">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <p className="text-sm font-semibold text-white">{n.title}</p>
                      <span className="text-[11px] text-zinc-500 shrink-0">
                        {new Date(n.created_at).toLocaleDateString('uz-UZ')}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export async function fetchNotifications(userEmail?: string | null): Promise<NotificationRow[]> {
  let query = supabase
    .from('notifications')
    .select('id, title, message, is_all, user_email, created_at')
    .order('created_at', { ascending: false })
    .limit(30)

  if (userEmail) {
    query = query.or(`is_all.eq.true,user_email.eq.${userEmail}`)
  } else {
    query = query.eq('is_all', true)
  }

  const { data } = await query
  return (data ?? []) as NotificationRow[]
}
