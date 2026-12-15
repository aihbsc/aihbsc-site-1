import { Compass, Eye, HeartHandshake, ShieldCheck } from 'lucide-react'
import { site } from '../lib/site'
import { CtaBand, PageHero, SectionTitle } from '../components/ui'

const values = [
  { icon: HeartHandshake, title: 'Dignidade', text: 'Cada pessoa é recebida com respeito, escuta e valorização da sua história.' },
  { icon: Compass, title: 'Integração', text: 'Participar da sociedade brasileira sem abrir mão da identidade haitiana.' },
  { icon: ShieldCheck, title: 'Responsabilidade', text: 'Transparência, compromisso com a comunidade e com as leis do Brasil.' },
  { icon: Eye, title: 'Esperança', text: 'Fé, disciplina e criação para construir futuro para as próximas gerações.' },
]

export default function About() {
  return (
    <>
      <PageHero eyebrow="Sobre nós" title={<>Quem é a <span className="text-brand-red">AIHB/SC</span></>}
        text="Associação dos Imigrantes Haitianos no Brasil — Santa Catarina: uma casa para a comunidade haitiana e uma ponte de diálogo com a sociedade catarinense." />
      <section className="py-24">
        <div className="container-x grid items-center gap-14 lg:grid-cols-2">
          <img src={site.logo} alt="Brasão AIHB/SC" className="mx-auto aspect-square w-full max-w-md rounded-full bg-white object-cover shadow-2xl ring-1 ring-slate-200" />
          <div>
            <p className="eyebrow">Nossa história, nossa casa</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-navy-950 sm:text-4xl">Raízes no Haiti, futuro em Santa Catarina</h2>
            <div className="mt-5 space-y-4 leading-7 text-slate-600">
              <p>A AIHB/SC nasceu para representar, acolher e fortalecer os imigrantes haitianos que escolheram Santa Catarina para viver, trabalhar, estudar e criar suas famílias.</p>
              <p>Nosso brasão resume esse compromisso: as pessoas no centro, o mapa do Haiti e o mapa de Santa Catarina unidos por um aperto de mãos — duas terras, uma só comunidade.</p>
              <p>Trabalhamos pela integração com dignidade: orientação, cultura, educação, solidariedade e participação cidadã, em diálogo com instituições, igrejas, empresas e parceiros.</p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl bg-navy-950 p-6 text-white">
                <h3 className="font-extrabold">Missão</h3>
                <p className="mt-2 text-sm leading-6 text-white/70">Acolher e fortalecer a comunidade haitiana em Santa Catarina, promovendo integração, direitos e oportunidades.</p>
              </div>
              <div className="rounded-3xl bg-brand-red p-6 text-white">
                <h3 className="font-extrabold">Visão</h3>
                <p className="mt-2 text-sm leading-6 text-white/85">Uma comunidade unida, respeitada e protagonista, contribuindo para o desenvolvimento de Santa Catarina.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="bg-sand/60 py-24">
        <div className="container-x">
          <SectionTitle eyebrow="Valores" title="O que nos guia" />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {values.map(({ icon: Icon, title, text }) => (
              <article key={title} className="card">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-white"><Icon size={22} /></div>
                <h3 className="mt-5 text-lg font-extrabold text-navy-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <div className="pt-24"><CtaBand /></div>
    </>
  )
}
