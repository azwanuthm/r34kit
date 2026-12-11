// Spesifikasi Calibrated Nissan Skyline GT-R (BNR34) GT3, 4 Pratetap Industri & 6 Senario Paradoks (v20)

export const CAR_SPECS = {
  name: 'Nissan Skyline GT-R (BNR34) — Gaya GT3',
  codePrefix: 'R34-GT3',
  length_mm: 4600,
  width_mm: 1840,
  height_mm: 1360,
  wheelbase_mm: 2665,          // Jarak roda rasmi BNR34 (2.665 m)
  trackFront_m: 1.650,         // Trek hadapan widebody GT3
  trackRear_m: 1.660,          // Trek belakang widebody GT3
  frontOverhang_mm: 970,
  rearOverhang_mm: 965,
  frontalArea_m2: 2.05,        // Luas hadapan GT3 BNR34
  mass_kg: 1285,               // Jisim minimum kelas FIA GT3
  sprungMass_kg: 1135,         // Jisim tersuspensi (sprung mass)
  unsprungFront_kg: 76,        // 38 kg x 2 sudut hadapan
  unsprungRear_kg: 74,         // 37 kg x 2 sudut belakang
  cogFrontRatio: 0.53,         // 53% agihan berat gandar hadapan (= kedudukan CoG 47.0% WB dari hadapan)
  cogHeight_m: 0.435,          // Ketinggian CoG keseluruhan
  sprungCgHeight_m: 0.4482,    // Ketinggian CoG jisim tersuspensi
  rollCenterFront_m: 0.075,    // Roll center hadapan GT3 (75 mm)
  rollCenterRear_m: 0.055,     // Roll center belakang GT3 (55 mm)
  wheelRadius_m: 0.335,        // Jejari tayar slick 18-inci GT3
  tireVertStiff_Nm: 310000,    // Kekakuan menegak tayar slick (310 N/mm per sudut)
  enginePower_W: 410000,       // 550 hp (~410 kW) RB26DETT talaan lumba
  peakTorque_Nm: 600,
  drivetrainEff: 0.88,
  rollingResistance: 0.015,
  // Pemalar Pacejka MF 5.2 Ringkas (Tayar Slick GT3 18")
  Fz0: 3500.0,
  pDx1: 1.62,
  pDx2: -0.16,
  pDy1: 1.56,
  pDy2: -0.15,
  Cx: 1.60,
  Cy: 1.42,
  pKy1: 24.0,
  pKy2: 2.15,
  // Nilai lalai talaan
  defaultSpringFrontCorner: 165,
  defaultSpringRearCorner: 155,
  defaultArbFront: 140,
  defaultArbRear: 18,
  defaultBrakeBiasFront: 59.0,
  defaultAwdFrontPct: 30,
  defaultAbsEnabled: false,
  defaultLapAutoDrs: false,
  defaultLapAutoAirbrake: false,
  defaultDrivingStyle: 'standard',
  // Pecahan seretan badan asas (Jumlah baseCd = 0.270)
  baseCdForm: 0.175,
  baseCdFriction: 0.055,
  baseCdCooling: 0.040,
  baseCd: 0.270,
  baseCdf: -0.05
};

export const WING_PROFILES = {
  naca4412: {
    id: 'naca4412',
    name: 'NACA 4412 Terbalik (GT3 Piawai)',
    cl0: 0.42,
    clSlope2D: 6.15,
    alphaStallDeg: 16.5,
    cd0: 0.014,
    camber: 0.04,
    thickness: 0.12,
    desc: 'Seimbang antara downforce tinggi dan seretan rendah; sesuai untuk kebanyakan litar GT3.'
  },
  e423: {
    id: 'e423',
    name: 'Eppler E423 Terbalik (High-Camber)',
    cl0: 0.78,
    clSlope2D: 6.25,
    alphaStallDeg: 14.5,
    cd0: 0.022,
    camber: 0.085,
    thickness: 0.125,
    desc: 'Profil kamber tinggi untuk Time Attack & litar teknikal. Downforce maksimum tetapi lebih cepat stall.'
  },
  naca0012: {
    id: 'naca0012',
    name: 'NACA 0012 (Simetri — Low-Drag)',
    cl0: 0.0,
    clSlope2D: 6.05,
    alphaStallDeg: 15.5,
    cd0: 0.009,
    camber: 0.0,
    thickness: 0.12,
    desc: 'Profil simetri tanpa kamber; rintangan angin minimum pada sudut rendah untuk litar laju.'
  }
};

