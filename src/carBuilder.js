// Pembina Geometri 3D Parametrik Nissan GT-R (R35) GT3 & Visualisasi Fizik
import * as THREE from 'three';
import { CAR_SPECS, WING_PROFILES } from './presets.js';

// Skala 3D: 1 unit Three.js = 1 meter (1000 mm)
// Sistem Koordinat:
//   X: Hadapan (-2.355) ke Belakang (+2.355) -> Aliran angin dari -X ke +X
//   Y: Atas (+Y), Permukaan Jalan di Y = 0
//   Z: Kiri (-Z) ke Kanan (+Z)

/**
 * Menghasilkan koordinat 2D aerofoil terbalik (untuk downforce) dalam julat x=[0..chord], y
 */
export function generateInvertedAirfoil2D(profileId, chord_m, nPts = 28) {
  const prof = WING_PROFILES[profileId] || WING_PROFILES.naca4412;
  const m = prof.camber;
  const p = 0.4;
  const t = prof.thickness;

  const upper = [];
  const lower = [];

  for (let i = 0; i <= nPts; i++) {
    const beta = (i / nPts) * Math.PI;
    const xc = 0.5 * (1 - Math.cos(beta)); // Cosine spacing untuk LE/TE licin
    const yt = 5 * t * (
      0.2969 * Math.sqrt(xc) -
      0.1260 * xc -
      0.3516 * xc * xc +
      0.2843 * xc * xc * xc -
      0.1036 * xc * xc * xc * xc
    );

    let yc = 0;
    let dyc = 0;
    if (m > 0) {
      if (xc < p) {
        yc = (m / (p * p)) * (2 * p * xc - xc * xc);
        dyc = (2 * m / (p * p)) * (p - xc);
      } else {
        yc = (m / ((1 - p) * (1 - p))) * ((1 - 2 * p) + 2 * p * xc - xc * xc);
        dyc = (2 * m / ((1 - p) * (1 - p))) * (p - xc);
      }
    }
    const theta = Math.atan(dyc);
    // Aerofoil TERBALIK: kamber melengkung ke bawah (-Y) supaya sedutan di permukaan bawah
    const xu = xc - yt * Math.sin(theta);
    const yu = -(yc + yt * Math.cos(theta));
    const xl = xc + yt * Math.sin(theta);
    const yl = -(yc - yt * Math.cos(theta));

    upper.push(new THREE.Vector2((xu - 0.35) * chord_m, yu * chord_m));
    lower.push(new THREE.Vector2((xl - 0.35) * chord_m, yl * chord_m));
  }

  const pts = [];
  for (let i = 0; i < lower.length; i++) pts.push(lower[i]);
  for (let i = upper.length - 1; i >= 0; i--) pts.push(upper[i]);
  return pts;
}

/**
 * Warna Cp (Tekanan): Biru Gelap = sedutan kuat, Hijau/Sian = sederhana, Merah = stall / tekanan tinggi
 */
function cpToColor(cp, isStalled = false) {
  if (isStalled) return new THREE.Color(0xEF4444); // Merah stall
  const t = Math.max(0, Math.min(1, (-cp) / 1.5));
  const c = new THREE.Color();
  // 0 (neutral/tekanan positif) -> biru cair/kelabu, 1 (sedutan kuat) -> biru tua / ungu
  c.setHSL(0.58 + t * 0.14, 0.85, 0.72 - t * 0.36);
  return c;
}

