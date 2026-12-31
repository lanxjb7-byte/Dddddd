# CODEX ACADEMY V6.0 — COSMIC DASHBOARD ENGINE

Website belajar coding dengan Firebase Authentication, Firestore progress sync, HTML/CSS/JS playground, AI Teacher, AI Code Review, dan AI-generated quiz.

## 1. Deploy ke Vercel
1. Upload isi ZIP ini ke repository GitHub, lalu hubungkan repository ke Vercel.
2. Framework Preset: Other. Root Directory: `.`. Build Command: kosong. Output Directory: `public`.
3. Tambahkan Environment Variables pada Project Settings → Environment Variables:
   - `OPENROUTER_API_KEY` = API key OpenRouter (server-side, jangan taruh di frontend).
   - `OPENROUTER_MODEL` = model OpenRouter yang tersedia (opsional, default `openrouter/free`).
   - `SITE_URL` = `https://codexacademy.my.id`.
   - `ALLOWED_ORIGIN` = `https://codexacademy.my.id` (harus sama persis dengan domain produksi).
   - `FIREBASE_SERVICE_ACCOUNT` = service account JSON Firebase Admin SDK satu baris; dipakai server untuk memverifikasi sesi dan rate limit. Rahasiakan.
   - `GITHUB_TOKEN` = token GitHub dengan izin yang diperlukan untuk dispatch workflow dan membaca releases.
4. Pilih environment Production (tambahkan Preview bila diperlukan), simpan, lalu redeploy.
5. Endpoint Vercel tersedia di `/api/ai`, `/api/builder`, `/api/deployment`, dan `/api/website-command`. Netlify memakai path `/api/*` yang diarahkan ke Functions lewat `netlify.toml`.
6. Jangan pernah menaruh token/API key di `public/`, HTML, JavaScript frontend, atau chat. Jangan kirim token rahasia ke siapa pun.

## 2. Firebase Authentication
Di Firebase Console project `codex-academy-com`:
1. Buka Authentication → Get started.
2. Sign-in method → aktifkan Email/Password.
3. Aktifkan Google jika ingin tombol Google bekerja.
4. Authentication → Settings → Authorized domains, tambahkan domain Netlify dan domain custom kamu.

## 3. Firestore
1. Buka Firestore Database → Create database.
2. Pilih lokasi database yang sesuai.
3. Buka tab Rules dan pasang isi file `firestore.rules`.
4. Publish rules.

Data progres privat disimpan di `users/{uid}` dan hanya pemilik akun yang dapat membacanya. Leaderboard memakai koleksi terpisah `publicLeaderboard/{uid}` yang hanya menerima nama tampilan (maksimal 40 karakter), XP, level, dan timestamp; email serta field tambahan ditolak oleh Security Rules. Koleksi ini dapat dibaca publik, tetapi setiap akun hanya dapat mengubah dokumennya sendiri. Koleksi rate-limit, riwayat deployment, dan kepemilikan build hanya diakses backend Firebase Admin.

## 4. Firebase config
Konfigurasi Web SDK sudah dipasang di `firebase.js`. Firebase web config bukan password. Keamanan data wajib ditegakkan melalui Authentication, Firestore Security Rules, dan App Check bila sudah siap.

## 5. Catatan
- Progres tanpa login disimpan di localStorage perangkat.
- Setelah login, progres disinkronkan ke Firestore.
- Firebase Analytics aktif jika browser mendukungnya.
- OpenRouter dipanggil melalui endpoint server agar API key tidak terlihat di browser. Fitur AI memerlukan sesi Firebase yang valid dan dibatasi per akun.
- AI: batas 20 permintaan per menit per jenis action dan 120 permintaan per hari per akun.
- APK Builder: batas 5 build per jam dan 20 build per hari per akun; polling status dan download juga dibatasi.
- Deployment: batas 10 deployment per hari, atau 100 per hari setelah aktivasi PRO. Riwayat hanya bisa dibaca pemilik akun.
- CORS bukan pengganti autentikasi atau rate limit.
- Playground memakai iframe sandbox. Jangan menambahkan izin `allow-same-origin` untuk kode pengguna.
- Sertifikat hasil ujian adalah sertifikat lokal yang dapat dicetak, bukan sertifikasi resmi.


