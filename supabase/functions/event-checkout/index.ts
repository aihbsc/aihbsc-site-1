// AIHB/SC — checkout com switcher no admin (payment_settings.payment_mode).
// PADRÃO ATIVO: 'asaas' — Pix automático antigo, secrets ASAAS_API_KEY/
// ASAAS_WEBHOOK_TOKEN já cadastrados no servidor (prioridade sobre o banco).
// Switcher só alterna: desativar a API ativa 'pix_manual' (Pix direto +
// comprovante WhatsApp + confirmação no admin); desativar o Pix manual
// ativa a API. Nunca apaga dados. Mesmo fluxo de compra nos dois modos.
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
  if (!b?.event_id || !b?.ticket_type_id || !b?.name || !b?.email) return json({ error: 'Dados incompletos.' }, 400)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  let userId: string | null = null
  const auth = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (auth) {
    const { data } = await sb.auth.getUser(auth).catch(() => ({ data: { user: null } }))
    userId = data?.user?.id ?? null
  }

  const { data: settings, error: settingsError } = await sb.from('payment_settings')
    .select('payment_mode,asaas_api_key,pix_key,pix_key_type,pix_receiver_name,whatsapp_number')
    .eq('id', 1).single()
  if (settingsError) return json({ error: 'Configurações de pagamento indisponíveis. Fale com a organização.' }, 503)
  const mode = settings?.payment_mode === 'pix_manual' ? 'pix_manual' : 'asaas'

  const { data: ev } = await sb.from('events').select('*').eq('id', b.event_id).eq('status', 'published').single()
  if (!ev) return json({ error: 'Evento indisponível.' }, 400)
  const { data: t } = await sb.from('ticket_types').select('*')
    .eq('id', b.ticket_type_id).eq('event_id', b.event_id).eq('active', true).single()
  if (!t) return json({ error: 'Ingresso inválido.' }, 400)
  if (t.admits > 1 && !String(b.companion_name ?? '').trim()) return json({ error: 'Informe o nome da segunda pessoa.' }, 400)

  const reserve = async () => {
    const { data: ok } = await sb.rpc('reserve_ticket_type', { p_ticket_type: t.id })
    return !!ok
  }
  const release = () => sb.rpc('release_ticket_type', { p_ticket_type: t.id })
  const insertOrder = (extra: Record<string, unknown>) => sb.from('event_orders').insert({
    event_id: ev.id, ticket_type_id: t.id, user_id: userId,
    name: b.name, email: String(b.email).toLowerCase(), phone: b.phone ?? null,
    cpf: b.cpf ?? null, passport: b.passport ?? null,
    companion_name: b.companion_name ?? null, amount: t.price, status: 'pendente',
    ...extra,
  }).select().single()

  if (mode === 'pix_manual') {
    if (!settings?.pix_key) return json({ error: 'Chave Pix da associação ainda não configurada no admin. Fale com a organização.' }, 503)
    const whatsapp = String(settings.whatsapp_number ?? '').replace(/\D/g, '')
    if (!(await reserve())) return json({ error: 'Ingresso esgotado.' }, 409)
    const { data: order, error: orderError } = await insertOrder({})
    if (orderError) { await release(); return json({ error: 'Pedido não foi salvo. Fale com a organização.' }, 500) }
    const amount = Number(t.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    const receiptText = `Olá AIHB/SC! Paguei o Pix do ingresso ${t.name} (${amount}) — ${ev.title}. Nome: ${b.name}. Pedido: ${order.id}. Segue o comprovante.`
    const whatsappUrl = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(receiptText)}` : null
    return json({
      mode: 'pix_manual',
      orderId: order.id,
      status: order.status,
      amount: t.price,
      pix_key: settings.pix_key,
      pix_key_type: settings.pix_key_type ?? null,
      pix_receiver_name: settings.pix_receiver_name ?? null,
      whatsapp_number: whatsapp || null,
      whatsapp_url: whatsappUrl,
      invoiceUrl: whatsappUrl,
      pix: { payload: settings.pix_key, encodedImage: null, expirationDate: null },
    })
  }

  // Asaas antigo: secret do servidor primeiro (exatamente como antes).
  const key = (Deno.env.get('ASAAS_API_KEY') ?? '').replace(/\s+/g, '') ||
    String(settings?.asaas_api_key ?? '').replace(/\s+/g, '')
  if (!key) return json({ error: 'awaiting_gateway', message: 'Pagamento em ativação. Nenhuma cobrança foi gerada.' }, 503)
  const base = key.startsWith('$aact_hmlg_') ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3'
  const headers = { 'Content-Type': 'application/json', access_token: key, 'User-Agent': 'AIHBSC-Site/1.0' }

  if (!(await reserve())) return json({ error: 'Ingresso esgotado.' }, 409)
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

  const payRes = await fetch(`${base}/payments`, {
    method: 'POST', headers,
    body: JSON.stringify({
      customer: cust.id, billingType: 'PIX', value: t.price,
      dueDate: new Date().toISOString().slice(0, 10),
      description: `Ingresso ${t.name} — ${ev.title}`,
    }),
  })
  const pay = await payRes.json().catch(() => null)
  if (!payRes.ok || !pay?.invoiceUrl) { await release(); return json({ error: `Cobrança: ${pay?.errors?.[0]?.description ?? payRes.status}` }, 502) }

  const { data: order, error: orderError } = await insertOrder({ asaas_id: pay.id })
  if (orderError) { await release(); return json({ error: 'Cobrança gerada, mas o pedido não foi salvo. Fale com a organização.' }, 500) }

  let qr: any = null
  for (let i = 0; i < 5 && !qr?.payload; i++) {
    const qrRes = await fetch(`${base}/payments/${pay.id}/pixQrCode`, { headers })
    qr = await qrRes.json().catch(() => null)
    if (!qr?.payload) await new Promise((r) => setTimeout(r, 1200))
  }
  return json({
    mode: 'asaas',
    invoiceUrl: pay.invoiceUrl, orderId: order?.id, status: order?.status,
    pix: qr?.payload ? {
      payload: qr.payload,
      encodedImage: qr.encodedImage ?? null,
      expirationDate: qr.expirationDate ?? null,
    } : null,
  })
})
