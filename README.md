# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—membina gerak hati jurutera tentang bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, bar anti-oleng (ARB), tayar tak linear (Pacejka MF 5.2), imbangan brek, Motorsport ABS, dan pacuan ATTESA E-TS AWD.

## Pembaharuan Terkini (v16)
* **Peta Konteks Graf Trade-Off (*Aero Efficiency Envelope / Pareto Frontier*):**
  * Lengkung sapuan sudut sayap (`0°` hingga `18°`) kini membezakan secara visual antara zon aliran melekat dengan cabang pulangan menyusut / *stall* (merah putus-putus), lengkap dengan label `0°` / `18°`, zon `Lurus (Monza) →` / `↑ Selekoh (Suzuka)`, arah `↗ Lebih Cekap`, serta 3 penanda pratetap industri (`LD`, `GT3`, `TA`).
* **Simulasi Masa Pusingan 3 Litar Maya (Monza 5.79 km · Sepang 5.54 km · Suzuka 5.81 km):**
  * Menggunakan penyelesai **Jisim-Titik Kuasi-Mantap Depan–Belakang** (*Forward–Backward Spatial Integration*, $\Delta s \approx 20\text{ m}$) yang mengira kelajuan selekoh berulang ($v_{c,i}$), lengkung pecutan (*Forward Pass* dengan had kuasa $P/v$ & traksi ATTESA AWD), serta zon brek automatik (*Backward Pass* dengan *Brake Bias* & Motorsport ABS).
  * Dipaparkan terus sebagai 3 lencana padat di bawah graf Trade-Off—lengkap dengan delta masa (`-0.42s` hijau / `+0.85s` merah) apabila perbandingan **`Kunci (A)`** diaktifkan, serta jadual terperinci pecahan masa dalam Laporan `.html` (Bahagian 2.4 & 7.2).

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
