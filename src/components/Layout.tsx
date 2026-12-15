import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowRight, Mail, Menu, X } from 'lucide-react'
import { nav, site } from '../lib/site'
import { useAuth } from '../lib/auth'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0 }) }, [pathname])
  return null
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  const { user, profile } = useAuth()
  return (
    <div className="min-h-screen">
      <ScrollTop />
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-navy-950/85 backdrop-blur-xl">
        <div className="container-x flex h-[72px] items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3" aria-label="AIHB/SC — Início">
            <img src={site.logo} alt="Logo AIHB/SC" className="h-12 w-12 rounded-full bg-white object-cover ring-2 ring-white/30" />
            <span className="leading-tight text-white">
              <strong className="block text-lg tracking-wide">AIHB<span className="text-brand-red">/SC</span></strong>
              <small className="hidden text-[11px] text-white/65 sm:block">Imigrantes Haitianos · Santa Catarina</small>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navegação principal">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'}
                className={({ isActive }) => `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-white text-navy-900' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to={user?"/minha-conta":"/entrar"} className="btn-primary hidden !px-5 !py-2.5 md:inline-flex">{user?(profile?.full_name?.split(" ")[0]||"Minha conta"):"Entrar"} <ArrowRight size={16} /></Link>
            <button onClick={() => setOpen(!open)} className="rounded-full p-2.5 text-white hover:bg-white/10 lg:hidden" aria-label={open ? 'Fechar menu' : 'Abrir menu'}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-white/10 bg-navy-950 px-5 pb-5 pt-2 lg:hidden" aria-label="Menu móvel">
            {[...nav, ...(user ? [{label:'Minha conta',to:'/minha-conta'}] : [{label:'Entrar',to:'/entrar'}]), ...(profile && profile.role!=='member' ? [{label:'Painel admin',to:'/admin'}] : [])].map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setOpen(false)}
                className={({ isActive }) => `block rounded-2xl px-4 py-3 font-semibold ${isActive ? 'bg-white text-navy-900' : 'text-white/85 hover:bg-white/10'}`}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main><Outlet /></main>

      <footer className="bg-navy-950 text-white">
        <div className="container-x grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <img src={site.logo} alt="Logo AIHB/SC" className="h-14 w-14 rounded-full bg-white object-cover" />
              <div><strong className="text-xl">AIHB/SC</strong><p className="text-sm text-white/60">{site.legalName}</p></div>
            </div>
            <p className="mt-5 max-w-md text-sm leading-6 text-white/65">
              Acolhimento, integração, cultura e comunidade para imigrantes haitianos em Santa Catarina — construindo pontes entre o Haiti e o Brasil.
            </p>
            <p className="mt-4 text-sm font-semibold text-white/85">Byenveni lakay. <span className="font-normal text-white/55">Bem-vindo a casa.</span></p>
          </div>
          <nav aria-label="Links do rodapé">
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Navegação</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {nav.map((i) => <li key={i.to}><Link className="text-white/75 hover:text-white" to={i.to}>{i.label}</Link></li>)}
            </ul>
          </nav>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-widest text-white/50">Contato</h3>
            <a href={`mailto:${site.email}`} className="mt-4 flex items-start gap-2 text-sm text-white/75 hover:text-white">
              <Mail size={17} className="mt-0.5 shrink-0" /> <span className="break-all">{site.email}</span>
            </a>
            <p className="mt-3 text-sm text-white/55">{site.domain}</p>
            <Link to="/contato" className="btn-primary mt-6 !px-5 !py-2.5">Enviar mensagem</Link>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-x flex flex-col gap-2 py-5 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} AIHB/SC — {site.shortName}.</span>
            <a href="https://wagner.marcellus7.com/" target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-2 font-semibold text-white/70 transition hover:text-white"
              aria-label="Developed by Wagner Marcellus — Marcellus7">
              Developed by
              <img src="https://wagner.marcellus7.com/wp-content/uploads/2023/04/Wagner-Marcellus.png" alt="" className="h-7 w-7 rounded-full bg-white object-contain p-0.5" />
              <strong className="text-white">Wagner Marcellus</strong>
            </a>
            <span>Faith · Discipline · Creation</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
