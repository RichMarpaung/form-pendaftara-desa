const GAS_CONFIG = {
  // Kosongkan agar selalu menulis ke sheet yang sedang aktif; atau isi nama sheet spesifik jika diperlukan.
  SHEET_NAME: '',
  // Opsional: isi ID folder Google Drive tujuan; jika kosong akan otomatis memakai/membuat folder DEFAULT_FOLDER_NAME.
  DRIVE_FOLDER_ID: '',
  DEFAULT_FOLDER_NAME: 'Bukti Transfer Pendaftaran Desa - Mamuju Tengah',
  CONTRACT_SUBFOLDER_NAME: 'Kontrak Kerja Sama (.docx)',
  SIGNED_MOU_SUBFOLDER_NAME: 'MOU Bertanda Tangan',
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024,
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/png', 'application/pdf'],
  DOCX_MIME_TYPE:
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  LOCK_TIMEOUT_MS: 30000,
  TIMEZONE: 'Asia/Makassar',
};

const SHEET_HEADERS = [
  'Timestamp',
  'Kecamatan',
  'Nama Desa',
  'Nama Kepala Desa',
  'No. HP Kepala Desa',
  'Alamat Kantor Desa',
  'Email Resmi Desa',
  'Nama Pendamping (Sekretaris)',
  'No. HP Pendamping (Sekretaris)',
  'Nama Operator',
  'No. HP Operator',
  'Link Bukti Transfer (Drive)',
  'Link Kontrak .docx (Drive)',
  'Nomor Surat Desa',
  'Nomor Surat Penyedia',
  'Tanggal Perjanjian',
  'Tempat Perjanjian',
  'Nomor Perdes APBDes',
  'Kode Rekening',
  'Sumber Dana',
  'Data Kontrak JSON',
  'Link MOU TTD (Drive)',
  'Status Verifikasi',
  'Metode Pembayaran',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Endpoint GET untuk memverifikasi status aktif Web App atau mengambil daftar kontrak (?action=list).
 */
function doGet(e) {
  try {
    const action = e && e.parameter ? String(e.parameter.action || '').trim() : '';
    if (action === 'list') {
      const items = listContractsFromSheet_();
      const sheet = getTargetSheet_();
      const nextSeq = getNextProviderSequence_(sheet);
      return createJsonResponse_({
        result: 'success',
        count: items.length,
        items: items,
        nextSequence: nextSeq,
        nextNomorPenyedia: formatNomorPenyedia_(nextSeq, ''),
      });
    }

    if (action === 'nextNumber') {
      const sheet = getTargetSheet_();
      const nextSeq = getNextProviderSequence_(sheet);
      return createJsonResponse_({
        result: 'success',
        nextSequence: nextSeq,
        nextNomorPenyedia: formatNomorPenyedia_(nextSeq, ''),
      });
    }

    return createJsonResponse_({
      result: 'success',
      status: 'active',
      message: 'Webhook Formulir Pendaftaran Desa Kabupaten Mamuju Tengah siap menerima data.',
    });
  } catch (error) {
    return createJsonResponse_({
      result: 'error',
      message: error.message || 'Gagal membaca data kontrak.',
    });
  }
}

/**
 * Endpoint POST untuk menerima data pendaftaran desa dan bukti transfer (JSON + Base64).
 * Menggunakan LockService agar penulisan ke Drive dan Sheet bebas race condition.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    try {
      lock.waitLock(GAS_CONFIG.LOCK_TIMEOUT_MS);
    } catch (lockError) {
      return createJsonResponse_({
        result: 'error',
        message: 'Server sedang sibuk memproses antrean. Silakan kirim ulang beberapa saat lagi.',
      });
    }

    const payload = parseRequestPayload_(e);
    const action = sanitizeText_(payload && payload.action);

    if (action === 'uploadProof' || action === 'uploadDocuments') {
      return handleUploadProof_(payload);
    }

    const validatedData = validatePayload_(payload);

    // Validasi akses sheet terlebih dahulu sebelum mengunggah file ke Drive.
    const sheet = getTargetSheet_();
    const fileUrl = validatedData.fileBytes
      ? saveTransferProofToDrive_(validatedData)
      : '';
    const contractUrl = validatedData.contractFileBytes
      ? saveContractDocxToDrive_(validatedData)
      : '';
    const timestamp = Utilities.formatDate(
      new Date(),
      GAS_CONFIG.TIMEZONE,
      'yyyy-MM-dd HH:mm:ss'
    );

    const cd = validatedData.contractData;
    const nextSeq = getNextProviderSequence_(sheet);
    const clientMatch = String(cd.nomorPenyedia || '').trim().match(/^(\d+)\/A\/TAT\//i);
    const clientSeq = clientMatch ? Number(clientMatch[1]) : 0;
    const assignedNomorPenyedia =
      !cd.nomorPenyedia || cd.nomorPenyedia === '-'
        ? formatNomorPenyedia_(nextSeq, cd.tanggalPerjanjian)
        : clientMatch && clientSeq < nextSeq
          ? formatNomorPenyedia_(nextSeq, cd.tanggalPerjanjian)
          : cd.nomorPenyedia;
    const finalSeq = clientSeq >= nextSeq ? clientSeq : nextSeq;
    cd.nomorPenyedia = assignedNomorPenyedia;
    if (validatedData.rawContractData) {
      validatedData.rawContractData.nomorPenyedia = assignedNomorPenyedia;
    }

    const initialStatus = fileUrl
      ? 'Menunggu Verifikasi'
      : 'Menunggu MOU TTD & Bukti Bayar';
    ensureSheetHeaders_(sheet);
    sheet.appendRow([
      timestamp,
      validatedData.kecamatan,
      validatedData.namaDesa,
      validatedData.kepalaDesa,
      formatPhoneForSheet_(validatedData.hpKepalaDesa),
      validatedData.alamatKantor,
      validatedData.emailDesa,
      validatedData.namaPendamping,
      formatPhoneForSheet_(validatedData.hpPendamping),
      validatedData.namaOperator,
      formatPhoneForSheet_(validatedData.hpOperator),
      fileUrl,
      contractUrl,
      cd.nomorDesa || '',
      assignedNomorPenyedia,
      cd.tanggalPerjanjian || '',
      cd.tempatPerjanjian || '',
      cd.nomorPerdes || '',
      cd.kodeRekening || '',
      cd.sumberDana || '',
      JSON.stringify(validatedData.rawContractData || {}),
      '',
      initialStatus,
      validatedData.metodePembayaran,
    ]);

    const newRowNumber = sheet.getLastRow();

    return createJsonResponse_({
      result: 'success',
      message: fileUrl
        ? 'Surat MOU, data pendaftaran, dan bukti transfer berhasil disimpan.'
        : 'Surat MOU dan data pendaftaran berhasil disimpan. Silakan lanjutkan unggah bukti pembayaran.',
      rowNumber: newRowNumber,
      timestamp: timestamp,
      fileUrl: fileUrl,
      contractUrl: contractUrl,
      metodePembayaran: validatedData.metodePembayaran,
      nomorPenyedia: assignedNomorPenyedia,
      nextNomorPenyedia: formatNomorPenyedia_(finalSeq + 1, cd.tanggalPerjanjian),
    });
  } catch (error) {
    return createJsonResponse_({
      result: 'error',
      message: error.message || 'Terjadi kesalahan saat memproses pendaftaran.',
    });
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

/**
 * Mengurai body JSON dari request POST.
 */
function parseRequestPayload_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw new Error('Payload request kosong atau tidak valid.');
  }

  try {
    return JSON.parse(e.postData.contents);
  } catch (parseError) {
    throw new Error('Format body request harus berupa JSON yang valid.');
  }
}

