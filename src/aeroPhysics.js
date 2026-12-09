// Enjin Fizik Kuasi-3D Berganding v8 — Orkestra 5 Bidang (BNR34 GT3)
// 1. Aerodinamik (16-Stesen Sayap, Sigmoid Diffuser, Ground Seal, Roll Seal, Drag Pitch)
// 2. Suspensi & Olengan (Series Tire+Wheel Rate Hz, ARB Stiffness & Exact LLTD)
// 3. Model Tayar Tak Linear (Simplified Pacejka MF 5.2, Load Sensitivity & 4-Wheel Friction Circles)
// 4. Dinamik Brek (Brake Bias % Depan, Imbangan Lockup Depan vs Belakang)
// 5. Pacuan AWD R34 (ATTESA E-TS 0:100 - 50:50 & Cengkaman Keluar Selekoh)
import { CAR_SPECS, WING_PROFILES } from './presets.js';

const RHO = 1.225;  // kg/m^3 (aras laut, 15°C)
const G = 9.81;     // m/s^2
const NU = 1.48e-5; // Kelikatan kinematik udara (m^2/s)

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Number(v) || 0));
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-clamp(x, -30, 30)));
}

export function enforceConstraints(raw) {
  const p = { ...raw };
  p.splitterLength = clamp(p.splitterLength, 0, 180);
  p.frontRideHeight = clamp(p.frontRideHeight, 50, 120);
  p.canards = [0, 1, 2].includes(Number(p.canards)) ? Number(p.canards) : 0;

  p.diffuserAngle = clamp(p.diffuserAngle, 0, 24);
  p.diffuserLength = clamp(p.diffuserLength, 300, 750);
  p.diffuserStrakes = [0, 2, 4, 6].includes(Number(p.diffuserStrakes)) ? Number(p.diffuserStrakes) : 4;
  p.rearRideHeight = clamp(p.rearRideHeight, 60, 140);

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
  if (p.airbrakeActive && p.drsActive) {
    p.drsActive = false;
  }

  p.speedKmh = clamp(p.speedKmh, 72, 324);
  p.yawDeg = clamp(p.yawDeg, -12, 12);
  p.brakingG = clamp(p.brakingG, 0, 1.8);
  p.throttlePct = clamp(p.throttlePct ?? 35, 0, 100);
  if (p.brakingG > 0.1) p.throttlePct = 0;

  // Talaan Mekanikal 5 Bidang
  p.springFrontCorner = clamp(p.springFrontCorner ?? CAR_SPECS.defaultSpringFrontCorner, 50, 240);
  p.springRearCorner = clamp(p.springRearCorner ?? CAR_SPECS.defaultSpringRearCorner, 50, 240);
  p.arbFront = clamp(p.arbFront ?? CAR_SPECS.defaultArbFront, 0, 200);
  p.arbRear = clamp(p.arbRear ?? CAR_SPECS.defaultArbRear, 0, 120);
  p.brakeBiasFront = clamp(p.brakeBiasFront ?? CAR_SPECS.defaultBrakeBiasFront, 50, 68);
  p.awdFrontPct = clamp(p.awdFrontPct ?? CAR_SPECS.defaultAwdFrontPct, 0, 50);
  p.trackSurface = p.trackSurface === 'smooth' ? 'smooth' : 'bumpy';

  return p;
}

/**
 * Bidang 2: Mengira Series Ride Rate (Spring + Tayar), Ride Frequency (Hz),
 * Kekakuan Olengan (ARB + Spring) & Lateral Load Transfer Distribution (LLTD_f)
 */
export function computeSuspensionAndRoll(p) {
  const kwF = p.springFrontCorner * 1000; // N/m per sudut
  const kwR = p.springRearCorner * 1000;
  const kt = CAR_SPECS.tireVertStiff_Nm;  // 310,000 N/m per sudut

  // Series ride rate (spring + kekakuan menegak tayar slick)
  const kRideCornerF = (kwF * kt) / (kwF + kt);
  const kRideCornerR = (kwR * kt) / (kwR + kt);
  const kFrontAxle_Nm = 2 * kRideCornerF;
  const kRearAxle_Nm = 2 * kRideCornerR;

  const ms = CAR_SPECS.sprungMass_kg;
  const mSf = ms * CAR_SPECS.cogFrontRatio;
  const mSr = ms * (1 - CAR_SPECS.cogFrontRatio);

  const fnFrontHz = (1 / (2 * Math.PI)) * Math.sqrt(kFrontAxle_Nm / mSf);
  const fnRearHz = (1 / (2 * Math.PI)) * Math.sqrt(kRearAxle_Nm / mSr);

  // Kekakuan Olengan (Roll Stiffness) & LLTD (Pillar B, Sec. 3.4)
  const tf = CAR_SPECS.trackFront_m;
  const tr = CAR_SPECS.trackRear_m;
  const K_susp_f = 0.5 * kwF * tf * tf + p.arbFront * 1000;
  const K_susp_r = 0.5 * kwR * tr * tr + p.arbRear * 1000;
  const K_tire_f = 0.5 * kt * tf * tf;
  const K_tire_r = 0.5 * kt * tr * tr;
  const K_eff_f = (K_susp_f * K_tire_f) / (K_susp_f + K_tire_f);
  const K_eff_r = (K_susp_r * K_tire_r) / (K_susp_r + K_tire_r);
  const K_eff_tot = K_eff_f + K_eff_r;

  const L = CAR_SPECS.wheelbase_mm / 1000;
  const aS = L * (1 - CAR_SPECS.cogFrontRatio);
  const hRa = CAR_SPECS.rollCenterFront_m + (aS / L) * (CAR_SPECS.rollCenterRear_m - CAR_SPECS.rollCenterFront_m);
  const rollArm = CAR_SPECS.sprungCgHeight_m - hRa;

  // Pada rujukan 1.0 G melintang
  const M_phi1 = ms * G * rollArm;
  const phi1Rad = M_phi1 / Math.max(1000, K_eff_tot - ms * G * rollArm);
  const rollDegPerG = (phi1Rad * 180) / Math.PI;

  const dFzFrontPerG = (1 / tf) * (
    CAR_SPECS.unsprungFront_kg * G * CAR_SPECS.wheelRadius_m +
    mSf * G * CAR_SPECS.rollCenterFront_m +
    (K_eff_f / K_eff_tot) * (M_phi1 + ms * G * rollArm * phi1Rad)
  );
  const dFzRearPerG = (1 / tr) * (
    CAR_SPECS.unsprungRear_kg * G * CAR_SPECS.wheelRadius_m +
    mSr * G * CAR_SPECS.rollCenterRear_m +
    (K_eff_r / K_eff_tot) * (M_phi1 + ms * G * rollArm * phi1Rad)
  );
  const lltdFrontPct = (dFzFrontPerG / (dFzFrontPerG + dFzRearPerG)) * 100;

  return {
    kFrontAxle_Nm,
    kRearAxle_Nm,
    fnFrontHz,
    fnRearHz,
    K_eff_f,
    K_eff_r,
    K_eff_tot,
    rollArm,
    rollDegPerG,
    dFzFrontPerG,
    dFzRearPerG,
    lltdFrontPct
  };
}

