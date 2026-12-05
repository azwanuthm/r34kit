# Studio CAD Aerodinamik Kereta GT3 (Gaya Nissan GT-R R35)

Makmal maya interaktif berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) aerodinamik automotif dan *racing kit*.

## Ciri Utama
- **Tab 1 — Pereka Racing Kit (CAD Parametrik):** Ubah suai *Front Splitter*, *Canards*, *Rear Diffuser* (sudut, panjang, *strakes*), *Rear Wing* (aerofoil terbalik, *span*, *chord*, *AoA*, *endplate*), serta *control surfaces* aktif (**DRS** & **Airbrake**).
- **Tab 2 — Terowong Angin & Eksport CFD:** Visualisasi 3D peta warna tekanan ($C_p$), garisan arus (*streamlines*), pusaran hujung sayap, keratan rentas (*section view*), eksport **`.STEP` Multi-Body**, **`.STL`**, data **`.csv`**, dan **Laporan Pembelajaran `.html`** luar talian sedia cetak PDF A4.
- **Tab 3 — Ujian Litar & Imbangan Aero:** Penyelesai berganding **Aero–Suspensi** (*squat/dive* & sudut *rake*), penanda dinamik **CoG vs CoP**, serta diagnostik *Understeer / Seimbang / Oversteer*.

## Cara Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```

## Deploy ke Vercel / GitHub
1. Muat naik folder projek ini ke repositori GitHub.
2. Import repositori di [Vercel](https://vercel.com) — rangka kerja **Vite** akan dikesan secara automatik (`npm run build`, output `dist`).