/**
 * Memvalidasi seluruh field wajib serta tipe dan ukuran file bukti transfer.
 */
function validatePayload_(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Struktur data pendaftaran tidak valid.');
  }

  const kecamatan = sanitizeText_(payload.kecamatan);
  const namaDesa = sanitizeText_(payload.namaDesa);
  const kepalaDesa = sanitizeText_(payload.kepalaDesa);
  const hpKepalaDesa = sanitizeText_(payload.hpKepalaDesa);
  const alamatKantor = sanitizeText_(payload.alamatKantor);
  const emailDesa = sanitizeText_(payload.emailDesa);
  const namaPendamping = sanitizeText_(payload.namaPendamping);
  const hpPendamping = sanitizeText_(payload.hpPendamping);
  const namaOperator = sanitizeText_(payload.namaOperator);
  const hpOperator = sanitizeText_(payload.hpOperator);
  const metodePembayaranInput = sanitizeText_(payload.metodePembayaran);

  if (!kecamatan) throw new Error('Kecamatan wajib diisi.');
  if (!namaDesa) throw new Error('Nama Desa wajib diisi.');
  if (emailDesa && !EMAIL_REGEX.test(emailDesa)) {
    throw new Error('Format Email Resmi Desa tidak valid.');
  }

  let decodedBytes = null;
  let normalizedMime = '';
  let originalFileName = '';

  const file = payload.file;
  if (file && typeof file === 'object' && file.base64 && file.name) {
    normalizedMime = normalizeMimeType_(file.mimeType, file.name);
    if (!GAS_CONFIG.ALLOWED_MIME_TYPES.includes(normalizedMime)) {
      throw new Error('Format file tidak diizinkan. Gunakan JPG, JPEG, PNG, atau PDF.');
    }

    const rawBase64 = String(file.base64).replace(/^data:[^;]+;base64,/i, '').trim();
    if (!rawBase64) {
      throw new Error('Konten file base64 kosong.');
    }

    decodedBytes = Utilities.base64Decode(rawBase64);
    if (decodedBytes.length === 0) {
      throw new Error('File tidak valid atau berukuran 0 byte.');
    }
    if (decodedBytes.length > GAS_CONFIG.MAX_FILE_SIZE_BYTES) {
      throw new Error('Ukuran file melebihi batas maksimal 10 MB.');
    }
    originalFileName = String(file.name);
  }

  const rawContractData =
    payload.contractData && typeof payload.contractData === 'object'
      ? payload.contractData
      : {};
  const sanitizedFullContract = {};
  Object.keys(rawContractData).forEach((key) => {
    sanitizedFullContract[key] = sanitizeText_(rawContractData[key]);
  });
  const contractData = {
    nomorDesa: sanitizedFullContract.nomorDesa || '',
    nomorPenyedia: sanitizedFullContract.nomorPenyedia || '',
    tanggalPerjanjian: sanitizedFullContract.tanggalPerjanjian || '',
    tempatPerjanjian: sanitizedFullContract.tempatPerjanjian || '',
    nomorPerdes: sanitizedFullContract.nomorPerdes || '',
    kodeRekening: sanitizedFullContract.kodeRekening || '',
    sumberDana: sanitizedFullContract.sumberDana || '',
  };

  let contractFileBytes = null;
  let contractFileName = '';
  const contractFile = payload.contractFile;
  if (
    contractFile &&
    typeof contractFile === 'object' &&
    contractFile.base64 &&
    contractFile.name
  ) {
    const rawDocxBase64 = String(contractFile.base64)
      .replace(/^data:[^;]+;base64,/i, '')
      .trim();
    if (rawDocxBase64) {
      const decodedDocx = Utilities.base64Decode(rawDocxBase64);
      if (
        decodedDocx.length > 0 &&
        decodedDocx.length <= GAS_CONFIG.MAX_FILE_SIZE_BYTES
      ) {
        contractFileBytes = decodedDocx;
        contractFileName = String(contractFile.name);
      }
    }
  }

  const metodePembayaran =
    metodePembayaranInput ||
    sanitizedFullContract.metodePembayaran ||
    'Hanya Ambil SPK Saja';

  return {
    kecamatan: kecamatan,
    namaDesa: namaDesa,
    kepalaDesa: kepalaDesa,
    hpKepalaDesa: hpKepalaDesa,
    alamatKantor: alamatKantor,
    emailDesa: emailDesa,
    namaPendamping: namaPendamping,
    hpPendamping: hpPendamping,
    namaOperator: namaOperator,
    hpOperator: hpOperator,
    metodePembayaran: metodePembayaran,
    fileBytes: decodedBytes,
    fileMimeType: normalizedMime,
    originalFileName: originalFileName,
    contractData: contractData,
    rawContractData: sanitizedFullContract,
    contractFileBytes: contractFileBytes,
    contractFileName: contractFileName,
  };
}

