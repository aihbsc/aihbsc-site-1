// AIHB/SC — status do pedido para a tela de pagamento (polling).
// Pedido Asaas: confere no Asaas com a chave cadastrada no admin
// (payment_settings.asaas_api_key; fallback secret ASAAS_API_KEY).
// Pedido Pix manual (sem asaas_id): devolve o status do banco —
// vira 'pago' quando a associação confirma no admin.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const b = await req.json().catch(() => null)
  if (!b?.order_id) return json({ error: 'order_id obrigatório.' }, 400)
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: order } = await sb.from('event_orders')
    .select('id,status,qr_code,asaas_id,deleted_at').eq('id', b.order_id).single()
  if (!order) return json({ error: 'Pedido não encontrado.' }, 404)
  if (order.deleted_at) return json({ status: 'removido', qr_code: null })
  if (order.status === 'pago') return json({ status: 'pago', qr_code: order.qr_code })
  if (!order.asaas_id) return json({ status: order.status, qr_code: null })

  let key = ''
  try {
    const { data } = await sb.from('payment_settings')
      .select('asaas_api_key').eq('id', 1).single()
    key = String(data?.asaas_api_key ?? '').replace(/\s+/g, '')
  } catch { /* fallback abaixo */ }
  if (!key) key = (Deno.env.get('ASAAS_API_KEY') ?? '').replace(/\s+/g, '')
  if (!key) return json({ status: order.status, qr_code: null })

  const base = key.startsWith('$aact_hmlg_') ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3'
  const res = await fetch(`${base}/payments/${order.asaas_id}`, {
    headers: { access_token: key, 'User-Agent': 'AIHBSC-Site/1.0' },
  })
  const pay = await res.json().catch(() => null)
  if (pay?.status === 'CONFIRMED' || pay?.status === 'RECEIVED') {
    await sb.from('event_orders').update({ status: 'pago' }).eq('id', order.id)
    return json({ status: 'pago', qr_code: order.qr_code })
  }
  return json({ status: order.status, qr_code: null })
})
