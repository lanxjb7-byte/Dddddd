const admin = require("firebase-admin");
const JSZip = require("jszip");
const crypto = require("crypto");

const MAX_FILES = 120;
const MAX_PROJECT_BYTES = 2.5 * 1024 * 1024;
const MAX_BODY_BYTES = 4 * 1024 * 1024;

function getAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw httpError(503, "FIREBASE_SERVICE_ACCOUNT belum diatur di Environment Variables.");
    let serviceAccount;
    try { serviceAccount = JSON.parse(raw); }
    catch { throw httpError(503, "FIREBASE_SERVICE_ACCOUNT harus berupa JSON yang valid."); }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  return admin;
}

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function allowedOrigins() {
  return [...new Set([process.env.ALLOWED_ORIGIN, ...(process.env.ALLOWED_ORIGINS || "").split(",")]
    .map(value => String(value || "").trim().replace(/\/$/, ""))
    .filter(Boolean))];
}

function response(statusCode, data, origin) {
  const allowed = allowedOrigins();
  const allowOrigin = allowed.includes(origin) ? origin : (allowed[0] || "null");
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": allowOrigin,
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "X-Content-Type-Options": "nosniff"
    },
    body: statusCode === 204 ? "" : JSON.stringify(data)
  };
}


async function providerFetch(url, options = {}) {
  const controller = new AbortController();
  const timeoutMs = 20000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await globalThis.fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw httpError(504, "Permintaan ke provider melewati batas waktu 20 detik. Coba lagi.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function cleanName(value) {
  return String(value || "codex-project").toLowerCase()
    .replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 50) || "codex-project";
}

function dayKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}

function sanitizePath(value) {
  if (typeof value !== "string" || !value || value.length > 240) return null;
  const path = value.replace(/\\/g, "/");
  if (path.startsWith("/") || path.includes("\0") || /^[A-Za-z]:/.test(path)) return null;
  const parts = path.split("/");
  if (parts.some(part => !part || part === "." || part === ".." || /[\x00-\x1f]/.test(part))) return null;
  const lower = parts.map(part => part.toLowerCase());
  if (lower.some(part => [".git", ".vercel", ".netlify", "node_modules"].includes(part))) return null;
  if (lower.some(part => part === ".env" || (part.startsWith(".env.") && part !== ".env.example"))) return null;
  if (lower.some(part => ["id_rsa", "id_ed25519", "server.key", "private.pem"].includes(part))) return null;
  return parts.join("/");
}

function decodeFiles(input) {
  if (!Array.isArray(input) || !input.length || input.length > MAX_FILES) {
    throw httpError(400, `Project harus berisi 1–${MAX_FILES} file.`);
  }
  const seen = new Set();
  let total = 0;
  const files = input.map(item => {
    const path = sanitizePath(item?.path);
    const content = item?.content;
    if (!path || typeof content !== "string" || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(content)) {
      throw httpError(400, "Nama file atau konten file tidak valid. Pastikan ZIP/folder tidak berisi path berbahaya atau file rahasia.");
    }
    if (seen.has(path.toLowerCase())) throw httpError(400, `Nama file duplikat: ${path}`);
    seen.add(path.toLowerCase());
    const buffer = Buffer.from(content, "base64");
    total += buffer.length;
    if (total > MAX_PROJECT_BYTES) throw httpError(413, "Ukuran total source melebihi 2,5 MB pada endpoint serverless. Kecilkan project lalu coba lagi.");
    return { path, buffer };
  });
  return { files, total };
}

async function verifyOriginAndMethod(event) {
  const origin = event.headers?.origin || event.headers?.Origin || "";
  const allowed = allowedOrigins();
  if (!allowed.length) throw httpError(503, "ALLOWED_ORIGIN belum dikonfigurasi di server.");
  if (!allowed.includes(origin)) throw httpError(403, "Origin tidak diizinkan.");
  if (event.httpMethod === "OPTIONS") return { origin, preflight: true };
  if (event.httpMethod !== "POST") throw httpError(405, "Method not allowed.");
  if (Buffer.byteLength(event.body || "", "utf8") > MAX_BODY_BYTES) throw httpError(413, "Request upload terlalu besar.");
  return { origin, preflight: false };
}

