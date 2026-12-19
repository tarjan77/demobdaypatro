import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildSync } from 'esbuild';
const bundle=buildSync({stdin:{contents:"export * from './src/lib/calendar.ts'; export * from './src/lib/reminders.ts'; export * from './src/lib/eventPages.ts';",resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',write:false}).outputFiles[0].text;
const c=await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64'));
const anchors=JSON.parse(fs.readFileSync(new URL('./hamro-month-anchors.json',import.meta.url),'utf8'));
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const civil=s=>{const [y,m,d]=s.split('-').map(Number);return c.civil(y,m-1,d)};
let checked=0,days=0,historicalDays=0;
for(let y=c.BS_FIRST_YEAR;y<=c.BS_LAST_YEAR;y++)for(let m=0;m<12;m++){
 const start=c.fromParts(y,m,1,'BS'),n=c.daysInMonth(y,m,'BS');
 assert(n>=29&&n<=32);
 {
  const a=anchors[y+'-'+(m+1)],b=anchors[(y+(m===11?1:0))+'-'+(m===11?1:m+2)];
  assert(a&&b);assert.equal(iso(start),a);assert.equal(iso(c.addDays(start,n)),b);checked++;
 }
 for(let d=1;d<=n;d++){
  const a=c.fromParts(y,m,d,'BS');assert.deepEqual(c.parts(a,'BS'),{y,m,d});assert.equal(iso(c.validDate(y,m,d,'BS')),iso(a));days++;if(y<=c.BS_VERIFIED_LAST_YEAR)historicalDays++;
 }
 assert.equal(c.validDate(y,m,n+1,'BS'),null);
}
for(const [ad,y,m,d] of [['2000-10-23',2057,7,7],['1997-09-23',2054,6,7],['1918-04-14',1975,1,1],['1925-01-01',1981,9,17],['1935-07-15',1992,3,30],['2005-05-14',2062,1,31],['2005-06-14',2062,2,31],['2026-12-30',2083,9,15]]){
 assert.deepEqual(c.parts(civil(ad),'BS'),{y,m:m-1,d});assert.equal(iso(c.fromParts(y,m-1,d,'BS')),ad);
}
assert.throws(()=>c.parts(civil('1918-04-13'),'BS'));
assert.deepEqual(c.parts(civil('2044-04-13'),'BS'),{y:2100,m:11,d:31});
assert.throws(()=>c.parts(civil('2044-04-14'),'BS'));
const event={id:'birthday',name:'Mom',type:'Birthday',calendar:'BS',year:'2057',month:6,day:7,repeat:true,reminders:[c.ON_DAY,'1 day before'],notes:''};
const next=c.nextOccurrence(event,civil('2026-01-01'));
assert.deepEqual(c.parts(next,'BS'),{y:2083,m:6,d:7});
const jobs=c.reminderJobs(event,next);
assert.equal(jobs.length,2);
assert.equal(jobs.find(j=>j.label===c.ON_DAY).instant.toISOString(),new Date(Date.UTC(next.getFullYear(),next.getMonth(),next.getDate(),-6,15)).toISOString());
assert.equal(iso(c.advanceDate(event,next,'1 day before')),iso(c.addDays(next,-1)));
console.log(`PASS: ${checked} Hamro Patro months / ${historicalDays} historical dates; ${days} total round trips; reference birthdays and reminder scheduling. TZ=${Intl.DateTimeFormat().resolvedOptions().timeZone}`);

// Recurrences whose original day is absent in a later year.
const leap={...event,calendar:'AD',year:'2000',month:1,day:29,missingDate:'last-day'};
assert.equal(iso(c.occurrenceInYear(leap,2027)),'2027-02-28');
assert.equal(iso(c.occurrenceInYear(leap,2028)),'2028-02-29');
assert.equal(c.occurrenceInYear({...leap,missingDate:'skip'},2027),null);
const variable={...event,year:'',month:0,day:31,missingDate:'last-day'};
const shortYear=Array.from({length:c.BS_LAST_YEAR-c.BS_FIRST_YEAR+1},(_,i)=>c.BS_FIRST_YEAR+i).find(y=>c.daysInMonth(y,0,'BS')===30);
assert(shortYear);
assert.equal(c.parts(c.occurrenceInYear(variable,shortYear),'BS').d,30);
assert.equal(c.occurrenceInYear({...variable,missingDate:'skip'},shortYear),null);

// Preserve the original date on calendar conversion; reject impossible dates.
assert.deepEqual(c.convertEventDate(event,'AD'),{year:'2000',month:9,day:23});
assert.deepEqual(c.convertEventDate({...event,calendar:'AD',year:'2000',month:9,day:23},'BS'),{year:'2057',month:6,day:7});
assert.equal(c.convertEventDate({...event,day:99},'AD'),null);
const futureBirth={...leap,year:'2028'};
assert.equal(c.isFutureBirthDate(futureBirth,new Date('2026-12-19T12:00:00Z')),true);
assert.equal(c.isFutureBirthDate({...futureBirth,type:'Anniversary'},new Date('2026-12-19T12:00:00Z')),false);
assert.equal(c.isFutureBirthDate({...futureBirth,year:''},new Date('2026-12-19T12:00:00Z')),false);

// Both reminder types may be chosen but an identical instant is delivered only once.
const same={...event,calendar:'AD',year:'2000',month:11,day:19,reminders:[c.ON_DAY,c.ADDITIONAL_ON_DAY],reminderPreferences:{[c.ON_DAY]:{time:'09:00',zone:'local'}}};
const occurrence=civil('2026-12-19');
const duplicateJobs=c.reminderJobs(same,occurrence,false);
assert.equal(duplicateJobs.length,2);
assert.equal(c.reminderJobs(same,occurrence).length,1);
assert.equal(c.reminderDeliveryKey(duplicateJobs[0].id),c.reminderDeliveryKey(duplicateJobs[1].id));
const after=new Date(+duplicateJobs[0].instant+60000);
assert(c.elapsedNewReminderKeys(same,undefined,after).includes(c.reminderDeliveryKey(duplicateJobs[0].id)));
assert.deepEqual(c.elapsedNewReminderKeys(same,same,after),[]);
assert(!c.elapsedNewReminderKeys(same,undefined,new Date(+duplicateJobs[0].instant-60000)).includes(c.reminderDeliveryKey(duplicateJobs[0].id)));
console.log('PASS: variable month lengths, calendar switching, future birth dates, elapsed reminders and deduplication.');

// Annual grids have exactly 12 months, no duplicated adjacent-month days,
// and correct weekday placement, including the first and last supported years.
for(const [y,calendar] of [[1975,'BS'],[2083,'BS'],[2100,'BS'],[1918,'AD'],[2026,'AD'],[2028,'AD'],[2044,'AD']]){
 const cards=c.yearMonths(y,calendar);assert.equal(cards.length,12);
 const all=cards.flatMap(card=>{assert.equal(card.cells.length,42);const dates=card.cells.filter(Boolean);assert.equal(dates.length,c.daysInMonth(y,card.month,calendar));assert.equal(card.cells.findIndex(Boolean),card.start.getDay());for(const d of dates)assert.equal(c.parts(d,calendar).m,card.month);return dates});
 assert.equal(new Set(all.map(iso)).size,all.length);
 assert(all.every((d,i)=>i===0||iso(c.addDays(all[i-1],1))===iso(d)));
}
assert(c.gridDates(c.fromParts(2100,11,1,'BS'),'BS').length>=35);
assert.equal(c.yearMonths(2083,'BS').flatMap(m=>m.cells).filter(d=>d&&c.matches(event,d)).length,1);
const oneTime={...event,year:'2083',repeat:false};
assert.equal(c.yearMonths(2084,'BS').flatMap(m=>m.cells).filter(d=>d&&c.matches(oneTime,d)).length,0);
console.log('PASS: annual calendar month boundaries, weekday alignment, unique days and recurrence matching.');

// One-time events remain available in their original year, with explicit history access.
const at=new Date('2026-12-19T12:00:00Z');
const ended={...event,calendar:'AD',year:'2026',month:11,day:10,repeat:false};
assert.equal(c.eventListEntry(ended,'AD',at).past,true);
assert.equal(c.pastEventLabel(ended,civil('2026-12-10'),at),'9 days ago');
assert.equal(c.eventListEntry({...ended,year:'2025'},'AD',at),null);
assert.equal(c.eventListEntry({...ended,year:'2025'},'AD',at,true).past,true);
assert.equal(c.eventListEntry({...ended,day:25},'AD',at).past,false);
assert.equal(c.eventListEntry({...ended,repeat:true},'AD',at).date.getFullYear(),2027);
const pastBS={...ended,calendar:'BS',year:'2083',month:0,day:1};
assert.equal(c.eventListEntry(pastBS,'BS',at).past,true);
assert.equal(c.eventListEntry({...pastBS,year:'2082'},'BS',at),null);
assert.equal(c.eventMilestone({...event,calendar:'AD',year:'2000',month:11,day:19},civil('2026-12-19')),'Turning 26');
const defaults=c.cleanDefaultTimes({birthday:'02:15',other:'08:00',additional:'10:30'});
assert.equal(c.reminderPreference({...event,reminderPreferences:c.defaultTimePreferences('Birthday',defaults)},c.ON_DAY).time,'02:15');
assert.equal(c.reminderPreference({...event,type:'Anniversary',reminderPreferences:c.defaultTimePreferences('Anniversary',defaults)},c.ON_DAY).time,'08:00');
assert.equal(c.reminderPreference({...event,reminderPreferences:c.defaultTimePreferences('Birthday',defaults)},'1 day before').time,'10:30');
assert.equal(c.reminderPreference(event,c.ON_DAY).time,'00:00');
assert.deepEqual(c.cleanDefaultTimes({birthday:'99:99'}),c.DEFAULT_TIMES);
const backup={...ended,id:'new-backup',name:'Valid import'};
const imported=c.prepareEventImport([backup,{...backup,id:'duplicate'},{...backup,id:'bad-date',day:99},{...event,id:event.id}], [event]);
assert.equal(imported.added.length,1);assert.equal(imported.invalid,1);assert.equal(imported.duplicates,2);
assert.equal(imported.added[0].year,'2026');assert.throws(()=>c.prepareEventImport({},[]));
console.log('PASS: current-year one-time events, older history, milestones, custom defaults and safe backup import.');
const convertedBackup={...backup,id:'new-bs',calendar:'BS',year:'2083',month:7,day:24};
const convertedDate=c.parts(civil('2026-12-10'),'BS');
Object.assign(convertedBackup,{year:String(convertedDate.y),month:convertedDate.m,day:convertedDate.d});
assert.equal(c.prepareEventImport([convertedBackup],[backup]).duplicates,1);

// Celebration motion follows the occurrence's time zone, not reminder time or viewed calendar.
const celebratedDate=civil('2026-12-19');
const celebrationParts=c.parts(celebratedDate,'BS');
const celebrating={...event,year:'',month:celebrationParts.m,day:celebrationParts.d,celebrationZone:'Asia/Kathmandu'};
assert.equal(c.isCelebrationToday(celebrating,celebratedDate,new Date('2026-12-18T18:14:59Z')),false);
assert.equal(c.isCelebrationToday(celebrating,celebratedDate,new Date('2026-12-18T18:15:00Z')),true);
assert.equal(c.isCelebrationToday(celebrating,civil('2026-12-20'),new Date('2026-12-19T00:00:00Z')),false);
assert.equal(c.isCelebrationToday(celebrating,celebratedDate,new Date('2026-12-19T18:15:00Z')),false);
assert.equal(c.isCelebrationToday({...celebrating,calendar:'AD',month:11,day:19,celebrationZone:'America/New_York'},celebratedDate,new Date('2026-12-19T04:59:59Z')),false);
assert.equal(c.isCelebrationToday({...celebrating,calendar:'AD',month:11,day:19,celebrationZone:'America/New_York'},celebratedDate,new Date('2026-12-19T05:00:00Z')),true);
assert.equal(c.isCelebrationToday({...celebrating,repeat:false,year:'2082'},celebratedDate,new Date('2026-12-19T00:00:00Z')),false);
console.log('PASS: celebration icons activate only for the actual event date in its celebration zone.');

// Readable upcoming status honors celebration time and actual calendar months.
const countdownEvent={...ended,repeat:true,year:'2000',celebrationZone:'America/New_York'};
const countdownNow=new Date('2026-12-19T12:00:00Z');
assert.equal(c.eventCountdown(countdownEvent,civil('2026-12-19'),countdownNow),'Today in New York');
assert.equal(c.eventCountdown(countdownEvent,civil('2026-12-20'),countdownNow),'Starts in 17h');
assert.equal(c.eventCountdown(countdownEvent,civil('2026-12-31'),countdownNow),'In 12 days');
assert.equal(c.eventCountdown(countdownEvent,civil('2027-02-22'),countdownNow),'In 2 months');
assert.equal(c.eventCountdown(countdownEvent,civil('2027-12-14'),countdownNow),'In 11 months, 25 days');
assert.equal(c.eventCountdown({...countdownEvent,celebrationZone:'Asia/Kathmandu'},civil('2026-12-19'),new Date('2026-12-18T18:15:00Z')),'Today in Nepal');
console.log('PASS: human-readable countdowns and celebration time zones.');

// Homepage never truncates today's celebrations, even across time zones.
// Other upcoming events fill the five-card preview only if room remains.
const previewDate=civil('2026-12-19'),previewNow=new Date('2026-12-19T12:00:00Z');
const previewRow=(id,date,zone='Asia/Kathmandu')=>{const p=c.parts(date,'AD');return {e:{...event,id,calendar:'AD',month:p.m,day:p.d,year:'',celebrationZone:zone},date}};
const todayRows=Array.from({length:8},(_,i)=>previewRow('today'+i,previewDate,i%2?'America/New_York':'Asia/Kathmandu'));
const futureRows=Array.from({length:4},(_,i)=>previewRow('future'+i,c.addDays(previewDate,i+1)));
let preview=c.homepageEventPreview([...futureRows,...todayRows],previewNow);
assert.equal(preview.visible.length,8);assert.equal(preview.todayCount,8);assert.equal(preview.hiddenCount,4);assert.equal(preview.scroll,true);
assert(preview.visible.every(x=>x.e.id.startsWith('today')));
preview=c.homepageEventPreview([...futureRows,...todayRows.slice(0,2)],previewNow);
assert.deepEqual(preview.visible.map(x=>x.e.id),['today0','today1','future0','future1','future2']);assert.equal(preview.hiddenCount,1);assert.equal(preview.scroll,false);
preview=c.homepageEventPreview([...futureRows,...todayRows.slice(0,5)],previewNow);
assert.equal(preview.visible.length,5);assert.equal(preview.scroll,false);assert.equal(preview.hiddenCount,4);
preview=c.homepageEventPreview(Array.from({length:7},(_,i)=>previewRow('selected'+i,c.addDays(previewDate,3))),previewNow,true);
assert.equal(preview.visible.length,7);assert.equal(preview.hiddenCount,0);assert.equal(preview.scroll,true);
const jobAt=(id,instant,occurrence)=>({id,eventId:id,instant:new Date(instant),occurrence,label:c.ON_DAY,zone:'Asia/Kathmandu'});
const grouped=c.groupReminderDays([jobAt('late','2027-01-17T18:15:00Z','2027-1-18'),jobAt('tomorrow','2026-12-20T14:00:00Z','2026-12-20'),jobAt('early','2027-01-17T14:00:00Z','2027-1-18')],'America/New_York');
assert.deepEqual(grouped.map(g=>g.id),['2026-12-20','2027-1-17']);
assert.deepEqual(grouped.map(g=>g.jobs.map(j=>j.id)),[['tomorrow'],['early','late']]);
console.log('PASS: homepage preview retains every active celebration; reminders group by local notification date.');

// Wide screens fill the available calendar-height preview, without hiding
// active celebrations or changing the mobile five-card limit.
assert.equal(c.homepagePreviewLimit(1900,945),7);
assert.equal(c.homepagePreviewLimit(1440,768),5);
assert.equal(c.homepagePreviewLimit(1920,1080),8);
assert.equal(c.homepagePreviewLimit(390,844),5);
preview=c.homepageEventPreview([...futureRows,...todayRows.slice(0,5)],previewNow,false,c.homepagePreviewLimit(1900,945));
assert.equal(preview.visible.length,7);assert.equal(preview.hiddenCount,2);assert.equal(preview.scroll,false);
preview=c.homepageEventPreview([...futureRows,...todayRows],previewNow,false,c.homepagePreviewLimit(1900,945));
assert.equal(preview.visible.length,8);assert.equal(preview.hiddenCount,4);assert.equal(preview.scroll,true);
console.log('PASS: responsive homepage preview capacity preserves active celebrations.');
