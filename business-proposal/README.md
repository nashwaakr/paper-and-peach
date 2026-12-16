# Business Proposal Workspace — Paper and Peach

Direktori ini berisi seluruh dokumen, model keuangan, catatan riset, dan referensi resmi untuk **Proposal Business Plan Mata Kuliah Kewirausahaan** usaha kreatif **Paper and Peach** (`https://paper-and-peach.vercel.app/`).

Seluruh dokumen disusun mengikuti struktur wajib dosen pada `references/SISTEMATIKA PROPOSAL BUSINESS PLAN.pdf` tanpa memodifikasi kode sumber maupun konfigurasi deployment website Paper and Peach yang berada di direktori utama repositori.

---

## 1. Daftar Berkas yang Dihasilkan

| No | Berkas | Lokasi | Deskripsi |
| :---: | :--- | :--- | :--- |
| 1 | `Paper_and_Peach_Business_Plan.docx` | `business-proposal/documents/` | Proposal Business Plan (21 halaman) berbahasa Indonesia yang sederhana dan mudah dipahami ala mahasiswa/pebisnis pemula, dengan desain editorial Paper and Peach (`Poppins` + `Lato`), sampul minimalis, tabel bersih, 2 grafik keuangan, 2 diagram alur kerja & pembagian tim, Daftar Isi otomatis, serta Daftar Pustaka. |
| 2 | `Paper_and_Peach_Business_Plan.pdf` | `business-proposal/documents/` | Versi final siap cetak/kumpul (A4) yang diekspor langsung dari berkas DOCX melalui Microsoft Word sehingga isi, nomor halaman Daftar Isi, tabel, dan grafik 100% konsisten. |
| 3 | `Financial_Projection.xlsx` | `business-proposal/financial/` | Model keuangan dinamis berbahasa Indonesia (IDR) dengan 7 lembar kerja saling terhubung menggunakan formula Excel aktif (*Ringkasan & Kelayakan*, *Modal Awal*, *HPP Produk*, *Biaya Operasional*, *Proyeksi Pendapatan*, *Laba Rugi & Arus Kas*, serta *Skenario & 3 Tahun*). |
| 4 | `Research_and_Source_Notes.md` | `business-proposal/research/` | Laporan penemuan & penerapan Agent Skills, hasil verifikasi kode sumber website, data riset pasar Indonesia beserta sumber & tahun terbit, perhitungan TAM/SAM/SOM, serta daftar asumsi keuangan. |
| 5 | `SISTEMATIKA PROPOSAL BUSINESS PLAN.pdf` | `business-proposal/references/` | Dokumen pedoman resmi sistematika proposal dari dosen pengampu (acuan utama struktur bab dan subbab). |
| 6 | `README.md` | `business-proposal/` | Dokumentasi ringkas direktori proposal, asumsi keuangan utama, dan daftar item yang memerlukan konfirmasi pengguna. |

---

## 2. Ringkasan Asumsi Keuangan Utama (IDR — Skenario Dasar Tahun 1)

Seluruh angka berikut dihitung otomatis dari `financial/Financial_Projection.xlsx` (0 kesalahan formula):

- **Total Kebutuhan Modal Awal:** `Rp9.500.000`
  - Investasi Peralatan (*CapEx*): `Rp6.200.000` (Mesin Press Pin Talent 32/44/58mm, Circle Cutter, Printer Epson EcoTank L3210, Paper Trimmer & alat laminasi; penyusutan garis lurus `Rp181.250/bulan`).
  - Biaya Persiapan Usaha: `Rp1.000.000` (domain kustom, sampel *proofing*, kemasan awal; hosting Vercel & Supabase *free tier* `Rp0`).
  - Modal Kerja Awal & *Buffer*: `Rp2.300.000`.
