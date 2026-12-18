/* js/mood.js */

/* ==== Task 2.3: Mutasi data (upsert/delete) + event refresh otomatis ==== */

/**
 * Simpan seluruh array entries ke LocalStorage.
 * Try/catch menyegel kegagalan penulisan (mis. kuota penuh / mode privat)
 * agar pemanggil bisa menampilkan pesan inline tanpa crash aplikasi.
 */
function persistEntries(entries) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (err) {
    console.error('Moodly: gagal menyimpan data ke LocalStorage.', err);
    throw err;
  }
}

/**
 * Upsert satu Mood Entry. Menjamin maksimal satu entry per tanggal:
 * bila sudah ada entry dengan date sama, seluruh field lama ditimpa
 * (tidak ada field basi yang tertinggal). Mood kosong atau tidak dikenal,
 * serta tanggal yang bukan string YYYY-MM-DD, ditolak dengan Error
 * TANPA menulis apa pun ke LocalStorage.
 *
 * @param {{date: string, mood: string, note?: string, activities?: string}} entry
 * @returns {object} Entry yang tersimpan (dengan updatedAt baru).
 */
function upsertEntry(entry) {
  const source = entry && typeof entry === 'object' ? entry : {};
  const moodTable = typeof MOODS !== 'undefined' ? MOODS : {};
  const mood = source.mood;

  if (!mood || typeof mood !== 'string' || !Object.prototype.hasOwnProperty.call(moodTable, mood)) {
    throw new Error('Mood wajib dipilih sebelum menyimpan catatan.');
  }

  const date = source.date;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Tanggal pencatatan harus berupa string dengan format YYYY-MM-DD.');
  }

  const stored = {
    date: date,
    mood: mood,
    note: typeof source.note === 'string' ? source.note : '',
    activities: typeof source.activities === 'string' ? source.activities : '',
    updatedAt: new Date().toISOString()
  };

  const entries = Array.isArray(getEntries()) ? getEntries() : [];
  const index = entries.findIndex(function (item) {
    return item && item.date === date;
  });

  if (index >= 0) {
    entries[index] = stored; // timpa penuh field entry lama pada tanggal sama
  } else {
    entries.push(stored);
  }

  persistEntries(entries);
  emitDataChanged();
  return stored;
}

/**
 * Hapus entry berdasarkan tanggal (YYYY-MM-DD).
 * Tidak melakukan apa pun bila tanggal tidak ditemukan.
 *
 * @param {string} dateStr
 * @returns {boolean} true bila entry dihapus, false bila tidak ditemukan.
 */
function deleteEntry(dateStr) {
  const entries = Array.isArray(getEntries()) ? getEntries() : [];
  const index = entries.findIndex(function (item) {
    return item && item.date === dateStr;
  });

  if (index < 0) {
    return false;
  }

  entries.splice(index, 1);
  persistEntries(entries);
  emitDataChanged();
  return true;
}

/**
 * Umumkan bahwa data mood berubah agar semua tampilan
 * (Dashboard, Calendar, Statistics) me-render ulang otomatis.
 */
function emitDataChanged() {
  document.dispatchEvent(new CustomEvent('moodly:data-changed'));
}

/* Ekspor global untuk modul-modul lain (calendar.js, statistics.js, app.js). */
if (typeof window !== 'undefined') {
  window.upsertEntry = upsertEntry;
  window.deleteEntry = deleteEntry;
  window.emitDataChanged = emitDataChanged;
  window.persistEntries = persistEntries;
}

/* ==== Task 2.2: Lapisan baca data dari LocalStorage ==== */

// Kunci tunggal penyimpanan Mood Entry (single source of truth).
const STORAGE_KEY = 'moodly.entries';

// Flag agar peringatan data korup hanya dicetak sekali per sesi halaman.
let storageWarned = false;

// Bentuk dasar Mood Entry yang valid untuk dibaca kembali dari penyimpanan.
function isValidEntryShape(item) {
  return Boolean(
    item &&
    typeof item === 'object' &&
    typeof item.date === 'string' &&
    typeof item.mood === 'string'
  );
}

/**
 * Membaca seluruh Mood Entry dari LocalStorage (kunci moodly.entries).
 * - JSON.parse dibungkus try/catch: data korup, kosong, atau belum ada
 *   menghasilkan array kosong, bukan crash (AC 7.1, 7.2).
 * - Nilai parsed yang bukan array juga dianggap kosong.
 * - Item yang tidak berbentuk entry ({date: string, mood: string})
 *   dibuang agar tampilan tidak menerima data tidak valid.
 * - Hasil disalin dan diurutkan menurun berdasarkan tanggal (terbaru
 *   lebih dulu) sehingga siap dipakai Journal dan Dashboard.
 *
 * @returns {Array<object>} daftar Mood Entry (boleh kosong).
 */
function getEntries() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch (err) {
    if (!storageWarned) {
      console.warn('Moodly: LocalStorage tidak dapat dibaca.', err);
      storageWarned = true;
    }
    return [];
  }

  if (raw === null || raw === '') {
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    if (!storageWarned) {
      console.warn('Moodly: data "moodly.entries" korup, diabaikan.', err);
      storageWarned = true;
    }
    return [];
  }

  if (!Array.isArray(parsed)) {
    if (!storageWarned) {
      console.warn('Moodly: data "moodly.entries" bukan array, diabaikan.');
      storageWarned = true;
    }
    return [];
  }

  return parsed
    .filter(isValidEntryShape)
    .sort(function (a, b) {
      if (a.date < b.date) return 1;
      if (a.date > b.date) return -1;
      return 0;
    });
}

