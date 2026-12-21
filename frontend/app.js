'use strict';

/**
 * Konfigurasi aplikasi pendaftaran desa.
 * Ganti nilai WEBHOOK_URL dengan URL Web App hasil deployment Google Apps Script.
 */
const APP_CONFIG = {
  WEBHOOK_URL: 'https://script.google.com/macros/s/AKfycbznr-EzTtgVbx6grNiWMT1D7yXHO-xmC5bcWLhl_1l3XEPFGMfzuw-5TKQMR1Zw6w8/exec',
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10 MB
  ALLOWED_EXTENSIONS: ['jpg', 'jpeg', 'png', 'pdf'],
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'],
  REQUEST_TIMEOUT_MS: 90000,
};

/**
 * Data resmi wilayah Kabupaten Mamuju Tengah (5 Kecamatan, 54 Desa).
 */
const WILAYAH_MAMUJU_TENGAH = {
  Tobadak: [
    'Bambadaru',
    'Batu Parigi',
    'Mahahe',
    'Palongaan',
    'Saloadak',
    'Sejati',
    'Sulobaja',
    'Tobadak',
  ],
  Topoyo: [
    'Bambamanurung',
    'Budong-Budong',
    'Kabubu',
    'Pangalloang',
    'Paraili',
    'Salulekbo',
    'Salupangkang',
    'Salupangkang IV',
    'Sinabatta',
    'Tabolang',
    'Tangkou',
    'Tappilina',
    'Topoyo',
    'Tumbu',
    'Waeputeh',
  ],
  'Budong-Budong': [
    'Babana',
    'Barakkang',
    'Bojo',
    'Kire',
    'Lembah Hada',
    'Lumu',
    'Pasapa',
    'Pontanakayang',
    'Salogatta',
    'Salumanurung',
    'Tinali',
  ],
  Karossa: [
    'Benggaulu',
    'Kadaila',
    'Kambunong',
    'Karossa',
    'Kayu Calla',
    'Lara',
    'Lembah Hopo',
    'Salubiro',
    'Sanjango',
    'Suka Maju',
    'Tasokko',
  ],
  Pangale: [
    'Kombiling',
    'Kuo',
    'Lamba-lamba',
    'Lemo-Lemo',
    'Pangale',
    'Polo Camba',
    'Polo Lereng',
    'Polo Pangale',
    'Sartanamaju',
  ],
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PHONE_FIELDS = [
  { key: 'hpKepalaDesa', label: 'No. HP Kepala Desa' },
  { key: 'hpPendamping', label: 'No. HP Pendamping (Sekretaris)' },
  { key: 'hpOperator', label: 'No. HP Operator' },
];

const state = {
  selectedFile: null,
  previewObjectUrl: null,
  isSubmitting: false,
  isUploadingProof: false,
  savedContractTarget: null,
  activePreviewValues: null,
  activePreviewDesa: '',
};

const elements = {
  form: document.getElementById('registrationForm'),
  statusAlert: document.getElementById('statusAlert'),
  kecamatan: document.getElementById('kecamatan'),
  namaDesa: document.getElementById('namaDesa'),
  desaCountHint: document.getElementById('desaCountHint'),
  kepalaDesa: document.getElementById('kepalaDesa'),
  hpKepalaDesa: document.getElementById('hpKepalaDesa'),
  alamatKantor: document.getElementById('alamatKantor'),
  emailDesa: document.getElementById('emailDesa'),
  namaPendamping: document.getElementById('namaPendamping'),
  hpPendamping: document.getElementById('hpPendamping'),
  namaOperator: document.getElementById('namaOperator'),
  hpOperator: document.getElementById('hpOperator'),
  accountNumberText: document.getElementById('accountNumberText'),
  copyAccountBtn: document.getElementById('copyAccountBtn'),
  buktiTransfer: document.getElementById('buktiTransfer'),
  dropzone: document.getElementById('dropzone'),
  filePreviewCard: document.getElementById('filePreviewCard'),
  filePreviewThumb: document.getElementById('filePreviewThumb'),
  filePreviewName: document.getElementById('filePreviewName'),
  filePreviewMeta: document.getElementById('filePreviewMeta'),
  removeFileBtn: document.getElementById('removeFileBtn'),
  submitBtn: document.getElementById('submitBtn'),
  // Contract fields & controls
  nomorDesa: document.getElementById('nomorDesa'),
  nomorPenyedia: document.getElementById('nomorPenyedia'),
  tanggalPerjanjian: document.getElementById('tanggalPerjanjian'),
  tempatPerjanjian: document.getElementById('tempatPerjanjian'),
  jabatanPihakPertama: document.getElementById('jabatanPihakPertama'),
  dasarSkPihakPertama: document.getElementById('dasarSkPihakPertama'),
  nomorSkPihakPertama: document.getElementById('nomorSkPihakPertama'),
  tanggalSkPihakPertama: document.getElementById('tanggalSkPihakPertama'),
  tahunAnggaran: document.getElementById('tahunAnggaran'),
  nomorPerdes: document.getElementById('nomorPerdes'),
  namaKegiatan: document.getElementById('namaKegiatan'),
  kodeRekening: document.getElementById('kodeRekening'),
  sumberDana: document.getElementById('sumberDana'),
  nomorDpa: document.getElementById('nomorDpa'),
  tanggalDpa: document.getElementById('tanggalDpa'),
  ketentuanPengadaan: document.getElementById('ketentuanPengadaan'),
  nomorNegosiasi: document.getElementById('nomorNegosiasi'),
  tanggalNegosiasi: document.getElementById('tanggalNegosiasi'),
  tanggalMulai: document.getElementById('tanggalMulai'),
  jadwalPersiapan: document.getElementById('jadwalPersiapan'),
  tanggalBimtek: document.getElementById('tanggalBimtek'),
  lokasiBimtek: document.getElementById('lokasiBimtek'),
  tanggalLayananMulai: document.getElementById('tanggalLayananMulai'),
  tanggalLayananSelesai: document.getElementById('tanggalLayananSelesai'),
  tanggalPemeriksaanAkhir: document.getElementById('tanggalPemeriksaanAkhir'),
  previewContractBtn: document.getElementById('previewContractBtn'),
  downloadDocxBtn: document.getElementById('downloadDocxBtn'),
  contractModal: document.getElementById('contractModal'),
  contractModalBackdrop: document.getElementById('contractModalBackdrop'),
  closeContractModalBtn: document.getElementById('closeContractModalBtn'),
  modalDownloadDocxBtn: document.getElementById('modalDownloadDocxBtn'),
  printContractBtn: document.getElementById('printContractBtn'),
  contractPreviewDocument: document.getElementById('contractPreviewDocument'),
  // 2-Step Proof Section controls
  proofSection: document.getElementById('proofSection'),
  proofStatusBadge: document.getElementById('proofStatusBadge'),
  proofLockNotice: document.getElementById('proofLockNotice'),
  uploadProofBtn: document.getElementById('uploadProofBtn'),
};

function init() {
  populateKecamatanDropdown();
  setDefaultContractDates();
  updateNomorPenyediaDateSuffix();
  fetchNextNomorPenyedia();
  bindEvents();
}

function toRomanMonthClient(monthNum) {
  const romans = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return romans[monthNum] || 'XII';
}

function formatNomorPenyediaClient(seq, dateStr) {
  let month = new Date().getMonth() + 1;
  let year = new Date().getFullYear();
  if (dateStr && dateStr.includes('-')) {
    const parts = dateStr.split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      year = parts[0];
      month = parts[1];
    }
  }
  const padded = String(seq || 1).padStart(3, '0');
  return `${padded}/A/TAT/${toRomanMonthClient(month)}/${year}`;
}