## Tampilan V3 dan MODE MONITOR
- Dashboard diperbarui mengikuti referensi visual: sidebar desktop, banner gradasi ungu, feature cards, panel statistik, quick actions, dan recent projects.
- Tombol MODE MONITOR di header mengubah halaman menjadi kanvas desktop 1280px dan mengecilkannya agar pas di layar ponsel.
- Pilihan mode disimpan di localStorage dan otomatis menyesuaikan skala ketika ukuran layar berubah.


## V4 FAST RESPONSE + UNIVERSAL PLAYGROUND
- AI Teacher, AI Review, dan generator ujian menampilkan timer berpikir dalam detik.
- Permintaan AI memakai timeout 45 detik; prompt dipadatkan dan batas token dikurangi untuk membantu respons lebih cepat.
- Latensi nyata tetap bergantung pada model, provider, dan koneksi; timer hanya mengukur waktu respons.
- Playground punya dropdown bahasa vertikal, editor bahasa, HTML/CSS/JavaScript preview, JSON validator/formatter, XML syntax check, dan Markdown preview.
- Python, Java, C/C++, C#, Go, Rust, PHP, Ruby, Kotlin, Swift, Dart, R, Lua, SQL, Shell, YAML, dan TOML tersedia untuk menulis; eksekusi perlu runtime/compiler yang belum dipasang.
- Fokus tombol memakai aksen ungu, bukan kotak biru default.

## Sertifikat PNG & tanda tangan tangan langsung
- Menu **Sertifikat** menampilkan ringkasan XP, materi selesai, nilai ujian terbaik, dan level.
- Pengguna mengisi nama sertifikat lalu wajib menggambar tanda tangan di kanvas menggunakan jari atau stylus (Pointer Events, mendukung layar sentuh).
- Sertifikat dibuat sebagai PNG landscape resolusi 2400 × 1697 dengan bingkai emas, latar navy, watermark, ringkasan pencapaian, nomor penerbitan, tanda tangan peserta, dan tanda tangan dekoratif CODEX ACADEMY.
- Teks disiplin mengikuti progres yang benar-benar tersimpan (jumlah materi, XP, level, dan nilai ujian terbaik). Sistem tidak mengarang streak/hari belajar karena data historis tersebut belum direkam.
- Tanda tangan goresan merupakan tanda tangan visual peserta, bukan verifikasi identitas atau tanda tangan digital tersertifikasi. Untuk penerbitan resmi anti-pemalsuan, tambahkan verifikasi server, ID sertifikat publik, dan halaman verifikasi QR.

## CODEX V5.3 — DEPLOYMENT CENTER

Menu **AI Agent** pada versi lama sudah diganti menjadi **DEPLOYMENT**. Alurnya: tekan tombol DEPLOYMENT, pilih Vercel atau Netlify, tentukan nama project, lalu pilih **UPLOAD ZIP** atau **FOLDER FILES**. Riwayat disimpan per akun Firebase. Tahan nama project sekitar 2 detik atau tekan tombol `⋯` untuk membuka Redeploy, Environment Secrets & Keys, dan Rename Project.

### Environment Variables untuk Deployment

Atur pada server hosting CODEX (Vercel Project Settings → Environment Variables atau Netlify Site configuration → Environment variables):

