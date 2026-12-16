# Research and Source Notes — Paper and Peach Business Plan Proposal

Dokumen ini mendokumentasikan seluruh hasil investigasi proyek, riset pasar Indonesia, analisis kompetitor, kerangka strategi bisnis, asumsi keuangan, daftar sumber rujukan, serta daftar informasi yang masih memerlukan konfirmasi (`[PERLU DIKONFIRMASI]`) untuk Proposal Business Plan **Paper and Peach**.

---

## 1. Laporan Ketersediaan dan Pemanfaatan Agent Skills (Fase 1)

| Nama Skill | Lokasi Instalasi | Status | Penerapan dalam Proyek |
| :--- | :--- | :--- | :--- |
| `business-analyst` | `.agent/skills/business-analyst/SKILL.md` | Terbaca & Diterapkan | Penyusunan kerangka KPI, segmentasi, persona konsumen, *unit economics*, dan rekomendasi strategis. |
| `competitive-landscape` | `.agent/skills/competitive-landscape/SKILL.md` & `resources/implementation-playbook.md` | Terbaca & Diterapkan | Analisis Porter's Five Forces, Blue Ocean Four Actions Framework, peta positioning 2D, profil kompetitor, dan matriks harga. |
| `startup-business-analyst-business-case` | `.agent/skills/startup-business-analyst-business-case/SKILL.md` | Terbaca & Diterapkan | Struktur analisis masalah-solusi, mitigasi risiko, dan alokasi penggunaan modal (disesuaikan ketat dengan sistematika dosen). |
| `startup-business-analyst-market-opportunity` | `.agent/skills/startup-business-analyst-market-opportunity/SKILL.md` | Terbaca & Diterapkan | Perhitungan TAM, SAM, dan SOM menggunakan metode *bottom-up* yang divalidasi dengan data makro *top-down*. |
| `startup-business-analyst-financial-projections` | `.agent/skills/startup-business-analyst-financial-projections/SKILL.md` | Terbaca & Diterapkan | Pemodelan struktur biaya (HPP, Pemasaran, Operasional, Penyusutan), proyeksi arus kas bulanan, dan analisis 3 skenario. |
| `startup-financial-modeling` | `.agent/skills/startup-financial-modeling/SKILL.md` | Terbaca & Diterapkan | Proyeksi 3 tahun, pemeriksaan konsistensi margin e-commerce (40%–60%+), *buffer* modal kerja, dan validasi kelayakan finansial. |
| `humanizer` | `.agents/skills/humanizer/SKILL.md` | Terbaca & Diterapkan | Penyuntingan bahasa Indonesia akademik agar alami, lugas, bebas pola penulisan generik AI dan klaim berlebihan. |
| `market-sizing-analysis` | Tidak terpasang | Tidak Tersedia | Metodologi TAM/SAM/SOM telah terpenuhi melalui `startup-business-analyst-market-opportunity`. |

*Catatan kepatuhan:* Tidak ada skill baru yang diinstal atau dimodifikasi; seluruh analisis hanya memanfaatkan skill yang telah tersedia di workspace.

---

## 2. Hasil Investigasi Kode Sumber & Website Paper and Peach (Fase 2)

Seluruh data pada bagian ini berstatus **[TERVERIFIKASI — KODE/WEBSITE]** berdasarkan inspeksi langsung terhadap repositori lokal `paper-and-peach` (website produksi: `https://paper-and-peach.vercel.app/`).

### 2.1 Identitas Merek & Konsep
- **Nama Usaha:** Paper and Peach (berdasarkan `brandGuidelines.md`, penulisan resmi menggunakan kata "and" dan bukan "&").
- **Palet Warna Resmi (`brandGuidelines.md`):** Peach (`#FFB38A`), Cocoa Brown (`#4A2C2A`), Cream (`#FFF6EC`), Paper White (`#FFFCF7`), Peach Deep (`#F28C5B`), Peach Soft (`#FFD9C2`), Mint (`#BFE8D4` / `#3F9C7C`), Butter (`#FFE8A3`), Blush (`#FFC8D6`), Berry (`#D6455D`).
- **Tagline & Proposisi Nilai (`SiteFooter.tsx`):** *"Cetak pin custom, stiker die-cut, dan photobooth langsung dari browser. Pesan tanpa perlu login. Surabaya · Cetak 300 DPI · Kirim ke seluruh Indonesia."*
- **Basis Lokasi Operasional (`src/lib/config.ts` & `src/lib/shipping.ts`):** Wilayah Surabaya, dengan titik layanan COD khusus area sekitar **UPN "Veteran" Jawa Timur, Surabaya** (kode pos referensi `60294`), serta pengiriman nasional (Jawa Timur, DKI Jakarta, Jawa Barat, Jawa Tengah, dan wilayah Indonesia lainnya via JNE/ojol).

