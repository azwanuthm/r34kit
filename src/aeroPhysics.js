// Enjin Fizik Kuasi-3D Berganding v20 — 5 Bidang In Tandem + Amaran Kontekstual + Naratif Sebab-Akibat (BNR34 GT3)
import { CAR_SPECS, WING_PROFILES, PRESETS, DRIVING_STYLES } from './presets.js';

const RHO = 1.225;  // kg/m^3 (aras laut, 15°C)
const G = 9.81;     // m/s^2
const NU = 1.48e-5; // Kelikatan kinematik udara (m^2/s)

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Number(v) || 0));
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-clamp(x, -30, 30)));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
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

  const validScenarios = ['corner', 'braking', 'corner_exit', 'straight', 'drs_corner', 'heavy_brake'];
  p.activeScenario = validScenarios.includes(p.activeScenario) ? p.activeScenario : 'corner';

  p.speedKmh = clamp(p.speedKmh, 72, 324);
  p.maneuverAyG = clamp(p.maneuverAyG ?? 1.25, 0.0, 2.2);
  p.yawDeg = clamp(p.yawDeg, -12, 12);
  p.brakingG = clamp(p.brakingG, 0, 1.8);
  p.throttlePct = clamp(p.throttlePct ?? 40, 0, 100);

  // Konsistensi mengikut senario aktif supaya tiada parameter bercanggah
  if (p.activeScenario === 'straight') {
    p.maneuverAyG = 0.0;
    p.brakingG = 0.0;
  } else if (p.activeScenario === 'heavy_brake') {
    p.maneuverAyG = 0.0;
    p.throttlePct = 0;
    if (p.brakingG < 0.2) p.brakingG = 1.6;
  } else if (p.activeScenario === 'braking') {
    p.throttlePct = 0;
    if (p.brakingG < 0.2) p.brakingG = 1.2;
  } else if (p.activeScenario === 'corner_exit') {
    p.brakingG = 0.0;
  } else if (p.activeScenario === 'corner' || p.activeScenario === 'drs_corner') {
    p.brakingG = 0.0;
  }

  p.springFrontCorner = clamp(p.springFrontCorner ?? CAR_SPECS.defaultSpringFrontCorner, 50, 240);
  p.springRearCorner = clamp(p.springRearCorner ?? CAR_SPECS.defaultSpringRearCorner, 50, 240);
  p.arbFront = clamp(p.arbFront ?? CAR_SPECS.defaultArbFront, 0, 200);
  p.arbRear = clamp(p.arbRear ?? CAR_SPECS.defaultArbRear, 0, 120);
  p.brakeBiasFront = clamp(p.brakeBiasFront ?? CAR_SPECS.defaultBrakeBiasFront, 50, 68);
  p.awdFrontPct = clamp(p.awdFrontPct ?? CAR_SPECS.defaultAwdFrontPct, 0, 50);
  p.absEnabled = Boolean(p.absEnabled ?? CAR_SPECS.defaultAbsEnabled);
  p.lapAutoDrs = Boolean(p.lapAutoDrs ?? CAR_SPECS.defaultLapAutoDrs) && p.wingEnabled;
  p.lapAutoAirbrake = Boolean(p.lapAutoAirbrake ?? CAR_SPECS.defaultLapAutoAirbrake) && p.wingEnabled;
  const validStyles = ['standard', 'smooth', 'aggressive', 'endurance'];
  p.drivingStyle = validStyles.includes(p.drivingStyle) ? p.drivingStyle : CAR_SPECS.defaultDrivingStyle;
  p.trackSurface = ['smooth', 'bumpy', 'wet'].includes(p.trackSurface) ? p.trackSurface : 'bumpy';

  return p;
}

/**
 * Bidang 2: Series Ride Rate (Spring + Tayar), Ride Frequency (Hz), Roll Stiffness & Exact LLTD
 */
export function computeSuspensionAndRoll(p) {
  const kwF = p.springFrontCorner * 1000;
  const kwR = p.springRearCorner * 1000;
  const kt = CAR_SPECS.tireVertStiff_Nm;

  const kRideCornerF = (kwF * kt) / (kwF + kt);
  const kRideCornerR = (kwR * kt) / (kwR + kt);
  const kFrontAxle_Nm = 2 * kRideCornerF;
  const kRearAxle_Nm = 2 * kRideCornerR;

  const ms = CAR_SPECS.sprungMass_kg;
  const mSf = ms * CAR_SPECS.cogFrontRatio;
  const mSr = ms * (1 - CAR_SPECS.cogFrontRatio);

  const fnFrontHz = (1 / (2 * Math.PI)) * Math.sqrt(kFrontAxle_Nm / mSf);
  const fnRearHz = (1 / (2 * Math.PI)) * Math.sqrt(kRearAxle_Nm / mSr);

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
export function pacejkaTireProps(Fz_raw, trackSurface = 'bumpy') {
  const Fz = Math.max(100, Fz_raw);
  const Fz0 = CAR_SPECS.Fz0;
  const dfz = Math.max(-0.95, (Fz - Fz0) / Fz0);
  const muScale = trackSurface === 'wet' ? 0.65 : 1.0;
  const caScale = trackSurface === 'wet' ? 0.78 : 1.0;
  const muX = Math.max(0.25, (CAR_SPECS.pDx1 + CAR_SPECS.pDx2 * dfz) * muScale);
  const muY = Math.max(0.25, (CAR_SPECS.pDy1 + CAR_SPECS.pDy2 * dfz) * muScale);
  const FxMax = muX * Fz;
  const FyMax = muY * Fz;
  const C_alpha = CAR_SPECS.pKy1 * Fz0 * Math.sin(2 * Math.atan(Fz / (CAR_SPECS.pKy2 * Fz0))) * caScale;
  return { Fz, muX, muY, FxMax, FyMax, C_alpha };
}

function evaluateAeroAtState(p, V, hf_mm, hr_mm, rollSealEff = 1.0, yawCtx = null) {
  const q = 0.5 * RHO * V * V;
  const A_ref = CAR_SPECS.frontalArea_m2;
  const WB = CAR_SPECS.wheelbase_mm / 1000;

  // Segi Tiga Halaju Tempatan (Velocity Triangle):
  // Dalam Mod Terowong Angin (yawCtx === null), semua stesen menerima sudut angin sisi p.yawDeg.
  // Semasa membelok (Tab 3/4 Lelaran ke-2), hadapan menerima psiFrontDeg dan belakang menerima psiRearDeg!
  const psiFrontDeg = clamp(yawCtx ? yawCtx.psiFrontDeg : p.yawDeg, -45, 45);
  const psiCogDeg = clamp(yawCtx ? yawCtx.psiCogDeg : p.yawDeg, -45, 45);
  const psiRearDeg = clamp(yawCtx ? yawCtx.psiRearDeg : p.yawDeg, -45, 45);

  const absPsiF = Math.abs(psiFrontDeg);
  const absPsiC = Math.abs(psiCogDeg);
  const absPsiR = Math.abs(psiRearDeg);

  const psiFRad = (absPsiF * Math.PI) / 180;
  const psiCRad = (absPsiC * Math.PI) / 180;
  const psiRRad = (absPsiR * Math.PI) / 180;

  // Kepekaan Yaw Tak Simetri (Asymmetric Yaw Sensitivity — Fizik Sebenar GT3 / F1):
  // 1) Front Splitter/Canards: kehilangan sederhana akibat aliran lintang (masih mengekalkan sebahagian sedutan)
  const frontYawLoss = Math.max(0.55, Math.pow(Math.cos(psiFRad), 1.6));
  const frontYawDragFactor = 1 + 0.35 * Math.pow(Math.sin(psiFRad), 2) * 4.5;

  // 2) Badan Asas: seretan bentuk meningkat dengan sudut gelincir di CoG
  const bodyYawDragFactor = 1 + 0.38 * Math.pow(Math.sin(psiCRad), 2) * 4.8;

  // 3) Rear Diffuser Venturi Unsealing: apabila |psiRear| melepasi ~8°-14°, udara luar menerobos masuk
  //    ke dalam terowong diffuser & menurunkan sudut stall efektif sehingga -3.5° (ternormal = 1.000 pada 0°!)
  const diffSigNorm = sigmoid(-(absPsiR - 14.5) / 3.4) / sigmoid(14.5 / 3.4);
  const rearDiffuserUnsealEff = 0.30 + 0.70 * clamp(diffSigNorm, 0, 1);
  const rearDiffuserStallDropDeg = 3.5 * smoothstep(5.0, 22.0, absPsiR);

  // 4) Rear Wing Crossflow & Endplate Stall: kehilangan C_L lebih tajam & seretan sisi meningkat
  const wingSigNorm = sigmoid(-(absPsiR - 15.0) / 3.6) / sigmoid(15.0 / 3.6);
  const rearWingYawEff = Math.max(0.28, Math.pow(Math.cos(psiRRad), 2) * (0.58 + 0.42 * clamp(wingSigNorm, 0, 1)));
  const rearEndplateYawSeal = 0.55 + 0.45 * clamp(wingSigNorm, 0, 1);
  const rearYawDragFactor = 1 + 0.42 * Math.pow(Math.sin(psiRRad), 2) * 5.2;

  const hf = hf_mm / 1000;
  const hr = hr_mm / 1000;
  const hMid = 0.5 * (hf + hr);
  const rakeDeg = (Math.atan2(hr - hf, WB) * 180) / Math.PI;

  const bodyCdf = CAR_SPECS.baseCdf * (1 - 0.15 * Math.max(0, rakeDeg));
  const F_df_body = q * A_ref * bodyCdf;
  const F_drag_body_form = q * A_ref * CAR_SPECS.baseCdForm * bodyYawDragFactor;
  const F_drag_body_friction = q * A_ref * CAR_SPECS.baseCdFriction;
  const F_drag_body_cooling = q * A_ref * CAR_SPECS.baseCdCooling;
  const F_drag_body = F_drag_body_form + F_drag_body_friction + F_drag_body_cooling;

  const chokeEff = 0.35 + 0.65 * sigmoid((hf_mm - 34.0) / 3.8);
  const chokeSeverity = clamp(1.0 - chokeEff, 0.0, 0.65);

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
    const cl_spl = 1.28 * geFactor * rakeBoost * frontWheelWakeEff * frontYawLoss * (0.5 + 0.5 * rollSealEff);
    const cd_spl = 0.055 + 0.075 * (L_spl / 0.18) + 0.14 * chokeSeverity;

    F_df_splitter = q * A_spl_eff * cl_spl;
    F_drag_splitter = q * A_spl_eff * cd_spl * frontYawDragFactor;
    splitterCpPeak = -clamp(0.48 * geFactor * (L_spl / 0.12), 0.15, 2.2);
  }

  let F_df_canards = 0;
  let F_drag_canards = 0;
  if (p.canards > 0) {
    const A_canard = p.canards === 1 ? 0.078 : 0.138;
    const cl_can = (p.canards === 1 ? 1.42 : 1.32) * frontYawLoss;
    const cd_can = p.canards === 1 ? 0.22 : 0.26;
    F_df_canards = q * A_canard * cl_can;
    F_drag_canards = q * A_canard * cd_can * frontYawDragFactor;
  }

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
    const epSeal = (p.endplateSize === 'L' ? 0.86 : p.endplateSize === 'M' ? 0.76 : 0.64) * rearEndplateYawSeal;

    let clWeightedSum = 0;
    let cdWeightedSum = 0;

    for (let i = 0; i < N; i++) {
      const yNorm = -1 + (2 * (i + 0.5)) / N;
      const rAbs = Math.abs(yNorm);
      const yMm = yNorm * (p.wingSpan / 2);

      const qRatio = 1.0 - wakeDepth * Math.exp(-Math.pow(rAbs / 0.42, 2));
      const tipFactor = 1.0 - (1.0 - epSeal) * Math.pow(rAbs, 4);

      const cl_i = Math.max(-0.1, cl_base * tipFactor * rearWingYawEff);
      const cdi_i = (cl_i * cl_i) / (Math.PI * eOswald * AR_eff);
      const cd_i = (prof.cd0 * reFactor + cdi_i + cd_stall + cd_ep) * rearYawDragFactor;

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
    const thetaStall = 13.0 + p.diffuserStrakes * 0.22 + wingUpwashBoost * 8.0 - rearDiffuserStallDropDeg;
    const flowAttachedEff = 0.28 + 0.72 * sigmoid(-(thetaDeg - (thetaStall + 0.5)) / 1.45);
    if (thetaDeg > thetaStall) diffuserStalled = true;

    const floorChoke = 0.65 + 0.35 * chokeEff;
    const rakeUnderbody = 1 + clamp(rakeDeg, -0.5, 2.2) * 0.13;

    const cp_attached_ref = cp_ideal * strakeEff * diffuserGroundSeal * (1 + wingUpwashBoost) * rakeUnderbody * rearDiffuserUnsealEff;
    const cp_eff = cp_attached_ref * flowAttachedEff * floorChoke * rollSealEff;
    const A_diff_eff = L_diff * W_diff * 1.55;

    F_df_diffuser = q * A_diff_eff * cp_eff * 0.62;
    const sepLoss = clamp(1.0 - flowAttachedEff, 0.0, 0.72);
    const cd_diff = (0.040 * cp_attached_ref + 0.004 * p.diffuserStrakes + 0.16 * sepLoss + 0.08 * chokeSeverity + 0.09 * (1 - rearDiffuserUnsealEff)) * rearYawDragFactor;
    F_drag_diffuser = q * A_diff_eff * cd_diff;
    diffuserCpPeak = -clamp(cp_eff * 1.35, 0.1, 1.9);
  }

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
    psiFrontDeg,
    psiCogDeg,
    psiRearDeg,
    rearDiffuserUnsealEff,
    rearWingYawEff,
    components: {
      body: { df: F_df_body, drag: F_drag_body, dragForm: F_drag_body_form, dragFriction: F_drag_body_friction, dragCooling: F_drag_body_cooling, x: x_body },
      splitter: { df: F_df_splitter, drag: F_drag_splitter, x: x_spl, choked: splitterChoked, cpPeak: splitterCpPeak, wheelWakeEff: frontWheelWakeEff },
      canards: { df: F_df_canards, drag: F_drag_canards, x: x_can },
      diffuser: { df: F_df_diffuser, drag: F_drag_diffuser, x: x_diff, stalled: diffuserStalled, cpPeak: diffuserCpPeak, areaRatio: diffAreaRatio, groundSeal: diffuserGroundSeal },
      wing: { df: F_df_wing, drag: F_drag_wing, x: x_wing, stalled: wingStalled, cl: wingCl, cd: wingCd, effAoA: wingEffAoA, re: wingRe, arEff: wingAReff, upwashBoost: wingUpwashBoost }
    }
  };
}

