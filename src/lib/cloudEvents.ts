import {useEffect,useState} from 'react';
import {collection,doc,onSnapshot,setDoc,deleteDoc,writeBatch} from 'firebase/firestore';
import {db} from './firebase';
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
