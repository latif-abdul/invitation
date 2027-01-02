# Undangan Ayu & Arga

Situs statis tanpa build. Gunakan Python 3.9+ untuk generator dan server lokal.

## Coba di komputer

Jalankan dari folder proyek.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Buka [contoh sesi 1](http://127.0.0.1:8000/?id=thOcgQE6JwQ_Sb6ifkMURxfh5), [sesi 2](http://127.0.0.1:8000/?id=t5wFaUyhb9zUI7fm9dPOBiti2) atau [scanner](http://127.0.0.1:8000/scanner.html). Contoh berlaku sampai generator dijalankan ulang. Alamat tanpa id sengaja ditolak. Gunakan HTTP lokal atau HTTPS karena modul dan fetch perlu server. CDN membutuhkan internet.

## Personalisasi dan tautan

1. Ganti nama, nama orang tua dan teks di index.html, serta nama di judul kalender dan daftar events di app.js. Tanggal memakai YYYY-MM-DD dan jam WIB. Tanggal sampul otomatis mengikuti sesi.
2. Edit config.js untuk kedua halaman. Pertahankan format `BASE_URL: "https://username.github.io/undangan/",` karena generator membaca baris itu. Untuk repositori username.github.io gunakan alamat tanpa /undangan/. Gunakan nomor WhatsApp internasional tanpa +. Ganti rekening contoh atau kosongkan account untuk menyembunyikan amplop.
3. Letakkan musik AAC dalam wadah M4A yang Anda berhak gunakan di assets/music.m4a. Berkas ini belum disertakan. Musik diputar berulang setelah tombol buka ditekan. Jika tidak tersedia, situs tetap berfungsi.
4. Jika baru clone, jalankan `cp guests_example.csv guests_raw.csv`. Isi CSV UTF-8 dengan id_tamu unik, nama, pax bilangan positif, sesi 1 atau 2. Gunakan tanda kutip untuk nama dengan koma.
5. Jalankan `python3 scripts/generate_guests.py`. Simpan output_links.csv secara privat. Bagikan kolom link satu per satu lewat WhatsApp. Setiap proses membuat token acak baru 144 bit untuk **semua** tamu. Setelah membagikan tautan jangan jalankan ulang kecuali ingin mengganti semua token. Gunakan data JSON atau Sheets dari proses yang sama.

## Pilih mode sebelum publikasi

**Statis** memakai GAS_API_URL kosong dan data/guests.json. RSVP membuka pesan WhatsApp untuk dikirim tamu. Check-in hanya tersimpan di localStorage browser tersebut. Gunakan satu perangkat dan jangan hapus data browser selama acara.

**Privasi** Siapa pun dapat mengunduh JSON publik, termasuk semua nama dan token. Konten statis juga dapat dibaca dari kode sumber. Pemeriksaan halaman hanya membatasi tampilan normal. Tautan atau QR yang diteruskan dapat digunakan orang lain. Untuk data pribadi gunakan GAS sejak awal dan jangan pernah commit JSON asli, CSV asli atau tautan pribadi. Gunakan repositori publik hanya untuk berkas yang aman dipublikasikan.

## Google Sheets dan Apps Script

1. Impor output_links.csv ke spreadsheet privat dengan pemisah koma. Matikan konversi rumus otomatis. Namai tab Guests. Urutan kolom A–I harus `nama,token,link,pax,sesi,kehadiran,jumlah,ucapan,checkin`. Tambahkan empat judul terakhir secara manual. Jangan impor ulang di atas catatan kehadiran.
2. Buka Extensions → Apps Script, salin backend/Code.gs. Di Project Settings → Script Properties tambahkan SHEET_ID dari bagian antara /d/ dan /edit pada URL spreadsheet dan STAFF_KEY berupa kode acak panjang khusus panitia. Jangan taruh kode di frontend.
3. Deploy → New deployment → Web app. Jalankan sebagai pemilik, akses Anyone, lalu beri izin dan salin URL /exec ke GAS_API_URL di config.js. Setelah mengubah skrip, perbarui deployment ke versi baru.
4. Keluarkan data/guests.json dari publikasi dan tambahkan path tersebut ke .gitignore sebelum commit pertama. Jika data pernah dipublikasikan, ganti token. Mode GAS tidak beralih ke JSON saat API gagal.
5. Uji dengan satu tamu contoh. GET dengan id mengembalikan satu profil. POST RSVP memperbarui F–H. POST checkin memerlukan kode panitia dan mencatat waktu di I dengan penguncian. Coba pindai ulang dari HP lain. Untuk menghapus check-in percobaan kosongkan sel I tamu itu.

## GitHub Pages

Buat repositori sesuai BASE_URL. Unggah index.html, scanner.html, config.js, api.js, app.js, scanner.js, style.css dan assets/ ke akar cabang main. Tambahkan data/guests.json hanya untuk mode statis. Jangan unggah seluruh folder lewat antarmuka web karena .gitignore tidak melindungi unggahan manual. Di Settings → Pages pilih Deploy from a branch → main → / (root) → Save. Setelah aktif, uji URL lengkap dari CSV.

Buka scanner.html di alamat situs dengan HTTPS. Izinkan kamera atau masukkan token, cocokkan identitas dan sesi, lalu tekan Catat Kehadiran. Satu tiket berlaku untuk satu rombongan. Mode lokal tidak menyinkronkan perangkat. Di GAS, pemindaian kedua ditolak saat konfirmasi.

## Rekap RSVP dan buku ucapan

Pasang versi terbaru backend/Code.gs dan perbarui deployment Apps Script. Isi GAS_API_URL dan nomor whatsapp di config.js. Tanpa URL, hanya WhatsApp yang tersedia. Dengan GAS, Lanjut ke WhatsApp menyimpan RSVP dahulu. Jika berhasil, WhatsApp terbuka dengan draf yang harus dikirim sendiri oleh tamu. RSVP tetap tercatat meski draf dibatalkan.

Panel menampilkan nama dari kolom A dan ucapan tidak kosong dari H kepada semua pemegang token valid. Konfirmasi ulang mengganti data sebelumnya, termasuk menghapus ucapan bila dikosongkan. Tekan Perbarui untuk mengambil ucapan baru. Pastikan ucapan lama boleh ditampilkan sebelum mengaktifkan fitur ini.

## Meja penerima tamu — scanner versi baru

Unggah scanner.html, scanner.css dan scanner.js bersama config.js. Perbarui deployment Code.gs sebelum dipakai. Pertahankan kolom A–I dan token lama. Kosongkan J–N atau gunakan judul kode, keterangan, pax_hadir, kategori, request_id. Saat login pertama GAS mengisi header kosong. Isi J dan K manual untuk tamu lama. Tanpa kode, nomor M-001 dst mengikuti posisi baris, jadi tetapkan kode tetap sebelum mengurutkan. Untuk daftar baru gunakan guests_example.csv dengan kolom kode dan keterangan opsional. Generator sudah menghasilkan kolom A–N. Jangan generate ulang daftar yang sudah dibagikan.

- Login dengan STAFF_KEY melalui HTTPS sebelum acara. Daftar hanya dimuat setelah autentikasi. Statistik Sheets diperbarui setiap 15 detik saat tab aktif atau lewat Perbarui data. L menghitung orang yang masuk, termasuk WALK-IN di M. I menyimpan waktu perangkat saat pencatatan. Pastikan jam perangkat benar. Tanda + ? berarti ada check-in lama tanpa jumlah riil. Isi L dari catatan panitia. Untuk membatalkan check-in percobaan resmi bersihkan I dan L–N, pertahankan J–K.
- Saat jaringan putus, biarkan tab tetap terbuka. Daftar terakhir ada di memori dan transaksi tertunda di localStorage. Gunakan satu meja saat offline karena duplikat antarperangkat baru terdeteksi setelah sinkronisasi. Periksa status Sheets sebelum menutup. Bila dimuat ulang, login kembali saat online dengan browser dan URL yang sama. Jangan membersihkan data sebelum antrean selesai. Walk-in baru harus dikonfirmasi keluarga. Pengiriman ulang transaksi yang sama tidak menggandakan baris.
- Mode lokal terpisah memakai GAS_API_URL kosong dan data/guests.json di server lokal. Tidak ada sinkronisasi lintas perangkat. Jangan unggah JSON berisi data pribadi ke GitHub. Jika sudah dilacak Git, .gitignore saja tidak cukup. Hapus dari pelacakan dan ganti token yang pernah terbuka.
