# DOKUMEN PERENCANAAN DETAIL: FESTIVAL MODE & SETUP PIALA KONI SURABAYA 2026
**Smart PERKEMI V2 — Multi-Tenant Championship Management System**  
*Dokumen Referensi: SRS Festival Mode (`docs/md/SRS_Festival_Mode_Smart_PERKEMI_V2.md`) & PP Piala KONI 2026 (`docs/word/PP_Festival_Piala_KONI_2026.docx`)*

---

## 1. Analisis Ulang Kebutuhan & Filosofi Solusi

### 1.1. Intisari Permintaan Pengguna
1. **Dukungan Dual-Mode Fleksibel (Default vs Custom)**:
   - Sistem harus dapat beroperasi dalam mode **Standar** (Sistem Gugur PB PERKEMI) maupun mode **Festival** (Smart Pool-Based).
   - Pengaturan harus dapat menggunakan nilai **Default** resmi (Kapasitas pool 4, 3/5 wasit, penyerahan medali langsung di meja *court*) maupun nilai **Custom** yang dapat disesuaikan per event (misal ukuran pool 2–8, bobot poin juara umum, dsb.).
2. **Jaminan Zero Regression (Tidak Menghapus Fitur Eksisting)**:
   - Fitur kejuaraan reguler (bracket knockout besar 8, 16, 32, 64; 1 set medali per kategori; form penilaian standar) **TIDAK BOLEH DIRUSAK ATAU DIHAPUS**.
   - Setiap perubahan harus bersifat aditif (*non-breaking, backward compatible*) dengan memanfaatkan *feature flags* dan kolom konfigurasi modular pada entitas event.
3. **Setup Lengkap Event Baru Sesuai Dokumen Resmi**:
   - Menyiapkan konfigurasi lengkap untuk **Kejuaraan Shorinji Kempo Festival Piala KONI Kota Surabaya 2026** (20–21 Desember 2026 di Maspion Square Surabaya).
   - Meliputi 2 court pertandingan, skema biaya pendaftaran (Kontingen Rp300.000, Atlet Rp250.000, BPJS Rp8.400), dan pembagian **648 nomor tanding** dengan komposisi teknik dinamis (4, 5, atau 6 komposisi).
4. **Penerapan Standar Frontend Modern**:
   - Memanfaatkan prinsip:
     - **UI/UX Pro Max**: Desain berbasis tokens, high density pada area operasional wasit/admin, keterbacaan tinggi dengan `font-mono tabular-nums`.
     - **Impeccable**: Pembagian tegas antara *Operate Surface* (admin/wasit) dan *Experience Surface* (kontingen/public display), nol ornamen generik AI (*anti-slop*).
     - **Gemini Frontend Design & Antislop**: Estetika bersih bernuansa tradisi Kempo (Crimson `#DC2626`, Deep Charcoal `#111827`, Kempo Gold `#D97706`).
     - **Framer Motion**: Transisi halus saat perpindahan tab pool, pembaruan posisi ranking skor secara dinamis, dan animasi podium medali seketika di meja lapangan.
5. **Prosedur Eksekusi**:
   - Melakukan analisis dan perencanaan tuntas terlebih dahulu, menyimpannya di repositori dokumentasi, dan **menunggu aba-aba / persetujuan pengguna** sebelum menyentuh kode aplikasi.

---

## 2. Arsitektur Dual-Mode & Skema Modular

### 2.1. Matriks Perbedaan Fitur: Reguler vs Festival

```mermaid
flowchart TD
    Event[Event Kejuaraan] --> CheckMode{competition_mode}
    
    CheckMode -->|standard| ModeStandard[Mode Standar / PB PERKEMI]
    CheckMode -->|festival| ModeFestival[Mode Festival / Pool-Based]
    
    subgraph ModeStandard[Mode Standar]
        S1[Single Elimination Knockout Tree]
        S2[1 Set Medali per Kategori: 1 Emas, 1 Perak, 2 Perunggu]
        S3[Embu Statis 6 Komposisi, 5 Wasit PB PERKEMI]
        S4[Penyerahan Medali Akhir Kejuaraan di Panggung Utama]
    end
    
    subgraph ModeFestival[Mode Festival]
        F1[Smart Pool Distribution: Max 4 Unit per Pool]
        F2[Medali per Pool: Setiap Pool Punya Juara I, II, III Bersama]
        F3[Embu Dinamis 4, 5, atau 6 Komposisi; Panel 3 / 5 Wasit]
        F4[Direct Court Awarding: Wasit Langsung Mengalungkan Medali di Meja Court]
    end
```

