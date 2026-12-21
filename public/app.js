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
   displayName:currentUser.displayName||"Coder", xp:state.xp,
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
async function callAI(payload){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),55000);try{const response=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal,cache:"no-store"});const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{const preview=String(raw||"").replace(/\s+/g," ").slice(0,140);throw new Error(`API Vercel mengirim respons bukan JSON (HTTP ${response.status}). ${preview||"Respons kosong."}`);}if(!response.ok)throw new Error(data.error||`AI request gagal (HTTP ${response.status}).`);return data;}catch(e){if(e.name==="AbortError")throw new Error("AI terlalu lama merespons (55 detik). Coba lagi.");throw e;}finally{clearTimeout(timeout);}}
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
 if(typeof updateAgentQuotaLabel==='function')updateAgentQuotaLabel();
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

function renderBuilderConsole(message) {
  if (!builderStatus) return;
  builderStatus.textContent = message;
  builderStatus.classList.remove('error');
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
    const buildId = await createCloudApk(
      zip,
      logo,
      name,
      version,
      renderBuilderConsole,
      sourceMode ? 'source' : 'android'
    );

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


// DEPLOY PROJECT — provider operations are routed through a server-side API.
let deployPlatform='vercel';
let deployProjects=[];
const deployApi=async(action,payload={})=>{
 if(!currentUser) throw new Error('Login terlebih dahulu untuk mengelola deployment.');
 const idToken=await currentUser.getIdToken();
 const response=await fetch('/api/deploy',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${idToken}`},cache:'no-store',body:JSON.stringify({action,platform:deployPlatform,...payload})});
 const raw=await response.text();let data={};try{data=JSON.parse(raw)}catch{}
 if(!response.ok)throw new Error(data.error||`Deployment API belum tersedia (HTTP ${response.status}).`);
 return data;
};
function deployMessage(message,isError=false){
 const el=$('#deployResult');if(el){el.textContent=message;el.classList.toggle('error',isError);}
}
function selectedDeployProject(){return deployProjects.find(p=>String(p.id)===String($('#deployProjectSelect').value));}
function renderDeployProjects(items=[]){
 deployProjects=Array.isArray(items)?items:[];
 const select=$('#deployProjectSelect');if(!select)return;
 const previous=select.value;
 select.innerHTML='<option value="">Pilih project dari provider</option>'+deployProjects.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name||p.id)}${p.url?' — '+escapeHtml(p.url):''}</option>`).join('');
 if(deployProjects.some(p=>String(p.id)===previous))select.value=previous;
 select.dispatchEvent(new Event('change'));
}
async function refreshDeployProjects(){
 const status=$('#deployConnection');status.textContent='CONNECTING…';
 try{const data=await deployApi('list-projects');renderDeployProjects(data.projects||[]);status.textContent='CONNECTED';deployMessage(`${deployProjects.length} project ditemukan di ${deployPlatform.toUpperCase()}.`);}
 catch(e){status.textContent='API NOT CONNECTED';deployMessage(e.message,true);}
}
document.querySelectorAll('.deploy-platform').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('.deploy-platform').forEach(b=>b.classList.toggle('active',b===button));
 deployPlatform=button.dataset.platform;
 $('#deployConnection').textContent='NOT CONNECTED';
 $('#deployProjectSelect').innerHTML='<option value="">Pilih project dari provider</option>';
 $('#deploySecretList').innerHTML='<div class="empty-state"><div>⌑</div><h3>Pilih project</h3><p>Refresh project untuk memuat data provider.</p></div>';
 $('#codexDomainPreview').textContent=($('#deployProjectName').value||'nama-web').toLowerCase().replace(/[^a-z0-9-]/g,'-');
 deployMessage(deployPlatform==='codex'?'CODEX HOSTING memerlukan server hosting, wildcard DNS, SSL, dan routing codex.my.id. Backend hosting belum dikonfigurasi.':`Provider ${deployPlatform.toUpperCase()} dipilih. Tekan Refresh Projects.`);
}));
$('#refreshDeployProjects')?.addEventListener('click',refreshDeployProjects);
$('#deployProjectSelect')?.addEventListener('change',()=>{
 const p=selectedDeployProject();if(!p)return;
 $('#deployProjectName').value=p.name||'';
 $('#deployProjectUrl').value=p.url||'';
 $('#codexDomainPreview').textContent=(p.name||'nama-web').toLowerCase().replace(/[^a-z0-9-]/g,'-');
});
$('#deployProjectName')?.addEventListener('input',e=>{
 $('#codexDomainPreview').textContent=(e.target.value||'nama-web').toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/^-+|-+$/g,'');
});
async function runDeployAction(action){
 const project=selectedDeployProject(),name=$('#deployProjectName').value.trim();
 if(action!=='deploy'&&!project){deployMessage('Pilih project terlebih dahulu.',true);return;}
 const file=$('#deployProjectFiles').files[0];
 if(action==='deploy'&&!project&&!file){deployMessage('Pilih project atau upload ZIP source.',true);return;}
 const payload={projectId:project?.id||null,name,projectUrl:$('#deployProjectUrl').value.trim()};
 if(file){
  if(file.size>100*1024*1024){deployMessage('ZIP maksimal 100 MB.',true);return;}
  if(!window.JSZip){deployMessage('Library ZIP belum tersedia.',true);return;}
  const archive=await JSZip.loadAsync(file),entries=Object.values(archive.files).filter(x=>!x.dir&&!x.name.startsWith('__MACOSX/'));
  if(!entries.length||entries.length>30){deployMessage('ZIP harus berisi 1–30 file project.',true);return;}
  payload.files=[];
  for(const entry of entries){
   if(entry.name.split('/').includes('..')) throw new Error('Path file ZIP tidak aman.');
   const content=await entry.async('string');
   if(content.length>500000) throw new Error('Setiap file maksimal 500 KB: '+entry.name);
   payload.files.push({path:entry.name,content});
  }
 }
 const button=action==='rename'?$('#renameDeployProject'):action==='edit'?$('#editDeployProject'):$('#deployNow');
 button.disabled=true;const old=button.textContent;button.textContent='PROCESSING…';deployMessage('Mengirim permintaan ke server '+deployPlatform.toUpperCase()+'…');
 try{
  const data=await deployApi(action,payload);
  if(data.projects)renderDeployProjects(data.projects);
  if(data.project){renderDeployProjects([data.project,...deployProjects.filter(p=>String(p.id)!==String(data.project.id))]);$('#deployProjectSelect').value=data.project.id;}
  if(data.url)$('#deployProjectUrl').value=data.url;
  deployMessage(`${data.message||'Berhasil.'}${data.url?' URL: '+data.url:''}`);
  if(data.url)$('#deployProjectUrl').value=data.url;
 }catch(e){deployMessage(e.message,true);}
 finally{button.disabled=false;button.textContent=old;}
}
$('#deployNow')?.addEventListener('click',()=>runDeployAction('deploy'));
$('#renameDeployProject')?.addEventListener('click',()=>runDeployAction('rename'));
$('#editDeployProject')?.addEventListener('click',()=>runDeployAction('edit'));
$('#saveDeploySecret')?.addEventListener('click',async()=>{
 const project=selectedDeployProject(),key=$('#secretName').value.trim(),value=$('#secretValue').value;
 if(!project){deployMessage('Pilih project terlebih dahulu.',true);return;}
 if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)||!value){deployMessage('Nama key tidak valid atau value masih kosong.',true);return;}
 const btn=$('#saveDeploySecret');btn.disabled=true;
 try{await deployApi('set-secret',{projectId:project.id,key,value});$('#secretValue').value='';deployMessage(`Secret ${key} berhasil dikirim ke server.`);await loadDeploySecrets();}
 catch(e){deployMessage(e.message,true);}finally{btn.disabled=false;}
});
async function loadDeploySecrets(){
 const project=selectedDeployProject();if(!project){deployMessage('Pilih project terlebih dahulu.',true);return;}
 try{const data=await deployApi('list-secrets',{projectId:project.id});const list=$('#deploySecretList');const secrets=data.secrets||[];
 list.innerHTML=secrets.length?secrets.map(s=>`<div class="deploy-secret-row"><code>${escapeHtml(s.key||s.name)}</code><span>••••••••</span><button class="text-btn" data-delete-secret="${escapeHtml(s.key||s.name)}">Delete</button></div>`).join(''):'<p class="muted">Belum ada environment key.</p>';
 }catch(e){deployMessage(e.message,true);}
}
$('#loadDeploySecrets')?.addEventListener('click',loadDeploySecrets);
$('#deploySecretList')?.addEventListener('click',async e=>{
 const button=e.target.closest('[data-delete-secret]');if(!button)return;
 const project=selectedDeployProject();if(!project)return;
 try{await deployApi('delete-secret',{projectId:project.id,key:button.dataset.deleteSecret});await loadDeploySecrets();deployMessage('Secret berhasil dihapus.');}
 catch(err){deployMessage(err.message,true);}
});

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
 const io=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting){queue.delete(target);jobs.delete(target);continue}
   if(!motion.matches&&!drawer.open){queue.add(target);if(!raf)raf=requestAnimationFrame(tick)}
  }
 });
 function observe(root){
  if(!root.isConnected||root.closest('script,style,dialog,input,textarea,select,code,pre,time,svg,canvas,.user-bubble,[contenteditable],#repairPercent,#builderTimer'))return;
  if([...root.childNodes].some(n=>n.nodeType===3&&/[a-z0-9]/i.test(n.data))){io.unobserve(root);io.observe(root)}
  for(const child of root.children)observe(child);
 }
 observe(document.body);
 new MutationObserver(records=>{for(const m of records){
   for(const node of m.removedNodes)if(node.nodeType===1){io.unobserve(node);node.querySelectorAll('*').forEach(el=>io.unobserve(el))}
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

// Three.js startup assembly: many classic triangular computer-pointer cursors build the UI.
async function runCursorIntro(){
 const overlay=$('#cursorIntro'),canvas=$('#cursorIntroCanvas');if(!overlay||!canvas)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced){overlay.classList.add('intro-done');setTimeout(()=>overlay.remove(),250);return;}
 try{
  const T=await import('./three.js'),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-innerWidth/2,innerWidth/2,innerHeight/2,-innerHeight/2,.1,100);
  camera.position.z=20;
  const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(0,25);shape.lineTo(7,18);shape.lineTo(12,29);shape.lineTo(16,27);shape.lineTo(11,16);shape.lineTo(21,16);shape.closePath();
  const geometry=new T.ShapeGeometry(shape);
  const cursors=[],count=Math.min(42,Math.max(24,Math.floor(innerWidth/28)));
  const targets=[];
  document.querySelectorAll('.topbar,.sidebar,.welcome-row,.stats-grid,.section-heading,.quick-grid').forEach(el=>{
   const r=el.getBoundingClientRect();if(r.width&&r.height)targets.push({x:r.left+r.width/2-innerWidth/2,y:innerHeight/2-(r.top+r.height/2)});
  });
  for(let i=0;i<count;i++){
   const group=new T.Group(),outline=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x090812,side:T.DoubleSide}));
   outline.scale.set(1.13,1.13,1);outline.position.set(-.5,-.5,-.02);
   const pointer=new T.Mesh(geometry,new T.MeshBasicMaterial({color:i%4===0?0xe6d5ff:0xffffff,side:T.DoubleSide}));
   group.add(outline,pointer);scene.add(group);
   const target=targets[i%Math.max(1,targets.length)]||{x:(Math.random()-.5)*innerWidth*.7,y:(Math.random()-.5)*innerHeight*.6};
   cursors.push({group,x:(Math.random()-.5)*innerWidth*1.5,y:(Math.random()-.5)*innerHeight*1.5,tx:target.x+(Math.random()-.5)*90,ty:target.y+(Math.random()-.5)*65,delay:Math.random()*.42,phase:Math.random()*6.28});
  }
  function resize(){renderer.setSize(innerWidth,innerHeight);camera.left=-innerWidth/2;camera.right=innerWidth/2;camera.top=innerHeight/2;camera.bottom=-innerHeight/2;camera.updateProjectionMatrix();}
  resize();addEventListener('resize',resize,{passive:true});
  const start=performance.now(),duration=2450;let raf;
  function frame(now){
   const t=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-t,3);
   cursors.forEach((c,i)=>{
    const k=Math.max(0,Math.min(1,(t-c.delay)/(1-c.delay)));
    c.group.position.set(c.x+(c.tx-c.x)*(1-Math.pow(1-k,3)),c.y+(c.ty-c.y)*(1-Math.pow(1-k,3)),0);
    c.group.rotation.z=Math.sin(now*.002+c.phase)*.08*(1-k);
    c.group.scale.setScalar(.72+.28*Math.sin(Math.min(1,k)*Math.PI));
    c.group.children.forEach(m=>{m.material.transparent=true;m.material.opacity=1-Math.max(0,(t-.72)/.28);});
   });
   renderer.render(scene,camera);
   const status=$('#cursorIntroStatus');if(status)status.textContent=t<.35?'INITIALIZING INTERFACE':t<.72?'ASSEMBLING COMPONENTS':'FINALIZING WORKSPACE';
   if(t<1)raf=requestAnimationFrame(frame);else{
    cancelAnimationFrame(raf);overlay.classList.add('intro-done');
    setTimeout(()=>{overlay.remove();renderer.dispose();geometry.dispose();},450);
   }
  }
  raf=requestAnimationFrame(frame);
 }catch(error){console.warn('Cursor intro fallback',error);overlay.classList.add('intro-done');setTimeout(()=>overlay.remove(),400);}
}
runCursorIntro();

