import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildSync } from 'esbuild';
const bundle=buildSync({stdin:{contents:"export * from './src/lib/calendar.ts'; export * from './src/lib/reminders.ts';",resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',write:false}).outputFiles[0].text;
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
