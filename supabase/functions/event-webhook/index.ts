// AIHB/SC — webhook Asaas: PAYMENT_CONFIRMED/RECEIVED -> pedido 'pago'.
// Token: payment_settings.asaas_webhook_token (cadastrado no admin),
// fallback secret ASAAS_WEBHOOK_TOKEN. Sem token cadastrado, aceita e registra
// (configurar o token no admin + no Asaas para travar).
import { createClient } from 'jsr:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  let token = ''
  try {
    const { data } = await sb.from('payment_settings')
      .select('asaas_webhook_token').eq('id', 1).single()
    token = String(data?.asaas_webhook_token ?? '').trim()
  } catch { /* fallback abaixo */ }
  if (!token) token = (Deno.env.get('ASAAS_WEBHOOK_TOKEN') ?? '').trim()
  if (token && req.headers.get('asaas-access-token') !== token) {
    return new Response('unauthorized', { status: 401 })
  }
  const body = await req.json().catch(() => null)
  const event = body?.event
  const payId = body?.payment?.id
  if (payId && (event === 'PAYMENT_CONFIRMED' || event === 'PAYMENT_RECEIVED')) {
    await sb.from('event_orders').update({ status: 'pago' }).eq('asaas_id', payId).neq('status', 'pago')
  }
  return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } })
})
