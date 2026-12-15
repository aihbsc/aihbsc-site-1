import { useState, type FormEvent } from 'react'
import { CheckCircle2, Globe2, Loader2, Mail, Send } from 'lucide-react'
import { site } from '../lib/site'
import { sendContactMessage, supabaseReady, type ContactPayload } from '../lib/supabase'
import { PageHero } from '../components/ui'

const subjects = ['Preciso de apoio', 'Quero participar da comunidade', 'Eventos', 'Parceria / voluntariado', 'Imprensa', 'Outro assunto']

export default function Contact() {
  const [form, setForm] = useState<ContactPayload>({ name: '', email: '', phone: '', subject: subjects[0], message: '', language: 'pt' })
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [mode, setMode] = useState<'supabase' | 'demo' | null>(null)

  const set = (k: keyof ContactPayload) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setState('sending')
    try {
      const res = await sendContactMessage({ ...form, phone: form.phone?.trim() || undefined })
      setMode(res.mode)
      setState('done')
    } catch {
      setState('error')
    }
  }

  return (
    <>
      <PageHero eyebrow="Contato" title={<>Fale com a <span className="text-brand-red">AIHB/SC</span></>}
        text="Envie sua mensagem em português, crioulo haitiano ou francês. Respondemos pelo e-mail informado." />
      <section className="py-24">
        <div className="container-x grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="space-y-6">
            <article className="card">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-white"><Mail size={22} /></div>
              <h3 className="mt-5 text-lg font-extrabold text-navy-950">E-mail oficial</h3>
              <a href={`mailto:${site.email}`} className="mt-1 block break-all font-semibold text-brand-red hover:underline">{site.email}</a>
              <p className="mt-2 text-sm leading-6 text-slate-600">Para apoio, parcerias, eventos e imprensa.</p>
            </article>
            <article className="card">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-brand-red"><Globe2 size={22} /></div>
              <h3 className="mt-5 text-lg font-extrabold text-navy-950">Site oficial</h3>
              <p className="mt-1 font-semibold text-navy-900">{site.domain}</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">{site.legalName}.</p>
            </article>
            <div className="rounded-3xl bg-navy-950 p-6 text-white">
              <p className="font-bold">Byenveni lakay.</p>
              <p className="mt-1 text-sm text-white/65">Ekri nou an kreyòl, franse oswa pòtigè — n ap reponn ou.</p>
            </div>
          </div>

          <div className="card !p-7 sm:!p-9">
            {state === 'done' ? (
              <div className="py-10 text-center">
                <CheckCircle2 className="mx-auto text-emerald-600" size={52} />
                <h2 className="mt-5 text-2xl font-black text-navy-950">Mensagem enviada. Mèsi!</h2>
                <p className="mx-auto mt-3 max-w-md text-slate-600">
                  {mode === 'supabase'
                    ? 'Sua mensagem foi registrada e a equipe da AIHB/SC responderá pelo e-mail informado.'
                    : 'Modo demonstração: a mensagem ficou salva neste navegador. Para envio real, configure o Supabase (.env) ou escreva para o e-mail oficial.'}
                </p>
                <button className="btn-dark mt-7" onClick={() => { setState('idle'); setForm({ name: '', email: '', phone: '', subject: subjects[0], message: '', language: 'pt' }) }}>
                  Enviar outra mensagem
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-5">
                <h2 className="text-2xl font-black text-navy-950">Enviar mensagem</h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block text-sm font-bold text-navy-950">Nome completo *
                    <input required minLength={2} maxLength={120} className="input mt-2 font-normal" value={form.name} onChange={set('name')} placeholder="Seu nome" autoComplete="name" />
                  </label>
                  <label className="block text-sm font-bold text-navy-950">E-mail *
                    <input required type="email" maxLength={160} className="input mt-2 font-normal" value={form.email} onChange={set('email')} placeholder="voce@email.com" autoComplete="email" />
                  </label>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block text-sm font-bold text-navy-950">Telefone / WhatsApp <span className="font-normal text-slate-400">(opcional)</span>
                    <input maxLength={30} className="input mt-2 font-normal" value={form.phone} onChange={set('phone')} placeholder="(48) 90000-0000" autoComplete="tel" />
                  </label>
                  <label className="block text-sm font-bold text-navy-950">Idioma preferido
                    <select className="input mt-2 font-normal" value={form.language} onChange={set('language')}>
                      <option value="pt">Português</option>
                      <option value="ht">Kreyòl ayisyen</option>
                      <option value="fr">Français</option>
                    </select>
                  </label>
                </div>
                <label className="block text-sm font-bold text-navy-950">Assunto *
                  <select className="input mt-2 font-normal" value={form.subject} onChange={set('subject')}>
                    {subjects.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-bold text-navy-950">Mensagem *
                  <textarea required minLength={5} maxLength={4000} rows={6} className="input mt-2 resize-y font-normal" value={form.message} onChange={set('message')} placeholder="Conte como podemos ajudar..." />
                </label>
                {state === 'error' && (
                  <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-brand-red-dark">
                    Não foi possível enviar agora. Tente novamente ou escreva para {site.email}.
                  </p>
                )}
                <button type="submit" disabled={state === 'sending'} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
                  {state === 'sending' ? <><Loader2 size={17} className="animate-spin" /> Enviando...</> : <><Send size={17} /> Enviar mensagem</>}
                </button>
                <p className="text-xs leading-5 text-slate-400">
                  {supabaseReady
                    ? 'Suas informações são usadas apenas para responder ao contato.'
                    : 'Pré-visualização: sem Supabase configurado, o envio fica salvo localmente neste navegador (demonstração).'}
                </p>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
