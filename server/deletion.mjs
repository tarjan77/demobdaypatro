import {initializeApp, getApps, cert} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, Timestamp} from 'firebase-admin/firestore';
import {timingSafeEqual} from 'node:crypto';
export const GRACE_MS=7*24*60*60*1000;
export const SESSION_GUARD_MS=2*60*60*1000;
export const isEnabled=()=>process.env.ACCOUNT_DELETION_ENABLED==='true'&&!!process.env.FIREBASE_ADMIN_CREDENTIALS&&!!process.env.CRON_SECRET;
export function services(){
 const app=getApps()[0]??initializeApp({credential:cert(JSON.parse(process.env.FIREBASE_ADMIN_CREDENTIALS)),projectId:'birthday-patro'});
 if(app.options.projectId!=='birthday-patro')throw new Error('Unexpected Firebase project');
 return {auth:getAuth(app),db:getFirestore(app)};
}
export function cronAuthorized(header,secret){
 if(!secret||typeof header!=='string')return false;
 const actual=Buffer.from(header),expected=Buffer.from('Bearer '+secret);
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export function requiresRecentAuth(action,authTime,now){return action==='schedule'&&(!authTime||now/1000-authTime>300)}
export function canCancel(data,now){return data?.status==='pending'&&data.dueAt.toMillis()>now}
export function due(data,now){return !!data&&['pending','processing'].includes(data.status)&&data.dueAt.toMillis()<=now}
export function publicStatus(data){return data?{status:data.status,dueAt:data.dueAt.toMillis()}:null}
export async function processRequest(db,auth,ref,now){
 const claimed=await db.runTransaction(async tx=>{
  const snap=await tx.get(ref),data=snap.data();
  if(data?.status==='completed'&&data.dueAt.toMillis()<=now){tx.delete(ref);return 'expired';}
  if(!due(data,now))return false;
  tx.update(ref,{status:'processing'});return true;
 });
 if(!claimed)return false;
 if(claimed==='expired')return true;
 // Firestore rules prevent new writes during processing. Disable sign-in
 // before deleting data; retry safely on the next daily invocation.
 try{await auth.updateUser(ref.id,{disabled:true})}catch(e){if(e.code!=='auth/user-not-found')throw e}
 await db.recursiveDelete(db.collection('users').doc(ref.id));
 try{await auth.deleteUser(ref.id)}catch(e){if(e.code!=='auth/user-not-found')throw e}
 // A previously issued ID token can still be valid for an hour.
 // Retain only a temporary blocking marker until the old tokens expire.
 await ref.set({status:'completed',dueAt:Timestamp.fromMillis(Math.max(now,Date.now())+SESSION_GUARD_MS)});
 return true;
}
export {Timestamp};
