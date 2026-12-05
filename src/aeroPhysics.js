// Enjin Fizik Kuasi-3D Berganding (Aero-Suspensi, Ground Effect, Venturi Diffuser, Lifting-Line Wing)
import { CAR_SPECS, WING_PROFILES } from './presets.js';

const RHO = 1.225; // kg/m^3 (aras laut, 15°C)
const G = 9.81;    // m/s^2
const NU = 1.48e-5; // Kelikatan kinematik udara (m^2/s)

export function enforceConstraints(raw) {
  const p = { ...raw };
  p.splitterLength = clamp(p.splitterLength, 0, 180);
  p.frontRideHeight = clamp(p.frontRideHeight, 50, 120);
  p.canards = [0, 1, 2].includes(Number(p.canards)) ? Number(p.canards) : 0;

  p.diffuserAngle = clamp(p.diffuserAngle, 0, 24);
  p.diffuserLength = clamp(p.diffuserLength, 300, 750);
  p.diffuserStrakes = [0, 2, 4, 6].includes(Number(p.diffuserStrakes)) ? Number(p.diffuserStrakes) : 4;
  p.rearRideHeight = clamp(p.rearRideHeight, 60, 140);

  // Pastikan sudut rake tidak terlalu ekstrem secara geometrik (belakang tidak lebih rendah >15mm dari hadapan)
  if (p.rearRideHeight < p.frontRideHeight - 15) {
    p.rearRideHeight = p.frontRideHeight - 15;
  }

  p.wingEnabled = Boolean(p.wingEnabled);
  if (!WING_PROFILES[p.wingProfile]) p.wingProfile = 'naca4412';
  p.wingSpan = clamp(p.wingSpan, 1400, 1900);
  p.wingChord = clamp(p.wingChord, 200, 380);
  p.wingAoA = clamp(p.wingAoA, 0, 24);
  p.wingHeight = clamp(p.wingHeight, 120, 350);
  if (!['S', 'M', 'L'].includes(p.endplateSize)) p.endplateSize = 'M';

  p.drsActive = Boolean(p.drsActive) && p.wingEnabled;
  p.airbrakeActive = Boolean(p.airbrakeActive) && p.wingEnabled;
  // Airbrake mengatasi DRS jika kedua-duanya ditekan serentak
  if (p.airbrakeActive && p.drsActive) {
    p.drsActive = false;
  }

  p.speedKmh = clamp(p.speedKmh, 72, 324);
  p.yawDeg = clamp(p.yawDeg, -12, 12);
  p.brakingG = clamp(p.brakingG, 0, 1.8);

  return p;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Number(v) || 0));
}

/**
 * Mengira daya aerodinamik pada ketinggian jalan dinamik tertentu (hf_mm, hr_mm) dan kelajuan V (m/s).
 */