/**
 * Mendecode file dan menyimpannya ke Google Drive dengan izin akses publik view.
 */
function saveTransferProofToDrive_(data) {
  const folder = getOrCreateTargetFolder_();
  const timestampSlug = Utilities.formatDate(
    new Date(),
    GAS_CONFIG.TIMEZONE,
    'yyyyMMdd-HHmmss'
  );
  const safeFileName = sanitizeFileName_(
    `${data.kecamatan}_${data.namaDesa}_${timestampSlug}_${data.originalFileName}`
  );

  const blob = Utilities.newBlob(data.fileBytes, data.fileMimeType, safeFileName);
  const uploadedFile = folder.createFile(blob);

  uploadedFile.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  return uploadedFile.getUrl();
}

/**
 * Menyimpan dokumen kontrak (.docx) terisi otomatis ke subfolder Google Drive.
 */
function saveContractDocxToDrive_(data) {
  const rootFolder = getOrCreateTargetFolder_();
  const contractFolder = getOrCreateSubfolder_(
    rootFolder,
    GAS_CONFIG.CONTRACT_SUBFOLDER_NAME
  );
  const timestampSlug = Utilities.formatDate(
    new Date(),
    GAS_CONFIG.TIMEZONE,
    'yyyyMMdd-HHmmss'
  );
  const safeFileName = sanitizeFileName_(
    `Kontrak_${data.kecamatan}_${data.namaDesa}_${timestampSlug}.docx`
  );

  const blob = Utilities.newBlob(
    data.contractFileBytes,
    GAS_CONFIG.DOCX_MIME_TYPE,
    safeFileName
  );
  const uploadedFile = contractFolder.createFile(blob);

  uploadedFile.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  return uploadedFile.getUrl();
}

