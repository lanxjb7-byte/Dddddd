import {draw} from './icons.js';
const [firebase, builder] = await Promise.all([
  import('./firebase.js').catch(()=>null),
  import('./builder-block.js').catch(()=>null)
]);
const {auth,db,authApi,dbApi}=firebase || {};
const {createCloudApk,getApkDownloadUrl}=builder || {};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const defaultState = { xp: 0, completed: [], bestExam: 0 };
let state = {...defaultState};
let currentUser = null;
let authMode = "login";
let currentTrack = "HTML";
let activeExam = null;
let toastTimer;

const lessons = {
 HTML:[
  ["Apa itu HTML?","Memahami fungsi HTML sebagai kerangka halaman web.","HTML adalah bahasa markup untuk menyusun konten halaman. Tag memberi arti pada elemen seperti judul, paragraf, gambar, dan tautan.","<h1>Judul halaman</h1>\n<p>Ini paragraf pertamaku.</p>"],
  ["Struktur dokumen","Mengenal kerangka dasar dokumen HTML.","Dokumen HTML biasanya memiliki doctype, html, head, dan body. Metadata berada di head, sedangkan konten terlihat berada di body.","<!doctype html>\n<html lang=\"id\">\n<head><title>Web Saya</title></head>\n<body><h1>Halo!</h1></body>\n</html>"],
  ["Heading dan paragraf","Membuat judul dan teks yang terstruktur.","Gunakan h1 sampai h6 untuk heading. Gunakan p untuk paragraf. Pilih heading berdasarkan struktur, bukan sekadar ukuran.","<h1>Judul Utama</h1>\n<h2>Subjudul</h2>\n<p>Konten halaman.</p>"],
  ["Link dan gambar","Menambahkan tautan dan gambar.","Tag a menggunakan href untuk tujuan tautan. Tag img menggunakan src dan alt untuk menampilkan gambar dengan teks alternatif.","<a href=\"https://example.com\">Kunjungi situs</a>\n<img src=\"gambar.jpg\" alt=\"Pemandangan\">"],
  ["List dan form","Membuat daftar dan formulir sederhana.","ul membuat daftar tidak berurutan, ol membuat daftar berurutan, dan form mengelompokkan input pengguna.","<ul><li>HTML</li><li>CSS</li></ul>\n<form><input placeholder=\"Nama\"><button>Kirim</button></form>"]
 ],
 CSS:[
  ["Apa itu CSS?","Memahami cara CSS mengatur tampilan halaman.","CSS mengatur warna, ukuran, jarak, layout, dan tampilan elemen HTML. CSS dapat ditulis pada file terpisah lalu dihubungkan melalui link.","h1 { color: purple; }\n.card { padding: 20px; }"],
  ["Selector dan warna","Memilih elemen dan mengatur warna.","Selector elemen memilih tag, selector class diawali titik, dan selector id diawali pagar. Properti color mengatur warna teks.","p { color: #333; }\n.highlight { color: #9b70ff; }"],
  ["Box model","Memahami content, padding, border, dan margin.","Setiap elemen berbentuk kotak. Padding adalah ruang di dalam border, margin adalah jarak di luar border. box-sizing:border-box memudahkan pengukuran.","* { box-sizing: border-box; }\n.card { padding: 20px; margin: 12px; border: 1px solid #ddd; }"],
  ["Flexbox","Menyusun elemen dalam baris atau kolom.","display:flex mengaktifkan flexbox. Gunakan justify-content untuk sumbu utama dan align-items untuk sumbu silang.",".container { display:flex; justify-content:center; align-items:center; gap:12px; }"],
  ["Responsive design","Membuat tampilan menyesuaikan ukuran layar.","Media query menerapkan aturan CSS pada kondisi tertentu, misalnya lebar layar ponsel.","@media (max-width:600px) {\n  .container { flex-direction: column; }\n}"]
 ],
 JavaScript:[
  ["Apa itu JavaScript?","Mengenal JavaScript sebagai bahasa interaktif di web.","JavaScript membuat halaman merespons tindakan pengguna, mengolah data, dan memperbarui konten tanpa memuat ulang halaman.","const nama = \"Coders\";\nconsole.log(\"Halo \" + nama);"],
  ["Variabel dan tipe data","Menyimpan nilai dengan let dan const.","Gunakan const untuk nilai yang tidak akan di-assign ulang dan let untuk nilai yang bisa berubah. Tipe dasar termasuk string, number, boolean, null, dan undefined.","const nama = \"Raka\";\nlet skor = 10;\nskor = skor + 5;"],
  ["Kondisi","Membuat keputusan dengan if dan else.","Kondisi menjalankan blok kode berdasarkan nilai boolean. Operator perbandingan seperti === membandingkan nilai dan tipe.","const nilai = 85;\nif (nilai >= 75) {\n  console.log(\"Lulus\");\n} else {\n  console.log(\"Belajar lagi\");\n}"],
  ["Function","Membuat blok kode yang bisa digunakan kembali.","Function menerima parameter dan dapat mengembalikan nilai menggunakan return.","function tambah(a, b) {\n  return a + b;\n}\nconsole.log(tambah(3, 4));"],
  ["DOM dan event","Mengubah halaman dan merespons klik.","DOM memungkinkan JavaScript memilih elemen HTML. addEventListener memasang fungsi yang berjalan saat event terjadi.","const tombol = document.querySelector(\"button\");\ntombol.addEventListener(\"click\", () => {\n  alert(\"Tombol diklik!\");\n});"]
 ]
};

function showToast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function level(){return Math.floor(state.xp/100)+1;}
function renderStats(){
 const cx=document.querySelector("#certXp");if(cx){cx.textContent=state.xp;document.querySelector("#certLessons").textContent=state.completed.length;document.querySelector("#certBest").textContent=state.bestExam?state.bestExam+"%":"—";document.querySelector("#certLevel").textContent=level();}
 $("#xpValue").textContent=state.xp;$("#lessonValue").textContent=state.completed.length;$("#levelValue").textContent=level();$("#bestValue").textContent=state.bestExam?`${state.bestExam}%`:"—";
 const total=Object.values(lessons).flat().length;const pct=Math.round(state.completed.length/total*100);
 $("#progressPercent").textContent=pct+"%";$("#progressBar").style.width=pct+"%";$("#progressText").textContent=`${state.completed.length} dari ${total} pelajaran selesai.`;
 $("#dashXp").textContent=state.xp;$("#dashLessonCount").textContent=state.completed.length;$("#dashLevel").textContent="Level "+level();$("#todayLessons").textContent=state.completed.length;
}
function saveLocal(){localStorage.setItem("codex-academy-progress",JSON.stringify(state));renderStats();}
async function saveProgress(){
 saveLocal();
 if(!currentUser)return;
 try{
  await dbApi.setDoc(dbApi.doc(db,"users",currentUser.uid),{
   email:currentUser.email||"",displayName:currentUser.displayName||"Coder",
   xp:state.xp,completed:state.completed,bestExam:state.bestExam,
   level:level(),updatedAt:dbApi.serverTimestamp()
  },{merge:true});
  // Separate public, minimal leaderboard profile; no email or lesson details exposed.
  await dbApi.setDoc(dbApi.doc(db,"publicLeaderboard",currentUser.uid),{
   displayName:(currentUser.displayName||"Coder").slice(0,40), xp:state.xp,
   level:level(), updatedAt:dbApi.serverTimestamp()
  },{merge:true});
  $("#syncStatus").textContent="● Cloud synced";$("#syncStatus").classList.add("online");
 }catch(e){console.error(e);$("#syncStatus").textContent="● Sync failed";showToast("Progres lokal tersimpan, sinkronisasi cloud gagal.");}
}
async function loadProgress(user){
 try{
  const snap=await dbApi.getDoc(dbApi.doc(db,"users",user.uid));
  if(snap.exists()){const d=snap.data();state={xp:Number(d.xp)||0,completed:Array.isArray(d.completed)?d.completed:[],bestExam:Number(d.bestExam)||0};}
  else {const local=JSON.parse(localStorage.getItem("codex-academy-progress")||"{}");state={...defaultState,...local};await saveProgress();}
  localStorage.setItem("codex-academy-progress",JSON.stringify(state));renderStats();
  $("#syncStatus").textContent="● Cloud synced";$("#syncStatus").classList.add("online");
 }catch(e){console.error(e);$("#syncStatus").textContent="● Local mode";showToast("Tidak bisa memuat Firestore. Progres lokal tetap aktif.");}
}
const drawer=$('#drawer'), menu=$('#menu');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
menu.onclick=()=>{
  $('#profile span').textContent=currentUser?$('#userEmail').textContent:'Guest · Sign in';
  drawer.showModal();menu.setAttribute('aria-expanded','true');
};
$('#closeMenu').onclick=()=>drawer.close();
drawer.onclose=()=>menu.setAttribute('aria-expanded','false');
drawer.onclick=e=>{if(e.target===drawer && e.clientX>drawer.getBoundingClientRect().right)drawer.close()};
$('#profile').onclick=()=>{drawer.close();currentUser?navigate('certificate'):openAuth()};
$('#reveal').onclick=e=>{
  const field=$('#authPassword'),show=field.type==='password';
  field.type=show?'text':'password';
  e.currentTarget.setAttribute('aria-pressed',String(show));
  e.currentTarget.setAttribute('aria-label',show?'Sembunyikan password':'Tampilkan password');
};
function navigate(view){
 if(drawer.open)drawer.close();
 if(view==='builder')return $('#openCreateApp').click();
 $$(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${view}`));
 $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'});
 if(view==="leaderboard")loadLeaderboard();
 // Create the WebGL renderer only after the user explicitly opens Cosmic Studio.
 // The dashboard therefore avoids GPU allocation, shader compilation and RAF work.
 if(view==="cosmic")startCosmicEngine();
}
$$(".nav-item").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
document.addEventListener("click",e=>{const go=e.target.closest("[data-go]");if(go)navigate(go.dataset.go);});
function renderLessons(){
 $("#lessonList").innerHTML=lessons[currentTrack].map((l,i)=>{
  const id=`${currentTrack}-${i}`;const done=state.completed.includes(id);
  return `<div class="lesson-row"><div class="lesson-number">${done?"✓":String(i+1).padStart(2,"0")}</div><div class="lesson-meta"><b>${escapeHtml(l[0])}</b><p>${escapeHtml(l[1])}</p></div><button class="btn btn-ghost" data-lesson="${i}">${done?"Ulangi":"Pelajari"} →</button></div>`;
 }).join("");
 $("#lessonDetail").classList.add("hidden");
}
$$(".track-tab").forEach(b=>b.addEventListener("click",()=>{$$(".track-tab").forEach(x=>x.classList.toggle("active",x===b));currentTrack=b.dataset.track;renderLessons();}));
$("#lessonList").addEventListener("click",e=>{
 const btn=e.target.closest("[data-lesson]");if(!btn)return;const i=Number(btn.dataset.lesson),l=lessons[currentTrack][i],id=`${currentTrack}-${i}`,done=state.completed.includes(id);
 $("#lessonDetail").classList.remove("hidden");
 $("#lessonDetail").innerHTML=`<div class="eyebrow">${currentTrack} • LESSON ${i+1}</div><h3>${escapeHtml(l[0])}</h3><p>${escapeHtml(l[2])}</p><h4>Contoh kode</h4><pre>${escapeHtml(l[3])}</pre><button class="btn btn-primary" id="completeLesson">${done?"Sudah selesai ✓":"Tandai selesai +20 XP"}</button>`;
 $("#completeLesson").disabled=done;
 $("#completeLesson").addEventListener("click",async()=>{if(!state.completed.includes(id)){state.completed.push(id);state.xp+=20;await saveProgress();renderLessons();showToast("+20 XP! Pelajaran selesai.");}});
 $("#lessonDetail").scrollIntoView({behavior:motion.matches?'instant':'smooth',block:"nearest"});
});

const languageSelect=$("#languageSelect"),languageHint=$("#languageHint"),codeOutput=$("#codeOutput"),previewFrame=$("#previewFrame");
const languageSamples={
 html:'<main><h1>Halo, Coders!</h1><p>Ini halaman HTML pertamaku.</p></main>',
 css:'body { font-family: Arial; background: #f2edff; padding: 30px; }\nh1 { color: #7542ce; }',
 javascript:'const nama = "Codex Academy";\nconsole.log(`Halo dari ${nama}!`);',
 typescript:'const greeting: string = "Hello, TypeScript!";\nconsole.log(greeting);',jsx:'function App() {\n  return <h1>Hello React!</h1>;\n}',
 json:'{\n  "app": "Codex Academy",\n  "fast": true,\n  "version": 4\n}',xml:'<?xml version="1.0"?>\n<academy><name>Codex Academy</name></academy>',markdown:'# Halo Coders\n\nBelajar **coding** bersama Codex Academy.',
 python:'nama = "Codex Academy"\nprint(f"Halo dari {nama}!")',java:'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello Codex!");\n  }\n}',
 c:'#include <stdio.h>\nint main() {\n  printf("Hello Codex!\\n");\n  return 0;\n}',cpp:'#include <iostream>\nusing namespace std;\nint main() {\n  cout << "Hello Codex!" << endl;\n  return 0;\n}',
 csharp:'using System;\nclass Program {\n  static void Main() { Console.WriteLine("Hello Codex!"); }\n}',go:'package main\nimport "fmt"\nfunc main() { fmt.Println("Hello Codex!") }',rust:'fn main() {\n    println!("Hello Codex!");\n}',
 php:'<?php\n$name = "Codex Academy";\necho "Hello $name!";\n?>',ruby:'name = "Codex Academy"\nputs "Hello #{name}!"',kotlin:'fun main() {\n    println("Hello Codex!")\n}',swift:'let name = "Codex Academy"\nprint("Hello \\(name)!")',dart:'void main() {\n  print("Hello Codex!");\n}',
 r:'name <- "Codex Academy"\nprint(paste("Hello", name))',lua:'local name = "Codex Academy"\nprint("Hello " .. name)',sql:'CREATE TABLE students (id INTEGER, name TEXT);\nINSERT INTO students VALUES (1, \'Codex\');\nSELECT * FROM students;',bash:'echo "Hello Codex Academy"',yaml:'app: Codex Academy\nversion: 4\nfast_response: true',toml:'app = "Codex Academy"\nversion = 4\nfast_response = true'
};
const runnable=new Set(["html","css","javascript","json","xml","markdown"]);
function getCode(){return {html:$("#htmlCode").value,css:$("#cssCode").value,js:$("#jsCode").value};}
function selectedCode(){const lang=languageSelect.value;if(lang==="html")return $("#htmlCode").value;if(lang==="css")return $("#cssCode").value;if(lang==="javascript")return $("#jsCode").value;return $("#singleCode")?.value??languageSamples[lang]??"";}
function showCodeMode(){
 const lang=languageSelect.value,canRun=runnable.has(lang);const hints={html:"HTML tampil langsung di preview.",css:"CSS diterapkan ke halaman contoh.",javascript:"JavaScript berjalan di sandbox browser.",json:"JSON divalidasi dan diformat.",xml:"XML diperiksa sintaks dasarnya.",markdown:"Markdown ditampilkan sebagai preview."};
 languageHint.textContent=hints[lang]||(lang==="python"?"Python tersedia di editor; butuh runtime Python untuk menjalankan.":`${lang.toUpperCase()} siap diketik; butuh compiler/runtime khusus untuk menjalankan.`);
 let single=$("#singleCode");if(!single){const label=document.createElement("label");label.className="code-box single-code-box";label.id="singleCodeBox";label.innerHTML='<span id="singleFileName">main.txt</span><textarea id="singleCode" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>';$(".editors").append(label);single=label.querySelector("textarea");}
 const names={typescript:"main.ts",jsx:"App.jsx",json:"data.json",xml:"index.xml",markdown:"README.md",python:"main.py",java:"Main.java",c:"main.c",cpp:"main.cpp",csharp:"Program.cs",go:"main.go",rust:"main.rs",php:"index.php",ruby:"main.rb",kotlin:"Main.kt",swift:"main.swift",dart:"main.dart",r:"main.R",lua:"main.lua",sql:"query.sql",bash:"script.sh",yaml:"config.yaml",toml:"config.toml"};
 if(["html","css","javascript"].includes(lang)){$("#singleCodeBox")?.classList.add("hidden");$("#htmlCode").closest(".code-box").classList.toggle("hidden",lang!=="html");$("#cssCode").closest(".code-box").classList.toggle("hidden",lang!=="css");$("#jsCode").closest(".code-box").classList.toggle("hidden",lang!=="javascript");}
 else{$("#singleCodeBox").classList.remove("hidden");$("#singleFileName").textContent=names[lang]||"main.txt";if(single.dataset.lang!==lang){single.value=languageSamples[lang]||"";single.dataset.lang=lang;}["htmlCode","cssCode","jsCode"].forEach(id=>$("#"+id).closest(".code-box").classList.add("hidden"));}
 $("#outputTitle").textContent=canRun?"LIVE PREVIEW / OUTPUT":"CODE OUTPUT";$("#runCode").textContent=canRun?"▶ Jalankan":"▶ Cek dukungan";
}
languageSelect.addEventListener("change",showCodeMode);
function runCode(){
 const lang=languageSelect.value,code=selectedCode();codeOutput.classList.add("hidden");previewFrame.classList.remove("hidden");$("#runState").textContent="● FINISHED";
 if(lang==="html"){previewFrame.srcdoc=code;return;}
 if(lang==="css"){previewFrame.srcdoc=`<!doctype html><html><head><style>${code.replace(/<\/style/gi,"<\\/style")}</style></head><body><h1>CSS Preview</h1><p>Ubah kode untuk melihat hasil.</p><button>Contoh tombol</button></body></html>`;return;}
 if(lang==="javascript"){previewFrame.srcdoc=`<!doctype html><html><body style="font:14px monospace;padding:16px;background:#090b17;color:#78efff"><h3>JavaScript Console</h3><pre id="log"></pre><script>const out=document.getElementById('log');console.log=(...a)=>out.textContent+=a.map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' ')+'\\n';try{${code.replace(/<\/script/gi,"<\\/script")}}catch(e){out.textContent+='ERROR: '+e.message}</script></body></html>`;return;}
 if(lang==="json"){try{codeOutput.textContent=JSON.stringify(JSON.parse(code),null,2);$("#runState").textContent="● VALID JSON";}catch(e){codeOutput.textContent="JSON ERROR: "+e.message;$("#runState").textContent="● ERROR";}codeOutput.classList.remove("hidden");previewFrame.classList.add("hidden");return;}
 if(lang==="xml"){const doc=new DOMParser().parseFromString(code,"application/xml"),err=doc.querySelector("parsererror");codeOutput.textContent=err?"XML ERROR: "+err.textContent:"XML valid secara sintaks dasar.";$("#runState").textContent=err?"● ERROR":"● VALID XML";codeOutput.classList.remove("hidden");previewFrame.classList.add("hidden");return;}
 if(lang==="markdown"){previewFrame.srcdoc=`<!doctype html><meta charset="utf-8"><body style="font:15px/1.6 system-ui;padding:24px;white-space:pre-wrap;color:#222">${escapeHtml(code).replace(/^# (.*)$/gm,"<h1>$1</h1>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/\*\*(.*?)\*\*/g,"<b>$1</b>")}</body>`;return;}
 codeOutput.textContent=`${lang.toUpperCase()} sudah tersedia di editor, tetapi belum bisa dieksekusi langsung. Bahasa ini memerlukan compiler/runtime khusus yang belum terpasang. Kode tetap berada di browser.`;codeOutput.classList.remove("hidden");previewFrame.classList.add("hidden");$("#runState").textContent="● RUNTIME REQUIRED";
}
$("#runCode").addEventListener("click",()=>{runCode();showToast("Proses playground selesai.");});
$("#resetCode").addEventListener("click",()=>{const lang=languageSelect.value;if(lang==="html")$("#htmlCode").value=languageSamples.html;else if(lang==="css")$("#cssCode").value=languageSamples.css;else if(lang==="javascript")$("#jsCode").value=languageSamples.javascript;else{const el=$("#singleCode");el.value=languageSamples[lang]||"";el.dataset.lang=lang;}runCode();showToast("Kode direset.");});
showCodeMode();runCode();
async function callAI(payload){if(!currentUser){showToast("Login terlebih dahulu untuk memakai fitur AI.");openAuth();throw new Error("Login diperlukan untuk memakai fitur AI.");}const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),55000);try{const idToken=await currentUser.getIdToken();const response=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${idToken}`},body:JSON.stringify(payload),signal:controller.signal,cache:"no-store"});const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{const preview=String(raw||"").replace(/\s+/g," ").slice(0,140);throw new Error(`API Vercel mengirim respons bukan JSON (HTTP ${response.status}). ${preview||"Respons kosong."}`);}if(!response.ok)throw new Error(data.error||`AI request gagal (HTTP ${response.status}).`);return data;}catch(e){if(e.name==="AbortError")throw new Error("AI terlalu lama merespons (55 detik). Coba lagi.");throw e;}finally{clearTimeout(timeout);}}
function startThinking(element,label='AI berpikir'){
 const started=performance.now(),time=document.createElement('time');
 element.replaceChildren(label+' • ',time);element.classList.add('thinking');
 const timer=setInterval(()=>{time.textContent=((performance.now()-started)/1000).toFixed(1)+' detik'},100);
 return()=>{clearInterval(timer);element.classList.remove('thinking');return ((performance.now()-started)/1000).toFixed(1)};
}
function inlineMarkdown(text){
 let out=escapeHtml(text);
 out=out.replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*(.+?)\*/g,"<em>$1</em>");
 return out;
}
function renderReviewMarkdown(markdown){
 const lines=String(markdown||"").replace(/\r/g,"").split("\n");let html="",paragraph=[],listType="",inCode=false,code=[];
 const flushP=()=>{if(paragraph.length){html+=`<p>${paragraph.map(inlineMarkdown).join("<br>")}</p>`;paragraph=[];}};
 const flushList=()=>{if(listType){html+=`</${listType}>`;listType="";}};
 const isTableRow=(v)=>/^\s*\|.*\|\s*$/.test(v);
 for(let i=0;i<lines.length;i++){
  const line=lines[i],trim=line.trim();
  if(trim.startsWith("```")||trim.startsWith("~~~")){flushP();flushList();if(!inCode){inCode=true;code=[];}else{html+=`<pre class="review-code"><code>${escapeHtml(code.join("\n"))}</code></pre>`;inCode=false;}continue;}
  if(inCode){code.push(line);continue;}
  if(!trim){flushP();flushList();continue;}
  if(/^\|?\s*:?-{3,}/.test(trim) && trim.includes("|"))continue;
  if(isTableRow(line)){
   flushP();flushList();let rows=[];
   while(i<lines.length&&isTableRow(lines[i])){rows.push(lines[i].trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim()));i++;}
   i--;if(rows.length){const head=rows[0];html+='<div class="review-table-wrap"><table class="review-table"><thead><tr>'+head.map(c=>`<th>${inlineMarkdown(c)}</th>`).join('')+'</tr></thead><tbody>'+rows.slice(1).filter(r=>!r.every(c=>/^:?-{3,}:?$/.test(c))).map(r=>'<tr>'+head.map((_,j)=>`<td>${inlineMarkdown(r[j]||'')}</td>`).join('')+'</tr>').join('')+'</tbody></table></div>';}
   continue;
  }
  const h=trim.match(/^(#{1,3})\s+(.+)$/);if(h){flushP();flushList();const n=h[1].length;html+=`<h${n+2}>${inlineMarkdown(h[2])}</h${n+2}>`;continue;}
  if(/^(-{3,}|\*{3,}|_{3,})$/.test(trim)){flushP();flushList();html+='<hr>';continue;}
  const li=trim.match(/^[-*+]\s+(.+)$/)||trim.match(/^\d+[.)]\s+(.+)$/);if(li){flushP();const t=/^\d/.test(trim)?'ol':'ul';if(listType!==t){flushList();listType=t;html+=`<${t}>`;}html+=`<li>${inlineMarkdown(li[1])}</li>`;continue;}
  flushList();paragraph.push(trim);
 }
 flushP();flushList();if(inCode)html+=`<pre class="review-code"><code>${escapeHtml(code.join("\n"))}</code></pre>`;
 return html||'<p>AI tidak mengembalikan hasil pemeriksaan.</p>';
}
$("#reviewCode").addEventListener("click",async()=>{const result=$("#reviewResult");result.classList.remove("hidden");result.innerHTML='<div class="review-loading">✦ AI sedang memeriksa kode…</div>';const stop=startThinking(result,"AI memeriksa kode");try{const data=await callAI({action:"review",language:languageSelect.value,code:selectedCode(),...getCode()});const sec=stop();result.innerHTML=`<div class="review-topline"><div class="eyebrow">✦ CODEX AI REVIEW</div><span class="review-time">${sec} DETIK</span></div><h3>${escapeHtml(data.title||"Hasil pemeriksaan kode")}</h3><div class="review-content">${renderReviewMarkdown(data.answer||"")}</div>`;}catch(e){stop();result.innerHTML=`<div class="review-error"><b>Pemeriksaan gagal</b><p>${escapeHtml(e.message)}</p></div>`;showToast(e.message);}});
function addMessage(text,who){const el=document.createElement("div");el.className=`chat-bubble ${who==="user"?"user-bubble":"ai-bubble"}`;el.textContent=text;$("#chatMessages").append(el);$("#chatMessages").scrollTop=$("#chatMessages").scrollHeight;}
$("#chatForm").addEventListener("submit",async e=>{
 e.preventDefault();const input=$("#chatInput"),q=input.value.trim();if(!q)return;input.value="";addMessage(q,"user");const wait=document.createElement("div");wait.className="chat-bubble ai-bubble";$("#chatMessages").append(wait);const stop=startThinking(wait,"Codex berpikir");
 try{const data=await callAI({action:"tutor",message:q});const sec=stop();wait.textContent=(data.answer||"Belum ada jawaban.")+`\n\n⏱ ${sec} detik`;}catch(err){stop();wait.textContent="Maaf, ada kendala: "+err.message;}$("#chatMessages").scrollTop=$("#chatMessages").scrollHeight;
});
$("#clearChat").addEventListener("click",()=>{$("#chatMessages").innerHTML="";addMessage("Chat dibersihkan. Mau belajar apa sekarang?","ai");});

