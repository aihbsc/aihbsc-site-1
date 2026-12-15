import { Link } from 'react-router-dom'
import { ArrowRight, BriefcaseBusiness, CalendarDays, GraduationCap, HandHeart, HeartHandshake, Languages, Music4, Ticket, Scale, Sparkles, Users } from 'lucide-react'
import { site } from '../lib/site'
import { CtaBand, SectionTitle } from '../components/ui'

const pillars = [
  { icon: HeartHandshake, title: 'Acolhimento', text: 'Receber quem chega com dignidade, escuta e orientação para os primeiros passos no Brasil.' },
  { icon: Languages, title: 'Integração e idioma', text: 'Apoio para aprender português, entender a cultura local e participar plenamente da sociedade catarinense.' },
  { icon: Users, title: 'Comunidade', text: 'Fortalecer laços entre famílias haitianas, parceiros e a comunidade brasileira.' },
  { icon: Sparkles, title: 'Cultura e identidade', text: 'Valorizar a história, a fé, a música, a culinária e as tradições do povo haitiano.' },
]

const support = [
  { icon: Scale, title: 'Orientação e direitos', text: 'Informações gerais para buscar serviços públicos e conhecer direitos e deveres.' },
  { icon: BriefcaseBusiness, title: 'Trabalho e empreendedorismo', text: 'Conexão com oportunidades, capacitação e incentivo a quem quer empreender.' },
  { icon: GraduationCap, title: 'Educação', text: 'Incentivo aos estudos de crianças, jovens e adultos, do português à formação profissional.' },
  { icon: HandHeart, title: 'Solidariedade', text: 'Rede de apoio mútuo em momentos difíceis, com respeito e responsabilidade.' },
]

