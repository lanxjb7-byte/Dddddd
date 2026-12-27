const admin = require('firebase-admin');

const FREE_DAILY_LIMIT = 5;
const MAX_PROMPT_CHARS = 8000;
const MAX_OUTPUT_FILES = 30;
const MAX_PROJECT_BYTES = 2.5 * 1024 * 1024;
const MAX_REQUEST_BYTES = 16 * 1024;

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw httpError(503, 'FIREBASE_SERVICE_ACCOUNT belum diatur di Environment Variables.');
    let serviceAccount;
    try { serviceAccount = JSON.parse(raw); }
    catch { throw httpError(503, 'FIREBASE_SERVICE_ACCOUNT harus berupa JSON yang valid.'); }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  return admin;
}

function allowedOrigins() {
  return [...new Set([process.env.ALLOWED_ORIGIN, ...(process.env.ALLOWED_ORIGINS || '').split(',')]
    .map(value => String(value || '').trim().replace(/\/$/, '')).filter(Boolean))];
}

function response(statusCode, data, origin) {
  const allowed = allowedOrigins();
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : (allowed[0] || 'null'),
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff'
    },
    body: statusCode === 204 ? '' : JSON.stringify(data)
  };
}

function dayKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
}

function cleanProjectName(value) {
  return String(value || 'my-codex-website').toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-')
    .replace(/^-|-$/g, '').slice(0, 45) || 'my-codex-website';
}

function sanitizePath(value) {
  if (typeof value !== 'string' || !value || value.length > 180) return null;
  const path = value.replace(/\\/g, '/');
  if (path.startsWith('/') || path.includes('\0') || /^[A-Za-z]:/.test(path)) return null;
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || /[\x00-\x1f]/.test(part))) return null;
  const lower = parts.map(part => part.toLowerCase());
  if (lower.some(part => ['.git', '.vercel', '.netlify', 'node_modules'].includes(part))) return null;
  if (lower.some(part => part === '.env' || (part.startsWith('.env.') && part !== '.env.example'))) return null;
  if (lower.some(part => ['id_rsa', 'id_ed25519', 'server.key', 'private.pem', 'credentials.json'].includes(part))) return null;
  if (!/\.(html|css|js|mjs|json|md|svg|txt|webmanifest|xml|yml|yaml)$/i.test(path)) return null;
  return parts.join('/');
}

async function rateLimit(db, uid, action, limit = 5) {
  const minute = Math.floor(Date.now() / 60000);
  const ref = db.collection('websiteCommandRateLimits').doc(`${uid}_${action}_${minute}`);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.data().count) || 0 : 0;
    if (count >= limit) throw httpError(429, 'Terlalu banyak permintaan dalam waktu singkat. Coba lagi satu menit lagi.');
    tx.set(ref, { uid, minute, count: count + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });
}

async function getQuotaStatus(db, uid) {
  const day = dayKey();
  const [userSnap, usageSnap] = await Promise.all([
    db.collection('deploymentUsers').doc(uid).get(),
    db.collection('websiteCommandUsage').doc(`${uid}_${day}`).get()
  ]);
  const isPro = userSnap.exists && userSnap.data().websiteProEnabled === true;
  const used = usageSnap.exists ? Math.max(0, Number(usageSnap.data().count) || 0) : 0;
  return { day, isPro, used, limit: isPro ? null : FREE_DAILY_LIMIT, remaining: isPro ? null : Math.max(0, FREE_DAILY_LIMIT - used) };
}

