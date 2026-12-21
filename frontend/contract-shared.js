'use strict';

/**
 * Modul bersama untuk konfigurasi webhook, rendering pratinjau kontrak A4,
 * dan pembuatan file .docx dari template.
 */
window.MATA_KUAAT_SHARED = (function () {
  const WEBHOOK_URL =
    'https://script.google.com/macros/s/AKfycbxleNmZ6eHXKHZMXHaeFm3kKWctAF4Eg_EBd6XSNNF7kvhLON3HyVzvp7eWob66mdpa/exec';

  const LOCAL_CACHE_KEY = 'matakuaat_contracts_cache_v1';

  const INDONESIAN_DAYS = [
    'Minggu',
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
  ];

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

  function getIndonesianDayName(dateStr) {
    if (!dateStr) return '……………';
    const str = String(dateStr).trim();
    let year, month, day;
    if (str.includes('/')) {
      const parts = str.split('/').map((s) => Number(s.trim()));
      if (parts.length !== 3 || parts.some(Number.isNaN)) return '……………';
      [day, month, year] = parts;
    } else {
      const parts = str.split('-').map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) return '……………';
      [year, month, day] = parts;
    }
    const dateObj = new Date(year, month - 1, day);
    return INDONESIAN_DAYS[dateObj.getDay()] || '……………';
  }

  function formatDateIndo(dateStr, fallback = '… / … / 2026') {
    if (!dateStr) return fallback;
    const trimmed = String(dateStr).trim();
    if (!trimmed) return fallback;
    if (trimmed.includes('/')) return trimmed;
    const parts = trimmed.split('-');
    if (parts.length !== 3) return trimmed;
    return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
  }

  function pick(val, fallback) {
    const s = val !== undefined && val !== null ? String(val).trim() : '';
    return s || fallback;
  }

  /**
   * Mengonversi satu record (dari Google Sheets atau cache lokal) menjadi
   * 36 nilai placeholder template kontrak.
   */
  function recordToTemplateValues(record) {
    const r = record || {};
    const cd =
      r.contractData && typeof r.contractData === 'object' ? r.contractData : {};

    const kecamatan = pick(r.kecamatan, '');
    const namaDesa = pick(r.namaDesa, '');
    const kepalaDesa = pick(r.kepalaDesa, '');
    const hpKepalaDesa = pick(r.hpKepalaDesa, '');
    const alamatKantor = pick(r.alamatKantor, '');
    const emailDesa = pick(r.emailDesa, '');
    const namaPendamping = pick(r.namaPendamping, '');
    const namaOperator = pick(r.namaOperator, '');
    const hpOperator = pick(r.hpOperator, '');

    const kontakParts = [hpOperator || hpKepalaDesa, emailDesa].filter(Boolean);
    const kontakLayanan =
      kontakParts.length > 0 ? kontakParts.join(' / ') : '……………….';

    const tempatDefault = namaDesa ? `Desa ${namaDesa}` : '…………………………';
    const tanggalPerjanjian = pick(
      cd.tanggalPerjanjian || r.tanggalPerjanjian,
      '… / … / 2026'
    );
    const formattedTanggalPerjanjian = formatDateIndo(
      tanggalPerjanjian,
      '… / … / 2026'
    );
    const computedHari =
      cd.hariPerjanjian || getIndonesianDayName(formattedTanggalPerjanjian);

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
      nomorDesa: pick(cd.nomorDesa || r.nomorDesa, '…………'),
      nomorPenyedia: pick(cd.nomorPenyedia || r.nomorPenyedia, '…………'),
      hariPerjanjian: pick(computedHari, '……………'),
      tanggalPerjanjian: formattedTanggalPerjanjian,
      tempatPerjanjian: pick(
        cd.tempatPerjanjian || r.tempatPerjanjian,
        tempatDefault
      ),
      jabatanPihakPertama: pick(cd.jabatanPihakPertama, 'Kepala Desa'),
      dasarSkPihakPertama: pick(cd.dasarSkPihakPertama, '…………………………'),
      nomorSkPihakPertama: pick(cd.nomorSkPihakPertama, '…………'),
      tanggalSkPihakPertama: formatDateIndo(
        cd.tanggalSkPihakPertama,
        '… / … / 2026'
      ),
      tahunAnggaran: pick(cd.tahunAnggaran, '2026'),
      nomorPerdes: pick(cd.nomorPerdes || r.nomorPerdes, '…………'),
      namaKegiatan: pick(cd.namaKegiatan, '…………………………'),
      kodeRekening: pick(cd.kodeRekening || r.kodeRekening, '…………………………'),
      sumberDana: pick(cd.sumberDana || r.sumberDana, '…………………………'),
      nomorDpa: pick(cd.nomorDpa, '…………'),
      tanggalDpa: formatDateIndo(cd.tanggalDpa, '… / … / 2026'),
      ketentuanPengadaan: pick(cd.ketentuanPengadaan, '…………………………'),
      nomorNegosiasi: pick(cd.nomorNegosiasi, '…………'),
      tanggalNegosiasi: formatDateIndo(cd.tanggalNegosiasi, '… / … / 2026'),
      tanggalMulai: formatDateIndo(cd.tanggalMulai, '… / … / 2026'),
      jadwalPersiapan: pick(cd.jadwalPersiapan, '…………………………'),
      tanggalBimtek: formatDateIndo(cd.tanggalBimtek, '… / … / 2026'),
      lokasiBimtek: pick(cd.lokasiBimtek, '…………………………'),
      tanggalLayananMulai: formatDateIndo(
        cd.tanggalLayananMulai,
        '… / … / 2026'
      ),
      tanggalLayananSelesai: formatDateIndo(
        cd.tanggalLayananSelesai,
        '… / … / 2027'
      ),
      tanggalPemeriksaanAkhir: formatDateIndo(
        cd.tanggalPemeriksaanAkhir,
        '… / … / 2027'
      ),
      namaPihakKedua: 'Adam M Tanniewa',
    };
  }

  function buildContractHtml(values) {
    const v = values || {};
    const e = (key) => escapeHtml(v[key] !== undefined ? v[key] : '');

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
        Pemerintah desa menunjuk ${e('namaPendamping')} sebagai penanggung jawab, menyediakan data sumber yang telah diperiksa dan menugaskan operator ${e('namaOperator')} untuk Penginputan data dan pengujian. Penyedia menunjuk RIC RONA SELAMAT MARPAUNG, menjaga kerahasiaan data warga, membatasi akses sesuai tugas dan mencatat tindak lanjut gangguan.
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

  async function generateContractDocxFromValues(values) {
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

  async function downloadContractDocxFromValues(values, desaName) {
    const blob = await generateContractDocxFromValues(values);
    const safeDesa = (desaName || 'Desa').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Surat_Perjanjian_MATA_KUAAT_${safeDesa}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function saveLocalContractCache(record) {
    try {
      const existing = getLocalContractCache();
      existing.unshift(record);
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(existing.slice(0, 100)));
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }

  function getLocalContractCache() {
    try {
      const raw = localStorage.getItem(LOCAL_CACHE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return {
    WEBHOOK_URL,
    getIndonesianDayName,
    formatDateIndo,
    recordToTemplateValues,
    buildContractHtml,
    generateContractDocxFromValues,
    downloadContractDocxFromValues,
    saveLocalContractCache,
    getLocalContractCache,
  };
})();
