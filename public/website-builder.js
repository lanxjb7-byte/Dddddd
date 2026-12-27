import { auth, authApi } from './firebase.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  blocks: [], assets: [], selected: null, nextId: 1,
  preview: 'desktop', history: [], historyIndex: -1,
  dragging: null, pointerDrag: null, building: false, websitePro: false
};

const presets = {
  navbar: { label: 'Navigation', title: 'CODEX STUDIO', body: 'Home|#top\nTentang|#tentang\nLayanan|#layanan\nKontak|#kontak', button: 'Hubungi Kami', href: '#kontak', color: '#f8fafc', background: '#101522' },
  section: { label: 'Section', title: 'Section Baru', anchor: 'tentang', body: 'Tambahkan isi section di sini.', color: '#e9edf7', background: '#111827' },
  columns: { label: '2 Columns', title: 'Dua Kolom', body: 'Kolom kiri berisi informasi utama.\nKolom kanan berisi detail tambahan.', color: '#edf2ff', background: '#15172a' },
  spacer: { label: 'Spacer', size: '64', background: 'transparent' },
  divider: { label: 'Divider', color: '#8b7aa8' },
  hero: { label: 'Hero Banner', title: 'Bangun Ide Hebatmu', body: 'Ciptakan pengalaman digital yang modern, cepat, dan responsif.', button: 'Mulai Sekarang', href: '#kontak', color: '#ffffff', background: '#17152d', image: '' },
  heading: { label: 'Heading', title: 'Judul Bagian Website', body: 'Tambahkan subjudul untuk menjelaskan bagian ini.', color: '#f5f3ff', background: 'transparent' },
  text: { label: 'Paragraph', title: 'Tentang Kami', body: 'Tulis cerita, deskripsi, atau informasi website kamu di sini. Kamu dapat mengubah teks ini dari panel properties.', color: '#c8c6d8', background: 'transparent' },
  quote: { label: 'Quote', title: '“Ide besar dimulai dari satu langkah kecil.”', body: 'Pesan inspiratif untuk pengunjung website.', color: '#e9dcff', background: '#211a32' },
  list: { label: 'List', title: 'Yang Kamu Dapatkan', body: 'Desain modern\nResponsif di semua perangkat\nMudah dikembangkan', color: '#e8e5f5', background: 'transparent' },
  image: { label: 'Image', title: 'Gambar Website', body: 'Deskripsi gambar', image: '', color: '#eee', background: 'transparent' },
  graphic: { label: 'Gradient Graphic', title: 'Creative Digital', body: 'Desain grafis dengan gradient yang bisa kamu atur.', color: '#ffffff', background: '#5c34a5', accent: '#09d9cc' },
  stats: { label: 'Stats', title: 'Pencapaian Kami', body: '120+|Project Selesai\n98%|Kepuasan\n24/7|Dukungan', color: '#ffffff', background: '#141a2a' },
  card: { label: 'Card', title: 'Judul Card', anchor: 'layanan', body: 'Deskripsi singkat untuk menjelaskan fitur atau layanan.', button: 'Pelajari', href: '#', color: '#f4f1ff', background: '#1c1b2b', image: '' },
  video: { label: 'Video Embed', title: 'Video Pilihan', body: 'https://www.youtube.com/embed/VIDEO_ID', color: '#f8f7ff', background: '#111827' },
  button: { label: 'Button', title: 'Klik di Sini', href: '#', color: '#ffffff', background: '#7c3aed' },
  link: { label: 'Text Link', title: 'Kunjungi halaman ini →', href: 'https://example.com', color: '#bca0ff' },
  form: { label: 'Contact Form', title: 'Hubungi Kami', anchor: 'kontak', body: 'Kirim pesan melalui formulir ini.', button: 'Kirim Pesan', color: '#f7f5ff', background: '#161728' },
  file: { label: 'File Download', title: 'Download File', body: 'Unduh file yang disediakan.', asset: '', color: '#f6f1ff', background: '#1d1930' },
  footer: { label: 'Footer', title: 'CODEX STUDIO', body: '© 2026 Nama Website. Semua hak dilindungi.', color: '#c9c4d8', background: '#0b0d14' },
  'free-text': { label: 'Text Block', title: '', body: '', color: '#171717', background: '#ffffff', fontSize: '18', align: 'left' },
  'custom-html': { label: 'Custom HTML', code: '<div class="custom-box">HTML buatanmu</div>', color: '#eee' },
  'custom-css': { label: 'Custom CSS', code: '.custom-box { padding: 24px; border-radius: 16px; background: #17152d; color: white; }' },
  'custom-js': { label: 'Custom JavaScript', code: '// JavaScript berjalan pada website hasil ekspor\nconsole.log("Website CODEX siap!");' }
};