$("#generateExam").addEventListener("click",async()=>{
 const area=$("#examArea");area.innerHTML='<div class="empty-state"><div>✦</div><h3 id="examThinking">AI menyiapkan soal...</h3><p>Timer respons aktif.</p></div>';const stop=startThinking($("#examThinking"),"AI membuat soal");
 try{const data=await callAI({action:"exam",topic:$("#examTopic").value,level:$("#examLevel").value});const sec=stop();if(!Array.isArray(data.questions)||!data.questions.length)throw new Error("AI tidak mengembalikan format soal yang benar.");activeExam=data.questions;renderExam();const note=document.createElement("p");note.className="muted";note.textContent=`Soal dibuat dalam ${sec} detik.`;area.prepend(note);}catch(e){stop();area.innerHTML=`<div class="empty-state"><h3>Gagal membuat ujian</h3><p>${escapeHtml(e.message)}</p></div>`;}
});

function renderExam(){
 $("#examArea").innerHTML=`<div class="panel-top"><div><div class="eyebrow">GENERATED EXAM</div><h3>${escapeHtml($("#examTopic").value)} • ${escapeHtml($("#examLevel").value)}</h3></div><span class="pill">${activeExam.length} SOAL</span></div><form id="examForm">${activeExam.map((q,i)=>`<div class="question"><b>${i+1}. ${escapeHtml(q.question)}</b>${(q.options||[]).map((op,j)=>`<label class="answer-option"><input type="radio" name="q${i}" value="${j}" required>${escapeHtml(op)}</label>`).join("")}</div>`).join("")}<button class="btn btn-primary" style="margin-top:18px" type="submit">Kirim jawaban & lihat nilai</button></form><div id="examResult"></div>`;
 $("#examForm").addEventListener("submit",async e=>{
  e.preventDefault();let score=0;const fd=new FormData(e.target);
  activeExam.forEach((q,i)=>{if(Number(fd.get(`q${i}`))===Number(q.answer))score++;});
  const pct=Math.round(score/activeExam.length*100);state.bestExam=Math.max(state.bestExam,pct);state.xp+=score*10;await saveProgress();
  $("#examResult").innerHTML=`<div class="panel" style="margin-top:16px"><div class="eyebrow">HASIL UJIAN</div><h2 style="font:700 32px 'Space Grotesk';margin:8px 0">${pct}%</h2><p class="muted">${score} benar dari ${activeExam.length} soal • +${score*10} XP</p>${activeExam.map((q,i)=>`<p style="font-size:11px;color:${Number(fd.get(`q${i}`))===Number(q.answer)?"#65e2b1":"#ff858c"}">${i+1}. ${Number(fd.get(`q${i}`))===Number(q.answer)?"Benar":"Belum tepat"} — ${escapeHtml(q.explanation||"")}</p>`).join("")}<button class="btn btn-ghost" id="printCertificate">Cetak sertifikat hasil</button></div>`;
  $("#examForm").querySelectorAll("input,button").forEach(el=>el.disabled=true);$("#printCertificate").addEventListener("click",()=>{navigate("certificate");openCertificateModal();});
 });
}
function openCertificateModal(){
 const modal=$("#certificateModal");const input=$("#certificateName");
 input.value=currentUser?.displayName||"";
 $("#certError").textContent="";signatureHasInk=false;clearSignaturePad();modal.classList.remove("hidden");
}
let signatureHasInk=false;
const signaturePad=$("#signaturePad");
const signatureCtx=signaturePad.getContext("2d");
function clearSignaturePad(){signatureCtx.clearRect(0,0,signaturePad.width,signaturePad.height);signatureCtx.fillStyle="#fff";signatureCtx.fillRect(0,0,signaturePad.width,signaturePad.height);signatureCtx.strokeStyle="#15233c";signatureCtx.lineWidth=5;signatureCtx.lineCap="round";signatureCtx.lineJoin="round";signatureHasInk=false;}
function signaturePoint(e){const r=signaturePad.getBoundingClientRect();return{x:(e.clientX-r.left)*signaturePad.width/r.width,y:(e.clientY-r.top)*signaturePad.height/r.height};}
signaturePad.addEventListener("pointerdown",e=>{e.preventDefault();signaturePad.setPointerCapture(e.pointerId);const p=signaturePoint(e);signatureCtx.beginPath();signatureCtx.moveTo(p.x,p.y);signatureHasInk=true;});
signaturePad.addEventListener("pointermove",e=>{if(!signaturePad.hasPointerCapture(e.pointerId))return;e.preventDefault();const p=signaturePoint(e);signatureCtx.lineTo(p.x,p.y);signatureCtx.stroke();});
signaturePad.addEventListener("pointerup",e=>{if(signaturePad.hasPointerCapture(e.pointerId))signaturePad.releasePointerCapture(e.pointerId);});
signaturePad.addEventListener("pointercancel",()=>{});
$("#clearSignature").addEventListener("click",clearSignaturePad);
$("#startCertificate").addEventListener("click",openCertificateModal);
$("#generateCertificatePng").addEventListener("click",()=>{
 const name=$("#certificateName").value.trim();
 if(!name){$("#certError").textContent="Isi nama yang akan dicetak pada sertifikat.";return;}
 if(!signatureHasInk){$("#certError").textContent="Tanda tangan wajib digoreskan langsung di area tanda tangan.";return;}
 const png=drawCertificate(name,signaturePad,state);
 png.toBlob(blob=>{if(!blob){$("#certError").textContent="PNG gagal dibuat. Coba lagi.";return;}const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`CODEX-Academy-Sertifikat-${name.replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"")}.png`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);$("#certificateModal").classList.add("hidden");showToast("Sertifikat PNG berhasil dibuat!");},"image/png");
});
function drawCertificate(name,signature,stateNow){
 const c=document.createElement("canvas");c.width=2400;c.height=1697;const x=c.getContext("2d");
 const g=x.createLinearGradient(0,0,2400,1697);g.addColorStop(0,"#07111f");g.addColorStop(.52,"#101b31");g.addColorStop(1,"#080d1a");x.fillStyle=g;x.fillRect(0,0,c.width,c.height);
 // Subtle technical grid and gold corner geometry
 x.save();x.globalAlpha=.09;x.strokeStyle="#9fc4ed";x.lineWidth=1;for(let i=0;i<2400;i+=48){x.beginPath();x.moveTo(i,0);x.lineTo(i,1697);x.stroke();}for(let j=0;j<1697;j+=48){x.beginPath();x.moveTo(0,j);x.lineTo(2400,j);x.stroke();}x.restore();
 const gold="#d9b56c",pale="#f4e7c8",white="#f5f2eb",muted="#bac6d7";
 x.strokeStyle=gold;x.lineWidth=8;x.strokeRect(48,48,2304,1601);x.lineWidth=2;x.strokeRect(72,72,2256,1505);
 [[95,95,1,1],[2305,95,-1,1],[95,1602,1,-1],[2305,1602,-1,-1]].forEach(([a,b,sx,sy])=>{x.save();x.translate(a,b);x.scale(sx,sy);x.strokeStyle=gold;x.lineWidth=3;x.beginPath();x.moveTo(0,105);x.bezierCurveTo(0,25,25,0,105,0);x.bezierCurveTo(65,8,42,32,35,67);x.stroke();x.restore();});
 // Watermark emblem
 x.save();x.globalAlpha=.055;x.strokeStyle="#e8c77e";x.lineWidth=20;x.beginPath();x.arc(1200,850,440,0,Math.PI*2);x.stroke();x.font="bold 500px Georgia";x.textAlign="center";x.fillStyle="#e8c77e";x.fillText("C",1200,1010);x.restore();
 // Helpers keep every generated line safely inside the gold frame.
 const fit=(text,font,maxWidth,minSize=18)=>{let size=parseInt(font.match(/(\d+)px/)?.[1]||"28",10),family=font.replace(/(?:italic\s+|bold\s+)?\d+px\s*/,"");const style=/italic/.test(font)?"italic ":/bold/.test(font)?"bold ":"";while(size>minSize){x.font=`${style}${size}px ${family}`;if(x.measureText(text).width<=maxWidth)break;size-=1;}return x.font;};
 const wrap=(text,maxWidth,font)=>{x.font=font;const words=String(text).split(/\s+/);const lines=[];let line="";for(const word of words){const test=line?line+" "+word:word;if(x.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);return lines;};
 const drawWrapped=(text,cx,y,maxWidth,font,color,lineHeight,maxLines=5)=>{let f=font,lines=wrap(text,maxWidth,f);while(lines.length>maxLines){const size=Math.max(20,parseInt(f.match(/(\d+)px/)?.[1]||"28",10)-1);f=f.replace(/\d+px/,`${size}px`);lines=wrap(text,maxWidth,f);}x.font=f;x.fillStyle=color;x.textAlign="center";lines.slice(0,maxLines).forEach((line,i)=>x.fillText(line,cx,y+i*lineHeight));return lines.length;};
 x.textAlign="center";x.fillStyle=gold;x.font="700 34px Arial";x.letterSpacing="12px";x.fillText("CODEX ACADEMY",1200,190);
 x.fillStyle=white;x.font="600 108px Georgia";x.fillText("CERTIFICATE",1200,365);x.fillStyle=gold;x.font="italic 46px Georgia";x.fillText("OF LEARNING & DISCIPLINE",1200,430);
 x.strokeStyle=gold;x.lineWidth=2;x.beginPath();x.moveTo(560,485);x.lineTo(1840,485);x.stroke();
 x.fillStyle=muted;x.font="32px Georgia";x.fillText("Dengan bangga diberikan kepada",1200,565);
 x.fillStyle=pale;x.font=fit(name,"italic 88px Georgia",1500,42);x.fillText(name,1200,690);
 x.strokeStyle="#a98b55";x.lineWidth=2;x.beginPath();x.moveTo(600,725);x.lineTo(1800,725);x.stroke();
 const completed=stateNow.completed?.length||0,xp=stateNow.xp||0,best=stateNow.bestExam||0,lvl=Math.floor(xp/100)+1;
 const totalLessons=Object.values(lessons).flat().length;const discipline=completed>=20?"konsisten dan tekun":completed>=10?"aktif dan berkomitmen":completed>=4?"menunjukkan semangat belajar":"telah memulai perjalanan belajar";
 const lines=[`Dianugerahkan atas ${discipline} dalam mempelajari dasar-dasar pemrograman, menyelesaikan ${completed} materi pembelajaran, mengumpulkan ${xp} XP, serta mencapai Level ${lvl}${best?` dengan nilai ujian terbaik ${best}%`:""}.`,`Pencapaian ini mencerminkan rasa ingin tahu, ketekunan memperbaiki kesalahan, dan kemauan untuk terus berlatih, membangun karya, serta mengembangkan kemampuan.`];
 drawWrapped(lines[0],1200,820,1940,"30px Georgia",white,48,3);
 drawWrapped(lines[1],1200,960,1940,"30px Georgia",white,48,2);
 x.fillStyle=gold;x.font="bold 27px Arial";x.fillText("CATATAN PENCAPAIAN",1200,1115);
 const stats=`Materi tersedia: ${totalLessons}  •  Materi selesai: ${completed}  •  XP: ${xp}  •  Level: ${lvl}  •  Nilai terbaik: ${best?best+"%":"Belum ada"}`;
 x.font=fit(stats,"24px Arial",1940,18);x.fillStyle=muted;x.fillText(stats,1200,1165);
 drawWrapped("Teruslah belajar dengan disiplin. Setiap baris kode adalah langkah menuju kemampuan yang lebih besar.",1200,1225,1940,"23px Georgia",muted,34,2);
 // Participant's handwritten signature raster
 const sig=document.createElement("canvas");sig.width=signature.width;sig.height=signature.height;sig.getContext("2d").drawImage(signature,0,0);
 x.drawImage(sig,390,1320,520,120);x.strokeStyle=gold;x.lineWidth=2;x.beginPath();x.moveTo(330,1455);x.lineTo(970,1455);x.stroke();
 x.fillStyle=pale;x.font="24px Arial";x.fillText("TANDA TANGAN PESERTA",650,1500);
 // Stylized academy signature path
 x.save();x.strokeStyle="#e4c47e";x.fillStyle="#e4c47e";x.lineWidth=6;x.lineCap="round";x.lineJoin="round";x.font="italic 88px cursive";x.textAlign="center";x.fillText("Codex",1705,1422);x.beginPath();x.moveTo(1470,1435);x.bezierCurveTo(1580,1480,1790,1440,1950,1450);x.bezierCurveTo(1990,1455,2000,1435,2020,1420);x.stroke();x.restore();
 x.strokeStyle=gold;x.lineWidth=2;x.beginPath();x.moveTo(1390,1455);x.lineTo(2020,1455);x.stroke();x.fillStyle=pale;x.font="bold 27px Georgia";x.fillText("CODEX ACADEMY",1705,1500);x.fillStyle=muted;x.font="19px Arial";x.fillText("ACADEMIC SIGNATORY",1705,1532);
 const date=new Date().toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"});const issue=`DITERBITKAN ${date.toUpperCase()}  •  CODEX-${Date.now().toString(36).toUpperCase()}`;x.fillStyle=muted;x.font=fit(issue,"20px Arial",1940,16);x.fillText(issue,1200,1590);
 return c;
}

async function loadLeaderboard(){
 const list=$("#leaderboardList");
 if(!currentUser){list.innerHTML='<div class="empty-state"><h3>Login untuk melihat peringkat</h3><p>Leaderboard mengambil data dari pengguna yang menyimpan progres ke Firestore.</p></div>';return;}
 try{
  const q=dbApi.query(dbApi.collection(db,"publicLeaderboard"),dbApi.orderBy("xp","desc"),dbApi.limit(10));const snap=await dbApi.getDocs(q);
  if(snap.empty){list.innerHTML='<div class="empty-state"><h3>Belum ada coder</h3><p>Jadilah yang pertama mengumpulkan XP.</p></div>';return;}
  list.innerHTML=snap.docs.map((d,i)=>{const u=d.data();return `<div class="lesson-row"><div class="lesson-number">${i+1}</div><div class="lesson-meta"><b>${escapeHtml(u.displayName||"Coder")}</b><p>Level ${Number(u.level)||1}</p></div><b>${Number(u.xp)||0} XP</b></div>`;}).join("");
 }catch(e){list.innerHTML='<div class="empty-state"><h3>Leaderboard belum siap</h3><p>Periksa Firestore Rules dan indeks database.</p></div>';}
}

function openAuth(){ $("#authModal").classList.remove("hidden");$("#authError").textContent=""; }
function closeAuth(){ hideCodexModal($("#authModal")); }
$("#authOpen").addEventListener("click",openAuth);
$$("[data-close='auth']").forEach(x=>x.addEventListener("click",closeAuth));
$("#toggleAuthMode").addEventListener("click",()=>{authMode=authMode==="login"?"register":"login";$("#authTitle").textContent=authMode==="login"?"Masuk ke Codex":"Buat akun Codex";$("#authSubmit").textContent=authMode==="login"?"Masuk":"Daftar akun";$("#authSwitchText").textContent=authMode==="login"?"Belum punya akun?":"Sudah punya akun?";$("#toggleAuthMode").textContent=authMode==="login"?"Daftar":"Masuk";});
$("#authForm").addEventListener("submit",async e=>{
 e.preventDefault();$("#authError").textContent="";const email=$("#authEmail").value.trim(),password=$("#authPassword").value;
 try{
  if(authMode==="register")await authApi.createUserWithEmailAndPassword(auth,email,password);
  else await authApi.signInWithEmailAndPassword(auth,email,password);
  closeAuth();showToast("Berhasil masuk!");
 }catch(err){$("#authError").textContent=authError(err.code);}
});
$("#googleLogin").addEventListener("click",async()=>{try{await authApi.signInWithPopup(auth,new authApi.GoogleAuthProvider());closeAuth();showToast("Login Google berhasil.");}catch(e){$("#authError").textContent=authError(e.code);}});
$("#logoutBtn").addEventListener("click",async()=>{await authApi.signOut(auth);showToast("Kamu sudah keluar.");});
function authError(code){const map={"auth/email-already-in-use":"Email sudah terdaftar.","auth/invalid-email":"Format email tidak valid.","auth/weak-password":"Password minimal 6 karakter.","auth/invalid-credential":"Email atau password salah.","auth/popup-blocked":"Popup diblokir browser.","auth/unauthorized-domain":"Domain belum diizinkan di Firebase Authentication."};return map[code]||"Gagal autentikasi: "+(code||"periksa koneksi dan konfigurasi Firebase.");}
if (!authApi) {
  state={...defaultState,...JSON.parse(localStorage.getItem('codex-academy-progress')||'{}')};
  $('#authSubmit').disabled=$('#googleLogin').disabled=true;
  $('.auth-description').textContent='Firebase tidak tersedia. Masuk dan daftar memerlukan firebase.js dari proyek asli.';
}
authApi?.onAuthStateChanged(auth,async user=>{
 currentUser=user;
 if(typeof loadDeploymentHistory==='function')loadDeploymentHistory();
 if(user){
  $("#authOpen").classList.add("hidden");$("#userPill").classList.remove("hidden");$("#userEmail").textContent=user.displayName||user.email||"Coder";$("#userInitial").textContent=(user.displayName||user.email||"U").charAt(0).toUpperCase();
  await loadProgress(user);
 }else{
  $("#authOpen").classList.remove("hidden");$("#userPill").classList.add("hidden");state={...defaultState,...JSON.parse(localStorage.getItem("codex-academy-progress")||"{}")};renderStats();$("#syncStatus").textContent="● Offline progress";$("#syncStatus").classList.remove("online");
 }
});
renderStats();renderLessons();
$$('[data-close="certificate"]').forEach(el=>el.addEventListener("click",()=>$("#certificateModal").classList.add("hidden")));


// Monitor mode: fit a fixed desktop canvas to the current device width.
const monitorToggle = document.querySelector("#monitorToggle");
const monitorStorageKey = "codex-academy-monitor-mode";
function applyMonitorMode(enabled) {
  const root = document.documentElement;
  if (enabled) {
    const scale = Math.min(1, window.innerWidth / 1280);
    root.classList.add("monitor-mode");
    root.style.setProperty("--monitor-zoom", String(scale));
    monitorToggle?.setAttribute("aria-pressed", "true");
    if (monitorToggle) monitorToggle.querySelector(".monitor-state").textContent = "ON";
  } else {
    root.classList.remove("monitor-mode");
    root.style.removeProperty("--monitor-zoom");
    monitorToggle?.setAttribute("aria-pressed", "false");
    if (monitorToggle) monitorToggle.querySelector(".monitor-state").textContent = "OFF";
  }
  localStorage.setItem(monitorStorageKey, enabled ? "1" : "0");
}
let monitorEnabled = localStorage.getItem(monitorStorageKey) === "1";
applyMonitorMode(monitorEnabled);
monitorToggle?.addEventListener("click", () => {
  monitorEnabled = !monitorEnabled;
  applyMonitorMode(monitorEnabled);
  showToast(monitorEnabled ? "MODE MONITOR aktif — layout desktop disesuaikan ke layar." : "Mode tampilan normal aktif.");
});
window.addEventListener("resize", () => {
  if (monitorEnabled) {
    const scale = Math.min(1, window.innerWidth / 1280);
    document.documentElement.style.setProperty("--monitor-zoom", String(scale));
  }
});

// Create Your App — Universal APK builder.
const createAppModal = document.querySelector('#createAppModal');
const createAppForm = document.querySelector('#createAppForm');
const builderStatus = document.querySelector('#builderStatus');
const builderTimer = document.querySelector('#builderTimer');
const appProjectType = document.querySelector('#appProjectType');
const appZipInput = document.querySelector('#appZip');
const appSourceFiles = document.querySelector('#appSourceFiles');
const androidZipField = document.querySelector('#androidZipField');
const sourceFilesField = document.querySelector('#sourceFilesField');

function renderBuilderConsole(message, steps = [], status = '', publicUrl = '') {
  if (builderStatus) {
    builderStatus.textContent = message;
    builderStatus.classList.remove('error');
  }
  if (publicUrl) {
    window.codexCurrentBuildUrl = publicUrl;
    const copyButton = $('#builderCopyLink');
    if (copyButton) {
      copyButton.classList.remove('hidden');
      copyButton.setAttribute('aria-label', 'Copy build link');
      copyButton.title = 'Copy build link';
    }
  }
}

function syncProjectFields() {
  const sourceMode = appProjectType?.value === 'source';

  androidZipField?.classList.toggle('hidden', sourceMode);
  sourceFilesField?.classList.toggle('hidden', !sourceMode);

  if (appZipInput) appZipInput.required = !sourceMode;
  if (appSourceFiles) appSourceFiles.required = sourceMode;

  renderBuilderConsole(
    sourceMode
      ? 'Pilih file source code yang ingin dibuat menjadi APK.'
      : 'Menunggu project Android ZIP...'
  );
}

appProjectType?.addEventListener('change', syncProjectFields);
syncProjectFields();

async function createSourceBundle(files) {
  if (!window.JSZip) {
    throw new Error('Library ZIP belum tersedia. Periksa koneksi internet lalu muat ulang halaman.');
  }

  if (!files.length) {
    throw new Error('Pilih minimal satu file source.');
  }

  if (files.length > 200) {
    throw new Error('Maksimal 200 file dalam satu build.');
  }

  const allowed = /\.(java|kt|xml|gradle|kts|properties|png|jpe?g|webp|json|txt|html|css|js|jar|aar)$/i;
  const seen = new Set();
  let totalSize = 0;

  for (const file of files) {
    if (!allowed.test(file.name)) {
      throw new Error('Format file tidak didukung: ' + file.name);
    }

    const relativePath = (file.webkitRelativePath || file.name).replace(/\\/g, '/');

    if (
      relativePath.startsWith('/') ||
      relativePath.split('/').some(part => !part || part === '.' || part === '..')
    ) {
      throw new Error('Path file tidak valid: ' + relativePath);
    }

    const key = relativePath.toLowerCase();
    if (seen.has(key)) {
      throw new Error('Ada path file duplikat: ' + relativePath);
    }
    seen.add(key);

    totalSize += file.size;
  }

  if (totalSize > 100 * 1024 * 1024) {
    throw new Error('Total ukuran source maksimal 100 MB.');
  }

  const zip = new window.JSZip();
  const manifest = [];

  for (const file of files) {
    const relativePath = (file.webkitRelativePath || file.name).replace(/\\/g, '/');

    zip.file('source-files/' + relativePath, await file.arrayBuffer());
    manifest.push({
      name: relativePath,
      size: file.size,
      type: file.type || ''
    });
  }

  zip.file('codex-source-manifest.json', JSON.stringify({
    format: 'codex-source-bundle-v1',
    files: manifest
  }, null, 2));

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  if (blob.size > 100 * 1024 * 1024) {
    throw new Error('ZIP hasil pengemasan melebihi batas 100 MB.');
  }

  return new File(
    [blob],
    'codex-source-bundle.zip',
    { type: 'application/zip' }
  );
}

let builderTick = null;
let builderStarted = 0;

function openCreateApp() {
  createAppModal?.classList.remove('hidden');
  $('#builderDownload')?.classList.add('hidden');
  syncProjectFields();
}

function closeCreateApp() {
  hideCodexModal(createAppModal);
}

$('#openCreateApp')?.addEventListener('click', openCreateApp);

$$('[data-close="create-app"]').forEach(el => {
  el.addEventListener('click', closeCreateApp);
});

document.addEventListener('keydown', e => {
  if (
    e.key === 'Escape' &&
    createAppModal &&
    !createAppModal.classList.contains('hidden')
  ) {
    closeCreateApp();
  }
});

createAppForm?.addEventListener('submit', async e => {
  e.preventDefault();

  const sourceMode = appProjectType?.value === 'source';
  let zip = appZipInput?.files?.[0];

  const sourceFiles = Array.from(appSourceFiles?.files || []);
  const logo = $('#appLogo')?.files?.[0];
  const name = $('#appName')?.value.trim();
  const version = $('#appVersion')?.value.trim();
  const downloadArea = $('#builderDownload');
  const submit = $('#createAppSubmit');

  const fail = message => {
    builderStatus.textContent = message;
    builderStatus.classList.add('error');
  };

  downloadArea.classList.add('hidden');
  downloadArea.innerHTML = '';
  window.codexCurrentBuildUrl = '';
  $('#builderCopyLink')?.classList.add('hidden');
  builderStatus.classList.remove('error');

  if (!auth.currentUser) return fail('Login terlebih dahulu.');
  if (!logo || !name || !version) return fail('Lengkapi semua kolom.');
  if (!sourceMode && !zip) return fail('Pilih ZIP project Android.');
  if (sourceMode && !sourceFiles.length) return fail('Pilih minimal satu source file.');

  if (zip && !zip.name.toLowerCase().endsWith('.zip')) {
    return fail('File project harus berformat ZIP.');
  }

  if (zip && zip.size > 100 * 1024 * 1024) {
    return fail('Ukuran ZIP maksimal 100 MB.');
  }

  if (!/^image\/(png|jpeg|webp)$/.test(logo.type)) {
    return fail('Logo harus PNG, JPG, atau WEBP.');
  }

  if (logo.size > 5 * 1024 * 1024) {
    return fail('Ukuran logo maksimal 5 MB.');
  }

  if (!/^\d+\.\d+(\.\d+)?$/.test(version)) {
    return fail('Format versi gunakan contoh 1.0.0.');
  }

  submit.disabled = true;
  submit.textContent = 'BUILDING…';

  builderStarted = Date.now();
  builderTimer.classList.remove('hidden');
  builderTimer.innerHTML = '⏱ Waktu build: <b>0 detik</b>';

  if (builderTick) clearInterval(builderTick);

  builderTick = setInterval(() => {
    builderTimer.innerHTML = '⏱ Waktu build: <b>' +
      Math.floor((Date.now() - builderStarted) / 1000) +
      ' detik</b> · Estimasi 1–8 menit';
  }, 1000);

  try {
    if (sourceMode) {
      builderStatus.textContent = 'Mengemas source files menjadi ZIP...';
      zip = await createSourceBundle(sourceFiles);
    }

    builderStatus.textContent = 'Menyiapkan upload...';

    if (!builder) throw new Error('Modul builder-block.js tidak tersedia.');
    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const publicId = String(100000000000000 + (random[0] % 900000000000000));
    const buildResult = await createCloudApk(
      zip,
      logo,
      name,
      version,
      renderBuilderConsole,
      sourceMode ? 'source' : 'android',
      publicId
    );
    const buildId = buildResult.buildId;
    const publicUrl = buildResult.publicUrl;

    const link = document.createElement('a');
    link.href = '#';
    link.className = 'btn btn-primary';
    link.textContent = '⬇ DOWNLOAD APK';

    link.addEventListener('click', async (event) => {
      event.preventDefault();

      if (link.dataset.downloading === 'true') return;

      link.dataset.downloading = 'true';
      link.textContent = 'MENYIAPKAN DOWNLOAD...';

      try {
        const downloadUrl = await getApkDownloadUrl(buildId);
        window.location.assign(downloadUrl);
      } catch (error) {
        showToast(error.message || 'Download APK gagal.');
      } finally {
        delete link.dataset.downloading;
        link.textContent = '⬇ DOWNLOAD APK';
      }
    });

    downloadArea.append(link);
    downloadArea.classList.remove('hidden');

    renderBuilderConsole('Build berhasil! APK siap diunduh.');
    builderTimer.innerHTML = '⏱ Selesai dalam: <b>' +
      Math.floor((Date.now() - builderStarted) / 1000) +
      ' detik</b>';

    showToast('APK berhasil dibuat.');
  } catch (err) {
    fail('Build gagal: ' + (err.message || 'Terjadi kesalahan.'));
  } finally {
    if (builderTick) {
      clearInterval(builderTick);
      builderTick = null;
    }

    submit.disabled = false;
    submit.textContent = '⚡ CREATE APP';
  }
});

$('#builderCopyLink')?.addEventListener('click', async () => {
  const url = window.codexCurrentBuildUrl;
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    showToast('Build link berhasil disalin.');
  } catch {
    const field = document.createElement('textarea');
    field.value = url;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    try { document.execCommand('copy'); showToast('Build link berhasil disalin.'); }
    catch { showToast('Tidak bisa menyalin link.'); }
    field.remove();
  }
});