function solveSteadyAeroState(p, speedKmh, brakingG = 0, rollSealEff = 1.0, yawCtx = null, throttlePct = 0) {
  const V = speedKmh / 3.6;
  const susp = computeSuspensionAndRoll(p);
  const WB = CAR_SPECS.wheelbase_mm / 1000;
  const P_avail = CAR_SPECS.enginePower_W * CAR_SPECS.drivetrainEff * (clamp(throttlePct, 0, 100) / 100);

  let hf_dyn = p.frontRideHeight;
  let hr_dyn = p.rearRideHeight;
  let aero = null;
  let hfMinReached = hf_dyn;
  let longTransferN = 0; // + = pindah ke depan (brek / nose dive), - = pindah ke belakang (pecut / throttle squat)
  let axLongG = 0;

  for (let i = 0; i < 7; i++) {
    aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn, rollSealEff, yawCtx);
    if (brakingG > 0.01) {
      axLongG = -brakingG;
      longTransferN = (CAR_SPECS.mass_kg * (brakingG * G) * CAR_SPECS.cogHeight_m) / WB;
    } else if (throttlePct > 0.5) {
      const F_drive_raw = Math.min(CAR_SPECS.mass_kg * G * 0.95, P_avail / Math.max(15, V));
      axLongG = Math.max(0, (F_drive_raw - aero.totalDrag) / (CAR_SPECS.mass_kg * G));
      longTransferN = -(CAR_SPECS.mass_kg * (axLongG * G) * CAR_SPECS.cogHeight_m) / WB;
    } else {
      axLongG = 0;
      longTransferN = 0;
    }

    const squatFront_mm = ((aero.F_df_front + longTransferN) / susp.kFrontAxle_Nm) * 1000;
    const squatRear_mm = ((aero.F_df_rear - longTransferN) / susp.kRearAxle_Nm) * 1000;

    const next_hf = clamp(p.frontRideHeight - squatFront_mm, 22, p.frontRideHeight + 28);
    const next_hr = clamp(p.rearRideHeight - squatRear_mm, 25, p.rearRideHeight + 38);

    hfMinReached = Math.min(hfMinReached, next_hf);
    hf_dyn = 0.5 * hf_dyn + 0.5 * next_hf;
    hr_dyn = 0.5 * hr_dyn + 0.5 * next_hr;
  }
  aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn, rollSealEff, yawCtx);

  return {
    ...aero,
    ...susp,
    speedMs: V,
    axLongG,
    longTransferN,
    hf_dyn_mm: hf_dyn,
    hr_dyn_mm: hr_dyn,
    hfMinReached,
    downforceKgf: aero.totalDownforce / G,
    dragKgf: aero.totalDrag / G,
    squatFront_mm: p.frontRideHeight - hf_dyn,
    squatRear_mm: p.rearRideHeight - hr_dyn
  };
}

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

  const Caf = pacejkaTireProps(fzFL, p.trackSurface).C_alpha + pacejkaTireProps(fzFR, p.trackSurface).C_alpha;
  const Car = pacejkaTireProps(fzRL, p.trackSurface).C_alpha + pacejkaTireProps(fzRR, p.trackSurface).C_alpha;

  const kusDegPerG = (Wf / Caf - Wr / Car) * (180 / Math.PI);
  return { speedKmh, kusDegPerG, Caf, Car, st };
}

/**
 * Penilaian 4-Roda & Kinematik Manuver Berpandu untuk Visualisasi 3D Tab 4
 */
