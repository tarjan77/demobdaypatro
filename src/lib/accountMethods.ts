import {EmailAuthProvider,GoogleAuthProvider,linkWithPopup,reauthenticateWithCredential,reauthenticateWithPopup,updatePassword,type User} from 'firebase/auth';
import {auth} from './firebase';

export function signInMethods(user:Pick<User,'providerData'>){
 return {google:user.providerData.find(p=>p.providerId==='google.com'),password:user.providerData.some(p=>p.providerId==='password')};
}
function requireAccount(user:User){
 if(auth.currentUser?.uid!==user.uid)throw {code:'auth/user-mismatch'};
 if(!user.emailVerified||!user.email)throw {code:'auth/email-not-verified'};
}
function googleProvider(email:string){
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters({login_hint:email,prompt:'select_account'});
 return provider;
}
export async function setAccountPassword(user:User,newPassword:string,confirmation:string,currentPassword:string){
 requireAccount(user);
 if(newPassword.length<6)throw {code:'auth/weak-password'};
 if(newPassword!==confirmation)throw {code:'auth/password-mismatch'};
 const methods=signInMethods(user);
 if(methods.password){
  if(!currentPassword)throw {code:'auth/missing-current-password'};
  await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email!,currentPassword));
 }else if(methods.google){
  await reauthenticateWithPopup(user,googleProvider(methods.google.email||user.email!));
 }else throw {code:'auth/operation-not-allowed'};
 requireAccount(user);
 // Updating credentials on this user preserves the UID and the Firestore events.
 await updatePassword(user,newPassword);
 await user.reload();
 return signInMethods(user);
}
export async function connectGoogle(user:User){
 requireAccount(user);
 if(signInMethods(user).google)return signInMethods(user);
 await linkWithPopup(user,googleProvider(user.email!));
 requireAccount(user);
 await user.reload();
 return signInMethods(user);
}