async function particles(){
 const canvas=$('#field');if(motion.matches)return;
 const T=await import('./three.js');
 const renderer=canvas.getContext('webgl2')?new T.WebGLRenderer({canvas,alpha:true}):{
  setSize(w,h){canvas.width=w;canvas.height=h},
  render(scene,camera){
   const ctx=canvas.getContext('2d'),{width,height}=canvas,point=camera.position.clone();
   scene.updateMatrixWorld();camera.updateMatrixWorld();ctx.clearRect(0,0,width,height);
   for(let i=0;i<200;i++){
    point.fromBufferAttribute(geom.attributes.position,i).applyMatrix4(dust.matrixWorld).project(camera);
    ctx.fillStyle=i%3?'#5deaff85':'#bc71ffac';
    ctx.fillRect((point.x+1)*width/2,(1-point.y)*height/2,i%4===0?3:1.5,1.5);
   }
  }
 };
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.1,60);camera.position.z=12;
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:600},(_,i)=>(Math.random()-.5)*[46,16,9][i%3]),3));
 const dust=new T.Points(geom,new T.PointsMaterial({color:0x76dbff,size:.053,transparent:true,opacity:.66,blending:T.AdditiveBlending}));scene.add(dust);
 const hero=canvas.parentElement;let x=0,y=0,frame=0,last=0,visible=false;
 hero.onpointermove=e=>{const b=hero.getBoundingClientRect();x=(e.clientX-b.left)/b.width-.5;y=(e.clientY-b.top)/b.height-.5};hero.onpointerleave=()=>{x=y=0};
 new ResizeObserver(()=>{if(canvas.clientHeight){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix()}}).observe(hero);
 function loop(now){frame=requestAnimationFrame(loop);if(now-last<40)return;last=now;dust.rotation.y+=.001;dust.position.y=Math.sin(now/2800)*.55;camera.position.x+=(x-camera.position.x)*.12;camera.position.y+=(y-camera.position.y)*.12;renderer.render(scene,camera)}
 function resume(){cancelAnimationFrame(frame);if(visible&&!motion.matches&&!document.hidden)frame=requestAnimationFrame(loop)}
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()}).observe(hero);document.addEventListener('visibilitychange',resume);motion.addEventListener('change',resume);
}
particles().catch(()=>$('#field').hidden=true);
