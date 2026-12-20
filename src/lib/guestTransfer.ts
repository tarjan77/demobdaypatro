import type {EventRecord} from './calendar';
import {isSampleEvent} from './sampleEvents';
import {migrateReminders} from './reminders';

const EVENTS='bp-events',CLAIMS='bp-guest-claims-v1';
type Claim={uid:string;targetId:string};
type Claims=Record<string,Claim>;
type StorageLike=Pick<Storage,'getItem'|'setItem'>;
function read<T>(storage:StorageLike,key:string,fallback:T):T{
 const raw=storage.getItem(key);return raw?JSON.parse(raw) as T:fallback;
}
function records(storage:StorageLike){const value=read<EventRecord[]>(storage,EVENTS,[]);if(!Array.isArray(value))throw Error('Guest events could not be read.');return value;}
function claims(storage:StorageLike){const value=read<Claims>(storage,CLAIMS,{});if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Guest transfer could not be read.');return Object.assign(Object.create(null),value) as Claims;}
function own(c:Claims,id:string){return Object.prototype.hasOwnProperty.call(c,id)?c[id]:undefined;}
export function visibleGuestEvents(storage:StorageLike,fallback:EventRecord[]){
 const c=claims(storage);return read<EventRecord[]>(storage,EVENTS,fallback).filter(e=>!own(c,e.id));
}
// Guest edits must retain any records already reserved for a different account.
export function persistGuestEvents(storage:StorageLike,events:EventRecord[]){
 const c=claims(storage),reserved=records(storage).filter(e=>own(c,e.id));
 storage.setItem(EVENTS,JSON.stringify([...reserved,...events.filter(e=>!own(c,e.id))]));
}
export function claimGuestEvents(storage:StorageLike,uid:string,makeId=()=>crypto.randomUUID()){
 const c=claims(storage),all=records(storage);let changed=false;
 for(const e of all){
  if(isSampleEvent(e)||own(c,e.id))continue;
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(e.id))throw Error('A guest event has an invalid ID. Your events remain on this device.');
  c[e.id]={uid,targetId:/^sample[0-2]$/.test(e.id)?makeId():e.id};changed=true;
 }
 if(changed)storage.setItem(CLAIMS,JSON.stringify(c)); // reserve before any cloud write
 return all.filter(e=>own(c,e.id)?.uid===uid&&!isSampleEvent(e)).map(e=>({source:e,event:{...migrateReminders(e),id:c[e.id].targetId}}));
}
export function finishGuestEvent(storage:StorageLike,uid:string,source:EventRecord,targetId:string){
 const c=claims(storage),claim=own(c,source.id);if(claim?.uid!==uid||claim.targetId!==targetId)return;
 const all=records(storage);
 // Never remove a guest copy that was changed in another tab during upload.
 const same=all.find(e=>e.id===source.id);
 if(same&&JSON.stringify(same)!==JSON.stringify(source)){
  c[source.id]={uid,targetId:crypto.randomUUID()};storage.setItem(CLAIMS,JSON.stringify(c));
  throw Error('A guest event changed during transfer. Your local copy is safe.');
 }
 storage.setItem(EVENTS,JSON.stringify(all.filter(e=>e.id!==source.id)));
 delete c[source.id];storage.setItem(CLAIMS,JSON.stringify(c));
}
export async function transferGuestEvents(storage:StorageLike,uid:string,write:(event:EventRecord)=>Promise<void>,isCurrent:()=>boolean){
 const queue=claimGuestEvents(storage,uid);let count=0;
 for(const {source,event} of queue){
  if(!isCurrent())break;
  await write(event); // server acknowledgement required before deleting local data
  finishGuestEvent(storage,uid,source,event.id);count++;
 }
 return count;
}
