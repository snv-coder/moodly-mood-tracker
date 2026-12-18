/* js/calendar.js */

/* ==== Task 4.1: renderCalendar(year, month) — grid bulanan + emoji mood ==== */

(function () {
  'use strict';

  // Nama bulan bahasa Indonesia untuk judul kalender (index 0 = Januari).
  var MONTH_NAMES_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  // State bulan yang sedang dirender. Diinisialisasi malas dari tanggal hari
  // ini, lalu dipakai/dimutasi oleh navigasi bulan (tugas 4.2) dan listener
  // data-changed (tugas 6.3) lewat refreshCalendar().
  var calendarState = { year: null, month: null };

  /* ---------- Helper kecil ---------- */

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  // Kunci tanggal lokal YYYY-MM-DD; memakai formatDate dari mood.js bila ada
  // (fallback lokal identik untuk menjaga kalender tetap aman saat modul data
  // sedang diperbarui bersamaan).
  function localDateKey(date) {
    if (typeof formatDate === 'function') {
      var formatted = formatDate(date);
      if (typeof formatted === 'string' && formatted) {
        return formatted;
      }
    }
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  // Metadata mood (label/emoji/dst.) dari mood.js bila tersedia; fallback ke
  // tabel MOODS, lalu ke placeholder netral agar render tidak pernah crash.
  function resolveMoodMeta(moodKey) {
    if (typeof getMoodMeta === 'function') {
      var meta = getMoodMeta(moodKey);
      if (meta && typeof meta === 'object') {
        return meta;
      }
    }
    if (typeof MOODS !== 'undefined' && MOODS && moodKey &&
        Object.prototype.hasOwnProperty.call(MOODS, moodKey)) {
      return MOODS[moodKey];
    }
    return { label: moodKey || 'Mood', emoji: '\u{1F4AD}' }; // 💭
  }

  function createEl(tag, className, textContent) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (textContent !== undefined && textContent !== null) {
      node.textContent = String(textContent);
    }
    return node;
  }

  function getGrid() {
    return document.getElementById('calendar-grid');
  }

  function getTitleEl() {
    return document.getElementById('calendar-title');
  }

  /* ---------- State ---------- */

  function ensureCalendarState() {
    if (
      typeof calendarState.year !== 'number' ||
      typeof calendarState.month !== 'number' ||
      calendarState.month < 0 ||
      calendarState.month > 11
    ) {
      var now = new Date();
      calendarState.year = now.getFullYear();
      calendarState.month = now.getMonth();
    }
    return calendarState;
  }

  /* ---------- Render ---------- */

  /**
   * Render grid tanggal satu bulan penuh (Requirement 4.1, 4.2).
   *
   * Layout Sunday-first agar sejajar dengan header #calendar-weekdays:
   * sel kosong pengisi awal bulan memakai kelas `calendar-day day-empty`
   * (disabled + aria-hidden), lalu satu tombol per tanggal dengan konvensi:
   *
   *   <button type="button"
   *           class="calendar-day [day-today]"
   *           data-date="YYYY-MM-DD"
   *           aria-label="D <Bulan> <Tahun>[: <Label Mood>]">
   *     <span class="calendar-day-number">D</span>
   *     <span class="day-emoji">emoji</span>   <!-- hanya jika ada entry -->
   *   </button>
   *
   * Penanganan klik sel (detail hari) menjadi tanggung jawab tugas 4.3,
   * jadi tidak ada listener klik yang dipasang di sini.
   *
   * @param {number} year  tahun penuh (mis. 2026).
   * @param {number} month bulan 0-based sesuai konvensi Date (0 = Januari).
   */
  function renderCalendar(year, month) {
    var grid = getGrid();
    if (!grid) {
      return;
    }

    var safeYear = Number(year);
    var safeMonth = Math.floor(Number(month));
    if (!Number.isFinite(safeYear) || !Number.isFinite(safeMonth) ||
        safeMonth < 0 || safeMonth > 11) {
      var fallback = ensureCalendarState();
      safeYear = fallback.year;
      safeMonth = fallback.month;
    }

    // State selalu mencerminkan bulan yang baru dirender agar tugas 4.2
    // (navigasi prev/next) dan refresh otomatis (6.3) bekerja dari sini.
    calendarState.year = safeYear;
    calendarState.month = safeMonth;

    var titleEl = getTitleEl();
    if (titleEl) {
      titleEl.textContent = MONTH_NAMES_ID[safeMonth] + ' ' + safeYear;
    }

    // Susun indeks tanggal -> mood key sekali per render agar pencarian
    // entry per sel tidak memanggil getEntryByDate berulang kali.
    var entriesByDate = {};
    if (typeof getEntries === 'function') {
      var entries = getEntries();
      if (Array.isArray(entries)) {
        entries.forEach(function (entry) {
          if (entry && typeof entry.date === 'string' && typeof entry.mood === 'string') {
            entriesByDate[entry.date] = entry;
          }
        });
      }
    }
    function findEntry(dateStr) {
      if (dateStr in entriesByDate) {
        return entriesByDate[dateStr];
      }
      if (typeof getEntryByDate === 'function') {
        return getEntryByDate(dateStr);
      }
      return null;
    }

    var todayKey = localDateKey(new Date());

    grid.textContent = ''; // bersihkan render sebelumnya tanpa innerHTML

    var firstWeekday = new Date(safeYear, safeMonth, 1).getDay(); // 0 = Minggu
    var daysInMonth = new Date(safeYear, safeMonth + 1, 0).getDate();

    // Sel pengisi sebelum tanggal 1 (tanggal bulan sebelumnya).
    for (var blank = 0; blank < firstWeekday; blank++) {
      var filler = createEl('div', 'calendar-day day-empty');
      filler.setAttribute('aria-hidden', 'true');
      filler.setAttribute('disabled', 'true');
      grid.appendChild(filler);
    }

    // Satu sel per tanggal bulan berjalan.
    for (var day = 1; day <= daysInMonth; day++) {
      var dateStr = safeYear + '-' + pad2(safeMonth + 1) + '-' + pad2(day);
      var entry = findEntry(dateStr);
      var meta = entry ? resolveMoodMeta(entry.mood) : null;

      var ariaLabel = day + ' ' + MONTH_NAMES_ID[safeMonth] + ' ' + safeYear +
        (entry && meta && meta.label ? ' \u2014 ' + meta.label : '');

      var cell = createEl('button', 'calendar-day');
      cell.type = 'button';
      cell.setAttribute('data-date', dateStr);
      cell.setAttribute('aria-label', ariaLabel);

      if (dateStr === todayKey) {
        cell.classList.add('day-today');
      }

      cell.appendChild(createEl('span', 'calendar-day-number', day));

      if (entry && meta && meta.emoji) {
        cell.appendChild(createEl('span', 'day-emoji', meta.emoji));
      }

      grid.appendChild(cell);
    }

    // Sel pengisi akhir bulan agar grid minggu selalu utuh/persegi.
    var used = firstWeekday + daysInMonth;
    var trailing = (7 - (used % 7)) % 7;
    for (var tail = 0; tail < trailing; tail++) {
      var tailFiller = createEl('div', 'calendar-day day-empty');
      tailFiller.setAttribute('aria-hidden', 'true');
      tailFiller.setAttribute('disabled', 'true');
      grid.appendChild(tailFiller);
    }
  }

  /**
   * Render ulang bulan yang sedang aktif di calendarState.
   * Dipakai oleh navigasi bulan (tugas 4.2) dan listener
   * `moodly:data-changed` (tugas 6.3).
   */
  function refreshCalendar() {
    var state = ensureCalendarState();
    renderCalendar(state.year, state.month);
  }

  /* ---------- Ekspor global untuk modul lain & harness pengujian ---------- */
  if (typeof window !== 'undefined') {
    window.renderCalendar = renderCalendar;
    window.refreshCalendar = refreshCalendar;
    window.calendarState = calendarState;
    window.CALENDAR_MONTH_NAMES_ID = MONTH_NAMES_ID;
  }
})();

