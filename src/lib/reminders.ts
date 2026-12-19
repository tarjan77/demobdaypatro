import {addDays,civil,daysInMonth,daysBetween,key,monthStart,matches,nextOccurrence,parts,validDate,type Calendar,type EventRecord,type ReminderPreference} from './calendar';

// Keep the original event-day key for compatibility with saved events.
export const ON_DAY='On the day';
export const ADDITIONAL_ON_DAY='On the day (additional)';
export const ADDITIONAL_REMINDER_OPTIONS=['1 month before','2 weeks before','1 week before','3 days before','1 day before',ADDITIONAL_ON_DAY];
export const REMINDER_OPTIONS=[...ADDITIONAL_REMINDER_OPTIONS,ON_DAY];
export const ZONES=[['local','Device local time'],['Asia/Kathmandu','Nepal time'],['America/New_York','New York'],['America/Chicago','Chicago'],['America/Denver','Denver'],['America/Los_Angeles','Los Angeles'],['Europe/London','London'],['Australia/Perth','Perth'],['Australia/Sydney','Sydney'],['Asia/Kolkata','India'],['UTC','UTC']];
export const defaultCelebrationZone=(c:Calendar)=>c==='BS'?'Asia/Kathmandu':'local';
export const celebrationZone=(e:EventRecord)=>e.celebrationZone??defaultCelebrationZone(e.calendar);
export const resolveZone=(z:string)=>z==='local'?Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC':z;
const offsetFormatters=new Map<string,Intl.DateTimeFormat>();
export function zoneOffsetLabel(zone:string,instant:Date){
 try{
  const z=resolveZone(zone);let formatter=offsetFormatters.get(z);
  if(!formatter){formatter=new Intl.DateTimeFormat('en-US',{timeZone:z,timeZoneName:'longOffset'});offsetFormatters.set(z,formatter)}
  const offset=formatter.formatToParts(instant).find(p=>p.type==='timeZoneName')?.value;
  return offset==='GMT'?'UTC+00:00':offset?.replace('GMT','UTC')??'';
 }catch{return ''}
}
export function reminderLabel(e:EventRecord,label:string){return label!==ON_DAY?label:e.type==='Birthday'?'On birthday':e.type==='Anniversary'?'On anniversary':'On event day'}
export function defaultReminder(e:EventRecord,label:string):Required<ReminderPreference>{return label===ON_DAY?{time:e.type==='Birthday'?'00:00':'07:00',zone:celebrationZone(e)}:{time:'09:00',zone:'local'}}
export function reminderPreference(e:EventRecord,label:string):Required<ReminderPreference>{const d=defaultReminder(e,label),p=e.reminderPreferences?.[label];return {time:p?.time??d.time,zone:p?.zone??d.zone}}
// Preserve previously saved schedules; new events use the new defaults. Retire follow-up reminders.
export function migrateReminders(e:EventRecord):EventRecord{
 const {time,zone,onDayMode,onDayTime,followUp,followUpTime,wished,...rest}=e;
 if(e.reminderPreferences)return rest;
 const reminderPreferences:Record<string,ReminderPreference>={};
 if(time||onDayTime||onDayMode==='midnight')for(const label of e.reminders){
  const d=defaultReminder(e,label),midnight=label===ON_DAY&&onDayMode==='midnight';
  const t=midnight?'00:00':label===ON_DAY?(onDayTime??time??d.time):time??d.time;
  const z=midnight||zone==='celebration'?celebrationZone(e):zone||d.zone;
  const pref:ReminderPreference={};if(t!==d.time)pref.time=t;if(z!==d.zone)pref.zone=z;
  if(Object.keys(pref).length)reminderPreferences[label]=pref;
 }
 return {...rest,reminderPreferences};
}
export function availableZones(){const known=new Set(ZONES.map(([z])=>z));const supported=(Intl as typeof Intl & {supportedValuesOf?:(key:string)=>string[]}).supportedValuesOf?.('timeZone')??[];return [...ZONES,...supported.filter(z=>!known.has(z)).map(z=>[z,z.replace(/_/g,' ')])]}

