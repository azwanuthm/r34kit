// Spesifikasi asas Nissan Skyline GT-R (R34) GT3 & 4 Pratetap Industri

export const CAR_SPECS = {
  name: 'Nissan Skyline GT-R (R34) — Gaya GT3',
  codePrefix: 'R34-GT3',
  length_mm: 4600,
  width_mm: 1840,
  height_mm: 1360,
  wheelbase_mm: 2780,
  frontOverhang_mm: 920,
  rearOverhang_mm: 900,
  frontalArea_m2: 2.12,
  mass_kg: 1350,
  cogFrontRatio: 0.53,     // 53% berat hadapan, 47% belakang (enjin RB26 hadapan)
  cogHeight_m: 0.44,       // Ketinggian CoG kereta GT3
  enginePower_W: 405000,   // 550 PS (~405 kW)
  drivetrainEff: 0.88,
  rollingResistance: 0.015,
  tireMu0: 1.46,           // Pekali geseran asas tayar slick GT3 (beban sifar)
  tireLoadSens: 0.000014,  // Kepekaan beban tayar (pengurangan mu per Newton Fz)
  defaultSpringFrontCorner: 98, // N/mm per sudut (~196 kN/m gandar, ~2.63 Hz)
  defaultSpringRearCorner: 92,  // N/mm per sudut (~184 kN/m gandar, ~2.71 Hz)
  // Pecahan seretan badan asas (Jumlah baseCd = 0.270)
  baseCdForm: 0.175,       // Seretan bentuk (pressure / wake drag)
  baseCdFriction: 0.055,   // Seretan geseran kulit (skin friction)
  baseCdCooling: 0.040,    // Seretan penyejukan (intercooler & radiator R34)
  baseCd: 0.270,
  baseCdf: -0.05           // Lift ringan badan asas (negatif = lift)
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
    desc: 'Konfigurasi seimbang untuk litar campuran selekoh laju dan laluan lurus panjang. Aero balance ~45% hadapan dengan nisbah L/D tinggi.',
    params: {
      splitterLength: 110,
      frontRideHeight: 68,
      canards: 1,
      diffuserAngle: 11.5,
      diffuserLength: 580,
      diffuserStrakes: 4,
      rearRideHeight: 86,
      wingEnabled: true,
      wingProfile: 'naca4412',
      wingSpan: 1760,
      wingChord: 300,
      wingAoA: 9.0,
      wingHeight: 240,
      endplateSize: 'M',
      drsActive: false,
      airbrakeActive: false,
      speedKmh: 200,
      yawDeg: 0.0,
      brakingG: 0.0,
      springFrontCorner: 98,
      springRearCorner: 92,
      trackSurface: 'bumpy'
    }
  },
  low_drag: {
    id: 'low_drag',
    label: 'Low-Drag (Monza / Le Mans)',
    badge: 'Top Speed',
    desc: 'Mengutamakan kelajuan maksimum di laluan lurus panjang dengan sayap sudut rendah, splitter sederhana, dan diffuser cekap tanpa seretan berlebihan.',
    params: {
      splitterLength: 65,
      frontRideHeight: 72,
      canards: 0,
      diffuserAngle: 9.5,
      diffuserLength: 560,
      diffuserStrakes: 4,
      rearRideHeight: 84,
      wingEnabled: true,
      wingProfile: 'naca0012',
      wingSpan: 1620,
      wingChord: 245,
      wingAoA: 5.5,
      wingHeight: 200,
      endplateSize: 'S',
      drsActive: false,
      airbrakeActive: false,
      speedKmh: 260,
      yawDeg: 0.0,
      brakingG: 0.0,
      springFrontCorner: 90,
      springRearCorner: 86,
      trackSurface: 'smooth'
    }
  },
  time_attack: {
    id: 'time_attack',
    label: 'Time Attack (Max Downforce)',
    badge: 'Max Grip',
    desc: 'Konfigurasi agresif untuk cengkaman selekoh maksimum: splitter panjang, canards berganda, diffuser 13° dan sayap E423 berprofil kamber tinggi.',
    params: {
      splitterLength: 160,
      frontRideHeight: 62,
      canards: 2,
      diffuserAngle: 13.0,
      diffuserLength: 680,
      diffuserStrakes: 6,
      rearRideHeight: 88,
      wingEnabled: true,
      wingProfile: 'e423',
      wingSpan: 1880,
      wingChord: 350,
      wingAoA: 10.5,
      wingHeight: 270,
      endplateSize: 'L',
      drsActive: false,
      airbrakeActive: false,
      speedKmh: 200,
      yawDeg: 0.0,
      brakingG: 0.0,
      springFrontCorner: 125,
      springRearCorner: 118,
      trackSurface: 'smooth'
    }
  },
  street_baseline: {
    id: 'street_baseline',
    label: 'Jalanan (Baseline Tanpa Kit)',
    badge: 'Rujukan',
    desc: 'Nissan Skyline GT-R R34 standard tanpa racing kit. Berguna untuk pelajar membandingkan lift semula jadi badan kereta dengan downforce kit lumba.',
    params: {
      splitterLength: 0,
      frontRideHeight: 110,
      canards: 0,
      diffuserAngle: 2.0,
      diffuserLength: 320,
      diffuserStrakes: 0,
      rearRideHeight: 115,
      wingEnabled: false,
      wingProfile: 'naca0012',
      wingSpan: 1500,
      wingChord: 220,
      wingAoA: 0.0,
      wingHeight: 140,
      endplateSize: 'S',
      drsActive: false,
      airbrakeActive: false,
      speedKmh: 200,
      yawDeg: 0.0,
      brakingG: 0.0,
      springFrontCorner: 52,
      springRearCorner: 48,
      trackSurface: 'bumpy'
    }
  }
};

export const TRACK_SCENARIOS = {
  straight: {
    id: 'straight',
    label: 'Lurus Laju',
    desc: 'Kelajuan tinggi 260 km/j — menguji penalti drag, mampatan suspensi, dan risiko porpoising pada kelajuan puncak.',
    speedKmh: 260,
    brakingG: 0.0,
    drsActive: false,
    airbrakeActive: false
  },
  corner: {
    id: 'corner',
    label: 'Selekoh Laju',
    desc: 'Selekoh 200 km/j — memerlukan keseimbangan CoP vs CoG yang stabil untuk memaksimumkan cengkaman tayar.',
    speedKmh: 200,
    brakingG: 0.0,
    drsActive: false,
    airbrakeActive: false
  },
  braking: {
    id: 'braking',
    label: 'Brek Keras (1.4G)',
    desc: 'Zon brek pertengahan 160 km/j (240 → 80 km/j) — hidung menjunam, diffuser terangkat (hilang ground seal), CoP melonjak ke hadapan!',
    speedKmh: 160,
    brakingG: 1.4,
    drsActive: false,
    airbrakeActive: true
  },
  drs_zone: {
    id: 'drs_zone',
    label: 'Zon DRS Aktif',
    desc: 'Flap sayap belakang dibuka (-12°) untuk memotong drag di laluan lurus — perhatikan anjakan CoP ke hadapan!',
    speedKmh: 270,
    brakingG: 0.0,
    drsActive: true,
    airbrakeActive: false
  }
};