async function enforceRateLimit(db, uid, action, limit) {
  const minute = Math.floor(Date.now() / 60000);
  const ref = db.collection("deploymentRateLimits").doc(`${uid}_${action}_${minute}`);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.data().count) || 0 : 0;
    if (count >= limit) throw httpError(429, "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.");
    tx.set(ref, { uid, action, minute, count: count + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });
}

async function reserveDailyQuota(db, usageRef, uid, limit) {
  await db.runTransaction(async tx => {
    const snap = await tx.get(usageRef);
    const count = snap.exists ? Number(snap.data().count) || 0 : 0;
    if (count >= limit) throw httpError(429, `Batas ${limit} deployment hari ini sudah tercapai.`);
    tx.set(usageRef, {
      uid, day: dayKey(), count: count + 1,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  });
}

async function undoDailyReservation(db, usageRef) {
  await db.runTransaction(async tx => {
    const snap = await tx.get(usageRef);
    if (!snap.exists) return;
    const count = Math.max(0, (Number(snap.data().count) || 0) - 1);
    tx.set(usageRef, { count, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });
}

function providerUrl(platform, data) {
  if (platform === "netlify") return data.ssl_url || data.url || "";
  return data.url ? (String(data.url).startsWith("http") ? data.url : `https://${data.url}`) : "";
}

function vercelProjectDomain(name) {
  return `${cleanName(name)}.vercel.app`;
}

function netlifyProjectUrl(site) {
  const rawSlug = String(site?.name || site?.site_slug || "").trim();
  const slug = rawSlug ? cleanName(rawSlug) : "";
  return slug ? `https://${slug}.netlify.app` : (site?.ssl_url || site?.url || "");
}

async function ensureVercelProjectDomain({ projectId, name, token, teamQuery }) {
  if (!projectId || !name) throw httpError(400, "Project ID atau nama project Vercel tidak tersedia.");
  const domain = vercelProjectDomain(name);
  const projectPath = `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}${teamQuery}`;
  const headers = { Authorization: `Bearer ${token}` };

  // Check first so redeploys and status refreshes do not repeatedly add the same domain.
  const current = await providerFetch(projectPath, { headers });
  if (current.ok) {
    const currentData = await current.json().catch(() => ({}));
    if ((!currentData.projectId || currentData.projectId === projectId) && currentData.verified !== false) return domain;
  } else if (current.status !== 404) {
    const currentData = await current.json().catch(() => ({}));
    throw httpError(current.status, currentData.error?.message || currentData.message || "Gagal memeriksa domain project Vercel.");
  }

  const addEndpoint = `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${teamQuery}`;
  const added = await providerFetch(addEndpoint, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ name: domain })
  });
  const addedData = await added.json().catch(() => ({}));
  if (added.ok && addedData.verified !== false) return domain;
  if (!added.ok && ![400, 409].includes(added.status)) {
    throw httpError(added.status, addedData.error?.message || addedData.message || "Gagal memasang domain project Vercel.");
  }

  // A conflict can mean the domain was already attached to this same project.
  const verifyExisting = await providerFetch(projectPath, { headers });
  if (verifyExisting.ok) {
    const existingData = await verifyExisting.json().catch(() => ({}));
    if ((!existingData.projectId || existingData.projectId === projectId) && existingData.verified !== false) return domain;
  }

  const detail = addedData.error?.message || addedData.message || "domain tidak dapat dipasang";
  throw httpError(409, `Alamat https://${domain} tidak tersedia untuk project ini (${String(detail).slice(0, 180)}). Coba nama project lain.`);
}

async function deleteVercelProject({ projectId, token, teamQuery }) {
  if (!projectId) return;
  try {
    await providerFetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}${teamQuery}`, {
      method: "DELETE", headers: { Authorization: `Bearer ${token}` }
    });
  } catch (error) {
    console.warn("Temporary Vercel project cleanup failed:", error.message);
  }
}

async function deployToNetlify({ files, name, operation, targetId, token }) {
  let site = null;
  if (operation === "redeploy") {
    const get = await providerFetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(targetId)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    site = await get.json().catch(() => ({}));
    if (!get.ok) throw httpError(get.status, site.message || "Site Netlify tidak ditemukan.");
  } else {
    const create = await providerFetch("https://api.netlify.com/api/v1/sites", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name })
    });
    site = await create.json().catch(() => ({}));
    if (!create.ok) {
      if (create.status === 422) throw httpError(409, "Nama site Netlify sudah dipakai. Ubah nama project lalu coba lagi.");
      throw httpError(create.status, site.message || "Gagal membuat site Netlify.");
    }
  }
  if (!site?.id) throw httpError(502, "Site ID Netlify tidak diterima.");
  const zip = new JSZip();
  files.forEach(file => zip.file(file.path, file.buffer));
  const zipBuffer = await zip.generateAsync({
    type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 5 }
  });
  const deploy = await providerFetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(site.id)}/deploys`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/zip" },
    body: zipBuffer
  });
  const deployData = await deploy.json().catch(() => ({}));
  if (!deploy.ok) throw httpError(deploy.status, deployData.message || "Upload ke Netlify gagal.");
  return {
    platform: "netlify", name: site.name || name,
    url: netlifyProjectUrl({ ...site, name: site.name || name }), siteId: site.id,
    deployId: deployData.id || "", status: deployData.state || "building"
  };
}

