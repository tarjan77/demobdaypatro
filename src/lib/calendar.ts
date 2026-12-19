import { BS_CALENDAR, BS_VERIFIED_LAST_YEAR } from './data/bsCalendar';
export { BS_VERIFIED_LAST_YEAR };
export type Calendar = 'BS' | 'AD';
// A compact, local, independently checked BS month table. Future rows are projections.
export const BS_FIRST_YEAR=BS_CALENDAR[0][0], BS_LAST_YEAR=BS_CALENDAR[BS_CALENDAR.length-1][0];
const DAY_MS=86400000;
const dayNumber=(d:Date)=>Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY_MS);
const rows=BS_CALENDAR.map(([year,iso,lengths])=>{
 const start=Date.parse(iso+'T00:00:00Z')/DAY_MS;
 const offsets=[0];for(const len of lengths)offsets.push(offsets[offsets.length-1]+len);
 return {year,start,lengths,offsets,end:start+offsets[12]};
});
const lookup=(y:number)=>rows[y-BS_FIRST_YEAR];
export function supportedYear(y:number,c:Calendar){return Number.isInteger(y)&&(c==='BS'?y>=BS_FIRST_YEAR&&y<=BS_LAST_YEAR:y>=1&&y<=9999)}

export const months = {BS:['Baisakh','Jestha','Ashadh','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'],AD:['January','February','March','April','May','June','July','August','September','October','November','December']};
export const other=(c:Calendar):Calendar=>c==='BS'?'AD':'BS';
export const civil=(y:number,m:number,d:number)=>{const date=new Date(0);date.setHours(12,0,0,0);date.setFullYear(y,m,d);return date};
export const addDays=(d:Date,n:number)=>civil(d.getFullYear(),d.getMonth(),d.getDate()+n);
export const key=(d:Date)=>`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
export const today=()=>{const d=new Date();return civil(d.getFullYear(),d.getMonth(),d.getDate())};
export function parts(d:Date,c:Calendar){if(c==='AD')return {y:d.getFullYear(),m:d.getMonth(),d:d.getDate()};const n=dayNumber(d);if(!Number.isFinite(n)||n<rows[0].start||n>=rows[rows.length-1].end)throw new RangeError('Date outside supported BS range');let lo=0,hi=rows.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(rows[mid].start<=n)lo=mid;else hi=mid-1}const r=rows[lo],offset=n-r.start;let m=0;while(m<11&&offset>=r.offsets[m+1])m++;return {y:r.year,m,d:offset-r.offsets[m]+1};}
export function fromParts(y:number,m:number,d:number,c:Calendar){if(c==='AD')return civil(y,m,d);const r=Number.isInteger(y)?lookup(y):undefined;if(!r||!Number.isInteger(m)||m<0||m>11||!Number.isInteger(d)||d<1||d>r.lengths[m])throw new RangeError('Invalid BS date');const a=new Date((r.start+r.offsets[m]+d-1)*DAY_MS);return civil(a.getUTCFullYear(),a.getUTCMonth(),a.getUTCDate());}
export function validDate(y:number,m:number,d:number,c:Calendar){try{if(!supportedYear(y,c)||!Number.isInteger(m)||m<0||m>11||!Number.isInteger(d)||d<1||d>32)return null;const a=fromParts(y,m,d,c),p=parts(a,c);return p.y===y&&p.m===m&&p.d===d?a:null;}catch{return null;}}
export function format(d:Date,c:Calendar,year=true){const p=parts(d,c);return `${p.d} ${months[c][p.m]}${year?', '+p.y:''}`;}
export function monthStart(d:Date,c:Calendar,offset=0){const p=parts(d,c),n=p.y*12+p.m+offset;return fromParts(Math.floor(n/12),((n%12)+12)%12,1,c);}
export function gridDates(d:Date,c:Calendar){const start=monthStart(d,c),next=monthStart(d,c,1),first=addDays(start,-start.getDay());const out:Date[]=[];for(let x=first; x<next||out.length%7!==0;x=addDays(x,1))out.push(x);return out;}
export type EventType='Birthday'|'Anniversary'|'Other';
export type ReminderPreference={time?:string;zone?:string};
export type EventRecord={id:string;name:string;type:EventType;calendar:Calendar;month:number;day:number;year:string;repeat:boolean;reminders:string[];time?:string;zone?:string;reminderPreferences?:Record<string,ReminderPreference>;notes:string;photo?:string;missingDate?:'last-day'|'skip';celebrationZone?:string;onDayMode?:'time'|'midnight';onDayTime?:string;followUp?:boolean;followUpTime?:string;wished?:string[]};
export function daysInMonth(y:number,m:number,c:Calendar){if(!supportedYear(y,c)||!Number.isInteger(m)||m<0||m>11)return 0;if(c==='AD')return m===1?(y%4===0&&(y%100!==0||y%400===0)?29:28):[3,5,8,10].includes(m)?30:31;return lookup(y)?.lengths[m]??0}
export function occurrenceInYear(e:EventRecord,y:number){if(e.year&&y<Number(e.year))return null;if(!e.repeat)return y===Number(e.year)?validDate(y,e.month,e.day,e.calendar):null;const exact=validDate(y,e.month,e.day,e.calendar);if(exact)return exact;if(e.missingDate==='last-day'){const last=daysInMonth(y,e.month,e.calendar);if(last>0&&e.day>last&&e.day<=32)return validDate(y,e.month,last,e.calendar)}return null}
export function matches(e:EventRecord,d:Date){try{const occurrence=occurrenceInYear(e,parts(d,e.calendar).y);return occurrence!==null&&key(occurrence)===key(d)}catch{return false}}
export function nextOccurrence(e:EventRecord,start:Date){try{if(!e.repeat){const date=validDate(Number(e.year),e.month,e.day,e.calendar);return date&&date>=start?date:null}const y=Math.max(parts(start,e.calendar).y,e.year?Number(e.year):0);for(let i=0;i<(e.calendar==='BS'?Math.max(0,BS_LAST_YEAR-y+1):32);i++){const d=occurrenceInYear(e,y+i);if(d&&d>=start)return d}return null}catch{return null}}
const monthBounds=new Map<number,{min:number;max:number}>();
export function recurringMonthBounds(m:number,c:Calendar){
 if(!Number.isInteger(m)||m<0||m>11)return {min:0,max:0};
 if(c==='AD')return {min:daysInMonth(2001,m,c),max:daysInMonth(2000,m,c)};
 const cached=monthBounds.get(m);if(cached)return cached;
 let min=32,max=0;
 for(let y=BS_FIRST_YEAR;y<=BS_LAST_YEAR;y++){const d=daysInMonth(y,m,c);if(d){min=Math.min(min,d);max=Math.max(max,d)}}
 const result={min:max?min:0,max};monthBounds.set(m,result);return result;
}
export function maxRecurringDay(m:number,c:Calendar){return recurringMonthBounds(m,c).max}
export function safeFormat(d:Date,c:Calendar,year=true){try{return format(d,c,year)}catch{return 'Date unavailable'}}
export const daysBetween=(a:Date,b:Date)=>Math.round((Date.UTC(b.getFullYear(),b.getMonth(),b.getDate())-Date.UTC(a.getFullYear(),a.getMonth(),a.getDate()))/86400000);