/**
 * Bidang 3: Simplified Pacejka MF 5.2 (Load Sensitivity & Cornering Stiffness)
 */
export function pacejkaTireProps(Fz_raw) {
  const Fz = Math.max(100, Fz_raw);
  const Fz0 = CAR_SPECS.Fz0;
  const dfz = Math.max(-0.95, (Fz - Fz0) / Fz0);
  const muX = Math.max(0.3, CAR_SPECS.pDx1 + CAR_SPECS.pDx2 * dfz);
  const muY = Math.max(0.3, CAR_SPECS.pDy1 + CAR_SPECS.pDy2 * dfz);
  const FxMax = muX * Fz;
  const FyMax = muY * Fz;
  // MF 5.2 Cornering Stiffness C_Falpha (N/rad)
  const C_alpha = CAR_SPECS.pKy1 * Fz0 * Math.sin(2 * Math.atan(Fz / (CAR_SPECS.pKy2 * Fz0)));
  return { Fz, muX, muY, FxMax, FyMax, C_alpha };
}

function evaluateAeroAtState(p, V, hf_mm, hr_mm, rollSealEff = 1.0) {
  const q = 0.5 * RHO * V * V;
  const A_ref = CAR_SPECS.frontalArea_m2;
  const WB = CAR_SPECS.wheelbase_mm / 1000;
  const yawRad = (p.yawDeg * Math.PI) / 180;
  const cosYaw = Math.cos(yawRad);
  const yawDragFactor = 1 + 0.35 * Math.pow(Math.sin(yawRad), 2) * 4.5;
  const yawLossFactor = Math.max(0.75, cosYaw * cosYaw);

  const hf = hf_mm / 1000;
  const hr = hr_mm / 1000;
  const hMid = 0.5 * (hf + hr);
  const rakeDeg = (Math.atan2(hr - hf, WB) * 180) / Math.PI;

  // 1. Badan Asas BNR34
  const bodyCdf = CAR_SPECS.baseCdf * (1 - 0.15 * Math.max(0, rakeDeg));
  const F_df_body = q * A_ref * bodyCdf;
  const F_drag_body_form = q * A_ref * CAR_SPECS.baseCdForm * yawDragFactor;
  const F_drag_body_friction = q * A_ref * CAR_SPECS.baseCdFriction;
  const F_drag_body_cooling = q * A_ref * CAR_SPECS.baseCdCooling;
  const F_drag_body = F_drag_body_form + F_drag_body_friction + F_drag_body_cooling;

  // Smooth Sigmoid Choking (tiada tebing keras!)
  const chokeEff = 0.35 + 0.65 * sigmoid((hf_mm - 34.0) / 3.8);
  const chokeSeverity = clamp(1.0 - chokeEff, 0.0, 0.65);

  // 2. Front Splitter & Ground Effect
  const L_spl = p.splitterLength / 1000;
  const W_spl = 1.84;
  let F_df_splitter = 0;
  let F_drag_splitter = 0;
  let splitterChoked = false;
  let splitterCpPeak = -0.15;
  const frontWheelWakeEff = 0.90 + p.canards * 0.045;

  if (L_spl > 0.005) {
    if (hf_mm < 38.0) splitterChoked = true;
    const hRatio = hf / Math.max(0.18, L_spl + 0.15);
    const geFactor = (1.0 + 0.72 / (0.28 + hRatio * 2.2)) * chokeEff;
    const rakeBoost = 1 + clamp(rakeDeg, -0.5, 2.0) * 0.08;
    const A_spl_eff = L_spl * W_spl * 1.48;
    const cl_spl = 1.28 * geFactor * rakeBoost * frontWheelWakeEff * yawLossFactor * (0.5 + 0.5 * rollSealEff);
    const cd_spl = 0.055 + 0.075 * (L_spl / 0.18) + 0.14 * chokeSeverity;

    F_df_splitter = q * A_spl_eff * cl_spl;
    F_drag_splitter = q * A_spl_eff * cd_spl * yawDragFactor;
    splitterCpPeak = -clamp(0.48 * geFactor * (L_spl / 0.12), 0.15, 2.2);
  }

  // 3. Canards
  let F_df_canards = 0;
  let F_drag_canards = 0;
  if (p.canards > 0) {
    const A_canard = p.canards === 1 ? 0.078 : 0.138;
    const cl_can = (p.canards === 1 ? 1.42 : 1.32) * yawLossFactor;
    const cd_can = p.canards === 1 ? 0.22 : 0.26;
    F_df_canards = q * A_canard * cl_can;
    F_drag_canards = q * A_canard * cd_can * yawDragFactor;
  }

  // 4. Rear Wing (16-Stesen)
  let F_df_wing = 0;
  let F_drag_wing = 0;
  let wingCl = 0;
  let wingCd = 0;
  let wingStalled = false;
  let wingEffAoA = 0;
  let wingRe = 0;
  let wingAReff = 0;
  let wingUpwashBoost = 0;
  const wingStations = [];

  if (p.wingEnabled) {
    const prof = WING_PROFILES[p.wingProfile];
    const span = p.wingSpan / 1000;
    const chord = p.wingChord / 1000;
    const AR = span / chord;
    const epHeight = p.endplateSize === 'S' ? 0.14 : p.endplateSize === 'M' ? 0.24 : 0.34;
    const AR_eff = AR * (1 + 1.9 * (epHeight / span));
    wingAReff = AR_eff;

    let alphaDeg = p.wingAoA;
    if (p.drsActive) alphaDeg = Math.max(-2, p.wingAoA - 12.0);
    else if (p.airbrakeActive) alphaDeg = Math.min(42, p.wingAoA + 26.0);
    wingEffAoA = alphaDeg;

    const alphaRad = (alphaDeg * Math.PI) / 180;
    const eOswald = p.endplateSize === 'L' ? 0.91 : p.endplateSize === 'M' ? 0.86 : 0.80;
    const a3D = prof.clSlope2D / (1 + prof.clSlope2D / (Math.PI * eOswald * AR_eff));

    let cl_base = prof.cl0 * (a3D / prof.clSlope2D) + a3D * alphaRad;
    let cd_stall = 0;
    if (alphaDeg > prof.alphaStallDeg) {
      const over = alphaDeg - prof.alphaStallDeg;
      if (!p.airbrakeActive) wingStalled = true;
      const stallDrop = p.airbrakeActive
        ? Math.max(0.55, 1 - 0.015 * over)
        : Math.max(0.42, 1 - 0.048 * over - 0.002 * over * over);
      cl_base *= stallDrop;
      cd_stall = 0.018 * Math.pow(over, 1.38);
    }

    wingRe = (V * chord) / NU;
    const reFactor = Math.pow(5e5 / Math.max(1e5, wingRe), 0.12);
    const cd_ep = p.endplateSize === 'L' ? 0.014 : p.endplateSize === 'M' ? 0.009 : 0.005;

    const N = 16;
    const dy = span / N;
    const wakeDepth = clamp(0.24 - (p.wingHeight - 120) / 1000, 0.06, 0.24);
    const epSeal = p.endplateSize === 'L' ? 0.86 : p.endplateSize === 'M' ? 0.76 : 0.64;

    let clWeightedSum = 0;
    let cdWeightedSum = 0;

    for (let i = 0; i < N; i++) {
      const yNorm = -1 + (2 * (i + 0.5)) / N;
      const rAbs = Math.abs(yNorm);
      const yMm = yNorm * (p.wingSpan / 2);

      const qRatio = 1.0 - wakeDepth * Math.exp(-Math.pow(rAbs / 0.42, 2));
      const tipFactor = 1.0 - (1.0 - epSeal) * Math.pow(rAbs, 4);

      const cl_i = Math.max(-0.1, cl_base * tipFactor * yawLossFactor);
      const cdi_i = (cl_i * cl_i) / (Math.PI * eOswald * AR_eff);
      const cd_i = (prof.cd0 * reFactor + cdi_i + cd_stall + cd_ep) * yawDragFactor;

      const dF = q * qRatio * (chord * dy) * cl_i;
      const dD = q * qRatio * (chord * dy) * cd_i;
      const dF_dy = dF / dy;

      F_df_wing += dF;
      F_drag_wing += dD;
      clWeightedSum += cl_i * qRatio;
      cdWeightedSum += cd_i * qRatio;

      let zone = 'Aliran Bersih';
      if (wingStalled) zone = 'Stall';
      else if (rAbs < 0.36) zone = 'Cabin Wake';
      else if (rAbs > 0.82) zone = 'Tip / Endplate';

      wingStations.push({ idx: i + 1, yNorm, yMm, qRatio, tipFactor, cl: cl_i, cd: cd_i, dF, dD, dF_dy, zone });
    }

    wingCl = clWeightedSum / N;
    wingCd = cdWeightedSum / N;

    if (!wingStalled && !p.drsActive && wingCl > 0.3) {
      const hOpt = 1 - Math.abs(p.wingHeight - 230) / 220;
      wingUpwashBoost = clamp(0.14 * clamp(hOpt, 0.2, 1.0) * (wingCl / 1.2), 0, 0.16);
    }
  }

  // 5. Rear Diffuser (Smooth Sigmoid Stall + Ground Seal + Roll Seal)
  const L_diff = p.diffuserLength / 1000;
  const W_diff = 1.48;
  const thetaDeg = p.diffuserAngle;
  const thetaRad = (thetaDeg * Math.PI) / 180;

  let F_df_diffuser = 0;
  let F_drag_diffuser = 0;
  let diffuserStalled = false;
  let diffuserCpPeak = -0.1;
  let diffAreaRatio = 1.0;
  let diffuserGroundSeal = 1.0;

  if (thetaDeg > 0.5) {
    const h_in = Math.max(0.032, (hf + hr) * 0.5);
    const h_out = hr + L_diff * Math.tan(thetaRad);
    diffAreaRatio = clamp(h_out / h_in, 1.0, 5.5);

    const cp_ideal = 1 - Math.pow(1 / diffAreaRatio, 2);
    const strakeEff = p.diffuserStrakes === 0 ? 0.65
      : p.diffuserStrakes === 2 ? 0.78
      : p.diffuserStrakes === 4 ? 0.89
      : 0.95;

    diffuserGroundSeal = 0.55 + 0.45 * sigmoid(-(hr_mm - 110.0) / 8.5);
    const thetaStall = 13.0 + p.diffuserStrakes * 0.22 + wingUpwashBoost * 8.0;
    const flowAttachedEff = 0.28 + 0.72 * sigmoid(-(thetaDeg - (thetaStall + 0.5)) / 1.45);
    if (thetaDeg > thetaStall) diffuserStalled = true;

    const floorChoke = 0.65 + 0.35 * chokeEff;
    const rakeUnderbody = 1 + clamp(rakeDeg, -0.5, 2.2) * 0.13;

    const cp_attached_ref = cp_ideal * strakeEff * diffuserGroundSeal * (1 + wingUpwashBoost) * rakeUnderbody * yawLossFactor;
    const cp_eff = cp_attached_ref * flowAttachedEff * floorChoke * rollSealEff;
    const A_diff_eff = L_diff * W_diff * 1.55;

    F_df_diffuser = q * A_diff_eff * cp_eff * 0.62;
    const sepLoss = clamp(1.0 - flowAttachedEff, 0.0, 0.72);
    const cd_diff = (0.040 * cp_attached_ref + 0.004 * p.diffuserStrakes + 0.16 * sepLoss + 0.08 * chokeSeverity) * yawDragFactor;
    F_drag_diffuser = q * A_diff_eff * cd_diff;
    diffuserCpPeak = -clamp(cp_eff * 1.35, 0.1, 1.9);
  }

  // 6. Tork Angguk Seretan (Drag Pitching Torque)
  const z_body = hMid + 0.54;
  const z_spl = hf + 0.02;
  const z_can = hf + 0.26;
  const z_diff = hr + 0.14;
  const z_wing = hMid + 0.78 + p.wingHeight / 1000;

  const dragPitchMoment_Nm =
    F_drag_body * z_body +
    F_drag_splitter * z_spl +
    F_drag_canards * z_can +
    F_drag_diffuser * z_diff +
    F_drag_wing * z_wing;
  const dragPitchTransferN = dragPitchMoment_Nm / WB;

  const x_body = 0.50;
  const x_spl = -0.22;
  const x_can = -0.18;
  const x_diff = 0.72;
  const x_wing = 1.24;

  const contribFront = (F, x) => F * (1 - x);
  const contribRear = (F, x) => F * x;

  const F_df_front_raw =
    contribFront(F_df_body, x_body) +
    contribFront(F_df_splitter, x_spl) +
    contribFront(F_df_canards, x_can) +
    contribFront(F_df_diffuser, x_diff) +
    contribFront(F_df_wing, x_wing);

  const F_df_rear_raw =
    contribRear(F_df_body, x_body) +
    contribRear(F_df_splitter, x_spl) +
    contribRear(F_df_canards, x_can) +
    contribRear(F_df_diffuser, x_diff) +
    contribRear(F_df_wing, x_wing);

  const F_df_front = F_df_front_raw - dragPitchTransferN;
  const F_df_rear = F_df_rear_raw + dragPitchTransferN;

  const totalDownforce = F_df_front + F_df_rear;
  const totalDrag = F_drag_body + F_drag_splitter + F_drag_canards + F_drag_diffuser + F_drag_wing;
  const totalCd = totalDrag / (q * A_ref + 1e-9);
  const totalCdf = totalDownforce / (q * A_ref + 1e-9);
  const ldRatio = totalDownforce / (totalDrag + 1e-9);

  let balanceMode = 'downforce';
  let aeroBalanceValid = true;
  let aeroBalanceFrontPct = 50.0;
  let aeroBalanceLabel = '';
  let copFromFrontPct = 50.0;

  if (totalDownforce <= 50) {
    balanceMode = 'net_lift';
    aeroBalanceValid = false;
    aeroBalanceFrontPct = null;
    aeroBalanceLabel = 'N/A (Lift)';
    copFromFrontPct = 50.0;
  } else if (F_df_front < 0 && F_df_rear > 0) {
    balanceMode = 'front_lift_rear_df';
    aeroBalanceValid = false;
    aeroBalanceFrontPct = (F_df_front / totalDownforce) * 100;
    aeroBalanceLabel = 'Lift Depan / Tekan Blkg';
    copFromFrontPct = 95.0;
  } else if (F_df_front > 0 && F_df_rear < 0) {
    balanceMode = 'front_df_rear_lift';
    aeroBalanceValid = false;
    aeroBalanceFrontPct = (F_df_front / totalDownforce) * 100;
    aeroBalanceLabel = 'Tekan Depan / Lift Blkg';
    copFromFrontPct = 5.0;
  } else {
    balanceMode = 'downforce';
    aeroBalanceValid = true;
    aeroBalanceFrontPct = clamp((F_df_front / totalDownforce) * 100, 0, 100);
    aeroBalanceLabel = `${aeroBalanceFrontPct.toFixed(1)}% F`;
    copFromFrontPct = 100 - aeroBalanceFrontPct;
  }

  const cogFromFrontPct = (1 - CAR_SPECS.cogFrontRatio) * 100;

  const dfUnderbody = F_df_splitter + F_df_diffuser;
  const dragUnderbody = F_drag_splitter + F_drag_diffuser;
  const dfUpper = F_df_wing + F_df_canards;
  const dragUpper = F_drag_wing + F_drag_canards;
  const kitTotalDF = Math.max(1e-6, dfUnderbody + dfUpper);

  const underbodySharePct = (dfUnderbody + dfUpper) > 20 ? (dfUnderbody / kitTotalDF) * 100 : 0;
  const upperSharePct = (dfUnderbody + dfUpper) > 20 ? (dfUpper / kitTotalDF) * 100 : 0;
  const underbodyLD = dfUnderbody / (dragUnderbody + 1e-9);
  const upperLD = dfUpper / (dragUpper + 1e-9);

  return {
    q,
    totalDownforce,
    totalDrag,
    totalCd,
    totalCdf,
    ldRatio,
    F_df_front,
    F_df_rear,
    dragPitchMoment_Nm,
    dragPitchTransferN,
    balanceMode,
    aeroBalanceValid,
    aeroBalanceFrontPct,
    aeroBalanceLabel,
    copFromFrontPct,
    cogFromFrontPct,
    rakeDeg,
    wingStations,
    dfUnderbody,
    dfUpper,
    underbodySharePct,
    upperSharePct,
    underbodyLD,
    upperLD,
    components: {
      body: { df: F_df_body, drag: F_drag_body, dragForm: F_drag_body_form, dragFriction: F_drag_body_friction, dragCooling: F_drag_body_cooling, x: x_body },
      splitter: { df: F_df_splitter, drag: F_drag_splitter, x: x_spl, choked: splitterChoked, cpPeak: splitterCpPeak, wheelWakeEff: frontWheelWakeEff },
      canards: { df: F_df_canards, drag: F_drag_canards, x: x_can },
      diffuser: { df: F_df_diffuser, drag: F_drag_diffuser, x: x_diff, stalled: diffuserStalled, cpPeak: diffuserCpPeak, areaRatio: diffAreaRatio, groundSeal: diffuserGroundSeal },
      wing: { df: F_df_wing, drag: F_drag_wing, x: x_wing, stalled: wingStalled, cl: wingCl, cd: wingCd, effAoA: wingEffAoA, re: wingRe, arEff: wingAReff, upwashBoost: wingUpwashBoost }
    }
  };
}

