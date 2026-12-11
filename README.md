# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—membina gerak hati jurutera tentang bagaimana aerodinamik bekerja secara *in tandem* dengan suspensi, bar anti-oleng (ARB), tayar tak linear (Pacejka MF 5.2), imbangan brek, Motorsport ABS, dan pacuan ATTESA E-TS AWD.

## Pembaharuan Terkini (v17)
* **Trio Litar Asia Ikonik (`Fuji Speedway` · `Sepang` · `Suzuka`):**
  * **Fuji Speedway (4,563 m · 77% lurus):** Lurus utama 1,475 m menghukum seretan ($C_D$) sementara Sektor 3 berliku menguji kompromi *downforce* (*Pareto Frontier*).
  * **Sepang (5,543 m · 73% lurus):** Litar seimbang dengan zon brek keras & selekoh mengalir.
  * **Suzuka (5,807 m · 67% lurus):** Litar teknikal berselekoh laju (*Esses*, *Spoon*, *130R*).
* **Penajaman Enjin Masa Pusingan (Jisim Seragam 1,285 kg):**
  * Langkah integrasi ruang ditajamkan 4× ganda daripada $\Delta s = 20\text{ m}$ kepada **$\Delta s = 5\text{ m}$** untuk titik membrek yang lebih jitu.
  * Kelajuan selekoh kini menggunakan **cengkaman sisi 4-roda Pacejka MF 5.2 sebenar** dengan pemindahan beban sisi **LLTD** (`dFzFrontPerG`, `dFzRearPerG`) supaya setiap pelarasan **ARB** dan **Spring** di Tab 3 memberi kesan langsung kepada masa pusingan.
  * Imbangan brek optimum (`optBrakeBiasPct`) turut mengambil kira pemberat pekali geseran membujur $\mu_x(F_z)$ Pacejka.

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