/**
 * Mencari satu Mood Entry berdasarkan tanggal.
 *
 * @param {string} dateStr tanggal berformat YYYY-MM-DD.
 * @returns {object|null} entry pada tanggal tersebut, atau null bila tidak ada.
 */
function getEntryByDate(dateStr) {
  if (typeof dateStr !== 'string' || dateStr === '') {
    return null;
  }
  return getEntries().find(function (entry) {
    return entry.date === dateStr;
  }) || null;
}

/* Ekspor global lapisan baca untuk modul lain dan harness pengujian. */
if (typeof window !== 'undefined') {
  window.STORAGE_KEY = STORAGE_KEY;
  window.getEntries = getEntries;
  window.getEntryByDate = getEntryByDate;
}

/* ==== Task 2.1: konfigurasi mood dan utilitas tanggal ==== */

/*
 * Catatan urutan deklarasi: blok ini berada setelah fungsi-fungsi
 * lapisan data di atas. Referensi `MOODS` di dalam `upsertEntry`
 * dan referensi `STORAGE_KEY` di dalam `persistEntries` hanya
 * dieksekusi lewat pemanggilan fungsi SETELAH seluruh script
 * selesai diproses, sehingga tidak tersentuh temporal dead zone
 * dari deklarasi `const` ini.
 */

// Tabel konfigurasi lima kategori mood: label, emoji, skor 1-5,
// polaritas, dan warna chart. Dipakai bersama oleh mood.js,
// calendar.js, statistics.js, dan app.js.
const MOODS = {
  happy: { label: 'Happy', emoji: '😄', score: 5, polarity: 'positive', color: '#FFB5D8' },
  good: { label: 'Good', emoji: '😊', score: 4, polarity: 'positive', color: '#C9B6F3' },
  neutral: { label: 'Neutral', emoji: '😐', score: 3, polarity: 'neutral', color: '#F5E6CA' },
  sad: { label: 'Sad', emoji: '😔', score: 2, polarity: 'negative', color: '#A8D8EA' },
  angry: { label: 'Angry', emoji: '😡', score: 1, polarity: 'negative', color: '#FF9AA2' }
};

// Urutan stabil kunci mood untuk iterasi UI dan statistik.
const MOOD_KEYS = Object.keys(MOODS);

/**
 * Menghasilkan string tanggal 'YYYY-MM-DD' berbasis komponen waktu
 * lokal (getFullYear/getMonth/getDate), bukan toISOString yang bisa
 * bergeser zona waktu. Bulan dan tanggal dipadding nol dua digit.
 *
 * @param {Date} date objek tanggal (default Date baru bila kosong).
 * @returns {string} tanggal berformat YYYY-MM-DD.
 */
