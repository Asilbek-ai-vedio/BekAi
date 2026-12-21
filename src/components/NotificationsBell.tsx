import { useState } from 'react'
import { Bell, X } from 'lucide-react'
import { supabase, NotificationRow } from '@/lib/supabase'

interface NotificationsBellProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: NotificationRow[]
}

export function NotificationsBell({ open, onOpenChange, items }: NotificationsBellProps) {
  return (
    <>
      <button
        onClick={() => onOpenChange(!open)}
        className="relative w-9 h-9 rounded-lg hover:bg-gray-800 flex items-center justify-center transition-colors"
        aria-label="Bildirishnomalar"
      >
        <Bell className="w-5 h-5 text-zinc-200" />
        {items.length > 0 && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-500" />
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
          <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-gray-900 border border-gray-700 p-5 max-h-[75vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-zinc-50 flex items-center gap-2">
                <Bell className="w-5 h-5 text-blue-400" />
                Bildirishnomalar
              </h2>
              <button onClick={() => onOpenChange(false)} className="text-zinc-400 hover:text-zinc-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            {items.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">Hozircha xabar yoʻq</p>
            ) : (
              <ul className="space-y-2">
                {items.map((n) => (
                  <li key={n.id} className="rounded-xl bg-gray-800 border border-gray-700 px-4 py-3">
                    <p className="text-sm font-medium text-zinc-100">{n.title}</p>
                    <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{n.message}</p>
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

export async function fetchNotifications(): Promise<NotificationRow[]> {
  const { data } = await supabase
    .from('notifications')
    .select('id, title, message, is_all, user_email, created_at')
    .order('created_at', { ascending: false })
    .limit(20)
  return (data ?? []) as NotificationRow[]
}
