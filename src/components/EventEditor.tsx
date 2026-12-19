import {useEffect,useMemo,useRef,useState} from 'react';
import {Bell,Camera,Cake,Check,ChevronDown,Clock,Heart,NotebookPen,Star,Trash2,X,CalendarDays,Info} from 'lucide-react';
import {type Calendar,type EventRecord,type EventType,format,months,nextOccurrence,other,parts,today,validDate,daysInMonth,maxRecurringDay,key,safeFormat} from '../lib/calendar';

const types=[{name:'Birthday' as const,Icon:Cake},{name:'Anniversary' as const,Icon:Heart},{name:'Other' as const,Icon:Star}];
import {REMINDER_OPTIONS,ZONES,celebrationZone,defaultCelebrationZone,zoneLabel,timeLabel,nextCelebration,reminderJobs,resolveZone,reminderClock,reminderDate,dateRelation} from '../lib/reminders';
export {REMINDER_OPTIONS} from '../lib/reminders';
export function eventName(e:EventRecord){const name=e.name.trim();return e.type==='Birthday'&&!/\bbirthday\b/i.test(name)?`${name}’s birthday`:name}

function referenceDate(e:EventRecord,now:Date){
 if(e.year)return validDate(Number(e.year),e.month,e.day,e.calendar);
 return nextOccurrence({...e,repeat:true},now);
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

type Props={initial:EventRecord;editing:boolean;events:EventRecord[];onSave:(e:EventRecord)=>void;onClose:()=>void;onDelete:()=>void};
export default function EventEditor({initial,editing,events,onSave,onClose,onDelete}:Props){
 const [draft,setDraft]=useState<EventRecord>(()=>({...initial,reminders:[...initial.reminders]}));
 const [advanced,setAdvanced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(min-width: 760px)').matches),[notesOpen,setNotesOpen]=useState(!!initial.notes),[error,setError]=useState(''),[photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState('');
 const overlay=useRef<HTMLDivElement>(null),dialog=useRef<HTMLElement>(null),photoInput=useRef<HTMLInputElement>(null),swipeStart=useRef<number|null>(null);
 const [locationOpen,setLocationOpen]=useState(false),[scheduleOpen,setScheduleOpen]=useState(false);
 const [help,setHelp]=useState(false),[helpBelow,setHelpBelow]=useState(false),[fieldError,setFieldError]=useState('');
 const helpArea=useRef<HTMLDivElement>(null),editorBody=useRef<HTMLDivElement>(null);
 const now=today(),nowKey=key(now);
 const maxDay=useMemo(()=>draft.year?daysInMonth(Number(draft.year),draft.month,draft.calendar):maxRecurringDay(draft.month,draft.calendar,now),[draft.year,draft.month,draft.calendar,nowKey]);
 const dateValid=!!maxDay&&Number.isInteger(draft.day)&&draft.day>=1&&draft.day<=maxDay&&(!draft.year||!!validDate(Number(draft.year),draft.month,draft.day,draft.calendar));
 const original=draft.year&&dateValid?referenceDate(draft,now):null;
 const next=dateValid&&draft.repeat?nextCelebration(draft):null;
 const convertedDate=draft.repeat?next:original,converted=convertedDate?safeFormat(convertedDate,other(draft.calendar)):null,age=milestone(draft,next);
 const scheduleDate=dateValid?nextCelebration(draft):null;
 const schedule=scheduleDate?reminderJobs(draft,scheduleDate):[];
 const hasOnDay=draft.reminders.includes('On the day'),hasAdvance=draft.reminders.some(r=>r!=='On the day');
 const displayTime=hasOnDay?(draft.onDayMode==='midnight'?'00:00':draft.onDayTime??draft.time):draft.time;
 const selectedZone=hasOnDay&&draft.onDayMode==='midnight'?'celebration':draft.zone;
 const celebration=celebrationZone(draft),eventZoneLabel=celebration==='local'?'My local time':zoneLabel(celebration);
 const primaryJob=schedule.find(j=>j.label==='On the day')??schedule.find(j=>!j.followUp&&+j.instant>=Date.now())??schedule.find(j=>!j.followUp);
 const equivalentZone=primaryJob&&(resolveZone(primaryJob.zone)===resolveZone('local')?celebration:'local');
 const showEquivalent=!!primaryJob&&!!equivalentZone&&resolveZone(primaryJob.zone)!==resolveZone(equivalentZone);
 const chosenZoneLabel=selectedZone==='celebration'?eventZoneLabel:selectedZone==='local'?'My local time':zoneLabel(selectedZone);
 const reminderSummary=primaryJob?`${reminderClock(primaryJob.instant,primaryJob.zone)} ${zoneLabel(primaryJob.zone).replace('Device local time','local time')}${showEquivalent&&equivalentZone?` · ${reminderClock(primaryJob.instant,equivalentZone)} ${equivalentZone==='local'?'local':zoneLabel(equivalentZone)} (${dateRelation(primaryJob.instant,primaryJob.zone,equivalentZone).toLowerCase()})`:''}`:`${timeLabel(displayTime)} · ${chosenZoneLabel}`;

 const onDayJob=schedule.find(j=>j.label==='On the day'),advanceJobs=schedule.filter(j=>j.label!=='On the day'&&!j.followUp),advanceJob=advanceJobs.find(j=>+j.instant>=Date.now())??advanceJobs[advanceJobs.length-1];
 function inlineTime(job:typeof primaryJob,advance=false){if(!job)return null;const target=resolveZone(job.zone)===resolveZone('local')?celebration:'local';if(resolveZone(job.zone)===resolveZone(target))return null;return <small className="inline-reminder-time">{advance&&advanceJobs.length>1?job.label+' · ':''}{reminderDate(job.instant,target)} · {reminderClock(job.instant,target)} {target==='local'?'local':zoneLabel(target)} ({dateRelation(job.instant,job.zone,target).toLowerCase()})</small>}
 const canMiss=draft.repeat&&(draft.calendar==='AD'?draft.month===1&&draft.day===29:draft.day>=30);
 const yearHint=!draft.repeat?'A year is required for a one-time event.':draft.type==='Birthday'?'Add the birth year to see their age on upcoming birthdays.':draft.type==='Anniversary'?'Add the original year to see how many years you’re celebrating.':'The year is optional for events that repeat annually.';
 const eventLabel=draft.type==='Birthday'?'birthday':draft.type==='Anniversary'?'anniversary':'event';
 const repeatHelp=draft.repeat?`This ${eventLabel} repeats on the same day and month in ${draft.calendar} each year. Its date in ${other(draft.calendar)} may change. ${yearHint} Turn off repeat to save it for a specific year only.`:`This ${eventLabel} occurs only on the date and year you enter, in ${draft.calendar}. Turn on repeat to celebrate it every year.`;
 useEffect(()=>{if(!help)return;const outside=(e:PointerEvent)=>{if(dialog.current?.contains(e.target as Node)&&!helpArea.current?.contains(e.target as Node))setHelp(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[help]);
 function toggleHelp(){const rect=helpArea.current?.getBoundingClientRect(),body=editorBody.current?.getBoundingClientRect();setHelpBelow(!!rect&&!!body&&rect.top-body.top<175&&body.bottom-rect.bottom>rect.top-body.top);setHelp(v=>!v)}

 const dirty=JSON.stringify(draft)!==JSON.stringify(initial);
 const dismiss=()=>{if(help){setHelp(false);return}if((!dirty&&!photoBusy)||window.confirm('Discard unsaved changes?'))onClose()};
 const dismissRef=useRef(dismiss);dismissRef.current=dismiss;
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.focus();
 const keydown=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();dismissRef.current();return}if(e.key!=='Tab')return;
 const items=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')??[]).filter(el=>el.getClientRects().length>0&&el.tabIndex>=0);const first=items[0],last=items[items.length-1];if(!first)return;if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}};
 const viewport=window.visualViewport;const adjust=()=>{if(!overlay.current)return;if(window.matchMedia('(max-width:699px)').matches&&viewport){overlay.current.style.height=viewport.height+'px';overlay.current.style.top=viewport.offsetTop+'px';overlay.current.style.bottom='auto'}else{overlay.current.style.height='';overlay.current.style.top='';overlay.current.style.bottom=''}};adjust();viewport?.addEventListener('resize',adjust);viewport?.addEventListener('scroll',adjust);window.addEventListener('resize',adjust);document.addEventListener('keydown',keydown);return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',keydown);viewport?.removeEventListener('resize',adjust);viewport?.removeEventListener('scroll',adjust);window.removeEventListener('resize',adjust);previous?.focus()}},[]);
 function patch(update:Partial<EventRecord>){setDraft(d=>({...d,...update}));setError('');setFieldError('')}
 function changeOnDayTime(time:string){if(!time)return;patch({onDayTime:time,onDayMode:'time',zone:selectedZone})}
 function changeAdvanceTime(time:string){if(!time)return;patch({time,onDayTime:draft.onDayTime??(draft.onDayMode==='midnight'?'00:00':draft.time)})}
 function chooseReminderZone(zone:string){if(zone===selectedZone)return;patch({zone,onDayMode:'time',onDayTime:draft.onDayMode==='midnight'?'00:00':draft.onDayTime})}
 function chooseType(type:EventType){if(type!==draft.type){setHelp(false);patch({type,repeat:type!=='Other'})}}
 function changeCalendar(calendar:Calendar){
  if(calendar===draft.calendar)return;
  try{const date=dateValid?referenceDate(draft,now):null;if(date){const p=parts(date,calendar);patch({calendar,day:p.d,month:p.m,year:draft.year?String(p.y):''});return}}catch{}
  patch({calendar});setError('Review the date fields after switching calendars.');
 }
 function invalid(field:string,message:string){setFieldError(field);setError(message);const control=dialog.current?.querySelector<HTMLElement>(`[name="${field}"]`);if(field==='time'||field==='onDayTime'||field==='followUpTime')setAdvanced(true);requestAnimationFrame(()=>{const el=control??dialog.current?.querySelector<HTMLElement>(`[name="${field}"]`);el?.focus({preventScroll:true});el?.scrollIntoView({block:'nearest',behavior:'smooth'})})}
 function submit(e:React.FormEvent){e.preventDefault();
  const name=draft.name.trim();if(!name){invalid('name','Enter a name for this event.');return}
  if(draft.year&&(!Number.isInteger(Number(draft.year))||Number(draft.year)<1||Number(draft.year)>9999||!maxDay)){invalid('year','Enter a valid year in the selected calendar.');return}
  if(!draft.repeat&&!draft.year){invalid('year','Enter the year for a one-time event.');return}
  if(!dateValid){invalid('day',maxDay?`Enter a day between 1 and ${maxDay}.`:'Enter a valid date in the selected calendar.');return}
  if(hasAdvance&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)){invalid('time','Choose a valid reminder time.');return}
  if(hasOnDay&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(displayTime)){invalid('onDayTime','Choose a valid reminder time.');return}
  if(draft.reminders.length&&draft.followUp&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.followUpTime||'')){invalid('followUpTime','Choose a valid follow-up time.');return}
  const event={...draft,name};if(events.some(other=>similarEvent(event,other,now))&&!window.confirm('A similar event already exists. Save this event anyway?'))return;
  onSave(event);
 }
 async function pickPhoto(file:File|undefined){if(!file)return;setPhotoBusy(true);setPhotoError('');try{patch({photo:await avatarPhoto(file)})}catch(e){setPhotoError(e instanceof Error?e.message:'Could not load photo.')}finally{setPhotoBusy(false)}}
 return <div className="overlay event-editor-overlay" ref={overlay} onClick={dismiss}>
  <section className="event-editor card" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="event-editor-title" onClick={e=>e.stopPropagation()}>
   <header className="editor-header">
    <div className="editor-handle" aria-hidden="true" onTouchStart={e=>{swipeStart.current=e.touches[0].clientY}} onTouchEnd={e=>{const start=swipeStart.current;swipeStart.current=null;if(start!==null&&e.changedTouches[0].clientY-start>70)dismiss()}}><span/></div>
    <div className="editor-title"><h2 id="event-editor-title">{editing?'Edit event':'Add event'}</h2><button type="button" className="icon-button" aria-label="Close event editor" onClick={dismiss}><X/></button></div>
   </header>
   <form className="editor-form" onSubmit={submit} noValidate>
    <div className="editor-body" ref={editorBody}>
     <div className="editor-details">
     <fieldset className="editor-group"><legend>Event type</legend><div className="event-types">{types.map(({name,Icon})=><button type="button" key={name} className={draft.type===name?'selected':''} aria-pressed={draft.type===name} onClick={()=>chooseType(name)}><Icon size={21}/><span>{name}</span></button>)}</div></fieldset>
     <div className="editor-identity">
      <div className="editor-photo"><button type="button" className="editor-photo-button" aria-label={draft.photo?'Change photo':'Add optional photo'} disabled={photoBusy} onClick={()=>photoInput.current?.click()}>{draft.photo?<img src={draft.photo} alt=""/>:<Camera size={23}/>}</button>{(photoBusy||!draft.photo)&&<span>{photoBusy?'Loading…':'Photo'}</span>}<input type="file" hidden ref={photoInput} accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void pickPhoto(file)}}/>{draft.photo&&<button type="button" className="editor-photo-remove" onClick={()=>patch({photo:undefined})}>Remove</button>}</div>
      <label>{draft.type==='Birthday'?'Person’s name':'Event name'}<input name="name" aria-invalid={fieldError==='name'} value={draft.name} onChange={e=>patch({name:e.target.value})} placeholder={draft.type==='Birthday'?'e.g. Mom':draft.type==='Anniversary'?'e.g. Our wedding':'e.g. Graduation'} autoComplete="off" required/>{fieldError==='name'&&<small className="editor-field-error">{error}</small>}</label>
     </div>
     {photoError&&<p className="error" role="alert">{photoError}</p>}
     <div className="editor-section">
      <div className="editor-section-heading"><h3>{draft.type==='Birthday'?'Date of birth':'Event date'}</h3><div className="segment editor-calendar" aria-label="Original calendar">{(['AD','BS'] as Calendar[]).map(c=><button type="button" key={c} aria-pressed={draft.calendar===c} className={draft.calendar===c?'chosen':''} onClick={()=>changeCalendar(c)}>{c}</button>)}</div></div>
      <div className="editor-date-fields"><label>Day<input name="day" aria-invalid={fieldError==='day'} type="number" inputMode="numeric" min="1" max={maxDay||32} value={draft.day||''} onChange={e=>patch({day:Number(e.target.value)})} required/></label><label>Month<select value={draft.month} onChange={e=>patch({month:Number(e.target.value)})}>{months[draft.calendar].map((m,i)=><option key={m} value={i}>{m}</option>)}</select></label><label>Year<input name="year" aria-invalid={fieldError==='year'} type="number" inputMode="numeric" min="1" max="9999" placeholder={draft.repeat?'Optional':'Required'} required={!draft.repeat} value={draft.year} onChange={e=>patch({year:e.target.value})}/></label></div>
      {(fieldError==='day'||fieldError==='year')&&<p className="editor-field-error" role="alert">{error}</p>}<p className="editor-year-hint">{yearHint}</p>
      <div className="editor-conversion"><CalendarDays size={19}/><div><small>{draft.repeat?'Next occurrence in '+other(draft.calendar):'Corresponding date in '+other(draft.calendar)}</small><strong>{converted??(!draft.repeat&&!draft.year?'Enter a year to convert':!dateValid?'Enter a valid date':draft.repeat?'No upcoming occurrence':'Conversion unavailable')}</strong>{age&&<small>{age}</small>}{draft.repeat&&original&&<small>Original date in {other(draft.calendar)}: {safeFormat(original,other(draft.calendar))}</small>}</div></div>
      <div className="editor-repeat"><div className="editor-repeat-help" ref={helpArea}><label htmlFor="editor-repeat">Repeat every year in {draft.calendar}</label><button className="editor-info-button" type="button" aria-label="About repeating this event" aria-expanded={help} aria-controls={help?'repeat-help':undefined} onClick={toggleHelp}><Info size={17}/></button>{help&&<div id="repeat-help" role="note" className={'editor-info-popover'+(helpBelow?' below':'')}>{repeatHelp}</div>}</div><input id="editor-repeat" type="checkbox" className="editor-switch" checked={draft.repeat} onChange={e=>patch({repeat:e.target.checked})}/></div>
      {canMiss&&<label className="editor-missing">If this date does not exist in a year<select value={draft.missingDate??'skip'} onChange={e=>patch({missingDate:e.target.value as EventRecord['missingDate']})}><option value="last-day">Use the last day of the month</option><option value="skip">Skip that year</option></select></label>}
     </div>
     </div>
     <div className="editor-section editor-reminders">
      <div className="editor-section-heading"><h3><Bell size={18}/> Remind me</h3><small>{draft.reminders.length?draft.reminders.length+' selected':'None selected'}</small></div>
      <div className="reminder-chips">{REMINDER_OPTIONS.map(value=>{const active=draft.reminders.includes(value);return <button type="button" key={value} className={active?'selected':''} aria-pressed={active} aria-label={value} onClick={()=>patch({reminders:active?draft.reminders.filter(r=>r!==value):[...draft.reminders,value]})}>{active&&<Check size={13}/>}<span>{value}</span></button>})}</div>
      <button type="button" className="editor-expand" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}><Clock size={19}/><span><strong>{draft.reminders.length?'Reminder settings':'Celebration time zone'}</strong><small className="reminder-summary">{draft.reminders.length?reminderSummary:eventZoneLabel}</small></span><ChevronDown size={17} className={advanced?'open':''}/></button>
      {advanced&&<div className="editor-advanced reminder-advanced">
       <div className="celebration-location"><span>Celebrated in</span><button type="button" className="celebration-change" aria-expanded={locationOpen} onClick={()=>setLocationOpen(!locationOpen)}>{celebration==='local'?'My time zone':eventZoneLabel} <ChevronDown size={14} className={locationOpen?'open':''}/></button></div>
       {locationOpen&&<label className="celebration-location-picker">Celebration time zone<select value={draft.celebrationZone??'auto'} onChange={e=>{patch({celebrationZone:e.target.value==='auto'?undefined:e.target.value});setLocationOpen(false)}}><option value="auto">Automatic · {zoneLabel(defaultCelebrationZone(draft.calendar))}</option>{ZONES.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}
       {draft.reminders.length>0&&<>
        {(celebration!=='local'||selectedZone!=='celebration'&&selectedZone!=='local')&&<><label>Remind me according to</label>
        <div className="reminder-zone-toggle" role="group" aria-label="Reminder time zone">
          <button type="button" className={selectedZone==='celebration'?'selected':''} aria-pressed={selectedZone==='celebration'} onClick={()=>chooseReminderZone('celebration')}>{celebration==='local'?'Celebration time':eventZoneLabel}</button>
          <button type="button" className={selectedZone==='local'?'selected':''} aria-pressed={selectedZone==='local'} onClick={()=>chooseReminderZone('local')}>My local time</button>
          {selectedZone!=='celebration'&&selectedZone!=='local'&&<button type="button" className="selected" aria-pressed="true" onClick={()=>chooseReminderZone(selectedZone)}>{zoneLabel(selectedZone)}</button>}
        </div></>}
        <div className="reminder-time-fields">
         {hasOnDay&&<label>On the day<input name="onDayTime" aria-invalid={fieldError==='onDayTime'} type="time" value={displayTime} onChange={e=>changeOnDayTime(e.target.value)}/>{inlineTime(onDayJob)}{fieldError==='onDayTime'&&<small className="editor-field-error">{error}</small>}</label>}
         {hasAdvance&&<label>Before the event<input name="time" aria-invalid={fieldError==='time'} type="time" value={draft.time} onChange={e=>changeAdvanceTime(e.target.value)}/>{inlineTime(advanceJob,true)}{fieldError==='time'&&<small className="editor-field-error">{error}</small>}</label>}
        </div>
        <label className="editor-followup"><span>Follow-up reminder</span><input type="checkbox" className="editor-switch" checked={!!draft.followUp} onChange={e=>patch({followUp:e.target.checked,followUpTime:draft.followUpTime||'09:00'})}/></label>
        {draft.followUp&&<label>Follow-up in my local time<input name="followUpTime" type="time" value={draft.followUpTime||'09:00'} onChange={e=>patch({followUpTime:e.target.value})}/><small>An additional reminder after the celebration begins.</small>{fieldError==='followUpTime'&&<small className="editor-field-error">{error}</small>}</label>}
        {schedule.length>0&&<><button type="button" className="editor-expand reminder-schedule-toggle" aria-expanded={scheduleOpen} onClick={()=>setScheduleOpen(!scheduleOpen)}><CalendarDays size={17}/><span><strong>{scheduleOpen?'Hide':'View'} notification schedule</strong></span><ChevronDown size={15} className={scheduleOpen?'open':''}/></button>
        {scheduleOpen&&<div className="reminder-preview">{schedule.map(job=><div className="schedule-preview-row" key={job.id}><strong>{job.label}{+job.instant<Date.now()?' · Passed':''}</strong><span>{reminderDate(job.instant,'local')} · {reminderClock(job.instant,'local')} local</span>{resolveZone(job.zone)!==resolveZone('local')&&<small>{zoneLabel(job.zone)}: {reminderDate(job.instant,job.zone)} · {reminderClock(job.instant,job.zone)}</small>}</div>)}</div>}</>}
       </>}
      </div>}

     </div>
     <div className="editor-notes"><div className="editor-section"><button type="button" className="editor-expand" aria-expanded={notesOpen} onClick={()=>setNotesOpen(!notesOpen)}><NotebookPen size={19}/><span><strong>Notes (optional)</strong>{!notesOpen&&draft.notes&&<small>{draft.notes}</small>}</span><ChevronDown size={17} className={notesOpen?'open':''}/></button>{notesOpen&&<textarea rows={3} placeholder="Add a personal note…" value={draft.notes} onChange={e=>patch({notes:e.target.value})}/>}</div>
     {editing&&<button type="button" className="delete" onClick={()=>{if(window.confirm('Delete this event?'))onDelete()}}><Trash2 size={16}/> Delete event</button>}
     </div>
    </div>
    <footer className="editor-footer">{error&&<p role="alert" className="error">{error}</p>}<button type="submit" className="primary-button" disabled={photoBusy}>{editing?'Save changes':'Save event'}</button></footer>
   </form>
  </section>
 </div>
}


