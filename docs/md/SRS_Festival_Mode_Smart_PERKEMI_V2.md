# Software Requirements Specification (SRS)
## Festival Mode — Smart-PERKEMI V.2

**Versi:** 1.0 — Draft kebutuhan pengembangan  
**Tanggal:** 26 November 2026  
**Status:** Baseline untuk review Customer, tim pengembang dan Technical Delegate (TD)  
**Event referensi:** Festival Shorinji Kempo Piala KONI Kota Surabaya 2026

> Dokumen ini menggabungkan PP Festival Piala KONI 2026 (39 halaman, 25 pasal, tertanggal 21 November 2026) dan percakapan Pak Budi–Toti tanggal 26 November 2026 pukul 12.29–12.54 WIB. Belum merupakan persetujuan teknis resmi atau bukti implementasi aplikasi. Ketentuan yang belum disepakati tidak boleh dijadikan aturan produksi tanpa pengesahan.

## 1. Tujuan dan ruang lingkup

Menambahkan **Festival Mode (Pool-Based Competition)** yang dapat diaktifkan Customer dari Event Detail untuk setiap event secara independen. Mode reguler harus tetap bekerja seperti sebelumnya (backward compatibility). Festival Mode mencakup konfigurasi kategori, registrasi, drawing, pool, court, juri, penilaian, Randori, hasil otomatis, medali, sertifikat dan pelaporan.

### 1.1 Sumber dan status kebutuhan

- **[PP]** Ketentuan yang tertulis dalam Peraturan Pelaksana.
- **[CHAT]** Arahan yang dinyatakan dalam percakapan Pak Budi dan Toti.
- **[USULAN]** Rancangan teknis untuk memenuhi kebutuhan; perlu review sebelum implementasi.
- **[TBD]** Belum ada keputusan atau masih perlu verifikasi.

Apabila terdapat konflik, jangan menyelesaikannya diam-diam dalam kode. Ajukan kepada otoritas teknis, dokumentasikan keputusan, dan gunakan versi aturan yang disahkan.

## 2. Identitas event

| Atribut | Informasi |
|---|---|
| Nama | Kejuaraan Antar Dojo Festival Shorinji Kempo Piala KONI Kota Surabaya 2026 |
| Tujuan | Menyambut HUT ke-61 PERKEMI tahun 2027 |
| Tema | Kempo untuk Semua Generasi — Menuju Generasi Emas Indonesia 2045 |
| Waktu | Minggu–Senin, 20–21 Desember 2026, 10.00 WIB–selesai |
| Venue | Maspion Square, Jl. Ahmad Yani No. 73, Margorejo, Wonocolo, Surabaya |
| Court | 2 [CHAT] |
| Peserta | Kenshi PERKEMI Pengkot Surabaya [PP] |
| Ketua Umum Pengkot | Ir. Agus Priyo Santoso (tercantum pada halaman pengesahan) |
| Ketua Panpel | Cindy Febriyanti (tercantum pada halaman pengesahan) |

**Catatan:** Pak Budi menyebut Piala Walikota dalam chat; nama sementara mengikuti PP, yaitu Piala KONI Kota Surabaya. Nama final dan izin penggunaan identitas KONI perlu dikonfirmasi.

## 3. Ringkasan kebutuhan yang dikonfirmasi

| ID | Kebutuhan | Sumber |
|---|---|---|
| K01 | Maksimal 4 unit setiap pool dalam satu nomor | PP Pasal 12, 23; CHAT |
| K02 | 10 unit → 4+4+2; 9 → 3+3+3; 16 → 4+4+4+4 | CHAT |
| K03 | Setiap pool menghasilkan juara sendiri; tanpa final antarpool | PP; CHAT |
| K04 | 2 court | CHAT |
| K05 | Embu 4, 5, 6 komposisi | PP; CHAT |
| K06 | Panel juri 3 atau 5; pada 3 juri seluruh nilai dipakai | CHAT |
| K07 | Hasil otomatis setelah penilaian peserta terakhir selesai | CHAT |
| K08 | Juara I, II, III bersama untuk pool 4 unit sah | PP Pasal 19–23; CHAT |
| K09 | Penyerahan medali langsung oleh wasit di court | CHAT |
| K10 | Randori single elimination per pool, 3 peserta dengan 1 bye | PP Pasal 12; CHAT |
| K11 | Peserta mulai usia 6 tahun dan Kyu VIII (Embu) | PP; CHAT |
| K12 | Pool tunggal tidak otomatis juara; apresiasi sesuai syarat | PP Pasal 19–23 |

Pertanyaan Pak Budi mengenai waktu dan maksimal nilai 80 untuk 4 komposisi **bukan keputusan final**. Formula lima juri juga belum dikonfirmasi dalam chat.

## 4. Customer — Event Detail

### 4.1 Navigasi usulan

