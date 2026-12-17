// AIHB/SC — Pix direto na conta da associação (sem Asaas/gateway).
// Cria pedido 'pendente', devolve chave Pix + WhatsApp de comprovante.
// O ingresso só valida depois que a associação confirma nome/recebimento
// no admin (confirm_event_order_payment -> status 'pago').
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
    .select('pix_key,pix_key_type,pix_receiver_name,whatsapp_number').eq('id', 1).single()
  if (settingsError) return json({ error: 'Configurações de pagamento indisponíveis. Fale com a organização.' }, 503)
  if (!settings?.pix_key) return json({ error: 'Chave Pix da associação ainda não configurada no admin. Fale com a organização.' }, 503)
  const whatsapp = String(settings.whatsapp_number ?? '').replace(/\D/g, '')

  const { data: ev } = await sb.from('events').select('*').eq('id', b.event_id).eq('status', 'published').single()
  if (!ev) return json({ error: 'Evento indisponível.' }, 400)
  const { data: t } = await sb.from('ticket_types').select('*')
    .eq('id', b.ticket_type_id).eq('event_id', b.event_id).eq('active', true).single()
  if (!t) return json({ error: 'Ingresso inválido.' }, 400)
  if (t.admits > 1 && !String(b.companion_name ?? '').trim()) return json({ error: 'Informe o nome da segunda pessoa.' }, 400)

  const { data: ok } = await sb.rpc('reserve_ticket_type', { p_ticket_type: t.id })
  if (!ok) return json({ error: 'Ingresso esgotado.' }, 409)
  const release = () => sb.rpc('release_ticket_type', { p_ticket_type: t.id })

  const { data: order, error: orderError } = await sb.from('event_orders').insert({
    event_id: ev.id, ticket_type_id: t.id, user_id: userId,
    name: b.name, email: String(b.email).toLowerCase(), phone: b.phone ?? null,
    cpf: b.cpf ?? null, passport: b.passport ?? null,
    companion_name: b.companion_name ?? null, amount: t.price, status: 'pendente',
  }).select().single()
  if (orderError) { await release(); return json({ error: 'Pedido não foi salvo. Fale com a organização.' }, 500) }

  const amount = Number(t.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const receiptText = `Olá AIHB/SC! Paguei o Pix do ingresso ${t.name} (${amount}) — ${ev.title}. Nome: ${b.name}. Pedido: ${order.id}. Segue o comprovante.`
  const whatsappUrl = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(receiptText)}` : null
  return json({
    mode: 'pix_direto',
    orderId: order.id,
    status: order.status,
    amount: t.price,
    pix_key: settings.pix_key,
    pix_key_type: settings.pix_key_type ?? null,
    pix_receiver_name: settings.pix_receiver_name ?? null,
    whatsapp_number: whatsapp || null,
    whatsapp_url: whatsappUrl,
    // Compatibilidade com o painel/site antigo (sem gateway):
    invoiceUrl: whatsappUrl,
    pix: { payload: settings.pix_key, encodedImage: null, expirationDate: null },
  })
})
