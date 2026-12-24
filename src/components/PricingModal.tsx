import { useState, useEffect, ChangeEvent } from 'react'
import { X, Check, CreditCard, Send, ExternalLink, Copy, Gift } from 'lucide-react'
import { supabase, AppSettingsRow } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'

interface PricingModalProps {
  open: boolean
  onClose: () => void
  appSettings: AppSettingsRow | null
}

const PLANS = [
  { name: 'Boshlangʻich', price: '15 000', amount: 15000, credits: 35, note: 'Yangi boshlovchilar uchun (7 ta 5s video)' },
  { name: 'Standart', price: '35 000', amount: 35000, credits: 90, note: 'Eng ommabop tarif (18 ta 5s video)', popular: true },
  { name: 'Pro', price: '75 000', amount: 75000, credits: 210, note: 'Professional foydalanuvchilar uchun (42 ta 5s video)' },
]

export function PricingModal({ open, onClose, appSettings }: PricingModalProps) {
  const { user, refreshSettings } = useAuth()
  const [selected, setSelected] = useState<string | null>(() => {
    try { return sessionStorage.getItem('bek-selected-plan') } catch { return null }
  })
  const [receipt, setReceipt] = useState<File | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [liveSettings, setLiveSettings] = useState<AppSettingsRow | null>(appSettings)

  useEffect(() => {
    if (!open) return
    setDone(false)
    setError(null)
    supabase.from('settings').select('id, card_number, card_holder, support_username').eq('id', 1).maybeSingle()
      .then(({ data }) => { if (data) setLiveSettings(data as AppSettingsRow) })
  }, [open])

  if (!open) return null

  const activeSettings = liveSettings ?? appSettings
  const telegram = activeSettings?.support_username?.replace('@', '') ?? ''

  function selectPlan(name: string) {
    setSelected(name)
    try { sessionStorage.setItem('bek-selected-plan', name) } catch { /* ignore */ }
  }

  function copyCard() {
    if (!activeSettings?.card_number) return
    navigator.clipboard.writeText(activeSettings.card_number.replace(/\s+/g, ''))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleReceiptChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setReceipt(file)
    setError(null)
    const reader = new FileReader()
    reader.onload = () => { if (typeof reader.result === 'string') setReceiptPreview(reader.result) }
    reader.readAsDataURL(file)
  }

  async function submitPayment() {
    if (!user || !selected) return
    if (!receipt && !receiptPreview) {
      setError('Iltimos, avval toʻlov cheki rasmini yuklang.')
      return
    }
    const plan = PLANS.find((p) => p.name === selected)!
    setBusy(true)
    setError(null)

    let receiptUrl: string | null = receiptPreview
    if (receipt) {
      const ext = receipt.name.split('.').pop() || 'jpg'
      const path = `${user.id}/${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('receipts')
        .upload(path, receipt, { contentType: receipt.type || 'image/jpeg', upsert: true })
      if (!upErr) {
        const { data: pub } = supabase.storage.from('receipts').getPublicUrl(path)
        if (pub?.publicUrl) receiptUrl = pub.publicUrl
      }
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
    try {
      sessionStorage.removeItem('bek-selected-plan')
      sessionStorage.removeItem('bek-pricing-open')
    } catch { /* ignore */ }
    setReceipt(null)
    setReceiptPreview(null)
    await refreshSettings()
    setDone(true)
  }

  function handleClose() {
    try { sessionStorage.removeItem('bek-pricing-open') } catch { /* ignore */ }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-gray-950 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-gray-800 bg-gray-900">
        <h2 className="text-base font-semibold text-zinc-50">+ Tanga olish (Tariflar)</h2>
        <button onClick={handleClose} className="p-1.5 rounded-lg bg-gray-800 text-zinc-300 hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <p className="text-xs text-zinc-400">Toʻlov Uzcard yoki Humo karta orqali. Chekni yuklab, tasdiqlang.</p>

        {activeSettings && (
          <div className="rounded-xl bg-gray-900 border border-gray-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Toʻlov kartasi</p>
              <button type="button" onClick={copyCard} className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300">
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
              <a href={'https://' + 't.me/' + telegram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300">
                <Send className="w-3.5 h-3.5" />
                Aloqa: {activeSettings.support_username}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        <div className="space-y-3">
          {PLANS.map((p) => (
            <div key={p.name} className={`rounded-xl border p-4 ${selected === p.name ? 'border-blue-500 bg-blue-600/10' : 'border-gray-800 bg-gray-900'}`}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">{p.name}</h3>
                  {p.popular && <span className="rounded-full bg-blue-600/20 text-blue-300 px-2 py-0.5 text-[10px] font-medium">Ommabop</span>}
                </div>
                <span className="text-sm font-bold text-blue-400">{p.price} soʻm</span>
              </div>
              <p className="text-xs text-zinc-400 mb-2.5">{p.note}</p>

              <div className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-purple-500/15 border border-purple-500/30 px-2.5 py-1 text-[11px] font-medium text-purple-300">
                <Gift className="w-3.5 h-3.5 text-purple-400" />
                AI Maslahatchi — Tekin sovgʻa
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-800/80">
                <span className="text-xs text-zinc-300 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-blue-400" />
                  {p.credits} tanga
                </span>
                <button type="button" onClick={() => selectPlan(p.name)} className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${selected === p.name ? 'bg-gray-700 text-zinc-100' : 'bg-blue-600 hover:bg-blue-500 text-white'}`}>
                  {selected === p.name ? 'Tanlandi ✓' : 'Sotib olish'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-dashed border-gray-700 bg-gray-900/60 p-4 text-center">
          {done ? (
            <p className="text-xs text-emerald-400 font-medium">Toʻlov cheki yuborildi! Admin tasdiqlaganidan soʻng tangalaringiz darhol qoʻshiladi.</p>
          ) : (
            <>
              <p className="text-xs text-zinc-400 mb-2">
                {selected ? `"${selected}" tarifi tanlandi. Chek rasmini yuklang.` : 'Avval tarif tanlang, soʻng chekni yuklang.'}
              </p>
              <label className="inline-block cursor-pointer rounded-lg bg-gray-800 hover:bg-gray-700 px-4 py-2 text-xs font-medium text-zinc-100">
                {receipt ? 'Chek tanlandi ✓' : 'Chekni yuklash'}
                <input type="file" accept="image/*" className="hidden" onChange={handleReceiptChange} />
              </label>
              {receiptPreview && <img src={receiptPreview} alt="Chek" className="mt-3 mx-auto max-h-32 rounded-lg border border-gray-700" />}
              {selected && (
                <button type="button" onClick={submitPayment} disabled={busy} className="mt-3 block w-full rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 py-2.5 text-xs font-semibold text-white">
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
