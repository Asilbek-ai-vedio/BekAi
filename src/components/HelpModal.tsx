import { useState } from 'react'
import { X, HelpCircle, ChevronDown, MessageCircle, Sparkles, Clapperboard, Coins, Volume2, ShieldCheck, ArrowRight } from 'lucide-react'

interface HelpModalProps {
  open: boolean
  onClose: () => void
  onOpenChat: () => void
}

const FAQ_ITEMS = [
  {
    icon: Sparkles,
    q: 'BEK AI qanday ishlaydi?',
    a: 'BEK AI — oʻzbek tilida ishlaydigan zamonaviy sunʼiy intellekt video studiyasi. Siz yozgan sahna tasviri va matn asosida 3D multfilm (Gapiruvchi mevalar), kino uslubidagi AI hikoyalar, Reels videolar yaratadi hamda yuklagan rasmlaringizni jonlantirib beradi.',
  },
  {
    icon: Clapperboard,
    q: '4 ta asosiy rejim qanday ishlaydi?',
    a: '🍎 Gapiruvchi mevalar — 3D Pixar/Disney multfilm uslubida kulgili gapiruvchi meva va sabzavotlar videosi yaratadi.\n📖 AI hikoyalar — haqiqiy kino (4K) uslubida taʼsirli hikoya va voqealar yaratadi.\n🖼️ Rasmni jonlantirish — chap tarafdagi "+" tugmasidan yuklangan rasmni harakatga keltiradi.\n📱 Reels uchun video — Instagram va YouTube Shorts uchun trend kadrlar tayyorlaydi.',
  },
  {
    icon: Volume2,
    q: 'KADR va DIKTOR OVOZI qanday toʻldiriladi?',
    a: '1) Yuqoridagi "🎬 KADR:" katagiga videoda nima koʻrinishini yozing (masalan: "Oshxonada stol ustida olma va banan gaplashib oʻtiribdi").\n2) Pastdagi "🎙️ DIKTOR OVOZI:" katagiga diktor oʻzbek tilida aytishi kerak boʻlgan gapni yozing (agar boʻsh qoldirsangiz, AI oʻzi mos gap yozib oʻqiydi).\n3) Pastki paneldan "Erkak AI ovoz", "Ayol AI ovoz" yoki "Ovozsiz / Musiqali" rejimini tanlang.',
  },
  {
    icon: ArrowRight,
    q: '1 daqiqalik uzun video (Davomini yaratish) qanday qilinadi?',
    a: '1) Birinchi 5s yoki 10s videoni yarating.\n2) Tayyor video ostidagi yashil "➡️ Davomini yaratish" tugmasini bosing — ilova videoning oxirgi kadrini avtomatik rasm qilib biriktiradi.\n3) Keyingi sahnada nima boʻlishini yozing va yuboring — shunda qahramonlar va fon oʻzgarmasdan video davom etadi.\n4) Xuddi shu tarzda yon menyudagi eski videolaringizni ochib ham davomini yasashingiz mumkin.',
  },
  {
    icon: Coins,
    q: 'Tangalar va davomiylik narxlari qanday?',
    a: '🎁 Yangi roʻyxatdan oʻtganingizda 10 tanga bepul bonus beriladi.\n⏱️ 5 soniyalik video (5s) = 5 tanga.\n⏱️ 10 soniyalik video (10s) = 10 tanga.\n🔄 Agar texnik sabab bilan video tayyor boʻlmasa, tangalaringiz avtomatik ravishda balansga qaytariladi.',
  },
  {
    icon: ShieldCheck,
    q: 'Tanga sotib olish tariflari qanday?',
    a: '"+ Tanga olish" boʻlimidan oʻzingizga mos tarifni tanlang:\n• Boshlangʻich: 15 000 soʻm = 35 tanga\n• Standart: 35 000 soʻm = 90 tanga\n• Pro: 75 000 soʻm = 210 tanga\nUzcard/Humo kartaga toʻlov qilib chekni yuklang — admin tasdiqlagach tangalar qoʻshiladi va AI Maslahatchi tekin ochiladi.',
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
          <h2 className="text-base font-semibold text-zinc-50">Qoʻllanma</h2>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg bg-gray-800 text-zinc-300 hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-blue-600/20 to-purple-600/20 border border-blue-500/30 p-4 mb-2">
          <h3 className="text-sm font-semibold text-white">BEK AI toʻliq qoʻllanmasi</h3>
          <p className="text-xs text-zinc-300 mt-1">
            Quyidagi boʻlimlar ustiga bosib, video yaratish va davom ettirish tartibi bilan tanishing.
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
          Chat orqali yozish
        </button>
      </div>
    </div>
  )
}