function solveSteadyAeroState(p, speedKmh, brakingG = 0, rollSealEff = 1.0) {
  const V = speedKmh / 3.6;
  const susp = computeSuspensionAndRoll(p);
  const WB = CAR_SPECS.wheelbase_mm / 1000;
  const brakeTransferN = (CAR_SPECS.mass_kg * (brakingG * G) * CAR_SPECS.cogHeight_m) / WB;

  let hf_dyn = p.frontRideHeight;
  let hr_dyn = p.rearRideHeight;
  let aero = null;
  let hfMinReached = hf_dyn;

  for (let i = 0; i < 7; i++) {
    aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn, rollSealEff);
    const squatFront_mm = ((aero.F_df_front + brakeTransferN) / susp.kFrontAxle_Nm) * 1000;
    const squatRear_mm = ((aero.F_df_rear - brakeTransferN) / susp.kRearAxle_Nm) * 1000;

    const next_hf = clamp(p.frontRideHeight - squatFront_mm, 22, p.frontRideHeight + 28);
    const next_hr = clamp(p.rearRideHeight - squatRear_mm, 25, p.rearRideHeight + 38);

    hfMinReached = Math.min(hfMinReached, next_hf);
    hf_dyn = 0.5 * hf_dyn + 0.5 * next_hf;
    hr_dyn = 0.5 * hr_dyn + 0.5 * next_hr;
  }
  aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn, rollSealEff);

  return {
    ...aero,
    ...susp,
    speedMs: V,
    hf_dyn_mm: hf_dyn,
    hr_dyn_mm: hr_dyn,
    hfMinReached,
    squatFront_mm: p.frontRideHeight - hf_dyn,
    squatRear_mm: p.rearRideHeight - hr_dyn
  };
}

