import {EmailAuthProvider,GoogleAuthProvider,reauthenticateWithCredential,reauthenticateWithPopup,type User} from 'firebase/auth';
export type DeletionRequest={status:'pending'|'processing'|'completed';dueAt:number};
export type DeletionResponse={enabled:boolean;request:DeletionRequest|null};
export async function deletionRequest(user:User,action?:'schedule'|'cancel'):Promise<DeletionResponse>{
 const token=await user.getIdToken(!!action);
 const res=await fetch('/api/account-deletion',{method:action?'POST':'GET',signal:AbortSignal.timeout(15000),cache:'no-store',headers:{Authorization:'Bearer '+token,...(action?{'Content-Type':'application/json'}:{})},...(action?{body:JSON.stringify({action})}:{})});
 if(res.status===503&&!action)return {enabled:false,request:null};
 const body=await res.json();
 if(!res.ok)throw new Error(body.error||'Unable to check account deletion.');
 return body;
}
export async function confirmIdentity(user:User,method:'google'|'password',password:string){
 if(method==='google'){const p=new GoogleAuthProvider();p.setCustomParameters({login_hint:user.email??'',prompt:'select_account'});await reauthenticateWithPopup(user,p)}
 else{if(!user.email||!password)throw new Error('Enter your current password.');await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password))}
 await user.getIdToken(true);
}
