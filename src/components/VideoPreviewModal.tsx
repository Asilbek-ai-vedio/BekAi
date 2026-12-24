import { useState } from 'react'
import { X, Download, Share2, Check, Loader2 } from 'lucide-react'

export interface PreviewVideo {
  title: string
  prompt: string
  voice: string
  format: string
  quality: string
  imageUrl: string | null
  videoUrl?: string | null
}

interface VideoPreviewModalProps {
  video: PreviewVideo
  onDone: () => void
}

export function VideoPreviewModal({ video, onDone }: VideoPreviewModalProps) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const mediaUrl = video.videoUrl || video.imageUrl
  const isVideo = Boolean(video.videoUrl)

  async function download() {
    if (!mediaUrl || saving) return
    setSaving(true)
    const ext = isVideo ? 'mp4' : 'jpg'
    const mime = isVideo ? 'video/mp4' : 'image/jpeg'
    const fileName = `${(video.title || 'bek-ai-video').replace(/[^a-zA-Z0-9\u0400-\u04FF_-]/g, '_')}.${ext}`

    try {
      const res = await fetch(mediaUrl)
      const blob = await res.blob()
      const file = new File([blob], fileName, { type: mime })
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: video.title || 'BEK AI Video' })
        setSaved(true)
        setSaving(false)
        return
      }
    } catch {
      /* fallback */
    }

    try {
      const a = document.createElement('a')
      a.href = mediaUrl
      a.download = fileName
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setSaved(true)
    } catch {
      window.open(mediaUrl, '_blank')
    }
    setSaving(false)
  }

  async function share() {
    const text = `"${video.title}" — BEK AI bilan yaratildi`
    const ext = isVideo ? 'mp4' : 'jpg'
    const mime = isVideo ? 'video/mp4' : 'image/jpeg'
    const fileName = `${(video.title || 'bek-ai-video').replace(/[^a-zA-Z0-9\u0400-\u04FF_-]/g, '_')}.${ext}`

    if (mediaUrl && navigator.share) {
      try {
        const res = await fetch(mediaUrl)
        const blob = await res.blob()
        const file = new File([blob], fileName, { type: mime })
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: video.title, text })
          return
        }
      } catch {
        /* fallback to URL share */
      }
      navigator.share({ title: video.title, text, url: mediaUrl }).catch(() => {})
    } else if (mediaUrl) {
      navigator.clipboard?.writeText(mediaUrl).catch(() => {})
      alert('Video havolasi nusxalandi!')
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-gray-900 border border-gray-700 p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-100 truncate">{video.title}</h3>
          <button onClick={onDone} className="p-1 rounded-lg bg-gray-800 text-zinc-400 hover:text-zinc-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className="rounded-xl overflow-hidden bg-black flex items-center justify-center border border-gray-800"
          style={{ aspectRatio: video.format === '16:9' ? '16/9' : video.format === '1:1' ? '1/1' : '9/16', maxHeight: 380 }}
        >
          {video.videoUrl ? (
            <video
              src={video.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="w-full h-full object-contain bg-black"
            />
          ) : video.imageUrl ? (
            <img src={video.imageUrl} alt={video.title} className="w-full h-full object-cover" />
          ) : (
            <span className="text-zinc-500 text-xs">Video topilmadi</span>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={download}
            disabled={saving || !mediaUrl}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-3 text-xs font-semibold text-white transition-colors"
          >
            {saved ? (
              <>
                <Check className="w-4 h-4" /> Yuklab olindi
              </>
            ) : saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Yuklanmoqda...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" /> Galereyaga saqlash
              </>
            )}
          </button>
          <button
            onClick={share}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 px-4 py-3 text-xs font-semibold text-zinc-100 transition-colors"
          >
            <Share2 className="w-4 h-4" /> Ulashish
          </button>
        </div>
      </div>
    </div>
  )
}