/**
 * Mengira Gradien Bawah-Kemudi K_us (deg/g) pada kelajuan tertentu dengan beban 4-tayar MF 5.2
 */
function computeKusAtSpeed(p, speedKmh, ayG = 1.0) {
  const st = solveSteadyAeroState(p, speedKmh, 0, 1.0);
  const Wf = CAR_SPECS.mass_kg * G * CAR_SPECS.cogFrontRatio;
  const Wr = CAR_SPECS.mass_kg * G * (1 - CAR_SPECS.cogFrontRatio);

  const fzFrontAxle = Math.max(400, Wf + st.F_df_front);
  const fzRearAxle = Math.max(400, Wr + st.F_df_rear);

  const fzFL = Math.max(120, fzFrontAxle / 2 - st.dFzFrontPerG * ayG);
  const fzFR = Math.max(120, fzFrontAxle / 2 + st.dFzFrontPerG * ayG);
  const fzRL = Math.max(120, fzRearAxle / 2 - st.dFzRearPerG * ayG);
  const fzRR = Math.max(120, fzRearAxle / 2 + st.dFzRearPerG * ayG);

  const Caf = pacejkaTireProps(fzFL).C_alpha + pacejkaTireProps(fzFR).C_alpha;
  const Car = pacejkaTireProps(fzRL).C_alpha + pacejkaTireProps(fzRR).C_alpha;

  // K_us (deg/g) = (W_f / C_af - W_r / C_ar) * (180/pi)
  const kusDegPerG = (Wf / Caf - Wr / Car) * (180 / Math.PI);
  return { speedKmh, kusDegPerG, Caf, Car, st };
}