```text
Customer Dashboard
└── Events
    └── Event Detail
        ├── General Information
        ├── Competition Categories
        ├── Registration Settings
        ├── Competition Settings
        │   └── Festival Mode
        │       ├── Pool Configuration
        │       ├── Smart Pool Distribution
        │       ├── Dynamic Composition & Scoring
        │       ├── Judge Configuration
        │       ├── Timing & Penalty
        │       ├── Randori Elimination
        │       └── Award Configuration
        ├── Court Management
        └── Reports & Results
```

### 4.2 Konfigurasi fungsional [USULAN]

| Field | Nilai event referensi | Validasi |
|---|---|---|
| Festival Mode | Enabled | Default disabled untuk event reguler/lama |
| Max units per pool | 4 | Event ini wajib ≤4; perubahan mengikuti aturan disahkan |
| Pool distribution | Smart Festival | Preview sebelum drawing dikunci |
| Avoid singleton | true | Jangan membuat pool tunggal jika dapat dihindari |
| Court count | 2 | Bilangan positif; sesuai kapasitas venue |
| Allowed compositions | 4, 5, 6 | Sesuai kategori dan aturan teknis |
| Judge counts | 3, 5 | Panel aktual ditetapkan sebelum pool dimulai |
| Three-judge rule | Use all | Tidak membuang skor |
| Five-judge rule | TBD | Wajib disahkan sebelum scoring 5 juri |
| Embu rounds | 1 | Tidak ada babak lanjutan antarpool |
| Randori mode | Single elimination | Bracket independen per pool |
| Joint bronze | true | Sesuai isi pool dan hasil sah |
| Auto calculate result | true | Tunggu semua skor/laga final dan status sah |
| Single entry award | Appreciation | Tidak memberi emas otomatis |
| Immediate medal ceremony | true | Setelah hasil dapat dipublikasikan |
| Final verification | TBD | Tentukan pihak berwenang dan proses persetujuan |
| Timing & penalty | Per kategori/komposisi | Nilai belum disahkan tidak boleh dianggap nol/default |

Customer dapat menyimpan draft, meninjau konfigurasi, mengajukan pengesahan dan mengaktifkan aturan yang telah disetujui. Perubahan setelah drawing atau pertandingan dimulai harus melalui prosedur resmi, versioning dan audit log. Menonaktifkan mode setelah hasil tercatat tidak boleh menghapus atau mengubah hasil historis.

## 5. Master kategori — 648 nomor

### 5.1 Matriks kategori

| Usia | Embu Tandoku & Pasangan | Randori | Beregu | Total |
|---|---:|---:|---:|---:|
| 6–8 | 120 | 0 | 0 | 120 |
| 9–12 | 120 | 0 | 0 | 120 |
| 13–15 | 120 | 14 | 0 | 134 |
| 16–17 | 120 | 14 | 0 | 134 |
| 18–35 | 120 | 14 | 0 | 134 |
| 6–12 (gabungan) | 0 | 0 | 3 | 3 |
| 13–17 (gabungan) | 0 | 0 | 3 | 3 |
| **Total** | **600** | **42** | **6** | **648** |

648 merupakan nomor tersedia, bukan jumlah peserta atau laga aktual.

### 5.2 Generator kategori [USULAN]

- Tandoku putra dan putri; pasangan putra, putri, campuran: masing-masing 5 kelompok usia × 8 tingkatan Kyu (VIII, VII, VI, V, IV, III, II, I) × 3 komposisi (4, 5, 6) = 120 per jenis, total 600.
- Beregu: 2 kelompok usia gabungan × 3 jenis (putra, putri, campuran) = 6 nomor. Maksimal empat anggota per unit. Jangan mengalikan menjadi 18 nomor tanpa keputusan resmi tentang pengelompokan komposisi beregu.
- Randori: 3 kelompok usia (13–15, 16–17, 18–35) × 2 gender × 7 kelas berat = 42 nomor; minimal Kyu III.
- Kelas berat sesuai PP: 40–45, 45–50, 50–55, 55–60, 60–65, 65–70, >70 kg. Batas tepat pada angka yang tumpang tindih, toleransi dan peserta di bawah 40 kg masih TBD.
- Generator menyediakan preview, unique key, pengecekan duplikasi dan penyimpanan idempoten. Tidak menghapus kategori yang telah memiliki entry.

## 6. Registrasi dan eligibility

| Aturan | Ketentuan |
|---|---|
| Keanggotaan | Kenshi Pengkot Surabaya; didaftarkan dojo/kontingen |
| Identitas | Verifikasi identitas, tanggal lahir, usia, Kyu dan nomor |
| Usia | PP menyebut tahun pelaksanaan; metode cutoff tepat perlu disahkan |
| Maksimal nomor | 3 per atlet, termasuk keanggotaan pasangan/beregu |
| Anak | Persetujuan orang tua/wali dan official pendamping |
| Kesehatan | Pemeriksaan kesehatan dan kelayakan |
| Riwayat Kejurprov | Wajib 6 komposisi pada nomor Embu; cakupan redaksi terhadap Randori perlu klarifikasi |
| Randori | Minimal Kyu III; verifikasi berat dan kelas |
| Beregu | Anggota satu dojo/kontingen dan rentang usia gabungan sesuai PP; minimum anggota TBD |
| Pembayaran | Verifikasi kontribusi, BPJS dan dokumen sebelum status eligible |