const typeNames = Object.fromEntries(Object.entries(presets).map(([type, item]) => [type, item.label]));
const safeText = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const safeAnchor = value => String(value || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50);
const navItems = value => String(value || '').split('\n').filter(Boolean).map(line => { const parts = line.split('|'); const label = parts[0] || 'Link'; const href = parts[1] || '#'; return `<a href="${safeText(safeUrl(href))}">${safeText(label)}</a>`; }).join('');
const safeUrl = value => {
  const url = String(value || '').trim();
  if (!url) return '#';
  if (/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/)/i.test(url)) return url;
  return '#';
};
const slugFile = name => String(name || 'file').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 90) || 'file';
const colorField = (label, property, value) => `<label class="wb-field"><span>${label}</span><div class="wb-color-field"><input type="color" data-property="${property}" value="${/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff'}"><code>${safeText(value || '#ffffff')}</code></div></label>`;
const selectField = (label, property, value, options) => `<label class="wb-field"><span>${label}</span><select data-property="${property}">${options.map(([v, text]) => `<option value="${v}" ${String(value) === v ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`;
const uploadField = (label, kind, accept) => `<label class="wb-field wb-upload-field"><span>${label}</span><input type="file" data-wb-upload-block="${kind}" accept="${accept}"><small>File akan dipasangkan langsung ke blok ini.</small></label>`;
function shapeClass(shape) { return ['rectangle','rounded','pill','circle','oval','diamond','arch'].includes(shape) ? shape : 'rounded'; }
function appearanceStyle(block, canvas = false) {
  const bg = /^#[0-9a-f]{6}$/i.test(block.background || '') ? block.background : '#ffffff';
  const color = /^#[0-9a-f]{6}$/i.test(block.color || '') ? block.color : '#171717';
  const border = /^#[0-9a-f]{6}$/i.test(block.borderColor || '') ? block.borderColor : '#e5e7eb';
  const width = Math.max(0, Math.min(12, Number(block.borderWidth ?? 1) || 0));
  const radius = Math.max(0, Math.min(120, Number(block.radius ?? 14) || 0));
  const padding = Math.max(0, Math.min(100, Number(block.padding ?? 14) || 0));
  const opacity = Math.max(10, Math.min(100, Number(block.opacity ?? 100) || 100));
  const fontSize = Math.max(8, Math.min(120, Number(block.fontSize ?? 16) || 16));
  const fontWeight = ['400','500','600','700','800','900'].includes(String(block.fontWeight)) ? block.fontWeight : '400';
  const align = ['left','center','right','justify'].includes(block.align) ? block.align : 'left';
  const shadow = ({none:'none',soft:'0 2px 10px #11111112',strong:'0 8px 24px #11111126',glow:'0 0 22px #8b5cf655'})[block.shadow] || 'none';
  const borderStyle = ['solid','dashed','dotted','none'].includes(block.borderStyle) ? block.borderStyle : 'solid';
  const shape = shapeClass(block.shape);
  let radiusCss = `${radius}px`;
  if (shape === 'rectangle') radiusCss = '0';
  if (shape === 'pill') radiusCss = '999px';
  if (shape === 'circle') radiusCss = '50%';
  if (shape === 'oval') radiusCss = '50% / 35%';
  if (shape === 'arch') radiusCss = '50% 50% 8px 8px';
  const clip = shape === 'diamond' ? 'clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);' : '';
  return `--wb-bg:${bg};--wb-color:${color};--wb-border:${border};--wb-border-width:${width}px;--wb-border-style:${borderStyle};--wb-radius:${radiusCss};--wb-padding:${padding}px;--wb-opacity:${opacity / 100};--wb-font-size:${fontSize}px;--wb-font-weight:${fontWeight};--wb-align:${align};--wb-shadow:${shadow};${clip}`;
}

function snapshot() {
  return JSON.stringify({ blocks: state.blocks, selected: state.selected, nextId: state.nextId });
}
function saveHistory() {
  const value = snapshot();
  if (state.history[state.historyIndex] === value) return;
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(value);
  if (state.history.length > 40) state.history.shift();
  state.historyIndex = state.history.length - 1;
  syncHistoryButtons();
}
function restoreHistory(index) {
  if (index < 0 || index >= state.history.length) return;
  const parsed = JSON.parse(state.history[index]);
  state.blocks = parsed.blocks;
  state.selected = parsed.selected;
  state.nextId = parsed.nextId;
  state.historyIndex = index;
  renderAll();
  syncHistoryButtons();
}
function syncHistoryButtons() {
  $('#wbUndo').disabled = state.historyIndex <= 0;
  $('#wbRedo').disabled = state.historyIndex >= state.history.length - 1;
}
function canvasDefaultPosition(type) {
  const height = type === 'free-text' ? 64 : 112;
  const bottom = state.blocks.reduce((max, block) => Math.max(max, (Number(block.y) || 18) + (Number(block.h) || 100)), 18);
  return { x: 6, y: Math.min(12000, bottom + 18), w: type === 'free-text' ? 82 : 42, h: height };
}
function normalizePosition(position, type) {
  const fallback = canvasDefaultPosition(type);
  const x = Math.max(0, Math.min(94, Number(position?.x ?? fallback.x) || 0));
  return {
    x,
    y: Math.max(0, Math.min(12000, Number(position?.y ?? fallback.y) || 0)),
    w: Math.max(6, Math.min(100 - x, Number(position?.w ?? fallback.w) || fallback.w)),
    h: Math.max(36, Math.min(1200, Number(position?.h ?? fallback.h) || fallback.h))
  };
}
function addBlock(type, index = state.blocks.length, position = null) {
  if (!presets[type]) return;
  if (!state.websitePro && state.blocks.length >= 100) {
    showStatus('Batas 100 blok versi Free tercapai. Aktifkan CREATE WEB PRO untuk membuka blok tanpa batas.', true);
    return;
  }
  const item = { id: `wb-${state.nextId++}`, type, shape: 'rounded', radius: 14, borderColor: '#e5e7eb', borderWidth: 1, borderStyle: 'solid', shadow: 'soft', padding: 14, opacity: 100, fontSize: 16, fontWeight: '400', align: 'left', imageFit: 'cover', ...structuredClone(presets[type]), ...normalizePosition(position, type) };
  state.blocks.splice(Math.max(0, Math.min(index, state.blocks.length)), 0, item);
  state.selected = item.id;
  saveHistory();
  renderAll();
}
function getAsset(name) { return state.assets.find(asset => asset.name === name); }
function assetUrl(name) { return name ? `assets/${encodeURIComponent(name)}` : ''; }
function setSelected(id) {
  state.selected = id;
  renderCanvas();
  renderInspector();
}
function actionButton(label, action, disabled = false) {
  return `<button type="button" data-wb-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}