function evaluateFourWheelFriction(p, cur, kusCurrent) {
  const WB = CAR_SPECS.wheelbase_mm / 1000;
  const bCG = WB * CAR_SPECS.cogFrontRatio;
  const Wf = CAR_SPECS.mass_kg * G * CAR_SPECS.cogFrontRatio;
  const Wr = CAR_SPECS.mass_kg * G * (1 - CAR_SPECS.cogFrontRatio);

  let ayG = 0.0;
  let axG = 0.0;
  let modeLabel = 'Lurus Kelajuan Puncak';

  if (p.activeScenario === 'straight') {
    ayG = 0.0;
    const P_avail = CAR_SPECS.enginePower_W * CAR_SPECS.drivetrainEff * (p.throttlePct / 100);
    const F_drive_raw = Math.min(CAR_SPECS.mass_kg * G * 0.95, P_avail / Math.max(15, cur.speedMs));
    axG = Math.max(0, (F_drive_raw - cur.totalDrag) / (CAR_SPECS.mass_kg * G));
    modeLabel = `Lurus (${p.speedKmh} km/j · ${axG.toFixed(2)}G Pecut)`;
  } else if (p.activeScenario === 'heavy_brake') {
    ayG = 0.0;
    axG = -p.brakingG;
    modeLabel = `Brek Hujung Lurus (${p.brakingG.toFixed(1)}G Brek · 0G Sisi)`;
  } else if (p.activeScenario === 'braking') {
    ayG = p.maneuverAyG;
    axG = -p.brakingG;
    modeLabel = `Brek & Masuk (${p.brakingG.toFixed(1)}G Brek + ${ayG.toFixed(2)}G Sisi)`;
  } else if (p.activeScenario === 'corner_exit') {
    ayG = p.maneuverAyG;
    const P_avail = CAR_SPECS.enginePower_W * CAR_SPECS.drivetrainEff * (p.throttlePct / 100);
    const F_drive_raw = Math.min(CAR_SPECS.mass_kg * G * 0.95, P_avail / Math.max(15, cur.speedMs));
    axG = Math.max(0, (F_drive_raw - cur.totalDrag) / (CAR_SPECS.mass_kg * G));
    modeLabel = `Keluar Hairpin (${axG.toFixed(2)}G Pecut + ${ayG.toFixed(2)}G Sisi)`;
  } else if (p.activeScenario === 'drs_corner') {
    ayG = p.maneuverAyG;
    axG = 0.0;
    modeLabel = `DRS di Selekoh (${ayG.toFixed(2)}G Sisi${p.drsActive ? ' · DRS BUKA' : ' · DRS TUTUP'})`;
  } else {
    ayG = p.maneuverAyG;
    axG = 0.0;
    modeLabel = `Selekoh Laju (${ayG.toFixed(2)}G Sisi)`;
  }

  const turnRadius_m = ayG > 0.05 ? (cur.speedMs * cur.speedMs) / (ayG * G) : Infinity;
  const rollAngleDeg = cur.rollDegPerG * ayG;

  // Pemindahan beban membujur & melintang (seragam antara brek & throttle squat!)
  const dFzLong = -(CAR_SPECS.mass_kg * (axG * G) * CAR_SPECS.cogHeight_m) / WB;
  const fzFrontTot = Math.max(400, Wf + cur.F_df_front + dFzLong);
  const fzRearTot = Math.max(400, Wr + cur.F_df_rear - dFzLong);

  const dFzLatF = cur.dFzFrontPerG * ayG;
  const dFzLatR = cur.dFzRearPerG * ayG;

  // Selekoh ke KIRI -> tayar kanan (FR, RR) ialah tayar luar berbeban berat
  const fzMap = {
    FL: Math.max(150, fzFrontTot / 2 - dFzLatF),
    FR: Math.max(150, fzFrontTot / 2 + dFzLatF),
    RL: Math.max(150, fzRearTot / 2 - dFzLatR),
    RR: Math.max(150, fzRearTot / 2 + dFzLatR)
  };

  const FyFrontReq = CAR_SPECS.mass_kg * (ayG * G) * CAR_SPECS.cogFrontRatio;
  const FyRearReq = CAR_SPECS.mass_kg * (ayG * G) * (1 - CAR_SPECS.cogFrontRatio);

  let FxFrontAxle = 0;
  let FxRearAxle = 0;
  if (axG < 0) {
    const F_brake_tot = Math.max(0, CAR_SPECS.mass_kg * Math.abs(axG) * G - cur.totalDrag);
    FxFrontAxle = -F_brake_tot * (p.brakeBiasFront / 100);
    FxRearAxle = -F_brake_tot * (1 - p.brakeBiasFront / 100);
  } else if (axG > 0) {
    const F_drive_tot = CAR_SPECS.mass_kg * axG * G + cur.totalDrag;
    FxFrontAxle = F_drive_tot * (p.awdFrontPct / 100);
    FxRearAxle = F_drive_tot * (1 - p.awdFrontPct / 100);
  }

  // Pembina pasangan roda per gandar dengan sokongan Motorsport ABS (4-Saluran Individu) & label peka konteks!
  const buildAxlePair = (idL, fzL, idR, fzR, FyAxle, FxAxle) => {
    const totFz = Math.max(200, fzL + fzR);
    const tpL = pacejkaTireProps(fzL, p.trackSurface);
    const tpR = pacejkaTireProps(fzR, p.trackSurface);
    const shareL = fzL / totFz;
    const shareR = fzR / totFz;
    const FyL = FyAxle * shareL;
    const FyR = FyAxle * shareR;

    let FxL = FxAxle < 0 ? FxAxle * 0.5 : FxAxle * (0.35 + 0.65 * shareL);
    let FxR = FxAxle < 0 ? FxAxle * 0.5 : FxAxle * (0.35 + 0.65 * shareR);
    let absL = false;
    let absR = false;

    // Motorsport ABS (GT3 4-Channel EBD): melepaskan tekanan brek roda yang hampir terkunci supaya tidak spin-out!
    if (p.absEnabled && FxAxle < -10) {
      const uyL0 = FyL / tpL.FyMax;
      const uyR0 = FyR / tpR.FyMax;
      const capL = 0.94 * tpL.FxMax * Math.sqrt(Math.max(0.06, 1 - Math.pow(Math.min(0.95, Math.abs(uyL0)), 2)));
      const capR = 0.94 * tpR.FxMax * Math.sqrt(Math.max(0.06, 1 - Math.pow(Math.min(0.95, Math.abs(uyR0)), 2)));
      if (Math.abs(FxL) > capL) {
        const bleed = Math.abs(FxL) - capL;
        FxL = -capL;
        absL = true;
        // Roda luar menyerap baki brek jika masih ada margin
        FxR = -Math.min(capR, Math.abs(FxR) + bleed * 0.65);
      }
      if (Math.abs(FxR) > capR) {
        FxR = -capR;
        absR = true;
      }
    }

    const finalize = (id, tp, Fx, Fy, absActive) => {
      const ux = Fx / tp.FxMax;
      const uy = Fy / tp.FyMax;
      const util = Math.sqrt(ux * ux + uy * uy);
      const saturated = util >= 0.98;
      const latMargin = Math.sqrt(Math.max(0.04, 1 - Math.pow(Math.min(0.98, Math.abs(ux)), 2)));
      const FyAvail = tp.FyMax * latMargin;

      // Label peka konteks manuver (elak kekeliruan "KUNCI" semasa selekoh atau pecutan!)
      let shortTag = '';
      let statusTag = 'Cengkam';
      if (absActive && !saturated) {
        shortTag = 'ABS';
        statusTag = 'ABS AKTIF';
      } else if (saturated) {
        if (util >= 1.35) {
          if (axG < -0.15 && Math.abs(ux) >= Math.abs(uy) * 0.65) {
            shortTag = 'KUNCI!';
            statusTag = 'KUNCI / LOCKUP';
          } else if (axG > 0.10 && Math.abs(ux) >= Math.abs(uy) * 0.65) {
            shortTag = 'SPIN!';
            statusTag = 'WHEELSPIN!';
          } else {
            shortTag = 'GELINCIR!';
            statusTag = 'GELINCIR SISI';
          }
        } else {
          shortTag = 'TEPU!';
          statusTag = 'TEPU / GELINCIR';
        }
      }

      return {
        id, Fz: tp.Fz, muY: tp.muY, muX: tp.muX, FxMax: tp.FxMax, FyMax: tp.FyMax,
        C_alpha: tp.C_alpha, FyAvail, Fx, Fy, ux, uy, util, saturated, absActive, shortTag, statusTag
      };
    };

    return [finalize(idL, tpL, FxL, FyL, absL), finalize(idR, tpR, FxR, FyR, absR)];
  };

  const [FL, FR] = buildAxlePair('FL', fzMap.FL, 'FR', fzMap.FR, FyFrontReq, FxFrontAxle);
  const [RL, RR] = buildAxlePair('RL', fzMap.RL, 'RR', fzMap.RR, FyRearReq, FxRearAxle);
  const wheels = { FL, FR, RL, RR };

  const wheelArr = Object.values(wheels);
  const criticalWheel = wheelArr.reduce((a, b) => (b.util > a.util ? b : a), wheelArr[0]);
  const frontUtilMax = Math.max(wheels.FL.util, wheels.FR.util);
  const rearUtilMax = Math.max(wheels.RL.util, wheels.RR.util);
  const absIntervened = wheelArr.some((w) => w.absActive);

  // Nisbah permintaan kepada keupayaan sisi gandar sebenar (elips geseran 4-roda: rhoF vs rhoR)
  const FyCapF = wheels.FL.FyAvail + wheels.FR.FyAvail;
  const FyCapR = wheels.RL.FyAvail + wheels.RR.FyAvail;
  const rhoF = ayG > 0.05 ? FyFrontReq / Math.max(100, FyCapF) : 0;
  const rhoR = ayG > 0.05 ? FyRearReq / Math.max(100, FyCapR) : 0;
  const CafTot = wheels.FL.C_alpha + wheels.FR.C_alpha;
  const CarTot = wheels.RL.C_alpha + wheels.RR.C_alpha;

  let regime = 'straight';
  let pathDeviation = 0;
  let cogCurvatureScale = 1.0;
  let bodySlipAngleDeg = 0.0;
  let alphaFDeg = 0.0;
  let alphaRDeg = 0.0;
  let steerAngleDeg = 0.0;
  let yawSpinRateCue = 0.0;
  let ayActualG = 0.0;
  let handlingState = p.activeScenario === 'heavy_brake' ? 'Brek Garis Lurus' : 'Garis Lurus';

  if (ayG > 0.05) {
    const satDiff = rhoR - rhoF;
    const rhoMax = Math.max(rhoF, rhoR);

    const gripScale = rhoMax <= 0.90
      ? 1.0
      : 1.0 / (1.0 + 1.85 * Math.pow(rhoMax - 0.90, 1.35));

    const rearExcess = Math.max(0, rhoR - 0.95);
    const frontExcess = Math.max(0, rhoF - 0.95);

    const spinBlend = smoothstep(0.02, 0.24, rearExcess) * smoothstep(0.01, 0.12, satDiff);
    const plowBlend = smoothstep(0.02, 0.24, frontExcess) * smoothstep(-0.01, 0.10, -satDiff);

    const kusEffect = clamp(-kusCurrent * 0.11, -0.11, 0.07) * (1 - Math.max(spinBlend, plowBlend));
    cogCurvatureScale = clamp(gripScale * (1 + kusEffect) - 0.20 * spinBlend - 0.14 * plowBlend, 0.24, 1.07);

    ayActualG = ayG * cogCurvatureScale;
    const R_actual = (cur.speedMs * cur.speedMs) / Math.max(0.2, ayActualG * G);

    const FyF_act = Math.min(FyCapF, CAR_SPECS.mass_kg * (ayActualG * G) * CAR_SPECS.cogFrontRatio);
    const FyR_act = Math.min(FyCapR, CAR_SPECS.mass_kg * (ayActualG * G) * (1 - CAR_SPECS.cogFrontRatio));
    const rhoF_act = FyF_act / Math.max(100, FyCapF);
    const rhoR_act = FyR_act / Math.max(100, FyCapR);

    alphaRDeg = (Math.atan(FyR_act / Math.max(1000, CarTot)) * 180) / Math.PI
      + 2.2 * smoothstep(0.65, 1.0, rhoR_act)
      + 36.0 * spinBlend;
    alphaFDeg = (Math.atan(FyF_act / Math.max(1000, CafTot)) * 180) / Math.PI
      + 2.4 * smoothstep(0.65, 1.0, rhoF_act)
      + 12.5 * plowBlend
      + 5.0 * Math.max(0, rhoF - 1.05);

    const bOverRDeg = (bCG / R_actual) * (180 / Math.PI);
    bodySlipAngleDeg = clamp(alphaRDeg - bOverRDeg, -1.5, 44.0);

    const lOverRDeg = (WB / R_actual) * (180 / Math.PI);
    steerAngleDeg = clamp(lOverRDeg + Math.max(0, alphaFDeg - alphaRDeg * (1 - 0.75 * spinBlend)), 0.5, 28.0);

    yawSpinRateCue = spinBlend;
    pathDeviation = clamp(-spinBlend + plowBlend + clamp(kusCurrent * 0.35, -0.4, 0.4) * (1 - Math.max(spinBlend, plowBlend)), -1.0, 1.0);

    if (spinBlend > 0.35) {
      regime = 'spin_out';
      handlingState = 'Spin-Out (Oversteer Ekstrem)';
    } else if (plowBlend > 0.28) {
      regime = 'understeer_plow';
      handlingState = 'Understeer Tepu (Hidung Melebar)';
    } else if ((satDiff > 0.04 && rhoR > 0.85) || (kusCurrent < -0.02 && satDiff >= -0.02)) {
      regime = 'mild_oversteer';
      yawSpinRateCue = Math.max(spinBlend, clamp(satDiff * 2.2 + Math.abs(Math.min(0, kusCurrent)), 0.05, 0.35));
      handlingState = 'Oversteer Ringan (Ekor Lincah)';
    } else if (kusCurrent > 0.48 || (frontExcess > 0.01 && satDiff <= 0)) {
      regime = 'understeer';
      handlingState = 'Understeer Ketara';
    } else {
      regime = 'neutral';
      handlingState = 'Seimbang (Stabil)';
    }
  }

  // Semakan Imbangan Brek optimum berpemberat Pacejka mu_x(Fz) pada rujukan brek semasa (atau 1.4G jika tidak membrek)
  const brkRefG = (p.activeScenario === 'braking' || p.activeScenario === 'heavy_brake') ? p.brakingG : 1.4;
  const dFzBrkRef = (CAR_SPECS.mass_kg * (brkRefG * G) * CAR_SPECS.cogHeight_m) / WB;
  const fzF_brk = Math.max(500, Wf + cur.F_df_front + dFzBrkRef);
  const fzR_brk = Math.max(500, Wr + cur.F_df_rear - dFzBrkRef);
  const fxMaxF_brk = 2 * pacejkaTireProps(fzF_brk / 2, p.trackSurface).FxMax;
  const fxMaxR_brk = 2 * pacejkaTireProps(fzR_brk / 2, p.trackSurface).FxMax;
  const optBrakeBiasPct = (fxMaxF_brk / Math.max(100, fxMaxF_brk + fxMaxR_brk)) * 100;
  const brakeBiasDelta = p.brakeBiasFront - optBrakeBiasPct;

  let brakeVerdict = 'Imbangan Brek Ideal';
  if (p.absEnabled && absIntervened) brakeVerdict = 'Dikawal Motorsport ABS';
  else if (brakeBiasDelta > 3.5) brakeVerdict = 'Bias Depan Tinggi (Kunci Depan)';
  else if (brakeBiasDelta < -2.5) brakeVerdict = 'Bias Belakang Tinggi (Risiko Spin)';

  const centripetalForceN = CAR_SPECS.mass_kg * ayG * G;

  return {
    modeLabel,
    ayG,
    ayActualG,
    axG,
    centripetalForceN,
    turnRadius_m,
    steerAngleDeg,
    rollAngleDeg,
    regime,
    pathDeviation,
    cogCurvatureScale,
    bodySlipAngleDeg,
    alphaFDeg,
    alphaRDeg,
    rhoF,
    rhoR,
    yawSpinRateCue,
    isSpinOut: regime === 'spin_out',
    absIntervened,
    handlingState,
    wheels,
    criticalWheel,
    optBrakeBiasPct,
    brakeBiasDelta,
    brakeVerdict,
    frontUtilMax,
    rearUtilMax
  };
}

/**
 * Trio Litar Rujukan Asia Piawai FIA untuk Simulasi Masa Pusingan & Telemetri Surihan Halaju v(s) (v18)
 * Jumlah jarak segmen (arc + straight) menyamai panjang rasmi setiap litar FIA (ds = 5 m, jisim seragam 1,285 kg).
 * Plot dimulakan tepat dari keluar selekoh terakhir masuk ke Lurus Utama (s = 0 m) supaya lurus utama kekal utuh.
 */
