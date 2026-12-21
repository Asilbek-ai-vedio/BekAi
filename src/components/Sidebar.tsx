import { CreditCard, Settings, LogOut, Plus, HelpCircle, MessageCircle } from 'lucide-react'
import { useAuth } from '@/lib/auth'

interface SidebarProps {
  open: boolean
  onClose: () => void
  onNewVideo: () => void
  onShowPricing: () => void
  onShowSettings: () => void
  onShowHelp: () => void
  onShowChat: () => void
  history: { id: string; title: string }[]
  onOpenVideo: (id: string) => void
}

export function Sidebar({
  open,
  onClose,
  onNewVideo,
  onShowPricing,
  onShowSettings,
  onShowHelp,
  onShowChat,
  history,
  onOpenVideo,
}: SidebarProps) {
  const { user, signOut } = useAuth()
  const name = user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'Foydalanuvchi'
  const email = user?.email ?? ''
  const avatar = user?.user_metadata?.avatar_url as string | undefined

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] bg-gray-900 border-r border-gray-800 flex flex-col transition-transform duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-3">
          <button
            onClick={() => {
              onNewVideo()
              onClose()
            }}
            className="w-full flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-3 text-sm font-medium text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            Yangi video yaratish
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2">
          <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Yaratilgan videolar
          </p>
          {history.length === 0 ? (
            <p className="px-2 text-xs text-zinc-600">Hozircha video yoʻq</p>
          ) : (
            <ul className="space-y-1">
              {history.map((v) => (
                <li key={v.id}>
                  <button
                    onClick={() => {
                      onOpenVideo(v.id)
                      onClose()
                    }}
                    className="w-full text-left rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-gray-800 hover:text-zinc-100 transition-colors truncate"
                  >
                    {v.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-zinc-800 p-3 space-y-1">
          <button
            onClick={() => {
              onShowPricing()
              onClose()
            }}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-gray-800 hover:text-zinc-100 transition-colors"
          >
            <CreditCard className="w-4.5 h-4.5 text-blue-400" />
            + Tanga olish
          </button>
          <button
            onClick={() => {
              onShowHelp()
              onClose()
            }}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-gray-800 hover:text-zinc-100 transition-colors"
          >
            <HelpCircle className="w-4.5 h-4.5 text-emerald-400" />
            Yordam va Qoʻllanma
          </button>
          <button
            onClick={() => {
              onShowChat()
              onClose()
            }}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-gray-800 hover:text-zinc-100 transition-colors"
          >
            <MessageCircle className="w-4.5 h-4.5 text-sky-400" />
            Admin bilan chat
          </button>
          <button
            onClick={() => {
              onShowSettings()
              onClose()
            }}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-gray-800 hover:text-zinc-100 transition-colors"
          >
            <Settings className="w-4.5 h-4.5 text-zinc-400" />
            Sozlamalar
          </button>
          <button
            onClick={() => signOut()}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-gray-800 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-4.5 h-4.5 text-zinc-400" />
            Chiqish
          </button>

          <div className="flex items-center gap-3 rounded-xl bg-gray-800/60 px-3 py-3 mt-2 border border-gray-700/50">
            {avatar ? (
              <img src={avatar} alt={name} className="w-9 h-9 rounded-full object-cover" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-100 truncate">{name}</p>
              <p className="text-[11px] text-zinc-500 truncate">{email}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