| Dimensi | Mode Standar (Reguler) | Mode Festival (Piala KONI) | Konfigurasi (Custom/Default) |
| :--- | :--- | :--- | :--- |
| **Kapasitas Bagan** | 1 bracket pohon besar (8–64 peserta) | Terbagi menjadi pool-pool kecil (1–4 peserta) | Default: 4; Custom: 2 s/d 8 unit |
| **Penentuan Juara** | 1 Juara 1, 1 Juara 2, 2 Juara 3 per kategori | Setiap pool menghasilkan set juara mandiri | Default: Mandiri per pool |
| **Alokasi Medali Pool** | Tidak ada konsep pool medali | **Pool 4**: I, II, 2x III (Semua dapat medali)<br>**Pool 3**: I, II, III<br>**Pool 2**: I, II<br>**Pool 1**: Partisipasi / Apresiasi | Default mengikuti aturan Festival; Custom dapat diubah |
| **Komposisi Embu** | Standar statis 6 komposisi | Dinamis 4, 5, atau 6 komposisi sesuai usia & Kyu | Otomatis terikat pada kategori tanding |
| **Jumlah Wasit Embu** | Wajib 5 wasit (buang skor tertinggi & terendah) | Fleksibel: 3 wasit (jumlah langsung) atau 5 wasit | Preset default 3 wasit pada Festival |
| **Randori System** | Eliminasi berjenjang skala penuh | Mini-bracket per pool (3 laga untuk pool 4) | 2 Semifinal + 1 Final per pool |
| **Pengalungan Medali** | Dijadwalkan terpusat pada upacara penutupan | **Langsung di Lapangan** seketika setelah pool usai | Toggle: Langsung di Court vs Terpusat |

### 2.2. Strategi Database (Zero-Regression)

1. **Tabel `events`**:
   - Kolom baru `competition_mode`: `VARCHAR(30)` default `'standard'`.
     - Nilai: `'standard'` (untuk event reguler eksisting), `'festival'` (untuk event festival).
   - Kolom baru `festival_config`: `JSONB` nullable.
     - Menyimpan parameter: `pool_capacity`, `direct_court_awarding`, `scoring_judges_count`, `joint_bronze_enabled`, `composition_rules`.
2. **Tabel `event_match_categories`**:
   - Kolom baru `embu_composition_count`: `SMALLINT` default `6`.
     - Nilai: `4`, `5`, atau `6` (sesuai nomor tanding Festival).
   - Kolom baru `max_pool_capacity`: `SMALLINT` default `4`.
3. **Tabel `tournament_matches`**:
   - Memanfaatkan kolom `pool` (`VARCHAR(10)`) yang sudah ada untuk menampung identifier pool (`Pool A`, `Pool B`, `Pool C`, dst.).
   - Kolom `phase` menandai tahapan pool (`pool_stage`, `semifinal`, `final`).
4. **Tabel `tournament_results`**:
   - Kolom baru `pool`: `VARCHAR(10)` nullable.
   - Menyimpan peringkat atlet per pool sehingga tidak saling menimpa antar pool dalam kategori yang sama.

---

## 3. Algoritma Smart Pool Distribution

### 3.1. Formulasi Pembagian Peserta ($K = 4$)

Untuk sejumlah $N$ atlet/pasangan/regu yang terdaftar pada satu nomor tanding:

1. **Jika $N \pmod 4 = 0$**:
   $$\text{Jumlah Pool} = \frac{N}{4}, \quad \text{masing-masing berisi 4 unit}$$
   - Contoh $N = 4 \to$ Pool A (4)
   - Contoh $N = 8 \to$ Pool A (4), Pool B (4)
   - Contoh $N = 16 \to$ Pool A (4), Pool B (4), Pool C (4), Pool D (4)

2. **Jika $N \pmod 4 = 3$**:
   $$\text{Jumlah Pool} = \left\lfloor\frac{N}{4}\right\rfloor + 1, \quad \left(\left\lfloor\frac{N}{4}\right\rfloor \text{ pool isi 4}\right) + (1 \text{ pool isi 3})$$
   - Contoh $N = 3 \to$ Pool A (3)
   - Contoh $N = 7 \to$ Pool A (4), Pool B (3)
   - Contoh $N = 11 \to$ Pool A (4), Pool B (4), Pool C (3)