- `FIREBASE_SERVICE_ACCOUNT` — JSON service account Firebase Admin SDK dalam satu baris. Simpan hanya di server. Dipakai AI, APK Builder, dan Deployment.
- `VERCEL_TOKEN` — access token Vercel yang memiliki akses ke project/team tujuan.
- `VERCEL_TEAM_ID` — opsional; team ID bila project dikelola dalam Vercel Team.
- `NETLIFY_TOKEN` — personal access token Netlify.
- `NETLIFY_ACCOUNT_ID` — Netlify account/team ID yang dipakai saat menambah environment variable khusus site.
- `DEPLOYMENT_PRO_KEYS` — key PRO untuk DEPLOYMENT sesuai handler yang digunakan. Jangan simpan di HTML, JavaScript publik, atau repository.
- `CREATE_WEBSITE_PRO_KEYS` — key CREATE WEBSITE PRO; dapat berisi beberapa key dipisahkan koma atau baris baru. Tambahkan melalui Vercel Project → Settings → Environment Variables. Jangan masukkan key ke source code atau commit Git.
- `ALLOWED_ORIGIN` — origin produksi yang diizinkan, misalnya `https://codexacademy.my.id`.
- `ALLOWED_ORIGINS` — opsional, daftar origin tambahan dipisahkan koma untuk domain preview/alias yang memang dipercaya.

Endpoint `/api/deployment` memverifikasi Firebase ID token melalui Firebase Admin SDK, memeriksa origin yang diizinkan, menerapkan rate limit permintaan, dan menyimpan kuota/riwayat berdasarkan UID. Kuota reguler adalah 10 deployment per hari; akun yang berhasil mengaktifkan PRO mendapat 100 deployment per hari. Hari kuota mengikuti zona waktu Asia/Makassar. Dua key PRO yang salah mengunci percobaan aktivasi selama 12 jam; status lock disimpan di Firestore dan tidak dapat diubah oleh jam perangkat atau refresh browser.

### Batas upload dan arti progress

- Deployment langsung ini menayangkan **file statis yang sudah dibangun**, bukan menjalankan build Node/framework di server. Untuk Vite/React/Next static export, unggah hasil build; folder `dist`, `build`, `out`, atau `public` yang berisi `index.html` akan dipilih otomatis bila root ZIP/folder tidak memiliki `index.html`.
- Maksimum source yang dikirim: **2,5 MB total**, **120 file**, ZIP terkompresi **12 MB**, dan request JSON maksimal sekitar **4 MB**. Batas ini sengaja dijaga di bawah batas default body Vercel Functions 4,5 MB; Netlify Functions buffered request/response default 6 MB (sekitar 4,5 MB untuk payload biner yang di-Base64). Untuk project lebih besar, arsitektur perlu dipindahkan ke object storage/direct upload.
- File `.env`, `.env.*` (kecuali `.env.example`), `.git`, `.vercel`, `.netlify`, `node_modules`, dan beberapa nama private-key umum dilewati. Jangan unggah file rahasia.
- Progress 1–100% menunjukkan byte request yang benar-benar terkirim ke endpoint CODEX. Setelah 100%, status build dipantau dari API provider; tidak dibuat-buat menjadi persentase build.
- Redeploy meminta source ZIP/folder dipilih ulang. Riwayat menyimpan metadata, bukan arsip source project.
- URL project Vercel/Netlify mengikuti aturan ketersediaan nama dari provider. Nama yang sudah dipakai orang lain harus diganti.
- Environment secret dikirim server-side ke API provider. Setelah secret ditambahkan, jalankan Redeploy agar deployment baru menggunakan nilai tersebut.

### Keamanan

Token provider dan PRO key hanya dibaca server-side. Set `ALLOWED_ORIGIN` wajib sebelum endpoint digunakan; CORS bukan pengganti Firebase Authentication. File path divalidasi di browser dan server untuk menolak path traversal, duplikat, dan file rahasia yang dikenali. Endpoint mengembalikan error yang sudah disederhanakan dan tidak mengirim token kembali ke browser. Login dan pendaftaran tetap diproses Firebase Authentication; aktifkan proteksi email-enumeration, App Check, dan MFA bila tersedia. CODEX tidak memasang lockout 24 jam yang dipicu hanya oleh email target karena hal itu dapat dipakai orang lain untuk mengunci akun korban. Endpoint server menggunakan verifikasi ID token, batas permintaan per UID, dan error login generik. Tidak ada sistem yang dapat dijamin 100% aman; batasi akses token provider sesuai kebutuhan dan aktifkan MFA pada akun hosting/Firebase bila tersedia.