// CODEX DEPLOYMENT CENTER — authenticated uploads, provider-side secrets, and account history.
const deploymentState = {
  platform: "", history: [], pendingRedeployId: "", longPressTimer: null,
  longPressTriggered: false, requestBusy: false
};
const deploymentEl = {
  landing: $('#deploymentLanding'), chooser: $('#deploymentChooser'), upload: $('#deploymentUploadView'),
  history: $('#deploymentHistory'), proModal: $('#deploymentProModal'), zip: $('#deploymentZipInput'),
  folder: $('#deploymentFolderInput'), progressBox: $('#deploymentProgressBox'), result: $('#deploymentResult')
};

function deploymentSetProgress(percent, title, meta) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  deploymentEl.progressBox?.classList.remove('hidden');
  $('#deploymentProgressPercent').textContent = `${pct}%`;
  $('#deploymentProgressBar').style.width = `${pct}%`;
  $('#deploymentProgressText').textContent = title;
  $('#deploymentProgressMeta').textContent = meta || 'Persentase menunjukkan transfer file ke server.';
}

function deploymentShowStage(stage) {
  deploymentEl.landing?.classList.toggle('hidden', stage !== 'landing');
  deploymentEl.chooser?.classList.toggle('hidden', stage !== 'chooser');
  deploymentEl.upload?.classList.toggle('hidden', stage !== 'upload');
}

function deploymentRequireLogin() {
  if (currentUser && authApi) return true;
  showToast('Login terlebih dahulu untuk memakai Deployment.');
  openAuth();
  return false;
}

async function deploymentToken() {
  if (!deploymentRequireLogin()) throw new Error('Login diperlukan.');
  return currentUser.getIdToken();
}

async function deploymentApi(payload) {
  const token = await deploymentToken();
  const response = await fetch('/api/deployment', {
    method: 'POST', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload)
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); }
  catch { throw new Error(`Deployment API mengirim respons tidak valid (HTTP ${response.status}).`); }
  if (!response.ok) throw new Error(data.error || `Deployment gagal (HTTP ${response.status}).`);
  return data;
}

function updateDeploymentQuota(data = {}) {
  const label = $('#deploymentQuotaLabel');
  const plan = $('#deploymentPlanLabel');
  if (plan) plan.textContent = data.pro ? 'PRO ACTIVE' : 'FREE';
  if (label && Number.isFinite(Number(data.limit))) {
    label.textContent = `Kuota hari ini: ${Number(data.used) || 0}/${Number(data.limit)} deployment`;
  } else if (label && !currentUser) label.textContent = 'Login untuk melihat kuota';
}

async function loadDeploymentHistory() {
  if (!deploymentEl.history) return;
  if (!currentUser || !authApi) {
    deploymentEl.history.innerHTML = '<div class="empty-state"><div>⌁</div><h3>Login diperlukan</h3><p>Riwayat deployment disimpan secara privat per akun.</p></div>';
    updateDeploymentQuota();
    return;
  }
  deploymentEl.history.innerHTML = '<div class="empty-state"><div>◌</div><h3>Memuat riwayat…</h3></div>';
  try {
    const data = await deploymentApi({ action: 'history' });
    deploymentState.history = Array.isArray(data.history) ? data.history : [];
    updateDeploymentQuota(data);
    renderDeploymentHistory();
  } catch (error) {
    deploymentEl.history.innerHTML = `<div class="empty-state"><h3>Riwayat belum dapat dimuat</h3><p>${escapeHtml(error.message)}</p></div>`;
  }
}

function deploymentRecord(id) {
  return deploymentState.history.find(item => item.id === id);
}

function renderDeploymentHistory() {
  if (!deploymentState.history.length) {
    deploymentEl.history.innerHTML = '<div class="empty-state"><div>⌁</div><h3>Belum ada deployment</h3><p>Mulai dari tombol DEPLOYMENT untuk mengunggah project pertama.</p></div>';
    return;
  }
  deploymentEl.history.innerHTML = deploymentState.history.map(item => {
    const id = escapeHtml(item.id || '');
    const platform = escapeHtml(String(item.platform || '').toUpperCase());
    const name = escapeHtml(item.name || 'codex-project');
    const url = /^https:\/\//i.test(item.url || '') ? item.url : '';
    const safeUrl = escapeHtml(url);
    const status = escapeHtml(String(item.status || 'building').toUpperCase());
    return `<article class="deployment-history-card" data-history-id="${id}">
      <div class="deployment-history-main">
        <div class="deployment-history-icon ${platform.toLowerCase()}">${platform === 'VERCEL' ? '▲' : '◆'}</div>
        <div class="deployment-history-info"><b>${name}</b><span>${platform} · ${status}</span><small>${escapeHtml(item.createdAtLabel || 'Recently')}</small></div>
        <div class="deployment-history-links">${url ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">OPEN WEBSITE ↗</a>` : '<span class="muted">URL menunggu provider</span>'}<button class="deployment-manage-button" type="button" data-manage-history="${id}" aria-label="Kelola project">⋯</button></div>
      </div>
      <div class="deployment-hold-hint">Tahan nama project sekitar 2 detik atau tekan ⋯ untuk mengelola</div>
      <div class="deployment-history-actions hidden" id="deployment-actions-${id}"></div>
    </article>`;
  }).join('');
  wireDeploymentLongPress();
}

function wireDeploymentLongPress() {
  $$('.deployment-history-info b').forEach(title => {
    title.addEventListener('pointerdown', () => {
      const card = title.closest('[data-history-id]');
      const id = card?.dataset.historyId;
      deploymentState.longPressTriggered = false;
      clearTimeout(deploymentState.longPressTimer);
      deploymentState.longPressTimer = setTimeout(() => {
        deploymentState.longPressTriggered = true;
        showDeploymentActions(id);
        showToast('Menu project dibuka.');
      }, 1800);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => title.addEventListener(type, () => clearTimeout(deploymentState.longPressTimer)));
    title.addEventListener('contextmenu', event => {
      event.preventDefault();
      const id = title.closest('[data-history-id]')?.dataset.historyId;
      showDeploymentActions(id);
    });
  });
}

function showDeploymentActions(id) {
  const card = deploymentEl.history.querySelector(`[data-history-id="${CSS.escape(id)}"]`);
  const panel = card?.querySelector('.deployment-history-actions');
  if (!card || !panel) return;
  const record = deploymentRecord(id);
  if (!record) return;
  $$('.deployment-history-actions').forEach(other => { if (other !== panel) other.classList.add('hidden'); });
  panel.classList.toggle('hidden');
  if (panel.classList.contains('hidden')) return;
  panel.innerHTML = `<div class="deployment-action-row">
    <button type="button" data-deploy-action="redeploy" data-id="${escapeHtml(id)}">↻ Redeploy</button>
    <button type="button" data-deploy-action="secret" data-id="${escapeHtml(id)}">⌘ Environment Secrets &amp; Keys</button>
    <button type="button" data-deploy-action="rename" data-id="${escapeHtml(id)}">✎ Rename Project</button>
  </div><div class="deployment-action-content" data-action-content></div>`;
}

function deploymentSafePath(path) {
  const normalized = String(path || '').replace(/\\/g, '/');
  if (!normalized || normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized) || normalized.includes('\0')) return null;
  const parts = normalized.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || /[\x00-\x1f]/.test(part))) return null;
  const lower = parts.map(part => part.toLowerCase());
  if (lower.some(part => ['.git', '.vercel', '.netlify', 'node_modules', '.env'].includes(part))) return null;
  if (lower.some(part => part.startsWith('.env.') && part !== '.env.example')) return null;
  if (lower.some(part => ['id_rsa', 'id_ed25519', 'server.key', 'private.pem'].includes(part))) return null;
  return parts.join('/');
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function chooseDeploymentOutputRoot(paths) {
  if (paths.includes('index.html')) return '';
  for (const folder of ['dist', 'build', 'out', 'public']) {
    if (paths.includes(`${folder}/index.html`)) return folder;
  }
  return '';
}

async function readDeploymentFiles(file, mode) {
  const records = [];
  let totalBytes = 0;
  let skippedSensitive = false;
  let selectedOutputRoot = '';
  const addRecord = (path, content, size) => {
    const safePath = deploymentSafePath(path);
    if (!safePath) { skippedSensitive = true; return; }
    if (records.some(entry => entry.path.toLowerCase() === safePath.toLowerCase())) throw new Error(`Nama file duplikat: ${safePath}`);
    totalBytes += size;
    if (totalBytes > 2.5 * 1024 * 1024) throw new Error('Ukuran total source lebih dari 2,5 MB. Hapus file besar atau folder hasil build yang tidak diperlukan.');
    records.push({ path: safePath, content });
    if (records.length > 120) throw new Error('Project berisi lebih dari 120 file. Kurangi jumlah file lalu coba lagi.');
  };

  if (mode === 'zip') {
    if (!window.JSZip) throw new Error('Library ZIP belum tersedia. Muat ulang halaman lalu coba lagi.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Ukuran ZIP terkompresi melebihi 12 MB. Pilih ZIP yang lebih kecil.');
    const archive = await window.JSZip.loadAsync(file, { checkCRC32: true });
    const entries = Object.entries(archive.files).filter(([, entry]) => !entry.dir);
    if (!entries.length) throw new Error('ZIP kosong atau tidak berisi file website.');
    if (entries.length > 150) throw new Error('ZIP berisi terlalu banyak file. Maksimal 120 file yang dikirim.');
    const declaredSize = entries.reduce((sum, [, entry]) => sum + (Number(entry?._data?.uncompressedSize) || 0), 0);
    if (declaredSize > 2.5 * 1024 * 1024) throw new Error('Ukuran hasil ekstrak ZIP melebihi 2,5 MB. ZIP ditolak untuk mencegah arsip membengkak.');
    const firstSegments = new Set(entries.map(([path]) => path.split('/')[0]));
    const stripRoot = firstSegments.size === 1 && entries.every(([path]) => path.includes('/')) ? [...firstSegments][0] : '';
    const prepared = entries.map(([originalPath, entry]) => ({
      path: stripRoot ? originalPath.slice(stripRoot.length + 1) : originalPath,
      entry
    })).filter(item => item.path && !item.path.startsWith('__MACOSX/') && item.path !== '.DS_Store');
    selectedOutputRoot = chooseDeploymentOutputRoot(prepared.map(item => item.path));
    for (const item of prepared) {
      let path = item.path;
      if (selectedOutputRoot) {
        const prefix = `${selectedOutputRoot}/`;
        if (!path.startsWith(prefix)) continue;
        path = path.slice(prefix.length);
      }
      if (!deploymentSafePath(path)) { skippedSensitive = true; continue; }
      const base64 = await item.entry.async('base64');
      addRecord(path, base64, Math.ceil(base64.length * 3 / 4));
    }
  } else {
    const selected = Array.from(file || []);
    if (!selected.length) throw new Error('Folder tidak berisi file.');
    if (selected.length > 150) throw new Error('Folder berisi terlalu banyak file. Maksimal 120 file yang dikirim.');
    const rootName = (selected[0].webkitRelativePath || selected[0].name).split('/')[0];
    const prepared = selected.map(entry => {
      const relative = entry.webkitRelativePath || entry.name;
      const path = relative.startsWith(`${rootName}/`) ? relative.slice(rootName.length + 1) : relative;
      return { path, entry };
    }).filter(item => item.path && !item.path.startsWith('__MACOSX/') && item.path !== '.DS_Store');
    selectedOutputRoot = chooseDeploymentOutputRoot(prepared.map(item => item.path));
    for (const item of prepared) {
      let path = item.path;
      if (selectedOutputRoot) {
        const prefix = `${selectedOutputRoot}/`;
        if (!path.startsWith(prefix)) continue;
        path = path.slice(prefix.length);
      }
      if (!deploymentSafePath(path)) { skippedSensitive = true; continue; }
      const buffer = await item.entry.arrayBuffer();
      addRecord(path, arrayBufferToBase64(buffer), buffer.byteLength);
    }
  }
  if (!records.length) throw new Error('Tidak ada file website yang bisa dikirim. Pastikan folder berisi file yang aman.');
  return { files: records, totalBytes, skippedSensitive, selectedOutputRoot };
}

function xhrDeploymentUpload(payload, totalBytes) {
  return deploymentToken().then(token => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/deployment');
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = 58000;
    xhr.upload.addEventListener('progress', event => {
      if (!event.lengthComputable || !event.total) return;
      const pct = Math.min(99, (event.loaded / event.total) * 100);
      deploymentSetProgress(pct, 'Mengunggah project ke CODEX…', `${(event.loaded / 1048576).toFixed(2)} MB dari ${(event.total / 1048576).toFixed(2)} MB terkirim. Ukuran source: ${(totalBytes / 1048576).toFixed(2)} MB.`);
    });
    xhr.addEventListener('load', () => {
      let data;
      try { data = JSON.parse(xhr.responseText || '{}'); }
      catch { reject(new Error(`Respons API tidak valid (HTTP ${xhr.status}).`)); return; }
      if (xhr.status < 200 || xhr.status >= 300) { reject(new Error(data.error || `Deployment gagal (HTTP ${xhr.status}).`)); return; }
      deploymentSetProgress(100, 'File berhasil diterima. Provider menyiapkan deployment…', '100% berarti transfer ke server selesai; build masih diproses oleh Vercel/Netlify.');
      resolve(data);
    });
    xhr.addEventListener('error', () => reject(new Error('Koneksi upload terputus. Periksa internet dan coba lagi.')));
    xhr.addEventListener('timeout', () => reject(new Error('Upload melewati batas waktu fungsi server. Kecilkan project lalu coba lagi.')));
    xhr.addEventListener('abort', () => reject(new Error('Upload dibatalkan.')));
    xhr.send(JSON.stringify(payload));
  }));
}

async function pollDeploymentStatus(historyId, initialStatus) {
  const initialReady = /^ready$/i.test(String(initialStatus || ''));
  let lastStatus = { status: 'building' };
  deploymentSetProgress(100, initialReady ? 'Memastikan domain production…' : 'Build berjalan di provider…', 'File sudah terkirim. Persentase upload selesai; waktu build ditentukan oleh Vercel/Netlify.');
  for (let attempt = 0; attempt < 9; attempt++) {
    if (!(attempt === 0 && initialReady)) await new Promise(resolve => setTimeout(resolve, 3500));
    try {
      const status = await deploymentApi({ action: 'status', historyId });
      lastStatus = status;
      if (status.status === 'ready') {
        deploymentSetProgress(100, 'Deployment siap dan URL live tersedia.', 'Upload selesai • Provider build: READY');
        return status;
      }
      if (status.status === 'error') throw new Error(`Provider melaporkan status ${status.providerStatus || 'ERROR'}. Periksa build log di provider.`);
    } catch (error) {
      if (/Provider melaporkan/.test(error.message)) throw error;
      // A temporary status API error does not cancel a deployment already accepted by provider.
    }
  }
  return lastStatus;
}

async function startDeploymentFromSelection(selected, mode) {
  if (deploymentState.requestBusy || !selected || !deploymentRequireLogin()) return;
  deploymentState.requestBusy = true;
  const zipButton = $('#deploymentChooseZip');
  const folderButton = $('#deploymentChooseFolder');
  zipButton.disabled = folderButton.disabled = true;
  deploymentEl.result.classList.add('hidden');
  deploymentSetProgress(0, 'Membaca dan memeriksa file…', 'File .env, .git, node_modules, dan file private key dilewati untuk mencegah kebocoran.');
  try {
    const source = mode === 'zip' ? selected : selected;
    const project = await readDeploymentFiles(source, mode);
    const selectedName = $('#deploymentProjectName').value.trim();
    let inferredName = mode === 'zip' ? selected.name.replace(/\.zip$/i, '') : ((selected[0]?.webkitRelativePath || selected[0]?.name || 'codex-project').split('/')[0]);
    const name = (selectedName || inferredName || 'codex-project').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'codex-project';
    $('#deploymentProjectName').value = name;
    const operation = deploymentState.pendingRedeployId ? 'redeploy' : 'publish';
    const historyId = deploymentState.pendingRedeployId;
    const record = historyId ? deploymentRecord(historyId) : null;
    const platform = record?.platform || deploymentState.platform;
    if (!platform) throw new Error('Pilih provider deployment terlebih dahulu.');
    deploymentSetProgress(1, 'Mengirim file ke server…', `${project.files.length} file • ${(project.totalBytes / 1048576).toFixed(2)} MB source.${project.selectedOutputRoot ? ` • Output: ${project.selectedOutputRoot}/` : ''}`);
    deploymentEl.progressBox?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (project.skippedSensitive) showToast('Beberapa file private/terlarang dilewati demi keamanan.');
    const result = await xhrDeploymentUpload({
      action: 'deploy', platform, operation, name,
      historyId: operation === 'redeploy' ? historyId : undefined,
      files: project.files
    }, project.totalBytes);
    deploymentState.pendingRedeployId = '';
    deploymentEl.result.classList.remove('hidden');
    const safeUrl = /^https:\/\//i.test(result.url || '') ? result.url : '';
    deploymentEl.result.innerHTML = `<b>Deployment diterima oleh ${escapeHtml(platform.toUpperCase())}.</b><span>${escapeHtml(result.name || name)}</span>${safeUrl ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeUrl)} ↗</a>` : '<small>URL sedang disiapkan oleh provider.</small>'}<small id="deploymentBuildNote">Memeriksa status build provider…</small>`;
    showToast('File terkirim. Memeriksa status deployment…');
    const status = await pollDeploymentStatus(result.historyId, result.status);
    const resolvedUrl = status.url || result.url || '';
    let resultLink = deploymentEl.result.querySelector('a');
    if (resolvedUrl && /^https:\/\//i.test(resolvedUrl)) {
      deploymentEl.result.querySelector('small:not(#deploymentBuildNote)')?.remove();
      if (!resultLink) {
        resultLink = document.createElement('a');
        resultLink.target = '_blank';
        resultLink.rel = 'noopener noreferrer';
        deploymentEl.result.insertBefore(resultLink, $('#deploymentBuildNote'));
      }
      resultLink.href = resolvedUrl;
      resultLink.textContent = `${resolvedUrl} ↗`;
    }
    const buildNote = $('#deploymentBuildNote');
    if (buildNote) buildNote.textContent = status.status === 'ready' ? 'Build provider selesai. Website siap dibuka.' : 'Provider masih memproses build. Refresh riwayat beberapa saat lagi.';
    await loadDeploymentHistory();
    if (status.status === 'ready') showToast('Website berhasil live!');
    else showToast('Deployment diterima. Build masih berjalan di provider.');
  } catch (error) {
    deploymentEl.result.classList.remove('hidden');
    deploymentEl.result.innerHTML = `<b>Deployment belum berhasil</b><span>${escapeHtml(error.message)}</span>`;
    showToast(error.message);
  } finally {
    deploymentState.requestBusy = false;
    zipButton.disabled = folderButton.disabled = false;
    deploymentState.pendingRedeployId = '';
    deploymentState.longPressTriggered = false;
    $('#deploymentZipInput').value = '';
    $('#deploymentFolderInput').value = '';
  }
}

