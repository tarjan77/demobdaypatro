import {useEffect,useState} from 'react';
import {doc,onSnapshot} from 'firebase/firestore';
import type {User} from 'firebase/auth';
import {db} from './firebase';
import {deletionRequest,type DeletionRequest} from './accountDeletion';

type State={uid:string;phase:'loading'|'ready'|'error';request:DeletionRequest|null};
export function useDeletionStatus(user:User|null){
 const [state,setState]=useState<State|null>(null),[attempt,setAttempt]=useState(0);
 const uid=user?.uid;
 useEffect(()=>{
  if(!user||!uid)return;
  let active=true,fallback=false,inFlight=false,refreshAgain=false;
  let timer:ReturnType<typeof setInterval>|undefined;
  const update=(phase:State['phase'],request:DeletionRequest|null=null)=>{if(active)setState({uid,phase,request})};
  update('loading');
  // A cached absence is not proof that the account is active.
  const timeout=setTimeout(()=>{if(!fallback)update('error')},15000);
  async function check(){
   if(!active)return;
   if(inFlight){refreshAgain=true;return}
   inFlight=true;
   try{const result=await deletionRequest(user!);if(!result.enabled)throw Error('Status unavailable');update('ready',result.request)}
   catch{update('error')}
   finally{inFlight=false;if(refreshAgain){refreshAgain=false;void check()}}
  }
  const focus=()=>{if(fallback&&document.visibilityState==='visible')void check()};
  const unsubscribe=onSnapshot(doc(db,'accountDeletionRequests',uid),{includeMetadataChanges:true},snap=>{
   if(!active||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
   clearTimeout(timeout);
   if(!snap.exists()){update('ready');return}
   const data=snap.data(),status=data.status,dueAt=data.dueAt?.toMillis?.();
   if(!['pending','processing','completed'].includes(status)||!Number.isFinite(dueAt)){update('error');return}
   update('ready',{status,dueAt});
  },()=>{
   // Transitional support for deployments using the previous rules.
   clearTimeout(timeout);fallback=true;void check();
   timer=setInterval(focus,10000);
   window.addEventListener('focus',focus);
   document.addEventListener('visibilitychange',focus);
  });
  return()=>{active=false;clearTimeout(timeout);clearInterval(timer);unsubscribe();window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)};
 },[uid,attempt]);
 const retry=()=>{if(uid)setState({uid,phase:'loading',request:null});setAttempt(n=>n+1)};
 return {phase:!uid?'ready':state?.uid===uid?state.phase:'loading',request:uid&&state?.uid===uid?state.request:null,retry} as const;
}