## Vercel API compatibility patch
- `api/ai.js` adapts the existing AI handler to Vercel Node Functions.
- `api/builder.js` adapts the existing authenticated APK builder handler to Vercel Node Functions.
- AI Teacher, AI Review, AI Exam, and diagnostic requests use authenticated `/api/ai`.
- Deployment uses authenticated `/api/deployment` for Vercel and Netlify.
- Create APK, status, and download requests use authenticated `/api/builder`; the existing Cloudinary → GitHub Actions → GitHub Releases flow is retained.
- `vercel.json` configures function duration up to 60 seconds, subject to the Vercel plan limits.
- The frontend reports HTTP status and a short response preview when an API returns non-JSON, making future debugging clearer.
- The global cyberpunk layer adds subtle scanlines, grid texture, neon cyan/purple accents, glitch heading animation, and responsive mobile styling. It respects reduced-motion preferences.


## UI themes and Deployment
- The interface now supports Liquid Glass, Cyberpunk Glitch, and Minimal Dark themes.
- Open **◐ Tema** in the top bar to choose the theme, accent color, and glass transparency. Preferences are stored in the browser.
- Sign-in, Create Your App, certificate, and deploy panels use centered dialogs with eased entrance/exit motion.
- Deployment quotas are enforced per Firebase account in Firestore: 10/day by default or 100/day after DEPLOYMENT PRO activation.
- AI response time is optimized for short turnaround, but a strict 2–5 second guarantee cannot be enforced by the frontend because provider/model latency and generated project size vary.

## Permanent Deployment URLs (V5.3 update)

The Deployment backend now creates/uses a persistent provider project and stores its production URL in the account history:

- Vercel: `https://<project-name>.vercel.app`
- Netlify: `https://<project-name>.netlify.app`

Vercel deployments are created with a persistent Vercel `projectId` and the requested project domain is attached to that project. Netlify uses the site's project slug as its `netlify.app` address. Status polling keeps the permanent project URL and does not replace it with a generated per-deployment URL. Renaming a project also updates the displayed permanent URL.

Provider subdomains are globally unique. If the requested name/domain is already in use or reserved, Deployment reports a conflict and the project name must be changed; it will not silently show a random deployment URL instead.


### CODEX V5.3.2 hotfix
- Fixed Vercel deployment request schema: the Vercel Deployments API expects `project` (project identifier), not the unsupported `projectId` body property. Internal history still stores `projectId` for project management.


## CODEX V5.5.0 — CREATE WEBSITE VISUAL STUDIO

Menu Workspace kini menyediakan **CREATE WEBSITE** di bawah APK Builder. Visual Studio mencakup:
- Komponen drag-and-drop/tap: Navigation, Section, 2 Columns, Spacer, Divider, Hero, Heading, Paragraph, Quote, List, Image, Gradient Graphic, Stats, Card, Video Embed, Button, Link, Contact Form, File Download, Footer, serta Custom HTML/CSS/JavaScript.
- Canvas desktop/mobile, pengaturan properti konten, tautan, warna, anchor ID, duplikasi, hapus, susun ulang, Undo, dan Redo.
- Upload aset untuk gambar dan file pendukung.
- Ekspor ZIP dengan `index.html`, `style.css`, `custom.css`, `script.js`, `custom.js`, `README.md`, dan folder `assets/` pada root arsip agar bisa dipilih di menu DEPLOYMENT.

**Batas kompatibilitas DEPLOYMENT saat ini:** maksimal 120 file dan 2,5 MB total source. Builder membatasi 100 blok dan 114 aset agar ada ruang untuk file inti dan README. Form kontak hasil ekspor adalah demo front-end; hubungkan ke backend/layanan formulir agar pesan benar-benar terkirim. Custom JavaScript berjalan pada website hasil ekspor, bukan di editor. Hanya tambahkan kode yang kamu percaya.


## Security hardening in V5.5.0
- Provider API requests in the deployment function use a 20-second abort timeout.
- Deployment request JSON must be an object; oversized PRO keys are rejected.
- Vercel and Netlify response headers include MIME sniffing, framing, referrer, permissions, and basic HSTS protections.
- These measures are defense-in-depth, not a guarantee against DDoS, account takeover, or every attack. Keep provider tokens server-side and enable hosting-level traffic protection and Firebase App Check where configured.


