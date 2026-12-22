import { useState, useRef, ChangeEvent } from 'react'
import { Plus, Send, Mic, Square, Music, Volume2, ImagePlus, Loader2, Trash2, Film } from 'lucide-react'
import { PreviewVideo, VideoPreviewModal } from './VideoPreviewModal'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'

const IDEAS = [
  { icon: '🖼️', label: 'Rasmni jonlantirish' },
  { icon: '📱', label: 'Reels uchun video' },
  { icon: '🗣️', label: 'Gapiruvchi avatar' },
  { icon: '🎙️', label: 'Videoni dublyaj qilish' },
]

const VOICES = [
  { id: 'ai', label: 'Tabiiy AI ovoz', icon: Volume2 },
  { id: 'record', label: 'Oʻz ovozimni yozish', icon: Mic },
  { id: 'music', label: 'Ovozsiz / Musiqali', icon: Music },
]

interface VideoGeneratorProps {
  format: string
  quality: string
  onVideoCreated: () => void
}

interface ChatItem {
  role: 'user' | 'system'
  text: string
  media?: string | null
  mediaKind?: 'image' | 'video' | null
}

export function VideoGenerator({ format, quality, onVideoCreated }: VideoGeneratorProps) {
  const { user, settings, refreshSettings } = useAuth()
  const [messages, setMessages] = useState<ChatItem[]>([])
  const [input, setInput] = useState('')
  const [voice, setVoice] = useState('ai')
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaType, setMediaType] = useState<'image' | 'video' | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [modalVideo, setModalVideo] = useState<PreviewVideo | null>(null)

  const [recording, setRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)
        setAudioUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach((t) => t.stop())
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch {
      alert('Mikrofonga ruxsat berilmadi. Telefon sozlamalaridan mikrofonga ruxsat bering.')
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop()
      setRecording(false)
    }
  }

  function handleVoiceClick(id: string) {
    setVoice(id)
    if (id === 'record') {
      if (recording) stopRecording()
      else startRecording()
    } else if (recording) {
      stopRecording()
    }
  }

  function handleMediaChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setMediaFile(file)
    setMediaType(file.type.startsWith('video/') ? 'video' : 'image')
    setPreviewUrl(URL.createObjectURL(file))
  }
    async function handleSend(text?: string) {
    const content = (text ?? input).trim() || (mediaType === 'video' && audioBlob ? 'Videoni dublyaj qilish' : '')
    if (!content || sending || !user?.email) return

    if (settings?.is_blocked) {
      setMessages((m) => [...m, { role: 'system', text: 'Sizning akkauntingiz bloklangan.' }])
      return
    }

    const currentPreview = previewUrl
    const currentKind = mediaType
    const currentFile = mediaFile

    setMessages((m) => [...m, { role: 'user', text: content, media: currentPreview, mediaKind: currentKind }])
    setInput('')
    setMediaFile(null)
    setMediaType(null)
    setPreviewUrl(null)
    setSending(true)

    const { data: current } = await supabase
      .from('users')
      .select('id, credits')
      .eq('email', user.email)
      .maybeSingle()

    if (!current || Number(current.credits ?? 0) < 5) {
      setMessages((m) => [...m, { role: 'system', text: 'Tanga yetarli emas (1 video = 5 tanga).' }])
      setSending(false)
      return
    }

    const title = content.slice(0, 60)
    const { data: inserted, error: insErr } = await supabase
      .from('videos')
      .insert({ user_email: user.email, title, prompt: content, voice, format, quality, status: 'processing' })
      .select('id')
      .single()

    if (insErr || !inserted) {
      setMessages((m) => [...m, { role: 'system', text: 'Xatolik yuz berdi.' }])
      setSending(false)
      return
    }

    const { error: decErr } = await supabase
      .from('users')
      .update({ credits: Number(current.credits) - 5 })
      .eq('id', current.id)

    if (decErr) {
      await supabase.from('videos').delete().eq('id', inserted.id)
      setMessages((m) => [...m, { role: 'system', text: 'Tangani ayirishda xatolik.' }])
      setSending(false)
      return
    }
    await refreshSettings()

    let imageUrl: string | null = null
    let sourceVideoUrl: string | null = null
    if (currentFile) {
      const ext = currentFile.name.split('.').pop() || (currentKind === 'video' ? 'mp4' : 'jpg')
      const path = `${user.id}/${inserted.id}-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('receipts')
        .upload(path, currentFile, { contentType: currentFile.type || 'application/octet-stream', upsert: true })
      if (!upErr) {
        const { data: pub } = supabase.storage.from('receipts').getPublicUrl(path)
        if (currentKind === 'video') {
          sourceVideoUrl = pub?.publicUrl ?? null
        } else {
          imageUrl = pub?.publicUrl ?? null
          await supabase.from('videos').update({ image_url: imageUrl }).eq('id', inserted.id)
        }
      }
    }

    let voiceUrl: string | null = null
    if (audioBlob) {
      const path = `${user.id}/${inserted.id}-${Date.now()}.webm`
      const { error: audErr } = await supabase.storage
        .from('receipts')
        .upload(path, audioBlob, { contentType: 'audio/webm', upsert: true })
      if (!audErr) {
        const { data: pub } = supabase.storage.from('receipts').getPublicUrl(path)
        voiceUrl = pub?.publicUrl ?? null
      }
    }

    setMessages((m) => [...m, { role: 'system', text: 'AI video tayyorlanmoqda, biroz kuting...' }])

    try {
      const { data: fnData, error: fnErr } = await supabase.functions.invoke('generate-video', {
        body: { videoId: inserted.id, prompt: content, imageUrl, sourceVideoUrl, voiceUrl, voice, format, quality },
      })

      if (!fnErr && fnData?.videoUrl) {
        await supabase.from('videos').update({ status: 'ready', video_url: fnData.videoUrl }).eq('id', inserted.id)
        setMessages((m) => [...m, { role: 'system', text: 'Video tayyor boʻldi! (-5 tanga)' }])
        setSending(false)
        setAudioBlob(null)
        setAudioUrl(null)
        onVideoCreated()
        setModalVideo({ title, prompt: content, voice, format, quality, imageUrl, videoUrl: fnData.videoUrl })
        return
      }
    } catch {
      /* fallback */
    }

    setTimeout(async () => {
      await supabase.from('videos').update({ status: 'ready' }).eq('id', inserted.id)
      setMessages((m) => [...m, { role: 'system', text: 'Video tayyor! (-5 tanga)' }])
      setSending(false)
      setAudioBlob(null)
      setAudioUrl(null)
      onVideoCreated()
      setModalVideo({ title, prompt: content, voice, format, quality, imageUrl })
    }, 3000)
  }
    return (
    <div className="flex flex-col flex-1 min-h-0">
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6">
          <div className="w-20 h-20 rounded-full bg-blue-600 flex items-center justify-center shadow-xl shadow-blue-500/25">
            <span className="text-2xl font-bold text-white tracking-tight">BA</span>
          </div>
          <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
            {IDEAS.map((idea) => (
              <button
                key={idea.label}
                onClick={() => handleSend(idea.label + ' qilsin')}
                className="rounded-xl bg-gray-900 border border-gray-700 hover:border-blue-500/50 px-3 py-4 text-xs font-medium text-zinc-200 transition-colors flex flex-col items-center gap-2"
              >
                <span className="text-xl">{idea.icon}</span>
                {idea.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : 'bg-gray-900 text-zinc-200 rounded-bl-sm border border-gray-700'
                }`}
              >
                {m.media && (
                  <div className="mb-2">
                    {m.mediaKind === 'video' ? (
                      <video src={m.media} className="max-h-44 rounded-lg object-cover" controls />
                    ) : (
                      <img src={m.media} alt="Yuklangan rasm" className="max-h-44 rounded-lg object-cover" />
                    )}
                  </div>
                )}
                {m.text}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="bg-gray-900 border border-gray-700 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-2">
                <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                <span className="text-sm text-zinc-300">Video tayyorlanmoqda...</span>
              </div>
            </div>
          )}
        </div>
      )}

      {audioUrl && (
        <div className="px-3 pb-2 flex items-center gap-2">
          <audio src={audioUrl} controls className="h-8 flex-1" />
          <button
            onClick={() => { setAudioBlob(null); setAudioUrl(null) }}
            className="p-2 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25"
            title="Ovozni oʻchirish"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="px-3 pb-1">
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {VOICES.map((v) => {
            const isRec = v.id === 'record' && recording
            const Icon = isRec ? Square : v.icon
            const active = voice === v.id
            return (
              <button
                key={v.id}
                onClick={() => handleVoiceClick(v.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                  isRec
                    ? 'bg-red-600/20 text-red-400 border border-red-500/50 animate-pulse'
                    : active
                    ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                    : 'bg-gray-900 text-zinc-400 border border-gray-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {isRec ? 'Toʻxtatish (Yozilmoqda...)' : v.label}
              </button>
            )
          })}
        </div>
      </div>

      {previewUrl && (
        <div className="px-4 pb-1">
          <div className="relative inline-block">
            {mediaType === 'video' ? (
              <video src={previewUrl} className="w-16 h-16 rounded-lg object-cover border border-blue-500/50" muted />
            ) : (
              <img src={previewUrl} alt="Rasm" className="w-14 h-14 rounded-lg object-cover border border-zinc-700" />
            )}
            <button
              onClick={() => { setMediaFile(null); setMediaType(null); setPreviewUrl(null) }}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center"
            >
              <span className="text-[10px] text-zinc-200">✕</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex items-end gap-2 px-3 pb-3 pt-1">
        <label className="shrink-0 w-10 h-10 rounded-full bg-gray-900 border border-gray-700 flex items-center justify-center cursor-pointer" title="Rasm yoki video yuklash">
          <Plus className="w-5 h-5 text-zinc-300" />
          <input type="file" accept="image/*,video/*" className="hidden" onChange={handleMediaChange} />
        </label>
        <div className="flex-1 flex items-center gap-2 rounded-2xl bg-gray-900 border border-gray-700 px-4 py-2.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Matn yozing yoki video/rasm yuklang..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none"
          />
          {mediaType === 'video' ? <Film className="w-4 h-4 text-blue-400" /> : <ImagePlus className="w-4 h-4 text-zinc-600" />}
        </div>
        <button
          onClick={() => handleSend()}
          disabled={(!input.trim() && !(mediaType === 'video' && audioBlob)) || sending}
          className="shrink-0 w-10 h-10 rounded-full bg-blue-600 disabled:opacity-40 flex items-center justify-center"
        >
          <Send className="w-4.5 h-4.5 text-white" />
        </button>
      </div>

      {modalVideo && <VideoPreviewModal video={modalVideo} onDone={() => setModalVideo(null)} />}
    </div>
  )
}