/**
 * Mengira beban 4 roda (FL, FR, RL, RR) & Bulatan Geseran G-G (Combined Slip: Brek/AWD + Selekoh)
 */
function evaluateFourWheelFriction(p, cur, cornerG_avail) {
  const WB = CAR_SPECS.wheelbase_mm / 1000;
  const Wf = CAR_SPECS.mass_kg * G * CAR_SPECS.cogFrontRatio;
  const Wr = CAR_SPECS.mass_kg * G * (1 - CAR_SPECS.cogFrontRatio);

  // Tentukan senario beban sisi & membujur untuk visualisasi 4-tayar yang bermakna
  // Jika brek keras: trail-braking 0.65G sisi + brakingG; Jika pendikit >75%: keluar selekoh 0.85G sisi + pecutan AWD; Lain-lain: selekoh mantap 1.1G sisi
  let ayG = 1.05;
  let axG = 0.0;
  let modeLabel = 'Selekoh Mantap (1.05G)';

  if (p.brakingG > 0.2) {
    ayG = 0.65;
    axG = -p.brakingG;
    modeLabel = `Trail-Braking (${p.brakingG.toFixed(1)}G Brek + 0.65G Sisi)`;
  } else if (p.throttlePct >= 75) {
    // Daya pecutan dari enjin 410 kW pada kelajuan semasa (dihadkan kepada 0.95G)
    const P_avail = CAR_SPECS.enginePower_W * CAR_SPECS.drivetrainEff * (p.throttlePct / 100);
    const F_drive_raw = Math.min(CAR_SPECS.mass_kg * G * 0.95, P_avail / Math.max(15, cur.speedMs));
    axG = Math.max(0, (F_drive_raw - cur.totalDrag) / (CAR_SPECS.mass_kg * G));
    ayG = 0.90;
    modeLabel = `Keluar Selekoh AWD (${(axG).toFixed(2)}G Pecut + 0.90G Sisi)`;
  } else {
    ayG = Math.min(1.15, cornerG_avail * 0.72);
    axG = 0.0;
    modeLabel = `Selekoh (${ayG.toFixed(2)}G Sisi)`;
  }

  // Pemindahan beban membujur (negatif axG = brek -> tambah beban depan)
  const dFzLong = -(CAR_SPECS.mass_kg * (axG * G) * CAR_SPECS.cogHeight_m) / WB;
  const fzFrontTot = Math.max(400, Wf + cur.F_df_front + dFzLong);
  const fzRearTot = Math.max(400, Wr + cur.F_df_rear - dFzLong);

  // Selekoh ke kiri -> beban pindah ke roda kanan (FR, RR = luar; FL, RL = dalam)
  const dFzLatF = cur.dFzFrontPerG * ayG;
  const dFzLatR = cur.dFzRearPerG * ayG;

  const fzMap = {
    FL: Math.max(150, fzFrontTot / 2 - dFzLatF),
    FR: Math.max(150, fzFrontTot / 2 + dFzLatF),
    RL: Math.max(150, fzRearTot / 2 - dFzLatR),
    RR: Math.max(150, fzRearTot / 2 + dFzLatR)
  };

  // Permintaan daya membujur & melintang per gandar
  const FyFrontReq = CAR_SPECS.mass_kg * (ayG * G) * CAR_SPECS.cogFrontRatio;
  const FyRearReq = CAR_SPECS.mass_kg * (ayG * G) * (1 - CAR_SPECS.cogFrontRatio);

  let FxFrontAxle = 0;
  let FxRearAxle = 0;
  if (axG < 0) {
    // Daya brek diagih mengikut Brake Bias (% Depan)
    const F_brake_tot = Math.max(0, CAR_SPECS.mass_kg * Math.abs(axG) * G - cur.totalDrag);
    FxFrontAxle = -F_brake_tot * (p.brakeBiasFront / 100);
    FxRearAxle = -F_brake_tot * (1 - p.brakeBiasFront / 100);
  } else if (axG > 0) {
    // Daya pacuan diagih mengikut ATTESA E-TS AWD (% Depan)
    const F_drive_tot = CAR_SPECS.mass_kg * axG * G + cur.totalDrag;
    FxFrontAxle = F_drive_tot * (p.awdFrontPct / 100);
    FxRearAxle = F_drive_tot * (1 - p.awdFrontPct / 100);
  }

  // Agih daya per roda berkadar dengan beban Fz (simulasi 1.5-way LSD + pembahagian sisi)
  const buildWheel = (id, Fz, FyAxle, FxAxle, axleFzTot) => {
    const tp = pacejkaTireProps(Fz);
    const share = Fz / Math.max(200, axleFzTot);
    const Fy = FyAxle * share;
    // Brek diagih 50/50 kiri-kanan; pacuan AWD dengan LSD mengagih lebih ke roda berbeban tinggi
    const Fx = FxAxle < 0 ? FxAxle * 0.5 : FxAxle * (0.35 + 0.65 * share);
    const ux = Fx / tp.FxMax;
    const uy = Fy / tp.FyMax;
    const util = Math.sqrt(ux * ux + uy * uy); // >1.0 = tayar tepu (saturated / terkunci / gelincir)
    return {
      id,
      Fz,
      muY: tp.muY,
      muX: tp.muX,
      FxMax: tp.FxMax,
      FyMax: tp.FyMax,
      Fx,
      Fy,
      ux,
      uy,
      util,
      saturated: util >= 0.98
    };
  };

  const wheels = {
    FL: buildWheel('FL', fzMap.FL, FyFrontReq, FxFrontAxle, fzMap.FL + fzMap.FR),
    FR: buildWheel('FR', fzMap.FR, FyFrontReq, FxFrontAxle, fzMap.FL + fzMap.FR),
    RL: buildWheel('RL', fzMap.RL, FyRearReq, FxRearAxle, fzMap.RL + fzMap.RR),
    RR: buildWheel('RR', fzMap.RR, FyRearReq, FxRearAxle, fzMap.RL + fzMap.RR)
  };

  // Semakan Imbangan Brek pada rujukan 1.4G @ kelajuan semasa
  const dFzBrkRef = (CAR_SPECS.mass_kg * (1.4 * G) * CAR_SPECS.cogHeight_m) / WB;
  const fzF_brk = Math.max(500, Wf + cur.F_df_front + dFzBrkRef);
  const fzR_brk = Math.max(500, Wr + cur.F_df_rear - dFzBrkRef);
  const optBrakeBiasPct = (fzF_brk / (fzF_brk + fzR_brk)) * 100;
  const brakeBiasDelta = p.brakeBiasFront - optBrakeBiasPct;
  let brakeVerdict = 'Imbangan Brek Ideal';
  if (brakeBiasDelta > 3.5) brakeVerdict = 'Bias Depan Tinggi (Kunci Depan)';
  else if (brakeBiasDelta < -2.5) brakeVerdict = 'Bias Belakang Tinggi (Risiko Spin!)';

  // Penilaian ATTESA AWD (nisbah penggunaan depan vs belakang)
  const frontUtilAvg = 0.5 * (wheels.FL.util + wheels.FR.util);
  const rearUtilAvg = 0.5 * (wheels.RL.util + wheels.RR.util);
  let awdVerdict = `ATTESA ${p.awdFrontPct}:${100 - p.awdFrontPct} Seimbang`;
  if (p.throttlePct >= 75) {
    if (rearUtilAvg > 0.98 && p.awdFrontPct < 25) awdVerdict = 'Tayar Blkg Gelincir — Naikkan AWD Depan';
    else if (frontUtilAvg > 0.98 && p.awdFrontPct > 35) awdVerdict = 'Hidung Membuang — Kurangkan AWD / Tambah Splitter';
    else awdVerdict = `Traksi Keluar Optimum (${p.awdFrontPct}% F)`;
  }

  return {
    modeLabel,
    ayG,
    axG,
    wheels,
    optBrakeBiasPct,
    brakeBiasDelta,
    brakeVerdict,
    awdVerdict,
    frontUtilMax: Math.max(wheels.FL.util, wheels.FR.util),
    rearUtilMax: Math.max(wheels.RL.util, wheels.RR.util)
  };
}

