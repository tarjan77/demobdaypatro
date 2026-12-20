import {services,isEnabled,GRACE_MS,requiresRecentAuth,canCancel,publicStatus,Timestamp} from '../server/deletion.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'Method not allowed'});
 if(!isEnabled())return res.status(503).json({enabled:false,error:'Self-service deletion is not available yet.'});
 const token=typeof req.headers.authorization==='string'&&req.headers.authorization.match(/^Bearer (.+)$/)?.[1];
 if(!token)return res.status(401).json({error:'Sign in to continue.'});
 try{
  const {auth,db}=services();let decoded;
  try{decoded=await auth.verifyIdToken(token,true)}catch{return res.status(401).json({error:'Sign in again to continue.'})}
  const ref=db.collection('accountDeletionRequests').doc(decoded.uid);
  if(req.method==='GET')return res.json({enabled:true,request:publicStatus((await ref.get()).data())});
  const now=Date.now();
  const action=req.body?.action;
  if(!['schedule','cancel'].includes(action))return res.status(400).json({error:'Invalid request.'});
  if(requiresRecentAuth(action,decoded.auth_time,now))return res.status(403).json({error:'Confirm your identity and try again.'});
  const result=await db.runTransaction(async tx=>{
   const snap=await tx.get(ref),data=snap.data();
   if(action==='schedule'){
    if(data)return publicStatus(data);
    const request={status:'pending',requestedAt:Timestamp.fromMillis(now),dueAt:Timestamp.fromMillis(now+GRACE_MS)};
    tx.create(ref,request);return publicStatus(request);
   }
   if(!data)return null;
   if(!canCancel(data,now))return false;
   tx.delete(ref);return null;
  });
  if(result===false)return res.status(409).json({error:'The cancellation period has ended.'});
  return res.json({enabled:true,request:result});
 }catch(e){console.error('Account deletion request failed',e.code||'unknown');return res.status(500).json({error:'Unable to complete the request. Try again.'})}
}
