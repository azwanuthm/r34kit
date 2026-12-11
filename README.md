# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—membina gerak hati jurutera tentang bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, bar anti-oleng (ARB), tayar tak linear (Pacejka MF 5.2), imbangan brek, Motorsport ABS, dan pacuan ATTESA E-TS AWD.

## Pembaharuan Terkini (v18)
* **Tab Telemetri Baharu `Litar v(s)` (Surihan Halaju 3-Fasa & Delta Masa Gaya F1):**
  * Memvisualkan profil halaju sepanjang pusingan bagi **Fuji Speedway (4.56 km)**, **Sepang (5.54 km)**, dan **Suzuka (5.81 km)** bermula dari Lurus Utama dengan kod warna 3 fasa: **Hijau (Pecut)**, **Merah (Zon Brek)**, dan **Biru (Selekoh)** bersama mercu tanda selekoh sebenar.
  * Apabila **`Kunci (A)`** aktif, graf bawah bertukar secara automatik kepada **Lengkung Delta Masa Terkumpul $\Delta t(s)$** (teduhan hijau = mendahului A, merah = ketinggalan) serta kursor telemetri segerak (*hover crosshair*) antara kedua-dua graf.
  * Tanpa `Kunci (A)`, graf bawah memaparkan pecahan masa 3 fasa (`Pecut / Selekoh / Brek`) serta catatan **3 Sektor (S1 · S2 · S3)**.
  * 3 lencana litar di bawah graf Trade-Off kini boleh diklik untuk melompat terus ke surihan halaju litar berkenaan.
* **Laporan Perbandingan `.HTML` Diperkemas (v18):**
  * **Bahagian 3.2** baharu mencetak **kesemua 3 Surihan Halaju 3-Fasa $v(s)$** (Fuji, Sepang, Suzuka) lengkap dengan pecahan fasa dan masa sektor S1/S2/S3.
  * **Bahagian 5, 6, dan 7** kini dibungkus dalam akordion boleh lipat (`<details>`) dengan butang pintas **`Buka / Tutup Semua Rujukan`** di pengepala supaya perbandingan teras (Bahagian 1–4) kekal ringkas dan pantas.

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