export const PRESETS = {
  gt3_sepang: {
    id: 'gt3_sepang',
    label: 'GT3 Seimbang (Sepang)',
    badge: 'GT3 FIA',
    desc: 'Konfigurasi seimbang BNR34 GT3 (1,285 kg, 3.0 Hz, LLTD 56.7% F) — selamat di selekoh perlahan dan stabil di selekoh laju.',
    params: {
      splitterLength: 115,
      frontRideHeight: 64,
      canards: 1,
      diffuserAngle: 11.5,
      diffuserLength: 580,
      diffuserStrakes: 4,
      rearRideHeight: 80,
      wingEnabled: true,
      wingProfile: 'naca4412',
      wingSpan: 1760,
      wingChord: 300,
      wingAoA: 9.0,
      wingHeight: 240,
      endplateSize: 'M',
      drsActive: false,
      airbrakeActive: false,
      activeScenario: 'corner',
      speedKmh: 200,
      maneuverAyG: 1.25,
      yawDeg: 0.0,
      brakingG: 0.0,
      throttlePct: 40,
      springFrontCorner: 165,
      springRearCorner: 155,
      arbFront: 140,
      arbRear: 18,
      brakeBiasFront: 59.0,
      awdFrontPct: 30,
      absEnabled: false,
      lapAutoDrs: false,
      lapAutoAirbrake: false,
      drivingStyle: 'standard',
      trackSurface: 'bumpy'
    }
  },
  low_drag: {
    id: 'low_drag',
    label: 'Low-Drag (Monza / Le Mans)',
    badge: 'Top Speed',
    desc: 'Mengutamakan kelajuan maksimum di laluan lurus panjang dengan sayap sudut rendah, splitter sederhana, dan imbangan brek 60% hadapan.',
    params: {
      splitterLength: 82,
      frontRideHeight: 68,
      canards: 0,
      diffuserAngle: 9.5,
      diffuserLength: 560,
      diffuserStrakes: 4,
      rearRideHeight: 80,
      wingEnabled: true,
      wingProfile: 'naca0012',
      wingSpan: 1620,
      wingChord: 245,
      wingAoA: 5.5,
      wingHeight: 200,
      endplateSize: 'S',
      drsActive: false,
      airbrakeActive: false,
      activeScenario: 'straight',
      speedKmh: 260,
      maneuverAyG: 0.0,
      yawDeg: 0.0,
      brakingG: 0.0,
      throttlePct: 90,
      springFrontCorner: 150,
      springRearCorner: 142,
      arbFront: 130,
      arbRear: 20,
      brakeBiasFront: 60.0,
      awdFrontPct: 25,
      absEnabled: false,
      lapAutoDrs: false,
      lapAutoAirbrake: false,
      drivingStyle: 'standard',
      trackSurface: 'smooth'
    }
  },
  time_attack: {
    id: 'time_attack',
    label: 'Time Attack (Max Downforce)',
    badge: 'Max Grip',
    desc: 'Konfigurasi agresif: splitter 160 mm, canards berganda, diffuser 12.5°, sayap E423, spring keras 205 N/mm & ATTESA 38% hadapan.',
    params: {
      splitterLength: 160,
      frontRideHeight: 62,
      canards: 2,
      diffuserAngle: 12.5,
      diffuserLength: 660,
      diffuserStrakes: 6,
      rearRideHeight: 82,
      wingEnabled: true,
      wingProfile: 'e423',
      wingSpan: 1880,
      wingChord: 350,
      wingAoA: 10.5,
      wingHeight: 270,
      endplateSize: 'L',
      drsActive: false,
      airbrakeActive: false,
      activeScenario: 'corner',
      speedKmh: 200,
      maneuverAyG: 1.45,
      yawDeg: 0.0,
      brakingG: 0.0,
      throttlePct: 45,
      springFrontCorner: 205,
      springRearCorner: 192,
      arbFront: 155,
      arbRear: 25,
      brakeBiasFront: 58.5,
      awdFrontPct: 38,
      absEnabled: false,
      lapAutoDrs: false,
      lapAutoAirbrake: false,
      drivingStyle: 'standard',
      trackSurface: 'smooth'
    }
  },
  street_baseline: {
    id: 'street_baseline',
    label: 'Jalanan (Baseline Tanpa Kit)',
    badge: 'Rujukan',
    desc: 'BNR34 standard tanpa racing kit (spring lembut 62 N/mm ~2.1 Hz). Menjana daya angkat bersih — rujukan "Sebelum vs Selepas".',
    params: {
      splitterLength: 0,
      frontRideHeight: 105,
      canards: 0,
      diffuserAngle: 2.0,
      diffuserLength: 320,
      diffuserStrakes: 0,
      rearRideHeight: 110,
      wingEnabled: false,
      wingProfile: 'naca0012',
      wingSpan: 1500,
      wingChord: 220,
      wingAoA: 0.0,
      wingHeight: 140,
      endplateSize: 'S',
      drsActive: false,
      airbrakeActive: false,
      activeScenario: 'corner',
      speedKmh: 200,
      maneuverAyG: 1.05,
      yawDeg: 0.0,
      brakingG: 0.0,
      throttlePct: 30,
      springFrontCorner: 62,
      springRearCorner: 58,
      arbFront: 55,
      arbRear: 14,
      brakeBiasFront: 62.0,
      awdFrontPct: 20,
      absEnabled: false,
      lapAutoDrs: false,
      lapAutoAirbrake: false,
      drivingStyle: 'standard',
      trackSurface: 'bumpy'
    }
  }
};

