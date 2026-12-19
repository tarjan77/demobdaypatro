import {Children,isValidElement,useEffect,useId,useRef,useState,type ReactNode,type KeyboardEvent,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {Check,ChevronDown} from 'lucide-react';

type Props={value:string|number;onChange:(value:string)=>void;children:ReactNode;name?:string;disabled?:boolean;required?:boolean;'aria-invalid'?:boolean;'aria-label'?:string};
export default function AppSelect({value,onChange,children,name,disabled,required,'aria-invalid':invalid,'aria-label':ariaLabel}:Props){
 const options=Children.toArray(children).flatMap(child=>{
  if(!isValidElement<{value?:string|number;children?:ReactNode;disabled?:boolean}>(child))return [];
  const label=Children.toArray(child.props.children).map(String).join('');
  return [{value:String(child.props.value??label),label,disabled:!!child.props.disabled}];
 });
 const selected=options.findIndex(o=>o.value===String(value));
 const [open,setOpen]=useState(false),[active,setActive]=useState(0),[position,setPosition]=useState<CSSProperties>({});
 const trigger=useRef<HTMLButtonElement>(null),list=useRef<HTMLDivElement>(null),id=useId();
 const typed=useRef({text:'',at:0});
 function place(){
  const r=trigger.current?.getBoundingClientRect();if(!r)return;
  const vw=window.innerWidth,vh=window.innerHeight,wide=options.some(o=>o.label.length>23);
  const width=Math.min(vw-20,Math.max(r.width,wide?Math.min(300,vw-20):112));
  const below=vh-r.bottom-10,above=r.top-10,up=below<180&&above>below;
  const maxHeight=Math.max(70,Math.min(300,up?above:below));
  setPosition({left:Math.max(10,Math.min(r.left,vw-width-10)),width,maxHeight,...(up?{bottom:vh-r.top+4}:{top:r.bottom+4})});
 }
 function show(){if(disabled)return;place();setActive(selected>=0?selected:Math.max(0,options.findIndex(o=>!o.disabled)));setOpen(true)}
 function choose(i:number){const option=options[i];if(option&&!option.disabled){onChange(option.value);setOpen(false);trigger.current?.focus()}}
 function step(from:number,dir:number){for(let i=from+dir;i>=0&&i<options.length;i+=dir)if(!options[i].disabled)return i;return from}
 function keydown(e:KeyboardEvent<HTMLButtonElement>){
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false);return}
  if(e.key==='Tab'){setOpen(false);return}
  if(['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(e.key)){
   e.preventDefault();e.stopPropagation();
   if(!open){show();return}
   if(e.key==='Enter'||e.key===' '){choose(active);return}
   setActive(i=>e.key==='Home'?step(-1,1):e.key==='End'?step(options.length,-1):step(i,e.key==='ArrowDown'?1:-1));return;
  }
  if(e.key.length===1&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   e.preventDefault();if(!open)show();
   const now=Date.now(),q=(now-typed.current.at>650?'':typed.current.text)+e.key.toLowerCase();typed.current={text:q,at:now};
   const found=options.findIndex(o=>!o.disabled&&o.label.toLowerCase().startsWith(q));if(found>=0)setActive(found);
  }
 }
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{const t=e.target as Node;if(!trigger.current?.contains(t)&&!list.current?.contains(t))setOpen(false)};const scroll=(e:Event)=>{if(!list.current?.contains(e.target as Node))setOpen(false)};const resize=()=>setOpen(false);document.addEventListener('pointerdown',outside);document.addEventListener('scroll',scroll,true);window.addEventListener('resize',resize);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',resize)}},[open]);
 useEffect(()=>{if(!open||!list.current)return;const target=list.current.children[active] as HTMLElement|undefined;if(target){const box=list.current;if(target.offsetTop<box.scrollTop)box.scrollTop=target.offsetTop;else if(target.offsetTop+target.offsetHeight>box.scrollTop+box.clientHeight)box.scrollTop=target.offsetTop+target.offsetHeight-box.clientHeight}},[open,active]);
 return <span className="app-select"><button ref={trigger} type="button" role="combobox" className="app-select-trigger" aria-label={ariaLabel} aria-expanded={open} aria-controls={open?id:undefined} aria-activedescendant={open?id+'-'+active:undefined} aria-haspopup="listbox" aria-required={required} aria-invalid={invalid} disabled={disabled} name={name} onClick={e=>{e.preventDefault();e.stopPropagation();open?setOpen(false):show()}} onKeyDown={keydown}><span>{options[selected]?.label??'Select'}</span><ChevronDown size={14}/></button>
 {open&&typeof document!=='undefined'&&createPortal(<div className="app-select-options" id={id} ref={list} role="listbox" aria-label={ariaLabel??'Options'} style={position} onClick={e=>e.stopPropagation()}>
  {options.map((o,i)=><div key={o.value} id={id+'-'+i} role="option" aria-selected={i===selected} aria-disabled={o.disabled||undefined} className={'app-select-option'+(i===active?' active':'')+(i===selected?' chosen':'')} onMouseDown={e=>e.preventDefault()} onClick={e=>{e.preventDefault();e.stopPropagation();choose(i)}}><span>{o.label}</span>{i===selected&&<Check size={15}/>}</div>)}
 </div>,trigger.current?.closest('.event-editor')??document.body)}
 </span>
}
