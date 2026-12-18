/* js/statistics.js */

/* ==== Task 5.1: fungsi murni agregasi statistik mood ==== */

/*
 * Tabel mood fallback identik dengan MOODS di js/mood.js. Dipakai hanya
 * bila mood.js belum termuat (mis. saat harness pengujian memuat modul
 * ini secara terpisah), sehingga fungsi murni di bawah tetap aman
 * dipanggil dalam kondisi apa pun.
 */
const FALLBACK_MOODS = {
  happy: { label: 'Happy', emoji: '😄', score: 5, polarity: 'positive', color: '#FFB5D8' },
  good: { label: 'Good', emoji: '😊', score: 4, polarity: 'positive', color: '#C9B6F3' },
  neutral: { label: 'Neutral', emoji: '😐', score: 3, polarity: 'neutral', color: '#F5E6CA' },
  sad: { label: 'Sad', emoji: '😔', score: 2, polarity: 'negative', color: '#A8D8EA' },
  angry: { label: 'Angry', emoji: '😡', score: 1, polarity: 'negative', color: '#FF9AA2' }
};

/**
 * Resolusi tabel mood aktif: pakai global MOODS dari mood.js bila ada,
 * jika tidak gunakan salinan lokal FALLBACK_MOODS.
 *
 * @returns {object} tabel konfigurasi mood.
 */
function resolveMoodTable() {
  if (typeof window !== 'undefined' && window.MOODS && typeof window.MOODS === 'object') {
    return window.MOODS;
  }
  if (typeof MOODS !== 'undefined' && MOODS && typeof MOODS === 'object') {
    return MOODS;
  }
  return FALLBACK_MOODS;
}

/**
 * Formatter tanggal lokal 'YYYY-MM-DD', cermin dari formatDate di mood.js.
 * Menggunakan komponen waktu lokal (bukan toISOString) agar tidak bergeser
 * zona waktu saat operasi matematika tanggal dilakukan.
 *
 * @param {Date} date objek tanggal.
 * @returns {string} tanggal berformat YYYY-MM-DD.
 */
function formatLocalDate(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

/**
 * Geser sebuah tanggal 'YYYY-MM-DD' sebanyak deltaDays hari menggunakan
 * konstruksi Date dari komponen lokal (tahun, bulan, tanggal) sehingga
 * pengurangan hari melintasi bulan/tahun tetap benar tanpa efek zona waktu.
 *
 * @param {string} dateStr tanggal berformat YYYY-MM-DD.
 * @param {number} deltaDays jumlah hari yang digeser (boleh negatif).
 * @returns {string} tanggal hasil geser, berformat YYYY-MM-DD.
 */
function shiftDate(dateStr, deltaDays) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!parts) {
    return dateStr;
  }
  const shifted = new Date(
    Number(parts[1]),
    Number(parts[2]) - 1,
    Number(parts[3]) + deltaDays
  );
  return formatLocalDate(shifted);
}

/**
 * Kumpulkan entries yang valid: input non-array diperlakukan kosong,
 * item tanpa bentuk entry dibuang, dan hanya mood yang dikenal pada
 * tabel mood yang ikut dihitung.
 *
 * @param {Array|*} entries kandidat daftar Mood Entry.
 * @returns {Array<object>} entries valid dengan mood dikenal.
 */
function collectKnownEntries(entries) {
  if (!Array.isArray(entries)) {
    return [];
  }
  const table = resolveMoodTable();
  return entries.filter(function (item) {
    return Boolean(
      item &&
      typeof item === 'object' &&
      typeof item.date === 'string' &&
      typeof item.mood === 'string' &&
      Object.prototype.hasOwnProperty.call(table, item.mood)
    );
  });
}

