import CelebrationIcon from './CelebrationIcon';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Plus,ChevronRight,X} from 'lucide-react';
import {type Calendar,type EventRecord,months,other,parts,key,safeFormat,yearMonths,monthRangeTitle,matches} from '../lib/calendar';
import {eventName} from './EventEditor';

type Props={year:number;calendar:Calendar;now:Date;clock:Date;events:EventRecord[];onMonth:(date:Date)=>void;onAdd:(date:Date)=>void;onEdit:(event:EventRecord)=>void};
type Pop={date:Date;events:EventRecord[];anchor:HTMLButtonElement;pinned:boolean};
export default function YearCalendar({year,calendar,now,clock,events,onMonth,onAdd,onEdit}:Props){
 const [pop,setPop]=useState<Pop|null>(null),[position,setPosition]=useState({left:0,top:0,maxHeight:320,transform:""});
 const panel=useRef<HTMLDivElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),hoverTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 function clearTimers(){if(timer.current)clearTimeout(timer.current);if(hoverTimer.current)clearTimeout(hoverTimer.current)}
 function close(focus=false){clearTimers();if(focus)pop?.anchor.focus();setPop(null)}
 function open(date:Date,list:EventRecord[],anchor:HTMLButtonElement,pinned:boolean){clearTimers();const r=anchor.getBoundingClientRect(),w=Math.min(290,window.innerWidth-20),below=window.innerHeight-r.bottom-12,above=r.top-12;const up=below<220&&above>below;const h=Math.min(320,Math.max(100,up?above:below));setPosition({left:Math.max(10,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-10)),top:up?r.top-6:r.bottom+6,maxHeight:h,transform:up?"translateY(-100%)":""});setPop({date,events:list,anchor,pinned})}
 useEffect(()=>{setPop(null);clearTimers();return clearTimers},[year,calendar]);
 useEffect(()=>{if(!pop)return;const outside=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node)&&!pop.anchor.contains(e.target as Node))close()};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();close(true)}};const resize=()=>close();const scroll=(e:Event)=>{if(!panel.current?.contains(e.target as Node))close()};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);window.addEventListener('resize',resize);document.addEventListener('scroll',scroll,true);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);window.removeEventListener('resize',resize);document.removeEventListener('scroll',scroll,true)}},[pop]);
 useEffect(()=>{if(pop?.pinned)panel.current?.querySelector<HTMLElement>('button')?.focus({preventScroll:true})},[pop?.pinned,pop?.date]);
 const current=parts(now,calendar);
 return <><div className="annual-grid">{yearMonths(year,calendar).map(({month,start,end,cells})=><section key={month} className={'annual-month card'+(current.y===year&&current.m===month?' annual-current-month':'')}>
  <button className="annual-month-title" onClick={()=>onMonth(start)}><strong>{months[calendar][month]}</strong><small>{monthRangeTitle(start,end,other(calendar))}</small></button>
  <div className="annual-days" aria-label={months[calendar][month]}>{['S','M','T','W','T','F','S'].map((d,i)=><span key={i} className="annual-weekday">{d}</span>)}
   {cells.map((date,i)=>{if(!date)return <span key={'blank'+i} aria-hidden="true"/>;const list=events.filter(e=>matches(e,date)),active=key(date)===key(now),selected=pop&&key(pop.date)===key(date);return <button type="button" key={key(date)} className={'annual-day'+(active?' today':'')+(date.getDay()===6?' weekend':'')+(list.length?' has-events':'')+(selected?' selected':'')} aria-label={safeFormat(date,calendar)+', '+(list.length?list.length+' events':'Add event')} aria-haspopup={list.length?'dialog':undefined} aria-expanded={list.length?!!selected:undefined}
    onPointerEnter={e=>{if(e.pointerType!=='mouse'||pop?.pinned)return;clearTimers();if(!list.length){setPop(null);return}const anchor=e.currentTarget;hoverTimer.current=setTimeout(()=>open(date,list,anchor,false),160)}}
    onPointerLeave={()=>{if(hoverTimer.current)clearTimeout(hoverTimer.current);if(!pop?.pinned)timer.current=setTimeout(()=>setPop(null),220)}}
    onClick={e=>{if(!list.length){close();onAdd(date)}else if(selected&&pop?.pinned)close();else open(date,list,e.currentTarget,true)}}><strong>{parts(date,calendar).d}</strong><span className="annual-markers">{list.slice(0,2).map(event=><CelebrationIcon key={event.id} event={event} date={date} clock={clock} className={event.type.toLowerCase()} size={13}/>)}{list.length>2&&<small className="annual-more">+{list.length-2}</small>}{list.length>1&&<small className="annual-compact-more">+{list.length-1}</small>}</span></button>})}
  </div></section>)}</div>
 {pop&&typeof document!=='undefined'&&createPortal(<div ref={panel} className="annual-popover card" style={position} role="dialog" aria-label={'Events on '+safeFormat(pop.date,calendar)} onPointerEnter={clearTimers} onPointerLeave={()=>{if(!pop.pinned)timer.current=setTimeout(()=>setPop(null),220)}}>
 <div className="annual-popover-heading"><div><strong>{safeFormat(pop.date,calendar)}</strong><small>{safeFormat(pop.date,other(calendar))} · {pop.date.toLocaleDateString('en',{weekday:'short'})}</small></div><button className="icon-button" aria-label="Close event preview" onClick={()=>close(true)}><X size={16}/></button></div>
 {pop.events.map(event=>{return <button className="annual-event-row" key={event.id} onClick={()=>{close(true);onEdit(event)}}><span className={'avatar '+event.type.toLowerCase()}>{event.photo?<img src={event.photo} alt=""/>:<CelebrationIcon event={event} date={pop.date} clock={clock} size={18}/>}</span><span><strong>{eventName(event)}</strong><small>{event.type}{event.repeat?' · Repeats in '+event.calendar:''}</small></span><ChevronRight size={16}/></button>})}
 <button className="annual-popover-add" onClick={()=>{const d=pop.date;close(true);onAdd(d)}}><Plus size={16}/> Add event</button></div>,document.body)}
 </>;
}
