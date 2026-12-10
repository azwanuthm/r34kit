# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—menunjukkan bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, bar anti-oleng (ARB), tayar tak linear (Pacejka MF 5.2), imbangan brek, dan pacuan ATTESA E-TS AWD.

## Struktur 4-Tab (v9)
1. **Tab 1 — Racing Kit (CAD Parametrik BNR34):** Geometri *Front Splitter*, *Canards*, *Rear Diffuser*, *Rear Wing* (16-stesen), serta *DRS* & *Active Airbrake*.
2. **Tab 2 — CFD & Eksport:** Kawalan terowong angin, eksport **`.STEP` Multi-Body**, **`.STL`**, **`.csv`**, **`.txt`**, dan **Laporan Kejuruteraan `.html`** (lengkap dengan seksyen verifikasi matematik enjin fizik untuk rujukan pihak luar).
3. **Tab 3 — Casis & AWD:** Talaan mekanikal lapang (*Wheel Rate* & Frekuensi $f_n$, *ARB* & *LLTD*, Permukaan Litar, *Brake Bias*, dan *ATTESA E-TS AWD*).
4. **Tab 4 — Dinamik (Manuver Berpandu):** 4 senario dinamik (`Selekoh Laju`, `Brek & Masuk`, `Keluar Selekoh AWD`, `Lurus Laju`) dengan visualisasi 3D laluan lengkung sebenar vs sasaran, sudut belokan roda, olengan casis (*body roll*), gegelung cengkaman 4 tayar di atas jalan, dan naratif sebab-akibat yang konsisten.

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
