import {type Calendar,type EventRecord,type EventType,type ReminderPreference,parts,validDate,recurringMonthBounds,daysBetween,key,daysInMonth,monthStart} from './calendar';
import {validEnteredDate} from './eventRecurrence';
import {ON_DAY,REMINDER_OPTIONS,dayInZone,celebrationZone,nextCelebration,bounds,migrateReminders,eventStatus,isCelebrationToday,type ReminderJob} from './reminders';

export type DefaultTimes={birthday:string;other:string;additional:string};
export const DEFAULT_TIMES:DefaultTimes={birthday:'00:00',other:'07:00',additional:'09:00'};
export const DEFAULT_LABELS=['1 day before',ON_DAY];
export const validClock=(v:unknown):v is string=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function cleanDefaultTimes(value:unknown):DefaultTimes{
 const v=value&&typeof value==='object'?value as Partial<DefaultTimes>:{};
 return {birthday:validClock(v.birthday)?v.birthday:DEFAULT_TIMES.birthday,other:validClock(v.other)?v.other:DEFAULT_TIMES.other,additional:validClock(v.additional)?v.additional:DEFAULT_TIMES.additional};
}
export function defaultTimePreferences(type:EventType,times:DefaultTimes):Record<string,ReminderPreference>{
 return Object.fromEntries(REMINDER_OPTIONS.map(label=>[label,{time:label===ON_DAY?(type==='Birthday'?times.birthday:times.other):times.additional}]));
}
export function eventListEntry(e:EventRecord,primary:Calendar,clock:Date,history=false){
 const date=e.repeat?nextCelebration(e,clock):validDate(Number(e.year),e.month,e.day,e.calendar);
 if(!date)return null;
 let past=false;try{past=!e.repeat&&clock>=bounds(e,date).end}catch{return null}
 if(past&&!history){try{if(parts(date,primary).y!==parts(dayInZone(clock,'local'),primary).y)return null}catch{return null}}
 return {e,date,past};
}
// Readable countdowns use the event's calendar and celebration day, not an
// assumed 30-day month or the viewer's local midnight.
export function eventCountdown(e:EventRecord,date:Date,clock:Date){
 const status=eventStatus(e,date,clock);
 if(status)return status;
 try{
  const now=dayInZone(clock,celebrationZone(e)),n=daysBetween(now,date);
  if(n<=1)return n===1?'Tomorrow':n===0?'Today':'Past date';
  if(n<60)return 'In '+n+' days';
  const a=parts(now,e.calendar),b=parts(date,e.calendar);
  let m=(b.y-a.y)*12+b.m-a.m;
  const anchor=(offset:number)=>{const p=parts(monthStart(now,e.calendar,offset),e.calendar);return validDate(p.y,p.m,Math.min(a.d,daysInMonth(p.y,p.m,e.calendar)),e.calendar)!};
  let base=anchor(m);if(base>date){m--;base=anchor(m)}
  const remainder=daysBetween(base,date),units=(count:number,unit:string)=>count+' '+unit+(count===1?'':'s');
  if(m<2)return 'In '+n+' days';
  if(m<10)return 'In '+units(m,'month');
  const pieces:string[]=[];
  if(m>=12)pieces.push(units(Math.floor(m/12),'year'));
  if(m%12)pieces.push(units(m%12,'month'));
  if(remainder&&m<12)pieces.push(units(remainder,'day'));
  return 'In '+pieces.join(', ');
 }catch{return 'Upcoming'}
}
// A homepage preview never hides a celebration currently underway. For an
// explicitly selected day, show every matching event, also without truncation.
// Match the compact wide-screen calendar's height with approximately 83px
// per event card (including its gap). Keep smaller-screen previews unchanged.
export function homepagePreviewLimit(width:number,height:number){
 return width<1250?5:Math.max(3,Math.min(9,Math.floor((height-350)/83)));
}
export function homepageEventPreview<T extends {e:EventRecord;date:Date}>(rows:T[],clock:Date,selectedDay=false,limit=5){
 const dated=rows.map(row=>({row,today:isCelebrationToday(row.e,row.date,clock)}));
 const todayCount=dated.filter(x=>x.today).length;
 const ordered=dated.sort((a,b)=>Number(b.today)-Number(a.today)||+a.row.date-+b.row.date).map(x=>x.row);
 const visible=selectedDay?ordered:ordered.slice(0,Math.max(limit,todayCount));
 return {visible,todayCount,hiddenCount:ordered.length-visible.length,scroll:visible.length>limit};
}
// Reminders are grouped by the actual notification date in the viewer's zone,
// rather than the celebration date or the event's original calendar.
export function groupReminderDays(jobs:ReminderJob[],zone='local'){
 const groups=new Map<string,{day:Date;jobs:ReminderJob[]}>();
 for(const job of [...jobs].sort((a,b)=>+a.instant-+b.instant)){
  const day=dayInZone(job.instant,zone),id=key(day),group=groups.get(id);
  if(group)group.jobs.push(job);else groups.set(id,{day,jobs:[job]});
 }
 return [...groups.entries()].map(([id,group])=>({id,...group}));
}
export function pastEventLabel(e:EventRecord,date:Date,clock:Date){
 const n=Math.max(0,daysBetween(date,dayInZone(clock,celebrationZone(e))));
 return n===0?'Earlier today':n===1?'Yesterday':n<60?n+' days ago':n<365?Math.floor(n/30)+' months ago':Math.floor(n/365)+(n<730?' year ago':' years ago');
}
export function eventMilestone(e:EventRecord,date:Date){
 if(!e.repeat||!e.year||e.type==='Other')return '';
 try{const age=parts(date,e.calendar).y-Number(e.year);return age>0?(e.type==='Birthday'?'Turning '+age:age+'-year anniversary'):''}catch{return ''}
}
const zoneValid=(z:unknown):z is string=>{if(typeof z!=='string')return false;if(z==='local')return true;try{new Intl.DateTimeFormat('en',{timeZone:z});return true}catch{return false}};
const str=(x:unknown)=>typeof x==='string'?x:'';
function validatedRecord(raw:unknown):EventRecord|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const v=raw as Record<string,unknown>,name=str(v.name).trim(),year=str(v.year),calendar=v.calendar as Calendar,type=v.type as EventType,month=v.month as number,day=v.day as number;
 if(!name||name.length>500||!['AD','BS'].includes(calendar)||!['Birthday','Anniversary','Other'].includes(type)||typeof v.repeat!=='boolean'||!Number.isInteger(month)||month<0||month>11||!Number.isInteger(day)||day<1||(!year&&!v.repeat))return null;
 if(year){if(!/^\d{1,4}$/.test(year)||!validDate(Number(year),month,day,calendar))return null}
 else if(day>recurringMonthBounds(month,calendar).max)return null;
 if(!Array.isArray(v.reminders)||v.reminders.some(label=>typeof label!=='string'||!REMINDER_OPTIONS.includes(label)))return null;
 const e:EventRecord={id:/^[a-zA-Z0-9_-]{1,100}$/.test(str(v.id))?str(v.id):crypto.randomUUID(),name,type,calendar,year,month,day,repeat:v.repeat,reminders:[...new Set(v.reminders as string[])],notes:str(v.notes).slice(0,10000),missingDate:v.missingDate==='last-day'?'last-day':'skip'};
 if(zoneValid(v.celebrationZone))e.celebrationZone=v.celebrationZone;
 const enteredDate=validEnteredDate(v.enteredDate,e);if(enteredDate)e.enteredDate=enteredDate;
 if(typeof v.photo==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v.photo)&&v.photo.length<1500000)e.photo=v.photo;
 if(v.reminderPreferences&&typeof v.reminderPreferences==='object'){
  e.reminderPreferences={};for(const [label,p] of Object.entries(v.reminderPreferences)){if(!REMINDER_OPTIONS.includes(label)||!p||typeof p!=='object')continue;const pref:ReminderPreference={};if(validClock(p.time))pref.time=p.time;if(zoneValid(p.zone))pref.zone=p.zone;e.reminderPreferences[label]=pref}
 }else{if(validClock(v.time))e.time=v.time;if(validClock(v.onDayTime))e.onDayTime=v.onDayTime;if(v.onDayMode==='midnight')e.onDayMode='midnight';if(zoneValid(v.zone)||v.zone==='celebration')e.zone=v.zone as string}
 return migrateReminders(e);
}
const identity=(e:EventRecord)=>{const name=e.name.trim().toLowerCase().replace(/\s+/g,' '),date=e.repeat?null:validDate(Number(e.year),e.month,e.day,e.calendar);return JSON.stringify([name,e.type,e.repeat,date?key(date):[e.calendar,e.month,e.day,e.repeat?'':e.year]])};
export function prepareEventImport(raw:unknown,existing:EventRecord[]){
 if(!Array.isArray(raw))throw Error('Choose a Birthday Patro JSON backup containing an event list.');
 const ids=new Set(existing.map(e=>e.id)),keys=new Set(existing.map(identity)),added:EventRecord[]=[];let invalid=0,duplicates=0;
 for(const row of raw){const e=validatedRecord(row);if(!e){invalid++;continue}const k=identity(e);if(ids.has(e.id)||keys.has(k)){duplicates++;continue}ids.add(e.id);keys.add(k);added.push(e)}
 return {added,invalid,duplicates};
}