function evaluateAeroAtState(p, V, hf_mm, hr_mm) {
  const q = 0.5 * RHO * V * V;
  const A_ref = CAR_SPECS.frontalArea_m2;
  const yawRad = (p.yawDeg * Math.PI) / 180;
  const cosYaw = Math.cos(yawRad);
  const yawDragFactor = 1 + 0.35 * Math.pow(Math.sin(yawRad), 2) * 4.5;
  const yawLossFactor = Math.max(0.75, cosYaw * cosYaw);

  const hf = hf_mm / 1000;
  const hr = hr_mm / 1000;
  const rakeDeg = (Math.atan2(hr - hf, CAR_SPECS.wheelbase_mm / 1000) * 180) / Math.PI;

  // ------------------------------------------------------------------
  // 1. BADAN ASAS GT-R R35
  // ------------------------------------------------------------------
  const bodyCdf = CAR_SPECS.baseCdf * (1 - 0.15 * Math.max(0, rakeDeg)); // rake positif sedikit kurangkan lift
  const bodyCd = CAR_SPECS.baseCd * yawDragFactor;
  const F_df_body = q * A_ref * bodyCdf;
  const F_drag_body = q * A_ref * bodyCd;

  // ------------------------------------------------------------------
  // 2. FRONT SPLITTER & GROUND EFFECT
  // ------------------------------------------------------------------
  const L_spl = p.splitterLength / 1000; // m
  const W_spl = 1.84; // m
  let F_df_splitter = 0;
  let F_drag_splitter = 0;
  let splitterChoked = false;
  let splitterCpPeak = -0.15;

  if (L_spl > 0.005) {
    // Nisbah ground effect h/L_eff
    const hRatio = hf / Math.max(0.18, L_spl + 0.15);
    // Faktor ground effect meningkat apabila h kecil, tetapi tercekik (choking) di bawah 38 mm
    let geFactor = 1.0 + 0.72 / (0.28 + hRatio * 2.2);
    if (hf_mm < 38) {
      splitterChoked = true;
      const chokeDrop = Math.max(0.35, 1 - Math.pow((38 - hf_mm) / 22, 1.6));
      geFactor *= chokeDrop;
    }
    // Kesan rake positif membantu aliran bawah lantai keluar dengan lebih lancar
    const rakeBoost = 1 + clamp(rakeDeg, -0.5, 2.0) * 0.08;
    const A_spl_eff = L_spl * W_spl * 1.45; // Termasuk zon tekanan tinggi atas bibir splitter
    const cl_spl = 1.12 * geFactor * rakeBoost * yawLossFactor;
    const cd_spl = 0.055 + 0.08 * (L_spl / 0.18);

    F_df_splitter = q * A_spl_eff * cl_spl;
    F_drag_splitter = q * A_spl_eff * cd_spl * yawDragFactor;
    splitterCpPeak = -clamp(0.45 * geFactor * (L_spl / 0.12), 0.15, 2.2);
  }

  // ------------------------------------------------------------------
  // 3. CANARDS / DIVE PLANES (HADAPAN)
  // ------------------------------------------------------------------
  let F_df_canards = 0;
  let F_drag_canards = 0;
  if (p.canards > 0) {
    const A_canard = p.canards === 1 ? 0.068 : 0.122; // Luas gabungan kiri+kanan (m^2)
    const cl_can = (p.canards === 1 ? 1.35 : 1.25) * yawLossFactor;
    const cd_can = p.canards === 1 ? 0.24 : 0.28;
    F_df_canards = q * A_canard * cl_can;
    F_drag_canards = q * A_canard * cd_can * yawDragFactor;
  }

  // ------------------------------------------------------------------
  // 4. REAR WING (PRANDTL LIFTING-LINE TERBALIK + DRS + AIRBRAKE)
  // ------------------------------------------------------------------
  let F_df_wing = 0;
  let F_drag_wing = 0;
  let wingCl = 0;
  let wingCd = 0;
  let wingStalled = false;
  let wingEffAoA = 0;
  let wingRe = 0;
  let wingAReff = 0;
  let wingUpwashBoost = 0;

  if (p.wingEnabled) {
    const prof = WING_PROFILES[p.wingProfile];
    const span = p.wingSpan / 1000;
    const chord = p.wingChord / 1000;
    const S_wing = span * chord;
    const AR = span / chord;

    // Pembetulan Endplate pada Aspect Ratio Efektif (Hoerner)
    const epHeight = p.endplateSize === 'S' ? 0.14 : p.endplateSize === 'M' ? 0.24 : 0.34;
    const AR_eff = AR * (1 + 1.9 * (epHeight / span));
    wingAReff = AR_eff;

    // Sudut serangan efektif termasuk DRS / Airbrake
    let alphaDeg = p.wingAoA;
    if (p.drsActive) {
      alphaDeg = Math.max(-2, p.wingAoA - 12.0);
    } else if (p.airbrakeActive) {
      alphaDeg = Math.min(42, p.wingAoA + 26.0);
    }
    wingEffAoA = alphaDeg;

    const alphaRad = (alphaDeg * Math.PI) / 180;
    const eOswald = p.endplateSize === 'L' ? 0.91 : p.endplateSize === 'M' ? 0.86 : 0.80;

    // Cerun angkatan 3D Lifting-Line
    const a3D = prof.clSlope2D / (1 + prof.clSlope2D / (Math.PI * eOswald * AR_eff));

    // Ketinggian pylon: jika terlalu rendah (<160mm), aliran bumbung mengganggu (wake loss)
    const wakeFactor = p.wingHeight < 170 ? 0.82 + 0.18 * ((p.wingHeight - 120) / 50) : 1.0;

    // Model Stall lembut selepas alphaStallDeg
    let cl_raw = prof.cl0 * (a3D / prof.clSlope2D) + a3D * alphaRad;
    let cd_stall = 0;

    if (alphaDeg > prof.alphaStallDeg) {
      const over = alphaDeg - prof.alphaStallDeg;
      if (!p.airbrakeActive) wingStalled = true;
      // Airbrake memang sengaja dipisahkan aliran untuk seretan tinggi
      const stallDrop = p.airbrakeActive
        ? Math.max(0.55, 1 - 0.015 * over)
        : Math.max(0.42, 1 - 0.048 * over - 0.002 * over * over);
      cl_raw *= stallDrop;
      cd_stall = 0.018 * Math.pow(over, 1.38);
    }

    // Pengiraan Reynolds (pembetulan kecil pada Cd0)
    wingRe = (V * chord) / NU;
    const reFactor = Math.pow(5e5 / Math.max(1e5, wingRe), 0.12);

    wingCl = Math.max(-0.1, cl_raw * wakeFactor * yawLossFactor);
    const cdi = (wingCl * wingCl) / (Math.PI * eOswald * AR_eff);
    const cd_ep = (p.endplateSize === 'L' ? 0.014 : p.endplateSize === 'M' ? 0.009 : 0.005);
    wingCd = (prof.cd0 * reFactor + cdi + cd_stall + cd_ep) * yawDragFactor;

    F_df_wing = q * S_wing * wingCl;
    F_drag_wing = q * S_wing * wingCd;

    // Kesan Upwash Pumping sayap belakang terhadap Diffuser (paling kuat pada pylon 170-290 mm)
    if (!wingStalled && !p.drsActive && wingCl > 0.3) {
      const hOpt = 1 - Math.abs(p.wingHeight - 230) / 220;
      wingUpwashBoost = clamp(0.14 * clamp(hOpt, 0.2, 1.0) * (wingCl / 1.2), 0, 0.16);
    }
  }

  // ------------------------------------------------------------------
  // 5. REAR DIFFUSER & FLAT UNDERBODY (1D VENTURI + PEMISAHAN ALIRAN)
  // ------------------------------------------------------------------
  const L_diff = p.diffuserLength / 1000;
  const W_diff = 1.48; // Lebar saluran diffuser antara tayar belakang (m)
  const thetaDeg = p.diffuserAngle;
  const thetaRad = (thetaDeg * Math.PI) / 180;

  let F_df_diffuser = 0;
  let F_drag_diffuser = 0;
  let diffuserStalled = false;
  let diffuserCpPeak = -0.1;
  let diffAreaRatio = 1.0;

  if (thetaDeg > 0.5) {
    // Ketinggian masuk (tekak diffuser) & keluar
    const h_in = Math.max(0.032, (hf + hr) * 0.5);
    const h_out = hr + L_diff * Math.tan(thetaRad);
    diffAreaRatio = clamp(h_out / h_in, 1.0, 5.5);

    // Pemulihan tekanan 1D Venturi (Bernoulli + Kesinambungan)
    const cp_ideal = 1 - Math.pow(1 / diffAreaRatio, 2);

    // Kecekapan strakes (mengurangkan kebocoran pusaran sisi)
    const strakeEff = p.diffuserStrakes === 0 ? 0.68
      : p.diffuserStrakes === 2 ? 0.80
      : p.diffuserStrakes === 4 ? 0.90
      : 0.95;

    // Sudut stall diffuser meningkat sedikit dengan strakes & upwash sayap belakang
    const thetaStall = 13.2 + (p.diffuserStrakes * 0.22) + (wingUpwashBoost * 10);

    let flowAttachedEff = 1.0;
    let diffStallDrag = 0;
    if (thetaDeg > thetaStall) {
      diffuserStalled = true;
      const over = thetaDeg - thetaStall;
      flowAttachedEff = Math.max(0.28, 1 - 0.085 * over - 0.004 * over * over);
      diffStallDrag = 0.025 * over;
    }

    // Kesan ground effect & choking bawah lantai belakang
    const floorChoke = hf_mm < 35 ? 0.72 : 1.0;
    const rakeUnderbody = 1 + clamp(rakeDeg, -0.5, 2.2) * 0.14;

    const cp_eff = cp_ideal * strakeEff * flowAttachedEff * (1 + wingUpwashBoost) * floorChoke * rakeUnderbody * yawLossFactor;
    const A_diff_eff = L_diff * W_diff * 1.55; // Termasuk sedutan tekak lantai rata sebelum diffuser

    F_df_diffuser = q * A_diff_eff * cp_eff * 0.70;
    // Diffuser sangat cekap (drag jauh lebih rendah daripada sayap untuk downforce setara)
    const cd_diff = (0.038 * cp_eff + 0.004 * p.diffuserStrakes + diffStallDrag) * yawDragFactor;
    F_drag_diffuser = q * A_diff_eff * cd_diff;
    diffuserCpPeak = -clamp(cp_eff * 1.35, 0.1, 1.9);
  }

  // ------------------------------------------------------------------
  // AGIHAN DAYA HADAPAN VS BELAKANG & CENTER OF PRESSURE (CoP)
  // ------------------------------------------------------------------
  // Kedudukan paksi-x (0.0 = Gandar Hadapan, 1.0 = Gandar Belakang)
  // Splitter: -0.22 WB (di hadapan gandar hadapan)
  // Canards:  -0.18 WB
  // Badan:     0.50 WB
  // Diffuser:  0.86 WB (di sekitar gandar belakang & lantai belakang)
  // Rear Wing: 1.24 WB (di belakang gandar belakang — tuas panjang!)

  const x_body = 0.50;
  const x_spl = -0.22;
  const x_can = -0.18;
  const x_diff = 0.78;
  const x_wing = 1.24;

  // Kira beban menegak pada gandar hadapan & belakang melalui imbangan momen
  const contribFront = (F, x) => F * (1 - x);
  const contribRear = (F, x) => F * x;

  const F_df_front =
    contribFront(F_df_body, x_body) +
    contribFront(F_df_splitter, x_spl) +
    contribFront(F_df_canards, x_can) +
    contribFront(F_df_diffuser, x_diff) +
    contribFront(F_df_wing, x_wing);

  const F_df_rear =
    contribRear(F_df_body, x_body) +
    contribRear(F_df_splitter, x_spl) +
    contribRear(F_df_canards, x_can) +
    contribRear(F_df_diffuser, x_diff) +
    contribRear(F_df_wing, x_wing);

  const totalDownforce = F_df_front + F_df_rear;
  const totalDrag = F_drag_body + F_drag_splitter + F_drag_canards + F_drag_diffuser + F_drag_wing;

  const totalCd = totalDrag / (q * A_ref + 1e-9);
  const totalCdf = totalDownforce / (q * A_ref + 1e-9);
  const ldRatio = totalDownforce / (totalDrag + 1e-9);

  // Aero Balance (% Hadapan) dan Kedudukan CoP (% dari Gandar Hadapan)
  const aeroBalanceFrontPct = totalDownforce > 30
    ? clamp((F_df_front / totalDownforce) * 100, 5, 95)
    : 50.0;

  // x_CoP dalam % wheelbase dari gandar hadapan (0% = gandar hadapan, 100% = gandar belakang)
  // Nota: CoG berada pada (1 - cogFrontRatio)*100 = 47% dari gandar hadapan (sebab 53% berat di hadapan)
  const copFromFrontPct = 100 - aeroBalanceFrontPct;
  const cogFromFrontPct = (1 - CAR_SPECS.cogFrontRatio) * 100; // 47.0%

  return {
    q,
    totalDownforce,
    totalDrag,
    totalCd,
    totalCdf,
    ldRatio,
    F_df_front,
    F_df_rear,
    aeroBalanceFrontPct,
    copFromFrontPct,
    cogFromFrontPct,
    rakeDeg,
    components: {
      body: { df: F_df_body, drag: F_drag_body, x: x_body },
      splitter: { df: F_df_splitter, drag: F_drag_splitter, x: x_spl, choked: splitterChoked, cpPeak: splitterCpPeak },
      canards: { df: F_df_canards, drag: F_drag_canards, x: x_can },
      diffuser: { df: F_df_diffuser, drag: F_drag_diffuser, x: x_diff, stalled: diffuserStalled, cpPeak: diffuserCpPeak, areaRatio: diffAreaRatio },
      wing: { df: F_df_wing, drag: F_drag_wing, x: x_wing, stalled: wingStalled, cl: wingCl, cd: wingCd, effAoA: wingEffAoA, re: wingRe, arEff: wingAReff, upwashBoost: wingUpwashBoost }
    }
  };
}

