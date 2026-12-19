import Countdown from '../components/Countdown'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowLeft, BadgeCheck, CalendarDays, Check, Copy, CreditCard, Loader2, MapPin, QrCode, ShieldCheck, Ticket, TriangleAlert, Users } from 'lucide-react'
import { PageHero } from '../components/ui'
import { fetchPublishedEvents, formatBRL, formatDateTime, type EventWithTickets } from '../lib/events'
import { site } from '../lib/site'
import { fetchOrderStatus, startTicketCheckout, ticketsLive, type CheckoutResult } from '../lib/tickets'
import { useAuth } from '../lib/auth'

const onlyDigits = (v: string) => v.replace(/\D/g, '')
const maskCpf = (v: string) => onlyDigits(v).slice(0, 11)
  .replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')

export default function EventSales() {
  const { slug } = useParams()
  const { user, profile, loading: authLoading } = useAuth(); const navigate = useNavigate()
  const [events, setEvents] = useState<EventWithTickets[]>([])
  const [loadError, setLoadError] = useState('')
  const [tierId, setTierId] = useState('')
  const [form, setForm] = useState({ name: '', email: '', phone: '', cpf: '', companion: '', billing: 'PIX' as const })
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [result, setResult] = useState<CheckoutResult | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [paidQr, setPaidQr] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => { fetchPublishedEvents().then(setEvents).catch((e) => setLoadError(e.message || 'Erro ao carregar eventos do banco.')) }, [])
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || profile?.full_name || '', email: f.email || user.email || '' }))
  }, [user, profile])

  useEffect(() => {
    if (state !== 'done' || (result?.mode !== 'asaas' && result?.mode !== 'pix_manual') || !result.orderId || paidQr) return
    let alive = true
    const tick = async () => {
      const st = await fetchOrderStatus(result.orderId!)
      if (alive && st?.status === 'pago' && st.qr_code) setPaidQr(st.qr_code)
    }
    tick()
    const id = setInterval(tick, 4000)
    return () => { alive = false; clearInterval(id) }
  }, [state, result, paidQr])

  const event = useMemo(() => events.find((e) => e.slug === slug || e.id === slug) ?? null, [events, slug])
  const tiers = useMemo(() => (event?.ticket_types ?? []).filter((t) => t.active), [event])
  const tier = tiers.find((t) => t.id === tierId) ?? tiers[0] ?? null
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!event || !tier) return; if (!user) { navigate('/entrar'); return }
    if (onlyDigits(form.cpf).length !== 11) {
      setErrorMsg('Informe um CPF válido (11 dígitos). O Pix exige CPF do comprador.'); setState('error'); return
    }
    if (tier.admits > 1 && form.companion.trim().length < 2) {
      setErrorMsg('Informe o nome da segunda pessoa (ingresso Casal).'); setState('error'); return
    }
    setState('sending'); setErrorMsg('')
    try {
      const res = await startTicketCheckout({
        event_id: event.id, ticket_type_id: tier.id, name: form.name.trim(), email: form.email.trim(),
        phone: form.phone.trim(), cpf: onlyDigits(form.cpf),
        companion_name: tier.admits > 1 ? form.companion.trim() : undefined,
        billing: form.billing,
      }, tier)
      if (res.mode === 'asaas' && !res.pix?.payload) { setErrorMsg('O Pix foi gerado, mas o QR não carregou aqui. Toque em Comprar de novo ou fale com a organização.'); setState('error'); return }
      setResult(res); setState('done')
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''; if (msg.includes('login_required') || msg.includes('É preciso entrar')) { navigate('/entrar'); return } setErrorMsg(msg || 'Não foi possível concluir. Tente novamente.'); setState('error')
    }
  }

  if (!event) return (<>
    <PageHero eyebrow="Ingressos" title={<>Garanta seu <span className="text-brand-red">ingresso</span></>} text="Eventos e preços carregados do banco de dados da AIHB/SC." />
    <section className="container-x py-24 text-center text-slate-600">
      {loadError ? <p className="font-bold text-brand-red-dark">{loadError}</p> : <p>Carregando eventos do banco…</p>}
    </section></>)

  return (<>
    <section className="relative overflow-hidden bg-navy-950 pb-16 pt-36 text-white">
      <img src={event.cover_url || '/capa-evento.jpg'} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
      <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/70 to-transparent" />
      <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-red/30 blur-3xl animate-floaty" />
      <div className="absolute -bottom-40 left-1/4 h-96 w-96 rounded-full bg-blue-600/30 blur-3xl" />
      <div className="container-x relative animate-fade-up">
        <Link to="/ingressos" className="inline-flex items-center gap-2 text-sm font-bold text-white/70 transition hover:text-white"><ArrowLeft size={16} /> Todos os eventos</Link>
        <p className="eyebrow mt-8">{formatDateTime(event.starts_at)} · {event.venue}</p>
        <h1 className="mt-4 max-w-4xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">{event.title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-white/70">{event.description}</p>
        <p className="mt-4 inline-flex rounded-full bg-white/15 px-4 py-2 text-sm font-bold text-white backdrop-blur">Presença do Consulado-Geral do Haiti em Florianópolis</p>
        <Countdown target={event.starts_at} />
        <a href="#comprar" className="btn-primary btn-buy mt-8 !px-8 !py-4 !text-base"><Ticket size={19} /> Comprar ingresso</a>
      </div>
    </section>
    <section className="py-20"><div className="container-x">
      {!ticketsLive && <p className="mb-10 flex items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-900">
        <TriangleAlert size={19} className="mt-0.5 shrink-0" />
        Cadastro aberto no banco: seu pedido fica salvo como pendente e nenhum pagamento é cobrado nesta etapa. A cobrança Pix/cartão via Asaas é ativada pela organização.
      </p>}
      <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm font-semibold text-navy-950">
        <span className="inline-flex items-center gap-2"><CalendarDays size={17} className="text-brand-red" /> {formatDateTime(event.starts_at)}</span>
        <span className="inline-flex items-center gap-2"><MapPin size={17} className="text-brand-red" /> {event.venue}</span>
        <span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-brand-red" /> Pagamento somente via Pix</span>
      </div>

      <div id="ingressos" className="mt-10 grid scroll-mt-32 gap-6 md:grid-cols-3" role="radiogroup" aria-label="Escolha o ingresso">
        {tiers.map((t) => {
          const selected = tier?.id === t.id; const soldOut = t.sold >= t.capacity
          return <button key={t.id} type="button" role="radio" aria-checked={selected} disabled={soldOut} onClick={() => setTierId(t.id)}
            className={`relative rounded-[2rem] border-2 p-7 text-left transition hover:-translate-y-1 disabled:opacity-50 ${selected ? 'border-brand-red bg-navy-950 text-white shadow-2xl' : 'border-slate-200 bg-white text-navy-950'}`}>
            {t.name.toLowerCase() === 'vip' && <span className="absolute -top-3 left-6 rounded-full bg-brand-red px-3 py-1 text-[11px] font-black uppercase tracking-widest text-white">Comidas e bebidas exclusivas</span>}
            <span className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-widest"><Ticket size={16} /> {t.name}</span>
            <span className="mt-4 block text-4xl font-black">{formatBRL(t.price)}</span>
            <span className={`mt-1 block text-xs ${selected ? 'text-white/60' : 'text-slate-400'}`}>{t.admits > 1 ? `para ${t.admits} pessoas` : 'individual'}{soldOut ? ' · esgotado' : ''}</span>
            <ul className="mt-5 space-y-2 text-sm">{t.perks.map((p) => <li key={p} className="flex items-center gap-2"><Check size={15} className="text-brand-red" /> {p}</li>)}</ul>
            <span className={`mt-6 inline-flex rounded-full px-4 py-2 text-xs font-bold ${selected ? 'bg-brand-red text-white' : 'bg-slate-100 text-slate-600'}`}>{selected ? 'Selecionado' : 'Selecionar'}</span>
          </button>
        })}
      </div>


      <div className="mt-12">
        <h2 className="text-center text-3xl font-black text-navy-950">Comida típica haitiana</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-slate-600">Sabores do Haiti e do Brasil para celebrar em comunidade. VIP com comidas e bebidas exclusivas.</p>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <figure className="group relative overflow-hidden rounded-[2rem] shadow-xl">
            <img src="/comida-evento-1.jpg" alt="Mesa farta da festa" className="h-80 w-full object-cover transition duration-700 group-hover:scale-105" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent p-6 pt-16 font-bold text-white">Mesa farta para todo mundo</figcaption>
          </figure>
          <figure className="group relative overflow-hidden rounded-[2rem] shadow-xl">
            <img src="/comida-evento-2.jpg" alt="Buffet VIP com comidas e bebidas exclusivas" className="h-80 w-full object-cover transition duration-700 group-hover:scale-105" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent p-6 pt-16 font-bold text-white">VIP · comidas e bebidas exclusivas</figcaption>
          </figure>
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div id="comprar" className="card scroll-mt-32 !p-7 sm:!p-9">
          {state === 'done' && result?.mode === 'asaas' ? (
            <div className="py-4 text-center">
              {paidQr ? (<>
                <BadgeCheck className="mx-auto text-emerald-600" size={56} />
                <h2 className="mt-4 text-3xl font-black text-navy-950">Pagamento confirmado!</h2>
                <p className="mt-2 text-slate-600">Este é seu QR de entrada. Apresente na porta do evento.</p>
                <div className="mx-auto mt-7 w-fit rounded-[2rem] border-2 border-emerald-200 bg-white p-6 shadow-xl">
                  <QRCodeSVG value={paidQr} size={208} />
                  <p className="mt-3 break-all font-mono text-xs font-bold text-navy-950">{paidQr}</p>
                </div>
                <Link className="btn-primary mt-7" to={user ? '/minha-conta' : '/entrar'}>Ver minhas compras</Link>
              </>) : (<>
                <div className="relative mx-auto w-fit">
                  <span className="absolute inset-0 animate-ping rounded-full bg-emerald-300/50" />
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white"><QrCode size={30} /></span>
                </div>
                <h2 className="mt-5 text-3xl font-black text-navy-950">Pague com Pix</h2>
                <p className="mt-2 text-slate-600">{tier?.name} · {tier ? formatBRL(tier.price) : ''} · {event.title}</p>
                {result.pix?.encodedImage
                  ? <img alt="QR Code Pix" className="mx-auto mt-7 w-64 rounded-[2rem] border-2 border-slate-200 bg-white p-4 shadow-xl" src={`data:image/png;base64,${result.pix.encodedImage}`} />
                  : result.pix?.payload && <div className="mx-auto mt-7 w-fit rounded-[2rem] border-2 border-slate-200 bg-white p-6 shadow-xl"><QRCodeSVG value={result.pix.payload} size={208} /></div>}
                {result.pix?.payload && <>
                  <p className="mx-auto mt-5 max-w-md break-all rounded-2xl bg-slate-100 px-4 py-3 font-mono text-[11px] text-slate-600">{result.pix.payload}</p>
                  <button type="button" className="btn-primary btn-buy mx-auto mt-4" onClick={async () => { await navigator.clipboard.writeText(result.pix!.payload); setCopied(true) }}>
                    <Copy size={17} /> {copied ? 'Código copiado!' : 'Copiar código Pix'}
                  </button>
                </>}
                <p className="mt-7 flex items-center justify-center gap-2 font-bold text-emerald-700">
                  <Loader2 size={19} className="animate-spin" /> Aguardando pagamento… confirma sozinho aqui
                </p>
                <div className="mx-auto mt-4 h-2 w-56 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-500" />
                </div>
              </>)}
            </div>
          ) : state === 'done' && result?.mode === 'pix_manual' ? (
            <div className="py-4 text-center">
              {paidQr ? (<>
                <BadgeCheck className="mx-auto text-emerald-600" size={56} />
                <h2 className="mt-4 text-3xl font-black text-navy-950">Pagamento confirmado!</h2>
                <p className="mt-2 text-slate-600">Este é seu QR de entrada. Apresente na porta do evento.</p>
                <div className="mx-auto mt-7 w-fit rounded-[2rem] border-2 border-emerald-200 bg-white p-6 shadow-xl">
                  <QRCodeSVG value={paidQr} size={208} />
                  <p className="mt-3 break-all font-mono text-xs font-bold text-navy-950">{paidQr}</p>
                </div>
                <Link className="btn-primary mt-7" to={user ? '/minha-conta' : '/entrar'}>Ver minhas compras</Link>
              </>) : (<>
                <div className="relative mx-auto w-fit">
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white"><QrCode size={30} /></span>
                </div>
                <h2 className="mt-5 text-3xl font-black text-navy-950">Pague com Pix</h2>
                <p className="mt-2 text-slate-600">{tier?.name} · {tier ? formatBRL(tier.price) : ''} · {event.title}</p>
                {result.pixReceiver && <p className="mt-2 text-sm font-semibold text-slate-500">Recebedor: {result.pixReceiver}</p>}
                <p className="mx-auto mt-5 max-w-md break-all rounded-2xl bg-slate-100 px-4 py-3 font-mono text-[11px] text-slate-600">{result.pixKey}</p>
                <button type="button" className="btn-primary btn-buy mx-auto mt-4" onClick={async () => { await navigator.clipboard.writeText(result.pixKey); setCopied(true) }}>
                  <Copy size={17} /> {copied ? 'Copiado!' : 'Copiar chave Pix'}
                </button>
                {result.whatsappUrl && <a href={result.whatsappUrl} target="_blank" rel="noreferrer" className="btn-primary mx-auto mt-4 flex w-fit !bg-emerald-600">Enviar comprovante no WhatsApp</a>}
                <p className="mt-7 flex items-center justify-center gap-2 font-bold text-emerald-700">
                  <Loader2 size={19} className="animate-spin" /> Pague o Pix, envie o comprovante no WhatsApp e aguarde a confirmação da associação
                </p>
              </>)}
            </div>
          ) : state === 'done' && result?.mode === 'registered' ? (
            <div className="py-4 text-center">
              <BadgeCheck className="mx-auto text-emerald-600" size={52} />
              <h2 className="mt-5 text-2xl font-black text-navy-950">Cadastro salvo no banco</h2>
              <p className="mx-auto mt-3 max-w-md text-slate-600">{result.tier.name} · {formatBRL(result.tier.price)} · {event.title}. Pedido <strong>pendente</strong>: nenhum pagamento foi cobrado nesta etapa. Guarde o QR e acompanhe em Minha conta.</p>
              <div className="mx-auto mt-7 w-fit rounded-3xl border border-slate-200 bg-white p-5">
                <QRCodeSVG value={result.code} size={176} />
                <p className="mt-3 break-all font-mono text-xs font-bold text-navy-950">{result.code}</p>
                <p className="text-[11px] font-bold uppercase tracking-widest text-amber-600">Pendente de pagamento</p>
              </div>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link className="btn-primary" to={user ? '/minha-conta' : '/entrar'}>{user ? 'Ver minhas compras' : 'Criar conta / entrar'}</Link>
                <button className="btn-dark" onClick={() => { setState('idle'); setResult(null) }}>Novo cadastro</button>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-5"><fieldset disabled={!user || authLoading} className="space-y-5">
              <h2 className="flex items-center gap-2 text-2xl font-black text-navy-950"><CreditCard className="text-brand-red" /> Seus dados</h2>
              {!user && !authLoading && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">Para comprar ingresso é preciso ter conta. <Link className="font-bold text-brand-red" to="/entrar">Entrar ou criar conta</Link> e voltar para concluir a compra.</p>}{authLoading && <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-600">Verificando sua conta…</p>}
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-bold text-navy-950">Nome completo *<input required minLength={2} maxLength={120} className="input mt-2 font-normal" value={form.name} onChange={set('name')} placeholder="Seu nome" autoComplete="name" /></label>
                <label className="block text-sm font-bold text-navy-950">E-mail *<input required type="email" maxLength={160} className="input mt-2 font-normal" value={form.email} onChange={set('email')} placeholder="voce@email.com" autoComplete="email" /></label>
              </div>
              {tier && tier.admits > 1 && <label className="block text-sm font-bold text-navy-950"><Users className="mr-1 inline" size={16} /> Nome da segunda pessoa (Casal) *
                <input required minLength={2} maxLength={120} className="input mt-2 font-normal" value={form.companion} onChange={set('companion')} placeholder="Nome do acompanhante" /></label>}
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-bold text-navy-950">WhatsApp *<input required maxLength={30} className="input mt-2 font-normal" value={form.phone} onChange={set('phone')} placeholder="(48) 90000-0000" autoComplete="tel" /></label>
                <label className="block text-sm font-bold text-navy-950">CPF * (exigido pelo Pix)<input required inputMode="numeric" maxLength={14} className="input mt-2 font-normal" value={form.cpf} onChange={(e) => setForm((f) => ({ ...f, cpf: maskCpf(e.target.value) }))} placeholder="000.000.000-00" autoComplete="off" /></label>
              </div>
              <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-black text-emerald-800">Pagamento somente via Pix</div>
              {state === 'error' && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-brand-red-dark">{errorMsg}</p>}
              <button type="submit" disabled={state === 'sending' || !tier || !user || authLoading} className="btn-primary w-full !py-4 !text-base disabled:opacity-60">
                {state === 'sending' ? <><Loader2 size={18} className="animate-spin" /> Salvando no banco...</> : <><Ticket size={18} /> {!user ? 'Entrar para comprar' : ticketsLive ? 'Comprar' : 'Cadastrar'} {tier?.name} · {tier ? formatBRL(tier.price) : ''}</>}
              </button>
              <p className="text-xs leading-5 text-slate-400">{ticketsLive
                ? 'Pague o Pix na próxima tela, sem sair do site. A confirmação é automática e seu QR de entrada aparece aqui.'
                : 'Seu cadastro é salvo no banco da AIHB/SC como pendente. Nenhum pagamento é gerado nesta etapa.'}</p>
              </fieldset></form>
          )}
        </div>
        <aside className="space-y-6">
          <article className="rounded-[2rem] bg-navy-950 p-7 text-white">
            <p className="eyebrow">Resumo</p><h3 className="mt-3 text-xl font-black">{event.title}</h3>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-white/60">Data</dt><dd className="text-right font-bold">{formatDateTime(event.starts_at)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/60">Local</dt><dd className="text-right font-bold">{event.venue}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/60">Ingresso</dt><dd className="font-bold">{tier?.name}</dd></div>
              <div className="flex justify-between gap-4 border-t border-white/15 pt-3 text-base"><dt>Total</dt><dd className="font-black">{tier ? formatBRL(tier.price) : '—'}</dd></div>
            </dl>
            <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-white/55"><QrCode size={15} className="mt-0.5 shrink-0" /> QR Code único por compra, conferido na entrada pela equipe. Casal: um QR para as 2 pessoas.</p>
          </article>
          <article className="card"><h3 className="text-lg font-extrabold text-navy-950">Regras do evento</h3>
            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">{event.rules}</p>
            <p className="mt-4 text-sm text-slate-600">Dúvidas? <a className="font-bold text-brand-red hover:underline" href={`mailto:${site.email}`}>{site.email}</a> ou <Link className="font-bold text-brand-red hover:underline" to="/contato">fale conosco</Link>.</p>
          </article>
        </aside>
      </div>
    </div></section>
  </>)
}