### 2.2 Katalog Produk & Harga Aktual (`src/lib/homeCatalog.ts`, `src/lib/data.ts`, `src/lib/photoboothConfig.ts`)
Katalog beranda menampilkan **10 item unggulan** lintas 3 kategori utama ditambah kategori dinamis **Orisinal Brand** dari database Supabase (`original_designs`):

1. **Custom Button Pin (5 item di katalog beranda: Bulat 32mm Glossy, Mini 25mm Matte, Besar 58mm Holographic, Square 44mm Matte, Heart 44mm Glossy)**
   - Pilihan bentuk: Bulat (`round`), Kotak (`square`), Hati (`heart`).
   - Pilihan ukuran: 25 mm, 32 mm, 44 mm, 58 mm.
   - Pilihan laminasi: Glossy, Matte, Holographic.
   - Harga bertingkat terverifikasi: **Rp5.000/pcs** (1–9 pcs), **Rp4.500/pcs** (10–49 pcs), **Rp4.000/pcs** (50+ pcs).
2. **Die-Cut Vinyl Stickers (2 item di katalog beranda: Die-Cut Holo 44mm, Die-Cut Matte 32mm)**
   - Bahan vinyl tahan cipratan air, potong mengikuti kontur desain (*die-cut*).
   - Pilihan laminasi: Glossy, Matte, Holographic.
   - Harga bertingkat terverifikasi: **Rp3.000/pcs** (1–49 pcs), **Rp2.500/pcs** (50+ pcs).
3. **A5 Kiss-Cut Sticker Sheet (1 item di katalog beranda: Sheet A5 Kiss-Cut)**
   - Satu lembar A5 berisi beberapa stiker *kiss-cut* siap kelupas (glossy atau matte).
   - Harga bertingkat terverifikasi: **Rp15.000/lembar** (1–9 lembar), **Rp12.000/lembar** (10+ lembar).
4. **Online Photobooth & Layanan Cetak Photobooth (2 item di katalog beranda: Grid 2x2 & 4-Cut Strip)**
   - Fitur foto di browser **Gratis** (privasi terjaga: foto diproses lokal di perangkat pengguna, hanya diunggah ke Supabase Storage jika pembeli memilih cetak/pesan).
   - 4 tata letak: Foto Tunggal (1 pose, 3:4 atau 1:1), Strip Klasik (3 pose 1x3), Strip Vertikal (4 pose 1x4), Grid 2x2 (4 pose).
   - 4 tema bingkai bawaan (`Kertas Hangat`, `Hitam Editorial`, `Kuning Mentega`, `Kotak Grafis`) + dukungan bingkai kustom dari admin (`photobooth_frames` dengan deteksi slot otomatis pada `frameSlotDetector.ts`).
   - 5 filter waktu nyata (*real-time*): Alami, Hangat, Hitam Putih, Film Klasik, Lembut.
   - **Harga Cetak Fisik Photobooth (`photoboothConfig.ts`):**
     - Cetak Kertas Foto Glossy: Strip 3-pose (5x15 cm) Rp12.000; Strip 4-pose (5x15 cm) Rp14.000; Foto Tunggal (10x15 cm) Rp15.000; Grid 2x2 (10x15 cm) Rp16.000 (+Rp2.000 untuk Kertas Matte).
     - Cetak Stiker Photobooth Vinyl Glossy: 5 cm Rp5.000; 7 cm Rp8.000; Lembar A6 Rp14.000 (+Rp1.000 untuk Vinyl Matte).
     - Cetak Pin Photobooth Glossy: 44 mm Rp7.000; 58 mm Rp9.000 (+Rp1.000 untuk Laminasi Matte).
5. **Koleksi Orisinal Brand (`original_designs` di Supabase):** Pin dan stiker ilustrasi orisinal karya Paper and Peach dengan manajemen stok terintegrasi.

