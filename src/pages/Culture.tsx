import { BookOpen, Church, Drum, Languages, Palette, UtensilsCrossed } from 'lucide-react'
import { CtaBand, PageHero, SectionTitle } from '../components/ui'

const items = [
  { icon: Drum, title: 'Música e dança', text: 'Kompa, rara e ritmos caribenhos que celebram a alegria e a resistência do povo haitiano.' },
  { icon: UtensilsCrossed, title: 'Gastronomia', text: 'Griot, diri ak djon djon, pikliz e sabores que contam a história do Haiti à mesa.' },
  { icon: Languages, title: 'Crioulo e francês', text: 'O kreyòl ayisyen e o francês como herança viva, ao lado do português da nova casa.' },
  { icon: Church, title: 'Fé e espiritualidade', text: 'A fé como força da comunidade: gratidão, disciplina, família e esperança.' },
  { icon: BookOpen, title: 'História e memória', text: 'O Haiti, primeira república negra independente, e sua contribuição para a liberdade nas Américas.' },
  { icon: Palette, title: 'Arte e criatividade', text: 'Cores, pintura, artesanato e talento haitiano apresentados a Santa Catarina.' },
]

export default function Culture() {
  return (
    <>
      <PageHero eyebrow="Cultura" title={<>Identidade que <span className="text-brand-red">se celebra</span></>}
        text="Integrar-se não é apagar as raízes. A AIHB/SC valoriza e compartilha a cultura haitiana com toda Santa Catarina." />
      <section className="py-24">
        <div className="container-x">
          <SectionTitle eyebrow="Patrimônio vivo" title="O Haiti que trazemos conosco"
            text="Expressões culturais que fortalecem a autoestima da comunidade e enriquecem a cultura catarinense." />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {items.map(({ icon: Icon, title, text }) => (
              <article key={title} className="card">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-white"><Icon size={22} /></div>
                <h3 className="mt-5 text-lg font-extrabold text-navy-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </article>
            ))}
          </div>
          <blockquote className="mx-auto mt-16 max-w-3xl text-center">
            <p className="text-2xl font-black leading-snug text-navy-950 sm:text-3xl">“Men anpil, chay pa lou.”</p>
            <cite className="mt-3 block text-sm not-italic text-slate-500">Provérbio haitiano — muitas mãos tornam a carga leve.</cite>
          </blockquote>
        </div>
      </section>
      <CtaBand />
    </>
  )
}
