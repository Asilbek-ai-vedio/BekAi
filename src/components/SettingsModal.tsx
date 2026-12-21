import { useState } from 'react'
import { X, Monitor, Smartphone, Gauge } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

const FORMATS = [
  { id: '9:16', label: '9:16 — Reels / Shorts', icon: Smartphone },
  { id: '16:9', label: '16:9 — YouTube', icon: Monitor },
]

const QUALITIES = [
  { id: '720p', label: '720p — Tez yuklanadi', icon: Gauge },
  { id: '1080p', label: '1080p — Yuqori sifat', icon: Gauge },
]

const HELPS = [
  { q: 'Video qanday yaratiladi?', a: 'Chatga xohlagan videongizni oʻzbekcha yozing, sunʼiy intellekt bir necha daqiqada tayyorlaydi.' },
  { q: 'Tanga qanday ishlaydi?', a: 'Har bir video 5 tanga isteʼmol qiladi. Tangalarni "+ Tanga olish" boʻlimida sotib olasiz.' },
  { q: 'Videoni qanday yuklab olish mumkin?', a: 'Video tayyor boʻlgach, "Galereyaga yuklab olish" tugmasini bosing.' },
]

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { settings, refreshSettings, user } = useAuth()
  const [openHelp, setOpenHelp] = useState<number | null>(null)
  if (!open) return null

  async function update(field: 'video_format' | 'video_quality', value: string) {
    if (!user) return
    const { error } = await supabase.from('users').update({ [field]: value }).eq('id', user.id)
    if (!error) await refreshSettings()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-gray-900 border border-gray-700 p-5 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-zinc-50">Sozlamalar</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">Video formati</p>
        <div className="space-y-2 mb-4">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              onClick={() => update('video_format', f.id)}
              className={`w-full flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                settings?.video_format === f.id
                  ? 'border-blue-500/60 bg-blue-600/10 text-blue-300'
                  : 'border-gray-700 bg-gray-800/50 text-zinc-300 hover:border-gray-600'
              }`}
            >
              <f.icon className="w-4.5 h-4.5" />
              {f.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">Video sifati</p>
        <div className="space-y-2 mb-4">
          {QUALITIES.map((q) => (
            <button
              key={q.id}
              onClick={() => update('video_quality', q.id)}
              className={`w-full flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                settings?.video_quality === q.id
                  ? 'border-blue-500/60 bg-blue-600/10 text-blue-300'
                  : 'border-gray-700 bg-gray-800/50 text-zinc-300 hover:border-gray-600'
              }`}
            >
              <q.icon className="w-4.5 h-4.5" />
              {q.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">Yordam</p>
        <div className="space-y-1 mb-4">
          {HELPS.map((h, i) => (
            <div key={i} className="rounded-xl border border-gray-700 bg-gray-800/50 overflow-hidden">
              <button
                onClick={() => setOpenHelp(openHelp === i ? null : i)}
                className="w-full text-left px-4 py-3 text-sm text-zinc-200 flex items-center justify-between"
              >
                {h.q}
                <span className="text-zinc-500 text-xs">{openHelp === i ? '−' : '+'}</span>
              </button>
              {openHelp === i && <p className="px-4 pb-3 text-xs text-zinc-400 leading-relaxed">{h.a}</p>}
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 py-3 text-sm font-medium text-zinc-200 transition-colors"
        >
          Yopish
        </button>
      </div>
    </div>
  )
}
