// AIHB/SC — confere pagamento no Asaas e finaliza pedido (fallback do webhook).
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
  if (!b?.order_id) return json({ error: 'order_id obrigatório' }, 400)
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: o } = await sb.from('event_orders').select('*').eq('id', b.order_id).single()
  if (!o) return json({ ok: false }, 404)
  if (o.status === 'pago') return json({ ok: true, status: 'pago', qr_code: o.qr_code })
  const key = (Deno.env.get('ASAAS_API_KEY') ?? '').replace(/\s+/g, '')
  if (key && o.asaas_id) {
    const base = key.startsWith('$aact_hmlg_') ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3'
    const res = await fetch(`${base}/payments/${o.asaas_id}`, {
      headers: { access_token: key, 'User-Agent': 'AIHBSC-Site/1.0' },
    })
    const pay = await res.json().catch(() => null)
    if (pay && ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'].includes(pay.status)) {
      const { data: up } = await sb.from('event_orders')
        .update({ status: 'pago', updated_at: new Date().toISOString() })
        .eq('id', o.id).select().single()
      return json({ ok: true, status: 'pago', qr_code: up?.qr_code ?? o.qr_code })
    }
    return json({ ok: true, status: o.status, asaas_status: pay?.status ?? null })
  }
  return json({ ok: true, status: o.status })
})