function chooseDeploymentProvider(platform) {
  if (!deploymentRequireLogin()) return;
  deploymentState.platform = platform;
  deploymentState.pendingRedeployId = '';
  $('#deploymentProviderLabel').textContent = platform.toUpperCase();
  $('#deploymentUploadHelp').textContent = `Project akan dikirim ke ${platform.toUpperCase()}. Token provider disimpan di server CODEX, bukan di browser.`;
  $('#deploymentProjectName').value = '';
  deploymentEl.result.classList.add('hidden');
  deploymentEl.progressBox.classList.add('hidden');
  deploymentShowStage('upload');
}

$('#deploymentStartBtn')?.addEventListener('click', () => {
  if (!deploymentRequireLogin()) return;
  deploymentShowStage('chooser');
});
$('#deploymentBackLanding')?.addEventListener('click', () => deploymentShowStage('landing'));
$('#deploymentBackProviders')?.addEventListener('click', () => deploymentShowStage('chooser'));
$$('.deployment-provider-card').forEach(button => button.addEventListener('click', () => chooseDeploymentProvider(button.dataset.platform)));
$('#deploymentChooseZip')?.addEventListener('click', () => $('#deploymentZipInput').click());
$('#deploymentChooseFolder')?.addEventListener('click', () => $('#deploymentFolderInput').click());
$('#deploymentZipInput')?.addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (file) startDeploymentFromSelection(file, 'zip');
});
$('#deploymentFolderInput')?.addEventListener('change', event => {
  const files = event.target.files;
  if (files?.length) startDeploymentFromSelection(files, 'folder');
});
$('#deploymentRefreshHistory')?.addEventListener('click', loadDeploymentHistory);

$('#deploymentProOpen')?.addEventListener('click', () => {
  if (!deploymentRequireLogin()) return;
  $('#deploymentProKey').value = '';
  $('#deploymentProMessage').textContent = '';
  deploymentEl.proModal.classList.remove('hidden');
});
$$('[data-close-deployment-pro]').forEach(button => button.addEventListener('click', () => deploymentEl.proModal.classList.add('hidden')));
$('#deploymentProForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('#deploymentProSubmit');
  const message = $('#deploymentProMessage');
  button.disabled = true;
  message.textContent = 'Memverifikasi key di server…';
  try {
    const result = await deploymentApi({ action: 'pro_verify', key: $('#deploymentProKey').value });
    message.textContent = result.message || 'DEPLOYMENT PRO aktif.';
    showToast('DEPLOYMENT PRO aktif.');
    await new Promise(resolve => setTimeout(resolve, 700));
    location.reload();
  } catch (error) {
    message.textContent = error.message;
    $('#deploymentProKey').value = '';
  } finally { button.disabled = false; }
});

function deploymentActionPanel(id) {
  return deploymentEl.history.querySelector(`[data-history-id="${CSS.escape(id)}"] [data-action-content]`);
}

deploymentEl.history?.addEventListener('click', async event => {
  const manage = event.target.closest('[data-manage-history]');
  if (manage) { showDeploymentActions(manage.dataset.manageHistory); return; }
  const action = event.target.closest('[data-deploy-action]');
  if (!action) return;
  const id = action.dataset.id;
  const record = deploymentRecord(id);
  const panel = deploymentActionPanel(id);
  if (!record || !panel) return;
  const type = action.dataset.deployAction;
  if (type === 'redeploy') {
    deploymentShowStage('upload');
    deploymentState.pendingRedeployId = id;
    deploymentState.platform = record.platform;
    $('#deploymentProviderLabel').textContent = record.platform.toUpperCase();
    $('#deploymentProjectName').value = record.name || '';
    deploymentEl.result.classList.add('hidden');
    deploymentEl.progressBox.classList.add('hidden');
    panel.innerHTML = `<div class="deployment-inline-actions"><b>Pilih source terbaru untuk redeploy ${escapeHtml(record.name)}.</b><button type="button" data-redeploy-pick="zip">UPLOAD ZIP</button><button type="button" data-redeploy-pick="folder">FOLDER FILES</button></div>`;
  } else if (type === 'secret') {
    panel.innerHTML = `<form class="deployment-inline-form" data-secret-form data-id="${escapeHtml(id)}"><b>Environment Secrets &amp; Keys</b><small>Value dikirim langsung ke API provider dan tidak disimpan di riwayat CODEX.</small><label>KEY<input name="key" maxlength="100" pattern="[A-Za-z_][A-Za-z0-9_]{0,99}" placeholder="PUBLIC_API_URL" required></label><label>VALUE<input name="value" type="password" maxlength="5000" autocomplete="off" placeholder="Secret value" required></label><button type="submit">SIMPAN SECRET</button><p class="deployment-inline-result" aria-live="polite"></p></form>`;
  } else if (type === 'rename') {
    panel.innerHTML = `<form class="deployment-inline-form" data-rename-form data-id="${escapeHtml(id)}"><b>Rename Project</b><label>NAMA BARU<input name="name" value="${escapeHtml(record.name || '')}" maxlength="50" required></label><button type="submit">SIMPAN NAMA</button><p class="deployment-inline-result" aria-live="polite"></p></form>`;
  }
});

deploymentEl.history?.addEventListener('click', event => {
  const pick = event.target.closest('[data-redeploy-pick]');
  if (!pick) return;
  if (pick.dataset.redeployPick === 'zip') $('#deploymentZipInput').click();
  else $('#deploymentFolderInput').click();
});

deploymentEl.history?.addEventListener('submit', async event => {
  const secretForm = event.target.closest('[data-secret-form]');
  const renameForm = event.target.closest('[data-rename-form]');
  if (!secretForm && !renameForm) return;
  event.preventDefault();
  const form = secretForm || renameForm;
  const result = form.querySelector('.deployment-inline-result');
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const id = form.dataset.id;
    if (secretForm) {
      const key = form.elements.key.value.trim();
      const value = form.elements.value.value;
      const data = await deploymentApi({ action: 'secret', historyId: id, platform: deploymentRecord(id)?.platform, key, value });
      form.elements.value.value = '';
      result.textContent = data.message || 'Secret tersimpan. Jalankan redeploy agar digunakan.';
    } else {
      const data = await deploymentApi({ action: 'rename', historyId: id, platform: deploymentRecord(id)?.platform, name: form.elements.name.value.trim() });
      result.textContent = `Nama project berubah menjadi ${data.name}.`;
      await loadDeploymentHistory();
    }
  } catch (error) { result.textContent = error.message; }
  finally { submit.disabled = false; }
});

loadDeploymentHistory();