export function buildCarAssembly(aeroResult, vizOptions, clippingPlanes) {
  const p = aeroResult.params;
  const root = new THREE.Group();
  root.name = 'GTR_R35_Assembly';

  const L = CAR_SPECS.length_mm / 1000;      // 4.71 m
  const W = CAR_SPECS.width_mm / 1000;       // 1.895 m
  const WB = CAR_SPECS.wheelbase_mm / 1000;  // 2.78 m
  const halfL = L / 2;                       // 2.355 m
  const xFrontAxle = -WB / 2;                // -1.39 m
  const xRearAxle = WB / 2;                  // +1.39 m

  const hf = aeroResult.hf_dyn_mm / 1000;
  const hr = aeroResult.hr_dyn_mm / 1000;
  const pitchRad = Math.atan2(hr - hf, WB); // Rake positif = hidung lebih rendah
  const hMid = (hf + hr) * 0.5;

  // Bahan Studio GT3
  const matBody = new THREE.MeshStandardMaterial({
    color: 0x1E40AF, // Biru GT3 kejuruteraan
    metalness: 0.35,
    roughness: 0.28,
    clippingPlanes,
    clipShadows: true
  });
  const matCarbon = new THREE.MeshStandardMaterial({
    color: 0x1E293B,
    metalness: 0.25,
    roughness: 0.45,
    clippingPlanes,
    clipShadows: true
  });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0x0F172A,
    metalness: 0.75,
    roughness: 0.12,
    transparent: true,
    opacity: 0.86,
    clippingPlanes
  });
  const matTire = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
    metalness: 0.05,
    clippingPlanes
  });
  const matRim = new THREE.MeshStandardMaterial({
    color: 0xCBD5E1,
    metalness: 0.75,
    roughness: 0.25,
    clippingPlanes
  });
  const matBrakeDisc = new THREE.MeshStandardMaterial({
    color: 0x94A3B8,
    metalness: 0.85,
    roughness: 0.3,
    clippingPlanes
  });
  const matTaillight = new THREE.MeshStandardMaterial({
    color: 0xEF4444,
    emissive: 0xDC2626,
    emissiveIntensity: p.brakingG > 0.2 ? 2.4 : 0.9,
    roughness: 0.2,
    clippingPlanes
  });
  const matHeadlight = new THREE.MeshStandardMaterial({
    color: 0xF8FAFC,
    emissive: 0xE0F2FE,
    emissiveIntensity: 0.8,
    roughness: 0.15,
    clippingPlanes
  });
  const matStrut = new THREE.MeshStandardMaterial({
    color: 0x94A3B8,
    metalness: 0.8,
    roughness: 0.2,
    clippingPlanes
  });

  // Kumpulan Jasad Tersuspensi (Chassis + Racing Kit yang bergerak mengikut ride height & rake)
  const chassisGroup = new THREE.Group();
  chassisGroup.position.set(0, hMid, 0);
  chassisGroup.rotation.z = pitchRad; // +Z rotation menaikkan +X (belakang) dan merendahkan -X (hadapan)
  root.add(chassisGroup);

  // =========================================================================
  // 1. BADAN UTAMA NISSAN GT-R (R35) GT3 (SILUET BERSEGI SPORTY)
  // =========================================================================
  const bodyShape = new THREE.Shape();
  // Profil sisi 2D (koordinat relatif kepada lantai chassis y=0)
  bodyShape.moveTo(-2.32, 0.04);    // Bibir bawah bampar hadapan
  bodyShape.lineTo(-2.36, 0.24);    // Muncung hadapan
  bodyShape.lineTo(-2.22, 0.56);    // Hujung bonet hadapan
  bodyShape.lineTo(-1.12, 0.72);    // Pangkal cermin hadapan (bonet panjang GT-R)
  bodyShape.lineTo(-0.32, 1.24);    // Puncak cermin hadapan
  bodyShape.lineTo(0.68, 1.24);     // Bumbung rata GT-R
  bodyShape.lineTo(1.62, 0.84);     // C-pillar & cermin belakang landai
  bodyShape.lineTo(2.26, 0.80);     // Dek bonet belakang
  bodyShape.lineTo(2.35, 0.56);     // Bahagian atas bampar belakang
  bodyShape.lineTo(2.28, 0.14);     // Bahagian bawah bampar belakang
  // Ruang potong diffuser di bawah belakang
  const diffStartX = 2.28 - p.diffuserLength / 1000;
  bodyShape.lineTo(diffStartX, 0.02);
  bodyShape.lineTo(-2.32, 0.02);
  bodyShape.closePath();

  const bodyExtrude = new THREE.ExtrudeGeometry(bodyShape, {
    depth: W - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3
  });
  bodyExtrude.translate(0, 0, -(W - 0.14) / 2);
  const bodyMesh = new THREE.Mesh(bodyExtrude, matBody);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Kabin / Cermin sisi gelap untuk kejelasan siluet coupe
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.05, 0.74);
  cabinShape.lineTo(-0.30, 1.21);
  cabinShape.lineTo(0.65, 1.21);
  cabinShape.lineTo(1.52, 0.85);
  cabinShape.lineTo(-1.05, 0.74);
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: W - 0.34,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2
  });
  cabinGeo.translate(0, 0, -(W - 0.34) / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, matGlass);
  cabinMesh.position.y = 0.02;
  chassisGroup.add(cabinMesh);

  // Jeriji Hadapan (Front Grille) & Lampu Hadapan GT-R
  const grilleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.30, 1.15), matCarbon);
  grilleMesh.position.set(-2.36, 0.26, 0);
  chassisGroup.add(grilleMesh);

  [-0.72, 0.72].forEach((zOff) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.28), matHeadlight);
    hl.position.set(-2.28, 0.50, zOff);
    hl.rotation.y = zOff > 0 ? -0.18 : 0.18;
    chassisGroup.add(hl);
  });

  // 4 Lampu Belakang Bulat Ikonik GT-R R35!
  [-0.72, -0.48, 0.48, 0.72].forEach((zOff, idx) => {
    const r = (idx === 0 || idx === 3) ? 0.085 : 0.068;
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 20), matTaillight);
    tl.rotation.z = Math.PI / 2;
    tl.position.set(2.36, 0.64, zOff);
    chassisGroup.add(tl);
  });

  // Side Skirts GT3
  [-W / 2 - 0.01, W / 2 + 0.01].forEach((zOff) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.05, 0.06), matCarbon);
    skirt.position.set(0, 0.04, zOff);
    chassisGroup.add(skirt);
  });

  // Lantai Rata Bawah (Flat Underbody) dengan Peta Warna Cp jika diaktifkan
  const floorMat = vizOptions.showCpMap
    ? new THREE.MeshStandardMaterial({
        color: cpToColor(aeroResult.components.splitter.cpPeak * 0.45, aeroResult.components.splitter.choked),
        roughness: 0.4,
        side: THREE.DoubleSide,
        clippingPlanes
      })
    : matCarbon;
  const flatFloor = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.02, W - 0.16), floorMat);
  flatFloor.position.set(-0.2, 0.01, 0);
  chassisGroup.add(flatFloor);

  // =========================================================================
  // 2. FRONT SPLITTER & CANARDS (HADAPAN)
  // =========================================================================
  const L_spl = p.splitterLength / 1000;
  if (L_spl > 0.005) {
    const splMat = vizOptions.showCpMap
      ? new THREE.MeshStandardMaterial({
          color: cpToColor(aeroResult.components.splitter.cpPeak, aeroResult.components.splitter.choked),
          roughness: 0.35,
          clippingPlanes
        })
      : matCarbon;

    const splGeo = new THREE.BoxGeometry(L_spl + 0.28, 0.018, W + 0.06);
    const splMesh = new THREE.Mesh(splGeo, splMat);
    splMesh.position.set(-2.34 - L_spl / 2 + 0.12, 0.012, 0);
    splMesh.castShadow = true;
    chassisGroup.add(splMesh);

    // Rod penyokong splitter (Strut rods)
    [-0.42, 0.42].forEach((zOff) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 8), matStrut);
      strut.position.set(-2.34 - L_spl * 0.65, 0.12, zOff);
      strut.rotation.z = -0.32;
      chassisGroup.add(strut);
    });

    // Endplates kecil pada hujung sisi splitter
    [-W / 2 - 0.035, W / 2 + 0.035].forEach((zOff) => {
      const sep = new THREE.Mesh(new THREE.BoxGeometry(L_spl + 0.18, 0.11, 0.012), matCarbon);
      sep.position.set(-2.34 - L_spl / 2 + 0.08, 0.06, zOff);
      chassisGroup.add(sep);
    });
  }

  // Canards / Dive Planes (0, 1, atau 2 tingkat)
  if (p.canards > 0) {
    const levels = p.canards === 1 ? [0.22] : [0.19, 0.34];
    levels.forEach((yLvl, idx) => {
      [-1, 1].forEach((side) => {
        const canardGeo = new THREE.BoxGeometry(0.28 - idx * 0.04, 0.012, 0.13);
        const canard = new THREE.Mesh(canardGeo, matCarbon);
        canard.position.set(-2.12 + idx * 0.05, yLvl, side * (W / 2 + 0.045));
        canard.rotation.z = 0.26; // Sudut menaik ke belakang untuk downforce hadapan
        canard.rotation.y = side * 0.16;
        canard.castShadow = true;
        chassisGroup.add(canard);
      });
    });
  }

  // =========================================================================
  // 3. REAR DIFFUSER & STRAKES (BELAKANG BAWAH)
  // =========================================================================
  const L_diff = p.diffuserLength / 1000;
  const W_diff = 1.48;
  const thetaRad = (p.diffuserAngle * Math.PI) / 180;
  const diffRise = L_diff * Math.tan(thetaRad);

  const diffMat = vizOptions.showCpMap
    ? new THREE.MeshStandardMaterial({
        color: cpToColor(aeroResult.components.diffuser.cpPeak, aeroResult.components.diffuser.stalled),
        roughness: 0.35,
        side: THREE.DoubleSide,
        clippingPlanes
      })
    : matCarbon;

  // Plat condong atas terowong diffuser
  const diffHyp = Math.sqrt(L_diff * L_diff + diffRise * diffRise);
  const diffRoof = new THREE.Mesh(new THREE.BoxGeometry(diffHyp, 0.016, W_diff), diffMat);
  const diffStart = 2.34 - L_diff;
  diffRoof.position.set(diffStart + L_diff / 2, 0.02 + diffRise / 2, 0);
  diffRoof.rotation.z = thetaRad;
  chassisGroup.add(diffRoof);

  // Dinding sisi kiri/kanan + Strakes (Sirip pemisah)
  const numStrakes = p.diffuserStrakes;
  const totalFins = numStrakes + 2; // +2 dinding tepi
  for (let i = 0; i < totalFins; i++) {
    const frac = i / (totalFins - 1); // 0..1
    const zPos = -W_diff / 2 + frac * W_diff;
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(L_diff, 0);
    finShape.lineTo(L_diff, Math.max(0.05, diffRise + 0.02));
    finShape.lineTo(0, 0.02);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.014, bevelEnabled: false });
    finGeo.translate(diffStart, 0.01, zPos - 0.007);
    const finMesh = new THREE.Mesh(finGeo, matCarbon);
    chassisGroup.add(finMesh);
  }

  // =========================================================================
  // 4. REAR WING (AEROFOIL TERBALIK + SWAN-NECK PYLONS + ENDPLATES + DRS/AIRBRAKE)
  // =========================================================================
  if (p.wingEnabled) {
    const span = p.wingSpan / 1000;
    const chord = p.wingChord / 1000;
    const wingH = p.wingHeight / 1000;
    const wingX = 2.18;
    const deckY = 0.80;
    const wingY = deckY + wingH;

    const wingGroup = new THREE.Group();
    wingGroup.position.set(wingX, wingY, 0);
    chassisGroup.add(wingGroup);

    // Warna sayap berdasarkan Cp / Stall / DRS / Airbrake
    let wingMat = matCarbon;
    if (vizOptions.showCpMap) {
      const cpWing = -aeroResult.components.wing.cl * 0.9;
      wingMat = new THREE.MeshStandardMaterial({
        color: p.airbrakeActive ? 0xF59E0B : p.drsActive ? 0x10B981 : cpToColor(cpWing, aeroResult.components.wing.stalled),
        roughness: 0.35,
        clippingPlanes
      });
    } else if (p.airbrakeActive) {
      wingMat = new THREE.MeshStandardMaterial({ color: 0xD97706, roughness: 0.35, clippingPlanes });
    } else if (p.drsActive) {
      wingMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35, clippingPlanes });
    }

    // Geometri Aerofoil Terbalik 3D
    const airfoilPts = generateInvertedAirfoil2D(p.wingProfile, chord, 28);
    const airfoilShape = new THREE.Shape(airfoilPts);
    const wingGeo = new THREE.ExtrudeGeometry(airfoilShape, {
      depth: span,
      bevelEnabled: false
    });
    wingGeo.translate(0, 0, -span / 2);

    const wingPivot = new THREE.Group();
    // Sudut serangan efektif: +Z rotation menaikkan trailing edge (+X) & menurunkan leading edge (-X) = downforce!
    const effAoARad = (aeroResult.components.wing.effAoA * Math.PI) / 180;
    wingPivot.rotation.z = effAoARad;
    const wingMesh = new THREE.Mesh(wingGeo, wingMat);
    wingMesh.castShadow = true;
    wingPivot.add(wingMesh);
    wingGroup.add(wingPivot);

    // Endplates Kiri & Kanan (S / M / L)
    const epH = p.endplateSize === 'S' ? 0.14 : p.endplateSize === 'M' ? 0.24 : 0.34;
    const epL = chord * 1.35;
    [-span / 2 - 0.008, span / 2 + 0.008].forEach((zOff) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(epL, epH, 0.014), matCarbon);
      ep.position.set(chord * 0.12, -epH * 0.15, zOff);
      ep.castShadow = true;
      wingGroup.add(ep);
    });

    // Swan-Neck Pylons (2 tiang penyokong)
    [-0.32, 0.32].forEach((zOff) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.11, wingH + 0.04, 0.018), matStrut);
      pylon.position.set(wingX - chord * 0.1, deckY + wingH / 2, zOff);
      pylon.castShadow = true;
      chassisGroup.add(pylon);
    });
  }

  // =========================================================================
  // 5. EMPAT RODA & TAYAR SLICK GT3 (DUDUK TEPAT DI ATAS JALAN Y = 0)
  // =========================================================================
  const wheelRadius = 0.34; // 680 mm diameter tayar GT3
  const wheelWidth = 0.31;
  const wheels = [];
  const wheelPositions = [
    [xFrontAxle, wheelRadius, -W / 2 + 0.13],
    [xFrontAxle, wheelRadius,  W / 2 - 0.13],
    [xRearAxle,  wheelRadius, -W / 2 + 0.13],
    [xRearAxle,  wheelRadius,  W / 2 - 0.13]
  ];

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 28), matTire);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    wGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.68, wheelRadius * 0.68, wheelWidth + 0.01, 20), matRim);
    rim.rotation.x = Math.PI / 2;
    wGroup.add(rim);

    // Jejari rim supaya putaran roda jelas kelihatan
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelRadius * 1.28, 0.032, wheelWidth + 0.018), matBrakeDisc);
      spoke.rotation.z = (s * Math.PI) / 5;
      wGroup.add(spoke);
    }

    root.add(wGroup);
    wheels.push(wGroup);
  });

  // =========================================================================
  // 6. VISUALISASI FIZIK 3D: GARISAN ARUS, PUSARAN, CoG vs CoP, VEKTOR DAYA
  // =========================================================================
  const flowParticles = [];

  if (vizOptions.showStreamlines) {
    const streamGroup = new THREE.Group();
    const zOffsets = [-0.55, 0.0, 0.55];

    // Garisan arus atas badan & bawah lantai
    zOffsets.forEach((zOff) => {
      // Laluan Atas (mengikut siluet bumbung & sayap)
      const upperPts = [
        new THREE.Vector3(-3.4, 0.35, zOff),
        new THREE.Vector3(-2.4, 0.45, zOff),
        new THREE.Vector3(-1.2, 0.85 + hMid, zOff),
        new THREE.Vector3(0.1, 1.38 + hMid, zOff),
        new THREE.Vector3(1.4, 1.10 + hMid, zOff),
        new THREE.Vector3(2.25, p.wingEnabled ? (0.85 + p.wingHeight / 1000 + hMid) : 0.92, zOff),
        new THREE.Vector3(3.6, p.wingEnabled ? (1.15 + p.wingHeight / 1000 + aeroResult.components.wing.cl * 0.18) : 0.85, zOff)
      ];
      const upperCurve = new THREE.CatmullRomCurve3(upperPts);
      const upperLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(upperCurve.getPoints(40)),
        new THREE.LineBasicMaterial({ color: 0x3B82F6, transparent: true, opacity: 0.55 })
      );
      streamGroup.add(upperLine);
      flowParticles.push({ curve: upperCurve, t: Math.random(), speed: 0.35 });

      // Laluan Bawah Lantai & Diffuser
      const diffExitY = hr + (p.diffuserLength / 1000) * Math.tan(thetaRad) * 0.65;
      const lowerPts = [
        new THREE.Vector3(-3.4, 0.08, zOff * 0.75),
        new THREE.Vector3(-2.3, hf * 0.55, zOff * 0.75),
        new THREE.Vector3(0.0, hMid * 0.55, zOff * 0.75),
        new THREE.Vector3(1.6, hr * 0.65, zOff * 0.75),
        new THREE.Vector3(2.4, Math.max(0.12, diffExitY), zOff * 0.75),
        new THREE.Vector3(3.6, Math.max(0.22, diffExitY + (aeroResult.components.diffuser.stalled ? 0.02 : 0.25)), zOff * 0.75)
      ];
      const lowerCurve = new THREE.CatmullRomCurve3(lowerPts);
      const lowerColor = aeroResult.components.diffuser.stalled ? 0xEF4444 : 0x06B6D4;
      const lowerLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(lowerCurve.getPoints(36)),
        new THREE.LineBasicMaterial({ color: lowerColor, transparent: true, opacity: 0.7 })
      );
      streamGroup.add(lowerLine);
      flowParticles.push({ curve: lowerCurve, t: Math.random(), speed: 0.48 });
    });

    // Pusaran Hujung Sayap (Wingtip Vortices) berbentuk heliks
    if (p.wingEnabled && aeroResult.components.wing.cl > 0.15) {
      const span = p.wingSpan / 1000;
      const yTip = hMid + 0.80 + p.wingHeight / 1000;
      const rVort = 0.04 + Math.min(0.11, aeroResult.components.wing.cl * 0.055);
      [-span / 2, span / 2].forEach((zTip) => {
        const dir = zTip > 0 ? 1 : -1;
        const vPts = [];
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const x = 2.35 + u * 2.2;
          const ang = u * Math.PI * 6 * dir;
          const rad = rVort * (0.6 + u * 0.9);
          vPts.push(new THREE.Vector3(x, yTip + Math.sin(ang) * rad + u * 0.14, zTip + Math.cos(ang) * rad));
        }
        const vLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(vPts),
          new THREE.LineBasicMaterial({ color: 0x8B5CF6, transparent: true, opacity: 0.5 })
        );
        streamGroup.add(vLine);
      });
    }

    // Zarah udara bergerak di sepanjang garisan arus
    const pGeo = new THREE.SphereGeometry(0.024, 8, 8);
    const pMat = new THREE.MeshBasicMaterial({ color: 0x0284C7 });
    flowParticles.forEach((fp) => {
      const m = new THREE.Mesh(pGeo, pMat);
      streamGroup.add(m);
      fp.mesh = m;
    });

    root.add(streamGroup);
  }

  // Penanda 3D CoG (Emas) vs CoP (Biru Sian) & Anak Panah Vektor Daya
  if (vizOptions.showVectors) {
    const vecGroup = new THREE.Group();

    // Kedudukan X CoG & CoP dalam meter
    const xCoG = xFrontAxle + (aeroResult.cogFromFrontPct / 100) * WB;
    const xCoP = xFrontAxle + (aeroResult.copFromFrontPct / 100) * WB;

    // Sfera CoG (Kuning/Emas)
    const cogMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xF59E0B, emissive: 0xD97706, emissiveIntensity: 0.45 })
    );
    cogMarker.position.set(xCoG, CAR_SPECS.cogHeight_m + 0.98, 0);
    vecGroup.add(cogMarker);

    // Sfera CoP (Biru Sian / Merah jika Oversteer)
    const copColor = aeroResult.aeroBalanceFrontPct > 53.5 ? 0xEF4444 : 0x06B6D4;
    const copMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 16),
      new THREE.MeshStandardMaterial({ color: copColor, emissive: copColor, emissiveIntensity: 0.45 })
    );
    copMarker.position.set(xCoP, CAR_SPECS.cogHeight_m + 0.98, 0);
    vecGroup.add(copMarker);

    // Garisan penyambung antara CoG dan CoP di atas bumbung
    const linkGeo = new THREE.BufferGeometry().setFromPoints([
      cogMarker.position.clone(),
      copMarker.position.clone()
    ]);
    vecGroup.add(new THREE.Line(linkGeo, new THREE.LineBasicMaterial({ color: 0x0F172A })));

    // Anak Panah Vektor Downforce Hadapan (Hijau) & Belakang (Hijau)
    const scaleDF = 0.00038;
    const lenF = Math.max(0.15, Math.min(1.6, Math.abs(aeroResult.F_df_front) * scaleDF));
    const dirF = aeroResult.F_df_front >= 0 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);
    const arrowF = new THREE.ArrowHelper(dirF, new THREE.Vector3(xFrontAxle, 1.55, 0), lenF, 0x10B981, 0.16, 0.10);
    vecGroup.add(arrowF);

    const lenR = Math.max(0.15, Math.min(1.6, Math.abs(aeroResult.F_df_rear) * scaleDF));
    const dirR = aeroResult.F_df_rear >= 0 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);
    const arrowR = new THREE.ArrowHelper(dirR, new THREE.Vector3(xRearAxle, 1.55, 0), lenR, 0x10B981, 0.16, 0.10);
    vecGroup.add(arrowR);

    // Anak Panah Vektor Drag (Merah ke arah +X)
    const lenDrag = Math.max(0.25, Math.min(1.8, aeroResult.totalDrag * 0.00055));
    const arrowDrag = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(2.45, 0.85, 0), lenDrag, 0xEF4444, 0.18, 0.11);
    vecGroup.add(arrowDrag);

    root.add(vecGroup);
  }

  return { root, wheels, flowParticles };
}
