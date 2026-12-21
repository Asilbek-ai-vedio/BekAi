import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react'
import { Session, User } from '@supabase/supabase-js'
import { supabase, SettingsRow } from './supabase'

interface AuthCtx {
  session: Session | null
  user: User | null
  settings: SettingsRow | null
  loading: boolean
  refreshSettings: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthCtx>({
  session: null,
  user: null,
  settings: null,
  loading: true,
  refreshSettings: async () => {},
  signOut: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [settings, setSettings] = useState<SettingsRow | null>(null)
  const [loading, setLoading] = useState(true)

  const syncAndFetchUser = useCallback(async (u: User) => {
    const email = u.email ?? ''
    if (!email) return

    const { data: existing } = await supabase
      .from('users')
      .select('id, email, full_name, credits, video_format, video_quality, is_blocked')
      .eq('email', email)
      .maybeSingle()

    if (existing) {
      setSettings({
        id: existing.id,
        credits: existing.credits ?? 0,
        video_format: existing.video_format ?? '9:16',
        video_quality: existing.video_quality ?? '1080p',
        is_blocked: existing.is_blocked ?? false,
      })
    } else {
      const fullName =
        (u.user_metadata?.full_name as string | undefined) ||
        email.split('@')[0]
      const { data: created } = await supabase
        .from('users')
        .insert({
          email,
          full_name: fullName,
          credits: 0,
          is_blocked: false,
        })
        .select('id, credits, video_format, video_quality, is_blocked')
        .maybeSingle()

      if (created) {
        setSettings({
          id: created.id,
          credits: created.credits ?? 0,
          video_format: created.video_format ?? '9:16',
          video_quality: created.video_quality ?? '1080p',
          is_blocked: created.is_blocked ?? false,
        })
      }
    }
  }, [])

  const refreshSettings = useCallback(async () => {
    if (!session?.user) return
    await syncAndFetchUser(session.user)
  }, [session, syncAndFetchUser])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setLoading(false)
      if (!s) setSettings(null)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const u = session?.user
    if (!u?.email) return

    syncAndFetchUser(u)

    const channel = supabase
      .channel(`user-live-${u.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users', filter: `email=eq.${u.email}` },
        (payload) => {
          const row = payload.new as Record<string, unknown> | undefined
          if (row && typeof row.credits === 'number') {
            setSettings((prev) => ({
              id: (row.id as string) || prev?.id || u.id,
              credits: row.credits as number,
              video_format: (row.video_format as string) || prev?.video_format || '9:16',
              video_quality: (row.video_quality as string) || prev?.video_quality || '1080p',
              is_blocked: Boolean(row.is_blocked),
            }))
          } else {
            syncAndFetchUser(u)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [session, syncAndFetchUser])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  return (
    <Ctx.Provider
      value={{
        session,
        user: session?.user ?? null,
        settings,
        loading,
        refreshSettings,
        signOut,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useAuth() {
  return useContext(Ctx)
}