3. **Jika $N \pmod 4 = 2$**:
   - Jika $N = 2 \to$ Pool A (2)
   - Jika $N = 6 \to$ Pool A (3), Pool B (3) *(Lebih seimbang daripada 4 + 2)*
   - Jika $N = 10 \to$ Pool A (4), Pool B (3), Pool C (3) *(Alternatif seimbang) atau Pool A (4), Pool B (4), Pool C (2) sesuai arahan PP*

4. **Jika $N \pmod 4 = 1$ (Kasus Kritis — Hindari Pool Sendirian)**:
   - Jika $N = 1 \to$ Pool A (1) *(Unit tunggal/apresiasi)*
   - Jika $N = 5 \to$ Pool A (3), Pool B (2) *(Dilarang membuat 4 + 1)*
   - Jika $N = 9 \to$ Pool A (3), Pool B (3), Pool C (3) *(Sesuai ketentuan teknis PP KONI 2026: 9 unit dibagi $3+3+3$)*
   - Jika $N = 13 \to$ Pool A (4), Pool B (3), Pool C (3), Pool D (3)

### 3.2. Logika Dispersi Kontingen (Dojo/Kontingen Protection)
Setiap peserta dari kontingen yang sama disebar merata dengan algoritma *Round-Robin Bin Packing* terbobot:
1. Hitung kontingen dengan jumlah atlet terbanyak.
2. Tempatkan atlet kontingen tersebut secara bergiliran pada Pool A, Pool B, Pool C, dst.
3. Kontingen dengan 1 atlet dialokasikan ke pool yang masih memiliki kapasitas tersisa paling sedikit dari kontingen yang sama.

---

## 4. Cetak Biru Setup Event: Piala KONI Kota Surabaya 2026

Berdasarkan dokumen Peraturan Pelaksanaan (`PP_Festival_Piala_KONI_2026.docx`), berikut konfigurasi lengkap yang akan diinjeksikan melalui seeder:

### 4.1. Informasi Dasar & Tempat
- **Nama Kejuaraan**: Kejuaraan Shorinji Kempo Festival Piala KONI Kota Surabaya 2026
- **Sub-judul / Piala**: Piala Bergilir KONI Kota Surabaya
- **Waktu Pelaksanaan**: Sabtu – Minggu, 20 – 21 Desember 2026 (08.00 – 17.00 WIB)
- **Lokasi / Venue**: Maspion Square Surabaya, Jawa Timur
- **Subdomain Tenant**: `piala-koni-surabaya-2026`
- **Jumlah Lapangan**: 2 Court
  - Court A (Matras 1)
  - Court B (Matras 2)

### 4.2. Timeline Pelaksanaan
- **Periode Pendaftaran Kontingen & Kenshi**: 1 November 2026 – 5 Desember 2026
- **Verifikasi Berkas & Pembayaran**: 6 – 10 Desember 2026
- **Timbang Badan & Technical Meeting**: Jumat, 19 Desember 2026 (14.00 – 18.00 WIB di Maspion Square)
- **Hari Tanding 1**: Sabtu, 20 Desember 2026 (Embu & Babak Awal Randori Pool)
- **Hari Tanding 2**: Minggu, 21 Desember 2026 (Final Randori Pool & Upacara Juara Umum)

### 4.3. Struktur Biaya Resmi
- **Biaya Pendaftaran Kontingen**: Rp 300.000,- / kontingen
- **Biaya Pendaftaran per Kenshi**: Rp 250.000,- / atlet (berlaku untuk 1 nomor Embu dan/atau 1 nomor Randori)
- **Premi BPJS Ketenagakerjaan**: Rp 8.400,- / kenshi (sesuai Pasal 21 PP KONI)
- **Total Pembayaran per Atlet**: Rp 258.400,- (otomatis dihitung pada sistem invoice)

### 4.4. Matriks 648 Nomor Tanding
Dibagi ke dalam 5 kelompok usia dan 8 tingkatan sabuk:

1. **Kelompok Usia**:
   - Usia Dini (6 – 8 Tahun)
   - Pra Remaja (9 – 12 Tahun)
   - Remaja (13 – 15 Tahun)
   - Taruna (16 – 17 Tahun)
   - Dewasa (18 – 35 Tahun)
2. **Tingkatan Sabuk/Kyu**:
   - Kyu VIII (Putih)
   - Kyu VII
   - Kyu VI
   - Kyu V
   - Kyu IV
   - Kyu III
   - Kyu II
   - Kyu I (Coklat)
   - Yudansha (Dan I & Dan II)