### 2.3 Arsitektur Teknologi & Alur Pemesanan (`package.json`, `supabase/schema.sql`, `src/app/`)
- **Tech Stack Terverifikasi:** Next.js 16.3.8 (App Router), React 19.3, TypeScript 5, Tailwind CSS 4, Fabric.js 7.4 & Konva/React-Konva 10.7 (kanvas interaktif Design Studio), WebRTC + HTML5 Canvas API (Photobooth), Zustand 5 (state keranjang, pesanan, studio), Supabase PostgreSQL + Storage + Auth + Realtime (skema terverifikasi di `supabase/schema.sql`), di-deploy di Vercel.
- **Alur Pemesanan Tanpa Hambatan (*Guest Checkout*):** Pelanggan memilih produk di Beranda/Shop -> mendesain di Design Studio (unggah JPG/PNG/WebP/SVG maks 10 MB, teks, gambar bebas, elemen, warna latar, panduan *bleed/safe zone/cut line*, atau impor langsung dari Photobooth) -> masuk Keranjang -> Checkout 3 tahap (Alamat dengan validasi kode pos 5 digit per kota -> Pengiriman 5 opsi: COD sekitar UPN Veteran Jatim Rp0, Ambil ojol sendiri Rp0, JNE Reguler Rp15.000, GoSend SameDay Rp20.000, JNE YES Rp25.000 -> Pembayaran: Transfer Bank, QRIS, COD) -> Konfirmasi otomatis via WhatsApp (`buildWhatsAppLink`) -> Pelacakan status di `/account` (`Menunggu Pembayaran -> Diproses -> Sedang Diproduksi -> Dikirim -> Selesai`).
- **Dashboard Admin (`/admin`):** Ringkasan metrik, grafik pendapatan (`RevenueBarChart`), kalender produksi (`ProductionCalendar`), proporsi pesanan (`OrderProportionDonut`), manajemen katalog Orisinal Brand, manajemen bingkai Photobooth, pembaruan status pesanan, input resi, serta pengunduhan file desain siap cetak.

---

## 3. Riset Pasar Indonesia & Sumber Rujukan Kredibel (Fase 3)

Seluruh statistik berikut bersumber dari publikasi resmi/terverifikasi (tanpa angka rekayasa):

1. **PDB & Tenaga Kerja Ekonomi Kreatif Indonesia (BPS & Kementerian Ekonomi Kreatif, 2024–2025):**
   - Nilai tambah bruto (PDB ADHB) ekonomi kreatif Indonesia tahun 2024 mencapai **Rp1.611,2 triliun** atau sekitar **7,28%** dari total PDB nasional, dengan laju pertumbuhan **6,57%**.
   - Penyerapan tenaga kerja sektor ekonomi kreatif mencapai **27,4 juta orang** hingga akhir 2025, didominasi usia muda di bawah 40 tahun.
   - Subsektor **Kriya** merupakan salah satu dari tiga kontributor terbesar PDB ekonomi kreatif (>15% pangsa PDB ekraf), sementara subsektor **Desain Komunikasi Visual (DKV)** tercatat sebagai subsektor dengan pertumbuhan dinamis yang didorong digitalisasi UMKM dan kebutuhan personalisasi visual.
   - Sumber: Kementerian Ekonomi Kreatif (`ekraf.go.id`), ANTARA News (`antaranews.com`), IndonesiaBaik (`indonesiabaik.id`).
2. **Penetrasi Internet & Perilaku Belanja Digital Gen Z (APJII, 2024–2026):**
   - Penetrasi internet Indonesia meningkat dari **79,5%** (221,56 juta jiwa pada 2024) menjadi **80,66%** (~229 juta jiwa pada 2025) dan mencapai **81,72%** (235,26 juta jiwa pada 2026).
   - Generasi Z dan Milenial menjadi penggerak utama ekosistem belanja daring (*e-commerce* dan *social commerce* seperti Shopee dan TikTok Shop).
   - Sumber: Asosiasi Penyelenggara Jasa Internet Indonesia (`apjii.or.id`), GoodStats (`goodstats.id`).
3. **Populasi Mahasiswa Jawa Timur & UPN "Veteran" Jawa Timur (BPS, PDDikti, UPN Jatim, 2024–2025):**
   - Jumlah mahasiswa perguruan tinggi negeri dan swasta di Provinsi Jawa Timur pada 2025 mencapai **1.029.171 mahasiswa** (terbanyak kedua secara nasional), tersebar di **344 perguruan tinggi** (17 PTN dan 327 PTS) dengan konsentrasi utama di Kota Surabaya dan Kota Malang.
   - Di kampus jangkar **UPN "Veteran" Jawa Timur (Surabaya)**, jumlah mahasiswa baru meningkat dari **6.060 mahasiswa** (TA 2024/2025) menjadi **6.662 mahasiswa** (TA 2025/2026), dengan total mahasiswa aktif berkisar **26.761 mahasiswa**.
   - Sumber: Badan Pusat Statistik (`bps.go.id`), PDDikti Kemdiktisaintek (`kemdiktisaintek.go.id`), GoodStats (`goodstats.id`), UPN "Veteran" Jawa Timur (`upnjatim.ac.id`), Detik (`detik.com`).