Pisahkan atlet unik (`participant`), unit pendaftaran (`competition_entry`) dan anggota unit (`entry_member`). Simpan status draft, submitted, verified, rejected, withdrawn dengan alasan dan jejak perubahan. Lindungi data anak dan dokumen identitas dengan kontrol akses.

## 7. Drawing dan Smart Pool Distribution

### 7.1 Satuan pool

| Jenis | 1 unit | Maksimum isi pool |
|---|---|---|
| Tandoku | 1 atlet | 4 atlet |
| Pasangan | 2 atlet | 4 pasangan / 8 atlet |
| Beregu | Maksimal 4 atlet | 4 regu / maksimal 16 atlet |
| Randori | 1 atlet | 4 atlet |

Pool tidak boleh mencampur nomor pertandingan, usia, Kyu, komposisi atau kelas berat yang berbeda tanpa persetujuan teknis tertulis. Peserta satu dojo boleh berada pada pool sama menurut PP; penyebaran kontingen dapat diterapkan secara objektif jika disepakati sejak awal.

### 7.2 Pola distribusi

| Unit | Pool | Status |
|---:|---|---|
| 0 | — | Usulan |
| 1 | 1 | PP: apresiasi, bukan juara otomatis |
| 2 | 2 | PP |
| 3 | 3 | PP |
| 4 | 4 | PP |
| 5 | 3+2 | Usulan |
| 6 | 3+3 | Usulan |
| 7 | 4+3 | Usulan |
| 8 | 4+4 | Usulan |
| 9 | 3+3+3 | CHAT |
| 10 | 4+4+2 | CHAT |
| 11 | 4+4+3 | Usulan |
| 12 | 4+4+4 | Usulan |
| 13 | 4+3+3+3 | Usulan |
| 14 | 4+4+4+2 | Usulan |
| 15 | 4+4+4+3 | Usulan |
| 16 | 4+4+4+4 | CHAT |
| 17 | 4+4+3+3+3 | Usulan |
| 18 | 4+4+4+4+2 | Usulan |
| 19 | 4+4+4+4+3 | Usulan |
| 20 | 4+4+4+4+4 | Usulan |

### 7.3 Algoritma usulan (kapasitas 4)

```python
def festival_pool_sizes(n: int) -> list[int]:
    if n < 0:
        raise ValueError('Invalid entry count')
    if n == 0:
        return []
    if n <= 4:
        return [n]
    if n == 5:
        return [3, 2]
    if n == 6:
        return [3, 3]
    q, r = divmod(n, 4)
    if r == 0:
        return [4] * q
    if r == 1:
        return [4] * (q - 2) + [3, 3, 3]
    return [4] * q + [r]
```

Algoritma menghitung kapasitas pool, bukan identitas peserta. Lakukan undian atas entry eligible dengan seed/rekaman drawing, penempatan sesuai kebijakan dojo yang disahkan, preview, validasi tidak ada duplikasi, persetujuan TD, dan publikasi. Gunakan identifier pool unik per kategori, misalnya A, B, C. Tidak boleh ada peserta bayangan, perpindahan nilai atau manipulasi grup. Setelah drawing dikunci, perubahan karena withdrawal harus melalui prosedur dan audit; jangan otomatis mengacak ulang pool yang sudah bermain.

Invarian: jumlah kapasitas = n; semua pool berisi 1–4 unit; untuk n ≥2 tidak ada singleton; jumlah pool = ceil(n/4). Pilihan balanced distribution lain boleh dikembangkan sebagai opsi terpisah, bukan default event ini karena 10 unit harus mengikuti 4+4+2.

## 8. Embu — scoring dinamis

### 8.1 Jumlah komposisi

Embu berlangsung satu penampilan per unit dalam pool. Jumlah field scoring mengikuti kategori, bukan diubah oleh juri ketika menilai.

| Komposisi | Field | Ilustrasi maksimum subtotal (jika 20/komposisi) |
|---:|---|---:|
| 4 | 1–4 | 80 |
| 5 | 1–5 | 100 |
| 6 | 1–6 | 120 |

**TBD:** 20 poin/komposisi, maksimum subtotal, komponen teknik/artistik lain, pembobotan, total vs rata-rata, urutan penalti, presisi dan pembulatan harus disahkan. Contoh tidak boleh di-hardcode sebagai formula resmi. Pertanyaan Pak Budi tentang 80 poin belum merupakan persetujuan.

### 8.2 Panel juri

