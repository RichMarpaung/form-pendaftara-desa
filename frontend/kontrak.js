'use strict';

(function () {
  const shared = window.MATA_KUAAT_SHARED;

  const state = {
    allItems: [],
    filteredItems: [],
    activeValues: null,
    activeDesaName: '',
    uploadTargetItem: null,
    isUploadingProof: false,
  };

  const els = {
    alert: document.getElementById('contractsAlert'),
    searchInput: document.getElementById('searchInput'),
    kecamatanFilter: document.getElementById('kecamatanFilter'),
    refreshBtn: document.getElementById('refreshBtn'),
    summary: document.getElementById('contractsSummary'),
    list: document.getElementById('contractsList'),
    modal: document.getElementById('contractModal'),
    modalBackdrop: document.getElementById('contractModalBackdrop'),
    closeModalBtn: document.getElementById('closeContractModalBtn'),
    modalDownloadDocxBtn: document.getElementById('modalDownloadDocxBtn'),
    printContractBtn: document.getElementById('printContractBtn'),
    previewDoc: document.getElementById('contractPreviewDocument'),
    uploadModal: document.getElementById('uploadProofModal'),
    uploadBackdrop: document.getElementById('uploadProofBackdrop'),
    closeUploadBtn: document.getElementById('closeUploadProofBtn'),
    uploadTargetLabel: document.getElementById('uploadProofTargetLabel'),
    modalProofFileInput: document.getElementById('modalProofFileInput'),
    modalProofError: document.getElementById('modalProofError'),
    submitModalProofBtn: document.getElementById('submitModalProofBtn'),
  };

  function showAlert(type, title, message) {
    els.alert.className = `alert is-${type}`;
    els.alert.innerHTML = '';

    const content = document.createElement('div');
    content.className = 'alert-content';

    const titleEl = document.createElement('p');
    titleEl.className = 'alert-title';
    titleEl.textContent = title;

    const msgEl = document.createElement('p');
    msgEl.className = 'alert-message';
    msgEl.textContent = message;

    content.append(titleEl, msgEl);
    els.alert.appendChild(content);
  }

  function hideAlert() {
    els.alert.className = 'alert is-hidden';
    els.alert.innerHTML = '';
  }

  function mergeWithLocalCache(remoteItems) {
    const localItems = shared.getLocalContractCache();
    if (!Array.isArray(remoteItems) || remoteItems.length === 0) {
      return localItems;
    }

    const seenKeys = new Set(
      remoteItems.map(
        (item) =>
          `${(item.kecamatan || '').toLowerCase()}|${(item.namaDesa || '').toLowerCase()}|${item.timestamp || ''}`
      )
    );

    const merged = remoteItems.slice();
    localItems.forEach((local) => {
      const key = `${(local.kecamatan || '').toLowerCase()}|${(local.namaDesa || '').toLowerCase()}|${local.timestamp || ''}`;
      const sameDesaExists = remoteItems.some(
        (r) =>
          (r.kecamatan || '').toLowerCase() === (local.kecamatan || '').toLowerCase() &&
          (r.namaDesa || '').toLowerCase() === (local.namaDesa || '').toLowerCase()
      );
      if (!seenKeys.has(key) && !sameDesaExists) {
        merged.push(local);
      }
    });
    return merged;
  }

  async function loadContracts() {
    hideAlert();
    els.refreshBtn.disabled = true;
    els.refreshBtn.textContent = 'Memuat...';
    els.summary.textContent = 'Mengambil daftar kontrak dari Google Sheets...';
    els.list.innerHTML = '';

    try {
      const url = `${shared.WEBHOOK_URL}?action=list`;
      const response = await fetch(url, { method: 'GET', redirect: 'follow' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();

      if (data && data.result === 'success' && Array.isArray(data.items)) {
        state.allItems = data.items;
        if (state.allItems.length === 0) {
          els.summary.textContent = 'Belum ada kontrak yang tersimpan.';
        }
      } else {
        // Apps Script masih versi lama (belum mendukung ?action=list)
        state.allItems = shared.getLocalContractCache();
        showAlert(
          'error',
          'Apps Script Belum Diperbarui untuk Daftar Kontrak',
          'Deployment Apps Script Anda masih versi lama. Perbarui kode gas/Code.js dan Deploy New Version agar seluruh kontrak dari Google Sheets muncul di sini. Sementara ini menampilkan data tersimpan di browser ini.'
        );
      }
    } catch (error) {
      state.allItems = shared.getLocalContractCache();
      showAlert(
        'error',
        'Gagal Memuat dari Google Sheets',
        `Tidak dapat terhubung ke Google Sheets (${error.message}). Menampilkan data tersimpan di browser ini jika tersedia.`
      );
    } finally {
      els.refreshBtn.disabled = false;
      els.refreshBtn.textContent = 'Muat Ulang';
      applyFilters();
    }
  }

  function applyFilters() {
    const query = (els.searchInput.value || '').trim().toLowerCase();
    const kec = (els.kecamatanFilter.value || '').trim().toLowerCase();

    state.filteredItems = state.allItems.filter((item) => {
      if (kec && (item.kecamatan || '').toLowerCase() !== kec) {
        return false;
      }
      if (!query) return true;
      const cd = item.contractData || {};
      const haystack = [
        item.namaDesa,
        item.kecamatan,
        item.kepalaDesa,
        item.nomorDesa || cd.nomorDesa,
        item.nomorPenyedia || cd.nomorPenyedia,
        item.namaOperator,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    renderList();
  }

  function renderList() {
    els.list.innerHTML = '';
    const total = state.allItems.length;
    const shown = state.filteredItems.length;

    els.summary.textContent =
      total === 0
        ? 'Belum ada data kontrak.'
        : `Menampilkan ${shown} dari ${total} kontrak terdaftar.`;

    if (shown === 0) {
      const empty = document.createElement('div');
      empty.className = 'contracts-empty';
      empty.textContent =
        total === 0
          ? 'Belum ada kontrak desa yang tercatat. Silakan isi Formulir Pendaftaran terlebih dahulu.'
          : 'Tidak ada kontrak yang cocok dengan pencarian Anda.';
      els.list.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();

    state.filteredItems.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'contract-item-card';

      const header = document.createElement('div');
      header.className = 'contract-item-header';

      const titleWrap = document.createElement('div');
      const title = document.createElement('h2');
      title.className = 'contract-item-title';
      title.textContent = `Desa ${item.namaDesa || '-'}`;

      const subtitle = document.createElement('p');
      subtitle.className = 'contract-item-subtitle';
      subtitle.textContent = `Kecamatan ${item.kecamatan || '-'} • Kepala Desa: ${item.kepalaDesa || '-'}`;

      titleWrap.append(title, subtitle);

      const timeBadge = document.createElement('span');
      timeBadge.className = 'contract-item-date';
      timeBadge.textContent = item.timestamp || item.tanggalPerjanjian || 'Tersimpan';

      header.append(titleWrap, timeBadge);

      const meta = document.createElement('div');
      meta.className = 'contract-item-meta';
      const cd = item.contractData || {};
      const nomorDesa = item.nomorDesa || cd.nomorDesa || 'Belum diisi';
      const nomorPenyedia = item.nomorPenyedia || cd.nomorPenyedia || '-';
      const tglPerjanjian =
        item.tanggalPerjanjian || cd.tanggalPerjanjian || 'Belum diisi';
      const hasProof = Boolean(item.fileUrl && String(item.fileUrl).trim());

      meta.innerHTML = '';
      const statusSpan = document.createElement('span');
      statusSpan.className = `contract-meta-pill ${hasProof ? 'status-pill-paid' : 'status-pill-pending'}`;
      statusSpan.textContent = hasProof
        ? 'Bukti Pembayaran Terunggah'
        : 'Menunggu Bukti Transfer';
      meta.appendChild(statusSpan);

      [
        `No. Desa: ${nomorDesa}`,
        `No. Penyedia: ${nomorPenyedia}`,
        `Tgl Perjanjian: ${tglPerjanjian}`,
      ].forEach((text) => {
        const span = document.createElement('span');
        span.className = 'contract-meta-pill';
        span.textContent = text;
        meta.appendChild(span);
      });

      const actions = document.createElement('div');
      actions.className = 'contract-item-actions';

      const previewBtn = document.createElement('button');
      previewBtn.type = 'button';
      previewBtn.className = 'btn-primary btn-sm';
      previewBtn.textContent = 'Pratinjau & Cetak PDF';
      previewBtn.addEventListener('click', () => openPreview(item));

      const docxBtn = document.createElement('button');
      docxBtn.type = 'button';
      docxBtn.className = 'btn-secondary btn-sm';
      docxBtn.textContent = 'Download .docx';
      docxBtn.addEventListener('click', () => downloadDocx(item));

      actions.append(previewBtn, docxBtn);

      if (!hasProof && item.rowNumber) {
        const uploadBtn = document.createElement('button');
        uploadBtn.type = 'button';
        uploadBtn.className = 'btn-secondary btn-secondary-accent btn-sm';
        uploadBtn.textContent = 'Upload Bukti Pembayaran';
        uploadBtn.addEventListener('click', () => openUploadModal(item));
        actions.appendChild(uploadBtn);
      }

      if (item.contractUrl) {
        const driveContractLink = document.createElement('a');
        driveContractLink.href = item.contractUrl;
        driveContractLink.target = '_blank';
        driveContractLink.rel = 'noopener noreferrer';
        driveContractLink.className = 'btn-secondary btn-sm btn-link';
        driveContractLink.textContent = 'Drive (.docx)';
        actions.appendChild(driveContractLink);
      }

      card.append(header, meta, actions);
      fragment.appendChild(card);
    });

    els.list.appendChild(fragment);
  }

  function openPreview(item) {
    const values = shared.recordToTemplateValues(item);
    state.activeValues = values;
    state.activeDesaName = item.namaDesa || 'Desa';
    els.previewDoc.innerHTML = shared.buildContractHtml(values);
    els.modal.classList.remove('is-hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    els.modal.classList.add('is-hidden');
    document.body.style.overflow = '';
  }

  async function downloadDocx(item) {
    try {
      const values = shared.recordToTemplateValues(item);
      await shared.downloadContractDocxFromValues(values, item.namaDesa || 'Desa');
    } catch (error) {
      showAlert(
        'error',
        'Gagal Mengunduh Kontrak (.docx)',
        error.message || 'Terjadi kesalahan saat membuat dokumen.'
      );
    }
  }

  function openUploadModal(item) {
    state.uploadTargetItem = item;
    if (els.uploadTargetLabel) {
      els.uploadTargetLabel.textContent = `Desa ${item.namaDesa || '-'} — Kecamatan ${item.kecamatan || '-'}`;
    }
    if (els.modalProofFileInput) {
      els.modalProofFileInput.value = '';
    }
    if (els.modalProofError) {
      els.modalProofError.textContent = '';
    }
    if (els.uploadModal) {
      els.uploadModal.classList.remove('is-hidden');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeUploadModal() {
    if (state.isUploadingProof) return;
    state.uploadTargetItem = null;
    if (els.uploadModal) {
      els.uploadModal.classList.add('is-hidden');
      document.body.style.overflow = '';
    }
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const str = String(reader.result || '');
        const idx = str.indexOf(',');
        if (idx === -1) {
          reject(new Error('Format file tidak valid.'));
          return;
        }
        resolve(str.slice(idx + 1));
      };
      reader.onerror = () => reject(new Error('Gagal membaca file.'));
      reader.readAsDataURL(file);
    });
  }

  async function handleModalProofUpload() {
    if (state.isUploadingProof || !state.uploadTargetItem) return;

    const file =
      els.modalProofFileInput && els.modalProofFileInput.files
        ? els.modalProofFileInput.files[0]
        : null;
    if (!file) {
      els.modalProofError.textContent = 'Silakan pilih file bukti transfer.';
      return;
    }

    const ext = (file.name.toLowerCase().split('.').pop() || '').trim();
    if (!['jpg', 'jpeg', 'png', 'pdf'].includes(ext)) {
      els.modalProofError.textContent =
        'Format file harus JPG, JPEG, PNG, atau PDF.';
      return;
    }
    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      els.modalProofError.textContent =
        'Ukuran file tidak boleh kosong atau melebihi 10 MB.';
      return;
    }

    els.modalProofError.textContent = '';
    state.isUploadingProof = true;
    els.submitModalProofBtn.disabled = true;
    els.submitModalProofBtn.classList.add('is-loading');
    els.submitModalProofBtn.querySelector('.btn-text').textContent =
      'Mengunggah Bukti...';

    try {
      const base64 = await readFileAsBase64(file);
      const mimeType =
        file.type === 'image/jpg'
          ? 'image/jpeg'
          : file.type ||
            (ext === 'pdf'
              ? 'application/pdf'
              : ext === 'png'
                ? 'image/png'
                : 'image/jpeg');

      const response = await fetch(shared.WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        redirect: 'follow',
        body: JSON.stringify({
          action: 'uploadProof',
          rowNumber: state.uploadTargetItem.rowNumber,
          kecamatan: state.uploadTargetItem.kecamatan,
          namaDesa: state.uploadTargetItem.namaDesa,
          file: {
            name: file.name,
            mimeType: mimeType,
            size: file.size,
            base64: base64,
          },
        }),
      });

      const data = await response.json();
      if (!data || data.result !== 'success') {
        throw new Error(
          (data && data.message) || 'Gagal mengunggah bukti pembayaran.'
        );
      }

      const uploadedDesa = state.uploadTargetItem.namaDesa;
      state.isUploadingProof = false;
      closeUploadModal();
      showAlert(
        'success',
        'Bukti Pembayaran Berhasil Diunggah',
        `Bukti transfer untuk Desa ${uploadedDesa} sudah tersimpan ke Google Drive dan ditautkan ke Surat MOU.`
      );
      await loadContracts();
    } catch (error) {
      els.modalProofError.textContent =
        error.message || 'Gagal mengunggah bukti pembayaran.';
    } finally {
      state.isUploadingProof = false;
      els.submitModalProofBtn.disabled = false;
      els.submitModalProofBtn.classList.remove('is-loading');
      els.submitModalProofBtn.querySelector('.btn-text').textContent =
        'Kirim Bukti Pembayaran';
    }
  }

  function bindEvents() {
    els.searchInput.addEventListener('input', applyFilters);
    els.kecamatanFilter.addEventListener('change', applyFilters);
    els.refreshBtn.addEventListener('click', loadContracts);

    els.closeModalBtn.addEventListener('click', closeModal);
    els.modalBackdrop.addEventListener('click', closeModal);
    els.printContractBtn.addEventListener('click', () => window.print());
    els.modalDownloadDocxBtn.addEventListener('click', async () => {
      if (!state.activeValues) return;
      try {
        await shared.downloadContractDocxFromValues(
          state.activeValues,
          state.activeDesaName
        );
      } catch (error) {
        showAlert('error', 'Gagal Mengunduh .docx', error.message);
      }
    });

    if (els.closeUploadBtn) {
      els.closeUploadBtn.addEventListener('click', closeUploadModal);
    }
    if (els.uploadBackdrop) {
      els.uploadBackdrop.addEventListener('click', closeUploadModal);
    }
    if (els.submitModalProofBtn) {
      els.submitModalProofBtn.addEventListener('click', handleModalProofUpload);
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!els.modal.classList.contains('is-hidden')) {
          closeModal();
        } else if (els.uploadModal && !els.uploadModal.classList.contains('is-hidden')) {
          closeUploadModal();
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    loadContracts();
  });
})();
