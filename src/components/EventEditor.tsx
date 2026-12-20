import AppSelect from './AppSelect';
import {entryDraft,recurrenceChoice,buildRecurringEvent,type RecurrenceChoice} from '../lib/eventRecurrence';
import {type DefaultTimes,defaultTimePreferences} from '../lib/eventPages';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Bell,Camera,Cake,Check,ChevronDown,Clock,Heart,NotebookPen,Star,SlidersHorizontal,Trash2,X,CalendarDays,Info} from 'lucide-react';
import {type Calendar,type EventRecord,type EventType,format,months,nextOccurrence,other,parts,today,validDate,daysInMonth,recurringMonthBounds,supportedYear,BS_FIRST_YEAR,BS_LAST_YEAR,key,safeFormat} from '../lib/calendar';

const types=[{name:'Birthday' as const,Icon:Cake},{name:'Anniversary' as const,Icon:Heart},{name:'Other' as const,Icon:Star}];
import {ADDITIONAL_REMINDER_OPTIONS,ADDITIONAL_ON_DAY,ON_DAY,availableZones,defaultCelebrationZone,defaultReminder,reminderPreference,reminderLabel,celebrationZone,zoneLabel,zoneOffsetLabel,timeLabel,nextCelebration,reminderJobs,resolveZone,reminderClock,reminderDate,dateRelation,isFutureBirthDate,convertEventDate} from '../lib/reminders';
export {REMINDER_OPTIONS} from '../lib/reminders';
export function eventName(e:EventRecord){const name=e.name.trim();return e.type==='Birthday'&&!/\bbirthday\b/i.test(name)?`${name}’s birthday`:name}

