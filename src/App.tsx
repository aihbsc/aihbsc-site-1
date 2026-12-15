import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Component, type ReactNode } from 'react'
import Layout from './components/Layout'
import Home from './pages/Home'
import About from './pages/About'
import Support from './pages/Support'
import Culture from './pages/Culture'
import Events from './pages/Events'
import Contact from './pages/Contact'
import Tickets from './pages/Tickets'
import EventSales from './pages/EventSales'
import Login from './pages/Login'
import Account from './pages/Account'
import Admin from './pages/Admin'
import { AuthProvider } from './lib/auth'

// BrowserRouter + .htaccess SPA fallback na Hostinger.
// Links antigos com #/rota são convertidos para /rota abaixo.
class ErrorBoundary extends Component<{children:ReactNode},{err:string}>{
  state={err:''}
  static getDerivedStateFromError(e:Error){return{err:(e.stack||e.message).slice(0,600)}}
  render(){ if(this.state.err) return <section className="container-x py-32 text-center">
    <h1 className="text-3xl font-black">Algo deu errado</h1>
    <p className="mt-3 text-slate-500">{this.state.err}</p>
    <button className="btn-primary mt-6" onClick={()=>location.reload()}>Recarregar</button></section>
    return this.props.children }
}
if(location.hash.startsWith('#/')) history.replaceState(null,'',location.hash.slice(1))
export default function App() {
  return (
    <AuthProvider><ErrorBoundary><BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="sobre" element={<About />} />
          <Route path="apoio" element={<Support />} />
          <Route path="cultura" element={<Culture />} />
          <Route path="eventos" element={<Events />} />
          <Route path="ingressos" element={<Tickets />} />
          <Route path="ingressos/:slug" element={<EventSales />} />
          <Route path="contato" element={<Contact />} />
          <Route path="entrar" element={<Login />} />
          <Route path="minha-conta" element={<Account />} />
          <Route path="admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter></ErrorBoundary></AuthProvider>
  )
}
