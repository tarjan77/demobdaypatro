import {useEffect,useState} from 'react';
import {onAuthStateChanged,signOut,type User} from 'firebase/auth';
import {Clock,Trash2,AlertCircle,LoaderCircle} from 'lucide-react';
import {auth} from '../lib/firebase';
import {deletionRequest,confirmIdentity,type DeletionResponse} from '../lib/accountDeletion';
import {authMessage} from './AccountDialog';
import {PendingDeletion} from './DeletionGate';
import {useDeletionStatus} from '../lib/useDeletionStatus';
import '../styles/deletion.css';

export default function AccountDeletion(){
 const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[status,setStatus]=useState<DeletionResponse|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[password,setPassword]=useState(''),[attempt,setAttempt]=useState(0),[scheduled,setScheduled]=useState(false);
 const deletion=useDeletionStatus(user);
 useEffect(()=>{setScheduled(new URLSearchParams(location.search).get('scheduled')==='1');return onAuthStateChanged(auth,u=>{setUser(u);setReady(true);setStatus(null);setConfirm(false);setPassword('')})},[]);
 useEffect(()=>{let active=true;if(user)void deletionRequest(user).then(s=>{if(active)setStatus(s)}).catch(()=>{if(active)setError('Unable to check deletion availability. Please try again.')});return()=>{active=false}},[user,attempt]);
 async function submit(method:'google'|'password'){
  if(!user||busy)return;setBusy(true);setError('');
  try{
   await confirmIdentity(user,method,password);
   const result=await deletionRequest(user,'schedule');
   if(!result.enabled||!result.request)throw Error('Unable to schedule deletion. Please try again.');
   setStatus(result);setConfirm(false);setScheduled(true);
   // The request is committed before signing out. The app gate remains locked
   // even if sign-out fails or another browser tab is already open.
   await signOut(auth);
   location.replace('/delete-account?scheduled=1');
  }catch(e){setError((e as {code?:string}).code?authMessage(e):e instanceof Error?e.message:'Please try again.')}
  finally{setBusy(false);setPassword('')}
 }
 if(!ready)return <p role="status" className="deletion-loading"><LoaderCircle className="deletion-spinner" size={18}/> Checking your account…</p>;
 if(!user)return <section className="deletion-controls">{scheduled?<><span className="deletion-icon"><Clock size={25}/></span><h2>Account deletion scheduled</h2><p>You have been signed out. Sign in within 7 days if you change your mind and want to cancel your request.</p></>:<p>Sign in to manage deletion of your own account.</p>}<a className="site-button" href="/login?next=%2Fdelete-account">Sign in</a></section>;
 const pending=deletion.request||status?.request;
 if(pending)return <div className="public-deletion-pending"><PendingDeletion user={user} request={pending} onCanceled={()=>{location.replace('/app?tab=Calendar&deletionCanceled=1')}}/></div>;
 if(deletion.phase!=='ready'||!status)return <section className="deletion-controls">{error||deletion.phase==='error'?<><p role="alert">Unable to check deletion availability. Please try again.</p><button className="deletion-secondary" onClick={()=>{setError('');setAttempt(n=>n+1);deletion.retry()}}>Try again</button></>:<p role="status" className="deletion-loading"><LoaderCircle className="deletion-spinner" size={18}/> Checking your account…</p>}</section>;
 if(!status.enabled)return <><p>Self-service deletion is temporarily unavailable. You can request account removal through support.</p><p><a href="mailto:info@birthdaypatro.com?subject=Account%20deletion">Contact support</a></p></>;
 const methods=user.providerData.map(p=>p.providerId);
 return <section className="deletion-controls">
 <h2>Delete your account</h2>
 <p>Your account and cloud data will be permanently deleted after a 7-day cancellation period, at the next scheduled cleanup. You can cancel before the period ends.</p>
 {!confirm?<button className="deletion-danger" onClick={()=>setConfirm(true)}><Trash2 size={16}/> Delete account</button>:<div className="deletion-confirm"><strong>Confirm your identity</strong><p>Confirm your identity to schedule account deletion.</p>
 {methods.includes('google.com')&&<button className="auth-google" disabled={busy} onClick={()=>void submit('google')}>Continue with Google</button>}
 {methods.includes('password')&&<form className="auth-form" onSubmit={e=>{e.preventDefault();void submit('password')}}><label>Current password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><button className="deletion-danger" disabled={busy}>{busy?'Please wait…':'Confirm account deletion'}</button></form>}
 <button className="deletion-secondary" disabled={busy} onClick={()=>{setConfirm(false);setPassword('');setError('')}}>Keep account</button></div>}
 {error&&<p className="deletion-error" role="alert"><AlertCircle size={16}/>{error}</p>}
 </section>
}
