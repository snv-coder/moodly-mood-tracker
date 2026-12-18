/* js/app.js */

/* ==== Task 6.1: Routing tab (switchView/initApp) + Dashboard ==== */

/*
 * Struktur modul ini:
 *  - switchView(name): tukar tampilan aktif antar lima section.
 *  - initApp(): pasang listener navigasi + tombol dashboard, init view lain.
 *  - renderDashboard(): sapaan, tanggal, mood hari ini, total catatan,
 *    mood tersering, dan grafik mingguan ringkas dari LocalStorage.
 *  - bootApp(): entry point yang dipanggil sekali saat DOM siap.
 *
 * Tugas 6.2 (renderMotivation) dan 6.3 (listener moodly:data-changed)
 * belum termasuk lingkup task ini; titik penyambungannya ditandai
 * TODO di bawah agar mudah ditambahkan tanpa merombak kode.
 */

// Daftar tampilan yang dikenal; nama lain di-fallback ke 'dashboard'.
const APP_VIEW_NAMES = ['dashboard', 'checkin', 'journal', 'calendar', 'statistics'];

// Penanda agar listener hanya dipasang satu kali (initApp idempoten).
let appInitialized = false;

// Instance Chart.js grafik mingguan dashboard; disimpan agar bisa
// di-destroy sebelum dibuat ulang saat render ulang.
let dashboardWeekChart = null;

// Elemen placeholder grafik mingguan saat Chart.js/data tidak tersedia.
let dashboardChartPlaceholder = null;

/**
 * Ambil elemen DOM berdasarkan id secara aman (null-friendly).
 *
 * @param {string} id
 * @returns {HTMLElement|null}
 */
function byId(id) {
  return document.getElementById(id);
}

/**
 * Ganti tampilan aktif. Hanya satu section yang terlihat; tab terkait
 * mendapat kelas tab-active dan atribut aria-current.
 *
 * @param {string} name salah satu dari APP_VIEW_NAMES.
 * @returns {string} nama tampilan yang akhirnya diaktifkan.
 */
