import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/**
 * Sessão em cookies (chunked) — nenhum dado da aplicação em localStorage.
 * Eventos, ingressos, compras, contato e perfis vivem no Supabase.
 */
const cookieStorage = {
  getItem(name: string): string | null {
    const cookies = Object.fromEntries(
      document.cookie.split('; ').filter(Boolean).map((c) => {
        const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]
      }),
    )
    if (cookies[name]) return cookies[name]
    const parts: string[] = []
    for (let i = 0; cookies[`${name}.${i}`]; i++) parts.push(cookies[`${name}.${i}`])
    return parts.length ? parts.join('') : null
  },
  setItem(name: string, value: string) {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    const base = `; Path=/; Max-Age=${60 * 60 * 24 * 7}; SameSite=Lax${secure}`
    const size = 3000
    this.removeItem(name)
    if (value.length <= size) {
      document.cookie = `${name}=${encodeURIComponent(value)}${base}`
      return
    }
    for (let i = 0, p = 0; p < value.length; i++, p += size) {
      document.cookie = `${name}.${i}=${encodeURIComponent(value.slice(p, p + size))}${base}`
    }
  },
  removeItem(name: string) {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    const expired = `; Path=/; Max-Age=0; SameSite=Lax${secure}`
    document.cookie = `${name}=${expired}`
    for (let i = 0; i < 20; i++) document.cookie = `${name}.${i}=${expired}`
  },
}

export const supabaseReady = Boolean(url && key)
export const supabase = supabaseReady
  ? createClient(url!, key!, {
      auth: { storage: cookieStorage, persistSession: true, detectSessionInUrl: true, flowType: 'pkce' },
    })
  : null

export type ContactPayload = {
  name: string; email: string; phone?: string; subject: string; message: string
  language: 'pt' | 'ht' | 'fr'
}

/** Contato sempre no banco (contact_messages). Sem fallback local. */
export async function sendContactMessage(payload: ContactPayload) {
  if (!supabase) throw new Error('Banco de dados não configurado. Tente pelo e-mail oficial.')
  const { error } = await supabase.from('contact_messages').insert(payload)
  if (error) throw error
  return { mode: 'supabase' as const }
}
