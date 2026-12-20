import {useEffect,useRef,useState} from 'react';
import {doc,onSnapshot,runTransaction,setDoc} from 'firebase/firestore';
import {db,auth} from './firebase';
import {type Calendar} from './calendar';
import {DEFAULT_LABELS,DEFAULT_TIMES,cleanDefaultTimes,type DefaultTimes} from './eventPages';
import {REMINDER_OPTIONS} from './reminders';
export type AccountPreferences={calendar:Calendar;reminders:string[];times:DefaultTimes};
export type PreferenceStatus='local'|'loading'|'ready'|'offline'|'error';
export function cleanAccountPreferences(value:unknown):AccountPreferences{
 const v=value&&typeof value==='object'?value as Partial<AccountPreferences>:{};
 return {calendar:v.calendar==='AD'?'AD':'BS',reminders:Array.isArray(v.reminders)?[...new Set(v.reminders.filter(r=>REMINDER_OPTIONS.includes(r)))]:[...DEFAULT_LABELS],times:cleanDefaultTimes(v.times??DEFAULT_TIMES)};
}
function cacheKey(uid:string){return 'bp-account-prefs:'+uid}
function cached(uid:string,fallback:AccountPreferences){try{const stored=localStorage.getItem(cacheKey(uid));return stored?cleanAccountPreferences(JSON.parse(stored)):fallback}catch{return fallback}}
function persist(uid:string,prefs:AccountPreferences){try{localStorage.setItem(cacheKey(uid),JSON.stringify(prefs))}catch{}}
// Workspace is keyed by account UID; cloud callbacks never update another account.
export function useAccountPreferences(uid:string|undefined,initial:AccountPreferences){
 const [prefs,setPrefs]=useState(()=>uid?cached(uid,initial):initial);
 const [status,setStatus]=useState<PreferenceStatus>(uid?'loading':'local');
 const latest=useRef(prefs);
 const apply=(value:AccountPreferences)=>{latest.current=value;setPrefs(value);if(uid)persist(uid,value)};
 useEffect(()=>{
  if(!uid){setStatus('local');return;}
  setStatus('loading');
  let active=true,initializing=false;
  const ref=doc(db,'users',uid,'preferences','default');
  const unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
   if(!active)return;
   if(snap.metadata.fromCache){if(snap.exists())apply(cleanAccountPreferences(snap.data()));setStatus('offline');return}
   if(snap.exists()){apply(cleanAccountPreferences(snap.data()));setStatus('ready');return}
   if(initializing)return;
   initializing=true;
   const seed=latest.current;
   void runTransaction(db,async tx=>{const existing=await tx.get(ref);if(!existing.exists())tx.set(ref,seed)}).catch(()=>{if(active)setStatus('error')}).finally(()=>{initializing=false});
  },()=>{if(active)setStatus('error')});
  return()=>{active=false;unsubscribe()};
 },[uid]);
 function update(patch:Partial<AccountPreferences>){
  if(uid&&(auth.currentUser?.uid!==uid||status!=='ready'))return false;
  const next=cleanAccountPreferences({...latest.current,...patch});apply(next);
  if(!uid)return true;
  // Write only fields the user changed, never a whole stale settings snapshot.
  const fields:Partial<AccountPreferences>={};
  if(patch.calendar!==undefined)fields.calendar=next.calendar;
  if(patch.reminders!==undefined)fields.reminders=next.reminders;
  if(patch.times!==undefined)fields.times=next.times;
  void setDoc(doc(db,'users',uid,'preferences','default'),fields,{merge:true}).catch(()=>setStatus('error'));
  return true;
 }
 return {prefs,status,update};
}