/**
 * Seri mood tujuh hari terakhir yang diakhiri pada todayStr.
 *
 * @param {Array|*} entries daftar Mood Entry (boleh non-array).
 * @param {string} todayStr tanggal akhir jendela, format 'YYYY-MM-DD'.
 * @returns {{labels: string[], scores: Array<number|null>}} labels berisi
 *   tujuh tanggal urut dari paling lama ke paling baru (todayStr terakhir);
 *   scores sejajar dengan labels: skor mood entry pada tanggal tersebut,
 *   atau null bila tanggal tanpa catatan (Chart.js spanGaps menangani celah).
 */
function computeWeeklySeries(entries, todayStr) {
  const table = resolveMoodTable();
  const known = collectKnownEntries(entries);

  let endStr;
  if (typeof todayStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayStr)) {
    endStr = todayStr;
  } else if (typeof window !== 'undefined' && typeof window.formatDate === 'function') {
    endStr = window.formatDate(new Date());
  } else {
    endStr = formatLocalDate(new Date());
  }

  // Peta tanggal -> skor mood untuk pencarian O(1) per label.
  const scoreByDate = {};
  known.forEach(function (entry) {
    if (!Object.prototype.hasOwnProperty.call(scoreByDate, entry.date)) {
      scoreByDate[entry.date] = table[entry.mood].score;
    }
  });

  const labels = [];
  const scores = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const label = offset === 0 ? endStr : shiftDate(endStr, -offset);
    labels.push(label);
    scores.push(Object.prototype.hasOwnProperty.call(scoreByDate, label)
      ? scoreByDate[label]
      : null);
  }

  return { labels: labels, scores: scores };
}

/**
 * Distribusi Mood Entry per kategori mood.
 *
 * @param {Array|*} entries daftar Mood Entry (boleh non-array).
 * @returns {{happy: number, good: number, neutral: number, sad: number,
 *   angry: number}} total per kategori; kelima kunci selalu hadir dengan
 *   nilai default 0, mood tidak dikenal diabaikan.
 */
function computeDistribution(entries) {
  const table = resolveMoodTable();
  const known = collectKnownEntries(entries);

  const distribution = {};
  Object.keys(table).forEach(function (key) {
    distribution[key] = 0;
  });

  known.forEach(function (entry) {
    distribution[entry.mood] += 1;
  });

  return distribution;
}

/**
 * Persentase polaritas mood (positif/netral/negatif) dari seluruh entries.
 * Hasil dibulatkan ke bilangan bulat 0-100.
 *
 * @param {Array|*} entries daftar Mood Entry (boleh non-array).
 * @returns {{positive: number, neutral: number, negative: number}} persentase
 *   per polaritas; bila tidak ada entry yang dikenal, ketiganya 0.
 */
function computePolarityPercentages(entries) {
  const table = resolveMoodTable();
  const known = collectKnownEntries(entries);

  const totals = { positive: 0, neutral: 0, negative: 0 };
  known.forEach(function (entry) {
    const polarity = table[entry.mood].polarity;
    if (Object.prototype.hasOwnProperty.call(totals, polarity)) {
      totals[polarity] += 1;
    }
  });

  const total = known.length;
  if (total === 0) {
    return { positive: 0, neutral: 0, negative: 0 };
  }

  return {
    positive: Math.round((totals.positive / total) * 100),
    neutral: Math.round((totals.neutral / total) * 100),
    negative: Math.round((totals.negative / total) * 100)
  };
}

/* Ekspor global fungsi murni untuk modul UI dan harness pengujian. */
if (typeof window !== 'undefined') {
  window.computeWeeklySeries = computeWeeklySeries;
  window.computeDistribution = computeDistribution;
  window.computePolarityPercentages = computePolarityPercentages;
}

/* ==== Task 5.2: line chart Chart.js tujuh hari terakhir (skor mood per tanggal) ==== */

/*
 * Instance Chart.js line chart mingguan disimpan pada scope modul agar
 * dapat di-destroy sebelum dibuat ulang (mencegah error canvas reuse
 * saat render ulang setelah data berubah).
 */
let weeklyChart = null;

// Nama bulan pendek bahasa Indonesia untuk label sumbu horizontal.
const WEEK_LABEL_MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