function switchView(name) {
  const target = APP_VIEW_NAMES.indexOf(name) >= 0 ? name : 'dashboard';

  APP_VIEW_NAMES.forEach(function (viewName) {
    const viewEl = byId('view-' + viewName);
    if (!viewEl) {
      return;
    }
    const active = viewName === target;
    viewEl.classList.toggle('view-active', active);
    viewEl.hidden = !active;
  });

  const nav = byId('tab-nav');
  if (nav) {
    Array.prototype.forEach.call(nav.querySelectorAll('.tab[data-view]'), function (btn) {
      const isActive = btn.dataset && btn.dataset.view === target;
      btn.classList.toggle('tab-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }

  const main = document.querySelector('.app-main');
  if (main) {
    main.scrollTop = 0;
  }
  window.scrollTo(0, 0);

  return target;
}

/**
 * Inisialisasi aplikasi: navigasi tab, tombol menuju check-in,
 * dan inisialisasi tampilan-tampilan dari modul lain. Idempoten:
 * aman dipanggil lebih dari sekali.
 *
 * @returns {void}
 */
function initApp() {
  if (appInitialized) {
    return;
  }
  appInitialized = true;

  // Navigasi tab via event delegation pada #tab-nav.
  const nav = byId('tab-nav');
  if (nav) {
    nav.addEventListener('click', function (event) {
      const btn = event.target && event.target.closest
        ? event.target.closest('.tab[data-view]')
        : null;
      if (!btn) {
        return;
      }
      switchView(btn.dataset.view);
    });
  }

  // Tombol pintasan di Dashboard menuju tampilan check-in.
  const addMoodBtn = byId('dashboard-add-mood');
  if (addMoodBtn) {
    addMoodBtn.addEventListener('click', function () {
      switchView('checkin');
    });
  }

  // Inisialisasi view dari modul saudara bila sudah tersedia
  // (tugas 3.x, 4.x, dan 5.x mungkin belum diterapkan).
  if (typeof window.initCheckInView === 'function') {
    window.initCheckInView();
  }
  if (typeof window.initJournalView === 'function') {
    window.initJournalView();
  }
  if (typeof window.initCalendarView === 'function') {
    window.initCalendarView();
  }
  if (typeof window.initStatisticsView === 'function') {
    window.initStatisticsView();
  }

  // Tampilan awal: dashboard.
  switchView('dashboard');
  renderDashboard();

  renderMotivation();

  /* ==== Integrasi Task 6.3 ==== */

  // Inisialisasi defensif modul saudara yang ekspornya mungkin belum
  // tersedia (renderJournalList/initJournalView pada task 3.3-3.5,
  // renderDistributionChart/renderStatsSummary/initStatisticsView pada
  // task 5.3/5.4): setiap panggilan dijaga typeof agar init tetap aman.
  if (typeof window.initDayDetail === 'function') {
    window.initDayDetail();
  }
  if (typeof window.initJournalView === 'function') {
    window.initJournalView();
  }
  if (typeof window.initStatisticsView === 'function') {
    window.initStatisticsView();
  }

  // Refresh otomatis: satu listener moodly:data-changed tingkat aplikasi
  // yang me-render ulang seluruh tampilan setelah mutasi data.
  registerDataChangeListener();

  // Muat seluruh data tersimpan saat halaman dibuka kembali: render awal
  // Dashboard, Journal, Calendar, dan Statistics dari LocalStorage.
  renderAllViews();
}

/**
 * Sapaan berdasarkan jam lokal pengguna.
 *
 * @returns {string} contoh: "Selamat pagi!" dsb.
 */
function getGreeting() {
  const hour = new Date().getHours();
  let part;
  if (hour < 11) {
    part = 'pagi';
  } else if (hour < 15) {
    part = 'siang';
  } else if (hour < 19) {
    part = 'sore';
  } else {
    part = 'malam';
  }
  return 'Selamat ' + part + '!';
}

/**
 * Nama bulan Indonesia untuk indeks 0-11.
 */
const APP_MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// Nama hari Indonesia, mulai Minggu (indeks 0 sama dengan getDay()).
const APP_DAY_NAMES = [
  'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'
];

/**
 * Tanggal hari ini dalam bahasa Indonesia, format
 * "Kamis, 18 Desember 2026". Memakai Intl bila tersedia, dengan
 * fallback daftar nama manual agar tetap aman di lingkungan lama.
 *
 * @returns {string}
 */
function formatTodayLabel() {
  const now = new Date();
  try {
    const formatted = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(now);
    if (typeof formatted === 'string' && formatted.length > 0) {
      return formatted;
    }
  } catch (err) {
    // Intl tidak tersedia/didukung: lanjut ke fallback manual.
  }
  return APP_DAY_NAMES[now.getDay()] + ', ' + now.getDate() + ' ' +
    APP_MONTH_NAMES[now.getMonth()] + ' ' + now.getFullYear();
}

/**
 * Hitung mood yang paling sering muncul pada seluruh entries.
 *
 * @param {Array<object>} entries
 * @returns {{mood: string, count: number}|null} null bila tidak ada entry valid.
 */
function computeTopMood(entries) {
  const counts = {};
  let topKey = null;
  let topCount = 0;

  (entries || []).forEach(function (entry) {
    const key = entry && entry.mood;
    if (!key || typeof window.MOODS !== 'object' || !window.MOODS[key]) {
      return;
    }
    counts[key] = (counts[key] || 0) + 1;
    if (counts[key] > topCount) {
      topCount = counts[key];
      topKey = key;
    }
  });

  if (!topKey) {
    return null;
  }
  return { mood: topKey, count: topCount };
}

/**
 * Bangun ulang grafik mingguan ringkas di Dashboard dari data nyata.
 * Bila Chart.js atau fungsi seri mingguan belum tersedia, atau belum
 * ada entry, tampilkan placeholder tanpa melempar error konsol.
 *
 * @param {Array<object>} entries seluruh Mood Entry.
 * @returns {void}
 */
function renderDashboardWeekChart(entries) {
  const canvas = byId('dashboard-week-chart');
  const holder = byId('dashboard-week-chart-holder');
  if (!canvas || !holder) {
    return;
  }

  const chartLib = typeof window.Chart === 'function' ? window.Chart : null;
  const seriesFn = typeof window.computeWeeklySeries === 'function'
    ? window.computeWeeklySeries
    : null;

  const hasEntries = Array.isArray(entries) && entries.length > 0;
  const canRender = Boolean(chartLib && seriesFn && hasEntries);

  if (!canRender) {
    // Bereskan instance lama agar tidak ada chart zombie.
    if (dashboardWeekChart) {
      try {
        dashboardWeekChart.destroy();
      } catch (err) {
        /* chart sudah tidak valid; abaikan */
      }
      dashboardWeekChart = null;
    }

    canvas.hidden = true;

    if (!dashboardChartPlaceholder) {
      dashboardChartPlaceholder = document.createElement('p');
      dashboardChartPlaceholder.className = 'empty-state';
      holder.appendChild(dashboardChartPlaceholder);
    }
    dashboardChartPlaceholder.textContent = hasEntries
      ? 'Grafik mingguan akan tampil setelah modul statistik tersedia.'
      : 'Belum ada data untuk grafik mingguan.';
    dashboardChartPlaceholder.hidden = false;
    return;
  }

  // Sembunyikan placeholder dan tampilkan kembali canvas.
  if (dashboardChartPlaceholder) {
    dashboardChartPlaceholder.hidden = true;
  }
  canvas.hidden = false;

  const series = seriesFn(entries, formatDate(new Date()));
  const labels = (series && Array.isArray(series.labels)) ? series.labels : [];
  const scores = (series && Array.isArray(series.scores)) ? series.scores : [];

  // Destroy instance sebelumnya agar render ulang tidak menumpuk canvas.
  if (dashboardWeekChart) {
    try {
      dashboardWeekChart.destroy();
    } catch (err) {
      /* abaikan */
    }
    dashboardWeekChart = null;
  }

  dashboardWeekChart = new chartLib(canvas, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Skor Mood',
        data: scores,
        borderColor: '#C9B6F3',
        backgroundColor: 'rgba(255, 181, 216, 0.35)',
        fill: true,
        tension: 0.35,
        spanGaps: true,
        pointBackgroundColor: '#FFB5D8',
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          min: 1,
          max: 5,
          ticks: { stepSize: 1 }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

/**
 * Render seluruh isi Dashboard dari LocalStorage:
 * sapaan, tanggal hari ini, mood hari ini, total catatan,
 * mood tersering, dan grafik mingguan ringkas.
 *
 * @returns {void}
 */
function renderDashboard() {
  const greetingEl = byId('dashboard-greeting');
  if (greetingEl) {
    greetingEl.textContent = getGreeting();
  }

  const dateEl = byId('dashboard-date');
  if (dateEl) {
    dateEl.textContent = formatTodayLabel();
  }

  const entries = typeof window.getEntries === 'function'
    ? (window.getEntries() || [])
    : [];

  // Ringkasan mood hari ini (emoji + label) atau pesan kosong ramah.
  const todayContent = byId('dashboard-today-mood-content');
  if (todayContent) {
    const todayEntry = typeof window.getEntryByDate === 'function'
      ? window.getEntryByDate(formatDate(new Date()))
      : null;

    if (todayEntry && window.MOODS && window.MOODS[todayEntry.mood]) {
      const meta = window.MOODS[todayEntry.mood];
      todayContent.textContent = meta.emoji + ' ' + meta.label;
      todayContent.classList.remove('empty-state');
    } else {
      todayContent.textContent = 'Belum ada catatan mood untuk hari ini.';
      todayContent.classList.add('empty-state');
    }
  }

  // Total catatan mood tersimpan.
  const totalEl = byId('dashboard-total-entries');
  if (totalEl) {
    totalEl.textContent = String(Array.isArray(entries) ? entries.length : 0);
  }

  // Mood paling sering muncul di seluruh catatan.
  const topEl = byId('dashboard-top-mood');
  if (topEl) {
    const top = computeTopMood(entries);
    if (top && window.MOODS && window.MOODS[top.mood]) {
      const meta = window.MOODS[top.mood];
      topEl.textContent = meta.emoji + ' ' + meta.label + ' (' + top.count + ' catatan)';
    } else {
      topEl.textContent = '–';
    }
  }

  renderDashboardWeekChart(entries);
}

/**
 * Entry point aplikasi: init modul lalu siapkan tampilan awal.
 *
 * @returns {void}
 */
function bootApp() {
  initApp();
}

/* ==== Task 6.2: Daily Motivation (getDailyQuote + renderMotivation) ==== */

/*
 * Daftar kutipan motivasi harian. Berisi empat kutipan dari brief
 * ditambah kutipan orisinal sejenis; panjang >= 10 memastikan hash
 * tanggal cukup menyebar sehingga kutipan hari-ke-hari bervariasi.
 */
const DAILY_QUOTES = [
  "It's okay not to be okay.",
  "One day at a time.",
  "Your feelings are valid.",
  "Small progress is still progress.",
  "Istirahat juga bagian dari proses.",
  "Kamu tidak harus sempurna untuk berharga.",
  "Setiap hari adalah halaman baru.",
  "Pelan-pelan saja, tidak ada yang mengejar.",
  "Merasa lelah boleh, menyerah belum tentu.",
  "Hari yang berat tetap layak dijalani.",
  "Bersyukur kecil bisa mengubah hari besar.",
  "Kamu sudah lebih kuat dari yang kamu kira."
];

/**
 * Pilih kutipan Daily Motivation untuk sebuah tanggal (fungsi murni).
 *
 * Kontrak:
 *  - storedQuote {text, date} dengan date === todayStr dan text masih
 *    terdapat pada daftar quotes -> dikembalikan apa adanya dengan
 *    changed: false (stabil untuk tanggal yang sama).
 *  - Selain itu -> pilih kutipan deterministik berdasar hash sederhana
 *    dari todayStr (jumlah char code) modulo panjang daftar, sehingga
 *    tanggal yang sama selalu menghasilkan kutipan yang sama. Bila hasil
 *    pilihan kebetulan sama dengan stored text dan daftar punya lebih
 *    dari satu item, indeks maju satu agar perubahan hari terlihat.
 *    Hasil dikembalikan dengan changed: true.
 *
 * @param {string} todayStr tanggal hari ini 'YYYY-MM-DD'.
 * @param {Array<string>} [quotes] daftar kutipan; default DAILY_QUOTES.
 * @param {{text: string, date: string}|null} [storedQuote]
 * @returns {{text: string, date: string, changed: boolean}}
 */
function getDailyQuote(todayStr, quotes, storedQuote) {
  const list = Array.isArray(quotes) && quotes.length > 0
    ? quotes.slice()
    : DAILY_QUOTES.slice();
  const today = typeof todayStr === 'string' ? todayStr : '';
  const stored = storedQuote && typeof storedQuote === 'object' ? storedQuote : null;

  if (stored &&
      typeof stored.text === 'string' &&
      stored.date === today &&
      list.indexOf(stored.text) >= 0) {
    return { text: stored.text, date: today, changed: false };
  }

  let hash = 0;
  for (let i = 0; i < today.length; i++) {
    hash += today.charCodeAt(i);
  }
  let index = Math.abs(hash) % list.length;
  let text = list[index];

  if (stored && typeof stored.text === 'string' &&
      text === stored.text && list.length > 1) {
    index = (index + 1) % list.length;
    text = list[index];
  }

  return { text: text, date: today, changed: true };
}

/**
 * Kunci tanggal hari ini 'YYYY-MM-DD' berbasis waktu lokal; memakai
 * window.formatDate dari mood.js bila tersedia, dengan fallback manual.
 *
 * @returns {string}
 */
function getTodayQuoteKey() {
  if (typeof window !== 'undefined' && typeof window.formatDate === 'function') {
    return window.formatDate(new Date());
  }
  const now = new Date();
  const month = String(now.getMonth() + 1);
  const day = String(now.getDate());
  return now.getFullYear() + '-' +
    (month.length < 2 ? '0' + month : month) + '-' +
    (day.length < 2 ? '0' + day : day);
}

/**
 * Render kutipan motivasi harian ke #daily-quote-text dan jaga
 * persistensi pada LocalStorage kunci 'moodly.quote'. Kutipan hanya
 * berganti ketika tanggal tersimpan berbeda dengan hari ini; seluruh
 * operasi dibungkus agar fungsi tidak pernah melempar error.
 *
 * @returns {void}
 */
function renderMotivation() {
  try {
    const todayStr = getTodayQuoteKey();

    let storedQuote = null;
    if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem('moodly.quote');
        if (raw) {
          storedQuote = JSON.parse(raw);
        }
      } catch (parseErr) {
        storedQuote = null;
      }
    }

    const result = getDailyQuote(todayStr, DAILY_QUOTES, storedQuote);

    if (result.changed && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('moodly.quote',
          JSON.stringify({ text: result.text, date: result.date }));
      } catch (writeErr) {
        /* LocalStorage penuh/tidak tersedia: abaikan, tetap tampilkan. */
      }
    }

    if (typeof document !== 'undefined' && document.getElementById) {
      const quoteEl = document.getElementById('daily-quote-text');
      if (quoteEl) {
        quoteEl.textContent = '"' + result.text + '"';
      }
    }
  } catch (err) {
    /* Jangan pernah biarkan motivasi mengganggu aplikasi. */
  }
}

/* Ekspor global untuk modul lain dan harness pengujian. */
if (typeof window !== 'undefined') {
  window.switchView = switchView;
  window.initApp = initApp;
  window.renderDashboard = renderDashboard;
  window.getDailyQuote = getDailyQuote;
  window.renderMotivation = renderMotivation;
  window.bootApp = bootApp;
}

/*
 * Catatan bootstrap: pemanggilan bootApp() dipindahkan ke AKHIR file ini
 * (setelah seluruh deklarasi let/const Task 6.2 dan 6.3) agar fungsi-fungsi
 * init tidak menyentuh binding yang masih berada dalam temporal dead zone.
 */

/* ==== Task 6.2 exports end ==== */

/* ==== Task 6.3: listener moodly:data-changed + integrasi seluruh tampilan ==== */

/*
 * Bagian ini mengikat seluruh tampilan Moodly menjadi satu aplikasi:
 *  - refreshStatisticsView(): render ulang grafik/ringkasan statistik dari
 *    LocalStorage dengan memanggil fungsi render statistics.js yang tersedia.
 *  - renderAllViews(): render ulang Dashboard, Journal, Calendar, dan
 *    Statistics; setiap tampilan dibungkus try/catch dan typeof-guard agar
 *    modul yang belum diterapkan (task 3.3-3.5, 5.3, 5.4) tidak
 *    menghentikan render tampilan lain.
 *  - registerDataChangeListener(): pasang SATU listener DOM
 *    'moodly:data-changed' (dispatch oleh mood.js setelah upsert/delete)
 *    yang memanggil renderAllViews(); idempoten lewat flag modul.
 */

// Flag idempotensi: listener data-changed hanya boleh terpasang sekali.
let dataChangeListenerBound = false;

/**
 * Render ulang tampilan Statistics dari data nyata LocalStorage.
 * Cermin perilaku integrasi statistics.js (Task 5.4): saat belum ada
 * entry, empty-state ditampilkan, konten disembunyikan, dan instance
 * Chart.js lama di-destroy; saat ada entry, ringkasan teks selalu
 * dirender dan grafik hanya dirender bila Chart.js sudah termuat.
 * Kegagalan salah satu fungsi tidak menghentikan fungsi lain.
 *
 * @returns {void}
 */
function refreshStatisticsView() {
  try {
    const entries = typeof window.getEntries === 'function'
      ? (window.getEntries() || [])
      : [];
    const contentEl = byId('stats-content');
    const emptyEl = byId('stats-empty');

    if (!Array.isArray(entries) || entries.length === 0) {
      if (emptyEl) {
        emptyEl.textContent =
          'Belum ada data mood untuk ditampilkan. Catat mood pertamamu dulu ya 🙂';
        emptyEl.hidden = false;
      }
      if (contentEl) {
        contentEl.hidden = true;
      }
      if (typeof window.destroyStatsCharts === 'function') {
        window.destroyStatsCharts();
      }
      return;
    }

    if (emptyEl) {
      emptyEl.hidden = true;
    }
    if (contentEl) {
      contentEl.hidden = false;
    }

    if (typeof window.renderStatsSummary === 'function') {
      window.renderStatsSummary(entries);
    }

    // Grafik hanya dirender setelah Chart.js (CDN defer) termuat;
    // renderWeeklyChart/renderDistributionChart juga punya guard internal.
    if (typeof window.Chart === 'undefined') {
      return;
    }
    if (typeof window.renderWeeklyChart === 'function') {
      window.renderWeeklyChart(entries);
    }
    if (typeof window.renderDistributionChart === 'function') {
      window.renderDistributionChart(entries);
    }
  } catch (err) {
    console.warn('Moodly: gagal me-render ulang tampilan Statistics.', err);
  }
}

/**
 * Render ulang seluruh tampilan aplikasi dari LocalStorage:
 * Dashboard (renderDashboard), Journal (renderJournalList dengan filter
 * pencarian aktif agar hasil cari tidak hilang saat refresh otomatis),
 * Calendar (refreshCalendar yang mempertahankan bulan yang dipilih), dan
 * Statistics (refreshStatisticsView). Dipakai sebagai handler event
 * 'moodly:data-changed' dan sebagai render awal saat halaman dibuka.
 *
 * @returns {void}
 */
function renderAllViews() {
  // Dashboard: sapaan, tanggal, mood hari ini, total, mood tersering,
  // dan grafik mingguan ringkas.
  try {
    if (typeof renderDashboard === 'function') {
      renderDashboard();
    } else if (typeof window.renderDashboard === 'function') {
      window.renderDashboard();
    }
  } catch (err) {
    console.warn('Moodly: gagal me-render ulang Dashboard.', err);
  }

  // Journal: daftar kartu entry. Filter pencarian pada #journal-search
  // dibaca ulang agar pencarian yang sedang aktif tetap bertahan
  // setelah data berubah (mutasi/delete tidak mereset hasil cari).
  try {
    if (typeof window.renderJournalList === 'function') {
      const searchEl = byId('journal-search');
      const currentFilter = searchEl && typeof searchEl.value === 'string'
        ? searchEl.value
        : '';
      window.renderJournalList(currentFilter);
    }
  } catch (err) {
    console.warn('Moodly: gagal me-render ulang Journal.', err);
  }

  // Calendar: grid bulan aktif; refreshCalendar mempertahankan bulan yang
  // sedang dipilih pengguna (bukan selalu bulan hari ini).
  try {
    if (typeof window.refreshCalendar === 'function') {
      window.refreshCalendar();
    }
  } catch (err) {
    console.warn('Moodly: gagal me-render ulang Calendar.', err);
  }

  // Statistics: line chart mingguan + doughnut distribusi + ringkasan
  // polaritas, semuanya dari LocalStorage via getEntries().
  refreshStatisticsView();
}

/**
 * Daftarkan listener tingkat aplikasi untuk event 'moodly:data-changed'
 * yang dipicu mood.js setelah setiap mutasi data (upsert/delete).
 * Idempoten: pemanggilan ulang tidak akan memasang listener ganda.
 *
 * @returns {void}
 */
function registerDataChangeListener() {
  if (dataChangeListenerBound) {
    return;
  }
  dataChangeListenerBound = true;

  try {
    document.addEventListener('moodly:data-changed', function () {
      renderAllViews();
    });
  } catch (err) {
    // document tidak tersedia (mis. harness tanpa DOM penuh): reset flag
    // agar binding bisa dicoba ulang saat init berikutnya.
    dataChangeListenerBound = false;
    console.warn('Moodly: gagal memasang listener data-changed.', err);
  }
}

/* Ekspor global Task 6.3 untuk modul lain dan harness pengujian. */
if (typeof window !== 'undefined') {
  window.renderAllViews = renderAllViews;
  window.refreshStatisticsView = refreshStatisticsView;
  window.registerDataChangeListener = registerDataChangeListener;
}

/*
 * Bootstrap aplikasi — dipanggil terakhir setelah seluruh deklarasi modul
 * (termasuk let/const Task 6.2 dan 6.3) selesai dievaluasi, sehingga
 * bootApp/initApp/registerDataChangeListener tidak pernah menyentuh binding
 * yang masih berada dalam temporal dead zone. initApp bersifat idempoten.
 */
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      bootApp();
    });
  } else {
    bootApp();
  }
}
