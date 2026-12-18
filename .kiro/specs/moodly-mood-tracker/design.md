# Design Document

## Overview

Moodly adalah single-page application (SPA) sederhana berbasis HTML5, CSS3, dan JavaScript Vanilla. Seluruh tampilan (Dashboard, Mood Check-in, Mood Journal, Mood Calendar, Mood Statistics) hidup di satu `index.html` dan ditukar melalui navigasi tab tanpa reload halaman. Data mood disimpan di LocalStorage sebagai sumber kebenaran tunggal, dan Chart.js (dimuat via CDN) merender grafik dari data tersebut.

Desain ini menargetkan pembelajar: setiap modul JavaScript memiliki tanggung jawab tunggal, fungsi data murni dipisah dari fungsi render DOM agar mudah diuji dan dijelaskan.

## Key Decisions

1. **Satu halaman, banyak tampilan.** Navigasi berbasis section toggle (`.view` + `.view.active`) alih-alih banyak file HTML. Sederhana, cepat, dan cocok untuk GitHub Pages.
2. **LocalStorage sebagai single source of truth.** Kunci utama `moodly.entries` berisi array Mood Entry. Semua tampilan membaca dari helper yang sama; tidak ada state salinan yang bisa tidak sinkron.
3. **Uniqueness per tanggal di lapisan data, bukan di UI.** Fungsi `upsertEntry` menulis atau memperbarui berdasarkan `date`, sehingga aturan satu catatan per tanggal (Requirement 2.4/2.5) dijamin di satu tempat saja.
4. **Refresh otomatis via event DOM.** Setiap mutasi data memicu `dispatchEvent(new CustomEvent('moodly:data-changed'))`; Dashboard, Calendar, dan Statistics me-listen event ini dan me-render ulang, memenuhi refresh otomatis (AC 5.5).
5. **Mood sebagai konfigurasi tabel.** Emoji, skor numerik, polaritas (positif/netral/negatif), dan warna chart didefinisikan sekali di `MOODS` di `js/mood.js` dan dipakai di semua modul. Polaritas: Happy dan Good = positif; Neutral = netral; Sad dan Angry = negatif.
5. **Chart.js via CDN**, tanpa build step dan tanpa framework lain (AC 9.1).
6. **Fungsi murni dipisahkan dari DOM** (agregasi, filter pencarian, pemilihan kutipan, util tanggal) sehingga bisa diuji contoh per contoh lewat harness ringan tanpa framework test.

## Architecture

```mermaid
flowchart TD
  subgraph UI[index.html + css/style.css]
    NAV[Navigasi Tab] --> V1[View Dashboard]
    NAV --> V2[View Check-in]
    NAV --> V3[View Journal]
    NAV --> V4[View Calendar]
    NAV --> V5[View Statistics]
  end

  subgraph JS[Modul JavaScript]
    APP[app.js<br/>Routing, Dashboard, Motivation]
    MOOD[mood.js<br/>MOODS config, Storage, Check-in, Journal]
    CAL[calendar.js<br/>Kalender bulanan]
    STATS[statistics.js<br/>Chart.js weekly + distribusi]
  end

  MOOD -->|localStorage| LS[(LocalStorage<br/>moodly.entries / moodly.quote)]
  LS --> MOOD
  MOOD -->|event moodly:data-changed| APP
  MOOD -->|event moodly:data-changed| CAL
  MOOD -->|event moodly:data-changed| STATS
  APP --> MOOD
  CAL --> MOOD
  STATS --> MOOD
  STATS -->|data nyata| CHART[Chart.js CDN]
```

Alur data: User berinteraksi di UI → handler modul memanggil fungsi data di `mood.js` → `mood.js` menulis LocalStorage lalu memicu `moodly:data-changed` → semua tampilan yang aktif me-render ulang dari LocalStorage.

## Components and Interfaces

### js/mood.js — Konfigurasi mood, lapisan data, Check-in, dan Journal