## CREATE WEBSITE PRO — V5.7.0

- Tombol CREATE WEB PRO tersedia di kiri atas halaman CREATE WEBSITE.
- Verifikasi menggunakan Firebase ID token dan server-side secret `CREATE_WEBSITE_PRO_KEYS`.
- Entitlement disimpan pada dokumen deployment user di Firestore Admin-side (`websiteProEnabled`); key asli tidak disimpan.
- Dua key salah mengunci verifikasi selama 12 jam. Timestamp lock disimpan di Firestore dan diperiksa ulang oleh server, sehingga refresh atau manipulasi jam browser tidak menghapus lock.
- PRO menghapus batas 100 blok dan batas duplikasi blok pada editor.
- Batas file dan ukuran yang dibutuhkan endpoint DEPLOYMENT tetap berlaku: maksimum 114 aset, 120 file total, dan 2,5 MB source. Ini menjaga ZIP tetap kompatibel dengan serverless upload saat ini; belum berarti ukuran/file deployment tidak terbatas.

### Menyiapkan CREATE_WEBSITE_PRO_KEYS di Vercel

1. Buka Vercel Dashboard → project CODEX → Settings → Environment Variables.
2. Buat variable bernama `CREATE_WEBSITE_PRO_KEYS` (atau `CREATE_WEBSITE_PRO_KEY` untuk satu key).
3. Masukkan nilai key rahasia tanpa tanda kutip; beberapa key dapat dipisahkan dengan koma atau baris baru. Key 31 karakter tetap diterima (batas input backend 256 karakter).
4. Pilih environment Production (tambahkan Preview/Development hanya bila memang dibutuhkan).
5. Save, lalu lakukan redeploy CODEX agar Function membaca secret terbaru.

Jangan pernah menaruh nilai key di `public/`, HTML, JavaScript client, atau repository Git. Jika key pernah terekspos, ganti nilainya di Vercel dan redeploy.


## CREATE WEBSITE V5.7.0
- Canvas is a plain white free-position surface. Blocks can be dragged with mouse or touch, and resized from the corner handle.
- Added Text Block with direct inline editing, text size, alignment, and color controls.
- Export ZIP preserves each block position.
- PRO key verification trims accidental whitespace and supports either CREATE_WEBSITE_PRO_KEYS or CREATE_WEBSITE_PRO_KEY in server environment variables. Never place the key in frontend source or Git.


## CREATE WEBSITE V5.8.0 — Universal Block Editor
- Semua jenis blok memiliki properti desain: bentuk (kotak, rounded, pill, lingkaran, oval, diamond, arch), warna latar/teks/border, ketebalan dan gaya border, radius, bayangan, padding, opacity, tipografi, posisi, dan ukuran.
- Judul dan isi blok dapat diedit langsung pada canvas; properti yang sama juga tersedia pada panel Properties. Blok kode HTML/CSS/JavaScript tetap diedit melalui editor kode.
- Image, Hero, dan Card dapat memilih gambar dari Assets, mengunggah gambar langsung dari perangkat, atau menggunakan URL gambar. Image menyediakan pilihan object-fit Cover/Contain.
- File Download dapat memilih atau mengunggah file langsung ke blok dan menaruh file tersebut di folder assets/ saat ekspor.
- Semua pengaturan tampilan dan posisi dibawa ke HTML/CSS hasil ekspor.
- Batas DEPLOYMENT tetap maksimum 114 aset, 120 file total, dan 2,5 MB source pada backend saat ini.


## CODEX V5.9.0 — CREATE WEBSITE PERINTAH

CREATE WEBSITE kini menggunakan mode **Perintah**. Pengguna menuliskan tujuan dan kebutuhan website; backend meminta AI membuat project statis lengkap dalam bentuk file, memvalidasi daftar file, lalu browser mengemasnya menjadi ZIP. Panel drag-and-drop visual tidak digunakan pada mode ini.