/**
 * Ubah label tanggal 'YYYY-MM-DD' menjadi bentuk pendek Indonesia
 * 'DD <bulan pendek>', misal '2026-12-13' -> '13 Des'.
 *
 * @param {string} dateStr tanggal berformat YYYY-MM-DD.
 * @returns {string} label singkat; mengembalikan input apa adanya bila
 *   formatnya tidak dikenali.
 */
function formatShortDateLabel(dateStr) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!parts) {
    return dateStr;
  }
  const monthIndex = Number(parts[2]) - 1;
  const monthLabel = WEEK_LABEL_MONTHS_ID[monthIndex] || parts[2];
  return Number(parts[3]) + ' ' + monthLabel;
}

/**
 * Peta skor mood (1-5) -> emoji mood untuk label tick sumbu vertikal,
 * dibangun dari tabel mood aktif (mis. 5 -> '😄', 1 -> '😡').
 *
 * @returns {Object<number, string>} peta skor ke emoji.
 */
function buildScoreEmojiMap() {
  const table = resolveMoodTable();
  const scoreToEmoji = {};
  Object.keys(table).forEach(function (key) {
    const meta = table[key];
    if (typeof meta.score === 'number' && typeof meta.emoji === 'string') {
      scoreToEmoji[meta.score] = meta.emoji;
    }
  });
  return scoreToEmoji;
}

/**
 * Render (atau render ulang) line chart tujuh hari terakhir berisi skor
 * mood per tanggal pada canvas #stats-week-chart.
 *
 * Perilaku:
 * - Chart.js belum termuat (window.Chart undefined, CDN defer) atau
 *   canvas tidak ditemukan -> keluar tanpa error; orchestration retry/
 *   empty-state adalah tanggung jawab Task 5.4.
 * - Data diambil dari computeWeeklySeries(entries, tanggal hari ini),
 *   skor hari tanpa catatan berupa null dengan spanGaps aktif agar
 *   garis tetap menyambung melewati celah.
 * - Instance chart lama di-destroy lebih dulu untuk mencegah error
 *   "Canvas is already in use".
 *
 * @param {Array|*} entries daftar Mood Entry (dibaca pemanggil; task ini
 *   tidak membaca LocalStorage ataupun listener data-changed).
 */
function renderWeeklyChart(entries) {
  const canvas = document.getElementById('stats-week-chart');
  if (typeof window.Chart === 'undefined' || !canvas) {
    return;
  }

  const todayStr =
    typeof window !== 'undefined' && typeof window.formatDate === 'function'
      ? window.formatDate(new Date())
      : formatLocalDate(new Date());

  const series = computeWeeklySeries(entries, todayStr);
  const labels = series.labels.map(formatShortDateLabel);
  const scoreToEmoji = buildScoreEmojiMap();

  if (weeklyChart) {
    weeklyChart.destroy();
    weeklyChart = null;
  }

  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, canvas.clientHeight || 260);
  gradient.addColorStop(0, 'rgba(255, 181, 216, 0.35)');
  gradient.addColorStop(1, 'rgba(255, 181, 216, 0.02)');

  weeklyChart = new window.Chart(context, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Skor mood',
          data: series.scores,
          borderColor: '#C9B6F3',
          backgroundColor: gradient,
          fill: true,
          tension: 0.35,
          spanGaps: true,
          borderWidth: 3,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: '#FFB5D8',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 600,
        easing: 'easeOutQuart'
      },
      scales: {
        x: {
          title: {
            display: true,
            text: 'Tanggal'
          },
          grid: {
            display: false
          }
        },
        y: {
          min: 1,
          max: 5,
          ticks: {
            stepSize: 1,
            callback: function (value) {
              const emoji = scoreToEmoji[value];
              return typeof emoji === 'string' ? value + ' ' + emoji : value;
            }
          }
        }
      },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              const raw = context.parsed.y;
              if (raw === null || typeof raw === 'undefined') {
                return 'Tidak ada catatan';
              }
              const emoji = scoreToEmoji[raw];
              return 'Skor mood: ' + raw + (emoji ? ' ' + emoji : '');
            }
          }
        }
      }
    }
  });
}