3. **Disiplin Nomor Tanding**:
   - **Embu Tandoku**: Putra & Putri
   - **Embu Pasangan**: Putra, Putri, & Campuran
   - **Embu Beregu**:
     - Beregu Terbuka Pemula (Usia 6–12 Tahun, Kyu VIII–I)
     - Beregu Remaja/Taruna (Usia 13–17 Tahun, Kyu VIII–Dan I)
   - **Randori** (Minimal Kyu III, Usia Remaja, Taruna, Dewasa):
     - Remaja: 40–45 kg, 45–50 kg, 50–55 kg, >55 kg (Putra & Putri)
     - Taruna: 45–50 kg, 50–55 kg, 55–60 kg, >60 kg (Putra & Putri)
     - Dewasa Putra: 50–55 kg, 55–60 kg, 60–65 kg, 65–70 kg, >70 kg
     - Dewasa Putri: 45–48 kg, 48–51 kg, 51–54 kg, 54–57 kg, >57 kg
4. **Distribusi Komposisi Embu Dinamis**:
   - Usia Dini / Pra Remaja Kyu VIII–VI: **4 Komposisi**
   - Pra Remaja / Remaja Kyu V–III: **5 Komposisi**
   - Taruna / Dewasa Kyu II–Dan: **6 Komposisi**

---

## 5. Cetak Biru Antarmuka UI/UX (Frontend Architecture)

Mengadopsi seluruh skill frontend: `ui-ux-pro-max`, `impeccable`, `gemini-frontend-design`, `antislop`, dan `framer-motion`.

### 5.1. Surface Separation & Tokens

```mermaid
graph LR
    subgraph OperateSurface[Operate Surface: Meja Wasit & Admin]
        O1[Tampilan Rapat / High Density]
        O2[font-mono tabular-nums untuk Skor]
        O3[Dynamic Form: Input 4/5/6 Komposisi Otomatis]
        O4[Tombol Konfirmasi Cepat / Tactile Buttons]
    end

    subgraph ExperienceSurface[Experience Surface: Kontingen & Layar TV Lapangan]
        E1[Visual Medali Emas, Perak, Perunggu]
        E2[Animasi Pergantian Peringkat Real-time]
        E3[Banner Pengalungan Medali Langsung di Court]
        E4[Typography Elegan Bebas AI-Slop]
    end
```

### 5.2. Komponen UI Kunci yang Direncanakan

1. **`EventCompetitionModeCard.tsx` (Pengaturan Mode Event)**:
   - Menampilkan kartu pilihan mode di pengaturan event: *Kejuaraan Reguler* vs *Festival Mode*.
   - Jika Festival Mode aktif, accordion konfigurasi custom terbuka:
     - Target kapasitas pool (slider 2 s/d 8, default 4).
     - Aturan medali (checkbox medali bersama).
     - Jumlah wasit Embu (radio button: 3 wasit / 5 wasit).
     - Mode penyerahan medali (toggle: Langsung di Court / Terpusat).
2. **`FestivalPoolManager.tsx` (Visualizer Pool Berbasis Tab)**:
   - Tab dinamis `[ Pool A ] [ Pool B ] [ Pool C ] ...` dengan indikator status:
     - `Draft`: Peserta sudah di-plot, belum tanding.
     - `In Progress`: Pertandingan pool sedang berlangsung di Court.
     - `Ready to Award`: Seluruh nilai selesai, medali siap dikalungkan.
     - `Completed`: Pengalungan medali selesai, sertifikat terbit.
   - Menggunakan `framer-motion` `layoutId` untuk transisi tab mulus.
3. **`DynamicEmbuScoringPad.tsx` (Pad Penilaian Wasit Dinamis)**:
   - Menyesuaikan input baris penilaian secara otomatis sesuai metadata nomor tanding:
     - 4 baris input jika nomor tanding 4 komposisi.
     - 5 baris input jika nomor tanding 5 komposisi.
     - 6 baris input jika nomor tanding 6 komposisi.
   - Pilihan konfigurasi 3 juri (seluruh nilai dijumlah) vs 5 juri (buang skor tertinggi & terendah).
4. **`DirectCourtAwardingModal.tsx` & `CourtTvDisplay.tsx` (Penyerahan Medali Langsung)**:
   - Begitu atlet/unit terakhir di pool selesai dinilai, sistem langsung mengunci hasil dan menampilkan kartu pengumuman pemenang di layar monitor court.
   - Animasi perayaan medali (Podium Emas, Perak, 2x Perunggu) menggunakan `framer-motion` spring transition.
   - Tombol satu-klik untuk Wasit/Panitera Court: *"Verifikasi Pengalungan Medali & Terbitkan Piagam Pool"*.

