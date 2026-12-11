// Penjana Laporan Perbandingan & Pembelajaran Kendiri Lengkap (.html), Data (.csv), Parameter (.txt), & Eksport .STL (v20)
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { CAR_SPECS, WING_PROFILES, TRACK_SCENARIOS, DRIVING_STYLES } from './presets.js';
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
  const sc = TRACK_SCENARIOS[p.activeScenario] || TRACK_SCENARIOS.corner;
  const surfLabel = p.trackSurface === 'wet' ? 'Basah (Wet mu x 0.65)' : p.trackSurface === 'bumpy' ? 'Beralun (Bumpy)' : 'Licin (Smooth)';
  const lines = [
    '=== STUDIO CAD AERODINAMIK & DINAMIK KERETA GT3 (NISSAN SKYLINE GT-R BNR34) — v20 ===',
    `Tarikh                : ${new Date().toLocaleString('ms-MY')}`,
    `Mod Penyelesai Enjin  : ${res.isWindTunnel ? 'Terowong Angin Statik (Tab 1)' : 'Dinamik 5-Bidang Penuh (Tab 2–4)'}`,
    '',
    '[1A. PARAMETER RACING KIT & TEROWONG ANGIN (TAB 1)]',
    `Front Splitter Length : ${p.splitterLength} mm`,
    `Front Ride Height     : ${p.frontRideHeight} mm statik (Dinamik: ${res.hf_dyn_mm.toFixed(1)} mm)`,
    `Canards / Dive Planes : ${p.canards === 0 ? 'Tiada' : p.canards === 1 ? 'Tunggal' : 'Berganda'}`,
    `Rear Diffuser Angle   : ${p.diffuserAngle.toFixed(1)} deg`,
    `Rear Diffuser Length  : ${p.diffuserLength} mm`,
    `Rear Diffuser Strakes : ${p.diffuserStrakes}`,
    `Rear Ride Height      : ${p.rearRideHeight} mm statik (Dinamik: ${res.hr_dyn_mm.toFixed(1)} mm, Rake: ${res.rakeDeg.toFixed(2)} deg)`,
    `Rear Wing Aktif       : ${p.wingEnabled ? 'Ya' : 'Tidak'}`,
    `Profil Sayap Belakang : ${WING_PROFILES[p.wingProfile].name}`,
    `Wing Span / Chord     : ${p.wingSpan} mm / ${p.wingChord} mm`,
    `Wing AoA / Efektif    : ${p.wingAoA.toFixed(1)} deg statik / ${res.components.wing.effAoA.toFixed(1)} deg efektif`,
    `Wing Height / Endplate: ${p.wingHeight} mm / ${p.endplateSize}`,
    `DRS / Airbrake Manual : ${p.drsActive ? 'DRS AKTIF (-12 deg)' : 'Tutup'} / ${p.airbrakeActive ? 'AIRBRAKE AKTIF (+26 deg)' : 'Tutup'}`,
    `Kelajuan Ujian (V)    : ${p.speedKmh} km/j (${res.speedMs.toFixed(2)} m/s)`,
    '',
    '[1B. LITAR, CUACA & STRATEGI AKTIF AERO (TAB 3)]',
    `Permukaan Litar       : ${surfLabel}`,
    `Angin Lintang (Yaw)   : ${p.yawDeg.toFixed(1)} deg`,
    `Auto-DRS Litar        : ${p.lapAutoDrs ? 'ON (Lurus >= 160 km/j)' : 'OFF'}`,
    `Auto-Airbrake Litar   : ${p.lapAutoAirbrake ? 'ON (Zon Brek Sahaja)' : 'OFF'}`,
    `Gaya Pemanduan Litar  : ${(DRIVING_STYLES[p.drivingStyle] || DRIVING_STYLES.standard).label}`,
    '',
    '[1C. TALAAN CASIS, BREK & AWD (TAB 2)]',
    `Spring Hadapan (k_f)  : ${p.springFrontCorner} N/mm/sudut (${res.fnFrontHz.toFixed(2)} Hz)`,
    `Spring Belakang (k_r) : ${p.springRearCorner} N/mm/sudut (${res.fnRearHz.toFixed(2)} Hz)`,
    `ARB Depan / Belakang  : ${p.arbFront} / ${p.arbRear} kNm/rad (LLTD: ${res.lltdFrontPct.toFixed(1)}% F, Roll: ${res.rollDegPerG.toFixed(2)} deg/g)`,
    `Imbangan Brek (Bias)  : ${p.brakeBiasFront.toFixed(1)}% F (Optimum: ${res.dynamics4W.optBrakeBiasPct.toFixed(1)}% F)`,
    `Motorsport ABS        : ${p.absEnabled ? 'ON (GT3 4-Saluran)' : 'OFF (Mekanikal Tulen)'}`,
    `ATTESA E-TS AWD Split : ${p.awdFrontPct}:${100 - p.awdFrontPct}`,
    '',
    '[1D. SENARIO MANUVER DINAMIK (TAB 4)]',
    `Senario Aktif         : ${sc.label} (${res.dynamics4W.modeLabel})`,
    `Daya Selekoh Sasaran  : ${p.maneuverAyG.toFixed(2)} G (Jejari R: ${Number.isFinite(res.dynamics4W.turnRadius_m) ? Math.round(res.dynamics4W.turnRadius_m) + ' m' : 'Garis Lurus'})`,
    `Nyahpecutan Brek      : ${p.brakingG.toFixed(1)} G`,
    `Bukaan Pendikit (Gas) : ${p.throttlePct}% (Pecutan bersih a_x: ${res.dynamics4W.axG.toFixed(2)} G)`,
    '',
    '[2. KEPUTUSAN TERAS AERO & DINAMIK]',
    `Total Downforce       : ${res.totalDownforce.toFixed(1)} N (${res.downforceKgf.toFixed(1)} kgf)`,
    `Total Drag            : ${res.totalDrag.toFixed(1)} N (Cd = ${res.totalCd.toFixed(3)})`,
    `Nisbah L/D            : ${res.ldRatio.toFixed(2)} (Lantai: ${res.underbodySharePct.toFixed(0)}%, Atas: ${res.upperSharePct.toFixed(0)}%)`,
    `Aero Balance / CoP    : ${res.aeroBalanceLabel} (${res.balanceVerdict}) | CoP ${res.aeroBalanceValid ? res.copFromFrontPct.toFixed(1) + '% WB' : 'N/A'} vs CoG 47.0% WB`,
    `Gradien K_us(V)       : ${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)} deg/g (${res.vCrossKmh ? `V_cross: ${res.vCrossKmh.toFixed(0)} km/j` : 'Stabil'})`,
    `Regim / Gelincir Beta : ${res.dynamics4W.handlingState} | Beta: ${res.dynamics4W.bodySlipAngleDeg >= 0 ? '+' : ''}${res.dynamics4W.bodySlipAngleDeg.toFixed(1)} deg | Steer: ${res.dynamics4W.steerAngleDeg.toFixed(1)} deg`,
    `Segi Tiga Aliran      : psi_f ${res.aeroYaw.psiFrontDeg.toFixed(1)} deg / psi_r ${res.aeroYaw.psiRearDeg.toFixed(1)} deg (Susut DF Blkg: -${res.aeroYaw.rearDfLossPct.toFixed(1)}%)`,
    `Tayar Kritikal        : ${res.dynamics4W.criticalWheel.id} (${Math.round(res.dynamics4W.criticalWheel.util * 100)}% ${res.dynamics4W.criticalWheel.statusTag}, Fz ${(res.dynamics4W.criticalWheel.Fz / 1000).toFixed(2)} kN)`,
    `Selekoh 80 / 200 km/j : ${res.corneringG80.toFixed(2)} G / ${res.corneringG200.toFixed(2)} G`,
    `V_max / Brek 200->80  : ${res.vMaxKmh.toFixed(1)} km/j / ${res.brakingDist200to80_m.toFixed(1)} m`,
    `Semakan Brek 1.4G@200 : h_f = ${res.hf_brake_check_mm.toFixed(1)} mm`,
    ...(res.virtualLaps ? [
      '',
      '[3. ANGGARAN MASA PUSINGAN 3 LITAR MAYA (FORWARD-BACKWARD POINT-MASS)]',
      ...(['fuji', 'sepang', 'suzuka'].map((id) => {
        const t = res.virtualLaps[id];
        const pt = t.phaseTimes;
        const sTxt = t.sectors.map((s) => `${s.id} ${s.sec.toFixed(2)}s`).join(' | ');
        return `${t.shortName.padEnd(6)} (${(t.lengthM / 1000).toFixed(2)} km)      : ${t.formatted} [Pecut ${pt.accelPct.toFixed(0)}% / Luncur ${pt.coastPct.toFixed(0)}% / Selekoh ${pt.cornerPct.toFixed(0)}% / Brek ${pt.brakePct.toFixed(0)}% | Brek ${(t.brakeEnergyMJ || 0).toFixed(1)} MJ · Enjin ${(t.engineEnergyMJ || 0).toFixed(1)} MJ | ${sTxt} | V_peak ${t.vPeakKmh.toFixed(0)} km/j]`;
      }))
    ] : [])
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
 * Menjana Laporan Perbandingan & Kejuruteraan 100% Luar Talian (.html) — v20
 * Susunan Berorientasikan Perbandingan Pantas:
 *   ZON A (Teras Perbandingan): Hero + 8 KPI -> Bhg 1 (Semua 29 Parameter + Skematik) -> Bhg 2 (Keputusan & Diagnostik) -> Bhg 3 (4 Graf) -> Bhg 4 (Verifikasi Berangka)
 *   ZON B (Tambahan & Rujukan): Bhg 5 (Tambahan: What-If & 16-Stesen) -> Bhg 6 (Kamus 16 Istilah) -> Bhg 7 (Pemalar, Matematik & Rujukan) -> Lampiran Do & Don't
 */
export function exportLearningReportHTML(res) {
  const p = res.params;
  const prof = WING_PROFILES[p.wingProfile];
  const sc = TRACK_SCENARIOS[p.activeScenario] || TRACK_SCENARIOS.corner;
  const dyn = res.dynamics4W;
  const ayw = res.aeroYaw || { active: false, psiFrontDeg: p.yawDeg, psiRearDeg: p.yawDeg, rearDfLossPct: 0, copShiftFromYawPct: 0 };

  const wingTag = p.wingEnabled ? p.wingProfile.toUpperCase() : 'NOWING';
  const scenTag = p.activeScenario.toUpperCase();
  const surfTag = p.trackSurface.toUpperCase();
  const modeTag = res.isWindTunnel ? 'WT' : 'DYN';
  const cfgCode = `R34-${wingTag}-${p.speedKmh}KMH-${scenTag}-${surfTag}-${modeTag}`;
  const sweepRows = computeSpeedSweep(p);

  const surfLabel = p.trackSurface === 'wet'
    ? 'Basah (μ × 0.65, C_α × 0.78)'
    : p.trackSurface === 'bumpy'
    ? 'Beralun (Bumpy)'
    : 'Licin (Smooth)';
  const modeLabel = res.isWindTunnel
    ? 'Terowong Angin Statik (Tab 1)'
    : 'Dinamik 5-Bidang Penuh (Tab 2–4)';
  const modePillStyle = res.isWindTunnel
    ? 'background:#fef3c7;color:#92400e;border:1px solid #fcd34d;'
    : 'background:#dcfce7;color:#065f46;border:1px solid #86efac;';

  // =========================================================================
  // SKEMATIK 2D SVG (PANDANGAN SISI R34 + RAKE + CoG/CoP + 3 KERATAN PROFIL)
  // =========================================================================
  const xAxF = 115, xAxR = 305;
  const xCoG_svg = xAxF + (res.cogFromFrontPct / 100) * (xAxR - xAxF);
  const xCoP_svg = xAxF + (res.copFromFrontPct / 100) * (xAxR - xAxF);
  const diffAng = Math.min(24, p.diffuserAngle);
  const wingAng = p.wingEnabled ? Math.min(28, Math.max(-5, res.components.wing.effAoA)) : 0;

  const schematicSVG = `<svg viewBox="0 0 820 186" width="100%" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="215" y="19" text-anchor="middle" font-size="10.8" font-weight="700" fill="#0f172a">Pandangan Sisi R34 GT3 (Rake Dinamik ${res.rakeDeg.toFixed(2)}° | h_f=${res.hf_dyn_mm.toFixed(1)}mm, h_r=${res.hr_dyn_mm.toFixed(1)}mm)</text>
    <line x1="25" y1="150" x2="415" y2="150" stroke="#64748b" stroke-width="2"/>
    <line x1="25" y1="154" x2="415" y2="154" stroke="#cbd5e1" stroke-dasharray="6,4"/>
    <polygon points="56,138 52,114 62,98 135,88 184,52 254,52 312,86 368,86 374,100 370,134 336,140 56,140" fill="#e2e8f0" stroke="#1e293b" stroke-width="1.8"/>
    <polygon points="142,86 186,56 250,56 302,84" fill="#1e293b" fill-opacity="0.82"/>
    ${p.splitterLength > 0 ? `<rect x="34" y="138" width="32" height="5" fill="${res.components.splitter.choked ? '#ef4444' : '#06b6d4'}" stroke="#0f172a" stroke-width="1"/>` : ''}
    <polygon points="334,140 374,140 374,${(140 - diffAng * 0.9).toFixed(1)}" fill="${res.components.diffuser.stalled ? '#ef4444' : '#8b5cf6'}" fill-opacity="0.7" stroke="#0f172a" stroke-width="1"/>
    ${p.wingEnabled ? `<line x1="354" y1="86" x2="354" y2="62" stroke="#475569" stroke-width="2.5"/><g transform="translate(358,60) rotate(${-wingAng})"><rect x="-14" y="-3" width="28" height="6" rx="2" fill="${res.components.wing.stalled ? '#ef4444' : p.drsActive ? '#10b981' : p.airbrakeActive ? '#f59e0b' : '#2563eb'}" stroke="#0f172a" stroke-width="1"/></g>` : ''}
    <circle cx="${xAxF}" cy="129" r="21" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>
    <circle cx="${xAxF}" cy="129" r="12" fill="#cbd5e1"/>
    <circle cx="${xAxR}" cy="129" r="21" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>
    <circle cx="${xAxR}" cy="129" r="12" fill="#cbd5e1"/>
    <line x1="${xCoG_svg.toFixed(1)}" y1="38" x2="${xCoG_svg.toFixed(1)}" y2="150" stroke="#f59e0b" stroke-dasharray="3,2" stroke-width="1.3"/>
    <circle cx="${xCoG_svg.toFixed(1)}" cy="38" r="5" fill="#f59e0b" stroke="#fff" stroke-width="1.2"/>
    <text x="${(xCoG_svg - 8).toFixed(1)}" y="34" text-anchor="end" font-size="9.2" font-weight="700" fill="#b45309">CoG (47% WB)</text>
    <line x1="${xCoP_svg.toFixed(1)}" y1="38" x2="${xCoP_svg.toFixed(1)}" y2="150" stroke="#06b6d4" stroke-dasharray="3,2" stroke-width="1.3"/>
    <circle cx="${xCoP_svg.toFixed(1)}" cy="38" r="5" fill="${(!res.aeroBalanceValid || res.aeroBalanceFrontPct > 53.5) ? '#ef4444' : '#06b6d4'}" stroke="#fff" stroke-width="1.2"/>
    <text x="${(xCoP_svg + 8).toFixed(1)}" y="34" text-anchor="start" font-size="9.2" font-weight="700" fill="#0e7490">${res.aeroBalanceValid ? `CoP (${res.copFromFrontPct.toFixed(0)}% WB)` : 'CoP (N/A)'}</text>
    <text x="215" y="172" text-anchor="middle" font-size="9.3" fill="#475569">Wheelbase BNR34 = 2,665 mm | CoP di belakang CoG = Stabil</text>

    <line x1="435" y1="12" x2="435" y2="174" stroke="#cbd5e1" stroke-width="1.5"/>

    <text x="500" y="25" text-anchor="middle" font-size="10.2" font-weight="700" fill="#0f172a">1. Front Splitter</text>
    <line x1="452" y1="124" x2="548" y2="124" stroke="#64748b" stroke-width="2"/>
    <rect x="462" y="${(120 - Math.min(40, res.hf_dyn_mm * 0.45)).toFixed(1)}" width="76" height="7" rx="2" fill="${res.components.splitter.choked ? '#ef4444' : '#06b6d4'}" stroke="#0f172a" stroke-width="1.2"/>
    <text x="500" y="148" text-anchor="middle" font-size="9.3" fill="#475569">L = ${p.splitterLength} mm | h_f = ${res.hf_dyn_mm.toFixed(1)} mm</text>
    <text x="500" y="164" text-anchor="middle" font-size="9.3" font-weight="700" fill="${res.components.splitter.choked ? '#dc2626' : '#0891b2'}">${res.components.splitter.choked ? 'CHOKED (<38mm)' : 'Ground Effect Aktif'}</text>

    <text x="625" y="25" text-anchor="middle" font-size="10.2" font-weight="700" fill="#0f172a">2. Rear Diffuser</text>
    <line x1="572" y1="124" x2="678" y2="124" stroke="#64748b" stroke-width="2"/>
    <path d="M578,104 L612,104 L670,${(104 - diffAng * 2.2).toFixed(1)}" fill="none" stroke="${res.components.diffuser.stalled ? '#ef4444' : '#7c3aed'}" stroke-width="4" stroke-linecap="round"/>
    <text x="625" y="148" text-anchor="middle" font-size="9.3" fill="#475569">θ = ${p.diffuserAngle.toFixed(1)}° | L=${p.diffuserLength} | ${p.diffuserStrakes} Str</text>
    <text x="625" y="164" text-anchor="middle" font-size="9.3" font-weight="700" fill="${res.components.diffuser.stalled ? '#dc2626' : '#7c3aed'}">${res.components.diffuser.stalled ? 'STALL (>14.5°)' : `AR = ${res.components.diffuser.areaRatio.toFixed(2)}`}</text>

    <text x="752" y="25" text-anchor="middle" font-size="10.2" font-weight="700" fill="#0f172a">3. Rear Wing</text>
    <line x1="704" y1="92" x2="800" y2="92" stroke="#cbd5e1" stroke-dasharray="3,3"/>
    <g transform="translate(752,92) rotate(${-wingAng})">
      <path d="M-34,0 Q0,14 34,0 Q0,-6 -34,0 Z" fill="${res.components.wing.stalled ? '#ef4444' : p.drsActive ? '#10b981' : p.airbrakeActive ? '#f59e0b' : '#2563eb'}" fill-opacity="0.75" stroke="#0f172a" stroke-width="1.4"/>
    </g>
    <text x="752" y="148" text-anchor="middle" font-size="9.3" fill="#475569">${p.wingEnabled ? `α_eff=${res.components.wing.effAoA.toFixed(1)}° | c=${p.wingChord}mm` : 'Tidak Dipasang'}</text>
    <text x="752" y="164" text-anchor="middle" font-size="9.3" font-weight="700" fill="${res.components.wing.stalled ? '#dc2626' : '#1d4ed8'}">${!p.wingEnabled ? 'Baseline' : res.components.wing.stalled ? 'STALL SAYAP' : `CL = ${res.components.wing.cl.toFixed(2)}`}</text>
  </svg>`;

  // =========================================================================
  // GRAF 1: PROFIL TEKANAN BAWAH LANTAI Cp(x)
  // =========================================================================
  const g1W = 820, g1H = 228, g1L = 54, g1R = 26, g1T = 44, g1B = 32;
  const g1PW = g1W - g1L - g1R, g1PH = g1H - g1T - g1B;
  const xCp = (u) => g1L + u * g1PW;
  const yCp = (cp) => g1T + ((0.4 - Math.max(-2.2, Math.min(0.4, cp))) / 2.6) * g1PH;
  const cpPath = res.cpProfile.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xCp(pt.u).toFixed(1)},${yCp(pt.cp).toFixed(1)}`).join(' ');
  const yZero = yCp(0);
  const cpFill = `${cpPath} L${xCp(1).toFixed(1)},${yZero.toFixed(1)} L${xCp(0).toFixed(1)},${yZero.toFixed(1)} Z`;

  const graf1SVG = `<svg viewBox="0 0 ${g1W} ${g1H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="${g1L}" y="16" font-size="10.4" font-weight="700" fill="#0f172a">Graf 1: Taburan Pekali Tekanan Bawah Lantai C_p(x) — Muncung (0%) hingga Ekor Diffuser (100%)</text>
    <rect x="${g1L}" y="24" width="${(g1PW * 0.22).toFixed(1)}" height="15" rx="3" fill="#cffafe"/>
    <rect x="${(g1L + g1PW * 0.22).toFixed(1)}" y="24" width="${(g1PW * 0.50).toFixed(1)}" height="15" rx="3" fill="#e2e8f0"/>
    <rect x="${(g1L + g1PW * 0.72).toFixed(1)}" y="24" width="${(g1PW * 0.28).toFixed(1)}" height="15" rx="3" fill="#ede9fe"/>
    <text x="${(g1L + g1PW * 0.11).toFixed(1)}" y="34.5" text-anchor="middle" font-size="8.6" font-weight="700" fill="#0e7490">Zon Front Splitter</text>
    <text x="${(g1L + g1PW * 0.47).toFixed(1)}" y="34.5" text-anchor="middle" font-size="8.6" font-weight="700" fill="#475569">Lantai Rata (Ground Effect)</text>
    <text x="${(g1L + g1PW * 0.86).toFixed(1)}" y="34.5" text-anchor="middle" font-size="8.6" font-weight="700" fill="#6d28d9">Tekak &amp; Saluran Diffuser</text>
    <rect x="${g1L}" y="${g1T}" width="${(g1PW * 0.22).toFixed(1)}" height="${g1PH}" fill="#ecfeff"/>
    <rect x="${(g1L + g1PW * 0.72).toFixed(1)}" y="${g1T}" width="${(g1PW * 0.28).toFixed(1)}" height="${g1PH}" fill="#f5f3ff"/>
    ${[0, -0.5, -1.0, -1.5, -2.0].map((v) => `
      <line x1="${g1L}" y1="${yCp(v).toFixed(1)}" x2="${g1W - g1R}" y2="${yCp(v).toFixed(1)}" stroke="${v === 0 ? '#64748b' : '#e2e8f0'}" stroke-dasharray="${v === 0 ? '4,3' : ''}"/>
      <text x="${g1L - 7}" y="${(yCp(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.2" fill="#475569">${v.toFixed(1)}</text>
    `).join('')}
    ${[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((u) => `
      <line x1="${xCp(u).toFixed(1)}" y1="${g1T}" x2="${xCp(u).toFixed(1)}" y2="${g1T + g1PH}" stroke="#e2e8f0"/>
      <text x="${xCp(u).toFixed(1)}" y="${g1T + g1PH + 14}" text-anchor="middle" font-size="9.2" fill="#475569">${Math.round(u * 100)}%</text>
    `).join('')}
    <path d="${cpFill}" fill="${res.components.diffuser.stalled ? '#ef4444' : '#2563eb'}" fill-opacity="0.14"/>
    <path d="${cpPath}" fill="none" stroke="${res.components.diffuser.stalled ? '#dc2626' : '#1d4ed8'}" stroke-width="2.5"/>
    <text x="${g1L + g1PW / 2}" y="${g1H - 4}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#334155">Kedudukan Sepanjang Panjang Kereta (x/L)</text>
    <text x="14" y="${g1T + g1PH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${g1T + g1PH / 2})">Pekali Tekanan (Cp)</text>
  </svg>`;

  // =========================================================================
  // GRAF 2: TABURAN BEBAN 16-STESEN REAR WING
  // =========================================================================
  const ws = res.wingStations || [];
  const maxDFdy = Math.max(100, ...ws.map((s) => s.dF_dy)) * 1.18;
  const g2W = 820, g2H = 215, g2L = 56, g2R = 54, g2T = 42, g2B = 32;
  const g2PW = g2W - g2L - g2R, g2PH = g2H - g2T - g2B;
  const xWs = (yNorm) => g2L + ((yNorm + 1) / 2) * g2PW;
  const yWsF = (val) => g2T + g2PH - (Math.max(0, val) / maxDFdy) * g2PH;
  const yWsQ = (qr) => g2T + g2PH - Math.max(0, Math.min(1, qr)) * g2PH;

  const wingLoadPath = ws.map((s, i) => `${i === 0 ? 'M' : 'L'}${xWs(s.yNorm).toFixed(1)},${yWsF(s.dF_dy).toFixed(1)}`).join(' ');
  const wingWakePath = ws.map((s, i) => `${i === 0 ? 'M' : 'L'}${xWs(s.yNorm).toFixed(1)},${yWsQ(s.qRatio).toFixed(1)}`).join(' ');

  const graf2SVG = ws.length > 0 ? `<svg viewBox="0 0 ${g2W} ${g2H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="${g2L}" y="16" font-size="10.4" font-weight="700" fill="#0f172a">Graf 2: Taburan Beban Rear Wing 16-Stesen (dF/dy) — Kesan Cabin Wake (Tengah) &amp; Endplate (Hujung)</text>
    <text x="${g2W - g2R}" y="16" text-anchor="end" font-size="9.3" font-weight="700">
      <tspan fill="#1d4ed8">━ dF/dy (N/m)</tspan>
      <tspan fill="#059669" dx="10">┈ q_lokal/q∞</tspan>
    </text>
    <rect x="${xWs(-0.36).toFixed(1)}" y="${g2T}" width="${(xWs(0.36) - xWs(-0.36)).toFixed(1)}" height="${g2PH}" fill="#fef3c7" fill-opacity="0.55"/>
    <text x="${xWs(0).toFixed(1)}" y="34" text-anchor="middle" font-size="8.6" font-weight="700" fill="#92400e">Zon Cabin Wake (Tengah Bumbung)</text>
    ${[0, 0.25, 0.5, 0.75, 1.0].map((f) => `
      <line x1="${g2L}" y1="${(g2T + g2PH * (1 - f)).toFixed(1)}" x2="${g2W - g2R}" y2="${(g2T + g2PH * (1 - f)).toFixed(1)}" stroke="#e2e8f0"/>
      <text x="${g2L - 7}" y="${(g2T + g2PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.2" fill="#1d4ed8">${Math.round(maxDFdy * f)}</text>
      <text x="${g2W - g2R + 7}" y="${(g2T + g2PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="start" font-size="9.2" fill="#059669">${(f * 100).toFixed(0)}%</text>
    `).join('')}
    ${[-1, -0.5, 0, 0.5, 1].map((yn) => `
      <line x1="${xWs(yn).toFixed(1)}" y1="${g2T}" x2="${xWs(yn).toFixed(1)}" y2="${g2T + g2PH}" stroke="#e2e8f0"/>
      <text x="${xWs(yn).toFixed(1)}" y="${g2T + g2PH + 14}" text-anchor="middle" font-size="9.2" fill="#475569">${Math.round(yn * p.wingSpan / 2)} mm</text>
    `).join('')}
    <path d="${wingLoadPath}" fill="none" stroke="${res.components.wing.stalled ? '#dc2626' : '#1d4ed8'}" stroke-width="2.5"/>
    <path d="${wingWakePath}" fill="none" stroke="#059669" stroke-width="2" stroke-dasharray="4,3"/>
    <text x="${g2L + g2PW / 2}" y="${g2H - 4}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#334155">Kedudukan Rentang Sayap Belakang (y dari Pusat Kereta, mm)</text>
    <text x="14" y="${g2T + g2PH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${g2T + g2PH / 2})">dF/dy (N/m)</text>
    <text x="${g2W - 12}" y="${g2T + g2PH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#059669" transform="rotate(90 ${g2W - 12} ${g2T + g2PH / 2})">q_lokal / q∞</text>
  </svg>` : `<div class="warn-box">Rear Wing tidak dipasang (Mod Baseline) — Graf taburan beban sayap 16-stesen tidak aktif.</div>`;

  // =========================================================================
  // GRAF 3: SPEED SWEEP (60-300 KM/J)
  // =========================================================================
  const g3W = 820, g3H = 215, g3L = 56, g3R = 54, g3T = 30, g3B = 32;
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
    <text x="${g3L}" y="16" font-size="10.4" font-weight="700" fill="#0f172a">Graf 3: Lengkung Speed Sweep (60–300 km/j) — Hukum Kuadratik (F ∝ V²) &amp; Mampatan Ride Height</text>
    <text x="${g3W - g3R}" y="16" text-anchor="end" font-size="9.3" font-weight="700">
      <tspan fill="#1d4ed8">━ Downforce (N)</tspan>
      <tspan fill="#ea580c" dx="10">┅ Drag (N)</tspan>
      <tspan fill="#059669" dx="10">━ h_f Dinamik (mm)</tspan>
    </text>
    ${[0, 0.25, 0.5, 0.75, 1.0].map((f) => `
      <line x1="${g3L}" y1="${(g3T + g3PH * (1 - f)).toFixed(1)}" x2="${g3W - g3R}" y2="${(g3T + g3PH * (1 - f)).toFixed(1)}" stroke="#e2e8f0"/>
      <text x="${g3L - 7}" y="${(g3T + g3PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.2" fill="#1d4ed8">${Math.round(maxForce * f)}</text>
      <text x="${g3W - g3R + 7}" y="${(g3T + g3PH * (1 - f) + 3.5).toFixed(1)}" text-anchor="start" font-size="9.2" fill="#059669">${Math.round(140 * f)}</text>
    `).join('')}
    ${[60, 120, 180, 240, 300].map((spd) => `
      <line x1="${xSp(spd).toFixed(1)}" y1="${g3T}" x2="${xSp(spd).toFixed(1)}" y2="${g3T + g3PH}" stroke="#e2e8f0"/>
      <text x="${xSp(spd).toFixed(1)}" y="${g3T + g3PH + 14}" text-anchor="middle" font-size="9.2" fill="#475569">${spd} km/j</text>
    `).join('')}
    <line x1="${g3L}" y1="${yRh(38).toFixed(1)}" x2="${g3W - g3R}" y2="${yRh(38).toFixed(1)}" stroke="#dc2626" stroke-dasharray="5,3" stroke-width="1.2"/>
    <text x="${g3L + 6}" y="${(yRh(38) - 4).toFixed(1)}" font-size="8.6" font-weight="700" fill="#dc2626">Had Choking Splitter (38 mm)</text>
    <line x1="${xCurSpd.toFixed(1)}" y1="${g3T}" x2="${xCurSpd.toFixed(1)}" y2="${g3T + g3PH}" stroke="#0f172a" stroke-dasharray="4,3" stroke-width="1.4"/>
    <path d="${dfSwPath}" fill="none" stroke="#1d4ed8" stroke-width="2.5"/>
    <path d="${drSwPath}" fill="none" stroke="#ea580c" stroke-width="2" stroke-dasharray="5,3"/>
    <path d="${rhSwPath}" fill="none" stroke="#059669" stroke-width="2.2"/>
    <circle cx="${xCurSpd.toFixed(1)}" cy="${yF(res.totalDownforce).toFixed(1)}" r="4.5" fill="#1d4ed8" stroke="#fff" stroke-width="1.5"/>
    <text x="${(xCurSpd - 6).toFixed(1)}" y="${g3T + 14}" text-anchor="end" font-size="9.0" font-weight="700" fill="#0f172a">Ujian (${p.speedKmh} km/j)</text>
    <text x="${g3L + g3PW / 2}" y="${g3H - 4}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#334155">Kelajuan Kereta (km/j)</text>
    <text x="14" y="${g3T + g3PH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#1d4ed8" transform="rotate(-90 14 ${g3T + g3PH / 2})">Daya (N)</text>
    <text x="${g3W - 12}" y="${g3T + g3PH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#059669" transform="rotate(90 ${g3W - 12} ${g3T + g3PH / 2})">h_f Dinamik (mm)</text>
  </svg>`;

  // =========================================================================
  // GRAF 4: GRADIEN BAWAH-KEMUDI K_us(V) (60 - 300 KM/J)
  // =========================================================================
  const g4W = 820, g4H = 208, g4L = 56, g4R = 26, g4T = 30, g4B = 32;
  const g4PW = g4W - g4L - g4R, g4PH = g4H - g4T - g4B;
  const xK = (spd) => g4L + ((spd - 60) / 240) * g4PW;
  const g4Max = Math.max(0.85, Math.ceil((Math.max(res.kusCurrent, ...res.kusCurve.map((pt) => pt.kus)) + 0.15) * 5) / 5);
  const g4Min = Math.min(-0.55, Math.floor((Math.min(res.kusCurrent, ...res.kusCurve.map((pt) => pt.kus)) - 0.10) * 5) / 5);
  const yK = (k) => g4T + ((g4Max - Math.max(g4Min, Math.min(g4Max, k))) / (g4Max - g4Min)) * g4PH;
  const yK0 = yK(0);
  const kusPath = res.kusCurve.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xK(pt.speedKmh).toFixed(1)},${yK(pt.kus).toFixed(1)}`).join(' ');
  const kusStroke = res.kusCurrent < 0 ? '#dc2626' : '#059669';

  const graf4SVG = `<svg viewBox="0 0 ${g4W} ${g4H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="${g4L}" y="16" font-size="10.4" font-weight="700" fill="#0f172a">Graf 4: Gradien Bawah-Kemudi K_us(V) pada ${(res.kusAyRef ?? 1.0).toFixed(2)}G (60–300 km/j) — LLTD (ARB), Aero Balance &amp; Tayar MF 5.2</text>
    <rect x="${g4L}" y="${g4T}" width="${g4PW}" height="${(yK0 - g4T).toFixed(1)}" fill="#ecfdf5" fill-opacity="0.55"/>
    <rect x="${g4L}" y="${yK0.toFixed(1)}" width="${g4PW}" height="${(g4T + g4PH - yK0).toFixed(1)}" fill="#fef2f2" fill-opacity="0.65"/>
    ${[g4Max * 0.75, g4Max * 0.35, 0.0, g4Min * 0.65].map((v) => `
      <line x1="${g4L}" y1="${yK(v).toFixed(1)}" x2="${g4W - g4R}" y2="${yK(v).toFixed(1)}" stroke="${Math.abs(v) < 1e-6 ? '#334155' : '#e2e8f0'}" stroke-dasharray="${Math.abs(v) < 1e-6 ? '5,3' : ''}" stroke-width="${Math.abs(v) < 1e-6 ? '1.4' : '1'}"/>
      <text x="${g4L - 7}" y="${(yK(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.2" fill="#475569">${v >= 0 ? '+' : ''}${v.toFixed(1)}</text>
    `).join('')}
    ${[60, 120, 180, 240, 300].map((spd) => `
      <line x1="${xK(spd).toFixed(1)}" y1="${g4T}" x2="${xK(spd).toFixed(1)}" y2="${g4T + g4PH}" stroke="#e2e8f0"/>
      <text x="${xK(spd).toFixed(1)}" y="${g4T + g4PH + 14}" text-anchor="middle" font-size="9.2" fill="#475569">${spd} km/j</text>
    `).join('')}
    <text x="${g4L + 8}" y="${g4T + 14}" font-size="8.8" font-weight="700" fill="#047857">Zon Understeer Stabil (+K_us)</text>
    <text x="${g4L + 8}" y="${g4T + g4PH - 6}" font-size="8.8" font-weight="700" fill="#b91c1c">Zon Oversteer Aerodinamik (−K_us)</text>
    <path d="${kusPath}" fill="none" stroke="${kusStroke}" stroke-width="2.6"/>
    ${res.vCrossKmh ? `<circle cx="${xK(res.vCrossKmh).toFixed(1)}" cy="${yK0.toFixed(1)}" r="4.5" fill="#dc2626"/><text x="${xK(res.vCrossKmh).toFixed(1)}" y="${(yK0 - 8).toFixed(1)}" text-anchor="middle" font-size="9.0" font-weight="700" fill="#dc2626">V_cross = ${res.vCrossKmh.toFixed(0)} km/j</text>` : ''}
    <circle cx="${xK(Math.max(60, Math.min(300, p.speedKmh))).toFixed(1)}" cy="${yK(res.kusCurrent).toFixed(1)}" r="4.8" fill="${kusStroke}" stroke="#fff" stroke-width="1.5"/>
    <text x="${g4L + g4PW / 2}" y="${g4H - 4}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#334155">Kelajuan Kereta (km/j) — K_us Semasa: ${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)} deg/g</text>
    <text x="14" y="${g4T + g4PH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#334155" transform="rotate(-90 14 ${g4T + g4PH / 2})">K_us (deg/g)</text>
  </svg>`;

  // =========================================================================
  // GRAF 5A / 5B / 5C: SURIHAN HALAJU 3-FASA TRIO LITAR ASIA v(s) (820 x 192 px)
  // =========================================================================
  const buildReportSpeedTraceSVG = (tr, tagTitle) => {
    if (!tr || !tr.trace || tr.trace.length < 2) return '';
    const W = 820, H = 192, padL = 52, padR = 22, padT = 30, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const L = tr.lengthM;
    const vMin = 40, vMax = 320;
    const xM = (s) => padL + (Math.max(0, Math.min(L, s)) / L) * plotW;
    const yM = (v) => padT + ((vMax - Math.max(vMin, Math.min(vMax, v))) / (vMax - vMin)) * plotH;

    const pCols = { accel: '#059669', coast: '#d97706', brake: '#dc2626', corner: '#1d4ed8' };
    const pts = tr.trace;
    const paths = [];
    let curPh = pts[1].phase;
    let dArr = [`M${xM(pts[0].s).toFixed(1)},${yM(pts[0].vKmh).toFixed(1)}`];
    for (let i = 1; i < pts.length; i++) {
      const pt = pts[i];
      if (pt.phase !== curPh) {
        paths.push(`<path d="${dArr.join(' ')}" fill="none" stroke="${pCols[curPh] || '#1d4ed8'}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`);
        curPh = pt.phase;
        const prev = pts[i - 1];
        dArr = [`M${xM(prev.s).toFixed(1)},${yM(prev.vKmh).toFixed(1)}`, `L${xM(pt.s).toFixed(1)},${yM(pt.vKmh).toFixed(1)}`];
      } else {
        dArr.push(`L${xM(pt.s).toFixed(1)},${yM(pt.vKmh).toFixed(1)}`);
      }
    }
    paths.push(`<path d="${dArr.join(' ')}" fill="none" stroke="${pCols[curPh] || '#1d4ed8'}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`);

    // Garis grid halaju
    const yGrid = [80, 140, 200, 260, 320].map((v) => `
      <line x1="${padL}" y1="${yM(v).toFixed(1)}" x2="${W - padR}" y2="${yM(v).toFixed(1)}" stroke="#e2e8f0" stroke-width="0.9"/>
      <text x="${padL - 7}" y="${(yM(v) + 3.2).toFixed(1)}" text-anchor="end" font-size="9" fill="#475569">${v}</text>
    `).join('');

    // Garis sempadan 3 Sektor (1/3 & 2/3)
    const secLines = [1 / 3, 2 / 3].map((f, idx) => `
      <line x1="${xM(L * f).toFixed(1)}" y1="${padT}" x2="${xM(L * f).toFixed(1)}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-dasharray="4,3" stroke-width="1"/>
      <text x="${(xM(L * f) - 4).toFixed(1)}" y="${padT + 11}" text-anchor="end" font-size="8.2" font-weight="700" fill="#94a3b8">S${idx + 1} | S${idx + 2}</text>
    `).join('');

    // Mercu tanda semua selekoh litar
    const lmSVG = (tr.landmarks || []).map((lm) => {
      const mx = xM(lm.s);
      return `
        <line x1="${mx.toFixed(1)}" y1="${padT + plotH}" x2="${mx.toFixed(1)}" y2="${padT + plotH + 4}" stroke="#64748b" stroke-width="1"/>
        <text x="${mx.toFixed(1)}" y="${padT + plotH + 14}" text-anchor="middle" font-size="8.3" font-weight="700" fill="#334155">${lm.name}</text>
      `;
    }).join('');

    const px = xM(tr.vPeakS);
    const py = yM(tr.vPeakKmh);
    const pt = tr.phaseTimes;
    const secStrip = (tr.sectors || []).map((s) => `<strong>${s.id}:</strong> ${s.sec.toFixed(2)}s`).join(' &nbsp;·&nbsp; ');

    return `
    <div class="svg-wrap">
      <svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
        <text x="${padL}" y="17" font-size="10.2" font-weight="700" fill="#0f172a">${tagTitle}: ${tr.name} (${(L / 1000).toFixed(2)} km) — Masa: ${tr.formatted}</text>
        <text x="${W - padR}" y="17" text-anchor="end" font-size="9.1" font-weight="700">
          <tspan fill="#059669">━ Pecut (${pt.accelPct.toFixed(0)}%)</tspan>
          ${pt.coastPct > 0.4 ? `<tspan fill="#d97706" dx="8">━ Luncur (${pt.coastPct.toFixed(0)}%)</tspan>` : ''}
          <tspan fill="#dc2626" dx="8">━ Brek (${pt.brakePct.toFixed(0)}%)</tspan>
          <tspan fill="#1d4ed8" dx="8">━ Selekoh (${pt.cornerPct.toFixed(0)}%)</tspan>
        </text>
        ${yGrid}
        ${secLines}
        ${paths.join('')}
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="#0f172a" stroke="#fff" stroke-width="1.4"/>
        <text x="${Math.min(W - padR - 4, px + 7).toFixed(1)}" y="${Math.max(padT + 10, py - 5).toFixed(1)}" font-size="8.8" font-weight="700" fill="#0f172a">V_peak ${tr.vPeakKmh.toFixed(1)} km/j</text>
        ${lmSVG}
        <text x="${padL}" y="${H - 5}" text-anchor="start" font-size="8.3" fill="#64748b">0.00 km (Lurus Utama)</text>
        <text x="${W - padR}" y="${H - 5}" text-anchor="end" font-size="8.3" fill="#64748b">${(L / 1000).toFixed(2)} km</text>
        <text x="14" y="${padT + plotH / 2}" text-anchor="middle" font-size="9.4" font-weight="700" fill="#334155" transform="rotate(-90 14 ${padT + plotH / 2})">Halaju (km/j)</text>
      </svg>
      <div class="trace-meta">
        <span><strong>Fasa:</strong> Pecut ${pt.accelSec.toFixed(1)}s${pt.coastSec > 0.1 ? ` · Luncur ${pt.coastSec.toFixed(1)}s` : ''} · Selekoh ${pt.cornerSec.toFixed(1)}s · Brek ${pt.brakeSec.toFixed(1)}s &nbsp;|&nbsp; <strong>Tenaga:</strong> Brek ${(tr.brakeEnergyMJ || 0).toFixed(1)} MJ · Enjin ${(tr.engineEnergyMJ || 0).toFixed(1)} MJ</span>
        <span>${secStrip}</span>
      </div>
    </div>`;
  };

  const trioTracesHTML = res.virtualLaps ? [
    buildReportSpeedTraceSVG(res.virtualLaps.fuji, 'Graf 5A'),
    buildReportSpeedTraceSVG(res.virtualLaps.sepang, 'Graf 5B'),
    buildReportSpeedTraceSVG(res.virtualLaps.suzuka, 'Graf 5C')
  ].join('') : '';

  // =========================================================================
  // JADUAL 16-STESEN REAR WING (BAHAN TAMBAHAN — BAHAGIAN 5)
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
  // SIMULASI TAMBAHAN "WHAT-IF TRADE-OFF" (MENGEKALKAN MOD isWindTunnel SAMA!)
  // =========================================================================
  const wtOpt = { isWindTunnel: res.isWindTunnel };
  const whatIfCases = p.wingEnabled ? [
    { label: 'Keraskan Spring +30% (k_f & k_r)', r: solveCarAero({ ...p, springFrontCorner: Math.min(240, Math.round(p.springFrontCorner * 1.3)), springRearCorner: Math.min(240, Math.round(p.springRearCorner * 1.3)) }, wtOpt) },
    { label: 'Tambah +5° Sudut Rear Wing', r: solveCarAero({ ...p, wingAoA: Math.min(24, p.wingAoA + 5), drsActive: false, airbrakeActive: false }, wtOpt) },
    { label: 'Tambah +5° Sudut Rear Diffuser', r: solveCarAero({ ...p, diffuserAngle: Math.min(24, p.diffuserAngle + 5) }, wtOpt) },
    { label: 'Aktifkan DRS (-12° Flap Sayap)', r: solveCarAero({ ...p, drsActive: true, airbrakeActive: false }, wtOpt) }
  ] : [
    { label: 'Keraskan Spring +30% (k_f & k_r)', r: solveCarAero({ ...p, springFrontCorner: Math.min(240, Math.round(p.springFrontCorner * 1.3)), springRearCorner: Math.min(240, Math.round(p.springRearCorner * 1.3)) }, wtOpt) },
    { label: 'Tambah Front Splitter (+115 mm)', r: solveCarAero({ ...p, splitterLength: Math.min(180, p.splitterLength + 115) }, wtOpt) },
    { label: 'Tambah Rear Diffuser (+8° & 4 Strakes)', r: solveCarAero({ ...p, diffuserAngle: Math.min(24, p.diffuserAngle + 8), diffuserStrakes: 4 }, wtOpt) },
    { label: 'Pasang Rear Wing GT3 (NACA 4412, 9°)', r: solveCarAero({ ...p, wingEnabled: true, wingProfile: 'naca4412', wingAoA: 9.0, drsActive: false, airbrakeActive: false }, wtOpt) }
  ];

  // =========================================================================
  // AUDIT NIAT REKA BENTUK VS REALITI FIZIK (4 KAD AUTOMATIK)
  // =========================================================================
  const auditCards = [];
  if (res.balanceMode === 'net_lift') {
    auditCards.push({ ok: false, title: `Daya Angkat Bersih / Net Lift (${res.totalDownforce.toFixed(0)} N)`, body: 'Tanpa racing kit aktif, badan kereta menjana lift bersih (L/D negatif) yang mengurangkan cengkaman tayar pada kelajuan tinggi.' });
  } else if (!res.aeroBalanceValid) {
    auditCards.push({ ok: false, title: `Imbangan Gandar Bercanggah (${res.aeroBalanceLabel})`, body: `Satu gandar mengalami lift manakala satu lagi menekan (Depan ${res.F_df_front.toFixed(0)} N, Belakang ${res.F_df_rear.toFixed(0)} N). Berbahaya pada kelajuan tinggi.` });
  } else if (res.aeroBalanceFrontPct >= 40 && res.aeroBalanceFrontPct <= 50.5 && res.totalDownforce > 200) {
    auditCards.push({ ok: true, title: `Imbangan Aero Seimbang (${res.aeroBalanceLabel})`, body: 'Pusat Tekanan (CoP) berada sedikit di belakang CoG (47.0% WB dari hadapan = 53% berat hadapan), memberi kestabilan selekoh laju.' });
  } else {
    auditCards.push({ ok: false, title: `Amaran Imbangan Aero (${res.balanceVerdict})`, body: `Agihan ${res.aeroBalanceLabel} terkeluar daripada zon ideal GT3 (41%–50% F). Laras nisbah Front Splitter vs Rear Wing.` });
  }

  if (res.components.diffuser.stalled) {
    auditCards.push({ ok: false, title: `Diffuser Mengalami Stall (${p.diffuserAngle.toFixed(1)}°)`, body: 'Sudut pengembangan terlalu curam menyebabkan pemisahan lapisan sempadan. Turunkan ke 10°–13.5° atau tambah strakes.' });
  } else {
    auditCards.push({ ok: true, title: `Aliran Venturi Diffuser Cekap (${p.diffuserAngle.toFixed(1)}°)`, body: `Dengan ${p.diffuserStrakes} strakes penyekat pusaran tayar belakang, diffuser menyumbang ${res.components.diffuser.df.toFixed(0)} N pada seretan sangat rendah.` });
  }

  if (res.porpoisingRisk || res.components.splitter.choked) {
    auditCards.push({ ok: false, title: `Risiko Choking / Porpoising (h_f = ${res.hf_dyn_mm.toFixed(1)} mm)`, body: 'Mampatan suspensi merendahkan splitter di bawah 38 mm. Naikkan front ride height statik atau kekakuan spring hadapan.' });
  } else if (res.brakingZoneChokeRisk) {
    auditCards.push({ ok: false, title: `Amaran Choking Zon Brek (h_f,brek = ${res.hf_brake_check_mm.toFixed(1)} mm)`, body: `Garis lurus selamat (${res.hf_dyn_mm.toFixed(1)} mm), tetapi brek keras 1.4G @ 200 km/j memampatkan hidung di bawah 38 mm.` });
  } else {
    auditCards.push({ ok: true, title: `Platform Splitter & Zon Brek Selamat (h_f = ${res.hf_dyn_mm.toFixed(1)} mm)`, body: `Ketinggian dinamik dan zon brek 1.4G (${res.hf_brake_check_mm.toFixed(1)} mm) kedua-duanya kekal selamat di atas ambang choking 38 mm.` });
  }

  if (p.wingEnabled && res.components.wing.stalled) {
    auditCards.push({ ok: false, title: `Rear Wing Stall (α = ${res.components.wing.effAoA.toFixed(1)}°)`, body: `Melepasi had kritikal ${prof.name}. Seretan melonjak tanpa tambahan downforce yang berbaloi.` });
  } else {
    auditCards.push({ ok: true, title: `Integrasi Rear Wing & Upwash (+${(res.components.wing.upwashBoost * 100).toFixed(0)}%)`, body: p.wingEnabled ? `Pylon ${p.wingHeight} mm dan endplate saiz ${p.endplateSize} mengurangkan cabin wake serta membantu menyedut aliran keluar diffuser.` : 'Sayap belakang dimatikan untuk ujian perbandingan baseline.' });
  }

  const pinBal = res.aeroBalanceValid ? Math.max(2, Math.min(98, res.aeroBalanceFrontPct)) : 50;
  const pinLD = Math.max(2, Math.min(98, (res.ldRatio / 4.5) * 100));
  const pinDiff = Math.max(2, Math.min(98, (p.diffuserAngle / 22) * 100));
  const pinRh = Math.max(2, Math.min(98, ((res.hf_dyn_mm - 20) / 100) * 100));

  const statusBadge = res.status === 'ok'
    ? '<span style="color:#059669">✓ SEIMBANG</span>'
    : res.status === 'warn'
    ? '<span style="color:#d97706">⚠ PERHATIAN</span>'
    : '<span style="color:#dc2626">✕ KRITIKAL</span>';

  const uPct = Math.round(res.underbodySharePct);
  const upPct = Math.max(0, 100 - uPct);
  const srcRatio = (res.dfUnderbody + res.dfUpper) > 20 ? `${uPct}:${upPct}` : 'Base';
  const rTextFull = Number.isFinite(dyn.turnRadius_m) ? `R = ${Math.round(dyn.turnRadius_m)} m` : 'Garis Lurus';

  const html = `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Perbandingan Simulasi GT3 — ${cfgCode}</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #1e293b; max-width: 980px; margin: 18px auto; padding: 0 22px 48px; line-height: 1.5; background: #fff; font-size: 12.4px; }
    .hero { background: linear-gradient(135deg, #0f172a, #1d4ed8); color: #fff; border-radius: 12px; padding: 18px 22px; margin-bottom: 14px; }
    .hero h1 { font-size: 19px; margin: 0 0 6px; color: #fff; }
    .hero .meta { font-size: 11.6px; color: #dbeafe; margin: 0; line-height: 1.6; }
    .mode-pill { display: inline-block; padding: 1px 8px; border-radius: 99px; font-size: 10.5px; font-weight: 800; vertical-align: middle; margin-left: 4px; }
    .print-btn { float: right; background: #fff; color: #1d4ed8; border: none; padding: 7px 13px; border-radius: 6px; font-weight: 800; cursor: pointer; font-size: 11.8px; }
    .print-btn:hover { background: #eff6ff; }
    .kpi-grid-8 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; }
    .kpi-card .k-lbl { font-size: 9.8px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.3px; }
    .kpi-card .k-val { font-size: 14.5px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    .kpi-card .k-sub { font-size: 10px; color: #475569; margin-top: 1px; font-family: Consolas, monospace; }
    h2 { font-size: 13.2px; margin-top: 20px; padding-bottom: 4px; border-bottom: 2px solid #2563eb; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.4px; display: flex; align-items: center; justify-content: space-between; }
    .sec-badge { font-size: 9.5px; font-weight: 800; padding: 2px 7px; border-radius: 99px; background: #e0e7ff; color: #3730a3; letter-spacing: 0.3px; }
    .sec-badge-opt { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
    h3 { font-size: 12.2px; margin: 12px 0 5px; color: #0f172a; }
    p { margin: 4px 0 8px; }
    ul, ol { margin: 4px 0 9px; padding-left: 20px; }
    li { margin-bottom: 3.5px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11.2px; }
    th, td { border: 1px solid #cbd5e1; padding: 4.5px 7px; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .param-table td:first-child { color: #475569; width: 54%; }
    .param-table td:last-child { font-family: Consolas, 'Courier New', monospace; font-weight: 700; color: #0f172a; width: 46%; }
    .param-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; }
    .param-box h4 { margin: 0 0 5px; font-size: 11.2px; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.3px; }
    .row-peak td { background: #eff6ff !important; font-weight: 600; }
    .row-stall td { background: #fef2f2 !important; }
    .row-sum td { background: #f1f5f9 !important; font-weight: 800; border-top: 2px solid #64748b; }
    .micro-wrap { position: relative; background: #f1f5f9; border-radius: 3px; padding: 1px 5px; overflow: hidden; }
    .micro-bar { position: absolute; left: 0; top: 0; bottom: 0; background: #bfdbfe; z-index: 0; }
    .micro-wrap span { position: relative; z-index: 1; font-weight: 700; color: #0f172a; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 12px; }
    .card h4 { margin: 0 0 4px; font-size: 12px; color: #1d4ed8; }
    .gauge-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
    .gauge-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 11px; }
    .gauge-head { display: flex; justify-content: space-between; font-size: 11.2px; margin-bottom: 5px; }
    .gauge-bar { position: relative; height: 9px; border-radius: 99px; }
    .gauge-pin { position: absolute; top: -3px; width: 4px; height: 15px; background: #0f172a; border: 1.5px solid #fff; border-radius: 2px; transform: translateX(-50%); }
    .gauge-hint { font-size: 9.8px; color: #64748b; margin-top: 4px; }
    .bridge { font-style: italic; color: #475569; border-left: 3px solid #94a3b8; padding-left: 10px; margin: 6px 0 10px; font-size: 11.7px; }
    .intent-box { background: linear-gradient(135deg, #eff6ff, #f8fafc); border: 1.5px solid #93c5fd; border-left: 5px solid #1d4ed8; border-radius: 8px; padding: 10px 13px; margin: 8px 0 10px; font-size: 11.8px; }
    .read-box { background: #eff6ff; border-left: 4px solid #2563eb; padding: 6px 11px; border-radius: 6px; margin: 3px 0 10px; font-size: 11.2px; color: #1e3a8a; }
    .card-bad { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 9px 12px; }
    .card-bad h4 { margin: 0 0 3px; font-size: 11.8px; color: #b91c1c; }
    .card-good { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 9px 12px; }
    .card-good h4 { margin: 0 0 3px; font-size: 11.8px; color: #047857; }
    .hero-actions { float: right; display: flex; gap: 6px; }
    .print-btn-sec { background: rgba(255,255,255,0.16); color: #fff; border: 1px solid rgba(255,255,255,0.35); padding: 7px 11px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 11.2px; }
    .print-btn-sec:hover { background: rgba(255,255,255,0.28); }
    .trace-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; background: #f8fafc; border: 1px solid #cbd5e1; border-top: none; border-radius: 0 0 8px 8px; padding: 5px 10px; margin-top: -5px; margin-bottom: 10px; font-size: 10.6px; color: #334155; font-family: Consolas, monospace; }
    .sec-acc { margin-top: 14px; border: 1.5px solid #cbd5e1; border-radius: 10px; background: #fff; padding: 10px 14px; }
    .sec-acc > summary { cursor: pointer; font-weight: 800; font-size: 12.6px; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.35px; list-style: none; display: flex; justify-content: space-between; align-items: center; }
    .sec-acc > summary::-webkit-details-marker { display: none; }
    .sec-acc > summary::after { content: "▸ Klik untuk Buka"; font-size: 10.6px; font-weight: 700; color: #64748b; text-transform: none; background: #f1f5f9; padding: 2px 8px; border-radius: 99px; border: 1px solid #cbd5e1; }
    .sec-acc[open] > summary { padding-bottom: 7px; margin-bottom: 8px; border-bottom: 2px solid #2563eb; }
    .sec-acc[open] > summary::after { content: "▾ Tutup"; }
    .do-dont-acc { margin-top: 12px; border: 1.5px solid #cbd5e1; border-radius: 10px; background: #f8fafc; padding: 9px 13px; }
    .do-dont-acc summary { cursor: pointer; font-weight: 800; font-size: 12px; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.3px; list-style: none; display: flex; justify-content: space-between; align-items: center; }
    .do-dont-acc summary::-webkit-details-marker { display: none; }
    .do-dont-acc summary::after { content: "▸ Klik untuk Buka / Tutup"; font-size: 10.6px; font-weight: 700; color: #64748b; text-transform: none; }
    .do-dont-acc[open] summary::after { content: "▾ Tutup"; }
    .calc-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-top: 7px; font-size: 11.8px; }
    .study-box { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 10px 14px; margin-top: 8px; font-size: 11.8px; }
    .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 700; color: #0f172a; background: #e2e8f0; padding: 1px 4px; border-radius: 3px; }
    .ok-box { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 7px 11px; border-radius: 6px; font-weight: 600; margin-top: 6px; font-size: 11.6px; }
    .warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 7px 11px; border-radius: 6px; font-weight: 600; margin-top: 6px; font-size: 11.6px; }
    .err-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 7px 11px; border-radius: 6px; font-weight: 600; margin-top: 6px; font-size: 11.6px; }
    .info-box { background: #f0f9ff; border: 1px solid #bae6fd; color: #075985; padding: 7px 11px; border-radius: 6px; font-weight: 600; margin-top: 6px; font-size: 11.6px; }
    .tag-ok { background: #dcfce7; color: #166534; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.2px; }
    .tag-peak { background: #dbeafe; color: #1d4ed8; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.2px; }
    .tag-warn { background: #fee2e2; color: #991b1b; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 10.2px; }
    .svg-wrap { margin: 8px 0; break-inside: avoid; }
    .page-break { page-break-before: always; }
    @media print {
      .print-btn, .print-btn-sec, .hero-actions { display: none; }
      body { margin: 0; padding: 0; font-size: 10pt; }
      .hero { background: #0f172a !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .gauge-bar, .micro-bar, .row-peak td, .row-stall td, .read-box, .intent-box, .card-bad, .card-good, .param-box, .kpi-card { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .card, .calc-box, .study-box, .svg-wrap, .param-box { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <!-- PENGEPALA EKSEKUTIF -->
  <div class="hero">
    <div class="hero-actions">
      <button class="print-btn-sec" id="toggle-all-acc" onclick="(function(b){const ds=document.querySelectorAll('details.sec-acc, details.do-dont-acc');const anyClosed=Array.from(ds).some(d=>!d.open);ds.forEach(d=>d.open=anyClosed);b.textContent=anyClosed?'Tutup Rujukan (Bhg 5–7)':'Buka Semua Rujukan (Bhg 5–7)';})(this)">Buka Semua Rujukan (Bhg 5–7)</button>
      <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
    </div>
    <h1>Laporan Perbandingan &amp; Kejuruteraan Simulasi — BNR34 GT3</h1>
    <p class="meta">
      Kod: <strong>${cfgCode}</strong> &nbsp;|&nbsp; Dijana: ${new Date().toLocaleString('ms-MY')} &nbsp;|&nbsp;
      Mod Penyelesai: <span class="mode-pill" style="${modePillStyle}">${modeLabel}</span><br/>
      Senario: <strong>${sc.label}</strong> (${dyn.modeLabel}) &nbsp;|&nbsp; Permukaan: <strong>${surfLabel}</strong> &nbsp;|&nbsp; ABS: <strong>${p.absEnabled ? 'ON (GT3 4-Saluran)' : 'OFF (Mekanikal)'}</strong>
    </p>
  </div>

  <!-- 8 KAD RINGKASAN KPI TETAP (UNTUK PERBANDINGAN PANTAS SEBELAH-MENYEBELAH) -->
  <div class="kpi-grid-8">
    <div class="kpi-card">
      <div class="k-lbl">Downforce (Lantai:Atas)</div>
      <div class="k-val">${res.downforceKgf.toFixed(0)} kgf</div>
      <div class="k-sub">${res.totalDownforce.toFixed(0)} N · ${srcRatio}</div>
    </div>
    <div class="kpi-card">
      <div class="k-lbl">Drag &amp; Pekali C<sub>D</sub></div>
      <div class="k-val">${res.totalDrag.toFixed(0)} N</div>
      <div class="k-sub">C_D = ${res.totalCd.toFixed(3)} · C_DF = ${res.totalCdf.toFixed(3)}</div>
    </div>
    <div class="kpi-card">
      <div class="k-lbl">Nisbah Kecekapan L/D</div>
      <div class="k-val">${res.ldRatio.toFixed(2)}</div>
      <div class="k-sub">Lantai ${res.underbodyLD.toFixed(1)} · Atas ${res.upperLD.toFixed(1)}</div>
    </div>
    <div class="kpi-card">
      <div class="k-lbl">Aero Balance / CoP</div>
      <div class="k-val" style="font-size:${res.aeroBalanceValid ? '14.5px' : '11.5px'}">${res.aeroBalanceLabel}</div>
      <div class="k-sub">${res.aeroBalanceValid ? `CoP ${res.copFromFrontPct.toFixed(1)}% vs CoG 47%` : 'Imbangan Tak Sah'}</div>
    </div>
    <div class="kpi-card">
      <div class="k-lbl">Gradien K<sub>us</sub> &amp; V<sub>cross</sub></div>
      <div class="k-val" style="color:${res.kusCurrent < 0 ? '#dc2626' : '#059669'}">${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)} °/g</div>
      <div class="k-sub">${res.vCrossKmh ? `V_cross ${res.vCrossKmh.toFixed(0)} km/j` : 'Stabil (Tiada V_cross)'}</div>
    </div>
    <div class="kpi-card">
      <div class="k-lbl">h<sub>f</sub> / h<sub>r</sub> Dinamik &amp; Rake</div>
      <div class="k-val">${res.hf_dyn_mm.toFixed(1)} / ${res.hr_dyn_mm.toFixed(1)} mm</div>
      <div class="k-sub">Rake ${res.rakeDeg >= 0 ? '+' : ''}${res.rakeDeg.toFixed(2)}° · Brek ${res.hf_brake_check_mm.toFixed(0)}mm</div>
    </div>
    <div class="kpi-card">
      <div class="k-lbl">Selekoh 80 / 200 &amp; V<sub>max</sub></div>
      <div class="k-val">${res.corneringG80.toFixed(2)} / ${res.corneringG200.toFixed(2)} G</div>
      <div class="k-sub">V_max ${res.vMaxKmh.toFixed(0)} km/j · Brek ${res.brakingDist200to80_m.toFixed(1)}m</div>
    </div>
    <div class="kpi-card">
      <div class="k-lbl">Status &amp; Regim Manuver</div>
      <div class="k-val" style="font-size:12px;">${statusBadge}</div>
      <div class="k-sub">${dyn.handlingState.split(' (')[0]} · β ${dyn.bodySlipAngleDeg >= 0 ? '+' : ''}${dyn.bodySlipAngleDeg.toFixed(1)}°</div>
    </div>
  </div>

  <!-- =========================================================================
       BAHAGIAN 1: LEMBARAN PENUH PARAMETER INPUT (KESEMUA 29+ SLIDER & TOGOL)
       ========================================================================= -->
  <h2><span>1. Lembaran Penuh Parameter Input (Semua Slider &amp; Togol) &amp; Skematik 2D</span><span class="sec-badge">TERAS PERBANDINGAN</span></h2>
  <p class="bridge">Kesemua tetapan input daripada Tab 1 hingga Tab 4 direkodkan pada baris tetap di bawah bagi memudahkan perbandingan tepat antara dua atau lebih laporan simulasi.</p>

  <div class="grid-2">
    <!-- 1A. Racing Kit Aerodinamik (Tab 1) -->
    <div class="param-box">
      <h4>1A. Racing Kit Aerodinamik (Tab 1 — 16 Tetapan)</h4>
      <table class="param-table">
        <tr><td>Unjuran Front Splitter</td><td>${p.splitterLength} mm</td></tr>
        <tr><td>Front Ride Height (Statik → Dinamik)</td><td>${p.frontRideHeight} mm → ${res.hf_dyn_mm.toFixed(1)} mm</td></tr>
        <tr><td>Canards / Dive Planes</td><td>${p.canards === 0 ? 'Tiada (0)' : p.canards === 1 ? 'Tunggal (1)' : 'Berganda (2)'}</td></tr>
        <tr><td>Sudut Rear Diffuser (&theta;)</td><td>${p.diffuserAngle.toFixed(1)}°</td></tr>
        <tr><td>Panjang Saluran Diffuser</td><td>${p.diffuserLength} mm</td></tr>
        <tr><td>Bilangan Strakes Diffuser</td><td>${p.diffuserStrakes} sirip</td></tr>
        <tr><td>Rear Ride Height (Statik → Dinamik)</td><td>${p.rearRideHeight} mm → ${res.hr_dyn_mm.toFixed(1)} mm</td></tr>
        <tr><td>Status Rear Wing</td><td>${p.wingEnabled ? 'DIPASANG (Aktif)' : 'TIDAK DIPASANG'}</td></tr>
        <tr><td>Profil Aerofoil Rear Wing</td><td>${prof.name}</td></tr>
        <tr><td>Sudut Serangan Sayap (Statik → Efektif)</td><td>${p.wingAoA.toFixed(1)}° → ${res.components.wing.effAoA.toFixed(1)}°</td></tr>
        <tr><td>Rentang (Span) / Kord (Chord)</td><td>${p.wingSpan} mm / ${p.wingChord} mm</td></tr>
        <tr><td>Tinggi Pylon / Saiz Endplate</td><td>${p.wingHeight} mm / Saiz ${p.endplateSize}</td></tr>
        <tr><td>Aktif Aero: DRS / Airbrake</td><td>DRS: ${p.drsActive ? 'AKTIF (-12°)' : 'Tutup'} · Airbrake: ${p.airbrakeActive ? 'AKTIF (+26°)' : 'Tutup'}</td></tr>
      </table>
    </div>

    <!-- 1B, 1C, 1D stacked cleanly in right column -->
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div class="param-box">
        <h4>1B. Litar, Cuaca &amp; Strategi Aktif Aero (Tab 3)</h4>
        <table class="param-table">
          <tr><td>Kelajuan Ujian / Manuver (V<sub>&infin;</sub>)</td><td>${p.speedKmh} km/j (${res.speedMs.toFixed(2)} m/s)</td></tr>
          <tr><td>Permukaan &amp; Angin Lintang (Yaw)</td><td>${surfLabel} · ${p.yawDeg >= 0 ? '+' : ''}${p.yawDeg.toFixed(1)}°</td></tr>
          <tr><td>Strategi Litar: Auto-DRS / Airbrake</td><td>DRS: ${p.lapAutoDrs ? 'ON (≥160)' : 'OFF'} · Airbrk: ${p.lapAutoAirbrake ? 'ON (Brek)' : 'OFF'}</td></tr>
          <tr><td>Gaya Pemanduan Litar</td><td>${(DRIVING_STYLES[p.drivingStyle] || DRIVING_STYLES.standard).label}</td></tr>
          <tr><td>Mod Penyelesai Enjin</td><td>${res.isWindTunnel ? 'Terowong Angin Statik' : 'Dinamik 5-Bidang Penuh'}</td></tr>
        </table>
      </div>

      <div class="param-box">
        <h4>1C. Talaan Casis, Brek &amp; AWD (Tab 2)</h4>
        <table class="param-table">
          <tr><td>Spring Hadapan (k<sub>f</sub> · f<sub>n,f</sub>)</td><td>${p.springFrontCorner} N/mm · ${res.fnFrontHz.toFixed(2)} Hz</td></tr>
          <tr><td>Spring Belakang (k<sub>r</sub> · f<sub>n,r</sub>)</td><td>${p.springRearCorner} N/mm · ${res.fnRearHz.toFixed(2)} Hz</td></tr>
          <tr><td>ARB Hadapan / Belakang</td><td>${p.arbFront} / ${p.arbRear} kNm/rad</td></tr>
          <tr><td>LLTD Hadapan &amp; Kadar Olengan</td><td>${res.lltdFrontPct.toFixed(1)}% F · ${res.rollDegPerG.toFixed(2)} °/g</td></tr>
          <tr><td>Brake Bias (Tetapan vs Optimum)</td><td>${p.brakeBiasFront.toFixed(1)}% F (Opt ${dyn.optBrakeBiasPct.toFixed(0)}%)</td></tr>
          <tr><td>Motorsport ABS (4-Saluran)</td><td>${p.absEnabled ? 'ON (Aktif)' : 'OFF (Mekanikal Tulen)'}</td></tr>
          <tr><td>ATTESA E-TS AWD (Depan:Blkg)</td><td>${p.awdFrontPct}:${100 - p.awdFrontPct}</td></tr>
        </table>
      </div>

      <div class="param-box">
        <h4>1D. Senario Manuver Dinamik (Tab 4)</h4>
        <table class="param-table">
          <tr><td>Senario Manuver Aktif</td><td>${sc.label}</td></tr>
          <tr><td>Daya Selekoh Sasaran (a<sub>y</sub>) &amp; Jejari</td><td>${p.maneuverAyG.toFixed(2)} G · ${rTextFull}</td></tr>
          <tr><td>Nyahpecutan Brek / Pendikit (Gas)</td><td>Brek ${p.brakingG.toFixed(1)} G · Gas ${p.throttlePct}% (a<sub>x</sub> ${dyn.axG >= 0 ? '+' : ''}${dyn.axG.toFixed(2)}G)</td></tr>
        </table>
      </div>
    </div>
  </div>

  <div class="svg-wrap">${schematicSVG}</div>

  <!-- =========================================================================
       BAHAGIAN 2: KEPUTUSAN TERAS, PECAHAN DAYA & DIAGNOSTIK
       ========================================================================= -->
  <h2 class="page-break"><span>2. Keputusan Teras, Pecahan Daya &amp; Diagnostik</span><span class="sec-badge">TERAS PERBANDINGAN</span></h2>

  <div class="intent-box">
    <strong>Naratif Sebab-Akibat (${dyn.modeLabel}):</strong> ${res.narrativeText}
  </div>

  <h3>2.1 Diagnostik Automatik Enjin Fizik</h3>
  ${res.warnings.length === 0
    ? '<div class="ok-box">✓ Reka Bentuk Seimbang — Semua permukaan kawalan, ketinggian dinamik, cengkaman 4 tayar, dan imbangan CoP berada dalam julat operasi selamat GT3.</div>'
    : res.warnings.map((w) => `<div class="${w.level === 'danger' ? 'err-box' : w.level === 'warn' ? 'warn-box' : 'info-box'}">${w.title}: ${w.msg}</div>`).join('')}

  <h3>2.2 Pecahan Sumbangan Komponen Aerodinamik pada ${p.speedKmh} km/j</h3>
  <table>
    <tr><th>Komponen Aerodinamik</th><th>Downforce (N)</th><th>Drag (N)</th><th>Kedudukan x/WB</th><th>Nota Fizikal</th></tr>
    <tr><td><strong>Front Splitter &amp; Ground Effect</strong></td><td>${res.components.splitter.df.toFixed(0)} N</td><td>${res.components.splitter.drag.toFixed(0)} N</td><td>-0.22 (Depan)</td><td>Kecekapan wheel wake: ${(res.components.splitter.wheelWakeEff * 100).toFixed(0)}%${res.components.splitter.choked ? ' · CHOKED!' : ''}</td></tr>
    <tr><td><strong>Canards / Dive Planes</strong></td><td>${res.components.canards.df.toFixed(0)} N</td><td>${res.components.canards.drag.toFixed(0)} N</td><td>-0.18 (Depan)</td><td>${p.canards === 0 ? 'Tiada' : `${p.canards} tingkat (outwash tayar hadapan)`}</td></tr>
    <tr><td><strong>Rear Diffuser &amp; Lantai Rata</strong></td><td>${res.components.diffuser.df.toFixed(0)} N</td><td>${res.components.diffuser.drag.toFixed(0)} N</td><td>+0.72 (Belakang)</td><td>AR = ${res.components.diffuser.areaRatio.toFixed(2)}, ${p.diffuserStrakes} strakes${res.components.diffuser.stalled ? ' · STALL!' : ''}</td></tr>
    <tr><td><strong>Rear Wing (16-Stesen)</strong></td><td>${res.components.wing.df.toFixed(0)} N</td><td>${res.components.wing.drag.toFixed(0)} N</td><td>+1.24 (Belakang)</td><td>${p.wingEnabled ? `Upwash diffuser +${(res.components.wing.upwashBoost * 100).toFixed(0)}%${res.components.wing.stalled ? ' · STALL!' : ''}` : 'Tidak dipasang'}</td></tr>
    <tr><td><strong>Badan Asas GT-R R34</strong></td><td>${res.components.body.df.toFixed(0)} N</td><td>${res.components.body.drag.toFixed(0)} N</td><td>+0.50 (Tengah)</td><td>Form ${res.components.body.dragForm.toFixed(0)}N + Geseran ${res.components.body.dragFriction.toFixed(0)}N + Sejuk ${res.components.body.dragCooling.toFixed(0)}N</td></tr>
    <tr class="row-sum"><td>JUMLAH KESELURUHAN</td><td>${res.totalDownforce.toFixed(0)} N (${res.downforceKgf.toFixed(0)} kgf)</td><td>${res.totalDrag.toFixed(0)} N (C<sub>D</sub>=${res.totalCd.toFixed(3)})</td><td>${res.aeroBalanceValid ? `CoP: ${res.copFromFrontPct.toFixed(1)}% WB` : res.aeroBalanceLabel}</td><td>L/D = ${res.ldRatio.toFixed(2)} · Lantai:Atas = ${srcRatio}</td></tr>
  </table>

  <h3>2.3 Dinamik 4 Tayar Pacejka MF 5.2 (${dyn.modeLabel})</h3>
  <table>
    <tr><th>Tayar (Pacejka MF 5.2)</th><th>Beban Dinamik F<sub>z</sub></th><th>Pekali &mu;<sub>y</sub> / &mu;<sub>x</sub></th><th>Daya Sisi F<sub>y</sub></th><th>Daya Brek/AWD F<sub>x</sub></th><th>Penggunaan Geseran (&eta;)</th><th>Status Tayar</th></tr>
    ${['FL', 'FR', 'RL', 'RR'].map((k) => {
      const w = dyn.wheels[k];
      const pct = Math.min(100, Math.round(w.util * 100));
      return `<tr class="${w.saturated ? 'row-stall' : ''}">
        <td><strong>${w.id}</strong> (${k.startsWith('F') ? 'Depan' : 'Blkg'} ${k.endsWith('L') ? 'Kiri' : 'Kanan'})</td>
        <td>${w.Fz.toFixed(0)} N (${(w.Fz / 1000).toFixed(2)} kN)</td>
        <td>${w.muY.toFixed(2)} / ${w.muX.toFixed(2)}</td>
        <td>${w.Fy.toFixed(0)} N</td>
        <td>${w.Fx >= 0 ? '+' : ''}${w.Fx.toFixed(0)} N</td>
        <td style="min-width:110px;"><div class="micro-wrap"><div class="micro-bar" style="width:${pct}%;background:${w.saturated ? '#fecaca' : w.absActive ? '#bae6fd' : '#bfdbfe'}"></div><span>${Math.round(w.util * 100)}%</span></div></td>
        <td>${w.saturated ? `<span class="tag-warn">${w.statusTag}</span>` : w.absActive ? '<span class="tag-peak">ABS AKTIF</span>' : '<span class="tag-ok">Cengkam</span>'}</td>
      </tr>`;
    }).join('')}
  </table>

  <h3>2.4 Anggaran Masa Pusingan Trio Litar Asia — Gaya: ${(DRIVING_STYLES[p.drivingStyle] || DRIVING_STYLES.standard).label}</h3>
  ${res.virtualLaps ? `<table>
    <tr><th>Litar Rujukan FIA</th><th>Panjang (Lurus:Selekoh)</th><th>Pecut / Luncur / Brek / Selekoh</th><th>Kerja Brek &amp; Enjin</th><th>V<sub>peak</sub></th><th>Masa Pusingan</th></tr>
    ${[res.virtualLaps.fuji, res.virtualLaps.sepang, res.virtualLaps.suzuka].map((tr) => `
      <tr class="${tr.id === res.virtualLaps.bestTrackId ? 'row-peak' : ''}">
        <td><strong>${tr.name}</strong>${tr.id === res.virtualLaps.bestTrackId ? ' <span class="tag-peak">Paling Sesuai</span>' : ''}</td>
        <td>${(tr.lengthM / 1000).toFixed(2)} km (${100 - tr.cornerSharePct}%:${tr.cornerSharePct}%)</td>
        <td>${tr.phaseTimes.accelSec.toFixed(1)}s / ${tr.phaseTimes.coastSec.toFixed(1)}s / ${tr.phaseTimes.brakeSec.toFixed(1)}s / ${tr.phaseTimes.cornerSec.toFixed(1)}s</td>
        <td>${(tr.brakeEnergyMJ || 0).toFixed(1)} MJ · ${(tr.engineEnergyMJ || 0).toFixed(1)} MJ</td>
        <td>${tr.vPeakKmh.toFixed(1)} km/j</td>
        <td><strong>${tr.formatted}</strong></td>
      </tr>`).join('')}
  </table>` : '<p class="warn-box">Data masa pusingan maya tidak tersedia.</p>'}

  <h3>2.5 Penanda Aras Industri GT3 &amp; Audit Niat Reka Bentuk</h3>
  <div class="gauge-grid">
    <div class="gauge-item">
      <div class="gauge-head"><span>Aero Balance (% Hadapan)</span><strong>${res.aeroBalanceLabel}</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #f59e0b 0%, #f59e0b 38%, #10b981 42%, #10b981 50%, #ef4444 55%, #ef4444 100%);">
        <div class="gauge-pin" style="left:${pinBal.toFixed(1)}%;"></div>
      </div>
      <div class="gauge-hint">Ideal GT3: 41%–50% (&lt;39% Understeer, &gt;53% Oversteer)</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Nisbah Kecekapan (L/D)</span><strong>${res.ldRatio.toFixed(2)}</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #f59e0b 0%, #3b82f6 42%, #10b981 62%, #10b981 100%);">
        <div class="gauge-pin" style="left:${pinLD.toFixed(1)}%;"></div>
      </div>
      <div class="gauge-hint">Low-Drag: 1.5–2.2 | GT3 Seimbang: 2.4–3.5 | Time Attack: 3.5+</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Sudut Rear Diffuser (&theta;)</span><strong>${p.diffuserAngle.toFixed(1)}°</strong></div>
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
  <div class="grid-2">
    ${auditCards.map((c) => `<div class="${c.ok ? 'card-good' : 'card-bad'}"><h4>${c.ok ? '✓' : '⚠'} ${c.title}</h4><p>${c.body}</p></div>`).join('')}
  </div>

  <!-- =========================================================================
       BAHAGIAN 3: PETA VISUAL 4 GRAF PRESTASI (PERBANDINGAN PANTAS)
       ========================================================================= -->
  <h2 class="page-break"><span>3. Peta Visual 4 Graf Prestasi (Aero &amp; Dinamik 5 Bidang)</span><span class="sec-badge">TERAS PERBANDINGAN</span></h2>

  <div class="svg-wrap">${graf1SVG}</div>
  <div class="read-box"><strong>Graf 1 — C<sub>p</sub>(x):</strong> Lembah negatif terdalam menunjukkan sedutan di bawah Front Splitter (0–20%) dan tekak Diffuser (~75%). Garis merah menandakan diffuser <em>stall</em>.</div>

  <div class="svg-wrap">${graf2SVG}</div>
  <div class="read-box"><strong>Graf 2 — 16-Stesen Sayap:</strong> Lekukan tengah ialah defisit <em>Cabin Wake</em> bumbung; kejatuhan di tepi dikawal oleh saiz <em>Endplate</em> (${p.endplateSize}).</div>

  <div class="svg-wrap">${graf3SVG}</div>
  <div class="read-box"><strong>Graf 3 — Speed Sweep (60–300 km/j):</strong> Daya aero meningkat secara kuadratik (F ∝ V²) manakala <em>h<sub>f</sub></em> (hijau) menurun akibat mampatan spring — pastikan kekal di atas garis merah 38 mm.</div>

  <div class="svg-wrap">${graf4SVG}</div>
  <div class="read-box"><strong>Graf 4 — K<sub>us</sub>(V) pada ${(res.kusAyRef ?? 1.0).toFixed(2)}G:</strong> Garisan di atas 0.0 ialah <em>understeer</em> stabil (+K<sub>us</sub>); lintasan ke zon merah pada <em>V<sub>cross</sub></em> menandakan <em>oversteer</em> aerodinamik.</div>

  <h3 class="page-break">3.2 Surihan Halaju 4-Fasa Trio Litar Asia v(s) — Fuji, Sepang &amp; Suzuka</h3>
  <p class="bridge">Ketiga-tiga surihan halaju di bawah memulakan plot pada <strong>s = 0 km (keluar selekoh terakhir ke Lurus Utama)</strong> dengan kod warna 4 fasa: <strong>Hijau (Pecut)</strong>, <strong>Kuning/Amber (Luncur / <em>Lift &amp; Coast</em>)</strong>, <strong>Merah (Zon Brek)</strong>, dan <strong>Biru (Selekoh)</strong> bagi memudahkan perbandingan titik brek dan kelajuan puncak antara simulasi.</p>
  ${trioTracesHTML}

  <!-- =========================================================================
       BAHAGIAN 4: PETIKAN VERIFIKASI BERANGKA & PENGIRAAN PERANTARAAN
       ========================================================================= -->
  <h2 class="page-break"><span>4. Petikan Verifikasi Berangka &amp; Pengiraan Perantaraan</span><span class="sec-badge">VERIFIKASI SILANG</span></h2>
  <div class="calc-box">
    <p><strong>a) Aliran &amp; Tekanan Dinamik:</strong> V = <span class="mono">${res.speedMs.toFixed(2)} m/s</span> · q = <span class="mono">${res.q.toFixed(1)} Pa</span> · Re<sub>wing</sub> = <span class="mono">${Math.round(res.components.wing.re).toLocaleString('en-US')}</span></p>
    <p><strong>b) Imbangan Momen &amp; Gandingan Suspensi:</strong> F<sub>DF,f</sub> = <span class="mono">${res.F_df_front.toFixed(0)} N</span> (Δh<sub>f</sub> = ${res.squatFront_mm.toFixed(1)} mm) · F<sub>DF,r</sub> = <span class="mono">${res.F_df_rear.toFixed(0)} N</span> (Δh<sub>r</sub> = ${res.squatRear_mm.toFixed(1)} mm) · ΔF<sub>drag</sub> = <span class="mono">${res.dragPitchTransferN.toFixed(0)} N</span> (nose-up) · ΔCoP = <span class="mono">${res.deltaCopPct >= 0 ? '+' : ''}${res.deltaCopPct.toFixed(1)}% (${res.pitchStabilityLabel})</span></p>
    <p><strong>c) Prestasi Litar (${surfLabel}):</strong> Selekoh 80 km/j (η<sub>mek</sub>=${(res.mechComplianceEff * 100).toFixed(0)}%) = <span class="mono">${res.corneringG80.toFixed(2)} G</span> · Selekoh 200 km/j (Roll ${res.rollDeg200.toFixed(2)}°, Kedap ${(res.rollSealEff200 * 100).toFixed(0)}%, μ<sub>eff</sub>=${res.muEff200.toFixed(3)}) = <span class="mono">${res.corneringG200.toFixed(2)} G</span> · V<sub>max</sub> = <span class="mono">${res.vMaxKmh.toFixed(1)} km/j</span> · Brek 200→80 = <span class="mono">${res.brakingDist200to80_m.toFixed(1)} m</span></p>
  </div>

  <table>
    <tr><th>Kuantiti Perantaraan (Internal Solver State)</th><th>Nilai Tepat Enjin</th><th>Unit / Formula Rujukan</th></tr>
    <tr><td>Tekanan Dinamik (q) &amp; Kelajuan (V)</td><td><strong>${res.q.toFixed(2)} Pa</strong> · ${res.speedMs.toFixed(3)} m/s</td><td>q = 0.5 × 1.225 × V²</td></tr>
    <tr><td>Series Ride Stiffness Gandar (k<sub>ride,f</sub> / k<sub>ride,r</sub>)</td><td><strong>${(res.kFrontAxle_Nm / 1000).toFixed(2)}</strong> / <strong>${(res.kRearAxle_Nm / 1000).toFixed(2)} kN/m</strong></td><td>2 × (k<sub>w</sub>·310) / (k<sub>w</sub>+310)</td></tr>
    <tr><td>Kekakuan Olengan Efektif (K<sub>φ,eff,f</sub> / K<sub>φ,eff,r</sub>)</td><td><strong>${(res.K_eff_f / 1000).toFixed(2)}</strong> / <strong>${(res.K_eff_r / 1000).toFixed(2)} kNm/rad</strong></td><td>Termasuk ARB ${p.arbFront}/${p.arbRear} kNm/rad &amp; tayar</td></tr>
    <tr><td>Pemindahan Beban Sisi (ΔF<sub>z,f</sub> / ΔF<sub>z,r</sub> @ 1.0G)</td><td><strong>${res.dFzFrontPerG.toFixed(1)}</strong> / <strong>${res.dFzRearPerG.toFixed(1)} N/g</strong></td><td>LLTD<sub>f</sub> = ${res.lltdFrontPct.toFixed(2)}% | Roll = ${res.rollDegPerG.toFixed(3)} °/g</td></tr>
    <tr><td>Momen &amp; Pemindahan Tork Seretan (M<sub>drag</sub> / ΔF<sub>drag</sub>)</td><td><strong>${res.dragPitchMoment_Nm.toFixed(1)} N·m</strong> / <strong>${res.dragPitchTransferN.toFixed(1)} N</strong></td><td>ΔF<sub>drag</sub> = M<sub>drag</sub> / 2.665 m (nose-up)</td></tr>
    <tr><td>Pemindahan Beban Membujur (Brek / Throttle Squat)</td><td><strong>${(res.longTransferN || 0) >= 0 ? '+' : ''}${(res.longTransferN || 0).toFixed(1)} N</strong> (a<sub>x</sub> = ${dyn.axG >= 0 ? '+' : ''}${dyn.axG.toFixed(2)}G)</td><td>+ = pindah ke depan (dive) · − = pindah ke blkg (squat)</td></tr>
    <tr><td>Beban Aero Efektif Gandar (F<sub>DF,f</sub> / F<sub>DF,r</sub>)</td><td><strong>${res.F_df_front.toFixed(1)} N</strong> / <strong>${res.F_df_rear.toFixed(1)} N</strong></td><td>Jumlah = ${res.totalDownforce.toFixed(1)} N | L/D = ${res.ldRatio.toFixed(3)}</td></tr>
    <tr><td>Semakan Proaktif Zon Brek (1.4G @ 200 km/j)</td><td><strong>h<sub>f,brek</sub> = ${res.hf_brake_check_mm.toFixed(2)} mm</strong></td><td>Had choking = 38.0 mm | Opt Bias = ${dyn.optBrakeBiasPct.toFixed(1)}% F</td></tr>
    <tr><td>K<sub>us</sub> Semasa &amp; Olengan Manuver</td><td><strong>${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(3)} deg/g</strong> · Roll ${dyn.rollAngleDeg.toFixed(2)}°</td><td>${res.vCrossKmh ? `V_cross = ${res.vCrossKmh.toFixed(1)} km/j` : 'Tiada lintasan sifar (60–300 km/j)'}</td></tr>
    <tr><td>Regim Kinematik CoG, Gelincir (&beta;) &amp; Stereng (&delta;)</td><td><strong>${dyn.handlingState}</strong> · <strong>β = ${dyn.bodySlipAngleDeg >= 0 ? '+' : ''}${dyn.bodySlipAngleDeg.toFixed(1)}°</strong> · δ = ${dyn.steerAngleDeg.toFixed(1)}°</td><td>ρ<sub>f</sub> = ${dyn.rhoF.toFixed(2)} vs ρ<sub>r</sub> = ${dyn.rhoR.toFixed(2)} · Skala CoG = ${dyn.cogCurvatureScale.toFixed(2)}×</td></tr>
    <tr><td>Segi Tiga Halaju (ψ<sub>f</sub> / ψ<sub>r</sub>) &amp; Unsealing Belakang</td><td><strong>${ayw.psiFrontDeg >= 0 ? '+' : ''}${ayw.psiFrontDeg.toFixed(1)}° / ${ayw.psiRearDeg >= 0 ? '+' : ''}${ayw.psiRearDeg.toFixed(1)}°</strong></td><td>${ayw.active ? `Susutan DF Blkg = −${ayw.rearDfLossPct.toFixed(1)}% · ΔCoP(Yaw) = ${ayw.copShiftFromYawPct >= 0 ? '+' : ''}${ayw.copShiftFromYawPct.toFixed(1)}% WB` : 'Mod Terowong Angin / Lurus (Tiada Suap Balik Selekoh)'}</td></tr>
  </table>

  <!-- =========================================================================
       ZON B (BOLEH LIPAT): BAHAGIAN 5, 6, 7 & LAMPIRAN
       ========================================================================= -->
  <div style="margin-top:18px;padding:7px 12px;background:#f8fafc;border:1px dashed #94a3b8;border-radius:8px;font-size:11.2px;color:#475569;">
    <strong>Zon Tambahan &amp; Rujukan (Bahagian 5–7 &amp; Lampiran):</strong> Dilipat secara lalai supaya perbandingan teras (Bahagian 1–4) kekal padat dan cepat diimbas. Klik mana-mana bahagian di bawah atau tekan <em>"Buka Semua Rujukan"</em> di bahagian atas sebelum mencetak PDF penuh.
  </div>

  <details class="sec-acc">
    <summary><span>5. Analisis Tambahan: Kepekaan "What-If" &amp; Jadual 16-Stesen Sayap</span></summary>
  <p class="bridge">Bahagian ini menyediakan eksperimen kepekaan automatik ("Apa Akan Jadi Jika...?") serta jadual integrasi terperinci 16 stesen sayap belakang sebagai data tambahan di luar perbandingan teras.</p>

  <h3>5.1 Analisis Kepekaan "What-If Trade-Off" (Mod Semasa: ${res.isWindTunnel ? 'Terowong Angin' : 'Dinamik Penuh'})</h3>
  <table>
    <tr><th>Perubahan Eksperimen Satu-Parameter</th><th>Total Downforce</th><th>Total Drag</th><th>V<sub>max</sub></th><th>Selekoh (200)</th><th>Aero Balance</th></tr>
    ${whatIfCases.map((w) => `<tr>
      <td><strong>${w.label}</strong></td>
      <td>${w.r.totalDownforce.toFixed(0)} N (${fmtDeltaPct(w.r.totalDownforce, res.totalDownforce)})</td>
      <td>${w.r.totalDrag.toFixed(0)} N (${fmtDeltaPct(w.r.totalDrag, res.totalDrag)})</td>
      <td>${w.r.vMaxKmh.toFixed(0)} km/j (${fmtDeltaPct(w.r.vMaxKmh, res.vMaxKmh)})</td>
      <td>${w.r.corneringG.toFixed(2)} G (${fmtDeltaPct(w.r.corneringG, res.corneringG)})</td>
      <td><strong>${w.r.aeroBalanceLabel}</strong></td>
    </tr>`).join('')}
  </table>

  <details class="do-dont-acc">
    <summary>5.2 Jadual Penuh Integrasi 16-Stesen Rear Wing (Span = ${p.wingSpan} mm)</summary>
    ${ws.length > 0 ? `<table style="margin-top:8px;">
      <tr><th>#</th><th>Kedudukan y</th><th>q<sub>lokal</sub> / q<sub>∞</sub></th><th>Faktor Tip</th><th>C<sub>L</sub> / C<sub>D</sub></th><th>ΔF (N)</th><th>Beban dF/dy (N/m)</th><th>Zon Aliran</th></tr>
      ${wingStationRowsHTML}
      <tr class="row-sum">
        <td colspan="5" style="text-align:right;">JUMLAH INTEGRASI 16 STESEN REAR WING:</td>
        <td colspan="3">F<sub>wing</sub> = ${res.components.wing.df.toFixed(1)} N &nbsp;|&nbsp; Drag<sub>wing</sub> = ${res.components.wing.drag.toFixed(1)} N</td>
      </tr>
    </table>` : '<p class="warn-box">Rear Wing tidak aktif dalam konfigurasi ini.</p>'}
  </details>

  </details>

  <!-- =========================================================================
       BAHAGIAN 6: KAMUS ISTILAH KEJURUTERAAN LENGKAP (17 DEFINISI TERKINI)
       ========================================================================= -->
  <details class="sec-acc">
    <summary><span>6. Kamus Istilah Kejuruteraan Aero &amp; Dinamik 5 Bidang (17 Definisi)</span></summary>
  <p class="bridge">Rujukan pantas kesemua 17 istilah teknikal yang digunakan dalam enjin fizik kuasi-3D v20 dan paparan telemetri aplikasi.</p>
  <table>
    <tr><th style="width:27%">Istilah / Simbol</th><th style="width:73%">Definisi Kejuruteraan &amp; Peranan dalam Dinamik Kereta Lumba</th></tr>
    <tr><td><strong>1. Downforce (F<sub>DF</sub>) &amp; C<sub>DF</sub></strong></td><td>Daya aerodinamik ke bawah yang menambah beban menegak tayar (<em>F<sub>z</sub></em>) di selekoh tanpa menambah jisim inersia kenderaan (<em>F<sub>DF</sub> = ½ ρ V² A C<sub>DF</sub></em>).</td></tr>
    <tr><td><strong>2. Pekali Tekanan (C<sub>p</sub>)</strong></td><td>Ukuran tak berdimensi tekanan setempat berbanding aliran bebas: <em>C<sub>p</sub> = (p − p<sub>∞</sub>) / q</em>. Nilai <strong>C<sub>p</sub> negatif</strong> menunjukkan zon sedutan di bawah splitter dan diffuser.</td></tr>
    <tr><td><strong>3. Nisbah Kecekapan (L/D)</strong></td><td>Nisbah jumlah <em>Downforce</em> kepada jumlah <em>Drag</em>. Lantai bawah (splitter + diffuser) lazimnya memiliki L/D jauh lebih tinggi berbanding sayap atas.</td></tr>
    <tr><td><strong>4. CoG vs CoP &amp; Aero Balance</strong></td><td><strong>CoG</strong> ialah pusat jisim (BNR34: 53% berat hadapan = <strong>47.0% WB</strong> dari gandar hadapan). <strong>CoP</strong> ialah pusat paduan daya aero. Jika CoP melintas ke hadapan CoG, kereta cenderung <em>oversteer</em> di selekoh laju.</td></tr>
    <tr><td><strong>5. Sudut Rake (°) &amp; Choking</strong></td><td>Perbezaan ketinggian dinamik belakang dan hadapan (<em>h<sub>r</sub> − h<sub>f</sub></em>). Rake positif menguatkan sedutan lantai, tetapi jika <em>h<sub>f</sub></em> jatuh di bawah <strong>38 mm</strong>, aliran tercekik (<em>choking</em>) dan berisiko mencetuskan <em>porpoising</em>.</td></tr>
    <tr><td><strong>6. Cabin Wake &amp; Wheel Wake</strong></td><td>Zon udara gelora berhalaju rendah di belakang bumbung (menurunkan tekanan dinamik di tengah sayap belakang) dan di belakang tayar berputar (ditangkis oleh <em>canards</em> &amp; <em>strakes</em>).</td></tr>
    <tr><td><strong>7. DRS &amp; Active Airbrake</strong></td><td><strong>DRS</strong> meratakan flap sayap (−12°) untuk memotong seretan di laluan lurus tetapi menganjakkan CoP ke hadapan jika dibuka di selekoh. <strong>Airbrake</strong> menaikkan sudut sayap (+26°) semasa brek keras untuk menambah seretan brek dan menahan ekor.</td></tr>
    <tr><td><strong>8. Wheel Rate, k<sub>ride</sub> &amp; Frekuensi f<sub>n</sub> (Hz)</strong></td><td>Spring roda (<em>k<sub>w</sub></em>) disambung bersiri dengan tayar slick (<em>k<sub>t</sub></em> = 310 N/mm) membentuk <em>series ride rate</em>. Frekuensi <strong>~2.1 Hz</strong> (jalanan) lembut di jalan beralun, manakala <strong>3.0–3.4 Hz</strong> (GT3/Time Attack) mengawal ketinggian splitter pada kelajuan tinggi.</td></tr>
    <tr><td><strong>9. Bar Anti-Oleng (ARB) &amp; LLTD (% F)</strong></td><td><strong>LLTD</strong> ialah peratus pemindahan beban sisi yang ditanggung gandar hadapan semasa membelok. Menetapkan <em>LLTD &gt; 53%</em> membina <em>mechanical understeer</em> yang selamat di selekoh perlahan dan mengehadkan sudut olengan casis.</td></tr>
    <tr><td><strong>10. Tire Load Sensitivity (&mu;<sub>eff</sub>)</strong></td><td>Sifat tak linear getah tayar Pacejka MF 5.2 di mana pekali geseran &mu; menurun sedikit apabila beban menegak <em>F<sub>z</sub></em> bertambah—bermakna pemindahan beban sisi besar merugikan jumlah cengkaman gandar.</td></tr>
    <tr><td><strong>11. Gradien K<sub>us</sub>(V) &amp; V<sub>cross</sub></strong></td><td>Ukuran SAE bagi kecenderungan stereng (°/g): <strong>K<sub>us</sub> &gt; 0</strong> bermakna <em>understeer</em> stabil (ideal GT3: +0.15 hingga +0.60 °/g), manakala <strong>K<sub>us</sub> &lt; 0</strong> ialah <em>oversteer</em>. <strong>V<sub>cross</sub></strong> ialah kelajuan di mana graf melintasi sifar ke zon oversteer.</td></tr>
    <tr><td><strong>12. Elips Geseran (&eta;), Potensi &amp; Label Status</strong></td><td>Tayar berkongsi satu had geseran untuk daya brek/pecut (<em>F<sub>x</sub></em>) dan selekoh (<em>F<sub>y</sub></em>): <em>&eta; = √(u<sub>x</sub>² + u<sub>y</sub>²)</em>. Saiz bulatan berkadar dengan beban <em>F<sub>z</sub></em>; zon hijau bermakna baki potensi masih luas, manakala melebihi 100% dilabel mengikut punca: <strong>TEPU!</strong>, <strong>KUNCI!</strong> (brek), <strong>SPIN!</strong> (wheelspin pecut), atau <strong>GELINCIR!</strong> (selekoh sisi).</td></tr>
    <tr><td><strong>13. Brake Bias &amp; Motorsport ABS</strong></td><td><strong>Brake Bias (% F)</strong> mengagih daya membrek antara gandar hadapan dan belakang. Tanpa ABS, tayar belakang dalam yang ringan mudah terkunci semasa <em>trail-braking</em>. <strong>Motorsport ABS 4-saluran</strong> melepaskan tekanan brek roda ringan secara individu untuk mengelakkan <em>spin-out</em>.</td></tr>
    <tr><td><strong>14. ATTESA E-TS AWD &amp; Paradoks Kelajuan Rendah</strong></td><td>Sistem pacuan semua roda BNR34 yang mengagih tork depan:belakang (0:100 hingga 50:50). Pada kelajuan rendah (75 km/j), daya tujahan gear rendah <em>F = P/v</em> sangat ganas manakala <em>downforce</em> (&prop; V²) hampir sifar—mencetuskan <em>power oversteer</em> jika gas tidak diurut.</td></tr>
    <tr><td><strong>15. Ketepuan Gandar (&rho;<sub>f</sub>/&rho;<sub>r</sub>), &beta; &amp; &delta;</strong></td><td><strong>&rho;<sub>f</sub>, &rho;<sub>r</sub></strong> membandingkan permintaan sisi dengan baki keupayaan gandar hadapan vs belakang. <strong>Sudut gelincir badan (&beta; = |&alpha;<sub>r</sub>| − b/R<sub>act</sub>)</strong> memisahkan arah muncung (<em>heading</em>) daripada arah halaju CoG, manakala <strong>&delta;</strong> ialah sudut stereng roda hadapan.</td></tr>
    <tr><td><strong>16. Segi Tiga Halaju (&psi;<sub>f</sub>/&psi;<sub>r</sub>), Venturi Unsealing &amp; Throttle Squat</strong></td><td>Semasa membelok dengan gelincir &beta; dan putaran &omega;, aliran udara menghentam sisi diffuser dan endplate pada sudut <em>&psi;<sub>r</sub></em>—meruntuhkan vakum belakang (<em>venturi unsealing</em>) dan menganjakkan CoP ke hadapan (<em>aero-induced spin-out</em>). <strong>Throttle Squat</strong> (&Delta;F<sub>z,pecut</sub>) pula memindahkan berat ke belakang ketika memecut dan mencetuskan <em>lift-off nose dive</em> apabila gas dilepaskan.</td></tr>
    <tr><td><strong>17. Peta Trade-Off (Pareto Frontier) &amp; Masa Pusingan Maya</strong></td><td>Plot <em>V<sub>max</sub></em> melawan Daya-G selekoh laju (<em>200 km/j</em>) merentasi sapuan sudut sayap (0°–18°). Bergerak ke <strong>atas-kanan</strong> bermakna kecekapan reka bentuk meningkat, manakala cabang merah membengkok ke bawah membuktikan <em>diminishing returns / stall</em>. <strong>Masa Pusingan Maya</strong> menterjemahkan kompromi lurus-vs-selekoh ini kepada saat sebenar di Trio Litar Asia (Fuji Speedway, Sepang, Suzuka).</td></tr>
  </table>

  </details>

  <!-- =========================================================================
       BAHAGIAN 7: ANDAIAN PEMALAR, SPESIFIKASI MATEMATIK & RUJUKAN PIAWAI
       ========================================================================= -->
  <details class="sec-acc">
    <summary><span>7. Andaian Pemalar Fizikal, Spesifikasi Matematik v20 &amp; Rujukan Piawai</span></summary>

  <h3>7.1 Pemalar Tetap Platform BNR34 GT3 &amp; Sempadan Fizikal</h3>
  <table>
    <tr><th style="width:24%">Kategori</th><th style="width:32%">Pemalar / Andaian Tetap</th><th style="width:22%">Nilai Enjin</th><th style="width:22%">Peranan Fizikal</th></tr>
    <tr><td><strong>Jisim &amp; Geometri</strong></td><td>Jisim BNR34 GT3, Sprung, WB, Trek &amp; CoG</td><td><strong>1,285 kg</strong> (1,135 Sprung) · WB <strong>2,665 mm</strong> · Trek 1.65/1.66 m · 53% F</td><td>Dimensi rasmi BNR34 + jisim FIA GT3</td></tr>
    <tr><td><strong>Tayar &amp; Kuasa</strong></td><td>Pacejka MF 5.2 (Slick 18", k<sub>t</sub>=310 N/mm) &amp; RB26DETT</td><td>p<sub>Dy1</sub>=1.56, p<sub>Dy2</sub>=-0.15, F<sub>z0</sub>=3.5 kN · <strong>410 kW</strong> (550 hp), η=88%, C<sub>rr</sub>=0.015</td><td>Geseran tak linear, <em>V<sub>max</sub></em> &amp; traksi AWD</td></tr>
    <tr><td><strong>Udara &amp; Badan Asas</strong></td><td>Udara Aras Laut (15°C), A<sub>ref</sub> &amp; C<sub>d0</sub>=0.270</td><td><strong>ρ = 1.225 kg/m³</strong> · A<sub>ref</sub>=<strong>2.05 m²</strong> · Form 0.175 + Geser 0.055 + Sejuk 0.040</td><td>Tekanan dinamik <em>q</em> &amp; seretan asas</td></tr>
    <tr><td><strong>Lengan Momen &amp; Had</strong></td><td>Kedudukan x/WB &amp; Ambang Sigmoid Licin</td><td>Spl <strong>-0.22</strong> · Can <strong>-0.18</strong> · Diff <strong>+0.72</strong> · Wing <strong>+1.24</strong> · Choke <strong>38 mm</strong></td><td>Agihan beban gandar, CoP &amp; amaran stall</td></tr>
  </table>

  <div class="calc-box">
    <h3>7.2 Spesifikasi Persamaan Teras Enjin Kuasi-3D Berganding v20</h3>
    <ul>
      <li><strong>Aerodinamik Berganding:</strong> <span class="mono">q = ½ρV²</span>; Splitter choking licin <span class="mono">η<sub>choke</sub>(h<sub>f</sub>) = 0.35 + 0.65·σ((h<sub>f</sub>−34)/3.8)</span>; Diffuser 1D Venturi <span class="mono">C<sub>p,ideal</sub> = 1 − (h<sub>in</sub>/h<sub>out</sub>)²</span> dengan sigmoid stall, ground seal &amp; roll seal <span class="mono">η<sub>roll</sub> = 1 − 0.042|φ|<sup>1.25</sup></span>; Rear Wing 16-stesen Hoerner + Gaussian <em>Cabin Wake</em>; Tork seretan <span class="mono">ΔF<sub>drag</sub> = Σ(F<sub>D,i</sub>·z<sub>i</sub>)/L</span>.</li>
      <li><strong>Gelung Aero–Suspensi (7-Iterasi) &amp; LLTD:</strong> <span class="mono">k<sub>ride,gandar</sub> = 2(k<sub>w</sub>k<sub>t</sub>)/(k<sub>w</sub>+k<sub>t</sub>)</span>, <span class="mono">f<sub>n</sub> = (1/2π)√(k<sub>ride</sub>/m<sub>s</sub>)</span>; lelaran ketinggian merangkumi brek &amp; <em>throttle squat</em> (<span class="mono">ΔF<sub>z,long</sub> = −m·a<sub>x</sub>·h<sub>CoG</sub>/L</span>); kekakuan olengan bersiri <span class="mono">K<sub>φ,eff</sub></span> menentukan pemindahan beban sisi dan LLTD.</li>
      <li><strong>Pacejka MF 5.2, K<sub>us</sub>(V), Litar Basah &amp; Motorsport ABS:</strong> <span class="mono">μ<sub>y</sub> = (1.56−0.15·df<sub>z</sub>)·s<sub>μ</sub></span> (<span class="mono">s<sub>μ</sub>=0.65</span> basah), <span class="mono">K<sub>us</sub>(V) = (W<sub>f</sub>/C<sub>α,f</sub> − W<sub>r</sub>/C<sub>α,r</sub>)·180/π</span>; elips geseran <span class="mono">η = √(u<sub>x</sub>² + u<sub>y</sub>²)</span>; Motorsport ABS menghadkan daya brek roda ringan ke 94% baki elips.</li>
      <li><strong>Kinematik Berterusan &amp; Segi Tiga Halaju (2-Lelaran):</strong> <span class="mono">ρ<sub>f,r</sub> = F<sub>y,req</sub> / ΣF<sub>y,avail</sub></span>, <span class="mono">β = |α<sub>r</sub>| − b/R<sub>act</sub></span>, <span class="mono">δ = L/R<sub>act</sub> + max(0, α<sub>f</sub>−α<sub>r</sub>)</span>; Lelaran 2 menyuap <span class="mono">ψ<sub>f</sub> = ψ<sub>0</sub> + β − arctan(ωa/V)</span> dan <span class="mono">ψ<sub>r</sub> = ψ<sub>0</sub> + β + arctan(ωb/V)</span> dengan <em>asymmetric rear yaw unsealing</em>.</li>
      <li><strong>Simulasi Masa Pusingan Trio Litar Asia (Fuji 4.56 km, Sepang 5.54 km, Suzuka 5.81 km · m = 1,285 kg):</strong> Halaju setiap selekoh diselesaikan melalui 5 lelaran dengan <strong>keupayaan sisi 4-roda Pacejka MF 5.2 (LLTD ARB &amp; agihan aero depan:belakang)</strong>: <span class="mono">a<sub>y,4W</sub> = (0.40·min(F<sub>y,f</sub>/W<sub>f</sub>, F<sub>y,r</sub>/W<sub>r</sub>) + 0.60·ΣF<sub>y</sub>/W)·η<sub>casis</sub>(v)·g</span>. Setiap laluan lurus dibahagi kepada langkah ruang halus <span class="mono">Δs = 5 m</span> bagi integrasi hadapan (<span class="mono">v<sub>fwd</sub></span>, kuasa <span class="mono">P/v</span>, traksi ATTESA &amp; <em>Auto-DRS</em> apabila <span class="mono">v ≥ 160 km/j</span>) dan integrasi undur (<span class="mono">v<sub>bwd</sub></span>, brek/ABS + <em>Auto-Airbrake</em>, terasing daripada togol paradoks Tab 4), menghasilkan surihan halaju 4-fasa <span class="mono">v<sub>k</sub> = min(v<sub>fwd/coast,k</sub>, v<sub>bwd,k</sub>)</span> (<em>Pecut</em>, <em>Luncur</em>, <em>Brek</em>, <em>Selekoh</em>) bagi 4 profil gaya pemanduan (<em>Piawai</em>, <em>U-Line</em>, <em>V-Line</em>, <em>Endurance</em>), profil <span class="mono">a<sub>x</sub>(s)</span>, kerja haba brek <span class="mono">E<sub>brek</sub> (MJ)</span>, tenaga enjin <span class="mono">E<sub>enjin</sub> (MJ)</span>, masa sektor <span class="mono">S1/S2/S3</span>, lengkung delta masa <span class="mono">Δt(s) = t(s) − t<sub>A</sub>(s)</span>, dan jumlah masa <span class="mono">T = Σ(s<sub>c,i</sub>/v<sub>c,i</sub>) + Σ(Δs / v̄<sub>k</sub>)</span>.</li>
    </ul>
  </div>

  <div class="study-box">
    <strong>Limitasi Kejujuran Kejuruteraan:</strong> Model kuasi-3D masa nyata ini memberikan ketepatan trend dan gandingan fizik tinggi untuk P&amp;P, namun berbanding terowong angin fizikal atau CFD 3D RANS penuh, sisihan <strong>10%–20%</strong> adalah normal kerana pusaran tayar 3D penuh, ruang enjin, dan gelora tak mantap dipermudahkan secara analitikal.
  </div>

  <h3>7.3 Rujukan Piawai Kejuruteraan</h3>
  <ol style="font-size:11.2px;">
    <li><strong>SAE International (SAE J670):</strong> <em>Vehicle Dynamics Terminology</em> — sistem paksi kenderaan, sudut gelincir, dan gradien bawah-kemudi (K<sub>us</sub>).</li>
    <li><strong>Pacejka, H. B.:</strong> <em>Tire and Vehicle Dynamics</em> — Magic Formula MF 5.2, kepekaan beban tayar, dan elips geseran gabungan.</li>
    <li><strong>Gillespie, T. D.</strong> (<em>Fundamentals of Vehicle Dynamics</em>) &amp; <strong>Milliken, W. F. &amp; D. L.</strong> (<em>Race Car Vehicle Dynamics</em>) — olengan bersiri, LLTD, dan kestabilan.</li>
    <li><strong>Zerihan &amp; Zhang</strong> / <strong>Senior &amp; Zhang:</strong> kajian <em>ground effect</em> sayap hadapan &amp; saluran diffuser berhampiran permukaan jalan.</li>
    <li><strong>McBeath, S.</strong> (<em>Competition Car Aerodynamics</em>) &amp; <strong>Katz, J.</strong> (<em>Race Car Aerodynamics</em>) — interaksi kit aero &amp; penanda aras GT3.</li>
  </ol>

  </details>

  <!-- LAMPIRAN AKHIR (ACCORDION): DO & DON'T (6 PASANG — AERO + DINAMIK) -->
  <details class="do-dont-acc">
    <summary>Lampiran Rujukan Pelajar: Panduan "Do &amp; Don't" (6 Perangkap Lazim Aero &amp; Dinamik)</summary>
    <div class="grid-2" style="margin-top:8px;">
      <div class="card-bad">
        <h4>✗ DON'T: Menetapkan Sudut Rear Diffuser &gt; 16°</h4>
        <p>Sudut terlalu curam memisahkan aliran udara daripada dinding atas (<em>stall</em>), meruntuhkan sedutan Venturi dan menaikkan seretan secara mendadak.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Kekalkan Diffuser 9°–13.5° dengan 4–6 Strakes</h4>
        <p>Sudut sederhana mengekalkan aliran melekat manakala <em>strakes</em> menyekat kebocoran sisi dan gangguan pusaran tayar belakang.</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Membuka DRS Semasa Membelok di Selekoh Laju</h4>
        <p>Membuka DRS memotong downforce belakang serta-merta dan melompatkan CoP ke hadapan CoG, mencetuskan <em>aero oversteer</em> yang sangat sukar diselamatkan.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Tutup DRS Sebelum Zon Brek &amp; Masuk Selekoh</h4>
        <p>Gunakan DRS hanya di laluan lurus penuh, dan aktifkan <em>Airbrake</em> ketika brek keras untuk memantapkan gandar belakang.</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Menekan 100% Gas Keluar Hairpin 75 km/j Tanpa Mengurut Pedal</h4>
        <p>Pada 75 km/j, tork gear rendah (<em>F = P/v</em>) sangat ganas ketika downforce hampir sifar—walaupun kereta AWD, tayar belakang boleh terus <em>wheelspin</em> dan berpusing.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Urut Pendikit (~40–50%) atau Naikkan Agihan ATTESA Depan</h4>
        <p>Beri masa untuk stereng diluruskan dan kelajuan meningkat sebelum menekan 100% gas, atau laras ATTESA menghampiri 44:56 di Tab 2 (Casis).</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Merendahkan Ride Height Statik Tanpa Semak Mampatan Spring</h4>
        <p>Ketinggian 50 mm kelihatan selamat di garaj, tetapi pada 260–285 km/j atau brek 1.8G, splitter boleh jatuh di bawah 38 mm (<em>choking / porpoising</em>).</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Semak h<sub>f</sub> Dinamik dalam Senario "Brek Hujung Lurus"</h4>
        <p>Keraskan spring hadapan (Tab 2) atau naikkan <em>h<sub>f</sub></em> statik (Tab 1) supaya ketinggian dinamik sentiasa selamat di atas 38 mm.</p>
      </div>
      <div class="card-bad">
        <h4>✗ DON'T: Menjalankan Simulasi CFD Kereta dengan Lantai Pegun</h4>
        <p>Lantai pegun membentuk lapisan sempadan tebal di bawah kereta, menyebabkan ramalan <em>splitter</em> dan <em>diffuser</em> CFD menyimpang jauh daripada realiti litar.</p>
      </div>
      <div class="card-good">
        <h4>✓ DO: Wajib Aktifkan Moving Ground &amp; Rotating Wheels dalam CFD</h4>
        <p>Tetapkan halaju lantai menyamai angin masuk (<em>V<sub>∞</sub></em>) dan putaran roda <em>ω = V/R</em> untuk profil tekanan bawah lantai yang sahih.</p>
      </div>
    </div>
  </details>
</body>
</html>`;

  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `Laporan_${cfgCode}.html`);
}
