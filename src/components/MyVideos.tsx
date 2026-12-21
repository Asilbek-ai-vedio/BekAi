import { Clapperboard, Play } from 'lucide-react'
import { VideoRow } from '@/lib/supabase'

interface MyVideosProps {
  videos: VideoRow[]
  onOpenVideo: (v: VideoRow) => void
}

export function MyVideos({ videos, onOpenVideo }: MyVideosProps) {
  const ready = videos.filter((v) => v.status === 'ready')
  if (ready.length === 0) return null
  return (
    <div className="px-4 pb-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2 flex items-center gap-1.5">
        <Clapperboard className="w-3.5 h-3.5" />
        Mening videolarim
      </p>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {ready.map((v) => (
          <button
            key={v.id}
            onClick={() => onOpenVideo(v)}
            className="shrink-0 w-28 rounded-xl overflow-hidden bg-gray-900 border border-gray-700 hover:border-blue-500/50 transition-colors text-left"
          >
            <div className="relative h-16 bg-gray-800 flex items-center justify-center">
              {v.image_url ? (
                <img src={v.image_url} alt={v.title} className="w-full h-full object-cover" />
              ) : (
                <Clapperboard className="w-5 h-5 text-zinc-600" />
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                <Play className="w-6 h-6 text-white/80" />
              </span>
            </div>
            <p className="px-2 py-1.5 text-[11px] text-zinc-300 truncate">{v.title}</p>
          </button>
        ))}
      </div>
    </div>
  )
}