function updateNomorPenyediaDateSuffix() {
  if (!elements.nomorPenyedia) return;
  const current = elements.nomorPenyedia.value.trim();
  const match = current.match(/^(\d+)\/A\/TAT\//i);
  const seq = match ? Number(match[1]) : 1;
  if (!current || current === '-' || match) {
    const dateVal = elements.tanggalPerjanjian ? elements.tanggalPerjanjian.value.trim() : '';
    elements.nomorPenyedia.value = formatNomorPenyediaClient(seq, dateVal);
  }
}

async function fetchNextNomorPenyedia() {
  if (!elements.nomorPenyedia || !isWebhookConfigured()) return;
  try {
    const res = await fetch(`${APP_CONFIG.WEBHOOK_URL}?action=list`, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || data.result !== 'success') return;

    let nextSeq = Number(data.nextSequence) || 0;
    if (!nextSeq && Array.isArray(data.items)) {
      let maxSeq = 0;
      data.items.forEach((item) => {
        const np = String(
          item.nomorPenyedia ||
            (item.contractData && item.contractData.nomorPenyedia) ||
            ''
        ).trim();
        const match = np.match(/^(\d+)\/A\/TAT\//i);
        if (match) {
          const num = Number(match[1]);
          if (!Number.isNaN(num) && num > maxSeq) {
            maxSeq = num;
          }
        }
      });
      nextSeq = maxSeq > 0 ? maxSeq + 1 : data.items.length + 1;
    }

    if (nextSeq > 0) {
      const dateVal = elements.tanggalPerjanjian
        ? elements.tanggalPerjanjian.value.trim()
        : '';
      elements.nomorPenyedia.value = formatNomorPenyediaClient(nextSeq, dateVal);
    }
  } catch {
    // Abaikan jika offline
  }
}

function setDefaultContractDates() {
  if (elements.tanggalPerjanjian && !elements.tanggalPerjanjian.value) {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    elements.tanggalPerjanjian.value = `${yyyy}-${mm}-${dd}`;
  }
}

function populateKecamatanDropdown() {
  const kecamatanList = Object.keys(WILAYAH_MAMUJU_TENGAH);
  const fragment = document.createDocumentFragment();

  kecamatanList.forEach((kecamatanName) => {
    const option = document.createElement('option');
    option.value = kecamatanName;
    option.textContent = `Kecamatan ${kecamatanName}`;
    fragment.appendChild(option);
  });

  elements.kecamatan.appendChild(fragment);
}

function populateDesaDropdown(kecamatanName) {
  const desaSelect = elements.namaDesa;
  desaSelect.innerHTML = '';

  if (!kecamatanName || !WILAYAH_MAMUJU_TENGAH[kecamatanName]) {
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Pilih Kecamatan terlebih dahulu';
    desaSelect.appendChild(placeholder);
    desaSelect.disabled = true;
    elements.desaCountHint.textContent = '5 Kecamatan, 54 Desa terdaftar';
    return;
  }

  const desaList = WILAYAH_MAMUJU_TENGAH[kecamatanName];
  const defaultOption = document.createElement('option');
  defaultOption.value = '';
  defaultOption.textContent = `Pilih Desa (${desaList.length} desa)`;
  desaSelect.appendChild(defaultOption);

  const fragment = document.createDocumentFragment();
  desaList.forEach((desaName) => {
    const option = document.createElement('option');
    option.value = desaName;
    option.textContent = desaName;
    fragment.appendChild(option);
  });

  desaSelect.appendChild(fragment);
  desaSelect.disabled = false;
  elements.desaCountHint.textContent = `Menampilkan ${desaList.length} desa di Kecamatan ${kecamatanName}`;
}

function bindEvents() {
  elements.kecamatan.addEventListener('change', (event) => {
    const chosenKecamatan = event.target.value;
    populateDesaDropdown(chosenKecamatan);
    clearFieldError('kecamatan');
    clearFieldError('namaDesa');
  });

  elements.namaDesa.addEventListener('change', () => clearFieldError('namaDesa'));

  [
    { input: elements.kepalaDesa, field: 'kepalaDesa' },
    { input: elements.alamatKantor, field: 'alamatKantor' },
    { input: elements.namaPendamping, field: 'namaPendamping' },
    { input: elements.namaOperator, field: 'namaOperator' },
  ].forEach(({ input, field }) => {
    input.addEventListener('input', () => {
      if (input.value.trim().length > 0) {
        clearFieldError(field);
      }
    });
  });

  elements.emailDesa.addEventListener('input', () => {
    const value = elements.emailDesa.value.trim();
    if (!value || EMAIL_PATTERN.test(value)) {
      clearFieldError('emailDesa');
    }
  });

  elements.emailDesa.addEventListener('blur', () => {
    const value = elements.emailDesa.value.trim();
    if (value && !EMAIL_PATTERN.test(value)) {
      setFieldError('emailDesa', 'Format email tidak valid. Contoh: desa@domain.go.id');
    }
  });

  PHONE_FIELDS.forEach(({ key }) => {
    const input = elements[key];
    input.addEventListener('input', () => {
      if (input.value.trim().length > 0) {
        clearFieldError(key);
      }
    });
  });

  elements.buktiTransfer.addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) {
      handleSelectedFile(file);
    }
  });

  elements.removeFileBtn.addEventListener('click', () => {
    resetSelectedFile();
  });

  if (elements.copyAccountBtn && elements.accountNumberText) {
    elements.copyAccountBtn.addEventListener('click', handleCopyAccountNumber);
  }

  setupDragAndDrop();

  if (elements.previewContractBtn) {
    elements.previewContractBtn.addEventListener('click', openContractModal);
  }
  if (elements.downloadDocxBtn) {
    elements.downloadDocxBtn.addEventListener('click', handleDownloadDocx);
  }
  if (elements.modalDownloadDocxBtn) {
    elements.modalDownloadDocxBtn.addEventListener('click', () =>
      handleDownloadDocx(state.activePreviewValues, state.activePreviewDesa)
    );
  }
  if (elements.printContractBtn) {
    elements.printContractBtn.addEventListener('click', () => window.print());
  }
  if (elements.closeContractModalBtn) {
    elements.closeContractModalBtn.addEventListener('click', closeContractModal);
  }
  if (elements.contractModalBackdrop) {
    elements.contractModalBackdrop.addEventListener('click', closeContractModal);
  }
  document.addEventListener('keydown', (event) => {
    if (
      event.key === 'Escape' &&
      elements.contractModal &&
      !elements.contractModal.classList.contains('is-hidden')
    ) {
      closeContractModal();
    }
  });

  if (elements.tanggalPerjanjian) {
    elements.tanggalPerjanjian.addEventListener('change', updateNomorPenyediaDateSuffix);
  }

  if (elements.uploadProofBtn) {
    elements.uploadProofBtn.addEventListener('click', handleUploadProof);
  }

  elements.form.addEventListener('submit', handleFormSubmit);
}

async function handleCopyAccountNumber() {
  const accountNumber = elements.accountNumberText.textContent.trim();
  if (!accountNumber) return;

  let copied = false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(accountNumber);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const tempInput = document.createElement('textarea');
    tempInput.value = accountNumber;
    tempInput.setAttribute('readonly', '');
    tempInput.style.position = 'fixed';
    tempInput.style.opacity = '0';
    document.body.appendChild(tempInput);
    tempInput.select();
    copied = document.execCommand('copy');
    document.body.removeChild(tempInput);
  }

  if (copied) {
    elements.copyAccountBtn.textContent = 'Tersalin!';
    elements.copyAccountBtn.classList.add('is-copied');
    setTimeout(() => {
      elements.copyAccountBtn.textContent = 'Salin';
      elements.copyAccountBtn.classList.remove('is-copied');
    }, 2000);
  }
}