- 3 juri: seluruh skor dipakai [CHAT]; agregasi sum/average masih TBD.
- 5 juri: formula resmi TBD. Penghapusan satu skor tertinggi dan satu terendah hanya usulan simulasi, bukan ketentuan pasti.
- Usulan: default panel pada event dengan override court/pool sebelum dimulai. Snapshot panel dan versi aturan untuk seluruh peserta dalam pool.
- Semua input wajib lengkap dari juri yang ditugaskan; simpan skor mentah, komponen nilai, skor terpakai, alasan penghapusan, penalti dan hasil agregasi.
- PP Pasal 12 Embu pasangan: tie-break nilai teknik Wasit Utama kemudian jumlah nilai kelima wasit. Adaptasi untuk tiga juri, nomor lain dan seri yang masih tersisa perlu keputusan resmi. Jangan memilih pemenang secara acak.
- PP: Tandoku teknik di luar daftar dikurangi 15 poin; terdapat pengecualian waza sesuai tingkat bagi yang belum memperoleh cukup KEN. Pasangan remaja/dewasa memainkan waza di luar tingkatan dikurangi 10 poin. Pasangan yang salah satu atlet cedera/sakit sehingga tidak dapat melanjutkan dianggap gugur/diskualifikasi.

### 8.3 Tampilan juri [USULAN]

```text
Court 1 | Pool A | Judge 1
Embu Tandoku Putra | 6–8 tahun | Kyu VIII | 4 komposisi
Peserta: [nama / ID / dojo]
Komposisi 1 [nilai]     Komposisi 2 [nilai]
Komposisi 3 [nilai]     Komposisi 4 [nilai]
Komponen tambahan [sesuai rule]
Timer / Penalti [sesuai otorisasi]
Preview nilai → Submit → Submitted / Locked
```

Validasi rentang nilai berdasarkan ruleset; cegah submit ganda; koreksi hanya oleh pihak berwenang dan tercatat. Juri tidak melihat skor juri lain sebelum waktunya jika aturan mengharuskan independensi.

## 9. Timing dan penalty configuration

| Jenis | 4 komposisi | 5 komposisi | 6 komposisi |
|---|---|---|---|
| Tandoku semua usia | TBD | TBD | 60–90 detik |
| Pasangan/beregu 6–12 | TBD | TBD | 60–90 detik |
| Pasangan/beregu 13–17 dan 18–35 | TBD | TBD | 90–120 detik |

Beregu dewasa disebut dalam tabel waktu PP tetapi tidak tersedia pada daftar nomor. Jangan membuat kategori tersebut otomatis.

| Rentang waktu 6 komposisi (detik) | Pengurangan Tandoku/pemula |
|---|---:|
| 40–49 | 10 |
| 50–59 | 5 |
| 60–90 | 0 |
| 91–100 | 5 |
| 101–110 | 10 |

| Rentang waktu 6 komposisi (detik) | Pengurangan pasangan/beregu remaja/dewasa |
|---|---:|
| 70–79 | 10 |
| 80–89 | 5 |
| 90–120 | 0 |
| 121–130 | 5 |
| 131–140 | 10 |

Waktu di luar rentang yang disebutkan, pecahan detik, dan aturan 4–5 komposisi harus dikonfirmasi. Randori 120 detik sesuai tabel waktu PP; perpanjangan dan penghentian mengikuti ketentuan teknis resmi. Simpan versi aturan, minimum, maksimum, interval penalti, satuan, metode pembulatan dan otoritas persetujuan. Blok aktivasi scoring kategori jika aturan wajib belum disahkan.

## 10. Randori — single elimination

| Atlet valid per pool | Bagan | Laga normal | Hasil jika semua sah |
|---:|---|---:|---|
| 4 | 2 semifinal + final | 3 | 1 emas, 1 perak, 2 perunggu |
| 3 | 1 semifinal + final, 1 bye | 2 | 1 emas, 1 perak, 1 perunggu |
| 2 | Final langsung | 1 | 1 emas, 1 perak |
| 1 | Tidak ada laga kompetitif | 0 | Apresiasi sesuai syarat |

```mermaid
flowchart LR
 A[Atlet A] --> S1[Semifinal 1]
 B[Atlet B] --> S1
 C[Atlet C] --> S2[Semifinal 2]
 D[Atlet D] --> S2
 S1 --> F[Final]
 S2 --> F
 F --> G[Juara I dan II]
 S1 --> B1[Semifinalis kalah: Juara III]
 S2 --> B2[Semifinalis kalah: Juara III]
```

Bye melalui undian sah, bukan peserta atau laga fiktif. Untuk 3 peserta satu atlet langsung ke final; dua lainnya memainkan semifinal. Tidak ada perebutan tempat ketiga. Pemenang laga, WO, penalti, penghentian, diskualifikasi dan penyelesaian seri sesuai aturan resmi. PP menyebut Itten shobu serta nilai Mujoken Kachi, Ippon, Awaze Waza, Waza Ari, Yosei Kachi dan Batsu; dua nilai Batsu belum dibedakan jelas. Jangan mengubahnya menjadi formula ad hoc. Jumlah laga aktual dapat berbeda karena WO/penghentian.