function formatDate(date) {
  const d = date instanceof Date ? date : new Date();
  const year = String(d.getFullYear()).padStart(4, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

/**
 * Pencarian metadata mood berdasarkan kunci.
 *
 * @param {string} key salah satu kunci MOODS (happy/good/neutral/sad/angry).
 * @returns {object|null} metadata mood, atau null bila kunci tidak dikenal.
 */
function getMoodMeta(key) {
  return MOODS[key] || null;
}

/* Ekspor global Task 2.1 untuk modul lain dan harness pengujian. */
if (typeof window !== 'undefined') {
  window.MOODS = MOODS;
  window.MOOD_KEYS = MOOD_KEYS;
  window.formatDate = formatDate;
  window.getMoodMeta = getMoodMeta;
}

/* ==== Task 3.1: Check-in view (picker emoji, form, validasi, upsert) ==== */

/*
 * State check-in pada scope modul (dipakai juga oleh loadEntryForEdit,
 * Task 3.2): mood yang sedang dipilih dan tanggal entry yang sedang
 * diedit (null saat mode tambah baru).
 */
let selectedMood = null;
let editingDate = null;

/* El bentuk tampilan disimpan setelah init agar handler tidak
 * melakukan querySelector berulang kali. */
let checkinForm = null;
let checkinPicker = null;
let checkinNoteEl = null;
let checkinActivitiesEl = null;
let checkinDateEl = null;
let checkinValidationEl = null;
let checkinCancelEditBtn = null;
let checkinFormTitleEl = null;
let checkinInitialized = false;

/**
 * Ambil elemen check-in berdasarkan id; kembalikan null bila belum ada
 * (mis. harness pengujian tanpa DOM lengkap) agar init tidak crash.
 */
function queryCheckinElements() {
  checkinForm = document.getElementById('checkin-form');
  checkinPicker = document.getElementById('mood-picker');
  checkinNoteEl = document.getElementById('checkin-note');
  checkinActivitiesEl = document.getElementById('checkin-activities');
  checkinDateEl = document.getElementById('checkin-date');
  checkinValidationEl = document.getElementById('checkin-validation');
  checkinCancelEditBtn = document.getElementById('checkin-cancel-edit');
  checkinFormTitleEl = document.getElementById('checkin-form-title');
}

/**
 * Tampilkan pesan validasi inline pada #checkin-validation.
 * Menyembunyikan kembali bila pesan kosong.
 */
function showCheckinValidation(message) {
  if (!checkinValidationEl) return;
  if (typeof message === 'string' && message !== '') {
    checkinValidationEl.textContent = message;
    checkinValidationEl.hidden = false;
  } else {
    checkinValidationEl.textContent = '';
    checkinValidationEl.hidden = true;
  }
}

/**
 * Perbarui status terpilih pada seluruh tombol mood picker:
 * kelas 'mood-option-selected' dan aria-pressed hanya aktif untuk
 * opsi yang kuncinya sama dengan mood terpilih. Memilih mood juga
 * menghapus pesan validasi yang mungkin masih tampil.
 *
 * @param {string|null} key kunci mood pada MOODS, atau null.
 */
function setSelectedMood(key) {
  selectedMood = key && MOODS[key] ? key : null;

  if (!checkinPicker) return;

  const buttons = checkinPicker.querySelectorAll('button.mood-option');
  buttons.forEach(function (btn) {
    const isActive = Boolean(selectedMood) && btn.dataset.mood === selectedMood;
    btn.classList.toggle('mood-option-selected', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });

  if (selectedMood) {
    showCheckinValidation('');
  }
}

/**
 * Mood yang sedang dipilih pada form check-in (null bila belum ada).
 * Dipakai harness pengujian dan alur edit (Task 3.2).
 */
function getSelectedMood() {
  return selectedMood;
}

/**
 * Tanggal entry yang sedang diedit (null bila mode tambah baru).
 */
function getEditingDate() {
  return editingDate;
}

/**
 * Kembalikan form check-in ke kondisi awal: tanpa mood terpilih,
 * catatan/aktivitas kosong, tanggal kembali ke hari ini, mode edit
 * ditinggalkan, dan tombol batal-edit disembunyikan.
 */
function resetCheckinForm() {
  setSelectedMood(null);
  if (checkinNoteEl) checkinNoteEl.value = '';
  if (checkinActivitiesEl) checkinActivitiesEl.value = '';
  if (checkinDateEl) {
    checkinDateEl.value = formatDate(new Date());
    checkinDateEl.max = formatDate(new Date());
  }
  editingDate = null;
  if (checkinCancelEditBtn) checkinCancelEditBtn.hidden = true;
  if (checkinFormTitleEl) {
    checkinFormTitleEl.textContent = 'Catat suasana hati kamu hari ini.';
  }
  showCheckinValidation('');
}

/**
 * Render lima tombol mood (emoji + label) dari MOOD_KEYS ke dalam
 * #mood-picker. Menggunakan createElement/textContent sehingga tidak
 * ada data yang disisipkan sebagai HTML mentah.
 */
function renderMoodPicker() {
  if (!checkinPicker) return;

  checkinPicker.textContent = '';

  MOOD_KEYS.forEach(function (key) {
    const meta = MOODS[key];
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'mood-option';
    option.dataset.mood = key;
    option.setAttribute('aria-pressed', 'false');
    option.setAttribute('aria-label', 'Pilih mood ' + meta.label);

    const emoji = document.createElement('span');
    emoji.className = 'mood-option-emoji';
    emoji.textContent = meta.emoji;

    const label = document.createElement('span');
    label.className = 'mood-option-label';
    label.textContent = meta.label;

    option.appendChild(emoji);
    option.appendChild(label);

    option.addEventListener('click', function () {
      setSelectedMood(key);
    });

    checkinPicker.appendChild(option);
  });
}

/**
 * Handler submit form check-in:
 * - Mood belum dipilih → pesan inline + fokus picker, data tidak ditulis.
 * - Tanggal kosong → fallback ke hari ini (formatDate).
 * - Mood/tanggal tidak valid → Error dari upsertEntry ditampilkan inline.
 * - Sukses → form dikosongkan; perenderan ulang tampilan lain ditangani
 *   listener moodly:data-changed pada app.js (Task 6.3).
 */
function handleCheckinSubmit(event) {
  event.preventDefault();

  if (!selectedMood) {
    showCheckinValidation('Pilih salah satu mood dulu ya 🙂');
    if (checkinPicker) checkinPicker.focus();
    return;
  }

  let dateValue = '';
  if (checkinDateEl) {
    dateValue = typeof checkinDateEl.value === 'string' ? checkinDateEl.value.trim() : '';
  }
  if (dateValue === '') {
    dateValue = formatDate(new Date());
  }

  const entry = {
    date: dateValue,
    mood: selectedMood,
    note: checkinNoteEl && typeof checkinNoteEl.value === 'string' ? checkinNoteEl.value.trim() : '',
    activities:
      checkinActivitiesEl && typeof checkinActivitiesEl.value === 'string'
        ? checkinActivitiesEl.value.trim()
        : ''
  };

  try {
    upsertEntry(entry);
  } catch (err) {
    showCheckinValidation(
      err && err.message ? err.message : 'Gagal menyimpan catatan mood.'
    );
    return;
  }

  resetCheckinForm();
}

/**
 * Inisialisasi tampilan Mood Check-in. Dipanggil sekali saat aplikasi
 * dimulai:
 * - merender picker lima emoji mood,
 * - mengisi tanggal default hari ini dan batas maksimal hari ini,
 * - memasang handler submit form.
 * Aman dipanggil lebih dari sekali (guard checkinInitialized).
 */
function initCheckInView() {
  queryCheckinElements();

  if (!checkinForm || !checkinPicker) {
    return;
  }

  if (!checkinInitialized) {
    checkinInitialized = true;

    renderMoodPicker();

    if (checkinDateEl) {
      const todayStr = formatDate(new Date());
      if (!checkinDateEl.value) {
        checkinDateEl.value = todayStr;
      }
      checkinDateEl.max = todayStr;
    }

    checkinForm.addEventListener('submit', handleCheckinSubmit);
  }
}

/* Ekspor global Task 3.1 untuk app.js, alur edit (Task 3.2), dan harness. */
if (typeof window !== 'undefined') {
  window.initCheckInView = initCheckInView;
  window.setSelectedMood = setSelectedMood;
  window.getSelectedMood = getSelectedMood;
  window.getEditingDate = getEditingDate;
  window.resetCheckinForm = resetCheckinForm;
  window.renderMoodPicker = renderMoodPicker;
}

/* ==== Task 3.2: loadEntryForEdit — muat entry terpilih ke form check-in ==== */

/*
 * Alur edit (AC 3.2): tombol Edit pada kartu Journal memanggil
 * loadEntryForEdit(entry) → form check-in terisi data entry lama,
 * aplikasi berpindah ke tampilan check-in, lalu User memperbarui dan
 * menyimpan. Penyimpanan tetap melalui handler submit Task 3.1 yang
 * memanggil upsertEntry: karena tanggal tidak berubah, entry lama
 * pada tanggal yang sama tertimpa (satu entry per tanggal), lalu
 * resetCheckinForm() mengembalikan mode tambah baru.
 */

// Penanda agar tombol batal-edit hanya di-bind sekali per halaman.
let cancelEditBound = false;

/**
 * Pasang listener tombol #checkin-cancel-edit (idempoten):
 * membatalkan mode edit dengan resetCheckinForm() lalu mengarahkan
 * pengguna kembali ke tampilan Journal.
 */
function bindCancelEditButton() {
  if (cancelEditBound) {
    return;
  }
  if (!checkinCancelEditBtn) {
    queryCheckinElements();
  }
  if (!checkinCancelEditBtn) {
    return;
  }

  cancelEditBound = true;

  checkinCancelEditBtn.addEventListener('click', function () {
    resetCheckinForm();
    if (typeof window.switchView === 'function') {
      window.switchView('journal');
    }
  });
}

/**
 * Muat satu Mood Entry ke form check-in untuk diedit (AC 3.2).
 * - Menolak payload tidak valid (bukan object / tanpa date) tanpa
 *   mengubah state form apa pun.
 * - Mengisi tanggal, catatan, dan aktivitas; memilih mood entry pada
 *   picker lewat setSelectedMood.
 * - Menampilkan mode edit: judul form menyebut tanggal entry dan
 *   tombol Batal Edit diperlihatkan.
 * - Berpindah ke tampilan check-in via window.switchView bila
 *   tersedia, lalu memfokuskan textarea catatan.
 *
 * @param {{date: string, mood: string, note?: string, activities?: string}} entry
 * @returns {boolean} true bila form berhasil diisi, false bila entry tidak valid.
 */
function loadEntryForEdit(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.date !== 'string' || entry.date === '') {
    return false;
  }

  // Pastikan referensi elemen sudah tersedia (initCheckInView mungkin
  // belum pernah dipanggil, mis. pada harness pengujian).
  if (!checkinForm) {
    queryCheckinElements();
  }

  // Tandai mode edit: tanggal inilah kunci upsert saat disimpan ulang.
  editingDate = entry.date;

  if (checkinDateEl) {
    checkinDateEl.value = entry.date;
  }
  if (checkinNoteEl) {
    checkinNoteEl.value = typeof entry.note === 'string' ? entry.note : '';
  }
  if (checkinActivitiesEl) {
    checkinActivitiesEl.value = typeof entry.activities === 'string' ? entry.activities : '';
  }

  // Pilih mood entry pada picker; mood tidak dikenal dibiarkan kosong
  // agar validasi submit (Task 2.3/3.1) tetap menjaga data.
  const moodSetter = typeof setSelectedMood === 'function'
    ? setSelectedMood
    : (typeof window.setSelectedMood === 'function' ? window.setSelectedMood : null);
  if (moodSetter) {
    moodSetter(entry.mood);
  }

  // Mode edit: judul menyebut tanggal, tombol batal diperlihatkan,
  // pesan validasi lama disembunyikan.
  if (checkinFormTitleEl) {
    checkinFormTitleEl.textContent = 'Edit Catatan Mood — ' + entry.date;
  }
  bindCancelEditButton();
  if (checkinCancelEditBtn) {
    checkinCancelEditBtn.hidden = false;
  }
  showCheckinValidation('');

  // Arahkan pengguna ke tampilan check-in untuk memperbarui entry.
  if (typeof window.switchView === 'function') {
    window.switchView('checkin');
  }

  // Fokuskan catatan setelah tampilan aktif agar pengguna langsung
  // bisa melanjutkan menulis; textarea butuh satu tick layout.
  if (checkinNoteEl && typeof checkinNoteEl.focus === 'function') {
    setTimeout(function () {
      try {
        checkinNoteEl.focus();
      } catch (err) {
        /* elemen sudah tidak ada; abaikan */
      }
    }, 0);
  }

  return true;
}

/* Ekspor global Task 3.2 untuk renderJournalList (Task 3.3) dan harness. */
if (typeof window !== 'undefined') {
  window.loadEntryForEdit = loadEntryForEdit;
  window.bindCancelEditButton = bindCancelEditButton;
}

/* ==== Task 3.3: renderJournalList — daftar kartu Mood Journal ==== */

/*
 * Alur Journal (AC 3.1): seluruh Mood Entry ditampilkan sebagai kartu
 * berisi emoji, tanggal, isi jurnal, dan aktivitas, plus tombol Edit
 * dan Hapus per kartu. Pesan kosong (belum ada entry / tidak ada hasil
 * pencarian) ditampilkan pada #journal-empty.
 *
 * Pembuatan elemen memakai createElement/textContent sehingga isi
 * jurnal pengguna tidak pernah disisipkan sebagai HTML mentah (XSS-safe).
 *
 * Catatan alur tombol:
 * - TODO (Task 3.4): tombol Hapus membuka modal konfirmasi kustom
 *   lalu memanggil deleteEntry setelah konfirmasi.
 * - TODO (Task 3.5): pencarian memfilter via filterEntries; tombol Edit
 *   memanggil window.loadEntryForEdit(entry) melalui listener delegated.
 * Pemanggilan render dipicu ulang oleh event moodly:data-changed
 * (listener level aplikasi, Task 6.3).
 */

// Penanda agar initJournalView hanya memasang listener pencarian sekali.
let journalInitialized = false;

// Referensi elemen Journal yang dipakai lintas render.
let journalListEl = null;
let journalEmptyEl = null;
let journalSearchEl = null;

/**
 * Ambil referensi elemen tampilan Journal (idempoten, aman saat DOM
 * belum lengkap seperti pada harness pengujian).
 */
function queryJournalElements() {
  if (!journalListEl) journalListEl = document.getElementById('journal-list');
  if (!journalEmptyEl) journalEmptyEl = document.getElementById('journal-empty');
  if (!journalSearchEl) journalSearchEl = document.getElementById('journal-search');
}

/**
 * Filter Mood Entry berdasarkan kata kunci pencarian (fungsi MURNI).
 * - FilterText kosong/null/undefined → mengembalikan `entries` apa adanya.
 * - Selain itu → mengembalikan array baru berisi entry yang memuat
 *   kata kunci (substring, case-insensitive, sudah di-trim) pada
 *   teks jurnal (note), aktivitas, atau label mood (MOODS via getMoodMeta).
 *
 * @param {Array<object>} entries daftar entry sumber.
 * @param {string|null|undefined} filterText kata kunci pencarian.
 * @returns {Array<object>} entry yang cocok (atau entries bila tanpa filter).
 */
function filterEntries(entries, filterText) {
  const source = Array.isArray(entries) ? entries : [];

  const raw = typeof filterText === 'string' ? filterText : '';
  const needle = raw.trim().toLowerCase();
  if (needle === '') {
    return source;
  }

  return source.filter(function (entry) {
    if (!entry || typeof entry !== 'object') return false;

    const note = typeof entry.note === 'string' ? entry.note.toLowerCase() : '';
    const activities =
      typeof entry.activities === 'string' ? entry.activities.toLowerCase() : '';

    const meta = typeof getMoodMeta === 'function' ? getMoodMeta(entry.mood) : null;
    const moodLabel = meta && typeof meta.label === 'string' ? meta.label.toLowerCase() : '';

    return (
      note.indexOf(needle) !== -1 ||
      activities.indexOf(needle) !== -1 ||
      moodLabel.indexOf(needle) !== -1
    );
  });
}

/**
 * Nilai kata kunci pencarian Journal saat ini ('' bila belum ada input).
 */
function currentSearchValue() {
  queryJournalElements();
  if (journalSearchEl && typeof journalSearchEl.value === 'string') {
    return journalSearchEl.value;
  }
  return '';
}

/**
 * Bangun satu elemen teks berlabel (mis. "Aktivitas: ngopi").
 *
 * @param {string} className kelas CSS untuk paragraf.
 * @param {string} label teks label di awal baris.
 * @param {string} value isi teks setelah label.
 * @returns {HTMLParagraphElement}
 */
function createJournalTextRow(className, label, value) {
  const row = document.createElement('p');
  row.className = className;

  const labelSpan = document.createElement('strong');
  labelSpan.className = 'journal-row-label';
  labelSpan.textContent = label + ': ';

  row.appendChild(labelSpan);
  row.appendChild(document.createTextNode(value));
  return row;
}

/**
 * Bangun satu tombol aksi kartu Journal (Edit/Hapus).
 * Handler klik SENGAJA tidak dipasang di sini — alur Edit dan modal
 * konfirmasi Hapus diikat oleh tugas 3.4/3.5 (listener delegated).
 *
 * @param {object} entry Mood Entry pemilik kartu.
 * @param {string} actionLabel 'Edit' atau 'Hapus'.
 * @param {string} btnClass kelas tombol ('btn-ghost' / 'btn-delete').
 * @returns {HTMLButtonElement}
 */
function createJournalActionButton(entry, actionLabel, btnClass) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-sm ' + btnClass;
  btn.dataset.date = entry.date;
  btn.dataset.action = actionLabel === 'Edit' ? 'edit' : 'delete';
  btn.setAttribute('aria-label', actionLabel + ' catatan ' + entry.date);
  btn.textContent = actionLabel;
  return btn;
}

/**
 * Bangun satu kartu Journal (article.journal-card) untuk sebuah entry.
 *
 * @param {object} entry Mood Entry {date, mood, note?, activities?}.
 * @returns {HTMLElement} elemen <article class="journal-card">.
 */
function createJournalCard(entry) {
  const meta = (typeof getMoodMeta === 'function' ? getMoodMeta(entry.mood) : null) || null;
  const emoji = meta ? meta.emoji : '💭';
  const moodLabel = meta ? meta.label : entry.mood;

  const card = document.createElement('article');
  card.className = 'journal-card';
  card.dataset.date = entry.date;

  // Header: emoji + tanggal + pill label mood.
  const header = document.createElement('div');
  header.className = 'journal-card-header';

  const emojiEl = document.createElement('span');
  emojiEl.className = 'journal-card-emoji';
  emojiEl.textContent = emoji;

  const headerText = document.createElement('div');
  headerText.className = 'journal-card-header-text';

  const dateEl = document.createElement('span');
  dateEl.className = 'journal-card-date';
  dateEl.textContent = entry.date; // YYYY-MM-DD: konsisten dengan kunci storage.

  const moodEl = document.createElement('span');
  moodEl.className = 'journal-card-mood';
  moodEl.textContent = moodLabel;

  headerText.appendChild(dateEl);
  headerText.appendChild(moodEl);

  header.appendChild(emojiEl);
  header.appendChild(headerText);
  card.appendChild(header);

  // Isi jurnal (selalu ada; teks kosong bila tidak diisi).
  const note = typeof entry.note === 'string' ? entry.note : '';
  card.appendChild(createJournalTextRow('journal-note', 'Cerita', note));

  // Aktivitas hanya ditampilkan bila tidak kosong.
  const activities = typeof entry.activities === 'string' ? entry.activities.trim() : '';
  if (activities !== '') {
    card.appendChild(createJournalTextRow('journal-activities', 'Aktivitas', activities));
  }

  // Aksi per kartu. Tombol Hapus dan Edit diikat oleh listener delegated
  // pada #journal-list yang dipasang initDeleteModal() (Task 3.4):
  // Hapus → openDeleteModal(date) → modal konfirmasi → deleteEntry;
  // Edit → window.loadEntryForEdit(entry) (alur Task 3.2).
  const actions = document.createElement('div');
  actions.className = 'journal-actions';
  actions.appendChild(createJournalActionButton(entry, 'Edit', 'btn-ghost'));
  actions.appendChild(createJournalActionButton(entry, 'Hapus', 'btn-delete'));
  card.appendChild(actions);

  return card;
}

/**
 * Render seluruh kartu Mood Journal ke #journal-list (AC 3.1).
 *
 * @param {string} [filterText] kata kunci pencarian; kosong berarti tanpa filter.
 * @returns {number} jumlah kartu yang dirender.
 */
function renderJournalList(filterText) {
  queryJournalElements();

  const entries = Array.isArray(getEntries()) ? getEntries() : [];
  const visible = filterEntries(entries, filterText);

  // Kosongkan kontainer dengan aman (hapus anak satu per satu).
  if (journalListEl) {
    while (journalListEl.firstChild) {
      journalListEl.removeChild(journalListEl.firstChild);
    }
  }

  if (visible.length === 0) {
    // Sembunyikan list, tampilkan pesan kosong sesuai konteks pencarian.
    if (journalListEl) journalListEl.hidden = true;
    if (journalEmptyEl) {
      const filtering =
        typeof filterText === 'string' && filterText.trim() !== '';
      journalEmptyEl.textContent = filtering
        ? 'Tidak ada catatan mood yang cocok dengan pencarian.'
        : 'Belum ada catatan mood. Mulai dengan menekan tombol Tambah Mood.';
      journalEmptyEl.hidden = false;
    }
    return 0;
  }

  if (journalEmptyEl) journalEmptyEl.hidden = true;
  if (journalListEl) journalListEl.hidden = false;

  if (journalListEl) {
    const fragment = document.createDocumentFragment();
    visible.forEach(function (entry) {
      fragment.appendChild(createJournalCard(entry));
    });
    journalListEl.appendChild(fragment);
  }

  return visible.length;
}

/**
 * Inisialisasi tampilan Journal (idempoten): render awal daftar kartu
 * memakai nilai pencarian saat ini. Listener input pencarian untuk
 * filter langsung dipasang pada lingkup tugas 3.5.
 */
function initJournalView() {
  queryJournalElements();

  if (!journalInitialized) {
    journalInitialized = true;
    // Pasang listener modal hapus + delegated tombol Edit/Hapus kartu
    // Journal (Task 3.4). Idempoten dan aman saat elemen belum lengkap.
    if (typeof initDeleteModal === 'function') {
      initDeleteModal();
    }
    // Task 3.5: listener pencarian jurnal (input) memfilter daftar kartu.
    initJournalSearch();
  }

  renderJournalList(currentSearchValue());
}

/* Ekspor global Task 3.3 untuk app.js, alur 3.4/3.5, dan harness pengujian. */
if (typeof window !== 'undefined') {
  window.filterEntries = filterEntries;
  window.renderJournalList = renderJournalList;
  window.initJournalView = initJournalView;
}

/* ==== Task 3.4: alur hapus dengan modal konfirmasi kustom + wiring tombol kartu Journal ==== */

/*
 * AC 3.3 & 3.4: klik tombol Hapus pada kartu Journal membuka modal
 * konfirmasi kustom (#modal-overlay / #delete-modal) — bukan confirm()
 * bawaan browser. Konfirmasi memanggil deleteEntry(pendingDeleteDate);
 * tombol Batal (atau klik backdrop / tekan Escape) menutup modal tanpa
 * mengubah data apa pun. Render ulang tampilan lain pasca penghapusan
 * ditangani listener `moodly:data-changed` level aplikasi (app.js).
 *
 * Bagian ini juga memasang listener klik delegated pada #journal-list:
 * tombol data-action="delete" membuka modal hapus, dan tombol
 * data-action="edit" memanggil window.loadEntryForEdit(entry) —
 * melengkapi TODO wiring Task 3.3 pada titik yang sama (delegated).
 * Pencarian jurnal tetap milik Task 3.5.
 */

// Tanggal entry yang sedang menunggu konfirmasi hapus (null saat modal tertutup).
let pendingDeleteDate = null;

// Penanda agar listener modal + journal-list hanya dipasang sekali.
let deleteModalInitialized = false;

// Referensi elemen modal (di-query sekali saat init).
let modalOverlayEl = null;
let modalTextEl = null;
let modalConfirmBtn = null;
let modalCancelBtn = null;

/**
 * Ambil referensi elemen modal konfirmasi hapus dari DOM.
 * Aman dipanggil berulang (idempoten); elemen yang hilang dibiarkan null
 * sehingga fungsi-fungsi modal tidak crash pada harness tanpa DOM lengkap.
 */
function queryDeleteModalElements() {
  if (!modalOverlayEl) modalOverlayEl = document.getElementById('modal-overlay');
  if (!modalTextEl) modalTextEl = document.getElementById('modal-text');
  if (!modalConfirmBtn) modalConfirmBtn = document.getElementById('modal-confirm');
  if (!modalCancelBtn) modalCancelBtn = document.getElementById('modal-cancel');
}

/**
 * Buka modal konfirmasi hapus untuk entry pada tanggal tertentu (AC 3.3).
 * - Menolak dateStr tidak valid tanpa membuka modal.
 * - Entry tidak ditemukan → modal tetap dibuka dengan pesan generik
 *   (state konsisten), namun konfirmasi tidak akan menghapus apa pun.
 * - Pesan (#modal-text) memuat emoji, label mood, dan tanggal entry.
 * - Overlay ditampilkan (hidden dihapus) dan fokus pindah ke tombol Batal
 *   agar pengguna tidak bisa menghapus secara tidak sengaja.
 *
 * @param {string} dateStr tanggal YYYY-MM-DD entry yang akan dihapus.
 */
function openDeleteModal(dateStr) {
  if (typeof dateStr !== 'string' || dateStr === '') {
    return;
  }

  queryDeleteModalElements();

  const entry = (typeof getEntryByDate === 'function' ? getEntryByDate(dateStr) : null) ||
    (typeof window.getEntryByDate === 'function' ? window.getEntryByDate(dateStr) : null);

  pendingDeleteDate = dateStr;

  if (modalTextEl) {
    let message = 'Hapus catatan mood ' + dateStr + '? Tindakan ini tidak bisa dibatalkan.';
    if (entry) {
      const meta = (typeof getMoodMeta === 'function' ? getMoodMeta(entry.mood) : null) ||
        (typeof window.getMoodMeta === 'function' ? window.getMoodMeta(entry.mood) : null);
      const emoji = meta ? meta.emoji : '💭';
      const label = meta ? meta.label : entry.mood;
      message = 'Hapus catatan mood ' + emoji + ' ' + label + ' pada ' + dateStr +
        '? Tindakan ini tidak bisa dibatalkan.';
    }
    modalTextEl.textContent = message;
  }

  if (modalOverlayEl) {
    modalOverlayEl.hidden = false;
  }

  // Fokuskan tombol Batal: pilihan paling aman saat modal terbuka.
  if (modalCancelBtn && typeof modalCancelBtn.focus === 'function') {
    try {
      modalCancelBtn.focus();
    } catch (err) {
      /* elemen belum bisa difokus; abaikan */
    }
  }
}

/**
 * Tutup modal konfirmasi hapus tanpa mengubah data apa pun (AC 3.4:
 * tombol Batal / klik backdrop / Escape hanya menutup modal).
 * State tanggal tertunda dibersihkan agar konfirmasi telat tidak
 * pernah menghapus entry yang salah.
 */
function closeDeleteModal() {
  queryDeleteModalElements();
  if (modalOverlayEl) {
    modalOverlayEl.hidden = true;
  }
  pendingDeleteDate = null;
}

/**
 * Konfirmasi penghapusan dari modal (AC 3.4):
 * - Tanpa tanggal tertunda → cukup tutup modal.
 * - deleteEntry(pendingDeleteDate) dipanggil dalam try/catch; kegagalan
 *   dicatat lewat console.warn dan modal tetap ditutup dengan aman.
 * - Setelah mutasi berhasil, event moodly:data-changed (dari deleteEntry)
 *   memicu render ulang seluruh tampilan lewat listener app.js.
 */
function confirmDeleteEntry() {
  if (pendingDeleteDate === null) {
    closeDeleteModal();
    return;
  }

  const dateToDelete = pendingDeleteDate;

  try {
    if (typeof deleteEntry === 'function') {
      deleteEntry(dateToDelete);
    } else if (typeof window.deleteEntry === 'function') {
      window.deleteEntry(dateToDelete);
    }
  } catch (err) {
    console.warn('Moodly: gagal menghapus catatan mood.', err);
  }

  closeDeleteModal();
}

/**
 * Pasang seluruh listener alur hapus + wiring tombol kartu Journal
 * (idempoten lewat flag deleteModalInitialized):
 * - #modal-confirm  → confirmDeleteEntry()
 * - #modal-cancel   → closeDeleteModal()
 * - klik backdrop #modal-overlay (target === overlay) → closeDeleteModal()
 * - Escape saat modal terbuka → closeDeleteModal()
 * - delegated klik pada #journal-list:
 *     button[data-action="delete"] → openDeleteModal(dataset.date)
 *     button[data-action="edit"]   → window.loadEntryForEdit(entry)
 *   (wiring tombol Edit/Hapus kartu Journal, melengkapi Task 3.3.)
 */
function initDeleteModal() {
  queryDeleteModalElements();

  if (deleteModalInitialized) {
    return;
  }

  const journalList = document.getElementById('journal-list');
  if (!modalConfirmBtn && !modalCancelBtn && !journalList) {
    // DOM belum siap (mis. harness pengujian) — coba lagi nanti.
    return;
  }

  deleteModalInitialized = true;

  if (modalConfirmBtn) {
    modalConfirmBtn.addEventListener('click', confirmDeleteEntry);
  }
  if (modalCancelBtn) {
    modalCancelBtn.addEventListener('click', closeDeleteModal);
  }
  if (modalOverlayEl) {
    modalOverlayEl.addEventListener('click', function (event) {
      if (event.target === modalOverlayEl) {
        closeDeleteModal();
      }
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && pendingDeleteDate !== null) {
      closeDeleteModal();
    }
  });

  if (journalList) {
    journalList.addEventListener('click', function (event) {
      const button = event.target.closest('button[data-action]');
      if (!button || !journalList.contains(button)) {
        return;
      }

      const action = button.dataset.action;
      const date = button.dataset.date;

      if (action === 'delete') {
        openDeleteModal(date);
        return;
      }

      if (action === 'edit') {
        const entry = (typeof getEntryByDate === 'function' ? getEntryByDate(date) : null) ||
          (typeof window.getEntryByDate === 'function' ? window.getEntryByDate(date) : null);
        if (entry && typeof window.loadEntryForEdit === 'function') {
          window.loadEntryForEdit(entry);
        }
      }
    });
  }
}

/* Ekspor global Task 3.4 untuk app.js (init defensif) dan harness pengujian. */
if (typeof window !== 'undefined') {
  window.openDeleteModal = openDeleteModal;
  window.closeDeleteModal = closeDeleteModal;
  window.confirmDeleteEntry = confirmDeleteEntry;
  window.initDeleteModal = initDeleteModal;
}

/*
 * Skrip dimuat di akhir <body>, sehingga DOM sudah lengkap saat blok ini
 * berjalan; pemanggilan langsung tetap dibungkus try/catch agar lingkungan
 * tanpa DOM (mis. harness Node) tidak crash. app.js juga boleh memanggil
 * window.initDeleteModal() secara defensif — fungsi ini idempoten.
 */
try {
  initDeleteModal();
} catch (err) {
  console.warn('Moodly: initDeleteModal tertunda.', err);
}

/* ==== Task 3.5: listener pencarian Journal (filter kata kunci) ==== */

/*
 * AC 3.5: input pencarian #journal-search memfilter Mood Entry secara
 * langsung berdasarkan kecocokan kata kunci pada teks jurnal (note),
 * aktivitas, atau label mood. Pencocokan substring case-insensitive sudah
 * diimplementasikan oleh fungsi murni filterEntries (Task 3.3), dan
 * renderJournalList(filterText) memanggilnya secara internal — jadi
 * listener di sini cukup meneruskan nilai input terbaru ke render ulang.
 */

// Penanda agar listener 'input' pencarian hanya dipasang sekali per halaman.
let journalSearchBound = false;

// Timer debounce kecil (~150ms) untuk render ulang saat pengguna mengetik.
let journalSearchDebounceTimer = null;

/**
 * Pasang listener pencarian Journal pada #journal-search (idempoten):
 * - Event 'input' menangkap setiap perubahan nilai (ketik, hapus, clear).
 * - Render ulang di-debounce ~150ms agar pengguna bisa mengetik beberapa
 *   karakter tanpa me-render ulang daftar kartu pada setiap keystroke;
 *   nilai pencarian DIBACA SAAT TIMER BERJALAN (bukan saat event) sehingga
 *   hasil filter selalu memakai teks termutakhir.
 * - filterEntries (note/aktivitas/label mood, substring case-insensitive)
 *   dipanggil oleh renderJournalList(input.value) secara internal.
 * - Elemen hilang/tidak ada (mis. harness tanpa DOM lengkap) membuat
 *   fungsi ini no-op tanpa throw.
 *
 * @returns {boolean} true bila listener berhasil dipasang, false bila tidak.
 */
function initJournalSearch() {
  try {
    queryJournalElements();

    if (journalSearchBound) {
      return true;
    }

    if (!journalSearchEl) {
      return false;
    }

    journalSearchBound = true;

    journalSearchEl.addEventListener('input', function () {
      if (journalSearchDebounceTimer !== null) {
        clearTimeout(journalSearchDebounceTimer);
      }

      journalSearchDebounceTimer = setTimeout(function () {
        journalSearchDebounceTimer = null;
        renderJournalList(currentSearchValue());
      }, 150);
    });

    return true;
  } catch (err) {
    console.warn('Moodly: listener pencarian Journal gagal dipasang.', err);
    return false;
  }
}

/* Ekspor global Task 3.5 untuk harness pengujian dan pemanggil defensif app.js. */
if (typeof window !== 'undefined') {
  window.initJournalSearch = initJournalSearch;
}

/*
 * Pemanggilan langsung terjaga: skrip dimuat di akhir <body>, jadi
 * #journal-search sudah ada saat blok ini berjalan; tetap dibungkus
 * try/catch agar lingkungan tanpa DOM tidak crash dan binding tetap
 * terjadi walau urutan init pada app.js berubah (fungsi idempoten).
 */
try {
  initJournalSearch();
} catch (err) {
  console.warn('Moodly: initJournalSearch tertunda.', err);
}