function getOrCreateSubfolder_(parentFolder, folderName) {
  const existing = parentFolder.getFoldersByName(folderName);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parentFolder.createFolder(folderName);
}

/**
 * Mengambil folder tujuan Drive berdasarkan ID, atau membuat folder default jika belum ada.
 */
function getOrCreateTargetFolder_() {
  if (GAS_CONFIG.DRIVE_FOLDER_ID) {
    return DriveApp.getFolderById(GAS_CONFIG.DRIVE_FOLDER_ID);
  }

  const existingFolders = DriveApp.getFoldersByName(GAS_CONFIG.DEFAULT_FOLDER_NAME);
  if (existingFolders.hasNext()) {
    return existingFolders.next();
  }

  return DriveApp.createFolder(GAS_CONFIG.DEFAULT_FOLDER_NAME);
}

/**
 * Mengambil sheet aktif atau sheet sesuai konfigurasi.
 */
function getTargetSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error(
      'Apps Script harus terikat ke Google Sheets (Extensions -> Apps Script).'
    );
  }

  if (GAS_CONFIG.SHEET_NAME) {
    return (
      spreadsheet.getSheetByName(GAS_CONFIG.SHEET_NAME) ||
      spreadsheet.insertSheet(GAS_CONFIG.SHEET_NAME)
    );
  }

  return spreadsheet.getActiveSheet();
}

/**
 * Menambahkan baris header otomatis jika sheet masih kosong.
 */
function ensureSheetHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, SHEET_HEADERS.length);
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);
    return;
  }

  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const existingHeaders = sheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map((h) => String(h || '').trim());

  SHEET_HEADERS.forEach((header) => {
    if (!existingHeaders.includes(header)) {
      const nextCol = existingHeaders.length + 1;
      const cell = sheet.getRange(1, nextCol);
      cell.setValue(header);
      cell.setFontWeight('bold');
      existingHeaders.push(header);
    }
  });
}

function normalizeMimeType_(mimeType, fileName) {
  const lowerMime = String(mimeType || '').toLowerCase().trim();
  if (lowerMime === 'image/jpg') return 'image/jpeg';
  if (GAS_CONFIG.ALLOWED_MIME_TYPES.includes(lowerMime)) return lowerMime;

  const lowerName = String(fileName || '').toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  return '';
}

function sanitizeText_(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function formatPhoneForSheet_(phone) {
  // Awalan apostrof menjaga angka 0 di depan dan simbol + agar tetap tersimpan sebagai teks di Sheets.
  return phone ? `'${phone}` : '';
}

function sanitizeFileName_(name) {
  return String(name)
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_');
}

function createJsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Mengambil seluruh baris data pendaftaran & kontrak dari Google Sheets (terbaru di atas).
 */
function listContractsFromSheet_() {
  const sheet = getTargetSheet_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) {
    return [];
  }

  const values = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const headers = values[0].map((h) => String(h || '').trim());
  const items = [];

  const colIndex = (name, fallbackIdx) => {
    const idx = headers.indexOf(name);
    return idx !== -1 ? idx : fallbackIdx;
  };

  for (let r = values.length - 1; r >= 1; r--) {
    const row = values[r];
    if (row.every((cell) => String(cell || '').trim() === '')) {
      continue;
    }

    const getCell = (name, fallbackIdx) => {
      const idx = colIndex(name, fallbackIdx);
      return idx >= 0 && idx < row.length ? String(row[idx] || '').trim() : '';
    };

    let parsedContractData = {};
    const rawJson = getCell('Data Kontrak JSON', 20);
    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson);
        if (parsed && typeof parsed === 'object') {
          parsedContractData = parsed;
        }
      } catch (err) {
        parsedContractData = {};
      }
    }

    items.push({
      rowNumber: r + 1,
      timestamp: getCell('Timestamp', 0),
      kecamatan: getCell('Kecamatan', 1),
      namaDesa: getCell('Nama Desa', 2),
      kepalaDesa: getCell('Nama Kepala Desa', 3),
      hpKepalaDesa: getCell('No. HP Kepala Desa', 4),
      alamatKantor: getCell('Alamat Kantor Desa', 5),
      emailDesa: getCell('Email Resmi Desa', 6),
      namaPendamping: getCell('Nama Pendamping (Sekretaris)', 7),
      hpPendamping: getCell('No. HP Pendamping (Sekretaris)', 8),
      namaOperator: getCell('Nama Operator', 9),
      hpOperator: getCell('No. HP Operator', 10),
      fileUrl: getCell('Link Bukti Transfer (Drive)', 11) || getCell('Link File Google Drive', 11),
      contractUrl: getCell('Link Kontrak .docx (Drive)', 12),
      nomorDesa: getCell('Nomor Surat Desa', 13),
      nomorPenyedia: getCell('Nomor Surat Penyedia', 14),
      tanggalPerjanjian: getCell('Tanggal Perjanjian', 15),
      tempatPerjanjian: getCell('Tempat Perjanjian', 16),
      nomorPerdes: getCell('Nomor Perdes APBDes', 17),
      kodeRekening: getCell('Kode Rekening', 18),
      sumberDana: getCell('Sumber Dana', 19),
      contractData: parsedContractData,
      mouSignedUrl: getCell('Link MOU TTD (Drive)', 21),
      statusVerifikasi: getCell('Status Verifikasi', 22),
      metodePembayaran:
        getCell('Metode Pembayaran', 23) ||
        parsedContractData.metodePembayaran ||
        '',
    });
  }

  return items;
}

