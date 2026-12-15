import NepaliDate from 'nepali-date-converter';
export type Calendar = 'BS' | 'AD';
export const months = {BS:['Baisakh','Jestha','Ashadh','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'],AD:['January','February','March','April','May','June','July','August','September','October','November','December']};
export const other=(c:Calendar):Calendar=>c==='BS'?'AD':'BS';
export const civil=(y:number,m:number,d:number)=>new Date(y,m,d,12);
export const addDays=(d:Date,n:number)=>civil(d.getFullYear(),d.getMonth(),d.getDate()+n);
export const key=(d:Date)=>`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
export const today=()=>{const d=new Date();return civil(d.getFullYear(),d.getMonth(),d.getDate())};
export function parts(d:Date,c:Calendar){if(c==='AD')return {y:d.getFullYear(),m:d.getMonth(),d:d.getDate()};const b=new NepaliDate(d);return {y:b.getYear(),m:b.getMonth(),d:b.getDate()};}
export function fromParts(y:number,m:number,d:number,c:Calendar){if(c==='AD')return civil(y,m,d);const a=new NepaliDate(y,m,d).toJsDate();return civil(a.getFullYear(),a.getMonth(),a.getDate());}
export function validDate(y:number,m:number,d:number,c:Calendar){try{const a=fromParts(y,m,d,c),p=parts(a,c);return p.y===y&&p.m===m&&p.d===d?a:null;}catch{return null;}}
export function format(d:Date,c:Calendar,year=true){const p=parts(d,c);return `${p.d} ${months[c][p.m]}${year?', '+p.y:''}`;}
export function monthStart(d:Date,c:Calendar,offset=0){const p=parts(d,c),n=p.y*12+p.m+offset;return fromParts(Math.floor(n/12),((n%12)+12)%12,1,c);}
export function gridDates(d:Date,c:Calendar){const start=monthStart(d,c),next=monthStart(d,c,1),first=addDays(start,-start.getDay());const out:Date[]=[];for(let x=first; x<next||out.length%7!==0;x=addDays(x,1))out.push(x);return out;}
export type EventType='Birthday'|'Anniversary'|'Other';
export type EventRecord={id:string;name:string;type:EventType;calendar:Calendar;month:number;day:number;year:string;repeat:boolean;reminders:string[];time:string;zone:string;notes:string;photo?:string};
export function matches(e:EventRecord,d:Date){const p=parts(d,e.calendar);return p.m===e.month&&p.d===e.day&&(e.repeat||p.y===Number(e.year));}
export function nextOccurrence(e:EventRecord,start:Date){const p=parts(start,e.calendar);for(let y=p.y;y<=p.y+8;y++){if(!e.repeat&&y!==Number(e.year))continue;const d=validDate(y,e.month,e.day,e.calendar);if(d&&d>=start)return d;}return null;}
export const daysBetween=(a:Date,b:Date)=>Math.round((Date.UTC(b.getFullYear(),b.getMonth(),b.getDate())-Date.UTC(a.getFullYear(),a.getMonth(),a.getDate()))/86400000);