/* Ekspor global Task 5.2 untuk app.js/orchestration Task 5.4 dan harness. */
if (typeof window !== 'undefined') {
  window.renderWeeklyChart = renderWeeklyChart;
  window.formatShortDateLabel = formatShortDateLabel;
}

/* ==== Task 5.3: doughnut chart distribusi mood + panel ringkasan teks ==== */

/*
 * Instance Chart.js doughnut distribusi mood disimpan pada scope modul
 * agar dapat di-destroy sebelum dibuat ulang (mencegah error canvas
 * reuse saat render ulang setelah data berubah).
 */
let distributionChart = null;

/**
 * Daftar kunci mood dalam urutan stabil MOOD_KEYS dari mood.js.
 * Bila MOOD_KEYS belum termuat (mis. harness memuat modul ini
 * terpisah), urutan kunci diambil dari tabel mood aktif.
 *
 * @returns {string[]} kunci mood (happy/good/neutral/sad/angry).
 */
function resolveMoodKeys() {
  if (typeof window !== 'undefined' && Array.isArray(window.MOOD_KEYS) && window.MOOD_KEYS.length) {
    return window.MOOD_KEYS.slice();
  }
  if (typeof MOOD_KEYS !== 'undefined' && Array.isArray(MOOD_KEYS) && MOOD_KEYS.length) {
    return MOOD_KEYS.slice();
  }
  return Object.keys(resolveMoodTable());
}

/**
 * Render (atau render ulang) doughnut chart distribusi kategori mood
 * pada canvas #stats-distribution-chart.
 *
 * Perilaku:
 * - Chart.js belum termuat (window.Chart undefined, CDN defer) atau
 *   canvas tidak ditemukan -> keluar tanpa error; wiring data nyata,
 *   listener data-changed, dan empty-state adalah tanggung jawab
 *   Task 5.4.
 * - Label kategori disusun urut MOOD_KEYS dengan prefiks emoji,
 *   nilai berupa jumlah entry per kategori dari computeDistribution,
 *   dan warna setiap irisan diambil dari field color pada MOODS.
 * - Instance chart lama di-destroy lebih dulu untuk mencegah error
 *   "Canvas is already in use".
 *
 * @param {Array|*} entries daftar Mood Entry (dibaca pemanggil;
 *   task ini tidak membaca LocalStorage).
 */
function renderDistributionChart(entries) {
  const canvas = document.getElementById('stats-distribution-chart');
  if (typeof window.Chart === 'undefined' || !canvas) {
    return;
  }

  const table = resolveMoodTable();
  const keys = resolveMoodKeys();
  const distribution = computeDistribution(entries);

  const labels = keys.map(function (key) {
    const meta = table[key];
    return meta && meta.emoji && meta.label
      ? meta.emoji + ' ' + meta.label
      : key;
  });
  const data = keys.map(function (key) {
    return Object.prototype.hasOwnProperty.call(distribution, key)
      ? distribution[key]
      : 0;
  });
  const backgroundColor = keys.map(function (key) {
    const meta = table[key];
    return meta && meta.color ? meta.color : '#F5E6CA';
  });

  if (distributionChart) {
    distributionChart.destroy();
    distributionChart = null;
  }

  const context = canvas.getContext('2d');

  distributionChart = new window.Chart(context, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Jumlah catatan',
          data: data,
          backgroundColor: backgroundColor,
          borderColor: '#FFFFFF',
          borderWidth: 2,
          hoverOffset: 8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      animation: {
        duration: 600,
        easing: 'easeOutQuart'
      },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 10,
            padding: 14,
            color: '#6B5B73',
            font: {
              family: "'Poppins', 'Nunito', sans-serif",
              size: 12
            }
          }
        },
        tooltip: {
          backgroundColor: 'rgba(107, 91, 115, 0.92)',
          padding: 10,
          callbacks: {
            label: function (context) {
              const count = typeof context.parsed === 'number' ? context.parsed : 0;
              return (context.label || '') + ': ' + count + ' catatan';
            }
          }
        }
      }
    }
  });
}