function decodeValidatedUpload_(fileObj, label) {
  if (!fileObj || typeof fileObj !== 'object' || !fileObj.base64 || !fileObj.name) {
    throw new Error(`${label} wajib dilampirkan.`);
  }

  const normalizedMime = normalizeMimeType_(fileObj.mimeType, fileObj.name);
  if (!GAS_CONFIG.ALLOWED_MIME_TYPES.includes(normalizedMime)) {
    throw new Error(`Format ${label} tidak diizinkan. Gunakan JPG, JPEG, PNG, atau PDF.`);
  }

  const rawBase64 = String(fileObj.base64).replace(/^data:[^;]+;base64,/i, '').trim();
  if (!rawBase64) {
    throw new Error(`Konten base64 ${label} kosong.`);
  }

  const decodedBytes = Utilities.base64Decode(rawBase64);
  if (decodedBytes.length === 0) {
    throw new Error(`File ${label} tidak valid atau berukuran 0 byte.`);
  }
  if (decodedBytes.length > GAS_CONFIG.MAX_FILE_SIZE_BYTES) {
    throw new Error(`Ukuran ${label} melebihi batas maksimal 10 MB.`);
  }

  return {
    fileBytes: decodedBytes,
    fileMimeType: normalizedMime,
    originalFileName: String(fileObj.name),
  };
}

function saveSignedMouToDrive_(data) {
  const rootFolder = getOrCreateTargetFolder_();
  const folder = getOrCreateSubfolder_(
    rootFolder,
    GAS_CONFIG.SIGNED_MOU_SUBFOLDER_NAME
  );
  const timestampSlug = Utilities.formatDate(
    new Date(),
    GAS_CONFIG.TIMEZONE,
    'yyyyMMdd-HHmmss'
  );
  const safeFileName = sanitizeFileName_(
    `MOU_TTD_${data.kecamatan}_${data.namaDesa}_${timestampSlug}_${data.originalFileName}`
  );

  const blob = Utilities.newBlob(data.fileBytes, data.fileMimeType, safeFileName);
  const uploadedFile = folder.createFile(blob);

  uploadedFile.setSharing(
    DriveApp.Access.ANYONE_WITH_LINK,
    DriveApp.Permission.VIEW
  );

  return uploadedFile.getUrl();
}

/**
 * Mengunggah MOU bertanda tangan & bukti pembayaran untuk baris MOU yang sudah ada di Sheet.
 */
