import {useEffect,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';
import '../styles/deletion.css';

export default function DeletionDialog({title,description,children,onDismiss,busy=false,icon}:{title:string;description:string;children:ReactNode;onDismiss:()=>void;busy?:boolean;icon:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const el=dialog.current;if(!el)return;
  el.showModal();
  return()=>{if(el.open)el.close()};
 },[]);
 return <dialog ref={dialog} className="deletion-dialog" aria-labelledby="deletion-dialog-title" aria-describedby="deletion-dialog-description" onCancel={e=>{e.preventDefault();if(!busy)onDismiss()}}>
  <div className="deletion-dialog-body">
   <button type="button" className="deletion-dialog-close" aria-label="Close dialog" disabled={busy} onClick={onDismiss}><X size={20}/></button>
   {icon}
   <h2 id="deletion-dialog-title">{title}</h2>
   <p id="deletion-dialog-description">{description}</p>
   <div className="deletion-dialog-actions">{children}</div>
  </div>
 </dialog>
}