export const TRACK_CIRCUITS = {
  fuji: {
    id: 'fuji',
    name: 'Fuji Speedway (Litar Lurus)',
    shortName: 'Fuji',
    styleLabel: 'Lurus 1.48 km',
    lengthM: 4563,
    cornerSharePct: 23,
    profileDesc: 'Lurus utama 1.48 km (77% lurus/brek) menghukum seretan tinggi, manakala Sektor 3 berliku menguji kompromi downforce (Pareto Frontier).',
    segments: [
      { R: 29,  arc: 100, straight: 415,  cName: 'T1',       sName: 'Lurus T1–T3',     shortMark: true },
      { R: 120, arc: 175, straight: 250,  cName: 'Coca-Cola',sName: 'Ke 100R',         shortMark: false },
      { R: 104, arc: 255, straight: 260,  cName: '100R',     sName: 'Ke Advan',        shortMark: true },
      { R: 26,  arc: 95,  straight: 645,  cName: 'Advan',    sName: 'Lurus 300R',      shortMark: true },
      { R: 34,  arc: 105, straight: 235,  cName: 'Dunlop',   sName: 'Masuk Sektor 3',  shortMark: true },
      { R: 52,  arc: 160, straight: 230,  cName: 'Sektor 3', sName: 'Ke T16',          shortMark: false },
      { R: 56,  arc: 163, straight: 1475, cName: 'T16',      sName: 'Lurus Utama 1.48km', shortMark: true }
    ]
  },
  sepang: {
    id: 'sepang',
    name: 'Sepang (Seimbang)',
    shortName: 'Sepang',
    styleLabel: 'Seimbang',
    lengthM: 5543,
    cornerSharePct: 27,
    profileDesc: 'Litar seimbang (73% lurus/brek · 27% selekoh) dengan 2 lurus panjang, brek keras T1 & T15, serta selekoh laju mengalir T5–T6 dan T12–T14.',
    segments: [
      { R: 28,  arc: 112, straight: 488, cName: 'T1–2',   sName: 'Lurus T2–T4',  shortMark: true },
      { R: 58,  arc: 158, straight: 367, cName: 'T4',     sName: 'Ke T5–6',      shortMark: false },
      { R: 136, arc: 315, straight: 320, cName: 'T5–6',   sName: 'Ke T7–8',      shortMark: true },
      { R: 62,  arc: 195, straight: 290, cName: 'T7–8',   sName: 'Ke T9',        shortMark: false },
      { R: 27,  arc: 108, straight: 447, cName: 'T9',     sName: 'Lurus T9–T11', shortMark: true },
      { R: 86,  arc: 212, straight: 308, cName: 'T11',    sName: 'Ke T12–14',    shortMark: false },
      { R: 118, arc: 270, straight: 870, cName: 'T12–14', sName: 'Lurus Blkg',   shortMark: true },
      { R: 27,  arc: 115, straight: 968, cName: 'T15',    sName: 'Lurus Utama',  shortMark: true }
    ]
  },
  suzuka: {
    id: 'suzuka',
    name: 'Suzuka (Teknikal)',
    shortName: 'Suzuka',
    styleLabel: 'Selekoh Laju',
    lengthM: 5807,
    cornerSharePct: 33,
    profileDesc: 'Litar teknikal berselekoh laju (33% selekoh: Esses, Dunlop, Spoon & 130R) yang mengutamakan downforce stabil dan keseimbangan LLTD ARB.',
    segments: [
      { R: 126, arc: 250, straight: 245, cName: 'T1–2',   sName: 'Masuk Esses', shortMark: true },
      { R: 98,  arc: 420, straight: 220, cName: 'Esses',  sName: 'Ke Dunlop',   shortMark: true },
      { R: 134, arc: 280, straight: 375, cName: 'Dunlop', sName: 'Ke Degner',   shortMark: false },
      { R: 60,  arc: 168, straight: 432, cName: 'Degner', sName: 'Ke Hairpin',  shortMark: false },
      { R: 25,  arc: 110, straight: 582, cName: 'Hairpin',sName: 'Lurus 200R',  shortMark: true },
      { R: 112, arc: 340, straight: 845, cName: 'Spoon',  sName: 'Lurus Blkg',  shortMark: true },
      { R: 152, arc: 240, straight: 335, cName: '130R',   sName: 'Ke Casio',    shortMark: true },
      { R: 27,  arc: 112, straight: 853, cName: 'Casio',  sName: 'Lurus Utama', shortMark: false }
    ]
  }
};

