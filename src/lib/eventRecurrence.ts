import {type Calendar,type EnteredDate,type EventRecord,parts,validDate,recurringMonthBounds,key} from './calendar';
import {celebrationZone,defaultCelebrationZone} from './reminders';
export type RecurrenceChoice=Calendar|'never';

// The saved date fields always represent the recurrence calendar (or the
// one-time event). A separate original date preserves exactly what was entered.
export function validEnteredDate(raw:unknown,event:EventRecord):EnteredDate|undefined{
 if(!raw||typeof raw!=='object'||!event.repeat)return;
 const d=raw as EnteredDate;
 if(!['AD','BS'].includes(d.calendar)||d.calendar===event.calendar||typeof d.year!=='string'||!/^\d{1,4}$/.test(d.year))return;
 const original=validDate(Number(d.year),d.month,d.day,d.calendar);
 const canonical=validDate(Number(event.year),event.month,event.day,event.calendar);
 if(original&&canonical&&key(original)===key(canonical))return {calendar:d.calendar,year:d.year,month:d.month,day:d.day};
}
export function entryDraft(event:EventRecord,preserveZone=true):EventRecord{
 const {enteredDate,...base}=event;
 return {...base,...(preserveZone?{celebrationZone:celebrationZone(event)}:{}),...validEnteredDate(enteredDate,event),repeat:event.type!=='Other'||event.repeat,reminders:[...event.reminders]};
}
export function recurrenceChoice(event:EventRecord):RecurrenceChoice{
 return event.type==='Other'&&!event.repeat?'never':event.calendar;
}
export function buildRecurringEvent(draft:EventRecord,choice:RecurrenceChoice):EventRecord|null{
 if(choice==='never'&&draft.type!=='Other')return null;
 const repeat=choice!=='never',calendar=repeat?choice:draft.calendar;
 const {enteredDate:_,...base}=draft;
 const bounds=recurringMonthBounds(draft.month,draft.calendar);
 if(!Number.isInteger(draft.day)||draft.day<1||draft.day>bounds.max)return null;
 const original=draft.year&&/^\d{1,4}$/.test(draft.year)?validDate(Number(draft.year),draft.month,draft.day,draft.calendar):null;
 if(draft.year&&!original||(!repeat||calendar!==draft.calendar)&&!original)return null;
 if(calendar===draft.calendar)return {...base,repeat};
 try{
  const p=parts(original!,calendar);
  return {...base,repeat,calendar,year:String(p.y),month:p.m,day:p.d,
   celebrationZone:draft.celebrationZone??defaultCelebrationZone(calendar),
   enteredDate:{calendar:draft.calendar,year:draft.year,month:draft.month,day:draft.day}};
 }catch{return null}
}
