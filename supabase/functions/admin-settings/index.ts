// AIHB/SC — configurações de pagamento com switcher no admin.
// PADRÃO ATIVO: 'asaas' (API antiga, secrets ASAAS_API_KEY/ASAAS_WEBHOOK_TOKEN
// já cadastrados no servidor). Switcher só alterna: desativar a API ativa o
// Pix manual; desativar o Pix manual ativa a API. Nunca apaga dados.
// GET: modo + estado/dica mascarada (Asaas via servidor quando secret existe).
// POST: salva modo e/ou campos do Pix manual; Asaas continua via secrets.
// Somente admin autenticado. Migrations 0008 + 0010 + 0011 aplicadas.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const hint = (v: string | null | undefined) => {
  const s = String(v ?? '').trim()
  if (!s) return ''
  return s.length <= 4 ? '••••' : `••••${s.slice(-4)}`
}
const state = (v: string | null | undefined) => ({
  configured: !!String(v ?? '').trim(),
  hint: hint(v),
})
const serverState = (envValue: string | undefined, saved: string | null | undefined) => {
  const env = String(envValue ?? '').replace(/\s+/g, '')
  if (env) return { configured: true, hint: `${hint(env)} (servidor)`, source: 'server' }
  return { ...state(saved), source: saved ? 'admin' : null }
}
const onlyDigits = (v: unknown) => String(v ?? '').replace(/\D/g, '')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const auth = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!auth) return json({ error: 'Não autenticado.' }, 401)
  const { data: userData } = await sb.auth.getUser(auth).catch(() => ({ data: { user: null } }))
  const user = userData?.user
  if (!user) return json({ error: 'Sessão inválida.' }, 401)
  const { data: profile } = await sb.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') return json({ error: 'Somente administrador.' }, 403)

  const readSettings = async () => {
    const { data, error } = await sb.from('payment_settings')
      .select('payment_mode,asaas_api_key,asaas_webhook_token,pix_key,pix_key_type,pix_receiver_name,whatsapp_number,updated_at')
      .eq('id', 1).single()
    if (error) throw new Error(`payment_settings indisponível: ${error.message} (migrations 0008, 0010 e 0011 aplicadas?)`)
    return data
  }
  const present = (s: any) => ({
    ok: true,
    payment_mode: s.payment_mode === 'pix_manual' ? 'pix_manual' : 'asaas',
    asaas_api_key: serverState(Deno.env.get('ASAAS_API_KEY'), s.asaas_api_key),
    asaas_webhook_token: serverState(Deno.env.get('ASAAS_WEBHOOK_TOKEN'), s.asaas_webhook_token),
    pix_key: state(s.pix_key),
    pix_key_type: s.pix_key_type ?? 'aleatoria',
    pix_receiver_name: { ...state(s.pix_receiver_name), value: s.pix_receiver_name ?? '' },
    whatsapp_number: { ...state(s.whatsapp_number), value: s.whatsapp_number ?? '' },
    updated_at: s.updated_at ?? null,
  })

  try {
    if (req.method === 'GET') return json(present(await readSettings()))
    if (req.method !== 'POST') return json({ error: 'Método não suportado.' }, 405)
    const b = await req.json().catch(() => null)
    if (!b || typeof b !== 'object') return json({ error: 'Dados inválidos.' }, 400)
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString(), updated_by: user.id }
    const changed: string[] = []
    if ('payment_mode' in b) {
      const m = String(b.payment_mode ?? '')
      if (!['asaas', 'pix_manual'].includes(m)) return json({ error: 'Modo de pagamento inválido.' }, 400)
      patch.payment_mode = m; changed.push('payment_mode')
    }
    if ('asaas_api_key' in b) { patch.asaas_api_key = String(b.asaas_api_key ?? '').replace(/\s+/g, '') || null; changed.push('asaas_api_key') }
    if ('asaas_webhook_token' in b) { patch.asaas_webhook_token = String(b.asaas_webhook_token ?? '').trim() || null; changed.push('asaas_webhook_token') }
    if ('pix_key' in b) { patch.pix_key = String(b.pix_key ?? '').trim() || null; changed.push('pix_key') }
    if ('pix_key_type' in b) {
      const t = String(b.pix_key_type ?? 'aleatoria')
      if (!['aleatoria', 'cpf', 'cnpj', 'email', 'telefone'].includes(t)) return json({ error: 'Tipo de chave Pix inválido.' }, 400)
      patch.pix_key_type = t; changed.push('pix_key_type')
    }
    if ('pix_receiver_name' in b) { patch.pix_receiver_name = String(b.pix_receiver_name ?? '').trim() || null; changed.push('pix_receiver_name') }
    if ('whatsapp_number' in b) {
      let digits = onlyDigits(b.whatsapp_number)
      if (digits && digits.length >= 10 && digits.length <= 11) digits = `55${digits}`
      if (digits && (digits.length < 12 || digits.length > 15)) return json({ error: 'WhatsApp inválido: use DDI+DDD+número.' }, 400)
      patch.whatsapp_number = digits || null; changed.push('whatsapp_number')
    }
    if (!changed.length) return json({ error: 'Nenhum campo para salvar.' }, 400)
    const { error } = await sb.from('payment_settings').upsert({ id: 1, ...patch })
    if (error) return json({ error: `Erro ao salvar: ${error.message} (migrations 0008, 0010 e 0011 aplicadas?)` }, 500)
    for (const field of changed) {
      await sb.from('payment_settings_audit').insert({ field, action: 'updated', actor: user.id })
    }
    return json(present(await readSettings()))
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro inesperado.' }, 500)
  }
})