// Smooth liquid repair animation. The progress represents real AI scan/repair stages,
// not a fake claim that every page issue was automatically fixed.
$('#repairButton')?.addEventListener('click',async()=>{
 const overlay=$('#repairOverlay'),water=$('#repairWater'),pct=$('#repairPercent'),msg=$('#repairMessage'),title=$('#repairTitle'),fill=$('#repairTrackFill'),result=$('#repairResult');
 overlay.classList.remove('hidden');water.style.height='0%';fill.style.width='0%';pct.textContent='0%';result.textContent='';title.textContent='CODEX SYSTEM REPAIR';
 const stages=[['Memindai struktur halaman…',12],['Memeriksa tombol dan navigasi…',32],['Menganalisis error JavaScript…',55],['Memeriksa konfigurasi dan integrasi…',76],['Menyusun laporan perbaikan…',92]];
 for(const [label,target] of stages){msg.textContent=label;const start=Number(pct.textContent.replace('%',''));
  await new Promise(resolve=>{const t0=performance.now(),duration=700;function tick(now){const k=Math.min(1,(now-t0)/duration),v=Math.round(start+(target-start)*(k*k*(3-2*k)));water.style.height=v+'%';fill.style.width=v+'%';pct.textContent=v+'%';if(k<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});}
 msg.textContent='Meminta AI menganalisis masalah CODEX…';
 try{const context=`Halaman aktif: ${document.querySelector('.view.active')?.id||'unknown'}. Browser: ${navigator.userAgent}. URL: ${location.origin}. Periksa secara umum kemungkinan masalah frontend dan berikan langkah diagnosis yang aman. Jangan mengklaim telah mengubah file atau memperbaiki server.`;
  const data=await callAI({action:'repair',message:context});water.style.height='100%';fill.style.width='100%';pct.textContent='100%';title.textContent='SCAN SELESAI';msg.textContent='Analisis selesai';result.innerHTML=renderReviewMarkdown(data.answer||'Tidak ada laporan.');
 }catch(e){title.textContent='SCAN SELESAI DENGAN CATATAN';msg.textContent='AI tidak dapat dihubungi.';result.textContent=e.message;}
});
$('#closeRepair')?.addEventListener('click',()=>$('#repairOverlay').classList.add('hidden'));


// Centered modal exit transition shared by auth, certificate and APK builder.
function hideCodexModal(modal){
 if(!modal||modal.classList.contains('hidden'))return;
 modal.classList.add('codex-closing');
 const card=modal.querySelector('.modal-card');
 if(card){card.style.animation='codexPopupOut .42s cubic-bezier(.4,0,1,1) both';}
 setTimeout(()=>{modal.classList.add('hidden');modal.classList.remove('codex-closing');if(card)card.style.animation='';},420);
}

for(const [selector,name] of Object.entries({'.mini-icon':'heart','.auth-brand-mark':'code-xml','.ai-avatar':'bot','.repair-button span':'settings','.auth-secure-note':'user'})){
 const el=$(selector);if(el)el.innerHTML=`<i data-lucide="${name}"></i>`+(selector==='.auth-secure-note'?' KONEKSI AKUN TERLINDUNGI':'');
}
draw();
for(const area of $$('.editors textarea')){
 const layer=document.createElement('pre'),wrap=document.createElement('div');
 layer.ariaHidden='true';wrap.className='syntax';area.before(wrap);wrap.append(layer,area);
 const sync=()=>{layer.scrollTop=area.scrollTop;layer.scrollLeft=area.scrollLeft};
 function paint(){
  const source=area.value;
  wrap.classList.toggle('plain',source.length>40000);
  if(source.length>40000)return;
  const fragment=document.createDocumentFragment();let start=0;
  for(const m of source.matchAll(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*'|`[^`]*`)|(\b(?:const|let|var|function|if|else|return|print|import|def|class|public|static|void|int|true|false|async|await|new|console|for|while|select|from)\b|<\/?[\w-]+)|\b\d+\b/gi)){
   const part=document.createElement('span');part.className=m[1]?'comment':m[2]?'literal':m[3]?'keyword':'number';part.textContent=m[0];fragment.append(source.slice(start,m.index),part);start=m.index+m[0].length;
  }
  fragment.append(source.slice(start)+'\n');layer.replaceChildren(fragment);sync();
 }
 area.addEventListener('input',paint);area.addEventListener('scroll',sync);languageSelect.addEventListener('change',paint);$('#resetCode').addEventListener('click',paint);paint();
}
for(const input of $$('.create-app-form input[type=file]')){
 input.ondragenter=()=>input.classList.add('drag');
 input.ondragleave=input.ondrop=()=>input.classList.remove('drag');
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!drawer.open) $('.modal:not(.hidden) .modal-close,.repair-overlay:not(.hidden) .repair-close')?.click();
});

// Draw over ranges rather than changing live text, accessible names or form data.
function decoder(){
 if(motion.matches||!CSS.highlights)return;
 const surface=document.createElement('canvas');surface.ariaHidden='true';
 surface.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:12000';document.body.append(surface);
 const pen=surface.getContext('2d'),mask=new Highlight(),queue=new Set(),jobs=new Map();
 CSS.highlights.set('decode',mask);
 let raf=0,last=0;
 function stop(){cancelAnimationFrame(raf);raf=0;mask.clear();queue.clear();jobs.clear();surface.width=0}
 function tick(now){
  if(now-last<38){raf=requestAnimationFrame(tick);return}last=now;
  if(motion.matches||drawer.open||document.documentElement.classList.contains('monitor-mode')){stop();return}
  if(surface.width!==innerWidth||surface.height!==innerHeight){surface.width=innerWidth;surface.height=innerHeight}
  pen.clearRect(0,0,surface.width,surface.height);mask.clear();pen.shadowBlur=7;pen.shadowColor='#09ecff';pen.fillStyle='#54f5ff';pen.textBaseline='middle';
  for(const el of queue){
   if(jobs.size>=9)break;queue.delete(el);
   if(!el.isConnected||!el.getClientRects().length)continue;
   const css=getComputedStyle(el),glyphs=[];
   for(const node of el.childNodes){if(node.nodeType!==3)continue;
    const str=node.data;
    for(let i=0;i<Math.min(str.length,92);i++){
     if(!/[a-z0-9]/i.test(str[i]))continue;
     const range=new Range();range.setStart(node,i);range.setEnd(node,i+1);glyphs.push(range);
    }
   }
   if(glyphs.length)jobs.set(el,{glyphs,start:now,font:`${css.fontWeight} ${css.fontSize} monospace`,xp:el.id==='dashXp'?Number(el.textContent):0});
  }
  for(const [el,{glyphs,start,font,xp}] of jobs){
   const t=(now-start)/(xp?460:210);
   if(t>=1||!el.isConnected){jobs.delete(el);continue}
   pen.font=font;
   const chars='01<>/#@%X$';
   glyphs.forEach((r,i)=>{
    if(!xp&&i/glyphs.length<t-.09)return;
    const box=r.getBoundingClientRect();if(!box.width)return;mask.add(r);
    const c=xp?String(Math.floor(t*xp)).padStart(glyphs.length,'0')[i]:chars[Math.floor(Math.random()*chars.length)];
    pen.fillText(c,box.x,box.y+box.height/2,box.width);
   });
  }
  if(queue.size||jobs.size)raf=requestAnimationFrame(tick);else stop();
 }
 const io=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting){queue.delete(target);jobs.delete(target);continue}
   if(!motion.matches&&!drawer.open){queue.add(target);if(!raf)raf=requestAnimationFrame(tick)}
  }
 }):null;
 function observe(root){
  if(!root.isConnected||root.closest('script,style,dialog,input,textarea,select,code,pre,time,svg,canvas,.user-bubble,[contenteditable],#repairPercent,#builderTimer'))return;
  if(io&&[...root.childNodes].some(n=>n.nodeType===3&&/[a-z0-9]/i.test(n.data))){io.unobserve(root);io.observe(root)}
  for(const child of root.children)observe(child);
 }
 observe(document.body);
 new MutationObserver(records=>{for(const m of records){
   for(const node of m.removedNodes)if(node.nodeType===1&&io){io.unobserve(node);node.querySelectorAll('*').forEach(el=>io.unobserve(el))}
   if(m.target.closest('time,#builderTimer,#repairPercent'))continue;
   for(const n of m.addedNodes)observe(n.nodeType===1?n:m.target);
 }}).observe(document.body,{subtree:true,childList:true});
 drawer.addEventListener('beforetoggle',e=>{if(e.newState==='open')stop()});
}
decoder();
// Dialog content lives above the document's canvas in the browser top layer.
drawer.addEventListener('toggle',()=>{
 if(!drawer.open||motion.matches)return;
 for(const button of $$('.nav-item')){
  const node=button.lastChild,text=button.dataset.label??node.textContent,start=performance.now();
  button.dataset.label=text;button.setAttribute('aria-label',text.trim());
  cancelAnimationFrame(button.decodeFrame);
  function pulse(now){const t=(now-start)/290;node.textContent=t>=1||!drawer.open?text:text.replace(/[a-z]/gi,(c,i)=>i/text.length<t?c:'01#%X/'[Math.floor(Math.random()*6)]);if(t<1&&drawer.open)button.decodeFrame=requestAnimationFrame(pulse)}
  button.decodeFrame=requestAnimationFrame(pulse);
 }
});
async function particles(){
 const canvas=$('#field'),hero=canvas?.parentElement;
 if(!canvas||!hero)return;
 const modeButtons=$$('.cosmic-mode-btn');
 const qualitySelect=$('#cosmicQuality');
 const photoButton=$('#cosmicPhoto');
 const initialQuality=['smooth','max','ultra'].includes(qualitySelect?.value)?qualitySelect.value:'max';
 const zoomControl=$('#cosmicZoom');
 const zoomOutput=$('#cosmicZoomValue');
 const autoRotateButton=$('#cosmicAutoRotate');
 const resetViewButton=$('#cosmicResetView');
 let T,renderer;
 try{
  T=await import('./three.js');
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
  // HDR-style highlight roll-off with sRGB output where supported.
  // Native HDR10 depends on the browser, GPU, OS and display; this is not a guarantee of HDR10.
  try{renderer.toneMapping=4;renderer.toneMappingExposure=1.12;renderer.outputColorSpace='srgb';} // ACESFilmicToneMapping in this bundled Three.js build
  catch(colorPipelineError){console.debug('Optional color pipeline fallback:',colorPipelineError);}
 }catch(error){
  console.warn('Codex cosmic engine unavailable; dashboard remains usable.',error);
  canvas.hidden=true;
  const qualityBadge=$('#cosmicQualityLabel');if(qualityBadge)qualityBadge.textContent='3D UNAVAILABLE';
  return;
 }
 const scene=new T.Scene();
 const camera=new T.PerspectiveCamera(42,1,.1,100);
 let zoomLevel=11.5,autoRotate=true,isDragging=false,isPinching=false,lastDragX=0,lastDragY=0,dragVelocityX=0,dragVelocityY=0;
 let cameraTargetX=0,cameraTargetY=0,modeTransition=null,subjectFade=1;
 const activePointers=new Map();let pinchStartDistance=0,pinchStartZoom=zoomLevel;
 camera.position.z=zoomLevel;
 const isMobile=(window.matchMedia?window.matchMedia('(max-width:760px)').matches:window.innerWidth<=760);
 const nativeDpr=Math.max(1,window.devicePixelRatio||1);
 let renderDpr=Math.min(nativeDpr,isMobile?1.15:1.45);
 renderer.setClearColor(0x000000,0);
 renderer.setPixelRatio(renderDpr);
 renderer.setSize(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight),false);
 const subjectObjects=[];
 const fixedObjects=[];
 let currentMode='milky-way';
 let qualityPreset=initialQuality;
 const qualityProfile=()=>({
  smooth:{dpr:isMobile ? 1.12 : 1.35,sphere:isMobile?56:72,plane:isMobile?76:96,stars:isMobile?900:1400,glow:.96,cloudLayers:4},
  max:{dpr:isMobile ? 1.48 : 1.82,sphere:isMobile?96:128,plane:isMobile?136:184,stars:isMobile?1900:3000,glow:1.42,cloudLayers:7},
  ultra:{dpr:isMobile ? 1.86 : 2.35,sphere:isMobile?152:208,plane:isMobile?224:304,stars:isMobile?3400:5600,glow:2.12,cloudLayers:12}
 }[qualityPreset]||{dpr:1.48,sphere:96,plane:136,stars:1900,glow:1.42,cloudLayers:7});
 const solarLightView=new T.Vector3(-.46,.35,.82).normalize();
 const solarSourceObjects=[];
 let subjectScale=1,subjectX=3.25,subjectY=0;
 let subjectRotationX=0,subjectRotationY=0,spinRate=.065,lastDragTime=0;
 const rand=(min=0,max=1)=>min+Math.random()*(max-min);
 const gaussian=()=>{
  const u=Math.max(1e-7,Math.random()),v=Math.random();
  return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
 };
 // V8.0 uses actual triangle meshes and procedural surface shaders for the
 // cosmic bodies. Point clouds are reserved for distant stars only.
 const meshVertexShader=`
  attribute float aLand; varying float vLand; varying vec3 vPos; varying vec3 vNormalLocal; varying vec3 vNormalView; varying vec2 vUv;
  void main(){vLand=aLand;vPos=position;vNormalLocal=normalize(normal);vNormalView=normalize(normalMatrix*normal);vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
 `;
 const noiseGLSL=`
  float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){float v=0.0,a=.5;for(int i=0;i<5;i++){v+=a*noise3(p);p=p*2.03+vec3(17.1,9.2,13.7);a*=.5;}return v;}
 `;
 function makeSphereGeometry(radius=1,segments=48,rings=32){
  const positions=[],uvs=[],indices=[];
  for(let y=0;y<=rings;y++){
   const v=y/rings,theta=v*Math.PI;
   for(let x=0;x<=segments;x++){
    const u=x/segments,phi=u*Math.PI*2;
    const px=-radius*Math.cos(phi)*Math.sin(theta),py=radius*Math.cos(theta),pz=radius*Math.sin(phi)*Math.sin(theta);
    positions.push(px,py,pz);uvs.push(u,1-v);
   }
  }
  for(let y=0;y<rings;y++)for(let x=0;x<segments;x++){
   const a=y*(segments+1)+x,b=a+segments+1;
   indices.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(positions),3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(uvs),2));g.setAttribute('aLand',new T.Float32BufferAttribute(new Float32Array(positions.length/3),1));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 function makePlaneGeometry(size=7,segments=80){
  const positions=[],uvs=[],indices=[];
  for(let y=0;y<=segments;y++)for(let x=0;x<=segments;x++){
   const u=x/segments,v=y/segments;positions.push((u-.5)*size,(v-.5)*size,0);uvs.push(u,v);
  }
  for(let y=0;y<segments;y++)for(let x=0;x<segments;x++){
   const a=y*(segments+1)+x,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(positions),3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(uvs),2));g.setAttribute('aLand',new T.Float32BufferAttribute(new Float32Array(positions.length/3),1));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 function makeTubeGeometry(path,radius=.035,radial=8){
  const positions=[],uvs=[],indices=[];
  for(let i=0;i<path.length;i++){
   const p=path[i],prev=path[Math.max(0,i-1)],next=path[Math.min(path.length-1,i+1)];
   let tx=next[0]-prev[0],ty=next[1]-prev[1],tz=next[2]-prev[2],tl=Math.hypot(tx,ty,tz)||1;tx/=tl;ty/=tl;tz/=tl;
   let ax=-ty,ay=tx,az=0,al=Math.hypot(ax,ay,az);if(al<1e-4){ax=1;ay=0;az=0;al=1;}ax/=al;ay/=al;az/=al;
   const bx=ty*az-tz*ay,by=tz*ax-tx*az,bz=tx*ay-ty*ax;
   for(let j=0;j<=radial;j++){
    const a=j/radial*Math.PI*2,c=Math.cos(a),s=Math.sin(a),r=radius*(.72+.28*Math.sin(Math.PI*i/Math.max(1,path.length-1)));
    positions.push(p[0]+r*(ax*c+bx*s),p[1]+r*(ay*c+by*s),p[2]+r*(az*c+bz*s));uvs.push(i/Math.max(1,path.length-1),j/radial);
   }
  }
  for(let i=0;i<path.length-1;i++)for(let j=0;j<radial;j++){
   const a=i*(radial+1)+j,b=a+radial+1;indices.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(positions),3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(uvs),2));g.setAttribute('aLand',new T.Float32BufferAttribute(new Float32Array(positions.length/3),1));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 function makeRingGeometry(major=.78,tube=.025,segments=128,radial=10){
  const positions=[],uvs=[],indices=[];
  for(let i=0;i<=segments;i++){const u=i/segments*Math.PI*2;for(let j=0;j<=radial;j++){const v=j/radial*Math.PI*2,r=major+tube*Math.cos(v);positions.push(r*Math.cos(u),r*Math.sin(u),tube*Math.sin(v));uvs.push(i/segments,j/radial);}}
  for(let i=0;i<segments;i++)for(let j=0;j<radial;j++){const a=i*(radial+1)+j,b=a+radial+1;indices.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(positions),3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(uvs),2));g.setAttribute('aLand',new T.Float32BufferAttribute(new Float32Array(positions.length/3),1));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 const earthLandPolygons=[
  [[-168,70],[-150,62],[-137,58],[-130,51],[-124,47],[-124,39],[-117,32],[-106,24],[-98,17],[-83,9],[-77,8],[-80,25],[-95,30],[-105,42],[-115,53],[-128,59],[-145,67]],
  [[-74,60],[-52,60],[-39,73],[-46,82],[-62,84],[-72,75]],
  [[-82,12],[-70,10],[-60,5],[-49,-3],[-44,-17],[-51,-28],[-57,-39],[-68,-55],[-75,-40],[-79,-18]],
  [[-12,36],[5,37],[27,31],[39,12],[49,-12],[39,-34],[20,-35],[10,-27],[-1,-5],[-15,15]],
  [[-10,36],[-8,54],[5,60],[19,70],[39,70],[55,58],[75,57],[88,69],[110,73],[137,69],[159,60],[177,52],[160,42],[142,37],[128,30],[122,20],[106,8],[95,9],[82,7],[70,23],[58,25],[48,40],[35,39],[28,48],[16,46],[8,42]],
  [[112,-11],[130,-10],[146,-17],[154,-27],[146,-39],[130,-44],[116,-34]],
  [[-180,-68],[-135,-72],[-90,-70],[-45,-73],[0,-70],[45,-73],[90,-70],[135,-72],[180,-68],[150,-82],[80,-84],[0,-82],[-80,-84],[-150,-82]]
 ];
 function makeEarthGeometry(segments,rings){
  const g=makeSphereGeometry(1,segments,rings),uv=g.getAttribute('uv'),mask=new Float32Array(uv.count);
  for(let i=0;i<uv.count;i++){
   const lon=uv.getX(i)*360-180,lat=uv.getY(i)*180-90;
   mask[i]=earthLandPolygons.some(poly=>pointInPolygon([lon,lat],poly))?1:0;
  }
  g.setAttribute('aLand',new T.Float32BufferAttribute(mask,1));return g;
 }
 function injectSolarLighting(source){
  const end=source.lastIndexOf('}');
  if(end<0)return source;
  // V8.5 unified material stack: procedural height/noise, bump-normal
  // perturbation, roughness/specular, cavity AO, solar terminator shadow,
  // back-scatter SSS, reflection lobe, Fresnel, distance fog and emissive glow.
  // These are real-time shader approximations, not offline path tracing.
  const lightingCode=`
   float codexStrength=clamp(uEffectStrength,0.0,1.0);
   vec3 codexN0=normalize(vNormalView);
   vec3 codexP=vPos*5.6+vec3(uTime*.003,-uTime*.002,uTime*.0015);
   float codexHeight=fbm(codexP);
   float codexHx=fbm(codexP+vec3(.018,0.0,0.0));
   float codexHy=fbm(codexP+vec3(0.0,.018,0.0));
   float codexHz=fbm(codexP+vec3(0.0,0.0,.018));
   vec3 codexBumpGradient=vec3(codexHx-codexHeight,codexHy-codexHeight,codexHz-codexHeight);
   vec3 codexN=normalize(codexN0-codexBumpGradient*(7.5*codexStrength));
   vec3 codexL=normalize(uLightDir);
   vec3 codexV=vec3(0.0,0.0,1.0);
   float codexNdotL=dot(codexN,codexL);
   // A fixed distant solar direction creates a real moving day/night boundary
   // over the rotating mesh. The back side retains only faint blue ambient fill.
   float codexShadow=smoothstep(-.16,.22,codexNdotL);
   float codexDaySide=smoothstep(-.20,.24,codexNdotL);
   float codexRoughness=clamp(.18+fbm(vPos*11.0+vec3(4.2,1.7,2.8))*.66,.10,.93);
   float codexAO=clamp(.94-fbm(vPos*8.0+3.7)*.22-(1.0-abs(dot(normalize(vNormalLocal),vec3(0.0,0.0,1.0))))*.11,.54,1.0);
   float codexViewFacing=clamp(abs(dot(codexN,codexV)),0.0,1.0);
   float codexFresnel=pow(1.0-codexViewFacing,3.1);
   float codexBackScatter=pow(max(dot(-codexN,codexL),0.0),2.35);
   vec3 codexHalf=normalize(codexL+codexV);
   float codexSpecPower=mix(12.0,112.0,1.0-codexRoughness);
   float codexSpecular=pow(max(dot(codexN,codexHalf),0.0),codexSpecPower)*(1.0-codexRoughness)*.42;
   // Wet clear-coat highlight: a narrow sharp reflection over the rough base.
   float codexClearCoat=pow(max(dot(reflect(-codexL,codexN),codexV),0.0),104.0)*(.045+.13*(1.0-codexRoughness));
   vec3 codexReflect=reflect(-codexV,codexN);
   float codexPlanarBand=pow(max(0.0,1.0-abs(codexReflect.y)),mix(4.0,24.0,codexRoughness));
   float codexReflectNoise=fbm(codexReflect*3.4+vPos*1.65);
   vec3 codexEnvironment=mix(vec3(.035,.085,.17),vec3(.78,.48,.29),smoothstep(.25,.82,codexReflectNoise));
   vec3 codexColor=gl_FragColor.rgb;
   float codexLit=clamp(uLighting,0.0,1.0);
   float codexDirect=max(codexNdotL,0.0)*codexShadow*uLightIntensity*1.52;
   float codexDiffuse=.018+uAmbient*.24+codexDirect;
   float codexIllumination=max(.035,codexDiffuse+codexFresnel*uRimLight*.42);
   vec3 codexNightTint=vec3(.045,.065,.12);
   vec3 codexDayColor=codexColor*codexIllumination*codexAO;
   vec3 codexNightColor=codexColor*codexNightTint+vec3(.003,.009,.022)*codexFresnel;
   codexColor=mix(codexNightColor,codexDayColor,codexDaySide);
   codexColor=mix(gl_FragColor.rgb,codexColor,codexLit*codexStrength);
   codexColor+=vec3(1.0,.79,.57)*(codexSpecular+codexClearCoat)*codexStrength*codexLit;
   codexColor+=mix(vec3(.07,.18,.36),vec3(1.0,.30,.10),codexHeight)*codexBackScatter*.12*codexStrength*codexLit;
   codexColor+=codexEnvironment*codexPlanarBand*.15*codexStrength*codexLit;
   codexColor+=mix(vec3(.055,.16,.31),vec3(.68,.83,1.0),codexHeight)*codexFresnel*uRimLight*codexStrength;
   // Emissive bloom-style highlight rolloff (shader-local glow; no offscreen blur pass).
   vec3 codexEmissive=max(codexColor-vec3(.72,.68,.62),vec3(0.0));
   codexColor+=codexEmissive*codexEmissive*(.36+uGlow*.16)*codexStrength;
   // Depth-based atmospheric fade keeps far nebulae and distant layers soft.
   float codexFog=smoothstep(.989,.9996,gl_FragCoord.z)*.22*codexStrength;
   codexColor=mix(codexColor,vec3(.008,.018,.043),codexFog);
   gl_FragColor.rgb=codexColor;
  `;
  return source.slice(0,end)+lightingCode+source.slice(end);
 }
 function surfaceMaterial(fragmentShader,options={}){
  const litFragment=injectSolarLighting(fragmentShader);
  const effectBase=qualityPreset==='ultra'?1.0:qualityPreset==='max'?.76:.48;
  const effectStrength=options.effects===false?0:(options.additive?effectBase*.36:effectBase);
  return new T.ShaderMaterial({
   vertexShader:meshVertexShader,
   fragmentShader:`precision highp float; uniform float uTime;uniform float uOpacity;uniform float uGlow;uniform float uArmCount;uniform float uLighting;uniform float uAmbient;uniform float uLightIntensity;uniform float uRimLight;uniform float uEffectStrength;uniform vec3 uLightDir;uniform vec3 uColorA;uniform vec3 uColorB;varying float vLand;varying vec3 vPos;varying vec3 vNormalLocal;varying vec3 vNormalView;varying vec2 vUv;${noiseGLSL}\n${litFragment}`,
   uniforms:{uTime:{value:0},uOpacity:{value:options.opacity??1},uGlow:{value:qualityProfile().glow},uArmCount:{value:options.armCount??4},uLighting:{value:options.lighting??.78},uAmbient:{value:options.ambient??.16},uLightIntensity:{value:options.lightIntensity??1.12},uRimLight:{value:options.rimLight??.15},uEffectStrength:{value:effectStrength},uLightDir:{value:solarLightView.clone()},uColorA:{value:new T.Vector3(...(options.colorA||[.15,.42,.85]))},uColorB:{value:new T.Vector3(...(options.colorB||[.86,.47,.76]))}},
   transparent:options.transparent!==false,depthWrite:options.depthWrite??false,side:2,blending:options.additive?T.AdditiveBlending:1
  });
 }
 function addSubjectMesh(geometry,fragment,options={}){
  const material=surfaceMaterial(fragment,options),mesh=new T.Mesh(geometry,material);
  mesh.position.set(options.x||0,options.y||0,options.z||0);mesh.scale.set(options.sx??1,options.sy??1,options.sz??1);
  if(options.rx)mesh.rotation.x=options.rx;if(options.ry)mesh.rotation.y=options.ry;if(options.rz)mesh.rotation.z=options.rz;
  mesh.userData.codexBaseOpacity=options.opacity??1;mesh.userData.codexSpin=options.spin||0;mesh.userData.codexAdditive=!!options.additive;
  mesh.userData.codexScreenFixed=!!options.screenFixed;
  mesh.userData.codexBasePosition={x:mesh.position.x,y:mesh.position.y,z:mesh.position.z};
  mesh.userData.codexBaseScale={x:mesh.scale.x,y:mesh.scale.y,z:mesh.scale.z};
  scene.add(mesh);subjectObjects.push(mesh);return mesh;
 }
 const galaxyFragment=`
  void main(){vec2 p=vUv*2.0-1.0;float r=length(p);float a=atan(p.y,p.x);float arms=pow(max(0.0,.5+.5*cos(a*uArmCount-log(max(r,.035))*4.3+uTime*.025)),7.0);float cloud=fbm(vec3(p*4.2,uTime*.012));float dust=fbm(vec3(p*10.0,4.7));float core=exp(-r*10.5);float edge=1.0-smoothstep(.67,1.0,r);float lanes=smoothstep(.52,.82,dust)*arms;vec3 col=mix(vec3(.012,.018,.055),uColorA,arms*.68+cloud*.18);col=mix(col,uColorB,lanes*.45);col+=vec3(1.0,.72,.43)*core*1.45;col+=vec3(.14,.34,.65)*cloud*.35;float alpha=edge*(.12+arms*.58+cloud*.25+core*.58);gl_FragColor=vec4(col*uGlow,alpha*uOpacity);}
 `;
 const sombreroFragment=`
  void main(){vec2 p=vUv*2.0-1.0;float r=length(p);float bulge=exp(-r*8.4);float disk=exp(-abs(p.y)*5.3)*(1.0-smoothstep(.56,1.0,abs(p.x)));float dustLane=(1.0-smoothstep(0.0,.018,abs(p.y)))*(1.0-smoothstep(.08,.23,abs(p.x)));float texture=fbm(vec3(p*7.0,2.0));vec3 col=vec3(.16,.13,.1)+vec3(.42,.34,.25)*disk+vec3(.8,.77,.66)*bulge;col*=.7+texture*.65;col=mix(col,vec3(.012,.009,.008),dustLane*.96);float alpha=(1.0-smoothstep(.75,1.0,r))*(.2+disk*.45+bulge*.75);gl_FragColor=vec4(col*uGlow,alpha*uOpacity);}
 `;
 const blackDiscFragment=`
  void main(){
   vec2 p=vUv*2.0-1.0;float r=length(p);float a=atan(p.y,p.x);
   float innerMask=smoothstep(.155,.205,r);
   float outerMask=1.0-smoothstep(.79,.96,r);
   float diskMask=innerMask*outerMask;
   float turbulence=fbm(vec3(p*8.5,uTime*.10));
   float fine=fbm(vec3(p*22.0+vec2(sin(a*3.0),cos(a*4.0)),uTime*.18));
   float hotKnot=pow(max(0.0,.5+.5*sin(a*9.0-r*16.0+uTime*.75+fine*2.7)),8.0);
   float innerRing=exp(-abs(r-.225)*28.0);
   float middleRing=exp(-abs(r-.43)*7.5);
   float outerRing=exp(-abs(r-.69)*4.3);
   float doppler=.62+.52*max(0.0,cos(a-.45));
   vec3 col=mix(vec3(.11,.012,.018),vec3(.58,.055,.018),clamp(turbulence*.8+outerRing*.32,0.0,1.0));
   col=mix(col,vec3(1.0,.22,.035),clamp(middleRing*.82+hotKnot*.22,0.0,1.0));
   col=mix(col,vec3(1.0,.62,.25),clamp(innerRing*.94+fine*.12,0.0,1.0));
   col=mix(col,vec3(1.0,.96,.84),clamp(innerRing*.72+hotKnot*.18,0.0,1.0));
   col*=doppler;
   col+=vec3(.22,.035,.012)*turbulence+vec3(.32,.095,.025)*hotKnot;
   float wisps=smoothstep(.38,.82,fine*.64+turbulence*.36);
   float alpha=diskMask*(.16+middleRing*.28+innerRing*.43+wisps*.24+hotKnot*.16);
   gl_FragColor=vec4(col*uGlow,alpha*uOpacity);
  }
 `;
 const sunFragment=`
  void main(){
   vec3 p=normalize(vPos)*5.2;
   float n=fbm(p+vec3(0.0,uTime*.19,0.0));
   float n2=fbm(p*2.35-vec3(uTime*.11,0.0,uTime*.035));
   float n3=fbm(p*4.8+vec3(3.1,-uTime*.07,1.7));
   float gran=sin(p.x*22.0+n*11.0)*sin(p.y*19.0+n2*9.0)*.5;
   float convection=smoothstep(.16,.88,n*.52+n2*.31+n3*.17+gran*.045);
   float spots=smoothstep(.76,.91,fbm(p*1.55+vec3(8.2,1.4,2.7)))*.72;
   float facula=smoothstep(.49,.78,n3)*.22;
   vec3 col=mix(vec3(.29,.022,.003),vec3(1.0,.22,.018),convection);
   col=mix(col,vec3(1.0,.69,.22),smoothstep(.47,.86,convection+n2*.11));
   col+=vec3(1.0,.58,.21)*facula;
   col=mix(col,vec3(.13,.012,.002),spots);
   float limb=.78+.22*max(.0,normalize(vNormalLocal).z);
   gl_FragColor=vec4(col*uGlow*limb,uOpacity);
  }
 `;
 const earthFragment=`
  void main(){float lon=vUv.x*6.28318,lat=(vUv.y-.5)*3.14159;vec3 p=vec3(vUv.x*8.0,vUv.y*5.0,2.3);float n=fbm(p);float warped=n+.12*sin(lon*3.0+sin(lat*5.0))+.06*cos(lon*7.0-lat*2.0);float land=smoothstep(.20,.80,vLand+(n-.5)*.18);float shore=smoothstep(.04,.52,vLand+(n-.5)*.12);vec3 ocean=mix(vec3(.008,.045,.14),vec3(.02,.28,.52),smoothstep(.2,.82,n));vec3 ground=mix(vec3(.12,.22,.12),vec3(.42,.34,.17),fbm(p*2.4));ground=mix(ground,vec3(.78,.73,.58),smoothstep(.66,.84,n));vec3 col=mix(ocean,ground,land);col=mix(col,vec3(.27,.54,.66),shore*(1.0-land)*.5);float polar=smoothstep(.82,1.0,abs(vUv.y*2.0-1.0));col=mix(col,vec3(.8,.91,1.0),polar*.88);float clouds=fbm(vec3(vUv.x*22.0,vUv.y*13.0,uTime*.02));float cloudMask=smoothstep(.63,.79,clouds);col=mix(col,vec3(.85,.94,1.0),cloudMask*.48);gl_FragColor=vec4(col*uGlow,uOpacity);}
 `;
 const cloudFragment=`
  void main(){vec3 p=vPos*3.4;float n=fbm(p+vec3(0,uTime*.018,0));float wisps=fbm(p*2.7-vec3(uTime*.012,0,0));float density=smoothstep(.53,.79,n*.72+wisps*.28);float edge=pow(max(0.0,1.0-abs(vPos.y)*.65),.55);vec3 col=mix(vec3(.22,.38,.72),vec3(.85,.9,1.0),wisps);float alpha=density*edge*.46;gl_FragColor=vec4(col*uGlow,alpha*uOpacity);}
 `;
 const nebulaFragment=`
  void main(){vec3 p=vPos*2.15;float n=fbm(p+vec3(uTime*.014,0.0,uTime*.009));float ridged=1.0-abs(2.0*fbm(p*2.5+4.0)-1.0);float fil=fbm(p*4.5+vec3(2.0,0.0,1.0));float density=smoothstep(.36,.75,n*.67+ridged*.23+fil*.1);vec3 col=mix(vec3(.08,.19,.55),vec3(.73,.12,.53),smoothstep(.35,.78,fil));col=mix(col,vec3(.2,.78,.9),smoothstep(.58,.88,n));col+=vec3(.5,.25,.7)*ridged*.2;float alpha=density*pow(max(0.0,1.0-dot(vPos,vPos)*.13),1.2)*.72;gl_FragColor=vec4(col*uGlow,alpha*uOpacity);}
 `;
 const orionNebulaFragment=`
  void main(){
   vec3 p=vPos*3.05+vec3(.35,-.18,uTime*.008);
   float broad=fbm(p+vec3(1.7,.4,2.1));
   float mid=fbm(p*1.92+vec3(-2.0,3.1,uTime*.004));
   float fine=fbm(p*3.85+vec3(4.1,-1.6,-uTime*.006));
   float ridge=1.0-abs(2.0*fbm(p*2.65+vec3(7.2,1.8,3.4))-1.0);
   float angle=atan(vPos.y,vPos.x);
   float radial=length(vPos.xy);
   float edgeNoise=fbm(vec3(cos(angle)*2.7,sin(angle)*2.7,vPos.z*2.1+uTime*.003));
   float unevenRadius=.76+(edgeNoise-.48)*.33+sin(angle*3.0+mid*4.0)*.035;
   float silhouette=1.0-smoothstep(unevenRadius,unevenRadius+.18,radial);
   float densityField=broad*.42+mid*.29+ridge*.19+fine*.10;
   float cloudDensity=smoothstep(.34,.69,densityField)*silhouette;
   float cavityNoise=fbm(p*1.42+vec3(5.3,2.4,1.1));
   float starCarvedCavity=smoothstep(.61,.84,cavityNoise)*smoothstep(.18,.62,radial);
   cloudDensity*=1.0-starCarvedCavity*.42;
   float blueGas=smoothstep(.34,.69,ridge*.56+fine*.44);
   float magentaGas=smoothstep(.36,.73,mid*.62+broad*.38);
   float hotCore=exp(-length(vPos.xy-vec2(-.12,.12))*3.15)*smoothstep(.20,.66,densityField);
   float redEdge=smoothstep(.40,.78,broad*.7+fine*.3);
   vec3 col=mix(vec3(.035,.045,.12),vec3(.16,.35,.72),blueGas*.82);
   col=mix(col,vec3(.48,.075,.34),magentaGas*.78);
   col=mix(col,vec3(.88,.20,.43),redEdge*.54);
   col=mix(col,vec3(1.0,.58,.70),hotCore*.74);
   col+=vec3(.20,.42,.82)*blueGas*ridge*.20;
   col+=vec3(.34,.08,.22)*fine*.22;
   float dustNoise=fbm(p*5.2+vec3(8.1,2.7,4.2));
   float dustLane=smoothstep(.56,.78,dustNoise)*smoothstep(.18,.68,abs(vPos.x+vPos.y*.32));
   col=mix(col,vec3(.018,.022,.047),dustLane*.65);
   float luminousFilaments=smoothstep(.70,.90,fbm(p*6.8+vec3(3.2,8.4,1.7)))*.32;
   col+=mix(vec3(.16,.42,.88),vec3(1.0,.55,.72),magentaGas)*luminousFilaments;
   float alpha=cloudDensity*(.19+mid*.24+ridge*.18+hotCore*.20+luminousFilaments*.35);
   alpha*=uOpacity;
   gl_FragColor=vec4(col*uGlow,alpha);
  }
 `;
 const orionDustFragment=`
  void main(){
   vec3 p=vPos*4.5+vec3(2.0,1.0,uTime*.002);
   float n=fbm(p);
   float strands=1.0-smoothstep(.05,.28,abs(vPos.y+sin(vPos.x*5.0+n*2.0)*.065));
   vec3 col=mix(vec3(.008,.012,.028),vec3(.075,.035,.052),n*.55);
   gl_FragColor=vec4(col,(.24+strands*.34)*uOpacity);
  }
 `;
 const glowFragment=`
  void main(){float fres=pow(1.0-max(0.0,abs(normalize(vNormalLocal).z)),2.2);float n=fbm(vPos*5.0+vec3(0,uTime*.02,0));vec3 col=mix(uColorA,uColorB,n*.55+.2);float alpha=(.08+fres*.5+n*.12)*uOpacity;gl_FragColor=vec4(col*uGlow,alpha);}
 `;
 const exoplanetSurfaceFragment=`
  void main(){
   vec3 p=normalize(vPos)*4.9;
   float continents=fbm(p+vec3(0.0,uTime*.006,0.0));
   float ridges=fbm(p*2.7+vec3(7.1,1.4,3.2));
   float bands=.5+.5*sin(vUv.y*42.0+fbm(p*1.8)*5.5);
   float clouds=fbm(p*3.6+vec3(uTime*.012,2.0,0.0));
   float surface=smoothstep(.28,.78,continents*.72+ridges*.28);
   vec3 base=mix(uColorA,uColorB,surface*.76+bands*.16);
   base=mix(base,vec3(.88,.83,.75),smoothstep(.68,.88,clouds)*.22);
   float craters=smoothstep(.7,.92,fbm(p*7.3+4.7));
   base*=1.0-craters*.12;
   float solarDot=dot(normalize(vNormalView),normalize(uLightDir));
   float limb=.58+.42*max(0.0,solarDot);
   float terminator=smoothstep(-.24,.58,solarDot);
   vec3 night=base*vec3(.13,.18,.3);
   vec3 color=mix(night,base*limb,terminator);
   gl_FragColor=vec4(color*uGlow,uOpacity);
  }
 `;
 const blackHoleVoidFragment=`
  void main(){float rim=pow(1.0-max(0.0,normalize(vNormalLocal).z),3.2);float ripple=fbm(vPos*13.0+vec3(0.0,uTime*.025,0.0));vec3 col=vec3(.001,.002,.008)+vec3(.014,.025,.065)*rim+vec3(.018,.045,.09)*rim*ripple*.45;gl_FragColor=vec4(col,uOpacity);}
 `;
 const distantFlareFragment=`
  void main(){vec2 p=(vUv-.5)*2.0;float r=length(p);float a=atan(p.y,p.x);float core=exp(-r*17.0);float halo=exp(-r*2.8);float rays=pow(abs(cos(a*8.0)),25.0)*exp(-r*3.8);float spikeX=exp(-abs(p.y)*58.0)*exp(-abs(p.x)*1.4);float spikeY=exp(-abs(p.x)*58.0)*exp(-abs(p.y)*1.4);vec3 c=mix(vec3(1.0,.22,.035),vec3(1.0,.91,.68),clamp(core*1.5+rays*.72,0.0,1.0));float alpha=(core*.88+halo*.12+rays*.24+(spikeX+spikeY)*.055)*(1.0-smoothstep(.76,1.0,r))*uOpacity;gl_FragColor=vec4(c*uGlow,alpha);}
 `;
 function addFixedMesh(geometry,fragment,options={}){
  const material=surfaceMaterial(fragment,options),mesh=new T.Mesh(geometry,material);
  mesh.position.set(options.x||0,options.y||0,options.z||0);
  mesh.scale.set(options.sx??1,options.sy??1,options.sz??1);
  if(options.rx)mesh.rotation.x=options.rx;if(options.ry)mesh.rotation.y=options.ry;if(options.rz)mesh.rotation.z=options.rz;
  mesh.userData.codexSpin=options.spin||0;
  mesh.userData.codexAdditive=!!options.additive;
  if(options.solarSource)solarSourceObjects.push(mesh);
  scene.add(mesh);fixedObjects.push(mesh);return mesh;
 }
 function setBackgroundSunVisible(visible){
  solarSourceObjects.forEach(object=>{object.visible=visible;});
 }
 function addDistantSunlight(){
  // One fixed star-source illuminates the whole scene. The source is placed
  // off-axis so it reads as a distant sun, not a second cosmic object.
  const source=solarLightView.clone().multiplyScalar(5.25);
  const x=source.x,y=source.y,z=source.z;
  addFixedMesh(makePlaneGeometry(3.3,Math.max(48,qualityProfile().plane>>1)),distantFlareFragment,{x,y,z:z-.06,colorA:[1,.3,.08],colorB:[1,.92,.68],opacity:.78,additive:true,lighting:0,solarSource:true});
  addFixedMesh(makeSphereGeometry(.235,Math.max(48,qualityProfile().sphere>>1),32),sunFragment,{x,y,z,opacity:1,transparent:false,depthWrite:true,lighting:0,solarSource:true});
  addFixedMesh(makeSphereGeometry(.46,Math.max(48,qualityProfile().sphere>>1),32),glowFragment,{x,y,z:z-.025,colorA:[1,.22,.035],colorB:[1,.82,.42],opacity:.34,depthWrite:false,lighting:0,solarSource:true});
  addFixedMesh(makePlaneGeometry(9.5,Math.max(48,qualityProfile().plane>>1)),nebulaFragment,{x:-3.4,y:2.25,z:-8.2,colorA:[.055,.12,.38],colorB:[.3,.12,.42],opacity:.23,depthWrite:false,sx:1.2,sy:.82,lighting:.12});
  addFixedMesh(makePlaneGeometry(8.5,Math.max(48,qualityProfile().plane>>1)),nebulaFragment,{x:1.9,y:-3.5,z:-8.6,colorA:[.08,.22,.4],colorB:[.45,.12,.36],opacity:.16,depthWrite:false,sx:1.15,sy:.72,lighting:.12});
 }
 function addCore(radius,colorA,colorB,opacity=1){
  return addSubjectMesh(makeSphereGeometry(radius,qualityProfile().sphere,Math.round(qualityProfile().sphere*.66)),glowFragment,{colorA,colorB,opacity,transparent:true,depthWrite:false});
 }
 function addRing(radius,tube,colorA,colorB,opacity=1){
  return addSubjectMesh(makeRingGeometry(radius,tube,qualityProfile().plane*2,10),glowFragment,{colorA,colorB,opacity,transparent:true,depthWrite:false});
 }
 function addJet(sign,colorA,colorB){
  const path=[];for(let i=0;i<=42;i++){const t=i/42*2.9*sign;path.push([Math.sin(i*.12)*.025,t,Math.cos(i*.17)*.018]);}
  return addSubjectMesh(makeTubeGeometry(path,.035,8),glowFragment,{colorA,colorB,opacity:.66,additive:true,spin:.01});
 }
 function addLensingArc(radius,startAngle,endAngle,tube,colorA,colorB,opacity,z=.16){
  const path=[],steps=Math.max(84,qualityProfile().plane);
  for(let i=0;i<=steps;i++){
   const t=i/steps,a=startAngle+(endAngle-startAngle)*t;
   const ripple=Math.sin(a*5.0+qualityProfile().glow)*.008;
   const r=radius+ripple;
   path.push([Math.cos(a)*r,Math.sin(a)*r,z+Math.sin(a*2.0)*.012]);
  }
  const arc=addSubjectMesh(makeTubeGeometry(path,tube,8),glowFragment,{colorA,colorB,opacity,additive:true,screenFixed:true});
  return arc;
 }
 function addGalaxyFilaments(arms=4,radius=2.8,turns=4.7,opacity=.52){
  for(let arm=0;arm<arms;arm++){
   const path=[],steps=qualityPreset==='ultra'?220:144;
   for(let i=0;i<=steps;i++){
    const t=i/steps,r=.34+t*radius,a=arm*Math.PI*2/arms+t*turns;
    const y=Math.sin(t*19+arm*1.7)*(.018+t*.025);
    path.push([Math.cos(a)*r,y,Math.sin(a)*r]);
   }
   addSubjectMesh(makeTubeGeometry(path,qualityPreset==='ultra'?.027:.019,qualityPreset==='ultra'?8:6),glowFragment,{
    colorA:arm%2?[.28,.55,.92]:[.48,.68,.98],colorB:arm%2?[.84,.63,.94]:[1,.83,.58],opacity,additive:true,spin:(arm%2?1:-1)*.004
   });
   const dustPath=[];
   for(let i=0;i<=steps;i++){
    const t=i/steps,r=.52+t*radius*.94,a=arm*Math.PI*2/arms+t*turns+.12;
    dustPath.push([Math.cos(a)*r,Math.sin(t*16+arm)*.012,Math.sin(a)*r]);
   }
   addSubjectMesh(makeTubeGeometry(dustPath,qualityPreset==='ultra'?.012:.008,5),glowFragment,{colorA:[.035,.045,.085],colorB:[.12,.15,.23],opacity:.42,depthWrite:false});
  }
 }
 function addNasaInspiredCosmic(mode){
  const q=qualityProfile(),s=q.sphere,p=q.plane;
  if(mode==='milky-way'||mode==='andromeda'){
   const isAndromeda=mode==='andromeda';
   addSubjectMesh(makePlaneGeometry(isAndromeda?7.15:6.75,p),galaxyFragment,{colorA:isAndromeda?[.2,.37,.69]:[.12,.33,.7],colorB:isAndromeda?[.75,.62,.94]:[.84,.52,.78],armCount:isAndromeda?2:4,opacity:.98,depthWrite:false,rx:isAndromeda?.12:.2});
   addSubjectMesh(makeSphereGeometry(isAndromeda?.78:.72,s,Math.round(s*.66)),glowFragment,{colorA:[1,.76,.48],colorB:[.98,.91,.72],opacity:.98,depthWrite:true,sz:isAndromeda?1.03:1});
   addSubjectMesh(makeSphereGeometry(1.35,s,Math.round(s*.66)),glowFragment,{colorA:[.2,.36,.68],colorB:[.62,.43,.82],opacity:.2,depthWrite:false,sx:1.85,sy:.24,sz:1.45,spin:.012});
   addRing(isAndromeda?1.5:1.4,.018,[.3,.62,.95],[.72,.56,.98],.36);
   // Multi-layer, volumetric spiral filaments echo the dusty blue arms and
   // old stellar bulge visible in NASA/ESA galaxy observations.
   addGalaxyFilaments(isAndromeda?2:4,isAndromeda?2.72:2.58,isAndromeda?5.2:6.1,isAndromeda?.56:.48);
   addSubjectMesh(makeSphereGeometry(isAndromeda?.94:.88,s,Math.round(s*.72)),glowFragment,{
    colorA:[.72,.59,.43],colorB:[1,.91,.73],opacity:.28,depthWrite:false,sx:1.1,sy:.48,sz:1.08
   });
   if(qualityPreset==='ultra'){
    for(let lane=0;lane<2;lane++){
     const dust=[];for(let i=0;i<=170;i++){const t=i/170,r=.72+t*2.45,a=(lane*Math.PI)+(t*(isAndromeda?5.2:6.1));dust.push([Math.cos(a)*r,Math.sin(t*23+lane)*.022,Math.sin(a)*r]);}
     addSubjectMesh(makeTubeGeometry(dust,.015,5),glowFragment,{colorA:[.08,.07,.13],colorB:[.2,.18,.25],opacity:.36,depthWrite:false});
    }
   }
  }else if(mode==='black-hole'){
   // Edge-on black-hole system guided by NASA Goddard's accretion-disk
   // visualization: horizontal hot disk, dark shadow, and lensed far-side arcs.
   // The accretion plane is XZ (edge-on from the default camera on +Z).
   addSubjectMesh(makePlaneGeometry(8.8,p),blackDiscFragment,{
    colorA:[1,.28,.05],colorB:[1,.92,.72],opacity:.98,depthWrite:false,rx:Math.PI*.5-.18,z:0,spin:.026,lighting:.16,ambient:.1,lightIntensity:.34,rimLight:.12
   });
   // A dark spherical shadow sits in front of the disk; its faint rim is not
   // a glowing solid planet, but the silhouette of the black-hole shadow.
   addSubjectMesh(makeSphereGeometry(1.04,s,Math.round(s*.78)),blackHoleVoidFragment,{
    opacity:1,transparent:false,depthWrite:true,z:.035,lighting:.035,ambient:.02,lightIntensity:.2,rimLight:.18
   });
   // Narrow photon rings and a pair of broad lensed arcs remain screen-facing
   // while the accretion flow can rotate around its own axis.
   const photon=addRing(1.105,.014,[1,.86,.62],[1,1,.92],.98);photon.position.z=.115;photon.userData.codexBasePosition.z=.115;photon.userData.codexScreenFixed=true;
   const innerPhoton=addRing(1.145,.007,[1,.48,.2],[1,.9,.72],.78);innerPhoton.position.z=.13;innerPhoton.userData.codexBasePosition.z=.13;innerPhoton.userData.codexScreenFixed=true;
   addLensingArc(1.48,.09,Math.PI-.09,.032,[1,.39,.13],[1,.94,.75],.94,.17);
   addLensingArc(1.48,Math.PI+.09,Math.PI*2-.09,.022,[.8,.23,.09],[1,.73,.42],.52,.165);
   // Bright diagonal relativistic plasma beam, matching the cinematic reference.
   // Two layered tubes create a hot white-gold core with a red-orange outer sheath.
   const beamPath=[];
   for(let i=0;i<=96;i++){const t=i/96;const x=-2.75+t*5.5;const y=-2.65+t*5.3;const z=.235+Math.sin(t*Math.PI)*.035;beamPath.push([x,y,z]);}
   addSubjectMesh(makeTubeGeometry(beamPath,.105,12),glowFragment,{
    colorA:[.92,.12,.025],colorB:[1,.48,.12],opacity:.86,additive:true,screenFixed:true,spin:.002
   });
   addSubjectMesh(makeTubeGeometry(beamPath,.032,10),glowFragment,{
    colorA:[1,.58,.24],colorB:[1,1,.88],opacity:1,additive:true,screenFixed:true
   });
   // A thin, high-energy circular photon ring around the event-horizon shadow.
   const hotPhoton=addRing(1.19,.026,[1,.48,.16],[1,1,.88],1);
   hotPhoton.position.z=.145;hotPhoton.userData.codexBasePosition.z=.145;hotPhoton.userData.codexScreenFixed=true;
   // A very faint outer halo makes the surrounding space feel deep, not boxed.
   const halo=addSubjectMesh(makeSphereGeometry(1.72,s,Math.round(s*.7)),glowFragment,{
    colorA:[.12,.075,.075],colorB:[.82,.31,.12],opacity:.13,depthWrite:false,z:-.12,sx:1.03,sy:.92,sz:.8
   });halo.userData.codexScreenFixed=true;
   // Turbulent bright knots are built into the animated shader, while a few
   // thin plasma filaments add a photographic gas-flow structure.
   for(let arm=0;arm<2;arm++){
    const path=[],steps=qualityPreset==='ultra'?190:128;
    for(let i=0;i<=steps;i++){
     const t=i/steps,r=.82+t*2.45,a=arm*Math.PI+t*5.7;
     const y=(arm===0?1:-1)*(.018+Math.sin(t*16+arm)*.013);
     path.push([Math.cos(a)*r,y,Math.sin(a)*r]);
    }
    const filament=addSubjectMesh(makeTubeGeometry(path,qualityPreset==='ultra'?.019:.013,6),glowFragment,{
     colorA:arm?[.78,.16,.055]:[1,.52,.18],colorB:arm?[1,.7,.42]:[1,.96,.8],opacity:qualityPreset==='ultra'?.58:.38,additive:true,spin:arm?.018:-.015
    });
   }
   // Keep the jets off by default: the supplied visual reference is dominated
   // by the lensed disk and shadow, not by a bright vertical jet.
  }else if(mode==='sun'){
   addSubjectMesh(makeSphereGeometry(1.28,s,Math.round(s*.66)),sunFragment,{opacity:1,transparent:false,depthWrite:true,spin:.025,lighting:0});
   addSubjectMesh(makeSphereGeometry(1.47,s,Math.round(s*.66)),glowFragment,{colorA:[1,.18,.025],colorB:[1,.72,.18],opacity:.33,depthWrite:false,sx:1.02,sy:1.02,sz:1.02,lighting:0});
   addSubjectMesh(makeSphereGeometry(1.72,s,Math.round(s*.66)),glowFragment,{colorA:[1,.25,.035],colorB:[1,.76,.28],opacity:.18,depthWrite:false,spin:-.008,lighting:0});
   for(let k=0;k<(qualityPreset==='ultra'?7:3);k++){
    const a=k*2.399,r=1.05+(k%3)*.14,path=[];
    for(let i=0;i<=28;i++){const t=i/28*Math.PI*1.02;path.push([Math.cos(a)*r*Math.cos(t),Math.sin(t)*(.55+(k%2)*.14),Math.sin(a)*r*Math.cos(t)]);}
    addSubjectMesh(makeTubeGeometry(path,.022+(k%2)*.009,7),glowFragment,{colorA:[1,.28,.035],colorB:[1,.86,.42],opacity:.55,additive:true});
   }
  }else if(mode==='earth'){
   const planet=addSubjectMesh(makeEarthGeometry(s,Math.round(s*.66)),earthFragment,{opacity:1,transparent:false,depthWrite:true,spin:.015,lighting:.98,ambient:.12,lightIntensity:1.28,rimLight:.28});
   const clouds=addSubjectMesh(makeSphereGeometry(1.19,s,Math.round(s*.66)),cloudFragment,{opacity:.9,transparent:true,depthWrite:false,spin:.027});
   clouds.userData.codexSpin=.027;
   addSubjectMesh(makeSphereGeometry(1.25,s,Math.round(s*.66)),glowFragment,{colorA:[.08,.4,.95],colorB:[.3,.8,1],opacity:.3,depthWrite:false});
  }else if(mode==='sombrero'){
   addSubjectMesh(makePlaneGeometry(7.1,p),sombreroFragment,{colorA:[.65,.56,.43],colorB:[.94,.88,.74],opacity:.96,rx:1.18,depthWrite:false});
   addSubjectMesh(makeSphereGeometry(.82,s,Math.round(s*.66)),glowFragment,{colorA:[.7,.62,.48],colorB:[1,.95,.83],opacity:.96,depthWrite:true,rx:1.18,sx:1.35,sy:.8,sz:1.02});
   addRing(1.18,.018,[.55,.43,.3],[.86,.76,.62],.3);
  }else if(mode==='nebula'){
   // Orion Nebula: an irregular, rounded star-forming cloud complex rather
   // than a stack of smooth planet-like spheres. The overlapping translucent
   // shells create depth; turbulent noise breaks the silhouette into gas wisps.
   const nebulaLayers=[
    {x:0.02,y:.02,z:-.18,sx:1.46,sy:1.40,sz:.88,a:[.055,.13,.38],b:[.40,.20,.66],o:.62},
    {x:-.22,y:.13,z:.30,sx:1.28,sy:1.31,sz:.72,a:[.30,.045,.24],b:[.94,.24,.52],o:.70},
    {x:.46,y:.02,z:-.36,sx:1.13,sy:1.12,sz:.76,a:[.22,.045,.20],b:[.80,.20,.43],o:.54},
    {x:-.72,y:.12,z:-.10,sx:.82,sy:1.16,sz:.70,a:[.08,.20,.48],b:[.43,.69,.95],o:.50},
    {x:.08,y:-.56,z:.22,sx:1.08,sy:.79,sz:.62,a:[.20,.035,.18],b:[.72,.24,.48],o:.48},
    {x:.52,y:.48,z:.14,sx:.78,sy:.82,sz:.58,a:[.12,.12,.34],b:[.63,.34,.72],o:.42},
    {x:-.50,y:-.48,z:-.32,sx:.74,sy:.78,sz:.56,a:[.07,.19,.42],b:[.52,.48,.82],o:.40},
    {x:.08,y:.02,z:.63,sx:.86,sy:.92,sz:.45,a:[.42,.045,.24],b:[1.0,.48,.64],o:.36}
   ];
   const layerCount=qualityPreset==='ultra'?8:qualityPreset==='max'?6:4;
   for(let i=0;i<layerCount;i++){
    const l=nebulaLayers[i];
    addSubjectMesh(makeSphereGeometry(1.26,s,Math.round(s*.72)),orionNebulaFragment,{
     colorA:l.a,colorB:l.b,opacity:l.o,depthWrite:false,transparent:true,
     x:l.x,y:l.y,z:l.z,sx:l.sx,sy:l.sy,sz:l.sz,
     spin:(i%2?1:-1)*(.0018+i*.00018),lighting:.035,ambient:.06,lightIntensity:.22,rimLight:.24
    });
   }
   // Dark, irregular dust pillars and lanes break the luminous cloud surface.
   const dustPaths=[
    [[-1.42,.18,.46],[-1.26,.32,.48],[-1.12,.23,.51],[-.98,.40,.49],[-.82,.36,.47],[-.68,.55,.42],[-.52,.50,.40]],
    [[-1.08,-.48,.38],[-.92,-.34,.42],[-.78,-.17,.45],[-.62,-.11,.46],[-.48,.08,.45],[-.30,.14,.44]],
    [[.52,.72,.36],[.66,.56,.39],[.78,.42,.41],[.94,.34,.40],[1.08,.20,.36],[1.22,.17,.32]],
    [[.30,-.84,.30],[.44,-.68,.34],[.57,-.52,.36],[.72,-.43,.35],[.90,-.29,.32]]
   ];
   dustPaths.forEach((path,i)=>addSubjectMesh(makeTubeGeometry(path,qualityPreset==='ultra'?.075:.055,7),orionDustFragment,{
    colorA:[.018,.015,.03],colorB:[.10,.035,.055],opacity:qualityPreset==='ultra'?.60:.44,depthWrite:false,z:0,spin:(i%2?1:-1)*.0012
   }));
   // Curved ionized-gas filaments around the rim, varied in blue and rose hues.
   for(let k=0;k<(qualityPreset==='ultra'?5:3);k++){
    const path=[];for(let i=0;i<=96;i++){
     const t=i/96,angle=-1.35+t*2.75+k*.52;
     const radius=1.10+.12*Math.sin(t*5.2+k*1.4)+.035*Math.sin(t*17+k);
     path.push([Math.cos(angle)*radius,Math.sin(angle)*radius*.94,.22-k*.13]);
    }
    addSubjectMesh(makeTubeGeometry(path,qualityPreset==='ultra'?.022:.015,6),glowFragment,{
     colorA:k%2?[.22,.54,.96]:[.68,.19,.51],colorB:k%2?[.65,.82,1]:[1,.54,.75],
     opacity:qualityPreset==='ultra'?.46:.30,additive:true,depthWrite:false,spin:(k%2?1:-1)*.0015
    });
   }
   // The Trapezium is a small embedded cluster, with a few additional stars
   // scattered through the gas. These are stars, not the nebula's body.
   const starCores=[[-.12,.13,.80],[.06,.18,.73],[.16,.02,.68],[-.02,-.06,.74]];
   starCores.forEach((p,i)=>{
    addSubjectMesh(makeSphereGeometry(i===0?.062:.045,Math.max(24,s>>1),18),glowFragment,{
     colorA:[.72,.83,1],colorB:[1,.95,.82],opacity:.98,depthWrite:false,x:p[0],y:p[1],z:p[2],lighting:0,additive:true
    });
   });
   const embeddedStars=[];const starCount=qualityPreset==='ultra'?520:qualityPreset==='max'?300:150;
   for(let i=0;i<starCount;i++){
    const x=gaussian()*.58,y=gaussian()*.55;
    if((x*x)/(1.34*1.34)+(y*y)/(1.24*1.24)>1)continue;
    embeddedStars.push(x,y,rand(-.62,.68));
   }
   addPoints(embeddedStars,{color:0xdceaff,size:qualityPreset==='ultra'?.014:.011,opacity:.76,speed:.002,axis:'y'});
  }
  }else if(mode==='exoplanets'){
   // TRAPPIST-1 planetary system: compact, nearly face-on 3D orbital layout.
   // Orbital distances and planet sizes are intentionally compressed/enlarged
   // for a legible interactive display; this is an artist-style visualization.
   const orbitalTilt=.24;
   const orbitalCos=Math.cos(orbitalTilt),orbitalSin=Math.sin(orbitalTilt);
   // Central ultracool dwarf and a restrained spherical corona.
   addSubjectMesh(makeSphereGeometry(.39,s,Math.round(s*.78)),sunFragment,{opacity:1,transparent:false,depthWrite:true,spin:.022});
   addSubjectMesh(makeSphereGeometry(.68,s,Math.round(s*.72)),glowFragment,{colorA:[1,.24,.055],colorB:[1,.76,.36],opacity:.28,depthWrite:false});
   addSubjectMesh(makeSphereGeometry(2.48,s,Math.round(s*.54)),glowFragment,{colorA:[.06,.16,.34],colorB:[.24,.36,.62],opacity:.045,depthWrite:false});
   const worlds=[
    {name:'TRAPPIST-1 b',r:.86,a:-2.52,size:.185,c1:[.28,.16,.13],c2:[.82,.42,.28]},
    {name:'TRAPPIST-1 c',r:1.08,a:-1.53,size:.195,c1:[.22,.16,.19],c2:[.68,.43,.38]},
    {name:'TRAPPIST-1 d',r:1.30,a:-.55,size:.175,c1:[.14,.24,.28],c2:[.48,.64,.67]},
    {name:'TRAPPIST-1 e',r:1.52,a:.25,size:.195,c1:[.12,.24,.25],c2:[.42,.68,.62]},
    {name:'TRAPPIST-1 f',r:1.76,a:1.20,size:.215,c1:[.18,.26,.42],c2:[.64,.73,.88]},
    {name:'TRAPPIST-1 g',r:2.00,a:2.14,size:.225,c1:[.22,.19,.3],c2:[.67,.48,.67]},
    {name:'TRAPPIST-1 h',r:2.24,a:3.12,size:.185,c1:[.27,.25,.23],c2:[.68,.61,.51]}
   ];
   worlds.forEach((world,index)=>{
    // Each orbital track is circular in its own plane; a small shared tilt
    // adds depth without compressing the whole system into a long flat oval.
    addSubjectMesh(makeRingGeometry(1,.0045,Math.max(144,p),8),glowFragment,{
     colorA:[.18,.38,.68],colorB:[.52,.68,.96],opacity:.105+index*.008,
     depthWrite:false,sx:world.r,sy:world.r,sz:1,rx:orbitalTilt,z:-.12
    });
    const planarY=Math.sin(world.a)*world.r;
    const px=Math.cos(world.a)*world.r;
    const py=planarY*orbitalCos;
    const pz=planarY*orbitalSin;
    addSubjectMesh(makeSphereGeometry(world.size,s,Math.round(s*.72)),exoplanetSurfaceFragment,{
     colorA:world.c1,colorB:world.c2,opacity:1,transparent:false,depthWrite:true,
     x:px,y:py,z:pz+.12+index*.006,spin:.014+(index%3)*.003
    });
    addSubjectMesh(makeSphereGeometry(world.size*1.16,s,Math.round(s*.68)),glowFragment,{
     colorA:[.18,.38,.62],colorB:[.58,.78,.98],opacity:.105,depthWrite:false,
     x:px,y:py,z:pz+.11+index*.006
    });
   });
   if(qualityPreset==='ultra'){
    // Subtle near-circular orbital filaments make the system feel dimensional,
    // while remaining visually contained instead of stretching sideways.
    for(let k=0;k<3;k++){
     const stream=[];const r=1.42+k*.31;
     for(let i=0;i<=160;i++){
      const t=i/160*Math.PI*2;
      const x=Math.cos(t)*r,y=Math.sin(t)*r*orbitalCos,z=Math.sin(t)*r*orbitalSin-.2-k*.018;
      stream.push([x,y,z]);
     }
     addSubjectMesh(makeTubeGeometry(stream,.009,5),glowFragment,{
      colorA:[.22,.52,.82],colorB:[.72,.56,.9],opacity:.22,additive:true,spin:.002
     });
    }
   }

  }
 }
 // Shared soft circular sprite: keeps every point-cloud particle round, never square.
 // This project's bundled Three.js build intentionally exports only a small API
 // and does NOT include CanvasTexture. Creating T.CanvasTexture here crashes
 // the entire cosmic scene before the first frame. Use the native point sprite
 // path so the 3D scene always initializes with the available bundle.
 function addPoints(values,options={}){
  if(!values.length)return null;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(values),3));
  const material=new T.PointsMaterial({
   color:options.color??0x9bdcff,
   size:options.size??.025,
   transparent:options.transparent??true,
   opacity:options.opacity??.8,
   sizeAttenuation:true,
   depthWrite:options.depthWrite??false,
   blending:options.blending??T.AdditiveBlending
  });
  // PointsMaterial renders square point sprites by default. Clip the corners
  // in the fragment shader and soften the edge to make every star a round glow.
  material.onBeforeCompile=(shader)=>{
   const marker='#include <color_fragment>';
   const roundPoint=`${marker}
    float codexPointRadius = length(gl_PointCoord - vec2(0.5));
    if (codexPointRadius > 0.5) discard;
    diffuseColor.a *= 1.0 - smoothstep(0.18, 0.5, codexPointRadius);`;
   if(shader.fragmentShader.includes(marker)) shader.fragmentShader=shader.fragmentShader.replace(marker,roundPoint);
  };
  material.customProgramCacheKey=()=> 'codex-round-glow-points-v1';
  const points=new T.Points(geometry,material);
  points.position.set(subjectX,subjectY,0);
  points.scale.setScalar(subjectScale);
  scene.add(points);
  subjectObjects.push(points);
  return points;
 }
 function addFixed(values,options={}){
  const points=addPoints(values,{...options,speed:0});
  if(points){points.position.set(0,0,0);points.scale.setScalar(1);subjectObjects.pop();fixedObjects.push(points);}
  return points;
 }
 function applySubjectRotation(){
  for(const object of subjectObjects){
   const base=object.userData.codexBaseRotation||{x:0,y:0,z:0};
   if(currentMode==='exoplanets'){
    const origin=object.userData.codexBasePosition||{x:0,y:0,z:0};
    const cx=Math.cos(subjectRotationX),sx=Math.sin(subjectRotationX);
    const cy=Math.cos(subjectRotationY),sy=Math.sin(subjectRotationY);
    const y1=origin.y*cx-origin.z*sx;
    const z1=origin.y*sx+origin.z*cx;
    const x2=origin.x*cy+z1*sy;
    const z2=-origin.x*sy+z1*cy;
    object.position.set(x2+subjectX,y1+subjectY,z2);
    object.rotation.x=base.x+subjectRotationX;
    object.rotation.y=base.y+subjectRotationY+(object.userData.codexSelfRotationY||0);
    object.rotation.z=base.z;
   }else if(currentMode==='black-hole'){
    if(object.userData.codexScreenFixed){
     object.rotation.x=base.x;object.rotation.y=base.y;object.rotation.z=base.z;
    }else{
     // The disk remains edge-on during the automatic spin; drag can still
     // tilt the view, while the lensing arches retain their optical silhouette.
     object.rotation.x=base.x+subjectRotationX*.18;
     object.rotation.y=base.y+subjectRotationY+(object.userData.codexSelfRotationY||0);
     object.rotation.z=base.z;
    }
   }else{
    object.rotation.x=base.x+subjectRotationX;
    object.rotation.y=base.y+subjectRotationY+(object.userData.codexSelfRotationY||0);
    object.rotation.z=base.z;
   }
  }
 }
 function makeBackgroundStars(){
  const values=[],tiny=[],bright=[];
  const count=qualityProfile().stars;
  for(let i=0;i<count;i++){
   const x=rand(-15,15),y=rand(-8.5,8.5),z=rand(-11,-3.6);
   values.push(x,y,z);
   if(i%7===0)bright.push(x,y,z);
   else if(i%2===0)tiny.push(x,y,z);
  }
  const glow=qualityProfile().glow;
  addFixed(values,{color:0x83b9ff,size:.014,opacity:Math.min(.92,.52*glow)});
  addFixed(tiny,{color:0xb4c9ff,size:.011,opacity:Math.min(.68,.32*glow)});
  addFixed(bright,{color:0xe4f6ff,size:qualityPreset==='ultra'?.038:.03,opacity:Math.min(1,.82*glow)});
  addDistantSunlight();
 }
 function spiralGalaxy({arms=4,count=5200,radius=3.05,twist=1.3,spread=.12,core=0xFFF0C2,arm=0x74CFFF,secondary=0xBBA7FF,tilt=.28,barred=true}){
  const armValues=[],blueValues=[],violetValues=[],roseValues=[],coreValues=[],dustValues=[],sparkValues=[],barValues=[],haloValues=[];
  const coreCount=Math.round(count*.2),armCount=count-coreCount;
  for(let i=0;i<armCount;i++){
   const r=Math.sqrt(Math.random())*radius;
   const armIndex=i%arms;
   const angle=armIndex*Math.PI*2/arms+r*twist+gaussian()*(spread*(.32+r*.2));
   const x=Math.cos(angle)*r,z=Math.sin(angle)*r,y=gaussian()*(.018+r*.033);
   const target=armIndex%4===0?blueValues:armIndex%4===1?violetValues:armIndex%4===2?roseValues:armValues;
   target.push(x,y,z);
   if(i%5===0){const laneAngle=angle+.035;dustValues.push(Math.cos(laneAngle)*r,y*.55,Math.sin(laneAngle)*r);}
   if(i%13===0)sparkValues.push(x*1.008,y*1.16,z*1.008);
  }
  for(let i=0;i<coreCount;i++){
   const r=Math.pow(Math.random(),2.25)*.88,a=rand(0,Math.PI*2);
   coreValues.push(Math.cos(a)*r,gaussian()*.095,Math.sin(a)*r);
  }
  if(barred){
   for(let i=0;i<Math.round(count*.075);i++){
    const x=rand(-1.25,1.25),z=gaussian()*.19,y=gaussian()*.045;
    const taper=1-Math.abs(x)/1.45;
    barValues.push(x,y,z*taper);
   }
  }
  for(let i=0;i<Math.round(count*.16);i++){
   const a=rand(0,Math.PI*2),r=rand(radius*.72,radius*1.18),h=gaussian()*.28;
   haloValues.push(Math.cos(a)*r,h,Math.sin(a)*r);
  }
  addPoints(haloValues,{color:0x5E86C8,size:.022,opacity:.19,speed:.009,axis:'y'});
  addPoints(armValues,{color:arm,size:.027,opacity:.66,speed:.026,axis:'y'});
  addPoints(blueValues,{color:0x73D9FF,size:.026,opacity:.72,speed:.031,axis:'y'});
  addPoints(violetValues,{color:secondary,size:.024,opacity:.59,speed:.029,axis:'y'});
  addPoints(roseValues,{color:0xFF9BCB,size:.021,opacity:.35,speed:.025,axis:'y'});
  addPoints(dustValues,{color:0x455177,size:.017,opacity:.34,speed:.035,axis:'y'});
  addPoints(sparkValues,{color:0xE6F8FF,size:.033,opacity:.9,speed:.038,axis:'y'});
  addPoints(coreValues,{color:core,size:.046,opacity:.96,speed:.019,axis:'y'});
  if(barValues.length)addPoints(barValues,{color:0xFFD8A1,size:.037,opacity:.76,speed:.017,axis:'y'});
  subjectObjects.slice(-9).forEach(object=>object.rotation.x=tilt);
 }
 function sphereCloud(count,radius,options={}){
  const values=[];
  for(let i=0;i<count;i++){
   const y=rand(-1,1),a=rand(0,Math.PI*2),r=Math.sqrt(1-y*y),jitter=options.jitter?rand(1-options.jitter,1+options.jitter):1;
   values.push(Math.cos(a)*r*radius*jitter,y*radius*jitter,Math.sin(a)*r*radius*jitter);
  }
  return values;
 }
 function makeBlackHole(){
  // A layered, physically-inspired black-hole visualization: dark shadow,
  // photon ring, lensed far-side arcs, turbulent accretion flow and polar jets.
  const horizon=[],photonRing=[],lensedUpper=[],lensedLower=[];
  const innerWhite=[],innerGold=[],midAmber=[],outerCrimson=[],outerDust=[];
  const spiralRibbons=[],hotFilaments=[],jetBlue=[],jetViolet=[],jetCore=[],jetShock=[];
  const mobile=isMobile;
  const diskCount=mobile?7600:14200;
  const horizonCount=mobile?4700:7600;

  // The event-horizon shadow is deliberately opaque so the bright disk cannot
  // leak through the centre as a generic particle cloud.
  for(let i=0;i<horizonCount;i++){
   const r=.565*Math.cbrt(Math.random()),y=rand(-1,1),a=rand(0,Math.PI*2),ring=Math.sqrt(1-y*y);
   horizon.push(Math.cos(a)*ring*r,y*r,Math.sin(a)*ring*r);
  }

  // A thin, hot photon ring around the shadow.
  for(let i=0;i<(mobile?760:1320);i++){
   const a=rand(0,Math.PI*2),r=.665+gaussian()*.012;
   photonRing.push(Math.cos(a)*r,gaussian()*.009,Math.sin(a)*r);
  }

  // Gravitationally lensed arcs: the far side of the disk appears above and
  // below the shadow, rather than as one flat doughnut.
  for(let i=0;i<(mobile?950:1700);i++){
   const a=rand(0,Math.PI*2),r=.82+gaussian()*.055;
   const waviness=Math.sin(a*2.0)*.055+gaussian()*.018;
   lensedUpper.push(Math.cos(a)*r,.47+waviness,Math.sin(a)*r);
   lensedLower.push(Math.cos(a)*r,-.45-waviness*.78,Math.sin(a)*r);
  }

  // Broad accretion flow with a thin, hot inner edge and cooler red outer disk.
  for(let i=0;i<diskCount;i++){
   const u=Math.random();
   const r=.76+Math.pow(u,.82)*2.55;
   const a=rand(0,Math.PI*2);
   const turbulence=gaussian()*(.009+r*.008);
   const warp=Math.sin(a*3.2+r*4.4)*.018+Math.sin(a*7.0-r*2.7)*.009;
   const angle=a+1.45/(r+.32)+Math.sin(a*2.4+r*1.3)*.045;
   const x=Math.cos(angle)*r,z=Math.sin(angle)*r;
   const y=turbulence+warp;
   const heat=Math.random();
   if(r<1.08|| (r<1.3&&heat<.56))innerWhite.push(x,y,z);
   else if(r<1.62|| (r<1.9&&heat<.37))innerGold.push(x,y,z);
   else if(r<2.45||heat<.68)midAmber.push(x,y,z);
   else outerCrimson.push(x,y,z);
   if(i%4===0)outerDust.push(Math.cos(a)*r*rand(1.02,1.16),y*.42,Math.sin(a)*r*rand(1.02,1.16));
   if(i%19===0)hotFilaments.push(x*rand(.985,1.015),y*1.45,z*rand(.985,1.015));
  }

  // Narrow spiral lanes add a coherent accretion shape through the turbulent disk.
  for(let arm=0;arm<4;arm++){
   for(let i=0;i<(mobile?180:310);i++){
    const t=i/((mobile?180:310)-1),r=.86+t*2.35;
    const a=arm*Math.PI*.5+t*4.05+gaussian()*.065;
    const y=gaussian()*(.012+r*.006)+Math.sin(t*17+arm)*.012;
    spiralRibbons.push(Math.cos(a)*r,y,Math.sin(a)*r);
   }
  }

  // Bipolar relativistic jets: narrow at the base, wider and more turbulent outward.
  const jetCount=mobile?620:1080;
  for(let i=0;i<jetCount;i++){
   const t=rand(.08,2.65),a=rand(0,Math.PI*2),w=.018+t*.045;
   const x=Math.cos(a)*w*rand(.2,1),z=Math.sin(a)*w*rand(.2,1);
   const wobble=Math.sin(t*3.8+a*2)*.035*t;
   jetBlue.push(x+wobble,t,z);
   jetViolet.push(x*.78-wobble*.55,-t,z*.78);
   if(i%2===0)jetCore.push(Math.cos(a)*w*.16,t*rand(.96,1.02),Math.sin(a)*w*.16);
   if(i%5===0){
    const shockA=rand(0,Math.PI*2),shockR=w*rand(1.7,2.8);
    jetShock.push(Math.cos(shockA)*shockR,t,Math.sin(shockA)*shockR);
    jetShock.push(Math.cos(shockA)*shockR,-t,Math.sin(shockA)*shockR);
   }
  }

  // Shadow first: opaque points write depth, while all plasma is additive.
  addPoints(horizon,{color:0x010207,size:.185,opacity:1,transparent:false,blending:1,depthWrite:true,speed:0});
  addPoints(outerDust,{color:0x7D456A,size:.018,opacity:.17,speed:.045,axis:'y'});
  addPoints(outerCrimson,{color:0xA92E45,size:.026,opacity:.42,speed:.075,axis:'y'});
  addPoints(midAmber,{color:0xF05A2E,size:.031,opacity:.66,speed:.105,axis:'y'});
  addPoints(innerGold,{color:0xFFAD4B,size:.036,opacity:.83,speed:.14,axis:'y'});
  addPoints(innerWhite,{color:0xFFF0C4,size:.041,opacity:.98,speed:.17,axis:'y'});
  addPoints(spiralRibbons,{color:0xFFF7E3,size:.035,opacity:.72,speed:.19,axis:'y'});
  addPoints(hotFilaments,{color:0xFFB36A,size:.024,opacity:.47,speed:.16,axis:'y'});
  addPoints(photonRing,{color:0xFFF6DC,size:.048,opacity:1,speed:.075,axis:'y'});
  addPoints(lensedUpper,{color:0xE7D8FF,size:.033,opacity:.72,speed:.035,axis:'y'});
  addPoints(lensedLower,{color:0xFFB97A,size:.028,opacity:.57,speed:.03,axis:'y'});
  addPoints(jetShock,{color:0x9B9BFF,size:.022,opacity:.3,speed:.028,axis:'y'});
  addPoints(jetBlue,{color:0x79DFFF,size:.032,opacity:.57,speed:.035,axis:'y'});
  addPoints(jetViolet,{color:0xA89CFF,size:.03,opacity:.5,speed:.032,axis:'y'});
  addPoints(jetCore,{color:0xE3F7FF,size:.026,opacity:.72,speed:.04,axis:'y'});

  const layers=subjectObjects.slice(-15);
  for(const object of layers)object.rotation.x=.24;
 }
 function makeSun(){
  const surface=[],brightSurface=[],granules=[],corona=[],prominenceA=[],prominenceB=[],spicules=[],sunspots=[];
  const surfaceCount=isMobile?2800:5200;
  for(let i=0;i<surfaceCount;i++){
   const y=rand(-1,1),a=rand(0,Math.PI*2),r=Math.sqrt(1-y*y),j=rand(.986,1.014);
   const p=[Math.cos(a)*r*.94*j,y*.94*j,Math.sin(a)*r*.94*j];
   surface.push(...p);
   if(i%4===0)brightSurface.push(...p);
   if(i%2===0)granules.push(...sphereCloud(1,.94,{jitter:.014}));
  }
  for(let i=0;i<(isMobile?1300:2600);i++){
   const a=rand(0,Math.PI*2),r=rand(.94,1.78),z=gaussian()*.15;
   const x=Math.cos(a)*r,y=Math.sin(a)*r;
   corona.push(x,y,z);
   if(i%4===0)spicules.push(x*rand(1.02,1.22),y*rand(1.02,1.22),z*.7);
  }
  for(let i=0;i<280;i++){
   const a=rand(-.4,.55),r=rand(.82,1.35),w=rand(.035,.11);
   prominenceA.push(Math.cos(a)*r,Math.sin(a)*r,gaussian()*w);
   prominenceB.push(Math.cos(a+Math.PI)*r*.94,Math.sin(a+Math.PI)*r*.94,gaussian()*w*.7);
  }
  const spotCenters=[[-.42,.18], [.34,-.31], [1.12,.12], [-1.38,-.22]];
  for(const [longitude,latitude] of spotCenters){
   for(let i=0;i<34;i++){
    const lon=longitude+gaussian()*.055,lat=latitude+gaussian()*.038;
    const x=Math.cos(lat)*Math.cos(lon),y=Math.sin(lat),z=Math.cos(lat)*Math.sin(lon);
    sunspots.push(x*.949,y*.949,z*.949);
   }
  }
  addPoints(corona,{color:0xFF6A1F,size:.03,opacity:.28,speed:.017,axis:'y'});
  addPoints(spicules,{color:0xFFD16A,size:.025,opacity:.44,speed:.033,axis:'y'});
  addPoints(prominenceA,{color:0xFF7B36,size:.035,opacity:.58,speed:.026,axis:'y'});
  addPoints(prominenceB,{color:0xFFB24F,size:.028,opacity:.4,speed:.021,axis:'y'});
  addPoints(surface,{color:0xF77A21,size:.043,opacity:.9,speed:.035,axis:'y'});
  addPoints(granules,{color:0xFFAE31,size:.035,opacity:.74,speed:.04,axis:'y'});
  addPoints(brightSurface,{color:0xFFE28A,size:.028,opacity:.66,speed:.038,axis:'y'});
  addPoints(sunspots,{color:0x40130D,size:.062,opacity:1,transparent:false,blending:1,depthWrite:true,speed:0});
 }
 function pointInPolygon(point,polygon){
  const [x,y]=point;let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
   const [xi,yi]=polygon[i],[xj,yj]=polygon[j];
   const hit=((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi+1e-9)+xi);
   if(hit)inside=!inside;
  }
  return inside;
 }
 function makeEarth(){
  const ocean=[],shallowOcean=[],forest=[],grass=[],desert=[],ice=[],clouds=[],highClouds=[],cityLights=[],atmosphere=[];
  const continents=[
   [[-168,70],[-150,62],[-137,58],[-130,51],[-124,47],[-124,39],[-117,32],[-106,24],[-98,17],[-83,9],[-77,8],[-80,25],[-95,30],[-105,42],[-115,53],[-128,59],[-145,67]],
   [[-74,60],[-52,60],[-39,73],[-46,82],[-62,84],[-72,75]],
   [[-82,12],[-70,10],[-60,5],[-49,-3],[-44,-17],[-51,-28],[-57,-39],[-68,-55],[-75,-40],[-79,-18]],
   [[-12,36],[5,37],[27,31],[39,12],[49,-12],[39,-34],[20,-35],[10,-27],[-1,-5],[-15,15]],
   [[-10,36],[-8,54],[5,60],[19,70],[39,70],[55,58],[75,57],[88,69],[110,73],[137,69],[159,60],[177,52],[160,42],[142,37],[128,30],[122,20],[106,8],[95,9],[82,7],[70,23],[58,25],[48,40],[35,39],[28,48],[16,46],[8,42]],
   [[112,-11],[130,-10],[146,-17],[154,-27],[146,-39],[130,-44],[116,-34]],
   [[-180,-68],[-135,-72],[-90,-70],[-45,-73],[0,-70],[45,-73],[90,-70],[135,-72],[180,-68],[150,-82],[80,-84],[0,-82],[-80,-84],[-150,-82]]
  ];
  const count=isMobile?6100:10800;
  for(let i=0;i<count;i++){
   const sinLat=rand(-1,1),lat=Math.asin(sinLat),lon=rand(-Math.PI,Math.PI),latDeg=lat*180/Math.PI,lonDeg=lon*180/Math.PI;
   const x=Math.cos(lon)*Math.cos(lat),y=Math.sin(lat),z=Math.sin(lon)*Math.cos(lat);
   const land=continents.some(poly=>pointInPolygon([lonDeg,latDeg],poly));
   const p=[x*.985,y*.985,z*.985];
   if(land){
    if(Math.abs(latDeg)>65||latDeg<-69)ice.push(...p);
    else if((lonDeg>5&&lonDeg<42&&latDeg>10&&latDeg<31)||(lonDeg>112&&latDeg<-15))desert.push(...p);
    else if(Math.abs(latDeg)<23||Math.random()>.36)forest.push(...p);
    else grass.push(...p);
    if(i%19===0)cityLights.push(x*1.002,y*1.002,z*1.002);
   }else{
    if(Math.abs(latDeg)<34&&Math.random()<.26)shallowOcean.push(...p);else ocean.push(...p);
   }
   const cloudBand=Math.sin(lon*3.1+Math.sin(lat*5.4))*.55+Math.sin(lon*8.2-lat*2.1)*.25+Math.cos(lat*11+lon)*.2;
   if(i%4===0&&cloudBand>.34)clouds.push(x*1.018,y*1.018,z*1.018);
   if(i%17===0&&cloudBand>.55)highClouds.push(x*1.027,y*1.027,z*1.027);
  }
  for(let i=0;i<1300;i++){
   const y=rand(-1,1),a=rand(0,Math.PI*2),r=Math.sqrt(1-y*y),d=rand(1.025,1.095);
   atmosphere.push(Math.cos(a)*r*d,y*d,Math.sin(a)*r*d);
  }
  addPoints(atmosphere,{color:0x4EBBFF,size:.024,opacity:.38,speed:.015,axis:'y'});
  addPoints(ocean,{color:0x0755A5,size:.035,opacity:.93,speed:.025,axis:'y'});
  addPoints(shallowOcean,{color:0x1CA6D8,size:.031,opacity:.7,speed:.028,axis:'y'});
  addPoints(forest,{color:0x328A56,size:.034,opacity:.94,speed:.032,axis:'y'});
  addPoints(grass,{color:0x87B95D,size:.034,opacity:.9,speed:.032,axis:'y'});
  addPoints(desert,{color:0xC6A06A,size:.033,opacity:.86,speed:.03,axis:'y'});
  addPoints(ice,{color:0xDDF3FF,size:.035,opacity:.94,speed:.026,axis:'y'});
  addPoints(cityLights,{color:0xFFD78C,size:.018,opacity:.42,speed:.032,axis:'y'});
  addPoints(clouds,{color:0xE4F5FF,size:.029,opacity:.64,speed:.038,axis:'y'});
  addPoints(highClouds,{color:0xFFFFFF,size:.023,opacity:.38,speed:.043,axis:'y'});
 }
 function makeSombrero(){
  const disk=[],dust=[],bulge=[],halo=[];
  const diskCount=isMobile?3000:5200;
  for(let i=0;i<diskCount;i++){
   const r=rand(.78,3.25),a=rand(0,Math.PI*2),w=gaussian()*.023;
   disk.push(Math.cos(a)*r,w,Math.sin(a)*r);
  }
  for(let i=0;i<(isMobile?1250:2250);i++){
   const r=rand(1.03,1.42),a=rand(0,Math.PI*2);
   dust.push(Math.cos(a)*r,gaussian()*.012,Math.sin(a)*r);
  }
  for(let i=0;i<2200;i++){
   const r=Math.pow(Math.random(),2)*1.02,a=rand(0,Math.PI*2);
   bulge.push(Math.cos(a)*r,gaussian()*.2,Math.sin(a)*r);
  }
  for(let i=0;i<1100;i++){
   const a=rand(0,Math.PI*2),r=rand(2.4,3.55);
   halo.push(Math.cos(a)*r,gaussian()*.085,Math.sin(a)*r);
  }
  addPoints(halo,{color:0xA6BFFF,size:.019,opacity:.28,speed:0,axis:'y'});
  addPoints(disk,{color:0xB8C9FF,size:.022,opacity:.42,speed:0,axis:'y'});
  addPoints(bulge,{color:0xFFE0A0,size:.043,opacity:.92,speed:0,axis:'y'});
  addPoints(dust,{color:0x100D15,size:.064,opacity:1,transparent:false,blending:1,depthWrite:true,speed:0});
  subjectObjects.forEach(p=>p.rotation.x=1.13);
 }
 function makeNebula(){
  const crimson=[],magenta=[],blue=[],teal=[],brightStars=[],dust=[],filaments=[],trapezium=[];
  const clusters=[[-1.15,.18,.05,.48,.34,.28],[.2,.48,-.16,.58,.42,.32],[1.12,-.28,.1,.42,.55,.3],[-.24,-.52,-.22,.62,.3,.36]];
  const count=isMobile?3600:7000;
  for(let i=0;i<count;i++){
   const c=clusters[i%clusters.length],x=c[0]+gaussian()*c[3],y=c[1]+gaussian()*c[4],z=c[2]+gaussian()*c[5];
   const colorPick=Math.random(),p=[x,y,z];
   if(colorPick<.25)crimson.push(...p);else if(colorPick<.51)magenta.push(...p);else if(colorPick<.83)blue.push(...p);else teal.push(...p);
   if(i%9===0)dust.push(x*1.14,y*1.14,z*1.12);
   if(i%15===0)brightStars.push(x*rand(.97,1.08),y*rand(.97,1.08),z*rand(.97,1.08));
   if(i%21===0)filaments.push(x*1.035,y*1.035,z*1.035);
  }
  addPoints(crimson,{color:0xFF4F74,size:.039,opacity:.31,speed:.009,axis:'y'});
  addPoints(magenta,{color:0xD65BFF,size:.042,opacity:.4,speed:.012,axis:'y'});
  addPoints(blue,{color:0x398CFF,size:.038,opacity:.44,speed:.014,axis:'y'});
  addPoints(teal,{color:0x51E7E4,size:.031,opacity:.3,speed:.011,axis:'y'});
  addPoints(dust,{color:0xFF9BBC,size:.018,opacity:.21,speed:.018,axis:'y'});
  addPoints(filaments,{color:0xA9B8FF,size:.021,opacity:.24,speed:.013,axis:'y'});
  addPoints(brightStars,{color:0xFFF3E6,size:.039,opacity:.92,speed:.016,axis:'y'});
  for(const [x,y,z] of [[-.10,.04,.02],[.08,.10,-.04],[.13,-.06,.035],[-.045,-.12,-.02]]){
   for(let i=0;i<52;i++)trapezium.push(x+gaussian()*.018,y+gaussian()*.018,z+gaussian()*.018);
  }
  addPoints(trapezium,{color:0xFFF7E4,size:.052,opacity:1,speed:.006,axis:'y'});
 }
 function clearSubject(){
  for(const object of subjectObjects){
   scene.remove(object);
   object.geometry.dispose();
   object.material.dispose();
  }
  subjectObjects.length=0;
 }
 function addInteriorSpeckles(mode){
  // Fine-grain stellar dust layered INSIDE every cosmic model, not only in the background.
  // Sample the existing model points so the extra grains follow each object's actual silhouette.
  const sourceObjects=subjectObjects.slice();
  const candidates=[];
  for(const object of sourceObjects){
   const attribute=object.geometry?.getAttribute('position');
   if(!attribute)continue;
   const stride=Math.max(1,Math.floor(attribute.count/2600));
   for(let i=0;i<attribute.count;i+=stride){
    if(Math.random()>.34)continue;
    const x=attribute.getX(i),y=attribute.getY(i),z=attribute.getZ(i);
    const spread=.006;
    candidates.push(x+(Math.random()-.5)*spread,y+(Math.random()-.5)*spread,z+(Math.random()-.5)*spread);
   }
  }
  const maxCount=isMobile?1450:2600;
  if(candidates.length>maxCount*3){
   const compact=[];
   for(let i=0;i<candidates.length/3;i++){
    if(i%Math.ceil(candidates.length/3/maxCount)===0)compact.push(candidates[i*3],candidates[i*3+1],candidates[i*3+2]);
   }
   candidates.length=0;candidates.push(...compact);
  }
  const tint=mode==='sun'?0xFFE6A0:mode==='black-hole'?0xFFE2C2:mode==='nebula'?0xE8D9FF:mode==='earth'?0xD7F3FF:0xE4EEFF;
  addPoints(candidates,{color:tint,size:isMobile?.012:.014,opacity:.48,speed:.012,axis:'y'});
 }
 function setObjectOpacity(object,value){
  if(object.material?.uniforms?.uOpacity)object.material.uniforms.uOpacity.value=value;
  if(object.material)object.material.opacity=value;
 }
 function buildMode(mode,initial=false){
  clearSubject();currentMode=mode;subjectRotationX=0;subjectRotationY=0;
  subjectFade=initial?1:0;cameraTargetX=0;cameraTargetY=0;
  modeTransition=initial?null:{started:performance.now(),duration:1250,fromZoom:Math.max(zoomLevel,16),toZoom:mode==='black-hole'?8.9:mode==='exoplanets'?9.8:11.5};
  if(!initial)zoomLevel=Math.max(zoomLevel,16);
  addNasaInspiredCosmic(mode);
  setBackgroundSunVisible(mode!=='sun');
  subjectObjects.forEach(object=>{object.userData.codexBaseRotation={x:object.rotation.x,y:object.rotation.y,z:object.rotation.z};object.userData.codexBaseOpacity=object.material.uniforms?.uOpacity?.value??object.material.opacity??1; if(!initial){object.material.transparent=true;if(object.material.uniforms?.uOpacity)object.material.uniforms.uOpacity.value=0;object.material.opacity=0;}});
  spinRate=mode==='black-hole'?.018:mode==='earth'?.12:mode==='sun'?.085:mode==='nebula'?.035:mode==='exoplanets'?.018:.055;
  applySubjectRotation();
  const descriptions={
   'milky-way':'Bima Sakti · spiral arms, star fields, and a luminous galactic core.',
   'black-hole':'Black Hole · dark event-horizon shadow, horizontal hot accretion disk, photon ring, and gravitationally lensed light.',
   'sun':'Sun · layered solar surface, active prominences, corona, and sunspot regions.',
   'earth':'Earth · blue oceans, continental regions, cloud bands, and atmospheric glow.',
   'andromeda':'Andromeda · broad twin spiral arms, stellar halo, and a bright galactic core.',
   'sombrero':'Sombrero Galaxy · edge-on disk, central bulge, and a dark dust lane.',
   'nebula':'Orion Nebula · rounded turbulent gas cloud, dark dust pillars, blue-pink ionized filaments, and the Trapezium cluster.',
   'exoplanets':'TRAPPIST-1 System · seven exoplanet worlds arranged in a compact 3D orbital view.'
  };
  const description=$('#cosmicModeDescription');if(description)description.textContent=descriptions[mode]||descriptions['milky-way'];
  hero.dataset.cosmicMode=mode;
  modeButtons.forEach(button=>{
   const selected=button.dataset.cosmicMode===mode;
   button.classList.toggle('active',selected);
   button.setAttribute('aria-pressed',String(selected));
  });
  resize();
 }
 function resize(){
  const width=Math.max(1,hero.clientWidth),height=Math.max(1,hero.clientHeight);
  renderer.setSize(width,height,false);
  camera.aspect=width/height;camera.updateProjectionMatrix();
  const compact=width<560,medium=width<900;
  subjectScale=currentMode==='black-hole'?(compact?.96:1):currentMode==='exoplanets'?(compact?.92:medium?.96:1):currentMode==='nebula'?(compact?.94:medium?1.0:1.04):(compact?.78:medium?.9:1);
  // Keep the camera aimed at the center while the model itself sits in the
  // right-hand lane. Aiming at subjectX would cancel the offset and center it.
  subjectX=0;
  subjectY=compact?.05:medium?.12:.08;
  cameraTargetX=0;cameraTargetY=0;
  for(const object of subjectObjects){
   const pos=object.userData.codexBasePosition||{x:0,y:0,z:0},scale=object.userData.codexBaseScale||{x:1,y:1,z:1};
   object.position.set(pos.x+subjectX,pos.y+subjectY,pos.z);
   object.scale.set(scale.x*subjectScale,scale.y*subjectScale,scale.z*subjectScale);
  }
  if(currentMode==='exoplanets')applySubjectRotation();
  camera.position.z=zoomLevel;
 }
 makeBackgroundStars();
 const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
 if(resizeObserver)resizeObserver.observe(hero);
 window.addEventListener('resize',resize,{passive:true});
 let pointerX=0,pointerY=0,frame=0,visible=true,lastTime=0;
 let adaptiveWindowStart=performance.now(),adaptiveFrames=0,adaptiveSlowFrames=0,adaptiveFastFrames=0;
 function adaptUltraResolution(now,dt){
  if(qualityPreset!=='ultra')return;
  adaptiveFrames++;if(dt>1/55)adaptiveSlowFrames++;if(dt<1/100)adaptiveFastFrames++;
  if(now-adaptiveWindowStart<2600)return;
  const slowRatio=adaptiveSlowFrames/Math.max(1,adaptiveFrames),fastRatio=adaptiveFastFrames/Math.max(1,adaptiveFrames);
  const minDpr=isMobile?1.02:1.25,maxDpr=Math.min(nativeDpr*1.12,qualityProfile().dpr);
  if(slowRatio>.48&&renderDpr>minDpr){renderDpr=Math.max(minDpr,renderDpr-.10);renderer.setPixelRatio(renderDpr);}
  else if(fastRatio>.72&&renderDpr<maxDpr-.025){renderDpr=Math.min(maxDpr,renderDpr+.045);renderer.setPixelRatio(renderDpr);}
  adaptiveWindowStart=now;adaptiveFrames=0;adaptiveSlowFrames=0;adaptiveFastFrames=0;
 }
 function applyZoom(value){
  zoomLevel=Math.max(1.35,Math.min(24,Number(value)||11.5));
  camera.position.z=zoomLevel;
  if(zoomControl&&Number(zoomControl.value)!==zoomLevel)zoomControl.value=String(zoomLevel);
  if(zoomOutput)zoomOutput.textContent=Math.round(11.5/zoomLevel*100)+'%';
 }
 function pointerDistance(){
  const points=[...activePointers.values()];
  if(points.length<2)return 0;
  return Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
 }
 function finishPointer(event){
  activePointers.delete(event.pointerId);
  if(activePointers.size<2)isPinching=false;
  if(activePointers.size===1){
   const remaining=[...activePointers.values()][0];
   lastDragX=remaining.x;lastDragY=remaining.y;isDragging=true;
  }else if(activePointers.size===0){isDragging=false;canvas.classList.remove('is-dragging');}
 }
 canvas.addEventListener('pointerdown',event=>{
  if(event.button!==undefined&&event.button!==0)return;
  const rect=hero.getBoundingClientRect(),localX=event.clientX-rect.left;
  if(localX<rect.width*.30||event.target!==canvas)return;
  activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  try{canvas.setPointerCapture(event.pointerId);}catch{}
  if(activePointers.size>=2){
   isDragging=false;isPinching=true;dragVelocityX=0;dragVelocityY=0;pinchStartDistance=Math.max(1,pointerDistance());pinchStartZoom=zoomLevel;
   canvas.classList.remove('is-dragging');
  }else{
   isDragging=true;isPinching=false;lastDragX=event.clientX;lastDragY=event.clientY;lastDragTime=performance.now();dragVelocityX=0;dragVelocityY=0;
   canvas.classList.add('is-dragging');
  }
  event.preventDefault();
 });
 canvas.addEventListener('pointermove',event=>{
  const rect=hero.getBoundingClientRect();
  pointerX=(event.clientX-rect.left)/Math.max(1,rect.width)-.5;
  pointerY=(event.clientY-rect.top)/Math.max(1,rect.height)-.5;
  if(activePointers.has(event.pointerId))activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(isPinching&&activePointers.size>=2){
   const distance=pointerDistance();
   applyZoom(pinchStartZoom+(pinchStartDistance-distance)*.052);
   return;
  }
  if(!isDragging||!activePointers.has(event.pointerId))return;
  const dx=event.clientX-lastDragX,dy=event.clientY-lastDragY;
  lastDragX=event.clientX;lastDragY=event.clientY;
  const now=performance.now(),elapsed=Math.max(.008,(now-lastDragTime)/1000);lastDragTime=now;
  const yaw=dx*.0062,pitch=dy*.0052;
  subjectRotationY=(subjectRotationY+yaw)%(Math.PI*2);
  subjectRotationX=Math.max(-1.45,Math.min(1.45,subjectRotationX+pitch));
  dragVelocityX=yaw/elapsed;dragVelocityY=pitch/elapsed;
  applySubjectRotation();
 },{passive:true});
 canvas.addEventListener('pointerup',finishPointer,{passive:true});
 canvas.addEventListener('pointercancel',finishPointer,{passive:true});
 canvas.addEventListener('lostpointercapture',finishPointer,{passive:true});
 canvas.addEventListener('wheel',event=>{
  event.preventDefault();applyZoom(zoomLevel+event.deltaY*.018);
 },{passive:false});
 if(zoomControl){zoomControl.addEventListener('input',()=>applyZoom(zoomControl.value));applyZoom(zoomControl.value);}
 if(autoRotateButton){autoRotateButton.addEventListener('click',()=>{autoRotate=!autoRotate;autoRotateButton.setAttribute('aria-pressed',String(autoRotate));autoRotateButton.textContent='AUTO ROTATE · '+(autoRotate?'ON':'OFF');});}
 if(resetViewButton){resetViewButton.addEventListener('click',()=>{subjectRotationX=0;subjectRotationY=0;dragVelocityX=0;dragVelocityY=0;applySubjectRotation();pointerX=0;pointerY=0;applyZoom(currentMode==='black-hole'?8.9:currentMode==='exoplanets'?9.8:11.5);if(autoRotateButton){autoRotate=true;autoRotateButton.setAttribute('aria-pressed','true');autoRotateButton.textContent='AUTO ROTATE · ON';}});}
 function applyQualityPreset(value,rebuild=true){
  qualityPreset=['smooth','max','ultra'].includes(value)?value:'max';
  hero.dataset.cosmicQuality=qualityPreset;
  adaptiveWindowStart=performance.now();adaptiveFrames=0;adaptiveSlowFrames=0;adaptiveFastFrames=0;
  const profile=qualityProfile();renderDpr=Math.min(nativeDpr*1.12,profile.dpr);renderer.setPixelRatio(renderDpr);
  try{renderer.toneMapping=4;renderer.toneMappingExposure=qualityPreset==='ultra'?1.22:qualityPreset==='max'?1.12:1.04;}catch{}
  const fxStrength=qualityPreset==='ultra'?1:qualityPreset==='max'?.76:.48;
  for(const object of [...subjectObjects,...fixedObjects]){if(object.material?.uniforms?.uGlow)object.material.uniforms.uGlow.value=profile.glow;if(object.material?.uniforms?.uEffectStrength)object.material.uniforms.uEffectStrength.value=object.userData.codexAdditive?fxStrength*.36:fxStrength;}
  for(const object of fixedObjects){scene.remove(object);object.geometry?.dispose();object.material?.dispose();}
  fixedObjects.length=0;solarSourceObjects.length=0;makeBackgroundStars();setBackgroundSunVisible(currentMode!=='sun');
  resize();
  if(rebuild){clearSubject();buildMode(currentMode,true);}
  const label=$('#cosmicQualityLabel');if(label)label.textContent='ACTIVE';
 }
 if(qualitySelect){qualitySelect.addEventListener('change',()=>applyQualityPreset(qualitySelect.value,true));}
 if(photoButton){photoButton.addEventListener('click',async()=>{
  if(photoButton.disabled)return;
  const previousText=photoButton.textContent;photoButton.disabled=true;photoButton.textContent='RENDERING…';
  if(frame)cancelAnimationFrame(frame);frame=0;
  const oldAspect=camera.aspect,oldZoom=zoomLevel,oldDpr=renderDpr,oldCameraX=camera.position.x,oldCameraY=camera.position.y;
  try{
   // Render a clean portrait wallpaper; fall back to HD on limited mobile GPUs.
   renderer.setPixelRatio(1);renderer.setClearColor(0x030611,1);
   let blob=null,photoSize=[1080,1920];
   for(const size of [[1080,1920],[720,1280]]){
    try{photoSize=size;renderer.setSize(size[0],size[1],false);camera.aspect=size[0]/size[1];camera.position.set(0,0,currentMode==='exoplanets'?10.8:Math.max(9.2,Math.min(zoomLevel,10.8)));camera.updateProjectionMatrix();camera.lookAt(0,0,0);renderer.render(scene,camera);blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(blob)break;}catch(exportError){console.warn('Wallpaper resolution fallback:',exportError);}
   }
   if(!blob)throw new Error('Browser gagal membuat PNG.');
   const url=URL.createObjectURL(blob),link=document.createElement('a');
   link.href=url;link.download=`codex-${currentMode}-wallpaper-${photoSize[0]}x${photoSize[1]}.png`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
   photoButton.textContent='SAVED ✓';
  }catch(error){console.error('Cosmic wallpaper export failed:',error);photoButton.textContent='PHOTO ERROR';}
  finally{
   camera.aspect=oldAspect;camera.position.set(oldCameraX,oldCameraY,oldZoom);camera.updateProjectionMatrix();renderDpr=oldDpr;renderer.setPixelRatio(renderDpr);renderer.setClearColor(0x000000,0);renderer.setSize(Math.max(1,hero.clientWidth),Math.max(1,hero.clientHeight),false);camera.lookAt(cameraTargetX,cameraTargetY,0);photoButton.disabled=false;resume();
   setTimeout(()=>{photoButton.textContent=previousText;},1800);
  }
 });}
 hero.addEventListener('pointermove',event=>{
  const rect=hero.getBoundingClientRect();
  pointerX=(event.clientX-rect.left)/Math.max(1,rect.width)-.5;
  pointerY=(event.clientY-rect.top)/Math.max(1,rect.height)-.5;
 },{passive:true});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 function render(now){
  const dt=lastTime?Math.min(.05,(now-lastTime)/1000):1/60;
  lastTime=now;
  const drift=motion.matches?0:1;
  const parallax=innerWidth<760?.12:.28;
  if(!isDragging&&!isPinching){camera.position.x+=(cameraTargetX+pointerX*parallax-camera.position.x)*.035;camera.position.y+=(cameraTargetY-pointerY*parallax*.55-camera.position.y)*.035;}
  camera.lookAt(cameraTargetX,cameraTargetY,0);
  if(modeTransition){const t=Math.min(1,(now-modeTransition.started)/modeTransition.duration),ease=t*t*(3-2*t);zoomLevel=modeTransition.fromZoom+(modeTransition.toZoom-modeTransition.fromZoom)*ease;camera.position.z=zoomLevel;subjectFade=ease;for(const object of subjectObjects){const base=object.userData.codexBaseOpacity??1;setObjectOpacity(object,base*subjectFade);}if(t>=1){const finalZoom=modeTransition.toZoom;modeTransition=null;zoomLevel=finalZoom;camera.position.z=zoomLevel;subjectFade=1;}}
  for(const object of [...fixedObjects,...subjectObjects]){const material=object.material;if(material?.uniforms?.uTime)material.uniforms.uTime.value=now*.001;if(material?.uniforms?.uGlow)material.uniforms.uGlow.value=qualityProfile().glow;if(material?.uniforms?.uEffectStrength){const fx=qualityPreset==='ultra'?1:qualityPreset==='max'?.76:.48;material.uniforms.uEffectStrength.value=object.userData.codexAdditive?fx*.36:fx;}if(material?.uniforms?.uLightDir)material.uniforms.uLightDir.value.copy(solarLightView);if(object.userData.codexSpin)object.userData.codexSelfRotationY=(object.userData.codexSelfRotationY||0)+object.userData.codexSpin*dt;}
  if(autoRotate&&!isDragging&&!isPinching){
   subjectRotationY=(subjectRotationY+spinRate*dt*drift)%(Math.PI*2);
   for(const object of fixedObjects)object.rotation.y+=.0008*dt*60*drift;
  }
  if(!isDragging&&!isPinching&&(Math.abs(dragVelocityX)+Math.abs(dragVelocityY)>.003)){
   subjectRotationY=(subjectRotationY+dragVelocityX*dt)%(Math.PI*2);
   subjectRotationX=Math.max(-1.45,Math.min(1.45,subjectRotationX+dragVelocityY*dt));
   const damping=Math.exp(-5.2*dt);dragVelocityX*=damping;dragVelocityY*=damping;
  }
  applySubjectRotation();
  adaptUltraResolution(now,dt);
  renderer.render(scene,camera);
 }
 function loop(now){
  if(!visible||document.hidden){frame=0;return;}
  render(now);
  frame=requestAnimationFrame(loop);
 }
 function resume(){
  if(frame)cancelAnimationFrame(frame);frame=0;
  if(!visible||document.hidden)return;
  lastTime=0;
  if(motion.matches){render(performance.now());return;}
  frame=requestAnimationFrame(loop);
 }
 modeButtons.forEach(button=>button.addEventListener('click',()=>{const next=button.dataset.cosmicMode;if(next!==currentMode&&!modeTransition)buildMode(next);}));
 const visibilityObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume();},{threshold:0}):null;
 if(visibilityObserver)visibilityObserver.observe(hero);
 document.addEventListener('visibilitychange',resume);
 motion.addEventListener('change',resume);
 // One distant shooting star about every six seconds (20 per two minutes).
 // It is a short, tapered luminous streak with a hot head and soft ionized tail.
 const meteorLayer=$('#cosmicMeteorLayer');
 let meteorTimer=0;
 function spawnDistantMeteor(){
  if(!meteorLayer||document.hidden||!visible||!document.querySelector('#view-cosmic')?.classList.contains('active'))return;
  const meteor=document.createElement('span');
  meteor.className='cosmic-shooting-star';
  meteor.style.setProperty('--meteor-x',(48+Math.random()*58)+'%');
  meteor.style.setProperty('--meteor-y',(4+Math.random()*70)+'%');
  meteor.style.setProperty('--meteor-angle',(-34+Math.random()*13)+'deg');
  meteor.style.setProperty('--meteor-scale',(0.72+Math.random()*.62).toFixed(2));
  meteorLayer.appendChild(meteor);
  meteor.addEventListener('animationend',()=>meteor.remove(),{once:true});
 }
 if(meteorLayer){
  spawnDistantMeteor();
  meteorTimer=window.setInterval(spawnDistantMeteor,6000);
 }
 applyQualityPreset(qualityPreset,false);
 buildMode('milky-way',true);
 resize();resume();
}
let cosmicEngineStarted=false;
function startCosmicEngine(){
 if(cosmicEngineStarted)return;
 cosmicEngineStarted=true;
 // Wait two frames so the Cosmic view is visible and has real layout dimensions.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  particles().catch(error=>{
   cosmicEngineStarted=false;
   console.error('Codex cosmic scene startup failed:',error);
   const canvas=$('#field');
   if(canvas){canvas.hidden=true;canvas.dataset.error=String(error?.message||error||'Unknown error');}
   const label=$('#cosmicQualityLabel');
   if(label){label.textContent='3D ERROR';label.title=String(error?.message||error||'Unknown error');}
  });
 }));
}
// Cosmic WebGL is intentionally not initialized on initial dashboard load.