### Kuota dan PRO
- Akun Free: maksimal **5 perintah berhasil per hari**, reset pukul 00.00 WITA.
- CREATE WEBSITE PRO: menggunakan entitlement `websiteProEnabled` dan sistem aktivasi key yang sudah ada pada endpoint `/api/deployment`; secret key tidak berubah. Akun PRO tidak memiliki batas kuota harian, tetapi tetap memiliki pembatasan anti-spam per menit di server.
- Pemakaian disimpan oleh Firebase Admin SDK pada koleksi server-only `websiteCommandUsage`; klien tidak dapat mengubah kuota secara langsung.
- Request AI yang gagal atau menghasilkan file tidak valid akan melakukan rollback reservasi kuota.

### Environment Variables
Pastikan Vercel mempunyai: `FIREBASE_SERVICE_ACCOUNT`, `ALLOWED_ORIGIN` (mis. `https://codexacademy.my.id`), `OPENROUTER_API_KEY`, dan `SITE_URL`. `OPENROUTER_WEBSITE_MODEL` opsional; bila kosong, backend menggunakan `OPENROUTER_AGENT_MODEL`, lalu `OPENROUTER_MODEL`, lalu `openrouter/free`.

Key CREATE WEBSITE PRO tetap memakai secret yang sebelumnya dipakai oleh endpoint deployment: `CREATE_WEBSITE_PRO_KEYS` atau fallback `CREATE_WEBSITE_PRO_KEY`. Jangan menaruh nilai secret pada file frontend atau GitHub. Setelah mengubah environment variable di Vercel, lakukan Redeploy.

### Endpoint baru
- Vercel: `/api/website-command` (adapter `api/website-command.js`).
- Netlify: `/.netlify/functions/website-command` melalui redirect `/api/website-command`.
- `POST { action: \"status\" }` mengembalikan status PRO dan kuota harian akun.
- `POST { action: \"generate\", prompt, projectName }` menghasilkan project files. Login Firebase wajib.

### Batas hasil dan kompatibilitas
- Maksimal 30 file hasil AI dan 2,5 MB source untuk kompatibilitas DEPLOYMENT saat ini.
- `index.html` wajib di root, disertai CSS dan JavaScript lokal.
- Generator meminta AI membuat semua kontrol yang relevan memiliki event handler dan menghindari tombol dekoratif. Namun, kode hasil AI tetap perlu ditinjau dan dicoba di browser sebelum dipakai secara publik.
- Integrasi yang memerlukan backend/database/email/payment/API privat perlu kredensial dan layanan terpisah; generator tidak akan mengklaim integrasi itu sudah aktif tanpa konfigurasi.
- Tidak ada pengujian langsung OpenRouter, Firebase produksi, atau deployment pada saat paket dibuat.


## 6. CREATE WEBSITE — Live Preview (V5.9.1)
- Tulis perintah pada CREATE WEBSITE; setelah AI menghasilkan project, CODEX menampilkan hasilnya di panel Preview Live.
- Preview berjalan dalam iframe sandbox tanpa izin same-origin. Uji navigasi dan interaksi sebelum mengunduh ZIP.
- Tombol DOWNLOAD WEBSITE ZIP berada tepat di bawah Preview Live dan aktif setelah project berhasil divalidasi serta dikemas. Download tidak dimulai otomatis.
- Preview adalah lingkungan uji browser; layanan backend, database, email, pembayaran, dan API privat tetap memerlukan konfigurasi serta pengujian deployment tersendiri.


## CODEX V6.0 — COSMIC DASHBOARD ENGINE

- Dashboard cosmic selector: Milky Way, Black Hole, Sun, Earth, Andromeda, Sombrero, and Orion Nebula.
- Procedural Three.js point-cloud scenes, pointer parallax, ambient star field, and scene-specific color atmospheres.
- Animation uses the display-native `requestAnimationFrame` cadence with an on-screen FPS monitor; up to 120 FPS is possible only when the display, browser, and GPU support it.
- Adaptive renderer pixel ratio reduces GPU load on slower devices; the scene pauses off-screen and respects `prefers-reduced-motion`.
- The cosmic models are real-time procedural visualizations, not scientific simulations or literal photographic reproductions.