function setupDragAndDrop() {
  const dropzone = elements.dropzone;

  ['dragenter', 'dragover'].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!state.isSubmitting) {
        dropzone.classList.add('is-dragover');
      }
    });
  });

  ['dragleave', 'dragend'].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
      dropzone.classList.remove('is-dragover');
    });
  });

  dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    event.stopPropagation();
    dropzone.classList.remove('is-dragover');

    if (state.isSubmitting) {
      return;
    }

    const droppedFiles = event.dataTransfer && event.dataTransfer.files;
    if (droppedFiles && droppedFiles.length > 0) {
      handleSelectedFile(droppedFiles[0]);
    }
  });
}

function getFileExtension(fileName) {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

function resolveMimeType(file) {
  if (file.type === 'image/jpg') {
    return 'image/jpeg';
  }
  if (file.type && APP_CONFIG.ALLOWED_MIME_TYPES.includes(file.type)) {
    return file.type;
  }

  const ext = getFileExtension(file.name);
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'pdf') return 'application/pdf';
  return '';
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateFile(file) {
  if (!file) {
    return 'Bukti transfer wajib diunggah.';
  }

  const ext = getFileExtension(file.name);
  const mime = resolveMimeType(file);
  const isAllowedExtension = APP_CONFIG.ALLOWED_EXTENSIONS.includes(ext);
  const isAllowedMime = mime !== '';

  if (!isAllowedExtension || !isAllowedMime) {
    return 'Format file tidak didukung. Gunakan JPG, JPEG, PNG, atau PDF.';
  }

  if (file.size === 0) {
    return 'File yang dipilih kosong (0 byte).';
  }

  if (file.size > APP_CONFIG.MAX_FILE_SIZE_BYTES) {
    return `Ukuran file (${formatFileSize(file.size)}) melebihi batas maksimal 10 MB.`;
  }

  return '';
}

function handleSelectedFile(file) {
  const validationMessage = validateFile(file);
  if (validationMessage) {
    resetSelectedFile();
    setFieldError('buktiTransfer', validationMessage);
    return;
  }

  clearFieldError('buktiTransfer');
  revokePreviewUrl();

  state.selectedFile = file;
  renderFilePreview(file);
}

function renderFilePreview(file) {
  const resolvedMime = resolveMimeType(file);
  elements.filePreviewThumb.innerHTML = '';

  if (resolvedMime.startsWith('image/')) {
    const objectUrl = URL.createObjectURL(file);
    state.previewObjectUrl = objectUrl;
    const img = document.createElement('img');
    img.src = objectUrl;
    img.alt = `Pratinjau ${file.name}`;
    elements.filePreviewThumb.appendChild(img);
  } else {
    const badge = document.createElement('span');
    badge.className = 'file-pdf-badge';
    badge.textContent = 'PDF';
    elements.filePreviewThumb.appendChild(badge);
  }

  elements.filePreviewName.textContent = file.name;
  elements.filePreviewMeta.textContent = `${resolvedMime.toUpperCase()} • ${formatFileSize(file.size)}`;
  elements.filePreviewCard.classList.remove('is-hidden');
}

function resetSelectedFile() {
  revokePreviewUrl();
  state.selectedFile = null;
  elements.buktiTransfer.value = '';
  elements.filePreviewThumb.innerHTML = '';
  elements.filePreviewName.textContent = '';
  elements.filePreviewMeta.textContent = '';
  elements.filePreviewCard.classList.add('is-hidden');
}

function revokePreviewUrl() {
  if (state.previewObjectUrl) {
    URL.revokeObjectURL(state.previewObjectUrl);
    state.previewObjectUrl = null;
  }
}

function setFieldError(fieldName, message) {
  const group = elements.form.querySelector(`[data-field="${fieldName}"]`);
  const errorEl = document.getElementById(`${fieldName}Error`);

  if (group) {
    group.classList.add('has-error');
  }
  if (errorEl) {
    errorEl.textContent = message;
  }
}

function clearFieldError(fieldName) {
  const group = elements.form.querySelector(`[data-field="${fieldName}"]`);
  const errorEl = document.getElementById(`${fieldName}Error`);

  if (group) {
    group.classList.remove('has-error');
  }
  if (errorEl) {
    errorEl.textContent = '';
  }
}

function clearAllFieldErrors() {
  [
    'kecamatan',
    'namaDesa',
    'kepalaDesa',
    'hpKepalaDesa',
    'alamatKantor',
    'emailDesa',
    'namaPendamping',
    'hpPendamping',
    'namaOperator',
    'hpOperator',
    'buktiTransfer',
  ].forEach(clearFieldError);
}

function validateFormFields() {
  clearAllFieldErrors();
  let firstInvalidElement = null;

  const markInvalid = (fieldName, element, message) => {
    setFieldError(fieldName, message);
    if (!firstInvalidElement) {
      firstInvalidElement = element;
    }
  };

  const kecamatan = elements.kecamatan.value.trim();
  const namaDesa = elements.namaDesa.value.trim();
  const emailDesa = elements.emailDesa.value.trim();

  if (!kecamatan || !WILAYAH_MAMUJU_TENGAH[kecamatan]) {
    markInvalid('kecamatan', elements.kecamatan, 'Silakan pilih Kecamatan.');
  }

  if (
    !namaDesa ||
    !kecamatan ||
    !WILAYAH_MAMUJU_TENGAH[kecamatan] ||
    !WILAYAH_MAMUJU_TENGAH[kecamatan].includes(namaDesa)
  ) {
    markInvalid('namaDesa', elements.namaDesa, 'Silakan pilih Nama Desa.');
  }

  if (emailDesa && !EMAIL_PATTERN.test(emailDesa)) {
    markInvalid(
      'emailDesa',
      elements.emailDesa,
      'Format email tidak valid. Contoh: pemdes@mamujutengahkab.go.id'
    );
  }

  if (firstInvalidElement) {
    firstInvalidElement.focus();
    return false;
  }

  return true;
}

function isWebhookConfigured() {
  const url = APP_CONFIG.WEBHOOK_URL.trim();
  return (
    url.startsWith('https://') &&
    !url.includes('GANTI_DENGAN_ID_DEPLOYMENT_ANDA')
  );
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Gagal membaca file yang dipilih.'));
        return;
      }
      const commaIndex = reader.result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Format hasil pembacaan file tidak valid.'));
        return;
      }
      resolve(reader.result.slice(commaIndex + 1));
    };
    reader.onerror = () => {
      reject(new Error('Terjadi kesalahan saat membaca file dari perangkat.'));
    };
    reader.readAsDataURL(file);
  });
}

function setSubmittingState(isSubmitting) {
  state.isSubmitting = isSubmitting;
  elements.submitBtn.disabled = isSubmitting;
  elements.submitBtn.classList.toggle('is-loading', isSubmitting);
  elements.submitBtn.querySelector('.btn-text').textContent = isSubmitting
    ? 'Menyimpan Surat MOU...'
    : '1. Buat & Simpan Surat MOU';

  const controls = elements.form.querySelectorAll(
    'input, select, textarea, button'
  );
  controls.forEach((control) => {
    if (control === elements.submitBtn) return;
    if (control === elements.namaDesa) {
      control.disabled = isSubmitting || !elements.kecamatan.value;
      return;
    }
    if (control === elements.buktiTransfer || control === elements.uploadProofBtn) {
      control.disabled = isSubmitting || !state.savedContractTarget;
      return;
    }
    control.disabled = isSubmitting;
  });
}

function setUploadingProofState(isUploading) {
  state.isUploadingProof = isUploading;
  if (elements.tanggalPerjanjian) {
    elements.tanggalPerjanjian.addEventListener('change', updateNomorPenyediaDateSuffix);
  }

  if (elements.uploadProofBtn) {
    elements.uploadProofBtn.disabled = isUploading || !state.savedContractTarget;
    elements.uploadProofBtn.classList.toggle('is-loading', isUploading);
    const textEl = elements.uploadProofBtn.querySelector('.btn-text');
    if (textEl) {
      textEl.textContent = isUploading
        ? 'Mengunggah Bukti Pembayaran...'
        : '2. Kirim Bukti Pembayaran';
    }
  }
  if (elements.buktiTransfer) {
    elements.buktiTransfer.disabled = isUploading || !state.savedContractTarget;
  }
  if (elements.removeFileBtn) {
    elements.removeFileBtn.disabled = isUploading;
  }
}

