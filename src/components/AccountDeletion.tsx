import {useEffect,useState} from 'react';
import {onAuthStateChanged,signOut,type User} from 'firebase/auth';
import {Trash2,AlertCircle,ShieldCheck} from 'lucide-react';
import {auth} from '../lib/firebase';
import {deletionRequest,confirmIdentity,type DeletionResponse} from '../lib/accountDeletion';
import {authMessage} from './AccountDialog';
import GoogleLogo from './GoogleLogo';
import DeletionDialog from './DeletionDialog';
import DeletionSkeleton from './DeletionSkeleton';
import {deletionNoticeDestination} from '../lib/deletionNotice';
import {PendingDeletion} from './DeletionGate';
import {useDeletionStatus} from '../lib/useDeletionStatus';
import '../styles/deletion.css';

export default function AccountDeletion(){
 const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[status,setStatus]=useState<DeletionResponse|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[password,setPassword]=useState(''),[attempt,setAttempt]=useState(0),[redirecting,setRedirecting]=useState(false);
 const deletion=useDeletionStatus(user);
 useEffect(()=>{return onAuthStateChanged(auth,u=>{setUser(u);setReady(true);setStatus(null);setConfirm(false);setPassword('')})},[]);
 useEffect(()=>{let active=true;if(user)void deletionRequest(user).then(s=>{if(active)setStatus(s)}).catch(()=>{if(active)setError('Unable to check deletion availability. Please try again.')});return()=>{active=false}},[user,attempt]);
 async function submit(method:'google'|'password'){
  if(!user||busy)return;setBusy(true);setError('');
  try{
   await confirmIdentity(user,method,password);
   const result=await deletionRequest(user,'schedule');
   if(!result.enabled||!result.request)throw Error('Unable to schedule deletion. Please try again.');
   setStatus(result);setConfirm(false);setRedirecting(true);
   // The request is committed before signing out. The app gate remains locked
   // even if sign-out fails or another browser tab is already open.
   await signOut(auth);
   location.replace(deletionNoticeDestination());
  }catch(e){setRedirecting(false);setError((e as {code?:string}).code?authMessage(e):e instanceof Error?e.message:'Please try again.')}
  finally{setBusy(false);setPassword('')}
 }
 if(!ready||redirecting)return <DeletionSkeleton/>;
 if(!user)return <section className="deletion-controls"><p>Sign in to manage deletion of your own account.</p><a className="site-button" href="/login?next=%2Fdelete-account">Sign in</a></section>;
 const pending=deletion.request||status?.request;
 if(pending)return <div className="public-deletion-pending"><PendingDeletion user={user} request={pending} onCanceled={()=>{location.replace('/app?tab=Calendar&deletionCanceled=1')}}/></div>;
 if(deletion.phase!=='ready'||!status)return <section className="deletion-controls">{error||deletion.phase==='error'?<><p role="alert">Unable to check deletion availability. Please try again.</p><button className="deletion-secondary" onClick={()=>{setError('');setAttempt(n=>n+1);deletion.retry()}}>Try again</button></>:<DeletionSkeleton/>}</section>;
 if(!status.enabled)return <><p>Self-service deletion is temporarily unavailable. You can request account removal through support.</p><p><a href="mailto:info@birthdaypatro.com?subject=Account%20deletion">Contact support</a></p></>;
 const methods=user.providerData.map(p=>p.providerId);
 return <section className="deletion-controls">
 <h2>Delete your account</h2>
 <p>Your account and cloud data will be permanently deleted after a 7-day cancellation period, at the next scheduled cleanup. You can cancel before the period ends.</p>
 <button className="deletion-danger" onClick={()=>{setError('');setConfirm(true)}} disabled={busy}><Trash2 size={16}/> Delete account</button>
 {confirm&&<DeletionDialog title="Confirm your identity" description="Verify your identity to schedule deletion of your account and cloud data." icon={<span className="deletion-icon deletion-identity-icon"><ShieldCheck size={25}/></span>} busy={busy} onDismiss={()=>{setConfirm(false);setPassword('');setError('')}}>
 {methods.includes('google.com')&&<button className="auth-google" disabled={busy} onClick={()=>void submit('google')}><GoogleLogo/> {busy?'Please wait…':'Continue with Google'}</button>}
 {methods.includes('password')&&<form className="auth-form" onSubmit={e=>{e.preventDefault();void submit('password')}}><label>Current password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><button className="deletion-danger" disabled={busy}>{busy?'Please wait…':'Confirm account deletion'}</button></form>}
 {error&&<p className="deletion-error" role="alert"><AlertCircle size={16}/>{error}</p>}
 <button className="deletion-secondary" disabled={busy} onClick={()=>{setConfirm(false);setPassword('');setError('')}}>Keep account</button>
 </DeletionDialog>}
 {!confirm&&error&&<p className="deletion-error" role="alert"><AlertCircle size={16}/>{error}</p>}
 </section>
}
