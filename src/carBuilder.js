// Pembina Geometri 3D Parametrik Nissan GT-R GT3 (Widebody Sculpted) + Visual Cues 3D
import * as THREE from 'three';
import { CAR_SPECS, WING_PROFILES } from './presets.js';

// Skala 3D: 1 unit Three.js = 1 meter (1000 mm)
// X: Hadapan (-2.35) ke Belakang (+2.35) | Y: Atas (+Y), Jalan Y=0 | Z: Kiri (-Z) ke Kanan (+Z)

export function generateInvertedAirfoil2D(profileId, chord_m, nPts = 28) {
  const prof = WING_PROFILES[profileId] || WING_PROFILES.naca4412;
  const m = prof.camber;
  const p = 0.4;
  const t = prof.thickness;

  const upper = [];
  const lower = [];

  for (let i = 0; i <= nPts; i++) {
    const beta = (i / nPts) * Math.PI;
    const xc = 0.5 * (1 - Math.cos(beta));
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
 * Mencipta 3D Floating Callout Badge (Canvas Sprite) yang sentiasa menghadap kamera
 */
function createCalloutSprite(title, subtitle, accentHex = '#2563EB', bgHex = 'rgba(15, 23, 42, 0.90)') {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');

  // Latar belakang kapsul bulat
  const r = 18;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, r);
  ctx.fill();

  // Jalur warna aksen di kiri
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(6, 6, 14, canvas.height - 12, [r, 0, 0, r]);
  ctx.fill();

  // Sempadan nipis
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, r);
  ctx.stroke();

  // Teks Tajuk
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx.fillText(title, 34, 46);

  // Teks Nilai / Status
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 34, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.18, 0.315, 1);
  sprite.renderOrder = 999;
  return sprite;
}

/**
 * Membantu menambah garis pemimpin (leader line) dari komponen ke callout badge
 */
function addCalloutWithLeader(parent, anchorPos, labelPos, title, subtitle, accentHex, bgHex) {
  const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorPos, labelPos]);
  const lineMat = new THREE.LineBasicMaterial({ color: accentHex, transparent: true, opacity: 0.85 });
  parent.add(new THREE.Line(lineGeo, lineMat));

  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 10, 10),
    new THREE.MeshBasicMaterial({ color: accentHex })
  );
  dot.position.copy(anchorPos);
  parent.add(dot);

  const sprite = createCalloutSprite(title, subtitle, accentHex, bgHex);
  sprite.position.copy(labelPos);
  parent.add(sprite);
}