/**
 * Render panel ringkasan teks Statistik:
 * - #stats-totals diisi satu <li> per kategori mood urut MOOD_KEYS
 *   dengan teks "<emoji> <label>: <count> catatan" melalui
 *   createElement/textContent (tanpa HTML mentah).
 * - #polarity-positive/-neutral/-negative diisi teks persentase
 *   hasil computePolarityPercentages, mis. "33%" (label bahasa
 *   Indonesia sudah tersedia pada markup index.html).
 * - Elemen target hilang (mis. harness tanpa DOM lengkap) dilewati
 *   tanpa error; elemen ringkasan disembunyikan lebih dulu bila ada.
 *
 * @param {Array|*} entries daftar Mood Entry (dibaca pemanggil;
 *   task ini tidak membaca LocalStorage).
 */
function renderStatsSummary(entries) {
  const table = resolveMoodTable();
  const keys = resolveMoodKeys();
  const distribution = computeDistribution(entries);
  const polarity = computePolarityPercentages(entries);

  const totalsEl = document.getElementById('stats-totals');
  if (totalsEl) {
    totalsEl.textContent = '';

    keys.forEach(function (key) {
      const meta = table[key] || {};
      const count = Object.prototype.hasOwnProperty.call(distribution, key)
        ? distribution[key]
        : 0;

      const row = document.createElement('li');
      row.className = 'stats-totals-row';

      const emoji = document.createElement('span');
      emoji.className = 'mood-emoji';
      emoji.textContent = meta.emoji || '';

      const value = document.createElement('span');
      value.className = 'stat-value';
      value.textContent =
        (meta.label || key) + ': ' + count + ' catatan';

      row.appendChild(emoji);
      row.appendChild(value);
      totalsEl.appendChild(row);
    });
  }

  const polarityMap = {
    'polarity-positive': polarity.positive,
    'polarity-neutral': polarity.neutral,
    'polarity-negative': polarity.negative
  };
  Object.keys(polarityMap).forEach(function (id) {
    const el = document.getElementById(id);
    if (!el) {
      return;
    }
    const numeric = Number(polarityMap[id]);
    const safe = Number.isFinite(numeric) ? Math.max(0, Math.min(100, Math.round(numeric))) : 0;
    el.textContent = safe + '%';
  });
}

/* Ekspor global Task 5.3 untuk app.js/orchestration Task 5.4 dan harness. */
if (typeof window !== 'undefined') {
  window.renderDistributionChart = renderDistributionChart;
  window.renderStatsSummary = renderStatsSummary;
  window.resolveMoodKeys = resolveMoodKeys;
}

/* ==== Task 5.4: integrasi data nyata + empty-state + refresh otomatis ==== */

/*
 * Checkpoint integrasi (AC 5.4/5.5/5.6): seluruh grafik dan ringkasan
 * Statistik kini terhubung ke getEntries() dari LocalStorage (tanpa
 * data statis), dirender ulang otomatis lewat event 'moodly:data-changed',
 * dan menampilkan empty-state ramah saat belum ada entry.
 *
 * Bagian ini HANYA menambahkan kode baru; fungsi tugas 5.1-5.3 di atas
 * tidak diubah. Catatan penamaan: app.js juga mendeklarasikan fungsi
 * global refreshStatisticsView-nya sendiri dan memuat SETELAH modul ini,
 * sehingga window.refreshStatisticsView yang aktif di akhir pemuatan
 * adalah versi app.js (orkestrasi defensif). Agar perilaku tugas ini
 * tetap berjalan apa pun yang terjadi pada properti window, referensi
 * fungsi lokal disegel pada konstanta STATS_REFRESH_FN dan dipakai oleh
 * listener data-changed modul ini; pemanggilan window.refreshStatisticsView
 * versi app.js tetap aman karena keduanya idempoten dan hanya melakukan
 * render ulang dari data yang sama.
 */

