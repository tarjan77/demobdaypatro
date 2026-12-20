import {useEffect,useRef,useState} from 'react';
import {Eye,EyeOff,MailCheck,ArrowRight,AlertCircle} from 'lucide-react';
import {auth} from '../lib/firebase';
import {useDeletionStatus} from '../lib/useDeletionStatus';
import {onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,updateProfile,signOut,type User} from 'firebase/auth';
import {authMessage} from './AccountDialog';
import {canUseGoogleRedirect,continueWithGoogle,finishGoogleRedirect} from '../lib/googleAuth';

type Mode='login'|'signup'|'forgot-password';
function GoogleLogo(){return <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9L31 34c-1.8 1.2-4.2 1.9-7 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7V15H5.8a20 20 0 0 0 0 18z"/><path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15l6.8 5.5C14.2 15.6 18.7 12 24 12z"/></svg>}
export default function AuthPage({mode}:{mode:Mode}){
 const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[verified,setVerified]=useState(false),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const deletion=useDeletionStatus(user&&!verified?user:null);
 useEffect(()=>{if(ready&&user&&!verified&&deletion.request)window.location.replace('/app?tab=Calendar')},[ready,user,verified,deletion.request]);
 const [resetSent,setResetSent]=useState(false),[resendAt,setResendAt]=useState(0),[now,setNow]=useState(Date.now),[sentEmail,setSentEmail]=useState('');
 const [errorAttempt,setErrorAttempt]=useState(0);
 const feedback=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(error||message)feedback.current?.scrollIntoView({block:'nearest'})},[error,message]);
 useEffect(()=>{if(!resetSent)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[resetSent]);
 const remaining=Math.max(0,Math.ceil((resendAt-now)/1000));
 const signup=mode==='signup',reset=mode==='forgot-password';
 useEffect(()=>{
   let active=true,authReady=false,redirectReady=!canUseGoogleRedirect;
   const readyIfComplete=()=>{if(active&&authReady&&redirectReady)setReady(true)};
   const unsubscribe=onAuthStateChanged(auth,u=>{if(active){setUser(u);setVerified(!!u?.emailVerified);authReady=true;readyIfComplete()}});
   if(!redirectReady)void finishGoogleRedirect().then(result=>{
     if(active&&result?.user.emailVerified)window.location.replace(destination());
   }).catch(e=>{if(active)setError(authMessage(e))}).finally(()=>{redirectReady=true;readyIfComplete()});
   return()=>{active=false;unsubscribe()};
 },[reset]);
 async function run(action:()=>Promise<void>){if(busy||!ready)return;setBusy(true);setErrorAttempt(n=>n+1);setError('');setMessage('');try{await action()}catch(e){setError(authMessage(e))}finally{setBusy(false)}}
 const destination=()=>new URLSearchParams(location.search).get('next')==='/delete-account'?'/delete-account':'/app?tab=Calendar';
 const openApp=()=>window.location.assign(destination());
 useEffect(()=>{if(ready&&user&&verified&&!reset)window.location.replace(destination())},[ready,user,verified,reset]);
 async function google(){await continueWithGoogle();if(auth.currentUser?.emailVerified)openApp()}
 async function submit(){if(reset){if(email.trim().toLowerCase()===sentEmail&&Date.now()<resendAt){setResetSent(true);return}try{await sendPasswordResetEmail(auth,email.trim())}catch(e){if((e as {code?:string})?.code!=='auth/user-not-found')throw e}setSentEmail(email.trim().toLowerCase());setResetSent(true);setNow(Date.now());setResendAt(Date.now()+60000);return}
 if(signup){if(!name.trim()){setError('Enter your name.');return}const result=await createUserWithEmailAndPassword(auth,email.trim(),password);setPassword('');await updateProfile(result.user,{displayName:name.trim()});await sendEmailVerification(result.user);setMessage('Verification email sent.');return}
 const result=await signInWithEmailAndPassword(auth,email.trim(),password);setPassword('');if(result.user.emailVerified)openApp()}
 const notices=<>{error&&<div key={errorAttempt} ref={feedback} className="auth-alert" role="alert"><AlertCircle size={16} aria-hidden="true"/><span>{error}</span></div>}{message&&<div ref={feedback} className="auth-success" role="status">{message}</div>}</>;
 return <section className="auth-card" aria-label={signup?'Create account':reset?'Reset password':'Sign in'}>
 {user&&!reset?<><h2>{verified?'Welcome back':'Check your email'}</h2><p>{verified?'You’re signed in as '+(user.email||user.displayName)+'.':'We need to verify '+user.email+' before you can save to the cloud.'}</p>{verified?<a className="site-button" href="/app?tab=Calendar">Open your calendar <ArrowRight size={17}/></a>:<><MailCheck size={40} color="#37734f"/><button disabled={busy} className="site-button" onClick={()=>void run(async()=>{await user.reload();await user.getIdToken(true);setVerified(user.emailVerified);if(user.emailVerified)openApp();else setMessage('Your email is not verified yet. Check the link in your inbox.')})}>I’ve verified my email</button><button disabled={busy} className="auth-secondary" onClick={()=>void run(async()=>{await sendEmailVerification(user);setMessage('Verification email sent.')})}>Resend verification email</button></>}<button disabled={busy} className="auth-secondary" onClick={()=>void run(async()=>{await signOut(auth);setPassword('')})}>Sign out</button>{notices}</>:reset&&resetSent?<div className="auth-recovery" role="region" aria-label="Password recovery">
 <span className="auth-recovery-icon"><MailCheck size={30}/></span><h2>Check your email</h2><p>Look for password recovery instructions in your inbox.</p><strong>{email.trim()}</strong><p>Didn't receive an email? Check your spam folder or confirm your email address.</p>
 {notices}<a className="site-button" href="/login">Back to sign in</a><div className="auth-recovery-actions"><button className="auth-link" disabled={busy||remaining>0} onClick={()=>void run(submit)}>{remaining>0?'Resend in '+remaining+'s':'Resend email'}</button><button className="auth-link" disabled={busy} onClick={()=>{setResetSent(false);setError('')}}>Change email address</button></div><p className="auth-guest">Originally signed up with Google?</p><button type="button" className="auth-google" disabled={!ready||busy} onClick={()=>void run(google)}><GoogleLogo/> Continue with Google</button></div>:
 <><h2>{signup?'Create your account':reset?'Reset your password':'Sign in'}</h2><p>{signup?'Keep your special days with you, wherever you go.':reset?'We’ll send a reset link to your email.':'Welcome back to your personal calendar.'}</p>
 {!reset&&<><button type="button" disabled={!ready||busy} className="auth-google" onClick={()=>void run(()=>google())}><GoogleLogo/> {busy?'Please wait…':'Continue with Google'}</button><div className="auth-divider">or</div></>}
 <form className="auth-form" onSubmit={e=>{e.preventDefault();void run(submit)}}>
 {signup&&<label>Full name<input maxLength={100} required autoComplete="name" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></label>}
 <label>Email address<input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label>
 {!reset&&<label>Password<span className="auth-password"><input type={visible?'text':'password'} required minLength={signup?6:undefined} autoComplete={signup?'new-password':'current-password'} placeholder={signup?'At least 6 characters':'Your password'} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/><button aria-label={visible?'Hide password':'Show password'} type="button" onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></span></label>}
 {mode==='login'&&<a className="auth-link auth-forgot" href="/forgot-password">Forgot password?</a>}
 <button className="site-button" disabled={busy||!ready} type="submit">{busy?'Please wait…':signup?'Create account':reset?'Send reset email':'Sign in'}</button>
 {notices}</form>
 {!reset&&<p className="auth-note">By continuing, you agree to our <a className="auth-link" href="/terms">Terms of Service</a> and acknowledge our <a className="auth-link" href="/privacy">Privacy Policy</a>.</p>}
 <p className="auth-switch">{signup?'Already have an account? ':reset?'Remembered your password? ':'New to Birthday Patro? '}<a className="auth-link" href={mode==='login'?'/signup':'/login'}>{mode==='login'?'Create account':'Sign in'}</a></p><p className="auth-guest"><a className="auth-link" href="/app?tab=Calendar">Continue as a guest</a></p></>}

 </section>
}