4. **Tren Photobooth 4-Cut & Journaling/Stationery Gen Z Indonesia (2024–2025):**
   - Tren *Korean 4-cut photobox* dan *self-photo studio* (seperti Selfie Time di Tunjungan Plaza/Royal Plaza, Potokita Studio, Kamera Gelap Surabaya, Selca Studio, Hey Selfie!, Self Studios) sangat populer di Surabaya dengan tarif sesi luring rata-rata **Rp35.000–Rp70.000 per sesi**.
   - Aktivitas *bullet journaling*, dekorasi laptop/botol minum/casing HP, dan koleksi *merchandise fandom/komunitas* mendorong permintaan stiker *kiss-cut/die-cut* dan button pin kustom bernuansa estetis di kalangan Gen Z.
   - Sumber: BeritaJatim (`beritajatim.com`), Disway (`disway.id`), IDN Times (`idntimes.com`), RRI (`rri.co.id`).
5. **Regulasi Pembayaran Digital & Pajak UMKM Indonesia:**
   - **MDR QRIS Bank Indonesia (berlaku sejak 1 Desember 2024):** Tarif MDR **0%** bagi merchant Usaha Mikro (UMI) untuk nominal transaksi hingga **Rp500.000**, dan **0,3%** untuk transaksi di atas Rp500.000 (`bi.go.id`).
   - **PPh Final UMKM (PP Nomor 55 Tahun 2022 / UU HPP):** Wajib Pajak Orang Pribadi UMKM dengan peredaran bruto sampai dengan Rp500.000.000 dalam satu tahun pajak tidak dikenai PPh Final 0,5% (0%).

---

## 4. Analisis Ukuran Pasar (TAM / SAM / SOM — Bottom-Up)

Mengikuti metodologi skill `startup-business-analyst-market-opportunity`:
- **TAM (Total Addressable Market — Mahasiswa Aktif Jawa Timur):**
  - Basis populasi terverifikasi: **1.029.171 mahasiswa** di Jawa Timur (BPS/PDDikti 2025).
  - Asumsi pengeluaran rata-rata tahunan untuk stiker, pin, *merchandise* kepanitiaan/komunitas, dan cetak foto kenangan: **Rp120.000/mahasiswa/tahun** (`[ASUMSI PERENCANAAN]`).
  - **TAM = 1.029.171 × Rp120.000 ≈ Rp123,5 miliar/tahun.**
- **SAM (Serviceable Available Market — Mahasiswa & Komunitas Kreatif Kawasan Surabaya Raya / Gerbangkertosusila yang Terjangkau Layanan COD/SameDay & Digital):**
  - Filter geografis & kecocokan segmen (~25% dari pasar mahasiswa Jatim yang terkonsentrasi di Surabaya–Sidoarjo–Gresik dan aktif berbelanja daring): ~257.000 mahasiswa potensial.
  - **SAM ≈ Rp30,8 miliar/tahun** (termasuk segmen kepanitiaan kampus dan komunitas).
- **SOM (Serviceable Obtainable Market — Tahun 1, Konservatif):**
  - Target proyeksi omzet Tahun 1 Paper and Peach adalah **Rp74.246.550/tahun** (sekitar **0,24% dari SAM**, jauh di bawah batas konservatif 2%–3% agar realistis untuk usaha rintisan mahasiswa berkapasitas studio rumahan).
  - Pada lingkungan kampus jangkar UPN "Veteran" Jawa Timur (26.761 mahasiswa aktif), target Tahun 1 setara dengan mengonversi hanya **~1.200–1.500 transaksi/tahun** (dengan nilai rata-rata keranjang Rp50.000–Rp60.000) dari mahasiswa lokal maupun pembeli daring luar kota.

---

## 5. Rangkuman Asumsi Keuangan & Status Data (Fase 4)

Seluruh angka berikut konsisten 100% dengan `business-proposal/financial/Financial_Projection.xlsx`:

- **Modal Awal Usaha:** **Rp9.500.000** (CapEx Peralatan Rp6.200.000 + Biaya Persiapan Rp1.000.000 + Modal Kerja Awal Rp2.300.000).
  - *Sumber Pendanaan:* Diasumsikan 100% modal sendiri / patungan 5 anggota @ Rp1.900.000 `[PERLU DIKONFIRMASI]`.
- **Model Produksi Hybrid (Capital-Light):**
  - Custom Button Pin & Cetak Photobooth diproduksi *in-house* (Mesin Press Pin Talent 32/44/58mm + Epson EcoTank L3210).
  - Die-Cut Sticker & A5 Kiss-Cut Sticker Sheet pada Tahun 1 bermitra cetak-potong (*contour cut* A3+) dengan percetakan digital lokal Surabaya untuk menghindari belanja mesin *cutting plotter* Rp5,5–6,8 juta di awal.
- **Biaya Tetap Operasional:** **Rp2.231.250/bulan** (terdiri dari Rp2.050.000 biaya kas termasuk tunjangan tim mahasiswa Rp1.000.000/bulan + Rp181.250 penyusutan garis lurus; sewa ruang studio rumahan Rp0 `[PERLU DIKONFIRMASI]`).
- **Ringkasan Kinerja Tahun 1 (Skenario Dasar / Base Case, Ramp-Up 60%–135%):**
  - Total Volume Penjualan: **14.644 unit gabungan/tahun** (~1.220 unit/bulan).
  - Proyeksi Omzet Tahunan: **Rp74.246.550** (rata-rata Rp6.187.213/bulan atau Rp237.970/hari pada 26 hari kerja).
  - Total HPP Tahunan: **Rp27.142.800** -> Laba Kotor **Rp47.103.750** (Gross Margin **63,44%**).
  - Beban Operasional Tetap Tahunan: **Rp26.775.000**.
  - Laba Bersih Tahun 1: **Rp20.328.750** (Net Margin **27,38%**, PPh Final 0% UMKM OP < Rp500 juta).
  - **BEP Bulanan:** **Rp3.516.973/bulan** atau **694 unit gabungan/bulan** (Margin of Safety **43,2%**).
  - **ROI Tahun 1:** **214,0%**.
  - **Payback Period:** **5,07 bulan** (basis rata-rata arus kas operasional Rp1.875.313/bulan) atau **7,39 bulan** (basis arus kas kumulatif aktual memperhitungkan *ramp-up* Bulan 1–8).
- **Analisis 3 Skenario Tahun 1:**
  - Konservatif (-30%): Omzet Rp51.972.585 | Laba Bersih Rp6.197.625 | ROI 65,2% | Payback ~13,6 bulan.
  - Dasar (100%): Omzet Rp74.246.550 | Laba Bersih Rp20.328.750 | ROI 214,0% | Payback 5,07 bln (rata-rata) / 7,39 bln (kumulatif).
  - Optimistis (+30%): Omzet Rp96.520.515 | Laba Bersih Rp34.459.875 | ROI 362,7% | Payback ~3,1 bulan.

---

## 6. Informasi yang Memerlukan Konfirmasi Pengguna (`[PERLU DIKONFIRMASI]`)

1. **Identitas Akademik untuk Halaman Sampul & Kata Pengantar:** Nama lengkap & NIM seluruh anggota kelompok, nama Program Studi & Fakultas, nama Perguruan Tinggi (sementara merujuk indikasi lokasi COD UPN "Veteran" Jawa Timur, Surabaya), nama Dosen Pengampu Mata Kuliah Kewirausahaan, serta kota & tanggal penyusunan.
2. **Alamat Fisik Operasional Studio:** Alamat spesifik studio rumahan/sekretariat produksi di sekitar Surabaya.
3. **Skema Modal & Sumber Pendanaan Aktual:** Konfirmasi total modal aktual, jumlah anggota penyetor modal, atau apakah diusulkan untuk skema hibah (misalnya P2MW).
4. **Status Sewa Tempat & Tunjangan Tim:** Apakah benar produksi dilakukan di rumah/kos tanpa sewa tambahan (Rp0) dan apakah honorarium awal tim mahasiswa (Rp1.000.000/bulan) sesuai dengan kesepakatan kelompok.
5. **Data Penjualan Historis (Jika Ada):** Apakah Paper and Peach sudah memiliki data transaksi aktual dari periode uji coba sebelum proposal ini disusun.
6. **Akun Media Sosial Resmi:** Username Instagram, TikTok, dan Shopee/Tokopedia resmi (jika sudah dibuat).
