import { useState, FormEvent } from 'react'
import { Eye, EyeOff, Clapperboard } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    let err: string | null = null
    if (mode === 'signup') {
      const { error: ex } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name } },
      })
      err = ex?.message ?? null
    } else {
      const { error: el } = await supabase.auth.signInWithPassword({ email, password })
      err = el?.message ?? null
      if (!err) {
        const { data: u } = await supabase
          .from('users')
          .select('is_blocked')
          .maybeSingle()
        if (u?.is_blocked) {
          await supabase.auth.signOut()
          setError('Akkauntingiz bloklangan')
          setBusy(false)
          return
        }
      }
    }
    if (err) {
      setError(
        err.includes('already')
          ? 'Bu email allaqachon roʻyxatdan oʻtgan. Kirish rejimiga oʻting.'
          : err.includes('Invalid login')
          ? 'Email yoki parol xato. Qaytadan urinib koʻring.'
          : err.includes('password')
          ? 'Parol kamida 6 belgidan iborat boʻlishi kerak.'
          : 'Xatolik yuz berdi. Qaytadan urinib koʻring.'
      )
      setBusy(false)
    }
  }

  return (
    <div className="app-shell flex flex-col justify-center px-6 py-10">
      <div className="flex flex-col items-center gap-3 mb-8">
        <div className="w-16 h-16 rounded-full bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
          <span className="text-xl font-bold text-white tracking-tight">BA</span>
        </div>
        <h1 className="text-2xl font-bold text-zinc-50">BEK AI</h1>
        <p className="text-sm text-zinc-400">
          {mode === 'signin' ? 'Hisobingizga kiring' : 'Yangi hisob yarating'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'signup' && (
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ismingiz"
            className="w-full rounded-xl bg-gray-900 border border-gray-700 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-blue-500"
          />
        )}
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email manzilingiz"
          className="w-full rounded-xl bg-gray-900 border border-gray-700 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-blue-500"
        />
        <div className="relative">
          <input
            type={showPass ? 'text' : 'password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Parol (kamida 6 belgi)"
            className="w-full rounded-xl bg-gray-900 border border-gray-700 px-4 py-3 pr-12 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
          >
            {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>

        {error && (
          <p className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 py-3 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2"
        >
          <Clapperboard className="w-4 h-4" />
          {busy ? 'Kuting...' : mode === 'signin' ? 'Kirish' : 'Roʻyxatdan oʻtish'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-zinc-400">
        {mode === 'signin' ? 'Hisobingiz yoʻqmi? ' : 'Hisobingiz bormi? '}
        <button
          onClick={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin')
            setError(null)
          }}
          className="text-blue-400 font-medium hover:text-blue-300"
        >
          {mode === 'signin' ? 'Roʻyxatdan oʻtish' : 'Kirish'}
        </button>
      </p>
    </div>
  )
}
