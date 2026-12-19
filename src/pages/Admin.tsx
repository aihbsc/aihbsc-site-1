import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, Camera, CheckCircle2, Pencil, Plus, Save, Search, Settings, Trash2, Users, XCircle } from 'lucide-react'
import jsQR from 'jsqr'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import {
  fetchAllEvents, formatBRL, formatDateTime,
  type EventOrder, type EventStatus, type EventWithTickets, type TicketType,
} from '../lib/events'

type TierDraft = { id?: string; name: string; description: string; perks: string; price: string; capacity: string; admits: string; active: boolean }
const emptyTier = (): TierDraft => ({ name: '', description: '', perks: 'Entrada no evento', price: '', capacity: '100', admits: '1', active: true })
const slugify = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const toLocalInput = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }

export default function Admin() {
  const { user, profile, loading, profileLoading } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const [tab, setTab] = useState<'guests' | 'events' | 'contacts' | 'users' | 'settings'>('guests')
  const [events, setEvents] = useState<EventWithTickets[]>([])
  const [orders, setOrders] = useState<EventOrder[]>([])
  const [contacts, setContacts] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [eventFilter, setEventFilter] = useState('all')
  const [q, setQ] = useState('')
  const [code, setCode] = useState('')
  const [result, setResult] = useState('')
  const [checkInfo, setCheckInfo] = useState<any>(null)
  const [pendingQr, setPendingQr] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [showArchivedContacts, setShowArchivedContacts] = useState(false)
  const [showArchivedUsers, setShowArchivedUsers] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [ev, setEv] = useState({ title: '', slug: '', description: '', starts_at: '', ends_at: '', venue: '', cover_url: '', expires_at: '', rules: 'Documento com foto na entrada. QR Code único por compra.', status: 'draft' as EventStatus })
  const [tiers, setTiers] = useState<TierDraft[]>([
    { name: 'Solteiro', description: 'Entrada individual', perks: 'Entrada no evento\nQR Code da compra', price: '29.90', capacity: '100', admits: '1', active: true },
    { name: 'Casal', description: 'Entrada para 2 pessoas', perks: 'Entrada para 2 pessoas\nQR Code único do casal', price: '54.90', capacity: '100', admits: '2', active: true },
    { name: 'VIP', description: 'Experiência VIP', perks: 'Entrada no evento\nComidas exclusivas\nBebidas exclusivas\nQR Code da compra', price: '129.90', capacity: '30', admits: '1', active: true },
  ])
  const [saving, setSaving] = useState(false)
  // Configurações de pagamento (restaurado em src 19/12/2026, ordem CEO Dandara):
  // toggle Asaas/Pix manual via Edge Function admin-settings. Trocar de modo
  // NÃO apaga os dados do outro modo; segredo nunca é exibido inteiro (só dica).
  const [settings, setSettings] = useState<any>(null)
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({ asaas_api_key: '', asaas_webhook_token: '', pix_key: '', pix_key_type: 'aleatoria', pix_receiver_name: '', whatsapp_number: '' })
  const [settingsBusy, setSettingsBusy] = useState(false)

  async function loadSettings() {
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('admin-settings', { method: 'GET' })
    if (error) { setResult(`Configurações indisponíveis: ${error.message}`); return }
    setSettings(data)
    setSettingsForm((f) => ({ ...f, pix_key_type: data?.pix_key_type ?? 'aleatoria', pix_receiver_name: data?.pix_receiver_name?.value ?? '', whatsapp_number: data?.whatsapp_number?.value ?? '' }))
  }
  async function saveSetting(field: string, value?: string) {
    if (!supabase) return
    const v = value ?? settingsForm[field] ?? ''
    if (!confirm(v ? `Salvar ${field}? O valor antigo deixa de valer.` : `Limpar ${field}?`)) return
    setSettingsBusy(true)
    const body: Record<string, string> = { [field]: v }
    if (field === 'pix_key') body.pix_key_type = settingsForm.pix_key_type
    const { data, error } = await supabase.functions.invoke('admin-settings', { method: 'POST', body })
    setSettingsBusy(false)
    if (error) { setResult(`Erro ao salvar: ${error.message}`); return }
    setResult(`✅ Salvo.${data?.asaas_test ? ` Teste Asaas: ${data.asaas_test}.` : ''}`)
    setSettingsForm((f) => ({ ...f, [field]: field === 'pix_receiver_name' || field === 'whatsapp_number' ? f[field] : '' }))
    loadSettings()
  }
  async function setPaymentMode(mode: 'asaas' | 'pix_manual') {
    if (!supabase || !settings || settings.payment_mode === mode) return
    // Nunca ativar modo sem configuração completa (checkout ficaria sem receber).
    if (mode === 'asaas' && !settings.asaas_api_key?.configured) { setResult('⚠️ Cadastre a chave API do Asaas antes de ativar o modo Asaas. Nada foi trocado.'); return }
    if (mode === 'pix_manual' && !settings.pix_key?.configured) { setResult('⚠️ Cadastre a chave Pix antes de ativar o Pix manual. Nada foi trocado.'); return }
    if (!confirm(mode === 'asaas'
      ? 'Ativar Asaas (automático)? O checkout passa a gerar Pix pelo Asaas e confirmar sozinho. Os dados do Pix manual ficam guardados.'
      : 'Ativar Pix manual? O checkout mostra a chave Pix da associação e o comprador envia o comprovante no WhatsApp; a confirmação é manual aqui no admin. Os dados do Asaas ficam guardados.')) return
    setSettingsBusy(true)
    const { error } = await supabase.functions.invoke('admin-settings', { method: 'POST', body: { payment_mode: mode } })
    setSettingsBusy(false)
    if (error) { setResult(`Erro ao trocar modo: ${error.message}`); return }
    setResult(mode === 'asaas' ? '✅ Modo ativo: Asaas (automático).' : '✅ Modo ativo: Pix manual + WhatsApp.')
    loadSettings()
  }
  async function confirmPayment(o: EventOrder) {
    if (!supabase || !confirm(`Confirmar pagamento de ${o.name} (${o.amount != null ? formatBRL(o.amount) : ''})? Só confirme depois de ver o comprovante Pix.`)) return
    const { data, error } = await supabase.rpc('confirm_event_order_payment', { p_order: o.id })
    if (error) setResult(`Erro: ${error.message}`)
    else if (!data?.ok) setResult('Sem permissão (só admin).')
    else { setResult(`✅ Pagamento de ${o.name} confirmado.`); load() }
  }

  async function load() {
    if (!supabase) return
    const [evs, ord] = await Promise.all([
      fetchAllEvents().catch((e) => { setResult(e.message); return [] as EventWithTickets[] }),
      supabase.from('event_orders').select('*,events(title,starts_at,venue),ticket_types(name,admits,perks)').order('created_at', { ascending: false }),
    ])
    setEvents(evs)
    const ct = await supabase.from('contact_messages').select('*').order('created_at', { ascending: false })
    setContacts(ct.data ?? [])
    const us = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    // P0 18/12: apagar usuário é soft-delete (deleted_at); sem este filtro
    // o usuário apagado reaparece na lista (causa investigada e provada).
    setUsers((us.data ?? []).filter((u: any) => !u.deleted_at))
    if (ord.error) setResult(ord.error.message)
    setOrders(((ord.data ?? []) as EventOrder[]).filter((o: any) => !o.deleted_at).map((o) => ({ ...o, amount: o.amount == null ? null : Number(o.amount) })))
  }
  useEffect(() => { if (profile && profile.role !== 'member') load() }, [profile])
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), [])

  async function checkin(raw: string, confirmed = false) {
    if (!supabase) return
    const qr = raw.trim().match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0]
    if (!qr) { setResult('Código inválido. Cole o QR completo.'); return }
    if (!confirmed) { setPendingQr(qr); return }
    const { data, error } = await supabase.rpc('checkin_event_order', { p_qr: qr })
    if (error) setResult(error.message)
    else {
      const d = data as any
      setCheckInfo(d)
      setResult(d.ok ? '✅ Entrada liberada' : d.reason === 'already_used' ? '⚠️ QR já usado — entrada negada' : d.reason === 'not_paid' ? '⚠️ Pagamento não confirmado — entrada negada' : '⚠️ QR não encontrado')
    }
    load()
  }

  async function scan() {
    setScanning(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      if (video.current) { video.current.srcObject = stream; await video.current.play() }
      const canvas = document.createElement('canvas')
      const tick = () => {
        if (!video.current || !streamRef.current) return
        const v = video.current
        if (v.videoWidth) {
          canvas.width = v.videoWidth; canvas.height = v.videoHeight
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(v, 0, 0)
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const found = jsQR(img.data, img.width, img.height)
            if (found?.data) { stream.getTracks().forEach((t) => t.stop()); streamRef.current = null; setScanning(false); checkin(found.data); return }
          }
        }
        requestAnimationFrame(tick)
      }
      tick()
    } catch { setScanning(false); setResult('Sem permissão de câmera; digite o código.') }
  }

  function editEvent(e: EventWithTickets) {
    setEditingId(e.id)
    setEv({ title: e.title, slug: e.slug, description: e.description, starts_at: toLocalInput(e.starts_at), ends_at: e.ends_at ? toLocalInput(e.ends_at) : '', venue: e.venue, cover_url: e.cover_url ?? '', expires_at: e.expires_at ? toLocalInput(e.expires_at) : '', rules: e.rules, status: e.status })
    setTiers(e.ticket_types.map((t) => ({ id: t.id, name: t.name, description: t.description, perks: t.perks.join('\n'), price: String(t.price), capacity: String(t.capacity), admits: String(t.admits), active: t.active })))
    setTab('events'); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function newEvent() {
    setEditingId(null)
    setEv({ title: '', slug: '', description: '', starts_at: '', ends_at: '', venue: '', cover_url: '', expires_at: '', rules: 'Documento com foto na entrada. QR Code único por compra.', status: 'draft' })
    setTiers([
      { name: 'Solteiro', description: 'Entrada individual', perks: 'Entrada no evento\nQR Code da compra', price: '29.90', capacity: '100', admits: '1', active: true },
      { name: 'Casal', description: 'Entrada para 2 pessoas', perks: 'Entrada para 2 pessoas\nQR Code único do casal', price: '54.90', capacity: '100', admits: '2', active: true },
      { name: 'VIP', description: 'Experiência VIP', perks: 'Entrada no evento\nComidas exclusivas\nBebidas exclusivas\nQR Code da compra', price: '129.90', capacity: '30', admits: '1', active: true },
    ])
  }

  async function saveEvent(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !isAdmin) return
    setSaving(true); setResult('')
    try {
      const payload = {
        title: ev.title.trim(), slug: slugify(ev.slug || ev.title), description: ev.description.trim(),
        starts_at: new Date(ev.starts_at).toISOString(), ends_at: ev.ends_at ? new Date(ev.ends_at).toISOString() : null,
        venue: ev.venue.trim() || 'Local a confirmar', cover_url: ev.cover_url.trim() || null, expires_at: ev.expires_at ? new Date(ev.expires_at).toISOString() : new Date(new Date(ev.starts_at).getTime()+864e5).toISOString(), rules: ev.rules.trim(), status: ev.status,
        updated_at: new Date().toISOString(),
      }
      let eventId = editingId
      if (eventId) {
        const { error } = await supabase.from('events').update(payload).eq('id', eventId)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('events').insert({ ...payload, created_by: user?.id }).select('id').single()
        if (error) throw error
        eventId = data.id
      }
      const existing = events.find((x) => x.id === eventId)?.ticket_types ?? []
      const keptIds = new Set<string>()
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i]
        const row = {
          event_id: eventId, name: t.name.trim(), description: t.description.trim(),
          perks: t.perks.split('\n').map((p) => p.trim()).filter(Boolean),
          price: Number(String(t.price).replace(',', '.')), capacity: Number(t.capacity),
          admits: Number(t.admits), active: t.active, sort_order: i + 1, updated_at: new Date().toISOString(),
        }
        if (!row.name || !(row.price > 0) || !(row.capacity > 0)) throw new Error(`Confira o ingresso ${i + 1}: nome, preço e capacidade.`)
        if (t.id) {
          keptIds.add(t.id)
          const { error } = await supabase.from('ticket_types').update(row).eq('id', t.id)
          if (error) throw error
        } else {
          const { data, error } = await supabase.from('ticket_types').insert(row).select('id').single()
          if (error) throw error
          keptIds.add(data.id)
        }
      }
      for (const old of existing) {
        if (!keptIds.has(old.id)) {
          const { error } = await supabase.from('ticket_types').delete().eq('id', old.id)
          if (error) throw new Error(`Não deu para apagar "${old.name}" (provavelmente já tem compras). Desative em vez de apagar.`)
        }
      }
      setResult(editingId ? '✅ Evento atualizado no banco.' : '✅ Novo evento criado no banco.')
      await load(); if (!editingId) newEvent()
    } catch (err) { setResult(err instanceof Error ? err.message : 'Erro ao salvar evento.') }
    setSaving(false)
  }

  async function archiveOrder(o: EventOrder, archived: boolean) {
    if (!supabase) return
    const { data, error } = await supabase.rpc('set_order_archived', { p_order: o.id, p_archived: archived })
    if (error) setResult(`Erro: ${error.message}`)
    else if (!data?.ok) setResult('Sem permissão (só admin).')
    else { setResult(archived ? `📦 ${o.name} arquivado.` : `↩️ ${o.name} desarquivado.`); load() }
  }
  async function deleteOrder(o: EventOrder) {
    if (!supabase || !confirm(`Apagar o cadastro de ${o.name}?\n\nSome do admin, o QR é invalidado e no histórico do usuário aparece "Removido pela organização". Pedido pago não é reembolsado por aqui.`)) return
    const { data, error } = await supabase.rpc('delete_event_order', { p_order: o.id })
    if (error) setResult(`Erro: ${error.message}`)
    else if (!data?.ok) setResult('Sem permissão (só admin).')
    else { setResult(`🗑️ Cadastro de ${o.name} apagado.`); load() }
  }
  async function archiveContact(c: any, archived: boolean) {
    if (!supabase) return
    const { error } = await supabase.from('contact_messages').update({ status: archived ? 'archived' : 'read' }).eq('id', c.id)
    setResult(error ? `Erro: ${error.message}` : archived ? `📦 Contato de ${c.name} arquivado.` : `↩️ Contato de ${c.name} desarquivado.`)
    load()
  }
  async function deleteContact(c: any) {
    if (!supabase || !confirm(`Apagar a mensagem de ${c.name}? Não tem volta.`)) return
    const { error } = await supabase.from('contact_messages').delete().eq('id', c.id)
    setResult(error ? `Erro: ${error.message}` : `🗑️ Mensagem de ${c.name} apagada.`)
    load()
  }
  async function archiveUser(u: any, archived: boolean) {
    if (!supabase) return
    const { data, error } = await supabase.rpc('set_user_archived', { p_user: u.id, p_archived: archived })
    if (error) setResult(`Erro: ${error.message}`)
    else if (!data?.ok) setResult(data?.reason === 'self' ? 'Você não pode arquivar você mesmo.' : 'Sem permissão.')
    else { setResult(archived ? `📦 Usuário ${u.email} arquivado.` : `↩️ Usuário ${u.email} desarquivado.`); load() }
  }
  async function deleteUser(u: any) {
    if (!supabase || !confirm(`Apagar o usuário ${u.email}?\n\nSome do admin e perde papel de equipe/admin. A conta de login continua existindo.`)) return
    const { data, error } = await supabase.rpc('delete_user_profile', { p_user: u.id })
    if (error) setResult(`Erro: ${error.message}`)
    else if (!data?.ok) setResult(data?.reason === 'self' ? 'Você não pode apagar você mesmo.' : 'Sem permissão.')
    else { setResult(`🗑️ Usuário ${u.email} apagado.`); load() }
  }

  async function deleteEvent(e: EventWithTickets) {
    if (!supabase || !confirm(`Apagar o evento "${e.title}"? Isso só funciona se não houver compras.`)) return
    const { error } = await supabase.from('events').delete().eq('id', e.id)
    setResult(error ? `Não deu para apagar: ${error.message}` : '✅ Evento apagado.')
    load()
  }

  const filtered = useMemo(() => orders.filter((o) =>
    (showArchived ? Boolean((o as any).archived_at) : !(o as any).archived_at) &&
    (eventFilter === 'all' || o.event_id === eventFilter) &&
    [o.name, o.companion_name || '', o.email, o.phone || '', o.ticket_types?.name || '', o.events?.title || '']
      .join(' ').toLowerCase().includes(q.trim().toLowerCase())), [orders, eventFilter, q, showArchived])
  const scoped = eventFilter === 'all' ? orders : orders.filter((o) => o.event_id === eventFilter)
  const paid = scoped.filter((o) => o.status === 'pago')
  const inside = paid.filter((o) => o.checked_at)
  const people = (list: EventOrder[]) => list.reduce((s, o) => s + (o.ticket_types?.admits || 1), 0)

  if (loading || profileLoading) return <section className="container-x py-32">Carregando…</section>
  if (!user) return <section className="container-x py-32 text-center"><h1 className="text-3xl font-black">Painel da equipe</h1><Link className="btn-primary mt-6" to="/entrar">Entrar</Link></section>
  if (!profile || profile.role === 'member') return <section className="container-x py-32 text-center">
    <XCircle className="mx-auto text-brand-red" /><h1 className="mt-3 text-3xl font-black">Sem acesso de equipe</h1>
    <p className="text-slate-500">Um administrador precisa promover seu perfil para team/admin no banco.</p></section>

  return <section className="bg-sand py-28"><div className="container-x">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow">Administração AIHB/SC</p>
        <h1 className="mt-1 text-4xl font-black text-navy-950">Painel do evento</h1>
        <p className="mt-2 text-slate-600">{scoped.length} cadastrados · {paid.length} compras pagas ({people(paid)} pessoas) · {inside.length} check-ins ({people(inside)} dentro)</p></div>
      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto [&>button]:justify-center [&>button]:!px-3 [&>button]:text-sm">
        <button className={tab === 'guests' ? 'btn-primary' : 'btn-dark'} onClick={() => setTab('guests')}><Users size={16} /> Cadastrados</button>
        <button className={tab === 'events' ? 'btn-primary' : 'btn-dark'} onClick={() => setTab('events')}><Plus size={16} /> Eventos</button>
        <button className={tab === 'contacts' ? 'btn-primary' : 'btn-dark'} onClick={() => setTab('contacts')}>Contatos ({contacts.length})</button>
        <button className={tab === 'users' ? 'btn-primary' : 'btn-dark'} onClick={() => setTab('users')}>Usuários ({users.length})</button>
        {isAdmin && <button className={tab === 'settings' ? 'btn-primary' : 'btn-dark'} onClick={() => { setTab('settings'); loadSettings() }}><Settings size={16} /> Configurações</button>}
      </div>
    </div>
    {result && <p className="mt-6 rounded-3xl bg-white p-4 font-semibold text-navy-950 shadow-sm">{result}</p>}
    {checkInfo?.name && <article className={`mt-4 rounded-[2rem] border-2 p-6 ${checkInfo.ok ? 'border-emerald-300 bg-emerald-50' : 'border-amber-300 bg-amber-50'}`}>
      <h3 className="text-2xl font-black text-navy-950">{checkInfo.name}{checkInfo.companion_name ? ` + ${checkInfo.companion_name}` : ''}</h3>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-bold text-slate-500">Evento</dt><dd className="font-semibold">{checkInfo.event} · {checkInfo.event_starts_at ? formatDateTime(checkInfo.event_starts_at) : ''} · {checkInfo.venue}</dd></div>
        <div><dt className="font-bold text-slate-500">Ingresso</dt><dd className="font-semibold">{checkInfo.ticket} · {checkInfo.admits} pessoa(s){checkInfo.amount != null ? ` · ${formatBRL(Number(checkInfo.amount))}` : ''}</dd></div>
        <div><dt className="font-bold text-slate-500">E-mail / WhatsApp</dt><dd className="font-semibold">{checkInfo.email} · {checkInfo.phone || 'sem telefone'}</dd></div>
        <div><dt className="font-bold text-slate-500">Documento</dt><dd className="font-semibold">{checkInfo.cpf ? `CPF ${checkInfo.cpf}` : checkInfo.passport ? `Passaporte ${checkInfo.passport}` : 'não informado'}</dd></div>
        <div><dt className="font-bold text-slate-500">Pagamento</dt><dd className="font-semibold">{String(checkInfo.status).toUpperCase()} · compra {checkInfo.created_at ? formatDateTime(checkInfo.created_at) : ''}</dd></div>
        <div><dt className="font-bold text-slate-500">Check-in</dt><dd className="font-semibold">{checkInfo.checked_at ? formatDateTime(checkInfo.checked_at) : 'ainda não'}</dd></div>
        {!!checkInfo.perks?.length && <div><dt className="font-bold text-slate-500">Benefícios</dt><dd className="font-semibold">{checkInfo.perks.join(' · ')}</dd></div>}
        <div><dt className="font-bold text-slate-500">QR</dt><dd className="break-all font-mono text-xs font-semibold">{checkInfo.qr_code}</dd></div>
      </dl>
    </article>}

    {pendingQr && <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4">
      <div className="w-full max-w-sm rounded-[2rem] bg-white p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl">✓</div>
        <h2 className="mt-4 text-2xl font-black text-navy-950">Confirmar check-in?</h2>
        <p className="mt-2 text-slate-600">QR lido com sucesso. Validar a entrada desta pessoa agora? O QR só funciona uma vez.</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button className="btn-dark !py-3" onClick={() => setPendingQr(null)}>Cancelar</button>
          <button className="btn-primary !bg-emerald-600 !py-3" onClick={() => { const q = pendingQr; setPendingQr(null); checkin(q, true) }}>Validar entrada</button>
        </div>
      </div>
    </div>}
    {tab === 'guests' && <>
      <div className="card mt-8"><h2 className="font-black">Validar entrada na porta (QR)</h2>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input className="input" placeholder="Cole o código QR (UUID)" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn-primary" onClick={() => checkin(code)}><CheckCircle2 size={17} /> Check-in</button>
          <button className="btn-dark" onClick={scan}><Camera size={17} /> Câmera</button>
        </div>
        {scanning && <video ref={video} className="mt-4 max-h-80 w-full rounded-3xl bg-black object-cover" muted playsInline />}
      </div>

      <div className="card mt-6">
        <div className="grid gap-3 lg:grid-cols-[1fr_320px_auto]">
          <div className="flex gap-2"><Search className="mt-3 shrink-0 text-slate-400" />
            <input className="input" placeholder="Buscar por nome, acompanhante, e-mail ou WhatsApp…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
            <option value="all">Todos os eventos</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
          <button className={showArchived ? 'btn-primary' : 'btn-dark'} onClick={() => setShowArchived(!showArchived)}>
            <Archive size={15} /> {showArchived ? 'Voltar à lista' : `Arquivados (${orders.filter((o) => (o as any).archived_at).length})`}</button>
          <button className="btn-dark" onClick={() => {
            const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
            const csv = 'nome,acompanhante,email,telefone,evento,ingresso,valor,status,checkin\n' + filtered.map((o) =>
              [o.name, o.companion_name, o.email, o.phone, o.events?.title, o.ticket_types?.name, o.amount, o.status, o.checked_at].map(esc).join(',')).join('\n')
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'cadastrados-aihbsc.csv'; a.click()
          }}>CSV</button>
        </div>
        <div className="mt-5 divide-y">
          {filtered.map((o) => <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0"><strong>{o.name}{o.companion_name ? ` + ${o.companion_name}` : ''}</strong>
              <p className="text-sm text-slate-500">{o.email} · {o.phone || 'sem telefone'} · {o.ticket_types?.name || 'Ingresso'}{o.amount != null ? ` · ${formatBRL(o.amount)}` : ''}</p>
              <p className="text-xs text-slate-400">{o.events?.title || ''} · cadastro {formatDateTime(o.created_at)}</p></div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${o.checked_at ? 'bg-emerald-100 text-emerald-800' : o.status === 'pago' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {o.checked_at ? 'DENTRO' : o.status.toUpperCase()}</span>
            <div className="flex flex-wrap gap-2">
              {o.phone && <a className="btn-dark !px-4 !py-2" target="_blank" rel="noreferrer" href={`https://wa.me/${o.phone.replace(/\D/g,'')}`}>WhatsApp</a>}
              <a className="btn-dark !px-4 !py-2" href={`mailto:${o.email}`}>E-mail</a>
              <button className="btn-dark !px-4 !py-2" onClick={() => navigator.clipboard.writeText(o.qr_code)}>Copiar QR</button>
              {isAdmin && o.status !== 'pago' && !o.checked_at && <button className="btn-primary !bg-emerald-600 !px-4 !py-2" onClick={() => confirmPayment(o)}>Confirmar pagamento</button>}
              {o.status === 'pago' && !o.checked_at && <button className="btn-primary !px-4 !py-2" onClick={() => checkin(o.qr_code)}>Check-in</button>}
              {o.checked_at && <span className="rounded-full bg-emerald-100 px-4 py-2 text-sm font-bold text-emerald-800">Dentro ✓</span>}
              {isAdmin && ((o as any).archived_at
                ? <button className="btn-dark !px-4 !py-2" onClick={() => archiveOrder(o, false)}><ArchiveRestore size={15} /> Desarquivar</button>
                : <button className="btn-dark !px-4 !py-2" onClick={() => archiveOrder(o, true)}><Archive size={15} /> Arquivar</button>)}
              {isAdmin && <button className="btn-dark !bg-brand-red !px-4 !py-2" onClick={() => deleteOrder(o)}><Trash2 size={15} /> Apagar</button>}
            </div>
          </div>)}
          {!filtered.length && <p className="py-6 text-slate-500">{showArchived ? 'Nenhum arquivado.' : 'Nenhum cadastrado encontrado.'}</p>}
        </div>
      </div>
    </>}

    {tab === 'contacts' && <div className="mt-8 grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-slate-600">Notificações e mensagens de contato. Arquive ou apague livremente.</p>
        <button className={showArchivedContacts ? 'btn-primary !px-3 !py-2' : 'btn-dark !px-3 !py-2'} onClick={() => setShowArchivedContacts(!showArchivedContacts)}>
          <Archive size={14} /> {showArchivedContacts ? 'Voltar à lista' : `Arquivados (${contacts.filter((c) => c.status === 'archived').length})`}</button>
      </div>
      {contacts.filter((c) => showArchivedContacts ? c.status === 'archived' : c.status !== 'archived').length === 0 && <p className="card text-slate-600">{showArchivedContacts ? 'Nenhum arquivado.' : 'Nenhuma mensagem de contato ainda.'}</p>}
      {contacts.filter((c) => showArchivedContacts ? c.status === 'archived' : c.status !== 'archived').map((c) => <article key={c.id} className="card contato-card">
        <div className="flex flex-wrap items-start justify-between gap-3 contato-head">
          <div className="contato-titulo"><h3 className="text-lg font-black text-navy-950">{c.name}</h3>
          <p className="text-sm text-slate-500">{c.subject} · {formatDateTime(c.created_at)}</p></div>
          <div className="flex gap-2 contato-acoes">
            {c.phone && <a className="btn-primary !bg-emerald-600 !px-4 !py-2" target="_blank" rel="noreferrer" href={`https://wa.me/${String(c.phone).replace(/\D/g,'').replace(/^(?!55)/,'55')}?text=${encodeURIComponent('Olá '+c.name+', aqui é a AIHB/SC. Recebemos sua mensagem: '+c.subject)}`}>WhatsApp</a>}
            <a className="btn-dark !px-4 !py-2" href={`mailto:${c.email}?subject=${encodeURIComponent('AIHB/SC — '+c.subject)}`}>E-mail</a>
            {isAdmin && (c.status === 'archived'
              ? <button className="btn-dark !px-4 !py-2" onClick={() => archiveContact(c, false)}><ArchiveRestore size={14} /> Desarquivar</button>
              : <button className="btn-dark !px-4 !py-2" onClick={() => archiveContact(c, true)}><Archive size={14} /> Arquivar</button>)}
            {isAdmin && <button className="btn-dark !bg-brand-red !px-4 !py-2" onClick={() => deleteContact(c)}><Trash2 size={14} /> Apagar</button>}
          </div>
        </div>
        <p className="mt-3 whitespace-pre-wrap leading-7 text-slate-700 contato-msg">{c.message}</p>
        <p className="mt-3 text-sm text-slate-500 contato-email">{c.email}{c.phone ? ' · ' + c.phone : ''}</p>
      </article>)}
    </div>}
    {tab === 'users' && <div className="mt-8 grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-slate-600">Todos os usuários do sistema. Promova quem deve ser <strong>administrador</strong> ou equipe de check-in. Arquive ou apague livremente.</p>
        <button className={showArchivedUsers ? 'btn-primary !px-3 !py-2' : 'btn-dark !px-3 !py-2'} onClick={() => setShowArchivedUsers(!showArchivedUsers)}>
          <Archive size={14} /> {showArchivedUsers ? 'Voltar à lista' : `Arquivados (${users.filter((u) => u.archived_at).length})`}</button>
      </div>
      {users.filter((u) => showArchivedUsers ? Boolean(u.archived_at) : !u.archived_at).map((u) => <article key={u.id} className="card flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0"><h3 className="font-black text-navy-950">{u.full_name || u.name || 'Sem nome'}</h3>
        <p className="break-all text-sm text-slate-500">{u.email} · desde {u.created_at ? formatDateTime(u.created_at) : ''}</p></div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase">{u.role}</span>
          {(['member','team','admin'] as const).map((r) => <button key={r} disabled={u.role === r} className={r === 'admin' ? 'btn-primary !px-3 !py-2 disabled:opacity-40' : 'btn-dark !px-3 !py-2 disabled:opacity-40'}
            onClick={async () => { if (!supabase) return; const { data, error } = await supabase.rpc('set_user_role', { p_user: u.id, p_role: r }); if (error) setResult(error.message); else if (!data?.ok) setResult('Sem permissão.'); else { setResult((u.email) + ' agora é ' + r); load() } }}>
            {r === 'admin' ? 'Tornar admin' : r === 'team' ? 'Equipe' : 'Membro'}</button>)}
          {isAdmin && (u.archived_at
            ? <button className="btn-dark !px-3 !py-2" onClick={() => archiveUser(u, false)}><ArchiveRestore size={14} /> Desarquivar</button>
            : <button className="btn-dark !px-3 !py-2" onClick={() => archiveUser(u, true)}><Archive size={14} /> Arquivar</button>)}
          {isAdmin && <button className="btn-dark !bg-brand-red !px-3 !py-2" onClick={() => deleteUser(u)}><Trash2 size={14} /> Apagar</button>}
        </div>
      </article>)}
    </div>}
    {tab === 'settings' && isAdmin && <div className="mt-8 grid gap-6">
      {!settings ? <p className="card text-slate-600">Carregando configurações de pagamento…</p> : <>
      <div className="card">
        <h2 className="text-2xl font-black text-navy-950">Modo de pagamento ativo</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Troque à vontade: os dados do modo inativo ficam guardados, nada é apagado. Modo sem configuração completa não ativa, para o checkout nunca ficar sem receber.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button disabled={settingsBusy} onClick={() => setPaymentMode('asaas')}
            className={`rounded-3xl border-2 p-5 text-left transition disabled:opacity-60 ${settings.payment_mode === 'asaas' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
            <strong className="text-lg font-black text-navy-950">Asaas (automático){settings.payment_mode === 'asaas' ? ' · ATIVO ✓' : ''}</strong>
            <span className="mt-1 block text-sm text-slate-600">Checkout gera QR Pix pelo Asaas e confirma sozinho pelo webhook.</span>
            <span className="mt-2 block text-xs font-bold">{settings.asaas_api_key?.configured ? `Chave API configurada (${settings.asaas_api_key.hint})` : 'Chave API NÃO configurada'} · {settings.asaas_webhook_token?.configured ? `Webhook configurado (${settings.asaas_webhook_token.hint})` : 'Webhook NÃO configurado'}</span>
          </button>
          <button disabled={settingsBusy} onClick={() => setPaymentMode('pix_manual')}
            className={`rounded-3xl border-2 p-5 text-left transition disabled:opacity-60 ${settings.payment_mode === 'pix_manual' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
            <strong className="text-lg font-black text-navy-950">Pix manual + WhatsApp{settings.payment_mode === 'pix_manual' ? ' · ATIVO ✓' : ''}</strong>
            <span className="mt-1 block text-sm text-slate-600">Checkout mostra a chave Pix da associação; comprador envia comprovante no WhatsApp e o admin confirma em Cadastrados.</span>
            <span className="mt-2 block text-xs font-bold">{settings.pix_key?.configured ? `Chave Pix configurada (${settings.pix_key.hint})` : 'Chave Pix NÃO configurada'}{settings.pix_receiver_name?.value ? ` · Recebedor: ${settings.pix_receiver_name.value}` : ''}</span>
          </button>
        </div>
      </div>
      <div className="card">
        <h3 className="text-lg font-black text-navy-950">Asaas</h3>
        <p className="mt-1 text-sm text-slate-600">Segredos nunca aparecem inteiros aqui, só a dica dos últimos dígitos.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-bold">Chave API Asaas {settings.asaas_api_key?.configured ? `(configurada ${settings.asaas_api_key.hint})` : '(não configurada)'}
            <input type="password" autoComplete="off" className="input mt-2 font-normal" placeholder="Cole a chave nova para substituir" value={settingsForm.asaas_api_key} onChange={(e) => setSettingsForm({ ...settingsForm, asaas_api_key: e.target.value })} /></label>
          <label className="block text-sm font-bold">Token do webhook Pix {settings.asaas_webhook_token?.configured ? `(configurado ${settings.asaas_webhook_token.hint})` : '(não configurado)'}
            <input type="password" autoComplete="off" className="input mt-2 font-normal" placeholder="Cole o token novo para substituir" value={settingsForm.asaas_webhook_token} onChange={(e) => setSettingsForm({ ...settingsForm, asaas_webhook_token: e.target.value })} /></label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button disabled={settingsBusy || !settingsForm.asaas_api_key} className="btn-primary !px-4 !py-2 disabled:opacity-50" onClick={() => saveSetting('asaas_api_key')}>Salvar chave API</button>
          <button disabled={settingsBusy || !settingsForm.asaas_webhook_token} className="btn-primary !px-4 !py-2 disabled:opacity-50" onClick={() => saveSetting('asaas_webhook_token')}>Salvar token webhook</button>
        </div>
      </div>
      <div className="card">
        <h3 className="text-lg font-black text-navy-950">Pix manual</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-bold">Chave Pix {settings.pix_key?.configured ? `(configurada ${settings.pix_key.hint})` : '(não configurada)'}
            <input autoComplete="off" className="input mt-2 font-normal" placeholder="Cole a chave nova para substituir" value={settingsForm.pix_key} onChange={(e) => setSettingsForm({ ...settingsForm, pix_key: e.target.value })} /></label>
          <label className="block text-sm font-bold">Tipo da chave
            <select className="input mt-2 font-normal" value={settingsForm.pix_key_type} onChange={(e) => setSettingsForm({ ...settingsForm, pix_key_type: e.target.value })}>
              <option value="aleatoria">Aleatória</option><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="telefone">Telefone</option>
            </select></label>
          <label className="block text-sm font-bold">Nome do recebedor
            <input className="input mt-2 font-normal" value={settingsForm.pix_receiver_name} onChange={(e) => setSettingsForm({ ...settingsForm, pix_receiver_name: e.target.value })} /></label>
          <label className="block text-sm font-bold">WhatsApp dos comprovantes (DDI+DDD+número)
            <input className="input mt-2 font-normal" value={settingsForm.whatsapp_number} onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })} /></label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button disabled={settingsBusy || !settingsForm.pix_key} className="btn-primary !px-4 !py-2 disabled:opacity-50" onClick={() => saveSetting('pix_key')}>Salvar chave Pix</button>
          <button disabled={settingsBusy} className="btn-dark !px-4 !py-2 disabled:opacity-50" onClick={() => saveSetting('pix_receiver_name')}>Salvar recebedor</button>
          <button disabled={settingsBusy} className="btn-dark !px-4 !py-2 disabled:opacity-50" onClick={() => saveSetting('whatsapp_number')}>Salvar WhatsApp</button>
        </div>
      </div>
      </>}
    </div>}
    {tab === 'events' && <>
      {!isAdmin && <p className="mt-8 rounded-3xl bg-amber-50 p-5 font-semibold text-amber-900">Você é da equipe (check-in). Criar/editar eventos é só para administradores.</p>}
      {isAdmin && <form onSubmit={saveEvent} className="card mt-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-black text-navy-950">{editingId ? 'Editar evento' : 'Criar novo evento'}</h2>
          {editingId && <button type="button" className="btn-dark" onClick={newEvent}><Plus size={16} /> Novo evento</button>}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-bold">Título *<input required className="input mt-2 font-normal" value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value, slug: editingId ? ev.slug : slugify(e.target.value) })} /></label>
          <label className="block text-sm font-bold">Link (slug)<input className="input mt-2 font-normal" value={ev.slug} onChange={(e) => setEv({ ...ev, slug: slugify(e.target.value) })} /></label>
          <label className="block text-sm font-bold">Data e hora *<input required type="datetime-local" className="input mt-2 font-normal" value={ev.starts_at} onChange={(e) => setEv({ ...ev, starts_at: e.target.value })} /></label>
          <label className="block text-sm font-bold">Término<input type="datetime-local" className="input mt-2 font-normal" value={ev.ends_at} onChange={(e) => setEv({ ...ev, ends_at: e.target.value })} /></label>
          <label className="block text-sm font-bold">Local<input className="input mt-2 font-normal" value={ev.venue} onChange={(e) => setEv({ ...ev, venue: e.target.value })} placeholder="Local a confirmar" /></label>
          <label className="block text-sm font-bold">Status<select className="input mt-2 font-normal" value={ev.status} onChange={(e) => setEv({ ...ev, status: e.target.value as EventStatus })}>
            <option value="draft">Rascunho</option><option value="published">Publicado</option><option value="cancelled">Cancelado</option><option value="finished">Encerrado</option><option value="archived">Arquivado</option></select></label>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-bold">Capa do evento (link ou upload)<input className="input mt-2 font-normal" value={ev.cover_url} onChange={(e) => setEv({ ...ev, cover_url: e.target.value })} placeholder="https://… ou /capa-evento.jpg" />
            <input type="file" accept="image/*" className="mt-3 block w-full text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (!f || !supabase) return; const path = Date.now() + '-' + f.name.replace(/[^a-zA-Z0-9.]/g, '-'); const up = await supabase.storage.from('event-covers').upload(path, f, { upsert: true }); if (up.error) { setResult(up.error.message); return } const pub = supabase.storage.from('event-covers').getPublicUrl(path); setEv((v) => ({ ...v, cover_url: pub.data.publicUrl })); setResult('Capa enviada. Salve o evento.') }} />{ev.cover_url && <img src={ev.cover_url} alt="Capa do evento" className="mt-3 h-36 w-full rounded-2xl object-cover" />}</label>
          <label className="block text-sm font-bold">Expira / arquiva em<input type="datetime-local" className="input mt-2 font-normal" value={ev.expires_at} onChange={(e) => setEv({ ...ev, expires_at: e.target.value })} /><span className="mt-1 block text-xs font-normal text-slate-500">Vazio = arquiva automaticamente 1 dia depois do evento.</span></label>
        </div>
        <label className="block text-sm font-bold">Descrição<textarea className="input mt-2 font-normal" rows={3} value={ev.description} onChange={(e) => setEv({ ...ev, description: e.target.value })} /></label>
        <label className="block text-sm font-bold">Regras<textarea className="input mt-2 font-normal" rows={2} value={ev.rules} onChange={(e) => setEv({ ...ev, rules: e.target.value })} /></label>
        <h3 className="text-lg font-black text-navy-950">Ingressos deste evento</h3>
        {tiers.map((t, i) => <div key={i} className="rounded-3xl border border-slate-200 p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm font-bold">Nome *<input required className="input mt-2 font-normal" value={t.name} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /></label>
            <label className="block text-sm font-bold">Preço R$ *<input required inputMode="decimal" className="input mt-2 font-normal" value={t.price} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} /></label>
            <label className="block text-sm font-bold">Capacidade *<input required type="number" min={1} className="input mt-2 font-normal" value={t.capacity} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, capacity: e.target.value } : x))} /></label>
            <label className="block text-sm font-bold">Pessoas por ingresso<input type="number" min={1} max={20} className="input mt-2 font-normal" value={t.admits} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, admits: e.target.value } : x))} /></label>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-bold">Descrição<input className="input mt-2 font-normal" value={t.description} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} /></label>
            <label className="block text-sm font-bold">Benefícios (um por linha)<textarea className="input mt-2 font-normal" rows={3} value={t.perks} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, perks: e.target.value } : x))} /></label>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-[#d71920]" checked={t.active} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, active: e.target.checked } : x))} /> Ativo para venda</label>
            <button type="button" className="font-bold text-brand-red" onClick={() => setTiers(tiers.filter((_, j) => j !== i))}><Trash2 className="mr-1 inline" size={16} /> Remover</button>
          </div>
        </div>)}
        <button type="button" className="btn-dark" onClick={() => setTiers([...tiers, emptyTier()])}><Plus size={16} /> Adicionar ingresso</button>
        <button disabled={saving} className="btn-primary w-full !py-4 disabled:opacity-60"><Save size={17} /> {saving ? 'Salvando no banco…' : editingId ? 'Salvar evento' : 'Criar evento no banco'}</button>
      </form>}

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {events.map((e) => <article key={e.id} className="card">
          <div className="flex items-start justify-between gap-3">
            <div><h3 className="text-xl font-black text-navy-950">{e.title}</h3>
              <p className="mt-1 text-sm text-slate-500">{formatDateTime(e.starts_at)} · {e.venue}</p></div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{e.status}</span>
          </div>
          <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
            {e.ticket_types.map((t: TicketType) => <li key={t.id} className="flex justify-between gap-3">
              <span>{t.name}{t.active ? '' : ' (inativo)'} · {t.sold}/{t.capacity} vendidos</span><strong>{formatBRL(t.price)}</strong></li>)}
          </ul>
          <p className="mt-3 text-sm text-slate-500">{orders.filter((o) => o.event_id === e.id).length} cadastrados</p>
          {isAdmin && <div className="mt-5 flex gap-3">
            <button className="btn-primary !px-4 !py-2" onClick={() => editEvent(e)}><Pencil size={15} /> Editar</button>
            <button className="btn-dark !px-4 !py-2" onClick={() => deleteEvent(e)}><Trash2 size={15} /> Apagar</button>
            <Link className="btn-dark !px-4 !py-2" to={`/ingressos?evento=${e.slug}`}>Ver venda</Link>
          </div>}
        </article>)}
      </div>
    </>}
  </div></section>
}