async function reserveQuota(db, uid) {
  const day = dayKey();
  const userRef = db.collection('deploymentUsers').doc(uid);
  const usageRef = db.collection('websiteCommandUsage').doc(`${uid}_${day}`);
  let result;
  await db.runTransaction(async tx => {
    const [userSnap, usageSnap] = await Promise.all([tx.get(userRef), tx.get(usageRef)]);
    const isPro = userSnap.exists && userSnap.data().websiteProEnabled === true;
    const used = usageSnap.exists ? Math.max(0, Number(usageSnap.data().count) || 0) : 0;
    if (!isPro && used >= FREE_DAILY_LIMIT) {
      throw httpError(429, `Kuota CREATE WEBSITE Free hari ini sudah habis (${FREE_DAILY_LIMIT}/${FREE_DAILY_LIMIT}). Coba lagi setelah reset pukul 00.00 WITA atau aktifkan CREATE WEBSITE PRO.`);
    }
    const nextUsed = used + 1;
    tx.set(usageRef, {
      uid, day, count: nextUsed,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    result = { day, isPro, used: nextUsed, limit: isPro ? null : FREE_DAILY_LIMIT, remaining: isPro ? null : Math.max(0, FREE_DAILY_LIMIT - nextUsed) };
  });
  return { ...result, ref: usageRef };
}

async function rollbackQuota(usageRef) {
  if (!usageRef) return;
  await admin.firestore().runTransaction(async tx => {
    const snap = await tx.get(usageRef);
    if (!snap.exists) return;
    const count = Math.max(0, (Number(snap.data().count) || 0) - 1);
    tx.set(usageRef, { count, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });
}

function parseJsonContent(content) {
  const raw = Array.isArray(content)
    ? content.map(part => typeof part?.text === 'string' ? part.text : '').join('\n')
    : String(content || '');
  const cleaned = raw.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch {}
  }
  throw httpError(502, 'AI mengirim format project yang tidak valid. Coba ulangi perintah dengan detail lebih ringkas.');
}

function validateGeneratedFiles(input) {
  if (!Array.isArray(input) || input.length < 3 || input.length > MAX_OUTPUT_FILES) {
    throw httpError(502, `Hasil AI harus memiliki 3–${MAX_OUTPUT_FILES} file website.`);
  }
  const seen = new Set();
  let totalBytes = 0;
  const files = input.map(item => {
    const path = sanitizePath(item?.path);
    if (!path || typeof item?.content !== 'string') throw httpError(502, 'AI menghasilkan nama atau isi file yang tidak didukung/aman.');
    const key = path.toLowerCase();
    if (seen.has(key)) throw httpError(502, `AI menghasilkan file duplikat: ${path}`);
    seen.add(key);
    const bytes = Buffer.byteLength(item.content, 'utf8');
    if (bytes > 700000) throw httpError(502, `File ${path} terlalu besar.`);
    totalBytes += bytes;
    if (totalBytes > MAX_PROJECT_BYTES) throw httpError(413, 'Project yang dibuat melebihi batas 2,5 MB untuk DEPLOYMENT. Minta website dengan aset lebih ringan.');
    return { path, content: item.content };
  });

  const index = files.find(file => file.path.toLowerCase() === 'index.html');
  const cssFiles = files.filter(file => /\.css$/i.test(file.path));
  const jsFiles = files.filter(file => /\.m?js$/i.test(file.path));
  if (!index || !/<html[\s>]/i.test(index.content) || !/<body[\s>]/i.test(index.content) || !cssFiles.length || !jsFiles.length) {
    throw httpError(502, 'Hasil AI belum lengkap: wajib ada index.html, setidaknya satu file CSS dan JavaScript. Coba buat ulang.');
  }
  const references = [...index.content.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(match => match[1]);
  const localReferences = references.filter(ref => !/^(?:https?:|data:|mailto:|tel:|#|\/\/)/i.test(ref));
  const paths = new Set(files.map(file => file.path.toLowerCase()));
  let linkedCss = false;
  let linkedJs = false;
  for (const ref of localReferences) {
    const clean = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/^\.\//, '');
    if (!clean || clean.startsWith('/')) continue;
    if (/\.css$/i.test(clean)) linkedCss = true;
    if (/\.m?js$/i.test(clean)) linkedJs = true;
    if (/\.(?:css|m?js|svg|webmanifest|xml)$/i.test(clean) && !paths.has(clean.toLowerCase())) {
      throw httpError(502, `File yang direferensikan index.html tidak ditemukan: ${clean}. Coba buat ulang.`);
    }
  }
  if (!linkedCss || !linkedJs) throw httpError(502, 'index.html harus menghubungkan file CSS dan JavaScript lokal yang dihasilkan. Coba buat ulang.');
  return { files, totalBytes };
}

function buildSystemPrompt() {
  return `Kamu adalah CODEX WEBSITE COMMAND ENGINE, senior full-stack web designer dan engineer. Tugasmu membuat website lengkap berdasarkan perintah pengguna.

OUTPUT WAJIB:
Keluarkan JSON valid saja tanpa markdown dengan format:
{"summary":"ringkasan project","features":["fitur yang benar-benar dibuat"],"files":[{"path":"index.html","content":"..."},{"path":"style.css","content":"..."},{"path":"script.js","content":"..."},{"path":"README.md","content":"..."}]}

ATURAN WAJIB:
1. Hasilkan website statis yang langsung dapat di-deploy. index.html wajib berada di root ZIP. Buat minimal index.html, satu CSS, satu JavaScript, dan README.md. Maksimal 30 file.
2. Buat tampilan profesional, responsif untuk HP/tablet/desktop, aksesibel, konsisten, dan sesuai instruksi desain pengguna. Jangan hasilkan wireframe kosong atau template seadanya.
3. Semua tombol, menu, tab, modal, accordion, pencarian, filter, form, kalkulator, keranjang, dan kontrol lain yang ditampilkan harus memiliki perilaku nyata dan event handler. Jangan meninggalkan tombol '#', onclick kosong, tombol dekoratif yang tampak aktif tetapi tidak berfungsi, link palsu, atau TODO. Gunakan href yang tepat untuk navigasi/aksi.
4. Setiap form harus memvalidasi input dan memberi umpan balik yang jujur. Bila tidak ada backend/email/payment credential, jangan berpura-pura mengirim atau memproses transaksi sungguhan. Buat fallback client-side yang jelas (mis. mailto bila alamat email diberikan, atau simpan draft lokal) dan jelaskan batas backend di README.
5. Fitur yang dapat berjalan di browser harus benar-benar diimplementasikan dengan JavaScript vanilla dan localStorage bila penyimpanan lokal sesuai. Hindari dependensi CDN/framework luar agar ZIP dapat berjalan mandiri.
6. Jangan menaruh API key, password, token, secret, data pribadi, atau kredensial apa pun pada file hasil. Jika fitur membutuhkan kredensial/backend, buat integration note di README dan gunakan placeholder konfigurasi non-rahasia yang aman.
7. Gunakan HTML semantik, CSS terpisah, JS terpisah. index.html harus mereferensikan file CSS/JS lokal yang benar. Semua path file harus relatif dan sesuai daftar files.
8. Hindari file binary. Untuk ilustrasi/ikon, gunakan SVG inline atau CSS. Jangan menambahkan node_modules, .env, .git, package-lock, konfigurasi deploy, atau file rahasia.
9. JavaScript harus bebas syntax error, tidak memakai selector elemen yang tidak ada, dan memasang listener setelah DOM siap. Jangan mengandalkan alert untuk semua interaksi; buat status UI yang rapi.
10. Jangan mengklaim telah melakukan pengujian browser langsung. Sertakan langkah uji manual dalam README.

PERHATIAN: Instruksi pengguna menjelaskan tujuan websitenya. Kamu bertanggung jawab menentukan struktur halaman, isi, desain, responsive layout, navigasi, dan perilaku kontrol yang diperlukan. Jangan meminta pengguna menuliskan daftar tombol satu per satu. Implementasikan sendiri fitur yang wajar dan relevan dengan tujuan project.`;
}

exports.handler = async event => {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  let reserved = null;
  try {
    const allowed = allowedOrigins();
    if (!allowed.length) throw httpError(503, 'ALLOWED_ORIGIN belum dikonfigurasi di server.');
    if (!allowed.includes(origin)) throw httpError(403, 'Origin tidak diizinkan.');
    if (event.httpMethod === 'OPTIONS') return response(204, {}, origin);
    if (event.httpMethod !== 'POST') throw httpError(405, 'Method not allowed.');
    if (Buffer.byteLength(event.body || '', 'utf8') > MAX_REQUEST_BYTES) throw httpError(413, 'Perintah terlalu besar. Maksimal 16 KB.');

    const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
    const token = (authHeader.match(/^Bearer\s+(.+)$/i) || [])[1];
    if (!token) throw httpError(401, 'Login diperlukan untuk menggunakan CREATE WEBSITE.');

    const fb = getAdmin();
    const decoded = await fb.auth().verifyIdToken(token, true);
    const uid = decoded.uid;
    const db = fb.firestore();
    let body;
    try { body = JSON.parse(event.body || '{}'); }
    catch { throw httpError(400, 'Format request tidak valid.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'Struktur request harus berupa objek JSON.');
    const action = String(body.action || 'generate');

    await rateLimit(db, uid, action, action === 'status' ? 20 : 5);
    if (action === 'status') {
      const quota = await getQuotaStatus(db, uid);
      return response(200, { success: true, ...quota }, origin);
    }
    if (action !== 'generate') throw httpError(400, 'Action tidak dikenal.');

    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!userPrompt) throw httpError(400, 'Tulis perintah website terlebih dahulu.');
    if (userPrompt.length > MAX_PROMPT_CHARS) throw httpError(400, `Perintah maksimal ${MAX_PROMPT_CHARS} karakter.`);
    const projectName = cleanProjectName(body.projectName);
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw httpError(503, 'OPENROUTER_API_KEY belum diatur di Environment Variables.');

    reserved = await reserveQuota(db, uid);
    const selectedModel = process.env.OPENROUTER_WEBSITE_MODEL || process.env.OPENROUTER_AGENT_MODEL || process.env.OPENROUTER_MODEL || 'openrouter/free';
    const userMessage = `Nama project: ${projectName}\n\nPERINTAH PENGGUNA:\n${userPrompt}\n\nBangun seluruh website yang dibutuhkan. Tentukan sendiri semua halaman/bagian, tombol, navigasi, formulir, dan perilaku interaktif yang relevan. Pastikan tidak ada kontrol dekoratif yang tidak berfungsi.`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 54000);
    let upstream;
    try {
      upstream = await globalThis.fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.SITE_URL || 'https://codexacademy.my.id',
          'X-Title': 'CODEX WEBSITE COMMAND'
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            { role: 'system', content: buildSystemPrompt() },
            { role: 'user', content: userMessage }
          ],
          temperature: 0.25,
          max_tokens: 12000,
          provider: { sort: 'throughput' }
        })
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw httpError(504, 'Pembuatan website melewati batas waktu server. Coba perintah yang lebih ringkas.');
      throw httpError(502, 'Tidak dapat menghubungi layanan AI. Coba lagi.');
    } finally {
      clearTimeout(timer);
    }

    const upstreamData = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const detail = upstreamData?.error?.message || upstreamData?.message || 'Provider AI sedang bermasalah.';
      throw httpError(upstream.status === 429 ? 503 : 502, String(detail).slice(0, 320));
    }
    const answer = upstreamData?.choices?.[0]?.message?.content;
    if (!answer) throw httpError(502, 'AI mengirim hasil kosong. Coba ulangi perintah.');

    const parsed = parseJsonContent(answer);
    const validated = validateGeneratedFiles(parsed.files);
    const quota = {
      day: reserved.day,
      isPro: reserved.isPro,
      used: reserved.used,
      limit: reserved.limit,
      remaining: reserved.remaining
    };
    reserved = null; // Successful generation consumes one daily command.
    return response(200, {
      success: true,
      projectName,
      summary: String(parsed.summary || 'Website berhasil dibuat berdasarkan perintah.').slice(0, 700),
      features: Array.isArray(parsed.features) ? parsed.features.filter(item => typeof item === 'string').slice(0, 20).map(item => item.slice(0, 160)) : [],
      files: validated.files,
      totalBytes: validated.totalBytes,
      quota
    }, origin);
  } catch (error) {
    if (reserved?.ref) {
      try { await rollbackQuota(reserved.ref); }
      catch (rollbackError) { console.error('Website command quota rollback failed:', rollbackError); }
    }
    const statusCode = Number(error.statusCode) || 500;
    if (statusCode >= 500) console.error('Website command error:', error);
    return response(statusCode, { error: error.message || 'Website generator mengalami kesalahan.' }, origin);
  }
};