## 11. Result Engine dan penghargaan

### 11.1 Hasil per pool

| Unit sah | Peringkat | Medali per unit |
|---:|---|---|
| 4 | I, II, III bersama, III bersama | Emas, perak, perunggu, perunggu |
| 3 | I, II, III | Emas, perak, perunggu |
| 2 | I, II | Emas, perak |
| 1 | Partisipasi/penampilan | Apresiasi sesuai aturan |

Juara III bersama adalah kebijakan festival, bukan berarti nilai sama. Simpan urutan skor aktual terpisah dari label penghargaan. Tidak ada final antarjuara pool. Medali pasangan/beregu diberikan kepada masing-masing anggota yang tampil sah. Atlet diskualifikasi berat tidak otomatis berhak atas medali prestasi; status apresiasi mengikuti aturan tertulis. Kebijakan pengurangan jumlah unit karena WO/DQ harus disahkan sebelum sistem menerbitkan medali.

### 11.2 Alur otomatis [USULAN]

1. Peserta terakhir menyelesaikan penampilan/laga.
2. Sistem memastikan seluruh skor, penalti dan status pertandingan lengkap.
3. Hitung hasil menggunakan ruleset terkunci dan tie-break resmi; jika belum dapat diputuskan, tandai pending.
4. Lakukan verifikasi sesuai prosedur yang disahkan; jangan tampilkan juara resmi sebelum syarat terpenuhi.
5. Publish hasil pool pada Court Display; buat award records secara idempoten.
6. Wasit mengalungkan medali langsung, operator mencatat penyerahan.
7. Pool completed, court melanjutkan antrean berikutnya.

### 11.3 Simulasi kebutuhan medali

| Unit | Pool | Emas | Perak | Perunggu | Apresiasi |
|---:|---|---:|---:|---:|---:|
| 1 | 1 | 0 | 0 | 0 | 1 |
| 9 | 3+3+3 | 3 | 3 | 3 | 0 |
| 10 | 4+4+2 | 3 | 3 | 4 | 0 |
| 16 | 4+4+4+4 | 4 | 4 | 8 | 0 |

Angka adalah medali per unit dengan asumsi semua sah. Pasangan dikalikan 2; beregu dihitung dari jumlah anggota aktual per unit pemenang. Untuk total event, estimasi medali individu = jumlah seluruh keikutsertaan atlet yang sah, bukan jumlah atlet unik. E-sertifikat mencantumkan nama, nomor, grup dan hasil. Klasemen dojo tidak otomatis diturunkan dari jumlah medali individu; formula per unit/per orang dan bobotnya TBD.

## 12. Court, scheduling dan kapasitas

Event menggunakan 2 court [CHAT]. Pembagian jenis pertandingan per court belum ditentukan. Jadwalkan pool dalam satu court dengan panel dan aturan tetap; perhatikan konflik atlet lintas nomor, official, perangkat juri, istirahat Randori, area pemanasan, upacara serta waktu pengalungan medali.

Status usulan: `DRAFT → READY → WAITING → CALLING → IN_PROGRESS → SCORING → PENDING_VERIFICATION → RESULT_PUBLISHED → MEDAL_CEREMONY → COMPLETED`. Randori dapat melewati scoring Embu. Tambahkan status hold, cancelled, withdrawn dan reopened dengan otorisasi serta alasan.

Dashboard: Court 1/2, kategori, pool aktif, progres unit/laga, juri, timer, status hasil, medali, antrean berikutnya. Court Display hanya menunjukkan data publik yang diperlukan.

Simulasi kapasitas (bukan jadwal resmi): dua court × dua hari × delapan jam efektif × 60 menit / 4 menit per slot = 480 slot teoritis. Slot harus memasukkan pergantian peserta, penilaian, dan alokasi seremoni. Dengan 600 slot dan asumsi yang sama, diperlukan 10 jam efektif per court per hari. Hitung kapasitas aktual setelah jumlah entry, durasi setiap jenis, dan jadwal venue diketahui.

## 13. Arsitektur dan data (usulan, bukan skema aktual)

```mermaid
flowchart TD
 E[Customer Event Detail] --> C[Versioned Festival Configuration]
 C --> G[Category Generator]
 G --> R[Registration and Eligibility]
 R --> P[Drawing and TD Approval]
 P --> S[Court Scheduling]
 S --> EMB[Embu Scoring]
 S --> RAN[Randori Bracket]
 EMB --> RES[Pool Result Engine]
 RAN --> RES
 RES --> VER[Verification and Publication]
 VER --> MED[Medals and Certificates]
 MED --> REP[Reports]
```