/**
 * Penyelesai Berganding Aero-Suspensi (Gelung Berulang)
 */
export function solveCarAero(rawParams) {
  const p = enforceConstraints(rawParams);
  const V = p.speedKmh / 3.6;

  // Pemindahan berat semasa brek (N)
  const brakeTransferN = (CAR_SPECS.mass_kg * (p.brakingG * G) * CAR_SPECS.cogHeight_m) / (CAR_SPECS.wheelbase_mm / 1000);

  let hf_dyn = p.frontRideHeight;
  let hr_dyn = p.rearRideHeight;
  let aero = null;

  // 6 iterasi gelung berganding Aero <-> Suspensi
  for (let i = 0; i < 6; i++) {
    aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn);
    const squatFront_mm = ((aero.F_df_front + brakeTransferN) / CAR_SPECS.springFront_Nm) * 1000;
    const squatRear_mm = ((aero.F_df_rear - brakeTransferN) / CAR_SPECS.springRear_Nm) * 1000;

    // Bump stop fizikal minimum 22 mm
    const next_hf = clamp(p.frontRideHeight - squatFront_mm, 22, p.frontRideHeight + 25);
    const next_hr = clamp(p.rearRideHeight - squatRear_mm, 25, p.rearRideHeight + 35);

    hf_dyn = 0.5 * hf_dyn + 0.5 * next_hf;
    hr_dyn = 0.5 * hr_dyn + 0.5 * next_hr;
  }
  aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn);

  // ------------------------------------------------------------------
  // PRESTASI LITAR: V_max (Bisection) & Daya-G Selekoh pada 200 km/j
  // ------------------------------------------------------------------
  const P_wheel = CAR_SPECS.enginePower_W * CAR_SPECS.drivetrainEff;
  let vLo = 20;
  let vHi = 115; // ~414 km/j
  for (let iter = 0; iter < 24; iter++) {
    const vMid = 0.5 * (vLo + vHi);
    const st = evaluateAeroAtState(p, vMid, Math.max(30, p.frontRideHeight - 8), Math.max(35, p.rearRideHeight - 8));
    const F_rr = CAR_SPECS.rollingResistance * Math.max(0, CAR_SPECS.mass_kg * G + st.totalDownforce);
    const P_req = (st.totalDrag + F_rr) * vMid;
    if (P_req < P_wheel) vLo = vMid;
    else vHi = vMid;
  }
  const vMaxKmh = ((vLo + vHi) * 0.5) * 3.6;

  // Daya-G selekoh pada kelajuan rujukan 200 km/j (55.56 m/s)
  const st200 = evaluateAeroAtState(p, 200 / 3.6, hf_dyn, hr_dyn);
  const weightN = CAR_SPECS.mass_kg * G;
  // Penalti kecil pada cengkaman jika kereta sangat tidak seimbang (oversteer/understeer melampau)
  const balanceError = Math.abs(aero.aeroBalanceFrontPct - 47.0);
  const balanceEff = st200.totalDownforce > 300 ? Math.max(0.88, 1 - Math.max(0, balanceError - 5) * 0.006) : 1.0;
  const corneringG = CAR_SPECS.tireMu * balanceEff * Math.max(0.6, (weightN + st200.totalDownforce) / weightN);

  // Jarak brek 200 -> 80 km/j (anggaran tenaga kinetik dengan purata daya aerodinamik)
  const v1 = 200 / 3.6;
  const v2 = 80 / 3.6;
  const stMidBrake = evaluateAeroAtState(p, 140 / 3.6, hf_dyn, hr_dyn);
  const aBrakeAvg = (CAR_SPECS.tireMu * (weightN + stMidBrake.totalDownforce) + stMidBrake.totalDrag) / CAR_SPECS.mass_kg;
  const brakingDist200to80_m = (v1 * v1 - v2 * v2) / (2 * aBrakeAvg);

  // ------------------------------------------------------------------
  // PROFIL TEKANAN BAWAH LANTAI Cp(x) (26 stesen dari x=0% hingga 100% panjang kereta)
  // ------------------------------------------------------------------
  const cpProfile = [];
  for (let i = 0; i <= 25; i++) {
    const u = i / 25; // 0 = muncung hadapan, 1 = ekor belakang
    let cp = -0.08;
    // Zon Front Splitter (u: 0.00 - 0.16)
    if (u < 0.22) {
      const bell = Math.exp(-Math.pow((u - 0.07) / 0.055, 2));
      cp = 0.25 * Math.exp(-u * 25) + aero.components.splitter.cpPeak * bell;
    }
    // Zon Lantai Rata Tengah (u: 0.22 - 0.72)
    else if (u < 0.72) {
      const floorSuction = -0.18 - clamp(aero.rakeDeg, 0, 2.5) * 0.09;
      cp = p.splitterLength > 0 ? floorSuction : -0.05;
    }
    // Zon Tekak & Saluran Rear Diffuser (u: 0.72 - 1.00)
    else {
      const throatBell = Math.exp(-Math.pow((u - 0.77) / 0.055, 2));
      const recovery = (u - 0.77) / 0.23;
      const baseEnd = -0.12;
      if (aero.components.diffuser.stalled) {
        // Runtuhan tekanan akibat pemisahan aliran
        cp = aero.components.diffuser.cpPeak * 0.55 * throatBell + baseEnd * Math.max(0, recovery);
      } else {
        cp = aero.components.diffuser.cpPeak * throatBell + baseEnd * Math.max(0, recovery);
      }
    }
    cpProfile.push({ u, cp: Number(cp.toFixed(3)) });
  }

  // ------------------------------------------------------------------
  // DIAGNOSTIK PINTAR (STATUS & GERAK HATI PELAJAR)
  // ------------------------------------------------------------------
  const warnings = [];
  let status = 'ok'; // 'ok' | 'warn' | 'danger'
  let balanceVerdict = 'Seimbang (Neutral)';

  if (aero.totalDownforce < 100) {
    balanceVerdict = 'Baseline (Lift / Rendah)';
  } else if (aero.aeroBalanceFrontPct > 53.5) {
    balanceVerdict = 'Oversteer (Ekor Liar)';
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Oversteer Aerodinamik (CoP Terlalu ke Hadapan)',
      msg: `Agihan aero hadapan ${aero.aeroBalanceFrontPct.toFixed(1)}% melebihi berat hadapan (53%). Tambahkan sudut sayap belakang atau aktifkan diffuser untuk menarik CoP ke belakang.`
    });
  } else if (aero.aeroBalanceFrontPct > 50.5) {
    balanceVerdict = 'Sedikit Oversteer (Tajam)';
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Imbangan Aero Condong ke Hadapan',
      msg: `Aero balance ${aero.aeroBalanceFrontPct.toFixed(1)}% hadapan menjadikan kereta sangat responsif tetapi sensitif di selekoh laju.`
    });
  } else if (aero.aeroBalanceFrontPct < 39.0) {
    balanceVerdict = 'Understeer Berat (Hidung Membuang)';
    status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Understeer Aerodinamik (CoP Terlalu ke Belakang)',
      msg: `Hanya ${aero.aeroBalanceFrontPct.toFixed(1)}% downforce di hadapan. Panjangkan front splitter atau tambah canards untuk mengimbangi sayap belakang.`
    });
  } else {
    balanceVerdict = 'Seimbang (Ideal GT3)';
  }

  if (aero.components.diffuser.stalled) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Rear Diffuser Mengalami Stall (Pemisahan Aliran)',
      msg: `Sudut diffuser ${p.diffuserAngle.toFixed(1)}° terlalu curam — aliran udara terpisah dari dinding atas. Turunkan sudut ke 10°–13.5° atau tambah strakes untuk memulihkan sedutan Venturi.`
    });
  }

  if (aero.components.wing.stalled) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Rear Wing Mengalami Stall',
      msg: `Sudut serangan sayap ${aero.components.wing.effAoA.toFixed(1)}° melepasi had kritikal profil ${WING_PROFILES[p.wingProfile].name}. Drag melonjak tajam manakala downforce merosot.`
    });
  }

  if (aero.components.splitter.choked) {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Front Splitter Tercekik (Ground Effect Choking)',
      msg: `Ketinggian dinamik hadapan jatuh ke ${hf_dyn.toFixed(1)} mm (<38 mm) akibat mampatan suspensi. Naikkan ride height hadapan supaya aliran bawah lantai tidak tersekat.`
    });
  }

  if (p.drsActive) {
    warnings.push({
      level: 'info',
      title: 'DRS Aktif — Mod Laluan Lurus',
      msg: `Sudut sayap dikurangkan 12° untuk memotong seretan. Pastikan DRS ditutup sebelum masuk selekoh kerana CoP beralih ke hadapan.`
    });
  }

  if (p.airbrakeActive) {
    warnings.push({
      level: 'info',
      title: 'Active Airbrake Aktif',
      msg: `Sayap belakang dicondongkan ke ${aero.components.wing.effAoA.toFixed(1)}° untuk menjana seretan brek tambahan dan menstabilkan ekor semasa brek keras.`
    });
  }

  return {
    params: p,
    speedMs: V,
    hf_dyn_mm: hf_dyn,
    hr_dyn_mm: hr_dyn,
    squatFront_mm: p.frontRideHeight - hf_dyn,
    squatRear_mm: p.rearRideHeight - hr_dyn,
    ...aero,
    downforceKgf: aero.totalDownforce / G,
    dragKgf: aero.totalDrag / G,
    vMaxKmh,
    corneringG,
    brakingDist200to80_m,
    cpProfile,
    status,
    balanceVerdict,
    warnings
  };
}

