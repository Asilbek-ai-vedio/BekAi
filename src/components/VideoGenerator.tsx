import { useState, useRef, useEffect, ChangeEvent } from 'react'
import { Plus, Send, Music, Volume2, ImagePlus, Sparkles, Film, Download, Maximize2, Loader2, User, Clock, ArrowRight } from 'lucide-react'
import { PreviewVideo, VideoPreviewModal } from './VideoPreviewModal'
import { supabase, VideoRow } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { showSystemBanner } from '@/lib/notifySound'

const IDEAS = [
  { icon: '🍎', label: 'Gapiruvchi mevalar', mode: 'fruits' },
  { icon: '📖', label: 'AI hikoyalar', mode: 'story' },
  { icon: '🖼️', label: 'Rasmni jonlantirish', mode: 'img' },
  { icon: '📱', label: 'Reels uchun video', mode: 'reels' },
]

const VOICES = [
  { id: 'male', label: 'Erkak AI ovoz', icon: User },
  { id: 'female', label: 'Ayol AI ovoz', icon: Volume2 },
  { id: 'music', label: 'Ovozsiz / Musiqali', icon: Music },
]

async function extractLastFrame(videoUrl: string): Promise<File> {
  const baseFn = 'https://' + 'ggnpfrcmsqdcfqbiihqb.supabase.co/functions/v1/generate-video'
  const proxyUrl = `${baseFn}?downloadUrl=${encodeURIComponent(videoUrl)}&name=frame.mp4`
  const res = await fetch(proxyUrl)
  if (!res.ok) throw new Error('Video yuklanmadi')
  const blob = await res.blob()
  const localUrl = URL.createObjectURL(blob)

  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.src = localUrl
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'

    video.onloadedmetadata = () => {
      video.currentTime = Math.max(0, video.duration - 0.15)
    }

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth || 720
        canvas.height = video.videoHeight || 1280
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          URL.revokeObjectURL(localUrl)
          reject(new Error('Canvas xatosi'))
          return
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        canvas.toBlob((imgBlob) => {
          URL.revokeObjectURL(localUrl)
          if (!imgBlob) {
            reject(new Error('Rasm olinmadi'))
            return
          }
          resolve(new File([imgBlob], `continue-${Date.now()}.jpg`, { type: 'image/jpeg' }))
        }, 'image/jpeg', 0.92)
      } catch (e) {
        URL.revokeObjectURL(localUrl)
        reject(e)
      }
    }

    video.onerror = () => {
      URL.revokeObjectURL(localUrl)
      reject(new Error('Video kadrini oʻqib boʻlmadi'))
    }
  })
}

interface VideoGeneratorProps {
  format: string
  quality: string
  sessionKey: number
  archiveVideo?: (VideoRow & { video_url?: string | null }) | null
  onVideoCreated: () => void
  onToast?: (title: string, text: string, type?: 'success' | 'error') => void
}

interface ChatItem {
  id: string
  role: 'user' | 'system'
  text: string
  media?: string | null
  mediaKind?: 'image' | 'video' | null
  audioUrl?: string | null
  scriptText?: string | null
  videoData?: PreviewVideo | null
}

