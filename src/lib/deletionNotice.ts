// One-time, tab-scoped notice. No account identifier or other personal data.
// The fallback query is used only if the browser refuses session storage.
const key='bp-deletion-scheduled';
export function deletionNoticeDestination(){
 try{sessionStorage.setItem(key,'1');return '/login'}catch{return '/login?deletionScheduled=1'}
}
export function consumeDeletionNotice(){
 let show=false;
 try{show=sessionStorage.getItem(key)==='1';sessionStorage.removeItem(key)}catch{}
 const url=new URL(location.href);
 if(url.searchParams.get('deletionScheduled')==='1'){
  show=true;url.searchParams.delete('deletionScheduled');history.replaceState(history.state,'',url);
 }
 return show;
}