/**
 * Penjanaan lengkung Trade-Off (V_max vs Cornering G) dengan mengubah sudut sayap 0..18 deg
 */
export function computeTradeoffCurve(rawParams) {
  const base = enforceConstraints(rawParams);
  const pts = [];
  const angles = [0, 3, 6, 9, 12, 15, 18];
  for (const a of angles) {
    const res = solveCarAero({ ...base, wingEnabled: true, wingAoA: a, drsActive: false, airbrakeActive: false });
    pts.push({
      aoa: a,
      vMaxKmh: res.vMaxKmh,
      corneringG: res.corneringG,
      ld: res.ldRatio
    });
  }
  return pts;
}

/**
 * Penjanaan data sweep kelajuan (50 hingga 300 km/j) untuk eksport CSV & Laporan
 */
export function computeSpeedSweep(rawParams) {
  const base = enforceConstraints(rawParams);
  const rows = [];
  for (let spd = 60; spd <= 300; spd += 20) {
    const r = solveCarAero({ ...base, speedKmh: spd });
    rows.push({
      speedKmh: spd,
      downforceN: r.totalDownforce,
      downforceKgf: r.downforceKgf,
      dragN: r.totalDrag,
      ldRatio: r.ldRatio,
      aeroBalanceFrontPct: r.aeroBalanceFrontPct,
      hf_dyn_mm: r.hf_dyn_mm,
      hr_dyn_mm: r.hr_dyn_mm
    });
  }
  return rows;
}