---

## 6. Tahapan Eksekusi Step-by-Step (Roadmap)

Rencana eksekusi terstruktur yang akan dijalankan setelah mendapatkan aba-aba dari pengguna:

```mermaid
gantt
    title Roadmap Eksekusi Fitur Festival Mode & Piala KONI 2026
    dateFormat  X
    axisFormat  Tahap %s
    section Backend
    Tahap 1 : Migrasi Database & Model Event Modular : 1, 2
    Tahap 2 : Service Smart Pool Distribution & Test : 2, 3
    Tahap 3 : Seeder Setup Piala KONI Surabaya 2026 : 3, 4
    section Frontend
    Tahap 4 : Dynamic Embu Scoring Pad (4/5/6) & 3/5 Juri : 4, 5
    Tahap 5 : Tabbed Festival Pool Manager & Direct Awarding : 5, 6
    section QA & Verification
    Tahap 6 : End-to-End Pest Testing & UI Build : 6, 7
```

### Rincian Tiap Tahapan:

#### Tahap 1: Migrasi Database & Model Event Modular
- Buat migrasi Laravel untuk menambahkan kolom `competition_mode` (`string`, default `'standard'`) dan `festival_config` (`jsonb/json`, nullable) pada tabel `events`.
- Tambahkan kolom `embu_composition_count` (`smallint`, default 6) pada `event_match_categories`.
- Tambahkan kolom `pool` (`string`, nullable) pada `tournament_results`.
- Perbarui model Eloquent `Event`, `EventMatchCategory`, dan `TournamentMatch` dengan cast JSON dan helper method (`isFestivalMode()`, `getPoolCapacity()`).

#### Tahap 2: Service Smart Pool Distribution & Unit Test
- Buat class `app/Services/Tournament/FestivalDrawingService.php`.
- Terapkan algoritma alokasi pool berkapasitas 4 dengan penyeimbang sisa ($3+3+3$, $4+4+2$, dsb.) dan dispersi atlet dari kontingen yang sama.
- Tulis Pest Unit Test untuk memvalidasi kasus $N = 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 16$.

#### Tahap 3: Seeder Setup Lengkap Piala KONI Surabaya 2026
- Buat database seeder `PialaKoniSurabaya2026Seeder.php`.
- Injeksi event Piala KONI 2026 dengan 2 court di Maspion Square, struktur tarif (Rp300k kontingen, Rp250k kenshi, Rp8.4k BPJS), serta 648 nomor kategori tanding lengkap dengan kuota komposisi (4, 5, 6).

#### Tahap 4: Dynamic Embu Scoring Pad (4/5/6 Komposisi & 3/5 Wasit)
- Modifikasi komponen frontend penilaian wasit agar secara dinamis menampilkan jumlah input komposisi teknik sesuai atribut `embu_composition_count`.
- Dukung penghitungan skor untuk 3 wasit (akumulasi langsung) maupun 5 wasit (eliminasi min-max).

#### Tahap 5: UI Pool Management & Direct Court Awarding (Framer Motion)
- Bangun antarmuka tab pool pada dashboard manajemen bagan event.
- Kembangkan modal *Direct Court Awarding* di mana wasit meja dapat langsung memverifikasi penyerahan medali dan mencetak hasil pool seketika.
- Terapkan animasi transisi halus dengan Framer Motion pada pergantian pool dan pengumuman medali.

#### Tahap 6: Pengujian & Jaminan Zero Regression
- Jalankan Pest Feature Test menyeluruh untuk memastikan event reguler eksisting (Kejurda, POPDA) tidak mengalami perubahan perilaku.
- Jalankan `vendor/bin/pint --dirty --format agent` dan verifikasi `npm run build` sukses 100%.

---

## 7. Status & Langkah Berikutnya

Dokumen perencanaan ini telah tersimpan secara resmi pada:  
📁 [docs/md/planning/PLANNING_Festival_Mode_Smart_PERKEMI_V2.md](file:///Users/macbookair/Documents/website/smart-perkemi/smart-perkemi-v2/docs/md/planning/PLANNING_Festival_Mode_Smart_PERKEMI_V2.md)

**Status saat ini**:  
Perencanaan teknis dan analisis detail telah tuntas 100%. Tidak ada berkas kode aplikasi yang diubah pada turn ini. Seluruh sistem berada dalam kondisi bersih dan **siap menunggu aba-aba dari pengguna** sebelum eksekusi tahap pertama dimulai.
