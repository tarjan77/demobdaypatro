import {services,isEnabled,cronAuthorized,processRequest,Timestamp} from '../server/deletion.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).end();
 if(!cronAuthorized(req.headers.authorization,process.env.CRON_SECRET))return res.status(401).end();
 if(!isEnabled())return res.status(503).end();
 try{
  const {auth,db}=services(),now=Date.now();
  const requests=await db.collection('accountDeletionRequests').where('dueAt','<=',Timestamp.fromMillis(now)).orderBy('dueAt').limit(25).get();
  let processed=0,failed=0;
  for(const doc of requests.docs){try{if(await processRequest(db,auth,doc.ref,now))processed++}catch(e){failed++;console.error('Account cleanup failed',e.code||'unknown')}}
  return res.status(failed?500:200).json({processed,failed});
 }catch(e){console.error('Account cleanup job failed',e.code||'unknown');return res.status(500).end()}
}
