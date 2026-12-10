# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—membina gerak hati jurutera tentang bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, bar anti-oleng (ARB), tayar tak linear (Pacejka MF 5.2), imbangan brek, Motorsport ABS, dan pacuan ATTESA E-TS AWD.

## Struktur 4-Tab & Papan Telemetri Kanan Bersepadu (v14)
1. **Tab 1 — Racing Kit (CAD Parametrik BNR34):** Geometri *Front Splitter*, *Canards*, *Rear Diffuser*, *Rear Wing* (16-stesen), serta *DRS* & *Active Airbrake* dalam mod terowong angin tulen.
2. **Tab 2 — CFD & Eksport:** Kawalan terowong angin (termasuk penunjuk arah angin sisi *Crosswind* 3D di lantai), eksport **`.STEP` Multi-Body**, **`.STL`**, **`.csv`**, **`.txt`**, dan **Laporan Kejuruteraan `.html`** lengkap dengan Bahagian 7 (Verifikasi Matematik Enjin Fizik).
3. **Tab 3 — Casis & AWD:** Talaan mekanikal lapang (*Wheel Rate* & Frekuensi $f_n$, pilihan permukaan **Licin / Beralun / Basah $\mu\times 0.65$**, *ARB* & *LLTD* dengan pratonton olengan 3D, *Brake Bias* + togol **Motorsport ABS (ON/OFF)**, dan *ATTESA E-TS AWD*).
4. **Tab 4 — Dinamik (6 Senario Paradoks + Cabaran Mini + Ghost Car):** `Selekoh Laju`, `Brek & Masuk`, `Keluar Hairpin` (Paradoks Kelajuan Rendah $F=P/v$ vs $F_{DF}\propto v^2$), `Lurus Puncak` (*Throttle Squat* & *Lift-Off Pitch*), `DRS di Selekoh`, dan `Brek Hujung Lurus` (*Splitter Choking*).
5. **Papan Telemetri Kanan Bersepadu (Sentiasa Aktif di Semua Tab):** Susunan menegak bebas pertindihan menggabungkan **Graf 2D**, **Pecahan Daya & Dinamik**, dan **Metrik Aero & Dinamik BNR34**.

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