// Flag idempotensi initStatisticsView: listener hanya dipasang sekali.
let statsViewInitialized = false;

// Flag idempotensi listener data-changed modul statistik.
let statsDataListenerBound = false;

// Penghitung percobaan retry pemuatan Chart.js (CDN defer) — maksimal 3.
let statsChartRetryAttempts = 0;

// Penanda timer retry yang masih tertunda (mencegah penjadwalan ganda).
let statsChartRetryTimer = null;

/**
 * Referensi tersegel ke refreshStatisticsView lokal modul ini; dipakai
 * oleh listener 'moodly:data-changed' agar tidak terpengaruh penimpaan
 * properti window.refreshStatisticsView oleh modul lain (app.js).
 */
const STATS_MAX_CHART_RETRIES = 3;

/**
 * Baca seluruh Mood Entry dari LocalStorage via window.getEntries()
 * (mood.js). Segala kegagalan membaca (termasuk fungsi belum termuat)
 * diperlakukan sebagai daftar kosong sehingga empty-state tetap tampil.
 *
 * @returns {Array<object>} daftar Mood Entry (mungkin kosong).
 */
function readStatsEntries() {
  try {
    const entries = typeof window !== 'undefined' && typeof window.getEntries === 'function'
      ? window.getEntries()
      : [];
    return Array.isArray(entries) ? entries : [];
  } catch (err) {
    return [];
  }
}

/**
 * Bersihkan instance Chart.js mingguan dan distribusi (module-scoped
 * weeklyChart / distributionChart dari tugas 5.2/5.3) agar tidak ada
 * chart "zombie" yang tertinggal saat tampilan berubah ke empty-state.
 * Aman dipanggil kapan pun: instance null dilewati.
 */
function destroyStatsCharts() {
  if (weeklyChart) {
    try {
      weeklyChart.destroy();
    } catch (err) {
      /* instance sudah tidak valid; abaikan */
    }
    weeklyChart = null;
  }
  if (distributionChart) {
    try {
      distributionChart.destroy();
    } catch (err) {
      /* abaikan */
    }
    distributionChart = null;
  }
}

/**
 * Render ulang seluruh tampilan Statistics dari LocalStorage:
 * - Belum ada entry → sembunyikan #stats-content, tampilkan #stats-empty
 *   dengan pesan ramah, dan destroy chart lama (teardown) supaya canvas
 *   tidak menyimpan state basi.
 * - Ada entry → sembunyikan #stats-empty, tampilkan #stats-content, lalu
 *   panggil renderWeeklyChart, renderDistributionChart, dan
 *   renderStatsSummary dengan data nyata.
 * - Chart.js (CDN defer) mungkin belum termuat saat pemanggilan pertama:
 *   ringkasan teks tetap dirender, kedua canvas disembunyikan sementara,
 *   dan SATU retry tertunda dijadwalkan (maks. 3 percobaan modul) untuk
 *   mencoba render grafik lagi setelah 800ms. Fungsi tidak pernah throw.
 *
 * @returns {void}
 */
