// Penjana Laporan Pembelajaran Kendiri (.html), Data (.csv), Parameter (.txt), & Eksport .STL
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { CAR_SPECS, WING_PROFILES } from './presets.js';
import { solveCarAero, computeSpeedSweep } from './aeroPhysics.js';

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 200);
}


export function exportSTLFromScene(carGroup, filename = 'GTR_R35_GT3_RacingKit.stl') {
  if (!carGroup) return;
  const exporter = new STLExporter();
  // Skala dari meter ke milimeter (x1000) dalam salinan sementara atau eksport terus
  const clone = carGroup.clone(true);
  clone.scale.set(1000, 1000, 1000);
  clone.updateMatrixWorld(true);
  const stlStr = exporter.parse(clone, { binary: false });
  downloadBlob(new Blob([stlStr], { type: 'model/stl' }), filename);
}

export function exportSpeedSweepCSV(params) {
  const rows = computeSpeedSweep(params);
  const header = 'Kelajuan_kmh,Downforce_N,Downforce_kgf,Drag_N,Nisbah_LD,AeroBalance_Hadapan_pct,RideHeight_Front_dyn_mm,RideHeight_Rear_dyn_mm';
  const lines = rows.map((r) => [
    r.speedKmh,
    r.downforceN.toFixed(1),
    r.downforceKgf.toFixed(1),
    r.dragN.toFixed(1),
    r.ldRatio.toFixed(3),
    r.aeroBalanceFrontPct.toFixed(1),
    r.hf_dyn_mm.toFixed(1),
    r.hr_dyn_mm.toFixed(1)
  ].join(','));
  downloadBlob(new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }), 'GTR_R35_GT3_SpeedSweep.csv');
}

export function exportParamsTXT(res) {
  const p = res.params;
  const lines = [
    '=== STUDIO CAD AERODINAMIK KERETA GT3 (GAYA NISSAN GT-R R35) ===',
    `Tarikh: ${new Date().toLocaleString('ms-MY')}`,
    '',
    '[PARAMETER RACING KIT]',
    `Front Splitter Length : ${p.splitterLength} mm`,
    `Front Ride Height     : ${p.frontRideHeight} mm (Dinamik: ${res.hf_dyn_mm.toFixed(1)} mm)`,
    `Canards / Dive Planes : ${p.canards === 0 ? 'Tiada' : p.canards === 1 ? 'Tunggal' : 'Berganda'}`,
    `Rear Diffuser Angle   : ${p.diffuserAngle.toFixed(1)} deg`,
    `Rear Diffuser Length  : ${p.diffuserLength} mm`,
    `Rear Diffuser Strakes : ${p.diffuserStrakes}`,
    `Rear Ride Height      : ${p.rearRideHeight} mm (Dinamik: ${res.hr_dyn_mm.toFixed(1)} mm)`,
    `Rear Wing Aktif       : ${p.wingEnabled ? 'Ya' : 'Tidak'}`,
    `Profil Sayap Belakang : ${WING_PROFILES[p.wingProfile].name}`,
    `Wing Span / Chord     : ${p.wingSpan} mm / ${p.wingChord} mm`,
    `Wing AoA / Efektif    : ${p.wingAoA.toFixed(1)} deg / ${res.components.wing.effAoA.toFixed(1)} deg`,
    `Wing Height / Endplate: ${p.wingHeight} mm / ${p.endplateSize}`,
    `DRS / Airbrake        : ${p.drsActive ? 'DRS AKTIF' : 'Tutup'} / ${p.airbrakeActive ? 'AIRBRAKE AKTIF' : 'Tutup'}`,
    '',
    '[KEPUTUSAN FIZIK TEROWONG ANGIN]',
    `Kelajuan Ujian        : ${p.speedKmh} km/j (${res.speedMs.toFixed(1)} m/s)`,
    `Total Downforce       : ${res.totalDownforce.toFixed(1)} N (${res.downforceKgf.toFixed(1)} kgf)`,
    `Total Drag            : ${res.totalDrag.toFixed(1)} N (Cd = ${res.totalCd.toFixed(3)})`,
    `Nisbah L/D            : ${res.ldRatio.toFixed(2)}`,
    `Aero Balance (Hadapan): ${res.aeroBalanceFrontPct.toFixed(1)}% (${res.balanceVerdict})`,
    `CoP vs CoG (% WB)     : ${res.copFromFrontPct.toFixed(1)}% vs ${res.cogFromFrontPct.toFixed(1)}%`,
    `Anggaran V_max        : ${res.vMaxKmh.toFixed(1)} km/j`,
    `Daya-G Selekoh (200)  : ${res.corneringG.toFixed(2)} G`
  ];
  downloadBlob(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }), 'GTR_R35_GT3_Parameters.txt');
}