export function buildCarAssembly(aeroResult, vizOptions, clippingPlanes) {
  const p = aeroResult.params;
  const root = new THREE.Group();
  root.name = 'GTR_GT3_Assembly';

  const W = CAR_SPECS.width_mm / 1000;       // 1.895 m
  const WB = CAR_SPECS.wheelbase_mm / 1000;  // 2.78 m
  const xFrontAxle = -WB / 2;                // -1.39 m
  const xRearAxle = WB / 2;                  // +1.39 m

  const hf = aeroResult.hf_dyn_mm / 1000;
  const hr = aeroResult.hr_dyn_mm / 1000;
  const pitchRad = Math.atan2(hr - hf, WB);
  const hMid = (hf + hr) * 0.5;

  // =========================================================================
  // PALET WARNA STUDIO: BADAN STATIK NEUTRAL VS CONTROL SURFACES KONTRAS TINGGI
  // =========================================================================
  // Badan Statik: Putih Mutiara / Perak Terowong Angin (supaya kit aero sangat menonjol!)
  const matBodyStatic = new THREE.MeshStandardMaterial({
    color: 0xE2E8F0,
    metalness: 0.28,
    roughness: 0.24,
    clippingPlanes,
    clipShadows: true
  });
  const matBodyAccent = new THREE.MeshStandardMaterial({
    color: 0xCBD5E1,
    metalness: 0.32,
    roughness: 0.30,
    clippingPlanes
  });
  const matTrimDark = new THREE.MeshStandardMaterial({
    color: 0x1E293B,
    metalness: 0.2,
    roughness: 0.65,
    clippingPlanes
  });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0x0F172A,
    metalness: 0.85,
    roughness: 0.08,
    transparent: true,
    opacity: 0.90,
    clippingPlanes
  });
  const matTire = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.88,
    metalness: 0.04,
    clippingPlanes
  });
  const matRim = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.22,
    clippingPlanes
  });
  const matBrakeCaliper = new THREE.MeshStandardMaterial({
    color: 0xF59E0B, // Kaliper brek Brembo emas
    metalness: 0.5,
    roughness: 0.3,
    clippingPlanes
  });
  const matTaillight = new THREE.MeshStandardMaterial({
    color: 0xEF4444,
    emissive: 0xDC2626,
    emissiveIntensity: p.brakingG > 0.2 ? 2.6 : 1.0,
    roughness: 0.2,
    clippingPlanes
  });
  const matHeadlight = new THREE.MeshStandardMaterial({
    color: 0xFFFFFF,
    emissive: 0xBAE6FD,
    emissiveIntensity: 1.1,
    roughness: 0.1,
    clippingPlanes
  });
  const matStrut = new THREE.MeshStandardMaterial({
    color: 0x64748B,
    metalness: 0.85,
    roughness: 0.2,
    clippingPlanes
  });

  // WARNA KHUSUS CONTROL SURFACES (KONTRAS TINGGI)
  const colSplitter = aeroResult.components.splitter.choked ? 0xEF4444 : 0x06B6D4; // Sian / Merah jika tercekik
  const colCanard = 0xF97316; // Jingga Terang
  const colDiffuser = aeroResult.components.diffuser.stalled ? 0xEF4444 : 0x8B5CF6; // Ungu / Merah jika stall
  const colWing = aeroResult.components.wing.stalled
    ? 0xEF4444
    : p.airbrakeActive
    ? 0xF59E0B
    : p.drsActive
    ? 0x10B981
    : 0x2563EB; // Biru Elektrik (Normal), Hijau (DRS), Kuning (Airbrake), Merah (Stall)

  const matSplitter = new THREE.MeshStandardMaterial({
    color: colSplitter,
    metalness: 0.2,
    roughness: 0.32,
    clippingPlanes,
    clipShadows: true
  });
  const matCanard = new THREE.MeshStandardMaterial({
    color: colCanard,
    metalness: 0.15,
    roughness: 0.35,
    clippingPlanes,
    clipShadows: true
  });
  const matDiffuser = new THREE.MeshStandardMaterial({
    color: colDiffuser,
    metalness: 0.2,
    roughness: 0.35,
    side: THREE.DoubleSide,
    clippingPlanes
  });
  const matWing = new THREE.MeshStandardMaterial({
    color: colWing,
    metalness: 0.22,
    roughness: 0.28,
    clippingPlanes,
    clipShadows: true
  });

  // Kumpulan Jasad Tersuspensi (Chassis + Racing Kit)
  const chassisGroup = new THREE.Group();
  chassisGroup.position.set(0, hMid, 0);
  chassisGroup.rotation.z = pitchRad;
  root.add(chassisGroup);

  // =========================================================================
  // 1. BADAN SCULPTED GT-R GT3 (BERLAPIS: LOWER BODY + WIDE FENDERS + TAPERED CABIN)
  // =========================================================================

  // 1A. Lower Body Utama (dari bibir bawah ke garis bahu/beltline, lebih lebar)
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.28, 0.06);
  lowerShape.lineTo(-2.34, 0.20);   // Muncung bampar hadapan
  lowerShape.lineTo(-2.26, 0.48);   // Hidung GT-R
  lowerShape.lineTo(-2.05, 0.56);   // Hujung bonet
  lowerShape.lineTo(-1.05, 0.72);   // Pangkal cermin hadapan (bonet panjang ikonik)
  lowerShape.lineTo(1.45, 0.76);    // Garis bahu tinggi (beltline)
  lowerShape.lineTo(2.24, 0.78);    // Dek bonet belakang
  lowerShape.lineTo(2.33, 0.62);    // Atas bampar belakang
  lowerShape.lineTo(2.29, 0.18);    // Bawah bampar belakang
  const diffStartX = 2.29 - p.diffuserLength / 1000;
  lowerShape.lineTo(diffStartX, 0.03);
  lowerShape.lineTo(-2.28, 0.03);
  lowerShape.closePath();

  const lowerW = W - 0.16;
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: lowerW,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 4
  });
  lowerGeo.translate(0, 0, -lowerW / 2);
  const lowerMesh = new THREE.Mesh(lowerGeo, matBodyStatic);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  chassisGroup.add(lowerMesh);

  // 1B. Upper Greenhouse / Kabin (Lebih sempit di bumbung — Tumblehome realistik!)
  const cabinW = W - 0.50; // Lebih tirus daripada badan bawah
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.08, 0.68);
  cabinShape.lineTo(-0.34, 1.22);   // A-pillar landai
  cabinShape.lineTo(0.62, 1.23);    // Bumbung coupe GT-R
  cabinShape.lineTo(1.52, 0.76);    // C-pillar sporty
  cabinShape.lineTo(-1.08, 0.68);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinW,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 4
  });
  cabinGeo.translate(0, 0, -cabinW / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, matBodyStatic);
  cabinMesh.castShadow = true;
  chassisGroup.add(cabinMesh);

  // Cermin Hadapan, Belakang & Sisi Gelap (sedikit menonjol dari kabin untuk kesan kaca berkilat)
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-1.00, 0.72);
  glassShape.lineTo(-0.32, 1.19);
  glassShape.lineTo(0.58, 1.19);
  glassShape.lineTo(1.42, 0.78);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: cabinW + 0.05,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2
  });
  glassGeo.translate(0, 0, -(cabinW + 0.05) / 2);
  const glassMesh = new THREE.Mesh(glassGeo, matGlass);
  chassisGroup.add(glassMesh);

  // Bumbung atas (menutup bahagian atas kaca supaya A/C pillar dan bumbung nampak kemas)
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, cabinW + 0.02), matBodyStatic);
  roofCap.position.set(0.13, 1.24, 0);
  chassisGroup.add(roofCap);

  // 1C. Widebody Fender Flares (Lengkungan Roda GT3 yang berotot) & Wheel Wells Gelap
  const fenderPositions = [
    { x: xFrontAxle, r: 0.42 },
    { x: xRearAxle,  r: 0.43 }
  ];
  fenderPositions.forEach(({ x, r }) => {
    [-1, 1].forEach((side) => {
      // Lengkungan fender lebar
      const arch = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 1.04, 0.24, 24, 1, false, 0, Math.PI),
        matBodyAccent
      );
      arch.rotation.x = Math.PI / 2;
      arch.rotation.z = Math.PI / 2;
      arch.position.set(x, 0.30, side * (W / 2 - 0.11));
      arch.castShadow = true;
      chassisGroup.add(arch);

      // Ruang tayar gelap (wheel well) supaya tayar tidak nampak terlekat pada kotak rata
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(r - 0.035, r - 0.035, 0.28, 20),
        matTrimDark
      );
      well.rotation.x = Math.PI / 2;
      well.position.set(x, 0.28, side * (W / 2 - 0.14));
      chassisGroup.add(well);
    });
  });

  // 1D. Perincian Ikonik GT-R: Bonet Berliang (Hood Vents), Jeriji, Lampu, Cermin Sisi, Ekzos
  // Power bulge & 2 liang penyejuk enjin di bonet hadapan
  [-0.36, 0.36].forEach((zOff) => {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.22), matTrimDark);
    vent.position.set(-1.62, 0.65, zOff);
    vent.rotation.z = -0.14;
    chassisGroup.add(vent);
  });

  // Jeriji Hadapan & Intercooler
  const grilleUpper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 1.05), matTrimDark);
  grilleUpper.position.set(-2.34, 0.42, 0);
  chassisGroup.add(grilleUpper);

  const grilleLower = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.18, 1.32), matTrimDark);
  grilleLower.position.set(-2.36, 0.20, 0);
  chassisGroup.add(grilleLower);

  // Lampu Hadapan Tajam GT-R (kiri & kanan)
  [-0.72, 0.72].forEach((zOff) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.28), matHeadlight);
    hl.position.set(-2.22, 0.50, zOff);
    hl.rotation.y = zOff > 0 ? -0.22 : 0.22;
    hl.rotation.z = -0.12;
    chassisGroup.add(hl);
  });

  // Cermin Sisi Aerodinamik (Side Mirrors)
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.12), matTrimDark);
    stalk.position.set(-0.78, 0.80, side * (cabinW / 2 + 0.06));
    chassisGroup.add(stalk);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.16), matBodyStatic);
    mirror.position.set(-0.78, 0.83, side * (cabinW / 2 + 0.14));
    chassisGroup.add(mirror);
  });

  // Panel Belakang Gelap & 4 Lampu Bulat Ikonik GT-R
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, W - 0.22), matTrimDark);
  rearFascia.position.set(2.34, 0.62, 0);
  chassisGroup.add(rearFascia);

  [-0.72, -0.49, 0.49, 0.72].forEach((zOff, idx) => {
    const r = (idx === 0 || idx === 3) ? 0.082 : 0.066;
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 20), matTaillight);
    tl.rotation.z = Math.PI / 2;
    tl.position.set(2.36, 0.62, zOff);
    chassisGroup.add(tl);
  });

  // 4 Corong Ekzos Titanium di Kiri & Kanan Diffuser
  [-0.82, -0.70, 0.70, 0.82].forEach((zOff) => {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.14, 14), matStrut);
    ex.rotation.z = Math.PI / 2;
    ex.position.set(2.32, 0.19, zOff);
    chassisGroup.add(ex);
  });

  // Side Skirts GT3 (Kelabu gelap)
  [-W / 2 + 0.01, W / 2 - 0.01].forEach((zOff) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.06, 0.07), matTrimDark);
    skirt.position.set(0, 0.04, zOff);
    chassisGroup.add(skirt);
  });

  // Lantai Rata Bawah (Flat Underbody)
  const flatFloor = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.02, W - 0.20), matTrimDark);
  flatFloor.position.set(-0.2, 0.015, 0);
  chassisGroup.add(flatFloor);

  // =========================================================================
  // 2. CONTROL SURFACE #1: FRONT SPLITTER (SIAN) & CANARDS (JINGGA)
  // =========================================================================
  const L_spl = p.splitterLength / 1000;
  if (L_spl > 0.005) {
    const splGeo = new THREE.BoxGeometry(L_spl + 0.28, 0.022, W + 0.08);
    const splMesh = new THREE.Mesh(splGeo, matSplitter);
    splMesh.position.set(-2.34 - L_spl / 2 + 0.12, 0.016, 0);
    splMesh.castShadow = true;
    chassisGroup.add(splMesh);

    // Rod penyokong splitter
    [-0.44, 0.44].forEach((zOff) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.26, 8), matStrut);
      strut.position.set(-2.34 - L_spl * 0.65, 0.13, zOff);
      strut.rotation.z = -0.32;
      chassisGroup.add(strut);
    });

    // Endplates sisi splitter
    [-W / 2 - 0.045, W / 2 + 0.045].forEach((zOff) => {
      const sep = new THREE.Mesh(new THREE.BoxGeometry(L_spl + 0.20, 0.12, 0.016), matSplitter);
      sep.position.set(-2.34 - L_spl / 2 + 0.08, 0.065, zOff);
      chassisGroup.add(sep);
    });
  }

  // Canards / Dive Planes (JINGGA TERANG supaya jelas berbeza daripada splitter & badan)
  if (p.canards > 0) {
    const levels = p.canards === 1 ? [0.23] : [0.20, 0.35];
    levels.forEach((yLvl, idx) => {
      [-1, 1].forEach((side) => {
        const canardGeo = new THREE.BoxGeometry(0.30 - idx * 0.04, 0.016, 0.14);
        const canard = new THREE.Mesh(canardGeo, matCanard);
        canard.position.set(-2.10 + idx * 0.05, yLvl, side * (W / 2 + 0.05));
        canard.rotation.z = 0.28;
        canard.rotation.y = side * 0.18;
        canard.castShadow = true;
        chassisGroup.add(canard);
      });
    });
  }

  // =========================================================================
  // 3. CONTROL SURFACE #2: REAR DIFFUSER & STRAKES (UNGU / MERAH JIKA STALL)
  // =========================================================================
  const L_diff = p.diffuserLength / 1000;
  const W_diff = 1.44;
  const thetaRad = (p.diffuserAngle * Math.PI) / 180;
  const diffRise = L_diff * Math.tan(thetaRad);

  const diffHyp = Math.sqrt(L_diff * L_diff + diffRise * diffRise);
  const diffRoof = new THREE.Mesh(new THREE.BoxGeometry(diffHyp, 0.02, W_diff), matDiffuser);
  const diffStart = 2.34 - L_diff;
  diffRoof.position.set(diffStart + L_diff / 2, 0.025 + diffRise / 2, 0);
  diffRoof.rotation.z = thetaRad;
  chassisGroup.add(diffRoof);

  const totalFins = p.diffuserStrakes + 2;
  for (let i = 0; i < totalFins; i++) {
    const frac = i / (totalFins - 1);
    const zPos = -W_diff / 2 + frac * W_diff;
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(L_diff, 0);
    finShape.lineTo(L_diff, Math.max(0.06, diffRise + 0.025));
    finShape.lineTo(0, 0.025);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.016, bevelEnabled: false });
    finGeo.translate(diffStart, 0.015, zPos - 0.008);
    const finMesh = new THREE.Mesh(finGeo, matDiffuser);
    chassisGroup.add(finMesh);
  }

  // =========================================================================
  // 4. CONTROL SURFACE #3: REAR WING (BIRU / HIJAU DRS / KUNING AIRBRAKE / MERAH STALL)
  // =========================================================================
  if (p.wingEnabled) {
    const span = p.wingSpan / 1000;
    const chord = p.wingChord / 1000;
    const wingH = p.wingHeight / 1000;
    const wingX = 2.18;
    const deckY = 0.78;
    const wingY = deckY + wingH;

    const wingGroup = new THREE.Group();
    wingGroup.position.set(wingX, wingY, 0);
    chassisGroup.add(wingGroup);

    const airfoilPts = generateInvertedAirfoil2D(p.wingProfile, chord, 28);
    const airfoilShape = new THREE.Shape(airfoilPts);
    const wingGeo = new THREE.ExtrudeGeometry(airfoilShape, { depth: span, bevelEnabled: false });
    wingGeo.translate(0, 0, -span / 2);

    const wingPivot = new THREE.Group();
    wingPivot.rotation.z = (aeroResult.components.wing.effAoA * Math.PI) / 180;
    const wingMesh = new THREE.Mesh(wingGeo, matWing);
    wingMesh.castShadow = true;
    wingPivot.add(wingMesh);
    wingGroup.add(wingPivot);

    // Endplates Kiri & Kanan (Gelap dengan jalur warna sayap)
    const epH = p.endplateSize === 'S' ? 0.14 : p.endplateSize === 'M' ? 0.24 : 0.34;
    const epL = chord * 1.35;
    [-span / 2 - 0.009, span / 2 + 0.009].forEach((zOff) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(epL, epH, 0.016), matTrimDark);
      ep.position.set(chord * 0.12, -epH * 0.15, zOff);
      ep.castShadow = true;
      wingGroup.add(ep);
    });

    // Swan-Neck Pylons
    [-0.32, 0.32].forEach((zOff) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.11, wingH + 0.05, 0.02), matStrut);
      pylon.position.set(wingX - chord * 0.1, deckY + wingH / 2, zOff);
      pylon.castShadow = true;
      chassisGroup.add(pylon);
    });
  }

  // =========================================================================
  // 5. EMPAT RODA & TAYAR SLICK GT3 + KALIPER BREK EMAS
  // =========================================================================
  const wheelRadius = 0.34;
  const wheelWidth = 0.31;
  const wheels = [];
  const wheelPositions = [
    [xFrontAxle, wheelRadius, -W / 2 + 0.15],
    [xFrontAxle, wheelRadius,  W / 2 - 0.15],
    [xRearAxle,  wheelRadius, -W / 2 + 0.15],
    [xRearAxle,  wheelRadius,  W / 2 - 0.15]
  ];

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 28), matTire);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    wGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.70, wheelRadius * 0.70, wheelWidth + 0.012, 20), matRim);
    rim.rotation.x = Math.PI / 2;
    wGroup.add(rim);

    // 6 Jejari Rim GT3
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelRadius * 1.32, 0.030, wheelWidth + 0.02), matBodyAccent);
      spoke.rotation.z = (s * Math.PI) / 6;
      wGroup.add(spoke);
    }

    root.add(wGroup);
    wheels.push(wGroup);

    // Kaliper brek statik (tidak berputar bersama roda)
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.08), matBrakeCaliper);
    caliper.position.set(wx + (wx < 0 ? 0.14 : -0.14), wy + 0.04, wz + (wz > 0 ? 0.11 : -0.11));
    root.add(caliper);
  });

  // =========================================================================
  // 6. VISUALISASI FIZIK 3D: GARISAN ARUS, PUSARAN, VEKTOR & CALLOUT BADGES 3D
  // =========================================================================
  const flowParticles = [];

  if (vizOptions.showStreamlines) {
    const streamGroup = new THREE.Group();
    const zOffsets = [-0.55, 0.0, 0.55];

    zOffsets.forEach((zOff) => {
      const upperPts = [
        new THREE.Vector3(-3.4, 0.35, zOff),
        new THREE.Vector3(-2.4, 0.45, zOff),
        new THREE.Vector3(-1.2, 0.85 + hMid, zOff),
        new THREE.Vector3(0.1, 1.38 + hMid, zOff),
        new THREE.Vector3(1.4, 1.05 + hMid, zOff),
        new THREE.Vector3(2.25, p.wingEnabled ? (0.85 + p.wingHeight / 1000 + hMid) : 0.90, zOff),
        new THREE.Vector3(3.6, p.wingEnabled ? (1.15 + p.wingHeight / 1000 + aeroResult.components.wing.cl * 0.18) : 0.85, zOff)
      ];
      const upperCurve = new THREE.CatmullRomCurve3(upperPts);
      const upperLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(upperCurve.getPoints(40)),
        new THREE.LineBasicMaterial({ color: 0x3B82F6, transparent: true, opacity: 0.48 })
      );
      streamGroup.add(upperLine);
      flowParticles.push({ curve: upperCurve, t: Math.random(), speed: 0.35 });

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
        new THREE.LineBasicMaterial({ color: lowerColor, transparent: true, opacity: 0.68 })
      );
      streamGroup.add(lowerLine);
      flowParticles.push({ curve: lowerCurve, t: Math.random(), speed: 0.48 });
    });

    if (p.wingEnabled && aeroResult.components.wing.cl > 0.15) {
      const span = p.wingSpan / 1000;
      const yTip = hMid + 0.80 + p.wingHeight / 1000;
      const rVort = 0.04 + Math.min(0.11, aeroResult.components.wing.cl * 0.055);
      [-span / 2, span / 2].forEach((zTip) => {
        const dir = zTip > 0 ? 1 : -1;
        const vPts = [];
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const x = 2.35 + u * 2.1;
          const ang = u * Math.PI * 6 * dir;
          const rad = rVort * (0.6 + u * 0.9);
          vPts.push(new THREE.Vector3(x, yTip + Math.sin(ang) * rad + u * 0.14, zTip + Math.cos(ang) * rad));
        }
        streamGroup.add(new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(vPts),
          new THREE.LineBasicMaterial({ color: 0x8B5CF6, transparent: true, opacity: 0.45 })
        ));
      });
    }

    const pGeo = new THREE.SphereGeometry(0.024, 8, 8);
    const pMat = new THREE.MeshBasicMaterial({ color: 0x0284C7 });
    flowParticles.forEach((fp) => {
      const m = new THREE.Mesh(pGeo, pMat);
      streamGroup.add(m);
      fp.mesh = m;
    });

    root.add(streamGroup);
  }

  // Penanda 3D CoG vs CoP, Vektor Daya & 3D FLOATING CALLOUT BADGES
  if (vizOptions.showVectors) {
    const vecGroup = new THREE.Group();

    const xCoG = xFrontAxle + (aeroResult.cogFromFrontPct / 100) * WB;
    const xCoP = xFrontAxle + (aeroResult.copFromFrontPct / 100) * WB;

    // Sfera CoG (Emas) & CoP (Sian / Merah)
    const cogMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xF59E0B, emissive: 0xD97706, emissiveIntensity: 0.5 })
    );
    cogMarker.position.set(xCoG, hMid + 1.38, 0);
    vecGroup.add(cogMarker);

    const copHex = aeroResult.aeroBalanceFrontPct > 53.5 ? '#EF4444' : '#06B6D4';
    const copMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 16),
      new THREE.MeshStandardMaterial({ color: copHex, emissive: copHex, emissiveIntensity: 0.5 })
    );
    copMarker.position.set(xCoP, hMid + 1.38, 0);
    vecGroup.add(copMarker);

    vecGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([cogMarker.position.clone(), copMarker.position.clone()]),
      new THREE.LineBasicMaterial({ color: 0x0F172A })
    ));

    // Anak Panah Vektor Downforce Hadapan & Belakang (Hijau)
    const scaleDF = 0.00038;
    const lenF = Math.max(0.22, Math.min(1.5, Math.abs(aeroResult.F_df_front) * scaleDF));
    const dirF = aeroResult.F_df_front >= 0 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);
    vecGroup.add(new THREE.ArrowHelper(dirF, new THREE.Vector3(xFrontAxle, 1.55, 0), lenF, 0x10B981, 0.16, 0.10));

    const lenR = Math.max(0.22, Math.min(1.5, Math.abs(aeroResult.F_df_rear) * scaleDF));
    const dirR = aeroResult.F_df_rear >= 0 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);
    vecGroup.add(new THREE.ArrowHelper(dirR, new THREE.Vector3(xRearAxle, 1.55, 0), lenR, 0x10B981, 0.16, 0.10));

    // Anak Panah Vektor Drag (Merah)
    const lenDrag = Math.max(0.32, Math.min(1.7, aeroResult.totalDrag * 0.00055));
    vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(2.45, 0.82, 0), lenDrag, 0xEF4444, 0.18, 0.11));

    // --- FLOATING 3D CALLOUT BADGES (VISUAL CUES TERUS PADA KERETA) ---
    // 1. Callout Front Aero (Splitter + Canards)
    const frontDF = aeroResult.components.splitter.df + aeroResult.components.canards.df;
    const frontTitle = aeroResult.components.splitter.choked ? 'FRONT AERO · CHOKED!' : 'FRONT SPLITTER + CANARDS';
    const frontSub = `${frontDF.toFixed(0)} N  (h=${aeroResult.hf_dyn_mm.toFixed(0)}mm)`;
    addCalloutWithLeader(
      vecGroup,
      new THREE.Vector3(-2.32, hMid + 0.12, 0.55),
      new THREE.Vector3(-2.75, hMid + 0.92, 1.15),
      frontTitle,
      frontSub,
      aeroResult.components.splitter.choked ? '#EF4444' : '#06B6D4'
    );

    // 2. Callout Imbangan CoG vs CoP di atas bumbung
    const balAccent = aeroResult.aeroBalanceFrontPct > 53.5 ? '#EF4444' : aeroResult.aeroBalanceFrontPct < 39.0 ? '#F59E0B' : '#10B981';
    addCalloutWithLeader(
      vecGroup,
      new THREE.Vector3((xCoG + xCoP) * 0.5, hMid + 1.44, 0),
      new THREE.Vector3(0.0, hMid + 1.98, 0),
      `AERO BALANCE: ${aeroResult.balanceVerdict.split(' (')[0].toUpperCase()}`,
      `${aeroResult.aeroBalanceFrontPct.toFixed(1)}% F · DF ${aeroResult.downforceKgf.toFixed(0)} kgf`,
      balAccent
    );

    // 3. Callout Rear Wing (dengan status DRS / Airbrake / Stall)
    if (p.wingEnabled) {
      const wingYTop = hMid + 0.80 + p.wingHeight / 1000;
      const wTitle = aeroResult.components.wing.stalled
        ? 'REAR WING · STALL!'
        : p.airbrakeActive
        ? 'REAR WING · AIRBRAKE'
        : p.drsActive
        ? 'REAR WING · DRS AKTIF'
        : `REAR WING (${aeroResult.components.wing.effAoA.toFixed(1)}°)`;
      const wSub = `${aeroResult.components.wing.df.toFixed(0)} N · CL ${aeroResult.components.wing.cl.toFixed(2)}`;
      const wHex = aeroResult.components.wing.stalled ? '#EF4444' : p.airbrakeActive ? '#F59E0B' : p.drsActive ? '#10B981' : '#2563EB';
      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3(2.20, wingYTop + 0.08, 0.45),
        new THREE.Vector3(2.55, wingYTop + 0.68, 1.10),
        wTitle,
        wSub,
        wHex
      );
    }

    // 4. Callout Rear Diffuser (dengan status Stall)
    const dTitle = aeroResult.components.diffuser.stalled
      ? `DIFFUSER ${p.diffuserAngle.toFixed(1)}° · STALL!`
      : `REAR DIFFUSER (${p.diffuserAngle.toFixed(1)}°)`;
    const dSub = `${aeroResult.components.diffuser.df.toFixed(0)} N · DRAG ${aeroResult.totalDrag.toFixed(0)} N`;
    addCalloutWithLeader(
      vecGroup,
      new THREE.Vector3(2.30, hMid + 0.14, -0.55),
      new THREE.Vector3(2.85, hMid + 0.55, -1.25),
      dTitle,
      dSub,
      aeroResult.components.diffuser.stalled ? '#EF4444' : '#8B5CF6'
    );

    root.add(vecGroup);
  }

  return { root, wheels, flowParticles };
}
