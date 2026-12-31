import { auth } from "./firebase.js";


const CLOUD_NAME = "dajyrymp3";
const UPLOAD_PRESET = "codex-builder-zip";
const BUILDER_ENDPOINT = "/api/builder";

async function uploadToCloudinary(file, type) {
  if (!file) throw new Error("File " + type + " belum dipilih.");

  const data = new FormData();
  data.append("file", file);
  data.append("upload_preset", UPLOAD_PRESET);

  let res;

  try {
    res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${type}/upload`,
      {
        method: "POST",
        body: data,
        mode: "cors",
        credentials: "omit"
      }
    );
  } catch (err) {
    throw new Error(
      "Koneksi Cloudinary gagal saat upload " + type +
      ". Periksa internet, browser, atau izin koneksi. Detail: " +
      (err.message || "Network error")
    );
  }

  let info;

  try {
    info = await res.json();
  } catch {
    throw new Error("Cloudinary mengirim respons yang tidak valid (HTTP " + res.status + ").");
  }

  if (!res.ok || !info.secure_url) {
    throw new Error(
      "Cloudinary HTTP " + res.status + ": " +
      (info.error?.message || "Upload ditolak.")
    );
  }

  return info.secure_url;
}
async function builderRequest(token, payload) {
  const res = await fetch(BUILDER_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  const info = await res.json();

  if (!res.ok) throw new Error(info.error || "Server builder gagal.");

  return info;
}

export async function createCloudApk(zip, logo, name, version, onStatus, projectType = 'android', publicId) {
  if (!auth.currentUser) throw new Error("Login terlebih dahulu.");

  onStatus("Mengunggah ZIP...", [], "uploading");
  const zipUrl = await uploadToCloudinary(zip, "raw");

  onStatus("Mengunggah logo...", [], "uploading");
  const logoUrl = await uploadToCloudinary(logo, "image");

  const token = await auth.currentUser.getIdToken(true);
  const buildId = crypto.randomUUID().replace(/-/g, "");

  onStatus("Memulai GitHub Actions...", [], "queued");

  await builderRequest(token, {
    action: "start",
    zipUrl,
    zipName: zip.name,
    logoUrl,
    appName: name,
    appVersion: version,
    buildId,
    publicId,
    projectType
  });

  const publicUrl = `https://codexacademy.my.id/build/${publicId}`;
  onStatus("Build link siap. Menunggu GitHub Actions...", [], "queued", publicUrl);

  for (let i = 0; i < 360; i++) {
    await new Promise(resolve => setTimeout(resolve, 5000));

    const status = await builderRequest(token, {
      action: "status",
      buildId,
      publicId
    });

    onStatus(status.message || "Build berjalan...", status.steps || [], status.status || "in_progress", publicUrl);

    if (status.status === "success") {
      return { buildId, publicId, publicUrl };
    }

    if (status.status === "failed") {
      throw new Error(status.message || "Build gagal.");
    }
  }

  throw new Error("Waktu tunggu build habis.");
}


export async function getApkDownloadUrl(buildId) {
  if (!auth.currentUser) {
    throw new Error("Silakan login kembali.");
  }

  const token = await auth.currentUser.getIdToken(true);

  const result = await builderRequest(token, {
    action: "download",
    buildId
  });

  if (!result.downloadUrl) {
    throw new Error("Link download APK tidak tersedia.");
  }

  return result.downloadUrl;
}
