import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

export function PageHero({ eyebrow, title, text }: { eyebrow: string; title: ReactNode; text: string }) {
  return (
    <section className="relative overflow-hidden bg-navy-950 pb-20 pt-40 text-white">
      <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-red/25 blur-3xl" />
      <div className="absolute -bottom-40 left-1/4 h-96 w-96 rounded-full bg-blue-600/30 blur-3xl" />
      <div className="container-x relative animate-fade-up">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-white/70">{text}</p>
      </div>
    </section>
  )
}

export function SectionTitle({ eyebrow, title, text, dark = false }: { eyebrow: string; title: ReactNode; text?: string; dark?: boolean }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className={`mt-3 text-3xl font-black tracking-tight sm:text-5xl ${dark ? 'text-white' : 'text-navy-950'}`}>{title}</h2>
      {text && <p className={`mt-4 text-base leading-7 sm:text-lg ${dark ? 'text-white/65' : 'text-slate-600'}`}>{text}</p>}
    </div>
  )
}

export function CtaBand() {
  return (
    <section className="container-x pb-24">
      <div className="relative overflow-hidden rounded-[2rem] bg-navy-900 px-6 py-14 text-center text-white sm:px-12">
        <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-brand-red/30 blur-3xl" />
        <div className="absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-blue-500/30 blur-3xl" />
        <div className="relative">
          <p className="eyebrow">Comunidade</p>
          <h2 className="mx-auto mt-3 max-w-2xl text-3xl font-black sm:text-4xl">Você não está sozinho em Santa Catarina.</h2>
          <p className="mx-auto mt-4 max-w-xl text-white/70">Fale com a AIHB/SC, tire dúvidas, participe da comunidade e construa conosco.</p>
          <Link to="/contato" className="btn-primary mt-8">Falar com a associação <ArrowRight size={17} /></Link>
        </div>
      </div>
    </section>
  )
}