```js
const MOODS = {
  happy:   { label: 'Happy',   emoji: '😄', score: 5, polarity: 'positive', color: '#FFB5D8' },
  good:    { label: 'Good',    emoji: '😊', score: 4, polarity: 'positive', color: '#C9B6F3' },
  neutral: { label: 'Neutral', emoji: '😐', score: 3, polarity: 'neutral',  color: '#F5E6CA' },
  sad:     { label: 'Sad',     emoji: '😔', score: 2, polarity: 'negative', color: '#A8D8EA' },
  angry:   { label: 'Angry',   emoji: '😡', score: 1, polarity: 'negative', color: '#FF9AA2' }
};

// Lapisan data (murni terhadap localStorage)
getEntries()                    // -> Entry[] seluruh Mood Entry
getEntryByDate(dateStr)         // -> Entry | null
upsertEntry({date, mood, note, activities}) // Entry; lempar Error validasi bila mood kosong/tidak valid
deleteEntry(dateStr)            // -> boolean; lalu emit data-changed
emitDataChanged()               // dispatch 'moodly:data-changed'

// Check-in (DOM)
initCheckInView()               // pasang listener picker emoji, form submit, tombol save
loadEntryForEdit(entry)         // isi form untuk edit (AC 3.2)

// Journal (DOM)
initJournalView()               // pasang listener tombol edit/hapus dan input pencarian
renderJournalList(filterText)   // render daftar + tombol edit/hapus; konfirmasi hapus via modal
```

### js/calendar.js — Kalender bulanan

```js
initCalendarView()   // pasang tombol prev/next month
renderCalendar(year, month)   // grid tanggal + emoji Mood Entry per sel (AC 4.1, 4.2)
openDayDetail(dateStr)        // panel detail klik tanggal; pesan kosong bila tanpa entry (AC 4.4, 4.5)
```

### js/statistics.js — Statistik Chart.js

```js
initStatisticsView()
computeWeeklySeries(entries, todayStr)  // -> {labels: 7 tanggal, scores: skor mood|null}
computeDistribution(entries)             // -> {happy, good, neutral, sad, angry} total per kategori
computePolarityPercentages(entries)      // -> {positive, neutral, negative} persen
renderCharts()                           // line chart mingguan + doughnut distribusi + ringkasan teks
```

### js/app.js — Routing, Dashboard, Motivation

```js
initApp()                       // init semua view, pasang navigasi tab
switchView(name)                // toggle .view.active
renderDashboard()               // sapaan, tanggal, mood hari ini, total, mood tersering, grafik mingguan ringkas
getDailyQuote(todayStr, quotes, storedQuote) // -> quote deterministik per tanggal (murni, dapat diuji)
renderMotivation()
```

### css/style.css — Design tokens & layout

Token warna pastel (`--pink`, `--lavender`, `--cream`, `--white`), radius konsisten (`--radius`), shadow lembut, font Poppins/Nunito via Google Fonts, transisi halus pada tombol/kartu/tab, dan media query breakpoint tablet (≤768px) serta smartphone (≤480px).

## Data Models

### Mood Entry (localStorage key: `moodly.entries`, array)

```json
{
  "date": "2026-12-18",        // YYYY-MM-DD, lokal, unik, kunci upsert
  "mood": "happy",             // salah satu kunci MOODS
  "note": "Selesai presentasi pertama",   // teks jurnal, boleh kosong
  "activities": "Kuliah, ngopi",           // teks, boleh kosong
  "updatedAt": "2026-12-18T09:30:00.000Z"
}
```

Aturan: satu entry per `date`; penyimpanan menimpa field entry lama untuk `date` yang sama (AC 2.4, 2.5, 7.1–7.3).

### Daily Quote (localStorage key: `moodly.quote`, objek)

```json
{ "text": "One day at a time.", "date": "2026-12-18" }
```

### Utilitas tanggal