export const TRACK_SCENARIOS = {
  corner: {
    id: 'corner',
    label: 'Selekoh Laju',
    sub: '200 km/j · 1.25G',
    desc: 'Menguji keseimbangan Aero + ARB (LLTD) + Tayar MF 5.2 semasa membelok laju. Perhatikan laluan CoG, Ghost Car, olengan casis, dan bulatan cengkaman.',
    challenge: 'Naikkan Daya Selekoh ke 1.95G dan lihat tayar mana tepu dahulu, kemudian tukar ke permukaan Basah di Tab 3 (Litar) untuk melihat impak geseran.',
    speedKmh: 200,
    maneuverAyG: 1.25,
    brakingG: 0.0,
    throttlePct: 40,
    drsActive: false,
    airbrakeActive: false
  },
  braking: {
    id: 'braking',
    label: 'Brek & Masuk',
    sub: '165 km/j · 1.4G · 0.65G Sisi',
    desc: 'Simulasi trail-braking keras — hidung menjunam, berat berpindah ke depan, dan imbangan brek menentukan kestabilan ekor.',
    challenge: 'Turunkan Brake Bias di Tab 2 (Casis) ke 52% F untuk melihat tayar belakang terkunci & Spin-Out, kemudian hidupkan Motorsport ABS (ON) untuk membandingkannya.',
    speedKmh: 165,
    maneuverAyG: 0.65,
    brakingG: 1.4,
    throttlePct: 0,
    drsActive: false,
    airbrakeActive: true
  },
  corner_exit: {
    id: 'corner_exit',
    label: 'Keluar Hairpin',
    sub: '75 km/j · 0.90G · 100% Gas',
    desc: 'Paradoks Kelajuan Rendah: tork gear rendah (F = P/v) berada pada kemuncak ketika downforce (∝ V²) hampir sifar, memecahkan cengkaman belakang!',
    challenge: 'Cari bukaan Gas (%) maksimum sebelum tayar belakang pecah cengkaman pada 75 km/j, atau naikkan ATTESA di Tab 2 (Casis) ke 44:56 untuk menambah traksi.',
    speedKmh: 75,
    maneuverAyG: 0.90,
    brakingG: 0.0,
    throttlePct: 100,
    drsActive: false,
    airbrakeActive: false
  },
  straight: {
    id: 'straight',
    label: 'Lurus Puncak',
    sub: '260 km/j · 0G Sisi',
    desc: 'Laluan lurus kelajuan tinggi — menguji seretan (drag), tork angguk seretan, throttle squat, dan kesan lift-off pitch pada ketinggian splitter.',
    challenge: 'Seret Pendikit daripada 100% turun ke 0% (lepas gas) dan perhatikan kesan "lift-off nose dive" pada h_f/h_r, sudut Rake, dan beban tayar hadapan.',
    speedKmh: 260,
    maneuverAyG: 0.0,
    brakingG: 0.0,
    throttlePct: 95,
    drsActive: false,
    airbrakeActive: false
  },
  drs_corner: {
    id: 'drs_corner',
    label: 'DRS di Selekoh',
    sub: '260 km/j · DRS · 0.85G',
    desc: 'Anjakan CoP Mendadak: membuka flap DRS (-12°) semasa membelok meruntuhkan downforce belakang lalu melonjakkan CoP ke hadapan CoG!',
    challenge: 'Perhatikan Ghost Car & gradien K_us jatuh ke zon oversteer apabila DRS terbuka. Tutup DRS di Tab 1 dan lihat kereta serta-merta stabil semula!',
    speedKmh: 260,
    maneuverAyG: 0.85,
    brakingG: 0.0,
    throttlePct: 60,
    drsActive: true,
    airbrakeActive: false
  },
  heavy_brake: {
    id: 'heavy_brake',
    label: 'Brek Hujung Lurus',
    sub: '285 km/j · 1.8G · 0G Sisi',
    desc: 'Ujian Choking Splitter: gabungan beban downforce 285 km/j dan pemindahan berat brek 1.8G memampatkan spring hadapan ke ambang kritikal 38 mm.',
    challenge: 'Semak sama ada Front Splitter tercekik (h_f < 38 mm) dan bertukar merah. Keraskan Spring Hadapan di Tab 2 (Casis) atau naikkan h_f statik di Tab 1.',
    speedKmh: 285,
    maneuverAyG: 0.0,
    brakingG: 1.8,
    throttlePct: 0,
    drsActive: false,
    airbrakeActive: true
  }
};