export const zoneLabel=(z:string)=>z==='celebration'?'Celebration time zone':ZONES.find(([value])=>value===z)?.[1]??z.replace(/_/g,' ');
export const timeLabel=(time:string)=>{const [h,m]=time.split(':').map(Number);return Number.isFinite(h)&&Number.isFinite(m)?`${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`:time};
type Wall={year:number;month:number;day:number;hour:number;minute:number;second:number};
const formatters=new Map<string,Intl.DateTimeFormat>();
function wallParts(instant:Date,zone:string):Wall{
 const z=resolveZone(zone);let f=formatters.get(z);
 if(!f){f=new Intl.DateTimeFormat('en-GB',{timeZone:z,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});formatters.set(z,f)}
 const p=Object.fromEntries(f.formatToParts(instant).map(x=>[x.type,Number(x.value)]));
 return {year:p.year,month:p.month,day:p.day,hour:p.hour,minute:p.minute,second:p.second};
}
function wallMs(w:Wall){const d=new Date(0);d.setUTCFullYear(w.year,w.month-1,w.day);d.setUTCHours(w.hour,w.minute,w.second,0);return +d}
export function dayInZone(instant:Date,zone:string){const p=wallParts(instant,zone);return civil(p.year,p.month-1,p.day)}
// Explicitly choose the earlier instant at a fall-back overlap; move forward across a spring gap.
export function zonedInstant(day:Date,time:string,zone:string){const [h,m]=time.split(':').map(Number);if(!Number.isInteger(h)||h<0||h>23||!Number.isInteger(m)||m<0||m>59)throw Error('Invalid time');
 const target=wallMs({year:day.getFullYear(),month:day.getMonth()+1,day:day.getDate(),hour:h,minute:m,second:0});
 const offsets=new Set<number>();for(const hours of [-36,-12,0,12,36]){const t=target+hours*3600000;offsets.add(wallMs(wallParts(new Date(t),zone))-t)}
 const choices=[...offsets].map(offset=>{const instant=target-offset;return {instant,delta:wallMs(wallParts(new Date(instant),zone))-target}});
 const exact=choices.filter(c=>c.delta===0).sort((a,b)=>a.instant-b.instant)[0];if(exact)return new Date(exact.instant);
 const forward=choices.filter(c=>c.delta>0).sort((a,b)=>a.delta-b.delta||a.instant-b.instant)[0];if(forward)return new Date(forward.instant);
 throw Error('Cannot resolve local time');
}
export function formatInstant(instant:Date,zone='local'){return new Intl.DateTimeFormat('en-US',{timeZone:resolveZone(zone),month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(instant)}
export function nextCelebration(e:EventRecord,now=new Date()){try{return nextOccurrence(e,dayInZone(now,celebrationZone(e)))}catch{return null}}
// Only the actual occurrence currently underway in its celebration zone animates.
export function isCelebrationToday(e:EventRecord,date:Date,now:Date){
 try{return matches(e,date)&&key(date)===key(dayInZone(now,celebrationZone(e)))}catch{return false}
}
export function bounds(e:EventRecord,date:Date){const z=celebrationZone(e);return {start:zonedInstant(date,'00:00',z),end:zonedInstant(addDays(date,1),'00:00',z)}}
export function advanceDate(e:EventRecord,date:Date,label:string){if(label==='1 month before'){const p=parts(date,e.calendar),prev=parts(monthStart(date,e.calendar,-1),e.calendar);return validDate(prev.y,prev.m,Math.min(p.d,daysInMonth(prev.y,prev.m,e.calendar)),e.calendar)}const n:Record<string,number>={'2 weeks before':14,'1 week before':7,'3 days before':3,'1 day before':1,[ON_DAY]:0,[ADDITIONAL_ON_DAY]:0};return label in n?addDays(date,-n[label]):null}
export type ReminderJob={id:string;eventId:string;occurrence:string;label:string;instant:Date;zone:string};
export function reminderJobs(e:EventRecord,date:Date,deduplicate=true):ReminderJob[]{const jobs:ReminderJob[]=[];const occurrence=key(date);
 for(const label of new Set(e.reminders)){try{const day=advanceDate(e,date,label);if(!day)continue;const {time,zone}=reminderPreference(e,label);const instant=zonedInstant(day,time,zone);jobs.push({id:`${e.id}|${occurrence}|${label}|${+instant}`,eventId:e.id,occurrence,label,instant,zone})}catch{}}
 jobs.sort((a,b)=>+a.instant-+b.instant||Number(b.label===ON_DAY)-Number(a.label===ON_DAY));
 return deduplicate?jobs.filter((job,i)=>i===0||+job.instant!==+jobs[i-1].instant):jobs;

}
// Deliver at most once for the same event, occurrence and instant, even if a
// selected reminder is later renamed or disabled. Normalize existing saved IDs.
export function reminderDeliveryKey(id:string){const segments=id.split('|');return segments.length===4?[segments[0],segments[1],segments[3]].join('|'):id}
export function reminderMessage(e:EventRecord,job:ReminderJob){
 const name=e.name.trim(),subject=e.type==='Birthday'&&!/\bbirthday\b/i.test(name)?`${name}’s birthday`:name;
 const [y,m,d]=job.occurrence.split('-').map(Number),date=civil(y,m-1,d);
 let years=0;try{years=e.year?parts(date,e.calendar).y-Number(e.year):0}catch{}
 const dates=reminderDate(zonedInstant(date,'12:00','UTC'),'UTC');
 if(job.label!==ON_DAY&&job.label!==ADDITIONAL_ON_DAY){const interval=job.label.replace(' before','');return {title:`${subject} · ${interval} away`,body:years>0&&e.type==='Birthday'?`Turning ${years} on ${dates}.`:years>0&&e.type==='Anniversary'?`Celebrating ${years} years on ${dates}.`:`Coming up on ${dates}.`}}
 const eventZone=celebrationZone(e),localDay=dayInZone(job.instant,eventZone),onDate=key(localDay)===key(date);
 const context=onDate&&eventZone!=='local'?` · ${zoneLabel(eventZone)}`:'';
 return {title:e.type==='Birthday'?`It’s ${subject}!`:e.type==='Anniversary'?`Happy anniversary — ${name}!`:name,body:e.type==='Birthday'?(years>0?`Turning ${years} today${context}.`:`A special day to send your best wishes${context}.`):e.type==='Anniversary'?(years>0?`Celebrating ${years} years${context}.`:`A special day to celebrate${context}.`):`Event date: ${dates}.`};
}
export function relevantOccurrences(e:EventRecord,now=new Date()){try{const day=dayInZone(now,celebrationZone(e)),first=nextOccurrence(e,addDays(day,-1)),next=nextOccurrence(e,day),later=next?nextOccurrence(e,addDays(next,1)):null;return [first,next,later].filter((d,i,a):d is Date=>!!d&&a.findIndex(x=>x&&key(x)===key(d))===i)}catch{return []}}
export function eventStatus(e:EventRecord,date:Date,now=new Date()){try{const {start,end}=bounds(e,date);if(now>=start&&now<end)return `Today in ${zoneLabel(celebrationZone(e))==='Device local time'?'your time zone':zoneLabel(celebrationZone(e)).replace(/ time$/,'')}`;const hours=Math.ceil((+start-+now)/3600000);if(hours>0&&hours<=24)return `Starts in ${hours}h`;if(now>=end)return 'Past date';return null}catch{return null}}

// Human-friendly display helpers; the scheduling engine still uses exact instants.
export function reminderClock(instant:Date,zone='local'){return new Intl.DateTimeFormat('en-US',{timeZone:resolveZone(zone),hour:'numeric',minute:'2-digit'}).format(instant)}
export function reminderDate(instant:Date,zone='local'){return new Intl.DateTimeFormat('en-US',{timeZone:resolveZone(zone),month:'short',day:'numeric',year:'numeric'}).format(instant)}
export function dateRelation(instant:Date,from:string,to:string){const diff=daysBetween(dayInZone(instant,from),dayInZone(instant,to));return diff===-1?'Previous day':diff===1?'Next day':diff===0?'Same day':diff<0?`${-diff} days earlier`:`${diff} days later`}


// For a calendar switch use the original dated event, or the next exact
// recurrence when the year is unknown. Never silently substitute a date.
export function convertEventDate(e:EventRecord,calendar:Calendar,now=new Date()){
 if(calendar===e.calendar)return {day:e.day,month:e.month,year:e.year};
 const date=e.year?validDate(Number(e.year),e.month,e.day,e.calendar):nextCelebration({...e,repeat:true,missingDate:'skip'},now);
 if(!date)return null;
 try{const p=parts(date,calendar);return {day:p.d,month:p.m,year:e.year?String(p.y):''}}catch{return null}
}
export function isFutureBirthDate(e:EventRecord,now=new Date()){
 if(e.type!=='Birthday'||!e.year)return false;
 const date=validDate(Number(e.year),e.month,e.day,e.calendar);
 return !!date&&date>dayInZone(now,celebrationZone(e));
}
// Newly saved reminders that have already passed are not retroactively fired.
// Existing schedules keep their existing delivery state.
export function elapsedNewReminderKeys(e:EventRecord,previous:EventRecord|undefined,now:Date){
 const keys=(event:EventRecord)=>relevantOccurrences(event,now).flatMap(d=>reminderJobs(event,d)).filter(j=>+j.instant<+now).map(j=>reminderDeliveryKey(j.id));
 const existing=new Set(previous?keys(previous):[]);
 return keys(e).filter(k=>!existing.has(k));
}
