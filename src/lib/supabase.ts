import { createClient } from '@supabase/supabase-js'

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ??
  'https://ggnpfrcmsqdcfqbiihqb.supabase.co'
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ??
  'sb_publishable_o4U_ui8rOW407Fk_B1r0bA_6bpERcjG'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export interface VideoRow {
  id: string
  title: string
  prompt: string
  image_url: string | null
  voice: string
  format: string
  quality: string
  video_url: string | null
  status: string
  created_at: string
}

export interface SettingsRow {
  id: string
  credits: number
  video_format: string
  video_quality: string
  is_blocked: boolean
}

export interface NotificationRow {
  id: string
  title: string
  message: string
  is_all: boolean
  user_email: string | null
  created_at: string
}

export interface AppSettingsRow {
  id: number
  card_number: string
  card_holder: string
  support_username: string
}
