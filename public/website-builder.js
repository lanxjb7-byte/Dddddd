import { auth, authApi } from './firebase.js';

const $ = (selector, root = document) => root.querySelector(selector);
const safeText = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const state = {
  websitePro: false,
  generating: false,
  quota: { used: 0, limit: 5, remaining: 5, isPro: false },
  generatedFiles: [],
  generatedZip: null,
  projectName: 'my-codex-website',
  previewReady: false
};

function showStatus(message, kind = 'info') {
  const status = $('#wbBuildStatus');
  const badge = $('#wbResultBadge');
  if (!status) return;
  status.textContent = message;
  status.className = `wc-build-status ${kind}`;
  if (badge) badge.textContent = kind === 'success' ? 'SELESAI' : kind === 'error' ? 'PERLU PERBAIKAN' : state.generating ? 'SEDANG MEMBUAT' : 'MENUNGGU PERINTAH';
}

function updateUsageUi(quota = state.quota) {
  state.quota = quota || state.quota;
  const usage = $('#wbUsageText');
  const reset = $('#wbUsageReset');
  const pro = state.websitePro || state.quota.isPro;
  if (usage) usage.textContent = pro
    ? 'PRO aktif • perintah harian tanpa kuota'
    : `Kuota Free: ${state.quota.used || 0}/5 perintah digunakan • tersisa ${state.quota.remaining ?? Math.max(0, 5 - (state.quota.used || 0))}`;
  if (reset) reset.textContent = pro ? 'PRO • tetap dilindungi pembatasan anti-spam server' : 'Kuota reset setiap pukul 00.00 WITA';
  const proStatus = $('#wbProStatus');
  if (proStatus) proStatus.textContent = pro ? 'PRO aktif: perintah tanpa kuota harian' : `Free: ${state.quota.remaining ?? 5} dari 5 perintah tersisa hari ini`;
}

function updatePromptCount() {
  const input = $('#wbPrompt');
  const count = $('#wbPromptCount');
  if (input && count) count.textContent = `${input.value.length} / 8000`;
}

async function apiRequest(url, payload) {
  const user = auth.currentUser;
  if (!user) throw new Error('Login ke CODEX terlebih dahulu untuk membuat website.');
  const token = await user.getIdToken();
  const response = await fetch(url, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload)
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); }
  catch { throw new Error(`Server mengirim respons tidak valid (HTTP ${response.status}).`); }
  if (!response.ok) throw new Error(data.error || `Permintaan gagal (HTTP ${response.status}).`);
  return data;
}

async function refreshQuotaStatus() {
  const data = await apiRequest('/api/website-command', { action: 'status' });
  state.websitePro = data.isPro === true;
  updateUsageUi(data);
  return data;
}

async function websiteProApi(payload) {
  return apiRequest('/api/deployment', payload);
}

function formatWebsiteProLock(lockedUntilMs) {
  if (!lockedUntilMs) return '';
  return `Akses terkunci sampai ${new Date(lockedUntilMs).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}. Waktu dihitung server.`;
}

async function refreshWebsiteProStatus() {
  let data = {};
  let proStatusError = null;
  try {
    data = await websiteProApi({ action: 'website_pro_status' });
    state.websitePro = data.enabled === true;
    const message = $('#wbProMessage');
    if (message && !state.websitePro && data.lockedUntilMs > Date.now()) message.textContent = formatWebsiteProLock(data.lockedUntilMs);
    else if (message && state.websitePro) message.textContent = 'CREATE WEBSITE PRO aktif di akun ini.';
  } catch (error) {
    proStatusError = error;
  }
  try {
    const quota = await apiRequest('/api/website-command', { action: 'status' });
    state.websitePro = quota.isPro === true;
    updateUsageUi(quota);
  } catch (error) {
    console.warn('Website command quota status unavailable:', error.message);
  }
  if (proStatusError) throw proStatusError;
  return data;
}

