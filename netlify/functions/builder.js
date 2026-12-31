const OWNER = "lanxjb7-byte";
const REPO = "Codex-academy";
const WORKFLOW = "build-apk.yml";
const BRANCH = "main";
const CLOUD_NAME = "dajyrymp3";
const admin = require("firebase-admin");

function getAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT belum dikonfigurasi.");
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
  }
  return admin;
}

exports.handler = async (event) => {
  const allowedOrigin = process.env.ALLOWED_ORIGIN;
  const origin = event.headers?.origin || event.headers?.Origin || "";

  if (event.httpMethod === "OPTIONS") {
    return response(204, {}, allowedOrigin);
  }

  if (!allowedOrigin || !process.env.FIREBASE_API_KEY) {
    return response(500, { error: "Konfigurasi Firebase atau domain belum lengkap." }, allowedOrigin);
  }

  if (origin !== allowedOrigin) {
    return response(403, { error: "Origin tidak diizinkan." }, allowedOrigin);
  }

  if (event.httpMethod !== "POST") {
    return response(405, { error: "Method not allowed." }, allowedOrigin);
  }

  try {
    const authHeader = event.headers?.authorization || event.headers?.Authorization || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);

    if (!match) {
      return response(401, { error: "Silakan login terlebih dahulu." }, allowedOrigin);
    }

    const verify = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(process.env.FIREBASE_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: match[1] })
      }
    );

    if (!verify.ok) {
      return response(401, { error: "Sesi login tidak valid atau sudah berakhir." }, allowedOrigin);
    }

    const account = await verify.json();

    if (!account.users?.length) {
      return response(401, { error: "Akun Firebase tidak ditemukan." }, allowedOrigin);
    }

    const githubToken = process.env.GITHUB_TOKEN;

    if (!githubToken) {
      return response(500, { error: "GitHub token belum dikonfigurasi." }, allowedOrigin);
    }

    const body = JSON.parse(event.body || "{}");
    const action = String(body.action || "");
    const api = `https://api.github.com/repos/${OWNER}/${REPO}`;

    const githubHeaders = {
      Authorization: `Bearer ${githubToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };

    if (action === "download") {
      const buildId = String(body.buildId || "");

      if (!/^[a-zA-Z0-9_-]{16,64}$/.test(buildId)) {
        return response(400, { error: "ID build tidak valid." }, allowedOrigin);
      }

      const releaseResponse = await fetch(
        `${api}/releases/tags/codex-${encodeURIComponent(buildId)}`,
        { headers: githubHeaders }
      );

      if (!releaseResponse.ok) {
        return response(
          releaseResponse.status === 404 ? 404 : 502,
          { error: "Release APK belum tersedia." },
          allowedOrigin
        );
      }

      const release = await releaseResponse.json();
      const apkAsset = (release.assets || []).find(asset =>
        /\.apk$/i.test(asset.name)
      );

      if (!apkAsset) {
        return response(404, { error: "File APK tidak ditemukan." }, allowedOrigin);
      }

      const assetResponse = await fetch(
        `${api}/releases/assets/${apkAsset.id}`,
        {
          headers: {
            ...githubHeaders,
            Accept: "application/octet-stream"
          },
          redirect: "manual"
        }
      );

      const temporaryUrl = assetResponse.headers.get("location");

      if (![301, 302, 303, 307, 308].includes(assetResponse.status) || !temporaryUrl) {
        console.error("GitHub asset download status:", assetResponse.status);
        return response(502, {
          error: "Server belum bisa membuat link download APK."
        }, allowedOrigin);
      }

      let parsedUrl;

      try {
        parsedUrl = new URL(temporaryUrl);
      } catch {
        return response(502, { error: "Link download tidak valid." }, allowedOrigin);
      }

      const allowedHosts = [
        "release-assets.githubusercontent.com",
        "objects.githubusercontent.com",
        "github-releases.githubusercontent.com"
      ];

      if (
        parsedUrl.protocol !== "https:" ||
        !allowedHosts.includes(parsedUrl.hostname)
      ) {
        return response(502, { error: "Server download tidak dikenal." }, allowedOrigin);
      }

      return response(200, {
        success: true,
        downloadUrl: temporaryUrl,
        fileName: apkAsset.name
      }, allowedOrigin);
    }

    if (action === "start") {
      const zipUrl = String(body.zipUrl || "");
      const zipName = String(body.zipName || "");
      const logoUrl = String(body.logoUrl || "");
      const appName = String(body.appName || "").trim();
      const appVersion = String(body.appVersion || "").trim();
      const buildId = String(body.buildId || "");
      const publicId = String(body.publicId || "");
      const projectType = String(body.projectType || "android");

      if (!["android", "source"].includes(projectType)) {
        return response(400, { error: "Jenis project tidak valid." }, allowedOrigin);
      }

      if (!/^[a-zA-Z0-9._-]+\.zip$/i.test(zipName)) {
        return response(400, { error: "Nama ZIP tidak valid." }, allowedOrigin);
      }

      if (!/^[a-zA-Z0-9_-]{16,64}$/.test(buildId)) {
        return response(400, { error: "ID build tidak valid." }, allowedOrigin);
      }
      if (!/^\d{15}$/.test(publicId)) {
        return response(400, { error: "Public build ID harus 15 digit." }, allowedOrigin);
      }

      if (!appName || appName.length > 40 || /[\r\n<>]/.test(appName)) {
        return response(400, { error: "Nama aplikasi tidak valid." }, allowedOrigin);
      }

      if (!/^\d+\.\d+(\.\d+)?$/.test(appVersion)) {
        return response(400, { error: "Format versi harus seperti 1.0.0." }, allowedOrigin);
      }

      let zip, logo;

      try {
        zip = new URL(zipUrl);
        logo = new URL(logoUrl);
      } catch {
        return response(400, { error: "URL upload tidak valid." }, allowedOrigin);
      }

      if (
        zip.protocol !== "https:" ||
        zip.hostname !== "res.cloudinary.com" ||
        !zip.pathname.startsWith(`/${CLOUD_NAME}/raw/upload/`)
      ) {
        return response(400, { error: "URL ZIP Cloudinary tidak valid." }, allowedOrigin);
      }

      if (
        logo.protocol !== "https:" ||
        logo.hostname !== "res.cloudinary.com" ||
        !logo.pathname.startsWith(`/${CLOUD_NAME}/image/upload/`)
      ) {
        return response(400, { error: "URL logo Cloudinary tidak valid." }, allowedOrigin);
      }

      const db = getAdmin().firestore();
      const publicRef = db.collection("apkBuilds").doc(publicId);
      const existing = await publicRef.get();
      if (existing.exists) {
        return response(409, { error: "ID build bentrok. Silakan ulangi build." }, allowedOrigin);
      }
      await publicRef.create({
        publicId, buildId, appName, appVersion, projectType,
        status: "queued", message: "Build masuk antrean GitHub Actions.",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      const dispatch = await fetch(
        `${api}/actions/workflows/${WORKFLOW}/dispatches`,
        {
          method: "POST",
          headers: {
            ...githubHeaders,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            ref: BRANCH,
            inputs: {
              zip_name: zipName,
              zip_url: zipUrl,
              logo_url: logoUrl,
              app_name: appName,
              app_version: appVersion,
              build_id: buildId,
              project_type: projectType
            }
          })
        }
      );

      if (!dispatch.ok) {
        const result = await dispatch.json().catch(() => ({}));

        await publicRef.set({
          status: "failed",
          message: result.message || "GitHub Actions gagal dijalankan.",
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        return response(dispatch.status, {
          error: result.message || "GitHub Actions gagal dijalankan."
        }, allowedOrigin);
      }

      return response(200, {
        success: true,
        buildId,
        publicId,
        publicUrl: `https://codexacademy.my.id/build/${publicId}`,
        status: "queued",
        message: "Build berhasil dikirim ke GitHub Actions."
      }, allowedOrigin);
    }

    if (action === "status") {
      const buildId = String(body.buildId || "");

      if (!/^[a-zA-Z0-9_-]{16,64}$/.test(buildId)) {
        return response(400, { error: "ID build tidak valid." }, allowedOrigin);
      }

      const runsResponse = await fetch(
        `${api}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&branch=${BRANCH}&per_page=100`,
        { headers: githubHeaders }
      );

      if (!runsResponse.ok) {
        return response(502, { error: "Tidak bisa memeriksa status GitHub Actions." }, allowedOrigin);
      }

      const runsData = await runsResponse.json();
      const expectedName = `CODEX APK ${buildId}`;

      const run = (runsData.workflow_runs || []).find(item =>
        item.display_title === expectedName ||
        item.name === expectedName
      );

      if (!run) {
        return response(200, {
          success: true,
          status: "queued",
          message: "Menunggu antrean build...",
          steps: []
        }, allowedOrigin);
      }

      const publicId = String(body.publicId || "");
      if (/^\d{15}$/.test(publicId)) {
        try {
          await getAdmin().firestore().collection("apkBuilds").doc(publicId).set({
            runId: run.id,
            runUrl: run.html_url || "",
            status: run.status === "completed" ? (run.conclusion === "success" ? "success" : "failed") : (run.status || "in_progress"),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
        } catch (storeError) {
          console.error("Could not persist APK run status:", storeError.message);
        }
      }

      let steps = [];

      const jobsResponse = await fetch(
        `${api}/actions/runs/${run.id}/jobs?per_page=100`,
        { headers: githubHeaders }
      );

      if (jobsResponse.ok) {
        const jobsData = await jobsResponse.json();

        steps = (jobsData.jobs || []).flatMap(job =>
          (job.steps || []).map(step => ({
            name: step.name,
            job: job.name,
            status: step.status,
            conclusion: step.conclusion
          }))
        );
      }

      if (run.status !== "completed") {
        return response(200, {
          success: true,
          status: run.status || "in_progress",
          message: "APK sedang diproses...",
          steps
        }, allowedOrigin);
      }

      if (run.conclusion !== "success") {
        return response(200, {
          success: false,
          status: "failed",
          message: "Build gagal. Periksa log GitHub Actions.",
          steps
        }, allowedOrigin);
      }

      const releaseResponse = await fetch(
        `${api}/releases/tags/codex-${encodeURIComponent(buildId)}`,
        { headers: githubHeaders }
      );

      if (releaseResponse.status === 404) {
        return response(200, {
          success: true,
          status: "uploading",
          message: "Build selesai. Menunggu GitHub Release...",
          steps
        }, allowedOrigin);
      }

      if (!releaseResponse.ok) {
        return response(502, {
          error: "Tidak bisa mengambil GitHub Release.",
          steps
        }, allowedOrigin);
      }

      const release = await releaseResponse.json();
      const apkAsset = (release.assets || []).find(asset =>
        /\.apk$/i.test(asset.name)
      );

      if (!apkAsset?.browser_download_url) {
        return response(200, {
          success: true,
          status: "uploading",
          message: "Menunggu file APK di GitHub Release...",
          steps
        }, allowedOrigin);
      }

      return response(200, {
        success: true,
        status: "success",
        buildId,
        message: "APK berhasil dibuat dan siap diunduh.",
        steps
      }, allowedOrigin);
    }

    return response(400, { error: "Action tidak dikenal." }, allowedOrigin);

  } catch (error) {
    console.error("Builder error:", error);

    return response(500, {
      error: "Terjadi kesalahan pada server builder."
    }, allowedOrigin);
  }
};

function response(statusCode, data, allowedOrigin) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": allowedOrigin || "null",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "Cache-Control": "no-store"
    },
    body: statusCode === 204 ? "" : JSON.stringify(data)
  };
}
