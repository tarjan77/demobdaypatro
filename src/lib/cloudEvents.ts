import {useEffect,useState} from 'react';
import {collection,doc,onSnapshot,setDoc,deleteDoc,writeBatch,runTransaction} from 'firebase/firestore';
import {db,auth} from './firebase';
import type {EventRecord} from './calendar';
import {migrateReminders} from './reminders';

const path=(uid:string)=>collection(db,'users',uid,'events');
export function useCloudEvents(uid:string|undefined){
  const [events,setEvents]=useState<EventRecord[]>([]);
  const [status,setStatus]=useState<'loading'|'ready'|'offline'|'error'>('loading');
  useEffect(()=>{
    if(!uid)return;
    setStatus('loading');
    return onSnapshot(path(uid),{includeMetadataChanges:true},snapshot=>{
      setEvents(snapshot.docs.map(d=>migrateReminders({...d.data(),id:d.id} as EventRecord)));
      setStatus(snapshot.metadata.fromCache?'offline':'ready');
    },()=>setStatus('error'));
  },[uid]);
  return {events,status};
}
function payload(event:EventRecord){
  if(!event.id||event.id.includes('/')||event.id==='.'||event.id==='..')throw Error('Invalid event ID.');
  const data=JSON.parse(JSON.stringify(event));
  if(new TextEncoder().encode(JSON.stringify(data)).length>850000)throw Error('This event is too large for cloud storage. Remove the photo or shorten the notes.');
  return data;
}
export async function storeEvent(uid:string,event:EventRecord){await setDoc(doc(path(uid),event.id),payload(event))}
export async function removeEvent(uid:string,id:string){await deleteDoc(doc(path(uid),id))}
export async function importCloudEvents(uid:string,events:EventRecord[]){
  if(events.length>100)throw Error('Import up to 100 events at a time.');
  const batch=writeBatch(db);
  let size=0;
  for(const e of events){const data=payload(e);size+=new TextEncoder().encode(JSON.stringify(data)).length;if(size>8000000)throw Error('This backup is too large. Import smaller groups of events.');batch.set(doc(path(uid),e.id),data)}
  await batch.commit();
}

// Stable IDs make retries safe; preserve both records when a genuine ID conflict exists.
function canonical(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
 return JSON.stringify(value)??'null';
}
function eventContent(event:EventRecord){const {id,...rest}=migrateReminders(event);return canonical(JSON.parse(JSON.stringify(rest)));}
export async function transferGuestCloudEvent(uid:string,event:EventRecord){
 const ref=doc(path(uid),event.id),data=payload(event);
 await runTransaction(db,async tx=>{
  if(auth.currentUser?.uid!==uid||!auth.currentUser.emailVerified)throw Error('Sign in to the original account to finish transferring guest events.');
  const existing=await tx.get(ref);
  if(!existing.exists()){tx.set(ref,data);return;}
  if(eventContent({...existing.data(),id:event.id} as EventRecord)===eventContent(event))return;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(event.id+':'+eventContent(event)));
  const fallbackId='guest-'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  const fallback=doc(path(uid),fallbackId),prior=await tx.get(fallback);
  if(auth.currentUser?.uid!==uid||!auth.currentUser.emailVerified)throw Error('The signed-in account changed.');
  if(!prior.exists())tx.set(fallback,payload({...event,id:fallbackId}));
  else if(eventContent({...prior.data(),id:fallbackId} as EventRecord)!==eventContent(event))throw Error('An existing event could not be safely merged.');
 });
}