| Entitas konseptual | Data utama |
|---|---|
| events | event_id, name, status, competition_mode |
| event_competition_settings | event_id, version, festival config, approval |
| competition_categories | event_id, type, age_band, gender, kyu, composition, weight_class |
| participants | participant_id, identity, dojo_id, eligibility |
| competition_entries | category_id, dojo_id, status |
| entry_members | entry_id, participant_id, participation status |
| competition_pools | category_id, label, capacity, status, drawing_version |
| pool_entries | pool_id, entry_id, draw order |
| courts | event_id, label, status |
| schedules | pool_id, court_id, starts_at, ends_at |
| judge_assignments | pool_id, judge_id, role, panel version |
| scoring_rules / timing_rules | versioned formulas, limits, approvals |
| judge_scores | entry_id, judge_id, components, raw score, status |
| randori_matches | pool_id, bracket position, entrants, winner, status |
| pool_results | pool_id, entry_id, rank, award, score, version |
| medal_awards | result_id, participant_id, medal type, handed_at |
| certificates | result_id, participant_id, document status |
| audit_logs | actor, action, before/after, timestamp, reason |

Unique constraints harus mencegah entry berada di dua pool untuk kategori yang sama, skor ganda pada panel yang sama, serta medali/sertifikat duplikat. Gunakan transaksi untuk finalisasi hasil, idempotency keys dan kontrol concurrency; data aktual harus dipetakan ke skema existing setelah review repository.

### 13.1 Contoh konfigurasi JSON

```json
{
  "competition_mode": "festival",
  "festival_mode": {
    "enabled": true,
    "max_units_per_pool": 4,
    "pool_distribution": "smart_festival",
    "avoid_singleton_pool": true,
    "independent_pool_results": true,
    "court_count": 2,
    "embu": {
      "rounds": 1,
      "allowed_compositions": [4, 5, 6],
      "dynamic_scoring": true,
      "composition_scoring_rule": null
    },
    "judging": {
      "allowed_judge_counts": [3, 5],
      "three_judge_rule": "use_all_scores",
      "aggregation_rule": null,
      "five_judge_rule": null,
      "tie_break_three_judges": null
    },
    "timing": {
      "four_compositions_rule": null,
      "five_compositions_rule": null,
      "ruleset_version": null
    },
    "randori": {
      "elimination_type": "single",
      "max_participants_per_pool": 4,
      "automatic_bye": true
    },
    "awards": {
      "joint_third_place": true,
      "single_entry_award": "appreciation",
      "all_valid_participants_receive_medal": true,
      "auto_calculate_pool_results": true,
      "immediate_medal_ceremony": true,
      "result_verification_policy": null
    }
  }
}
```

`null` berarti keputusan belum tersedia, bukan izin memakai nilai nol atau default. Contoh ini adalah draft konfigurasi, belum siap produksi.

## 14. Business rules dan acceptance criteria

| ID | Aturan / kriteria penerimaan |
|---|---|
| BR-001 | Event reguler dengan mode disabled menghasilkan perilaku dan hasil sama seperti sebelum perubahan. |
| BR-002 | Festival Mode hanya memengaruhi event terkait. |
| BR-003 | Pool maksimal 4 unit; tidak ada pencampuran kategori tanpa persetujuan tertulis. |
| BR-004 | Drawing 9, 10, 16 unit menghasilkan pola tepat sesuai CHAT; jumlah entry tidak berubah. |
| BR-005 | Hindari singleton ketika n≥2; pool tunggal bukan juara otomatis. |
| BR-006 | Setiap pool independen; tidak ada final antarpool. |
| BR-007 | Embu satu penampilan; field scoring tepat 4/5/6 sesuai kategori. |
| BR-008 | Tiga juri menggunakan semua skor; lima juri hanya memakai formula disahkan. |
| BR-009 | Tidak menerbitkan hasil resmi ketika skor wajib belum lengkap, seri belum selesai, atau verifikasi belum terpenuhi. |
| BR-010 | Empat unit sah mendapat I, II, III bersama; tiga dan dua mengikuti tabel penghargaan. |
| BR-011 | Randori 4 atlet menghasilkan 3 laga, 3 atlet 2 laga dengan 1 bye, 2 atlet 1 laga, 1 atlet 0 laga normal. |
| BR-012 | Maksimum tiga nomor per atlet dihitung lintas keanggotaan unit. |
| BR-013 | Atlet tidak dijadwalkan bersamaan pada dua court. |
| BR-014 | Setiap anggota pasangan/beregu yang sah mendapat medali sesuai hasil unit. |
| BR-015 | Perubahan skor/aturan/drawing tercatat dan diotorisasi. |
| BR-016 | Tidak ada peserta/laga fiktif atau pemindahan nilai. |
| BR-017 | Hasil disahkan tidak dapat diubah tanpa prosedur koreksi resmi dan versi baru. |
| BR-018 | Verifikasi usia, Kyu, kelas berat, riwayat Kejurprov, dokumen dan pembayaran sebelum drawing. |
| BR-019 | Drawing diumumkan setelah diverifikasi dan disahkan TD. |
| BR-020 | Retry request finalisasi tidak menghasilkan duplikasi hasil, medali atau sertifikat. |
| BR-021 | Konfigurasi yang belum disahkan memblokir tahap yang bergantung padanya. |
| BR-022 | Penyerahan medali langsung di court setelah hasil siap dipublikasikan. |
| BR-023 | Data anak dan identitas pribadi tidak tampil di layar publik. |

