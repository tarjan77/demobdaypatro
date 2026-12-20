import {useEffect,useRef,useState} from 'react';
import {X, UserCircle, LogOut, Mail, Eye, EyeOff, MailCheck, Lock, CheckCircle2, AlertCircle} from 'lucide-react';
import {createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,signOut,updateProfile,type User} from 'firebase/auth';
import {auth} from '../lib/firebase';
import {continueWithGoogle} from '../lib/googleAuth';
import {signInMethods,setAccountPassword,connectGoogle} from '../lib/accountMethods';

export function authMessage(error:unknown){
  const code=(error as {code?:string})?.code;
  switch(code){
    case 'auth/invalid-credential': case 'auth/wrong-password': case 'auth/user-not-found': return 'Incorrect email or password.';
    case 'auth/email-already-in-use': return 'An account with this email already exists. Sign in instead.';
    case 'auth/user-mismatch': return 'Use the Google account connected to this Birthday Patro account.';
    case 'auth/email-not-verified': return 'Verify your email before managing sign-in methods.';
    case 'auth/password-mismatch': return 'Passwords do not match.';
    case 'auth/missing-current-password': return 'Enter your current password.';
    case 'auth/requires-recent-login': return 'Please sign in again before updating your password.';
    case 'auth/credential-already-in-use': case 'auth/account-exists-with-different-credential': return 'This Google account is already associated with another account. No accounts were merged.';
    case 'auth/provider-already-linked': return 'This sign-in method is already connected.';
    case 'auth/password-does-not-meet-requirements': return 'Choose a stronger password and try again.';
    case 'auth/weak-password': return 'Choose a password with at least 6 characters.';
    case 'auth/invalid-email': return 'Enter a valid email address.';
    case 'auth/popup-closed-by-user': return 'Google sign-in was closed. Try again when ready.';
    case 'auth/popup-blocked': return 'Google sign-in could not open. Please try again or continue with email.';
    case 'auth/redirect-incomplete': return 'Google sign-in did not finish. Please try again or use email sign-in.';
    case 'auth/operation-not-supported-in-this-environment': return 'Google sign-in is unavailable in this browser. Try a regular browser window.';
    case 'auth/operation-not-allowed': return 'This sign-in method is not enabled. Please try another method.';
    case 'auth/unauthorized-domain': return 'This website address is not yet authorized for Google sign-in.';
    case 'auth/network-request-failed': return 'Check your internet connection and try again.';
    case 'auth/too-many-requests': return 'Too many attempts. Please try again later.';
    default: return 'Unable to complete this action. Please try again.';
  }
}
export default function AccountDialog({user,verified,refresh,onClose,initialError='',initialMethods=false}:{initialMethods?:boolean;initialError?:string;user:User|null;verified:boolean;refresh:()=>Promise<void>;onClose:()=>void}){
  const [mode,setMode]=useState<'signin'|'signup'|'reset'>('signin'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(initialError),[name,setName]=useState(''),[resetSent,setResetSent]=useState(false),[resendAt,setResendAt]=useState(0),[now,setNow]=useState(Date.now),[sentEmail,setSentEmail]=useState('');
  const methodsView=initialMethods,[methods,setMethods]=useState(()=>user?signInMethods(user):null),[editingPassword,setEditingPassword]=useState(false),[currentPassword,setCurrentPassword]=useState(''),[newPassword,setNewPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[methodEmailSent,setMethodEmailSent]=useState(false);
  useEffect(()=>{if(!methodsView||!user)return;let active=true;void user.reload().then(()=>{if(active)setMethods(signInMethods(user))}).catch(()=>{});return()=>{active=false}},[methodsView,user]);
  function clearPasswordForm(){setEditingPassword(false);setCurrentPassword('');setNewPassword('');setConfirmation('');setVisible(false)}
  const [errorAttempt,setErrorAttempt]=useState(0);
 const feedback=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(error||message)feedback.current?.scrollIntoView({block:'nearest'})},[error,message]);
  useEffect(()=>{if(!resetSent)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[resetSent]);
  const remaining=Math.max(0,Math.ceil((resendAt-now)/1000));
  async function resetPassword(){if(email.trim().toLowerCase()===sentEmail&&Date.now()<resendAt){setResetSent(true);return}try{await sendPasswordResetEmail(auth,email.trim())}catch(e){if((e as {code?:string})?.code!=='auth/user-not-found')throw e}setSentEmail(email.trim().toLowerCase());setResetSent(true);setNow(Date.now());setResendAt(Date.now()+60000)}
  const dialog=useRef<HTMLElement>(null);
  useEffect(()=>{const prev=document.activeElement as HTMLElement;dialog.current?.focus();return()=>prev?.focus()},[]);
  async function run(action:()=>Promise<unknown>){if(busy)return;setBusy(true);setErrorAttempt(n=>n+1);setError('');setMessage('');try{await action()}catch(e){setError(authMessage(e))}finally{setBusy(false)}}
  function switchMode(m:typeof mode){setMode(m);setResetSent(false);setError('');setMessage('');setPassword('')}
  const notices=<div ref={feedback} className="account-feedback">{error&&<p key={errorAttempt} className="error" role="alert"><AlertCircle size={16} aria-hidden="true"/><span>{error}</span></p>}{message&&<p role="status" className="account-message"><Mail size={16}/>{message}</p>}</div>;
  return <div className="overlay account-overlay" onClick={()=>!busy&&onClose()}>
    <section className="card account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title" tabIndex={-1} ref={dialog} onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'&&!busy)onClose();if(e.key==='Tab'){const els=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),a[href]')??[]);const first=els[0],last=els.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}}}>
      <header className="modal-head"><h2 id="account-title">{user?(methodsView?'Sign-in methods':'Your account'):mode==='signup'?'Create an account':mode==='reset'?(resetSent?'Check your email':'Reset password'):'Sign in'}</h2><button className="icon-button" aria-label="Close account" disabled={busy} onClick={onClose}><X size={20}/></button></header>
      {user&&methodsView?<><p className="method-email">{user.email}</p>
      {methods&&<><div className="signin-method-row"><svg width="21" height="21" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.4 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9l-6.6-5.1a12.4 12.4 0 0 1-18.5-6.5H6v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7.9V14.3H6a20.1 20.1 0 0 0 0 19.4z"/><path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 6 14.3l6.6 5.3A12 12 0 0 1 24 12z"/></svg><div><strong>Google</strong><small>{methods.google?(methods.google.email||'Connected'):'Not connected'}</small></div>{methods.google?<span className="method-connected"><CheckCircle2 size={14}/> Connected</span>:<button className="text-button" disabled={busy||!verified} onClick={()=>void run(async()=>{setMethods(await connectGoogle(user));setMessage('Google sign-in connected.')})}>Connect</button>}</div>
      {!methods.google&&<p>Connect a Google account you own to sign in to this existing account.</p>}
      <div className="signin-method-row"><Lock size={21}/><div><strong>Email &amp; password</strong><small>{methods.password?'Password set':'No password set'}</small></div><button className="text-button" disabled={busy||!verified} onClick={()=>{setEditingPassword(v=>!v);setError('');setMessage('');setMethodEmailSent(false)}}>{methods.password?'Change password':'Set password'}</button></div>
      {editingPassword&&<form className="account-form method-form" onSubmit={e=>{e.preventDefault();void run(async()=>{setMethods(await setAccountPassword(user,newPassword,confirmation,currentPassword));clearPasswordForm();setMessage('Password updated. You can now sign in with your email and password.')})}}>
      {methods.password&&<label>Current password<input type="password" required autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} disabled={busy}/></label>}
      <label>New password<span className="account-password"><input type={visible?'text':'password'} minLength={6} required autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} disabled={busy}/><button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
      <label>Confirm password<input type={visible?'text':'password'} minLength={6} required autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy}/></label>
      {!methods.password&&<p>Confirm your identity with Google before setting a password.</p>}
      <button className="primary-button" type="submit" disabled={busy}>{busy?'Please wait…':methods.password?'Update password':'Set password'}</button>
      <button className="text-button" type="button" disabled={busy||methodEmailSent} onClick={()=>void run(async()=>{if(auth.currentUser?.uid!==user.uid||!user.emailVerified||!user.email)throw {code:'auth/user-mismatch'};await sendPasswordResetEmail(auth,user.email);setMethodEmailSent(true);setMessage('Check your email for a secure password link.')})}>{methodEmailSent?'Email requested':methods.password?'Forgot current password?':'Use an email link instead'}</button>
      <button type="button" className="account-secondary" disabled={busy} onClick={()=>{clearPasswordForm();setError('');setMessage('')}}>Cancel</button></form>}
      {!verified&&<p>Verify your email before changing sign-in methods.</p>}</>}{notices}</>:
      user?<><div className="account-identity">{user.photoURL?<img className="account-avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display='none'}}/>:<UserCircle size={38}/>}<div><strong>{user.displayName||user.email}</strong>{user.displayName&&<small>{user.email}</small>}<small>{verified?'Signed in · Cloud sync enabled':'Email verification required'}</small></div></div>
      {!verified&&<><p>Verify your email to access cloud events. Check your inbox and spam folder.</p><button className="primary-button" disabled={busy} onClick={()=>void run(async()=>{await refresh();if(auth.currentUser?.emailVerified)setMessage('Email verified.');else setMessage('Your email is not verified yet.')})}>I’ve verified my email</button><button className="text-button" disabled={busy} onClick={()=>void run(async()=>{await sendEmailVerification(user);setMessage('Verification email sent.')})}>Resend verification email</button></>}
      <button className="account-secondary" disabled={busy} onClick={()=>void run(async()=>{await signOut(auth);setPassword('');setMode('signin');onClose()})}><LogOut size={17}/> Sign out</button>{notices}</>:
      resetSent&&mode==='reset'?<div className="account-recovery"><MailCheck size={38}/><p>Look for password recovery instructions in your inbox.</p><strong>{email.trim()}</strong><p>Check your spam folder or confirm your email address if nothing arrives.</p>{notices}<button className="primary-button" onClick={()=>switchMode('signin')}>Back to sign in</button><div className="account-switch"><button className="text-button" disabled={busy||remaining>0} onClick={()=>void run(resetPassword)}>{remaining>0?'Resend in '+remaining+'s':'Resend email'}</button><button className="text-button" disabled={busy} onClick={()=>{setResetSent(false);setError('')}}>Change email address</button></div><button className="account-secondary" disabled={busy} onClick={()=>void run(async()=>{await continueWithGoogle();if(auth.currentUser?.emailVerified)onClose()})}>Continue with Google</button></div>:
      <><p>{mode==='reset'?'Enter the email associated with your account.':'Keep your birthdays and special dates safe across devices.'}</p>
      {mode!=='reset'&&<><button className="account-google" disabled={busy} onClick={()=>void run(async()=>{await continueWithGoogle();if(auth.currentUser?.emailVerified)onClose()})}><svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9L31 34c-1.8 1.2-4.2 1.9-7 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7V15H5.8a20 20 0 0 0 0 18z"/><path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15l6.8 5.5C14.2 15.6 18.7 12 24 12z"/></svg> Continue with Google</button><div className="account-divider"><span>or</span></div></>}
      <form className="account-form" onSubmit={e=>{e.preventDefault();void run(async()=>{if(mode==='reset'){await resetPassword();return}if(mode==='signup'){if(!name.trim()){setError('Enter your name.');return}const result=await createUserWithEmailAndPassword(auth,email.trim(),password);setPassword('');await updateProfile(result.user,{displayName:name.trim()});await sendEmailVerification(result.user);setMessage('Verification email sent.')}else{const result=await signInWithEmailAndPassword(auth,email.trim(),password);setPassword('');if(result.user.emailVerified)onClose()}})}}>
        {mode==='signup'&&<label>Full name<input required maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></label>}
        <label>Email<input type="email" required autoComplete="email" placeholder="you@example.com" value={email} disabled={busy} onChange={e=>setEmail(e.target.value)}/></label>
        {mode!=='reset'&&<label>Password<span className="account-password"><input type={visible?'text':'password'} minLength={mode==='signup'?6:undefined} required autoComplete={mode==='signup'?'new-password':'current-password'} value={password} disabled={busy} onChange={e=>setPassword(e.target.value)} placeholder="Password"/><button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>}
        {mode==='signin'&&<button type="button" className="text-button account-forgot" disabled={busy} onClick={()=>switchMode('reset')}>Forgot password?</button>}
        <button className="primary-button" type="submit" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':mode==='reset'?'Send reset email':'Sign in'}</button>
        {notices}
      </form>
      <div className="account-switch">{mode==='signin'?<>New to Birthday Patro? <button className="text-button" disabled={busy} onClick={()=>switchMode('signup')}>Create account</button></>:<button className="text-button" disabled={busy} onClick={()=>switchMode('signin')}>Back to sign in</button>}</div></>}

    </section>
  </div>
}
