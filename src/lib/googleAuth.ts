import {getRedirectResult,GoogleAuthProvider,signInWithPopup,signInWithRedirect} from 'firebase/auth';
import {auth,sameOriginGoogleAuth} from './firebase';

const redirectMarker='bp-google-redirect';
export const canUseGoogleRedirect = sameOriginGoogleAuth;
const errorCode=(error:unknown)=>(error as {code?:string})?.code;

function markRedirect(active:boolean){
  try{
    if(active)sessionStorage.setItem(redirectMarker,'1');
    else sessionStorage.removeItem(redirectMarker);
  }catch{/* Storage may be disabled; Firebase will report any auth failure. */}
}

async function redirect(){
  markRedirect(true);
  try{await signInWithRedirect(auth,new GoogleAuthProvider())}
  catch(error){markRedirect(false);throw error}
}

/** Launched directly from a click; never retry intentionally cancelled popups. */
export async function continueWithGoogle(forceRedirect=false):Promise<void>{
  const mobile=window.matchMedia('(pointer: coarse)').matches;
  if(canUseGoogleRedirect&&(forceRedirect||mobile))return redirect();
  try{await signInWithPopup(auth,new GoogleAuthProvider())}
  catch(error){
    if(canUseGoogleRedirect&&errorCode(error)==='auth/popup-blocked')return redirect();
    throw error;
  }
}

// A single consumer promise supports React remounts without consuming a result twice.
let pending:ReturnType<typeof getRedirectResult>|undefined;
export function finishGoogleRedirect(){
  if(!canUseGoogleRedirect)return Promise.resolve(null);
  if(!pending){
    let expected=false;
    try{expected=sessionStorage.getItem(redirectMarker)==='1'}catch{}
    pending=getRedirectResult(auth).then(result=>{
      if(expected&&!result&&!auth.currentUser)throw Object.assign(new Error('Redirect not completed'),{code:'auth/redirect-incomplete'});
      return result;
    }).finally(()=>markRedirect(false));
  }
  return pending;
}