function referenceDate(e:EventRecord,now:Date){
 if(e.year)return validDate(Number(e.year),e.month,e.day,e.calendar);
 return nextCelebration({...e,repeat:true,missingDate:'skip'});
}
function milestone(e:EventRecord,date:Date|null){if(!e.year||!e.repeat||!date||e.type==='Other')return null;try{const n=parts(date,e.calendar).y-Number(e.year);return n>0?(e.type==='Birthday'?`Turning ${n}`:`${n}-year anniversary`):null}catch{return null}}
function similarEvent(a:EventRecord,b:EventRecord,now:Date){const normalize=(e:EventRecord)=>eventName(e).toLowerCase().replace(/['’]/g,"").replace(/\s+/g,' ').trim();if(a.id===b.id||a.type!==b.type||normalize(a)!==normalize(b))return false;if(a.calendar===b.calendar&&a.day===b.day&&a.month===b.month&&a.repeat&&b.repeat)return true;const x=a.repeat?nextOccurrence(a,now):validDate(Number(a.year),a.month,a.day,a.calendar),y=b.repeat?nextOccurrence(b,now):validDate(Number(b.year),b.month,b.day,b.calendar);return !!x&&!!y&&key(x)===key(y)}
async function avatarPhoto(file:File):Promise<string>{
 if(!file.type.startsWith('image/'))throw new Error('Choose an image file.');
 if(file.size>20*1024*1024)throw new Error('Choose an image smaller than 20 MB.');
 const url=URL.createObjectURL(file);
 try{const img=new Image();await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Could not open this photo. Try a JPEG or PNG.'));img.src=url});
 const size=Math.min(img.naturalWidth,img.naturalHeight);if(!size)throw new Error('Could not open this photo.');
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Could not process this photo.');
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,256,256);ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,256,256);return canvas.toDataURL('image/jpeg',.85);
 }finally{URL.revokeObjectURL(url)}
}

type Props={initial:EventRecord;seedYear?:string;defaultTimes:DefaultTimes;editing:boolean;events:EventRecord[];onSave:(e:EventRecord)=>void|Promise<void>;onClose:()=>void;onDelete:()=>void|Promise<void>};
export default function EventEditor({initial,seedYear,defaultTimes,editing,events,onSave,onClose,onDelete}:Props){
 const [draft,setDraft]=useState<EventRecord>(()=>entryDraft(initial,editing));
 const [recurrence,setRecurrence]=useState<RecurrenceChoice>(()=>recurrenceChoice(initial));
 const recurrenceExplicit=useRef(editing);
 const [saving,setSaving]=useState(false);
 const [advanced,setAdvanced]=useState(false),[notesOpen,setNotesOpen]=useState(!!initial.notes),[error,setError]=useState(''),[photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState('');
 const backdropStart=useRef<{x:number;y:number;id:number}|null>(null);
 const overlay=useRef<HTMLDivElement>(null),dialog=useRef<HTMLElement>(null),photoInput=useRef<HTMLInputElement>(null),swipeStart=useRef<number|null>(null);
 const [scheduleOpen,setScheduleOpen]=useState(false),[timePicker,setTimePicker]=useState<string|null>(null);
 const [yearOpen,setYearOpen]=useState(false);
 const [confirmation,setConfirmation]=useState<{kind:'discard'|'delete'}|{kind:'duplicate';event:EventRecord}|null>(null);
 const confirmCancel=useRef<HTMLButtonElement>(null),confirmPrevious=useRef<HTMLElement|null>(null);
 const yearArea=useRef<HTMLDivElement>(null);
 const dateHistory=useRef<Partial<Record<Calendar,Pick<EventRecord,'day'|'month'|'year'>>>>({});
 const [fieldError,setFieldError]=useState('');
 const editorBody=useRef<HTMLDivElement>(null);
 const now=today();
 const bounds=useMemo(()=>recurringMonthBounds(draft.month,draft.calendar),[draft.month,draft.calendar]);
 const yearValid=!!draft.year&&/^\d+$/.test(draft.year)&&supportedYear(Number(draft.year),draft.calendar);
 const maxDay=draft.year?(yearValid?daysInMonth(Number(draft.year),draft.month,draft.calendar):0):bounds.max;
 const dropdownDay=draft.calendar==='AD'||yearValid;
 const currentYear=parts(now,draft.calendar).y;
 const yearOptions=useMemo(()=>{const first=draft.calendar==='BS'?BS_FIRST_YEAR:Math.min(1900,yearValid?Number(draft.year):1900),last=draft.calendar==='BS'?BS_LAST_YEAR:Math.max(currentYear+20,yearValid&&Number(draft.year)<=currentYear+100?Number(draft.year):0);return Array.from({length:Math.min(last-first+1,300)},(_,i)=>last-i)},[draft.calendar,currentYear,yearValid,draft.year]);

 const dateValid=!!maxDay&&Number.isInteger(draft.day)&&draft.day>=1&&draft.day<=maxDay&&(!draft.year||!!validDate(Number(draft.year),draft.month,draft.day,draft.calendar));
 const original=draft.year&&dateValid?referenceDate(draft,now):null;
 const repeating=recurrence!=='never',crossCalendar=repeating&&recurrence!==draft.calendar,yearRequired=!repeating||crossCalendar;
 const resolved=buildRecurringEvent(draft,recurrence);
 const eventForReminder=resolved??{...draft,celebrationZone:draft.celebrationZone??defaultCelebrationZone(recurringCalendar())};
 function recurringCalendar():Calendar{return recurrence==='never'?draft.calendar:recurrence}
 const futureBirth=isFutureBirthDate(draft);
 const next=resolved&&repeating?nextCelebration(resolved):null;
 const convertedDate=original??(!draft.year&&!crossCalendar&&repeating?next:null),converted=convertedDate?safeFormat(convertedDate,other(draft.calendar)):null,age=resolved?milestone(resolved,next):null;
 const scheduleDate=resolved?nextCelebration(resolved):null;
 const allJobs=scheduleDate?reminderJobs(eventForReminder,scheduleDate,false):[];
 const schedule=scheduleDate?reminderJobs(eventForReminder,scheduleDate):[];
 const hasOnDay=draft.reminders.includes(ON_DAY);
 const onDayJob=allJobs.find(j=>j.label===ON_DAY);
 const onDay=reminderPreference(eventForReminder,ON_DAY),dayTitle=reminderLabel(draft,ON_DAY);
 const shortZone=(z:string)=>z==='local'?'Local time':zoneLabel(z);
 const dayHint=onDay.time==='00:00'&&resolveZone(onDay.zone)===resolveZone(celebrationZone(eventForReminder))?`At midnight${onDay.zone==='Asia/Kathmandu'?' in Nepal':onDay.zone==='local'?'':' ('+shortZone(onDay.zone)+')'}, when the special day begins.`:`On the date of the ${draft.type==='Birthday'?'birthday':draft.type==='Anniversary'?'anniversary':'event'}.`;
 const zones=useMemo(availableZones,[]);
 const selectedReminders=[ON_DAY,...ADDITIONAL_REMINDER_OPTIONS].filter(r=>draft.reminders.includes(r));
 const additional=selectedReminders.filter(r=>r!==ON_DAY).map(r=>reminderPreference(eventForReminder,r));const commonAdditional=additional[0]??{time:defaultTimes.additional,zone:'local'};const advanceCustom=additional.some(r=>r.time!==commonAdditional.time||r.zone!==commonAdditional.zone);
 function inlineTime(label:string){const job=allJobs.find(j=>j.label===label);if(!job)return null;const target=resolveZone(job.zone)===resolveZone('local')?celebrationZone(eventForReminder):'local';if(resolveZone(job.zone)===resolveZone(target))return null;return <small className="inline-reminder-time">{reminderDate(job.instant,target)} · {reminderClock(job.instant,target)} {target==='local'?'local':shortZone(target)} ({dateRelation(job.instant,job.zone,target).toLowerCase()})</small>}
 const recurrenceBounds=resolved?recurringMonthBounds(resolved.month,resolved.calendar):null;
 const canMiss=!!(resolved&&repeating&&recurrenceBounds&&resolved.day>recurrenceBounds.min&&resolved.day<=recurrenceBounds.max);
 const yearHint=crossCalendar?(draft.year?'Year required for accurate calendar conversion.':'Enter the year to calculate the corresponding '+recurrence+' date.'):!repeating?'Enter a year for this one-time event.':draft.type==='Birthday'?'Add the birth year to see their age on upcoming birthdays.':draft.type==='Anniversary'?'Add the original year to track anniversary milestones.':'The year is optional for events that repeat annually.';
 useEffect(()=>{if(!yearOpen)return;const outside=(e:Event)=>{if(!yearArea.current?.contains(e.target as Node))setYearOpen(false)};document.addEventListener('pointerdown',outside);document.addEventListener('focusin',outside);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside)}},[yearOpen]);
 const dirty=JSON.stringify(draft)!==JSON.stringify(entryDraft(initial,editing))||recurrence!==recurrenceChoice(initial);
 function openConfirmation(value:NonNullable<typeof confirmation>){confirmPrevious.current=document.activeElement as HTMLElement;setConfirmation(value)}
 function cancelConfirmation(){setConfirmation(null);requestAnimationFrame(()=>confirmPrevious.current?.focus())}
 useEffect(()=>{if(confirmation)confirmCancel.current?.focus()},[confirmation]);
 const dismiss=()=>{if(saving)return;if(confirmation){cancelConfirmation();return}if(timePicker){setTimePicker(null);return}if(yearOpen){setYearOpen(false);return}if(!dirty&&!photoBusy)onClose();else openConfirmation({kind:'discard'})};
 const dismissRef=useRef(dismiss);dismissRef.current=dismiss;
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.focus();
 const keydown=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();dismissRef.current();return}if(e.key!=='Tab')return;
 const items=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')??[]).filter(el=>el.getClientRects().length>0&&el.tabIndex>=0&&!el.closest('[inert]'));const first=items[0],last=items[items.length-1];if(!first)return;if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}};
 const viewport=window.visualViewport;const adjust=()=>{if(!overlay.current)return;if(window.matchMedia('(max-width:699px)').matches&&viewport){overlay.current.style.height=viewport.height+'px';overlay.current.style.top=viewport.offsetTop+'px';overlay.current.style.bottom='auto'}else{overlay.current.style.height='';overlay.current.style.top='';overlay.current.style.bottom=''}};adjust();viewport?.addEventListener('resize',adjust);viewport?.addEventListener('scroll',adjust);window.addEventListener('resize',adjust);document.addEventListener('keydown',keydown);return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',keydown);viewport?.removeEventListener('resize',adjust);viewport?.removeEventListener('scroll',adjust);window.removeEventListener('resize',adjust);previous?.focus()}},[]);
 function patch(update:Partial<EventRecord>){setDraft(d=>({...d,...update}));setError('');setFieldError('')}
 function patchDate(update:Partial<Pick<EventRecord,'day'|'month'|'year'>>){dateHistory.current={};patch(update)}
 function toggleReminder(label:string){patch({reminders:draft.reminders.includes(label)?draft.reminders.filter(r=>r!==label):[...draft.reminders,label]})}
 function changePreference(label:string,field:'time'|'zone',value:string){if(!value)return;const def=defaultReminder(eventForReminder,label),pref={...draft.reminderPreferences?.[label]};if(field==='time'&&value===def[field])delete pref[field];else pref[field]=value;patch({reminderPreferences:{...draft.reminderPreferences,[label]:pref}})}
 function changeClockPart(label:string,time:string,part:'hour'|'minute'|'period',value:string){
  const [h,m]=time.split(':').map(Number);const hour=part==='hour'?Number(value)%12+(h>=12?12:0):part==='period'?h%12+(value==='PM'?12:0):h;
  const minute=part==='minute'?Number(value):m;changePreference(label,'time',`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`);
 }
 function chooseRepeat(choice:RecurrenceChoice){recurrenceExplicit.current=true;setRecurrence(choice);patch({repeat:choice!=='never',...(choice==='never'&&!draft.year&&seedYear&&draft.calendar===initial.calendar?{year:seedYear}:{})})}
 function chooseType(type:EventType){if(type!==draft.type){const oldDefault=defaultTimePreferences(draft.type,defaultTimes)[ON_DAY].time;const nextPref=!editing&&reminderPreference(eventForReminder,ON_DAY).time===oldDefault?{reminderPreferences:{...draft.reminderPreferences,[ON_DAY]:{...draft.reminderPreferences?.[ON_DAY],time:defaultTimePreferences(type,defaultTimes)[ON_DAY].time}}}:{};const choice=type==='Other'?'never':recurrence==='never'?draft.calendar:recurrence;setRecurrence(choice);patch({type,...nextPref,repeat:choice!=='never',...(choice==='never'&&!draft.year&&seedYear&&draft.calendar===initial.calendar?{year:seedYear}:{})})}}
 function changeCalendar(calendar:Calendar){
  if(calendar===draft.calendar)return;
  setYearOpen(false);
  dateHistory.current[draft.calendar]={day:draft.day,month:draft.month,year:draft.year};
  const converted=dateHistory.current[calendar]??(dateValid?convertEventDate(draft,calendar):null);
  if(converted){if(!recurrenceExplicit.current&&recurrence!=='never')setRecurrence(calendar);patch({calendar,...converted});return}
  setError('Enter a valid date before switching calendars.');
 }
 function invalid(field:string,message:string){setFieldError(field);setError(message);const control=dialog.current?.querySelector<HTMLElement>(`[name="${field}"]`);if(field.startsWith('reminder-'))setAdvanced(true);requestAnimationFrame(()=>{const el=control??dialog.current?.querySelector<HTMLElement>(`[name="${field}"]`);el?.focus({preventScroll:true});el?.scrollIntoView({block:'nearest',behavior:'smooth'})})}
 async function persist(action:()=>void|Promise<void>){if(saving)return;setSaving(true);setError('');try{await action()}catch(e){setError(e instanceof Error?e.message:'Unable to save changes. Try again.')}finally{setSaving(false)}}
 function submit(e:React.FormEvent){e.preventDefault();if(saving)return;
  const name=draft.name.trim();if(!name){invalid('name','Enter a name for this event.');return}
  if(draft.year&&!yearValid){invalid('year',draft.calendar==='BS'?`Enter a supported BS year (${BS_FIRST_YEAR}–${BS_LAST_YEAR}).`:'Enter a valid AD year.');return}
  if(yearRequired&&!draft.year){invalid('year',crossCalendar?'Enter the year to calculate the corresponding '+recurrence+' date.':'Enter the year for a one-time event.');return}
  if(futureBirth){invalid('year','Date of birth cannot be in the future.');return}
  if(!dateValid){invalid('day',maxDay?`Enter a day between 1 and ${maxDay}.`:'Enter a valid date in the selected calendar.');return}
  for(const label of selectedReminders){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderPreference(eventForReminder,label).time)){invalid('reminder-'+label,'Choose a valid reminder time.');return}}
  if(!resolved){invalid('year','This date cannot be converted to the selected recurrence calendar. Choose a supported date.');return}
  const event={...resolved,name};if(events.some(other=>similarEvent(event,other,now))){openConfirmation({kind:'duplicate',event});return}
  void persist(()=>onSave(event));
 }
 async function pickPhoto(file:File|undefined){if(!file)return;setPhotoBusy(true);setPhotoError('');try{patch({photo:await avatarPhoto(file)})}catch(e){setPhotoError(e instanceof Error?e.message:'Could not load photo.')}finally{setPhotoBusy(false)}}
 return <div className="overlay event-editor-overlay" ref={overlay} onPointerDown={e=>{backdropStart.current=e.target===e.currentTarget&&e.button===0&&e.isPrimary?{x:e.clientX,y:e.clientY,id:e.pointerId}:null}} onPointerCancel={()=>{backdropStart.current=null}} onPointerUp={e=>{const start=backdropStart.current;backdropStart.current=null;if(start&&e.target===e.currentTarget&&e.pointerId===start.id&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<8)dismiss()}}>
  <section className="event-editor card" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="event-editor-title" onClick={e=>e.stopPropagation()}>
   <header className="editor-header" inert={!!confirmation}>
    <div className="editor-handle" aria-hidden="true" onTouchStart={e=>{swipeStart.current=e.touches[0].clientY}} onTouchEnd={e=>{const start=swipeStart.current;swipeStart.current=null;if(start!==null&&e.changedTouches[0].clientY-start>70)dismiss()}}><span/></div>
    <div className="editor-title"><h2 id="event-editor-title">{editing?'Edit event':'Add event'}</h2><button type="button" className="icon-button" aria-label="Close event editor" onClick={dismiss}><X/></button></div>
   </header>
   <form className="editor-form" onSubmit={submit} noValidate inert={!!confirmation}>
    <div className="editor-body" ref={editorBody}>
     <div className="editor-details">
     <fieldset className="editor-group"><legend>Event type</legend><div className="event-types">{types.map(({name,Icon})=><button type="button" key={name} className={draft.type===name?'selected':''} aria-pressed={draft.type===name} onClick={()=>chooseType(name)}><Icon size={21}/><span>{name}</span></button>)}</div></fieldset>
     <div className="editor-identity">
      <div className="editor-photo"><button type="button" className="editor-photo-button" aria-label={draft.photo?'Change photo':'Add optional photo'} disabled={photoBusy} onClick={()=>photoInput.current?.click()}>{draft.photo?<img src={draft.photo} alt=""/>:<Camera size={23}/>}</button>{(photoBusy||!draft.photo)&&<span>{photoBusy?'Loading…':'Add photo'}</span>}<input type="file" hidden ref={photoInput} accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void pickPhoto(file)}}/>{draft.photo&&<button type="button" className="editor-photo-remove" onClick={()=>patch({photo:undefined})}>Remove</button>}</div>
      <label>{draft.type==='Birthday'?'Person’s name':'Event name'}<input name="name" aria-invalid={fieldError==='name'} value={draft.name} onChange={e=>patch({name:e.target.value})} placeholder={draft.type==='Birthday'?'e.g. Mom':draft.type==='Anniversary'?'e.g. Parents’ wedding anniversary':'e.g. Graduation'} autoComplete="off" required/>{fieldError==='name'&&<small className="editor-field-error">{error}</small>}</label>
     </div>
     {photoError&&<p className="error" role="alert">{photoError}</p>}
     <div className="editor-section">
      <div className="editor-section-heading"><h3>{draft.type==='Birthday'?'Date of birth':draft.type==='Anniversary'?'Anniversary date':'Event date'}</h3><div className="segment sliding-segment editor-calendar" data-active={draft.calendar==='BS'?1:0} role="group" aria-label="Original calendar">{(['AD','BS'] as Calendar[]).map(c=><button type="button" key={c} aria-pressed={draft.calendar===c} className={draft.calendar===c?'chosen':''} onClick={()=>changeCalendar(c)}>{c}</button>)}</div></div>
      <div className="editor-date-fields">
       <label>Day{dropdownDay?<AppSelect aria-label="Day" name="day" aria-invalid={fieldError==='day'||!!maxDay&&draft.day>maxDay} value={draft.day||''} onChange={value=>patchDate({day:Number(value)})} disabled={!maxDay} required>{(!draft.day||draft.day>maxDay||draft.day<1||!Number.isInteger(draft.day))&&<option value={draft.day||''}>{draft.day?draft.day+' (invalid)':'Select'}</option>}{Array.from({length:maxDay},(_,i)=>i+1).map(d=><option key={d} value={d}>{d}</option>)}</AppSelect>:<input name="day" aria-invalid={fieldError==='day'||!!maxDay&&draft.day>maxDay} type="number" inputMode="numeric" min="1" max={maxDay||bounds.max||32} value={draft.day||''} onChange={e=>patchDate({day:Number(e.target.value)})} required/>}</label>
       <label>Month<AppSelect aria-label="Month" value={draft.month} onChange={value=>patchDate({month:Number(value)})}>{months[draft.calendar].map((m,i)=><option key={m} value={i}>{m}</option>)}</AppSelect></label>
       <div className="editor-year-field" ref={yearArea}><label htmlFor="editor-year">Year</label><div className="editor-year-control"><input id="editor-year" name="year" aria-invalid={fieldError==='year'||futureBirth||!!draft.year&&!yearValid} type="text" inputMode="numeric" pattern="[0-9]*" maxLength={4} placeholder={yearRequired?'Required':'Optional'} required={yearRequired} value={draft.year} onChange={e=>patchDate({year:e.target.value.replace(/[^0-9]/g,'')})}/><button type="button" aria-label="Choose year" aria-expanded={yearOpen} onClick={()=>setYearOpen(v=>!v)}><ChevronDown size={15}/></button></div>
        {yearOpen&&<div className="editor-year-options" aria-label="Year options">{!yearRequired&&<button type="button" className={!draft.year?'chosen':''} aria-label="Clear year (optional)" title="Clear year" onClick={()=>{patchDate({year:''});setYearOpen(false)}}>&nbsp;</button>}{yearOptions.map(y=><button key={y} type="button" className={String(y)===draft.year?'chosen':''} onClick={()=>{patchDate({year:String(y)});setYearOpen(false)}}>{y}</button>)}</div>}
       </div>
      </div>
      {(fieldError==='day'||fieldError==='year')?<p className="editor-field-error" role="alert">{error}</p>:draft.year&&!yearValid&&draft.year.length===4?<p className="editor-field-error">{draft.calendar==='BS'?'Supported BS years: '+BS_FIRST_YEAR+'–'+BS_LAST_YEAR+'.':'Enter a valid AD year.'}</p>:futureBirth?<p className="editor-field-error">Date of birth cannot be in the future.</p>:maxDay>0&&draft.day>maxDay?<p className="editor-field-error">This month has {maxDay} days. Choose a valid day.</p>:<p className="editor-year-hint">{yearHint}</p>}
      <div className="editor-conversion"><CalendarDays size={19}/><div className="conversion-content"><small>{original||!repeating||crossCalendar?'Corresponding date in '+other(draft.calendar):(draft.type==='Birthday'?'Next birthday in ':draft.type==='Anniversary'?'Next anniversary in ':'Next occurrence in ')+other(draft.calendar)}</small><div className="conversion-date-row"><strong>{converted??(yearRequired&&!draft.year?'Enter a year to convert':!dateValid?'Enter a valid date':'Conversion unavailable')}</strong></div></div></div>
      <div className="recurrence-control"><div className="editor-repeat"><span className="editor-repeat-label">{draft.type==='Other'?'Repeat':'Repeat every year in'}</span><div className={'segment sliding-segment recurrence-segment'+(draft.type==='Other'?' recurrence-other':'')} role="group" aria-label="Recurrence" data-active={draft.type==='Other'?['never','AD','BS'].indexOf(recurrence):recurrence==='BS'?1:0}>{(draft.type==='Other'?['never','AD','BS'] as const:['AD','BS'] as const).map(c=><button key={c} type="button" className={recurrence===c?'chosen':''} aria-pressed={recurrence===c} onClick={()=>chooseRepeat(c)}>{c==='never'?'Never':draft.type==='Other'?'Yearly ('+c+')':c}</button>)}</div></div>
      {resolved&&repeating&&<p className="editor-year-hint recurrence-hint">Repeats on {resolved.day} {months[resolved.calendar][resolved.month]} every year{age&&' · '+age}</p>}</div>
      {crossCalendar&&draft.year&&dateValid&&!resolved&&<p className="editor-field-error" role="alert">This date is outside the supported {recurrence} calendar range.</p>}
      {canMiss&&<label className="editor-missing">When this date is unavailable<AppSelect aria-label="When this date is unavailable" value={draft.missingDate??'skip'} onChange={value=>patch({missingDate:value as EventRecord['missingDate']})}><option value="last-day">Use the last day of the month</option><option value="skip">Skip that year</option></AppSelect></label>}
     </div>
     </div>
     <div className="editor-section editor-reminders">
      <div className="editor-section-heading"><h3><Bell size={18}/> Remind me</h3><small>{draft.reminders.length?draft.reminders.length+' selected':'None selected'}</small></div>
      <div className={'on-day-reminder'+(hasOnDay?' enabled':'')}>
       <label className="on-day-row"><input className="editor-switch" type="checkbox" checked={hasOnDay} onChange={()=>toggleReminder(ON_DAY)}/><strong>{dayTitle}</strong>{hasOnDay&&<span>{timeLabel(onDay.time)} · {shortZone(onDay.zone)}</span>}</label>
       {hasOnDay&&<small className="on-day-hint">{dayHint}</small>}
       {hasOnDay&&onDayJob&&resolveZone(onDayJob.zone)!==resolveZone('local')&&<small className="on-day-local"><Clock size={13}/><span>Your time: {reminderDate(onDayJob.instant,'local')} · {reminderClock(onDayJob.instant,'local')}{dateRelation(onDayJob.instant,onDayJob.zone,'local')!=='Same day'?' ('+dateRelation(onDayJob.instant,onDayJob.zone,'local').toLowerCase()+')':''}{+onDayJob.instant<Date.now()?' · Passed':''}</span></small>}
      </div>
      <div className="advance-heading"><strong>Additional reminders</strong><small>{advanceCustom?'Custom times':timeLabel(commonAdditional.time)+' · '+shortZone(commonAdditional.zone)}</small></div>
      <div className="reminder-chips advance-chips">{ADDITIONAL_REMINDER_OPTIONS.map(value=>{const active=draft.reminders.includes(value);return <button type="button" key={value} className={active?'selected':''} aria-pressed={active} onClick={()=>toggleReminder(value)}>{active&&<Check size={13}/>}<span>{value===ADDITIONAL_ON_DAY?'On the day':value}</span></button>})}</div>
      {draft.reminders.length>0&&<>
      <div className="advanced-heading-row">
       <button type="button" className="editor-expand compact-advanced-toggle" aria-expanded={advanced} onClick={()=>{setAdvanced(!advanced);setTimePicker(null)}}><SlidersHorizontal size={18}/><span><strong>Advanced settings</strong><small>Customize notification times and time zones</small></span></button>
       {advanced&&<button type="button" className="text-button advanced-reset" onClick={()=>{patch({reminderPreferences:defaultTimePreferences(draft.type,defaultTimes)});setTimePicker(null)}}>Reset to defaults</button>}
       <button type="button" className="advanced-chevron" aria-label={advanced?'Collapse advanced settings':'Expand advanced settings'} aria-expanded={advanced} onClick={()=>{setAdvanced(!advanced);setTimePicker(null)}}><ChevronDown size={16} className={advanced?'open':''}/></button>
      </div>
      {advanced&&<div className="editor-advanced reminder-advanced compact-advanced reveal-panel">
       {selectedReminders.map(label=>{
        const pref=reminderPreference(eventForReminder,label),job=allJobs.find(j=>j.label===label),instant=job?.instant??new Date();
        const [hour,minute]=pref.time.split(':').map(Number),open=timePicker===label;
        const zoneText=(z:string,n:string)=>{const offset=zoneOffsetLabel(z,instant);return offset?n+' ('+offset+')':n};
        return <div key={label} className="per-reminder">
         <strong>{reminderLabel(draft,label)}</strong>
         <div className="per-reminder-fields">
          <div className="reminder-time-control"><span>Time</span><button type="button" className="reminder-time-trigger" name={'reminder-'+label} aria-label={'Choose time for '+reminderLabel(draft,label)} aria-expanded={open} onClick={()=>setTimePicker(open?null:label)}><span>{timeLabel(pref.time)}</span><Clock size={14}/><ChevronDown size={13}/></button></div>
          <label>Time zone<AppSelect aria-label="Time zone" value={pref.zone} onChange={value=>changePreference(label,'zone',value)}>{!zones.some(([z])=>z===pref.zone)&&<option value={pref.zone}>{zoneText(pref.zone,shortZone(pref.zone))}</option>}{zones.map(([z,n])=><option key={z} value={z}>{zoneText(z,n)}</option>)}</AppSelect></label>
         </div>
         {open&&<div className="reminder-clock-picker" role="group" aria-label="Select notification time">
          <div className="reminder-clock-fields">
           <label>Hour<AppSelect aria-label="Hour" value={hour%12||12} onChange={value=>changeClockPart(label,pref.time,'hour',value)}>{Array.from({length:12},(_,i)=>i+1).map(h=><option key={h} value={h}>{h}</option>)}</AppSelect></label>
           <label>Minute<AppSelect aria-label="Minute" value={minute} onChange={value=>changeClockPart(label,pref.time,'minute',value)}>{Array.from({length:60},(_,i)=>i).map(m=><option key={m} value={m}>{String(m).padStart(2,'0')}</option>)}</AppSelect></label>
           <label>AM / PM<AppSelect aria-label="AM or PM" value={hour>=12?'PM':'AM'} onChange={value=>changeClockPart(label,pref.time,'period',value)}><option>AM</option><option>PM</option></AppSelect></label>
           <button type="button" className="clock-done" onClick={()=>setTimePicker(null)}>Done</button>
          </div>
         </div>}
         {inlineTime(label)}
        </div>})}
       {schedule.length>0&&<><button type="button" className="editor-expand reminder-schedule-toggle" aria-expanded={scheduleOpen} onClick={()=>setScheduleOpen(!scheduleOpen)}><CalendarDays size={17}/><span><strong>{scheduleOpen?'Hide':'View'} notification schedule</strong></span><ChevronDown size={15} className={scheduleOpen?'open':''}/></button>
        {scheduleOpen&&<div className="reminder-preview">{schedule.map(job=><div className="schedule-preview-row" key={job.id}><strong>{reminderLabel(draft,job.label)}{+job.instant<Date.now()?' · Passed':''}</strong><span>{reminderDate(job.instant,'local')} · {reminderClock(job.instant,'local')} local</span>{resolveZone(job.zone)!==resolveZone('local')&&<small>{zoneLabel(job.zone)}: {reminderDate(job.instant,job.zone)} · {reminderClock(job.instant,job.zone)}</small>}</div>)}</div>}</>}
      </div>}
      </>}

     </div>
     <div className="editor-notes"><div className="editor-section"><button type="button" className="editor-expand" aria-expanded={notesOpen} onClick={()=>setNotesOpen(!notesOpen)}><NotebookPen size={19}/><span><strong>Notes (optional)</strong>{!notesOpen&&draft.notes&&<small>{draft.notes}</small>}</span><ChevronDown size={17} className={notesOpen?'open':''}/></button>{notesOpen&&<textarea rows={3} placeholder="Add a personal note…" value={draft.notes} onChange={e=>patch({notes:e.target.value})}/>}</div>
     {editing&&<button type="button" className="delete" onClick={()=>openConfirmation({kind:'delete'})}><Trash2 size={16}/> Delete event</button>}
     </div>
    </div>
    <footer className="editor-footer">{error&&<p role="alert" className="error">{error}</p>}<button type="submit" className="primary-button" disabled={photoBusy||saving}>{saving?"Saving…":editing?'Save changes':'Save event'}</button></footer>
   </form>
   {confirmation&&<div className="confirmation-backdrop" onClick={e=>{e.stopPropagation();cancelConfirmation()}}>
    <section className="confirmation-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description" onClick={e=>e.stopPropagation()}>
     <span className={'confirmation-icon'+(confirmation.kind==='duplicate'?' duplicate':'')} >{confirmation.kind==='delete'?<Trash2 size={23}/>:<Info size={23}/>}</span>
     <h3 id="confirm-title">{confirmation.kind==='discard'?'Discard unsaved changes?':confirmation.kind==='delete'?'Delete this event?':'Similar event found'}</h3>
     <p id="confirm-description">{confirmation.kind==='discard'?'Your changes will not be saved if you leave.':confirmation.kind==='delete'?'This event and its reminders will be removed. This cannot be undone.':'A similar event already exists. Do you still want to save this one?'}</p>
     <div className="confirmation-actions"><button type="button" className="confirm-cancel" ref={confirmCancel} onClick={cancelConfirmation}>{confirmation.kind==='discard'?'Keep editing':'Cancel'}</button><button type="button" className={'confirm-action'+(confirmation.kind==='duplicate'?' positive':'')} onClick={()=>{const action=confirmation;setConfirmation(null);if(action.kind==='discard')onClose();else if(action.kind==='delete')void persist(onDelete);else if(action.kind==='duplicate')void persist(()=>onSave(action.event))}}>{confirmation.kind==='discard'?'Discard':confirmation.kind==='delete'?'Delete':'Save anyway'}</button></div>
    </section>
   </div>}
  </section>
 </div>
}