export function solveCarAero(rawParams) {
  const p = enforceConstraints(rawParams);
  const weightN = CAR_SPECS.mass_kg * G;

  // 1. Keadaan Operasi Semasa
  const cur = solveSteadyAeroState(p, p.speedKmh, p.brakingG, 1.0);
  const porpoisingRisk = p.splitterLength > 30 && (cur.hf_dyn_mm < 36 || (cur.hfMinReached < 38 && p.speedKmh >= 220));

  // 2. Semakan Proaktif Choking Zon Brek (1.4G @ 200 km/j)
  const stBrakeCheck = solveSteadyAeroState(p, 200, 1.4, 1.0);
  const hf_brake_check_mm = stBrakeCheck.hf_dyn_mm;
  const brakingZoneChokeRisk = p.splitterLength > 30 && hf_brake_check_mm < 38.0;

  // 3. Selekoh Perlahan (80 km/j) — Pacejka MF 5.2 + Kepekaan Beralun
  const st80 = solveSteadyAeroState(p, 80, 0, 1.0);
  const fnAvgHz = 0.5 * (cur.fnFrontHz + cur.fnRearHz);
  const bumpCoeff = p.trackSurface === 'bumpy' ? 0.088 : 0.025;
  const mechComplianceEff = clamp(1.0 - bumpCoeff * Math.pow(Math.max(0, fnAvgHz - 2.2), 1.35), 0.82, 1.0);

  const fzTotal80 = Math.max(2000, weightN + st80.totalDownforce);
  const tp80 = pacejkaTireProps(fzTotal80 / 4);
  const muEff80 = tp80.muY;
  // Penalti kecil LLTD ekstrem pada selekoh perlahan
  const lltdPen80 = Math.max(0.90, 1 - Math.max(0, Math.abs(cur.lltdFrontPct - 55.0) - 4) * 0.006);
  const corneringG80 = muEff80 * mechComplianceEff * lltdPen80 * (fzTotal80 / weightN);

  // 4. Selekoh Laju (200 km/j) dengan Olengan Casis (ARB + Spring) & Pacejka MF 5.2
  let aLat200 = 1.5;
  let rollDeg200 = 0.0;
  let rollSealEff200 = 1.0;
  let muEff200 = 1.45;
  let st200 = null;

  for (let rIter = 0; rIter < 4; rIter++) {
    rollDeg200 = cur.rollDegPerG * aLat200;
    rollSealEff200 = clamp(1.0 - 0.042 * Math.pow(rollDeg200, 1.25), 0.72, 1.0);

    st200 = solveSteadyAeroState(p, 200, 0, rollSealEff200);
    const fz200 = Math.max(2000, weightN + st200.totalDownforce);
    const tp200 = pacejkaTireProps(fz200 / 4);
    muEff200 = tp200.muY;

    let balanceEff200 = 1.0;
    if (st200.totalDownforce > 300) {
      if (!st200.aeroBalanceValid) {
        balanceEff200 = 0.85;
      } else {
        const balanceError200 = Math.abs(st200.aeroBalanceFrontPct - 47.0);
        balanceEff200 = Math.max(0.86, 1 - Math.max(0, balanceError200 - 4.5) * 0.007);
      }
    }
    const highSpeedMechEff = clamp(1.0 - (bumpCoeff * 0.32) * Math.pow(Math.max(0, fnAvgHz - 2.6), 1.3), 0.90, 1.0);
    aLat200 = muEff200 * balanceEff200 * highSpeedMechEff * (fz200 / weightN);
  }
  const corneringG200 = aLat200;

  // 5. Anjakan CoP (ΔCoP / Pitch Sensitivity)
  const deltaCopPct = (cur.aeroBalanceValid && st80.aeroBalanceValid)
    ? (cur.copFromFrontPct - st80.copFromFrontPct)
    : 0.0;
  const absDeltaCop = Math.abs(deltaCopPct);
  const pitchStabilityLabel = !cur.aeroBalanceValid
    ? 'Tiada CoP Stabil'
    : absDeltaCop > 3.5
    ? 'Sensitif Pitch'
    : 'Platform Stabil';

  // 6. Plot Gradien Bawah-Kemudi K_us(V) merentasi 60..300 km/j & Kelajuan Pintas V_cross
  const kusCurve = [];
  let vCrossKmh = null;
  let prevPt = null;
  for (let spd = 60; spd <= 300; spd += 20) {
    const pt = computeKusAtSpeed(p, spd, 1.0);
    kusCurve.push({ speedKmh: spd, kus: Number(pt.kusDegPerG.toFixed(3)) });
    if (prevPt && prevPt.kusDegPerG > 0 && pt.kusDegPerG <= 0 && vCrossKmh === null) {
      const frac = prevPt.kusDegPerG / (prevPt.kusDegPerG - pt.kusDegPerG);
      vCrossKmh = prevPt.speedKmh + frac * (pt.speedKmh - prevPt.speedKmh);
    }
    prevPt = pt;
  }
  const kusCurrent = computeKusAtSpeed(p, p.speedKmh, 1.0).kusDegPerG;

  // 7. Penilaian 4-Roda (Pacejka Friction Circles + Brake Bias + ATTESA AWD)
  const dynamics4W = evaluateFourWheelFriction(p, cur, corneringG200);

  // 8. Kelajuan Maksimum V_max (Bisection)
  const P_wheel = CAR_SPECS.enginePower_W * CAR_SPECS.drivetrainEff;
  let vLo = 20;
  let vHi = 115;
  for (let iter = 0; iter < 22; iter++) {
    const vMid = 0.5 * (vLo + vHi);
    const stMid = solveSteadyAeroState(p, vMid * 3.6, 0, 1.0);
    const F_rr = CAR_SPECS.rollingResistance * Math.max(0, weightN + stMid.totalDownforce);
    const P_req = (stMid.totalDrag + F_rr) * vMid;
    if (P_req < P_wheel) vLo = vMid;
    else vHi = vMid;
  }
  const vMaxKmh = ((vLo + vHi) * 0.5) * 3.6;

  // 9. Jarak Brek 200 -> 80 km/j (mengambil kira kecekapan brake bias!)
  const v1 = 200 / 3.6;
  const v2 = 80 / 3.6;
  const stMidBrake = solveSteadyAeroState(p, 140, 1.2, 1.0);
  const fzMid = Math.max(2000, weightN + stMidBrake.totalDownforce);
  const muEffBrake = pacejkaTireProps(fzMid / 4).muX;
  const brakeEff = clamp(1.0 - Math.max(0, Math.abs(dynamics4W.brakeBiasDelta) - 2.0) * 0.015, 0.84, 1.0);
  const aBrakeAvg = (muEffBrake * brakeEff * fzMid + stMidBrake.totalDrag) / CAR_SPECS.mass_kg;
  const brakingDist200to80_m = (v1 * v1 - v2 * v2) / (2 * aBrakeAvg);

  // 10. Profil Tekanan Bawah Lantai Cp(x)
  const cpProfile = [];
  for (let i = 0; i <= 25; i++) {
    const u = i / 25;
    let cp = -0.08;
    if (u < 0.22) {
      const bell = Math.exp(-Math.pow((u - 0.07) / 0.055, 2));
      cp = 0.25 * Math.exp(-u * 25) + cur.components.splitter.cpPeak * bell;
    } else if (u < 0.72) {
      const floorSuction = -0.18 - clamp(cur.rakeDeg, 0, 2.5) * 0.09;
      cp = p.splitterLength > 0 ? floorSuction : -0.05;
    } else {
      const throatBell = Math.exp(-Math.pow((u - 0.77) / 0.055, 2));
      const recovery = (u - 0.77) / 0.23;
      const baseEnd = -0.12;
      if (cur.components.diffuser.stalled) {
        cp = cur.components.diffuser.cpPeak * 0.55 * throatBell + baseEnd * Math.max(0, recovery);
      } else {
        cp = cur.components.diffuser.cpPeak * throatBell + baseEnd * Math.max(0, recovery);
      }
    }
    cpProfile.push({ u, cp: Number(cp.toFixed(3)) });
  }

  // 11. Diagnostik Pintar (5 Bidang)
  const warnings = [];
  let status = 'ok';
  let balanceVerdict = 'Seimbang (Ideal GT3)';

  if (cur.balanceMode === 'net_lift') {
    status = 'warn';
    balanceVerdict = 'Daya Angkat Bersih (Lift)';
    warnings.push({
      level: 'warn',
      title: 'Daya Angkat Bersih (Net Lift — Tiada Downforce)',
      msg: `Kereta mengalami daya angkat bersih (${cur.totalDownforce.toFixed(0)} N, L/D = ${cur.ldRatio.toFixed(2)}). Cengkaman tayar berkurang pada kelajuan tinggi.`
    });
  } else if (cur.balanceMode === 'front_lift_rear_df') {
    status = 'danger';
    balanceVerdict = 'Hidung Terangkat (Understeer Ekstrem)';
    warnings.push({
      level: 'danger',
      title: 'Gandar Hadapan Mengalami Lift Sementara Belakang Menekan',
      msg: `Depan ${cur.F_df_front.toFixed(0)} N vs Belakang ${cur.F_df_rear.toFixed(0)} N — stereng ringan pada kelajuan tinggi. Tambah front splitter atau canards.`
    });
  } else if (cur.balanceMode === 'front_df_rear_lift') {
    status = 'danger';
    balanceVerdict = 'Ekor Terangkat (Oversteer Berbahaya)';
    warnings.push({
      level: 'danger',
      title: 'Gandar Belakang Mengalami Lift (Risiko Spin)',
      msg: `Belakang ${cur.F_df_rear.toFixed(0)} N vs Depan ${cur.F_df_front.toFixed(0)} N. Pasang atau naikkan sudut sayap belakang dan diffuser.`
    });
  } else if (cur.totalDownforce <= 200) {
    status = 'warn';
    balanceVerdict = 'Downforce Sangat Rendah';
    warnings.push({
      level: 'warn',
      title: 'Downforce Terlalu Rendah untuk Litar GT3',
      msg: `Jumlah downforce (${cur.totalDownforce.toFixed(0)} N) terlalu kecil pada ${p.speedKmh} km/j.`
    });
  } else if (cur.aeroBalanceFrontPct > 53.5 || kusCurrent < -0.02) {
    balanceVerdict = 'Oversteer (Ekor Liar)';
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: `Oversteer Aerodinamik (K_us = ${kusCurrent.toFixed(2)} deg/g)`,
      msg: `${vCrossKmh ? `K_us(V) melintasi sifar pada ${vCrossKmh.toFixed(0)} km/j! ` : ''}Agihan aero hadapan ${cur.aeroBalanceLabel} mengatasi keupayaan tayar belakang. Naikkan sayap belakang atau kurangkan ARB belakang.`
    });
  } else if (cur.aeroBalanceFrontPct > 50.5) {
    balanceVerdict = 'Sedikit Oversteer (Tajam)';
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Imbangan Aero Condong ke Hadapan',
      msg: `Aero balance ${cur.aeroBalanceLabel} menjadikan kereta sangat tajam tetapi sensitif di selekoh laju.`
    });
  } else if (cur.aeroBalanceFrontPct < 39.0) {
    balanceVerdict = 'Understeer Berat (Hidung Membuang)';
    status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Understeer Aerodinamik (CoP Terlalu ke Belakang)',
      msg: `Hanya ${cur.aeroBalanceLabel} downforce di hadapan (termasuk tork angguk seretan ${cur.dragPitchTransferN.toFixed(0)} N). Panjangkan front splitter atau lembutkan ARB hadapan.`
    });
  }

  if (cur.components.diffuser.stalled) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Rear Diffuser Mengalami Stall (Pemisahan Aliran)',
      msg: `Sudut diffuser ${p.diffuserAngle.toFixed(1)}° terlalu curam — turunkan ke 10°–13.0° atau tambah strakes.`
    });
  }

  if (cur.components.wing.stalled) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Rear Wing Mengalami Stall',
      msg: `Sudut serangan sayap ${cur.components.wing.effAoA.toFixed(1)}° melepasi had kritikal ${WING_PROFILES[p.wingProfile].name}.`
    });
  }

  if (porpoisingRisk) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Risiko Porpoising / Bottoming Out!',
      msg: `h_f dinamik jatuh ke ${cur.hf_dyn_mm.toFixed(1)} mm (<38 mm). Keraskan spring hadapan atau naikkan ride height statik.`
    });
  } else if (cur.components.splitter.choked) {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Front Splitter Tercekik (Choking)',
      msg: `h_f dinamik jatuh ke ${cur.hf_dyn_mm.toFixed(1)} mm (<38 mm).`
    });
  } else if (brakingZoneChokeRisk && p.brakingG < 0.5) {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: `Risiko Choking di Zon Brek (h_f → ${hf_brake_check_mm.toFixed(1)} mm)`,
      msg: `Semasa brek keras 1.4G @ 200 km/j hidung menjunam ke ${hf_brake_check_mm.toFixed(1)} mm (<38 mm). Keraskan spring hadapan (Tab 3).`
    });
  }

  if (p.brakingG > 0.4 && dynamics4W.brakeBiasDelta < -2.5) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: `Risiko Kunci Tayar Belakang (Brake Bias ${p.brakeBiasFront.toFixed(1)}% F)`,
      msg: `Bias brek terlalu ke belakang berbanding imbangan optimum (${dynamics4W.optBrakeBiasPct.toFixed(1)}% F) — naikkan Brake Bias ke hadapan untuk elak spin!`
    });
  }

  if (p.drsActive) {
    warnings.push({
      level: 'info',
      title: 'DRS Aktif — Mod Laluan Lurus',
      msg: `Sudut sayap dikurangkan 12° untuk memotong drag. Tutup DRS sebelum masuk selekoh.`
    });
  }

  if (p.airbrakeActive) {
    warnings.push({
      level: 'info',
      title: 'Active Airbrake Aktif',
      msg: `Sayap belakang dicondongkan ke ${cur.components.wing.effAoA.toFixed(1)}° untuk menambah seretan brek dan kestabilan ekor.`
    });
  }

  // Ringkasan Orkestra 5 Bidang (Untuk Visual Strip di UI & Laporan)
  const orchestra5 = [
    {
      id: 'AERO',
      step: '1. AERO',
      val: `${(cur.totalDownforce / G).toFixed(0)} kgf`,
      sub: `L/D ${cur.ldRatio.toFixed(2)}`,
      ok: cur.aeroBalanceValid && !cur.components.diffuser.stalled && !cur.components.wing.stalled && cur.totalDownforce > 200
    },
    {
      id: 'SUSP',
      step: '2. SUSP/ARB',
      val: `LLTD ${cur.lltdFrontPct.toFixed(0)}%`,
      sub: `${fnAvgHz.toFixed(1)} Hz`,
      ok: !porpoisingRisk && !brakingZoneChokeRisk && cur.lltdFrontPct >= 52 && cur.lltdFrontPct <= 60
    },
    {
      id: 'TIRE',
      step: '3. TAYAR',
      val: `K_us ${kusCurrent >= 0 ? '+' : ''}${kusCurrent.toFixed(2)}`,
      sub: `μ ${muEff200.toFixed(2)}`,
      ok: kusCurrent >= 0 && dynamics4W.frontUtilMax < 0.98 && dynamics4W.rearUtilMax < 0.98
    },
    {
      id: 'BRAKE',
      step: '4. BREK',
      val: `${p.brakeBiasFront.toFixed(0)}% F`,
      sub: `Opt ${dynamics4W.optBrakeBiasPct.toFixed(0)}%`,
      ok: Math.abs(dynamics4W.brakeBiasDelta) <= 3.5
    },
    {
      id: 'AWD',
      step: '5. ATTESA',
      val: `${p.awdFrontPct}:${100 - p.awdFrontPct}`,
      sub: `${p.throttlePct}% Gas`,
      ok: dynamics4W.rearUtilMax < 0.98
    }
  ];

  return {
    params: p,
    ...cur,
    fnAvgHz,
    mechComplianceEff,
    porpoisingRisk,
    hf_brake_check_mm,
    brakingZoneChokeRisk,
    rollDeg200,
    rollSealEff200,
    muEff80,
    muEff200,
    downforceKgf: cur.totalDownforce / G,
    dragKgf: cur.totalDrag / G,
    vMaxKmh,
    corneringG80,
    corneringG200,
    corneringG: corneringG200,
    deltaCopPct,
    pitchStabilityLabel,
    brakingDist200to80_m,
    cpProfile,
    kusCurve,
    kusCurrent,
    vCrossKmh,
    dynamics4W,
    orchestra5,
    status,
    balanceVerdict,
    warnings
  };
}

