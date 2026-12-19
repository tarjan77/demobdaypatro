import NepaliDate from 'nepali-date-converter';
export type Calendar = 'BS' | 'AD';
export const months = {BS:['Baisakh','Jestha','Ashadh','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'],AD:['January','February','March','April','May','June','July','August','September','October','November','December']};
export const other=(c:Calendar):Calendar=>c==='BS'?'AD':'BS';
export const civil=(y:number,m:number,d:number)=>{const date=new Date(0);date.setHours(12,0,0,0);date.setFullYear(y,m,d);return date};
export const addDays=(d:Date,n:number)=>civil(d.getFullYear(),d.getMonth(),d.getDate()+n);
export const key=(d:Date)=>`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
export const today=()=>{const d=new Date();return civil(d.getFullYear(),d.getMonth(),d.getDate())};
export function parts(d:Date,c:Calendar){if(c==='AD')return {y:d.getFullYear(),m:d.getMonth(),d:d.getDate()};const b=new NepaliDate(d);return {y:b.getYear(),m:b.getMonth(),d:b.getDate()};}
export function fromParts(y:number,m:number,d:number,c:Calendar){if(c==='AD')return civil(y,m,d);const a=new NepaliDate(y,m,d).toJsDate();return civil(a.getFullYear(),a.getMonth(),a.getDate());}
export function validDate(y:number,m:number,d:number,c:Calendar){try{if(!Number.isInteger(y)||y<1||y>9999||!Number.isInteger(m)||m<0||m>11||!Number.isInteger(d)||d<1||d>32)return null;const a=fromParts(y,m,d,c),p=parts(a,c);return p.y===y&&p.m===m&&p.d===d?a:null;}catch{return null;}}
export function format(d:Date,c:Calendar,year=true){const p=parts(d,c);return `${p.d} ${months[c][p.m]}${year?', '+p.y:''}`;}
export function monthStart(d:Date,c:Calendar,offset=0){const p=parts(d,c),n=p.y*12+p.m+offset;return fromParts(Math.floor(n/12),((n%12)+12)%12,1,c);}
export function gridDates(d:Date,c:Calendar){const start=monthStart(d,c),next=monthStart(d,c,1),first=addDays(start,-start.getDay());const out:Date[]=[];for(let x=first; x<next||out.length%7!==0;x=addDays(x,1))out.push(x);return out;}
export type EventType='Birthday'|'Anniversary'|'Other';
export type ReminderPreference={time?:string;zone?:string};
export type EventRecord={id:string;name:string;type:EventType;calendar:Calendar;month:number;day:number;year:string;repeat:boolean;reminders:string[];time?:string;zone?:string;reminderPreferences?:Record<string,ReminderPreference>;notes:string;photo?:string;missingDate?:'last-day'|'skip';celebrationZone?:string;onDayMode?:'time'|'midnight';onDayTime?:string;followUp?:boolean;followUpTime?:string;wished?:string[]};
export function daysInMonth(y:number,m:number,c:Calendar){for(let d=32;d>=1;d--)if(validDate(y,m,d,c))return d;return 0}
export function occurrenceInYear(e:EventRecord,y:number){if(e.year&&y<Number(e.year))return null;if(!e.repeat)return y===Number(e.year)?validDate(y,e.month,e.day,e.calendar):null;const exact=validDate(y,e.month,e.day,e.calendar);if(exact)return exact;if(e.missingDate==='last-day'){const last=daysInMonth(y,e.month,e.calendar);if(last>0&&e.day>last&&e.day<=32)return validDate(y,e.month,last,e.calendar)}return null}
export function matches(e:EventRecord,d:Date){try{const occurrence=occurrenceInYear(e,parts(d,e.calendar).y);return occurrence!==null&&key(occurrence)===key(d)}catch{return false}}
export function nextOccurrence(e:EventRecord,start:Date){try{if(!e.repeat){const date=validDate(Number(e.year),e.month,e.day,e.calendar);return date&&date>=start?date:null}const y=Math.max(parts(start,e.calendar).y,e.year?Number(e.year):0);for(let i=0;i<32;i++){const d=occurrenceInYear(e,y+i);if(d&&d>=start)return d}return null}catch{return null}}
export function maxRecurringDay(m:number,c:Calendar,now:Date){const y=parts(now,c).y;let max=0;for(let i=-8;i<=24;i++){max=Math.max(max,daysInMonth(y+i,m,c));if(max===32)break}return max}
export function safeFormat(d:Date,c:Calendar,year=true){try{return format(d,c,year)}catch{return 'Date unavailable'}}
export const daysBetween=(a:Date,b:Date)=>Math.round((Date.UTC(b.getFullYear(),b.getMonth(),b.getDate())-Date.UTC(a.getFullYear(),a.getMonth(),a.getDate()))/86400000);