/**
 * Menjana Laporan Pembelajaran Kendiri & Kejuruteraan 100% Luar Talian (.html) sedia cetak PDF A4
 */
export function exportLearningReportHTML(res) {
  const p = res.params;

  // Simulasi mini automatik "What-If Trade-Off"
  const whatIfCases = [
    {
      label: 'Tambah +5° Sudut Sayap Belakang',
      r: solveCarAero({ ...p, wingEnabled: true, wingAoA: Math.min(24, p.wingAoA + 5), drsActive: false, airbrakeActive: false }),
      lesson: 'Downforce belakang melonjak (CoP ke belakang → lebih stabil/understeer), tetapi drag meningkat dan V<sub>max</sub> menurun.'
    },
    {
      label: 'Tambah +6° Sudut Rear Diffuser',
      r: solveCarAero({ ...p, diffuserAngle: Math.min(24, p.diffuserAngle + 6) }),
      lesson: 'Jika melepasi ~14.5°, aliran terpisah (stall) lalu sedutan Venturi merosot secara mendadak!'
    },
    {
      label: 'Rendahkan Ride Height Hadapan (-15 mm)',
      r: solveCarAero({ ...p, frontRideHeight: Math.max(50, p.frontRideHeight - 15) }),
      lesson: 'Kesan Ground Effect menguatkan sedutan splitter (CoP ke hadapan), tetapi berisiko choking di bawah 38 mm.'
    },
    {
      label: 'Aktifkan DRS (-12° Flap Sayap)',
      r: solveCarAero({ ...p, wingEnabled: true, drsActive: true, airbrakeActive: false }),
      lesson: 'Memotong seretan untuk meningkatkan kelajuan lurus, namun menurunkan downforce belakang dengan ketara.'
    }
  ];

  // Graf SVG Profil Tekanan Cp(x) untuk laporan cetak
  const cpW = 540, cpH = 170, pL = 44, pR = 16, pT = 20, pB = 28;
  const plW = cpW - pL - pR, plH = cpH - pT - pB;
  const xM = (u) => pL + u * plW;
  const yM = (cp) => pT + ((0.4 - Math.max(-2.0, Math.min(0.4, cp))) / 2.4) * plH;
  const cpPath = res.cpProfile.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xM(pt.u).toFixed(1)},${yM(pt.cp).toFixed(1)}`).join(' ');
  const yZ = yM(0);

  const compRows = [
    { name: 'Front Splitter & Ground Effect', df: res.components.splitter.df, drag: res.components.splitter.drag, note: res.components.splitter.choked ? 'AMARAN: Tercekik (<38 mm)' : 'Aliran bawah lancar' },
    { name: 'Canards / Dive Planes (Hadapan)', df: res.components.canards.df, drag: res.components.canards.drag, note: p.canards === 0 ? 'Tidak dipasang' : `${p.canards} tingkat aktif` },
    { name: 'Rear Diffuser & Lantai Rata', df: res.components.diffuser.df, drag: res.components.diffuser.drag, note: res.components.diffuser.stalled ? 'AMARAN: Stall (>14.5°)' : `AR = ${res.components.diffuser.areaRatio.toFixed(2)}, ${p.diffuserStrakes} strakes` },
    { name: 'Rear Wing (Lifting-Line Terbalik)', df: res.components.wing.df, drag: res.components.wing.drag, note: !p.wingEnabled ? 'Tidak dipasang' : res.components.wing.stalled ? 'AMARAN: Stall Sayap' : `CL=${res.components.wing.cl.toFixed(2)}, Upwash +${(res.components.wing.upwashBoost * 100).toFixed(0)}%` },
    { name: 'Badan Asas GT-R R35', df: res.components.body.df, drag: res.components.body.drag, note: 'Lift semula jadi ringan' }
  ];

  const maxAbsDF = Math.max(200, ...compRows.map((c) => Math.abs(c.df)));

  // Penanda aras Sanity Check GT3
  const balPct = Math.max(0, Math.min(100, res.aeroBalanceFrontPct));
  const ldPct = Math.max(0, Math.min(100, (res.ldRatio / 4.5) * 100));

  const html = `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Kejuruteraan & Pembelajaran — Studio CAD Aerodinamik GT-R R35 GT3</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #0F172A; background: #F8FAFC; margin: 0; padding: 24px; line-height: 1.55; }
    .page { max-width: 900px; margin: 0 auto; background: #FFFFFF; padding: 36px 42px; border-radius: 14px; border: 1px solid #E2E8F0; box-shadow: 0 4px 20px rgba(15,23,42,0.06); }
    h1 { font-size: 22px; margin: 0 0 4px; color: #0F172A; }
    h2 { font-size: 15px; margin: 26px 0 10px; padding-bottom: 6px; border-bottom: 2px solid #E2E8F0; color: #1E3A8A; text-transform: uppercase; letter-spacing: 0.04em; }
    h3 { font-size: 13.5px; margin: 14px 0 6px; color: #0F172A; }
    p, li { font-size: 13px; color: #334155; }
    .sub { font-size: 12.5px; color: #64748B; margin-bottom: 18px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0 20px; }
    .kpi { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 14px; }
    .kpi .lbl { font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; }
    .kpi .val { font-size: 19px; font-weight: 700; color: #0F172A; margin-top: 2px; }
    .kpi .unit { font-size: 11.5px; color: #475569; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600; }
    .badge-ok { background: #DCFCE7; color: #166534; }
    .badge-warn { background: #FEF3C7; color: #92400E; }
    .badge-danger { background: #FEE2E2; color: #991B1B; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin: 10px 0 16px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; text-align: left; }
    th { background: #F1F5F9; color: #1E293B; font-weight: 600; }
    .bar-bg { width: 90px; height: 8px; background: #E2E8F0; border-radius: 4px; overflow: hidden; display: inline-block; vertical-align: middle; margin-right: 6px; }
    .bar-fill { height: 100%; background: #2563EB; }
    .box { background: #F8FAFC; border-left: 4px solid #2563EB; padding: 12px 16px; border-radius: 6px; margin: 12px 0; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .good { border-left-color: #10B981; background: #F0FDF4; }
    .bad { border-left-color: #EF4444; background: #FEF2F2; }
    .gauge-track { height: 10px; background: #E2E8F0; border-radius: 999px; position: relative; margin: 6px 0 12px; }
    .gauge-zone { position: absolute; top: 0; bottom: 0; background: rgba(16,185,129,0.28); border-radius: 999px; }
    .gauge-pin { position: absolute; top: -3px; width: 6px; height: 16px; background: #0F172A; border-radius: 3px; transform: translateX(-50%); }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .page { box-shadow: none; border: none; padding: 16px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
<div class="page">
  <div style="display:flex; justify-content:space-between; align-items:flex-start;">
    <div>
      <h1>Laporan Kejuruteraan &amp; Pembelajaran: Aerodinamik Kereta GT3</h1>
      <div class="sub">Platform Rujukan: ${CAR_SPECS.name} · Kelajuan Ujian: ${p.speedKmh} km/j (${res.speedMs.toFixed(1)} m/s) · Dijana pada ${new Date().toLocaleString('ms-MY')}</div>
    </div>
    <div>
      <span class="badge ${res.status === 'ok' ? 'badge-ok' : res.status === 'warn' ? 'badge-warn' : 'badge-danger'}">${res.balanceVerdict}</span>
      <button class="no-print" onclick="window.print()" style="margin-left:8px;padding:6px 12px;background:#2563EB;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:12px;">Cetak / Simpan PDF</button>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="lbl">Total Downforce</div>
      <div class="val">${res.totalDownforce.toFixed(0)} N</div>
      <div class="unit">${res.downforceKgf.toFixed(0)} kgf (C<sub>DF</sub> = ${res.totalCdf.toFixed(2)})</div>
    </div>
    <div class="kpi">
      <div class="lbl">Total Drag</div>
      <div class="val">${res.totalDrag.toFixed(0)} N</div>
      <div class="unit">C<sub>D</sub> = ${res.totalCd.toFixed(3)} · L/D = ${res.ldRatio.toFixed(2)}</div>
    </div>
    <div class="kpi">
      <div class="lbl">Aero Balance</div>
      <div class="val">${res.aeroBalanceFrontPct.toFixed(1)}% F</div>
      <div class="unit">CoP ${res.copFromFrontPct.toFixed(1)}% vs CoG ${res.cogFromFrontPct.toFixed(1)}%</div>
    </div>
    <div class="kpi">
      <div class="lbl">Prestasi Litar</div>
      <div class="val">${res.vMaxKmh.toFixed(0)} km/j</div>
      <div class="unit">Selekoh (200): ${res.corneringG.toFixed(2)} G</div>
    </div>
  </div>

  <h2>1. Falsafah Reka Bentuk &amp; Fizik Utama</h2>
  <p>Berbeza dengan pesawat yang terbang di udara terbuka, aerodinamik kereta lumba GT3 dikuasai oleh <strong>kehadiran permukaan jalan (<em>Ground Effect</em>)</strong> dan interaksi rapat antara komponen. <em>Front splitter</em> memerangkap tekanan tinggi di atas bibirnya sambil memecutkan udara di bawah lantai rata; <em>rear diffuser</em> berfungsi sebagai saluran Venturi untuk memulihkan tekanan secara beransur-ansur; manakala <em>rear wing</em> (aerofoil terbalik) menjana daya tekan belakang sambil membantu menyedut aliran keluar dari <em>diffuser</em> (<em>upwash pumping</em>).</p>

  <div class="box">
    <strong>Gandingan Aero–Suspensi pada ${p.speedKmh} km/j:</strong> Daya tekan aerodinamik memampatkan suspensi hadapan sebanyak <strong>${res.squatFront_mm.toFixed(1)} mm</strong> (ketinggian dinamik h<sub>f</sub> = ${res.hf_dyn_mm.toFixed(1)} mm) dan belakang sebanyak <strong>${res.squatRear_mm.toFixed(1)} mm</strong> (h<sub>r</sub> = ${res.hr_dyn_mm.toFixed(1)} mm), menghasilkan sudut <em>rake</em> dinamik <strong>${res.rakeDeg.toFixed(2)}°</strong>.
  </div>

  <h2>2. Profil Tekanan Bawah Lantai C<sub>p</sub>(x) &amp; Pecahan Komponen</h2>
  <p>Graf di bawah menunjukkan taburan pekali tekanan C<sub>p</sub> dari muncung hadapan (0%) hingga hujung <em>rear diffuser</em> (100%). Nilai C<sub>p</sub> yang lebih negatif bermakna sedutan (<em>downforce</em>) lebih kuat.</p>

  <svg viewBox="0 0 ${cpW} ${cpH}" style="width:100%;max-width:680px;display:block;margin:10px auto;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
    <rect x="${pL}" y="${pT}" width="${plW * 0.22}" height="${plH}" fill="rgba(6,182,212,0.08)"/>
    <rect x="${pL + plW * 0.72}" y="${pT}" width="${plW * 0.28}" height="${plH}" fill="rgba(139,92,246,0.09)"/>
    <line x1="${pL}" y1="${yZ}" x2="${cpW - pR}" y2="${yZ}" stroke="#64748B" stroke-dasharray="4,3"/>
    <line x1="${pL}" y1="${yM(-1.0)}" x2="${cpW - pR}" y2="${yM(-1.0)}" stroke="#E2E8F0"/>
    <path d="${cpPath}" fill="none" stroke="${res.components.diffuser.stalled ? '#EF4444' : '#2563EB'}" stroke-width="2.5"/>
    <text x="${pL - 6}" y="${yZ + 4}" text-anchor="end" font-size="10" fill="#475569">0.0</text>
    <text x="${pL - 6}" y="${yM(-1.0) + 4}" text-anchor="end" font-size="10" fill="#475569">-1.0</text>
    <text x="${pL - 6}" y="${yM(-2.0) + 4}" text-anchor="end" font-size="10" fill="#475569">-2.0</text>
    <text x="${pL + plW * 0.11}" y="${cpH - 8}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#0891B2">Zon Front Splitter</text>
    <text x="${pL + plW * 0.47}" y="${cpH - 8}" text-anchor="middle" font-size="10.5" fill="#475569">Lantai Rata (Flat Floor)</text>
    <text x="${pL + plW * 0.86}" y="${cpH - 8}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#7C3AED">Tekak &amp; Saluran Diffuser</text>
  </svg>

  <table>
    <thead>
      <tr><th>Komponen Aerodinamik</th><th>Downforce (N)</th><th>Sumbangan Visual</th><th>Drag (N)</th><th>Status Fizikal</th></tr>
    </thead>
    <tbody>
      ${compRows.map((c) => `
      <tr>
        <td><strong>${c.name}</strong></td>
        <td>${c.df.toFixed(0)} N</td>
        <td><span class="bar-bg"><span class="bar-fill" style="width:${(Math.abs(c.df) / maxAbsDF * 100).toFixed(0)}%;background:${c.df < 0 ? '#EF4444' : '#2563EB'}"></span></span></td>
        <td>${c.drag.toFixed(0)} N</td>
        <td>${c.note}</td>
      </tr>`).join('')}
      <tr style="background:#F8FAFC;font-weight:700;">
        <td>JUMLAH KESELURUHAN</td>
        <td>${res.totalDownforce.toFixed(0)} N (${res.downforceKgf.toFixed(0)} kgf)</td>
        <td>L/D = ${res.ldRatio.toFixed(2)}</td>
        <td>${res.totalDrag.toFixed(0)} N</td>
        <td>${res.balanceVerdict}</td>
      </tr>
    </tbody>
  </table>

  <h2>3. Mekanisma Gerak Hati Jurutera (Sanity Check &amp; What-If)</h2>
  <p><strong>Penanda Aras Industri GT3:</strong> Kereta lumba GT3 yang sihat biasanya beroperasi pada <em>Aero Balance</em> <strong>42%–49% Hadapan</strong> (sedikit di belakang <em>CoG</em> untuk kestabilan selekoh laju) dan nisbah kecekapan <strong>L/D antara 2.2 hingga 3.8</strong>.</p>

  <div class="grid-2">
    <div>
      <div style="font-size:12px;font-weight:600;">Aero Balance Hadapan: ${res.aeroBalanceFrontPct.toFixed(1)}% (Zon Ideal Hijau: 41%–50%)</div>
      <div class="gauge-track">
        <div class="gauge-zone" style="left:41%;width:9%;"></div>
        <div class="gauge-pin" style="left:${balPct}%;"></div>
      </div>
    </div>
    <div>
      <div style="font-size:12px;font-weight:600;">Kecekapan Aerodinamik L/D: ${res.ldRatio.toFixed(2)} (Zon GT3: 2.2–3.8)</div>
      <div class="gauge-track">
        <div class="gauge-zone" style="left:49%;width:35%;"></div>
        <div class="gauge-pin" style="left:${ldPct}%;"></div>
      </div>
    </div>
  </div>

  <h3>Analisis Kepekaan "What-If Trade-Off" (Simulasi Automatik)</h3>
  <table>
    <thead>
      <tr><th>Senario Perubahan</th><th>Downforce</th><th>V<sub>max</sub></th><th>Selekoh G</th><th>Aero Balance</th><th>Pengajaran Fizik</th></tr>
    </thead>
    <tbody>
      ${whatIfCases.map((w) => `
      <tr>
        <td><strong>${w.label}</strong></td>
        <td>${w.r.totalDownforce.toFixed(0)} N</td>
        <td>${w.r.vMaxKmh.toFixed(0)} km/j</td>
        <td>${w.r.corneringG.toFixed(2)} G</td>
        <td>${w.r.aeroBalanceFrontPct.toFixed(1)}% F</td>
        <td>${w.lesson}</td>
      </tr>`).join('')}
    </tbody>
  </table>

  <div class="grid-2">
    <div class="box good">
      <strong>Amalan Betul (Reka Bentuk Sihat):</strong>
      <ul style="margin:6px 0 0;padding-left:18px;">
        <li>Sudut <em>rear diffuser</em> antara 9°–13.5° dengan 4–6 <em>strakes</em> untuk mengelak pemisahan aliran.</li>
        <li>Pastikan <em>CoP</em> berada sedikit di belakang <em>CoG</em> (~45–48% hadapan) supaya kereta stabil di selekoh laju.</li>
        <li>Gunakan <em>endplate</em> sayap yang mencukupi bagi mengehadkan pusaran hujung sayap.</li>
      </ul>
    </div>
    <div class="box bad">
      <strong>Kesilapan Lazim Pelajar (Elakkan):</strong>
      <ul style="margin:6px 0 0;padding-left:18px;">
        <li>Menetapkan sudut <em>diffuser</em> &gt; 16° — udara terpisah dari dinding atas dan sedutan terus runtuh.</li>
        <li>Memasang sayap belakang ekstrem tanpa <em>front splitter</em> — menyebabkan <em>understeer</em> berat.</li>
        <li>Menurunkan <em>ride height</em> terlalu rendah tanpa mengira mampatan suspensi pada 250+ km/j (<em>choking</em>).</li>
      </ul>
    </div>
  </div>

  <h2>4. Glosari, Limitasi Model &amp; Panduan Persediaan CFD 3D</h2>
  <p><strong>Glosari Ringkas:</strong> <strong>Downforce (F<sub>DF</sub>)</strong> = daya aerodinamik ke bawah yang menambah beban tayar tanpa menambah jisim; <strong>C<sub>p</sub></strong> = pekali tekanan tak berdimensi; <strong>Rake</strong> = perbezaan ketinggian belakang vs hadapan; <strong>CoP</strong> = titik tindakan paduan daya aerodinamik; <strong>DRS</strong> = sistem pengurangan seretan dengan meratakan sudut sayap.</p>
  <p><strong>Kejujuran Had Model:</strong> Enjin ini menggunakan model kuasi-3D berganding (<em>Lifting-Line</em>, 1D Venturi, dan korelasi <em>Ground Effect</em>). Berbanding simulasi CFD RANS 3D penuh (SolidWorks Flow / ANSYS Fluent), perbezaan sekitar <strong>10%–20%</strong> adalah normal disebabkan kesan pusaran tayar berputar (<em>wheel wake</em>), aliran ruang enjin, dan interaksi 3D penuh. Perbezaan ini ialah bahan analisis kritikal dalam laporan makmal pelajar.</p>

  <h3>Senarai Semak Persediaan CFD Automotif (Untuk Fail .STEP yang Dieksport)</h3>
  <ul>
    <li><strong>Moving Ground Boundary:</strong> Tetapkan permukaan lantai terowong angin sebagai dinding bergerak pada kelajuan sama dengan halaju aliran masuk (V<sub>inlet</sub> = ${res.speedMs.toFixed(1)} m/s) supaya lapisan sempadan palsu tidak terbentuk di bawah kereta.</li>
    <li><strong>Rotating Wheels (MRF / Moving Wall):</strong> Tetapkan halaju sudut tayar ω = V / R<sub>tayar</sub> (R = 0.34 m) untuk mensimulasikan <em>wheel wake</em> sebenar.</li>
    <li><strong>Model Gelora (Turbulence):</strong> Gunakan <em>k-ω SST</em> (sangat baik untuk meramal pemisahan aliran di dalam <em>rear diffuser</em> dan permukaan bawah <em>rear wing</em>).</li>
  </ul>

  <h3>Soalan Refleksi Makmal Pelajar</h3>
  <ol>
    <li>Mengapakah <em>rear diffuser</em> menghasilkan nisbah L/D yang jauh lebih tinggi berbanding <em>rear wing</em>, dan apakah punca fizikal yang menghadkan sudut maksimumnya sekitar 13°–15°?</li>
    <li>Jika anda mengaktifkan <strong>DRS</strong> di laluan lurus (270 km/j) tetapi terlupa menutupnya sebelum masuk selekoh laju, ke manakah arah pergerakan <em>CoP</em> dan apakah kesannya terhadap kestabilan kereta?</li>
    <li>Bandingkan nilai C<sub>D</sub> dan <em>Downforce</em> daripada Studio CAD ini dengan hasil simulasi CFD 3D anda—komponen manakah yang menunjukkan perbezaan terbesar dan mengapa?</li>
  </ol>
</div>
</body>
</html>`;

  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'Laporan_Aerodinamik_GTR_R35_GT3.html');
}
