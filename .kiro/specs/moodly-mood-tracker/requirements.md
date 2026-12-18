# Requirements Document

## Introduction

Moodly â€“ Mood Tracker adalah aplikasi web pencatat suasana hati harian yang modern, aesthetic, interaktif, responsif, dan mudah digunakan. Aplikasi dibangun dari nol sebagai Mini Coding Project menggunakan HTML5, CSS3, JavaScript Vanilla, Chart.js untuk visualisasi grafik, dan LocalStorage sebagai penyimpanan data lokal. Aplikasi akan dipublikasikan melalui repository GitHub pribadi dan di-deploy menggunakan GitHub Pages.

Tujuan utama aplikasi: membantu pengguna mencatat suasana hati setiap hari, menulis jurnal singkat berdasarkan suasana hati, melihat riwayat mood berdasarkan tanggal, memantau perubahan suasana hati melalui grafik, dan mengenali pola suasana hati dari waktu ke waktu.

Dokumen ini menjadi acuan resmi perilaku aplikasi Moodly yang akan diturunkan ke dokumen desain teknis dan daftar tugas implementasi.

## Glossary

- **Moodly**: Aplikasi web Mood Tracker yang dibangun dalam spec ini.
- **User**: Pengguna akhir aplikasi Moodly yang mencatat dan membaca data mood.
- **Mood Entry**: Satu catatan mood yang terdiri dari kategori mood, alasan/cerita, aktivitas, dan tanggal pencatatan.
- **Mood Category**: Salah satu dari lima kategori mood: Happy (ðŸ˜„), Good (ðŸ˜Š), Neutral (ðŸ˜), Sad (ðŸ˜”), Angry (ðŸ˜¡).
- **Dashboard**: Halaman utama berisi sapaan, tanggal hari ini, ringkasan mood, statistik ringkas, grafik mingguan, dan tombol check-in.
- **Mood Check-in**: Proses pencatatan mood harian oleh User.
- **Mood Journal**: Halaman yang menampilkan seluruh Mood Entry dan mendukung pencarian, pengeditan, serta penghapusan.
- **Mood Calendar**: Tampilan kalender bulanan yang menampilkan emoji Mood Entry pada setiap tanggal.
- **Mood Statistics**: Halaman statistik berisi grafik dan ringkasan distribusi mood berbasis Chart.js.
- **Daily Motivation**: Kutipan motivasi yang ditampilkan kepada User.
- **LocalStorage**: Mekanisme penyimpanan data lokal pada browser yang digunakan Moodly untuk menyimpan Mood Entry.
- **Chart.js**: Pustaka JavaScript yang digunakan Moodly untuk merender grafik statistik mood.
- **Deployment Link**: URL GitHub Pages tempat Moodly dapat diakses secara publik.
- **README.md**: Berkas dokumentasi utama project Moodly.
- **Project Repository**: Repository GitHub pribadi milik User tempat kode sumber Moodly dikumpulkan.

## Requirements

### Requirement 1: Dashboard

**User Story:** Sebagai User, saya ingin melihat halaman dashboard yang menyapa saya dan merangkum kondisi mood saya hari ini serta keseluruhan data saya, sehingga saya langsung memahami kondisi mood saya tanpa membuka halaman lain.

#### Acceptance Criteria

1.1 THE Moodly SHALL menampilkan pada Dashboard: sapaan kepada User, tanggal hari ini, ringkasan mood hari ini, total catatan mood, mood yang paling sering muncul, grafik mood mingguan, dan tombol untuk menambahkan mood.


### Requirement 2: Mood Check-in

**User Story:** Sebagai User, saya ingin mencatat suasana hati saya beserta alasan dan aktivitas hari ini, sehingga saya memiliki catatan mood yang bermakna untuk setiap tanggal.

#### Acceptance Criteria

2.1 THE Moodly SHALL menyediakan lima Mood Category yang dapat dipilih oleh User: Happy, Good, Neutral, Sad, dan Angry, masing-masing dengan representasi emoji.

2.2 WHEN User memilih satu Mood Category dan mengisi alasan, aktivitas, serta tanggal pencatatan lalu menyimpan catatan, THEN THE Moodly SHALL menyimpan satu Mood Entry untuk tanggal tersebut.

