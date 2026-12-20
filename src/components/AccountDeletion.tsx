import {useEffect,useState} from 'react';
import {onAuthStateChanged,type User} from 'firebase/auth';
import {auth} from '../lib/firebase';
import {deletionRequest,confirmIdentity,type DeletionResponse} from '../lib/accountDeletion';
import {authMessage} from './AccountDialog';
const date=(ms:number)=>new Intl.DateTimeFormat(undefined,{dateStyle:'long',timeStyle:'short'}).format(ms);
export default function AccountDeletion(){
 const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[status,setStatus]=useState<DeletionResponse|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[password,setPassword]=useState('');
 useEffect(()=>onAuthStateChanged(auth,u=>{setUser(u);setReady(true);setStatus(null);setConfirm(false);setPassword('')}),[]);
 useEffect(()=>{let active=true;if(user)void deletionRequest(user).then(s=>{if(active)setStatus(s)}).catch(()=>{if(active)setError('Unable to check deletion availability. Please try again.')});return()=>{active=false}},[user]);
 async function submit(method:'google'|'password'){
  if(!user||busy)return;setBusy(true);setError('');
  try{await confirmIdentity(user,method,password);const result=await deletionRequest(user,status?.request?'cancel':'schedule');setStatus(result);setConfirm(false)}
  catch(e){setError((e as {code?:string}).code?authMessage(e):e instanceof Error?e.message:'Please try again.')}
  finally{setBusy(false);setPassword('')}
 }
 if(!ready)return <p role="status">Checking your account…</p>;
 if(!user)return <><p>Sign in to manage deletion of your own account.</p><p><a className="site-button" href="/login?next=%2Fdelete-account">Sign in</a></p></>;
 if(!status)return <p role="status">{error||'Checking deletion availability…'}</p>;
 if(!status.enabled)return <><p>Self-service deletion is temporarily unavailable. You can request account removal through support.</p><p><a href="mailto:info@birthdaypatro.com?subject=Account%20deletion">Contact support</a></p></>;
 const pending=status.request;
 const canCancel=pending?.status==='pending'&&pending.dueAt>Date.now();
 const canAct=!pending||canCancel;
 const methods=user.providerData.map(p=>p.providerId);
 return <section className="deletion-controls">
 <h2>{pending?'Account deletion scheduled':'Delete your account'}</h2>
 <p>{pending?(canCancel?'Your account is scheduled for deletion after '+date(pending.dueAt)+'. You can cancel before then.':'Your cancellation period has ended. Your account is awaiting permanent deletion.'):'Your account and cloud data will be permanently deleted after a 7-day cancellation period, at the next scheduled cleanup. You can cancel before the period ends.'}</p>
 {canAct&&!confirm&&<button className={pending?'site-button':'deletion-danger'} onClick={()=>setConfirm(true)}>{pending?'Cancel account deletion':'Schedule account deletion'}</button>}
 {canAct&&confirm&&<div className="deletion-confirm"><strong>Confirm your identity to {pending?'cancel deletion':'schedule deletion'}</strong>
 {methods.includes('google.com')&&<button className="auth-google" disabled={busy} onClick={()=>void submit('google')}>Continue with Google</button>}
 {methods.includes('password')&&<form className="auth-form" onSubmit={e=>{e.preventDefault();void submit('password')}}><label>Current password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><button className={pending?'site-button':'deletion-danger'} disabled={busy}>{busy?'Please wait…':pending?'Confirm cancellation':'Confirm account deletion'}</button></form>}
 <button className="auth-link" disabled={busy} onClick={()=>{setConfirm(false);setPassword('');setError('')}}>Go back</button></div>}
 {error&&<p className="auth-alert" role="alert">{error}</p>}
 </section>
}
