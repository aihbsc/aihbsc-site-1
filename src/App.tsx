import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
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

/**
 * HashRouter: funciona em qualquer hospedagem estática (Hostinger)
 * sem regra de rewrite — links como aihbsc.org/#/sobre.
 * Com .htaccess SPA (public/.htaccess) pode trocar para BrowserRouter.
 */
export default function App() {
  return (
    <AuthProvider><HashRouter>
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
    </HashRouter></AuthProvider>
  )
}
