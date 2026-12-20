import {useEffect,useState} from 'react';
import {CalendarHeart,Clock,LogOut,AlertCircle} from 'lucide-react';
import {signOut,type User} from 'firebase/auth';
import {auth} from '../lib/firebase';
import {deletionRequest,type DeletionRequest} from '../lib/accountDeletion';
import '../styles/deletion.css';
import DeletionSkeleton from './DeletionSkeleton';

export function PendingDeletion({user,request,onCanceled}:{user:User;request:DeletionRequest;onCanceled:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[now,setNow]=useState(Date.now);
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[]);
 const remaining=Math.max(0,request.dueAt-now),canCancel=request.status==='pending'&&remaining>0;
 const days=Math.ceil(remaining/86400000);
 const deadline=new Intl.DateTimeFormat(undefined,{dateStyle:'long',timeStyle:'short'}).format(request.dueAt);
 async function cancel(){
  if(busy||!canCancel)return;setBusy(true);setError('');
  try{const result=await deletionRequest(user,'cancel');if(!result.enabled||result.request)throw Error('Unable to cancel deletion. Please try again.');onCanceled()}
  catch(e){setError(e instanceof Error?e.message:'Unable to cancel deletion. Please try again.')}
  finally{setBusy(false)}
 }
 async function leave(){setBusy(true);setError('');try{await signOut(auth);location.replace('/')}catch{setError('Unable to sign out. Please try again.');setBusy(false)}}
 return <section className="deletion-panel" aria-labelledby="deletion-title">
  <span className="deletion-icon"><Clock size={25}/></span>
  <h1 id="deletion-title">Account deletion scheduled</h1>
  <p>{canCancel?'Your account is scheduled for permanent deletion. Cancel the request to regain access to your calendar.':'Your cancellation period has ended. Your account is awaiting permanent deletion.'}</p>
  {canCancel&&<div className="deletion-deadline"><div><strong>{days} {days===1?'day':'days'} remaining</strong><small>Cancel before {deadline}</small></div><div className="deletion-progress" role="progressbar" aria-label="Cancellation period remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.ceil(remaining/6048000))}><span style={{width:Math.min(100,remaining/6048000)+'%'}}/></div></div>}
  {error&&<p className="deletion-error" role="alert"><AlertCircle size={16}/>{error}</p>}
  {canCancel&&<button className="deletion-primary" disabled={busy} onClick={()=>void cancel()}>{busy?'Please wait…':'Cancel account deletion'}</button>}
  <button className="deletion-secondary" disabled={busy} onClick={()=>void leave()}><LogOut size={17}/> Sign out</button>
 </section>
}
export default function DeletionGate({user,request,phase,retry,onCanceled}:{user:User;request:DeletionRequest|null;phase:string;retry:()=>void;onCanceled:()=>void}){
 useEffect(()=>{let theme='system';try{theme=JSON.parse(localStorage.getItem('bp-theme')||'"system"')}catch{}const media=matchMedia('(prefers-color-scheme: dark)'),sync=()=>{document.documentElement.dataset.theme=theme==='dark'||(theme==='system'&&media.matches)?'dark':'light'};sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync)},[]);
 return <div className="deletion-gate"><a href="/" className="brand deletion-brand"><span className="logo"><CalendarHeart size={23}/></span><span>Birthday<span className="brand-light"> Patro</span></span></a>
 {phase==='loading'?<DeletionSkeleton card/>:phase==='ready'&&request?<PendingDeletion user={user} request={request} onCanceled={onCanceled}/>:<section className="deletion-panel" aria-live="polite">{phase==='error'?<><span className="deletion-icon"><AlertCircle size={25}/></span><h1>Unable to check account status</h1><p>Reconnect and try again to open your calendar.</p><button className="deletion-primary" onClick={retry}>Try again</button><button className="deletion-secondary" onClick={()=>void signOut(auth)}>Sign out</button></>:<DeletionSkeleton/>}</section>}
 </div>
}
