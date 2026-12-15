// AIHB/SC — webhook Asaas: pagamento confirmado -> pedido pago +
// e-mail com QR via Resend (se configurado). Painéis leem do banco.
import { createClient } from 'jsr:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const wt = Deno.env.get('ASAAS_WEBHOOK_TOKEN')
  if (wt && req.headers.get('asaas-access-token') !== wt) return Response.json({ error: 'unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  if (b && ['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(b.event) && b.payment?.id) {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: o } = await sb.from('event_orders')
      .update({ status: 'pago', updated_at: new Date().toISOString() })
      .eq('asaas_id', b.payment.id)
      .select('*,events(title),ticket_types(name)').single()
    const rk = Deno.env.get('RESEND_API_KEY')
    if (rk && o) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${rk}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: Deno.env.get('EMAIL_FROM') || 'AIHB/SC <avisos@aihbsc.org>',
          to: o.email,
          subject: `Seu ingresso — ${o.events?.title || 'Evento AIHB/SC'}`,
          html: `<p>Olá ${o.name}, pagamento confirmado (${o.ticket_types?.name || 'ingresso'}).</p><p>Apresente este código (QR) na entrada: <b>${o.qr_code}</b></p><p>Ele também fica salvo no seu painel em aihbsc.org.</p>`,
        }),
      }).catch(() => null)
    }
  }
  return Response.json({ ok: true })
})
