const admin = require("firebase-admin");
const JSZip = require("jszip");
const crypto = require("crypto");

function getAdmin(){
  if(!admin.apps.length){
    const raw=process.env.FIREBASE_SERVICE_ACCOUNT;
    if(!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT belum diatur di Environment Variables.");
    const serviceAccount=JSON.parse(raw);
    admin.initializeApp({credential:admin.credential.cert(serviceAccount)});
  }
  return admin;
}
function response(statusCode,data,origin){
  return {statusCode,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":process.env.ALLOWED_ORIGIN||origin||"*","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"},body:JSON.stringify(data)};
}
function cleanName(v){return String(v||"codex-project").toLowerCase().replace(/[^a-z0-9-]/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"").slice(0,50)||"codex-project";}
function dayKey(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function safeFile(f){return f&&typeof f.path==="string"&&typeof f.content==="string"&&!f.path.includes("..")&&!f.path.startsWith("/")&&f.content.length<12000000;}
exports.handler=async(event)=>{
 const origin=event.headers?.origin||event.headers?.Origin||"";
 if(event.httpMethod==="OPTIONS")return response(204,{},origin);
 if(event.httpMethod!=="POST")return response(405,{error:"Method not allowed."},origin);
 if(process.env.ALLOWED_ORIGIN&&origin!==process.env.ALLOWED_ORIGIN)return response(403,{error:"Origin tidak diizinkan."},origin);
 try{
  const authHeader=event.headers?.authorization||event.headers?.Authorization||"";
  const token=(authHeader.match(/^Bearer\s+(.+)$/i)||[])[1];
  if(!token)return response(401,{error:"Login diperlukan."},origin);
  const fb=getAdmin(),decoded=await fb.auth().verifyIdToken(token),uid=decoded.uid,db=fb.firestore();
  const body=JSON.parse(event.body||"{}"),action=String(body.action||"");
  const userRef=db.collection("deploymentUsers").doc(uid);
  const usageRef=db.collection("deploymentUsage").doc(`${uid}_${dayKey()}`);
  if(action==="pro_verify"){
   const snap=await userRef.get(),state=snap.exists?snap.data():{};
   if(state.proLockedUntil&&state.proLockedUntil.toMillis()>Date.now())return response(429,{error:"Verifikasi dikunci selama 12 jam. Coba lagi nanti."},origin);
   const keys=String(process.env.DEPLOYMENT_PRO_KEYS||"").split(",").map(x=>x.trim()).filter(Boolean);
   if(!keys.length)return response(503,{error:"DEPLOYMENT_PRO_KEYS belum dikonfigurasi di server."},origin);
   const key=String(body.key||"");
   if(keys.some(k=>crypto.timingSafeEqual(crypto.createHash("sha256").update(k).digest(),crypto.createHash("sha256").update(key).digest())&&key===k)){
    await userRef.set({proEnabled:true,proActivatedAt:admin.firestore.FieldValue.serverTimestamp(),proAttempts:0,proLockedUntil:null},{merge:true});
    return response(200,{success:true,message:"DEPLOYMENT PRO aktif. Kuota sekarang 100 deployment per hari."},origin);
   }
   const attempts=(Number(state.proAttempts)||0)+1,locked=attempts>=2;
   await userRef.set({proAttempts:locked?0:attempts,proLockedUntil:locked?admin.firestore.Timestamp.fromMillis(Date.now()+12*60*60*1000):null},{merge:true});
   return response(401,{error:locked?"Dua percobaan salah. Verifikasi dikunci selama 12 jam.":"Key salah. Sisa percobaan: 1."},origin);
  }
  const userSnap=await userRef.get(),pro=!!(userSnap.exists&&userSnap.data().proEnabled),limit=pro?100:10;
  if(action==="history"){
   const [usageSnap,historySnap]=await Promise.all([usageRef.get(),userRef.collection("history").orderBy("createdAt","desc").limit(50).get()]);
   const history=historySnap.docs.map(d=>{const x=d.data();return {id:d.id,platform:x.platform,name:x.name,url:x.url,status:x.status,projectId:x.projectId,siteId:x.siteId,deployId:x.deployId,createdAtLabel:x.createdAt?.toDate?.().toLocaleString("id-ID")||"Recently"};});
   return response(200,{history,pro,limit,used:usageSnap.exists?(usageSnap.data().count||0):0},origin);
  }
  if(action==="deploy"){
   const platform=String(body.platform||"").toLowerCase(),name=cleanName(body.name),files=Array.isArray(body.files)?body.files:[],operation=String(body.operation||"publish");
   let targetId=String(body.projectId||body.siteId||"");
   if(!["vercel","netlify"].includes(platform)||!["publish","redeploy"].includes(operation)||!files.length||files.length>300||files.some(f=>!safeFile(f)))return response(400,{error:"Platform atau daftar file tidak valid."},origin);
   if(operation==="redeploy"){
    const historyId=String(body.historyId||"");
    if(!historyId)return response(403,{error:"Riwayat project tidak valid."},origin);
    const owned=await userRef.collection("history").doc(historyId).get();
    if(!owned.exists||owned.data().platform!==platform)return response(403,{error:"Project ini bukan bagian dari riwayat akun kamu."},origin);
    const record=owned.data();
    body.projectId=record.projectId||"";body.siteId=record.siteId||"";targetId=String((platform==="vercel"?record.projectId:record.siteId)||"");
   }
   const total=files.reduce((n,f)=>n+Buffer.byteLength(f.content,"base64"),0);
   if(total>3*1024*1024)return response(413,{error:"Project melebihi batas upload 3 MB pada endpoint serverless ini. Kurangi ukuran project lalu coba lagi."},origin);
   let result={},providerToken=platform==="vercel"?process.env.VERCEL_TOKEN:process.env.NETLIFY_TOKEN;
   if(!providerToken)return response(503,{error:`${platform.toUpperCase()}_TOKEN belum diatur di Environment Variables.`},origin);
   await db.runTransaction(async tx=>{
    const us=await tx.get(usageRef),count=us.exists?(us.data().count||0):0;
    if(count>=limit)throw new Error(`Batas ${limit} deployment hari ini sudah tercapai.`);
    tx.set(usageRef,{uid,day:dayKey(),count:count+1,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true});
   });
   if(platform==="netlify"){
    const zip=new JSZip();files.forEach(f=>zip.file(f.path,Buffer.from(f.content,"base64")));
    const zipBuffer=await zip.generateAsync({type:"nodebuffer",compression:"DEFLATE",compressionOptions:{level:6}});
    let r,site={};
    if(operation==="redeploy"&&targetId){r=await fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(targetId)}`,{headers:{Authorization:`Bearer ${providerToken}`}});site=await r.json().catch(()=>({}));if(!r.ok)return response(r.status,{error:site.message||"Site Netlify tidak ditemukan."},origin);}
    else{r=await fetch("https://api.netlify.com/api/v1/sites",{method:"POST",headers:{Authorization:`Bearer ${providerToken}`,"Content-Type":"application/json"},body:JSON.stringify({name})});site=await r.json().catch(()=>({}));if(!r.ok&&r.status!==422)return response(r.status,{error:site.message||"Gagal membuat site Netlify."},origin);if(!site.id){const list=await fetch("https://api.netlify.com/api/v1/sites?filter=all",{headers:{Authorization:`Bearer ${providerToken}`}});const sites=await list.json().catch(()=>[]);site=Array.isArray(sites)?sites.find(x=>x.name===name):null;}}
    if(!site?.id)return response(502,{error:"Site Netlify tidak ditemukan setelah dibuat."},origin);
    r=await fetch(`https://api.netlify.com/api/v1/sites/${site.id}/deploys`,{method:"POST",headers:{Authorization:`Bearer ${providerToken}`,"Content-Type":"application/zip"},body:zipBuffer});
    const d=await r.json().catch(()=>({}));if(!r.ok)return response(r.status,{error:d.message||"Upload Netlify gagal."},origin);
    result={platform,name:site.name,url:site.ssl_url||site.url||`https://${site.name}.netlify.app`,siteId:site.id,deployId:d.id,status:d.state||"building"};
   }else{
    const payload={name,files:files.map(f=>({file:f.path.replace(/^\/+/,""),data:f.content,encoding:"base64"})),projectSettings:{framework:null}};
    if(operation==="redeploy"&&targetId)payload.projectId=targetId;
    const r=await fetch("https://api.vercel.com/v13/deployments",{method:"POST",headers:{Authorization:`Bearer ${providerToken}`,"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const d=await r.json().catch(()=>({}));if(!r.ok)return response(r.status,{error:d.error?.message||"Vercel deployment gagal."},origin);
    result={platform,name:d.name||name,url:d.url?`https://${d.url}`:"",projectId:d.projectId||"",deployId:d.id,status:d.readyState||"building"};
   }
   const historyRef=userRef.collection("history").doc();
   await historyRef.set({...result,uid,createdAt:admin.firestore.FieldValue.serverTimestamp()});
   return response(200,{...result,historyId:historyRef.id,success:true},origin);
  }
  if(action==="rename"){
   const platform=String(body.platform||""),name=cleanName(body.name),historyId=String(body.historyId||"");
   const historyRef=userRef.collection("history").doc(historyId),historyDoc=await historyRef.get();
   if(!historyId||!historyDoc.exists||historyDoc.data().platform!==platform)return response(403,{error:"Project ini bukan bagian dari riwayat akun kamu."},origin);
   const id=String(platform==="vercel"?historyDoc.data().projectId:historyDoc.data().siteId);
   const providerToken=platform==="vercel"?process.env.VERCEL_TOKEN:process.env.NETLIFY_TOKEN;
   if(!providerToken||!id)return response(400,{error:"Project ID atau token provider tidak tersedia."},origin);
   const endpoint=platform==="vercel"?`https://api.vercel.com/v9/projects/${encodeURIComponent(id)}`:`https://api.netlify.com/api/v1/sites/${encodeURIComponent(id)}`;
   const r=await fetch(endpoint,{method:"PATCH",headers:{Authorization:`Bearer ${providerToken}`,"Content-Type":"application/json"},body:JSON.stringify({name})});
   const d=await r.json().catch(()=>({}));if(!r.ok)return response(r.status,{error:d.message||d.error?.message||"Rename gagal."},origin);
   await historyRef.set({name,url:d.ssl_url||d.url||(d.targets?.production?.url?`https://${d.targets.production.url}`:undefined),updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true}).catch(()=>{});
   return response(200,{success:true,name:d.name||name},origin);
  }
  if(action==="secret"){
   const platform=String(body.platform||""),historyId=String(body.historyId||""),key=String(body.key||""),value=String(body.value||"");
   const historyDoc=historyId?await userRef.collection("history").doc(historyId).get():null;
   if(!["vercel","netlify"].includes(platform)||!historyDoc?.exists||historyDoc.data().platform!==platform||!/^[A-Za-z_][A-Za-z0-9_]{0,99}$/.test(key)||!value)return response(400,{error:"Project, nama key, atau value tidak valid."},origin);
   const id=String(historyDoc.data().projectId||historyDoc.data().siteId||"");
   if(!id)return response(400,{error:"Project ID tidak tersedia di riwayat."},origin);
   const providerToken=platform==="vercel"?process.env.VERCEL_TOKEN:process.env.NETLIFY_TOKEN;
   let endpoint,method="POST",payload;
   if(platform==="vercel"){endpoint=`https://api.vercel.com/v10/projects/${encodeURIComponent(id)}/env`;payload={key,value,type:"encrypted",target:["production","preview","development"]};}
   else{endpoint=`https://api.netlify.com/api/v1/accounts/${encodeURIComponent(process.env.NETLIFY_ACCOUNT_ID||"")}/env`;payload={key,values:[{value,context:"all"}],scopes:["builds","functions","runtime"]};}
   const r=await fetch(endpoint,{method,headers:{Authorization:`Bearer ${providerToken}`,"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const d=await r.json().catch(()=>({}));if(!r.ok)return response(r.status,{error:d.message||d.error?.message||"Gagal menyimpan environment secret."},origin);
   return response(200,{success:true,message:"Environment variable tersimpan di provider."},origin);
  }
  
  return response(400,{error:"Action tidak dikenal."},origin);
 }catch(e){return response(400,{error:e.message||"Deployment error."},event.headers?.origin||"");}
};
