// Enjin Fizik Kuasi-3D Berganding v7
// Penambahbaikan v7: Lengkung Susutan Beransur (Smooth Roll-Off), Tork Angguk Seretan (Drag Pitch),
// Kesan Olengan Casis (Body Roll Seal Loss), Semakan Choking Zon Brek, & Pengendalian Tepat Net Lift / Mixed-Sign Axle.
import { CAR_SPECS, WING_PROFILES } from './presets.js';

const RHO = 1.225; // kg/m^3 (aras laut, 15°C)
const G = 9.81;    // m/s^2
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

  p.springFrontCorner = clamp(p.springFrontCorner ?? CAR_SPECS.defaultSpringFrontCorner, 45, 160);
  p.springRearCorner = clamp(p.springRearCorner ?? CAR_SPECS.defaultSpringRearCorner, 45, 160);
  p.trackSurface = p.trackSurface === 'smooth' ? 'smooth' : 'bumpy';

  return p;
}

export function computeRideFrequencies(p) {
  const kFrontAxle_Nm = p.springFrontCorner * 2000;
  const kRearAxle_Nm = p.springRearCorner * 2000;
  const mFront = CAR_SPECS.mass_kg * CAR_SPECS.cogFrontRatio;
  const mRear = CAR_SPECS.mass_kg * (1 - CAR_SPECS.cogFrontRatio);

  const fnFrontHz = (1 / (2 * Math.PI)) * Math.sqrt(kFrontAxle_Nm / mFront);
  const fnRearHz = (1 / (2 * Math.PI)) * Math.sqrt(kRearAxle_Nm / mRear);

  return { kFrontAxle_Nm, kRearAxle_Nm, fnFrontHz, fnRearHz };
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

  // ------------------------------------------------------------------
  // 1. BADAN ASAS GT-R R34 (PECAHAN FORM + SKIN FRICTION + COOLING DRAG)
  // ------------------------------------------------------------------
  const bodyCdf = CAR_SPECS.baseCdf * (1 - 0.15 * Math.max(0, rakeDeg));
  const F_df_body = q * A_ref * bodyCdf;

  const F_drag_body_form = q * A_ref * CAR_SPECS.baseCdForm * yawDragFactor;
  const F_drag_body_friction = q * A_ref * CAR_SPECS.baseCdFriction;
  const F_drag_body_cooling = q * A_ref * CAR_SPECS.baseCdCooling;
  const F_drag_body = F_drag_body_form + F_drag_body_friction + F_drag_body_cooling;

  // Lengkung Susutan Beransur Choking (Smooth Sigmoid — tiada tebing keras!)
  // Pada 55mm -> 0.996, 45mm -> 0.96, 38mm -> 0.84, 34mm -> 0.675, 26mm -> 0.42
  const chokeEff = 0.35 + 0.65 * sigmoid((hf_mm - 34.0) / 3.8);
  const chokeSeverity = clamp(1.0 - chokeEff, 0.0, 0.65);

  // ------------------------------------------------------------------
  // 2. FRONT SPLITTER, GROUND EFFECT & KESAN WHEEL WAKE HADAPAN
  // ------------------------------------------------------------------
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
    // Choking MENAMBAH seretan pemisahan/geseran bawah, bukannya menurunkan drag!
    const cd_spl = 0.055 + 0.075 * (L_spl / 0.18) + 0.14 * chokeSeverity;

    F_df_splitter = q * A_spl_eff * cl_spl;
    F_drag_splitter = q * A_spl_eff * cd_spl * yawDragFactor;
    splitterCpPeak = -clamp(0.48 * geFactor * (L_spl / 0.12), 0.15, 2.2);
  }

  // ------------------------------------------------------------------
  // 3. CANARDS / DIVE PLANES (HADAPAN)
  // ------------------------------------------------------------------
  let F_df_canards = 0;
  let F_drag_canards = 0;
  if (p.canards > 0) {
    const A_canard = p.canards === 1 ? 0.078 : 0.138;
    const cl_can = (p.canards === 1 ? 1.42 : 1.32) * yawLossFactor;
    const cd_can = p.canards === 1 ? 0.22 : 0.26;
    F_df_canards = q * A_canard * cl_can;
    F_drag_canards = q * A_canard * cd_can * yawDragFactor;
  }

  // ------------------------------------------------------------------
  // 4. REAR WING — DISKRETISASI 16 STESEN (CABIN WAKE + ENDPLATE TIP LOSS)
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
    if (p.drsActive) {
      alphaDeg = Math.max(-2, p.wingAoA - 12.0);
    } else if (p.airbrakeActive) {
      alphaDeg = Math.min(42, p.wingAoA + 26.0);
    }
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

      wingStations.push({
        idx: i + 1,
        yNorm,
        yMm,
        qRatio,
        tipFactor,
        cl: cl_i,
        cd: cd_i,
        dF,
        dD,
        dF_dy,
        zone
      });
    }

    wingCl = clWeightedSum / N;
    wingCd = cdWeightedSum / N;

    if (!wingStalled && !p.drsActive && wingCl > 0.3) {
      const hOpt = 1 - Math.abs(p.wingHeight - 230) / 220;
      wingUpwashBoost = clamp(0.14 * clamp(hOpt, 0.2, 1.0) * (wingCl / 1.2), 0, 0.16);
    }
  }

  // ------------------------------------------------------------------
  // 5. REAR DIFFUSER (1D VENTURI + SUSUTAN STALL BERANSUR + GROUND SEAL + ROLL SEAL)
  // ------------------------------------------------------------------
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

    // Susutan beransur Ground Seal apabila ekor kereta terangkat tinggi
    diffuserGroundSeal = 0.55 + 0.45 * sigmoid(-(hr_mm - 110.0) / 8.5);

    // Susutan beransur pemisahan lapisan sempadan (tiada tebing keras!)
    const thetaStall = 13.0 + p.diffuserStrakes * 0.22 + wingUpwashBoost * 8.0;
    const flowAttachedEff = 0.28 + 0.72 * sigmoid(-(thetaDeg - (thetaStall + 0.5)) / 1.45);
    if (thetaDeg > thetaStall) {
      diffuserStalled = true;
    }

    const floorChoke = 0.65 + 0.35 * chokeEff;
    const rakeUnderbody = 1 + clamp(rakeDeg, -0.5, 2.2) * 0.13;

    const cp_attached_ref = cp_ideal * strakeEff * diffuserGroundSeal * (1 + wingUpwashBoost) * rakeUnderbody * yawLossFactor;
    const cp_eff = cp_attached_ref * flowAttachedEff * floorChoke * rollSealEff;
    const A_diff_eff = L_diff * W_diff * 1.55;

    F_df_diffuser = q * A_diff_eff * cp_eff * 0.62;

    // Pemisahan aliran & choking MENAMBAH seretan diffuser, bukan mengurangkannya!
    const sepLoss = clamp(1.0 - flowAttachedEff, 0.0, 0.72);
    const cd_diff = (0.040 * cp_attached_ref + 0.004 * p.diffuserStrakes + 0.16 * sepLoss + 0.08 * chokeSeverity) * yawDragFactor;
    F_drag_diffuser = q * A_diff_eff * cd_diff;
    diffuserCpPeak = -clamp(cp_eff * 1.35, 0.1, 1.9);
  }

  // ------------------------------------------------------------------
  // 6. TORK ANGGUK SERETAN (DRAG PITCHING MOMENT: F_drag * z_drag)
  // ------------------------------------------------------------------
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

  // Memindahkan beban menegak dari gandar hadapan ke gandar belakang (nose-up torque)
  const dragPitchTransferN = dragPitchMoment_Nm / WB;

  // ------------------------------------------------------------------
  // AGIHAN DAYA HADAPAN VS BELAKANG, CoP & PENGENDALIAN NET LIFT / MIXED-SIGN
  // ------------------------------------------------------------------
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

  // Beban menegak aerodinamik efektif pada setiap gandar (termasuk tork angguk seretan)
  const F_df_front = F_df_front_raw - dragPitchTransferN;
  const F_df_rear = F_df_rear_raw + dragPitchTransferN;

  const totalDownforce = F_df_front + F_df_rear; // dragPitchTransfer saling batal dalam jumlah menegak
  const totalDrag = F_drag_body + F_drag_splitter + F_drag_canards + F_drag_diffuser + F_drag_wing;

  const totalCd = totalDrag / (q * A_ref + 1e-9);
  const totalCdf = totalDownforce / (q * A_ref + 1e-9);
  const ldRatio = totalDownforce / (totalDrag + 1e-9);

  // Pengelasan Imbangan Aero secara jujur (tiada paksaan 50% untuk Net Lift atau clamp senyap untuk Mixed-Sign!)
  let balanceMode = 'downforce'; // 'downforce' | 'net_lift' | 'front_lift_rear_df' | 'front_df_rear_lift'
  let aeroBalanceValid = true;
  let aeroBalanceFrontPct = 50.0; // Nilai numerik dalaman (untuk bar/CoP pin)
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
    aeroBalanceFrontPct = (F_df_front / totalDownforce) * 100; // Nilai negatif sebenar!
    aeroBalanceLabel = 'Lift Depan / Tekan Blkg';
    copFromFrontPct = 95.0; // Jauh di belakang
  } else if (F_df_front > 0 && F_df_rear < 0) {
    balanceMode = 'front_df_rear_lift';
    aeroBalanceValid = false;
    aeroBalanceFrontPct = (F_df_front / totalDownforce) * 100; // >100%
    aeroBalanceLabel = 'Tekan Depan / Lift Blkg';
    copFromFrontPct = 5.0; // Jauh di hadapan
  } else {
    balanceMode = 'downforce';
    aeroBalanceValid = true;
    aeroBalanceFrontPct = clamp((F_df_front / totalDownforce) * 100, 0, 100);
    aeroBalanceLabel = `${aeroBalanceFrontPct.toFixed(1)}% F`;
    copFromFrontPct = 100 - aeroBalanceFrontPct;
  }

  const cogFromFrontPct = (1 - CAR_SPECS.cogFrontRatio) * 100; // 47.0% WB dari gandar hadapan (= 53% berat hadapan)

  // Pecahan Downforce "Murah" (Lantai: Splitter + Diffuser) vs "Mahal" (Atas: Wing + Canards)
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
      body: {
        df: F_df_body,
        drag: F_drag_body,
        dragForm: F_drag_body_form,
        dragFriction: F_drag_body_friction,
        dragCooling: F_drag_body_cooling,
        x: x_body
      },
      splitter: { df: F_df_splitter, drag: F_drag_splitter, x: x_spl, choked: splitterChoked, cpPeak: splitterCpPeak, wheelWakeEff: frontWheelWakeEff },
      canards: { df: F_df_canards, drag: F_drag_canards, x: x_can },
      diffuser: { df: F_df_diffuser, drag: F_drag_diffuser, x: x_diff, stalled: diffuserStalled, cpPeak: diffuserCpPeak, areaRatio: diffAreaRatio, groundSeal: diffuserGroundSeal },
      wing: { df: F_df_wing, drag: F_drag_wing, x: x_wing, stalled: wingStalled, cl: wingCl, cd: wingCd, effAoA: wingEffAoA, re: wingRe, arEff: wingAReff, upwashBoost: wingUpwashBoost }
    }
  };
}