export function computeTradeoffCurve(rawParams) {
  const base = enforceConstraints(rawParams);
  const pts = [];
  const angles = [0, 3, 6, 9, 12, 15, 18];
  for (const a of angles) {
    const res = solveCarAero({ ...base, wingEnabled: true, wingAoA: a, drsActive: false, airbrakeActive: false });
    pts.push({ aoa: a, vMaxKmh: res.vMaxKmh, corneringG: res.corneringG200, ld: res.ldRatio });
  }
  return pts;
}

export function computeSpeedSweep(rawParams) {
  const base = enforceConstraints(rawParams);
  const rows = [];
  for (let spd = 60; spd <= 300; spd += 20) {
    const r = solveCarAero({ ...base, speedKmh: spd, brakingG: 0 });
    rows.push({
      speedKmh: spd,
      downforceN: r.totalDownforce,
      downforceKgf: r.downforceKgf,
      dragN: r.totalDrag,
      ldRatio: r.ldRatio,
      aeroBalanceFrontPct: r.aeroBalanceFrontPct,
      aeroBalanceLabel: r.aeroBalanceLabel,
      kusDegPerG: r.kusCurrent,
      hf_dyn_mm: r.hf_dyn_mm,
      hr_dyn_mm: r.hr_dyn_mm
    });
  }
  return rows;
}