2.3 IF User mencoba menyimpan catatan tanpa memilih Mood Category, THEN THE Moodly SHALL menolak penyimpanan dan menampilkan pesan validasi tanpa menulis data apa pun ke LocalStorage.

2.4 WHEN User menyimpan catatan pada tanggal yang sudah memiliki Mood Entry, THEN THE Moodly SHALL memperbarui Mood Entry yang sudah ada untuk tanggal tersebut alih-alih membuat Mood Entry baru.

2.5 THE Moodly SHALL membatasi penyimpanan maksimal satu Mood Entry per tanggal.


### Requirement 3: Mood Journal

**User Story:** Sebagai User, saya ingin melihat seluruh catatan mood saya dalam satu halaman jurnal, mencari catatan tertentu, serta mengedit atau menghapus catatan, sehingga saya dapat mengelola riwayat mood saya dengan mudah.

#### Acceptance Criteria

3.1 THE Moodly SHALL menampilkan seluruh Mood Entry pada halaman Mood Journal lengkap dengan emoji, tanggal, dan isi jurnal.

3.2 WHEN User memilih aksi edit pada sebuah Mood Entry, THEN THE Moodly SHALL memuat Mood Entry tersebut ke dalam form Mood Check-in agar dapat diperbarui.

3.3 WHEN User memilih aksi hapus pada sebuah Mood Entry, THEN THE Moodly SHALL meminta konfirmasi penghapusan sebelum menghapus Mood Entry tersebut.

3.4 IF User membatalkan konfirmasi penghapusan, THEN THE Moodly SHALL mempertahankan Mood Entry tersebut tanpa perubahan.

3.5 WHEN User memasukkan kata kunci pencarian pada Mood Journal, THEN THE Moodly SHALL menampilkan hanya Mood Entry yang kontennya cocok dengan kata kunci tersebut.


### Requirement 4: Mood Calendar

**User Story:** Sebagai User, saya ingin melihat kalender bulanan yang memetakan mood saya pada setiap tanggal, sehingga saya dapat melihat pola mood saya secara visual dalam satu bulan.

#### Acceptance Criteria

4.1 THE Moodly SHALL menampilkan kalender bulanan berisi seluruh tanggal dalam satu bulan.

4.2 THE Moodly SHALL menampilkan emoji dari Mood Entry pada setiap tanggal yang memiliki catatan mood.

4.3 WHEN User berpindah ke bulan sebelumnya atau bulan berikutnya, THEN THE Moodly SHALL menampilkan kalender untuk bulan yang dipilih.

4.4 WHEN User mengeklik sebuah tanggal pada kalender, THEN THE Moodly SHALL menampilkan detail Mood Entry untuk tanggal tersebut.

4.5 WHEN User mengeklik tanggal yang tidak memiliki Mood Entry, THEN THE Moodly SHALL menampilkan keterangan bahwa belum ada catatan mood pada tanggal tersebut.


### Requirement 5: Mood Statistics

**User Story:** Sebagai User, saya ingin melihat halaman statistik berisi grafik dan ringkasan mood saya dari data nyata, sehingga saya dapat mengenali pola suasana hati dari waktu ke waktu.

#### Acceptance Criteria

5.1 THE Moodly SHALL menampilkan grafik mood tujuh hari terakhir menggunakan Chart.js.

5.2 THE Moodly SHALL menampilkan diagram distribusi kategori mood menggunakan Chart.js.

5.3 THE Moodly SHALL menampilkan total masing-masing Mood Category serta persentase mood positif, netral, dan negatif berdasarkan seluruh Mood Entry yang tersimpan.

5.4 THE Moodly SHALL mengambil seluruh data grafik dan statistik dari LocalStorage, bukan dari data statis.

5.5 WHEN Mood Entry ditambahkan, diperbarui, atau dihapus, THEN THE Moodly SHALL memperbarui grafik dan ringkasan statistik secara otomatis tanpa dimuat ulang secara manual oleh User.

5.6 IF belum ada Mood Entry yang tersimpan, THEN THE Moodly SHALL menampilkan pesan kondisi kosong yang bermakna pada halaman Mood Statistics.


### Requirement 6: Daily Motivation

