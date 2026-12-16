import {addDays,civil,daysInMonth,daysBetween,key,monthStart,nextOccurrence,parts,validDate,type Calendar,type EventRecord} from './calendar';

export const REMINDER_OPTIONS=['1 month before','2 weeks before','1 week before','3 days before','1 day before','On the day'];
export const ZONES=[['local','Device local time'],['Asia/Kathmandu','Nepal time'],['America/New_York','New York'],['America/Chicago','Chicago'],['America/Denver','Denver'],['America/Los_Angeles','Los Angeles'],['Europe/London','London'],['Australia/Perth','Perth'],['Australia/Sydney','Sydney'],['Asia/Kolkata','India'],['UTC','UTC']];
export const defaultCelebrationZone=(c:Calendar)=>c==='BS'?'Asia/Kathmandu':'local';
export const celebrationZone=(e:EventRecord)=>e.celebrationZone??defaultCelebrationZone(e.calendar);
export const resolveZone=(z:string)=>z==='local'?Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC':z;
export const reminderZone=(e:EventRecord)=>e.zone==='celebration'?celebrationZone(e):e.zone||'local';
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
export function bounds(e:EventRecord,date:Date){const z=celebrationZone(e);return {start:zonedInstant(date,'00:00',z),end:zonedInstant(addDays(date,1),'00:00',z)}}
export function advanceDate(e:EventRecord,date:Date,label:string){if(label==='1 month before'){const p=parts(date,e.calendar),prev=parts(monthStart(date,e.calendar,-1),e.calendar);return validDate(prev.y,prev.m,Math.min(p.d,daysInMonth(prev.y,prev.m,e.calendar)),e.calendar)}const n:Record<string,number>={'2 weeks before':14,'1 week before':7,'3 days before':3,'1 day before':1,'On the day':0};return label in n?addDays(date,-n[label]):null}
export type ReminderJob={id:string;eventId:string;occurrence:string;label:string;instant:Date;zone:string;followUp:boolean};
export const isWished=(e:EventRecord,date:Date|string)=>!!e.wished?.includes(typeof date==='string'?date:key(date));
export function reminderJobs(e:EventRecord,date:Date):ReminderJob[]{if(isWished(e,date))return [];const jobs:ReminderJob[]=[];const occurrence=key(date),zone=reminderZone(e);
 const add=(label:string,instant:Date,z:string,followUp=false)=>jobs.push({id:`${e.id}|${occurrence}|${label}|${+instant}`,eventId:e.id,occurrence,label,instant,zone:z,followUp});
 for(const label of new Set(e.reminders)){try{const day=advanceDate(e,date,label);if(!day)continue;const midnight=label==='On the day'&&e.onDayMode==='midnight';const z=midnight?celebrationZone(e):zone;add(label,zonedInstant(day,midnight?'00:00':label==='On the day'?(e.onDayTime??e.time):e.time,z),z)}catch{}}
 if(e.followUp&&e.reminders.length){try{const {start}=bounds(e,date);const onDay=jobs.find(j=>j.label==='On the day');const after=Math.max(+start,onDay?+onDay.instant:+start);const local=dayInZone(new Date(after),'local');let follow=zonedInstant(local,e.followUpTime||'09:00','local');if(+follow<=after)follow=zonedInstant(addDays(local,1),e.followUpTime||'09:00','local');add('Local follow-up',follow,'local',true)}catch{}}
 return jobs.sort((a,b)=>+a.instant-+b.instant);
}
// Include yesterday's celebration for a local follow-up that can occur after midnight.
export function relevantOccurrences(e:EventRecord,now=new Date()){try{const day=dayInZone(now,celebrationZone(e)),first=nextOccurrence(e,addDays(day,-1)),next=nextOccurrence(e,day),later=next?nextOccurrence(e,addDays(next,1)):null;return [first,next,later].filter((d,i,a):d is Date=>!!d&&a.findIndex(x=>x&&key(x)===key(d))===i)}catch{return []}}
export function eventStatus(e:EventRecord,date:Date,now=new Date()){try{const {start,end}=bounds(e,date);if(now>=start&&now<end)return `Today in ${zoneLabel(celebrationZone(e))==='Device local time'?'your time zone':zoneLabel(celebrationZone(e)).replace(/ time$/,'')}`;const hours=Math.ceil((+start-+now)/3600000);if(hours>0&&hours<=24)return `Starts in ${hours}h`;if(now>=end)return 'Past date';return null}catch{return null}}

// Human-friendly display helpers; the scheduling engine still uses exact instants.
export function reminderClock(instant:Date,zone='local'){return new Intl.DateTimeFormat('en-US',{timeZone:resolveZone(zone),hour:'numeric',minute:'2-digit'}).format(instant)}
export function reminderDate(instant:Date,zone='local'){return new Intl.DateTimeFormat('en-US',{timeZone:resolveZone(zone),month:'short',day:'numeric',year:'numeric'}).format(instant)}
export function dateRelation(instant:Date,from:string,to:string){const diff=daysBetween(dayInZone(instant,from),dayInZone(instant,to));return diff===-1?'Previous day':diff===1?'Next day':diff===0?'Same day':diff<0?`${-diff} days earlier`:`${diff} days later`}
