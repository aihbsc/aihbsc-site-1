import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, HandHeart, MapPin, Music4, Ticket, Users } from 'lucide-react'
import { CtaBand, PageHero } from '../components/ui'
import { fetchPublishedEvents, formatBRL, formatDateTime, type EventWithTickets } from '../lib/events'

const types = [
  { icon: Users, title: 'Encontros da comunidade', text: 'Reuniões de acolhimento, informação e convivência entre famílias haitianas e parceiros.' },
  { icon: Music4, title: 'Celebrações culturais', text: 'Datas importantes do Haiti e do Brasil celebradas com música, gastronomia e memória.' },
  { icon: HandHeart, title: 'Ações solidárias', text: 'Campanhas e mutirões de apoio a famílias e causas da comunidade.' },
]

export default function Events() {
  const [events, setEvents] = useState<EventWithTickets[]>([])
  const [error, setError] = useState('')
  useEffect(() => { fetchPublishedEvents().then(setEvents).catch((e) => setError(e.message || 'Erro ao carregar eventos.')) }, [])
  return (<>
    <PageHero eyebrow="Eventos" title={<>Agenda da <span className="text-brand-red">comunidade</span></>}
      text="Encontros, celebrações e ações da AIHB/SC em Santa Catarina. Participe, convide a família e traga um amigo brasileiro." />
    <section className="py-24"><div className="container-x">
      {error && <p className="mb-8 rounded-3xl bg-red-50 p-5 font-bold text-brand-red-dark">{error}</p>}
      {!events.length && !error && <p className="text-center text-slate-500">Carregando eventos do banco…</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        {events.map((e) => {
          const tiers = e.ticket_types.filter((t) => t.active)
          const min = tiers.length ? Math.min(...tiers.map((t) => t.price)) : null
          return <article key={e.id} className="rounded-[2rem] border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-navy-900 text-white"><CalendarDays size={26} /></div>
            <h2 className="mt-6 text-2xl font-black text-navy-950 sm:text-3xl">{e.title}</h2>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-slate-500">
              <span>{formatDateTime(e.starts_at)}</span><span className="inline-flex items-center gap-1"><MapPin size={15} /> {e.venue}</span>
            </p>
            <p className="mt-3 leading-7 text-slate-600">{e.description}</p>
            <ul className="mt-5 space-y-2 text-sm font-semibold text-navy-950">
              {tiers.map((t) => <li key={t.id} className="flex justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-2.5">
                <span>{t.name}{t.admits > 1 ? ` (${t.admits} pessoas)` : ''}{t.name.toLowerCase() === 'vip' ? ' · comidas e bebidas exclusivas' : ''}</span>
                <strong>{formatBRL(t.price)}</strong></li>)}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={`/ingressos?evento=${e.slug}`} className="btn-primary"><Ticket size={16} /> Comprar ingressos{min ? ` · a partir de ${formatBRL(min)}` : ''}</Link>
              <Link to="/contato" className="btn-dark">Quero ser avisado <ArrowRight size={16} /></Link>
            </div>
          </article>
        })}
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {types.map(({ icon: Icon, title, text }) => <article key={title} className="card">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-brand-red"><Icon size={22} /></div>
          <h3 className="mt-5 text-lg font-extrabold text-navy-950">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}
      </div>
    </div></section>
    <CtaBand />
  </>)
}
