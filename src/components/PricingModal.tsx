import { useState, useEffect, ChangeEvent } from 'react'
import { X, Check, CreditCard, Send, ExternalLink, Copy } from 'lucide-react'
import { supabase, AppSettingsRow } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'

interface PricingModalProps {
  open: boolean
  onClose: () => void
  appSettings: AppSettingsRow | null
}

const PLANS = [
  { name: 'Boshlangʻich', price: '15 000', amount: 15000, credits: 50, note: 'Yangi boshlovchilar uchun' },
  { name: 'Standart', price: '35 000', amount: 35000, credits: 150, note: 'Eng ommabop tarif', popular: true },
  { name: 'Pro', price: '75 000', amount: 75000, credits: 500, note: 'Professional foydalanuvchilar uchun' },
]

export function PricingModal({ open, onClose, appSettings }: PricingModalProps) {
  const { user, refreshSettings } = useAuth()
  const [selected, setSelected] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [liveSettings, setLiveSettings] = useState<AppSettingsRow | null>(appSettings)

  useEffect(() => {
    if (!open) return
    setDone(false)
    setError(null)
    setReceipt(null)
    supabase
      .from('settings')
      .select('id, card_number, card_holder, support_username')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setLiveSettings(data as AppSettingsRow)
      })
  }, [open])

  if (!open) return null

  const activeSettings = liveSettings ?? appSettings
  const telegram = activeSettings?.support_username?.replace('@', '') ?? ''

  function copyCard() {
    if (!activeSettings?.card_number) return
    navigator.clipboard.writeText(activeSettings.card_number.replace(/\s+/g, ''))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function handleReceiptChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setReceipt(file)
  }

  async function submitPayment() {
    if (!user || !selected) return
    if (!receipt) {
      setError('Iltimos, avval toʻlov cheki rasmini yuklang.')
      return
    }
    const plan = PLANS.find((p) => p.name === selected)!
    setBusy(true)
    setError(null)

    let receiptUrl: string | null = null
    const ext = receipt.name.split('.').pop() || 'jpg'
    const path = `${user.id}/${Date.now()}.${ext}`
    const { error: upErr } = await supabase.storage
      .from('receipts')
      .upload(path, receipt, { contentType: receipt.type, upsert: true })

    if (!upErr) {
      const { data: pub } = supabase.storage.from('receipts').getPublicUrl(path)
      receiptUrl = pub?.publicUrl ?? null
    }

    const { error: insErr } = await supabase.from('payments').insert({
      user_email: user.email,
      plan_name: plan.name,
      amount_uzs: plan.amount,
      credits_amount: plan.credits,
      receipt_url: receiptUrl,
      status: 'kutilmoqda',
    })

    setBusy(false)
    if (insErr) {
      setError('Toʻlovni saqlashda xatolik: ' + insErr.message)
      return
    }
    await refreshSettings()
    setDone(true)
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-gray-900 border border-gray-700 p-5 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-semibold text-zinc-50">+ Tanga olish</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-zinc-500 mb-4">
          Toʻlov Uzcard yoki Humo karta orqali. Chekni yuklab, tasdiqlang.
        </p>

        {activeSettings && (
          <div className="rounded-xl bg-gray-800 border border-gray-700 p-4 mb-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Toʻlov kartasi
              </p>
              <button
                onClick={copyCard}
                className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
              >
                <Copy className="w-3 h-3" />
                {copied ? 'Nusxalandi ✓' : 'Nusxalash'}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <CreditCard className="w-8 h-8 text-blue-400 shrink-0" />
              <div>
                <p className="text-sm font-bold text-zinc-100 tracking-wider">{activeSettings.card_number}</p>
                <p className="text-[11px] text-zinc-400 uppercase">{activeSettings.card_holder}</p>
              </div>
            </div>
            {telegram && (
              <a
                href={`https://t.me{telegram}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300"
              >
                <Send className="w-3.5 h-3.5" />
                Aloqa: {activeSettings.support_username}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        <div className="space-y-3">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={`rounded-xl border p-4 ${
                selected === p.name
                  ? 'border-blue-500/60 bg-blue-600/5'
                  : p.popular
                  ? 'border-gray-600 bg-gray-800/50'
                  : 'border-gray-700 bg-gray-800/50'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">{p.name}</h3>
                  {p.popular && (
                    <span className="rounded-full bg-blue-600/20 text-blue-300 px-2 py-0.5 text-[10px] font-medium">
                      Ommabop
                    </span>
                  )}
                </div>
                <span className="text-sm font-bold text-blue-400">{p.price} soʻm</span>
              </div>
              <p className="text-xs text-zinc-400 mb-3">{p.note}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-300 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-blue-400" />
                  {p.credits} tanga
                </span>
                <button
                  onClick={() => setSelected(p.name)}
                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                    selected === p.name
                      ? 'bg-gray-700 text-zinc-100'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  {selected === p.name ? 'Tanlandi ✓' : 'Sotib olish'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-dashed border-gray-700 bg-gray-800/40 p-4 text-center">
          {done ? (
            <p className="text-xs text-emerald-400 font-medium">
              Toʻlov cheki qabul qilindi! Admin tasdiqlaganidan soʻng tangalaringiz darhol qoʻshiladi.
            </p>
          ) : (
            <>
              <p className="text-xs text-zinc-400 mb-2">
                {selected
                  ? `"${selected}" tarifi tanlandi. Toʻlov qilgandan soʻng, chek rasmini yuklang.`
                  : 'Avval tarif tanlang, soʻng toʻlov qilib chekni yuklang.'}
              </p>
              <label className="inline-block cursor-pointer rounded-lg bg-gray-700 hover:bg-gray-600 px-4 py-2 text-xs font-medium text-zinc-100 transition-colors">
                {receipt ? `Chek tanlandi: ${receipt.name} ✓` : 'Chekni yuklash'}
                <input type="file" accept="image/*" className="hidden" onChange={handleReceiptChange} />
              </label>
              {selected && (
                <button
                  onClick={submitPayment}
                  disabled={busy}
                  className="mt-3 block w-full rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 py-2.5 text-xs font-semibold text-white transition-colors"
                >
                  {busy ? 'Yuborilmoqda...' : 'Toʻlovni yuborish'}
                </button>
              )}
              {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
