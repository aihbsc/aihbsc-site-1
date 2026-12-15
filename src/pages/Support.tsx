import { Link } from 'react-router-dom'
import { ArrowRight, BriefcaseBusiness, FileText, GraduationCap, HandHeart, HeartPulse, Home, Languages, Scale } from 'lucide-react'
import { CtaBand, PageHero } from '../components/ui'

const areas = [
  { icon: FileText, title: 'Documentos e regularização', text: 'Orientação geral sobre os caminhos oficiais para documentos, registro e serviços públicos. Para casos específicos, indicamos os órgãos competentes.' },
  { icon: Languages, title: 'Português e comunicação', text: 'Incentivo e informações sobre cursos de português e apoio para se comunicar no trabalho, na escola e nos serviços.' },
  { icon: BriefcaseBusiness, title: 'Trabalho e renda', text: 'Orientação para buscar emprego, apresentar currículo, conhecer direitos trabalhistas e empreender com responsabilidade.' },
  { icon: GraduationCap, title: 'Educação e formação', text: 'Apoio para matrícula de crianças e jovens e incentivo à formação de adultos, cursos técnicos e ensino superior.' },
  { icon: HeartPulse, title: 'Saúde', text: 'Informações gerais sobre acesso ao SUS, unidades de saúde e campanhas de prevenção.' },
  { icon: Home, title: 'Moradia e vida prática', text: 'Dicas e rede de contatos para os primeiros passos: moradia, transporte, banco e vida na cidade.' },
  { icon: Scale, title: 'Direitos e cidadania', text: 'Conhecimento dos direitos e deveres no Brasil e canais oficiais de denúncia contra discriminação e exploração.' },
  { icon: HandHeart, title: 'Apoio solidário', text: 'Rede de solidariedade da comunidade para situações urgentes, com avaliação responsável de cada caso.' },
]

export default function Support() {
  return (
    <>
      <PageHero eyebrow="Apoio" title={<>Você chegou. <span className="text-brand-red">Nós ajudamos.</span></>}
        text="Orientação prática e acolhimento para imigrantes haitianos em Santa Catarina. Fale conosco e conte a sua situação." />
      <section className="py-24">
        <div className="container-x">
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {areas.map(({ icon: Icon, title, text }) => (
              <article key={title} className="card">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-brand-red"><Icon size={22} /></div>
                <h3 className="mt-5 text-lg font-extrabold text-navy-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </article>
            ))}
          </div>
          <div className="mt-12 rounded-[2rem] bg-navy-950 p-8 text-white sm:p-12">
            <h2 className="text-2xl font-black sm:text-3xl">Precisa de orientação agora?</h2>
            <p className="mt-3 max-w-2xl leading-7 text-white/70">Envie uma mensagem contando a sua necessidade. A associação responde pelo e-mail informado e orienta os próximos passos.</p>
            <Link to="/contato" className="btn-primary mt-7">Pedir apoio <ArrowRight size={16} /></Link>
            <p className="mt-5 text-xs leading-5 text-white/45">A AIHB/SC oferece orientação comunitária e não substitui atendimento jurídico, médico ou de órgãos públicos. Em emergência, ligue 190 (polícia), 192 (SAMU) ou 193 (bombeiros).</p>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  )
}
