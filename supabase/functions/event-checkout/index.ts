// AIHB/SC — checkout via Asaas. Eventos/preços no banco (events/ticket_types).
// Secrets: ASAAS_API_KEY (+ SUPABASE_URL/SERVICE_ROLE automáticos).
// Sem chave: 503 honesto, nada cobrado. Compra ligada ao user_id do JWT.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const key = (Deno.env.get('ASAAS_API_KEY') ?? '').replace(/\s+/g, '')
  if (!key) return json({ error: 'awaiting_gateway', message: 'Pagamento em ativação. Nenhuma cobrança foi gerada.' }, 503)
  const base = key.startsWith('$aact_hmlg_') ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3'
  const headers = { 'Content-Type': 'application/json', access_token: key, 'User-Agent': 'AIHBSC-Site/1.0' }

  const b = await req.json().catch(() => null)
  if (!b?.event_id || !b?.ticket_type_id || !b?.name || !b?.email) return json({ error: 'Dados incompletos.' }, 400)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  // Usuário logado (opcional): vincula a compra ao painel dele.
  let userId: string | null = null
  const auth = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (auth) {
    const { data } = await sb.auth.getUser(auth).catch(() => ({ data: { user: null } }))
    userId = data?.user?.id ?? null
  }

  const { data: ev, error: evError } = await sb.from('events').select('*').eq('id', b.event_id).eq('status', 'published').single()
  if (!ev) return json({ error: `Evento indisponível. ${evError?.message ?? ''}` }, 400)
  const { data: t } = await sb.from('ticket_types').select('*')
    .eq('id', b.ticket_type_id).eq('event_id', b.event_id).eq('active', true).single()
  if (!t) return json({ error: 'Ingresso inválido.' }, 400)
  if (t.admits > 1 && !String(b.companion_name ?? '').trim()) return json({ error: 'Informe o nome da segunda pessoa.' }, 400)

  const { data: ok } = await sb.rpc('reserve_ticket_type', { p_ticket_type: t.id })
  if (!ok) return json({ error: 'Ingresso esgotado.' }, 409)
  const release = () => sb.rpc('release_ticket_type', { p_ticket_type: t.id })

  const custRes = await fetch(`${base}/customers`, {
    method: 'POST', headers,
    body: JSON.stringify({
      name: b.name, email: b.email,
      cpfCnpj: b.cpf ? String(b.cpf).replace(/\D/g, '') : undefined,
      mobilePhone: b.phone ? String(b.phone).replace(/\D/g, '') : undefined,
    }),
  })
  const cust = await custRes.json().catch(() => null)
  if (!custRes.ok || !cust?.id) { await release(); return json({ error: `Cliente gateway: ${cust?.errors?.[0]?.description ?? custRes.status}` }, 502) }

  const billing = 'PIX' // AIHB/SC: somente Pix
  const payRes = await fetch(`${base}/payments`, {
    method: 'POST', headers,
    body: JSON.stringify({
      customer: cust.id, billingType: billing, value: t.price,
      dueDate: new Date().toISOString().slice(0, 10),
      description: `Ingresso ${t.name} — ${ev.title}`,
    }),
  })
  const pay = await payRes.json().catch(() => null)
  if (!payRes.ok || !pay?.invoiceUrl) { await release(); return json({ error: `Cobrança: ${pay?.errors?.[0]?.description ?? payRes.status}` }, 502) }

  const { data: order, error: orderError } = await sb.from('event_orders').insert({
    event_id: ev.id, ticket_type_id: t.id, user_id: userId,
    name: b.name, email: String(b.email).toLowerCase(), phone: b.phone ?? null,
    cpf: b.cpf ?? null, passport: b.passport ?? null,
    companion_name: b.companion_name ?? null, amount: t.price, asaas_id: pay.id,
  }).select().single()
  if (orderError) { await release(); return json({ error: 'Cobrança gerada, mas o pedido não foi salvo. Fale com a organização.' }, 500) }

  // QR Pix dentro do próprio site: imagem + código copia e cola.
  let qr: any = null
  for (let i = 0; i < 5 && !qr?.payload; i++) {
    const qrRes = await fetch(`${base}/payments/${pay.id}/pixQrCode`, { headers })
    qr = await qrRes.json().catch(() => null)
    if (!qr?.payload) await new Promise((r) => setTimeout(r, 1200))
  }
  return json({
    invoiceUrl: pay.invoiceUrl, orderId: order?.id, status: order?.status,
    pix: qr?.payload ? {
      payload: qr.payload,
      encodedImage: qr.encodedImage ?? null,
      expirationDate: qr.expirationDate ?? null,
    } : null,
  })
})
