# Studio CAD Aerodinamik & Dinamik Kereta GT3 (Nissan Skyline GT-R BNR34)

Makmal maya interaktif 4-tab berasaskan pelayar web untuk proses Pengajaran & Pembelajaran (P&P) kejuruteraan automotif—menggabungkan CAD 3D parametrik, dinamik 5-bidang *in tandem*, simulasi Trio Litar Asia, profil gaya pemanduan, dan paparan telemetri dinding pit layar lebar.

## Pembaharuan Terkini (v20)
* **4 Profil Gaya Pemanduan Interaktif (Tab `3. Litar`):**
  * **Piawai GT3 (`standard`):** Rujukan garis asas neutral tanpa ubah suai untuk perbandingan perkakasan tulen.
  * **Mengalir / *U-Line* (`smooth`):** Membrek lebih lembut tetapi melukis lengkung luas pada selekoh laju—menyerlah di **Suzuka** dan litar **Basah**, serta memaafkan apabila `ABS: OFF`.
  * **Brek Lewat / *V-Line* (`aggressive`):** Membrek selewat mungkin dan memotong *hairpin* tajam untuk traksi keluar awal—menang di **Sepang & Fuji** apabila `ABS: ON`/bias tepat, tetapi dihukum apabila `ABS: OFF` dengan imbangan brek tidak sepadan.
  * **Endurance / *Lift & Coast* (`endurance`):** Melepaskan pendikit sebelum zon brek pada laluan lurus panjang, memunculkan **Fasa ke-4 berwarna Kuning/Amber (`Luncur / Coast`)** dan menurunkan **Kerja Haba Brek (`MJ`) sehingga 17%–25%** serta **Tenaga Enjin (`MJ`) sehingga 12%–17%**.
* **Mod `⤢ Telemetri Penuh` (Paparan Layar Lebar Tengah):**
  * Membesarkan graf **Surihan Halaju 4-Fasa $v(s)$** dan **Delta Masa $\Delta t(s)$ / Pecutan Membujur $a_x(s)$** ke paparan layar lebar sambil mengekalkan **panel kawalan kiri terbuka secara langsung** untuk eksperimen kuliah dan perbandingan `Kunci (A)`.
  * Dilengkapi 4 kad ringkasan telemetri: **Masa & $V_{\text{peak}}$**, **Sektor `S1 / S2 / S3`**, **Pecahan 4 Fasa**, serta **Beban Haba Brek & Tenaga Enjin (`MJ`)**.

## Menjalankan Secara Tempatan
```bash
npm install
npm run dev
```