function refreshStatisticsView() {
  let entries;
  try {
    entries = readStatsEntries();
  } catch (err) {
    entries = [];
  }

  const contentEl = document.getElementById('stats-content');
  const emptyEl = document.getElementById('stats-empty');

  // ---- Empty-state: belum ada catatan mood sama sekali. ----
  if (!entries.length) {
    if (emptyEl) {
      emptyEl.textContent =
        'Belum ada data mood untuk ditampilkan. Catat mood pertamamu dulu ya 🙂';
      emptyEl.hidden = false;
    }
    if (contentEl) {
      contentEl.hidden = true;
    }
    destroyStatsCharts();
    // Tidak ada data: retry Chart.js tidak diperlukan lagi.
    statsChartRetryAttempts = 0;
    return;
  }

  if (emptyEl) {
    emptyEl.hidden = true;
  }
  if (contentEl) {
    contentEl.hidden = false;
  }

  // ---- Ringkasan teks: tidak bergantung pada Chart.js. ----
  try {
    renderStatsSummary(entries);
  } catch (err) {
    /* ringkasan gagal: jangan hentikan render grafik */
  }

  // ---- Guard Chart.js belum termuat (CDN defer). ----
  if (typeof window.Chart === 'undefined') {
    const weekCanvas = document.getElementById('stats-week-chart');
    const distCanvas = document.getElementById('stats-distribution-chart');
    if (weekCanvas) weekCanvas.hidden = true;
    if (distCanvas) distCanvas.hidden = true;

    if (statsChartRetryTimer === null &&
        statsChartRetryAttempts < STATS_MAX_CHART_RETRIES) {
      statsChartRetryAttempts += 1;
      statsChartRetryTimer = setTimeout(function () {
        statsChartRetryTimer = null;
        try {
          refreshStatisticsView();
        } catch (err) {
          /* percobaan gagal: biarkan batas maksimum menghentikan loop */
        }
      }, 800);
    }
    return;
  }

  // Chart.js tersedia: reset penghitung retry dan tampilkan canvas lagi.
  statsChartRetryAttempts = 0;
  if (statsChartRetryTimer !== null) {
    clearTimeout(statsChartRetryTimer);
    statsChartRetryTimer = null;
  }

  const weekCanvas = document.getElementById('stats-week-chart');
  const distCanvas = document.getElementById('stats-distribution-chart');
  if (weekCanvas) weekCanvas.hidden = false;
  if (distCanvas) distCanvas.hidden = false;

  try {
    renderWeeklyChart(entries);
  } catch (err) {
    /* grafik mingguan gagal dirender; tampilan lain tetap hidup */
  }
  try {
    renderDistributionChart(entries);
  } catch (err) {
    /* abaikan */
  }
}

/**
 * Referensi tersegel ke refreshStatisticsView lokal (didefinisikan
 * SETELAH fungsi agar nilainya adalah fungsi final modul ini).
 */
const STATS_REFRESH_FN = refreshStatisticsView;

/**
 * Inisialisasi tampilan Statistics (idempoten):
 * - render pertama langsung dari LocalStorage (mendukung reload halaman:
 *   data tersimpan tampil kembali tanpa interaksi tambahan);
 * - pasang listener 'moodly:data-changed' (dispatch mood.js setelah
 *   upsert/delete) untuk render ulang otomatis.
 * app.js juga memanggil window.initStatisticsView() secara defensif;
 * flag modul menjamin listener tidak pernah terpasang ganda walaupun
 * init dipanggil dari beberapa jalur.
 *
 * @returns {void}
 */
function initStatisticsView() {
  try {
    STATS_REFRESH_FN();
  } catch (err) {
    /* render awal gagal; listener data-changed tetap dipasang */
  }

  if (!statsDataListenerBound) {
    statsDataListenerBound = true;
    try {
      document.addEventListener('moodly:data-changed', function () {
        try {
          STATS_REFRESH_FN();
        } catch (err) {
          /* jangan biarkan refresh otomatis melempar error */
        }
      });
    } catch (err) {
      // document/listener tidak tersedia (mis. harness): izinkan bind ulang.
      statsDataListenerBound = false;
    }
  }

  statsViewInitialized = true;
}

/* Ekspor global Task 5.4 (nama sesuai app.js: initStatisticsView dan
   refreshStatisticsView). Catatan: app.js termuat setelah modul ini dan
   menimpa properti window.refreshStatisticsView dengan versi orkestrasinya;
   perilaku tugas ini tetap terjaga lewat listener modul + STATS_REFRESH_FN. */
if (typeof window !== 'undefined') {
  window.refreshStatisticsView = STATS_REFRESH_FN;
  window.initStatisticsView = initStatisticsView;
  window.destroyStatsCharts = destroyStatsCharts;
}
