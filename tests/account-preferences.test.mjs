import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './src/lib/accountPreferences.ts'; export * from './src/lib/sampleEvents.ts'; export * from './src/lib/eventPages.ts';",resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',write:false,plugins:[{name:'mock-firebase',setup(b){
 b.onResolve({filter:/^firebase\/firestore$|^\.\/firebase$/},args=>({path:args.path,namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:args.path==='firebase/firestore'?'export const doc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},setDoc=()=>{};':'export const db={},auth={};'}));
}}]});
const m=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
assert.deepEqual(m.cleanAccountPreferences(null),{calendar:'BS',reminders:['1 day before','On the day'],times:{birthday:'00:00',other:'07:00',additional:'09:00'}});
assert.deepEqual(m.cleanAccountPreferences({calendar:'AD',reminders:['1 day before','unknown','1 day before'],times:{birthday:'23:59',other:'24:00',additional:'10:05'}}),{calendar:'AD',reminders:['1 day before'],times:{birthday:'23:59',other:'07:00',additional:'10:05'}});
const sample={id:'sample0',name:'Mom',type:'Birthday',calendar:'AD',month:1,day:10,year:'',repeat:true,reminders:[],notes:m.SAMPLE_NOTE};
assert.equal(m.isSampleEvent(sample),true);
assert.equal(m.isSampleEvent(m.editableSample(sample)),false);
assert.equal(m.isSampleEvent({...sample,id:'real'}),false);
assert.equal(sample.notes,m.SAMPLE_NOTE);
const real=m.editableSample(sample);
const copy=m.prepareEventImport([sample,real].filter(e=>!m.isSampleEvent(e)),[]);
assert.equal(copy.added.length,1);
assert.equal(m.prepareEventImport(copy.added,copy.added).duplicates,1);
console.log('PASS: preferences validation, untouched sample exclusion, edited sample preservation, duplicate protection.');