export function VideoGenerator({ format, quality, sessionKey, archiveVideo, onVideoCreated, onToast }: VideoGeneratorProps) {
  const { user, settings, refreshSettings } = useAuth()
  const sessionArchiveKey = `bek-ai-session-chat-${user?.email || 'guest'}`

  const [messages, setMessages] = useState<ChatItem[]>(() => {
    try {
      const saved = sessionStorage.getItem(sessionArchiveKey)
      return saved ? (JSON.parse(saved) as ChatItem[]) : []
    } catch {
      return []
    }
  })

  const [input, setInput] = useState('')
  const [voiceText, setVoiceText] = useState('')
  const [mode, setMode] = useState<'fruits' | 'story' | 'img' | 'reels'>('story')
  const [voice, setVoice] = useState('male')
  const [duration, setDuration] = useState<5 | 10>(5)
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [continuingId, setContinuingId] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [modalVideo, setModalVideo] = useState<PreviewVideo | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({})

  useEffect(() => {
    if (sessionKey > 0) {
      setMessages([])
      try { sessionStorage.removeItem(sessionArchiveKey) } catch { /* ignore */ }
    }
  }, [sessionKey, sessionArchiveKey])

  useEffect(() => {
    if (!archiveVideo) return
    const vData: PreviewVideo = {
      title: archiveVideo.title || archiveVideo.prompt,
      prompt: archiveVideo.prompt,
      voice: archiveVideo.voice,
      format: archiveVideo.format,
      quality: archiveVideo.quality,
      imageUrl: archiveVideo.image_url,
      videoUrl: archiveVideo.video_url || null,
    }
    setMessages([
      {
        id: `arch-u-${archiveVideo.id}`,
        role: 'user',
        text: archiveVideo.prompt,
        media: archiveVideo.image_url,
        mediaKind: archiveVideo.image_url ? 'image' : null,
      },
      {
        id: `arch-s-${archiveVideo.id}`,
        role: 'system',
        text: archiveVideo.video_url ? 'Saqlangan video arxivi (davomini yaratishingiz mumkin)' : 'Video fayli topilmadi',
        videoData: archiveVideo.video_url ? vData : null,
      },
    ])
  }, [archiveVideo])

  useEffect(() => {
    try {
      const clean = messages.map((m) => ({
        ...m,
        media: m.media && m.media.startsWith('blob:') ? null : m.media,
      }))
      sessionStorage.setItem(sessionArchiveKey, JSON.stringify(clean.slice(-40)))
    } catch { /* ignore */ }
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80)
  }, [messages, sessionArchiveKey])

  useEffect(() => {
    if (!sending) {
      setProgress(0)
      return
    }
    setProgress(5)
    const timer = setInterval(() => {
      setProgress((p) => {
        if (p < 40) return p + 5
        if (p < 75) return p + 3
        if (p < 95) return p + 1
        return p
      })
    }, 600)
    return () => clearInterval(timer)
  }, [sending])

  function handleIdeaClick(selectedMode: string) {
    const m = selectedMode as 'fruits' | 'story' | 'img' | 'reels'
    setMode(m)
  }

  function handleMediaChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      onToast?.('Faqat rasm yuklang', 'Rasmni jonlantirish uchun rasm fayli tanlang.', 'error')
      return
    }
    setMediaFile(file)
    setMode('img')
    setPreviewUrl(URL.createObjectURL(file))
  }

  async function handleContinueVideo(v: PreviewVideo, msgId: string) {
    if (!v.videoUrl || continuingId) return
    setContinuingId(msgId)
    try {
      onToast?.('Oxirgi kadr olinmoqda...', 'Videoning davomini yaratish uchun oxirgi kadr tayyorlanmoqda.', 'success')
      const frameFile = await extractLastFrame(v.videoUrl)
      setMediaFile(frameFile)
      setPreviewUrl(URL.createObjectURL(frameFile))
      onToast?.('Tayyor!', 'Oxirgi kadr biriktirildi. Endi keyingi sahnada nima boʻlishini yozing!', 'success')
    } catch {
      onToast?.('Xatolik', 'Oxirgi kadrni olib boʻlmadi. Qayta urinib koʻring.', 'error')
    }
    setContinuingId(null)
  }

  function quickDownload(v: PreviewVideo, msgId: string) {
    if (!v.videoUrl || downloadingId) return
    setDownloadingId(msgId)
    const fileName = `${(v.title || 'bek-ai-video').replace(/[^a-zA-Z0-9\u0400-\u04FF_-]/g, '_')}.mp4`
    const baseFn = 'https://' + 'ggnpfrcmsqdcfqbiihqb.supabase.co/functions/v1/generate-video'
    const proxyUrl = `${baseFn}?downloadUrl=${encodeURIComponent(v.videoUrl)}&name=${encodeURIComponent(fileName)}`
    const a = document.createElement('a')
    a.href = proxyUrl
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    onToast?.('Galereyaga yuklanmoqda...', 'Video telefoningiz xotirasiga saqlanmoqda.', 'success')
    setTimeout(() => setDownloadingId(null), 1500)
  }
    async function handleSend(text?: string) {
    const content = (text ?? input).trim() || (mediaFile ? 'Videoni davom ettirish' : '')
    const customVoice = voiceText.trim()
    if (!content || sending || !user?.email) return

    if (settings?.is_blocked) {
      setMessages((m) => [...m, { id: String(Date.now()), role: 'system', text: 'Sizning akkauntingiz bloklangan.' }])
      return
    }

    const currentDuration = duration
    const cost = currentDuration === 10 ? 10 : 5
    const currentPreview = previewUrl
    const currentFile = mediaFile
    const currentMode = mode
    const userMsgId = String(Date.now())
    const displayMsg = customVoice ? `🎬 Kadr: ${content}\n🎙️ Diktor: "${customVoice}"` : content

    setMessages((m) => [
      ...m,
      { id: userMsgId, role: 'user', text: displayMsg, media: currentPreview, mediaKind: currentFile ? 'image' : null },
    ])
    setInput('')
    setVoiceText('')
    setMediaFile(null)
    setPreviewUrl(null)
    setSending(true)

    const { data: current } = await supabase
      .from('users')
      .select('id, credits')
      .eq('email', user.email)
      .maybeSingle()

    const startCredits = Number(current?.credits ?? 0)
    if (!current || startCredits < cost) {
      setMessages((m) => [...m, { id: String(Date.now() + 1), role: 'system', text: `Tanga yetarli emas (${currentDuration}s video = ${cost} tanga).` }])
      showSystemBanner('BEK AI', `Tanga yetarli emas (${cost} tanga kerak)`)
      onToast?.('Balans yetarli emas', `${currentDuration} soniyalik video uchun ${cost} tanga kerak.`, 'error')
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
      setMessages((m) => [...m, { id: String(Date.now() + 1), role: 'system', text: 'Bazaga yozishda xatolik yuz berdi.' }])
      showSystemBanner('BEK AI', 'Video yaratishda xatolik yuz berdi')
      setSending(false)
      return
    }

    const { error: decErr } = await supabase
      .from('users')
      .update({ credits: startCredits - cost })
      .eq('id', current.id)

    if (decErr) {
      await supabase.from('videos').delete().eq('id', inserted.id)
      setMessages((m) => [...m, { id: String(Date.now() + 1), role: 'system', text: 'Tangani ayirishda xatolik.' }])
      setSending(false)
      return
    }
    await refreshSettings()

    let imageUrl: string | null = null
    if (currentFile) {
      const ext = currentFile.name.split('.').pop() || 'jpg'
      const path = `${user.id}/${inserted.id}-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('receipts')
        .upload(path, currentFile, { contentType: currentFile.type || 'image/jpeg', upsert: true })
      if (!upErr) {
        const { data: pub } = supabase.storage.from('receipts').getPublicUrl(path)
        imageUrl = pub?.publicUrl ?? null
        if (imageUrl) {
          setMessages((prev) => prev.map((item) => (item.id === userMsgId ? { ...item, media: imageUrl } : item)))
          await supabase.from('videos').update({ image_url: imageUrl }).eq('id', inserted.id)
        }
      }
    }

    try {
      const { data: startData, error: startErr } = await supabase.functions.invoke('generate-video', {
        body: {
          action: 'start',
          videoId: inserted.id,
          prompt: content,
          voiceoverText: customVoice,
          imageUrl,
          voice,
          format,
          quality,
          mode: currentMode,
          duration: currentDuration,
        },
      })

      if (startErr || !startData?.statusUrl) {
        throw new Error(startData?.error || 'Navbatga qoʻyishda xatolik')
      }

      const statusUrl = startData.statusUrl
      const responseUrl = startData.responseUrl
      const generatedAudioUrl = startData.audioUrl || null
      const scriptText = startData.scriptText || null
      let finalVideoUrl: string | null = null

      for (let i = 0; i < 75; i++) {
        await new Promise((r) => setTimeout(r, 4000))
        const { data: chk, error: chkErr } = await supabase.functions.invoke('generate-video', {
          body: {
            action: 'check',
            statusUrl,
            responseUrl,
            audioUrl: generatedAudioUrl,
            scriptText,
          },
        })
        if (chkErr) continue
        if (chk?.status === 'FAILED') {
          throw new Error(chk.error || 'Model xatolik berdi')
        }
        if (chk?.status === 'COMPLETED' && chk.videoUrl) {
          finalVideoUrl = chk.videoUrl
          break
        }
      }

      if (!finalVideoUrl) {
        throw new Error('Video tayyorlanish vaqti tugadi')
      }

      setProgress(100)
      await supabase.from('videos').update({ status: 'ready', video_url: finalVideoUrl }).eq('id', inserted.id)
      const readyVideo: PreviewVideo = {
        title,
        prompt: content,
        voice,
        format,
        quality,
        imageUrl,
        videoUrl: finalVideoUrl,
      }
      setMessages((m) => [
        ...m,
        {
          id: String(Date.now() + 2),
          role: 'system',
          text: `Video tayyor boʻldi! (-${cost} tanga)`,
          audioUrl: generatedAudioUrl,
          scriptText,
          videoData: readyVideo,
        },
      ])
      showSystemBanner('🎬 Video tayyor boʻldi!', title)
      onToast?.('🎬 Video tayyor boʻldi!', 'Videoni tomosha qilishingiz, saqlashingiz yoki davomini yaratishingiz mumkin.', 'success')
      setSending(false)
      onVideoCreated()
    } catch {
      await supabase.from('videos').update({ status: 'failed' }).eq('id', inserted.id)
      await supabase.from('users').update({ credits: startCredits }).eq('id', current.id)
      await refreshSettings()
      setMessages((m) => [
        ...m,
        { id: String(Date.now() + 2), role: 'system', text: `Video tayyor boʻlmadi (${cost} tanga hisobingizga qaytarildi). Qayta urinib koʻring.` },
      ])
      showSystemBanner('⚠️ Video tayyor boʻlmadi', `${cost} tanga hisobingizga qaytarildi`)
      onToast?.('Video tayyor boʻlmadi', `${cost} tanga balansingizga qaytarildi.`, 'error')
      setSending(false)
    }
  }
    return (
    <div className="flex flex-col flex-1 min-h-0">
      {messages.length === 0 && !sending ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6">
          <div className="w-20 h-20 rounded-full bg-blue-600 flex items-center justify-center shadow-xl shadow-blue-500/25">
            <span className="text-2xl font-bold text-white tracking-tight">BA</span>
          </div>
          <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
            {IDEAS.map((idea) => (
              <button
                key={idea.label}
                onClick={() => handleIdeaClick(idea.mode)}
                className={`rounded-xl bg-gray-900 border px-3 py-4 text-xs font-medium text-zinc-200 transition-colors flex flex-col items-center gap-2 ${
                  mode === idea.mode ? 'border-blue-500 bg-blue-600/10' : 'border-gray-700 hover:border-blue-500/50'
                }`}
              >
                <span className="text-xl">{idea.icon}</span>
                {idea.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.videoData ? (
                <div className="w-full max-w-[92%] rounded-2xl bg-gray-900 border border-blue-500/40 p-3 shadow-lg space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-400">{m.text}</span>
                    <button
                      onClick={() => setModalVideo(m.videoData!)}
                      className="p-1.5 rounded-lg bg-gray-800 text-zinc-300 hover:text-white"
                      title="Katta ekranda ochish"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div
                    className="rounded-xl overflow-hidden bg-black border border-gray-800"
                    style={{
                      aspectRatio: m.videoData.format === '16:9' ? '16/9' : m.videoData.format === '1:1' ? '1/1' : '9/16',
                      maxHeight: 260,
                    }}
                  >
                    <video
                      src={m.videoData.videoUrl || undefined}
                      controls
                      playsInline
                      preload="metadata"
                      onPlay={() => {
                        const aud = audioRefs.current[m.id]
                        if (aud) {
                          aud.currentTime = 0
                          aud.play().catch(() => {})
                        }
                      }}
                      onPause={() => audioRefs.current[m.id]?.pause()}
                      onEnded={() => audioRefs.current[m.id]?.pause()}
                      className="w-full h-full object-contain bg-black"
                    />
                  </div>
                  {m.audioUrl && (
                    <div className="rounded-xl bg-gray-950 border border-gray-800 p-2 space-y-1">
                      <audio
                        ref={(el) => { audioRefs.current[m.id] = el }}
                        src={m.audioUrl}
                        controls
                        className="h-8 w-full"
                      />
                      {m.scriptText && (
                        <p className="text-[11px] text-zinc-400 italic px-1">🎙️ "{m.scriptText}"</p>
                      )}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      onClick={() => quickDownload(m.videoData!, m.id)}
                      disabled={downloadingId === m.id}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 py-2.5 text-xs font-semibold text-white"
                    >
                      {downloadingId === m.id ? (
                        <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Tayyorlanmoqda...</>
                      ) : (
                        <><Download className="w-3.5 h-3.5" /> Galereyaga saqlash</>
                      )}
                    </button>
                    <button
                      onClick={() => handleContinueVideo(m.videoData!, m.id)}
                      disabled={continuingId === m.id}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 py-2.5 text-xs font-semibold text-white"
                    >
                      {continuingId === m.id ? (
                        <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Kadr olinmoqda...</>
                      ) : (
                        <><ArrowRight className="w-3.5 h-3.5" /> Davomini yaratish</>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-gray-900 text-zinc-200 rounded-bl-sm border border-gray-700'
                  }`}
                >
                  {m.media && (
                    <div className="mb-2">
                      <img src={m.media} alt="Yuklangan rasm" className="max-h-48 rounded-lg object-cover" />
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="w-full max-w-[88%] rounded-2xl bg-gradient-to-br from-gray-900 to-gray-950 border border-blue-500/40 p-4 shadow-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-400 animate-spin" />
                    <span className="text-xs font-semibold text-zinc-100">
                      {progress < 35
                        ? 'Soʻrov tahlil qilinmoqda...'
                        : progress < 75
                        ? 'AI kadrlar chizmoqda...'
                        : 'Video sifati tiniqlashtirilmoqda...'}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-blue-400">{progress}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-gray-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-indigo-500 transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-[11px] text-zinc-500">Tayyor boʻlganda ovozli xabar keladi</p>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}
            <div className="px-3 pb-1">
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {([5, 10] as const).map((sec) => {
            const active = duration === sec
            return (
              <button
                key={sec}
                onClick={() => setDuration(sec)}
                className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/50'
                    : 'bg-gray-900 text-zinc-400 border border-gray-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {sec}s ({sec} tanga)
              </button>
            )
          })}
          {VOICES.map((v) => {
            const Icon = v.icon
            const active = voice === v.id
            return (
              <button
                key={v.id}
                onClick={() => setVoice(v.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                    : 'bg-gray-900 text-zinc-400 border border-gray-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {v.label}
              </button>
            )
          })}
        </div>
      </div>

      {previewUrl && (
        <div className="px-4 pb-1 flex items-center gap-2">
          <div className="relative inline-block">
            <img src={previewUrl} alt="Rasm" className="w-14 h-14 rounded-lg object-cover border border-emerald-500/60" />
            <button
              onClick={() => { setMediaFile(null); setPreviewUrl(null) }}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-700 flex items-center justify-center"
            >
              <span className="text-[10px] text-zinc-200">✕</span>
            </button>
          </div>
          <span className="text-[11px] text-emerald-300">Kadr tayyor — davomini yozing!</span>
        </div>
      )}

      <div className="flex items-end gap-2 px-3 pb-3 pt-1">
        <label className="shrink-0 w-10 h-10 rounded-full bg-gray-900 border border-gray-700 flex items-center justify-center cursor-pointer" title="Rasm yuklash">
          <Plus className="w-5 h-5 text-zinc-300" />
          <input type="file" accept="image/*" className="hidden" onChange={handleMediaChange} />
        </label>

        <div className="flex-1 rounded-2xl bg-gray-900 border border-gray-700 overflow-hidden divide-y divide-gray-800">
          <div className="px-3 py-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">🎬 KADR:</span>
              {mediaFile ? <Film className="w-3.5 h-3.5 text-blue-400" /> : <ImagePlus className="w-3.5 h-3.5 text-zinc-600" />}
            </div>
            <textarea
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={previewUrl ? 'Keyingi sahnada nima boʻlishini yozing...' : 'Videoda nima koʻrinishini yozing...'}
              className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none resize-none leading-relaxed"
            />
          </div>

          {voice !== 'music' && (
            <div className="px-3 py-2 bg-gray-950/60">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                🎙️ DIKTOR OVOZI:
              </span>
              <textarea
                rows={2}
                value={voiceText}
                onChange={(e) => setVoiceText(e.target.value)}
                placeholder="Diktor aytadigan gapni yozing (boʻsh qolsa AI oʻzi yozadi)..."
                className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none resize-none leading-relaxed"
              />
            </div>
          )}
        </div>

        <button
          onClick={() => handleSend()}
          disabled={(!input.trim() && !mediaFile) || sending}
          className="shrink-0 w-10 h-10 rounded-full bg-blue-600 disabled:opacity-40 flex items-center justify-center"
        >
          <Send className="w-4.5 h-4.5 text-white" />
        </button>
      </div>

      {modalVideo && <VideoPreviewModal video={modalVideo} onDone={() => setModalVideo(null)} />}
    </div>
  )
}
