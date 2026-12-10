// Penjana Laporan Pembelajaran Kendiri Lengkap (.html), Data (.csv), Parameter (.txt), & Eksport .STL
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

export function exportSTLFromScene(carGroup, filename = 'GTR_R34_GT3_RacingKit.stl') {
  if (!carGroup) return;
  const exporter = new STLExporter();
  const clone = carGroup.clone(true);
  clone.scale.set(1000, 1000, 1000);
  clone.updateMatrixWorld(true);
  const stlStr = exporter.parse(clone, { binary: false });
  downloadBlob(new Blob([stlStr], { type: 'model/stl' }), filename);
}

export function exportSpeedSweepCSV(params) {
  const rows = computeSpeedSweep(params);
  const header = 'Kelajuan_kmh,Downforce_N,Downforce_kgf,Drag_N,Nisbah_LD,AeroBalance_Hadapan_pct,Kus_deg_per_g,RideHeight_Front_dyn_mm,RideHeight_Rear_dyn_mm';
  const lines = rows.map((r) => [
    r.speedKmh,
    r.downforceN.toFixed(1),
    r.downforceKgf.toFixed(1),
    r.dragN.toFixed(1),
    r.ldRatio.toFixed(3),
    (r.aeroBalanceFrontPct !== null ? Number(r.aeroBalanceFrontPct).toFixed(1) : 'N/A'),
    r.kusDegPerG.toFixed(3),
    r.hf_dyn_mm.toFixed(1),
    r.hr_dyn_mm.toFixed(1)
  ].join(','));
  downloadBlob(new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }), 'GTR_R34_GT3_SpeedSweep.csv');
}

export function exportParamsTXT(res) {
  const p = res.params;
  const lines = [
    '=== STUDIO CAD AERODINAMIK KERETA GT3 (NISSAN SKYLINE GT-R R34) ===',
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
    `Aero Balance (Hadapan): ${res.aeroBalanceLabel} (${res.balanceVerdict})`,
    `CoP vs CoG (% WB)     : ${res.aeroBalanceValid ? res.copFromFrontPct.toFixed(1) + '%' : 'N/A'} vs 47.0% WB (53% Berat Hadapan)`,
    `Spring Hadapan (k_f)  : ${p.springFrontCorner} N/mm/sudut (${res.fnFrontHz.toFixed(2)} Hz)`,
    `Spring Belakang (k_r) : ${p.springRearCorner} N/mm/sudut (${res.fnRearHz.toFixed(2)} Hz)`,
    `ARB Depan / Belakang  : ${p.arbFront} / ${p.arbRear} kNm/rad (LLTD: ${res.lltdFrontPct.toFixed(1)}% F, Roll: ${res.rollDegPerG.toFixed(2)}°/g)`,
    `Imbangan Brek (Bias)  : ${p.brakeBiasFront.toFixed(1)}% Depan (Optimum: ${res.dynamics4W.optBrakeBiasPct.toFixed(1)}% F)`,
    `ATTESA E-TS AWD Split : ${p.awdFrontPct}:${100 - p.awdFrontPct} (Gas: ${p.throttlePct}%)`,
    `Gradien K_us(V)       : ${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)} deg/g (${res.vCrossKmh ? `V_cross: ${res.vCrossKmh.toFixed(0)} km/j` : 'Stabil — Tiada Crossover'})`,
    `Permukaan Litar       : ${p.trackSurface === 'wet' ? 'Basah (Wet μ×0.65)' : p.trackSurface === 'bumpy' ? 'Beralun (Bumpy)' : 'Licin (Smooth)'}`,
    `Sumber DF Lantai/Atas : ${res.underbodySharePct.toFixed(0)}% Lantai (L/D ${res.underbodyLD.toFixed(1)}) vs ${res.upperSharePct.toFixed(0)}% Atas (L/D ${res.upperLD.toFixed(1)})`,
    `Anjakan CoP (ΔCoP)    : ${res.deltaCopPct >= 0 ? '+' : ''}${res.deltaCopPct.toFixed(1)}% (${res.pitchStabilityLabel})`,
    `Kepekaan Tayar mu_eff : ${res.muEff200.toFixed(3)}`,
    `Anggaran V_max        : ${res.vMaxKmh.toFixed(1)} km/j`,
    `Selekoh 80 / 200 km/j : ${res.corneringG80.toFixed(2)} G / ${res.corneringG200.toFixed(2)} G (Roll 200: ${res.rollDeg200.toFixed(2)}°)`,
    `Tork Angguk Seretan   : ${res.dragPitchTransferN.toFixed(0)} N (nose-up)`,
    `Semakan Brek 1.4G@200 : h_f = ${res.hf_brake_check_mm.toFixed(1)} mm`
  ];
  downloadBlob(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }), 'GTR_R34_GT3_Parameters.txt');
}

function fmtDeltaPct(newVal, baseVal) {
  if (Math.abs(baseVal) < 1e-6) return '—';
  const pct = ((newVal - baseVal) / Math.abs(baseVal)) * 100;
  const sign = pct >= 0 ? '+' : '';
  const col = pct >= 0 ? '#047857' : '#b91c1c';
  return `<span style="color:${col};font-weight:700;">${sign}${pct.toFixed(1)}%</span>`;
}

/**
 * Menjana Laporan Kejuruteraan & Pembelajaran Kendiri Lengkap 100% Luar Talian (.html)
 * Mengikuti struktur pedagogi 8 Bahagian + Lampiran Accordion "Do & Don't"
 */
