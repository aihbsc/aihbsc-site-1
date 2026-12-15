import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { CalendarDays, CheckCircle2, LogOut, MapPin, ShieldCheck, Ticket } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { formatBRL, formatDateTime, type EventOrder } from '../lib/events'

const statusLabel: Record<string, string> = {
  pendente: 'Pendente de pagamento', pago: 'Pago', cancelado: 'Cancelado', reembolsado: 'Reembolsado',
}

export default function Account() {
  const { user, profile, loading, signOut } = useAuth()
  const [orders, setOrders] = useState<EventOrder[]>([])
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!user || !supabase) return
    ;(async () => {
      // Vincula compras feitas como visitante com o mesmo e-mail confirmado.
      await supabase.rpc('claim_my_event_orders')
      const { data, error } = await supabase.from('event_orders')
        .select('*,events(title,starts_at,venue),ticket_types(name,admits,perks)')
        .eq('user_id', user.id).order('created_at', { ascending: false })
      if (error) setError(error.message)
      setOrders(((data ?? []) as EventOrder[]).map((o) => ({ ...o, amount: o.amount == null ? null : Number(o.amount) })))
      setLoaded(true)
    })()
  }, [user])

  if (loading) return <section className="container-x py-32">Carregando…</section>
  if (!user) return <section className="container-x py-32 text-center">
    <h1 className="text-3xl font-black">Entre para ver seu painel</h1>
    <p className="mt-3 text-slate-500">Suas compras e QR Codes ficam salvos no banco, ligados à sua conta.</p>
    <Link className="btn-primary mt-6" to="/entrar">Entrar / criar conta</Link></section>

  return <section className="bg-sand/60 py-28"><div className="container-x">
    <div className="card flex flex-wrap items-center gap-5">
      {profile?.avatar_url && <img src={profile.avatar_url} className="h-20 w-20 rounded-full object-cover" alt="" />}
      <div className="min-w-0 flex-1">
        <p className="eyebrow">Meu painel</p>
        <h1 className="mt-1 text-3xl font-black text-navy-950">{profile?.full_name || 'Membro AIHB/SC'}</h1>
        <p className="text-slate-500">{user.email} · perfil {profile?.role || 'member'}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link className="btn-primary" to="/ingressos"><Ticket size={16} /> Comprar ingressos</Link>
        {profile && profile.role !== 'member' && <Link className="btn-dark" to="/admin"><ShieldCheck size={16} /> Painel admin</Link>}
        <button className="btn-dark" onClick={signOut}><LogOut size={16} /> Sair</button>
      </div>
    </div>

    <h2 className="mt-12 text-3xl font-black text-navy-950">Minhas compras</h2>
    {error && <p className="mt-4 rounded-3xl bg-red-50 p-5 font-bold text-brand-red-dark">{error}</p>}
    {!loaded && !error && <p className="mt-4 text-slate-500">Carregando compras do banco…</p>}
    {loaded && !orders.length && <div className="card mt-6 text-center">
      <Ticket className="mx-auto text-slate-300" size={44} />
      <p className="mt-4 font-bold text-navy-950">Nenhuma compra ainda.</p>
      <p className="mt-1 text-sm text-slate-500">Comprou como visitante? Use o mesmo e-mail da compra nesta conta para vincular.</p>
      <Link className="btn-primary mt-6" to="/eventos">Ver eventos</Link></div>}

    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      {orders.map((o) => <article key={o.id} className="card flex flex-col gap-5 sm:flex-row">
        <div className="shrink-0 rounded-3xl border border-slate-200 bg-white p-4 text-center">
          <QRCodeSVG value={o.qr_code} size={132} />
          <p className="mt-2 max-w-[150px] break-all font-mono text-[10px] font-bold text-slate-500">{o.qr_code}</p>
        </div>
        <div className="min-w-0 flex-1">
          <span className={`rounded-full px-3 py-1 text-xs font-black ${o.checked_at ? 'bg-emerald-100 text-emerald-800' : o.status === 'pago' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
            {o.checked_at ? 'Check-in feito' : statusLabel[o.status] || o.status}
          </span>
          <h3 className="mt-3 text-xl font-black text-navy-950">{o.events?.title || 'Evento AIHB/SC'}</h3>
          <p className="mt-1 text-sm font-bold text-brand-red">{o.ticket_types?.name || 'Ingresso'}{o.amount != null ? ` · ${formatBRL(o.amount)}` : ''}</p>
          <p className="mt-2 space-y-1 text-sm text-slate-600">
            {o.events && <span className="flex items-center gap-2"><CalendarDays size={15} /> {formatDateTime(o.events.starts_at)}</span>}
            {o.events && <span className="flex items-center gap-2"><MapPin size={15} /> {o.events.venue}</span>}
            <span className="block">Titular: {o.name}{o.companion_name ? ` + ${o.companion_name}` : ''}</span>
            {(o.ticket_types?.perks ?? []).map((p) => <span key={p} className="flex items-center gap-2"><CheckCircle2 size={15} className="text-emerald-600" /> {p}</span>)}
          </p>
        </div>
      </article>)}
    </div>
  </div></section>
}