export const DRIVING_STYLES = {
  standard: {
    id: 'standard',
    label: 'Piawai GT3',
    sub: 'Rujukan Neutral',
    shortTag: 'Piawai GT3',
    desc: 'Garis asas robot yang konsisten (100% had tayar & brek neutral) — rujukan paling bersih untuk menilai perubahan perkakasan kereta.'
  },
  smooth: {
    id: 'smooth',
    label: 'Mengalir (U-Line)',
    sub: 'Halus · Suzuka/Basah',
    shortTag: 'Mengalir (U-Line)',
    desc: 'Membrek sedikit awal & lembut tetapi melukis laluan luas pada selekoh laju. Menyerlah di Suzuka, litar Basah, dan lebih selamat tanpa ABS.'
  },
  aggressive: {
    id: 'aggressive',
    label: 'Brek Lewat (V-Line)',
    sub: 'Agresif · Sepang/Fuji',
    shortTag: 'Brek Lewat (V-Line)',
    desc: 'Brek selewat mungkin dan memotong hairpin tajam untuk pecutan awal. Menang di Sepang & Fuji dengan ABS/bias tepat, tetapi dihukum jika tayar terkunci.'
  },
  endurance: {
    id: 'endurance',
    label: 'Endurance (Coast)',
    sub: 'Lift & Coast · Jimat',
    shortTag: 'Endurance (Coast)',
    desc: 'Melepaskan gas awal sebelum zon brek (fasa kuning Luncur) dan menjaga tayar — menjimatkan 17%–25% beban haba brek serta 12%–17% tenaga enjin.'
  }
};
