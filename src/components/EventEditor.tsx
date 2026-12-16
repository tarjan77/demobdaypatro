import {useEffect,useRef,useState} from 'react';
import {Bell,Camera,Cake,Check,ChevronDown,Clock,Heart,NotebookPen,Star,Trash2,X,CalendarDays} from 'lucide-react';
import {type Calendar,type EventRecord,type EventType,format,months,nextOccurrence,other,parts,today,validDate} from '../lib/calendar';

const types=[{name:'Birthday' as const,Icon:Cake},{name:'Anniversary' as const,Icon:Heart},{name:'Other' as const,Icon:Star}];
const reminders=[{value:'1 month before',label:'1 month'},{value:'2 weeks before',label:'2 weeks'},{value:'1 week before',label:'1 week'},{value:'3 days before',label:'3 days'},{value:'1 day before',label:'1 day'},{value:'On the day',label:'On the day'}];
const zones=[['local','Device local time'],['Asia/Kathmandu','Nepal time'],['America/New_York','New York'],['America/Chicago','Chicago'],['America/Los_Angeles','Los Angeles'],['Europe/London','London'],['Australia/Perth','Perth'],['Australia/Sydney','Sydney'],['Asia/Kolkata','India'],['UTC','UTC']];
const zoneLabel=(z:string)=>zones.find(([value])=>value===z)?.[1]??z;
function timeLabel(time:string){const [h,m]=time.split(':').map(Number);return Number.isFinite(h)&&Number.isFinite(m)?`${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`:time}
export function eventName(e:EventRecord){const name=e.name.trim();return e.type==='Birthday'&&!/\bbirthday\b/i.test(name)?`${name}’s birthday`:name}

function referenceDate(e:EventRecord,now:Date){
 if(e.year)return validDate(Number(e.year),e.month,e.day,e.calendar);
 return nextOccurrence({...e,repeat:true},now);
}
function previewDate(e:EventRecord,now:Date){
 try{const date=e.year?referenceDate(e,now):e.repeat?referenceDate(e,now):null;if(!date)return null;return format(date,other(e.calendar))}catch{return null}
}
function birthAge(e:EventRecord,now:Date){if(e.type!=='Birthday'||!e.year)return null;const birth=referenceDate(e,now);if(!birth||birth>now)return null;const p=parts(now,e.calendar);return p.y-Number(e.year)-(p.m<e.month||p.m===e.month&&p.d<e.day?1:0)}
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

