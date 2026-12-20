import {readAppTab} from './appNavigation';

export const CONSENT_KEY='bp-analytics-consent-v1';
export const ANALYTICS_NAVIGATION='bp:analytics-navigation';
export type AnalyticsConsent='granted'|'denied';
const publicPages:Record<string,string>={'/':'Home','/about':'About','/features':'Features','/help':'Help','/contact':'Contact','/privacy':'Privacy policy','/terms':'Terms of service'};
export function validMeasurementId(value:unknown):value is string{return typeof value==='string'&&/^G-[A-Z0-9]+$/.test(value);}
export function analyticsPage(href:string){
 const url=new URL(href),path=url.pathname.replace(/\/$/,'')||'/';
 if(url.protocol!=='https:'||url.hostname!=='birthdaypatro.com')return null;
 if(path==='/app'){
  const tab=readAppTab(url.search);
  return {page_location:url.origin+'/app'+(tab==='Calendar'?'':'?tab='+tab),page_title:'Birthday Patro · '+tab};
 }
 if(!Object.prototype.hasOwnProperty.call(publicPages,path))return null;
 return {page_location:url.origin+path,page_title:'Birthday Patro · '+publicPages[path]};
}
export function readAnalyticsConsent(storage:Pick<Storage,'getItem'>):AnalyticsConsent|null{
 try{const value=storage.getItem(CONSENT_KEY);return value==='granted'||value==='denied'?value:null;}catch{return null;}
}
export function saveAnalyticsConsent(storage:Pick<Storage,'setItem'>,value:AnalyticsConsent){
 try{storage.setItem(CONSENT_KEY,value);return true;}catch{return false;}
}
