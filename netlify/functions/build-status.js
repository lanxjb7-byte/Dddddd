const admin = require("firebase-admin");
const JSZip = require("jszip");
const OWNER = "lanxjb7-byte";
const REPO = "Codex-academy";
const WORKFLOW = "build-apk.yml";

function getAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT belum dikonfigurasi.");
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
  }
  return admin;
}
function send(res, code, data) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(data));
}
exports.handler = async event => {
  try {
    const id = String(event.queryStringParameters?.id || "");
    if (!/^\d{15}$/.test(id)) return { statusCode: 400, headers: {"Content-Type":"application/json"}, body: JSON.stringify({error:"Link build tidak valid."}) };
    const snap = await getAdmin().firestore().collection("apkBuilds").doc(id).get();
    if (!snap.exists) return { statusCode: 404, headers: {"Content-Type":"application/json"}, body: JSON.stringify({error:"Build tidak ditemukan."}) };
    const record = snap.data();
    const token = process.env.GITHUB_TOKEN;
    if (!token) throw new Error("GITHUB_TOKEN belum dikonfigurasi.");
    const api = `https://api.github.com/repos/${OWNER}/${REPO}`;
    const headers = {Authorization:`Bearer ${token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
    let run = null;
    if (record.runId) {
      const r = await fetch(`${api}/actions/runs/${record.runId}`, {headers});
      if (r.ok) run = await r.json();
    }
    if (!run) {
      const r = await fetch(`${api}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&branch=main&per_page=100`, {headers});
      if (r.ok) {
        const data = await r.json();
        run = (data.workflow_runs || []).find(x => x.display_title === `CODEX APK ${record.buildId}` || x.name === `CODEX APK ${record.buildId}`) || null;
      }
    }
    let steps = [];
    let logsUrl = record.runUrl || run?.html_url || "";
    let status = record.status || "queued";
    let message = record.message || "Menunggu antrean build...";
    let downloadUrl = "";
    let fileName = "";
    let failureLogs = "";
    if (run) {
      logsUrl = run.html_url || logsUrl;
      status = run.status === "completed" ? (run.conclusion === "success" ? "success" : "failed") : (run.status || "in_progress");
      message = status === "success" ? "Build berhasil. APK siap diunduh." : status === "failed" ? "Build gagal. Periksa langkah yang gagal dan log GitHub Actions." : "Build sedang diproses...";
      const jr = await fetch(`${api}/actions/runs/${run.id}/jobs?per_page=100`, {headers});
      if (jr.ok) {
        const jobs = await jr.json();
        steps = (jobs.jobs || []).flatMap(job => (job.steps || []).map(step => ({
          name: step.name, job: job.name, status: step.status, conclusion: step.conclusion
        })));
      }
    }
    if (status === "failed" && run) {
      try {
        const logResponse = await fetch(`${api}/actions/runs/${run.id}/logs`, {
          headers, redirect: "manual"
        });
        const logUrl = logResponse.headers.get("location");
        if ([301, 302, 303, 307, 308].includes(logResponse.status) && logUrl) {
          const archiveResponse = await fetch(logUrl);
          if (archiveResponse.ok) {
            const archive = await JSZip.loadAsync(await archiveResponse.arrayBuffer());
            const entries = Object.values(archive.files).filter(file => !file.dir && /\.txt$/i.test(file.name));
            const chunks = [];
            for (const entry of entries.slice(0, 12)) {
              const content = await entry.async("string");
              chunks.push(`===== ${entry.name} =====\n${content}`);
            }
            failureLogs = chunks.join("\\n\\n").slice(-18000);
          }
        }
      } catch (logError) {
        console.error("Could not retrieve GitHub Actions logs:", logError.message);
      }
    }

    if (status === "success") {
      const rr = await fetch(`${api}/releases/tags/codex-${encodeURIComponent(record.buildId)}`, {headers});
      if (rr.ok) {
        const release = await rr.json();
        const asset = (release.assets || []).find(a => /\.apk$/i.test(a.name));
        if (asset) {
          fileName = asset.name;
          const ar = await fetch(`${api}/releases/assets/${asset.id}`, {headers:{...headers,Accept:"application/octet-stream"},redirect:"manual"});
          const location = ar.headers.get("location");
          if (location) {
            const u = new URL(location);
            if (u.protocol === "https:" && ["release-assets.githubusercontent.com","objects.githubusercontent.com","github-releases.githubusercontent.com"].includes(u.hostname)) downloadUrl = location;
          }
        }
      }
      if (!downloadUrl) { status = "uploading"; message = "Build selesai. Menunggu APK Release tersedia..."; }
    }
    await getAdmin().firestore().collection("apkBuilds").doc(id).set({
      status, message, runId: run?.id || record.runId || null, runUrl: logsUrl,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, {merge:true});
    return {statusCode:200,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"},body:JSON.stringify({
      success: status === "success", status, message,
      appName: record.appName, appVersion: record.appVersion,
      steps, logsUrl, downloadUrl, fileName, failureLogs
    })};
  } catch (error) {
    console.error("Public build status error:", error);
    return {statusCode:500,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"},body:JSON.stringify({error:"Status build sementara tidak dapat dimuat."})};
  }
};
