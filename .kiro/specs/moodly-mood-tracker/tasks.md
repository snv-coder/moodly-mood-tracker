# Implementation Plan: Moodly – Mood Tracker

## Overview

Checklist implementasi Moodly – Mood Tracker sesuai requirements dan design yang telah disetujui. Setiap tugas berisi pekerjaan coding, integrasi, atau pengujian konkret dengan penelusuran requirement, dan tugas bertanda `- [ ]*` bersifat opsional.

## Tasks

### 1. Persiapan Project

- [x] 1.1 Buat struktur folder project sesuai brief: `index.html`, `css/style.css`, `js/app.js`, `js/mood.js`, `js/calendar.js`, `js/statistics.js`, `assets/images/`, `README.md` (file kosong sementara untuk yang belum diisi). _Requirements: 9.2_
- [x] 1.2 Buat kerangka `index.html`: meta viewport, Google Fonts (Poppins atau Nunito), CDN Chart.js, navigasi tab, lima section tampilan (Dashboard, Check-in, Journal, Calendar, Statistics), form check-in, input pencarian jurnal, elemen kalender, container grafik statistik, area kutipan motivasi, modal konfirmasi hapus, dan pemanggilan keempat modul JS. _Requirements: 9.1, 9.2, 1.1_

## 2. Lapisan Data (js/mood.js)
- [x] 2.1 Definisikan konstanta `MOODS` berisi lima kategori mood (happy, good, neutral, sad, angry) dengan label, emoji, skor 1–5, polaritas (positif/netral/negatif), dan warna chart; sertakan util `formatDate(date)` yang menghasilkan string `YYYY-MM-DD` berbasis waktu lokal. _Requirements: 2.1_
- [x] 2.2 Implementasikan `getEntries()` dan `getEntryByDate(dateStr)` yang membaca LocalStorage kunci `moodly.entries` dengan `JSON.parse` terbungkus try/catch yang mengembalikan array kosong saat data korup. _Requirements: 7.1, 7.2_
- [x] 2.3 Implementasikan `upsertEntry(entry)` yang menolak mood kosong/tidak dikenal tanpa menulis data, menyimpan maksimal satu entry per tanggal dengan menimpa field entry lama pada tanggal sama; implementasikan `deleteEntry(dateStr)` dan `emitDataChanged()` yang memicu event DOM `moodly:data-changed` setelah setiap mutasi. _Requirements: 2.2, 2.3, 2.4, 2.5, 7.3_

## 3. Check-in dan Mood Journal (js/mood.js)

- [x] 3.1 Implementasikan `initCheckInView()`: picker lima emoji mood dengan status terpilih, input alasan/cerita, input aktivitas, input tanggal (default hari ini), tombol simpan dengan validasi inline saat mood belum dipilih, dan panggilan `upsertEntry`. _Requirements: 2.1, 2.2, 2.3_
- [x] 3.2 Implementasikan `loadEntryForEdit(entry)`: mengisi form check-in dengan data entry terpilih dan mengarahkan pengguna ke tampilan check-in untuk diperbarui. _Requirements: 3.2_
- [x] 3.3 Implementasikan `renderJournalList(filterText)`: menampilkan seluruh Mood Entry dengan emoji, tanggal, isi jurnal, dan aktivitas, serta tombol edit dan hapus per kartu, dengan pesan kosong bila belum ada entry. _Requirements: 3.1_
- [x] 3.4 Implementasikan alur hapus dengan modal konfirmasi kustom: klik hapus membuka modal, konfirmasi memanggil `deleteEntry`, batal menutup modal tanpa mengubah data. _Requirements: 3.3, 3.4_
- [x] 3.5 Pasang listener input pencarian jurnal yang memfilter entry berdasarkan kecocokan kata kunci pada teks jurnal, aktivitas, atau label mood. _Requirements: 3.5_

## 4. Mood Calendar (js/calendar.js)

- [x] 4.1 Implementasikan `renderCalendar(year, month)`: grid tanggal satu bulan penuh, penanda tanggal hari ini, dan emoji Mood Entry pada setiap sel tanggal yang memiliki catatan. _Requirements: 4.1, 4.2_
- [x] 4.2 Implementasikan `initCalendarView()` dengan tombol navigasi bulan sebelumnya/berikutnya yang memanggil ulang `renderCalendar` untuk bulan yang dipilih. _Requirements: 4.3_
- [x] 4.3 Implementasikan `openDayDetail(dateStr)`: klik tanggal menampilkan detail Mood Entry (emoji, mood, jurnal, aktivitas), dan klik tanggal tanpa entry menampilkan pesan bahwa belum ada catatan mood. _Requirements: 4.4, 4.5_

## 5. Mood Statistics (js/statistics.js)

- [x] 5.1 Implementasikan fungsi murni `computeWeeklySeries(entries, todayStr)`, `computeDistribution(entries)`, dan `computePolarityPercentages(entries)` dengan hasil total per kategori serta persentase positif/netral/negatif. _Requirements: 5.3_
- [x] 5.2 Implementasikan line chart Chart.js tujuh hari terakhir berisi skor mood per tanggal, dengan label tanggal pada sumbu horizontal dan skor 1–5 pada sumbu vertikal. _Requirements: 5.1_
- [x] 5.3 Implementasikan doughnut chart distribusi kategori mood dengan warna dari `MOODS`, beserta panel ringkasan teks total per kategori dan persentase positif/netral/negatif. _Requirements: 5.2, 5.3_
- [x] 5.4 Hubungkan seluruh grafik dan ringkasan ke `getEntries()` dari LocalStorage (tanpa data statis), daftarkan listener `moodly:data-changed` untuk render ulang otomatis, dan tampilkan empty-state saat belum ada entry (checkpoint integrasi Chart.js + data nyata). _Requirements: 5.4, 5.5, 5.6_