function handleUploadProof_(payload) {
  const rowNumber = Number(payload.rowNumber);
  const kecamatan = sanitizeText_(payload.kecamatan);
  const namaDesa = sanitizeText_(payload.namaDesa);

  if (!rowNumber || rowNumber < 2) {
    throw new Error('Nomor baris kontrak tidak valid. Silakan muat ulang daftar kontrak.');
  }

  const decodedProof = decodeValidatedUpload_(payload.file, 'Bukti Pembayaran');
  const decodedMou = payload.mouSignedFile
    ? decodeValidatedUpload_(payload.mouSignedFile, 'MOU Bertanda Tangan')
    : null;

  const sheet = getTargetSheet_();
  const lastRow = sheet.getLastRow();
  if (rowNumber > lastRow) {
    throw new Error('Data kontrak tidak ditemukan di Google Sheets.');
  }

  const lastCol = Math.max(sheet.getLastColumn(), 23);
  const headers = sheet
    .getRange(1, 1, 1, lastCol)
    .getDisplayValues()[0]
    .map((h) => String(h || '').trim());

  let proofCol = headers.indexOf('Link Bukti Transfer (Drive)');
  if (proofCol === -1) proofCol = headers.indexOf('Link File Google Drive');
  if (proofCol === -1) proofCol = headers.indexOf('Transfer');
  if (proofCol === -1) proofCol = 11; // Kolom L

  let mouCol = headers.indexOf('Link MOU TTD (Drive)');
  if (mouCol === -1) {
    mouCol = 21; // Kolom V
    if (!headers[mouCol]) {
      sheet.getRange(1, mouCol + 1).setValue('Link MOU TTD (Drive)').setFontWeight('bold');
    }
  }

  let statusCol = headers.indexOf('Status Verifikasi');
  if (statusCol === -1) {
    statusCol = 22; // Kolom W
    if (!headers[statusCol]) {
      sheet.getRange(1, statusCol + 1).setValue('Status Verifikasi').setFontWeight('bold');
    }
  }

  const rowKecamatan = String(sheet.getRange(rowNumber, 2).getDisplayValue() || '').trim();
  const rowDesa = String(sheet.getRange(rowNumber, 3).getDisplayValue() || '').trim();
  const metaKec = kecamatan || rowKecamatan || 'Desa';
  const metaDesa = namaDesa || rowDesa || 'Mateng';

  let fileUrl = '';
  if (decodedProof) {
    fileUrl = saveTransferProofToDrive_({
      kecamatan: metaKec,
      namaDesa: metaDesa,
      fileBytes: decodedProof.fileBytes,
      fileMimeType: decodedProof.fileMimeType,
      originalFileName: decodedProof.originalFileName,
    });
    sheet.getRange(rowNumber, proofCol + 1).setValue(fileUrl);
  }

  let mouSignedUrl = '';
  if (decodedMou) {
    mouSignedUrl = saveSignedMouToDrive_({
      kecamatan: metaKec,
      namaDesa: metaDesa,
      fileBytes: decodedMou.fileBytes,
      fileMimeType: decodedMou.fileMimeType,
      originalFileName: decodedMou.originalFileName,
    });
    sheet.getRange(rowNumber, mouCol + 1).setValue(mouSignedUrl);
  }

  sheet.getRange(rowNumber, statusCol + 1).setValue('Menunggu Verifikasi');

  return createJsonResponse_({
    result: 'success',
    message:
      'MOU bertanda tangan & bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.',
    rowNumber: rowNumber,
    fileUrl: fileUrl,
    mouSignedUrl: mouSignedUrl,
    statusVerifikasi: 'Menunggu Verifikasi',
  });
}

function toRomanMonth_(monthNumber) {
  const romans = [
    '',
    'I',
    'II',
    'III',
    'IV',
    'V',
    'VI',
    'VII',
    'VIII',
    'IX',
    'X',
    'XI',
    'XII',
  ];
  return romans[monthNumber] || 'XII';
}

function formatNomorPenyedia_(seq, tanggalPerjanjian) {
  let month = Number(
    Utilities.formatDate(new Date(), GAS_CONFIG.TIMEZONE, 'M')
  );
  let year = Utilities.formatDate(new Date(), GAS_CONFIG.TIMEZONE, 'yyyy');

  const str = String(tanggalPerjanjian || '').trim();
  if (str.includes('/')) {
    const parts = str.split('/').map((s) => s.trim());
    if (parts.length === 3) {
      const m = Number(parts[1]);
      const y = Number(parts[2]);
      if (m >= 1 && m <= 12) month = m;
      if (y >= 2000) year = String(y);
    }
  }

  const padded = String(seq).padStart(3, '0');
  return `${padded}/A/TAT/${toRomanMonth_(month)}/${year}`;
}

function getNextProviderSequence_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return 1;
  }

  const lastCol = Math.max(sheet.getLastColumn(), 15);
  const headers = sheet
    .getRange(1, 1, 1, lastCol)
    .getDisplayValues()[0]
    .map((h) => String(h || '').trim());
  let colIdx = headers.indexOf('Nomor Surat Penyedia');
  if (colIdx === -1) colIdx = 14; // Kolom O (0-based 14)

  const colValues = sheet
    .getRange(2, colIdx + 1, lastRow - 1, 1)
    .getDisplayValues();
  let maxSeq = 0;

  for (let i = 0; i < colValues.length; i++) {
    const val = String(colValues[i][0] || '').trim();
    const match = val.match(/^(\d+)\/A\/TAT\//i);
    if (match) {
      const num = Number(match[1]);
      if (!Number.isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }

  return Math.max(maxSeq + 1, lastRow);
}
