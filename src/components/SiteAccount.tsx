import {useEffect,useState} from 'react';
import {onAuthStateChanged,signOut,type User} from 'firebase/auth';
import {ArrowRight,Check,LogIn} from 'lucide-react';
import {auth} from '../lib/firebase';
import ProfileMenu from './ProfileMenu';
function useSiteUser(){
 const [user,setUser]=useState<User|null>(null);
 const [ready,setReady]=useState(false);
 useEffect(()=>onAuthStateChanged(auth,u=>{setUser(u);setReady(true)}),[]);
 return {user,ready};
}
export function SiteAccountNav(){
 const {user,ready}=useSiteUser();
 return <div className="site-nav-actions">
 {ready&&!user&&<a className="site-signin" href="/login">Sign in</a>}
 <a className="site-button site-button-small" href="/app?tab=Calendar">Open calendar <ArrowRight size={15}/></a>
 {user&&<ProfileMenu user={user} onSignIn={()=>location.assign('/login')} onManage={()=>location.assign('/app?tab=Settings')} onSignOut={()=>signOut(auth)}/>}
 </div>
}
export function SiteSignInLink(){const {user,ready}=useSiteUser();return ready&&!user?<a className="mobile-signin-pill" href="/login"><LogIn size={15}/> Sign in</a>:null}
export function HeroActions(){const {user}=useSiteUser();return <><div className="hero-actions">{user?<a className="site-button" href="/app?tab=Calendar">Open calendar <ArrowRight size={19}/></a>:<><a className="site-button" href="/signup">Get started for free <ArrowRight size={19}/></a><a className="site-button secondary" href="/app?tab=Calendar">Open calendar</a></>}</div>{!user&&<small className="hero-note"><Check size={15}/> No account needed to explore.</small>}</>}
export function FinalAction(){const {user}=useSiteUser();return <a className="site-button light" href={user?'/app?tab=Calendar':'/signup'}>{user?'Open calendar':'Get started for free'} <ArrowRight size={18}/></a>}

export function FeatureActions(){const {user}=useSiteUser();return <div className="content-cta">{!user&&<a className="site-button" href="/signup">Get started for free <ArrowRight size={17}/></a>}<a className={user?"site-button":"site-button secondary"} href="/app?tab=Calendar">Open calendar{user&&<ArrowRight size={17}/>}</a></div>}
