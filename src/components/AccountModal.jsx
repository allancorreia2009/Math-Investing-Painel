import React,{useEffect,useState} from 'react';
import {X} from 'lucide-react';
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
    <header><div><span className="account-kicker">MATH INVESTING</span><h2 id="account-title">{user?'Sua conta':mode==='signup'?'Crie sua conta':'Bem-vindo de volta'}</h2><p>{user?'Acesso conectado.':'Acompanhe o mercado do seu jeito. Entre para acessar sua conta.'}</p></div><button type="button" className="account-close" onClick={onClose} aria-label="Fechar"><X size={20}/></button></header>
    {user?<div className="account-signed"><span>E-mail</span><strong>{user.email}</strong><p>A carteira continua salva neste navegador.</p><button type="button" disabled={busy} onClick={signOut}>Sair da conta</button></div>:<>
      {!authClient&&<p className="account-note">A autenticação ainda precisa ser configurada pelo responsável pelo site.</p>}
      <button className="account-google" type="button" disabled={busy||!authClient} onClick={signInWithGoogle}><span aria-hidden="true" className="google-mark">G</span> Continuar com Google</button>
      <div className="account-divider"><span>ou use seu e-mail</span></div>
      <form onSubmit={submit}><label>E-mail<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@exemplo.com"/></label><label>Senha<input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={mode==='signup'?8:1} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='signup'?'Pelo menos 8 caracteres':'Sua senha'}/></label>
      {mode==='signup'&&<small>Crie uma senha para este site; não use a senha do seu e-mail.</small>}
      <button className="account-submit" type="submit" disabled={busy||!authClient}>{busy?'Aguarde…':mode==='signup'?'Criar conta':'Entrar'}</button></form>
      <button className="account-switch" type="button" onClick={()=>{setMode(mode==='login'?'signup':'login');setError('');setNotice('');setPassword('')}}>{mode==='login'?'Ainda não tem conta? Criar conta':'Já tem conta? Entrar'}</button>
    </>}
    {notice&&<p className="account-note" role="status">{notice}</p>}{error&&<p className="account-error" role="alert">{error}</p>}
  </section></div>;
}