export function formatLapTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '--:--.--';
  const m = Math.floor(sec / 60);
  const rem = sec - m * 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem.toFixed(2)}`;
}

/**
 * Interpolasi linear telemetri surihan litar pada sebarang jarak s (meter)
 */
export function interpTraceAtS(trace, sTarget) {
  if (!trace || trace.length === 0) return { s: 0, vKmh: 0, t: 0, axG: 0, phase: 'accel', label: '' };
  if (sTarget <= trace[0].s) return trace[0];
  const last = trace[trace.length - 1];
  if (sTarget >= last.s) return last;

  let lo = 0;
  let hi = trace.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (trace[mid].s <= sTarget) lo = mid;
    else hi = mid;
  }
  const a = trace[lo];
  const b = trace[hi];
  const span = Math.max(1e-6, b.s - a.s);
  const f = (sTarget - a.s) / span;
  return {
    s: sTarget,
    vKmh: a.vKmh + f * (b.vKmh - a.vKmh),
    t: a.t + f * (b.t - a.t),
    axG: (a.axG || 0) + f * ((b.axG || 0) - (a.axG || 0)),
    phase: f < 0.5 ? a.phase : b.phase,
    label: f < 0.5 ? a.label : b.label
  };
}

/**
 * Keupayaan Pecutan Sisi 4-Roda Pacejka MF 5.2 (merangkumi LLTD ARB, agihan Aero Depan:Blkg & kepekaan beban tayar!)
 */
function computeFourWheelCornerAccel(v, p, veh) {
  const M = CAR_SPECS.mass_kg;
  const W = M * G;
  const Wf = W * CAR_SPECS.cogFrontRatio;
  const Wr = W * (1 - CAR_SPECS.cogFrontRatio);
  const q = 0.5 * RHO * v * v;
  const dfTot = q * CAR_SPECS.frontalArea_m2 * veh.Cdf;
  const fzF_tot = Math.max(600, Wf + dfTot * veh.aeroFrontFrac);
  const fzR_tot = Math.max(600, Wr + dfTot * (1 - veh.aeroFrontFrac));

  const wHi = clamp((v * 3.6 - 80) / 120, 0, 1);
  const eff = ((1 - wHi) * veh.effLow + wHi * veh.effHigh) * (veh.gripMult || 1.0);

  let ayG = 1.5;
  for (let k = 0; k < 3; k++) {
    const fzFL = Math.max(120, fzF_tot / 2 - veh.dFzF * ayG);
    const fzFR = Math.max(120, fzF_tot / 2 + veh.dFzF * ayG);
    const fzRL = Math.max(120, fzR_tot / 2 - veh.dFzR * ayG);
    const fzRR = Math.max(120, fzR_tot / 2 + veh.dFzR * ayG);

    const FyCapF = pacejkaTireProps(fzFL, p.trackSurface).FyMax + pacejkaTireProps(fzFR, p.trackSurface).FyMax;
    const FyCapR = pacejkaTireProps(fzRL, p.trackSurface).FyMax + pacejkaTireProps(fzRR, p.trackSurface).FyMax;

    const ayTotal = (FyCapF + FyCapR) / W;
    const ayAxleMin = Math.min(FyCapF / Wf, FyCapR / Wr);
    ayG = (0.40 * ayAxleMin + 0.60 * ayTotal) * eff;
  }
  return ayG * G;
}

/**
 * Penyelesai Masa Pusingan & Surihan Halaju 4-Fasa v(s) (Forward-Backward Spatial Integration, ds = 5 m) — v20
 * Merangkumi 4 Profil Gaya Pemanduan (Piawai, Mengalir U-Line, Brek Lewat V-Line, Endurance Lift & Coast),
 * profil pecutan membujur a_x(s), serta pengiraan Kerja Brek (MJ) & Tenaga Enjin (MJ).
 */
function simulateSingleCircuit(circuit, p, vehBase) {
  const M = CAR_SPECS.mass_kg;
  const W = M * G;
  const A_ref = CAR_SPECS.frontalArea_m2;
  const P_wheel = CAR_SPECS.enginePower_W * CAR_SPECS.drivetrainEff;
  const Crr = CAR_SPECS.rollingResistance;
  const drsMinMs = 160 / 3.6;

  const style = p.drivingStyle || 'standard';
  const isWet = p.trackSurface === 'wet';
  const veh = { ...vehBase, gripMult: 1.0 };

  let brkEff = vehBase.brkEff;
  let brkEffAir = vehBase.brkEffAir;
  let awdEff = vehBase.awdEff;
  let coastTargetM = 0;
  let aggressiveLockupPenalty = false;

  if (style === 'smooth') {
    // Mengalir (U-Line): membrek lembut & awal (memaafkan tanpa ABS), mengekalkan cengkaman di selekoh mengalir & litar basah
    veh.gripMult = isWet ? 1.032 : 1.005;
    brkEff = Math.max(brkEff, 0.91) * 0.90;
    brkEffAir = Math.min(1.0, brkEff + 0.025);
    awdEff = awdEff * 0.97;
  } else if (style === 'aggressive') {
    // Brek Lewat (V-Line): ganjaran jika ABS ON atau bias tepat; penalti tajam jika ABS OFF + bias lari!
    if (p.absEnabled || vehBase.biasErrLap <= 3.5) {
      brkEff = Math.min(1.06, brkEff * 1.06);
      brkEffAir = Math.min(1.08, brkEffAir * 1.06);
    } else {
      aggressiveLockupPenalty = true;
      const lockFactor = Math.max(0.70, 0.83 - (vehBase.biasErrLap - 3.5) * 0.015);
      brkEff = Math.max(0.70, brkEff * lockFactor);
      brkEffAir = Math.min(1.0, brkEff + 0.025);
    }
    if (vehBase.kus200Lap < -0.02) veh.gripMult *= 0.96;
    awdEff = Math.min(1.06, awdEff * 1.06);
    veh.gripMult *= (isWet ? 0.945 : 0.992);
  } else if (style === 'endurance') {
    // Endurance (Lift & Coast): lepas gas 155 m sebelum zon brek pada lurus >= 360 m & pandu 97.5% had tayar
    veh.gripMult = 0.975;
    brkEff = brkEff * 0.93;
    brkEffAir = Math.min(1.0, brkEff + 0.025);
    coastTargetM = 155;
  }

  // Geometri laluan efektif mengikut gaya pemanduan (mengekalkan jumlah jarak litar 100.0% tepat!)
  const effSegments = circuit.segments.map((seg) => {
    let rEff = seg.R;
    let dArc = 0;
    if (style === 'smooth') {
      if (seg.R >= 80) rEff = seg.R * 1.045;
      else if (seg.R >= 45) rEff = seg.R * 1.018;
      else { rEff = seg.R * 0.992; dArc = seg.arc * 0.03; }
    } else if (style === 'aggressive') {
      if (seg.R < 45) { rEff = seg.R * 0.965; dArc = -seg.arc * 0.11; }
      else if (seg.R < 80) { rEff = seg.R * 0.985; dArc = -seg.arc * 0.05; }
      else { rEff = seg.R * 0.968; }
    }
    return {
      ...seg,
      R_eff: rEff,
      arc_eff: seg.arc + dArc,
      straight_eff: seg.straight - dArc
    };
  });

  const { Cd, Cdf, CdDrs, CdfDrs, CdAir, CdfAir, autoDrs, autoAirbrake } = veh;

  // Langkah A: Halaju maksimum setiap selekoh v_c,i menggunakan cengkaman sisi 4-roda LLTD (5 lelaran)
  const vCorners = effSegments.map((seg) => {
    let v = Math.sqrt(Math.max(0.5, 1.35 * G * seg.R_eff));
    for (let iter = 0; iter < 5; iter++) {
      const aLat = computeFourWheelCornerAccel(v, p, veh);
      v = Math.sqrt(Math.max(4.0, aLat * seg.R_eff));
    }
    return v;
  });

  let accelSec = 0;
  let coastSec = 0;
  let brakeSec = 0;
  let cornerSec = 0;
  let brakeEnergyJ = 0;
  let engineEnergyJ = 0;
  let vPeakMs = 0;
  let vPeakS = 0;
  let sCum = 0;
  let tCum = 0;

  const nSeg = effSegments.length;
  const rawTrace = [];
  const landmarks = [];

  // Putar urutan gelung: mula tepat pada Lurus Utama (segmen nSeg-1 -> Selekoh 0 -> ... -> Selekoh nSeg-1)
  for (let idx = 0; idx < nSeg; idx++) {
    const prevIdx = (idx - 1 + nSeg) % nSeg;
    const straightSeg = effSegments[prevIdx];
    const cornerSeg = effSegments[idx];
    const vStart = vCorners[prevIdx];
    const vEnd = vCorners[idx];

    const Ls = straightSeg.straight_eff;
    const steps = Math.max(8, Math.round(Ls / 5));
    const ds = Ls / steps;
    const vFwd = new Float64Array(steps + 1);
    const vBwd = new Float64Array(steps + 1);

    // Forward Pass (Pecutan — Auto-DRS dibuka di laluan lurus apabila v >= 160 km/j)
    vFwd[0] = vStart;
    for (let k = 0; k < steps; k++) {
      const v = Math.max(5.0, vFwd[k]);
      const q = 0.5 * RHO * v * v;
      const drsOn = autoDrs && v >= drsMinMs;
      const df = q * A_ref * (drsOn ? CdfDrs : Cdf);
      const drag = q * A_ref * (drsOn ? CdDrs : Cd);
      const fz = Math.max(2000, W + df);
      const muX = pacejkaTireProps(fz / 4, p.trackSurface).muX;
      const fTrac = muX * fz * awdEff;
      const fEng = P_wheel / v;
      const aAcc = Math.max(0, (Math.min(fEng, fTrac) - drag - Crr * fz) / M);
      vFwd[k + 1] = Math.sqrt(v * v + 2 * aAcc * ds);
    }

    // Backward Pass (Zon Brek Automatik — Auto-Airbrake aktif semasa membrek)
    vBwd[steps] = vEnd;
    for (let k = steps; k > 0; k--) {
      const v = Math.max(5.0, vBwd[k]);
      const q = 0.5 * RHO * v * v;
      const df = q * A_ref * (autoAirbrake ? CdfAir : Cdf);
      const drag = q * A_ref * (autoAirbrake ? CdAir : Cd);
      const fz = Math.max(2000, W + df);
      const muX = pacejkaTireProps(fz / 4, p.trackSurface).muX;
      const aBrk = (muX * (autoAirbrake ? brkEffAir : brkEff) * fz + drag + Crr * fz) / M;
      vBwd[k - 1] = Math.sqrt(v * v + 2 * aBrk * ds);
    }

    // Fasa ke-4: Endurance Lift & Coast pada laluan lurus >= 360 m
    let vCoast = null;
    let kCoastStart = steps + 1;
    if (coastTargetM > 1 && Ls >= 360) {
      let kBrk0 = steps;
      for (let k = 0; k <= steps; k++) {
        if (vBwd[k] <= vFwd[k]) {
          kBrk0 = k;
          break;
        }
      }
      const coastDist = Math.min(coastTargetM, Ls * 0.32);
      const coastSteps = Math.round(coastDist / ds);
      kCoastStart = Math.max(4, kBrk0 - coastSteps);
      vCoast = new Float64Array(vFwd);
      for (let k = kCoastStart; k < steps; k++) {
        const v = Math.max(5.0, vCoast[k]);
        const q = 0.5 * RHO * v * v;
        const df = q * A_ref * Cdf;
        const drag = q * A_ref * Cd;
        const fz = Math.max(2000, W + df);
        const aCoast = -(drag + Crr * fz) / M;
        vCoast[k + 1] = Math.sqrt(Math.max(25.0, v * v + 2 * aCoast * ds));
      }
    }

    if (idx === 0) {
      const v0Init = Math.min(vCoast ? vCoast[0] : vFwd[0], vBwd[0]);
      rawTrace.push({ s: 0, vKmh: v0Init * 3.6, t: 0, axG: 0.4, phase: 'accel', label: straightSeg.sName });
    }

    // Gabungan Profil Halaju Sebenar + Pengelasan 4 Fasa + Kerja Brek & Tenaga Enjin
    for (let k = 0; k < steps; k++) {
      const vf0 = vCoast ? vCoast[k] : vFwd[k];
      const vf1 = vCoast ? vCoast[k + 1] : vFwd[k + 1];
      const v0 = Math.min(vf0, vBwd[k]);
      const v1 = Math.min(vf1, vBwd[k + 1]);
      const vm = Math.max(1.0, 0.5 * (v0 + v1));
      const dt = ds / vm;
      const aNetMs2 = (v1 * v1 - v0 * v0) / (2 * ds);
      const axG = aNetMs2 / G;

      const isBraking = vBwd[k + 1] < vf1 && v1 < v0 - 0.02;
      const isCoasting = !isBraking && vCoast !== null && k >= kCoastStart;
      const phase = isBraking ? 'brake' : isCoasting ? 'coast' : 'accel';

      const q = 0.5 * RHO * vm * vm;
      const drsOn = !isBraking && !isCoasting && autoDrs && vm >= drsMinMs;
      const cdNow = isBraking && autoAirbrake ? CdAir : drsOn ? CdDrs : Cd;
      const cdfNow = isBraking && autoAirbrake ? CdfAir : drsOn ? CdfDrs : Cdf;
      const fz = Math.max(2000, W + q * A_ref * cdfNow);
      const fRes = q * A_ref * cdNow + Crr * fz;

      if (isBraking) {
        brakeSec += dt;
        brakeEnergyJ += Math.max(0, M * Math.abs(aNetMs2) - fRes) * ds;
      } else if (isCoasting) {
        coastSec += dt;
      } else {
        accelSec += dt;
        const muX = pacejkaTireProps(fz / 4, p.trackSurface).muX;
        const fDrive = Math.min(P_wheel / vm, muX * fz * awdEff);
        engineEnergyJ += fDrive * ds;
      }

      if (v0 > vPeakMs) { vPeakMs = v0; vPeakS = sCum; }
      sCum += ds;
      tCum += dt;
      if (v1 > vPeakMs) { vPeakMs = v1; vPeakS = sCum; }

      const segLbl = isBraking
        ? `Brek ${cornerSeg.cName}`
        : isCoasting
        ? `Luncur → ${cornerSeg.cName}`
        : straightSeg.sName;
      rawTrace.push({ s: sCum, vKmh: v1 * 3.6, t: tCum, axG, phase, label: segLbl });
    }

    // Segmen Selekoh (Apex)
    const vc = vCorners[idx];
    if (vc > vPeakMs) { vPeakMs = vc; vPeakS = sCum; }
    landmarks.push({ s: sCum + cornerSeg.arc_eff * 0.5, name: cornerSeg.cName, shortMark: Boolean(cornerSeg.shortMark) });

    const qC = 0.5 * RHO * vc * vc;
    const fzC = Math.max(2000, W + qC * A_ref * Cdf);
    engineEnergyJ += (qC * A_ref * Cd + Crr * fzC) * cornerSeg.arc_eff;

    const cSteps = 4;
    const cDs = cornerSeg.arc_eff / cSteps;
    for (let ck = 0; ck < cSteps; ck++) {
      const dt = cDs / vc;
      cornerSec += dt;
      sCum += cDs;
      tCum += dt;
      rawTrace.push({ s: sCum, vKmh: vc * 3.6, t: tCum, axG: 0.0, phase: 'corner', label: cornerSeg.cName });
    }
  }

  // Persampelan pintar (~170-210 titik): kekalkan 100% bucu peralihan 4 fasa & puncak
  const trace = [rawTrace[0]];
  let lastSavedS = 0;
  for (let i = 1; i < rawTrace.length - 1; i++) {
    const prev = rawTrace[i - 1];
    const cur = rawTrace[i];
    const next = rawTrace[i + 1];
    const isTransition = cur.phase !== prev.phase || cur.phase !== next.phase;
    const isLocalPeak = cur.vKmh >= prev.vKmh && cur.vKmh > next.vKmh;
    if (isTransition || isLocalPeak || (cur.s - lastSavedS >= 26)) {
      trace.push(cur);
      lastSavedS = cur.s;
    }
  }
  trace.push(rawTrace[rawTrace.length - 1]);

  const straightSec = accelSec + coastSec + brakeSec;
  const totalSec = cornerSec + straightSec;
  const brakeEnergyMJ = brakeEnergyJ / 1e6;
  const engineEnergyMJ = engineEnergyJ / 1e6;

  // Kira masa 3 Sektor (S1, S2, S3) tepat pada 1/3 dan 2/3 jarak litar
  const tS1End = interpTraceAtS(rawTrace, circuit.lengthM / 3).t;
  const tS2End = interpTraceAtS(rawTrace, (circuit.lengthM * 2) / 3).t;
  const sectors = [
    { id: 'S1', sec: tS1End },
    { id: 'S2', sec: tS2End - tS1End },
    { id: 'S3', sec: totalSec - tS2End }
  ];

  const phaseTimes = {
    accelSec,
    coastSec,
    brakeSec,
    cornerSec,
    accelPct: (accelSec / Math.max(1e-6, totalSec)) * 100,
    coastPct: (coastSec / Math.max(1e-6, totalSec)) * 100,
    brakePct: (brakeSec / Math.max(1e-6, totalSec)) * 100,
    cornerPct: (cornerSec / Math.max(1e-6, totalSec)) * 100
  };

  // Nasihat Jurutera Litar peka Gaya Pemanduan + Litar + Perkakasan!
  const vPeakKmh = vPeakMs * 3.6;
  let advice = '';
  if (style === 'aggressive' && aggressiveLockupPenalty) {
    advice = `AMARAN GAYA BREK LEWAT: Menekan brek lewat dengan ABS: OFF dan ralat Brake Bias ${vehBase.biasErrLap.toFixed(1)}% menyebabkan tayar mudah terkunci! Hidupkan Motorsport ABS atau laraskan Brake Bias di Tab 2 (Casis) untuk membuka potensi sebenar V-Line.`;
  } else if (style === 'endurance') {
    advice = `Mod Endurance (Lift & Coast): kereta meluncur ${coastSec.toFixed(1)}s sepusingan (${phaseTimes.coastPct.toFixed(0)}%) sebelum zon brek, menurunkan beban haba brek kepada ${brakeEnergyMJ.toFixed(1)} MJ dan tenaga enjin kepada ${engineEnergyMJ.toFixed(1)} MJ. Gunakan Kunci (A) untuk melihat penjimatan % berbanding Piawai GT3!`;
  } else if (p.trackSurface === 'wet') {
    advice = style === 'smooth'
      ? `Pilihan tepat di ${circuit.shortName} Basah: gaya Mengalir (U-Line) melindungi cengkaman tayar basah (μ×0.65). Tambah downforce (Tab 1) & ATTESA ~40:60 (Tab 2) untuk prestasi optimum.`
      : `Litar ${circuit.shortName} Basah (μ×0.65): cengkaman susut 35%. Cuba tukar ke gaya Mengalir (U-Line), tambah sudut sayap (Tab 1), dan naikkan ATTESA ke ~40:60 (Tab 2).`;
  } else if (circuit.id === 'suzuka') {
    advice = style === 'aggressive'
      ? `Di Suzuka (33% selekoh laju: Esses, Spoon, 130R), gaya Brek Lewat (V-Line) mengorbankan kelajuan mengalir di selekoh pantas. Cuba bandingkan dengan gaya Mengalir (U-Line) menggunakan Kunci (A)!`
      : Cdf < 0.80
      ? `Suzuka mempunyai 33% selekoh laju — C_DF semasa (${Cdf.toFixed(2)}) agak rendah (${cornerSec.toFixed(1)}s di selekoh). Tambah downforce lantai/sayap di Tab 1 untuk memotong masa pusingan.`
      : `Downforce (${Cdf.toFixed(2)}) dan gaya ${DRIVING_STYLES[style].shortTag} sesuai di rangkaian selekoh Suzuka (${cornerSec.toFixed(1)}s). Buka Telemetri Penuh untuk meneliti Sektor 1–3.`;
  } else if (circuit.id === 'fuji') {
    advice = Cd > 0.38
      ? `Di lurus 1.48 km Fuji, seretan tinggi (C_D ${Cd.toFixed(3)}) mengekang V_peak pada ${vPeakKmh.toFixed(0)} km/j. Cuba turunkan sudut Rear Wing (Tab 1)${!autoDrs && p.wingEnabled ? ' atau hidupkan Auto-DRS' : ''} untuk menambah kelajuan Sektor 1.`
      : `Seretan rendah (C_D ${Cd.toFixed(3)}) melonjakkan V_peak Fuji ke ${vPeakKmh.toFixed(0)} km/j (Kerja brek ${brakeEnergyMJ.toFixed(1)} MJ). Cuba uji Brek Lewat (V-Line) dengan ABS: ON atau Endurance untuk melihat perbandingan haba brek.`;
  } else {
    advice = !p.absEnabled && brkEff < 0.92
      ? `Sepang sarat dengan zon brek keras (T1, T9, T15 — ${brakeSec.toFixed(1)}s membrek, ${brakeEnergyMJ.toFixed(1)} MJ). Hidupkan Motorsport ABS atau laraskan Brake Bias di Tab 2 (Casis).`
      : `Sepang menuntut keseimbangan antara lurus panjang (${vPeakKmh.toFixed(0)} km/j) dan hairpin T1/T9/T15 (${cornerSec.toFixed(1)}s). Klik "⤢ Telemetri Penuh" untuk membandingkan gaya V-Line vs U-Line secara layar lebar.`;
  }

  return {
    id: circuit.id,
    name: circuit.name,
    shortName: circuit.shortName,
    styleLabel: circuit.styleLabel,
    drivingStyle: style,
    drivingStyleLabel: DRIVING_STYLES[style]?.shortTag || 'Piawai GT3',
    profileDesc: circuit.profileDesc || '',
    lengthM: circuit.lengthM,
    cornerSharePct: circuit.cornerSharePct,
    totalSec,
    cornerSec,
    straightSec,
    vPeakKmh,
    vPeakS,
    brakeEnergyMJ,
    engineEnergyMJ,
    formatted: formatLapTime(totalSec),
    phaseTimes,
    sectors,
    landmarks,
    trace,
    advice
  };
}

function computeVirtualLapTimes(p, veh) {
  const fuji = simulateSingleCircuit(TRACK_CIRCUITS.fuji, p, veh);
  const sepang = simulateSingleCircuit(TRACK_CIRCUITS.sepang, p, veh);
  const suzuka = simulateSingleCircuit(TRACK_CIRCUITS.suzuka, p, veh);

  // Tentukan karakter litar paling sesuai berdasarkan nisbah kelajuan puncak vs cengkaman selekoh
  let bestTrackId = 'sepang';
  if (veh.Cdf < 0.78 && veh.Cd < 0.345) bestTrackId = 'fuji';
  else if (veh.Cdf > 1.12) bestTrackId = 'suzuka';

  return { fuji, sepang, suzuka, bestTrackId };
}

export function solveCarAero(rawParams, options = {}) {
  const p = enforceConstraints(rawParams);
  const weightN = CAR_SPECS.mass_kg * G;
  const isWindTunnel = Boolean(options.isWindTunnel);

  // 1. Keadaan Operasi Semasa (Lelaran 1: Aero Asas):
  //    - Dalam Mod Terowong Angin (Tab 1 & 2): kereta tegak lurus (curRollSeal = 1.0, tiada suap balik selekoh).
  //    - Dalam Mod Casis/Dinamik (Tab 3 & 4): kesan olengan casis & Segi Tiga Halaju (2-Lelaran) aktif!
  const suspPreview = computeSuspensionAndRoll(p);
  const curRollDeg = isWindTunnel ? 0.0 : suspPreview.rollDegPerG * p.maneuverAyG;
  const curRollSeal = (!isWindTunnel && p.maneuverAyG > 0.05)
    ? clamp(1.0 - 0.042 * Math.pow(curRollDeg, 1.25), 0.72, 1.0)
    : 1.0;

  const activeThrottlePct = (!isWindTunnel && p.brakingG === 0 && (p.activeScenario === 'straight' || p.activeScenario === 'corner_exit'))
    ? p.throttlePct
    : 0;
  const curPass1 = solveSteadyAeroState(p, p.speedKmh, isWindTunnel ? 0.0 : p.brakingG, curRollSeal, null, activeThrottlePct);

  // 2. Plot Gradien Bawah-Kemudi K_us(V) (60..300 km/j) & V_cross
  //    Diselaraskan pada rujukan daya sisi yang SAMA (kusAyRef) supaya titik operasi sentiasa duduk tepat di atas lengkung!
  const kusAyRef = (isWindTunnel || p.activeScenario === 'straight' || p.activeScenario === 'heavy_brake') ? 1.0 : Math.max(0.6, p.maneuverAyG);
  const kusCurve = [];
  let vCrossKmh = null;
  let prevPt = null;
  for (let spd = 60; spd <= 300; spd += 20) {
    const pt = computeKusAtSpeed(p, spd, kusAyRef);
    kusCurve.push({ speedKmh: spd, kus: Number(pt.kusDegPerG.toFixed(3)) });
    if (prevPt && prevPt.kusDegPerG > 0 && pt.kusDegPerG <= 0 && vCrossKmh === null) {
      const frac = prevPt.kusDegPerG / (prevPt.kusDegPerG - pt.kusDegPerG);
      vCrossKmh = prevPt.speedKmh + frac * (pt.speedKmh - prevPt.speedKmh);
    }
    prevPt = pt;
  }
  const kusCurrent = computeKusAtSpeed(p, p.speedKmh, kusAyRef).kusDegPerG;

  // 3. Gandingan 2-Lelaran Segi Tiga Halaju (Velocity Triangle) & Penilaian 4-Roda:
  //    Lelaran 1 mendapatkan sudut gelincir β & kadar putaran yaw ω = V / R_act;
  //    Lelaran 2 menyuap balik ψ_f & ψ_r ke dalam aero untuk menangkap runtuhan vakum diffuser & anjakan CoP!
  const dynPass1 = evaluateFourWheelFriction(p, curPass1, kusCurrent);

  let cur = curPass1;
  let dynamics4W = dynPass1;
  let aeroYaw = {
    active: false,
    psiFrontDeg: p.yawDeg,
    psiCogDeg: p.yawDeg,
    psiRearDeg: p.yawDeg,
    omegaRadS: 0.0,
    rearDiffuserUnsealEff: curPass1.rearDiffuserUnsealEff,
    rearWingYawEff: curPass1.rearWingYawEff,
    copShiftFromYawPct: 0.0,
    rearDfLossPct: 0.0
  };

  if (!isWindTunnel && dynPass1.ayG > 0.05) {
    const V = curPass1.speedMs;
    const ayAct1 = Math.max(0.05, dynPass1.ayActualG) * G;
    const R_act1 = (V * V) / ayAct1;
    // Kadar putaran yaw mantap + tambahan fasa mula spin jika belakang sedang terlepas
    const omegaSteady = V / Math.max(15, R_act1);
    const omegaEff = omegaSteady * (1 + 0.75 * dynPass1.yawSpinRateCue);

    const aSpl = 2.22; // jarak Front Splitter di hadapan CoG (m)
    const bWing = 2.24; // jarak Rear Wing/Diffuser di belakang CoG (m)
    const betaDeg = dynPass1.bodySlipAngleDeg;

    const psiFrontDeg = clamp(p.yawDeg + betaDeg - (Math.atan((omegaEff * aSpl) / Math.max(5, V)) * 180) / Math.PI, -45, 45);
    const psiCogDeg = clamp(p.yawDeg + betaDeg, -45, 45);
    const psiRearDeg = clamp(p.yawDeg + betaDeg + (Math.atan((omegaEff * bWing) / Math.max(5, V)) * 180) / Math.PI, -45, 45);

    // Lelaran 2: Kemas kini daya aero dengan Segi Tiga Halaju & Unsealing Tak Simetri!
    const curPass2 = solveSteadyAeroState(p, p.speedKmh, p.brakingG, curRollSeal, { psiFrontDeg, psiCogDeg, psiRearDeg }, activeThrottlePct);
    const dynPass2 = evaluateFourWheelFriction(p, curPass2, kusCurrent);

    const rearDfBase = Math.max(1, curPass1.components.diffuser.df + curPass1.components.wing.df);
    const rearDfYaw = curPass2.components.diffuser.df + curPass2.components.wing.df;
    const rearDfLossPct = clamp(((rearDfBase - rearDfYaw) / rearDfBase) * 100, 0, 80);
    const copShiftFromYawPct = (curPass1.aeroBalanceValid && curPass2.aeroBalanceValid)
      ? (curPass2.copFromFrontPct - curPass1.copFromFrontPct)
      : 0.0;

    cur = curPass2;
    dynamics4W = dynPass2;
    aeroYaw = {
      active: true,
      psiFrontDeg,
      psiCogDeg,
      psiRearDeg,
      omegaRadS: omegaEff,
      rearDiffuserUnsealEff: curPass2.rearDiffuserUnsealEff,
      rearWingYawEff: curPass2.rearWingYawEff,
      copShiftFromYawPct,
      rearDfLossPct
    };
  }

  const porpoisingRisk = p.splitterLength > 30 && (cur.hf_dyn_mm < 36 || (cur.hfMinReached < 38 && p.speedKmh >= 220));

  // 4. Semakan Proaktif Choking Zon Brek (1.4G @ 200 km/j)
  const stBrakeCheck = solveSteadyAeroState(p, 200, 1.4, 1.0);
  const hf_brake_check_mm = stBrakeCheck.hf_dyn_mm;
  const brakingZoneChokeRisk = p.splitterLength > 30 && hf_brake_check_mm < 38.0;

  // 5. Selekoh Perlahan (80 km/j)
  const st80 = solveSteadyAeroState(p, 80, 0, 1.0);
  const fnAvgHz = 0.5 * (cur.fnFrontHz + cur.fnRearHz);
  const bumpCoeff = p.trackSurface === 'bumpy' ? 0.088 : p.trackSurface === 'wet' ? 0.045 : 0.025;
  const mechComplianceEff = clamp(1.0 - bumpCoeff * Math.pow(Math.max(0, fnAvgHz - 2.2), 1.35), 0.82, 1.0);

  const fzTotal80 = Math.max(2000, weightN + st80.totalDownforce);
  const muEff80 = pacejkaTireProps(fzTotal80 / 4, p.trackSurface).muY;
  const lltdPen80 = Math.max(0.90, 1 - Math.max(0, Math.abs(cur.lltdFrontPct - 55.0) - 4) * 0.006);
  const corneringG80 = muEff80 * mechComplianceEff * lltdPen80 * (fzTotal80 / weightN);

  // 6. Selekoh Laju (200 km/j) dengan Olengan Casis & Pacejka MF 5.2
  let aLat200 = 1.5;
  let rollDeg200 = 0.0;
  let rollSealEff200 = 1.0;
  let muEff200 = 1.45;
  let balanceEff200 = 1.0;
  let highSpeedMechEff = 1.0;
  let st200 = null;

  for (let rIter = 0; rIter < 4; rIter++) {
    rollDeg200 = cur.rollDegPerG * aLat200;
    rollSealEff200 = clamp(1.0 - 0.042 * Math.pow(rollDeg200, 1.25), 0.72, 1.0);

    st200 = solveSteadyAeroState(p, 200, 0, rollSealEff200);
    const fz200 = Math.max(2000, weightN + st200.totalDownforce);
    muEff200 = pacejkaTireProps(fz200 / 4, p.trackSurface).muY;

    balanceEff200 = 1.0;
    if (st200.totalDownforce > 300) {
      if (!st200.aeroBalanceValid) {
        balanceEff200 = 0.85;
      } else {
        const balanceError200 = Math.abs(st200.aeroBalanceFrontPct - 47.0);
        balanceEff200 = Math.max(0.86, 1 - Math.max(0, balanceError200 - 4.5) * 0.007);
      }
    }
    highSpeedMechEff = clamp(1.0 - (bumpCoeff * 0.32) * Math.pow(Math.max(0, fnAvgHz - 2.6), 1.3), 0.90, 1.0);
    aLat200 = muEff200 * balanceEff200 * highSpeedMechEff * (fz200 / weightN);
  }
  const corneringG200 = aLat200;

  // 7. Anjakan CoP (ΔCoP)
  const deltaCopPct = (cur.aeroBalanceValid && st80.aeroBalanceValid)
    ? (cur.copFromFrontPct - st80.copFromFrontPct)
    : 0.0;
  const absDeltaCop = Math.abs(deltaCopPct);
  const pitchStabilityLabel = !cur.aeroBalanceValid
    ? 'Tiada CoP Stabil'
    : absDeltaCop > 3.5
    ? 'Sensitif Pitch'
    : 'Platform Stabil';

  // 8. Kelajuan Maksimum V_max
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

  // 9. Jarak Brek 200 -> 80 km/j
  const v1 = 200 / 3.6;
  const v2 = 80 / 3.6;
  const stMidBrake = solveSteadyAeroState(p, 140, 1.2, 1.0);
  const fzMid = Math.max(2000, weightN + stMidBrake.totalDownforce);
  const muEffBrake = pacejkaTireProps(fzMid / 4, p.trackSurface).muX;
  const brakeEff = clamp(1.0 - Math.max(0, Math.abs(dynamics4W.brakeBiasDelta) - 2.0) * 0.015, 0.84, 1.0);
  const aBrakeAvg = (muEffBrake * brakeEff * fzMid + stMidBrake.totalDrag) / CAR_SPECS.mass_kg;
  const brakingDist200to80_m = (v1 * v1 - v2 * v2) / (2 * aBrakeAvg);

  // 9B. Simulasi Masa Pusingan Trio Litar Asia (Fuji, Sepang, Suzuka) — TERASING daripada togol paradoks Tab 4!
  //     Sentiasa menggunakan aero asas (DRS=false, Airbrake=false) di selekoh, serta Auto-DRS (lurus >=160 km/j)
  //     dan Auto-Airbrake (zon brek sahaja) mengikut tetapan Tab 3 (Litar).
  let virtualLaps = null;
  if (!options.skipVirtualLaps) {
    const pLapBase = { ...p, drsActive: false, airbrakeActive: false };
    const stLap200 = (p.drsActive || p.airbrakeActive)
      ? solveSteadyAeroState(pLapBase, 200, 0, rollSealEff200)
      : st200;
    const stLapMidBrk = (p.drsActive || p.airbrakeActive)
      ? solveSteadyAeroState(pLapBase, 140, 1.2, 1.0)
      : stMidBrake;

    const stLapDrs = (p.lapAutoDrs && p.wingEnabled)
      ? solveSteadyAeroState({ ...pLapBase, drsActive: true }, 220, 0, 1.0)
      : stLap200;
    const stLapAir = (p.lapAutoAirbrake && p.wingEnabled)
      ? solveSteadyAeroState({ ...pLapBase, airbrakeActive: true }, 200, 1.2, 1.0)
      : stLap200;

    let lapBalEff = 1.0;
    if (stLap200.totalDownforce > 300) {
      if (!stLap200.aeroBalanceValid) lapBalEff = 0.85;
      else {
        const bErr = Math.abs(stLap200.aeroBalanceFrontPct - 47.0);
        lapBalEff = Math.max(0.86, 1 - Math.max(0, bErr - 4.5) * 0.007);
      }
    }

    const WB_m = CAR_SPECS.wheelbase_mm / 1000;
    const Wf_s = weightN * CAR_SPECS.cogFrontRatio;
    const Wr_s = weightN * (1 - CAR_SPECS.cogFrontRatio);
    const dFzLapBrk = (CAR_SPECS.mass_kg * (1.4 * G) * CAR_SPECS.cogHeight_m) / WB_m;
    const fzF_lap = Math.max(500, Wf_s + stLapMidBrk.F_df_front + dFzLapBrk);
    const fzR_lap = Math.max(500, Wr_s + stLapMidBrk.F_df_rear - dFzLapBrk);
    const fxF_lap = 2 * pacejkaTireProps(fzF_lap / 2, p.trackSurface).FxMax;
    const fxR_lap = 2 * pacejkaTireProps(fzR_lap / 2, p.trackSurface).FxMax;
    const optBiasLap = (fxF_lap / Math.max(100, fxF_lap + fxR_lap)) * 100;
    const biasErrLap = Math.abs(p.brakeBiasFront - optBiasLap);
    const rawBrkEff = clamp(1.0 - Math.max(0, biasErrLap - 2.0) * 0.015, 0.84, 1.0);
    const brkEffLap = p.absEnabled ? Math.max(0.95, rawBrkEff) : rawBrkEff;
    const brkEffAirLap = Math.min(1.0, brkEffLap + 0.025); // Airbrake menambah kestabilan belakang semasa brek keras
    const awdEffLap = clamp(0.86 + 0.14 * (1 - Math.abs(p.awdFrontPct - 36) / 45), 0.84, 1.0);
    const kus200Lap = computeKusAtSpeed(pLapBase, 200, 1.0).kusDegPerG;
    const osStabilityPen = kus200Lap < -0.02 ? clamp(1.0 + kus200Lap * 0.25, 0.86, 1.0) : 1.0;
    const aeroFrontFrac = stLap200.aeroBalanceValid
      ? clamp(stLap200.aeroBalanceFrontPct / 100, 0.15, 0.85)
      : 0.47;

    virtualLaps = computeVirtualLapTimes(pLapBase, {
      Cd: stLap200.totalCd,
      Cdf: stLap200.totalCdf,
      CdDrs: stLapDrs.totalCd,
      CdfDrs: stLapDrs.totalCdf,
      CdAir: stLapAir.totalCd,
      CdfAir: stLapAir.totalCdf,
      autoDrs: p.lapAutoDrs && p.wingEnabled,
      autoAirbrake: p.lapAutoAirbrake && p.wingEnabled,
      aeroFrontFrac,
      dFzF: cur.dFzFrontPerG,
      dFzR: cur.dFzRearPerG,
      effLow: mechComplianceEff,
      effHigh: lapBalEff * highSpeedMechEff * osStabilityPen,
      awdEff: awdEffLap,
      brkEff: brkEffLap,
      brkEffAir: brkEffAirLap,
      biasErrLap,
      kus200Lap
    });
  }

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
      cp = cur.components.diffuser.stalled
        ? cur.components.diffuser.cpPeak * 0.55 * throatBell + baseEnd * Math.max(0, recovery)
        : cur.components.diffuser.cpPeak * throatBell + baseEnd * Math.max(0, recovery);
    }
    cpProfile.push({ u, cp: Number(cp.toFixed(3)) });
  }

  // =========================================================================
  // 11. SATU SUMBER KEBENARAN (SINGLE SOURCE OF TRUTH) UNTUK AMARAN & NARATIF
  // =========================================================================
  const warnings = [];
  let status = 'ok';
  let balanceVerdict = 'Seimbang (Ideal GT3)';

  // A. Semakan Aerodinamik Teras (sentiasa relevan)
  if (cur.balanceMode === 'net_lift') {
    status = 'warn';
    balanceVerdict = 'Daya Angkat Bersih (Lift)';
    warnings.push({
      level: 'warn',
      title: 'Daya Angkat Bersih (Net Lift)',
      msg: `Badan kereta tanpa kit menjana lift (${cur.totalDownforce.toFixed(0)} N, L/D = ${cur.ldRatio.toFixed(2)}). Pasang splitter, diffuser atau sayap di Tab 1 untuk menambah cengkaman.`
    });
  } else if (cur.balanceMode === 'front_lift_rear_df') {
    status = 'danger';
    balanceVerdict = 'Hidung Terangkat';
    warnings.push({
      level: 'danger',
      title: 'Gandar Hadapan Mengalami Lift',
      msg: `Depan terangkat (${cur.F_df_front.toFixed(0)} N) manakala belakang menekan (${cur.F_df_rear.toFixed(0)} N). Tambah front splitter atau canards segera.`
    });
  } else if (cur.balanceMode === 'front_df_rear_lift') {
    status = 'danger';
    balanceVerdict = 'Ekor Terangkat (Spin)';
    warnings.push({
      level: 'danger',
      title: 'Gandar Belakang Mengalami Lift',
      msg: `Belakang terangkat (${cur.F_df_rear.toFixed(0)} N) — risiko berpusing pada kelajuan tinggi. Naikkan sudut sayap belakang dan diffuser.`
    });
  } else if (cur.totalDownforce <= 200) {
    status = 'warn';
    balanceVerdict = 'Downforce Rendah';
    warnings.push({
      level: 'warn',
      title: 'Downforce Terlalu Rendah',
      msg: `Jumlah downforce (${cur.totalDownforce.toFixed(0)} N) terlalu kecil pada ${p.speedKmh} km/j.`
    });
  } else if (cur.aeroBalanceFrontPct > 53.5 || (p.activeScenario !== 'straight' && kusCurrent < -0.02)) {
    status = 'danger';
    balanceVerdict = 'Oversteer Aerodinamik';
    warnings.push({
      level: 'danger',
      title: `Oversteer Aerodinamik (K_us = ${kusCurrent.toFixed(2)} °/g)`,
      msg: `${vCrossKmh ? `K_us(V) melintasi sifar pada ${vCrossKmh.toFixed(0)} km/j. ` : ''}Aero hadapan (${cur.aeroBalanceLabel}) terlalu dominan. Naikkan sudut sayap belakang atau keraskan ARB hadapan (Tab 2).`
    });
  } else if (cur.aeroBalanceFrontPct > 50.5) {
    balanceVerdict = 'Sedikit Oversteer (Tajam)';
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Aero Condong ke Hadapan',
      msg: `Imbangan ${cur.aeroBalanceLabel} menjadikan kereta sangat tajam tetapi sensitif di selekoh laju.`
    });
  } else if (cur.aeroBalanceFrontPct < 39.0) {
    balanceVerdict = 'Understeer Berat';
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Understeer Aerodinamik',
      msg: `Hanya ${cur.aeroBalanceLabel} downforce di hadapan. Panjangkan splitter (Tab 1) atau lembutkan ARB hadapan (Tab 2).`
    });
  }

  if (cur.components.diffuser.stalled) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Rear Diffuser Mengalami Stall',
      msg: `Sudut diffuser ${p.diffuserAngle.toFixed(1)}° terlalu curam — aliran terpisah. Turunkan ke 10°–13.0° atau tambah strakes.`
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
      title: 'Risiko Porpoising / Splitter Choked!',
      msg: `Ketinggian dinamik hadapan jatuh ke ${cur.hf_dyn_mm.toFixed(1)} mm (<38 mm). Keraskan spring hadapan di Tab 2 atau naikkan h_f statik di Tab 1.`
    });
  } else if (cur.components.splitter.choked) {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Front Splitter Tercekik (<38 mm)',
      msg: `Ketinggian dinamik hadapan jatuh ke ${cur.hf_dyn_mm.toFixed(1)} mm.`
    });
  } else if (brakingZoneChokeRisk && p.activeScenario !== 'braking') {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: `Risiko Choking Zon Brek (h_f → ${hf_brake_check_mm.toFixed(1)} mm)`,
      msg: `Garis lurus selamat (${cur.hf_dyn_mm.toFixed(1)} mm), tetapi brek 1.4G @ 200 km/j menjunamkan hidung di bawah 38 mm. Keraskan spring hadapan di Tab 2.`
    });
  }

  // B. Semakan Peka Konteks Senario
  if (p.activeScenario === 'braking' || p.activeScenario === 'heavy_brake') {
    if (p.absEnabled && dynamics4W.absIntervened) {
      warnings.push({
        level: 'info',
        title: 'Motorsport ABS Sedang Mengawal Kunci Tayar',
        msg: `Unit ABS 4-saluran melepaskan tekanan brek pada roda ringan (opt bias ${dynamics4W.optBrakeBiasPct.toFixed(0)}% F) untuk mengekalkan kestabilan. Tutup suis ABS di Tab 2 jika mahu menguji kunci mekanikal tulen.`
      });
    } else if (dynamics4W.brakeBiasDelta < -2.5) {
      status = 'danger';
      warnings.push({
        level: 'danger',
        title: `Risiko Kunci Tayar Belakang (Brake Bias ${p.brakeBiasFront.toFixed(1)}% F)`,
        msg: `Bias brek terlalu ke belakang berbanding imbangan beban optimum (${dynamics4W.optBrakeBiasPct.toFixed(0)}% F). Naikkan Brake Bias atau hidupkan Motorsport ABS di Tab 2!`
      });
    } else if (dynamics4W.brakeBiasDelta > 4.0) {
      if (status === 'ok') status = 'warn';
      warnings.push({
        level: 'warn',
        title: `Brake Bias Terlalu ke Hadapan (${p.brakeBiasFront.toFixed(1)}% F)`,
        msg: `Tayar hadapan cenderung terkunci awal berbanding optimum (${dynamics4W.optBrakeBiasPct.toFixed(0)}% F).`
      });
    }
    if (p.speedKmh < 100 && p.brakingG > 1.3 && !p.absEnabled && dynamics4W.criticalWheel.saturated) {
      warnings.push({
        level: 'warn',
        title: `Nota Konteks Kelajuan Rendah (${p.speedKmh} km/j @ ${p.brakingG.toFixed(1)}G Brek)`,
        msg: `Kereta terbabas bukan kerana ${p.speedKmh} km/j laju, tetapi kerana brek kecemasan ekstrem ${p.brakingG.toFixed(1)}G dikenakan ketika downforce tinggal ${cur.totalDownforce.toFixed(0)} N tanpa bantuan ABS!`
      });
    }
  } else if (p.activeScenario === 'corner_exit') {
    if (dynamics4W.rearUtilMax >= 0.98 && p.awdFrontPct < 42) {
      status = 'danger';
      warnings.push({
        level: 'danger',
        title: p.speedKmh < 110 ? 'Paradoks Kelajuan Rendah: Power Oversteer (Wheelspin)!' : 'Tayar Belakang Gelincir Semasa Keluar Selekoh!',
        msg: `Tayar belakang tepu (${Math.round(dynamics4W.rearUtilMax * 100)}%) kerana tork gear rendah F=P/v sangat besar ketika downforce masih rendah (${cur.totalDownforce.toFixed(0)} N). Urut Pendikit turun atau naikkan ATTESA depan (Tab 2).`
      });
    } else if (dynamics4W.frontUtilMax >= 0.98 && p.awdFrontPct > 35) {
      if (status === 'ok') status = 'warn';
      warnings.push({
        level: 'warn',
        title: 'Hidung Membuang (Power-On Understeer)',
        msg: `Tayar hadapan tepu (${Math.round(dynamics4W.frontUtilMax * 100)}%) kerana tork AWD depan tinggi. Tambah front splitter (Tab 1) atau kurangkan ATTESA depan (Tab 2).`
      });
    }
  } else if (p.activeScenario === 'corner' || p.activeScenario === 'drs_corner') {
    if (dynamics4W.criticalWheel.saturated) {
      status = 'danger';
      warnings.push({
        level: 'danger',
        title: `Tayar ${dynamics4W.criticalWheel.id} Melepasi Had Cengkaman (${Math.round(dynamics4W.criticalWheel.util * 100)}% ${dynamics4W.criticalWheel.shortTag})`,
        msg: `Permintaan selekoh ${dynamics4W.ayG.toFixed(2)}G melebihi keupayaan tayar pada ${p.speedKmh} km/j${p.trackSurface === 'wet' ? ' (Litar Basah μ×0.65)' : ''}. Tambah downforce (Tab 1) atau kurangkan G selekoh.`
      });
    }
  }

  if (aeroYaw.active && aeroYaw.rearDfLossPct >= 14.0) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: `Runtuhan Aero Belakang Akibat Aliran Lintang (ψ_r = ${aeroYaw.psiRearDeg.toFixed(1)}°)`,
      msg: `Segi tiga halaju menyebabkan downforce belakang merudum −${aeroYaw.rearDfLossPct.toFixed(0)}% (unsealing diffuser & stall endplate), menganjakkan CoP ke hadapan (${aeroYaw.copShiftFromYawPct.toFixed(1)}% WB) dan memburukkan spin-out!`
    });
  }

  if (p.drsActive) {
    warnings.push({
      level: p.activeScenario === 'drs_corner' ? 'danger' : 'info',
      title: p.activeScenario === 'drs_corner' ? 'DRS Terbuka di Selekoh — Bahaya Anjakan CoP!' : 'DRS Aktif (-12° Flap Sayap)',
      msg: p.activeScenario === 'drs_corner'
        ? `Flap sayap belakang rata menyebabkan Aero Balance melonjak ke hadapan (${cur.aeroBalanceLabel}). Tutup DRS di Tab 1 sebelum membelok!`
        : 'Seretan dipotong untuk laluan lurus. Tutup DRS sebelum masuk selekoh.'
    });
  }
  if (p.airbrakeActive) {
    warnings.push({
      level: 'info',
      title: 'Active Airbrake Aktif',
      msg: `Sayap belakang dicondongkan ke ${cur.components.wing.effAoA.toFixed(1)}° untuk menambah seretan brek dan menahan ekor.`
    });
  }
  if (p.trackSurface === 'wet') {
    warnings.push({
      level: 'info',
      title: 'Mod Litar Basah Aktif (Geseran Tayar μ × 0.65)',
      msg: 'Cengkaman mekanikal tayar merosot 35% di atas asfalt basah — sumbangan downforce, suspensi lembut, dan ATTESA menghampiri 50:50 menjadi kritikal.'
    });
  }

  // C. Bina Naratif Sebab-Akibat (2-3 ayat Bahasa Melayu jelas & membina gerak hati pelajar)
  const frontAeroN = cur.components.splitter.df + cur.components.canards.df;
  let narrativeText = '';
  if (p.activeScenario === 'straight') {
    const squatN = Math.abs(cur.longTransferN || 0);
    const pitchPhrase = p.throttlePct <= 10
      ? `Melepaskan pendikit (0% Gas) menghapuskan daya throttle squat sehingga muncung menjunam ke h_f = ${cur.hf_dyn_mm.toFixed(1)} mm (Rake ${cur.rakeDeg.toFixed(2)}°)`
      : `Pecutan ${dynamics4W.axG.toFixed(2)}G (throttle squat ${squatN.toFixed(0)} N) + tork seretan (${cur.dragPitchTransferN.toFixed(0)} N) menahan muncung pada h_f = ${cur.hf_dyn_mm.toFixed(1)} mm (h_r = ${cur.hr_dyn_mm.toFixed(1)} mm, Rake ${cur.rakeDeg.toFixed(2)}°)`;
    narrativeText = `Pada laluan lurus ${p.speedKmh} km/j, kit aero menjana ${(cur.totalDownforce / G).toFixed(0)} kgf daya tekan (${Math.round(cur.underbodySharePct)}% lantai bawah) pada seretan ${cur.totalDrag.toFixed(0)} N (V_max ${vMaxKmh.toFixed(0)} km/j). ${pitchPhrase}.`;
  } else if (p.activeScenario === 'heavy_brake') {
    const chokeMsg = cur.components.splitter.choked
      ? `AMARAN: h_f menjunam ke ${cur.hf_dyn_mm.toFixed(1)} mm (<38 mm) — Front Splitter tercekik (choked)! Keraskan Spring Hadapan di Tab 3.`
      : `Spring hadapan ${p.springFrontCorner} N/mm berjaya mengekalkan h_f pada ${cur.hf_dyn_mm.toFixed(1)} mm (selamat di atas ambang choking 38 mm).`;
    narrativeText = `Brek hujung lurus ${p.brakingG.toFixed(1)}G pada ${p.speedKmh} km/j menggabungkan ${(cur.totalDownforce / G).toFixed(0)} kgf downforce + pemindahan berat brek (mampatan depan ${cur.squatFront_mm.toFixed(1)} mm). ${chokeMsg}`;
  } else if (p.activeScenario === 'braking') {
    const lowSpdHint = (p.speedKmh < 100 && p.brakingG > 1.3 && !p.absEnabled)
      ? ` (Kereta terbabas bukan kerana ${p.speedKmh} km/j laju, tetapi brek ekstrem ${p.brakingG.toFixed(1)}G tanpa downforce/ABS!)`
      : '';
    const spinNote = p.absEnabled && dynamics4W.absIntervened
      ? ` Motorsport ABS 4-saluran memodulasi tekanan brek pada roda ringan supaya kereta kekal stabil (β = +${dynamics4W.bodySlipAngleDeg.toFixed(1)}°).`
      : dynamics4W.isSpinOut
      ? ` Tayar belakang terkunci & aliran lintang ψ_r=${aeroYaw.psiRearDeg.toFixed(0)}° memotong ${aeroYaw.rearDfLossPct.toFixed(0)}% downforce belakang — CoG meluncur tangen keluar sambil casis berpusing (β = +${dynamics4W.bodySlipAngleDeg.toFixed(0)}°)!${lowSpdHint}`
      : ` Tetapan Brake Bias anda (${p.brakeBiasFront.toFixed(1)}% F) berada dalam status "${dynamics4W.brakeVerdict}" (β = ${dynamics4W.bodySlipAngleDeg >= 0 ? '+' : ''}${dynamics4W.bodySlipAngleDeg.toFixed(1)}°).`;
    narrativeText = `Semasa brek ${p.brakingG.toFixed(1)}G + sisi ${p.maneuverAyG.toFixed(2)}G pada ${p.speedKmh} km/j, mampatan depan ${cur.squatFront_mm.toFixed(1)} mm (h_f = ${cur.hf_dyn_mm.toFixed(0)} mm) mengalihkan beban brek optimum ke ${dynamics4W.optBrakeBiasPct.toFixed(0)}% F.${spinNote}`;
  } else if (p.activeScenario === 'corner_exit') {
    const paradoxNote = p.speedKmh < 110
      ? `Paradoks Kelajuan Rendah (${p.speedKmh} km/j): daya tujahan gear rendah F=P/v sangat ganas sementara downforce tinggal ${cur.totalDownforce.toFixed(0)} N.`
      : `Keluar selekoh ${p.speedKmh} km/j (${p.throttlePct}% gas): downforce hadapan (${frontAeroN.toFixed(0)} N) membesarkan cengkaman FR (${(dynamics4W.wheels.FR.Fz / 1000).toFixed(1)} kN).`;
    narrativeText = `${paradoxNote} Agihan ATTESA ${p.awdFrontPct}:${100 - p.awdFrontPct} bersama throttle squat (${Math.abs(cur.longTransferN || 0).toFixed(0)} N) meletakkan tayar ${dynamics4W.criticalWheel.id} pada ${Math.round(dynamics4W.criticalWheel.util * 100)}% ${dynamics4W.criticalWheel.shortTag} (${dynamics4W.handlingState}).`;
  } else if (p.activeScenario === 'drs_corner') {
    narrativeText = p.drsActive
      ? `DRS Terbuka di selekoh ${p.speedKmh} km/j (${dynamics4W.ayG.toFixed(2)}G): kehilangan downforce sayap belakang melonjakkan Aero Balance ke ${cur.aeroBalanceLabel} dan menjunamkan K_us kepada ${kusCurrent >= 0 ? '+' : ''}${kusCurrent.toFixed(2)} °/g (${dynamics4W.handlingState}, β = +${dynamics4W.bodySlipAngleDeg.toFixed(1)}°). Tutup DRS di Tab 1 untuk melihat pemulihan serta-merta!`
      : `DRS Ditutup di selekoh ${p.speedKmh} km/j: sayap belakang kembali menjana daya tekan penuh, memulihkan Aero Balance ke ${cur.aeroBalanceLabel} dan K_us ke ${kusCurrent >= 0 ? '+' : ''}${kusCurrent.toFixed(2)} °/g (${dynamics4W.handlingState}).`;
  } else {
    const slipNote = dynamics4W.isSpinOut
      ? ` Tayar belakang hilang cengkaman & aliran lintang ψ_r=${aeroYaw.psiRearDeg.toFixed(0)}° memotong ${aeroYaw.rearDfLossPct.toFixed(0)}% downforce belakang — CoG terbabas tangen keluar sambil casis berpusing (β = +${dynamics4W.bodySlipAngleDeg.toFixed(0)}°).`
      : dynamics4W.regime === 'understeer_plow'
      ? ` Tayar hadapan tepu (${Math.round(dynamics4W.frontUtilMax * 100)}%) — roda hadapan Ghost Car memulas tajam (δ=${dynamics4W.steerAngleDeg.toFixed(0)}°) tetapi badan melebar keluar dari garisan kelabu.`
      : ` Casis mengoleng ${dynamics4W.rollAngleDeg.toFixed(2)}° (β = ${dynamics4W.bodySlipAngleDeg >= 0 ? '+' : ''}${dynamics4W.bodySlipAngleDeg.toFixed(1)}°) dengan tayar ${dynamics4W.criticalWheel.id} pada ${Math.round(dynamics4W.criticalWheel.util * 100)}% had.`;
    narrativeText = `Di selekoh ${p.speedKmh} km/j (${dynamics4W.ayG.toFixed(2)}G, R = ${Math.round(dynamics4W.turnRadius_m)} m${p.trackSurface === 'wet' ? ', Basah' : ''}), gabungan Aero Balance (${cur.aeroBalanceLabel}) dan LLTD ARB (${cur.lltdFrontPct.toFixed(1)}% F) menghasilkan K_us = ${kusCurrent >= 0 ? '+' : ''}${kusCurrent.toFixed(2)} °/g (${dynamics4W.handlingState}).${slipNote}`;
  }

  return {
    params: p,
    isWindTunnel,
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
    virtualLaps,
    cpProfile,
    kusCurve,
    kusCurrent,
    kusAyRef,
    vCrossKmh,
    dynamics4W,
    aeroYaw,
    narrativeText,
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
    const res = solveCarAero(
      { ...base, wingEnabled: true, wingAoA: a, drsActive: false, airbrakeActive: false },
      { skipVirtualLaps: true }
    );
    pts.push({
      aoa: a,
      vMaxKmh: res.vMaxKmh,
      corneringG: res.corneringG200,
      ld: res.ldRatio,
      stalled: res.components.wing.stalled
    });
  }
  return pts;
}

const _benchmarkCache = {};
export function getTradeoffBenchmarks(trackSurface = 'bumpy') {
  if (_benchmarkCache[trackSurface]) return _benchmarkCache[trackSurface];
  const ids = [
    { id: 'low_drag', tag: 'LD' },
    { id: 'gt3_sepang', tag: 'GT3' },
    { id: 'time_attack', tag: 'TA' }
  ];
  const list = ids.map(({ id, tag }) => {
    const r = solveCarAero({ ...PRESETS[id].params, trackSurface }, { skipVirtualLaps: true });
    return { id, tag, vMaxKmh: r.vMaxKmh, corneringG: r.corneringG200 };
  });
  _benchmarkCache[trackSurface] = list;
  return list;
}

export function computeSpeedSweep(rawParams) {
  const base = enforceConstraints(rawParams);
  const rows = [];
  for (let spd = 60; spd <= 300; spd += 20) {
    const r = solveCarAero({ ...base, activeScenario: 'corner', speedKmh: spd, brakingG: 0 }, { skipVirtualLaps: true });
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