## Cosmic Explorer — V6.0 Realism Update

The dashboard Cosmic Explorer includes seven interactive procedural astronomy scenes: Milky Way, Black Hole, Sun, Earth, Andromeda, Sombrero Galaxy, and Orion Nebula. Drag across the visualization area to rotate the selected scene, use the zoom slider to move the camera, toggle auto-rotation, or reset the view. Scene detail and renderer pixel ratio are adjusted for smaller screens and slower devices. Animation uses `requestAnimationFrame` and follows the display/browser refresh rate; 120 FPS is only attainable on compatible displays and hardware.

The scenes are stylized procedural particle simulations, not scientific volumetric reconstructions or exact astronomical photographs.

## CODEX V6.0 — COSMIC OPTICS UPDATE
- Black Hole diperbarui dengan event-horizon shadow gelap, photon ring, gravitational-lensing arcs, piringan akresi berlapis warna, filamen plasma, dan jet bipolar.
- Semua model kosmik dapat diputar dengan drag atau swipe; putaran memiliki inertia ringan agar terasa lebih natural.
- Zoom mendukung slider, scroll mouse, dan pinch dua jari di layar sentuh.
- Tombol Auto Rotate dan Reset View tetap tersedia. Kualitas render menyesuaikan performa perangkat dan FPS aktual mengikuti refresh rate layar.
- 120 FPS adalah batas target; frame rate aktual tergantung refresh rate display, browser, GPU, dan beban perangkat.


## CODEX ACADEMY V6.1 — COSMIC ULTRA MAX

This revision upgrades the dashboard's seven interactive Three.js point-cloud scenes: Milky Way, Black Hole, Sun, Earth, Andromeda, Sombrero Galaxy, and Orion Nebula. It adds a denser black-hole shadow and photon ring, sunspot clusters, richer Earth atmosphere/cloud layers, a stronger edge-on Sombrero dust lane, and a compact bright Trapezium cluster in Orion.

The orbit controls now apply a coherent rotation offset across all layers of the selected object. Drag/swipe inertia is time-based so motion is less dependent on a 60/90/120 Hz display. Pinch/scroll zoom, auto-rotate, and reset controls remain available. The FPS display reports observed browser frame rate; 120 FPS is only possible when the display, browser, GPU, and workload support it. The visualizations are procedural educational approximations, not literal scientific renderings.


## CODEX Cosmic Engine V8.4 — NASA-reference visual pass

- Black Hole scene rebuilt as an edge-on accretion disk with dark event-horizon shadow, thin photon rings, and upper/lower gravitational-lensing arcs.
- Milky Way and Andromeda gain 3D spiral filaments and dust-lane structure.
- Visual morphology references: NASA Goddard black-hole accretion-disk visualization; NASA Milky Way overview; NASA Hubble Sombrero and Orion Nebula imagery.
- The scene is an educational artistic rendering, not a relativistic ray-tracing simulation or a reproduction of NASA imagery.


## V8.5 — 11-Layer Cosmic Shader Pipeline

The cosmic surface shader now layers the 11 requested effects:

1. **Procedural Noise** — animated FBM detail on the surface.
2. **Bump Mapping** — finite-difference procedural height gradients perturb the surface normal.
3. **Roughness Map** — procedural roughness controls specular width and intensity.
4. **Ambient Occlusion** — procedural cavity/density darkening.
5. **Directional Shadow** — solar terminator and directional receiving-light response.
6. **Subsurface Scattering** — back-scattered warm/cool light approximation.
7. **Planar Reflection** — reflection-vector environment band/highlight approximation.
8. **Fresnel Rim** — view-angle-dependent rim lighting.
9. **Distance Fog** — depth-buffer-based deep-space atmospheric fade.
10. **Emissive Bloom** — shader-local emissive highlight glow.
11. **ACES Tone Mapping** — ACES filmic renderer tone mapping.

