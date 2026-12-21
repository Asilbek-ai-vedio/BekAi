import { useState } from 'react'
import { X, HelpCircle, ChevronDown, MessageCircle, Sparkles, Clapperboard, Coins, Mic, ShieldCheck } from 'lucide-react'

interface HelpModalProps {
  open: boolean
  onClose: () => void
  onOpenChat: () => void
}

const FAQ_ITEMS = [
  {
    icon: Sparkles,
    q: 'BEK AI qanday ishlaydi?',
    a: 'BEK AI eng zamonaviy sunʼiy intellekt modellaridan foydalanadi. Siz yozgan oʻzbekcha matn, yuklagan rasm yoki ovozingizni avtomatik qayta ishlab, yuqori sifatli HD video va professional maslahatlar tayyorlab beradi.',
  },
  {
    icon: Clapperboard,
    q: 'Matn yoki rasmdan video qanday yasaladi?',
    a: '1) Asosiy ekranda "Video yaratish" boʻlimini tanlang.\n2) Qanday video xohlayotganingizni oʻzbek tilida batafsil yozing (masalan: "Togʻda quyosh botishi, kinodek").\n3) Agar rasmingizni jonlantirmoqchi boʻlsangiz, chap tarafdagi "+" tugmasidan rasm yuklang.\n4) Yuborish (➤) tugmasini bosing — 1–2 daqiqada tayyor video chiqadi.',
  },
  {
    icon: Mic,
    q: 'Videoni oʻz ovozim bilan qanday dublyaj qilaman?',
    a: '1) "+" tugmasini bosib telefoningizdan tayyor videoni yuklang.\n2) Pastdagi "Oʻz ovozimni yozish" tugmasini bosing va gapiring, tugatgach yana bosib toʻxtating.\n3) Yuborish tugmasini bosing — AI ovozingizni videoga moslashtirib dublyaj qiladi.',
  },
  {
    icon: Coins,
    q: 'Tangalar nima va qanday ishlatiladi?',
    a: 'Tanga — ilova ichidagi ichki valyuta. 1 ta AI video yaratish narxi 5 tanga. Yangi roʻyxatdan oʻtganingizda hisobingizga boshlangʻich tangalar beriladi. Tangalar tugaganda "+ Tanga olish" boʻlimidan yangi tarif sotib olishingiz mumkin.',
  },
  {
    icon: Sparkles,
    q: 'AI Maslahatchi qanday ishlaydi va narxi qancha?',
    a: 'AI Maslahatchi sizga Reels ssenariylari, trend gʻoyalar va har qanday savollarga oʻzbek tilida javob beradi. Yangi foydalanuvchilar uchun 10 ta savol mutlaqo BEPUL. Istalgan tarifni sotib olgan foydalanuvchilarga esa AI Maslahatchi cheksiz va tekin sovgʻa sifatida ishlaydi!',
  },
  {
    icon: ShieldCheck,
    q: 'Toʻlov qanday amalga oshiriladi va tanga qachon tushadi?',
    a: '"+ Tanga olish" boʻlimidan oʻzingizga mos tarifni tanlang, koʻrsatilgan Uzcard/Humo kartaga toʻlov qiling va toʻlov cheki rasmini yuklab yuboring. Admin tekshirib tasdiqlashi bilan (odatda 5–15 daqiqada) tangalar hisobingizga avtomatik qoʻshiladi.',
  },
]

export function HelpModal({ open, onClose, onOpenChat }: HelpModalProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-gray-950 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-gray-800 bg-gray-900">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-blue-400" />
          <h2 className="text-base font-semibold text-zinc-50">Yordam va Qoʻllanma</h2>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg bg-gray-800 text-zinc-300 hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-blue-600/20 to-purple-600/20 border border-blue-500/30 p-4 mb-2">
          <h3 className="text-sm font-semibold text-white">BEK AI toʻliq qoʻllanmasi</h3>
          <p className="text-xs text-zinc-300 mt-1">
            Quyidagi savollar ustiga bosib, ilovaning barcha imkoniyatlari haqida batafsil maʼlumot oling.
          </p>
        </div>

        {FAQ_ITEMS.map((item, idx) => {
          const Icon = item.icon
          const isOpen = openIdx === idx
          return (
            <div key={idx} className="rounded-xl bg-gray-900 border border-gray-800 overflow-hidden">
              <button
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-3 p-4 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4.5 h-4.5 text-blue-400 shrink-0" />
                  <span className="text-sm font-medium text-zinc-100">{item.q}</span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && (
                <div className="px-4 pb-4 pt-1 text-xs text-zinc-300 leading-relaxed whitespace-pre-line border-t border-gray-800/70">
                  {item.a}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="p-4 border-t border-gray-800 bg-gray-900">
        <p className="text-[11px] text-zinc-400 text-center mb-2.5">
          Savolingizga javob topmadingizmi? Toʻgʻridan-toʻgʻri adminga yozing:
        </p>
        <button
          onClick={() => {
            onClose()
            onOpenChat()
          }}
          className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold py-3.5 rounded-xl shadow-lg shadow-blue-600/25 transition"
        >
          <MessageCircle className="w-4.5 h-4.5" />
          Admin bilan jonli chat
        </button>
      </div>
    </div>
  )
}
