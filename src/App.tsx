import { useCallback, useEffect, useRef, useState } from 'react'
import { Menu, Plus, Clapperboard, MessageSquare, BellRing } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { supabase, VideoRow, NotificationRow, AppSettingsRow } from '@/lib/supabase'
import { showSystemBanner } from '@/lib/notifySound'
import AuthScreen from '@/components/AuthScreen'
import { Sidebar } from '@/components/Sidebar'
import { VideoGenerator } from '@/components/VideoGenerator'
import { AIChat } from '@/components/AIChat'
import {
  NotificationsBell,
  NotificationsFullPage,
  fetchNotifications,
} from '@/components/NotificationsBell'
import { PricingModal } from '@/components/PricingModal'
import { SettingsModal } from '@/components/SettingsModal'
import { HelpModal } from '@/components/HelpModal'
import { SupportChatModal } from '@/components/SupportChatModal'
import { VideoPreviewModal, PreviewVideo } from '@/components/VideoPreviewModal'

export default function App() {
  const { session, settings, loading, user, refreshSettings } = useAuth()
  const [tab, setTab] = useState<'video' | 'chat'>('video')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showPricing, setShowPricing] = useState(() => {
    try { return sessionStorage.getItem('bek-pricing-open') === '1' } catch { return false }
  })
  const [showSettings, setShowSettings] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showSupportChat, setShowSupportChat] = useState(false)
  const [showNotif, setShowNotif] = useState(false)
  const [history, setHistory] = useState<VideoRow[]>([])
  const [notifications, setNotifications] = useState<NotificationRow[]>([])
  const [appSettings, setAppSettings] = useState<AppSettingsRow | null>(null)
  const [chatKey, setChatKey] = useState(0)
  const [archiveVideo, setArchiveVideo] = useState<(VideoRow & { video_url?: string | null }) | null>(null)
  const [preview, setPreview] = useState<PreviewVideo | null>(null)
  const [banner, setBanner] = useState<{ title: string; text: string; type: 'success' | 'error' } | null>(null)
  const lastBackPressRef = useRef<number>(0)

  const triggerBanner = useCallback((title: string, text: string, type: 'success' | 'error' = 'success') => {
    setBanner({ title, text, type })
    setTimeout(() => setBanner(null), 4500)
  }, [])

  const openPricing = () => {
    setShowPricing(true)
    try { sessionStorage.setItem('bek-pricing-open', '1') } catch { /* ignore */ }
  }

  const closePricing = useCallback(() => {
    setShowPricing(false)
    try { sessionStorage.removeItem('bek-pricing-open') } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    window.history.pushState({ bekAiGuard: true }, '')

    const onPopState = () => {
      if (preview) {
        setPreview(null)
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }
      if (showPricing) {
        closePricing()
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }
      if (showSettings) {
        setShowSettings(false)
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }
      if (showHelp) {
        setShowHelp(false)
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }
      if (showSupportChat) {
        setShowSupportChat(false)
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }
      if (showNotif) {
        setShowNotif(false)
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }
      if (sidebarOpen) {
        setSidebarOpen(false)
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }
      if (tab === 'chat') {
        setTab('video')
        window.history.pushState({ bekAiGuard: true }, '')
        return
      }

      const now = Date.now()
      if (now - lastBackPressRef.current < 2000) {
        window.history.back()
      } else {
        lastBackPressRef.current = now
        window.history.pushState({ bekAiGuard: true }, '')
        triggerBanner('BEK AI', 'Ilovadan chiqish uchun yana bir marta orqaga bosing', 'success')
      }
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [preview, showPricing, closePricing, showSettings, showHelp, showSupportChat, showNotif, sidebarOpen, tab, triggerBanner])

  const loadHistory = useCallback(async () => {
    if (!user) return
    const { data } = await supabase
      .from('videos')
      .select('id, title, prompt, image_url, voice, format, quality, video_url, status, created_at')
      .order('created_at', { ascending: false })
      .limit(30)
    if (data) setHistory(data as VideoRow[])
  }, [user])

  const loadNotifications = useCallback(async () => {
    if (!user) return
    setNotifications(await fetchNotifications(user.email))
  }, [user])

  const loadCardSettings = useCallback(async () => {
    const { data } = await supabase
      .from('settings')
      .select('id, card_number, card_holder, support_username')
      .eq('id', 1)
      .maybeSingle()
    if (data) setAppSettings(data as AppSettingsRow)
  }, [])
    useEffect(() => {
    if (!user) return
    loadHistory()
    loadNotifications()
    loadCardSettings()
    refreshSettings()

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshSettings()
        loadNotifications()
        loadCardSettings()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)

    const channel = supabase
      .channel('bek-ai-live-updates')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
        const row = payload.new as NotificationRow
        loadNotifications()
        if (row && (row.is_all || row.user_email === user.email)) {
          showSystemBanner(row.title || 'Yangi xabar', row.message || '')
          triggerBanner(row.title || 'Yangi xabar', row.message || '', 'success')
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, () => {
        loadCardSettings()
      })
      .subscribe()

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      supabase.removeChannel(channel)
    }
  }, [user, loadHistory, loadNotifications, loadCardSettings, refreshSettings, triggerBanner])

  if (loading) {
    return (
      <div className="app-shell flex items-center justify-center">
        <Clapperboard className="w-10 h-10 text-blue-500 animate-pulse" />
      </div>
    )
  }

  if (!session) return <AuthScreen />
  return (
    <div className="app-shell flex flex-col relative">
      {banner && (
        <div
          onClick={() => setBanner(null)}
          className={`fixed top-3 left-3 right-3 z-50 rounded-2xl border p-3.5 shadow-2xl backdrop-blur flex items-start gap-3 cursor-pointer ${
            banner.type === 'error'
              ? 'bg-red-950/95 border-red-500/50 text-red-100'
              : 'bg-gray-900/95 border-blue-500/50 text-white'
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-blue-600/25 flex items-center justify-center shrink-0 mt-0.5">
            <BellRing className="w-4 h-4 text-blue-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate">{banner.title}</p>
            <p className="text-[11px] text-zinc-300 line-clamp-2 mt-0.5">{banner.text}</p>
          </div>
        </div>
      )}

      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-gray-900/80 backdrop-blur">
        <button
          onClick={() => setSidebarOpen(true)}
          className="w-9 h-9 rounded-lg hover:bg-gray-800 flex items-center justify-center transition-colors"
          aria-label="Menyu"
        >
          <Menu className="w-5.5 h-5.5 text-zinc-200" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
            <span className="text-xs font-bold text-white tracking-tight">BA</span>
          </div>
          <div>
            <h1 className="text-base font-semibold text-zinc-50 leading-tight">BEK AI</h1>
            <button
              onClick={() => setShowSettings(true)}
              className="text-[11px] text-blue-400 hover:text-blue-300"
            >
              Video Pro
            </button>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={openPricing}
            className="flex items-center gap-1 rounded-full bg-gray-800 border border-gray-700 px-2.5 py-1.5"
          >
            <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-semibold text-zinc-100">{settings?.credits ?? 0}</span>
          </button>
          <NotificationsBell open={showNotif} onOpenChange={setShowNotif} items={notifications} />
          <button
            onClick={() => {
              setArchiveVideo(null)
              setChatKey((k) => k + 1)
            }}
            className="w-9 h-9 rounded-full bg-blue-600 hover:bg-blue-500 flex items-center justify-center transition-colors"
            aria-label="Yangi chat"
          >
            <Plus className="w-5 h-5 text-white" />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-1.5 px-3 py-2 bg-gray-950 border-b border-gray-800/80">
        <button
          onClick={() => setTab('video')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
            tab === 'video' ? 'bg-blue-600 text-white' : 'bg-gray-900 text-zinc-400'
          }`}
        >
          <Clapperboard className="w-3.5 h-3.5" /> Video yaratish
        </button>
        <button
          onClick={() => setTab('chat')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
            tab === 'chat' ? 'bg-blue-600 text-white' : 'bg-gray-900 text-zinc-400'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" /> AI Maslahatchi
        </button>
      </div>

      {tab === 'video' ? (
        <VideoGenerator
          sessionKey={chatKey}
          format={settings?.video_format ?? '9:16'}
          quality={settings?.video_quality ?? '1080p'}
          archiveVideo={archiveVideo}
          onVideoCreated={loadHistory}
          onToast={triggerBanner}
        />
      ) : (
        <AIChat key={chatKey} onOpenPricing={openPricing} />
      )}

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewVideo={() => {
          setArchiveVideo(null)
          setChatKey((k) => k + 1)
        }}
        onShowPricing={openPricing}
        onShowSettings={() => setShowSettings(true)}
        onShowHelp={() => setShowHelp(true)}
        onShowChat={() => setShowSupportChat(true)}
        history={history.map((v) => ({ id: v.id, title: v.title || v.prompt }))}
        onOpenVideo={(id) => {
          const found = history.find((v) => v.id === id)
          if (found) {
            setTab('video')
            setArchiveVideo({ ...(found as VideoRow & { video_url?: string | null }) })
          }
        }}
      />
      <PricingModal open={showPricing} onClose={closePricing} appSettings={appSettings} />
      <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />
      <HelpModal
        open={showHelp}
        onClose={() => setShowHelp(false)}
        onOpenChat={() => setShowSupportChat(true)}
      />
      <SupportChatModal open={showSupportChat} onClose={() => setShowSupportChat(false)} />
      <NotificationsFullPage open={showNotif} onClose={() => setShowNotif(false)} items={notifications} />
      {preview && <VideoPreviewModal video={preview} onDone={() => setPreview(null)} />}
    </div>
  )
}
