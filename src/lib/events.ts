import { supabase } from './supabase'

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'finished' | 'archived'
export type AiEvent = {
  id: string; slug: string; title: string; description: string
  starts_at: string; ends_at: string | null; venue: string; rules: string
  status: EventStatus; cover_url?: string | null; expires_at?: string | null; created_by: string | null; created_at: string; updated_at: string
}
export type TicketType = {
  id: string; event_id: string; name: string; description: string; perks: string[]
  price: number; capacity: number; sold: number; admits: number; active: boolean
  sort_order: number; created_at: string; updated_at: string
}
export type EventWithTickets = AiEvent & { ticket_types: TicketType[] }
export type EventOrder = {
  id: string; event_id: string | null; ticket_type_id: string | null; user_id: string | null
  name: string; email: string; phone: string | null; companion_name: string | null
  amount: number | null; status: string; qr_code: string; checked_at: string | null
  created_at: string; events?: { title: string; starts_at: string; venue: string } | null
  ticket_types?: { name: string; admits: number; perks: string[] } | null
}

export const formatBRL = (v: number) =>
  Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const normalize = (rows: unknown): EventWithTickets[] =>
  ((rows ?? []) as EventWithTickets[]).map((e) => ({
    ...e,
    ticket_types: [...(e.ticket_types ?? [])]
      .map((t) => ({ ...t, price: Number(t.price) }))
      .sort((a, b) => a.sort_order - b.sort_order || a.price - b.price),
  }))

export async function fetchPublishedEvents(): Promise<EventWithTickets[]> {
  if (!supabase) throw new Error('Banco de dados não configurado.')
  await supabase.rpc('archive_expired_events')
  const { data, error } = await supabase
    .from('events').select('*,ticket_types(*)')
    .eq('status', 'published').order('starts_at', { ascending: true })
  if (error) throw error
  return normalize(data).filter((e) => new Date(e.expires_at ?? new Date(e.starts_at).getTime() + 864e5).getTime() > Date.now())
}

export async function fetchAllEvents(): Promise<EventWithTickets[]> {
  if (!supabase) throw new Error('Banco de dados não configurado.')
  const { data, error } = await supabase
    .from('events').select('*,ticket_types(*)').order('starts_at', { ascending: false })
  if (error) throw error
  return normalize(data)
}