type Props={initial:EventRecord;editing:boolean;onSave:(e:EventRecord)=>void;onClose:()=>void;onDelete:()=>void};
export default function EventEditor({initial,editing,onSave,onClose,onDelete}:Props){
 const [draft,setDraft]=useState<EventRecord>(()=>({...initial,reminders:[...initial.reminders]}));
 const [advanced,setAdvanced]=useState(false),[notesOpen,setNotesOpen]=useState(!!initial.notes),[error,setError]=useState(''),[photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState('');
 const overlay=useRef<HTMLDivElement>(null),dialog=useRef<HTMLElement>(null),photoInput=useRef<HTMLInputElement>(null),swipeStart=useRef<number|null>(null);
 const now=today(),converted=previewDate(draft,now),age=birthAge(draft,now);
 const dirty=JSON.stringify(draft)!==JSON.stringify(initial);
 const dismiss=()=>{if((!dirty&&!photoBusy)||window.confirm('Discard unsaved changes?'))onClose()};
 const dismissRef=useRef(dismiss);dismissRef.current=dismiss;
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.focus();
 const keydown=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();dismissRef.current();return}if(e.key!=='Tab')return;
 const items=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')??[]).filter(el=>el.getClientRects().length>0&&el.tabIndex>=0);const first=items[0],last=items[items.length-1];if(!first)return;if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}};
 const viewport=window.visualViewport;const adjust=()=>{if(!overlay.current)return;if(window.matchMedia('(max-width:699px)').matches&&viewport){overlay.current.style.height=viewport.height+'px';overlay.current.style.top=viewport.offsetTop+'px';overlay.current.style.bottom='auto'}else{overlay.current.style.height='';overlay.current.style.top='';overlay.current.style.bottom=''}};adjust();viewport?.addEventListener('resize',adjust);viewport?.addEventListener('scroll',adjust);window.addEventListener('resize',adjust);document.addEventListener('keydown',keydown);return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',keydown);viewport?.removeEventListener('resize',adjust);viewport?.removeEventListener('scroll',adjust);window.removeEventListener('resize',adjust);previous?.focus()}},[]);
 function patch(update:Partial<EventRecord>){setDraft(d=>({...d,...update}));setError('')}
 function chooseType(type:EventType){if(type!==draft.type)patch({type,repeat:type!=='Other'})}
 function changeCalendar(calendar:Calendar){
  if(calendar===draft.calendar)return;
  try{const date=referenceDate(draft,now);if(date){const p=parts(date,calendar);patch({calendar,day:p.d,month:p.m,year:draft.year?String(p.y):''});return}}catch{}
  patch({calendar});setError('Review the date fields after switching calendars.');
 }
 function submit(e:React.FormEvent){e.preventDefault();
  const name=draft.name.trim();if(!name){setError('Enter a name for this event.');return}
  if(draft.year&&(!Number.isInteger(Number(draft.year))||Number(draft.year)<1||Number(draft.year)>9999)){setError('Enter a valid year.');return}
  if(!draft.repeat&&!draft.year){setError('Enter the year for a one-time event.');return}
  const valid=draft.year?validDate(Number(draft.year),draft.month,draft.day,draft.calendar):referenceDate(draft,now);
  if(!valid){setError('Enter a valid date in the selected calendar.');return}
  onSave({...draft,name});
 }
 async function pickPhoto(file:File|undefined){if(!file)return;setPhotoBusy(true);setPhotoError('');try{patch({photo:await avatarPhoto(file)})}catch(e){setPhotoError(e instanceof Error?e.message:'Could not load photo.')}finally{setPhotoBusy(false)}}
 return <div className="overlay event-editor-overlay" ref={overlay} onClick={dismiss}>
  <section className="event-editor card" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="event-editor-title" onClick={e=>e.stopPropagation()}>
   <header className="editor-header">
    <div className="editor-handle" aria-hidden="true" onTouchStart={e=>{swipeStart.current=e.touches[0].clientY}} onTouchEnd={e=>{const start=swipeStart.current;swipeStart.current=null;if(start!==null&&e.changedTouches[0].clientY-start>70)dismiss()}}><span/></div>
    <div className="editor-title"><h2 id="event-editor-title">{editing?'Edit event':'Add event'}</h2><button type="button" className="icon-button" aria-label="Close event editor" onClick={dismiss}><X/></button></div>
   </header>
   <form className="editor-form" onSubmit={submit} noValidate>
    <div className="editor-body">
     <fieldset className="editor-group"><legend>Event type</legend><div className="event-types">{types.map(({name,Icon})=><button type="button" key={name} className={draft.type===name?'selected':''} aria-pressed={draft.type===name} onClick={()=>chooseType(name)}><Icon size={21}/><span>{name}</span></button>)}</div></fieldset>
     <div className="editor-identity">
      <div className="editor-photo"><button type="button" className="editor-photo-button" aria-label={draft.photo?'Change photo':'Add optional photo'} disabled={photoBusy} onClick={()=>photoInput.current?.click()}>{draft.photo?<img src={draft.photo} alt=""/>:<Camera size={23}/>}</button><span>{photoBusy?'Loading…':'Photo'}</span><input type="file" hidden ref={photoInput} accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void pickPhoto(file)}}/>{draft.photo&&<button type="button" className="editor-photo-remove" onClick={()=>patch({photo:undefined})}>Remove</button>}</div>
      <label>{draft.type==='Birthday'?'Person’s name':'Event name'}<input value={draft.name} onChange={e=>patch({name:e.target.value})} placeholder={draft.type==='Birthday'?'e.g. Mom':draft.type==='Anniversary'?'e.g. Our wedding':'e.g. Graduation'} autoComplete="off" required/></label>
     </div>
     {photoError&&<p className="error" role="alert">{photoError}</p>}
     <div className="editor-section">
      <div className="editor-section-heading"><h3>{draft.type==='Birthday'?'Date of birth':'Event date'}</h3><div className="segment editor-calendar" aria-label="Original calendar">{(['AD','BS'] as Calendar[]).map(c=><button type="button" key={c} aria-pressed={draft.calendar===c} className={draft.calendar===c?'chosen':''} onClick={()=>changeCalendar(c)}>{c}</button>)}</div></div>
      <div className="editor-date-fields"><label>Day<input type="number" inputMode="numeric" min="1" max="32" value={draft.day||''} onChange={e=>patch({day:Number(e.target.value)})} required/></label><label>Month<select value={draft.month} onChange={e=>patch({month:Number(e.target.value)})}>{months[draft.calendar].map((m,i)=><option key={m} value={i}>{m}</option>)}</select></label><label>Year<input type="number" inputMode="numeric" min="1" max="9999" placeholder={draft.repeat?'Optional':'Required'} required={!draft.repeat} value={draft.year} onChange={e=>patch({year:e.target.value})}/></label></div>
      <div className="editor-conversion"><CalendarDays size={19}/><div><small>{draft.year?'Corresponding date in '+other(draft.calendar):draft.repeat?'Next occurrence in '+other(draft.calendar):'Corresponding date'}</small><strong>{converted??(draft.repeat||draft.year?'Conversion unavailable for this date':'Enter a year to convert')}</strong>{age!==null&&<small>Age today: {age} {age===1?'year':'years'}</small>}</div></div>
      <label className="editor-repeat"><span>Repeat every year in {draft.calendar}</span><input type="checkbox" className="editor-switch" checked={draft.repeat} onChange={e=>patch({repeat:e.target.checked})}/></label>
     </div>
     <div className="editor-section">
      <div className="editor-section-heading"><h3><Bell size={18}/> Remind me</h3><small>{draft.reminders.length} selected</small></div>
      <div className="reminder-chips">{reminders.map(({value,label})=>{const active=draft.reminders.includes(value);return <button type="button" key={value} className={active?'selected':''} aria-pressed={active} aria-label={value} onClick={()=>patch({reminders:active?draft.reminders.filter(r=>r!==value):[...draft.reminders,value]})}>{active&&<Check size={13}/>}<span>{label}</span></button>})}</div>
      <button type="button" className="editor-expand" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}><Clock size={19}/><span><strong>Reminder settings</strong><small>{timeLabel(draft.time)} · {zoneLabel(draft.zone)}</small></span><ChevronDown size={17} className={advanced?'open':''}/></button>
      {advanced&&<div className="editor-advanced"><label>Notification time<input type="time" value={draft.time} onChange={e=>patch({time:e.target.value})}/></label><label>Reminder time zone<select value={draft.zone} onChange={e=>patch({zone:e.target.value})}>{zones.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></div>}
     </div>
     <div className="editor-section"><button type="button" className="editor-expand" aria-expanded={notesOpen} onClick={()=>setNotesOpen(!notesOpen)}><NotebookPen size={19}/><span><strong>Notes (optional)</strong>{!notesOpen&&draft.notes&&<small>{draft.notes}</small>}</span><ChevronDown size={17} className={notesOpen?'open':''}/></button>{notesOpen&&<textarea rows={3} placeholder="Add a personal note…" value={draft.notes} onChange={e=>patch({notes:e.target.value})}/>}</div>
     {editing&&<button type="button" className="delete" onClick={()=>{if(window.confirm('Delete this event?'))onDelete()}}><Trash2 size={16}/> Delete event</button>}
    </div>
    <footer className="editor-footer">{error&&<p role="alert" className="error">{error}</p>}<button type="submit" className="primary-button" disabled={photoBusy}>{editing?'Save changes':'Save event'}</button></footer>
   </form>
  </section>
 </div>
}