- **Model Produksi:** *Hybrid capital-light* (Button Pin & Cetak Photobooth diproduksi *in-house*; Die-Cut & A5 Kiss-Cut Sticker pada Tahun 1 bermitra cetak-potong vinyl A3+ dengan percetakan lokal Surabaya).
- **Biaya Operasional Tetap (*Fixed Cost*):** `Rp2.231.250/bulan` (`Rp26.775.000/tahun`), terdiri dari `Rp2.050.000/bulan` biaya kas (listrik/internet, pemasaran digital, pemeliharaan, administrasi, dan tunjangan operasional awal 5 anggota tim) + `Rp181.250/bulan` penyusutan non-kas. Sewa studio rumahan diasumsikan `Rp0` (`[PERLU DIKONFIRMASI]`).
- **Proyeksi Pendapatan Tahun 1 (*Ramp-Up* Bulan 1 = 60% hingga Bulan 12 = 135%):**
  - Omzet Harian Rata-rata (26 hari kerja/bln): `Rp237.970/hari`
  - Omzet Bulanan Rata-rata: `Rp6.187.213/bulan`
  - Omzet Tahunan Tahun 1: `Rp74.246.550/tahun` (`14.644` unit gabungan)
- **Profitabilitas & Kelayakan Finansial:**
  - Total HPP Tahun 1: `Rp27.142.800` -> Laba Kotor `Rp47.103.750` (Margin Kotor `63,4%`)
  - Laba Bersih Tahun 1: `Rp20.328.750` (Margin Bersih `27,4%`; PPh Final UMKM OP `< Rp500 juta` = `0%` sesuai PP 55/2022)
  - **BEP Bulanan:** `Rp3.516.973/bulan` atau `694 unit gabungan/bulan` (*Margin of Safety* `43,2%`)
  - **ROI Tahun 1:** `214,0%`
  - **Payback Period:** `5,07 bulan` (basis rata-rata arus kas operasional) atau `7,39 bulan` (basis arus kas kumulatif aktual memperhitungkan *ramp-up*).
- **Uji Sensitivitas 3 Skenario Tahun 1:**
  - Konservatif (`-30%`): Omzet `Rp51.972.585` | Laba Bersih `Rp6.197.625` | ROI `65,2%`
  - Dasar (`100%`): Omzet `Rp74.246.550` | Laba Bersih `Rp20.328.750` | ROI `214,0%`
  - Optimistis (`+30%`): Omzet `Rp96.520.515` | Laba Bersih `Rp34.459.875` | ROI `362,7%`

---

## 3. Daftar Informasi yang Masih Memerlukan Konfirmasi (`[PERLU DIKONFIRMASI]`)

Sebelum proposal dikumpulkan kepada dosen pengampu, mohon lengkapi atau konfirmasi data aktual berikut (seluruhnya telah diberi penanda `[PERLU DIKONFIRMASI]` di dalam dokumen DOCX):

1. **Identitas Akademik:** Nama lengkap & NIM seluruh anggota kelompok, Program Studi, Fakultas, nama Perguruan Tinggi (sementara merujuk indikasi titik COD UPN "Veteran" Jawa Timur, Surabaya), nama Dosen Pengampu, serta tanggal penyusunan.
2. **Alamat Studio Operasional:** Alamat fisik sekretariat/studio produksi di Surabaya.
3. **Skema Modal Aktual:** Apakah modal awal `Rp9.500.000` berasal dari patungan 5 anggota (`@ Rp1.900.000`), modal pribadi, atau pengajuan hibah (misalnya P2MW).
4. **Status Sewa Tempat & Tunjangan Tim:** Konfirmasi apakah benar tanpa sewa ruang tambahan (`Rp0/bulan`) serta apakah tunjangan awal tim (`Rp1.000.000/bulan`) sesuai rencana kelompok.
5. **Riwayat Penjualan & Media Sosial:** Data transaksi aktual (jika sudah ada uji coba penjualan) dan tautan akun resmi Instagram/TikTok Paper and Peach.