### 14.1 Skenario pengujian minimum

| Test | Input/kondisi | Expected result |
|---|---|---|
| T01 | Regular event lama | Regression test lulus; tidak ada migrasi hasil historis |
| T02 | Generator preset event | 648 kategori unik; regenerate tidak duplikat |
| T03 | 9,10,16 entries | 3+3+3; 4+4+2; 4+4+4+4 |
| T04 | n=0,1,2,3,4,5,6,13,17 | Sesuai tabel; tidak kehilangan entry |
| T05 | 10 pasangan | 3 pool; 20 atlet; 6 emas, 6 perak, 8 perunggu jika semua sah |
| T06 | 4 komposisi | Hanya 4 field aktif; nilai maksimum sesuai ruleset, bukan asumsi |
| T07 | 3 juri | Semua skor digunakan; skor keempat ditolak |
| T08 | 5 juri tanpa formula disahkan | Scoring/finalisasi terkait diblokir |
| T09 | Satu skor juri belum masuk | Tidak publish hasil final |
| T10 | Seri tidak terselesaikan | Pending review; tidak memilih acak |
| T11 | Randori 3 peserta | 1 bye melalui drawing; 2 laga normal |
| T12 | Randori/Embu 1 unit | Tidak mendapat emas otomatis |
| T13 | Atlet terdaftar pada nomor ke-4 | Ditolak |
| T14 | Konflik jadwal lintas court | Sistem menolak/menandai konflik |
| T15 | Retry publish hasil | Award records tetap unik |
| T16 | Withdrawal setelah drawing | Prosedur resmi, audit, tidak memindahkan skor |
| T17 | Koreksi skor setelah publish | Otorisasi, versi baru dan rekonsiliasi medali |
| T18 | Akses event milik customer lain | Ditolak |
| T19 | Putus koneksi saat submit | Retry aman; skor tidak hilang/duplikat |
| T20 | Waktu 4/5 komposisi belum disahkan | Blok scoring kategori terkait hingga konfigurasi lengkap |

## 15. Non-functional requirements [USULAN]

- RBAC: Customer mengelola event miliknya; TD menyetujui drawing/ruleset; juri hanya menilai penugasan; panitera mengelola hasil sesuai mandat; operator court mengatur antrean; publik read-only atas hasil resmi.
- Keamanan: validasi server-side, isolasi tenant, enkripsi transmisi, pembatasan akses identitas dan data anak, kebijakan retensi sesuai ketentuan.
- Integritas: audit immutable/log perubahan, transaksi finalisasi, versioning dan idempotensi.
- Keandalan: dukungan koneksi terputus dengan retry aman; backup, uji restore, prosedur pencatatan manual dan rekonsiliasi resmi jika sistem gagal.
- Kinerja: dua court dan panel juri simultan; target latensi dan uji beban harus ditentukan berdasarkan infrastruktur sebenarnya.
- Observability: monitor kegagalan submit, skor tertunda, konflik jadwal dan kegagalan publikasi.

## 16. Modul terdampak dan prioritas implementasi

| Prioritas | Modul / deliverable |
|---|---|
| P0 | Event Detail toggle, konfigurasi versioned, category generator, eligibility, drawing, compatibility test |
| P1 | Dynamic scoring, 3/5 juri, timer/penalti, Randori bracket, automatic result engine |
| P2 | Court management, scheduling, live display, medal ceremony, award tracking |
| P3 | E-sertifikat, medal tally, laporan dojo, dashboard customer, publikasi dan arsip |

P0–P3 adalah urutan pengembangan usulan, bukan estimasi durasi. P2 khususnya merupakan kebutuhan operasional event dan tetap harus tersedia sebelum go-live. Review kode existing, skema database, auth, scoring engine, dan mekanisme deployment sebelum memilih migrasi atau endpoint spesifik.

## 17. Administrasi, timeline dan keselamatan (konteks PP)

| Tanggal | Kegiatan |
|---|---|
| 6 November 2026 | Tenggat pelunasan tertulis; tidak konsisten dengan tanggal PP/registrasi |
| 21 November 2026 | Tanggal PP |
| 26 November–13 Desember 2026 | Pendaftaran by number dan by name online |
| 19 Desember 2026, 15.00 WIB | Penimbangan di Honbu, Jl. Jambangan Baru Selatan No. 3; waktu TM perlu diperjelas |
| 20–21 Desember 2026 | Festival, mulai 10.00 WIB |

Biaya: Rp300.000/kontingen + Rp250.000/atlet + Rp8.400/atlet untuk BPJS Ketenagakerjaan. Permohonan peninjauan Rp500.000. Transportasi/penginapan tanggung jawab kontingen; snack dan makan siang disediakan panitia (frekuensi selama dua hari perlu diperjelas). Tidak ada nomor rekening pribadi yang disalin ke spesifikasi teknis ini.