`formatDate(date) -> 'YYYY-MM-DD'` memakai komponen lokal (bukan `toISOString`, yang bisa bergeser zona waktu). Semua perbandingan tanggal antar modul memakai string ini.

## Error Handling

- **Validasi check-in:** submit tanpa mood → pesan inline pada form, data tidak ditulis (AC 2.3). Mood tidak dikenal → ditolak oleh `upsertEntry` dengan `Error` yang ditangkap handler dan ditampilkan sebagai toast/pesan inline.
- **Local Storage korup:** `getEntries()` membungkus `JSON.parse` dalam try/catch; saat gagal, kembalikan `[]`, catat konsol, dan lanjut tanpa crash.
- **Konfirmasi hapus:** modal kustom (bukan `confirm()` browser, demi konsistensi aesthetic); batal = tidak ada perubahan (AC 3.3, 3.4).
- **Empty states:** Journal, Calendar detail, Statistics, dan Dashboard hari-ini tanpa mood menampilkan pesan kondisi kosong yang ramah (AC 4.5, 5.6).
- **Grafik tanpa data:** Chart.js tidak dirender saat `entries.length === 0`; panel menampilkan empty-state.
- **Konsol bersih:** seluruh listener menjaga error tidak lolos; kepatuhan ini diverifikasi saat pengujian (AC 10.4).

## Testing Strategy

Perilaku Moodly didominasi render UI, interaksi DOM, konfigurasi tampilan, dan efek samping localStorage, sehingga property-based testing tidak menjadi strategi utama; dokumen ini tidak mendefinisikan Correctness Properties. Strategi yang dipakai:

1. **Unit test contoh per contoh (example-based)** untuk fungsi murni via harness ringan `tests/test.html` (tanpa framework): `upsertEntry` menjaga satu entry per tanggal (termasuk kasus tanggal duplikat), `computeDistribution` dan `computePolarityPercentages` menghasilkan total dan persentase yang benar pada data contoh, filter pencarian journal mencocokkan kata kunci pada note/activities/mood label, `getDailyQuote` mengembalikan kutipan sama untuk tanggal sama dan berbeda untuk tanggal berbeda, serta `formatDate` menghasilkan `YYYY-MM-DD` lokal.
2. **Manual functional checklist** memetakan satu per satu AC 10.4: tambah, edit, hapus (+konfirmasi/batal), cari jurnal, navigasi kalender, statistik dari LocalStorage, persistensi setelah reload, dan refresh statistik otomatis setelah mutasi data.
3. **Responsive & visual check** pada lebar desktop, tablet (768px), dan smartphone (480px), plus verifikasi tidak ada error pada konsol browser.

Semua pengujian di atas dilakukan pada data nyata LocalStorage browser, bukan data statis.

## Requirements Coverage

| Requirement | Cakupan Desain |
| --- | --- |
| 1 Dashboard | `app.js` `renderDashboard` + grafik mingguan ringkas dari `statistics.js` |
| 2 Mood Check-in | `mood.js` MOODS, form check-in, `upsertEntry`, validasi |
| 3 Mood Journal | `mood.js` `renderJournalList`, edit/hapus/konfirmasi, pencarian |
| 4 Mood Calendar | `calendar.js` grid, emoji, navigasi bulan, detail klik |
| 5 Mood Statistics | `statistics.js` line chart 7 hari, doughnut distribusi, persentase polaritas, event refresh, empty-state |
| 6 Daily Motivation | `app.js` `getDailyQuote` + localStorage `moodly.quote` |
| 7 LocalStorage | `mood.js` lapisan data + event `moodly:data-changed` |
| 8 UI/UX & Responsif | `css/style.css` token pastel, font, transisi, media query |
| 9 Teknologi & Struktur | struktur folder brief + Chart.js CDN, tanpa framework lain |
| 10 README & GitHub | tasks README, langkah commit/push bertahap, aktivasi GitHub Pages, checklist pengujian |
