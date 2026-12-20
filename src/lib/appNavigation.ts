// The active app tab is URL-backed so refresh, browser Back and Forward agree.
export const APP_TABS=['Calendar','Events','Reminders','Settings'] as const;
export type AppTab=typeof APP_TABS[number];
export function readAppTab(search:string):AppTab{
 const value=new URLSearchParams(search).get('tab');
 return APP_TABS.find(tab=>tab===value)??'Calendar';
}
export function appTabUrl(href:string,tab:AppTab){
 const url=new URL(href);
 if(tab==='Calendar')url.searchParams.delete('tab');
 else url.searchParams.set('tab',tab);
 url.searchParams.delete('deletionCanceled');
 return url;
}
type BrowserNavigation={location:Pick<Location,'href'|'search'>;history:Pick<History,'state'|'pushState'|'replaceState'>};
export function initializeAppNavigation(browser:BrowserNavigation){
 const tab=readAppTab(browser.location.search),url=appTabUrl(browser.location.href,tab);
 if(url.href!==browser.location.href)browser.history.replaceState(browser.history.state,'',url);
 return tab;
}
export function navigateAppTab(browser:BrowserNavigation,tab:AppTab){
 if(readAppTab(browser.location.search)===tab)return false;
 browser.history.pushState(null,'',appTabUrl(browser.location.href,tab));
 return true;
}
export function showFloatingAdd(tab:AppTab){return tab==='Calendar'||tab==='Events';}