Rumus estimasi pendaftaran = 300.000 × jumlah kontingen + 258.400 × jumlah atlet, termasuk BPJS. Penerimaan operasional pendaftaran tanpa BPJS = 300.000 × kontingen + 250.000 × atlet. Contoh 20 kontingen dan 300 atlet = Rp81.000.000 sebelum pengeluaran, tidak termasuk BPJS. Keuntungan belum dapat dihitung tanpa RAB.

Keselamatan: pemeriksaan kesehatan atlet/official, BPJS, izin orang tua/wali, pendamping official, dogi dan badge sesuai PP. Pelindung kepala, sarung tangan dan Do disediakan panitia; kinteki protector oleh atlet/kontingen. SOP medis, jalur evakuasi, rujukan, pengamanan penonton, dan perlindungan anak perlu difinalisasi. PP merujuk surat pembebasan tetapi formulir tidak terlihat pada file yang diberikan.

## 18. Open decisions / blocker register

| ID | Keputusan yang diperlukan | Dampak |
|---|---|---|
| D01 | Nama resmi KONI vs Walikota; izin penggunaan identitas | Publikasi |
| D02 | Pengesahan tertulis format inovatif oleh otoritas berwenang | Go-live |
| D03 | Maksimal nilai 4/5/6 komposisi dan formula lengkap | Scoring |
| D04 | Formula agregasi 3 juri, formula 5 juri, tie-break | Result engine |
| D05 | Durasi/penalti 4 dan 5 komposisi; batas luar tabel | Timer |
| D06 | Algoritma pool selain 9/10/16, kebijakan dojo, bye | Drawing |
| D07 | Minimum anggota beregu, beda Kyu pasangan, komposisi beregu | Registrasi |
| D08 | Batas usia, cutoff, batas berat, toleransi, <40 kg | Eligibility |
| D09 | WO, DQ, cedera, pembatalan, penghargaan apresiasi | Bracket/results |
| D10 | Otoritas verifikasi hasil dan proses koreksi/peninjauan | Publish |
| D11 | Formula klasemen kontingen, per unit atau individu | Reporting |
| D12 | Jadwal TM, tenggat bayar yang benar, konsumsi, lampiran | Administrasi |
| D13 | Alokasi court, jadwal efektif, perangkat pertandingan dan SOP medis | Operasional |
| D14 | Review source code dan skema database Smart-PERKEMI aktual | Integrasi |

Temuan PP lain: Pasal 9 dan 10 memiliki redaksi kategori sanksi yang tidak konsisten; beberapa pasal masih menyebut Kejurprov/Pengkab; Pasal 25 menyebut Pengkot PERKEMI Jawa Timur sehingga otoritas perlu diperjelas. Pasal 12 menyebut satu babak secara umum sementara Randori memiliki semifinal/final. Pasal 19–23 mengulang sebagian aturan dan perlu konsistensi istilah medali prestasi/apresiasi. Pasal 15 belum merinci tenggat peninjauan. Tema semua generasi tidak berarti peserta di atas 35 tahun memenuhi kategori yang tersedia.

## 19. Checklist release readiness

- [ ] PP dan keputusan teknis telah disahkan.
- [ ] Customer dapat mengaktifkan mode tanpa mengubah event reguler.
- [ ] 648 kategori terverifikasi tanpa duplikasi.
- [ ] Drawing dan pola pool disetujui TD.
- [ ] Formula scoring dan timing disahkan, diuji untuk 3/5 juri dan 4/5/6 komposisi.
- [ ] Randori 1–4 atlet dan bye diuji.
- [ ] Dua court, konflik jadwal dan antrean diuji end-to-end.
- [ ] Hasil otomatis dan seremoni langsung berjalan sesuai prosedur.
- [ ] Medali individu dan sertifikat direkonsiliasi.
- [ ] Role permissions, audit, backup, retry dan pemulihan diuji.
- [ ] UAT Customer, panitia, TD, juri dan panitera selesai.
- [ ] RAB, venue, perangkat, keselamatan dan rundown dikonfirmasi.

## 20. Kesimpulan

Festival Mode merupakan fitur configurable pada level event, bukan sistem baru yang terpisah atau hardcode untuk Piala KONI 2026. Targetnya adalah mendukung pool kecil dengan penghargaan langsung, penilaian dinamis, Randori single elimination dan operasional dua court, sambil menjaga integritas pertandingan dan kompatibilitas mode reguler.

Dokumen ini siap digunakan sebagai baseline diskusi dan backlog pengembangan, **bukan spesifikasi aturan teknis yang seluruhnya telah disahkan**. Belum dilakukan inspeksi repository, database, API atau aplikasi Smart-PERKEMI aktual. Implementasi, integrasi dan keputusan TBD memerlukan review sebelum digunakan dalam pertandingan resmi.
