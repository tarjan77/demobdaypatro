import {useEffect,useRef,useState} from 'react';
import {X, UserCircle, LogOut, Mail, Eye, EyeOff} from 'lucide-react';
import {createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,signOut,type User} from 'firebase/auth';
import {auth} from '../lib/firebase';

export function authMessage(error:unknown){
  const code=(error as {code?:string})?.code;
  switch(code){
    case 'auth/invalid-credential': return 'Email or password is incorrect.';
    case 'auth/email-already-in-use': return 'An account with this email already exists. Sign in instead.';
    case 'auth/weak-password': return 'Choose a password with at least 6 characters.';
    case 'auth/invalid-email': return 'Enter a valid email address.';
    case 'auth/popup-closed-by-user': return 'Google sign-in was closed. Try again when ready.';
    case 'auth/popup-blocked': return 'Google sign-in could not open. Try the full-page sign-in on the sign-in page, or check your browser settings.';
    case 'auth/redirect-incomplete': return 'Google sign-in did not finish. Please try again or use email sign-in.';
    case 'auth/operation-not-supported-in-this-environment': return 'Google sign-in is unavailable in this browser. Try a regular browser window.';
    case 'auth/operation-not-allowed': return 'This sign-in method is not enabled. Please try another method.';
    case 'auth/unauthorized-domain': return 'This website address is not yet authorized for Google sign-in.';
    case 'auth/network-request-failed': return 'Check your internet connection and try again.';
    case 'auth/too-many-requests': return 'Too many attempts. Please try again later.';
    default: return 'Unable to complete this action. Please try again.';
  }
}
export default function AccountDialog({user,verified,refresh,onClose}:{user:User|null;verified:boolean;refresh:()=>Promise<void>;onClose:()=>void}){
  const [mode,setMode]=useState<'signin'|'signup'|'reset'>('signin'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const dialog=useRef<HTMLElement>(null);
  useEffect(()=>{const prev=document.activeElement as HTMLElement;dialog.current?.focus();return()=>prev?.focus()},[]);
  async function run(action:()=>Promise<unknown>){if(busy)return;setBusy(true);setError('');setMessage('');try{await action()}catch(e){setError(authMessage(e))}finally{setBusy(false)}}
  function switchMode(m:typeof mode){setMode(m);setError('');setMessage('');setPassword('')}
  return <div className="overlay account-overlay" onClick={()=>!busy&&onClose()}>
    <section className="card account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title" tabIndex={-1} ref={dialog} onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'&&!busy)onClose();if(e.key==='Tab'){const els=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')??[]);const first=els[0],last=els.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}}}>
      <header className="modal-head"><h2 id="account-title">{user?'Your account':mode==='signup'?'Create an account':mode==='reset'?'Reset password':'Sign in'}</h2><button className="icon-button" aria-label="Close account" disabled={busy} onClick={onClose}><X size={20}/></button></header>
      {user?<><div className="account-identity"><UserCircle size={38}/><div><strong>{user.displayName||user.email}</strong>{user.displayName&&<small>{user.email}</small>}<small>{verified?'Signed in · Cloud events':'Email verification required'}</small></div></div>
      {!verified&&<><p>Verify your email to access cloud events. Check your inbox and spam folder.</p><button className="primary-button" disabled={busy} onClick={()=>void run(async()=>{await refresh();if(auth.currentUser?.emailVerified)setMessage('Email verified.');else setMessage('Your email is not verified yet.')})}>I’ve verified my email</button><button className="text-button" disabled={busy} onClick={()=>void run(async()=>{await sendEmailVerification(user);setMessage('Verification email sent.')})}>Resend verification email</button></>}
      <button className="account-secondary" disabled={busy} onClick={()=>void run(async()=>{await signOut(auth);setPassword('');setMode('signin');onClose()})}><LogOut size={17}/> Sign out</button><a className="text-button" href="/delete-account">Delete account</a></>:
      <><p>{mode==='reset'?'Enter the email associated with your account.':'Keep your birthdays and special dates safe across devices.'}</p>
      {mode!=='reset'&&<><button className="account-google" disabled={busy} onClick={()=>window.location.assign(mode==='signup'?'/signup':'/login')}><svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9L31 34c-1.8 1.2-4.2 1.9-7 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7V15H5.8a20 20 0 0 0 0 18z"/><path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15l6.8 5.5C14.2 15.6 18.7 12 24 12z"/></svg> Continue with Google</button><div className="account-divider"><span>or</span></div></>}
      <form className="account-form" onSubmit={e=>{e.preventDefault();void run(async()=>{if(mode==='reset'){await sendPasswordResetEmail(auth,email.trim());setMessage('If an account exists, a reset email will be sent.');return}if(mode==='signup'){const result=await createUserWithEmailAndPassword(auth,email.trim(),password);setPassword('');await sendEmailVerification(result.user);setMessage('Verification email sent.')}else{const result=await signInWithEmailAndPassword(auth,email.trim(),password);setPassword('');if(result.user.emailVerified)onClose()}})}}>
        <label>Email<input type="email" required autoComplete="email" placeholder="you@example.com" value={email} disabled={busy} onChange={e=>setEmail(e.target.value)}/></label>
        {mode!=='reset'&&<label>Password<span className="account-password"><input type={visible?'text':'password'} minLength={mode==='signup'?6:undefined} required autoComplete={mode==='signup'?'new-password':'current-password'} value={password} disabled={busy} onChange={e=>setPassword(e.target.value)} placeholder="Password"/><button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>}
        {mode==='signin'&&<button type="button" className="text-button account-forgot" disabled={busy} onClick={()=>switchMode('reset')}>Forgot password?</button>}
        <button className="primary-button" type="submit" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':mode==='reset'?'Send reset email':'Sign in'}</button>
      </form>
      <div className="account-switch">{mode==='signin'?<>New to Birthday Patro? <button className="text-button" disabled={busy} onClick={()=>switchMode('signup')}>Create account</button></>:<button className="text-button" disabled={busy} onClick={()=>switchMode('signin')}>Back to sign in</button>}</div></>}
      {error&&<p className="error" role="alert">{error}</p>}{message&&<p role="status" className="account-message"><Mail size={16}/>{message}</p>}
    </section>
  </div>
}
