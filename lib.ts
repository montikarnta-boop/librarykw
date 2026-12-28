import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url!, key!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null

export type Role = 'ADMIN' | 'TEACHER'
export type Profile = { user_id: string; full_name: string; role: Role; is_active: boolean }
export type Student = {
  id: string; student_code: string; first_name: string; last_name: string;
  grade_level: string; classroom: string; student_number: number | null; is_active: boolean
}
export const thDate = (value: string | Date) =>
  new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }).format(new Date(value))