**Rendering accuracy note:** these effects are real-time shader approximations designed for the bundled lightweight Three.js engine. The current custom engine bundle does not expose a post-processing composer, shadow-map light stack, or reflection render-target pipeline. Therefore the AO, shadowing, SSS, planar reflection and bloom are shader-based approximations, not full physically based offline rendering or true blurred screen-space bloom.


## V8.7 — Cosmic Studio Performance & Realistic Solar Lighting
- Cosmic Studio dipindahkan dari dashboard ke item navigasi Workspace tepat di bawah CREATE WEBSITE.
- Canvas Three.js dan shader cosmic diinisialisasi secara lazy hanya setelah Cosmic Studio dibuka; dashboard awal tidak membuat WebGL renderer atau menjalankan render loop cosmic.
- Panel pemilih mode dan grafis dibuat lebih ringkas agar area visual cosmic dan starfield lebih luas.
- Material shader memakai arah cahaya matahari tetap dalam ruang pandang, dengan terminator siang/malam, night-side tint yang lebih gelap, AO, Fresnel rim, dan clear-coat specular untuk kesan permukaan lebih basah.
- Saat objek diputar, normal permukaan ikut berubah terhadap arah cahaya sehingga sisi yang membelakangi sumber cahaya menjadi lebih gelap mengikuti bentuk mesh.
- Ini adalah pencahayaan real-time berbasis shader, bukan shadow-map/cast-shadow fisik atau path tracing; kualitas dan frame rate tetap bergantung GPU, browser, dan layar.


## V8.7 Cosmic Studio
- Removed the Codex welcome/title overlay and removed the TEXT toggle from Cosmic Studio.
- Added a layered diagonal plasma beam and brighter photon ring to the Black Hole mode.
- Added a distant shooting-star streak approximately every six seconds while Cosmic Studio is visible.
- Expanded the mobile cosmic canvas while keeping the control dock.


## V8.8 — TRAPPIST-1 System Shape Fix

- Renamed the final Cosmic mode to **TRAPPIST-1 System**.
- Replaced the flattened 0.58 vertical orbit compression with a compact, near-circular 3D orbital layout.
- Added a shared orbital-plane tilt and center-based system rotation for drag/auto-rotate.
- Tightened camera framing and wallpaper export framing for the planetary system.
- Planet sizes and orbital spacing remain illustrative and are not to scale.


## V8.9 — Orion Nebula Round Cloud Update
- Rebuilt Orion Nebula as an irregular rounded gas-and-dust cloud rather than smooth overlapping planet-like blobs.
- Added turbulent multi-layer pink/magenta and blue gas, dark dust lanes/pillars, luminous filaments, embedded Trapezium-like star cluster, and embedded stars.
- Increased Orion Nebula framing on mobile and desktop.
- Based on NASA/ESA Hubble Orion Nebula visual characteristics; this is a procedural artistic visualization, not a scientific volumetric reconstruction.


## APK Build Permalinks (V8.10)

- Each accepted APK build receives a unique 15-digit public ID.
- Public status URL: `https://codexacademy.my.id/build/<15-digit-id>`.
- Build records are persisted in Firestore collection `apkBuilds` using the `FIREBASE_SERVICE_ACCOUNT` server environment variable.
- The public status page refreshes automatically and shows queued/running/success/failed states, GitHub Actions step conclusions, and available failure logs.
- Successful builds expose the APK download from the GitHub Release. The release is retained independently from short-lived Actions logs.
- The Create APK modal displays a copy-link icon beside its close button once GitHub Actions dispatch succeeds.

Required server environment variables: `FIREBASE_SERVICE_ACCOUNT`, `FIREBASE_API_KEY`, `GITHUB_TOKEN`, and `ALLOWED_ORIGIN`. Never expose these values in frontend files.


## V8.10.1 — APK Modal Interaction Fix
- Restored the `data-close="create-app"` attribute on the APK modal close button.
- Restored the `wbProClose` element ID expected by the website-builder close handler, and removed its incorrect APK-modal close binding.
- Ensured the Copy Build Link control remains hidden until a public build URL is available.
- Prevents the APK modal backdrop from continuing to intercept clicks after the user closes the modal.
