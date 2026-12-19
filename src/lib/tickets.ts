import { supabase, supabaseReady } from './supabase'
import type { TicketType } from './events'

export type CheckoutPayload = {
  event_id: string
  ticket_type_id: string
  name: string
  email: string
  phone: string
  cpf: string
  companion_name?: string
  billing: 'PIX'
}

export type CheckoutResult =
  | { mode: 'registered'; code: string; orderId: string; tier: TicketType }
  | { mode: 'asaas'; invoiceUrl: string; orderId?: string; pix?: { payload: string; encodedImage?: string | null; expirationDate?: string | null } | null }
  | { mode: 'pix_manual'; orderId?: string; pixKey: string; pixReceiver?: string | null; whatsappUrl?: string | null }

/**
 * Cobrança real só com VITE_TICKETS_LIVE=true (Edge Function event-checkout
 * + secret ASAAS_API_KEY). Sem cobrança ativa, o cadastro/pedido é gravado
 * no Supabase como 'pendente' via RPC create_event_order — nada em
 * localStorage, nenhum pagamento gerado.
 */
export const ticketsLive =
  supabaseReady && (import.meta.env.VITE_TICKETS_LIVE as string | undefined) === 'true'

export async function startTicketCheckout(
  payload: CheckoutPayload,
  tier: TicketType,
): Promise<CheckoutResult> {
  if (!supabase) throw new Error('Banco de dados não configurado.')
  if (ticketsLive) {
    const { data, error } = await supabase.functions.invoke('event-checkout', { body: payload })
    if (error) {
      const ctx = (error as any).context
      let msg = ''
      try { msg = (await ctx?.json())?.error ?? '' } catch { /* ignore */ }
      throw new Error(msg || 'Não foi possível gerar o Pix. Tente novamente.')
    }
    const d = data as { mode?: string; invoiceUrl?: string; orderId?: string; pix_key?: string; pix_receiver_name?: string | null; whatsapp_url?: string | null; pix?: { payload: string; encodedImage?: string | null; expirationDate?: string | null } | null } | null
    // Modo trocável no admin (Configurações): Asaas automático ou Pix manual.
    if (d?.mode === 'pix_manual') {
      if (!d.pix_key) throw new Error('Chave Pix da associação não configurada. Fale com a organização.')
      return { mode: 'pix_manual', orderId: d.orderId, pixKey: d.pix_key, pixReceiver: d.pix_receiver_name ?? null, whatsappUrl: d.whatsapp_url ?? null }
    }
    if (!d?.invoiceUrl) throw new Error('Checkout sem link de pagamento. Tente novamente.')
    return { mode: 'asaas', invoiceUrl: d.invoiceUrl, orderId: d.orderId, pix: d.pix ?? null }
  }
  const { data, error } = await supabase.rpc('create_event_order', {
    p_event_id: payload.event_id,
    p_ticket_type_id: payload.ticket_type_id,
    p_name: payload.name,
    p_email: payload.email,
    p_phone: payload.phone,
    p_cpf: payload.cpf ?? null,
    p_passport: null,
    p_companion_name: payload.companion_name ?? null,
  })
  if (error) throw new Error(error.message)
  const d = data as { id: string; qr_code: string }
  return { mode: 'registered', code: d.qr_code, orderId: d.id, tier }
}

export async function fetchOrderStatus(orderId: string) {
  if (!supabase) return null
  const { data, error } = await supabase.functions.invoke('event-payment-status', { body: { order_id: orderId } })
  if (!error && data) return data as { ok: boolean; status?: string; qr_code?: string | null }
  const rpc = await supabase.rpc('get_event_order_status', { p_order: orderId })
  if (rpc.error) return null
  return rpc.data as { ok: boolean; status?: string; qr_code?: string | null; checked_at?: string | null }
}
