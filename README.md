# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R R34)

Makmal maya interaktif berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—menunjukkan bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, tayar, brek, dan pacuan AWD.

## Ciri Utama (v8 — Fasa 1: Orkestra 5 Bidang)
- **Tab 1 — Pereka Racing Kit (CAD Parametrik BNR34):** Ubah suai *Front Splitter*, *Canards*, *Rear Diffuser* (sudut, panjang, *strakes*), *Rear Wing* (16-stesen aerofoil terbalik, *span*, *chord*, *AoA*, *endplate*), serta *control surfaces* aktif (**DRS** & **Airbrake**).
- **Tab 2 — Terowong Angin & Eksport CFD:** Visualisasi 3D mod badan lutsinar (*X-Ray*), garisan *edge* CAD, peta tekanan $C_p$, garisan arus, eksport **`.STEP` Multi-Body**, **`.STL`**, **`.csv`**, dan **Laporan Kejuruteraan `.html`** 100% luar talian.
- **Tab 3 — Dinamik & Talaan 5 Bidang (R34 GT3):**
  - **Suspensi & Olengan:** *Wheel Rate* hadapan/belakang ($f_n$ dalam Hz) + **Bar Anti-Oleng ($ARB_f / ARB_r$)** & kiraan **LLTD (%)**.
  - **Model Tayar Tak Linear (Pacejka MF 5.2 ringkas):** Kepekaan beban tayar 4-roda & **Bulatan Cengkaman 4 Tayar (G-G Friction Circles)**.
  - **Brek & Pacuan R34:** **Imbangan Brek (*Brake Bias*)** dan **Agihan Tork AWD ATTESA E-TS (0:100 hingga 50:50)**.
  - **Plot Gradien Bawah-Kemudi ($K_{us}$ vs Kelajuan 60–300 km/j):** Mengesan peralihan *mechanical understeer* kepada *aerodynamic oversteer* ($V_{	ext{cross}}$).

## Cara Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
