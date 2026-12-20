import {ANALYTICS_NAVIGATION} from '../lib/analytics';
import AccountDialog,{authMessage} from './AccountDialog';
import {readAppTab,initializeAppNavigation,navigateAppTab,showFloatingAdd,type AppTab} from '../lib/appNavigation';
import {auth} from '../lib/firebase';
import {useDeletionStatus} from '../lib/useDeletionStatus';
import DeletionGate from './DeletionGate';
import {finishGoogleRedirect} from '../lib/googleAuth';
import {onAuthStateChanged,signOut,type User} from 'firebase/auth';
import {useCloudEvents,storeEvent,removeEvent,importCloudEvents,transferGuestCloudEvent} from '../lib/cloudEvents';
import {claimGuestEvents,visibleGuestEvents,persistGuestEvents,transferGuestEvents} from '../lib/guestTransfer';
import ProfileMenu from './ProfileMenu';
import {useAccountPreferences,cleanAccountPreferences} from '../lib/accountPreferences';
import {isSampleEvent,editableSample,SAMPLE_NOTE} from '../lib/sampleEvents';
import CelebrationIcon from './CelebrationIcon';
import AppSelect from './AppSelect';
import YearCalendar from './YearCalendar';
import {EventsPage,RemindersPage,SettingsPage,type Theme} from './ManagementPages';
import {cleanDefaultTimes,defaultTimePreferences,DEFAULT_TIMES,eventCountdown,homepageEventPreview,homepagePreviewLimit} from '../lib/eventPages';
import {useState,useEffect,useRef,useMemo} from 'react';
import {CalendarHeart,CalendarDays,Cake,Heart,Star,Sun,Moon,Settings,Bell,Plus,ChevronLeft,ChevronRight,ChevronDown,X,Pencil,Search,UserCircle,Check} from 'lucide-react';
import {type Calendar,type EventRecord,months,other,parts,fromParts,validDate,format,compactSecondaryDate,monthStart,gridDates,key,today,addDays,matches,nextOccurrence,daysBetween,safeFormat,daysInMonth,monthRangeTitle,calendarBrowseYears} from '../lib/calendar';
import EventEditor,{eventName} from './EventEditor';
import {ON_DAY,ADDITIONAL_ON_DAY,ADDITIONAL_REMINDER_OPTIONS,reminderDeliveryKey,elapsedNewReminderKeys,migrateReminders,reminderLabel,reminderMessage,nextCelebration,isCelebrationToday,reminderJobs,relevantOccurrences,formatInstant,zoneLabel,celebrationZone,type ReminderJob} from '../lib/reminders';
const tabs=[{name:'Calendar',Icon:CalendarDays},{name:'Events',Icon:CalendarHeart},{name:'Reminders',Icon:Bell},{name:'Settings',Icon:Settings}] as const;
const filters=['All','Birthdays','Anniversaries','Other'];
function load<T,>(k:string,fallback:T):T{try{const s=localStorage.getItem(k);return s?JSON.parse(s):fallback}catch{return fallback}}
const DEFAULT_REMINDERS=['1 day before','On the day'];
function loadDefaultReminders():string[]{
 const stored=load<string[]|null>('bp-default-reminders-v2',null);
 if(Array.isArray(stored))return stored;
 const legacy=load<string[]|null>('bp-default-reminders',null);
 if(Array.isArray(legacy)&&!(legacy.length===2&&legacy.includes('1 week before')&&legacy.includes('On the day')))return legacy;
 return [...DEFAULT_REMINDERS];
}
function sample():EventRecord[]{return [0,3,5].map((n,i)=>{const c:Calendar=i===2?'AD':'BS',p=parts(addDays(today(),n),c);return {id:'sample'+i,name:['Mom’s birthday','Wedding anniversary','Alex’s birthday'][i],type:i===1?'Anniversary':'Birthday',calendar:c,month:p.m,day:p.d,year:'',repeat:true,reminders:[...DEFAULT_REMINDERS],reminderPreferences:{},notes:SAMPLE_NOTE}})}
export default function BirthdayPatro(){
 const [user,setUser]=useState<User|null>(null),[loaded,setLoaded]=useState(false),[verified,setVerified]=useState(false),[accountOpen,setAccountOpen]=useState(false),[accountError,setAccountError]=useState(''),[accountMethodsOpen,setAccountMethodsOpen]=useState(false),[tab,setActiveTab]=useState<AppTab>(()=>typeof location==='undefined'?'Calendar':readAppTab(location.search)),[authToast,setAuthToast]=useState(()=>typeof location!=='undefined'&&new URLSearchParams(location.search).get('deletionCanceled')==='1'?'Account deletion canceled. Your account is safe.':'');
 const deletion=useDeletionStatus(user);
 const previousUser=useRef<string|null|undefined>(undefined);
 useEffect(()=>{
  try{setActiveTab(initializeAppNavigation(window))}catch{}
  const onPop=()=>setActiveTab(readAppTab(location.search));
  window.addEventListener('popstate',onPop);
  return()=>window.removeEventListener('popstate',onPop);
 },[]);
 function setTab(next:AppTab){
  try{if(navigateAppTab(window,next)){window.scrollTo(0,0);window.dispatchEvent(new Event(ANALYTICS_NAVIGATION))}}catch{}
  setActiveTab(next);
 }
 useEffect(()=>{if(!authToast)return;const timer=setTimeout(()=>setAuthToast(''),3500);return()=>clearTimeout(timer)},[authToast]);
 useEffect(()=>{let active=true;void finishGoogleRedirect().catch(e=>{if(active){setAccountError(authMessage(e));setAccountMethodsOpen(false);setAccountOpen(true)}});return()=>{active=false}},[]);
 useEffect(()=>onAuthStateChanged(auth,u=>{const next=u?.uid??null;if(previousUser.current!==undefined&&previousUser.current!==next){if(!next||u?.emailVerified)setAuthToast(next?'Signed in successfully':'Signed out');if(!next)setAccountOpen(false)}previousUser.current=next;setUser(u);setVerified(!!u?.emailVerified);setLoaded(true)}),[]);
 async function refresh(){const u=auth.currentUser;if(u){await u.reload();await u.getIdToken(true);setVerified(u.emailVerified)}}
 if(!loaded)return <div className="account-loading" role="status">Loading Birthday Patro…</div>;
 if(user&&(deletion.phase!=='ready'||deletion.request))return <DeletionGate key={user.uid} user={user} phase={deletion.phase} request={deletion.request} retry={deletion.retry} onCanceled={()=>{setAccountOpen(false);setTab('Calendar');setAuthToast('Account deletion canceled. Your account is safe.');deletion.retry()}}/>;
 return <><PatroWorkspace key={user?.uid||'guest'} user={user} verified={verified} tab={tab} setTab={setTab} onSignOut={()=>signOut(auth)} onAccount={()=>{setAccountError('');setAccountMethodsOpen(false);setAccountOpen(true)}} onAccountMethods={()=>{setAccountError('');setAccountMethodsOpen(true);setAccountOpen(true)}}/>{accountOpen&&<AccountDialog user={user} verified={verified} refresh={refresh} initialError={accountError} initialMethods={accountMethodsOpen} onClose={()=>setAccountOpen(false)}/>} {authToast&&<div className="save-toast auth-state-toast" role="status"><Check size={18}/>{authToast}</div>}</>;
}
function PatroWorkspace({user,verified,onAccount,onAccountMethods,tab,setTab,onSignOut}:{user:User|null;verified:boolean;onAccount:()=>void;onAccountMethods:()=>void;tab:AppTab;setTab:(t:AppTab)=>void;onSignOut:()=>Promise<void>}){
 const cloud=useCloudEvents(user&&verified?user.uid:undefined);
 const reminderKey=user?'bp-delivered-reminders:'+user.uid:'bp-delivered-reminders';
 const [guestEvents,setGuestEvents]=useState<EventRecord[]>(()=>{if(user)return [];try{return visibleGuestEvents(localStorage,sample()).map(migrateReminders)}catch{return sample().map(migrateReminders)}});
 const events=user?cloud.events:guestEvents;
 const [transferState,setTransferState]=useState<'idle'|'busy'|'error'>('idle');
 const [transferAttempt,setTransferAttempt]=useState(0);
 const [transferMessage,setTransferMessage]=useState('');
 const transferRunning=useRef(false);
 const available=user?verified&&cloud.status==='ready':true;
 function ensureWritable(){if(!available)throw Error(verified?'Cloud events are unavailable. Reconnect and try again.':'Verify your email before saving cloud events.')}
 useEffect(()=>{
  if(!user||auth.currentUser?.uid!==user.uid)return;
  try{claimGuestEvents(localStorage,user.uid)}catch{setTransferState('error')}
 },[user?.uid]);
 useEffect(()=>{
  if(!user||!verified||cloud.status!=='ready'||transferRunning.current)return;
  const uid=user.uid;
  transferRunning.current=true;
  setTransferState('busy');
  void transferGuestEvents(localStorage,uid,e=>transferGuestCloudEvent(uid,e),()=>auth.currentUser?.uid===uid)
   .then(count=>{if(auth.currentUser?.uid===uid){setTransferState('idle');if(count)setTransferMessage('Your guest events have been saved to your account.')}})
   .catch(()=>{if(auth.currentUser?.uid===uid)setTransferState('error')})
   .finally(()=>{transferRunning.current=false});
 },[user?.uid,verified,cloud.status,transferAttempt]);
 useEffect(()=>{if(!transferMessage)return;const timer=setTimeout(()=>setTransferMessage(''),4000);return()=>clearTimeout(timer)},[transferMessage]);

 const preferences=useAccountPreferences(user&&verified?user.uid:undefined,cleanAccountPreferences({calendar:load('bp-calendar','BS'),reminders:loadDefaultReminders(),times:load('bp-default-times',DEFAULT_TIMES)}));
 const {calendar:primary,reminders:defaultReminders,times:defaultTimes}=preferences.prefs;
 const setDefaultReminders=(reminders:string[])=>{if(!preferences.update({reminders}))setToast('Reconnect to change account preferences.');};
 const setDefaultTimes=(times:typeof defaultTimes)=>{if(!preferences.update({times}))setToast('Reconnect to change account preferences.');};
 const [toast,setToast]=useState('');
 const [theme,setTheme]=useState<Theme>(()=>{const stored=load<Theme|null>('bp-theme',null);if(stored==='light'||stored==='dark'||stored==='system')return stored;const old=load<boolean|null>('bp-dark',null);return old===null?'system':old?'dark':'light'});
 const [systemDark,setSystemDark]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-color-scheme: dark)').matches);const dark=theme==='system'?systemDark:theme==='dark';
 useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: dark)'),sync=()=>setSystemDark(media.matches);sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync)},[]);
 const [clock,setClock]=useState(()=>new Date());
 const [previewLimit,setPreviewLimit]=useState(5);
 useEffect(()=>{const resize=()=>setPreviewLimit(homepagePreviewLimit(window.innerWidth,window.innerHeight));resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize)},[]);
 const [directoryStart,setDirectoryStart]=useState<{filter:string;history:'all'|'upcoming'}>({filter:'All',history:'all'});
 const [alertJob,setAlertJob]=useState<ReminderJob|null>(null);
 const delivered=useRef<Set<string>>(new Set(load<string[]>(reminderKey,[]).map(reminderDeliveryKey)));
 const [cursor,setCursor]=useState(today),[selected,setSelected]=useState(today),[dayOnly,setDayOnly]=useState(false),[view,setView]=useState('Month'),[filter,setFilter]=useState('All'),[query,setQuery]=useState(''),[draft,setDraft]=useState<EventRecord|null>(null),[notice,setNotice]=useState('');
 useEffect(()=>{try{if(!user){persistGuestEvents(localStorage,guestEvents);localStorage.setItem('bp-calendar',JSON.stringify(primary));localStorage.setItem('bp-default-times',JSON.stringify(defaultTimes));localStorage.setItem('bp-default-reminders-v2',JSON.stringify(defaultReminders))}localStorage.setItem('bp-theme',JSON.stringify(theme));setNotice('')}catch{setNotice('Storage is unavailable or full. Changes may not survive a refresh.')}},[events,primary,theme,defaultReminders,defaultTimes]);
 useEffect(()=>{const tick=()=>setClock(new Date());const id=window.setInterval(tick,15000);window.addEventListener('focus',tick);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(id);window.removeEventListener('focus',tick);document.removeEventListener('visibilitychange',tick)}},[]);
 const scheduled=useMemo(()=>events.filter(e=>!isSampleEvent(e)).flatMap(e=>relevantOccurrences(e,clock).flatMap(date=>reminderJobs(e,date))).sort((a,b)=>+a.instant-+b.instant),[events,clock]);
 useEffect(()=>{if(alertJob&&!scheduled.some(j=>j.id===alertJob.id)){setAlertJob(null);return}if(alertJob||draft||document.visibilityState!=='visible')return;const job=scheduled.find(j=>+j.instant<=+clock&&+j.instant>=+clock-10*60000&&!delivered.current.has(reminderDeliveryKey(j.id)));if(job){delivered.current.add(reminderDeliveryKey(job.id));try{localStorage.setItem(reminderKey,JSON.stringify([...delivered.current].slice(-500)))}catch{}setAlertJob(job)}},[scheduled,clock,alertJob,draft]);
 useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(''),3500);return()=>window.clearTimeout(timer)},[toast]);
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light'},[dark]);

 const [pickerOpen,setPickerOpen]=useState(false),[jumpYear,setJumpYear]=useState(''),[jumpError,setJumpError]=useState('');
 const pickerTrigger=useRef<HTMLButtonElement>(null),pickerDialog=useRef<HTMLElement>(null);
 useEffect(()=>setPickerOpen(false),[tab]);
 useEffect(()=>{if(!pickerOpen)return;pickerDialog.current?.focus();const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){setPickerOpen(false);pickerTrigger.current?.focus()}};document.addEventListener('keydown',onKey);return()=>document.removeEventListener('keydown',onKey)},[pickerOpen]);
 const now=today();let visibleCursor=cursor;try{parts(cursor,primary)}catch{visibleCursor=now}const p=parts(visibleCursor,primary),start=monthStart(visibleCursor,primary),end=addDays(start,daysInMonth(p.y,p.m,primary)-1);
 const secondaryTitle=monthRangeTitle(start,end,other(primary));
 const monthDates=gridDates(visibleCursor,primary);
 const range=calendarBrowseYears(primary),current=parts(now,primary),annual=tab==='Calendar'&&view==='Year';
 const [seedYear,setSeedYear]=useState<string|undefined>();
 const yearChoices=Array.from({length:range.max-range.min+1},(_,i)=>range.max-i);
 useEffect(()=>{if(pickerOpen&&annual)pickerDialog.current?.querySelector(".year-quick-list .active")?.scrollIntoView({block:"nearest"});},[pickerOpen,annual]);
 const upcoming=events.map(e=>({e,date:dayOnly&&tab==='Calendar'?(matches(e,selected)?selected:null):nextCelebration(e,clock)})).filter((x):x is {e:EventRecord,date:Date}=>!!x.date).filter(({e})=>(filter==='All'||filter===(e.type==='Birthday'?'Birthdays':e.type==='Anniversary'?'Anniversaries':'Other'))&&eventName(e).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>+a.date-+b.date);
 const preview=homepageEventPreview(upcoming,clock,dayOnly,previewLimit);
 function openDirectory(more=false){setDirectoryStart({filter:more?filter:'All',history:more?'upcoming':'all'});setTab('Events');setPickerOpen(false);clearDate();setFilter('All');setQuery('')}
 function clearDate(){setSelected(now);setDayOnly(false)}
 function checkMonth(d:Date,c:Calendar){const a=parts(d,c),range=calendarBrowseYears(c);if(a.y<range.min||a.y>range.max)throw new Error('Invalid month')}
 function moveTo(d:Date){checkMonth(d,primary);setCursor(d);clearDate();setNotice('');setPickerOpen(false)}
 function navigate(n:number){try{moveTo(monthStart(cursor,primary,n*(view==='Year'?12:1)))}catch{setNotice('This date is outside the supported calendar range.')}}
 function selectDate(d:Date){if(dayOnly&&key(d)===key(selected)){clearDate();return}setSelected(d);setDayOnly(true)}
 function openPicker(){setJumpYear(String(p.y));setJumpError('');setPickerOpen(true)}
 function closePicker(){setPickerOpen(false);pickerTrigger.current?.focus()}
 function changeJumpYear(y:string){setJumpYear(y);setJumpError('')}
 function chooseYear(y:string){changeJumpYear(y);if(view==='Year')jumpTo(Number(y),p.m)}
 function jumpTo(y:number,m:number){if(!Number.isInteger(y)||y<range.min||y>range.max){setJumpError(`Choose a year from ${range.min} to ${range.max}.`);return}const target=validDate(y,m,1,primary);if(!target){setJumpError('Choose a valid month.');return}try{moveTo(target);closePicker()}catch{setJumpError('This month is outside the supported calendar range.')}}
 function addAt(date?:Date){if(!available){setNotice(verified?'Cloud events are unavailable. Please reconnect.':'Verify your email before adding cloud events.');return}const useSelected=tab==='Calendar'&&dayOnly;const a=parts(date??(useSelected?selected:now),primary);setSeedYear(date||useSelected?String(a.y):undefined);setDraft({id:crypto.randomUUID(),name:'',type:'Birthday',calendar:primary,month:a.m,day:a.d,year:'',repeat:true,reminders:[...defaultReminders],reminderPreferences:defaultTimePreferences('Birthday',defaultTimes),notes:'',missingDate:'last-day'})}
 function add(){addAt()}
 function edit(e:EventRecord){if(!available){setNotice('Cloud events are unavailable. Please reconnect.');return}setSeedYear(undefined);setDraft({...editableSample(e)})}
 async function save(event:EventRecord){ensureWritable();const previous=events.find(e=>e.id===event.id);if(user)await storeEvent(user.uid,event);else setGuestEvents(old=>old.some(x=>x.id===event.id)?old.map(x=>x.id===event.id?event:x):[...old,event]);for(const k of elapsedNewReminderKeys(event,previous,new Date()))delivered.current.add(k);try{localStorage.setItem(reminderKey,JSON.stringify([...delivered.current].slice(-500)))}catch{}setToast(events.some(e=>e.id===event.id)?'Event updated':'Event saved');setDraft(null);clearDate();setFilter('All')}
 function changeCalendar(c:Calendar){try{let target=cursor;try{parts(target,c)}catch{target=now}checkMonth(target,c);if(!preferences.update({calendar:c})){setToast('Reconnect to change account preferences.');return}setCursor(target);clearDate();setPickerOpen(false);setNotice('')}catch{setNotice('This month is outside the supported calendar range.')}}
 function resetToday(){setCursor(now);clearDate();setPickerOpen(false);setNotice('');setTab('Calendar')}

 const alertEvent=events.find(e=>e.id===alertJob?.eventId);

 return <div className={'app'+(draft?' editor-open':'')+(tab==='Calendar'?' calendar-home':'')+(annual?' annual-home':'')}><header className="top"><a className="brand" href="/" aria-label="Birthday Patro home"><span className="logo"><CalendarHeart size={23}/></span><span>Birthday<span className="brand-light"> Patro</span><small>YOUR SPECIAL DAYS</small></span></a><nav className="desktop-nav">{tabs.map(({name,Icon})=><button key={name} className={tab===name?'active':''} onClick={()=>{setDirectoryStart({filter:'All',history:'all'});setTab(name);setPickerOpen(false);clearDate();setFilter('All');setQuery('')}}><Icon size={17}/>{name}</button>)}</nav><div className="top-actions"><button className="icon-button" aria-label="Toggle theme" onClick={()=>setTheme(dark?'light':'dark')}>{dark?<Sun/>:<Moon/>}</button><ProfileMenu user={user} onSignIn={()=>{setPickerOpen(false);onAccount()}} onManage={()=>{setPickerOpen(false);setTab('Settings');requestAnimationFrame(()=>document.getElementById('account-settings')?.scrollIntoView({block:'nearest'}))}} onSignOut={onSignOut} blocked={!!draft}/></div></header>
 <main>{user&&verified&&transferState==='error'&&<p className="notice" role="status">Guest events are safe on this device. Unable to finish saving them to your account. <button className="text-button" onClick={()=>setTransferAttempt(n=>n+1)}>Retry</button></p>}{user&&!available&&<p className="notice" role="status">{!verified?"Verify your email to access your cloud events.":cloud.status==="loading"?"Loading cloud events…":cloud.status==="offline"?"Cloud events are offline. Editing is disabled until connected.":"Unable to load cloud events. Check your connection or sign in again."} {!verified&&<button className="text-button" onClick={onAccount}>Verify email</button>}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
 <div className={annual?'annual-layout':tab==='Calendar'?'layout':'single-layout'}>{tab==='Calendar'&&<section className="calendar-area"><div className="calendar-toolbar"><div className="segment sliding-segment" data-active={primary==='BS'?1:0} role="group" aria-label="Calendar">{(['AD','BS'] as Calendar[]).map(c=><button key={c} className={primary===c?'chosen':''} aria-pressed={primary===c} onClick={()=>changeCalendar(c)}>{c}</button>)}</div><button className="today-compact" onClick={resetToday} aria-label="Return to today's date"><strong><span className="today-label">Today: </span>{format(now,primary)}</strong><small><span className="today-date-long">{format(now,other(primary))}</span><span className="today-date-short">{compactSecondaryDate(now,primary)}</span> · <span className="today-weekday-long">{now.toLocaleDateString('en',{weekday:'long'})}</span><span className="today-weekday-short">{now.toLocaleDateString('en',{weekday:'short'})}</span></small></button><div className="segment sliding-segment view-toggle" data-active={view==='Year'?1:0} role="group" aria-label="Calendar view">{['Month','Year'].map(v=><button key={v} className={view===v?'chosen':''} aria-pressed={view===v} onClick={()=>{setView(v);clearDate();setPickerOpen(false)}}>{v}</button>)}</div></div><div className={annual?"annual-calendar":"calendar card"}><div className={"month-head"+(annual?" annual-head":"")}>{!annual&&<button className="icon-button" aria-label="Previous" onClick={()=>navigate(-1)}><ChevronLeft/></button>}<button className="month-trigger" ref={pickerTrigger} aria-haspopup="dialog" aria-expanded={pickerOpen} aria-controls={pickerOpen?'date-jump-dialog':undefined} onClick={()=>pickerOpen?closePicker():openPicker()}><h2>{view==='Month'?`${months[primary][p.m]} ${p.y}`:p.y}<ChevronDown size={16}/></h2>{view==='Month'?<p>{secondaryTitle}</p>:<p>{monthRangeTitle(fromParts(p.y,0,1,primary),fromParts(p.y,11,daysInMonth(p.y,11,primary),primary),other(primary))}</p>}</button>{!annual&&<button className="icon-button" aria-label="Next" onClick={()=>navigate(1)}><ChevronRight/></button>}{annual&&<button className="primary-button annual-toolbar-add" onClick={add}><Plus size={16}/> Add event</button>}</div>{pickerOpen&&<><div className="date-jump-backdrop" onClick={closePicker}/><section id="date-jump-dialog" className={'date-jump card simplified-jump'+(annual?' year-only-jump':'')} role="dialog" aria-label={annual?'Select year':'Select month'} ref={pickerDialog} tabIndex={-1}><div className="modal-head"><h3>{annual?'Select year':'Select month'}</h3><button className="icon-button" aria-label="Close date picker" onClick={closePicker}><X/></button></div>
 <div className="jump-year">{!annual&&<button type="button" className="icon-button" aria-label="Previous year" onClick={()=>changeJumpYear(String(Math.max(range.min,(Number(jumpYear)||p.y)-1)))}><ChevronLeft/></button>}<div className={"jump-year-combo"+(annual?" year-typing":"")}><input aria-label="Type year" inputMode="numeric" value={jumpYear} maxLength={4} onChange={e=>changeJumpYear(e.target.value.replace(/[^0-9]/g,''))} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(annual)jumpTo(Number(jumpYear),p.m);else if(Number(jumpYear)<range.min||Number(jumpYear)>range.max)setJumpError(`Choose a year from ${range.min} to ${range.max}.`);else e.currentTarget.blur()}}}/>{!annual&&<AppSelect aria-label="Choose year" value={jumpYear} onChange={chooseYear}>{yearChoices.map(y=><option key={y} value={y}>{y}</option>)}</AppSelect>}</div>{!annual&&<button type="button" className="icon-button" aria-label="Next year" onClick={()=>changeJumpYear(String(Math.min(range.max,(Number(jumpYear)||p.y)+1)))}><ChevronRight/></button>}</div>
 {!annual&&<div className="jump-months" aria-label="Month">{months[primary].map((m,i)=><button type="button" key={m} aria-pressed={i===p.m&&Number(jumpYear)===p.y} className={i===p.m&&Number(jumpYear)===p.y?'active':''} onClick={()=>jumpTo(Number(jumpYear),i)}>{m}</button>)}</div>}
 {annual&&<div className="year-quick-list">{yearChoices.map(y=><button key={y} type="button" className={y===p.y?'active':''} onClick={()=>jumpTo(y,p.m)}>{y}{y===current.y&&<small>Current year</small>}</button>)}</div>}
 {jumpError&&<p role="alert" className="error">{jumpError}</p>}<button className="jump-current" onClick={()=>{moveTo(now);closePicker()}}><CalendarDays size={16}/> Go to current {annual?'year':'month'}</button></section></>}{view==='Month'?<><div className="weekdays">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><span key={d}>{d}</span>)}</div><div className="date-grid" data-weeks={monthDates.length/7}>{monthDates.map(d=>{let a;try{a=parts(d,primary)}catch{return <span key={key(d)} className="day outside"/>}let b;try{b=parts(d,other(primary))}catch{}const list=events.filter(e=>matches(e,d)),isToday=key(d)===key(now),isSelected=dayOnly&&key(d)===key(selected);return <button key={key(d)} aria-label={`${format(d,primary)}, ${safeFormat(d,other(primary))}, ${list.length} events`} aria-pressed={isSelected} className={`day ${a.m!==p.m?'outside':''} ${isToday?'current':''} ${isSelected?'selected':''} ${d.getDay()===6?'weekend':''}`} onClick={()=>selectDate(d)}><span className="markers">{list.slice(0,2).map(e=><CelebrationIcon key={e.id} event={e} date={d} clock={clock} size={18} className={e.type.toLowerCase()}/>)}{list.length>2&&<small>+{list.length-2}</small>}</span><strong>{a.d}</strong><small className="secondary-date">{b?.d??""}</small></button>})}</div></>:<YearCalendar year={p.y} calendar={primary} now={now} clock={clock} events={events} onMonth={date=>{moveTo(date);setView('Month')}} onAdd={addAt} onEdit={edit}/>}<div className="legend"><span><Cake size={13}/> Birthday</span><span><Heart size={13}/> Anniversary</span><span><Star size={13}/> Other</span></div></div></section>}
 {(tab==='Calendar'&&!annual)&&<section className="events-area"><div className="section-heading"><div><h2>{dayOnly?format(selected,primary,false):'Upcoming events'}</h2>{dayOnly&&tab==='Calendar'&&<p className="selected-secondary">{safeFormat(selected,other(primary))}</p>}</div>{dayOnly&&tab==='Calendar'?<button className="clear-date" onClick={clearDate}><X size={13}/> All dates</button>:tab==='Calendar'?<button className="text-button" onClick={()=>openDirectory()}>View all</button>:null}</div>{!user&&<p className="guest-mode-note">Guest mode · Events stay on this device.</p>}<div className="filters">{filters.map(f=><button key={f} className={f===filter?'active':''} onClick={()=>setFilter(f)}>{f}</button>)}</div>{preview.scroll&&<p className="preview-scroll-hint">{dayOnly?preview.visible.length+' events on this date':preview.todayCount+' events today'} · Scroll to see all</p>}<div className={'event-list homepage-event-list'+(preview.scroll?' homepage-event-overflow':'')} role={preview.scroll?'region':undefined} aria-label={preview.scroll?(dayOnly?'Events on selected date':'All events happening today'):undefined} tabIndex={preview.scroll?0:undefined}>{preview.visible.map(({e,date})=>{return <button className={"event card"+(isCelebrationToday(e,date,clock)?" today-event":"")} key={e.id} onClick={()=>edit(e)}><span className={`avatar ${e.type.toLowerCase()}`}>{e.photo?<img src={e.photo} alt=""/>:e.name.slice(0,1).toUpperCase()}</span><span className="event-info"><strong>{eventName(e)}</strong><small><CelebrationIcon event={e} date={date} clock={clock} size={12}/> {eventCountdown(e,date,clock)} · {e.calendar}{isSampleEvent(e)&&' · Sample'}</small></span><span className="event-date"><strong>{safeFormat(date,primary,false)}</strong><small>{safeFormat(date,other(primary),false)}</small></span></button>})}{!upcoming.length&&<div className="empty card"><CalendarHeart size={30}/><h3>{dayOnly&&tab==='Calendar'?'No events on this date':'No events here'}</h3><p>Add a special day or change the filter.</p></div>}</div>{preview.hiddenCount>0&&<button className="text-button homepage-view-more" onClick={()=>openDirectory(true)}>View {preview.hiddenCount} more {preview.hiddenCount===1?'event':'events'} <ChevronRight size={15}/></button>}<button className="primary-button desktop-add" onClick={add}><Plus size={19}/> Add event</button></section>}
 {tab==='Events'&&<EventsPage events={events} calendar={primary} clock={clock} onAdd={add} onEdit={edit} initialFilter={directoryStart.filter} initialHistory={directoryStart.history}/>}
 {tab==='Reminders'&&<RemindersPage events={events} jobs={scheduled} clock={clock} onEdit={edit}/>}
 {tab==='Settings'&&<SettingsPage calendar={primary} theme={theme} defaults={defaultReminders} times={defaultTimes} events={events} onCalendar={changeCalendar} onTheme={setTheme} onDefaults={setDefaultReminders} onTimes={setDefaultTimes} accountLabel={user?(verified?(cloud.status==='ready'?'Your events are synced across devices.':cloud.status==='loading'?'Connecting to cloud events…':'Cloud events are currently unavailable.'):'Verify your email to sync events.'):'Events are stored on this device only.'} preferenceStatus={preferences.status} user={user} verified={verified} onSignOut={onSignOut} signedIn={!!user} onAccount={onAccount} onAccountMethods={onAccountMethods}  onImport={async added=>{ensureWritable();if(user)await importCloudEvents(user.uid,added);else setGuestEvents(old=>[...old,...added]);const now=new Date();for(const e of added)for(const k of elapsedNewReminderKeys(e,undefined,now))delivered.current.add(k);try{localStorage.setItem(reminderKey,JSON.stringify([...delivered.current].slice(-500)))}catch{}setToast(added.length+' events imported')}}/>}
 </div></main>{showFloatingAdd(tab)&&<button className="floating-add" aria-label="Add event" onClick={add}><Plus size={26}/></button>}<nav className="bottom-nav" aria-label="Mobile navigation">{tabs.map(({name,Icon})=><button key={name} className={tab===name?'active':''} aria-current={tab===name?'page':undefined} onClick={()=>{setDirectoryStart({filter:'All',history:'all'});setTab(name);setPickerOpen(false);clearDate();setFilter('All');setQuery('')}}><Icon size={22}/><span>{name}</span></button>)}</nav>
 {alertJob&&alertEvent&&!draft&&<aside className="reminder-alert card" role="status"><div className="reminder-alert-head"><Bell size={20}/><strong>{reminderMessage(alertEvent,alertJob).title}</strong><button className="icon-button" aria-label="Dismiss reminder" onClick={()=>setAlertJob(null)}><X size={18}/></button></div><p>{reminderMessage(alertEvent,alertJob).body}<br/>{formatInstant(alertJob.instant)}</p><div className="reminder-alert-actions"><button className="text-button" onClick={()=>{setAlertJob(null);setTab('Reminders');clearDate()}}>View reminders</button></div></aside>}
 {toast&&<div className="save-toast" role="status"><Check size={18}/>{toast}</div>}
 {transferMessage&&<div className="save-toast guest-transfer-toast" role="status"><Check size={18}/>{transferMessage}</div>}
 {draft&&<EventEditor key={draft.id} initial={draft} seedYear={seedYear} defaultTimes={defaultTimes} events={events} editing={events.some(e=>e.id===draft.id)} onSave={save} onClose={()=>setDraft(null)} onDelete={async()=>{ensureWritable();if(user)await removeEvent(user.uid,draft.id);else setGuestEvents(old=>old.filter(e=>e.id!==draft.id));setDraft(null)}}/>}
 </div>
}


