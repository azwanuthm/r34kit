# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—menunjukkan bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, bar anti-oleng (ARB), tayar tak linear (Pacejka MF 5.2), imbangan brek, dan pacuan ATTESA E-TS AWD.

## Struktur 4-Tab (v12)
1. **Tab 1 — Racing Kit (CAD Parametrik BNR34):** Geometri *Front Splitter*, *Canards*, *Rear Diffuser*, *Rear Wing* (16-stesen), serta *DRS* & *Active Airbrake* dalam mod terowong angin tulen.
2. **Tab 2 — CFD & Eksport:** Kawalan terowong angin (termasuk angin sisi *Yaw* 3D), eksport **`.STEP` Multi-Body**, **`.STL`**, **`.csv`**, **`.txt`**, dan **Laporan Kejuruteraan `.html`** lengkap dengan Bahagian 7 (Verifikasi Matematik Enjin Fizik).
3. **Tab 3 — Casis & AWD:** Talaan mekanikal lapang (*Wheel Rate* & Frekuensi $f_n$, *ARB* & *LLTD* dengan pratonton olengan 3D, *Brake Bias* dengan cakera menyala, dan *ATTESA E-TS AWD*).
4. **Tab 4 — Dinamik (Manuver Berpandu + Ghost Car):** 4 senario dinamik (`Selekoh Laju`, `Brek & Masuk`, `Keluar Selekoh AWD`, `Lurus Puncak`) dengan **nisbah ketepuan gandar berterusan ($\rho_f, \rho_r$)**, **sudut gelincir kinematik ($\beta = |\alpha_r| - b/R_{\text{act}}$)**, **jejari selekoh 3D sebenar ($\kappa \propto 1/R$)**, serta **siluet hologram *Ghost Car*** dengan roda hadapan membelok, olengan casis, dan anak panah *yaw/spin*.

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
