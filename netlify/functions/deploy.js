
const NETLIFY_ACCOUNT_ID = process.env.NETLIFY_ACCOUNT_ID || "";
const VERCEL_TOKEN = process.env.VERCEL_TOKEN || "";
const NETLIFY_TOKEN = process.env.NETLIFY_TOKEN || "";

exports.handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin || "";
  if (event.httpMethod === "OPTIONS") return reply(204, {}, origin);
  if (event.httpMethod !== "POST") return reply(405, {error:"Method not allowed."}, origin);
  try {
    const allowed = process.env.ALLOWED_ORIGIN;
    if (!allowed || origin !== allowed) return reply(403,{error:"Origin tidak diizinkan."},origin);
    if (!process.env.FIREBASE_API_KEY || !process.env.DEPLOY_ADMIN_UID) {
      return reply(503,{error:"Konfigurasi Firebase atau DEPLOY_ADMIN_UID belum dipasang di server."},origin);
    }
    const auth = event.headers?.authorization || event.headers?.Authorization || "";
    const token = auth.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return reply(401,{error:"Login diperlukan."},origin);
    const verified = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(process.env.FIREBASE_API_KEY)}`,{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:token})
    });
    const account = await verified.json().catch(()=>({}));
    const uid = account.users?.[0]?.localId;
    if (!verified.ok || !uid) return reply(401,{error:"Sesi login tidak valid."},origin);
    if (uid !== process.env.DEPLOY_ADMIN_UID) return reply(403,{error:"Akun ini tidak memiliki izin mengelola deployment."},origin);

    const body = JSON.parse(event.body || "{}");
    const platform = String(body.platform || "").toLowerCase();
    const action = String(body.action || "");
    if (!["vercel","netlify","codex"].includes(platform)) return reply(400,{error:"Provider tidak valid."},origin);
    if (platform === "codex") return reply(501,{error:"CODEX Hosting belum dikonfigurasi. Diperlukan server hosting, wildcard DNS *.codex.my.id, SSL, dan routing project."},origin);

    const providerToken = platform === "vercel" ? VERCEL_TOKEN : NETLIFY_TOKEN;
    if (!providerToken) return reply(503,{error:`Server belum memiliki ${platform.toUpperCase()}_TOKEN.`},origin);
    const headers = {Authorization:`Bearer ${providerToken}`,"Content-Type":"application/json"};
    const api = platform === "vercel" ? "https://api.vercel.com" : "https://api.netlify.com/api/v1";
    const projectId = String(body.projectId || "").trim();
    const name = safeName(body.name || "codex-web-project");

    if (action === "list-projects") {
      const r = platform === "vercel"
        ? await fetch(`${api}/v9/projects?limit=100`,{headers})
        : await fetch(`${api}/sites?per_page=100`,{headers});
      const d = await r.json().catch(()=>({}));
      if (!r.ok) return reply(r.status,{error:providerError(d,platform)},origin);
      const raw = platform === "vercel" ? (d.projects || []) : (Array.isArray(d) ? d : []);
      const projects = raw.map(p=>({
        id: platform === "vercel" ? p.id : p.id,
        name:p.name || p.id,
        url:platform === "vercel" ? (p.targets?.production?.url ? `https://${p.targets.production.url}` : "") : (p.ssl_url || p.url || "")
      }));
      return reply(200,{projects},origin);
    }

    if (action === "rename") {
      if (!projectId) return reply(400,{error:"Pilih project terlebih dahulu."},origin);
      const endpoint = platform === "vercel" ? `${api}/v9/projects/${encodeURIComponent(projectId)}` : `${api}/sites/${encodeURIComponent(projectId)}`;
      const r = await fetch(endpoint,{method:"PATCH",headers,body:JSON.stringify({name})});
      const d = await r.json().catch(()=>({}));
      if (!r.ok) return reply(r.status,{error:providerError(d,platform)},origin);
      return reply(200,{message:"Nama project berhasil diubah.",url:platform==="vercel"?(d.targets?.production?.url?`https://${d.targets.production.url}`:""):(d.ssl_url||d.url||""),project:{id:d.id,name:d.name,url:d.ssl_url||d.url||""}},origin);
    }

    if (action === "deploy" || action === "edit") {
      const files = Array.isArray(body.files) ? body.files.slice(0,30) : [];
      if (!files.length) return reply(400,{error:"Upload ZIP source project terlebih dahulu."},origin);
      if (files.some(f=>!f||typeof f.path!=="string"||typeof f.content!=="string"||f.content.length>500000||f.path.startsWith("/")||f.path.split("/").includes("..")||f.path.includes("\\"))) {
        return reply(400,{error:"File project tidak valid. Maksimal 30 file dan 500 KB per file."},origin);
      }
      if (platform === "netlify") {
        let site;
        if (projectId) {
          const r=await fetch(`${api}/sites/${encodeURIComponent(projectId)}`,{headers});
          site=await r.json().catch(()=>({}));
          if(!r.ok)return reply(r.status,{error:providerError(site,platform)},origin);
        } else {
          const r=await fetch(`${api}/sites`,{method:"POST",headers,body:JSON.stringify({name})});
          site=await r.json().catch(()=>({}));
          if(!r.ok)return reply(r.status,{error:providerError(site,platform)},origin);
        }
        const archive=await makeZip(files);
        const deploy=await fetch(`${api}/sites/${encodeURIComponent(site.id)}/deploys`,{method:"POST",headers:{Authorization:`Bearer ${providerToken}`,"Content-Type":"application/zip"},body:archive});
        const result=await deploy.json().catch(()=>({}));
        if(!deploy.ok)return reply(deploy.status,{error:providerError(result,platform)},origin);
        return reply(200,{message:"Deployment Netlify berhasil dikirim.",url:site.ssl_url||site.url||`https://${site.name}.netlify.app`,project:{id:site.id,name:site.name,url:site.ssl_url||site.url||""}},origin);
      }
      const payload={name,files:files.map(f=>({file:f.path.replace(/^\/+/,""),data:Buffer.from(f.content,"utf8").toString("base64"),encoding:"base64"})),projectSettings:{framework:null}};
      if(projectId)payload.projectId=projectId;
      const r=await fetch(`${api}/v13/deployments`,{method:"POST",headers,body:JSON.stringify(payload)});
      const d=await r.json().catch(()=>({}));
      if(!r.ok)return reply(r.status,{error:providerError(d,platform)},origin);
      return reply(200,{message:"Deployment Vercel berhasil dikirim.",url:d.url?`https://${d.url}`:"",project:{id:d.projectId||projectId,name:d.name||name,url:d.url?`https://${d.url}`:""}},origin);
    }

    if (["list-secrets","set-secret","delete-secret"].includes(action)) {
      if(!projectId)return reply(400,{error:"Pilih project terlebih dahulu."},origin);
      const key=String(body.key||"").trim();
      if(action!=="list-secrets"&&!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key))return reply(400,{error:"Nama key tidak valid."},origin);
      if(platform==="vercel") {
        const base=`${api}/v10/projects/${encodeURIComponent(projectId)}/env`;
        if(action==="list-secrets"){
          const r=await fetch(base,{headers});const d=await r.json().catch(()=>({}));
          if(!r.ok)return reply(r.status,{error:providerError(d,platform)},origin);
          return reply(200,{secrets:(d.envs||[]).map(x=>({key:x.key,id:x.id}))},origin);
        }
        if(action==="set-secret"){
          const value=String(body.value||"");
          if(!value||value.length>10000)return reply(400,{error:"Nilai secret kosong atau terlalu panjang."},origin);
          const r=await fetch(`${base}?upsert=true`,{method:"POST",headers,body:JSON.stringify([{key,value,type:"sensitive",visibility:"secret",target:["production","preview","development"]}])});
          const d=await r.json().catch(()=>({}));
          if(!r.ok)return reply(r.status,{error:providerError(d,platform)},origin);
          return reply(200,{message:"Secret tersimpan."},origin);
        }
        const list=await fetch(base,{headers});const d=await list.json().catch(()=>({}));
        const item=(d.envs||[]).find(x=>x.key===key);
        if(!item)return reply(404,{error:"Key tidak ditemukan."},origin);
        const r=await fetch(`${api}/v9/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(item.id)}`,{method:"DELETE",headers});
        if(!r.ok){const e=await r.json().catch(()=>({}));return reply(r.status,{error:providerError(e,platform)},origin);}
        return reply(200,{message:"Secret dihapus."},origin);
      }
      if(!NETLIFY_ACCOUNT_ID)return reply(503,{error:"NETLIFY_ACCOUNT_ID belum dipasang di server."},origin);
      const base=`${api}/accounts/${encodeURIComponent(NETLIFY_ACCOUNT_ID)}/env`;
      if(action==="list-secrets"){
        const r=await fetch(`${base}?site_id=${encodeURIComponent(projectId)}`,{headers});
        const d=await r.json().catch(()=>[]);
        if(!r.ok)return reply(r.status,{error:providerError(d,platform)},origin);
        return reply(200,{secrets:(Array.isArray(d)?d:[]).map(x=>({key:x.key}))},origin);
      }
      if(action==="set-secret"){
        const value=String(body.value||"");
        if(!value||value.length>10000)return reply(400,{error:"Nilai secret kosong atau terlalu panjang."},origin);
        const r=await fetch(`${base}?site_id=${encodeURIComponent(projectId)}`,{method:"POST",headers,body:JSON.stringify([{key,values:[{value,context:"all"}],is_secret:true}])});
        const d=await r.json().catch(()=>({}));
        if(!r.ok)return reply(r.status,{error:providerError(d,platform)},origin);
        return reply(200,{message:"Secret tersimpan."},origin);
      }
      const r=await fetch(`${base}/${encodeURIComponent(key)}?site_id=${encodeURIComponent(projectId)}`,{method:"DELETE",headers});
      if(!r.ok){const d=await r.json().catch(()=>({}));return reply(r.status,{error:providerError(d,platform)},origin);}
      return reply(200,{message:"Secret dihapus."},origin);
    }
    return reply(400,{error:"Action tidak dikenal."},origin);
  } catch(error) {
    console.error("Deploy API error:",error);
    return reply(500,{error:"Terjadi kesalahan pada deployment server."},event.headers?.origin||"");
  }
};