## 6. Dashboard dan Daily Motivation (js/app.js)

- [x] 6.1 Implementasikan `initApp()` dan `switchView(name)` untuk navigasi tab antar tampilan, serta `renderDashboard()` yang menampilkan sapaan, tanggal hari ini, ringkasan mood hari ini, total catatan, mood paling sering muncul, dan grafik mingguan ringkas dari data LocalStorage, lengkap tombol menuju check-in. _Requirements: 1.1_
- [x] 6.2 Implementasikan `getDailyQuote(todayStr, quotes, storedQuote)` yang menampilkan kutipan acak dan menyimpan pilihan pada LocalStorage kunci `moodly.quote`, mengganti kutipan hanya ketika tanggal tersimpan berbeda dengan hari ini; sertakan `renderMotivation()`. _Requirements: 6.1, 6.2_
- [x] 6.3 Daftarkan listener `moodly:data-changed` tingkat aplikasi yang me-render ulang Dashboard, Journal, Calendar, dan Statistics setelah data berubah, lalu pastikan `initApp()` memuat seluruh data tersimpan saat halaman dibuka kembali (checkpoint integrasi seluruh tampilan). _Requirements: 1.1, 5.5, 7.2_

## 7. Styling (css/style.css)

- [x] 7.1 Terapkan design system pastel: variabel warna pink, lavender, cream, dan putih, sudut membulat konsisten, bayangan lembut, ikon konsisten, animasi transisi halus pada tombol, kartu, dan tab, serta font Poppins atau Nunito pada seluruh antarmuka. _Requirements: 8.1, 8.2_
- [x] 7.2 Terapkan media query responsif untuk tablet (maksimum 768px) dan smartphone (maksimum 480px), termasuk grid kalender, kartu jurnal, dan grafik yang menyesuaikan lebar layar. _Requirements: 8.3_
- [x]* 7.3 Tambahkan aset gambar pendukung seperti logo atau favicon Moodly ke dalam `assets/images/` dan rujuk dari `index.html`. _Requirements: 9.2_

## 8. Pengujian

- [x] 8.1 Buat harness ringan `tests/test.html` (tanpa framework) yang menjalankan assertion contoh per contoh untuk fungsi murni: `formatDate`, `upsertEntry` satu entry per tanggal termasuk kasus tanggal duplikat, `computeDistribution` dan `computePolarityPercentages` pada data contoh, filter pencarian jurnal, serta `getDailyQuote` yang stabil untuk tanggal sama dan berubah untuk tanggal berbeda. _Requirements: 2.5, 5.3, 6.2_
- [ ] 8.2 Jalankan checklist manual menyeluruh: tambah, edit, hapus beserta konfirmasi dan batal, pencarian jurnal, navigasi kalender, statistik dari LocalStorage, persistensi setelah reload, refresh otomatis setelah mutasi, verifikasi tampilan pada desktop/tablet/smartphone, dan pastikan tidak ada error JavaScript di konsol browser (checkpoint verifikasi akhir). _Requirements: 8.3, 10.4_

## 9. README dan Publikasi GitHub

- [x] 9.1 Tulis `README.md` profesional berisi nama project, deskripsi aplikasi, tujuan project, daftar fitur, teknologi yang digunakan, struktur folder, cara menjalankan aplikasi, link repository GitHub, dan link demo GitHub Pages. _Requirements: 10.1_
- [~] 9.2 Inisialisasi git pada folder project, lakukan commit bertahap sesuai progres, buat repository GitHub pribadi dengan nama sesuai format penamaan brief Mini Coding Project (konfirmasi format ke pengajar bila brief belum dibagikan, jangan menebak), hubungkan remote, dan push seluruh source code. _Requirements: 10.2_
- [~] 9.3 Aktifkan GitHub Pages pada repository, lalu verifikasi Deployment Link dapat dibuka dan seluruh fitur berfungsi di perangkat lain. _Requirements: 10.3_

## Notes

- Checkpoint integrasi berada pada tugas 5.4 (Chart.js terhubung data nyata), 6.3 (seluruh tampilan menyatu dalam satu aplikasi), dan 8.2 (verifikasi fungsional menyeluruh sebelum publikasi).
- Tugas 7.3 bersifat opsional dan boleh dilewati tanpa mengganggu kriteria lain.
- Sebelum tugas 9.2, konfirmasikan format penamaan repository kepada pengajar apabila brief penamaan belum dibagikan; jangan menebak format nama repository.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "7.1"] },
    { "id": 2, "tasks": ["3.1", "3.2", "4.1", "7.2", "7.3"] },
    { "id": 3, "tasks": ["3.3", "3.4", "3.5", "4.2", "4.3"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3", "6.1"] },
    { "id": 5, "tasks": ["5.4", "6.2", "6.3"] },
    { "id": 6, "tasks": ["8.1", "8.2"] },
    { "id": 7, "tasks": ["9.1", "9.2", "9.3"] }
  ]
}
```