function solveSteadyAeroState(p, speedKmh, brakingG = 0, rollSealEff = 1.0) {
  const V = speedKmh / 3.6;
  const { kFrontAxle_Nm, kRearAxle_Nm, fnFrontHz, fnRearHz } = computeRideFrequencies(p);
  const brakeTransferN = (CAR_SPECS.mass_kg * (brakingG * G) * CAR_SPECS.cogHeight_m) / (CAR_SPECS.wheelbase_mm / 1000);

  let hf_dyn = p.frontRideHeight;
  let hr_dyn = p.rearRideHeight;
  let aero = null;
  let hfMinReached = hf_dyn;

  for (let i = 0; i < 7; i++) {
    aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn, rollSealEff);
    const squatFront_mm = ((aero.F_df_front + brakeTransferN) / kFrontAxle_Nm) * 1000;
    const squatRear_mm = ((aero.F_df_rear - brakeTransferN) / kRearAxle_Nm) * 1000;

    const next_hf = clamp(p.frontRideHeight - squatFront_mm, 22, p.frontRideHeight + 28);
    const next_hr = clamp(p.rearRideHeight - squatRear_mm, 25, p.rearRideHeight + 38);

    hfMinReached = Math.min(hfMinReached, next_hf);
    hf_dyn = 0.5 * hf_dyn + 0.5 * next_hf;
    hr_dyn = 0.5 * hr_dyn + 0.5 * next_hr;
  }
  aero = evaluateAeroAtState(p, V, hf_dyn, hr_dyn, rollSealEff);

  return {
    ...aero,
    speedMs: V,
    hf_dyn_mm: hf_dyn,
    hr_dyn_mm: hr_dyn,
    hfMinReached,
    squatFront_mm: p.frontRideHeight - hf_dyn,
    squatRear_mm: p.rearRideHeight - hr_dyn,
    kFrontAxle_Nm,
    kRearAxle_Nm,
    fnFrontHz,
    fnRearHz
  };
}