export default function Home() {
  return (
    <>
      {/* HERO — estrutura M7: fundo escuro premium, headline forte, CTAs, visual à direita */}
      <section className="relative overflow-hidden bg-navy-950 pb-24 pt-36 text-white lg:pb-32 lg:pt-44">
        <img src="/foto-comunidade-2.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-navy-950/72" />
        <div className="container-x relative grid items-center gap-14 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-white/85">
              <span className="h-2 w-2 rounded-full bg-brand-red" /> Santa Catarina · Brasil
            </span>
            <h1 className="mt-6 text-5xl font-black leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">
              Uma ponte entre o <span className="text-brand-red">Haiti</span> e Santa Catarina.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-white/70">
              A AIHB/SC acolhe, orienta e fortalece a comunidade haitiana em Santa Catarina — com dignidade, cultura, fé e oportunidades para construir uma nova história sem perder as raízes.
            </p>
            <p className="mt-4 font-semibold text-white/90">Byenveni lakay. <span className="font-normal text-white/55">Bienvenue chez vous. Bem-vindo a casa.</span></p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/ingressos" className="btn-primary"><Ticket size={17} /> Comprar ingressos · 20/12</Link>
              <Link to="/apoio" className="btn-ghost">Preciso de apoio</Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/60">
              <span><strong className="text-white">Acolhimento</strong> humano</span>
              <span><strong className="text-white">Cultura</strong> viva</span>
              <span><strong className="text-white">Comunidade</strong> unida</span>
            </div>
          </div>
          <figure className="relative mx-auto w-full max-w-md overflow-hidden rounded-[2rem] shadow-2xl ring-1 ring-white/20">
            <img src="/foto-comunidade-1.jpg" alt="Comunidade haitiana reunida em Santa Catarina" className="aspect-[4/3] w-full object-cover" />
            <figcaption className="flex items-center gap-3 bg-white p-4 text-navy-950">
              <img src={site.logo} alt="Brasão da AIHB/SC" className="h-12 w-12 rounded-full object-cover" />
              <span className="text-sm font-bold leading-snug">Associação dos Imigrantes Haitianos no Brasil — Santa Catarina</span>
            </figcaption>
          </figure>
        </div>
      </section>


      {/* GALERIA — mosaico organizado */}
      <section className="py-20">
        <div className="container-x">
          <SectionTitle eyebrow="Nossa comunidade" title={<>Presença, parceria e <span className="text-brand-red">representatividade</span></>}
            text="A AIHB/SC em diálogo com instituições e parceiros em Santa Catarina." />
          <div className="mt-12 grid auto-rows-[180px] grid-cols-2 gap-4 sm:auto-rows-[220px] lg:grid-cols-4">
            <figure className="group relative col-span-2 row-span-2 overflow-hidden rounded-[2rem] shadow-xl">
              <img src="/foto-comunidade-2.jpg" alt="Comunidade haitiana em reunião institucional" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent p-6 pt-16 font-bold text-white">Diálogo e representatividade</figcaption>
            </figure>
            <figure className="group relative col-span-2 overflow-hidden rounded-[2rem] shadow-xl lg:col-span-2">
              <img src="/foto-comunidade-1.jpg" alt="Parceria com a comunidade" className="h-full w-full object-cover object-[center_30%] transition duration-700 group-hover:scale-105" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent p-5 pt-12 font-bold text-white">Parcerias que acolhem</figcaption>
            </figure>
            <figure className="group relative col-span-2 overflow-hidden rounded-[2rem] shadow-xl lg:col-span-2">
              <img src="/foto-comunidade-3.jpg" alt="Encontro em Criciúma" className="h-full w-full object-cover object-[center_25%] transition duration-700 group-hover:scale-105" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent p-5 pt-12 font-bold text-white">Criciúma, Santa Catarina</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* PILARES */}
      <section className="py-24">
        <div className="container-x">
          <SectionTitle eyebrow="Nossa missão" title={<>Acolher, integrar e <span className="text-brand-red">fortalecer</span></>}
            text="Quatro pilares guiam o trabalho da associação junto à comunidade haitiana e à sociedade catarinense." />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {pillars.map(({ icon: Icon, title, text }) => (
              <article key={title} className="card">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-white"><Icon size={22} /></div>
                <h3 className="mt-5 text-lg font-extrabold text-navy-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* APOIO */}
      <section className="bg-sand/60 py-24">
        <div className="container-x">
          <SectionTitle eyebrow="Apoio à comunidade" title="Como podemos ajudar"
            text="Orientação prática para a vida no Brasil, sempre com respeito, informação e rede de parceiros." />
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {support.map(({ icon: Icon, title, text }) => (
              <article key={title} className="card flex gap-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-brand-red"><Icon size={22} /></div>
                <div>
                  <h3 className="text-lg font-extrabold text-navy-950">{title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600">{text}</p>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-10 text-center"><Link to="/apoio" className="btn-dark">Ver áreas de apoio <ArrowRight size={16} /></Link></div>
        </div>
      </section>

      {/* CULTURA + EVENTOS */}
      <section className="py-24">
        <div className="container-x grid gap-6 lg:grid-cols-2">
          <article className="relative overflow-hidden rounded-[2rem] bg-navy-900 p-8 text-white sm:p-12">
            <Music4 className="text-brand-red" size={34} />
            <h2 className="mt-5 text-3xl font-black">Cultura que atravessa o oceano</h2>
            <p className="mt-3 leading-7 text-white/70">Música, gastronomia, idioma crioulo, fé e memória: celebramos a identidade haitiana e compartilhamos nossa cultura com Santa Catarina.</p>
            <Link to="/cultura" className="btn-ghost mt-7">Explorar cultura <ArrowRight size={16} /></Link>
          </article>
          <article className="relative overflow-hidden rounded-[2rem] bg-brand-red p-8 text-white sm:p-12">
            <CalendarDays size={34} />
            <h2 className="mt-5 text-3xl font-black">Eventos e encontros</h2>
            <p className="mt-3 leading-7 text-white/85">Evento em 20 de dezembro de 2026 — Solteiro R$ 29,90, Casal R$ 54,90 e VIP R$ 129,90 com comidas e bebidas exclusivas.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/ingressos" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-brand-red-dark transition hover:-translate-y-0.5"><Ticket size={16} /> Comprar ingressos</Link>
              <Link to="/eventos" className="btn-ghost !px-6 !py-3">Ver eventos <ArrowRight size={16} /></Link>
            </div>
          </article>
        </div>
      </section>

      <CtaBand />
    </>
  )
}