/* js/calendar.js — Task 4.2: initCalendarView() + navigasi bulan prev/next */

(function () {
  'use strict';

  // Flag idempotensi: initCalendarView() boleh dipanggil berkali-kali
  // (mis. dari app.js task 6.1/6.3) tanpa listener terpasang ganda.
  var initialized = false;

  /* ---------- Helper ---------- */

  function getState() {
    // Mutasi objek state yang SAMA yang diekspor task 4.1
    // (window.calendarState) agar listener data-changed (task 6.3)
    // dan renderCalendar tetap membaca satu sumber kebenaran.
    if (typeof window !== 'undefined' && window.calendarState) {
      return window.calendarState;
    }
    if (typeof calendarState !== 'undefined') {
      return calendarState;
    }
    return null;
  }

  // Normalisasi state bila belum terisi oleh render sebelumnya.
  function ensureState(state) {
    if (
      typeof state.year !== 'number' ||
      typeof state.month !== 'number' ||
      state.month < 0 ||
      state.month > 11
    ) {
      var now = new Date();
      state.year = now.getFullYear();
      state.month = now.getMonth();
    }
    return state;
  }

  /**
   * Geser bulan aktif sebesar `delta` (-1 prev, +1 next) dengan rollover
   * tahun yang benar (Desember -> Januari tahun berikutnya dan sebaliknya),
   * lalu render ulang grid untuk bulan hasilnya (Requirement 4.3).
   */
  function shiftMonth(delta) {
    var state = getState();
    if (!state) {
      return;
    }
    ensureState(state);

    // Konversi ke indeks bulan absolut agar rollover tahun otomatis:
    // month < 0 -> Desember tahun sebelumnya; month > 11 -> Januari tahun
    // berikutnya. Modulo dinormalisasi agar aman untuk nilai negatif.
    var totalMonths = state.year * 12 + state.month + delta;
    state.year = Math.floor(totalMonths / 12);
    state.month = ((totalMonths % 12) + 12) % 12;

    if (typeof window !== 'undefined' && typeof window.renderCalendar === 'function') {
      window.renderCalendar(state.year, state.month);
      return;
    }
    if (typeof renderCalendar === 'function') {
      renderCalendar(state.year, state.month);
    }
  }

  /* ---------- Init ---------- */

  /**
   * Pasang listener navigasi kalender (Requirement 4.3):
   * - #calendar-prev -> shiftMonth(-1)
   * - #calendar-next -> shiftMonth(+1)
   * dan pastikan grid terisi untuk bulan berjalan bila masih kosong.
   * Idempoten: pemanggilan ulang tidak akan memasang listener ganda.
   */
  function initCalendarView() {
    if (initialized) {
      return;
    }

    var prevButton = document.getElementById('calendar-prev');
    var nextButton = document.getElementById('calendar-next');

    if (prevButton) {
      prevButton.addEventListener('click', function () {
        shiftMonth(-1);
      });
    }
    if (nextButton) {
      nextButton.addEventListener('click', function () {
        shiftMonth(1);
      });
    }

    // Render awal bila grid masih kosong (mis. init dipanggil sebelum
    // renderCalendar pernah dijalankan). refreshCalendar() memakai
    // state bersama sehingga bulan yang dipilih pengguna tetap dipertahankan.
    var grid = document.getElementById('calendar-grid');
    if (grid && !grid.firstElementChild) {
      if (typeof window !== 'undefined' && typeof window.refreshCalendar === 'function') {
        window.refreshCalendar();
      } else if (typeof refreshCalendar === 'function') {
        refreshCalendar();
      }
    }

    initialized = true;
  }

  /* ---------- Ekspor global untuk modul lain & harness pengujian ---------- */
  if (typeof window !== 'undefined') {
    window.initCalendarView = initCalendarView;
    window.shiftCalendarMonth = shiftMonth; // helper navigasi, memudahkan pengujian
  }
})();

