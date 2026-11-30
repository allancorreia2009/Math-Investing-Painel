import React,{useEffect,useState} from 'react';
import {X,LogOut} from 'lucide-react';
import {authClient} from '../lib/auth';
import './account.css';

export default function AccountModal({onClose,user}){
  const [mode,setMode]=useState('login');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{const onKey=e=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[onClose]);
  async function submit(event){
    event.preventDefault(); setError(''); setNotice(''); setBusy(true);
    try{
      if(!authClient)throw new Error('Login ainda não configurado. Configure o serviço de autenticação para ativar esta função.');
      if(mode==='signup'){
        const {data,error}=await authClient.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin+'/'} });
        if(error)throw error;
        setPassword('');
        if(data.session)onClose();
        else setNotice('Se o cadastro puder ser concluído, você receberá um e-mail. Confira sua caixa de entrada e siga o link de confirmação.');
      }else{
        const {error}=await authClient.auth.signInWithPassword({email:email.trim(),password});
        if(error)throw error;
        setPassword(''); onClose();
      }
    }catch(e){
      const message=e?.message||'';
      setError(/email not confirmed/i.test(message)?'Confirme seu e-mail antes de entrar.':/invalid login credentials/i.test(message)?'E-mail ou senha inválidos.':message);
    }finally{setBusy(false)}
  }
  async function signOut(){setError('');setBusy(true);try{const {error}=await authClient.auth.signOut();if(error)throw error;onClose()}catch(e){setError(e.message)}finally{setBusy(false)}}
  async function signInWithGoogle(){
    setError('');setNotice('');setBusy(true);
    try{
      if(!authClient)throw new Error('O acesso com Google ainda não foi configurado.');
      const {error}=await authClient.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/'}});
      if(error)throw error;
    }catch(e){setError(/provider is not enabled|unsupported provider/i.test(e.message)?'O acesso com Google ainda não foi habilitado.':e.message);setBusy(false)}
  }
  return <div className="modal-backdrop account-backdrop" onMouseDown={onClose}><section className="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title" onMouseDown={e=>e.stopPropagation()}>
    <header><div><h2 id="account-title">{user?'Conta':mode==='signup'?'Criar conta':'Entrar'}</h2><p>{user?'Gerencie sua sessão no Math Investing.':'Acesse sua conta do Math Investing.'}</p></div><button type="button" className="account-close" onClick={onClose} aria-label="Fechar"><X size={20}/></button></header>
    {user?<div className="account-signed"><div className="account-profile"><div><span>E-mail</span><strong>{user.email}</strong></div><span className="account-connected"><i/> Conectado</span></div><div className="account-local-note"><p><strong>Carteira</strong><span>Os dados da carteira ficam salvos neste navegador.</span></p></div><div className="account-actions"><button type="button" className="account-signout" disabled={busy} onClick={signOut}><LogOut size={16}/>{busy?'Saindo…':'Sair da conta'}</button></div></div>:<>
      <button className="account-google" type="button" disabled={busy||!authClient} onClick={signInWithGoogle}><svg className="google-mark" aria-hidden="true" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15z"/><path fill="#34A853" d="M24 44.4c5.5 0 10.2-1.8 13.6-4.9l-6.7-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.7v5.3A20.5 20.5 0 0 0 24 44.4z"/><path fill="#FBBC05" d="M12.6 28a12.2 12.2 0 0 1 0-8v-5.3H5.7a20.5 20.5 0 0 0 0 18.6z"/><path fill="#EA4335" d="M24 11.6c3 0 5.7 1 7.9 3.1l5.9-5.9A20 20 0 0 0 24 3.6 20.5 20.5 0 0 0 5.7 14.7l6.9 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"/></svg> Continuar com Google</button>
      <div className="account-divider"><span>ou use seu e-mail</span></div>
      <form onSubmit={submit}><label>E-mail<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@exemplo.com"/></label><label>Senha<input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={mode==='signup'?8:1} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='signup'?'Pelo menos 8 caracteres':'Sua senha'}/></label>
      {mode==='signup'&&<small>Crie uma senha para este site; não use a senha do seu e-mail.</small>}
      <button className="account-submit" type="submit" disabled={busy||!authClient}>{busy?'Aguarde…':mode==='signup'?'Criar conta':'Entrar'}</button></form>
      <button className="account-switch" type="button" onClick={()=>{setMode(mode==='login'?'signup':'login');setError('');setNotice('');setPassword('')}}>{mode==='login'?'Ainda não tem conta? Criar conta':'Já tem conta? Entrar'}</button>
      {!authClient&&<p className="account-note" role="status">O acesso ainda não está disponível. A configuração do login está pendente.</p>}
    </>}
    {notice&&<p className="account-note" role="status">{notice}</p>}{error&&<p className="account-error" role="alert">{error}</p>}
  </section></div>;
}
