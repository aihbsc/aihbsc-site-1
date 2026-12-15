import { createContext,useContext,useEffect,useState,type ReactNode } from 'react'
import type { Session,User } from '@supabase/supabase-js'
import { supabase } from './supabase'
export type Profile={id:string;email:string|null;full_name:string|null;avatar_url:string|null;role:'member'|'team'|'admin'}
type Ctx={user:User|null;session:Session|null;profile:Profile|null;loading:boolean;profileLoading:boolean;signOut:()=>Promise<void>}
const AuthCtx=createContext<Ctx>({user:null,session:null,profile:null,loading:true,profileLoading:true,signOut:async()=>{}})
export const useAuth=()=>useContext(AuthCtx)
export function AuthProvider({children}:{children:ReactNode}){
 const [session,setSession]=useState<Session|null>(null);const [profile,setProfile]=useState<Profile|null>(null);const [loading,setLoading]=useState(true);const [profileLoading,setProfileLoading]=useState(true)
 useEffect(()=>{ if(!supabase){setLoading(false);return}
  // OAuth/e-mail volta para a raiz com ?code= (PKCE). O HashRouter usa
  // #/rota, então o código NÃO pode ir depois do #: o Supabase só lê a
  // query antes do fragmento. Ao consumir, limpa a URL e abre a conta.
  const params=new URLSearchParams(location.search)
  const returning=params.has('code')||params.has('error')||params.has('error_description')
  const finish=(s:Session|null)=>{setSession(s);setLoading(false)
   if(returning&&s)history.replaceState(null,'',`${location.pathname}#/minha-conta`)
   else if(params.has('error')||params.has('error_description'))history.replaceState(null,'',`${location.pathname}#/entrar`)}
  supabase.auth.getSession().then(({data})=>finish(data.session))
  const {data}=supabase.auth.onAuthStateChange((_e,s)=>finish(s)); return ()=>data.subscription.unsubscribe()},[])
 useEffect(()=>{ if(!supabase||!session?.user){setProfile(null);setProfileLoading(false);return}
  let alive=true; setProfileLoading(true); const sb=supabase
  const load=async(attempt=0)=>{ const {data,error}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle()
   if(!alive)return
   if(error&&attempt<2){ setTimeout(()=>load(attempt+1),700); return }
   setProfile(data as Profile|null); setProfileLoading(false) }
  load(); return ()=>{alive=false}},[session])
 return <AuthCtx.Provider value={{user:session?.user??null,session,profile,loading,profileLoading,signOut:async()=>{await supabase?.auth.signOut()}}}>{children}</AuthCtx.Provider>
}
// Raiz, sem #/entrar: ver comentário no AuthProvider (PKCE + HashRouter).
export const redirectUrl=()=>`${location.origin}${location.pathname}`