function openWebsiteProModal() {
  const modal = $('#wbProModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  const message = $('#wbProMessage');
  if (message) message.textContent = state.websitePro ? 'CREATE WEBSITE PRO sudah aktif.' : 'Masukkan key yang sudah kamu simpan di Vercel Environment Variables.';
  refreshWebsiteProStatus().catch(error => { if (message) message.textContent = error.message; });
}

function bindWebsitePro() {
  $('#wbProOpen')?.addEventListener('click', openWebsiteProModal);
  $('#wbProClose')?.addEventListener('click', () => $('#wbProModal')?.classList.add('hidden'));
  $('#wbProModal')?.querySelector('[data-wb-pro-backdrop]')?.addEventListener('click', () => $('#wbProModal')?.classList.add('hidden'));
  $('#wbProForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = $('#wbProSubmit');
    const message = $('#wbProMessage');
    const keyInput = $('#wbProKey');
    if (!submit || submit.disabled) return;
    submit.disabled = true;
    submit.textContent = 'MEMERIKSA KEY…';
    if (message) message.textContent = 'Memverifikasi key melalui server…';
    try {
      const data = await websiteProApi({ action: 'website_pro_verify', key: keyInput.value });
      state.websitePro = data.enabled === true;
      keyInput.value = '';
      if (message) message.textContent = data.message || 'CREATE WEBSITE PRO aktif.';
      await refreshQuotaStatus();
      showStatus('CREATE WEBSITE PRO aktif. Kuota harian 5 perintah telah dibuka untuk akun PRO.', 'success');
    } catch (error) {
      if (message) message.textContent = error.message;
      if (/dua percobaan|dikunci|sisa percobaan/i.test(error.message)) keyInput.value = '';
      try { await refreshWebsiteProStatus(); } catch {}
    } finally {
      submit.disabled = false;
      submit.textContent = 'AKTIFKAN CREATE WEB PRO';
    }
  });
}

function cleanProjectName(value) {
  return String(value || 'my-codex-website').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 45) || 'my-codex-website';
}

function validateClientFiles(files) {
  if (!Array.isArray(files) || files.length < 3 || files.length > 30) throw new Error('Daftar file hasil AI tidak lengkap atau melebihi 30 file.');
  const seen = new Set();
  let total = 0;
  for (const file of files) {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') throw new Error('Format file hasil AI tidak valid.');
    const path = file.path.replace(/\\/g, '/');
    if (path.startsWith('/') || path.split('/').some(part => !part || part === '.' || part === '..') || /(^|\/)\.env(?:\.|$)|(^|\/)node_modules(\/|$)/i.test(path)) throw new Error(`Path file tidak aman: ${path}`);
    if (seen.has(path.toLowerCase())) throw new Error(`File duplikat ditemukan: ${path}`);
    seen.add(path.toLowerCase());
    total += new TextEncoder().encode(file.content).length;
    if (total > 2.5 * 1024 * 1024) throw new Error('Project melebihi 2,5 MB. Minta versi lebih ringan.');
  }
  if (!seen.has('index.html')) throw new Error('index.html tidak ditemukan pada hasil website.');
  if (![...seen].some(path => /\.css$/i.test(path)) || ![...seen].some(path => /\.m?js$/i.test(path))) throw new Error('File CSS atau JavaScript tidak ditemukan.');
  return total;
}


