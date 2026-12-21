import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

export interface PreviewVideo {
  title: string
  prompt: string
  voice: string
  format: string
  quality: string
  imageUrl: string | null
}

interface VideoPreviewModalProps {
  video: PreviewVideo
  onDone: () => void
}

declare global {
  interface Window {
    showSaveFilePicker?: (opts?: unknown) => Promise<{
      createWritable: () => Promise<{ write: (d: ArrayBuffer) => Promise<void>; close: () => Promise<void> }>
    }>
  }
}

export function VideoPreviewModal({ video, onDone }: VideoPreviewModalProps) {
  const [phase, setPhase] = useState<'processing' | 'ready'>('processing')
  const [countdown, setCountdown] = useState(3)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (phase !== 'processing') return
    if (countdown <= 0) {
      setPhase('ready')
      return
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, countdown])

  async function download() {
    if (!video.imageUrl) return
    setSaving(true)
    try {
      const res = await fetch(video.imageUrl)
      const blob = await res.blob()
      if (window.showSaveFilePicker) {
        const picker = await window.showSaveFilePicker({
          suggestedName: `${video.title || 'ai-video'}.mp4`,
        })
        const w = await picker.createWritable()
        await w.write(await blob.arrayBuffer())
        await w.close()
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${video.title || 'ai-video'}.mp4`
        a.click()
        URL.revokeObjectURL(url)
      }
      setSaved(true)
    } catch {
      setSaved(false)
    }
    setSaving(false)
  }

  function share() {
    const text = `"${video.title}" — AI Video ilovasi bilan yaratildi`
    if (navigator.share) {
      navigator.share({ title: video.title, text }).catch(() => {})
    } else {
      navigator.clipboard?.writeText(text).catch(() => {})
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-gray-900 border border-gray-700 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-100 truncate">{video.title}</h3>
          <button onClick={onDone} className="text-zinc-400 hover:text-zinc-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        {phase === 'processing' ? (
          <div className="flex flex-col items-center gap-3 py-10">
            <div className="w-12 h-12 border-4 border-gray-700 border-t-blue-500 rounded-full animate-spin" />
            <p className="text-sm text-zinc-300">Video tayyorlanmoqda...</p>
            <p className="text-xs text-zinc-500">{countdown} soniya qoldi</p>
          </div>
        ) : (
          <>
            <div className="rounded-xl overflow-hidden bg-gray-800 flex items-center justify-center" style={{ aspectRatio: video.format === '16:9' ? '16/9' : '9/16', maxHeight: 320 }}>
              {video.imageUrl ? (
                <img src={video.imageUrl} alt={video.title} className="w-full h-full object-cover" />
              ) : (
                <span className="text-zinc-500 text-sm">Video koʻrinishi</span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={download}
                disabled={saving || !video.imageUrl}
                className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2.5 text-xs font-semibold text-white transition-colors"
              >
                {saved ? 'Yuklab olindi ✓' : saving ? 'Yuklanmoqda...' : 'Galereyaga yuklab olish'}
              </button>
              <button
                onClick={share}
                className="flex-1 rounded-xl bg-gray-700 hover:bg-gray-600 py-2.5 text-xs font-semibold text-zinc-100 transition-colors"
              >
                Ulashish
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
