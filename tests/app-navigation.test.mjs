import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './src/lib/appNavigation.ts';export * from './src/lib/calendar.ts';",resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const stack=['https://birthdaypatro.com/','https://birthdaypatro.com/app?tab=Calendar&deletionCanceled=1'];
let i=1;
const history={state:null,pushState(_s,_t,url){stack.splice(i+1,Infinity,String(url));i++},replaceState(_s,_t,url){stack[i]=String(url)}};
const browser={get location(){return new URL(stack[i])},history};
assert.equal(m.initializeAppNavigation(browser),'Calendar');
assert.equal(stack[i],'https://birthdaypatro.com/app');
assert.equal(m.navigateAppTab(browser,'Settings'),true);
assert.equal(m.navigateAppTab(browser,'Settings'),false);
assert.equal(m.navigateAppTab(browser,'Events'),true);
assert.equal(m.readAppTab(browser.location.search),'Events');
i--;assert.equal(m.readAppTab(browser.location.search),'Settings');
i--;assert.equal(m.readAppTab(browser.location.search),'Calendar');
i++;assert.equal(m.readAppTab(browser.location.search),'Settings');
assert.equal(m.initializeAppNavigation(browser),'Settings');
assert.equal(m.navigateAppTab(browser,'Reminders'),true);
assert.equal(stack.length,4); // navigating after back clears forward history
assert.equal(m.readAppTab(browser.location.search),'Reminders');
assert.equal(m.readAppTab('?tab=invalid'),'Calendar');
assert.equal(m.showFloatingAdd('Calendar'),true);
assert.equal(m.showFloatingAdd('Events'),true);
assert.equal(m.showFloatingAdd('Settings'),false);
assert.equal(m.showFloatingAdd('Reminders'),false);
const date=m.civil(2026,11,20);
assert.equal(m.compactSecondaryDate(date,'AD'),'5 Poush 2083');
assert.equal(m.compactSecondaryDate(date,'BS'),'20 Dec 2026');
for(let month=0;month<12;month++){
 const bs=m.fromParts(2083,month,1,'BS');
 assert.equal(m.compactSecondaryDate(bs,'AD'),`1 ${m.months.BS[month]} 2083`);
}
console.log('PASS: tab history, Back/Forward and refresh, contextual add button, full BS months and compact AD months.');