export function solveCarAero(rawParams) {
  const p = enforceConstraints(rawParams);
  const weightN = CAR_SPECS.mass_kg * G;

  // 1. Keadaan Operasi Semasa
  const cur = solveSteadyAeroState(p, p.speedKmh, p.brakingG, 1.0);
  const porpoisingRisk = p.splitterLength > 30 && (cur.hf_dyn_mm < 36 || (cur.hfMinReached < 38 && p.speedKmh >= 220));

  // 2. Semakan Proaktif Choking Zon Brek (1.4G pada 200 km/j)
  const stBrakeCheck = solveSteadyAeroState(p, 200, 1.4, 1.0);
  const hf_brake_check_mm = stBrakeCheck.hf_dyn_mm;
  const brakingZoneChokeRisk = p.splitterLength > 30 && hf_brake_check_mm < 38.0;

  // 3. Keadaan Rujukan Selekoh Perlahan (80 km/j) — Cengkaman Mekanikal Dominan
  const st80 = solveSteadyAeroState(p, 80, 0, 1.0);
  const fnAvgHz = 0.5 * (cur.fnFrontHz + cur.fnRearHz);
  const bumpCoeff = p.trackSurface === 'bumpy' ? 0.095 : 0.028;
  const mechComplianceEff = clamp(1.0 - bumpCoeff * Math.pow(Math.max(0, fnAvgHz - 2.0), 1.35), 0.80, 1.0);

  const fzTotal80 = Math.max(2000, weightN + st80.totalDownforce);
  const muEff80 = clamp(CAR_SPECS.tireMu0 - CAR_SPECS.tireLoadSens * (fzTotal80 / 4), 1.05, 1.50);
  const corneringG80 = muEff80 * mechComplianceEff * (fzTotal80 / weightN);

  // 4. Keadaan Selekoh Laju (200 km/j) dengan Gelung OLENGAN CASIS (BODY ROLL SEAL LOSS)
  // Kekakuan olengan = spring + anggaran anti-roll bar GT3 (+45%)
  const kRoll_NmPerRad = 1.45 * 0.5 * (p.springFrontCorner + p.springRearCorner) * 1000 * (CAR_SPECS.trackWidth_m * CAR_SPECS.trackWidth_m);
  const rollArm_m = CAR_SPECS.cogHeight_m - CAR_SPECS.rollCenterHeight_m;

  let aLat200 = 1.5;
  let rollDeg200 = 0.0;
  let rollSealEff200 = 1.0;
  let muEff200 = 1.40;
  let st200 = null;

  for (let rIter = 0; rIter < 4; rIter++) {
    const M_roll = CAR_SPECS.mass_kg * (aLat200 * G) * rollArm_m;
    rollDeg200 = (M_roll / kRoll_NmPerRad) * (180 / Math.PI);
    rollSealEff200 = clamp(1.0 - 0.042 * Math.pow(rollDeg200, 1.25), 0.72, 1.0);

    st200 = solveSteadyAeroState(p, 200, 0, rollSealEff200);
    const fz200 = Math.max(2000, weightN + st200.totalDownforce);
    muEff200 = clamp(CAR_SPECS.tireMu0 - CAR_SPECS.tireLoadSens * (fz200 / 4), 1.05, 1.50);

    let balanceEff200 = 1.0;
    if (st200.totalDownforce > 300) {
      if (!st200.aeroBalanceValid) {
        balanceEff200 = 0.85;
      } else {
        const balanceError200 = Math.abs(st200.aeroBalanceFrontPct - 47.0);
        balanceEff200 = Math.max(0.86, 1 - Math.max(0, balanceError200 - 4.5) * 0.007);
      }
    }
    const highSpeedMechEff = clamp(1.0 - (bumpCoeff * 0.35) * Math.pow(Math.max(0, fnAvgHz - 2.3), 1.3), 0.90, 1.0);
    aLat200 = muEff200 * balanceEff200 * highSpeedMechEff * (fz200 / weightN);
  }
  const corneringG200 = aLat200;

  // 5. Anjakan CoP (ΔCoP / Pitch Sensitivity) berbanding rujukan 80 km/j
  const deltaCopPct = (cur.aeroBalanceValid && st80.aeroBalanceValid)
    ? (cur.copFromFrontPct - st80.copFromFrontPct)
    : 0.0;
  const absDeltaCop = Math.abs(deltaCopPct);
  const pitchStabilityLabel = !cur.aeroBalanceValid
    ? 'Tiada CoP Stabil'
    : absDeltaCop > 3.5
    ? 'Sensitif Pitch'
    : 'Platform Stabil';

  // 6. Kelajuan Maksimum V_max (Bisection dengan mampatan suspensi & drag choking sebenar)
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

  // 7. Jarak Brek 200 -> 80 km/j
  const v1 = 200 / 3.6;
  const v2 = 80 / 3.6;
  const stMidBrake = solveSteadyAeroState(p, 140, 1.2, 1.0);
  const fzMid = Math.max(2000, weightN + stMidBrake.totalDownforce);
  const muEffBrake = clamp(CAR_SPECS.tireMu0 - CAR_SPECS.tireLoadSens * (fzMid / 4), 1.05, 1.50);
  const aBrakeAvg = (muEffBrake * fzMid + stMidBrake.totalDrag) / CAR_SPECS.mass_kg;
  const brakingDist200to80_m = (v1 * v1 - v2 * v2) / (2 * aBrakeAvg);

  // 8. Profil Tekanan Bawah Lantai Cp(x) (26 stesen)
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

  // 9. Diagnostik Pintar (Status Jujur: Net Lift & Mixed-Sign tidak lagi lulus SEIMBANG!)
  const warnings = [];
  let status = 'ok';
  let balanceVerdict = 'Seimbang (Ideal GT3)';

  if (cur.balanceMode === 'net_lift') {
    status = 'warn';
    balanceVerdict = 'Daya Angkat Bersih (Lift)';
    warnings.push({
      level: 'warn',
      title: 'Daya Angkat Bersih (Net Lift — Tiada Downforce)',
      msg: `Kereta mengalami daya angkat bersih (${cur.totalDownforce.toFixed(0)} N, L/D = ${cur.ldRatio.toFixed(2)}). Cengkaman tayar berkurang pada kelajuan tinggi — aktifkan splitter, diffuser, atau sayap belakang.`
    });
  } else if (cur.balanceMode === 'front_lift_rear_df') {
    status = 'danger';
    balanceVerdict = 'Hidung Terangkat (Understeer Ekstrem)';
    warnings.push({
      level: 'danger',
      title: 'Gandar Hadapan Mengalami Lift Sementara Belakang Menekan',
      msg: `Gandar hadapan mengalami lift (${cur.F_df_front.toFixed(0)} N) manakala belakang menekan (${cur.F_df_rear.toFixed(0)} N) — stereng menjadi ringan pada kelajuan tinggi. Tambah front splitter atau canards segera.`
    });
  } else if (cur.balanceMode === 'front_df_rear_lift') {
    status = 'danger';
    balanceVerdict = 'Ekor Terangkat (Oversteer Berbahaya)';
    warnings.push({
      level: 'danger',
      title: 'Gandar Belakang Mengalami Lift (Risiko Spin)',
      msg: `Gandar belakang kehilangan beban (${cur.F_df_rear.toFixed(0)} N) manakala hadapan menekan (${cur.F_df_front.toFixed(0)} N). Pasang atau naikkan sudut sayap belakang dan diffuser.`
    });
  } else if (cur.totalDownforce <= 200) {
    status = 'warn';
    balanceVerdict = 'Downforce Sangat Rendah';
    warnings.push({
      level: 'warn',
      title: 'Downforce Terlalu Rendah untuk Litar GT3',
      msg: `Jumlah downforce (${cur.totalDownforce.toFixed(0)} N) terlalu kecil untuk memberi faedah aerodinamik bermakna pada ${p.speedKmh} km/j.`
    });
  } else if (cur.aeroBalanceFrontPct > 53.5) {
    balanceVerdict = 'Oversteer (Ekor Liar)';
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Oversteer Aerodinamik (CoP Terlalu ke Hadapan)',
      msg: `Agihan aero hadapan ${cur.aeroBalanceFrontPct.toFixed(1)}% melebihi berat hadapan (53%). Tambahkan sudut sayap belakang atau keraskan spring hadapan jika berlaku semasa brek.`
    });
  } else if (cur.aeroBalanceFrontPct > 50.5) {
    balanceVerdict = 'Sedikit Oversteer (Tajam)';
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Imbangan Aero Condong ke Hadapan',
      msg: `Aero balance ${cur.aeroBalanceFrontPct.toFixed(1)}% hadapan menjadikan kereta sangat responsif tetapi sensitif di selekoh laju.`
    });
  } else if (cur.aeroBalanceFrontPct < 39.0) {
    balanceVerdict = 'Understeer Berat (Hidung Membuang)';
    status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Understeer Aerodinamik (CoP Terlalu ke Belakang)',
      msg: `Hanya ${cur.aeroBalanceFrontPct.toFixed(1)}% downforce di hadapan (termasuk kesan tork angguk seretan ${cur.dragPitchTransferN.toFixed(0)} N). Panjangkan front splitter atau tambah canards.`
    });
  } else {
    balanceVerdict = 'Seimbang (Ideal GT3)';
  }

  if (cur.components.diffuser.stalled) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Rear Diffuser Mengalami Stall (Pemisahan Aliran)',
      msg: `Sudut diffuser ${p.diffuserAngle.toFixed(1)}° melepasi had lekatan optimum — pemisahan aliran melemahkan sedutan Venturi dan menambah seretan. Turunkan sudut ke 10°–13.0° atau tambah strakes.`
    });
  }

  if (cur.components.wing.stalled) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Rear Wing Mengalami Stall',
      msg: `Sudut serangan sayap ${cur.components.wing.effAoA.toFixed(1)}° melepasi had kritikal profil ${WING_PROFILES[p.wingProfile].name}. Drag melonjak tajam manakala downforce merosot.`
    });
  }

  if (porpoisingRisk) {
    status = 'danger';
    warnings.push({
      level: 'danger',
      title: 'Risiko Porpoising / Bottoming Out!',
      msg: `Ketinggian dinamik hadapan jatuh ke ${cur.hf_dyn_mm.toFixed(1)} mm (<38 mm) — sedutan splitter merosot secara beransur sambil menambah seretan bawah. Keraskan front spring atau naikkan ride height statik.`
    });
  } else if (cur.components.splitter.choked) {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: 'Front Splitter Tercekik (Ground Effect Choking)',
      msg: `Ketinggian dinamik hadapan jatuh ke ${cur.hf_dyn_mm.toFixed(1)} mm (<38 mm). Keraskan spring hadapan (Tab 3) atau naikkan ride height statik.`
    });
  } else if (brakingZoneChokeRisk && p.brakingG < 0.5) {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: `Risiko Choking di Zon Brek (h_f → ${hf_brake_check_mm.toFixed(1)} mm)`,
      msg: `Ketinggian garis lurus (${cur.hf_dyn_mm.toFixed(1)} mm) kelihatan selamat, tetapi semasa brek keras 1.4G @ 200 km/j hidung menjunam ke ${hf_brake_check_mm.toFixed(1)} mm (<38 mm). Keraskan spring hadapan atau naikkan h_f statik.`
    });
  }

  if (cur.aeroBalanceValid && absDeltaCop > 3.5 && cur.totalDownforce > 200) {
    if (status === 'ok') status = 'warn';
    warnings.push({
      level: 'warn',
      title: `Sensitif Pitch (Anjakan CoP ${Math.abs(deltaCopPct).toFixed(1)}%)`,
      msg: `Perubahan sudut angguk kereta menggerakkan CoP sebanyak ${Math.abs(deltaCopPct).toFixed(1)}% ${deltaCopPct < 0 ? 'ke hadapan' : 'ke belakang'}. Laras kekakuan spring (Tab 3) untuk menstabilkan platform.`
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
      msg: `Sayap belakang dicondongkan ke ${cur.components.wing.effAoA.toFixed(1)}° untuk menjana seretan brek tambahan dan menstabilkan ekor semasa brek keras.`
    });
  }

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
    pts.push({
      aoa: a,
      vMaxKmh: res.vMaxKmh,
      corneringG: res.corneringG200,
      ld: res.ldRatio
    });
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
      hf_dyn_mm: r.hf_dyn_mm,
      hr_dyn_mm: r.hr_dyn_mm
    });
  }
  return rows;
}
