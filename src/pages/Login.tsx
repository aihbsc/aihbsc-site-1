import { useState,type FormEvent } from 'react'
import { Link,useNavigate } from 'react-router-dom'
import { LogIn,UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { redirectUrl,useAuth } from '../lib/auth'
export default function Login(){
 const {user,profile,signOut}=useAuth();const nav=useNavigate()
 const [mode,setMode]=useState<'in'|'up'>('in');const [name,setName]=useState('');const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false)
 async function submit(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setMsg('')
  const r=mode==='in'?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:redirectUrl()}})
  setBusy(false);if(r.error)setMsg(r.error.message);else if(mode==='up'&&!r.data.session)setMsg('Conta criada. Confirme pelo e-mail para entrar.');else nav('/minha-conta')}
 async function google(){if(!supabase)return;const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirectUrl()}});if(error)setMsg('Google em ativação: '+error.message)}
 if(user)return <section className="container-x py-32"><div className="card mx-auto max-w-lg text-center"><h1 className="text-3xl font-black">Olá, {profile?.full_name||user.email}</h1><p className="mt-2 text-slate-500">{user.email} · {profile?.role||'member'}</p><div className="mt-6 flex justify-center gap-3"><Link className="btn-primary" to="/minha-conta">Minha conta</Link>{profile&&profile.role!=='member'&&<Link className="btn-dark" to="/admin">Painel</Link>}<button className="btn-dark" onClick={signOut}>Sair</button></div></div></section>
 return <section className="bg-sand py-28"><div className="container-x"><form onSubmit={submit} className="card mx-auto max-w-md">
  <h1 className="text-3xl font-black text-navy-900">{mode==='in'?'Entrar':'Criar conta'}</h1><p className="mt-2 text-sm text-slate-500">AIHB/SC · conta salva no banco, igual M7.</p>
  <button type="button" onClick={google} className="btn-dark mt-6 w-full">Continuar com Google</button>
  <div className="my-5 text-center text-xs font-bold text-slate-400">OU E-MAIL</div>
  {mode==='up'&&<input className="input mb-3" required placeholder="Nome completo" value={name} onChange={e=>setName(e.target.value)}/>}
  <input className="input mb-3" required type="email" placeholder="E-mail" value={email} onChange={e=>setEmail(e.target.value)}/>
  <input className="input" required minLength={6} type="password" placeholder="Senha" value={password} onChange={e=>setPassword(e.target.value)}/>
  {msg&&<p className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">{msg}</p>}
  <button disabled={busy} className="btn-primary mt-5 w-full">{mode==='in'?<LogIn size={17}/>:<UserPlus size={17}/>} {busy?'Aguarde…':mode==='in'?'Entrar':'Criar conta'}</button>
  <button type="button" onClick={()=>setMode(mode==='in'?'up':'in')} className="mt-4 w-full text-sm font-bold text-navy-800">{mode==='in'?'Ainda não tenho conta':'Já tenho conta'}</button>
 </form></div></section>
}
