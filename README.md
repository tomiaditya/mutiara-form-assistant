# Mutiara Form Assistant v0.9.9 — Employee Directory & Guide

## Fitur tambahan
- Direktori pegawai aktif yang sudah bergabung menggunakan aplikasi.
- Foto profil diambil dari foto akun Google; jika tidak tersedia, aplikasi menampilkan avatar inisial.
- Panduan Pegawai di sidebar, dengan langkah Apps Script, deployment Web App, koneksi Spreadsheet, Google Form, dan Submit manual.
- Fitur jurnal manual, sidebar, persetujuan admin, konfigurasi per pegawai, dan anti-duplikasi tetap dipertahankan.

## Catatan direktori
Direktori memakai koleksi Firestore `employeeDirectory` yang hanya menyimpan `uid`, `displayName`, `photoURL`, `status`, dan `joinedAt`. Pegawai aktif membuat/memperbarui profil direktori miliknya saat login. Pegawai lain yang aktif dapat membaca direktori. Email dan konfigurasi Spreadsheet/Form tidak ditampilkan di direktori.

## Pembaruan
1. Ganti file aplikasi dengan isi paket v0.9.9.
2. Publish `firestore.rules` terbaru di Firebase Console.
3. Pastikan akun pegawai berstatus `active`.
4. Pegawai aktif login kembali agar profilnya muncul di direktori.
5. Deploy ulang Firebase Hosting jika menggunakan hosting.

## Panduan Apps Script
Panduan lengkap tersedia pada menu **Panduan Pegawai** di sidebar aplikasi. Setiap pegawai membuat deployment Apps Script sendiri menggunakan template `Code.gs` yang sama dari paket. URL `/exec` masing-masing dimasukkan ke menu Spreadsheet.

## Catatan foto profil
Foto profil menggunakan `photoURL` dari Google Authentication. Tidak ada foto yang diunggah ke Firebase Storage.


## Privasi direktori pegawai (v0.9.10)
- Menu “Pegawai Bergabung” hanya ditampilkan kepada admin.
- Firestore Rules membatasi pembacaan koleksi `employeeDirectory` hanya untuk admin aktif.
- Pegawai tetap dapat memperbarui dokumen profil direktori miliknya sendiri, tetapi tidak dapat membaca direktori pegawai lain.
- Setelah mengganti rules, klik Publish di Firebase Console.