function buildPreviewDocument(files) {
  const byPath = new Map(files.map(file => [file.path.replace(/\\/g, '/').toLowerCase(), file]));
  const findFile = (reference, fromPath = '') => {
    let clean = decodeURIComponent(String(reference || '').split(/[?#]/)[0]).replace(/\\/g, '/');
    if (!clean || clean.startsWith('/') || /^(?:https?:|data:|blob:|\/\/|#)/i.test(clean)) return null;
    if (fromPath) clean = `${fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/') + 1) : ''}${clean}`;
    const parts = [];
    for (const part of clean.split('/')) { if (!part || part === '.') continue; if (part === '..') parts.pop(); else parts.push(part); }
    return byPath.get(parts.join('/').toLowerCase()) || null;
  };
  const dataUrl = file => {
    const ext = file.path.split('.').pop().toLowerCase();
    const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'json' ? 'application/json' : ext === 'txt' ? 'text/plain' : 'application/octet-stream';
    return `data:${mime};charset=utf-8,${encodeURIComponent(file.content)}`;
  };
  const htmlFile = byPath.get('index.html');
  if (!htmlFile) throw new Error('index.html tidak ditemukan untuk Preview Live.');
  let html = htmlFile.content;
  html = html.replace(/<link\b([^>]*?)\bhref\s*=\s*(["'])([^"']+\.css(?:[?#][^"']*)?)\2([^>]*)>/gi, (whole, before, quote, href, after) => {
    const file = findFile(href);
    if (!file) return whole;
    const css = file.content.replace(/url\(\s*(["']?)([^)"']+\.(?:svg|json|txt)(?:[?#][^)]*)?)\1\s*\)/gi, (match, quote, ref) => { const asset = findFile(ref, file.path); return asset ? `url(\"${dataUrl(asset)}\")` : match; });
    return `<style data-preview-file="${safeText(file.path)}">${css.replace(/<\/style/gi, '<\\/style')}</style>`;
  });
  html = html.replace(/<script\b([^>]*?)\bsrc\s*=\s*(["'])([^"']+\.m?js(?:[?#][^"']*)?)\2([^>]*)>\s*<\/script>/gi, (whole, before, quote, src, after) => {
    const file = findFile(src);
    if (!file) return whole;
    const attrs = `${before} ${after}`.replace(/\s+src\s*=\s*(["']).*?\1/i, '');
    const type = /type\s*=\s*(["'])module\1/i.test(attrs) ? ' type="module"' : '';
    return `<script${type}>${file.content.replace(/<\/script/gi, '<\\/script')}<\/script>`;
  });
  html = html.replace(/\b(src|poster)\s*=\s*(["'])([^"']+\.(?:svg|json|txt)(?:[?#][^"']*)?)\2/gi, (whole, attr, quote, ref) => {
    const file = findFile(ref);
    return file ? `${attr}=${quote}${dataUrl(file)}${quote}` : whole;
  });
  const baseStyles = `<style>html{min-height:100%;}body{min-height:100vh;}*{box-sizing:border-box;}img{max-width:100%;}</style>`;
  if (/<head\b[^>]*>/i.test(html)) html = html.replace(/<head\b[^>]*>/i, match => `${match}<meta name="referrer" content="no-referrer">${baseStyles}`);
  else html = `<!doctype html><html><head><meta charset="utf-8">${baseStyles}</head><body>${html}</body></html>`;
  return html;
}

function updateLivePreview(files) {
  const frame = $('#wbLivePreview');
  const stateLabel = $('#wbPreviewState');
  const hint = $('#wbPreviewHint');
  if (!frame) return;
  const preview = buildPreviewDocument(files);
  frame.srcdoc = preview;
  state.previewReady = true;
  if (stateLabel) stateLabel.textContent = 'PREVIEW SIAP';
  if (hint) hint.textContent = 'Website dimuat dalam preview sandbox. Coba navigasi, tombol, tab, dan interaksi yang dibuat.';
}

function renderResult(data) {
  const details = $('#wbResultDetails');
  const summary = $('#wbResultSummary');
  const features = $('#wbResultFeatures');
  const files = $('#wbOutputFiles');
  const fileCount = $('#wbFileCount');
  if (!details || !summary || !features || !files || !fileCount) return;
  details.classList.remove('hidden');
  summary.textContent = data.summary || 'Website dibuat berdasarkan perintah.';
  features.innerHTML = (Array.isArray(data.features) ? data.features : []).map(feature => `<span>✓ ${safeText(feature)}</span>`).join('');
  files.innerHTML = state.generatedFiles.map(file => `<div class="wc-file-row"><span>▤</span><code>${safeText(file.path)}</code><small>${(new TextEncoder().encode(file.content).length / 1024).toFixed(1)} KB</small></div>`).join('');
  fileCount.textContent = `${state.generatedFiles.length} file`;
}

async function packageAndDownload(files, projectName) {
  if (!window.JSZip) throw new Error('Library ZIP belum tersedia. Muat ulang halaman lalu coba lagi.');
  const zip = new window.JSZip();
  for (const file of files) zip.file(file.path, file.content);
  if (!files.some(file => file.path.toLowerCase() === 'readme.md')) {
    zip.file('README.md', `# ${projectName}\n\nWebsite dibuat menggunakan CODEX CREATE WEBSITE.\n\n## Deploy\nUpload seluruh ZIP ini melalui menu DEPLOYMENT. File index.html berada di root.\n\n## Catatan\nFitur yang memerlukan backend, database, autentikasi server, email, payment gateway, atau API privat perlu dikonfigurasi sesuai README dan layanan masing-masing.\n`);
  }
  showStatus('Mengemas file menjadi ZIP website…');
  const blob = await zip.generateAsync({
    type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 }
  }, metadata => {
    const status = $('#wbBuildStatus');
    if (status) status.textContent = `Mengemas ZIP website… ${Math.round(metadata.percent)}%`;
  });
  if (blob.size > 12 * 1024 * 1024) throw new Error('ZIP terkompresi melebihi 12 MB dan tidak dapat diunggah melalui DEPLOYMENT. Minta aset yang lebih ringan.');
  state.generatedZip = blob;
  state.projectName = projectName;
  const downloadButton = $('#wbDownloadZip');
  if (downloadButton) downloadButton.disabled = false;
}

function downloadLatestZip() {
  if (!state.generatedZip) return;
  const url = URL.createObjectURL(state.generatedZip);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${state.projectName || 'my-codex-website'}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function generateWebsite(event) {
  event?.preventDefault();
  if (state.generating) return;
  const prompt = $('#wbPrompt')?.value.trim() || '';
  const projectName = cleanProjectName($('#wbProjectName')?.value);
  if (!prompt) {
    showStatus('Tulis perintah website terlebih dahulu.', 'error');
    $('#wbPrompt')?.focus();
    return;
  }
  if (!auth.currentUser) {
    showStatus('Login ke CODEX terlebih dahulu untuk membuat website.', 'error');
    return;
  }

  state.generating = true;
  state.generatedZip = null;
  state.generatedFiles = [];
  state.previewReady = false;
  const previewFrame = $('#wbLivePreview');
  if (previewFrame) previewFrame.srcdoc = '<!doctype html><html lang="id"><meta charset="utf-8"><body style="font:16px system-ui;padding:32px;color:#64748b">Sedang membuat website…</body></html>';
  const previewState = $('#wbPreviewState');
  if (previewState) previewState.textContent = 'SEDANG MEMBUAT';
  const downloadButton = $('#wbDownloadZip');
  if (downloadButton) downloadButton.disabled = true;
  const button = $('#wbGenerateButton');
  if (button) { button.disabled = true; button.innerHTML = '<span class="wc-spinner"></span> SEDANG MEMBUAT…'; }
  $('#wbResultDetails')?.classList.add('hidden');
  $('#wbResultBadge').textContent = 'SEDANG MEMBUAT';
  showStatus('Menganalisis perintah dan menyusun struktur website…');
  try {
    const data = await apiRequest('/api/website-command', { action: 'generate', prompt, projectName });
    if (data.quota) updateUsageUi(data.quota);
    showStatus('Memeriksa struktur file dan mengemas project…');
    const totalBytes = validateClientFiles(data.files);
    state.generatedFiles = data.files;
    renderResult(data);
    updateLivePreview(state.generatedFiles);
    await packageAndDownload(state.generatedFiles, projectName);
    showStatus(`Website selesai dibuat. Preview Live siap dicoba. ${state.generatedFiles.length} file (${(totalBytes / 1024).toFixed(1)} KB source) telah dikemas. Tekan DOWNLOAD WEBSITE ZIP setelah selesai mengecek preview.`, 'success');
    if (data.quota) updateUsageUi(data.quota);
  } catch (error) {
    showStatus(error.message || 'Terjadi kesalahan saat membuat website.', 'error');
    if (/kuota|perintah harian/i.test(error.message)) {
      try { await refreshQuotaStatus(); } catch {}
    }
  } finally {
    state.generating = false;
    if (button) { button.disabled = false; button.innerHTML = '<span>✦</span> BUAT WEBSITE'; }
  }
}

function init() {
  if (!$('#view-website-builder')) return;
  bindWebsitePro();
  $('#wbCommandForm')?.addEventListener('submit', generateWebsite);
  $('#wbPrompt')?.addEventListener('input', updatePromptCount);
  $('#wbOutputFiles')?.addEventListener('click', event => event.preventDefault());
  $('#wbDownloadZip')?.addEventListener('click', downloadLatestZip);
  document.querySelectorAll('[data-wc-example]').forEach(button => button.addEventListener('click', () => {
    const prompt = $('#wbPrompt');
    if (prompt) {
      prompt.value = button.dataset.wcExample || '';
      updatePromptCount();
      prompt.focus();
    }
  }));
  updatePromptCount();
  updateUsageUi();

  try {
    authApi.onAuthStateChanged(auth, user => {
      if (!user) {
        state.websitePro = false;
        state.quota = { used: 0, limit: 5, remaining: 5, isPro: false };
        updateUsageUi();
        return;
      }
      refreshWebsiteProStatus().catch(error => {
        console.warn('Could not restore CREATE WEBSITE account state:', error.message);
        showStatus(error.message, 'error');
      });
    });
  } catch (error) {
    console.warn('Firebase auth observer unavailable for CREATE WEBSITE:', error);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