export function exportLearningReportHTML(res) {
  const p = res.params;
  const prof = WING_PROFILES[p.wingProfile];
  const cfgCode = `R34-GT3-${p.wingEnabled ? p.wingProfile.toUpperCase() : 'BASE'}-${p.speedKmh}KMH`;
  const sweepRows = computeSpeedSweep(p);

  // =========================================================================
  // SKEMATIK 2D SVG (PANDANGAN SISI R34 + RAKE + CoG/CoP + 3 KERATAN PROFIL)
  // =========================================================================
  const xAxF = 115, xAxR = 305;
  const xCoG_svg = xAxF + (res.cogFromFrontPct / 100) * (xAxR - xAxF);
  const xCoP_svg = xAxF + (res.copFromFrontPct / 100) * (xAxR - xAxF);
  const diffAng = Math.min(24, p.diffuserAngle);
  const wingAng = p.wingEnabled ? Math.min(28, Math.max(-5, res.components.wing.effAoA)) : 0;

  const schematicSVG = `<svg viewBox="0 0 820 192" width="100%" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="215" y="21" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">Pandangan Sisi R34 GT3 (Rake Dinamik ${res.rakeDeg.toFixed(2)}° | h_f=${res.hf_dyn_mm.toFixed(0)}mm, h_r=${res.hr_dyn_mm.toFixed(0)}mm)</text>
    <!-- Permukaan Jalan -->
    <line x1="25" y1="154" x2="415" y2="154" stroke="#64748b" stroke-width="2"/>
    <line x1="25" y1="158" x2="415" y2="158" stroke="#cbd5e1" stroke-dasharray="6,4"/>
    <!-- Siluet Badan R34 -->
    <polygon points="56,142 52,118 62,102 135,92 184,56 254,56 312,90 368,90 374,104 370,138 336,144 56,144" fill="#e2e8f0" stroke="#1e293b" stroke-width="1.8"/>
    <!-- Kaca Kabin -->
    <polygon points="142,90 186,60 250,60 302,88" fill="#1e293b" fill-opacity="0.82"/>
    <!-- Front Splitter (Sian) -->
    ${p.splitterLength > 0 ? `<rect x="34" y="142" width="32" height="5" fill="#06b6d4" stroke="#0f172a" stroke-width="1"/>` : ''}
    <!-- Rear Diffuser (Ungu) -->
    <polygon points="334,144 374,144 374,${(144 - diffAng * 0.9).toFixed(1)}" fill="${res.components.diffuser.stalled ? '#ef4444' : '#8b5cf6'}" fill-opacity="0.7" stroke="#0f172a" stroke-width="1"/>
    <!-- Rear Wing (Biru) -->
    ${p.wingEnabled ? `<line x1="354" y1="90" x2="354" y2="66" stroke="#475569" stroke-width="2.5"/><g transform="translate(358,64) rotate(${-wingAng})"><rect x="-14" y="-3" width="28" height="6" rx="2" fill="${res.components.wing.stalled ? '#ef4444' : '#2563eb'}" stroke="#0f172a" stroke-width="1"/></g>` : ''}
    <!-- Roda -->
    <circle cx="${xAxF}" cy="133" r="21" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>
    <circle cx="${xAxF}" cy="133" r="12" fill="#cbd5e1"/>
    <circle cx="${xAxR}" cy="133" r="21" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>
    <circle cx="${xAxR}" cy="133" r="12" fill="#cbd5e1"/>
    <!-- Penanda CoG & CoP -->
    <line x1="${xCoG_svg.toFixed(1)}" y1="42" x2="${xCoG_svg.toFixed(1)}" y2="154" stroke="#f59e0b" stroke-dasharray="3,2" stroke-width="1.3"/>
    <circle cx="${xCoG_svg.toFixed(1)}" cy="42" r="5" fill="#f59e0b" stroke="#fff" stroke-width="1.2"/>
    <text x="${(xCoG_svg - 8).toFixed(1)}" y="37" text-anchor="end" font-size="9.2" font-weight="700" fill="#b45309">CoG (47% WB)</text>
    <line x1="${xCoP_svg.toFixed(1)}" y1="42" x2="${xCoP_svg.toFixed(1)}" y2="154" stroke="#06b6d4" stroke-dasharray="3,2" stroke-width="1.3"/>
    <circle cx="${xCoP_svg.toFixed(1)}" cy="42" r="5" fill="${(!res.aeroBalanceValid || res.aeroBalanceFrontPct > 53.5) ? '#ef4444' : '#06b6d4'}" stroke="#fff" stroke-width="1.2"/>
    <text x="${(xCoP_svg + 8).toFixed(1)}" y="37" text-anchor="start" font-size="9.2" font-weight="700" fill="#0e7490">${res.aeroBalanceValid ? `CoP (${res.copFromFrontPct.toFixed(0)}% WB)` : 'CoP (N/A)'}</text>
    <text x="215" y="175" text-anchor="middle" font-size="9.5" fill="#475569">Wheelbase BNR34 = 2,665 mm | CoP di belakang CoG = Stabil</text>

    <!-- Pemisah ke 3 Keratan Komponen -->
    <line x1="435" y1="14" x2="435" y2="178" stroke="#cbd5e1" stroke-width="1.5"/>

    <!-- Keratan 1: Front Splitter -->
    <text x="500" y="28" text-anchor="middle" font-size="10.2" font-weight="700" fill="#0f172a">1. Front Splitter</text>
    <line x1="452" y1="128" x2="548" y2="128" stroke="#64748b" stroke-width="2"/>
    <rect x="462" y="${(124 - Math.min(40, res.hf_dyn_mm * 0.45)).toFixed(1)}" width="76" height="7" rx="2" fill="#06b6d4" stroke="#0f172a" stroke-width="1.2"/>
    <text x="500" y="152" text-anchor="middle" font-size="9.5" fill="#475569">L = ${p.splitterLength} mm | h_f = ${res.hf_dyn_mm.toFixed(0)} mm</text>
    <text x="500" y="167" text-anchor="middle" font-size="9.5" font-weight="700" fill="${res.components.splitter.choked ? '#dc2626' : '#0891b2'}">${res.components.splitter.choked ? 'CHOKED (<38mm)' : 'Ground Effect Aktif'}</text>

    <!-- Keratan 2: Rear Diffuser -->
    <text x="625" y="28" text-anchor="middle" font-size="10.2" font-weight="700" fill="#0f172a">2. Rear Diffuser</text>
    <line x1="572" y1="128" x2="678" y2="128" stroke="#64748b" stroke-width="2"/>
    <path d="M578,108 L612,108 L670,${(108 - diffAng * 2.2).toFixed(1)}" fill="none" stroke="${res.components.diffuser.stalled ? '#ef4444' : '#7c3aed'}" stroke-width="4" stroke-linecap="round"/>
    <text x="625" y="152" text-anchor="middle" font-size="9.5" fill="#475569">θ = ${p.diffuserAngle.toFixed(1)}° | ${p.diffuserStrakes} Strakes</text>
    <text x="625" y="167" text-anchor="middle" font-size="9.5" font-weight="700" fill="${res.components.diffuser.stalled ? '#dc2626' : '#7c3aed'}">${res.components.diffuser.stalled ? 'STALL (>14.5°)' : `AR = ${res.components.diffuser.areaRatio.toFixed(2)}`}</text>

    <!-- Keratan 3: Rear Wing -->
    <text x="752" y="28" text-anchor="middle" font-size="10.2" font-weight="700" fill="#0f172a">3. Rear Wing</text>
    <line x1="704" y1="95" x2="800" y2="95" stroke="#cbd5e1" stroke-dasharray="3,3"/>
    <g transform="translate(752,95) rotate(${-wingAng})">
      <path d="M-34,0 Q0,14 34,0 Q0,-6 -34,0 Z" fill="${res.components.wing.stalled ? '#ef4444' : '#2563eb'}" fill-opacity="0.75" stroke="#0f172a" stroke-width="1.4"/>
    </g>
    <text x="752" y="152" text-anchor="middle" font-size="9.5" fill="#475569">${p.wingEnabled ? `α = ${res.components.wing.effAoA.toFixed(1)}° | c = ${p.wingChord} mm` : 'Tidak Dipasang'}</text>
    <text x="752" y="167" text-anchor="middle" font-size="9.5" font-weight="700" fill="${res.components.wing.stalled ? '#dc2626' : '#1d4ed8'}">${!p.wingEnabled ? 'Baseline' : res.components.wing.stalled ? 'STALL SAYAP' : `CL = ${res.components.wing.cl.toFixed(2)}`}</text>
  </svg>`;

  // =========================================================================
  // GRAF 1: PROFIL TEKANAN BAWAH LANTAI Cp(x) DENGAN 3 ZON FIZIK
  // =========================================================================
  const g1W = 820, g1H = 238, g1L = 54, g1R = 26, g1T = 46, g1B = 34;
  const g1PW = g1W - g1L - g1R, g1PH = g1H - g1T - g1B;
  const xCp = (u) => g1L + u * g1PW;
  const yCp = (cp) => g1T + ((0.4 - Math.max(-2.2, Math.min(0.4, cp))) / 2.6) * g1PH;
  const cpPath = res.cpProfile.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xCp(pt.u).toFixed(1)},${yCp(pt.cp).toFixed(1)}`).join(' ');
  const yZero = yCp(0);
  const cpFill = `${cpPath} L${xCp(1).toFixed(1)},${yZero.toFixed(1)} L${xCp(0).toFixed(1)},${yZero.toFixed(1)} Z`;

  const graf1SVG = `<svg viewBox="0 0 ${g1W} ${g1H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="${g1L}" y="17" font-size="10.5" font-weight="700" fill="#0f172a">Graf 1: Taburan Pekali Tekanan Bawah Lantai C_p(x) — Muncung (0%) hingga Ekor Diffuser (100%)</text>
    <rect x="${g1L}" y="26" width="${(g1PW * 0.22).toFixed(1)}" height="16" rx="3" fill="#cffafe"/>
    <rect x="${(g1L + g1PW * 0.22).toFixed(1)}" y="26" width="${(g1PW * 0.50).toFixed(1)}" height="16" rx="3" fill="#e2e8f0"/>
    <rect x="${(g1L + g1PW * 0.72).toFixed(1)}" y="26" width="${(g1PW * 0.28).toFixed(1)}" height="16" rx="3" fill="#ede9fe"/>
    <text x="${(g1L + g1PW * 0.11).toFixed(1)}" y="37" text-anchor="middle" font-size="8.8" font-weight="700" fill="#0e7490">Zon Front Splitter</text>
    <text x="${(g1L + g1PW * 0.47).toFixed(1)}" y="37" text-anchor="middle" font-size="8.8" font-weight="700" fill="#475569">Lantai Rata (Ground Effect)</text>
    <text x="${(g1L + g1PW * 0.86).toFixed(1)}" y="37" text-anchor="middle" font-size="8.8" font-weight="700" fill="#6d28d9">Tekak &amp; Saluran Diffuser</text>

    <rect x="${g1L}" y="${g1T}" width="${(g1PW * 0.22).toFixed(1)}" height="${g1PH}" fill="#ecfeff"/>
    <rect x="${(g1L + g1PW * 0.72).toFixed(1)}" y="${g1T}" width="${(g1PW * 0.28).toFixed(1)}" height="${g1PH}" fill="#f5f3ff"/>

    ${[0, -0.5, -1.0, -1.5, -2.0].map((v) => `
      <line x1="${g1L}" y1="${yCp(v).toFixed(1)}" x2="${g1W - g1R}" y2="${yCp(v).toFixed(1)}" stroke="${v === 0 ? '#64748b' : '#e2e8f0'}" stroke-dasharray="${v === 0 ? '4,3' : ''}"/>
      <text x="${g1L - 7}" y="${(yCp(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#475569">${v.toFixed(1)}</text>
    `).join('')}
    ${[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((u) => `
      <line x1="${xCp(u).toFixed(1)}" y1="${g1T}" x2="${xCp(u).toFixed(1)}" y2="${g1T + g1PH}" stroke="#e2e8f0"/>
      <text x="${xCp(u).toFixed(1)}" y="${g1T + g1PH + 15}" text-anchor="middle" font-size="9.5" fill="#475569">${Math.round(u * 100)}%</text>
    `).join('')}

    <path d="${cpFill}" fill="${res.components.diffuser.stalled ? '#ef4444' : '#2563eb'}" fill-opacity="0.14"/>
    <path d="${cpPath}" fill="none" stroke="${res.components.diffuser.stalled ? '#dc2626' : '#1d4ed8'}" stroke-width="2.5"/>
    <text x="${g1L + g1PW / 2}" y="${g1H - 4}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#334155">Kedudukan Sepanjang Panjang Kereta (x/L)</text>
    <text x="14" y="${g1T + g1PH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${g1T + g1PH / 2})">Pekali Tekanan (Cp)</text>
  </svg>`;

  // =========================================================================
  // GRAF 2: TABURAN BEBAN 16-STESEN REAR WING (CABIN WAKE + ENDPLATE TIP LOSS)
  // =========================================================================
  const ws = res.wingStations || [];
  const maxDFdy = Math.max(100, ...ws.map((s) => s.dF_dy)) * 1.18;
  const g2W = 820, g2H = 225, g2L = 56, g2R = 54, g2T = 44, g2B = 34;
  const g2PW = g2W - g2L - g2R, g2PH = g2H - g2T - g2B;
  const xWs = (yNorm) => g2L + ((yNorm + 1) / 2) * g2PW;
  const yWsF = (val) => g2T + g2PH - (Math.max(0, val) / maxDFdy) * g2PH;
  const yWsQ = (qr) => g2T + g2PH - Math.max(0, Math.min(1, qr)) * g2PH;

  const wingLoadPath = ws.map((s, i) => `${i === 0 ? 'M' : 'L'}${xWs(s.yNorm).toFixed(1)},${yWsF(s.dF_dy).toFixed(1)}`).join(' ');
  const wingWakePath = ws.map((s, i) => `${i === 0 ? 'M' : 'L'}${xWs(s.yNorm).toFixed(1)},${yWsQ(s.qRatio).toFixed(1)}`).join(' ');

  const graf2SVG = ws.length > 0 ? `<svg viewBox="0 0 ${g2W} ${g2H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="${g2L}" y="17" font-size="10.5" font-weight="700" fill="#0f172a">Graf 2: Taburan Beban Rear Wing 16-Stesen (dF/dy) — Kesan Cabin Wake (Tengah) &amp; Endplate (Hujung)</text>
    <text x="${g2W - g2R}" y="17" text-anchor="end" font-size="9.5" font-weight="700">
      <tspan fill="#1d4ed8">━ dF/dy (N/m)</tspan>
      <tspan fill="#059669" dx="10">┈ Tekanan Dinamik q/q∞</tspan>
    </text>
    <!-- Zon Cabin Wake di tengah -->
    <rect x="${xWs(-0.36).toFixed(1)}" y="${g2T}" width="${(xWs(0.36) - xWs(-0.36)).toFixed(1)}" height="${g2PH}" fill="#fef3c7" fill-opacity="0.55"/>
    <text x="${xWs(0).toFixed(1)}" y="36" text-anchor="middle" font-size="8.8" font-weight="700" fill="#92400e">Zon Cabin Wake (Tengah Bumbung)</text>

    ${[0, 0.25, 0.5, 0.75, 1.0].map((f) => `
      <line x1="${g2L}" y1="${(g2T + g2PH * (1 - f)).toFixed(1)}" x2="${g2W - g2R}" y2="${(g2T + g2PH * (1 - f)).toFixed(1)}" stroke="#e2e8f0"/>
      <text x="${g2L - 7}" y="${(g2T + g2PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#1d4ed8">${Math.round(maxDFdy * f)}</text>
      <text x="${g2W - g2R + 7}" y="${(g2T + g2PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="start" font-size="9.5" fill="#059669">${(f * 100).toFixed(0)}%</text>
    `).join('')}

    ${[-1, -0.5, 0, 0.5, 1].map((yn) => `
      <line x1="${xWs(yn).toFixed(1)}" y1="${g2T}" x2="${xWs(yn).toFixed(1)}" y2="${g2T + g2PH}" stroke="#e2e8f0"/>
      <text x="${xWs(yn).toFixed(1)}" y="${g2T + g2PH + 15}" text-anchor="middle" font-size="9.5" fill="#475569">${Math.round(yn * p.wingSpan / 2)} mm</text>
    `).join('')}

    <path d="${wingLoadPath}" fill="none" stroke="${res.components.wing.stalled ? '#dc2626' : '#1d4ed8'}" stroke-width="2.6"/>
    <path d="${wingWakePath}" fill="none" stroke="#059669" stroke-width="2" stroke-dasharray="4,3"/>
    <text x="${g2L + g2PW / 2}" y="${g2H - 4}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#334155">Kedudukan Rentang Sayap Belakang (y dari Pusat Kereta, mm)</text>
    <text x="14" y="${g2T + g2PH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${g2T + g2PH / 2})">dF/dy (N/m)</text>
    <text x="${g2W - 12}" y="${g2T + g2PH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#059669" transform="rotate(90 ${g2W - 12} ${g2T + g2PH / 2})">q_lokal / q∞</text>
  </svg>` : `<div class="warn-box">Rear Wing tidak dipasang (Mod Baseline) — Graf taburan beban sayap 16-stesen tidak aktif.</div>`;

  // =========================================================================
  // GRAF 3: LENGKUNG SPEED SWEEP (60-300 KM/J) — DOWNFORCE, DRAG & RIDE HEIGHT
  // =========================================================================
  const g3W = 820, g3H = 225, g3L = 56, g3R = 54, g3T = 32, g3B = 34;
  const g3PW = g3W - g3L - g3R, g3PH = g3H - g3T - g3B;
  const maxForce = Math.max(1500, ...sweepRows.map((r) => Math.max(r.downforceN, r.dragN))) * 1.12;
  const xSp = (spd) => g3L + ((spd - 60) / 240) * g3PW;
  const yF = (val) => g3T + g3PH - (Math.max(0, val) / maxForce) * g3PH;
  const yRh = (mm) => g3T + g3PH - (Math.max(0, Math.min(140, mm)) / 140) * g3PH;

  const dfSwPath = sweepRows.map((r, i) => `${i === 0 ? 'M' : 'L'}${xSp(r.speedKmh).toFixed(1)},${yF(r.downforceN).toFixed(1)}`).join(' ');
  const drSwPath = sweepRows.map((r, i) => `${i === 0 ? 'M' : 'L'}${xSp(r.speedKmh).toFixed(1)},${yF(r.dragN).toFixed(1)}`).join(' ');
  const rhSwPath = sweepRows.map((r, i) => `${i === 0 ? 'M' : 'L'}${xSp(r.speedKmh).toFixed(1)},${yRh(r.hf_dyn_mm).toFixed(1)}`).join(' ');
  const xCurSpd = xSp(Math.max(60, Math.min(300, p.speedKmh)));

  const graf3SVG = `<svg viewBox="0 0 ${g3W} ${g3H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="${g3L}" y="17" font-size="10.5" font-weight="700" fill="#0f172a">Graf 3: Lengkung Speed Sweep (60–300 km/j) — Hukum Kuadratik (F ∝ V²) &amp; Mampatan Ride Height</text>
    <text x="${g3W - g3R}" y="17" text-anchor="end" font-size="9.5" font-weight="700">
      <tspan fill="#1d4ed8">━ Downforce (N)</tspan>
      <tspan fill="#ea580c" dx="10">┅ Drag (N)</tspan>
      <tspan fill="#059669" dx="10">━ h_f Dinamik (mm)</tspan>
    </text>
    ${[0, 0.25, 0.5, 0.75, 1.0].map((f) => `
      <line x1="${g3L}" y1="${(g3T + g3PH * (1 - f)).toFixed(1)}" x2="${g3W - g3R}" y2="${(g3T + g3PH * (1 - f)).toFixed(1)}" stroke="#e2e8f0"/>
      <text x="${g3L - 7}" y="${(g3T + g3PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#1d4ed8">${Math.round(maxForce * f)}</text>
      <text x="${g3W - g3R + 7}" y="${(g3T + g3PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="start" font-size="9.5" fill="#059669">${Math.round(140 * f)}</text>
    `).join('')}
    ${[60, 120, 180, 240, 300].map((spd) => `
      <line x1="${xSp(spd).toFixed(1)}" y1="${g3T}" x2="${xSp(spd).toFixed(1)}" y2="${g3T + g3PH}" stroke="#e2e8f0"/>
      <text x="${xSp(spd).toFixed(1)}" y="${g3T + g3PH + 15}" text-anchor="middle" font-size="9.5" fill="#475569">${spd} km/j</text>
    `).join('')}
    <!-- Garisan Ambang Choking 38mm -->
    <line x1="${g3L}" y1="${yRh(38).toFixed(1)}" x2="${g3W - g3R}" y2="${yRh(38).toFixed(1)}" stroke="#dc2626" stroke-dasharray="5,3" stroke-width="1.2"/>
    <text x="${g3L + 6}" y="${(yRh(38) - 4).toFixed(1)}" font-size="8.8" font-weight="700" fill="#dc2626">Had Choking Splitter (38 mm)</text>
    <!-- Garis Kelajuan Semasa -->
    <line x1="${xCurSpd.toFixed(1)}" y1="${g3T}" x2="${xCurSpd.toFixed(1)}" y2="${g3T + g3PH}" stroke="#0f172a" stroke-dasharray="4,3" stroke-width="1.4"/>
    <path d="${dfSwPath}" fill="none" stroke="#1d4ed8" stroke-width="2.5"/>
    <path d="${drSwPath}" fill="none" stroke="#ea580c" stroke-width="2" stroke-dasharray="5,3"/>
    <path d="${rhSwPath}" fill="none" stroke="#059669" stroke-width="2.2"/>
    <circle cx="${xCurSpd.toFixed(1)}" cy="${yF(res.totalDownforce).toFixed(1)}" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="1.5"/>
    <text x="${(xCurSpd - 6).toFixed(1)}" y="${g3T + 14}" text-anchor="end" font-size="9.2" font-weight="700" fill="#0f172a">Ujian (${p.speedKmh} km/j)</text>
    <text x="${g3L + g3PW / 2}" y="${g3H - 4}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#334155">Kelajuan Kereta (km/j) — Daya Aerodinamik Meningkat Secara Kuadratik (F ∝ V²)</text>
    <text x="14" y="${g3T + g3PH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${g3T + g3PH / 2})">Daya (N)</text>
    <text x="${g3W - 12}" y="${g3T + g3PH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#059669" transform="rotate(90 ${g3W - 12} ${g3T + g3PH / 2})">h_f Dinamik (mm)</text>
  </svg>`;


  // =========================================================================
  // GRAF 4: GRADIEN BAWAH-KEMUDI K_us(V) (60 - 300 KM/J) — 5 BIDANG IN TANDEM
  // =========================================================================
  const g4W = 820, g4H = 215, g4L = 56, g4R = 26, g4T = 32, g4B = 34;
  const g4PW = g4W - g4L - g4R, g4PH = g4H - g4T - g4B;
  const xK = (spd) => g4L + ((spd - 60) / 240) * g4PW;
  const g4Max = Math.max(0.85, Math.ceil((Math.max(res.kusCurrent, ...res.kusCurve.map((pt) => pt.kus)) + 0.15) * 5) / 5);
  const g4Min = -0.55;
  const yK = (k) => g4T + ((g4Max - Math.max(g4Min, Math.min(g4Max, k))) / (g4Max - g4Min)) * g4PH;
  const yK0 = yK(0);
  const kusPath = res.kusCurve.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xK(pt.speedKmh).toFixed(1)},${yK(pt.kus).toFixed(1)}`).join(' ');
  const kusStroke = res.kusCurrent < 0 ? '#dc2626' : '#059669';

  const graf4SVG = `<svg viewBox="0 0 ${g4W} ${g4H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="${g4L}" y="17" font-size="10.5" font-weight="700" fill="#0f172a">Graf 4: Gradien Bawah-Kemudi K_us(V) (60–300 km/j) — Kesan Gabungan LLTD (ARB), Aero Balance &amp; Tayar MF 5.2</text>
    <rect x="${g4L}" y="${g4T}" width="${g4PW}" height="${(yK0 - g4T).toFixed(1)}" fill="#ecfdf5" fill-opacity="0.55"/>
    <rect x="${g4L}" y="${yK0.toFixed(1)}" width="${g4PW}" height="${(g4T + g4PH - yK0).toFixed(1)}" fill="#fef2f2" fill-opacity="0.65"/>
    ${[0.6, 0.3, 0.0, -0.3].map((v) => `
      <line x1="${g4L}" y1="${yK(v).toFixed(1)}" x2="${g4W - g4R}" y2="${yK(v).toFixed(1)}" stroke="${v === 0 ? '#334155' : '#e2e8f0'}" stroke-dasharray="${v === 0 ? '5,3' : ''}" stroke-width="${v === 0 ? '1.4' : '1'}"/>
      <text x="${g4L - 7}" y="${(yK(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#475569">${v >= 0 ? '+' : ''}${v.toFixed(1)}</text>
    `).join('')}
    ${[60, 120, 180, 240, 300].map((spd) => `
      <line x1="${xK(spd).toFixed(1)}" y1="${g4T}" x2="${xK(spd).toFixed(1)}" y2="${g4T + g4PH}" stroke="#e2e8f0"/>
      <text x="${xK(spd).toFixed(1)}" y="${g4T + g4PH + 15}" text-anchor="middle" font-size="9.5" fill="#475569">${spd} km/j</text>
    `).join('')}
    <text x="${g4L + 8}" y="${g4T + 14}" font-size="9" font-weight="700" fill="#047857">Zon Understeer Stabil (+K_us)</text>
    <text x="${g4L + 8}" y="${g4T + g4PH - 6}" font-size="9" font-weight="700" fill="#b91c1c">Zon Oversteer Aerodinamik (−K_us)</text>
    <path d="${kusPath}" fill="none" stroke="${kusStroke}" stroke-width="2.6"/>
    ${res.vCrossKmh ? `<circle cx="${xK(res.vCrossKmh).toFixed(1)}" cy="${yK0.toFixed(1)}" r="4.5" fill="#dc2626"/><text x="${xK(res.vCrossKmh).toFixed(1)}" y="${(yK0 - 8).toFixed(1)}" text-anchor="middle" font-size="9.2" font-weight="700" fill="#dc2626">V_cross = ${res.vCrossKmh.toFixed(0)} km/j</text>` : ''}
    <circle cx="${xK(Math.max(60, Math.min(300, p.speedKmh))).toFixed(1)}" cy="${yK(res.kusCurrent).toFixed(1)}" r="4.8" fill="${kusStroke}" stroke="#fff" stroke-width="1.5"/>
    <text x="${g4L + g4PW / 2}" y="${g4H - 4}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#334155">Kelajuan Kereta (km/j) — K_us Semasa: ${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)} deg/g</text>
    <text x="14" y="${g4T + g4PH / 2}" text-anchor="middle" font-size="10" font-weight="700" fill="#334155" transform="rotate(-90 14 ${g4T + g4PH / 2})">K_us (deg/g)</text>
  </svg>`;

  // =========================================================================
  // JADUAL 16-STESEN REAR WING & PECAHAN KOMPONEN
  // =========================================================================
  const peakDFdy = ws.length > 0 ? Math.max(...ws.map((s) => s.dF_dy)) : 1;
  const wingStationRowsHTML = ws.map((s) => {
    const isPeak = Math.abs(s.dF_dy - peakDFdy) < 1.5 && !res.components.wing.stalled;
    const isStall = res.components.wing.stalled;
    const rowCls = isStall ? 'row-stall' : isPeak ? 'row-peak' : '';
    const barPct = Math.max(2, Math.round((s.dF_dy / peakDFdy) * 100));
    const tag = isStall ? '<span class="tag-warn">Stall</span>' : isPeak ? '<span class="tag-peak">Puncak</span>' : `<span class="tag-ok">${s.zone}</span>`;
    return `<tr class="${rowCls}">
      <td>${s.idx}</td>
      <td><strong>${s.yMm >= 0 ? '+' : ''}${s.yMm.toFixed(0)} mm</strong></td>
      <td>${(s.qRatio * 100).toFixed(1)}%</td>
      <td>${s.tipFactor.toFixed(2)}</td>
      <td>${s.cl.toFixed(2)} / ${s.cd.toFixed(3)}</td>
      <td>${s.dF.toFixed(1)} N</td>
      <td style="min-width:110px;"><div class="micro-wrap"><div class="micro-bar" style="width:${barPct}%"></div><span>${s.dF_dy.toFixed(0)}</span></div></td>
      <td>${tag}</td>
    </tr>`;
  }).join('');

  // =========================================================================
  // SIMULASI AUTOMATIK "WHAT-IF TRADE-OFF"
  // =========================================================================
  const whatIfCases = p.wingEnabled ? [
    { label: 'Keraskan Spring +30% (k_f & k_r)', r: solveCarAero({ ...p, springFrontCorner: Math.min(240, Math.round(p.springFrontCorner * 1.3)), springRearCorner: Math.min(240, Math.round(p.springRearCorner * 1.3)) }) },
    { label: 'Tambah +5° Sudut Rear Wing', r: solveCarAero({ ...p, wingAoA: Math.min(24, p.wingAoA + 5), drsActive: false, airbrakeActive: false }) },
    { label: 'Tambah +5° Sudut Rear Diffuser', r: solveCarAero({ ...p, diffuserAngle: Math.min(24, p.diffuserAngle + 5) }) },
    { label: 'Aktifkan DRS (-12° Flap Sayap)', r: solveCarAero({ ...p, drsActive: true, airbrakeActive: false }) }
  ] : [
    { label: 'Keraskan Spring +30% (k_f & k_r)', r: solveCarAero({ ...p, springFrontCorner: Math.min(240, Math.round(p.springFrontCorner * 1.3)), springRearCorner: Math.min(240, Math.round(p.springRearCorner * 1.3)) }) },
    { label: 'Tambah Front Splitter (+115 mm)', r: solveCarAero({ ...p, splitterLength: Math.min(180, p.splitterLength + 115) }) },
    { label: 'Tambah Rear Diffuser (+8° & 4 Strakes)', r: solveCarAero({ ...p, diffuserAngle: Math.min(24, p.diffuserAngle + 8), diffuserStrakes: 4 }) },
    { label: 'Pasang Rear Wing GT3 (NACA 4412, 9°)', r: solveCarAero({ ...p, wingEnabled: true, wingProfile: 'naca4412', wingAoA: 9.0, drsActive: false, airbrakeActive: false }) }
  ];

  // =========================================================================
  // AUDIT NIAT REKA BENTUK VS REALITI FIZIK (4 KAD AUTOMATIK)
  // =========================================================================
  const auditCards = [];
  if (res.balanceMode === 'net_lift') {
    auditCards.push({ ok: false, title: `Daya Angkat Bersih / Net Lift (${res.totalDownforce.toFixed(0)} N)`, body: 'Tanpa racing kit aktif, badan kereta menjana lift bersih (L/D negatif) yang mengurangkan cengkaman tayar pada kelajuan tinggi. Gunakan sebagai rujukan "Sebelum vs Selepas".' });
  } else if (!res.aeroBalanceValid) {
    auditCards.push({ ok: false, title: `Imbangan Gandar Bercanggah (${res.aeroBalanceLabel})`, body: `Satu gandar mengalami lift manakala satu lagi menekan (Depan ${res.F_df_front.toFixed(0)} N, Belakang ${res.F_df_rear.toFixed(0)} N). Ini sangat berbahaya pada kelajuan tinggi.` });
  } else if (res.aeroBalanceFrontPct >= 40 && res.aeroBalanceFrontPct <= 50.5 && res.totalDownforce > 200) {
    auditCards.push({ ok: true, title: `Imbangan Aero Seimbang (${res.aeroBalanceLabel})`, body: 'Pusat Tekanan (CoP) berada sedikit di belakang CoG (47.0% WB dari hadapan = 53% agihan berat hadapan), memberi kestabilan selekoh laju tanpa ekor liar.' });
  } else {
    auditCards.push({ ok: false, title: `Amaran Imbangan Aero (${res.balanceVerdict})`, body: `Agihan ${res.aeroBalanceLabel} terkeluar daripada zon ideal GT3 (41%–50% F). Laras nisbah Front Splitter vs Rear Wing.` });
  }

  if (res.components.diffuser.stalled) {
    auditCards.push({ ok: false, title: `Diffuser Mengalami Stall (${p.diffuserAngle.toFixed(1)}°)`, body: 'Sudut pengembangan terlalu curam menyebabkan pemisahan lapisan sempadan. Turunkan ke 10°–13.5° atau tambah strakes.' });
  } else {
    auditCards.push({ ok: true, title: `Aliran Venturi Diffuser Cekap (${p.diffuserAngle.toFixed(1)}°)`, body: `Dengan ${p.diffuserStrakes} strakes penyekat pusaran tayar belakang, diffuser menyumbang ${res.components.diffuser.df.toFixed(0)} N pada seretan sangat rendah.` });
  }

  if (res.porpoisingRisk || res.components.splitter.choked) {
    auditCards.push({ ok: false, title: `Risiko Choking / Porpoising (h_f = ${res.hf_dyn_mm.toFixed(1)} mm)`, body: 'Mampatan suspensi pada kelajuan tinggi merendahkan splitter di bawah 38 mm. Naikkan front ride height statik atau kekakuan spring.' });
  } else if (res.brakingZoneChokeRisk) {
    auditCards.push({ ok: false, title: `Amaran Choking Zon Brek (h_f,brek = ${res.hf_brake_check_mm.toFixed(1)} mm)`, body: `Walaupun garis lurus (${res.hf_dyn_mm.toFixed(1)} mm) selamat, brek keras 1.4G @ 200 km/j memampatkan hidung ke ${res.hf_brake_check_mm.toFixed(1)} mm (<38 mm).` });
  } else {
    auditCards.push({ ok: true, title: `Platform Splitter & Zon Brek Selamat (h_f = ${res.hf_dyn_mm.toFixed(1)} mm)`, body: `Ketinggian dinamik dan zon brek 1.4G (${res.hf_brake_check_mm.toFixed(1)} mm) kedua-duanya kekal di atas ambang choking 38 mm.` });
  }

  if (p.wingEnabled && res.components.wing.stalled) {
    auditCards.push({ ok: false, title: `Rear Wing Stall (α = ${res.components.wing.effAoA.toFixed(1)}°)`, body: `Melepasi had kritikal ${prof.name}. Seretan melonjak tanpa tambahan downforce yang berbaloi.` });
  } else {
    auditCards.push({ ok: true, title: `Integrasi Rear Wing & Upwash (+${(res.components.wing.upwashBoost * 100).toFixed(0)}%)`, body: p.wingEnabled ? `Pylon ${p.wingHeight} mm dan endplate saiz ${p.endplateSize} mengurangkan cabin wake serta membantu menyedut aliran keluar diffuser.` : 'Sayap belakang dimatikan untuk ujian perbandingan baseline.' });
  }

  // Kedudukan pin Sanity Check Gauges (0..100%)
  const pinBal = res.aeroBalanceValid ? Math.max(2, Math.min(98, res.aeroBalanceFrontPct)) : 50;
  const pinLD = Math.max(2, Math.min(98, (res.ldRatio / 4.5) * 100));
  const pinDiff = Math.max(2, Math.min(98, (p.diffuserAngle / 22) * 100));
  const pinRh = Math.max(2, Math.min(98, ((res.hf_dyn_mm - 20) / 100) * 100));

  const statusBadge = res.status === 'ok'
    ? '<span style="color:#059669">✓ SEIMBANG</span>'
    : res.status === 'warn'
    ? '<span style="color:#d97706">⚠ PERHATIAN</span>'
    : '<span style="color:#dc2626">✕ KRITIKAL</span>';

  const html = `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Lengkap Aerodinamik Kereta GT3 — ${cfgCode}</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #1e293b; max-width: 960px; margin: 20px auto; padding: 0 22px 48px; line-height: 1.55; background: #fff; font-size: 12.8px; }
    .hero { background: linear-gradient(135deg, #0f172a, #1d4ed8); color: #fff; border-radius: 12px; padding: 20px 24px; margin-bottom: 16px; }
    .hero h1 { font-size: 20px; margin: 0 0 4px; color: #fff; }
    .hero .meta { font-size: 12px; color: #dbeafe; margin: 0; }
    .print-btn { float: right; background: #fff; color: #1d4ed8; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 800; cursor: pointer; font-size: 12px; }
    .print-btn:hover { background: #eff6ff; }
    .kpi-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 16px; }
    .kpi-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; text-align: center; }
    .kpi-card .k-lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-card .k-val { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    h2 { font-size: 13.5px; margin-top: 22px; padding-bottom: 4px; border-bottom: 2px solid #2563eb; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.4px; }
    h3 { font-size: 12.8px; margin: 12px 0 5px; color: #0f172a; }
    p { margin: 5px 0 9px; }
    ul, ol { margin: 5px 0 10px; padding-left: 20px; }
    li { margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .row-peak td { background: #eff6ff !important; font-weight: 600; }
    .row-stall td { background: #fef2f2 !important; }
    .row-sum td { background: #f1f5f9 !important; font-weight: 800; border-top: 2px solid #64748b; }
    .micro-wrap { position: relative; background: #f1f5f9; border-radius: 3px; padding: 1px 5px; overflow: hidden; }
    .micro-bar { position: absolute; left: 0; top: 0; bottom: 0; background: #bfdbfe; z-index: 0; }
    .micro-wrap span { position: relative; z-index: 1; font-weight: 700; color: #0f172a; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 13px; }
    .card h4 { margin: 0 0 4px; font-size: 12.2px; color: #1d4ed8; }
    .gauge-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .gauge-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 12px; }
    .gauge-head { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 5px; }
    .gauge-bar { position: relative; height: 10px; border-radius: 99px; }
    .gauge-pin { position: absolute; top: -3px; width: 4px; height: 16px; background: #0f172a; border: 1.5px solid #fff; border-radius: 2px; transform: translateX(-50%); }
    .gauge-hint { font-size: 10px; color: #64748b; margin-top: 4px; }
    .bridge { font-style: italic; color: #475569; border-left: 3px solid #94a3b8; padding-left: 10px; margin: 8px 0 12px; font-size: 12.1px; }
    .intent-box { background: linear-gradient(135deg, #eff6ff, #f8fafc); border: 1.5px solid #93c5fd; border-left: 5px solid #1d4ed8; border-radius: 8px; padding: 11px 14px; margin: 10px 0 12px; font-size: 12px; }
    .intent-box h3 { margin: 0 0 6px; color: #1e3a8a; font-size: 12.6px; }
    .read-box { background: #eff6ff; border-left: 4px solid #2563eb; padding: 8px 12px; border-radius: 6px; margin: 4px 0 12px; font-size: 11.7px; color: #1e3a8a; }
    .card-bad { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 13px; }
    .card-bad h4 { margin: 0 0 4px; font-size: 12.1px; color: #b91c1c; }
    .card-good { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 10px 13px; }
    .card-good h4 { margin: 0 0 4px; font-size: 12.1px; color: #047857; }
    .do-dont-acc { margin-top: 18px; border: 1.5px solid #cbd5e1; border-radius: 10px; background: #f8fafc; padding: 10px 14px; }
    .do-dont-acc summary { cursor: pointer; font-weight: 800; font-size: 13px; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.3px; list-style: none; display: flex; justify-content: space-between; align-items: center; }
    .do-dont-acc summary::-webkit-details-marker { display: none; }
    .do-dont-acc summary::after { content: "▸ Klik untuk Buka / Tutup"; font-size: 11px; font-weight: 700; color: #64748b; text-transform: none; }
    .do-dont-acc[open] summary::after { content: "▾ Tutup Panduan"; }
    .calc-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 11px 15px; margin-top: 8px; font-size: 12.2px; }
    .study-box { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 11px 15px; margin-top: 8px; font-size: 12.2px; }
    .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 700; color: #0f172a; background: #e2e8f0; padding: 1px 4px; border-radius: 3px; }
    .ok-box { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .err-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .tag-ok { background: #dcfce7; color: #166534; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.5px; }
    .tag-peak { background: #dbeafe; color: #1d4ed8; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.5px; }
    .tag-warn { background: #fee2e2; color: #991b1b; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.5px; }
    .svg-wrap { margin: 10px 0; break-inside: avoid; }
    .page-break { page-break-before: always; }
    @media print {
      .print-btn { display: none; }
      body { margin: 0; padding: 0; font-size: 10.5pt; }
      .hero { background: #0f172a !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .gauge-bar, .micro-bar, .row-peak td, .row-stall td, .read-box, .intent-box, .card-bad, .card-good { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .card, .calc-box, .study-box, .svg-wrap { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="hero">
    <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
    <h1>Laporan Kejuruteraan, Dinamik 5 Bidang &amp; Verifikasi Fizik — BNR34 GT3</h1>
    <p class="meta">Dijana pada: ${new Date().toLocaleString('ms-MY')} &nbsp;|&nbsp; Platform: <strong>${CAR_SPECS.name}</strong> &nbsp;|&nbsp; Kod: <strong>${cfgCode}</strong> &nbsp;|&nbsp; V<sub>∞</sub> = ${p.speedKmh} km/j (${res.speedMs.toFixed(1)} m/s)</p>
  </div>

  <!-- 6 KAD RINGKASAN EKSEKUTIF -->
  <div class="kpi-grid">
    <div class="kpi-card"><div class="k-lbl">Downforce</div><div class="k-val">${res.downforceKgf.toFixed(0)} kgf</div></div>
    <div class="kpi-card"><div class="k-lbl">Drag / C<sub>D</sub></div><div class="k-val">${res.totalCd.toFixed(3)}</div></div>
    <div class="kpi-card"><div class="k-lbl">Nisbah L/D</div><div class="k-val">${res.ldRatio.toFixed(2)}</div></div>
    <div class="kpi-card"><div class="k-lbl">Aero Balance</div><div class="k-val" style="font-size:${res.aeroBalanceValid ? '14px' : '11.5px'}">${res.aeroBalanceLabel}</div></div>
    <div class="kpi-card"><div class="k-lbl">Selekoh (200)</div><div class="k-val">${res.corneringG.toFixed(2)} G</div></div>
    <div class="kpi-card"><div class="k-lbl">Status</div><div class="k-val" style="font-size:11.5px;">${statusBadge}</div></div>
  </div>

  <!-- BAHAGIAN 1: NIAT REKA BENTUK & SKEMATIK 2D -->
  <h2>1. Niat Reka Bentuk (Design by Intent) &amp; Falsafah Aerodinamik GT3</h2>
  <div class="intent-box">
    <h3>Profil Niat Reka Bentuk Anda (Design Intent Summary)</h3>
    <ul>
      <li><strong>Misi Litar &amp; Konfigurasi:</strong> ${CAR_SPECS.name} (${CAR_SPECS.mass_kg} kg, 550 PS) pada kelajuan rujukan <strong>${p.speedKmh} km/j</strong> — menghasilkan <strong>${res.totalDownforce.toFixed(0)} N (${res.downforceKgf.toFixed(0)} kgf)</strong> daya tekan dengan kelajuan puncak anggaran <strong>${res.vMaxKmh.toFixed(0)} km/j</strong>.</li>
      <li><strong>Strategi Aero Hadapan:</strong> Unjuran <em>Front Splitter</em> <strong>${p.splitterLength} mm</strong> pada ketinggian dinamik <strong>${res.hf_dyn_mm.toFixed(1)} mm</strong> bersama <strong>${p.canards === 0 ? 'tiada canards' : p.canards === 1 ? 'canards tunggal' : 'canards berganda'}</strong> untuk menjana sedutan <em>ground effect</em> dan menepis pusaran tayar hadapan (<em>front wheel wake</em>).</li>
      <li><strong>Strategi Aero Belakang &amp; Interaksi:</strong> <em>Rear Diffuser</em> sudut <strong>${p.diffuserAngle.toFixed(1)}°</strong> (${p.diffuserStrakes} <em>strakes</em>) berganding dengan <em>Rear Wing</em> ${p.wingEnabled ? `<strong>${prof.name}</strong> (α<sub>eff</sub> = ${res.components.wing.effAoA.toFixed(1)}°, endplate ${p.endplateSize})` : '<strong>tidak dipasang</strong>'} yang menyumbang kesan <em>upwash pumping</em> <strong>+${(res.components.wing.upwashBoost * 100).toFixed(0)}%</strong> kepada diffuser.</li>
      <li><strong>Strategi Suspensi &amp; Kestabilan:</strong> Mampatan suspensi (${p.springFrontCorner}/${p.springRearCorner} N/mm · ${res.fnFrontHz.toFixed(2)}/${res.fnRearHz.toFixed(2)} Hz, ARB ${p.arbFront}/${p.arbRear} kNm/rad → LLTD <strong>${res.lltdFrontPct.toFixed(1)}% F</strong>) menghasilkan sudut <em>rake</em> dinamik <strong>${res.rakeDeg.toFixed(2)}°</strong> dan kedudukan <em>CoP</em> pada <strong>${res.aeroBalanceValid ? res.copFromFrontPct.toFixed(1) + '% WB' : res.aeroBalanceLabel}</strong> berbanding <em>CoG</em> tetap pada <strong>47.0% WB dari hadapan (53% agihan berat hadapan)</strong> (${res.balanceVerdict}).</li>
      <li><strong>Naratif Manuver Aktif (${res.dynamics4W.modeLabel}):</strong> ${res.narrativeText}</li>
    </ul>
  </div>
  <p>Kereta lumba GT3 ialah <strong>sayap kapal terbang terbalik yang bergerak sangat rapat dengan permukaan jalan</strong>. Empat prinsip fizikal berikut menjelaskan <em>mengapa</em> setiap tetapan racing kit wujud:</p>
  <div class="grid-2">
    <div class="card">
      <h4>1.1 Ground Effect &amp; Front Splitter</h4>
      <p>Udara yang dipaksa melalui celah sempit di bawah <em>splitter</em> memecut lalu tekanannya jatuh (Prinsip Bernoulli). Namun jika celah jatuh di bawah <strong>38 mm</strong>, aliran tercekik (<em>choking</em>) dan berisiko mencetuskan lantunan <em>porpoising</em>.</p>
    </div>
    <div class="card">
      <h4>1.2 Rear Diffuser (Saluran Venturi Cekap)</h4>
      <p><em>Diffuser</em> memulihkan tekanan udara bawah lantai secara beransur-ansur ke tekanan atmosfera. Ia memberi <em>downforce</em> besar pada seretan (<em>drag</em>) paling rendah, tetapi akan <em>stall</em> jika sudut melepasi <strong>~14.5°</strong>.</p>
    </div>
    <div class="card">
      <h4>1.3 Rear Wing, Cabin Wake &amp; Endplates</h4>
      <p>Sayap belakang terbalik menjana daya tekan belakang sambil menyedut aliran keluar dari <em>diffuser</em>. Bahagian tengah sayap berada di dalam <em>wake</em> bumbung kereta, manakala <em>endplate</em> menyekat kebocoran pusaran hujung sayap.</p>
    </div>
    <div class="card">
      <h4>1.4 Trade-Off Kelajuan Lurus vs Selekoh</h4>
      <p>Menambah <em>downforce</em> meningkatkan beban normal tayar (menaikkan Daya-G selekoh), tetapi tertakluk kepada <strong>kepekaan beban tayar</strong> (<em>tire load sensitivity</em>) dan penalti seretan yang menurunkan kelajuan maksimum (<em>V<sub>max</sub></em>).</p>
    </div>
  </div>
  <div class="svg-wrap">${schematicSVG}</div>

  <!-- BAHAGIAN 2: KAMUS AERODINAMIK -->
  <h2 class="page-break">2. Kamus Aerodinamik Automotif "Dari Sifar" (Definisi &amp; Simbol)</h2>
  <p class="bridge">Sebelum membedah graf dan jadual pengiraan, jadual di bawah merumuskan makna fizikal bagi setiap istilah kejuruteraan automotif yang digunakan dalam laporan ini.</p>
  <table>
    <tr><th style="width:24%">Istilah / Simbol</th><th style="width:76%">Definisi Kejuruteraan &amp; Kepentingannya dalam Reka Bentuk Kereta Lumba</th></tr>
    <tr><td><strong>Downforce (F<sub>DF</sub>) &amp; C<sub>DF</sub></strong></td><td>Daya aerodinamik yang menekan kereta ke permukaan jalan. Ia menambah cengkaman tayar di selekoh tanpa menambah jisim inersia kereta (<em>F<sub>DF</sub> = ½ ρ V² A C<sub>DF</sub></em>).</td></tr>
    <tr><td><strong>Pekali Tekanan (C<sub>p</sub>)</strong></td><td>Ukuran tak berdimensi tekanan setempat berbanding tekanan aliran bebas: <em>C<sub>p</sub> = (p − p<sub>∞</sub>) / q</em>. Nilai <strong>C<sub>p</sub> negatif</strong> bermakna zon sedutan (menjana downforce).</td></tr>
    <tr><td><strong>Nisbah Kecekapan (L/D)</strong></td><td>Nisbah jumlah <em>Downforce</em> kepada jumlah <em>Drag</em>. Kereta GT3 yang cekap mencapai <strong>L/D = 2.2 hingga 3.8</strong>.</td></tr>
    <tr><td><strong>CoG vs CoP &amp; Aero Balance</strong></td><td><strong>CoG</strong> ialah pusat jisim kereta: agihan berat R34 ialah <strong>53% pada gandar hadapan</strong>, bersamaan kedudukan longitudinal <strong>47.0% wheelbase dari gandar hadapan</strong>. <strong>CoP</strong> ialah titik paduan daya aerodinamik. Jika <em>CoP</em> berada di hadapan <em>CoG</em>, kereta cenderung <strong>Oversteer (ekor liar)</strong> di selekoh laju.</td></tr>
    <tr><td><strong>Sudut Rake (°)</strong></td><td>Beza ketinggian gandar belakang berbanding hadapan (<em>h<sub>r</sub> − h<sub>f</sub></em>). Rake positif menjadikan keseluruhan lantai bawah bertindak sebagai saluran diffuser gergasi.</td></tr>
    <tr><td><strong>Cabin Wake &amp; Wheel Wake</strong></td><td>Zon udara gelora berhalaju rendah di belakang bumbung (mengurangkan tekanan dinamik di tengah sayap belakang) dan di belakang tayar berputar (mengganggu sisi lantai dan diffuser).</td></tr>
    <tr><td><strong>Tire Load Sensitivity (μ<sub>eff</sub>)</strong></td><td>Sifat fizikal getah tayar di mana pekali geseran μ menurun sedikit apabila beban menegak <em>F<sub>z</sub></em> bertambah (pulangan menyusut bagi setiap kilogram downforce tambahan).</td></tr>
    <tr><td><strong>DRS &amp; Active Airbrake</strong></td><td><strong>DRS</strong> meratakan flap sayap belakang (-12°) untuk memotong drag di laluan lurus. <strong>Airbrake</strong> menaikkan sudut sayap semasa brek keras untuk menambah seretan brek dan kestabilan ekor.</td></tr>
  </table>

  <!-- BAHAGIAN 3: VISUALISASI 3 GRAF VEKTOR -->
  <h2 class="page-break">3. Membaca Peta Kesihatan Aero (Graf Vektor &amp; Panduan Bacaan)</h2>
  <p class="bridge">Dengan istilah asas yang jelas, mari kita lihat bagaimana reka bentuk anda bertindak balas melalui taburan tekanan bawah lantai (Graf 1), taburan beban 16-stesen sayap belakang (Graf 2), dan kelakuan kelajuan tinggi 60–300 km/j (Graf 3).</p>

  <div class="svg-wrap">${graf1SVG}</div>
  <div class="read-box"><strong>Cara Membaca Graf 1:</strong> Perhatikan dua lembah sedutan (<em>suction peaks</em>) yang paling dalam — pertama di bawah <strong>Front Splitter</strong> (0–20% panjang kereta) dan kedua di <strong>tekak Rear Diffuser</strong> (~75% panjang kereta). Jika sudut diffuser terlalu curam (&gt;14.5°), garis akan bertukar merah dan lembah sedutan diffuser akan runtuh secara mendadak akibat pemisahan aliran (<em>stall</em>).</div>

  <div class="svg-wrap">${graf2SVG}</div>
  <div class="read-box"><strong>Cara Membaca Graf 2:</strong> Berbeza daripada sayap pesawat di udara bersih, sayap belakang kereta menunjukkan lekukan ke bawah di bahagian tengah (<em>Zon Cabin Wake</em>, y ≈ 0 mm) kerana aliran udara dihalang oleh bumbung kereta. Di bahagian hujung kiri-kanan, saiz <em>Endplate</em> (${p.endplateSize}) menentukan setajam mana beban jatuh akibat pusaran hujung sayap.</div>

  <div class="svg-wrap">${graf3SVG}</div>
  <div class="read-box"><strong>Cara Membaca Graf 3 (Hukum Kuadratik F ∝ V²):</strong> Apabila kelajuan meningkat 2× ganda (contohnya 120 → 240 km/j), Downforce dan Drag melonjak <strong>4× ganda</strong>. Perhatikan garisan hijau (<em>h<sub>f</sub> Dinamik</em>) yang semakin menurun akibat mampatan spring suspensi — jika ia melintasi garisan putus-putus merah (38 mm), kereta berisiko mengalami <em>choking</em> dan <em>porpoising</em>!</div>

  <div class="svg-wrap">${graf4SVG}</div>
  <div class="read-box"><strong>Cara Membaca Graf 4 (Orkestra 5 Bidang — K<sub>us</sub> vs Halaju):</strong> Pada kelajuan rendah (60 km/j), <strong>LLTD (ARB)</strong> sebesar ${res.lltdFrontPct.toFixed(1)}% F (&gt;53% berat hadapan) mengekalkan <em>mechanical understeer</em> (+K<sub>us</sub>). Apabila kelajuan meningkat, <em>Aero Balance</em> mengambil alih: jika garisan kekal di atas sifar, kereta stabil hingga 300 km/j; jika ia melintasi garis sifar pada <em>V<sub>cross</sub></em>, kereta bertukar menjadi <em>aerodynamic oversteer</em>!</div>

  <!-- BAHAGIAN 4: JADUAL PENUH 16 STESEN REAR WING & PECAHAN KOMPONEN -->
  <h2 class="page-break">4. Jadual Penuh 16-Stesen Rear Wing &amp; Pecahan Komponen</h2>
  <p>Jadual di bawah menunjukkan integrasi 16 segmen sepanjang rentang <em>Rear Wing</em> (${p.wingSpan} mm) dengan mengambil kira penurunan tekanan dinamik <em>Cabin Wake</em> (q<sub>lokal</sub>/q<sub>∞</sub>) di tengah dan kehilangan hujung (<em>Tip Factor</em>) di tepi:</p>
  ${ws.length > 0 ? `<table>
    <tr><th>#</th><th>Kedudukan y</th><th>q<sub>lokal</sub> / q<sub>∞</sub></th><th>Faktor Tip</th><th>C<sub>L</sub> / C<sub>D</sub></th><th>ΔF (N)</th><th>Beban dF/dy (N/m)</th><th>Zon Aliran</th></tr>
    ${wingStationRowsHTML}
    <tr class="row-sum">
      <td colspan="5" style="text-align:right;">JUMLAH INTEGRASI 16 STESEN REAR WING (Span = ${p.wingSpan} mm):</td>
      <td colspan="3">F<sub>wing</sub> = ${res.components.wing.df.toFixed(1)} N &nbsp;|&nbsp; Drag<sub>wing</sub> = ${res.components.wing.drag.toFixed(1)} N</td>
    </tr>
  </table>` : '<p class="warn-box">Rear Wing tidak aktif dalam konfigurasi ini.</p>'}

  <h3>Ringkasan Sumbangan Keseluruhan Komponen pada ${p.speedKmh} km/j</h3>
  <table>
    <tr><th>Komponen Aerodinamik</th><th>Downforce (N)</th><th>Drag (N)</th><th>Kedudukan x/WB</th><th>Nota Fizikal</th></tr>
    <tr><td><strong>Front Splitter &amp; Ground Effect</strong></td><td>${res.components.splitter.df.toFixed(0)} N</td><td>${res.components.splitter.drag.toFixed(0)} N</td><td>-0.22 (Depan)</td><td>Kecekapan wheel wake: ${(res.components.splitter.wheelWakeEff * 100).toFixed(0)}%</td></tr>
    <tr><td><strong>Canards / Dive Planes</strong></td><td>${res.components.canards.df.toFixed(0)} N</td><td>${res.components.canards.drag.toFixed(0)} N</td><td>-0.18 (Depan)</td><td>${p.canards === 0 ? 'Tiada' : `${p.canards} tingkat (outwash tayar hadapan)`}</td></tr>
    <tr><td><strong>Rear Diffuser &amp; Lantai Rata</strong></td><td>${res.components.diffuser.df.toFixed(0)} N</td><td>${res.components.diffuser.drag.toFixed(0)} N</td><td>+0.78 (Belakang)</td><td>AR = ${res.components.diffuser.areaRatio.toFixed(2)}, ${p.diffuserStrakes} strakes</td></tr>
    <tr><td><strong>Rear Wing (16-Stesen)</strong></td><td>${res.components.wing.df.toFixed(0)} N</td><td>${res.components.wing.drag.toFixed(0)} N</td><td>+1.24 (Belakang)</td><td>${p.wingEnabled ? `Upwash boost diffuser +${(res.components.wing.upwashBoost * 100).toFixed(0)}%` : 'Tidak dipasang'}</td></tr>
    <tr><td><strong>Badan Asas GT-R R34</strong></td><td>${res.components.body.df.toFixed(0)} N</td><td>${res.components.body.drag.toFixed(0)} N</td><td>+0.50 (Tengah)</td><td>Form ${res.components.body.dragForm.toFixed(0)}N + Geseran ${res.components.body.dragFriction.toFixed(0)}N + Penyejukan ${res.components.body.dragCooling.toFixed(0)}N</td></tr>
    <tr class="row-sum"><td>JUMLAH KESELURUHAN</td><td>${res.totalDownforce.toFixed(0)} N (${res.downforceKgf.toFixed(0)} kgf)</td><td>${res.totalDrag.toFixed(0)} N (C<sub>D</sub>=${res.totalCd.toFixed(3)})</td><td>${res.aeroBalanceValid ? `CoP: ${res.copFromFrontPct.toFixed(1)}% WB` : res.aeroBalanceLabel}</td><td>L/D = ${res.ldRatio.toFixed(2)} | ${res.balanceVerdict}</td></tr>
  </table>

  <h3>Jadual Orkestra 5 Bidang &amp; Penggunaan Bulatan Geseran 4 Tayar (${res.dynamics4W.modeLabel})</h3>
  <table>
    <tr><th>Tayar (Pacejka MF 5.2)</th><th>Beban Dinamik F<sub>z</sub></th><th>Pekali &mu;<sub>y</sub> / &mu;<sub>x</sub></th><th>Daya Sisi F<sub>y</sub></th><th>Daya Brek/AWD F<sub>x</sub></th><th>Penggunaan Geseran (&eta;)</th><th>Status Tayar</th></tr>
    ${['FL', 'FR', 'RL', 'RR'].map((k) => {
      const w = res.dynamics4W.wheels[k];
      const pct = Math.min(100, Math.round(w.util * 100));
      return `<tr class="${w.saturated ? 'row-stall' : ''}">
        <td><strong>${w.id}</strong> (${k.startsWith('F') ? 'Depan' : 'Blkg'} ${k.endsWith('L') ? 'Kiri' : 'Kanan'})</td>
        <td>${w.Fz.toFixed(0)} N</td>
        <td>${w.muY.toFixed(2)} / ${w.muX.toFixed(2)}</td>
        <td>${w.Fy.toFixed(0)} N</td>
        <td>${w.Fx >= 0 ? '+' : ''}${w.Fx.toFixed(0)} N</td>
        <td style="min-width:110px;"><div class="micro-wrap"><div class="micro-bar" style="width:${pct}%;background:${w.saturated ? '#fecaca' : '#bfdbfe'}"></div><span>${Math.round(w.util * 100)}%</span></div></td>
        <td>${w.saturated ? `<span class="tag-warn">${w.statusTag}</span>` : w.absActive ? '<span class="tag-peak">ABS AKTIF</span>' : '<span class="tag-ok">Cengkam</span>'}</td>
      </tr>`;
    }).join('')}
  </table>

  <!-- BAHAGIAN 5: PENGIRAAN LANGKAH DEMI LANGKAH, SANITY CHECK & WHAT-IF -->
  <h2 class="page-break">5. Pengiraan Langkah demi Langkah, Penanda Aras &amp; Audit Fizik</h2>
  <div class="calc-box">
    <p><strong>a) Tekanan Dinamik &amp; Keadaan Aliran (ρ = 1.225 kg/m³, A<sub>ref</sub> = 2.05 m²):</strong><br/>
      V = ${p.speedKmh} / 3.6 = <span class="mono">${res.speedMs.toFixed(2)} m/s</span> &nbsp;|&nbsp;
      q = ½·ρ·V² = <span class="mono">${res.q.toFixed(1)} Pa</span> &nbsp;|&nbsp;
      Re<sub>wing</sub> = <span class="mono">${Math.round(res.components.wing.re).toLocaleString('en-US')}</span></p>
    <p><strong>b) Imbangan Momen &amp; Gandingan Aero–Suspensi (k<sub>f</sub> = ${p.springFrontCorner} N/mm [${res.fnFrontHz.toFixed(2)} Hz], k<sub>r</sub> = ${p.springRearCorner} N/mm [${res.fnRearHz.toFixed(2)} Hz]):</strong><br/>
      F<sub>DF,depan</sub> = <span class="mono">${res.F_df_front.toFixed(0)} N</span> (Mampatan ${res.squatFront_mm.toFixed(1)} mm → h<sub>f</sub> = ${res.hf_dyn_mm.toFixed(1)} mm) &nbsp;|&nbsp;
      F<sub>DF,belakang</sub> = <span class="mono">${res.F_df_rear.toFixed(0)} N</span> (Mampatan ${res.squatRear_mm.toFixed(1)} mm → h<sub>r</sub> = ${res.hr_dyn_mm.toFixed(1)} mm)<br/>
      Aero Balance = <span class="mono">${res.aeroBalanceLabel}</span> &nbsp;|&nbsp; Tork Angguk Seretan = <span class="mono">-${res.dragPitchTransferN.toFixed(0)} N (Depan) / +${res.dragPitchTransferN.toFixed(0)} N (Blkg)</span> &nbsp;|&nbsp;
      Anjakan ΔCoP = <span class="mono">${res.deltaCopPct >= 0 ? '+' : ''}${res.deltaCopPct.toFixed(1)}% (${res.pitchStabilityLabel})</span> &nbsp;|&nbsp;
      Sumber DF = <span class="mono">${res.underbodySharePct.toFixed(0)}% Lantai (L/D ${res.underbodyLD.toFixed(1)}) vs ${res.upperSharePct.toFixed(0)}% Atas (L/D ${res.upperLD.toFixed(1)})</span></p>
    <p><strong>c) Dilema Cengkaman Mekanikal vs Aero (${p.trackSurface === 'wet' ? 'Litar Basah (μ×0.65)' : p.trackSurface === 'bumpy' ? 'Litar Beralun' : 'Litar Licin'}) &amp; Prestasi Litar:</strong><br/>
      Selekoh Perlahan (80 km/j, η<sub>mek</sub>=${(res.mechComplianceEff * 100).toFixed(0)}%) = <span class="mono">${res.corneringG80.toFixed(2)} G</span> &nbsp;|&nbsp;
      Selekoh Laju (200 km/j, Olengan ${res.rollDeg200.toFixed(2)}°, Kedap Roll ${(res.rollSealEff200 * 100).toFixed(0)}%, μ<sub>eff</sub>=${res.muEff200.toFixed(3)}) = <span class="mono">${res.corneringG200.toFixed(2)} G</span> &nbsp;|&nbsp;
      V<sub>max</sub> = <span class="mono">${res.vMaxKmh.toFixed(1)} km/j</span> &nbsp;|&nbsp;
      Brek 200→80 = <span class="mono">${res.brakingDist200to80_m.toFixed(1)} m</span> &nbsp;|&nbsp; Semakan h<sub>f</sub> Zon Brek (1.4G@200) = <span class="mono">${res.hf_brake_check_mm.toFixed(1)} mm</span></p>
  </div>

  <h3>Penanda Aras Industri GT3 (Sanity Check Gauges)</h3>
  <div class="gauge-grid">
    <div class="gauge-item">
      <div class="gauge-head"><span>Aero Balance (% Hadapan)</span><strong>${res.aeroBalanceLabel}</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #f59e0b 0%, #f59e0b 38%, #10b981 42%, #10b981 50%, #ef4444 55%, #ef4444 100%);">
        <div class="gauge-pin" style="left:${pinBal.toFixed(1)}%;"></div>
      </div>
      <div class="gauge-hint">Zon ideal GT3: 41%–50% (&lt;39% Understeer, &gt;53% Oversteer)</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Nisbah Kecekapan (L/D)</span><strong>${res.ldRatio.toFixed(2)}</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #f59e0b 0%, #3b82f6 42%, #10b981 62%, #10b981 100%);">
        <div class="gauge-pin" style="left:${pinLD.toFixed(1)}%;"></div>
      </div>
      <div class="gauge-hint">Low-Drag: 1.5–2.2 | GT3 Seimbang: 2.4–3.5 | Time Attack: 3.5+</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Sudut Rear Diffuser (θ)</span><strong>${p.diffuserAngle.toFixed(1)}°</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #3b82f6 0%, #10b981 45%, #10b981 62%, #ef4444 70%, #ef4444 100%);">
        <div class="gauge-pin" style="left:${pinDiff.toFixed(1)}%;"></div>
      </div>
      <div class="gauge-hint">Optimum Venturi: 9°–13.5° (Stall bermula &gt;14.5°)</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Front Ride Height Dinamik (h<sub>f</sub>)</span><strong>${res.hf_dyn_mm.toFixed(1)} mm</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #ef4444 0%, #ef4444 18%, #10b981 25%, #10b981 65%, #3b82f6 100%);">
        <div class="gauge-pin" style="left:${pinRh.toFixed(1)}%;"></div>
      </div>
      <div class="gauge-hint">Had selamat: &gt;38 mm (&lt;38 mm risiko choking &amp; porpoising)</div>
    </div>
  </div>

  <h3>Analisis Kepekaan "Apa Akan Jadi Jika...?" (What-If Trade-Off)</h3>
  <p>Simulasi automatik terhadap tetapan semasa anda bagi melihat kesan langsung perubahan satu parameter:</p>
  <table>
    <tr><th>Perubahan Eksperimen</th><th>Total Downforce</th><th>Total Drag</th><th>V<sub>max</sub></th><th>Selekoh (200)</th><th>Aero Balance</th></tr>
    ${whatIfCases.map((w) => `<tr>
      <td><strong>${w.label}</strong></td>
      <td>${w.r.totalDownforce.toFixed(0)} N (${fmtDeltaPct(w.r.totalDownforce, res.totalDownforce)})</td>
      <td>${w.r.totalDrag.toFixed(0)} N (${fmtDeltaPct(w.r.totalDrag, res.totalDrag)})</td>
      <td>${w.r.vMaxKmh.toFixed(0)} km/j (${fmtDeltaPct(w.r.vMaxKmh, res.vMaxKmh)})</td>
      <td>${w.r.corneringG.toFixed(2)} G (${fmtDeltaPct(w.r.corneringG, res.corneringG)})</td>
      <td><strong>${w.r.aeroBalanceLabel}</strong></td>
    </tr>`).join('')}
  </table>

  <h3>Audit Niat Reka Bentuk vs. Realiti Fizik (Design Intent Check)</h3>
  <div class="grid-2">
    ${auditCards.map((c) => `<div class="${c.ok ? 'card-good' : 'card-bad'}"><h4>${c.ok ? '✓' : '⚠'} ${c.title}</h4><p>${c.body}</p></div>`).join('')}
  </div>

  <h3>Diagnostik Automatik Enjin Fizik</h3>
  ${res.warnings.length === 0
    ? '<div class="ok-box">✓ Reka Bentuk Seimbang — Semua permukaan kawalan, ketinggian dinamik, dan imbangan CoP berada dalam julat operasi selamat GT3.</div>'
    : res.warnings.map((w) => `<div class="${w.level === 'danger' ? 'err-box' : 'warn-box'}">${w.title}: ${w.msg}</div>`).join('')}

  <!-- BAHAGIAN 6: ANDAIAN PENGIRAAN, PEMALAR FIZIKAL & LIMITASI MODEL -->
  <h2 class="page-break">6. Andaian Pengiraan, Pemalar Fizikal &amp; Limitasi Model</h2>
  <p class="bridge">Setiap ramalan daya, mampatan suspensi, dan prestasi litar dalam laporan ini dikira secara berangka berdasarkan set andaian kejuruteraan dan pemalar fizikal di bawah:</p>
  <table>
    <tr><th style="width:24%">Kategori</th><th style="width:32%">Parameter / Andaian</th><th style="width:20%">Nilai Digunakan</th><th style="width:24%">Peranan dalam Enjin Fizik</th></tr>
    <tr>
      <td rowspan="4"><strong>Suspensi &amp; Casis</strong></td>
      <td>Wheel Rate Hadapan (k<sub>f</sub> per sudut / Gandar)</td>
      <td><strong>${p.springFrontCorner} N/mm</strong> (${(res.kFrontAxle_Nm / 1000).toFixed(0)} kN/m · <strong>${res.fnFrontHz.toFixed(2)} Hz</strong>)</td>
      <td>Mengira mampatan hadapan, <em>nose dive</em> &amp; pematuhan beralun</td>
    </tr>
    <tr>
      <td>Wheel Rate Belakang (k<sub>r</sub> per sudut / Gandar)</td>
      <td><strong>${p.springRearCorner} N/mm</strong> (${(res.kRearAxle_Nm / 1000).toFixed(0)} kN/m · <strong>${res.fnRearHz.toFixed(2)} Hz</strong>)</td>
      <td>Mengira mampatan belakang, sudut <em>rake</em> &amp; <em>ground seal</em></td>
    </tr>
    <tr>
      <td>Bar Anti-Oleng (ARB) &amp; LLTD</td>
      <td><strong>${p.arbFront} / ${p.arbRear} kNm/rad</strong> · LLTD <strong>${res.lltdFrontPct.toFixed(1)}% F</strong></td>
      <td>Menentukan pemindahan beban sisi &amp; <em>mechanical understeer</em></td>
    </tr>
    <tr>
      <td>Jisim BNR34 GT3, Wheelbase &amp; CoG</td>
      <td><strong>1,285 kg</strong> (1,135 Sprung) · <strong>2,665 mm</strong> · 53% F (47% WB)</td>
      <td>Dimensi rasmi BNR34 + jisim minimum kelas FIA GT3</td>
    </tr>
    <tr>
      <td rowspan="3"><strong>Tayar, Brek &amp; AWD</strong></td>
      <td>Pacejka MF 5.2 (Tayar Slick 18", k<sub>t</sub> = 310 N/mm)</td>
      <td><strong>p<sub>Dy1</sub>=1.56, p<sub>Dy2</sub>=-0.15</strong> | F<sub>z0</sub>=3,500 N</td>
      <td>Kepekaan beban tayar tak linear &amp; kekakuan selekoh C<sub>&alpha;</sub></td>
    </tr>
    <tr>
      <td>Imbangan Brek &amp; Pacuan ATTESA E-TS</td>
      <td>Brek <strong>${p.brakeBiasFront.toFixed(1)}% F</strong> (Opt ${res.dynamics4W.optBrakeBiasPct.toFixed(0)}%) · AWD <strong>${p.awdFrontPct}:${100 - p.awdFrontPct}</strong></td>
      <td>Kestabilan <em>trail-braking</em> &amp; traksi keluar selekoh 4 tayar</td>
    </tr>
    <tr>
      <td>Kuasa RB26DETT &amp; Rintangan Golekan</td>
      <td><strong>410 kW</strong> (550 hp, 600 Nm) | η = 88% | C<sub>rr</sub> = 0.015</td>
      <td>Kiraan <em>V<sub>max</sub></em> (Bisection) &amp; pecutan keluar selekoh</td>
    </tr>
    <tr>
      <td rowspan="3"><strong>Udara &amp; Badan Asas</strong></td>
      <td>Sifat Udara (Aras Laut, 15°C)</td>
      <td><strong>ρ = 1.225 kg/m³</strong> | ν = 1.48×10<sup>-5</sup></td>
      <td>Tekanan dinamik <em>q = ½ρV²</em> &amp; Nombor Reynolds</td>
    </tr>
    <tr>
      <td>Luas Hadapan &amp; Lift Badan Asas</td>
      <td><strong>A<sub>ref</sub> = 2.05 m²</strong> | C<sub>DF0</sub> = -0.05</td>
      <td>Unjuran luas hadapan widebody BNR34 GT3</td>
    </tr>
    <tr>
      <td>Pecahan Seretan Badan Asas (C<sub>d0</sub> = 0.270)</td>
      <td>Form <strong>0.175</strong> · Geseran <strong>0.055</strong> · Sejuk <strong>0.040</strong></td>
      <td>Mengambil kira seretan <em>intercooler</em> &amp; radiator</td>
    </tr>
    <tr>
      <td rowspan="2"><strong>Lengan Momen &amp; Had</strong></td>
      <td>Kedudukan Komponen (x / Wheelbase)</td>
      <td>Spl <strong>-0.22</strong> · Can <strong>-0.18</strong> · Diff <strong>+0.72</strong> · Wing <strong>+1.24</strong></td>
      <td>Menentukan agihan beban gandar &amp; kedudukan <em>CoP</em></td>
    </tr>
    <tr>
      <td>Ambang Kritikal Aliran</td>
      <td>Lengkung Sigmoid Beransur: Choking <strong>~38 mm</strong> · Seal <strong>~110 mm</strong> · Roll Loss &amp; Tork Seretan <em>F<sub>D</sub>·z</em></td>
      <td>Mencetuskan amaran <em>choking/porpoising</em> &amp; pemisahan aliran</td>
    </tr>
  </table>

  <div class="study-box">
    <p><strong>Ringkasan Model &amp; Limitasi (Kejujuran Kejuruteraan):</strong> Enjin Kuasi-3D Berganding v14 (Orkestra 5 Bidang) ini menggabungkan <strong>Pacejka MF 5.2 (4 Tayar)</strong>, <strong>ARB/LLTD</strong>, <strong>Brake Bias</strong>, dan <strong>ATTESA E-TS AWD</strong> di atas asas v7 yang menggabungkan <strong>16-Stesen Rear Wing</strong>, saluran <strong>1D Venturi Diffuser</strong> dengan susutan pemisahan beransur (<em>smooth sigmoid roll-off</em>), tork angguk seretan (<em>F<sub>drag</sub>·z<sub>drag</sub></em>), penalti olengan casis (<em>body roll seal loss</em>) semasa selekoh laju, semakan proaktif ketinggian zon brek (<em>h<sub>f,brek</sub></em>), serta 7-iterasi gandingan <strong>Aero–Suspensi</strong>. Berbanding ujian terowong angin fizikal atau CFD 3D RANS penuh, perbezaan sekitar <strong>10%–20%</strong> adalah normal kerana kesan pusaran tayar 3D penuh, ruang enjin, dan gelora tak mantap dipermudahkan dalam model analitikal masa nyata.</p>
  </div>

  <!-- BAHAGIAN 7: SPESIFIKASI MATEMATIK & VERIFIKASI ENJIN FIZIK (RUJUKAN PIHAK LUAR) -->
  <h2 class="page-break">7. Spesifikasi Matematik &amp; Verifikasi Enjin Fizik (Rujukan Pihak Luar)</h2>
  <p class="bridge">Bahagian ini mendokumenkan persamaan teras, skema penyelesaian berangka, dan petikan nilai perantaraan bagi enjin fizik kuasi-3D v14 supaya pensyarah, jurutera luar, atau pelajar dapat mengesahkan (<em>verify</em>) ketepatan kiraan aplikasi ini menggunakan kalkulator, Excel, atau MATLAB.</p>

  <div class="calc-box">
    <h3>7.1 Model Aerodinamik Kuasi-3D Berganding</h3>
    <ul>
      <li><strong>Tekanan Dinamik &amp; Pekali Keseluruhan:</strong>
        <span class="mono">q = ½ · ρ · V²</span> (ρ = 1.225 kg/m³), &nbsp;
        <span class="mono">C<sub>D</sub> = F<sub>D,total</sub> / (q · A<sub>ref</sub>)</span>, &nbsp;
        <span class="mono">C<sub>DF</sub> = F<sub>DF,total</sub> / (q · A<sub>ref</sub>)</span> (A<sub>ref</sub> = 2.05 m²).</li>
      <li><strong>Front Splitter &amp; Choking Sigmoid Licin:</strong> Faktor <em>ground effect</em> menggunakan nisbah ketinggian <span class="mono">h<sub>f</sub> / L<sub>eff</sub></span> didarab dengan lengkung susutan sigmoid licin
        <span class="mono">η<sub>choke</sub>(h<sub>f</sub>) = 0.35 + 0.65 / [1 + exp(−(h<sub>f</sub> − 34.0) / 3.8)]</span> supaya tiada tebing ketakselanjaran keras, manakala keterukan <em>choking</em> menambah seretan bawah (<span class="mono">+0.14·(1 − η<sub>choke</sub>)</span>).</li>
      <li><strong>Rear Diffuser (1D Venturi + Sigmoid Stall + Ground Seal + Roll Seal):</strong>
        Pemulihan tekanan ideal <span class="mono">C<sub>p,ideal</sub> = 1 − (h<sub>in</sub> / h<sub>out</sub>)²</span> dengan <span class="mono">h<sub>out</sub> = h<sub>r</sub> + L<sub>diff</sub>·tan(θ)</span>, didarab kecekapan <em>strakes</em> (0.65–0.95), kedap tanah <span class="mono">η<sub>seal</sub>(h<sub>r</sub>) = 0.55 + 0.45 / [1 + exp((h<sub>r</sub> − 110) / 8.5)]</span>, susutan pemisahan aliran <span class="mono">η<sub>att</sub>(θ) = 0.28 + 0.72 / [1 + exp((θ − θ<sub>stall</sub> − 0.5) / 1.45)]</span>, kesan <em>upwash pumping</em> sayap belakang, dan susutan olengan <span class="mono">η<sub>roll</sub> = 1 − 0.042·|φ|<sup>1.25</sup></span>.</li>
      <li><strong>Rear Wing (Integrasi 16-Stesen Lifting-Line + Cabin Wake + Endplate):</strong>
        Nisbah aspek efektif Hoerner <span class="mono">AR<sub>eff</sub> = AR · (1 + 1.9 · h<sub>ep</sub> / b)</span>, cerun angkatan 3D <span class="mono">a<sub>3D</sub> = a<sub>2D</sub> / [1 + a<sub>2D</sub> / (π·e·AR<sub>eff</sub>)]</span>. Rentang dibahagi kepada 16 stesen <span class="mono">y<sub>i</sub> ∈ [−b/2, +b/2]</span> dengan penurunan tekanan dinamik <em>Cabin Wake</em> Gaussian <span class="mono">q<sub>i</sub>/q = 1 − w<sub>d</sub>·exp(−(|y<sub>norm</sub>|/0.42)²)</span> dan pelemahan hujung <em>Endplate</em> <span class="mono">1 − (1 − η<sub>ep</sub>)·|y<sub>norm</sub>|⁴</span>.</li>
      <li><strong>Tork Angguk Seretan (Drag Pitching Moment):</strong>
        Setiap daya seretan yang bertindak pada ketinggian <span class="mono">z<sub>i</sub></span> di atas jalan menjana tork <em>nose-up</em> <span class="mono">M<sub>drag</sub> = Σ(F<sub>D,i</sub> · z<sub>i</sub>)</span> yang memindahkan beban menegak <span class="mono">ΔF<sub>drag</sub> = M<sub>drag</sub> / L</span> daripada gandar hadapan ke gandar belakang (L = 2.665 m).</li>
    </ul>

    <h3>7.2 Gelung Berganding Aero–Suspensi (7-Iterasi) &amp; Olengan Casis (Exact LLTD)</h3>
    <ul>
      <li><strong>Kekakuan Tunggangan Bersiri (Series Ride Rate) &amp; Frekuensi Semula Jadi:</strong>
        Spring roda (<span class="mono">k<sub>w</sub></span>) disambung bersiri dengan kekakuan menegak tayar slick (<span class="mono">k<sub>t</sub> = 310 N/mm</span>):
        <span class="mono">k<sub>ride,gandar</sub> = 2 · (k<sub>w</sub>·k<sub>t</sub>) / (k<sub>w</sub> + k<sub>t</sub>)</span>, &nbsp;
        <span class="mono">f<sub>n</sub> = (1 / 2π) · √(k<sub>ride,gandar</sub> / m<sub>s,gandar</sub>)</span>.</li>
      <li><strong>Gelung Iterasi Ketinggian Dinamik:</strong> Pada setiap kelajuan, brek &amp; pecutan (<em>throttle squat</em> ΔF<sub>z,pecut</sub> = −m·a<sub>x</sub>·h<sub>CoG</sub>/L), enjin menjalankan 7 lelaran <em>under-relaxed</em> (<span class="mono">h<sub>n+1</sub> = 0.5·h<sub>n</sub> + 0.5·(h<sub>0</sub> − ΔF<sub>z</sub>/k<sub>ride</sub>)</span>) dengan had <em>bump stop</em> fizikal 22 mm depan / 25 mm belakang.</li>
      <li><strong>Kekakuan Olengan &amp; Pemindahan Beban Sisi (LLTD):</strong>
        <span class="mono">K<sub>φ,susp,i</sub> = ½·k<sub>w,i</sub>·t<sub>i</sub>² + K<sub>φ,ARB,i</sub></span>, &nbsp;
        <span class="mono">K<sub>φ,eff,i</sub> = (K<sub>φ,susp,i</sub>·K<sub>φ,tire,i</sub>) / (K<sub>φ,susp,i</sub> + K<sub>φ,tire,i</sub>)</span>.
        Pemindahan beban melintang setiap gandar menggabungkan bahagian jisim tidak tersuspensi (<span class="mono">m<sub>u</sub>·a<sub>y</sub>·r<sub>w</sub>/t</span>), komponen kinematik <em>roll center</em> (<span class="mono">m<sub>s</sub>·a<sub>y</sub>·h<sub>rc</sub>/t</span>), dan agihan elastik (<span class="mono">K<sub>φ,eff,i</sub> / ΣK<sub>φ,eff</sub></span>).</li>
    </ul>

    <h3>7.3 Model Tayar Tak Linear (Simplified Pacejka MF 5.2), K<sub>us</sub>(V), Brek &amp; ATTESA AWD</h3>
    <ul>
      <li><strong>Kepekaan Beban Tayar (Load Sensitivity):</strong> Dengan beban rujukan <span class="mono">F<sub>z0</sub> = 3,500 N</span> dan <span class="mono">df<sub>z</sub> = (F<sub>z</sub> − F<sub>z0</sub>)/F<sub>z0</sub></span>:
        <span class="mono">μ<sub>y</sub>(F<sub>z</sub>) = p<sub>Dy1</sub> + p<sub>Dy2</sub>·df<sub>z</sub></span> (<span class="mono">1.56 − 0.15·df<sub>z</sub></span>), &nbsp;
        <span class="mono">μ<sub>x</sub>(F<sub>z</sub>) = 1.62 − 0.16·df<sub>z</sub></span>, &nbsp;
        <span class="mono">C<sub>Fα</sub>(F<sub>z</sub>) = p<sub>Ky1</sub>·F<sub>z0</sub>·sin[2·arctan(F<sub>z</sub> / (p<sub>Ky2</sub>·F<sub>z0</sub>))]</span>.</li>
      <li><strong>Gradien Bawah-Kemudi K<sub>us</sub>(V):</strong>
        <span class="mono">K<sub>us</sub>(V) = (W<sub>f</sub> / C<sub>α,f,total</sub> − W<sub>r</sub> / C<sub>α,r,total</sub>) · (180 / π)</span> [deg/g], di mana <span class="mono">C<sub>α,total</sub></span> dijumlahkan daripada tayar kiri dan kanan selepas pemindahan beban sisi dan daya tekan aerodinamik pada kelajuan <span class="mono">V</span>.</li>
      <li><strong>Elips Geseran 4 Tayar (Combined Slip Brek &amp; ATTESA AWD):</strong>
        Daya brek diagih mengikut <em>Brake Bias</em> (<span class="mono">β<sub>brake</sub></span>) manakala daya pacuan diagih mengikut <em>ATTESA Split</em> (<span class="mono">λ<sub>AWD</sub></span>). Tahap penggunaan cengkaman setiap roda ialah
        <span class="mono">η<sub>ij</sub> = √[(F<sub>x,ij</sub> / (μ<sub>x</sub>F<sub>z,ij</sub>))² + (F<sub>y,ij</sub> / (μ<sub>y</sub>F<sub>z,ij</sub>))²]</span> (≥ 1.0 bermakna tayar tepu; Mod Litar Basah mengenakan μ×0.65 &amp; C<sub>α</sub>×0.78; Motorsport ABS 4-saluran menghadkan daya brek roda ke 94% baki elips untuk mengelakkan kunci roda).</li>
    </ul>
    <h3>7.4 Model Kinematik Berterusan (ρ<sub>f</sub>/ρ<sub>r</sub>, α<sub>f</sub>/α<sub>r</sub>, &beta;) &amp; Ramalan Ghost Car</h3>
    <ul>
      <li><strong>Nisbah Keupayaan Sisi Gandar (Elips Geseran 4-Roda):</strong> Baki keupayaan sisi setiap roda ialah <span class="mono">F<sub>y,avail,i</sub> = μ<sub>y</sub>F<sub>z,i</sub>·√(1 − u<sub>x,i</sub>²)</span>, menghasilkan nisbah permintaan gandar
        <span class="mono">ρ<sub>f</sub> = F<sub>y,req,f</sub> / (F<sub>y,avail,FL</sub>+F<sub>y,avail,FR</sub>)</span> dan
        <span class="mono">ρ<sub>r</sub> = F<sub>y,req,r</sub> / (F<sub>y,avail,RL</sub>+F<sub>y,avail,RR</sub>)</span>. Perbezaan <span class="mono">ρ<sub>r</sub> − ρ<sub>f</sub></span> menentukan regim <em>understeer</em> vs <em>spin-out</em> secara licin tanpa lompatan <em>false oversteer</em>.</li>
      <li><strong>Kinematik Sudut Gelincir Badan (&beta;) &amp; Stereng (&delta;):</strong>
        Sudut gelincir gandar belakang dan hadapan (<span class="mono">α<sub>r</sub>, α<sub>f</sub></span>) dikira daripada kekakuan selekoh Pacejka <span class="mono">C<sub>Fα</sub></span> ditambah pematuhan tak linear berterusan, menghasilkan <span class="mono">β = |α<sub>r</sub>| − b/R<sub>act</sub></span> (kekal kecil positif semasa <em>understeer</em> laju, dan melonjak ke +15°–44° semasa <em>spin-out</em>) serta sudut stereng <span class="mono">δ = L/R<sub>act</sub> + max(0, α<sub>f</sub> − α<sub>r</sub>)</span> yang memulas roda hadapan <em>Ghost Car</em> secara visual.</li>
      <li><strong>Gandingan 2-Lelaran Segi Tiga Halaju &amp; Runtuhan Vakum Belakang (Aero Yaw Unsealing):</strong>
        Semasa membelok di luar mod terowong angin, Lelaran 2 menyuap balik sudut aliran tempatan hadapan
        <span class="mono">ψ<sub>f</sub> = ψ<sub>angin</sub> + β − arctan(ω·a<sub>spl</sub>/V)</span> dan belakang
        <span class="mono">ψ<sub>r</sub> = ψ<sub>angin</sub> + β + arctan(ω·b<sub>wing</sub>/V)</span> ke dalam penyelesai aerodinamik. Kerana kepekaan yaw tidak simetri (<em>venturi unsealing</em> diffuser &amp; <em>endplate stall</em> sayap belakang jatuh lebih pantas berbanding <em>splitter</em> hadapan apabila |ψ<sub>r</sub>| &gt; 10°), CoP melonjak ke hadapan CoG — menangkap gelung suap balik positif <em>aero-induced spin-out</em> jentera GT3/F1.</li>
    </ul>
  </div>

  <h3>7.5 Petikan Verifikasi Berangka (Numerical Verification Snapshot — Larian Semasa)</h3>
  <p>Jadual ini merakam nilai perantaraan dalaman enjin fizik untuk konfigurasi semasa anda bagi tujuan audit silang secara manual atau skrip luar:</p>
  <table>
    <tr><th>Kuantiti Perantaraan (Internal Solver State)</th><th>Nilai Tepat Enjin</th><th>Unit / Formula Rujukan</th></tr>
    <tr><td>Tekanan Dinamik (q) &amp; Kelajuan (V)</td><td><strong>${res.q.toFixed(2)} Pa</strong> · ${res.speedMs.toFixed(3)} m/s</td><td>q = 0.5 × 1.225 × V²</td></tr>
    <tr><td>Series Ride Stiffness Gandar (k<sub>ride,f</sub> / k<sub>ride,r</sub>)</td><td><strong>${(res.kFrontAxle_Nm / 1000).toFixed(2)}</strong> / <strong>${(res.kRearAxle_Nm / 1000).toFixed(2)} kN/m</strong></td><td>2 × (k<sub>w</sub>·310) / (k<sub>w</sub>+310)</td></tr>
    <tr><td>Kekakuan Olengan Efektif (K<sub>φ,eff,f</sub> / K<sub>φ,eff,r</sub>)</td><td><strong>${(res.K_eff_f / 1000).toFixed(2)}</strong> / <strong>${(res.K_eff_r / 1000).toFixed(2)} kNm/rad</strong></td><td>Termasuk ARB ${p.arbFront}/${p.arbRear} kNm/rad &amp; tayar</td></tr>
    <tr><td>Pemindahan Beban Sisi (ΔF<sub>z,f</sub> / ΔF<sub>z,r</sub> @ 1.0G)</td><td><strong>${res.dFzFrontPerG.toFixed(1)}</strong> / <strong>${res.dFzRearPerG.toFixed(1)} N/g</strong></td><td>LLTD<sub>f</sub> = ${res.lltdFrontPct.toFixed(2)}% | Roll = ${res.rollDegPerG.toFixed(3)} °/g</td></tr>
    <tr><td>Momen &amp; Pemindahan Tork Seretan (M<sub>drag</sub> / ΔF<sub>drag</sub>)</td><td><strong>${res.dragPitchMoment_Nm.toFixed(1)} N·m</strong> / <strong>${res.dragPitchTransferN.toFixed(1)} N</strong></td><td>ΔF<sub>drag</sub> = M<sub>drag</sub> / 2.665 m (nose-up)</td></tr>
    <tr><td>Beban Aero Efektif Gandar (F<sub>DF,f</sub> / F<sub>DF,r</sub>)</td><td><strong>${res.F_df_front.toFixed(1)} N</strong> / <strong>${res.F_df_rear.toFixed(1)} N</strong></td><td>Jumlah = ${res.totalDownforce.toFixed(1)} N | L/D = ${res.ldRatio.toFixed(3)}</td></tr>
    <tr><td>Semakan Proaktif Zon Brek (1.4G @ 200 km/j)</td><td><strong>h<sub>f,brek</sub> = ${res.hf_brake_check_mm.toFixed(2)} mm</strong></td><td>Had choking = 38.0 mm | Opt Bias = ${res.dynamics4W.optBrakeBiasPct.toFixed(1)}% F</td></tr>
    <tr><td>K<sub>us</sub> Semasa &amp; Olengan Manuver (${res.dynamics4W.modeLabel})</td><td><strong>${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(3)} deg/g</strong> · Roll ${res.dynamics4W.rollAngleDeg.toFixed(2)}°</td><td>${res.vCrossKmh ? `V_cross = ${res.vCrossKmh.toFixed(1)} km/j` : 'Tiada lintasan sifar (60–300 km/j)'}</td></tr>
    <tr><td>Regim Kinematik CoG, Gelincir (&beta;) &amp; Stereng (&delta;)</td><td><strong>${res.dynamics4W.handlingState}</strong> · <strong>β = ${res.dynamics4W.bodySlipAngleDeg >= 0 ? '+' : ''}${res.dynamics4W.bodySlipAngleDeg.toFixed(1)}°</strong> · δ = ${res.dynamics4W.steerAngleDeg.toFixed(1)}°</td><td>ρ<sub>f</sub> = ${res.dynamics4W.rhoF.toFixed(2)} vs ρ<sub>r</sub> = ${res.dynamics4W.rhoR.toFixed(2)} · Skala CoG = ${res.dynamics4W.cogCurvatureScale.toFixed(2)}×</td></tr>
    <tr><td>Segi Tiga Halaju (ψ<sub>f</sub> / ψ<sub>r</sub>) &amp; Unsealing Belakang</td><td><strong>${res.aeroYaw ? `${res.aeroYaw.psiFrontDeg >= 0 ? '+' : ''}${res.aeroYaw.psiFrontDeg.toFixed(1)}° / ${res.aeroYaw.psiRearDeg >= 0 ? '+' : ''}${res.aeroYaw.psiRearDeg.toFixed(1)}°` : '0.0° / 0.0°'}</strong></td><td>${res.aeroYaw?.active ? `Susutan DF Blkg = −${res.aeroYaw.rearDfLossPct.toFixed(1)}% · ΔCoP(Yaw) = ${res.aeroYaw.copShiftFromYawPct >= 0 ? '+' : ''}${res.aeroYaw.copShiftFromYawPct.toFixed(1)}% WB` : 'Mod Terowong Angin / Lurus (Tiada Suap Balik Selekoh)'}</td></tr>
  </table>

  <h3>7.6 Rujukan Piawai Kejuruteraan &amp; Sempadan Sah Model</h3>
  <ol style="font-size:11.6px;">
    <li><strong>SAE International (SAE J670):</strong> <em>Vehicle Dynamics Terminology</em> — konvensyen sistem paksi kenderaan, sudut gelincir, dan definisi gradien bawah-kemudi (K<sub>us</sub>).</li>
    <li><strong>Pacejka, H. B.:</strong> <em>Tire and Vehicle Dynamics</em> (Edisi ke-2/3) — asas formulasi Magic Formula MF 5.2, kepekaan beban tayar, dan elips geseran gabungan.</li>
    <li><strong>Gillespie, T. D.:</strong> <em>Fundamentals of Vehicle Dynamics</em> &amp; <strong>Milliken, W. F. &amp; Milliken, D. L.:</strong> <em>Race Car Vehicle Dynamics</em> — kekakuan olengan bersiri, LLTD, paksi olengan, dan keseimbangan statik/dinamik.</li>
    <li><strong>Zerihan, J. &amp; Zhang, X.</strong> (<em>Aerodynamics of a Single Element Wing in Ground Effect</em>) &amp; <strong>Senior, A. E. &amp; Zhang, X.</strong> (<em>The Force and Pressure of a Diffuser-Equipped Bluff Body in Ground Effect</em>) — asas lengkung peningkatan sedutan dan pemisahan aliran/choking berhampiran permukaan jalan.</li>
    <li><strong>McBeath, S.:</strong> <em>Competition Car Aerodynamics</em> &amp; <strong>Katz, J.:</strong> <em>Race Car Aerodynamics</em> — interaksi <em>splitter–underbody–diffuser–rear wing</em> dan penanda aras L/D kereta GT3.</li>
  </ol>

  <!-- LAMPIRAN AKHIR (ACCORDION): DO & DON'T / SALAH VS. BETUL -->
  <details class="do-dont-acc">
    <summary>Lampiran Rujukan Pelajar: Panduan "Do &amp; Don't" (Salah vs. Betul &amp; Perangkap Lazim)</summary>
    <p style="margin-top:8px;font-size:11.8px;color:#475569;">Klik untuk menyemak 4 kesilapan reka bentuk aerodinamik kereta lumba yang paling kerap dilakukan oleh pelajar:</p>
    <div class="grid-2">
      <div class="card-bad">
        <h4>✗ DON'T: Menetapkan Sudut Rear Diffuser &gt; 16°</h4>
        <p>Ramai pelajar menyangka sudut diffuser lebih curam sentiasa menghasilkan lebih banyak sedutan. Realitinya, aliran udara terpisah daripada dinding atas (<em>stall</em>) dan sedutan Venturi terus runtuh manakala drag meningkat.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Kekalkan Diffuser 9°–13.5° dengan 4–6 Strakes</h4>
        <p>Sudut sederhana mengekalkan aliran melekat, manakala <em>strakes</em> menyekat kebocoran udara sisi dan gangguan pusaran tayar belakang (<em>rear wheel wake</em>).</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Memasang Rear Wing Besar Tanpa Front Aero</h4>
        <p>Menambah sayap belakang berprofil tinggi tanpa <em>front splitter</em> atau <em>canards</em> menarik <em>CoP</em> jauh ke belakang, menyebabkan <em>understeer</em> berat (hidung kereta membuang di selekoh laju).</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Imbangi CoP Sedikit di Belakang CoG (42%–49% F)</h4>
        <p>Gunakan <em>front splitter</em> dan <em>canards</em> untuk mengimbangi sayap belakang supaya kereta lincah membelok tetapi kekal stabil tanpa <em>oversteer</em> mengejut.</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Merendahkan Kereta Terlalu Ekstrem Tanpa Mengira Mampatan Spring</h4>
        <p>Ketinggian statik 50 mm kelihatan selamat di garaj, tetapi pada 260 km/j daya tekan 500+ kgf boleh memampatkan suspensi sehingga splitter menyentuh zon <em>choking</em> (&lt;38 mm) dan mencetuskan <em>porpoising</em>.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Semak Ride Height Dinamik &amp; Sudut Rake pada Kelajuan Puncak</h4>
        <p>Sentiasa uji konfigurasi pada Tab 3 (<em>Lurus Laju</em> &amp; <em>Brek Keras</em>) untuk memastikan <em>h<sub>f</sub></em> dinamik kekal selamat di atas 38 mm.</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Menjalankan Simulasi CFD Kereta dengan Lantai Pegun (Stationary Wall)</h4>
        <p>Lantai terowong angin yang tidak bergerak membentuk lapisan sempadan tebal di bawah kereta, menyebabkan ramalan <em>splitter</em> dan <em>diffuser</em> dalam CFD menyimpang jauh daripada realiti litar.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Wajib Aktifkan Moving Ground &amp; Rotating Wheels dalam CFD</h4>
        <p>Tetapkan halaju lantai sama dengan halaju angin masuk (<em>V<sub>∞</sub></em>) dan halaju sudut tayar <em>ω = V/R</em> supaya profil tekanan bawah lantai benar-benar sahih.</p>
      </div>
    </div>
  </details>
</body>
</html>`;

  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `Laporan_Aero_${cfgCode}.html`);
}