/* js/calendar.js — Task 4.3: openDayDetail(dateStr) + detail hari klik tanggal */

(function () {
  'use strict';

  // Flag idempotensi listener klik grid (delegasi satu listener di grid,
  // bukan satu listener per sel, agar re-render bulan tidak memasang ulang).
  var detailClickBound = false;

  /* ---------- Helper ---------- */

  function getDetailContentEl() {
    return document.getElementById('day-detail-content');
  }

  function getDetailPanelEl() {
    return document.getElementById('day-detail');
  }

  // Label tanggal panjang bahasa Indonesia, mis. "Senin, 5 Mei 2026".
  function formatLongDateId(dateStr) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!match) {
      return String(dateStr || '');
    }
    var DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    var MONTH_NAMES_ID = window.CALENDAR_MONTH_NAMES_ID || [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    // Konstruktor Date(year, monthIndex, day) memakai waktu lokal sehingga
    // nama hari tidak bergeser zona waktu seperti Date.parse('YYYY-MM-DD').
    var date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (isNaN(date.getTime())) {
      return String(dateStr);
    }
    return (
      DAY_NAMES_ID[date.getDay()] + ', ' +
      date.getDate() + ' ' +
      MONTH_NAMES_ID[date.getMonth()] + ' ' +
      date.getFullYear()
    );
  }

  // Metadata mood (label/emoji) dari mood.js bila tersedia, fallback MOODS,
  // lalu placeholder netral agar render detail tidak pernah crash.
  function resolveMoodMetaForDetail(moodKey) {
    if (typeof window !== 'undefined' && typeof window.getMoodMeta === 'function') {
      var meta = window.getMoodMeta(moodKey);
      if (meta && typeof meta === 'object') {
        return meta;
      }
    }
    if (typeof window !== 'undefined' && window.MOODS && moodKey &&
        Object.prototype.hasOwnProperty.call(window.MOODS, moodKey)) {
      return window.MOODS[moodKey];
    }
    return null;
  }

  function createDetailEl(tag, className, textContent) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (textContent !== undefined && textContent !== null) {
      node.textContent = String(textContent);
    }
    return node;
  }

  // Baris "Label: nilai" pada detail; baris dengan nilai kosong dilewati.
  function appendDetailRow(container, label, value) {
    if (typeof value !== 'string' || value.trim() === '') {
      return;
    }
    var row = createDetailEl('p', 'day-detail-row');
    row.appendChild(createDetailEl('span', 'day-detail-label', label));
    row.appendChild(document.createTextNode(' ' + value));
    container.appendChild(row);
  }

  /**
   * Tandai sel tanggal yang dipilih: kelas `calendar-day-selected`
   * hanya aktif pada sel dengan data-date === dateStr; sel lain
   * dibersihkan agar pilihan sebelumnya tidak menyala bersamaan.
   */
  function highlightSelectedCell(dateStr) {
    var grid = document.getElementById('calendar-grid');
    if (!grid) {
      return;
    }
    var cells = grid.querySelectorAll('button.calendar-day[data-date]');
    Array.prototype.forEach.call(cells, function (cell) {
      cell.classList.toggle('calendar-day-selected', cell.dataset.date === dateStr);
    });
  }

  /**
   * Tampilkan detail Mood Entry untuk satu tanggal (Requirements 4.4, 4.5).
   *
   * - Klik tanggal dengan entry: emoji besar, label mood, tanggal panjang
   *   bahasa Indonesia, isi jurnal ("Cerita:"), dan aktivitas
   *   ("Aktivitas:"); baris kosong (jurnal/aktivitas tidak diisi) dilewati.
   * - Klik tanggal tanpa entry: pesan ramah bahwa belum ada catatan mood.
   * - Sel dengan tanggal tersebut diberi highlight `calendar-day-selected`.
   *
   * @param {string} dateStr tanggal berformat YYYY-MM-DD.
   */
  function openDayDetail(dateStr) {
    var contentEl = getDetailContentEl();
    if (!contentEl) {
      return;
    }

    if (typeof dateStr !== 'string' || dateStr === '') {
      return; // guard: abaikan pemanggilan tanpa tanggal valid
    }

    highlightSelectedCell(dateStr);

    // Pastikan panel detail terlihat bila view menyembunyikannya.
    var panelEl = getDetailPanelEl();
    if (panelEl && panelEl.hasAttribute('hidden')) {
      panelEl.removeAttribute('hidden');
    }

    contentEl.textContent = '';

    var entry = null;
    if (typeof window !== 'undefined' && typeof window.getEntryByDate === 'function') {
      entry = window.getEntryByDate(dateStr);
    }

    if (!entry || typeof entry !== 'object') {
      // Requirement 4.5: tanggal tanpa catatan mood.
      contentEl.appendChild(
        createDetailEl('p', 'empty-state', 'Belum ada catatan mood pada tanggal ini.')
      );
      return;
    }

    // Requirement 4.4: detail lengkap entry untuk tanggal yang dipilih.
    var meta = resolveMoodMetaForDetail(entry.mood);

    contentEl.appendChild(
      createDetailEl('p', 'day-detail-emoji', meta && meta.emoji ? meta.emoji : '\u{1F4AD}')
    );

    contentEl.appendChild(
      createDetailEl('p', 'day-detail-mood-label',
        'Mood: ' + (meta && meta.label ? meta.label : entry.mood))
    );

    contentEl.appendChild(
      createDetailEl('p', 'day-detail-date-label', formatLongDateId(dateStr))
    );

    appendDetailRow(contentEl, 'Cerita:', entry.note);
    appendDetailRow(contentEl, 'Aktivitas:', entry.activities);
  }

  /**
   * Pasang delegasi klik pada #calendar-grid agar setiap render ulang bulan
   * (navigasi prev/next maupun refresh data-changed) otomatis tercakup
   * tanpa listener per sel. Idempoten: pemanggilan ulang tidak memasang
   * listener ganda. app.js (Task 6.1/6.3) boleh memanggil
   * window.initDayDetail() saat init; binding langsung di bawah menjamin
   * perilaku tetap bekerja walau init app belum memanggilnya.
   */
  function initDayDetail() {
    if (detailClickBound) {
      return;
    }

    var grid = document.getElementById('calendar-grid');
    if (!grid) {
      return;
    }

    grid.addEventListener('click', function (event) {
      var target = event.target;
      var cell = target && typeof target.closest === 'function'
        ? target.closest('button.calendar-day[data-date]')
        : null;
      if (!cell || !cell.dataset.date) {
        return;
      }
      openDayDetail(cell.dataset.date);
    });

    detailClickBound = true;
  }

  // Binding langsung saat modul diproses: script dimuat di akhir <body>
  // sehingga #calendar-grid sudah ada pada titik ini.
  if (typeof document !== 'undefined' && document.getElementById('calendar-grid')) {
    initDayDetail();
  } else if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initDayDetail);
  }

  /* ---------- Ekspor global untuk modul lain & harness pengujian ---------- */
  if (typeof window !== 'undefined') {
    window.openDayDetail = openDayDetail;
    window.initDayDetail = initDayDetail;
  }
})();
