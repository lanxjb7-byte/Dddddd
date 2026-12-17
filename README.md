# CODEX ACADEMY V2

Website belajar coding dengan Firebase Authentication, Firestore progress sync, HTML/CSS/JS playground, AI Teacher, AI Code Review, dan AI-generated quiz.

## 1. Deploy ke Netlify
1. Upload isi folder project ini ke repository GitHub.
2. Hubungkan repository ke Netlify.
3. Build command kosong; publish directory `.`.
4. Tambahkan Environment Variables:
   - `OPENROUTER_API_KEY` = API key OpenRouter kamu (jangan taruh di frontend).
   - `OPENROUTER_MODEL` = model OpenRouter yang tersedia di akunmu (opsional, default `openrouter/free`).
   - `SITE_URL` = URL website Netlify kamu (opsional).
   - `ALLOWED_ORIGIN` = domain website kamu (opsional; misalnya `https://namasitus.netlify.app`).
5. Deploy.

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

## CODEX AI Agent — Deploy, Redeploy, dan Rename

Pada panel **AI Agent → Publish**, pilih platform (Netlify/Vercel) dan perintah:

- **Publish baru**: membuat site/project baru dan mengunggah file hasil AI Agent.
- **Redeploy project**: mengunggah versi website terbaru ke project yang sudah ada. Untuk Netlify masukkan Site ID; untuk Vercel masukkan Project ID.
- **Rename project/site**: mengubah nama site Netlify atau project Vercel. Masukkan ID project yang sudah ada dan nama baru.

### Cara membuat access token

**Netlify**
1. Login ke https://app.netlify.com/ .
2. Buka avatar/profile → **User settings**.
3. Pilih **Applications** → **Personal access tokens**.
4. Buat token baru, beri nama misalnya `CODEX AI Agent`, lalu salin token saat ditampilkan.
5. Untuk Site ID: buka site di Netlify → **Project configuration** → **General**; cari bagian Site details / Site ID (atau lihat informasi site di dashboard).

**Vercel**
1. Login ke https://vercel.com/ .
2. Buka https://vercel.com/account/settings/tokens .
3. Buat token baru, beri nama `CODEX AI Agent`, pilih masa berlaku dan scope/team yang sesuai, lalu salin token.
4. Untuk Project ID: buka project Vercel → **Settings** → **General** → **Project ID**.

### Keamanan

- Token dimasukkan hanya saat melakukan aksi dan kolom token dikosongkan setelah request.
- Jangan menaruh token di source code, prompt AI, GitHub, screenshot, atau membagikannya kepada siapa pun.
- Gunakan token dengan akses minimum yang diperlukan dan hapus/revoke token jika tidak lagi digunakan.
- Redeploy mengunggah ulang file project saat ini; pastikan AI Agent sudah menghasilkan versi terbaru sebelum menekan Redeploy.
- Rename hanya mengganti nama site/project pada platform; URL/domain dapat berubah sesuai aturan platform dan domain kustom perlu diperiksa kembali.