async function deployToVercel({ files, name, operation, targetId, token }) {
  const teamQuery = process.env.VERCEL_TEAM_ID
    ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : "";
  const uploaded = new Array(files.length);
  let cursor = 0;
  const worker = async () => {
    while (cursor < files.length) {
      const index = cursor++;
      const file = files[index];
      const digest = crypto.createHash("sha1").update(file.buffer).digest("hex");
      const upload = await providerFetch(`https://api.vercel.com/v2/files${teamQuery}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
          "x-vercel-digest": digest
        },
        body: file.buffer
      });
      const raw = await upload.text();
      if (!upload.ok && upload.status !== 409) {
        let detail = raw;
        try { detail = JSON.parse(raw).error?.message || JSON.parse(raw).message || raw; } catch {}
        throw httpError(upload.status, `Vercel menolak file ${file.path}: ${String(detail).slice(0, 220)}`);
      }
      uploaded[index] = { file: file.path, sha: digest, size: file.buffer.length };
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, files.length) }, worker));

  let projectId = targetId || "";
  let projectName = name;
  let newlyCreatedProject = false;

  if (!projectId) {
    const projectResponse = await providerFetch(`https://api.vercel.com/v11/projects${teamQuery}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name, framework: null, skipGitConnectDuringLink: true })
    });
    const projectData = await projectResponse.json().catch(() => ({}));
    if (!projectResponse.ok) {
      const detail = projectData.error?.message || projectData.message || "Gagal membuat project Vercel.";
      if (projectResponse.status === 409 || /already exists|already in use|taken/i.test(detail)) {
        throw httpError(409, `Nama project ${name} sudah digunakan di akun Vercel. Pilih nama lain.`);
      }
      throw httpError(projectResponse.status, detail);
    }
    projectId = String(projectData.id || "");
    projectName = cleanName(projectData.name || name);
    newlyCreatedProject = true;
    if (!projectId) throw httpError(502, "Vercel tidak mengembalikan Project ID.");
  }

  let stableDomain;
  try {
    stableDomain = await ensureVercelProjectDomain({ projectId, name: projectName, token, teamQuery });
  } catch (error) {
    if (newlyCreatedProject) await deleteVercelProject({ projectId, token, teamQuery });
    throw error;
  }

  const payload = {
    name: projectName,
    project: projectId,
    files: uploaded,
    target: "production",
    projectSettings: { framework: null }
  };
  const create = await providerFetch(`https://api.vercel.com/v13/deployments${teamQuery}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await create.json().catch(() => ({}));
  if (!create.ok) {
    if (newlyCreatedProject) await deleteVercelProject({ projectId, token, teamQuery });
    throw httpError(create.status, data.error?.message || "Vercel gagal membuat deployment.");
  }
  return {
    platform: "vercel", name: projectName,
    url: `https://${stableDomain}`, projectId,
    deployId: data.id || "", status: data.readyState || "building"
  };
}

