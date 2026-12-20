import {useEffect,useRef,useState} from 'react';
import {LogOut,Settings,UserCircle,ChevronRight} from 'lucide-react';
import type {User} from 'firebase/auth';

export function ProfileAvatar({user}:{user:User}){
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[user.photoURL]);
 const name=user.displayName||user.email||'User',initials=name.split(/[\s@._-]+/).filter(Boolean).slice(0,2).map(part=>part[0].toUpperCase()).join('');
 return <span className="profile-avatar">{user.photoURL&&!failed?<img src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:initials||'U'}</span>
}
export default function ProfileMenu({user,onSignIn,onManage,onSignOut,blocked=false}:{user:User|null;onSignIn:()=>void;onManage:()=>void;onSignOut:()=>Promise<void>;blocked?:boolean}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!open)return;
 const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};
 const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};
 document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
 return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)};
 },[open]);
 async function logout(){setBusy(true);setError('');try{await onSignOut();setOpen(false)}catch{setError('Unable to sign out. Try again.')}finally{setBusy(false)}}
 return <div className="profile-menu-anchor" ref={root}>
 <button ref={trigger} className={'profile-trigger icon-button'+(!user?' app-signin':'')} aria-label={user?'Account menu':'Sign in'} aria-expanded={user?open:undefined} aria-controls={user&&open?'profile-menu-panel':undefined} onClick={()=>user?setOpen(v=>!v):onSignIn()}>{user?<ProfileAvatar user={user}/>:<><UserCircle/><span>Sign in</span></>}</button>
 {user&&open&&<div id="profile-menu-panel" className="card profile-dropdown" role="group" aria-label="Your account">
 <div className="profile-dropdown-identity"><ProfileAvatar user={user}/><div><strong>{user.displayName||user.email}</strong>{user.displayName&&<small>{user.email}</small>}</div></div>
 <button className="profile-menu-action" onClick={()=>{setOpen(false);onManage()}}><Settings size={17}/> Manage account <ChevronRight size={15}/></button>
 <button className="profile-menu-action" disabled={busy||blocked} onClick={()=>void logout()}><LogOut size={17}/> {busy?'Signing out…':'Sign out'}</button>
 {error&&<p className="error" role="alert">{error}</p>}
 </div>}
 </div>
}
