import { useState, useRef, useEffect, ChangeEvent } from 'react'
import { Plus, Send, Mic, Square, Music, Volume2, ImagePlus, Sparkles, Trash2, Film, Download, Maximize2, Loader2 } from 'lucide-react'
import { PreviewVideo, VideoPreviewModal } from './VideoPreviewModal'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { showSystemBanner } from '@/lib/notifySound'

const IDEAS = [
  { icon: '🖼️', label: 'Rasmni jonlantirish', mode: 'img' },
  { icon: '📱', label: 'Reels uchun video', mode: 'reels' },
  { icon: '🗣️', label: 'Gapiruvchi avatar', mode: 'talk' },
  { icon: '🎙️', label: 'Videoni dublyaj qilish', mode: 'dub' },
]

const VOICES = [
  { id: 'ai', label: 'Tabiiy AI ovoz', icon: Volume2 },
  { id: 'record', label: 'Oʻz ovozimni yozish', icon: Mic },
  { id: 'music', label: 'Ovozsiz / Musiqali', icon: Music },
]

async function blobToWav(blob: Blob): Promise<{ blob: Blob; duration: number }> {
  const arrayBuffer = await blob.arrayBuffer()
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new AudioCtx()
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
  const duration = audioBuffer.duration
  const sampleRate = audioBuffer.sampleRate
  const channelData = audioBuffer.getChannelData(0)
  const buffer = new ArrayBuffer(44 + channelData.length * 2)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + channelData.length * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, channelData.length * 2, true)

  let offset = 44
  for (let i = 0; i < channelData.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, channelData[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  await ctx.close()
  return { blob: new Blob([buffer], { type: 'audio/wav' }), duration }
}

interface VideoGeneratorProps {
  format: string
  quality: string
  sessionKey: number
  onVideoCreated: () => void
  onToast?: (title: string, text: string, type?: 'success' | 'error') => void
}

interface ChatItem {
  id: string
  role: 'user' | 'system'
  text: string
  media?: string | null
  mediaKind?: 'image' | 'video' | null
  audio?: string | null
  videoData?: PreviewVideo | null
}

export function VideoGenerator({ format, quality, sessionKey, onVideoCreated, onToast }: VideoGeneratorProps) {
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
  const [voice, setVoice] = useState('ai')
  const [cloneVoice, setCloneVoice] = useState(false)
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaType, setMediaType] = useState<'image' | 'video' | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [modalVideo, setModalVideo] = useState<PreviewVideo | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const [recording, setRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [audioDuration, setAudioDuration] = useState<number>(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  useEffect(() => {
    if (sessionKey > 0) {
      setMessages([])
      try { sessionStorage.removeItem(sessionArchiveKey) } catch { /* ignore */ }
    }
  }, [sessionKey, sessionArchiveKey])

  useEffect(() => {
    try {
      const clean = messages.map((m) => ({
        ...m,
        media: m.media && m.media.startsWith('blob:') ? null : m.media,
        audio: m.audio && m.audio.startsWith('blob:') ? null : m.audio,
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

  function handleIdeaClick(mode: string) {
    if (mode === 'reels') {
      setInput('Tungi shaharda yomgʻir ostida yurib ketayotgan zamonaviy mashina, kinematografik kadr')
      return
    }
    const guides: Record<string, string> = {
      img: '🖼️ Rasmni jonlantirish uchun pastki chapdagi "+" tugmasini bosib rasm yuklang va qanday harakat qilishini yozing (5 tanga).',
      talk: '🗣️ Gapiruvchi avatar uchun pastki chapdagi "+" tugmasidan rasm yuklang va "Oʻz ovozimni yozish" tugmasini bosib gapiring (5 tanga).',
      dub: '🎙️ Videoni dublyaj qilish uchun pastki chapdagi "+" tugmasidan tayyor video yuklang va "Oʻz ovozimni yozish" tugmasini bosib ovozingizni yozing (5 tanga).',
    }
    setMessages((m) => [...m, { id: String(Date.now()), role: 'system', text: guides[mode] || '' }])
  }
    async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : ''
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = async () => {
        const realType = recorder.mimeType || mimeType || 'audio/webm'
        const rawBlob = new Blob(chunksRef.current, { type: realType })
        stream.getTracks().forEach((t) => t.stop())
        try {
          const { blob: wavBlob, duration } = await blobToWav(rawBlob)
          setAudioBlob(wavBlob)
          setAudioDuration(duration)
          setAudioUrl(URL.createObjectURL(wavBlob))
        } catch {
          setAudioBlob(rawBlob)
          setAudioDuration(0)
          setAudioUrl(URL.createObjectURL(rawBlob))
        }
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

  function handleToggleClone() {
    if (!cloneVoice && audioDuration < 10) {
      const sec = Math.round(audioDuration)
      onToast?.('Ovoz juda qisqa', `Klonlash uchun kamida 10 soniya gapiring! (Hozir: ${sec} soniya)`, 'error')
      setMessages((m) => [
        ...m,
        {
          id: String(Date.now()),
          role: 'system',
          text: `⚠️ Ovozni klonlash uchun kamida 10 soniya gapiring! Siz ${sec} soniya yozdingiz. Oʻchirib qaytadan kamida 10 soniya gapiring.`,
        },
      ])
      return
    }
    setCloneVoice((c) => !c)
  }

  function handleMediaChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setMediaFile(file)
    setMediaType(file.type.startsWith('video/') ? 'video' : 'image')
    setPreviewUrl(URL.createObjectURL(file))
  }
    async function handleSend(text?: string) {
    const content = (text ?? input).trim() || (mediaFile && audioBlob ? 'Rasm/videoni gapirtirish' : '')
    if (!content || sending || !user?.email) return

    if (cloneVoice && audioBlob && audioDuration < 10) {
      const sec = Math.round(audioDuration)
      onToast?.('Ovoz juda qisqa', `Klonlash uchun kamida 10 soniya gapiring! (Hozir: ${sec} soniya)`, 'error')
      return
    }

    if (settings?.is_blocked) {
      setMessages((m) => [...m, { id: String(Date.now()), role: 'system', text: 'Sizning akkauntingiz bloklangan.' }])
      return
    }

    const currentPreview = previewUrl
    const currentKind = mediaType
    const currentFile = mediaFile
    const currentAudioBlob = audioBlob
    const currentAudioUrl = audioUrl
    const currentDuration = audioDuration
    const currentClone = cloneVoice
    const userMsgId = String(Date.now())

    setMessages((m) => [
      ...m,
      { id: userMsgId, role: 'user', text: content, media: currentPreview, mediaKind: currentKind, audio: currentAudioUrl },
    ])
    setInput('')
    setMediaFile(null)
    setMediaType(null)
    setPreviewUrl(null)
    setAudioBlob(null)
    setAudioUrl(null)
    setAudioDuration(0)
    setCloneVoice(false)
    setSending(true)

    const { data: current } = await supabase
      .from('users')
      .select('id, credits')
      .eq('email', user.email)
      .maybeSingle()

    const startCredits = Number(current?.credits ?? 0)
    if (!current || startCredits < 5) {
      setMessages((m) => [...m, { id: String(Date.now() + 1), role: 'system', text: 'Tanga yetarli emas (1 video = 5 tanga).' }])
      showSystemBanner('BEK AI', 'Tanga yetarli emas (1 video = 5 tanga)')
      onToast?.('Balans yetarli emas', '1 ta video yaratish uchun 5 tanga kerak.', 'error')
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
      .update({ credits: startCredits - 5 })
      .eq('id', current.id)

    if (decErr) {
      await supabase.from('videos').delete().eq('id', inserted.id)
      setMessages((m) => [...m, { id: String(Date.now() + 1), role: 'system', text: 'Tangani ayirishda xatolik.' }])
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
        const publicUrl = pub?.publicUrl ?? null
        if (publicUrl) {
          setMessages((prev) => prev.map((item) => (item.id === userMsgId ? { ...item, media: publicUrl } : item)))
        }
        if (currentKind === 'video') {
          sourceVideoUrl = publicUrl
        } else {
          imageUrl = publicUrl
          await supabase.from('videos').update({ image_url: imageUrl }).eq('id', inserted.id)
        }
      }
    }

    let voiceUrl: string | null = null
    if (currentAudioBlob) {
      const audExt = currentAudioBlob.type.includes('wav') ? 'wav' : currentAudioBlob.type.includes('mp4') ? 'mp4' : 'webm'
      const path = `${user.id}/${inserted.id}-${Date.now()}.${audExt}`
      const { error: audErr } = await supabase.storage
        .from('receipts')
        .upload(path, currentAudioBlob, { contentType: currentAudioBlob.type || 'audio/wav', upsert: true })
      if (!audErr) {
        const { data: pub } = supabase.storage.from('receipts').getPublicUrl(path)
        voiceUrl = pub?.publicUrl ?? null
        if (voiceUrl) {
          setMessages((prev) => prev.map((item) => (item.id === userMsgId ? { ...item, audio: voiceUrl } : item)))
        }
      }
    }

    try {
      const { data: startData, error: startErr } = await supabase.functions.invoke('generate-video', {
        body: {
          action: 'start',
          videoId: inserted.id,
          prompt: content,
          imageUrl,
          sourceVideoUrl,
          voiceUrl,
          voice,
          format,
          quality,
          cloneVoice: currentClone,
          audioDuration: currentDuration,
        },
      })

      if (startErr || !startData?.statusUrl) {
        throw new Error(startData?.error || 'Navbatga qoʻyishda xatolik')
      }

      let statusUrl = startData.statusUrl
      let responseUrl = startData.responseUrl
      let jobType = startData.jobType
      let nextPayload = startData.nextPayload
      let finalVideoUrl: string | null = null

      for (let i = 0; i < 75; i++) {
        await new Promise((r) => setTimeout(r, 4000))
        const { data: chk, error: chkErr } = await supabase.functions.invoke('generate-video', {
          body: { action: 'check', statusUrl, responseUrl, jobType, nextPayload },
        })
        if (chkErr) continue
        if (chk?.status === 'FAILED') {
          throw new Error(chk.error || 'Model xatolik berdi')
        }
        if (chk?.status === 'QUEUED' && chk.statusUrl) {
          statusUrl = chk.statusUrl
          responseUrl = chk.responseUrl
          jobType = chk.jobType
          nextPayload = null
          continue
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
        { id: String(Date.now() + 2), role: 'system', text: 'Video tayyor boʻldi! (-5 tanga)', videoData: readyVideo },
      ])
      showSystemBanner('🎬 Video tayyor boʻldi!', title)
      onToast?.('🎬 Video tayyor boʻldi!', 'Videoni tomosha qilishingiz va galereyaga yuklashingiz mumkin.', 'success')
      setSending(false)
      onVideoCreated()
    } catch {
      await supabase.from('videos').update({ status: 'failed' }).eq('id', inserted.id)
      await supabase.from('users').update({ credits: startCredits }).eq('id', current.id)
      await refreshSettings()
      setMessages((m) => [
        ...m,
        { id: String(Date.now() + 2), role: 'system', text: 'Video tayyor boʻlmadi (5 tanga hisobingizga qaytarildi). Qayta urinib koʻring.' },
      ])
      showSystemBanner('⚠️ Video tayyor boʻlmadi', '5 tanga hisobingizga qaytarildi')
      onToast?.('Video tayyor boʻlmadi', '5 tanga balansingizga qaytarildi.', 'error')
      setSending(false)
    }
  }

    async function handleAudioFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      onToast?.('Ovoz tayyorlanmoqda...', 'Fayldan ovoz ajratib olinmoqda, biroz kuting.', 'success')
      const { blob: wavBlob, duration } = await blobToWav(file)
      setAudioBlob(wavBlob)
      setAudioDuration(duration)
      setAudioUrl(URL.createObjectURL(wavBlob))
      setVoice('record')
      if (duration >= 10) {
        onToast?.('Ovoz yuklandi!', `Davomiyligi: ${Math.round(duration)} soniya. Klonlashni yoqishingiz mumkin.`, 'success')
      } else {
        onToast?.('Ovoz yuklandi', `Davomiyligi: ${Math.round(duration)} soniya (Klonlash uchun kamida 10 soniya kerak).`, 'error')
      }
    } catch {
      onToast?.('Xatolik', 'Bu fayldan ovoz ajratib boʻlmadi. Boshqa audio yoki video tanlang.', 'error')
    }
  }

  async function quickDownload(v: PreviewVideo, msgId: string) {
    if (!v.videoUrl || downloadingId) return
    setDownloadingId(msgId)
    const fileName = `${(v.title || 'bek-ai-video').replace(/[^a-zA-Z0-9\u0400-\u04FF_-]/g, '_')}.mp4`
    try {
      const res = await fetch(v.videoUrl)
      const blob = await res.blob()
      const file = new File([blob], fileName, { type: 'video/mp4' })
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: v.title || 'BEK AI Video' })
        setDownloadingId(null)
        return
      }
    } catch {
      /* fallback */
    }

    try {
      const a = document.createElement('a')
      a.href = v.videoUrl
      a.download = fileName
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      onToast?.('Yuklash boshlandi', 'Video telefoningizning Yuklamalar (Downloads) papkasiga saqlanmoqda.', 'success')
    } catch {
      window.open(v.videoUrl, '_blank')
    }
    setDownloadingId(null)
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
                className="rounded-xl bg-gray-900 border border-gray-700 hover:border-blue-500/50 px-3 py-4 text-xs font-medium text-zinc-200 transition-colors flex flex-col items-center gap-2"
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
                      maxHeight: 340,
                    }}
                  >
                    <video
                      src={m.videoData.videoUrl || undefined}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain bg-black"
                    />
                  </div>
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
                      onClick={() => setModalVideo(m.videoData!)}
                      className="rounded-xl bg-gray-800 hover:bg-gray-700 px-3.5 py-2.5 text-xs font-medium text-zinc-200"
                    >
                      Toʻliq ekran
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
                      {m.mediaKind === 'video' ? (
                        <video src={m.media} className="max-h-48 rounded-lg object-cover" controls />
                      ) : (
                        <img src={m.media} alt="Yuklangan namuna" className="max-h-48 rounded-lg object-cover" />
                      )}
                    </div>
                  )}
                  {m.audio && (
                    <div className="mb-2">
                      <audio src={m.audio} controls className="h-8 w-52 max-w-full" />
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
            {audioUrl && (
        <div className="px-3 pb-2 space-y-1.5">
          <div className="flex items-center gap-2">
            <audio src={audioUrl} controls className="h-8 flex-1" />
            <button
              onClick={() => { setAudioBlob(null); setAudioUrl(null); setAudioDuration(0); setCloneVoice(false) }}
              className="p-2 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25"
              title="Ovozni oʻchirish"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleToggleClone}
            className={`w-full flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium border transition-colors ${
              cloneVoice
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                : 'bg-gray-900 text-zinc-400 border-gray-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {cloneVoice
              ? `✓ Namuna ovoz (${Math.round(audioDuration)}s) bilan yozilgan matnni oʻqitish (Yoqilgan)`
              : `✨ Ovozni klonlab matnni oʻqitish (${Math.round(audioDuration)}s)`}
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
          <label className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap bg-gray-900 text-emerald-300 border border-emerald-500/40 cursor-pointer">
            <Music className="w-3.5 h-3.5" />
            Fayldan ovoz olish
            <input type="file" accept="audio/*,video/*" className="hidden" onChange={handleAudioFileChange} />
          </label>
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
          disabled={(!input.trim() && !(mediaFile && audioBlob)) || sending}
          className="shrink-0 w-10 h-10 rounded-full bg-blue-600 disabled:opacity-40 flex items-center justify-center"
        >
          <Send className="w-4.5 h-4.5 text-white" />
        </button>
      </div>

      {modalVideo && <VideoPreviewModal video={modalVideo} onDone={() => setModalVideo(null)} />}
    </div>
  )
}