function unlockProofSection(desa, kecamatan) {
  if (!elements.proofSection) return;
  elements.proofSection.classList.remove('is-locked');
  if (elements.buktiTransfer) {
    elements.buktiTransfer.disabled = false;
  }
  if (elements.tanggalPerjanjian) {
    elements.tanggalPerjanjian.addEventListener('change', updateNomorPenyediaDateSuffix);
  }

  if (elements.uploadProofBtn) {
    elements.uploadProofBtn.disabled = false;
  }
  if (elements.proofStatusBadge) {
    elements.proofStatusBadge.className = 'legend-badge legend-badge-success';
    elements.proofStatusBadge.textContent = `MOU Siap — Desa ${desa}`;
  }
  if (elements.proofLockNotice) {
    elements.proofLockNotice.classList.add('is-unlocked');
    elements.proofLockNotice.innerHTML = '';
    const msg = document.createElement('span');
    msg.textContent = `Surat MOU untuk Desa ${desa} (Kecamatan ${kecamatan}) sudah tersimpan. Silakan unggah bukti pembayaran di bawah ini, atau unggah nanti melalui `;
    const link = document.createElement('a');
    link.href = 'kontrak.html';
    link.textContent = 'Daftar Semua Kontrak';
    elements.proofLockNotice.append(msg, link, '.');
  }
}

function lockProofSection() {
  state.savedContractTarget = null;
  if (!elements.proofSection) return;
  elements.proofSection.classList.add('is-locked');
  if (elements.buktiTransfer) {
    elements.buktiTransfer.disabled = true;
  }
  if (elements.tanggalPerjanjian) {
    elements.tanggalPerjanjian.addEventListener('change', updateNomorPenyediaDateSuffix);
  }

  if (elements.uploadProofBtn) {
    elements.uploadProofBtn.disabled = true;
  }
  if (elements.proofStatusBadge) {
    elements.proofStatusBadge.className = 'legend-badge legend-badge-warn';
    elements.proofStatusBadge.textContent = 'Menunggu Surat MOU';
  }
  if (elements.proofLockNotice) {
    elements.proofLockNotice.classList.remove('is-unlocked');
    elements.proofLockNotice.innerHTML =
      'Buat dan simpan <strong>Surat MOU</strong> terlebih dahulu di atas untuk membuka unggah bukti pembayaran. Jika ingin membayar nanti, Anda juga dapat mengunggah bukti melalui menu <a href="kontrak.html">Daftar Semua Kontrak</a>.';
  }
}

function showStatusAlert({ type, title, message, linkUrl, linkLabel, links, actions }) {
  const alertEl = elements.statusAlert;
  alertEl.className = `alert is-${type}`;
  alertEl.innerHTML = '';

  const svgNS = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(svgNS, 'svg');
  icon.setAttribute('class', 'alert-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '2');
  icon.setAttribute('stroke-linecap', 'round');
  icon.setAttribute('stroke-linejoin', 'round');
  icon.setAttribute('aria-hidden', 'true');

  if (type === 'success') {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '10');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'm9 12 2 2 4-4');
    icon.append(circle, path);
  } else {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '10');
    const line1 = document.createElementNS(svgNS, 'line');
    line1.setAttribute('x1', '12');
    line1.setAttribute('y1', '8');
    line1.setAttribute('x2', '12');
    line1.setAttribute('y2', '12');
    const line2 = document.createElementNS(svgNS, 'line');
    line2.setAttribute('x1', '12');
    line2.setAttribute('y1', '16');
    line2.setAttribute('x2', '12.01');
    line2.setAttribute('y2', '16');
    icon.append(circle, line1, line2);
  }

  const content = document.createElement('div');
  content.className = 'alert-content';

  const titleEl = document.createElement('p');
  titleEl.className = 'alert-title';
  titleEl.textContent = title;

  const messageEl = document.createElement('p');
  messageEl.className = 'alert-message';
  messageEl.textContent = message;

  content.append(titleEl, messageEl);

  const linkItems = Array.isArray(links)
    ? links.filter((item) => item && item.url)
    : linkUrl
      ? [{ url: linkUrl, label: linkLabel || 'Lihat file bukti transfer' }]
      : [];

  if (linkItems.length > 0) {
    const linksWrap = document.createElement('div');
    linksWrap.className = 'alert-links';
    linkItems.forEach((item) => {
      const link = document.createElement('a');
      link.className = 'alert-link';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = item.label;
      linksWrap.appendChild(link);
    });
    content.appendChild(linksWrap);
  }

  if (Array.isArray(actions) && actions.length > 0) {
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'alert-actions';
    actions.forEach((act) => {
      if (act.href) {
        const a = document.createElement('a');
        a.href = act.href;
        a.className = act.className || 'btn-secondary btn-sm btn-link';
        a.textContent = act.label;
        actionsWrap.appendChild(a);
      } else if (typeof act.onClick === 'function') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = act.className || 'btn-secondary btn-sm';
        btn.textContent = act.label;
        btn.addEventListener('click', act.onClick);
        actionsWrap.appendChild(btn);
      }
    });
    content.appendChild(actionsWrap);
  }

  alertEl.append(icon, content);
  alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideStatusAlert() {
  elements.statusAlert.className = 'alert is-hidden';
  elements.statusAlert.innerHTML = '';
}

