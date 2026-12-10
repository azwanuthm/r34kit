# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—menunjukkan bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, bar anti-oleng (ARB), tayar tak linear (Pacejka MF 5.2), imbangan brek, dan pacuan ATTESA E-TS AWD.

## Struktur 4-Tab (v13)
1. **Tab 1 — Racing Kit (CAD Parametrik BNR34):** Geometri *Front Splitter*, *Canards*, *Rear Diffuser*, *Rear Wing* (16-stesen), serta *DRS* & *Active Airbrake* dalam mod terowong angin tulen.
2. **Tab 2 — CFD & Eksport:** Kawalan terowong angin (termasuk penunjuk arah angin sisi *Crosswind* 3D di lantai), eksport **`.STEP` Multi-Body**, **`.STL`**, **`.csv`**, **`.txt`**, dan **Laporan Kejuruteraan `.html`** lengkap dengan Bahagian 7 (Verifikasi Matematik Enjin Fizik).
3. **Tab 3 — Casis & AWD:** Talaan mekanikal lapang (*Wheel Rate* & Frekuensi $f_n$, *ARB* & *LLTD* dengan pratonton olengan 3D, *Brake Bias* dengan cakera menyala, dan *ATTESA E-TS AWD*).
4. **Tab 4 — Dinamik (Manuver Berpandu + Segi Tiga Halaju + Ghost Car):** 4 senario dinamik (`Selekoh Laju`, `Brek & Masuk` dengan lencana jelas `0.65G Sisi`, `Keluar Selekoh AWD`, `Lurus Puncak`) dengan **gandingan 2-lelaran Segi Tiga Halaju ($\psi_f, \psi_r$)**, **runtuhan vakum diffuser & stall endplate tak simetri (*aero-induced spin-out*)**, aliran udara condong $-\psi_{\text{CoG}}$, siluet hologram *Ghost Car*, serta pemacu *rAF throttling* yang lancar pada komputer riba pelajar.

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