exports.handler = async event => {
  let origin = event.headers?.origin || event.headers?.Origin || "";
  let quotaReserved = false;
  let reservedUsageRef = null;
  try {
    const gate = await verifyOriginAndMethod(event);
    origin = gate.origin;
    if (gate.preflight) return response(204, {}, origin);

    const authHeader = event.headers?.authorization || event.headers?.Authorization || "";
    const token = (authHeader.match(/^Bearer\s+(.+)$/i) || [])[1];
    if (!token) throw httpError(401, "Login diperlukan.");

    const fb = getAdmin();
    const decoded = await fb.auth().verifyIdToken(token, true);
    const uid = decoded.uid;
    const db = fb.firestore();
    let body;
    try { body = JSON.parse(event.body || "{}"); }
    catch { throw httpError(400, "Format request tidak valid."); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw httpError(400, "Struktur request harus berupa objek JSON.");
    }
    const action = String(body.action || "");
    const userRef = db.collection("deploymentUsers").doc(uid);
    const usageRef = db.collection("deploymentUsage").doc(`${uid}_${dayKey()}`);

    // CREATE WEBSITE PRO uses its own entitlement and lockout fields; it is
    // deliberately separate from DEPLOYMENT PRO. The key is only read server-side.
    if (action === "website_pro_status") {
      await enforceRateLimit(db, uid, "website_pro_status", 30);
      const snap = await userRef.get();
      const state = snap.exists ? snap.data() : {};
      const lockedUntilMs = state.websiteProLockedUntil?.toMillis?.() || 0;
      return response(200, {
        success: true,
        enabled: state.websiteProEnabled === true,
        lockedUntilMs: lockedUntilMs > Date.now() ? lockedUntilMs : 0
      }, origin);
    }

    if (action === "website_pro_verify") {
      await enforceRateLimit(db, uid, "website_pro_verify", 6);
      const configuredRaw = String(process.env.CREATE_WEBSITE_PRO_KEYS || "").trim()
        || String(process.env.CREATE_WEBSITE_PRO_KEY || "").trim();
      const configuredKeys = configuredRaw
        .split(/[,\r\n]+/).map(value => value.replace(/[\u200B-\u200D\uFEFF]/g, "").trim()).filter(Boolean);
      if (!configuredKeys.length) {
        throw httpError(503, "Secret CREATE_WEBSITE_PRO_KEYS (atau CREATE_WEBSITE_PRO_KEY) belum dikonfigurasi di Vercel Environment Variables.");
      }

      const supplied = typeof body.key === "string"
        ? body.key.replace(/[\u200B-\u200D\uFEFF]/g, "").trim()
        : "";
      if (!supplied || supplied.length > 256) {
        throw httpError(400, "PRO key wajib diisi dan maksimal 256 karakter.");
      }

      const suppliedHash = crypto.createHash("sha256").update(supplied, "utf8").digest();
      let valid = false;
      for (const candidate of configuredKeys) {
        const candidateHash = crypto.createHash("sha256").update(candidate, "utf8").digest();
        // All digests are fixed size; do not early-return on the first match.
        if (crypto.timingSafeEqual(candidateHash, suppliedHash)) valid = true;
      }

      let outcome = null;
      const now = Date.now();
      await db.runTransaction(async tx => {
        const snap = await tx.get(userRef);
        const state = snap.exists ? snap.data() : {};
        if (state.websiteProEnabled === true) {
          outcome = { type: "success", alreadyEnabled: true };
          return;
        }
        const lockedUntilMs = state.websiteProLockedUntil?.toMillis?.() || 0;
        if (lockedUntilMs > now) {
          outcome = { type: "locked", lockedUntilMs };
          return;
        }
        if (valid) {
          tx.set(userRef, {
            websiteProEnabled: true,
            websiteProActivatedAt: admin.firestore.FieldValue.serverTimestamp(),
            websiteProAttempts: 0,
            websiteProLockedUntil: null
          }, { merge: true });
          outcome = { type: "success", alreadyEnabled: false };
          return;
        }

        const attempts = (Number(state.websiteProAttempts) || 0) + 1;
        const locked = attempts >= 2;
        const nextLockedUntil = locked ? now + 12 * 60 * 60 * 1000 : 0;
        tx.set(userRef, {
          websiteProAttempts: locked ? 0 : attempts,
          websiteProLockedUntil: locked
            ? admin.firestore.Timestamp.fromMillis(nextLockedUntil)
            : null
        }, { merge: true });
        outcome = locked
          ? { type: "locked", lockedUntilMs: nextLockedUntil, secondFailure: true }
          : { type: "wrong", attemptsRemaining: 1 };
      });

      if (outcome?.type === "success") {
        return response(200, {
          success: true, enabled: true,
          message: outcome.alreadyEnabled ? "CREATE WEBSITE PRO sudah aktif." : "CREATE WEBSITE PRO berhasil diaktifkan."
        }, origin);
      }
      if (outcome?.type === "locked") {
        const remainingMs = Math.max(0, outcome.lockedUntilMs - Date.now());
        const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
        throw httpError(429, outcome.secondFailure
          ? "Dua percobaan key salah. CREATE WEBSITE PRO dikunci selama 12 jam di server."
          : `Verifikasi CREATE WEBSITE PRO dikunci. Coba lagi sekitar ${hours} jam lagi.`);
      }
      throw httpError(401, "PRO key salah. Sisa percobaan: 1.");
    }

    if (action === "pro_verify") {
      await enforceRateLimit(db, uid, "pro_verify", 4);
      const snap = await userRef.get();
      const state = snap.exists ? snap.data() : {};
      if (state.proLockedUntil && state.proLockedUntil.toMillis() > Date.now()) {
        const remaining = Math.ceil((state.proLockedUntil.toMillis() - Date.now()) / 60000);
        throw httpError(429, `Verifikasi dikunci. Coba lagi sekitar ${remaining} menit lagi.`);
      }
      const keys = String(process.env.DEPLOYMENT_PRO_KEYS || "").split(",").map(value => value.trim()).filter(Boolean);
      if (!keys.length) throw httpError(503, "DEPLOYMENT_PRO_KEYS belum dikonfigurasi di server.");
      const supplied = typeof body.key === "string" ? body.key.trim() : "";
      if (supplied.length > 256) throw httpError(400, "PRO key terlalu panjang.");
      const suppliedHash = crypto.createHash("sha256").update(supplied).digest();
      const valid = keys.some(key => crypto.timingSafeEqual(
        crypto.createHash("sha256").update(key).digest(), suppliedHash
      ));
      if (valid) {
        await userRef.set({
          proEnabled: true, proActivatedAt: admin.firestore.FieldValue.serverTimestamp(),
          proAttempts: 0, proLockedUntil: null
        }, { merge: true });
        return response(200, { success: true, message: "DEPLOYMENT PRO aktif. Kuota sekarang 100 deployment per hari." }, origin);
      }
      const attempts = (Number(state.proAttempts) || 0) + 1;
      const locked = attempts >= 2;
      await userRef.set({
        proAttempts: locked ? 0 : attempts,
        proLockedUntil: locked ? admin.firestore.Timestamp.fromMillis(Date.now() + 12 * 60 * 60 * 1000) : null
      }, { merge: true });
      throw httpError(401, locked
        ? "Dua percobaan salah. Verifikasi DEPLOYMENT PRO dikunci selama 12 jam."
        : "Key salah. Sisa percobaan: 1.");
    }

    const userSnap = await userRef.get();
    const userState = userSnap.exists ? userSnap.data() : {};
    const pro = !!userState.proEnabled;
    const limit = pro ? 100 : 10;

    if (action === "history") {
      await enforceRateLimit(db, uid, "history", 30);
      const [usageSnap, historySnap] = await Promise.all([
        usageRef.get(), userRef.collection("history").orderBy("createdAt", "desc").limit(50).get()
      ]);
      const history = historySnap.docs.map(doc => {
        const item = doc.data();
        return {
          id: doc.id, platform: item.platform, name: item.name, url: item.url,
          status: item.status, projectId: item.projectId, siteId: item.siteId,
          deployId: item.deployId, createdAtLabel: item.createdAt?.toDate?.().toLocaleString("id-ID", { timeZone: "Asia/Makassar" }) || "Baru saja"
        };
      });
      return response(200, {
        history, pro, limit,
        used: usageSnap.exists ? Number(usageSnap.data().count) || 0 : 0
      }, origin);
    }

    if (action === "deploy") {
      await enforceRateLimit(db, uid, "deploy", 5);
      const platform = String(body.platform || "").toLowerCase();
      const operation = String(body.operation || "publish");
      const name = cleanName(body.name);
      if (!["vercel", "netlify"].includes(platform) || !["publish", "redeploy"].includes(operation)) {
        throw httpError(400, "Platform atau operasi tidak valid.");
      }
      const decodedFiles = decodeFiles(body.files);
      let targetId = "";
      let sourceRecord = null;
      if (operation === "redeploy") {
        const historyId = String(body.historyId || "");
        if (!historyId) throw httpError(403, "Riwayat project tidak valid.");
        const owned = await userRef.collection("history").doc(historyId).get();
        if (!owned.exists || owned.data().platform !== platform) throw httpError(403, "Project ini bukan bagian dari riwayat akun kamu.");
        sourceRecord = owned.data();
        targetId = String(platform === "vercel" ? sourceRecord.projectId : sourceRecord.siteId);
        if (!targetId) throw httpError(400, "ID project dari riwayat tidak tersedia.");
      }

      await reserveDailyQuota(db, usageRef, uid, limit);
      quotaReserved = true;
      reservedUsageRef = usageRef;
      const providerToken = platform === "vercel" ? process.env.VERCEL_TOKEN : process.env.NETLIFY_TOKEN;
      if (!providerToken) throw httpError(503, `${platform.toUpperCase()}_TOKEN belum diatur di Environment Variables.`);

      const result = platform === "netlify"
        ? await deployToNetlify({ files: decodedFiles.files, name, operation, targetId, token: providerToken })
        : await deployToVercel({ files: decodedFiles.files, name, operation, targetId, token: providerToken });

      const historyRef = userRef.collection("history").doc();
      await historyRef.set({
        ...result, uid, fileCount: decodedFiles.files.length, sourceBytes: decodedFiles.total,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      quotaReserved = false;
      return response(200, { ...result, historyId: historyRef.id, success: true }, origin);
    }

    if (action === "status") {
      await enforceRateLimit(db, uid, "status", 30);
      const historyId = String(body.historyId || "");
      const historyRef = userRef.collection("history").doc(historyId);
      const snap = await historyRef.get();
      if (!historyId || !snap.exists) throw httpError(404, "Riwayat deployment tidak ditemukan.");
      const record = snap.data();
      const providerToken = record.platform === "vercel" ? process.env.VERCEL_TOKEN : process.env.NETLIFY_TOKEN;
      if (!providerToken || !record.deployId) throw httpError(400, "ID deployment atau token provider tidak tersedia.");
      const endpoint = record.platform === "vercel"
        ? `https://api.vercel.com/v13/deployments/${encodeURIComponent(record.deployId)}${process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : ""}`
        : `https://api.netlify.com/api/v1/deploys/${encodeURIComponent(record.deployId)}`;
      const statusResponse = await providerFetch(endpoint, { headers: { Authorization: `Bearer ${providerToken}` } });
      const statusData = await statusResponse.json().catch(() => ({}));
      if (!statusResponse.ok) throw httpError(statusResponse.status, statusData.message || statusData.error?.message || "Status provider tidak dapat dibaca.");
      const rawState = String(record.platform === "vercel" ? statusData.readyState || statusData.state : statusData.state || "building");
      const normalized = /^(ready)$/i.test(rawState) ? "ready"
        : /^(error|failed|canceled)$/i.test(rawState) ? "error" : "building";
      // Keep the permanent project URL in history. Deployment status endpoints may return
      // a per-deployment URL containing a generated hash/scope slug; never replace it.
      let url = record.url || providerUrl(record.platform, statusData) || "";
      if (record.platform === "vercel" && record.projectId && record.name) {
        const desiredUrl = `https://${vercelProjectDomain(record.name)}`;
        if (url !== desiredUrl) {
          try {
            const teamQuery = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : "";
            const domain = await ensureVercelProjectDomain({ projectId: record.projectId, name: record.name, token: providerToken, teamQuery });
            url = `https://${domain}`;
          } catch (domainError) {
            console.warn("Could not migrate this history item to its permanent Vercel domain:", domainError.message);
          }
        }
      }
      await historyRef.set({ status: rawState, url, lastCheckedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return response(200, { success: true, status: normalized, providerStatus: rawState, url }, origin);
    }

    if (action === "rename") {
      await enforceRateLimit(db, uid, "rename", 10);
      const platform = String(body.platform || "").toLowerCase();
      const name = cleanName(body.name);
      const historyId = String(body.historyId || "");
      if (!["vercel", "netlify"].includes(platform)) throw httpError(400, "Platform tidak valid.");
      const historyRef = userRef.collection("history").doc(historyId);
      const historyDoc = await historyRef.get();
      if (!historyId || !historyDoc.exists || historyDoc.data().platform !== platform) throw httpError(403, "Project ini bukan bagian dari riwayat akun kamu.");
      const record = historyDoc.data();
      const id = String(platform === "vercel" ? record.projectId : record.siteId);
      const providerToken = platform === "vercel" ? process.env.VERCEL_TOKEN : process.env.NETLIFY_TOKEN;
      if (!providerToken || !id) throw httpError(400, "Project ID atau token provider tidak tersedia.");
      const teamQuery = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : "";
      const endpoint = platform === "vercel"
        ? `https://api.vercel.com/v9/projects/${encodeURIComponent(id)}${teamQuery}`
        : `https://api.netlify.com/api/v1/sites/${encodeURIComponent(id)}`;

      // Attach the new Vercel project domain before renaming, so a taken subdomain
      // does not leave the project renamed without the URL the user requested.
      const nextVercelDomain = platform === "vercel"
        ? await ensureVercelProjectDomain({ projectId: id, name, token: providerToken, teamQuery })
        : "";

      const update = await providerFetch(endpoint, {
        method: "PATCH", headers: { Authorization: `Bearer ${providerToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name })
      });
      const data = await update.json().catch(() => ({}));
      if (!update.ok) throw httpError(update.status, data.message || data.error?.message || "Rename gagal.");
      const updatedName = cleanName(data.name || name);
      const updatedUrl = platform === "netlify"
        ? netlifyProjectUrl({ name: data.name || name, ssl_url: data.ssl_url, url: data.url })
        : `https://${nextVercelDomain}`;
      await historyRef.set({ name: updatedName, url: updatedUrl, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return response(200, { success: true, name: updatedName, url: updatedUrl }, origin);
    }

    if (action === "secret") {
      await enforceRateLimit(db, uid, "secret", 10);
      const platform = String(body.platform || "").toLowerCase();
      const historyId = String(body.historyId || "");
      const key = String(body.key || "");
      const value = String(body.value || "");
      if (!["vercel", "netlify"].includes(platform) || !/^[A-Za-z_][A-Za-z0-9_]{0,99}$/.test(key) || !value || value.length > 5000) {
        throw httpError(400, "Platform, nama key, atau value tidak valid.");
      }
      const historyDoc = historyId ? await userRef.collection("history").doc(historyId).get() : null;
      if (!historyDoc?.exists || historyDoc.data().platform !== platform) throw httpError(403, "Project ini bukan bagian dari riwayat akun kamu.");
      const record = historyDoc.data();
      const providerToken = platform === "vercel" ? process.env.VERCEL_TOKEN : process.env.NETLIFY_TOKEN;
      let endpoint, payload;
      if (platform === "vercel") {
        const teamQuery = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : "";
        endpoint = `https://api.vercel.com/v10/projects/${encodeURIComponent(record.projectId)}/env${teamQuery}`;
        payload = { key, value, type: "encrypted", target: ["production", "preview", "development"] };
      } else {
        if (!process.env.NETLIFY_ACCOUNT_ID) throw httpError(503, "NETLIFY_ACCOUNT_ID belum diatur di Environment Variables.");
        endpoint = `https://api.netlify.com/api/v1/accounts/${encodeURIComponent(process.env.NETLIFY_ACCOUNT_ID)}/env?site_id=${encodeURIComponent(record.siteId)}`;
        payload = [{ key, values: [{ value, context: "all" }], scopes: ["builds", "functions", "runtime"], is_secret: true }];
      }
      if (!providerToken || !(platform === "vercel" ? record.projectId : record.siteId)) throw httpError(400, "Project ID atau token provider tidak tersedia.");
      const save = await providerFetch(endpoint, {
        method: "POST", headers: { Authorization: `Bearer ${providerToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await save.json().catch(() => ({}));
      if (!save.ok) throw httpError(save.status, data.message || data.error?.message || "Gagal menyimpan environment secret.");
      return response(200, { success: true, message: "Environment secret tersimpan di provider. Jalankan redeploy agar nilainya digunakan oleh build baru." }, origin);
    }

    throw httpError(400, "Action tidak dikenal.");
  } catch (error) {
    if (quotaReserved && reservedUsageRef) {
      try { await undoDailyReservation(getAdmin().firestore(), reservedUsageRef); }
      catch (rollbackError) { console.error("Deployment quota rollback failed:", rollbackError); }
    }
    const statusCode = Number(error.statusCode) || 400;
    if (statusCode >= 500) console.error("Deployment API error:", error);
    return response(statusCode, { error: error.message || "Deployment error." }, origin);
  }
};