async function submitToWebhook(payload) {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    APP_CONFIG.REQUEST_TIMEOUT_MS
  );

  try {
    // Gunakan text/plain agar browser tidak mengirim preflight OPTIONS ke Google Apps Script.
    const response = await fetch(APP_CONFIG.WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(
        `Server mengembalikan status HTTP ${response.status}. Pastikan deployment Web App aktif.`
      );
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(
        'Respons server tidak berformat JSON yang valid. Periksa izin akses Web App (Anyone).'
      );
    }

    if (!data || data.result !== 'success') {
      throw new Error(
        (data && data.message) || 'Pendaftaran gagal diproses oleh server.'
      );
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(
        'Waktu koneksi habis. Periksa koneksi internet Anda lalu coba kembali.'
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();
  hideStatusAlert();

  if (state.isSubmitting) {
    return;
  }

  if (!validateFormFields()) {
    return;
  }

  if (!isWebhookConfigured()) {
    showStatusAlert({
      type: 'error',
      title: 'URL Webhook Belum Dikonfigurasi',
      message:
        'Buka file frontend/app.js dan ganti WEBHOOK_URL dengan URL deployment Web App Google Apps Script Anda.',
    });
    return;
  }

  const submittedKecamatan = elements.kecamatan.value.trim();
  const submittedDesa = elements.namaDesa.value.trim();

  setSubmittingState(true);

  try {
    const contractData = getContractData();
    let contractFile = null;

    if (typeof JSZip !== 'undefined' && window.CONTRACT_TEMPLATE_BASE64) {
      try {
        const docxBlob = await generateContractDocxBlob();
        const docxBase64 = await readFileAsBase64(docxBlob);
        const safeDesa = (submittedDesa || 'Desa').replace(/\s+/g, '_');
        contractFile = {
          name: `Kontrak_MATA_KUAAT_${safeDesa}.docx`,
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          size: docxBlob.size,
          base64: docxBase64,
        };
      } catch (docxErr) {
        console.warn('Gagal membuat file .docx otomatis saat submit:', docxErr);
      }
    }

    const payload = {
      action: 'createContract',
      kecamatan: submittedKecamatan,
      namaDesa: submittedDesa,
      kepalaDesa: elements.kepalaDesa.value.trim(),
      hpKepalaDesa: elements.hpKepalaDesa.value.trim(),
      alamatKantor: elements.alamatKantor.value.trim(),
      emailDesa: elements.emailDesa.value.trim(),
      namaPendamping: elements.namaPendamping.value.trim(),
      hpPendamping: elements.hpPendamping.value.trim(),
      namaOperator: elements.namaOperator.value.trim(),
      hpOperator: elements.hpOperator.value.trim(),
      contractData: contractData,
      contractFile: contractFile,
    };

    const result = await submitToWebhook(payload);

    if (result.nomorPenyedia) {
      contractData.nomorPenyedia = result.nomorPenyedia;
      if (elements.nomorPenyedia) {
        elements.nomorPenyedia.value = result.nomorPenyedia;
      }
    }

    const submittedValues = getContractTemplateValues();
    const submittedRecord = {
      rowNumber: result.rowNumber || null,
      timestamp: result.timestamp || new Date().toLocaleString('id-ID'),
      kecamatan: payload.kecamatan,
      namaDesa: payload.namaDesa,
      kepalaDesa: payload.kepalaDesa,
      hpKepalaDesa: payload.hpKepalaDesa,
      alamatKantor: payload.alamatKantor,
      emailDesa: payload.emailDesa,
      namaPendamping: payload.namaPendamping,
      hpPendamping: payload.hpPendamping,
      namaOperator: payload.namaOperator,
      hpOperator: payload.hpOperator,
      fileUrl: '',
      contractUrl: result.contractUrl || '',
      nomorDesa: contractData.nomorDesa || '',
      nomorPenyedia: result.nomorPenyedia || contractData.nomorPenyedia || '',
      tanggalPerjanjian: contractData.tanggalPerjanjian || '',
      tempatPerjanjian: contractData.tempatPerjanjian || '',
      nomorPerdes: contractData.nomorPerdes || '',
      kodeRekening: contractData.kodeRekening || '',
      sumberDana: contractData.sumberDana || '',
      contractData: contractData,
    };

    if (window.MATA_KUAAT_SHARED) {
      window.MATA_KUAAT_SHARED.saveLocalContractCache(submittedRecord);
    }

    state.savedContractTarget = {
      rowNumber: result.rowNumber || null,
      kecamatan: submittedKecamatan,
      namaDesa: submittedDesa,
    };

    elements.form.reset();
    populateDesaDropdown('');
    setDefaultContractDates();
    if (result.nextNomorPenyedia && elements.nomorPenyedia) {
      elements.nomorPenyedia.value = result.nextNomorPenyedia;
    } else {
      fetchNextNomorPenyedia();
    }
    resetSelectedFile();
    clearAllFieldErrors();
    unlockProofSection(submittedDesa, submittedKecamatan);

    const successLinks = [];
    if (result.contractUrl) {
      successLinks.push({
        url: result.contractUrl,
        label: 'Buka Surat MOU (.docx) di Google Drive',
      });
    }

    showStatusAlert({
      type: 'success',
      title: 'Tahap 1 Selesai: Surat MOU Berhasil Dibuat',
      message: `Surat MOU untuk Desa ${submittedDesa} (Kecamatan ${submittedKecamatan}) sudah tersimpan. Sekarang Anda dapat langsung mengunggah bukti pembayaran pada Bagian 4 di bawah, atau mengunggahnya nanti di halaman Daftar Semua Kontrak.`,
      links: successLinks,
      actions: [
        {
          label: 'Pratinjau & Cetak PDF MOU Ini',
          className: 'btn-primary btn-sm',
          onClick: () => openContractModalWithValues(submittedValues, submittedDesa),
        },
        {
          label: 'Download .docx MOU Ini',
          className: 'btn-secondary btn-sm',
          onClick: () => handleDownloadDocx(submittedValues, submittedDesa),
        },
        {
          label: 'Lihat Semua Kontrak',
          className: 'btn-secondary btn-sm btn-link',
          href: 'kontrak.html',
        },
      ],
    });
  } catch (error) {
    showStatusAlert({
      type: 'error',
      title: 'Pembuatan Surat MOU Gagal',
      message:
        error.message ||
        'Terjadi gangguan saat mengirim data. Silakan coba beberapa saat lagi.',
    });
  } finally {
    setSubmittingState(false);
  }
}

async function handleUploadProof() {
  hideStatusAlert();

  if (state.isUploadingProof || state.isSubmitting) {
    return;
  }

  if (!state.savedContractTarget || !state.savedContractTarget.rowNumber) {
    showStatusAlert({
      type: 'error',
      title: 'Surat MOU Belum Dibuat',
      message:
        'Buat dan simpan Surat MOU terlebih dahulu, atau unggah bukti pembayaran melalui halaman Daftar Semua Kontrak.',
    });
    return;
  }

  const file = state.selectedFile;
  const mouFile =
    elements.mouSignedFile && elements.mouSignedFile.files
      ? elements.mouSignedFile.files[0]
      : null;

  if (!mouFile && !file) {
    setFieldError(
      'mouSignedFile',
      'Minimal unggah MOU bertanda tangan atau bukti transfer.'
    );
    if (elements.mouSignedFile) elements.mouSignedFile.focus();
    return;
  }

  if (mouFile) {
    const mouErr = validateFile(mouFile);
    if (mouErr) {
      setFieldError('mouSignedFile', mouErr);
      if (elements.mouSignedFile) elements.mouSignedFile.focus();
      return;
    }
  }
  clearFieldError('mouSignedFile');

  if (file) {
    const fileError = validateFile(file);
    if (fileError) {
      setFieldError('buktiTransfer', fileError);
      if (elements.buktiTransfer) elements.buktiTransfer.focus();
      return;
    }
  }
  clearFieldError('buktiTransfer');

  setUploadingProofState(true);

  const target = state.savedContractTarget;

  try {
    const payload = {
      action: 'uploadDocuments',
      rowNumber: target.rowNumber,
      kecamatan: target.kecamatan,
      namaDesa: target.namaDesa,
    };

    if (mouFile) {
      const mouBase64 = await readFileAsBase64(mouFile);
      payload.mouSignedFile = {
        name: mouFile.name,
        mimeType: resolveMimeType(mouFile),
        size: mouFile.size,
        base64: mouBase64,
      };
    }

    if (file) {
      const base64Data = await readFileAsBase64(file);
      payload.file = {
        name: file.name,
        mimeType: resolveMimeType(file),
        size: file.size,
        base64: base64Data,
      };
    }

    const result = await submitToWebhook(payload);

    resetSelectedFile();
    lockProofSection();

    const uploadedLinks = [];
    if (result.mouSignedUrl) {
      uploadedLinks.push({
        url: result.mouSignedUrl,
        label: 'Buka MOU bertanda tangan di Google Drive',
      });
    }
    if (result.fileUrl) {
      uploadedLinks.push({
        url: result.fileUrl,
        label: 'Buka bukti transfer di Google Drive',
      });
    }

    showStatusAlert({
      type: 'success',
      title: 'Tahap 2 Selesai: Dokumen Berhasil Diunggah (Menunggu Verifikasi)',
      message: `Dokumen untuk Desa ${target.namaDesa} (Kecamatan ${target.kecamatan}) sudah tersimpan. Setelah admin memverifikasi di Google Sheets, Kuitansi & RAB akan otomatis terbuka di halaman Daftar Semua Kontrak.`,
      links: uploadedLinks,
      actions: [
        {
          label: 'Lihat Daftar Semua Kontrak',
          className: 'btn-secondary btn-sm btn-link',
          href: 'kontrak.html',
        },
      ],
    });
  } catch (error) {
    showStatusAlert({
      type: 'error',
      title: 'Unggah Bukti Pembayaran Gagal',
      message:
        error.message ||
        'Terjadi gangguan saat mengunggah bukti pembayaran. Silakan coba lagi.',
    });
  } finally {
    setUploadingProofState(false);
  }
}

/* ========================
 * Kontrak & Template .docx
 * ======================== */

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function getIndonesianDayName(dateStr) {
  if (!dateStr) return '……………';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '……………';
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  return INDONESIAN_DAYS[dateObj.getDay()] || '……………';
}

function formatDateIndo(dateStr, fallback = '… / … / 2026') {
  if (!dateStr) return fallback;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return fallback;
  return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
}

function valOrDots(inputEl, fallback = '…………') {
  if (!inputEl) return fallback;
  const trimmed = inputEl.value.trim();
  return trimmed || fallback;
}

function getContractData() {
  const tanggalPerjanjianRaw = elements.tanggalPerjanjian
    ? elements.tanggalPerjanjian.value.trim()
    : '';
  return {
    nomorDesa: elements.nomorDesa ? elements.nomorDesa.value.trim() : '',
    nomorPenyedia: elements.nomorPenyedia ? elements.nomorPenyedia.value.trim() : '',
    hariPerjanjian: tanggalPerjanjianRaw ? getIndonesianDayName(tanggalPerjanjianRaw) : '',
    tanggalPerjanjian: tanggalPerjanjianRaw ? formatDateIndo(tanggalPerjanjianRaw, '') : '',
    tempatPerjanjian: elements.tempatPerjanjian ? elements.tempatPerjanjian.value.trim() : '',
    jabatanPihakPertama: elements.jabatanPihakPertama
      ? elements.jabatanPihakPertama.value.trim()
      : 'Kepala Desa',
    dasarSkPihakPertama: elements.dasarSkPihakPertama
      ? elements.dasarSkPihakPertama.value.trim()
      : '',
    nomorSkPihakPertama: elements.nomorSkPihakPertama
      ? elements.nomorSkPihakPertama.value.trim()
      : '',
    tanggalSkPihakPertama: elements.tanggalSkPihakPertama
      ? formatDateIndo(elements.tanggalSkPihakPertama.value.trim(), '')
      : '',
    tahunAnggaran: elements.tahunAnggaran ? elements.tahunAnggaran.value.trim() : '2026',
    nomorPerdes: elements.nomorPerdes ? elements.nomorPerdes.value.trim() : '',
    namaKegiatan: elements.namaKegiatan ? elements.namaKegiatan.value.trim() : '',
    kodeRekening: elements.kodeRekening ? elements.kodeRekening.value.trim() : '',
    sumberDana: elements.sumberDana ? elements.sumberDana.value.trim() : '',
    nomorDpa: elements.nomorDpa ? elements.nomorDpa.value.trim() : '',
    tanggalDpa: elements.tanggalDpa
      ? formatDateIndo(elements.tanggalDpa.value.trim(), '')
      : '',
    ketentuanPengadaan: elements.ketentuanPengadaan
      ? elements.ketentuanPengadaan.value.trim()
      : '',
    nomorNegosiasi: elements.nomorNegosiasi ? elements.nomorNegosiasi.value.trim() : '',
    tanggalNegosiasi: elements.tanggalNegosiasi
      ? formatDateIndo(elements.tanggalNegosiasi.value.trim(), '')
      : '',
    tanggalMulai: elements.tanggalMulai
      ? formatDateIndo(elements.tanggalMulai.value.trim(), '')
      : '',
    jadwalPersiapan: elements.jadwalPersiapan ? elements.jadwalPersiapan.value.trim() : '',
    tanggalBimtek: elements.tanggalBimtek
      ? formatDateIndo(elements.tanggalBimtek.value.trim(), '')
      : '',
    lokasiBimtek: elements.lokasiBimtek ? elements.lokasiBimtek.value.trim() : '',
    tanggalLayananMulai: elements.tanggalLayananMulai
      ? formatDateIndo(elements.tanggalLayananMulai.value.trim(), '')
      : '',
    tanggalLayananSelesai: elements.tanggalLayananSelesai
      ? formatDateIndo(elements.tanggalLayananSelesai.value.trim(), '')
      : '',
    tanggalPemeriksaanAkhir: elements.tanggalPemeriksaanAkhir
      ? formatDateIndo(elements.tanggalPemeriksaanAkhir.value.trim(), '')
      : '',
  };
}

function getContractTemplateValues() {
  const kecamatan = elements.kecamatan.value.trim();
  const namaDesa = elements.namaDesa.value.trim();
  const kepalaDesa = elements.kepalaDesa.value.trim();
  const hpKepalaDesa = elements.hpKepalaDesa.value.trim();
  const alamatKantor = elements.alamatKantor.value.trim();
  const emailDesa = elements.emailDesa.value.trim();
  const namaPendamping = elements.namaPendamping.value.trim();
  const namaOperator = elements.namaOperator.value.trim();
  const hpOperator = elements.hpOperator.value.trim();

  const kontakParts = [hpOperator || hpKepalaDesa, emailDesa].filter(Boolean);
  const kontakLayanan = kontakParts.length > 0 ? kontakParts.join(' / ') : '……………….';

  const tanggalPerjanjianRaw = elements.tanggalPerjanjian
    ? elements.tanggalPerjanjian.value.trim()
    : '';
  const tempatDefault = namaDesa ? `Desa ${namaDesa}` : '…………………………';

  return {
    kecamatanUpper: kecamatan ? kecamatan.toUpperCase() : '………………',
    namaDesaUpper: namaDesa ? namaDesa.toUpperCase() : '……………..',
    kecamatan: kecamatan || '…………………………',
    namaDesa: namaDesa || '…………………………',
    alamatKantor: alamatKantor || '…………………………...........',
    kontakLayanan: kontakLayanan,
    kepalaDesa: kepalaDesa || '…………………………',
    namaPendamping: namaPendamping || '…………………………',
    namaOperator: namaOperator || '..............................',
    nomorDesa: valOrDots(elements.nomorDesa, '…………'),
    nomorPenyedia: valOrDots(elements.nomorPenyedia, '-'),
    hariPerjanjian: getIndonesianDayName(tanggalPerjanjianRaw),
    tanggalPerjanjian: formatDateIndo(tanggalPerjanjianRaw, '… / … / 2026'),
    tempatPerjanjian: valOrDots(elements.tempatPerjanjian, tempatDefault),
    jabatanPihakPertama: valOrDots(elements.jabatanPihakPertama, 'Kepala Desa'),
    dasarSkPihakPertama: valOrDots(elements.dasarSkPihakPertama, '…………………………'),
    nomorSkPihakPertama: valOrDots(elements.nomorSkPihakPertama, '…………'),
    tanggalSkPihakPertama: formatDateIndo(
      elements.tanggalSkPihakPertama ? elements.tanggalSkPihakPertama.value.trim() : '',
      '… / … / 2026'
    ),
    tahunAnggaran: valOrDots(elements.tahunAnggaran, '2026'),
    nomorPerdes: valOrDots(elements.nomorPerdes, '…………'),
    namaKegiatan: valOrDots(elements.namaKegiatan, '…………………………'),
    kodeRekening: valOrDots(elements.kodeRekening, '…………………………'),
    sumberDana: valOrDots(elements.sumberDana, '…………………………'),
    nomorDpa: valOrDots(elements.nomorDpa, '…………'),
    tanggalDpa: formatDateIndo(
      elements.tanggalDpa ? elements.tanggalDpa.value.trim() : '',
      '… / … / 2026'
    ),
    ketentuanPengadaan: valOrDots(elements.ketentuanPengadaan, '…………………………'),
    nomorNegosiasi: valOrDots(elements.nomorNegosiasi, '…………'),
    tanggalNegosiasi: formatDateIndo(
      elements.tanggalNegosiasi ? elements.tanggalNegosiasi.value.trim() : '',
      '… / … / 2026'
    ),
    tanggalMulai: formatDateIndo(
      elements.tanggalMulai ? elements.tanggalMulai.value.trim() : '',
      '… / … / 2026'
    ),
    jadwalPersiapan: valOrDots(elements.jadwalPersiapan, '…………………………'),
    tanggalBimtek: formatDateIndo(
      elements.tanggalBimtek ? elements.tanggalBimtek.value.trim() : '',
      '… / … / 2026'
    ),
    lokasiBimtek: valOrDots(elements.lokasiBimtek, '…………………………'),
    tanggalLayananMulai: formatDateIndo(
      elements.tanggalLayananMulai ? elements.tanggalLayananMulai.value.trim() : '',
      '… / … / 2026'
    ),
    tanggalLayananSelesai: formatDateIndo(
      elements.tanggalLayananSelesai ? elements.tanggalLayananSelesai.value.trim() : '',
      '… / … / 2027'
    ),
    tanggalPemeriksaanAkhir: formatDateIndo(
      elements.tanggalPemeriksaanAkhir ? elements.tanggalPemeriksaanAkhir.value.trim() : '',
      '… / … / 2027'
    ),
    namaPihakKedua: 'Adam M Tanniewa',
  };
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function base64ToUint8Array(base64) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function generateContractDocxBlob() {
  if (typeof JSZip === 'undefined') {
    throw new Error('Pustaka JSZip belum termuat. Periksa koneksi internet Anda.');
  }
  if (!window.CONTRACT_TEMPLATE_BASE64) {
    throw new Error('Template kontrak (.docx) tidak ditemukan.');
  }

  const zipBytes = base64ToUint8Array(window.CONTRACT_TEMPLATE_BASE64);
  const zip = await JSZip.loadAsync(zipBytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Struktur template .docx tidak valid (word/document.xml hilang).');
  }

  let docXml = await docFile.async('string');
  const values = getContractTemplateValues();

  Object.keys(values).forEach((key) => {
    const token = `{{${key}}}`;
    const safeVal = escapeXml(values[key]);
    docXml = docXml.split(token).join(safeVal);
  });

  zip.file('word/document.xml', docXml);
  return zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

async function handleDownloadDocx(customValues, customDesaName) {
  try {
    const values =
      customValues && !(customValues instanceof Event)
        ? customValues
        : getContractTemplateValues();
    const desaName =
      typeof customDesaName === 'string' && customDesaName
        ? customDesaName
        : elements.namaDesa.value.trim() || 'Desa';
    if (window.MATA_KUAAT_SHARED) {
      await window.MATA_KUAAT_SHARED.downloadContractDocxFromValues(
        values,
        desaName
      );
      return;
    }
    const blob = await generateContractDocxBlob();
    const safeDesa = desaName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Surat_Perjanjian_MATA_KUAAT_${safeDesa}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    showStatusAlert({
      type: 'error',
      title: 'Gagal Mengunduh Kontrak (.docx)',
      message: error.message || 'Terjadi kesalahan saat membuat dokumen kontrak.',
    });
  }
}

function renderContractPreviewHtml() {
  const v = getContractTemplateValues();
  const e = (key) => escapeHtml(v[key]);

  return `
    <div class="contract-kop">
      <img src="assets/logo-mateng.jpg" alt="Logo Kabupaten Mamuju Tengah" class="contract-kop-logo" />
      <div class="contract-kop-text">
        <p class="contract-kop-kab">PEMERINTAH KABUPATEN MAMUJU TENGAH</p>
        <p class="contract-kop-kec">KECAMATAN ${e('kecamatanUpper')}</p>
        <p class="contract-kop-desa">PEMERINTAH DESA ${e('namaDesaUpper')}</p>
        <p class="contract-kop-addr">Alamat: ${e('alamatKantor')} &bull; Kontak Layanan: ${e('kontakLayanan')}</p>
      </div>
    </div>

    <h3 class="contract-doc-title">Penyediaan dan Implementasi Aplikasi MATA KUAAT</h3>
    <p class="contract-doc-nomor">
      Nomor Desa : ${e('nomorDesa')} / Nomor Penyedia : ${e('nomorPenyedia')}
    </p>

    <p>
      Pada hari ${e('hariPerjanjian')}, tanggal ${e('tanggalPerjanjian')}, bertempat di ${e('tempatPerjanjian')}, para pihak yang bertanda tangan di bawah ini menyepakati pelaksanaan pekerjaan sebagai berikut:
    </p>

    <p class="contract-subheading">1. Pihak Pertama &mdash; Pemerintah Desa</p>
    <p>
      ${e('kepalaDesa')}, selaku ${e('jabatanPihakPertama')}, bertindak untuk dan atas nama Pemerintah Desa ${e('namaDesa')}, Kecamatan ${e('kecamatan')}, Kabupaten Mamuju Tengah, berdasarkan ${e('dasarSkPihakPertama')} Nomor ${e('nomorSkPihakPertama')} tanggal ${e('tanggalSkPihakPertama')}, berkedudukan di ${e('alamatKantor')}, selanjutnya disebut <strong>PIHAK PERTAMA</strong>.
    </p>

    <p class="contract-subheading">2. Pihak Kedua &mdash; Penyedia</p>
    <p>
      Adam M Tanniewa, selaku Direktur, bertindak untuk dan atas nama PT. Tri Alpha Tanniewa berdasarkan AKTA PENDIRIAN Nomor 10 tanggal 08 / 12 / 2022, berkedudukan di Jl. Tanjung Pitang No.16 Makassar, NIB 2912220051675, NPWP 62.253.137.4-804.000 selanjutnya disebut <strong>PIHAK KEDUA</strong>.
    </p>

    <h4 class="contract-section-heading">Dasar Hukum</h4>
    <p>Nota Kesepahaman ini disusun berdasarkan :</p>
    <ol class="contract-list">
      <li>Undang-undang 19 Tahun 2016 tentang Informasi dan Transaksi Elektronik;</li>
      <li>Peraturan Pemerintah Nomor 71 Tahun 2019 Tentang Penyelenggaraan Sistem dan Transaksi Elektronik;</li>
      <li>Peraturan Menteri Dalam Negeri Nomor 20 Tahun 2018 Tentang Pengelolaan Keuangan Desa;</li>
      <li>Peraturan Lembaga Pengadaan Barang/Jasa Pemerintah Republik Indonesia Nomor 12 Tahun 2019 Tentang Pedoman Penyusunan Tata Cara Pengadaan Barang/Jasa Desa;</li>
      <li>Peraturan Lembaga Pengadaan Barang/Jasa Pemerintah Republik Indonesia Nomor 2 Tahun 2026 Tentang Katalog Elektronik Dalam Pengadaan Barang/Jasa Pemerintah;</li>
      <li>Peraturan Bupati Kabupaten Mamuju Tengah Nomor 12 Tahun 2020 tentang Tata Cara Pengadaan Barang dan Jasa Lingkup Desa.</li>
    </ol>
    <p>
      Berdasarkan hal-hal tersebut di atas, PARA PIHAK sepakat untuk mengadakan Nota Kesepahaman (Memorandum of Understanding) dengan ketentuan dan syarat-syarat sebagai berikut:
    </p>

    <h4 class="contract-section-heading">DASAR PELAKSANAAN</h4>
    <p>
      a. APB Desa ${e('namaDesa')} tahun anggaran ${e('tahunAnggaran')}, Perdes Nomor ${e('nomorPerdes')}, kegiatan ${e('namaKegiatan')}, kode rekening ${e('kodeRekening')}, sumber dana ${e('sumberDana')}, dan dokumen pelaksanaan anggaran Nomor ${e('nomorDpa')} tanggal ${e('tanggalDpa')}.
    </p>
    <p>
      b. Ketentuan pengadaan desa yang berlaku di Kabupaten Mamuju Tengah ${e('ketentuanPengadaan')} serta dokumen hasil pemilihan/negosiasi Nomor ${e('nomorNegosiasi')} tanggal ${e('tanggalNegosiasi')}.
    </p>
    <p>
      c. RAB, spesifikasi teknis, jadwal pelaksanaan dan standar layanan yang disepakati serta diparaf para pihak menjadi lampiran dan bagian dari perjanjian ini.
    </p>

    <h4 class="contract-section-heading">OBJEK KERJA SAMA</h4>
    <p>
      Para pihak sepakat bekerja sama dalam penyediaan dan implementasi Aplikasi SMART VILLAGE (MATA KUAAT) bagi Desa ${e('namaDesa')}. Pekerjaan dilaksanakan sesuai rincian dan ketentuan pada halaman berikut.
    </p>

    <h4 class="contract-section-heading">RUANG LINGKUP DAN HASIL PEKERJAAN</h4>
    <p>Lokasi pelaksanaan : Kabupaten Mamuju Tengah.</p>
    <table class="contract-table">
      <thead>
        <tr>
          <th style="width: 34%;">Pekerjaan</th>
          <th>Hasil yang diperiksa</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Registrasi dan konfigurasi desa</td>
          <td>Profil desa, akun petugas dan hak akses aktif. Operator menguji akses sesuai perannya.</td>
        </tr>
        <tr>
          <td>Penataan data dan aktivasi layanan web</td>
          <td>Rekap impor dan koreksi data. Operator menguji modul kependudukan, persuratan, arsip dan dashboard sesuai spesifikasi.</td>
        </tr>
        <tr>
          <td>Pengembangan aplikasi versi Android</td>
          <td>Paket rilis dengan nomor versi, panduan instalasi, hasil uji fungsi dan daftar perbaikan sesuai spesifikasi Android dalam perjanjian.</td>
        </tr>
        <tr>
          <td>Bimtek dan pendampingan operator</td>
          <td>Dua peserta per desa, satu sesi pelatihan Utama dan layanan online dan offline. Bukti berupa daftar hadir dan Dokumentasi.</td>
        </tr>
        <tr>
          <td>Operasional dan pemeliharaan</td>
          <td>Hosting, pencadangan, helpdesk dan monitoring selama 12 bulan. Bukti berupa laporan layanan, rekap tiket dan hasil uji pemulihan.</td>
        </tr>
        <tr>
          <td>Transisi dan serah terima</td>
          <td>Ekspor data desa, dokumentasi teknis, daftar komponen dan bukti serah terima. Penyedia menyiapkan pengalihan hak aplikasi kepada Pemkab sesuai mekanisme dan dokumen tersendiri.</td>
        </tr>
      </tbody>
    </table>

    <h4 class="contract-section-heading">JADWAL PELAKSANAAN</h4>
    <p>
      Mulai pekerjaan ${e('tanggalMulai')}. Persiapan, konfigurasi dan pelatihan ${e('jadwalPersiapan')}. Pelaksanaan bimtek ${e('tanggalBimtek')} di ${e('lokasiBimtek')}. Masa layanan operasional 12 bulan sejak ${e('tanggalLayananMulai')} sampai ${e('tanggalLayananSelesai')}, dibuktikan dengan berita acara aktivasi. Pemeriksaan akhir dan transisi dijadwalkan pada ${e('tanggalPemeriksaanAkhir')}.
    </p>

    <h4 class="contract-section-heading">TANGGUNG JAWAB PELAKSANA</h4>
    <p>
      Pemerintah desa menunjuk ${e('namaPendamping')} sebagai penanggung jawab, menyediakan data sumber yang telah diperiksa dan menugaskan operator ${e('namaOperator')} untuk Penginputan data dan pengujian. Penyedia menunjuk RICH RONA SELAMAT MARPAUNG, menjaga kerahasiaan data warga, membatasi akses sesuai tugas dan mencatat tindak lanjut gangguan.
    </p>

    <h4 class="contract-section-heading">NILAI, PEMBAYARAN DAN PENERIMAAN</h4>
    <p class="contract-subheading">1. Nilai pekerjaan</p>
    <p>
      Nilai pekerjaan untuk satu desa sebesar Rp 17.000.000,- (Tujuh Belas Juta Rupiah), termasuk unsur pajak sesuai RAB yang disepakati. Alokasi pekerjaan bersama dirinci dalam RAB per desa. Setiap desa menanggung nilai pekerjaan dalam perjanjiannya sendiri.
    </p>
    <p class="contract-subheading">2. Tata cara pembayaran</p>
    <p>
      Rencana pembayaran satu kali sebesar 100% di awal hanya dapat digunakan setelah Penandatanganan Surat Perjanjian Kerjasama.
    </p>
    <p>
      Penyedia mengajukan tagihan dengan melampirkan perjanjian ini, invoice, rencana kerja. Pembayaran dilakukan ke rekening PT. Tri Alpha Tanniewa pada Bank SulSelBar nomor 1300030000008325, sejak dokumen lengkap dan terverifikasi, dengan memperhatikan ketentuan pembayaran di atas.
    </p>
    <p class="contract-subheading">3. Pemeriksaan dan tindak lanjut</p>
    <p>
      Pihak Pertama memeriksa keluaran paling lambat 10 hari kerja setelah penyerahan lengkap. Hasil pemeriksaan dicatat dalam berita acara, termasuk fungsi yang diuji, temuan, penanggung jawab dan tenggat perbaikan. Penyedia memperbaiki temuan sesuai jadwal teknis tertulis yang disepakati.
    </p>
    <p class="contract-subheading">4. Perubahan dan penutup</p>
    <p>
      Perubahan lingkup, nilai atau jadwal disepakati melalui adendum tertulis. Jika terjadi keterlambatan atau keadaan kahar, pihak terdampak memberi pemberitahuan tertulis dan para pihak menyepakati tindak lanjut. Perselisihan diselesaikan melalui musyawarah. Apabila musyawarah tidak mencapai kesepakatan, para pihak dapat menempuh penyelesaian melalui pengadilan yang berwenang. Perjanjian ini dibuat dalam dua rangkap asli yang berkekuatan sama. Masing-masing pihak menerima satu rangkap.
    </p>

    <p style="margin-top: 14px;">
      Disepakati dan ditandatangani di ${e('tempatPerjanjian')}, pada ${e('tanggalPerjanjian')}.
    </p>

    <table class="contract-sign-table">
      <tr>
        <td>
          <strong>PIHAK PERTAMA</strong><br />
          Kepala Desa ${e('namaDesa')}
          <div class="contract-sign-space"></div>
          ( ${e('kepalaDesa')} )
        </td>
        <td>
          <strong>PIHAK KEDUA</strong><br />
          PT. Tri Alpha Tanniewa
          <div class="contract-sign-space"></div>
          ( ${e('namaPihakKedua')} )
        </td>
      </tr>
    </table>
  `;
}

function openContractModalWithValues(values, desaName) {
  if (!elements.contractModal || !elements.contractPreviewDocument) return;
  state.activePreviewValues = values;
  state.activePreviewDesa = desaName || 'Desa';
  elements.contractPreviewDocument.innerHTML = window.MATA_KUAAT_SHARED
    ? window.MATA_KUAAT_SHARED.buildContractHtml(values)
    : renderContractPreviewHtml();
  elements.contractModal.classList.remove('is-hidden');
  document.body.style.overflow = 'hidden';
}

function openContractModal() {
  const values = getContractTemplateValues();
  const desaName = elements.namaDesa.value.trim() || 'Desa';
  openContractModalWithValues(values, desaName);
}

function closeContractModal() {
  if (!elements.contractModal) return;
  elements.contractModal.classList.add('is-hidden');
  document.body.style.overflow = '';
}

document.addEventListener('DOMContentLoaded', init);