function renderBlock(block, index) {
  const selected = block.id === state.selected;
  const x = Math.max(0, Math.min(94, Number(block.x) || 0));
  const y = Math.max(0, Number(block.y) || 0);
  const w = Math.max(6, Math.min(100, Number(block.w) || 42));
  const h = Math.max(36, Math.min(1200, Number(block.h) || 100));
  let content = '';
  if (block.type === 'image') {
    const asset = getAsset(block.image);
    const src = asset?.previewUrl || (block.image && /^https?:/i.test(block.image) ? safeText(safeUrl(block.image)) : '');
    content = src ? `<img class="wb-canvas-image" src="${src}" alt="${safeText(block.title || 'Image')}" style="object-fit:${block.imageFit === 'contain' ? 'contain' : 'cover'}">` : `<div class="wb-canvas-placeholder">▧<small>Tambah gambar melalui Properties</small></div>`;
  } else if (block.type === 'file') {
    const asset = getAsset(block.asset);
    content = `<div class="wb-canvas-file"><b>⇩ ${safeText(block.title || 'File Download')}</b><small>${safeText(asset?.name || 'Pilih file di Properties')}</small></div>`;
  } else if (block.type === 'free-text') {
    content = `<div class="wb-inline-editable" contenteditable="true" spellcheck="true" data-wb-inline-field="body" data-wb-inline-id="${safeText(block.id)}" data-placeholder="Ketuk untuk menulis teks…">${safeText(block.body || '').replace(/\n/g, '<br>')}</div>`;
  } else if (['custom-html','custom-css','custom-js'].includes(block.type)) {
    content = `<div class="wb-canvas-code"><b>${safeText(typeNames[block.type])}</b><small>${safeText((block.code || 'Belum ada kode').slice(0, 110))}</small></div>`;
  } else {
    const title = block.title ? `<div class="wb-inline-editable wb-inline-title" contenteditable="true" spellcheck="true" data-wb-inline-field="title" data-wb-inline-id="${safeText(block.id)}">${safeText(block.title)}</div>` : `<div class="wb-inline-editable wb-inline-title" contenteditable="true" data-wb-inline-field="title" data-wb-inline-id="${safeText(block.id)}" data-placeholder="Ketuk untuk menambah judul"></div>`;
    const body = block.body ? `<div class="wb-inline-editable wb-inline-body" contenteditable="true" spellcheck="true" data-wb-inline-field="body" data-wb-inline-id="${safeText(block.id)}">${safeText(block.body).replace(/\n/g, '<br>')}</div>` : `<div class="wb-inline-editable wb-inline-body" contenteditable="true" data-wb-inline-field="body" data-wb-inline-id="${safeText(block.id)}" data-placeholder="Ketuk untuk menambah teks"></div>`;
    const image = ['hero','card'].includes(block.type) ? getAsset(block.image) : null;
    content = `${image?.previewUrl ? `<img class="wb-canvas-image-inline" src="${image.previewUrl}" alt="">` : ''}${title}${body}`;
  }
  const label = safeText(typeNames[block.type] || block.type);
  return `<article class="wb-canvas-block ${selected ? 'selected' : ''}" data-wb-block="${safeText(block.id)}" style="left:${x}%;top:${y}px;width:${w}%;min-height:${h}px;z-index:${index + 1}"><div class="wb-block-tools"><span>${label}</span><div>${actionButton('⧉', 'duplicate')}${actionButton('×', 'delete')}</div></div><div class="wb-block-surface ${shapeClass(block.shape)}" style="${appearanceStyle(block, true)}"><div class="wb-block-render">${content}</div></div><span class="wb-resize-handle" data-wb-resize="${safeText(block.id)}" aria-label="Ubah ukuran blok"></span></article>`;
}
function renderCanvas() {
  const canvas = $('#wbCanvas');
  if (!canvas) return;
  const canvasHeight = Math.max(650, ...state.blocks.map(block => (Number(block.y) || 0) + (Number(block.h) || 100) + 80));
  canvas.style.height = `${Math.min(13000, canvasHeight)}px`;
  canvas.innerHTML = state.blocks.length ? state.blocks.map(renderBlock).join('') : '<div class="wb-canvas-empty"><span>＋</span><h3>Canvas kosong</h3><p>Tarik blok ke posisi mana saja, atau tekan Text Block untuk menulis langsung.</p></div>';
  $('#wbBlockCount').textContent = state.websitePro ? `${state.blocks.length} blok • PRO UNLIMITED` : `${state.blocks.length} / 100 blok`;
  $('#wbStage').classList.toggle('mobile-preview', state.preview === 'mobile');
}
function inputField(label, property, value, type = 'text', placeholder = '') {
  if (type === 'textarea') return `<label class="wb-field"><span>${label}</span><textarea data-property="${property}" rows="4" placeholder="${safeText(placeholder)}">${safeText(value || '')}</textarea></label>`;
  return `<label class="wb-field"><span>${label}</span><input data-property="${property}" type="${type}" value="${safeText(value || '')}" placeholder="${safeText(placeholder)}"></label>`;
}
function selectAsset(label, property, value, accept = 'all') {
  const assets = state.assets.filter(asset => accept === 'all' || (accept === 'image' ? /^image\//.test(asset.type) : true));
  return `<label class="wb-field"><span>${label}</span><select data-property="${property}"><option value="">-- Pilih file --</option>${assets.map(asset => `<option value="${safeText(asset.name)}" ${asset.name === value ? 'selected' : ''}>${safeText(asset.name)}</option>`).join('')}</select></label>`;
}
function renderInspector() {
  const root = $('#wbInspectorContent');
  const block = state.blocks.find(item => item.id === state.selected);
  if (!block) {
    root.innerHTML = '<div class="wb-inspector-empty"><span>⌁</span><b>Belum ada blok dipilih</b><small>Pilih blok untuk mengedit konten, bentuk, warna, ukuran, file, dan desainnya.</small></div>';
    return;
  }
  let fields = '';
  if (!['custom-html','custom-css','custom-js','spacer','divider'].includes(block.type)) {
    fields += inputField('Judul / Teks utama', 'title', block.title, 'text', 'Tulis judul atau teks…');
    fields += inputField('Isi / Deskripsi', 'body', block.body, 'textarea', 'Tulis teks, deskripsi, atau konten…');
  }
  if (['section','card','form'].includes(block.type)) fields += inputField('Anchor ID (untuk menu)', 'anchor', block.anchor);
  if (['hero','card','navbar','button','link'].includes(block.type)) fields += inputField('URL Tujuan Tombol/Link', 'href', block.href, 'url', 'https://contoh.com atau #kontak');
  if (['hero','form','navbar','card','button'].includes(block.type)) fields += inputField('Teks Tombol', 'button', block.button);
  if (['image','hero','card'].includes(block.type)) {
    fields += selectAsset('Pilih gambar dari Assets', 'image', block.image, 'image');
    fields += uploadField('Tambah gambar dari perangkat', 'image', 'image/*');
    fields += inputField('Atau URL Gambar', 'image', block.image, 'url', 'https://.../gambar.jpg');
    fields += selectField('Mode gambar', 'imageFit', block.imageFit || 'cover', [['cover','Cover'],['contain','Contain']]);
  }
  if (block.type === 'file') {
    fields += selectAsset('Pilih file dari Assets', 'asset', block.asset, 'all');
    fields += uploadField('Tambah file dari perangkat', 'file', '*/*');
  }
  if (block.type === 'spacer') fields += inputField('Tinggi spacer (px)', 'size', block.size, 'number');
  if (block.type === 'graphic') fields += colorField('Warna Aksen', 'accent', block.accent || '#09d9cc');
  if (['custom-html','custom-css','custom-js'].includes(block.type)) fields += inputField('Kode ' + (block.type === 'custom-html' ? 'HTML' : block.type === 'custom-css' ? 'CSS' : 'JavaScript'), 'code', block.code, 'textarea');

  fields += '<div class="wb-property-section-title">DESAIN & BENTUK</div>';
  fields += selectField('Bentuk blok', 'shape', shapeClass(block.shape), [['rectangle','Kotak'],['rounded','Rounded'],['pill','Pill'],['circle','Lingkaran'],['oval','Oval'],['diamond','Diamond'],['arch','Arch']]);
  fields += inputField('Radius sudut (px)', 'radius', block.radius ?? 14, 'number');
  fields += colorField('Warna background', 'background', block.background || '#ffffff');
  fields += colorField('Warna teks', 'color', block.color || '#171717');
  fields += colorField('Warna border', 'borderColor', block.borderColor || '#e5e7eb');
  fields += inputField('Ketebalan border (px)', 'borderWidth', block.borderWidth ?? 1, 'number');
  fields += selectField('Gaya border', 'borderStyle', block.borderStyle || 'solid', [['solid','Solid'],['dashed','Dashed'],['dotted','Dotted'],['none','Tanpa border']]);
  fields += selectField('Bayangan', 'shadow', block.shadow || 'soft', [['none','Tidak ada'],['soft','Halus'],['strong','Kuat'],['glow','Glow']]);
  fields += inputField('Padding dalam (px)', 'padding', block.padding ?? 14, 'number');
  fields += inputField('Opacity (%)', 'opacity', block.opacity ?? 100, 'number');
  fields += '<div class="wb-property-section-title">TIPOGRAFI</div>';
  fields += inputField('Ukuran teks (px)', 'fontSize', block.fontSize ?? 16, 'number');
  fields += selectField('Ketebalan teks', 'fontWeight', String(block.fontWeight || '400'), [['400','Normal'],['500','Medium'],['600','Semi Bold'],['700','Bold'],['800','Extra Bold'],['900','Black']]);
  fields += selectField('Perataan teks', 'align', block.align || 'left', [['left','Kiri'],['center','Tengah'],['right','Kanan'],['justify','Rata kiri-kanan']]);
  fields += '<div class="wb-property-section-title">POSISI & UKURAN</div>';
  fields += inputField('Posisi X (%)', 'x', block.x, 'number') + inputField('Posisi Y (px)', 'y', block.y, 'number');
  fields += inputField('Lebar blok (%)', 'w', block.w, 'number') + inputField('Tinggi blok (px)', 'h', block.h, 'number');
  root.innerHTML = `<div class="wb-selected-type"><span>${safeText(typeNames[block.type] || block.type)}</span><small>ID: ${safeText(block.id)}</small></div><div class="wb-property-fields">${fields}</div><div class="wb-inspector-actions">${actionButton('Duplikatkan', 'duplicate')}${actionButton('Hapus Blok', 'delete')}</div><div class="wb-property-tip">Setiap blok dapat diubah bentuk, warna, border, bayangan, ukuran, dan tipografinya. Upload gambar hanya untuk blok Image/Hero/Card; upload file untuk File Download.</div>`;
}
function renderAssets() {
  const root = $('#wbAssetList');
  if (!state.assets.length) {
    root.innerHTML = '<div class="wb-empty-assets">Belum ada file. Upload gambar atau file untuk digunakan di blok.</div>';
    return;
  }
  root.innerHTML = state.assets.map(asset => `<div class="wb-asset-row">${asset.previewUrl ? `<img class="wb-asset-thumb" src="${asset.previewUrl}" alt="">` : `<span>${/^image\//.test(asset.type) ? '▧' : '▤'}</span>`}<div><b>${safeText(asset.name)}</b><small>${(asset.size / 1024).toFixed(1)} KB</small></div><button type="button" data-remove-asset="${safeText(asset.name)}" aria-label="Hapus ${safeText(asset.name)}">×</button></div>`).join('');
}
function renderAll() { renderCanvas(); renderInspector(); renderAssets(); syncHistoryButtons(); }
function showStatus(message, error = false) {
  const status = $('#wbBuildStatus');
  status.textContent = message;
  status.classList.remove('hidden', 'error', 'success');
  status.classList.add(error ? 'error' : 'success');
}
function hideStatus() { $('#wbBuildStatus').classList.add('hidden'); }
function addFiles(fileList, assignToBlockId = null, assignKind = 'auto') {
  const files = [...fileList];
  if (!files.length) return;
  const currentBytes = state.assets.reduce((total, item) => total + item.size, 0);
  if (state.assets.length + files.length > 114) return showStatus('Maksimal 114 file aset. ZIP menyediakan 6 file inti untuk halaman dan kode.', true);
  const incomingBytes = files.reduce((total, item) => total + item.size, 0);
  if (currentBytes + incomingBytes > 2.5 * 1024 * 1024) return showStatus('Total aset melebihi batas 2,5 MB DEPLOYMENT. Pilih file yang lebih kecil.', true);
  const target = state.blocks.find(block => block.id === assignToBlockId);
  if (assignKind === 'image' && files.some(file => !/^image\//.test(file.type || ''))) return showStatus('Blok ini hanya menerima file gambar. Pilih PNG, JPG, WEBP, GIF, atau format gambar lain.', true);
  let assigned = null;
  for (const file of files) {
    if (!file.size) continue;
    let name = slugFile(file.name);
    const base = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name;
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
    let count = 1;
    while (state.assets.some(asset => asset.name.toLowerCase() === name.toLowerCase())) name = `${base}-${count++}${ext}`;
    const asset = { name, file, size: file.size, type: file.type || 'application/octet-stream', previewUrl: file.type?.startsWith('image/') ? URL.createObjectURL(file) : '' };
    state.assets.push(asset);
    if (!assigned) assigned = asset;
  }
  if (target && assigned) {
    if (assignKind === 'image' && /^image\//.test(assigned.type)) target.image = assigned.name;
    else if (assignKind === 'file') target.asset = assigned.name;
    else if (assignKind === 'auto') { if (['image','hero','card'].includes(target.type) && /^image\//.test(assigned.type)) target.image = assigned.name; else if (target.type === 'file') target.asset = assigned.name; }
    else if (assignKind === 'image') showStatus('File yang dipilih bukan gambar. Pilih file gambar.', true);
    saveHistory();
  }
  renderAll();
  hideStatus();
  showStatus(target && assigned ? `${assigned.name} berhasil dipasangkan ke blok ${typeNames[target.type]}.` : `${files.length} file ditambahkan ke Assets.`);
}
function buildMarkup() {
  const title = safeText($('#wbProjectName').value.trim() || 'My Website');
  const pageBlocks = state.blocks.filter(block => !['custom-css','custom-js'].includes(block.type));
  const content = pageBlocks.map(block => {
    const markup = block.type === 'custom-html' ? (block.code || '') : renderExportBlock(block);
    const width = Math.max(6, Math.min(100, Number(block.w) || 42));
    const height = Math.max(36, Math.min(1200, Number(block.h) || 100));
    const shape = shapeClass(block.shape);
    const clip = shape === 'diamond' ? 'clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);' : '';
    return `<div class="codex-layout-block codex-shape-${shape}" style="left:${Math.max(0,Math.min(94,Number(block.x)||0))}%;top:${Math.max(0,Number(block.y)||0)}px;width:${width}%;min-height:${height}px;${appearanceStyle(block)}${clip}">${markup}</div>`;
  }).join('\n');
  const pageHeight = Math.max(650, ...pageBlocks.map(block => (Number(block.y)||0) + (Number(block.h)||100) + 80));
  const css = buildStyles();
  const js = buildScript();
  const customCss = state.blocks.filter(block => block.type === 'custom-css').map(block => block.code || '').join('\n');
  const customJs = state.blocks.filter(block => block.type === 'custom-js').map(block => block.code || '').join('\n');
  const html = `<!doctype html>\n<html lang="id">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <meta name="theme-color" content="#101522">\n  <meta name="description" content="${title} — dibuat dengan CODEX Academy Visual Web Studio">\n  <title>${title}</title>\n  <link rel="stylesheet" href="style.css">\n  <link rel="stylesheet" href="custom.css">\n</head>\n<body>\n  <main id="top" class="codex-canvas" style="min-height:${Math.min(13000,pageHeight)}px">${content}</main>\n  <script src="script.js" defer><\/script>\n  <script src="custom.js" defer><\/script>\n</body>\n</html>\n`;
  return { html, css, js, customCss, customJs };
}
function renderExportBlock(block) {
  const title = safeText(block.title || '');
  const body = safeText(block.body || '').replace(/\n/g, '<br>');
  const color = safeText(block.color || '#eeeeee');
  const bg = safeText(block.background || 'transparent');
  const link = safeText(safeUrl(block.href));
  const btn = safeText(block.button || 'Pelajari');
  const image = getAsset(block.image) ? assetUrl(block.image) : safeUrl(block.image);
  switch (block.type) {
    case 'free-text': {
      const fontSize = Math.max(8, Math.min(120, Number(block.fontSize) || 18));
      const align = ['left','center','right','justify'].includes(block.align) ? block.align : 'left';
      return `<div class="codex-free-text" style="color:${color};font-size:${fontSize}px;text-align:${align}">${body}</div>`;
    }
    case 'navbar': return `<header class="site-nav"><a class="site-brand" href="#top">${title}</a><nav>${navItems(block.body)}</nav>${block.button ? `<a class="site-btn" href="${link}">${btn}</a>` : ''}</header>`;
    case 'hero': return `<section class="hero" style="--block-bg:${bg};--block-color:${color}">${block.image ? `<img class="hero-image" src="${safeText(image)}" alt="" style="object-fit:${block.imageFit === 'contain' ? 'contain' : 'cover'}">` : ''}<div class="hero-copy"><span class="eyebrow">WELCOME</span><h1>${title}</h1><p>${body}</p>${block.button ? `<a class="site-btn" href="${link}">${btn}</a>` : ''}</div></section>`;
    case 'heading': case 'section': return `<section id="${safeAnchor(block.anchor)}" class="content-section" style="--block-bg:${bg};--block-color:${color}"><h2>${title}</h2><p>${body}</p></section>`;
    case 'text': return `<section class="content-section text-section" style="--block-bg:${bg};--block-color:${color}"><h2>${title}</h2><p>${body}</p></section>`;
    case 'columns': { const cols = String(block.body || '').split('\n'); return `<section class="columns" style="--block-bg:${bg};--block-color:${color}"><div><h2>${title}</h2><p>${safeText(cols[0] || '')}</p></div><div><h3>Detail</h3><p>${safeText(cols[1] || '')}</p></div></section>`; }
    case 'quote': return `<blockquote class="quote" style="--block-bg:${bg};--block-color:${color}"><p>${title}</p><cite>${body}</cite></blockquote>`;
    case 'list': return `<section class="content-section" style="--block-bg:${bg};--block-color:${color}"><h2>${title}</h2><ul>${String(block.body || '').split('\n').filter(Boolean).map(item => `<li>${safeText(item)}</li>`).join('')}</ul></section>`;
    case 'image': return image !== '#' ? `<figure class="image-block"><img src="${safeText(image)}" alt="${title}" style="object-fit:${block.imageFit === 'contain' ? 'contain' : 'cover'}"><figcaption>${body}</figcaption></figure>` : `<div class="image-empty">Tambahkan gambar melalui Assets atau URL.</div>`;
    case 'graphic': return `<section class="graphic" style="background:linear-gradient(135deg,${bg},${safeText(block.accent || '#09d9cc')});color:${color}"><span>✦</span><h2>${title}</h2><p>${body}</p></section>`;
    case 'stats': return `<section class="stats" style="--block-bg:${bg};--block-color:${color}"><h2>${title}</h2><div>${String(block.body || '').split('\n').filter(Boolean).map(line => { const [v,l] = line.split('|'); return `<article><b>${safeText(v || '')}</b><small>${safeText(l || '')}</small></article>`; }).join('')}</div></section>`;
    case 'card': return `<article id="${safeAnchor(block.anchor)}" class="card" style="--block-bg:${bg};--block-color:${color}">${block.image ? `<img src="${safeText(image)}" alt="">` : ''}<h3>${title}</h3><p>${body}</p><a href="${link}">${btn} →</a></article>`;
    case 'video': { const videoUrl = safeUrl(block.body); const embeddable = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|player\.vimeo\.com)\//i.test(videoUrl) && videoUrl !== '#'; return `<section class="content-section"><h2>${title}</h2>${embeddable ? `<div class="video-wrap"><iframe src="${safeText(videoUrl)}" title="${title}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` : `<p>Tambahkan URL embed YouTube atau Vimeo di panel Properties.</p>`}</section>`; }
    case 'button': return `<div class="action-row"><a class="site-btn" href="${link}" style="background:${bg};color:${color}">${title}</a></div>`;
    case 'link': return `<p class="link-row"><a href="${link}" style="color:${color}">${title}</a></p>`;
    case 'form': return `<section class="contact-form" id="${safeAnchor(block.anchor || 'kontak')}" style="--block-bg:${bg};--block-color:${color}"><h2>${title}</h2><p>${body}</p><form data-codex-contact><label>Nama<input name="name" required autocomplete="name" placeholder="Nama kamu"></label><label>Email<input name="email" type="email" required autocomplete="email" placeholder="nama@email.com"></label><label>Pesan<textarea name="message" required placeholder="Tulis pesan..."></textarea></label><button class="site-btn" type="submit">${btn}</button><p class="form-message" aria-live="polite">Form ini adalah demo. Hubungkan ke backend atau layanan formulir untuk menerima pesan.</p></form></section>`;
    case 'file': { const asset = getAsset(block.asset); return `<section class="file-card"><h3>${title}</h3><p>${body}</p>${asset ? `<a class="site-btn" href="${safeText(assetUrl(asset.name))}" download>⇩ Download ${safeText(asset.name)}</a>` : '<small>Pilih file di editor sebelum ekspor.</small>'}</section>`; }
    case 'footer': return `<footer class="site-footer" style="--block-bg:${bg};--block-color:${color}"><b>${title}</b><p>${body}</p></footer>`;
    case 'spacer': return `<div aria-hidden="true" style="height:${Math.max(8, Math.min(240, Number(block.size) || 64))}px"></div>`;
    case 'divider': return `<hr class="divider" style="border-color:${color}">`;
    default: return '';
  }
}
function buildStyles() {
  return `:root{color-scheme:dark;--bg:#0b0d14;--surface:#141827;--text:#eef0f8;--muted:#a9afc2;--accent:#9b74ff;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--text);line-height:1.65}main{width:min(1120px,calc(100% - 36px));margin:auto}.site-nav{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:22px 0;border-bottom:1px solid #ffffff18}.site-brand{font-weight:850;letter-spacing:1px;color:#fff;text-decoration:none}.site-nav nav{display:flex;gap:18px;flex-wrap:wrap}.site-nav nav a,.link-row a{color:#c9b4ff;text-decoration:none}.site-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:10px;background:#7c3aed;color:#fff;text-decoration:none;font-weight:750;border:0;cursor:pointer}.hero{position:relative;overflow:hidden;isolation:isolate;margin:28px 0;padding:clamp(38px,8vw,100px) clamp(24px,6vw,72px);border:1px solid #ffffff1a;border-radius:25px;background:var(--block-bg);color:var(--block-color);min-height:300px;display:flex;align-items:center}.hero-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.2;z-index:-1}.hero-copy{max-width:760px}.hero h1{font-size:clamp(36px,7vw,70px);line-height:1.05;letter-spacing:-2px;margin:12px 0}.hero p,.content-section p,.quote cite,.graphic p{color:color-mix(in srgb,var(--block-color,#e9e9f2) 76%,transparent);font-size:16px}.eyebrow{font-size:10px;letter-spacing:2px;font-weight:800;color:#c6a8ff}.content-section{padding:34px;margin:20px 0;border-radius:18px;background:var(--block-bg);color:var(--block-color)}.content-section h2,.columns h2,.columns h3,.stats h2{margin:0 0 12px}.content-section p{margin:0}.text-section{max-width:850px}.columns{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:20px 0;padding:28px;border-radius:18px;background:var(--block-bg);color:var(--block-color)}.quote{margin:25px 0;padding:28px;border-left:4px solid #9b74ff;border-radius:0 16px 16px 0;background:var(--block-bg);color:var(--block-color)}.quote p{font-size:clamp(20px,4vw,32px);font-weight:750;margin:0 0 10px}.quote cite{font-style:normal}.image-block{margin:22px 0}.image-block img{display:block;width:100%;max-height:600px;object-fit:cover;border-radius:18px}.image-block figcaption{color:var(--muted);font-size:13px;margin-top:8px}.image-empty{padding:40px;text-align:center;border:1px dashed #625a7b;border-radius:14px;color:var(--muted)}.graphic{margin:24px 0;padding:clamp(30px,7vw,70px);border-radius:24px;overflow:hidden}.graphic>span{font-size:34px}.graphic h2{font-size:clamp(30px,5vw,52px);margin:8px 0}.stats{padding:30px;margin:22px 0;background:var(--block-bg);color:var(--block-color);border-radius:18px}.stats>div{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.stats article{padding:18px;border:1px solid #ffffff20;border-radius:14px;display:flex;flex-direction:column}.stats article b{font-size:clamp(24px,5vw,38px)}.stats article small{opacity:.75}.card,.file-card{padding:24px;margin:18px 0;border:1px solid #ffffff20;border-radius:18px;background:var(--block-bg);color:var(--block-color)}.card img{width:100%;max-height:240px;object-fit:cover;border-radius:12px}.card p,.file-card p{opacity:.8}.card a{color:#cbb3ff}.action-row,.link-row{text-align:left;margin:22px 0}.contact-form{padding:28px;margin:24px 0;border-radius:18px;background:var(--block-bg);color:var(--block-color)}.contact-form form{display:grid;gap:13px;max-width:620px}.contact-form label{display:grid;gap:6px;font-size:13px}.contact-form input,.contact-form textarea{width:100%;padding:12px;border:1px solid #ffffff30;border-radius:9px;background:#080b13;color:#fff;font:inherit}.contact-form textarea{min-height:110px;resize:vertical}.form-message{font-size:12px;opacity:.75}.video-wrap{aspect-ratio:16/9;overflow:hidden;border-radius:16px}.video-wrap iframe{width:100%;height:100%;border:0}.site-footer{margin-top:32px;padding:36px;text-align:center;background:var(--block-bg);color:var(--block-color);border-radius:18px 18px 0 0}.divider{border:0;border-top:1px solid;margin:24px 0}ul{padding-left:22px}li{margin:8px 0}a,button{touch-action:manipulation}@media(max-width:700px){main{width:min(100% - 22px,1120px)}.site-nav{align-items:flex-start;flex-direction:column}.site-nav nav{gap:12px}.columns{grid-template-columns:1fr;padding:21px}.stats>div{grid-template-columns:1fr}.hero{min-height:260px}.content-section,.contact-form{padding:23px}}.codex-canvas{position:relative;width:min(1120px,calc(100% - 36px));margin:0 auto;background:#fff;color:#171717}.codex-layout-block{position:absolute;box-sizing:border-box;min-width:0}.codex-layout-block>:first-child{margin-top:0}.codex-free-text{min-height:34px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;font-family:Inter,system-ui,sans-serif}
.codex-layout-block{background:var(--wb-bg,#fff);color:var(--wb-color,#171717);border:var(--wb-border-width,1px) var(--wb-border-style,solid) var(--wb-border,#e5e7eb);border-radius:var(--wb-radius,14px);padding:var(--wb-padding,14px);box-shadow:var(--wb-shadow,none);opacity:var(--wb-opacity,1);text-align:var(--wb-align,left);font-size:var(--wb-font-size,16px);font-weight:var(--wb-font-weight,400);overflow:hidden}
.codex-layout-block>*{max-width:100%;box-sizing:border-box}.codex-layout-block img{max-width:100%}.codex-shape-circle{aspect-ratio:1/1;min-height:0}.codex-shape-oval{border-radius:50% / 35%}.codex-shape-arch{border-radius:50% 50% 8px 8px}
@media(max-width:700px){.codex-layout-block{max-width:100%}}`;
}
function buildScript() {
  return `document.addEventListener('DOMContentLoaded',()=>{document.querySelectorAll('[data-codex-contact]').forEach(form=>form.addEventListener('submit',event=>{event.preventDefault();const message=form.querySelector('.form-message');if(message)message.textContent='Terima kasih! Form demo berhasil divalidasi. Hubungkan backend/email untuk menerima pesan.';form.reset();}));});`;
}
async function createWebsiteZip() {
  if (state.building) return;
  if (!window.JSZip) return showStatus('Library ZIP belum tersedia. Muat ulang halaman dan coba lagi.', true);
  state.building = true;
  const button = $('#wbCreateWeb');
  button.disabled = true;
  button.textContent = 'MEMBUAT WEBSITE…';
  showStatus('Menyiapkan index.html, style.css, script.js, dan folder assets…');
  try {
    if (!state.websitePro && state.blocks.length > 100) throw new Error('Maksimal 100 blok pada versi Free. Aktifkan CREATE WEB PRO untuk mengekspor lebih banyak blok.');
    const { html, css, js, customCss, customJs } = buildMarkup();
    const zip = new window.JSZip();
    zip.file('index.html', html);
    zip.file('style.css', css);
    zip.file('script.js', js);
    zip.file('custom.css', customCss);
    zip.file('custom.js', customJs);
    let totalBytes = new TextEncoder().encode(html + css + js + customCss + customJs).length;
    for (const asset of state.assets) {
      totalBytes += asset.size;
      if (totalBytes > 2.5 * 1024 * 1024) throw new Error('Ukuran website melebihi 2,5 MB. Kurangi jumlah/ukuran aset.');
      zip.file(`assets/${asset.name}`, asset.file);
    }
    if (state.assets.length + 6 > 120) throw new Error('Jumlah file melebihi 120 file. Hapus beberapa aset.');
    const readme = `# ${$('#wbProjectName').value.trim() || 'My Website'}\n\nWebsite ini dibuat dengan CODEX Academy Visual Web Studio.\n\n## File\n- index.html: halaman utama\n- style.css: gaya dan responsive layout bawaan\n- custom.css: CSS kustom dari editor\n- script.js: interaksi bawaan website\n- custom.js: JavaScript kustom dari editor\n- assets/: gambar dan file pendukung\n\n## Deploy\nUpload ZIP ini melalui menu DEPLOYMENT CODEX atau ekstrak folder ini ke hosting statis. Pastikan index.html berada di root project.\n`;
    totalBytes += new TextEncoder().encode(readme).length;
    if (totalBytes > 2.5 * 1024 * 1024) throw new Error('Ukuran total project termasuk README melebihi 2,5 MB. Kurangi aset atau kode.');
    zip.file('README.md', readme);
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }, metadata => {
      const percent = Math.round(metadata.percent);
      $('#wbBuildStatus').textContent = `Mengemas ZIP website… ${percent}%`;
    });
    if (blob.size > 12 * 1024 * 1024) throw new Error('ZIP terkompresi lebih dari 12 MB dan tidak bisa dipilih lewat DEPLOYMENT.');
    const project = slugFile($('#wbProjectName').value.trim() || 'my-codex-website').replace(/\.[^.]+$/, '');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project || 'my-codex-website'}.zip`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    showStatus(`Berhasil! ${project}.zip dibuat (${(blob.size / 1024).toFixed(1)} KB). Upload ZIP ini melalui menu DEPLOYMENT.`, false);
  } catch (error) {
    showStatus(`Gagal membuat website: ${error.message || 'Kesalahan tidak diketahui.'}`, true);
  } finally {
    state.building = false;
    button.disabled = false;
    button.textContent = '✦ CREATE WEB';
  }
}

function handleBlockAction(action, blockId) {
  const index = state.blocks.findIndex(item => item.id === (blockId || state.selected));
  if (index < 0) return;
  const item = state.blocks[index];
  if (action === 'up' && index > 0) { state.blocks.splice(index, 1); state.blocks.splice(index - 1, 0, item); }
  else if (action === 'down' && index < state.blocks.length - 1) { state.blocks.splice(index, 1); state.blocks.splice(index + 1, 0, item); }
  else if (action === 'duplicate') {
    if (!state.websitePro && state.blocks.length >= 100) return showStatus('Batas 100 blok versi Free tercapai. Aktifkan CREATE WEB PRO untuk menggandakan blok tanpa batas.', true);
    const copy = { ...item, id: `wb-${state.nextId++}`, x: Math.min(90, (Number(item.x) || 0) + 3), y: Math.min(12000, (Number(item.y) || 0) + 28) };
    state.blocks.splice(index + 1, 0, copy);
    state.selected = copy.id;
  } else if (action === 'delete') {
    state.blocks.splice(index, 1);
    state.selected = state.blocks[Math.min(index, state.blocks.length - 1)]?.id || null;
  } else return;
  saveHistory();
  renderAll();
}

function moveBlock(fromId, toIndex) {
  const fromIndex = state.blocks.findIndex(block => block.id === fromId);
  if (fromIndex < 0) return;
  const [item] = state.blocks.splice(fromIndex, 1);
  if (fromIndex < toIndex) toIndex -= 1;
  state.blocks.splice(Math.max(0, Math.min(toIndex, state.blocks.length)), 0, item);
  state.selected = item.id;
  saveHistory();
  renderAll();
}

async function websiteProApi(payload) {
  const user = auth.currentUser;
  if (!user) throw new Error('Login ke CODEX terlebih dahulu untuk mengaktifkan CREATE WEBSITE PRO.');
  const idToken = await user.getIdToken();
  const response = await fetch('/api/deployment', {
    method: 'POST', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(payload)
  });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); }
  catch { throw new Error(`Server mengirim respons tidak valid (HTTP ${response.status}).`); }
  if (!response.ok) throw new Error(data.error || `Verifikasi gagal (HTTP ${response.status}).`);
  return data;
}

function updateWebsiteProUi() {
  const button = $('#wbProOpen');
  const label = $('#wbProStatus');
  if (button) button.innerHTML = state.websitePro ? '✦ CREATE WEB PRO <span>ACTIVE</span>' : '✦ CREATE WEB PRO';
  if (label) label.textContent = state.websitePro
    ? 'PRO aktif • jumlah blok tidak dibatasi oleh editor'
    : 'Free: maksimum 100 blok • aktifkan PRO untuk membuka batas blok';
  const count = $('#wbBlockCount');
  if (count) count.textContent = state.websitePro ? `${state.blocks.length} blok • PRO UNLIMITED` : `${state.blocks.length} / 100 blok`;
}

function formatWebsiteProLock(lockedUntilMs) {
  if (!lockedUntilMs) return '';
  const date = new Date(lockedUntilMs);
  return `Akses terkunci sampai ${date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}. Waktu dihitung server.`;
}

async function refreshWebsiteProStatus() {
  const data = await websiteProApi({ action: 'website_pro_status' });
  state.websitePro = data.enabled === true;
  updateWebsiteProUi();
  const message = $('#wbProMessage');
  if (message && !state.websitePro && data.lockedUntilMs > Date.now()) {
    message.textContent = formatWebsiteProLock(data.lockedUntilMs);
  } else if (message && state.websitePro) {
    message.textContent = 'CREATE WEBSITE PRO aktif di akun ini.';
  }
  return data;
}

function openWebsiteProModal() {
  const modal = $('#wbProModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  const message = $('#wbProMessage');
  if (message) message.textContent = state.websitePro ? 'CREATE WEBSITE PRO sudah aktif.' : 'Masukkan key yang kamu simpan di Vercel Environment Variables.';
  refreshWebsiteProStatus().catch(error => {
    if (message) message.textContent = error.message;
  });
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
    if (submit.disabled) return;
    submit.disabled = true;
    submit.textContent = 'MEMERIKSA KEY…';
    if (message) message.textContent = 'Memverifikasi key melalui server CODEX…';
    try {
      const data = await websiteProApi({ action: 'website_pro_verify', key: keyInput.value });
      state.websitePro = data.enabled === true;
      keyInput.value = '';
      updateWebsiteProUi();
      if (message) message.textContent = data.message || 'CREATE WEBSITE PRO aktif.';
      showStatus('CREATE WEBSITE PRO aktif. Jumlah blok editor tidak lagi dibatasi.', false);
    } catch (error) {
      if (message) message.textContent = error.message;
      if (/dua percobaan|dikunci|sisa percobaan/i.test(error.message)) keyInput.value = '';
      try { await refreshWebsiteProStatus(); } catch {}
    } finally {
      submit.disabled = false;
      submit.textContent = 'AKTIFKAN CREATE WEB PRO';
    }
  });

  // The Firebase auth observer restores the server-verified entitlement after refresh.
  try {
    authApi.onAuthStateChanged(auth, user => {
      if (!user) {
        state.websitePro = false;
        updateWebsiteProUi();
        return;
      }
      refreshWebsiteProStatus().catch(() => updateWebsiteProUi());
    });
  } catch {
    updateWebsiteProUi();
  }
}

function init() {
  if (!$('#view-website-builder')) return;
  saveHistory();
  renderAll();
  bindWebsitePro();
  $$('.wb-block-item').forEach(button => {
    button.addEventListener('click', () => addBlock(button.dataset.wbType));
    button.addEventListener('dragstart', event => {
      state.dragging = { type: button.dataset.wbType };
      event.dataTransfer.setData('text/plain', `new:${button.dataset.wbType}`);
      event.dataTransfer.effectAllowed = 'copy';
    });
  });
  $$('[data-wb-tab]').forEach(button => button.addEventListener('click', () => {
    $$('[data-wb-tab]').forEach(tab => tab.classList.toggle('active', tab === button));
    $('#wbBlocksPanel').classList.toggle('hidden', button.dataset.wbTab !== 'blocks');
    $('#wbAssetsPanel').classList.toggle('hidden', button.dataset.wbTab !== 'assets');
  }));
  $$('[data-wb-preview]').forEach(button => button.addEventListener('click', () => {
    state.preview = button.dataset.wbPreview;
    $$('[data-wb-preview]').forEach(tab => tab.classList.toggle('active', tab === button));
    renderCanvas();
  }));
  $('#wbCanvas').addEventListener('click', event => {
    const action = event.target.closest('[data-wb-action]');
    const blockElement = event.target.closest('[data-wb-block]');
    if (action) {
      event.stopPropagation();
      handleBlockAction(action.dataset.wbAction, blockElement?.dataset.wbBlock);
    } else if (blockElement && !event.target.closest('[contenteditable]')) setSelected(blockElement.dataset.wbBlock);
  });
  $('#wbInspectorContent').addEventListener('input', event => {
    const field = event.target.closest('[data-property]');
    const block = state.blocks.find(item => item.id === state.selected);
    if (!field || !block) return;
    const property = field.dataset.property;
    block[property] = ['x','y','w','h','fontSize','radius','borderWidth','padding','opacity','size'].includes(property) ? Number(field.value || 0) : field.value;
    if (property === 'x') block.x = Math.max(0, Math.min(94, block.x));
    if (property === 'y') block.y = Math.max(0, Math.min(12000, block.y));
    if (property === 'w') block.w = Math.max(6, Math.min(100 - (Number(block.x)||0), block.w));
    if (property === 'h') block.h = Math.max(36, Math.min(1200, block.h));
    if (property === 'fontSize') block.fontSize = Math.max(8, Math.min(120, block.fontSize));
    if (property === 'radius') block.radius = Math.max(0, Math.min(120, block.radius));
    if (property === 'borderWidth') block.borderWidth = Math.max(0, Math.min(12, block.borderWidth));
    if (property === 'padding') block.padding = Math.max(0, Math.min(100, block.padding));
    if (property === 'opacity') block.opacity = Math.max(10, Math.min(100, block.opacity));
    if (property === 'size') block.size = Math.max(8, Math.min(240, block.size));
    const colorCode = field.parentElement.querySelector('code');
    if (colorCode) colorCode.textContent = field.value;
    renderCanvas();
    if (field.type === 'color') saveHistoryDebounced();
  });
  $('#wbInspectorContent').addEventListener('change', () => { saveHistory(); renderCanvas(); });
  $('#wbInspectorContent').addEventListener('change', event => {
    const upload = event.target.closest('[data-wb-upload-block]');
    if (!upload || !upload.files?.length) return;
    addFiles(upload.files, state.selected, upload.dataset.wbUploadBlock);
    upload.value = '';
  });
  $('#wbInspectorContent').addEventListener('click', event => {
    const action = event.target.closest('[data-wb-action]');
    if (action) handleBlockAction(action.dataset.wbAction);
  });
  let historyTimer;
  function saveHistoryDebounced() { clearTimeout(historyTimer); historyTimer = setTimeout(saveHistory, 250); }
  const canvas = $('#wbCanvas');
  canvas.addEventListener('input', event => {
    const editor = event.target.closest('[data-wb-inline-field][data-wb-inline-id]');
    if (!editor) return;
    const block = state.blocks.find(item => item.id === editor.dataset.wbInlineId);
    if (block) { block[editor.dataset.wbInlineField] = editor.innerText.replace(/\r/g, ''); saveHistoryDebounced(); }
  });
  canvas.addEventListener('focusin', event => {
    const editor = event.target.closest('[data-wb-inline-field][data-wb-inline-id]');
    if (!editor) return;
    state.selected = editor.dataset.wbInlineId;
    canvas.querySelectorAll('[data-wb-block]').forEach(node => node.classList.toggle('selected', node.dataset.wbBlock === state.selected));
    renderInspector();
  });
  canvas.addEventListener('pointerdown', event => {
    const element = event.target.closest('[data-wb-block]');
    if (!element || event.target.closest('[data-wb-action],[contenteditable]')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const block = state.blocks.find(item => item.id === element.dataset.wbBlock);
    if (!block) return;
    state.selected = block.id;
    canvas.querySelectorAll('[data-wb-block]').forEach(node => node.classList.toggle('selected', node === element));
    renderInspector();
    const resizing = Boolean(event.target.closest('[data-wb-resize]'));
    state.pointerDrag = {
      id: block.id, element, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      baseX: Number(block.x) || 0, baseY: Number(block.y) || 0,
      baseW: Number(block.w) || 42, baseH: Number(block.h) || 100,
      resizing, moved: false
    };
    element.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', event => {
    const drag = state.pointerDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const block = state.blocks.find(item => item.id === drag.id);
    if (!block) return;
    const rect = canvas.getBoundingClientRect();
    const dxPercent = ((event.clientX - drag.startX) / Math.max(1, rect.width)) * 100;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dxPercent) + Math.abs(dy) > 1) drag.moved = true;
    if (drag.resizing) {
      block.w = Math.max(6, Math.min(100 - drag.baseX, drag.baseW + dxPercent));
      block.h = Math.max(36, Math.min(1200, drag.baseH + dy));
      drag.element.style.width = `${block.w}%`;
      drag.element.style.minHeight = `${block.h}px`;
    } else {
      block.x = Math.max(0, Math.min(100 - (Number(block.w)||42), drag.baseX + dxPercent));
      block.y = Math.max(0, Math.min(12000, drag.baseY + dy));
      drag.element.style.left = `${block.x}%`;
      drag.element.style.top = `${block.y}px`;
    }
    event.preventDefault();
  });
  const finishCanvasPointer = event => {
    const drag = state.pointerDrag;
    if (!drag || (event.pointerId !== undefined && drag.pointerId !== event.pointerId)) return;
    state.pointerDrag = null;
    if (drag.moved) {
      saveHistory();
      renderAll();
    }
  };
  canvas.addEventListener('pointerup', finishCanvasPointer);
  canvas.addEventListener('pointercancel', finishCanvasPointer);
  $('#wbCanvas').addEventListener('dragover', event => {
    if (state.dragging || event.dataTransfer?.types?.includes('Files')) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = state.dragging?.id ? 'move' : 'copy';
    }
  });
  $('#wbCanvas').addEventListener('drop', event => {
    event.preventDefault();
    const droppedFiles = [...(event.dataTransfer?.files || [])];
    if (droppedFiles.length) {
      const targetElement = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-wb-block]');
      const targetBlock = state.blocks.find(block => block.id === (targetElement?.dataset.wbBlock || state.selected));
      const kind = targetBlock && ['image','hero','card'].includes(targetBlock.type) ? 'image' : targetBlock?.type === 'file' ? 'file' : 'auto';
      addFiles(droppedFiles, targetBlock?.id || null, kind);
      state.dragging = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const position = {
      x: Math.max(0, Math.min(94, ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100)),
      y: Math.max(0, Math.min(12000, event.clientY - rect.top)),
    };
    const transfer = event.dataTransfer.getData('text/plain');
    if (transfer.startsWith('new:')) addBlock(transfer.slice(4), state.blocks.length, position);
    state.dragging = null;
  });
  $('#wbAssetInput').addEventListener('change', event => { addFiles(event.target.files); event.target.value = ''; });
  const drop = $('#wbAssetDrop');
  drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('drag-over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
  drop.addEventListener('drop', event => { event.preventDefault(); drop.classList.remove('drag-over'); addFiles(event.dataTransfer.files); });
  $('#wbAssetList').addEventListener('click', event => {
    const button = event.target.closest('[data-remove-asset]');
    if (!button) return;
    const name = button.dataset.removeAsset;
    const removed = state.assets.find(asset => asset.name === name);
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
    state.assets = state.assets.filter(asset => asset.name !== name);
    for (const block of state.blocks) {
      if (block.image === name) block.image = '';
      if (block.asset === name) block.asset = '';
    }
    renderAll();
    showStatus(`Aset ${name} dihapus.`);
  });
  $('#wbCreateWeb').addEventListener('click', createWebsiteZip);
  $('#wbUndo').addEventListener('click', () => restoreHistory(state.historyIndex - 1));
  $('#wbRedo').addEventListener('click', () => restoreHistory(state.historyIndex + 1));
  $('#wbClearCanvas').addEventListener('click', () => {
    if (!state.blocks.length) return;
    state.blocks = [];
    state.selected = null;
    saveHistory();
    renderAll();
    showStatus('Canvas sudah dikosongkan.');
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
