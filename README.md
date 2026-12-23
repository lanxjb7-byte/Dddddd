# CODEX ACADEMY V2 — Vercel + Cyberpunk Glitch

Website belajar coding dengan Firebase Authentication, Firestore progress sync, HTML/CSS/JS playground, AI Teacher, AI Code Review, dan AI-generated quiz.

## 1. Deploy ke Vercel
1. Upload isi ZIP ini ke repository GitHub, lalu hubungkan repository ke Vercel.
2. Framework Preset: Other. Root Directory: `.`. Build Command: kosong. Output Directory: `public`.
3. Tambahkan Environment Variables pada Project Settings → Environment Variables:
   - `OPENROUTER_API_KEY` = API key OpenRouter (server-side, jangan taruh di frontend).
   - `OPENROUTER_MODEL` = model OpenRouter yang tersedia (opsional, default `openrouter/free`).
   - `SITE_URL` = `https://codex-academy-lixx.vercel.app`.
   - `ALLOWED_ORIGIN` = `https://codex-academy-lixx.vercel.app` (harus sama persis dengan domain produksi).
   - `FIREBASE_API_KEY` = Firebase Web API Key untuk verifikasi sesi pada builder.
   - `GITHUB_TOKEN` = token GitHub dengan izin yang diperlukan untuk dispatch workflow dan membaca releases.
4. Pilih environment Production (tambahkan Preview bila diperlukan), simpan, lalu redeploy.
5. Endpoint Vercel tersedia di `/api/ai` dan `/api/builder`. File Netlify lama tetap disimpan sebagai kompatibilitas sumber, tetapi frontend Vercel memakai endpoint `/api/*`.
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

Data progres privat disimpan di `users/{uid}` dan hanya pemilik akun yang dapat membacanya. Leaderboard memakai koleksi terpisah `publicLeaderboard/{uid}` yang hanya menyimpan nama tampilan, XP, dan level; koleksi ini dapat dibaca publik, tetapi setiap akun hanya dapat mengubah dokumennya sendiri.

## 4. Firebase config
Konfigurasi Web SDK sudah dipasang di `firebase.js`. Firebase web config bukan password. Keamanan data wajib ditegakkan melalui Authentication, Firestore Security Rules, dan App Check bila sudah siap.

## 5. Catatan
- Progres tanpa login disimpan di localStorage perangkat.
- Setelah login, progres disinkronkan ke Firestore.
- Firebase Analytics aktif jika browser mendukungnya.
- OpenRouter dipanggil melalui Netlify Function agar API key tidak terlihat di browser.
- Untuk website publik, tambahkan rate limiting/kuota pada fungsi AI agar endpoint tidak disalahgunakan. CORS bukan pengganti autentikasi atau rate limit.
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

Menu AI Agent diganti dengan halaman **DEPLOYMENT**. Pilih Vercel atau Netlify, unggah ZIP atau folder website, pantau progres upload, dan lihat riwayat deployment akun. Tekan lama item riwayat sekitar 2 detik (atau klik kanan pada desktop) untuk membuka Redeploy, Environment Secret & Keys, dan Rename Project.

### Environment Variables wajib untuk Deployment

Atur pada Vercel Project Settings → Environment Variables atau Netlify Site configuration → Environment variables:

- `FIREBASE_SERVICE_ACCOUNT` — JSON service account Firebase Admin SDK dalam satu baris. Buat dari Firebase Console → Project settings → Service accounts → Generate new private key. Simpan hanya di server.
- `VERCEL_TOKEN` — token akses Vercel untuk akun/project pemilik deployment.
- `NETLIFY_TOKEN` — personal access token Netlify.
- `NETLIFY_ACCOUNT_ID` — account ID Netlify untuk API environment variables.
- `DEPLOYMENT_PRO_KEYS` — daftar key Pro dipisahkan koma. Jangan masukkan ke file frontend.
- `ALLOWED_ORIGIN` — domain website produksi yang diizinkan.

Paket server menggunakan `firebase-admin` untuk memverifikasi Firebase ID token, menyimpan kuota dan riwayat per UID di Firestore, mengunci verifikasi Pro setelah dua key salah selama 12 jam, serta menyimpan status Pro. Kuota normal 10 deployment/hari dan Pro 100 deployment/hari (reset mengikuti tanggal Jakarta). Setelah mengatur Environment Variables, lakukan redeploy website.

### Catatan batas dan keamanan

- Token Vercel/Netlify dan key Pro hanya dibaca oleh fungsi server. Jangan taruh token di HTML, JavaScript publik, atau repository.
- Deployment memerlukan pengguna login. Riwayat disimpan per akun Firebase.
- Endpoint serverless ini membatasi project upload hingga 3 MB untuk menjaga request tetap di bawah batas payload fungsi Vercel/Netlify. Batas ini dapat ditingkatkan dengan arsitektur upload langsung ke object storage.
- Persentase 1–94% mengikuti byte yang terkirim ke server; 100% berarti provider menerima deployment, bukan jaminan build provider telah selesai.
- Redeploy meminta ZIP/folder dipilih ulang; riwayat hanya menyimpan metadata project dan URL, bukan salinan source project.
- Secret Vercel/Netlify disimpan melalui API provider. Netlify memerlukan `NETLIFY_ACCOUNT_ID`.
- DEPLOYMENT PRO berlaku setelah key cocok dan tersimpan pada akun Firebase. Dua percobaan salah mengaktifkan jeda verifikasi 12 jam.

## Vercel API compatibility patch
- `api/ai.js` adapts the existing AI handler to Vercel Node Functions.
- `api/builder.js` adapts the existing authenticated APK builder handler to Vercel Node Functions.
- AI Teacher, AI Review, AI Exam, and diagnostic requests use `/api/ai`. Deployment uses the authenticated `/api/deployment` endpoint.
- Create APK and APK download requests use `/api/builder`; the existing Cloudinary → GitHub Actions → GitHub Releases flow is retained.
- `vercel.json` configures function duration up to 60 seconds, subject to the Vercel plan limits.
- The frontend reports HTTP status and a short response preview when an API returns non-JSON, making future debugging clearer.
- The global cyberpunk layer adds subtle scanlines, grid texture, neon cyan/purple accents, glitch heading animation, and responsive mobile styling. It respects reduced-motion preferences.


## UI themes and Deployment
- The interface now supports Liquid Glass, Cyberpunk Glitch, and Minimal Dark themes.
- Open **◐ Tema** in the top bar to choose the theme, accent color, and glass transparency. Preferences are stored in the browser.
- Sign-in, Create Your App, certificate, and deploy panels use centered dialogs with eased entrance/exit motion.
- Deployment quotas are enforced per Firebase account in Firestore: 10/day by default or 100/day after DEPLOYMENT PRO activation.
- AI response time is optimized for short turnaround, but a strict 2–5 second guarantee cannot be enforced by the frontend because provider/model latency and generated project size vary.
