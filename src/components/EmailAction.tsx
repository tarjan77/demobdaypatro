import {useEffect,useRef,useState} from 'react';
import {Eye,EyeOff,MailCheck,AlertCircle} from 'lucide-react';
import {applyActionCode,checkActionCode,confirmPasswordReset,verifyPasswordResetCode} from 'firebase/auth';
import {auth} from '../lib/firebase';

type State='loading'|'reset'|'confirm'|'success'|'invalid';
export default function EmailAction(){
 const [state,setState]=useState<State>('loading'),[mode,setMode]=useState(''),[code,setCode]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [errorAttempt,setErrorAttempt]=useState(0);
 const feedback=useRef<HTMLDivElement>(null);
 useEffect(()=>{let active=true;const q=new URLSearchParams(window.location.search),action=q.get('mode')||'',token=q.get('oobCode')||'';setMode(action);setCode(token);
 if(!token||!['resetPassword','verifyEmail','recoverEmail','verifyAndChangeEmail'].includes(action)){setState('invalid');return}
 // Only use the configured Firebase project; never trust arbitrary API keys or continue URLs from links.
 const task=action==='resetPassword'?verifyPasswordResetCode(auth,token):checkActionCode(auth,token).then(info=>{const expected={verifyEmail:'VERIFY_EMAIL',recoverEmail:'RECOVER_EMAIL',verifyAndChangeEmail:'VERIFY_AND_CHANGE_EMAIL'}[action];if(info.operation!==expected)throw Error('Invalid action');return info.data.email||''});
 void task.then(address=>{if(active){setEmail(address);setState(action==='resetPassword'?'reset':'confirm')}}).catch(()=>{if(active)setState('invalid')});
 return()=>{active=false};
 },[]);
 useEffect(()=>{if(error)feedback.current?.scrollIntoView({block:'nearest'})},[error]);
 async function submit(){if(busy)return;setErrorAttempt(n=>n+1);setError('');if(state==='reset'&&(password.length<6||password!==confirm)){setError(password.length<6?'Choose a password with at least 6 characters.':'Passwords do not match.');return}
 setBusy(true);try{if(state==='reset')await confirmPasswordReset(auth,code,password);else await applyActionCode(auth,code);setPassword('');setConfirm('');setState('success');window.history.replaceState(null,'',window.location.pathname)}catch(e){const c=(e as {code?:string})?.code;if(c==='auth/expired-action-code'||c==='auth/invalid-action-code'||c==='auth/user-disabled')setState('invalid');else setError(c==='auth/weak-password'||c==='auth/password-does-not-meet-requirements'?'Choose a stronger password and try again.':'Unable to complete this request. Please try again.')}finally{setBusy(false)}}
 const heading=mode==='resetPassword'?'Reset your password':mode==='recoverEmail'?'Restore your email address':'Verify your email address';
 return <section className="auth-card" aria-label="Account security">
 {state==='loading'?<p role="status">Checking your link…</p>:state==='invalid'?<><AlertCircle size={36} color="#a44b45"/><h2>This link is invalid or expired</h2><p>Request a new email from Birthday Patro and try again.</p><a className="site-button" href={mode==='resetPassword'?'/forgot-password':'/login'}>{mode==='resetPassword'?'Request a new link':'Back to sign in'}</a></>:state==='success'?<><MailCheck size={40} color="#37734f"/><h2>{mode==='resetPassword'?'Password updated':mode==='recoverEmail'?'Email restored':'Email verified'}</h2><p>{mode==='resetPassword'?'Your new password is ready to use.':'Your account has been updated successfully.'}</p><a className="site-button" href="/login">Back to sign in</a></>:<><h2>{heading}</h2><p>{email}</p><form className="auth-form" onSubmit={e=>{e.preventDefault();void submit()}}>
 {state==='reset'&&<><label>New password<span className="auth-password"><input type={visible?'text':'password'} required minLength={6} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/><button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></span></label><label>Confirm password<input type={visible?'text':'password'} required minLength={6} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={busy}/></label></>}
 <button className="site-button" type="submit" disabled={busy}>{busy?'Please wait…':state==='reset'?'Update password':mode==='recoverEmail'?'Restore email':'Verify email'}</button>{error&&<div key={errorAttempt} ref={feedback} role="alert" className="auth-alert"><AlertCircle size={16} aria-hidden="true"/><span>{error}</span></div>}</form><a className="auth-link auth-switch" href="/login">Back to sign in</a></>}
 </section>
}