function safeName(value){return String(value).toLowerCase().replace(/[^a-z0-9-]/g,"-").replace(/-+/g,"-").replace(/^-+|-+$/g,"").slice(0,48)||"codex-web-project";}
function providerError(data,platform){return platform==="vercel"?(data.error?.message||data.message||"Vercel API gagal."):(data.message||data.error||"Netlify API gagal.");}
function reply(statusCode,data,origin){return {statusCode,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":process.env.ALLOWED_ORIGIN||origin||"null","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"},body:statusCode===204?"":JSON.stringify(data)};}

async function makeZip(files) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;

    for (let k = 0; k < 8; k++) {
      c = (c & 1)
        ? (0xedb88320 ^ (c >>> 1))
        : (c >>> 1);
    }

    return c >>> 0;
  });

  const crc32 = b => {
    let c = 0xffffffff;

    for (const x of b) {
      c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
    }

    return (c ^ 0xffffffff) >>> 0;
  };

  const chunks = [];
  const central = [];
  let offset = 0;

  const enc = new TextEncoder();

  for (const f of files) {
    const name = enc.encode(
      String(f.path).replace(/^\/+/, "")
    );

    const data = enc.encode(f.content);
    const crc = crc32(data);

    const local = new Uint8Array(
      30 + name.length + data.length
    );

    const v = new DataView(local.buffer);

    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, data.length, true);
    v.setUint32(22, data.length, true);
    v.setUint16(26, name.length, true);

    local.set(name, 30);
    local.set(data, 30 + name.length);

    chunks.push(local);

    const cd = new Uint8Array(46 + name.length);
    const d = new DataView(cd.buffer);

    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, data.length, true);
    d.setUint32(24, data.length, true);
    d.setUint16(28, name.length, true);
    d.setUint32(42, offset, true);

    cd.set(name, 46);
    central.push(cd);

    offset += local.length;
  }

  const centralSize = central.reduce(
    (n, x) => n + x.length,
    0
  );

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);

  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, central.length, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  return Buffer.concat(
    [...chunks, ...central, end].map(x => Buffer.from(x))
  );
}
