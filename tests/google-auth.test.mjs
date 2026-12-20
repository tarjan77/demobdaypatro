import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({
  entryPoints:['src/lib/googleAuth.ts'],bundle:true,write:false,format:'esm',
  plugins:[{name:'mock-firebase',setup(b){
    b.onResolve({filter:/^firebase\/auth$|^\.\/firebase$/},args=>({path:args.path,namespace:'auth-test'}));
    b.onLoad({filter:/.*/,namespace:'auth-test'},args=>({contents:args.path==='firebase/auth'
      ? 'export class GoogleAuthProvider{};export const signInWithPopup=(...a)=>globalThis.mock.popup(...a);export const signInWithRedirect=(...a)=>globalThis.mock.redirect(...a);export const getRedirectResult=(...a)=>globalThis.mock.result(...a)'
      : 'export const auth=globalThis.mock.auth;export const sameOriginGoogleAuth=globalThis.mock.sameOrigin'}));
  }}]
});
let serial=0;
async function scenario({mobile=false,sameOrigin=true,popupError,redirectResult=null,marker=false}={}){
  const calls=[];
  const storage=new Map(marker?[['bp-google-redirect','1']]:[]);
  globalThis.sessionStorage={setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k),getItem:k=>storage.get(k)};
  globalThis.window={matchMedia:()=>({matches:mobile})};
  globalThis.mock={sameOrigin,auth:{currentUser:null},popup:async()=>{calls.push('popup');if(popupError)throw {code:popupError}},redirect:async()=>{calls.push('redirect')},result:async()=>{calls.push('result');return redirectResult}};
  const module=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text+'\n// '+serial++).toString('base64'));
  return {module,calls,storage};
}
let t=await scenario();await t.module.continueWithGoogle();assert.deepEqual(t.calls,['popup']);
t=await scenario({popupError:'auth/popup-blocked'});await t.module.continueWithGoogle();assert.deepEqual(t.calls,['popup','redirect']);assert.equal(t.storage.get('bp-google-redirect'),'1');
t=await scenario({mobile:true});await t.module.continueWithGoogle();assert.deepEqual(t.calls,['redirect']);
t=await scenario();await t.module.continueWithGoogle(true);assert.deepEqual(t.calls,['redirect']);
t=await scenario({popupError:'auth/popup-closed-by-user'});await assert.rejects(t.module.continueWithGoogle(),{code:'auth/popup-closed-by-user'});assert.deepEqual(t.calls,['popup']);
t=await scenario({sameOrigin:false,popupError:'auth/popup-blocked'});await assert.rejects(t.module.continueWithGoogle(),{code:'auth/popup-blocked'});assert.deepEqual(t.calls,['popup']);
t=await scenario({marker:true,redirectResult:{user:{emailVerified:true}}});assert.equal((await t.module.finishGoogleRedirect()).user.emailVerified,true);await t.module.finishGoogleRedirect();assert.deepEqual(t.calls,['result']);assert.equal(t.storage.has('bp-google-redirect'),false);
t=await scenario({marker:true});await assert.rejects(t.module.finishGoogleRedirect(),{code:'auth/redirect-incomplete'});assert.equal(t.storage.has('bp-google-redirect'),false);
console.log('PASS: desktop popup, blocked popup fallback, mobile redirect, explicit redirect, cancellation, unsupported origin, redirect completion and missing result.');