**User Story:** Sebagai User, saya ingin melihat kutipan motivasi yang berganti setiap hari, sehingga saya merasa didukung saat menggunakan Moodly.

#### Acceptance Criteria

6.1 THE Moodly SHALL menampilkan satu kutipan Daily Motivation pada antarmuka aplikasi.

6.2 WHEN tanggal kutipan yang tersimpan berbeda dengan tanggal hari ini, THEN THE Moodly SHALL menampilkan kutipan Daily Motivation yang dipilih secara acak dari kumpulan kutipan yang tersedia.


### Requirement 7: Penyimpanan Data dengan LocalStorage

**User Story:** Sebagai User, saya ingin catatan mood saya tersimpan secara lokal di browser, sehingga data saya tidak hilang ketika browser ditutup dan tetap tersedia saat halaman dibuka kembali.

#### Acceptance Criteria

7.1 THE Moodly SHALL menyimpan seluruh Mood Entry pada LocalStorage browser.

7.2 WHEN halaman Moodly dibuka kembali pada browser yang sama, THEN THE Moodly SHALL memuat seluruh Mood Entry yang tersimpan pada LocalStorage.

7.3 WHEN Mood Entry diedit atau dihapus oleh User, THEN THE Moodly SHALL memperbarui LocalStorage agar data tersimpan tetap konsisten dengan data yang ditampilkan.


### Requirement 8: Desain UI/UX dan Responsivitas

**User Story:** Sebagai User, saya ingin tampilan Moodly yang minimalis, aesthetic, dan nyaman digunakan di perangkat mana pun, sehingga pengalaman mencatat mood terasa menyenangkan.

#### Acceptance Criteria

8.1 THE Moodly SHALL menggunakan palet warna pastel pink, lavender, cream, dan putih dengan sudut membulat, bayangan lembut, emoji sebagai representasi mood, ikon yang konsisten, dan animasi transisi yang halus.

8.2 THE Moodly SHALL menggunakan font modern Poppins atau Nunito pada seluruh antarmuka.

8.3 WHILE aplikasi dibuka pada ukuran layar desktop, tablet, maupun smartphone, THE Moodly SHALL menampilkan tata letak yang responsif dan tetap dapat digunakan tanpa gangguan.


### Requirement 9: Teknologi dan Struktur Project

**User Story:** Sebagai pengembang pembelajar, saya ingin project dibangun dengan teknologi yang sederhana dan struktur folder yang rapi, sehingga kode mudah dipahami, dipelihara, dan dinilai.

#### Acceptance Criteria

9.1 THE Moodly SHALL dibangun menggunakan HTML5, CSS3, JavaScript Vanilla, Chart.js, dan LocalStorage tanpa framework lain yang tidak diperlukan.

9.2 THE Moodly SHALL mengorganisasi berkas project mengikuti struktur folder: index.html, css/style.css, js/app.js, js/mood.js, js/calendar.js, js/statistics.js, assets/images/, dan README.md.


### Requirement 10: Dokumentasi dan Publikasi GitHub

**User Story:** Sebagai User yang mengumpulkan Mini Coding Project, saya ingin Moodly memiliki README profesional dan berhasil dipublikasikan melalui GitHub Pages, sehingga project dapat dinilai dan diakses secara online.

#### Acceptance Criteria

10.1 THE Moodly SHALL menyediakan README.md yang berisi nama project, deskripsi aplikasi, tujuan project, daftar fitur, teknologi yang digunakan, struktur folder, cara menjalankan aplikasi, link repository GitHub, dan link demo GitHub Pages.

10.2 THE Project Repository SHALL dibuat dengan nama repository sesuai format penamaan pada brief Mini Coding Project yang telah diberikan.

10.3 WHEN GitHub Pages diaktifkan pada repository project, THEN THE Moodly SHALL dapat diakses secara publik melalui Deployment Link.

10.4 THE Moodly SHALL lulus pengujian fitur berikut: menambahkan catatan mood, mengedit catatan mood, menghapus catatan mood, mencari jurnal, navigasi kalender, menampilkan statistik, penyimpanan ke LocalStorage, dan responsivitas tampilan, tanpa error JavaScript pada konsol browser.

