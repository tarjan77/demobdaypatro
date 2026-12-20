import {readAppTab} from './appNavigation';

export const ANALYTICS_PREFERENCE='bp-web-analytics-v1';
export const LEGACY_CONSENT='bp-analytics-consent-v1';
export const ANALYTICS_NAVIGATION='bp:analytics-navigation';
export const ANALYTICS_CHANGE='bp:analytics-preference-change';
const publicPages=new Set(['/','/about','/features','/help','/contact','/privacy','/terms']);
export function analyticsPage(href:string):string|null{
 try{
  const url=new URL(href),path=url.pathname.replace(/\/$/,'')||'/';
  if(url.origin!=='https://birthdaypatro.com')return null;
  if(path==='/app'){
   const tab=readAppTab(url.search);
   return url.origin+'/app'+(tab==='Calendar'?'':'/'+tab.toLowerCase());
  }
  return publicPages.has(path)?url.origin+path:null;
 }catch{return null;}
}
export function analyticsDisabled(storage:Pick<Storage,'getItem'>,gpc=false){
 if(gpc)return true;
 try{
  const preference=storage.getItem(ANALYTICS_PREFERENCE);
  if(preference==='disabled')return true;
  if(preference==='enabled')return false;
  return storage.getItem(LEGACY_CONSENT)==='denied';
 }catch{return true;}
}
export function browserPrivacyControl(){return (navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl===true;}
export function browserAnalyticsDisabled(){
 try{return analyticsDisabled(localStorage,browserPrivacyControl());}catch{return true;}
}
export function saveAnalyticsPreference(disabled:boolean){
 try{localStorage.setItem(ANALYTICS_PREFERENCE,disabled?'disabled':'enabled');window.dispatchEvent(new Event(ANALYTICS_CHANGE));return true;}catch{return false;}
}
