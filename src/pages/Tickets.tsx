import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, MapPin, Sparkles, Ticket, TriangleAlert } from 'lucide-react'
import { PageHero } from '../components/ui'
import { fetchPublishedEvents, formatBRL, formatDate, type EventWithTickets } from '../lib/events'
import { ticketsLive } from '../lib/tickets'

const covers = [
  'from-navy-950 via-navy-800 to-brand-red',
  'from-brand-red via-[#7a1020] to-navy-950',
  'from-navy-800 via-blue-700 to-cyan-500',
  'from-[#1b1035] via-navy-900 to-brand-red-dark',
]

export default function Tickets() {
  const [events, setEvents] = useState<EventWithTickets[] | null>(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    fetchPublishedEvents().then(setEvents).catch((e) => setLoadError(e.message || 'Erro ao carregar eventos do banco.'))
  }, [])

  return (<>
    <PageHero eyebrow="Ingressos" title={<>Escolha seu <span className="text-brand-red">evento</span></>}
      text="Todos os eventos publicados pela AIHB/SC aparecem aqui. Clique em um evento para ver informações, ingressos e comprar." />
    <section className="py-20"><div className="container-x">
      {!ticketsLive && <p className="mb-10 flex items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-900">
        <TriangleAlert size={19} className="mt-0.5 shrink-0" />
        Cadastro aberto no banco: seu pedido fica salvo como pendente e nenhum pagamento é cobrado nesta etapa. A cobrança Pix/cartão via Asaas é ativada pela organização.
      </p>}

      {loadError && <p className="py-16 text-center font-bold text-brand-red-dark">{loadError}</p>}
      {!events && !loadError && <p className="py-16 text-center text-slate-600">Carregando eventos do banco…</p>}
      {events && events.length === 0 && (
        <div className="py-16 text-center">
          <Ticket className="mx-auto text-slate-300" size={52} />
          <h2 className="mt-5 text-2xl font-black text-navy-950">Nenhum evento publicado ainda</h2>
          <p className="mt-2 text-slate-600">Assim que a organização publicar um evento, ele aparece aqui automaticamente.</p>
        </div>
      )}

      <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
        {events?.map((event, i) => {
          const tiers = event.ticket_types.filter((t) => t.active)
          const from = tiers.length ? Math.min(...tiers.map((t) => t.price)) : null
          const soldOut = tiers.length > 0 && tiers.every((t) => t.sold >= t.capacity)
          const date = new Date(event.starts_at)
          return (
            <article key={event.id} style={{ animationDelay: `${i * 120}ms` }}
              className="event-card group overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_18px_50px_-24px_rgba(7,26,77,0.35)]">
              <Link to={`/ingressos/${event.slug}`} className="block" aria-label={`Ver evento ${event.title}`}>
                <div className={`relative h-56 overflow-hidden bg-gradient-to-br ${covers[i % covers.length]}`}>
                  <img src={event.cover_url || '/capa-evento.jpg'} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
                  <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15 blur-2xl transition duration-700 group-hover:scale-150" />
                  <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-brand-red/40 blur-3xl transition duration-700 group-hover:scale-125" />
                  <img src="/logo-aihbsc.png" alt="" className="absolute right-5 top-5 h-14 w-14 rounded-2xl bg-white/90 object-contain p-1 shadow-lg transition duration-500 group-hover:-rotate-6 group-hover:scale-110" />
                  <div className="absolute bottom-5 left-6 text-white">
                    <p className="text-6xl font-black leading-none drop-shadow">{String(date.getDate()).padStart(2, '0')}</p>
                    <p className="mt-1 text-sm font-black uppercase tracking-[0.25em]">{date.toLocaleDateString('pt-BR', { month: 'long' })} · {date.getFullYear()}</p>
                  </div>
                  <span className="absolute left-6 top-5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-white backdrop-blur">
                    <Sparkles size={13} /> {soldOut ? 'Esgotado' : 'Ingressos abertos'}
                  </span>
                </div>
              </Link>
              <div className="p-7">
                <h2 className="text-2xl font-black leading-tight text-navy-950">{event.title}</h2>
                <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{event.description}</p>
                <div className="mt-5 space-y-2 text-sm font-semibold text-navy-950">
                  <p className="flex items-center gap-2"><CalendarDays size={16} className="text-brand-red" /> {formatDate(event.starts_at)}</p>
                  <p className="flex items-center gap-2"><MapPin size={16} className="text-brand-red" /> {event.venue}</p>
                </div>
                <div className="mt-6 flex items-end justify-between gap-4 border-t border-slate-100 pt-5">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">A partir de</p>
                    <p className="text-2xl font-black text-navy-950">{from !== null ? formatBRL(from) : 'Em breve'}</p>
                  </div>
                  <Link to={`/ingressos/${event.slug}`} className="btn-primary btn-buy !px-5">
                    {soldOut ? 'Ver evento' : 'Comprar'} <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div></section>
  </>)
}
