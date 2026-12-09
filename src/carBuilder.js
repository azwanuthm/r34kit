// Pembina Geometri 3D Parametrik Nissan Skyline GT-R (R34) GT3 + CAD Edge Lines + Visual Cues 3D
import * as THREE from 'three';
import { CAR_SPECS, WING_PROFILES } from './presets.js';

// Skala 3D: 1 unit Three.js = 1 meter (1000 mm)
// X: Hadapan (-2.30) ke Belakang (+2.30) | Y: Atas (+Y), Jalan Y=0 | Z: Kiri (-Z) ke Kanan (+Z)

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
 * Menambah garis tepi CAD (EdgesGeometry) supaya bentuk 3D sangat tajam seperti lukisan kejuruteraan
 */
function addCadEdges(mesh, thresholdDeg = 22, color = 0x334155, opacity = 0.72, clippingPlanes = []) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      clippingPlanes
    })
  );
  mesh.add(line);
}

/**
 * Mencipta 3D Floating Callout Badge (Canvas Sprite)
 */
function createCalloutSprite(title, subtitle, accentHex = '#2563EB', bgHex = 'rgba(15, 23, 42, 0.92)') {
  const canvas = document.createElement('canvas');
  canvas.width = 430;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');

  const r = 18;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, r);
  ctx.fill();

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(6, 6, 14, canvas.height - 12, [r, 0, 0, r]);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, r);
  ctx.stroke();

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 23px Inter, system-ui, sans-serif';
  ctx.fillText(title, 34, 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 29px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 34, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.16, 0.302, 1);
  sprite.renderOrder = 999;
  return sprite;
}

function addCalloutWithLeader(parent, anchorPos, labelPos, title, subtitle, accentHex, bgHex) {
  const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorPos, labelPos]);
  const lineMat = new THREE.LineBasicMaterial({ color: accentHex, transparent: true, opacity: 0.9 });
  parent.add(new THREE.Line(lineGeo, lineMat));

  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 10, 10),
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
  root.name = 'GTR_R34_GT3_Assembly';

  const W = 1.84;                             // Lebar R34 GT-R Widebody (m)
  const WB = CAR_SPECS.wheelbase_mm / 1000;   // 2.665 m (BNR34 rasmi)
  const xFrontAxle = -WB / 2;                 // -1.3325 m
  const xRearAxle = WB / 2;                   // +1.3325 m
  const wheelRadius = 0.335;                  // 670 mm diameter tayar
  const archRadius = 0.385;                   // Ruang gerbang roda (clearance kemas)

  const hf = aeroResult.hf_dyn_mm / 1000;
  const hr = aeroResult.hr_dyn_mm / 1000;
  const pitchRad = Math.atan2(hr - hf, WB);
  const hMid = (hf + hr) * 0.5;

  // =========================================================================
  // PALET WARNA: BADAN STATIK PUTIH-PERAK CAD VS CONTROL SURFACES KONTRAS TINGGI
  // =========================================================================
  const isGhost = vizOptions.transparentBody !== false; // Lalai: Badan Lutsinar (X-Ray) supaya Diffuser & Splitter jelas

  const matBodyStatic = new THREE.MeshStandardMaterial({
    color: isGhost ? 0xCBD5E1 : 0xE2E8F0,
    metalness: isGhost ? 0.10 : 0.22,
    roughness: isGhost ? 0.25 : 0.30,
    transparent: isGhost,
    opacity: isGhost ? 0.24 : 1.0,
    depthWrite: !isGhost,
    clippingPlanes,
    clipShadows: !isGhost
  });
  const matTrimDark = new THREE.MeshStandardMaterial({
    color: 0x1E293B,
    metalness: 0.18,
    roughness: 0.60,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1.0,
    depthWrite: !isGhost,
    clippingPlanes
  });
  const matInnerTub = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.7,
    transparent: isGhost,
    opacity: isGhost ? 0.08 : 1.0,
    depthWrite: !isGhost,
    clippingPlanes
  });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0x0F172A,
    metalness: 0.80,
    roughness: 0.10,
    transparent: true,
    opacity: isGhost ? 0.26 : 0.88,
    depthWrite: !isGhost,
    clippingPlanes
  });
  const matTire = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.88,
    metalness: 0.05,
    clippingPlanes
  });
  const matRim = new THREE.MeshStandardMaterial({
    color: 0xCBD5E1,
    metalness: 0.72,
    roughness: 0.22,
    clippingPlanes
  });
  const matBrakeCaliper = new THREE.MeshStandardMaterial({
    color: 0xF59E0B,
    metalness: 0.45,
    roughness: 0.30,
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
    emissive: 0xE0F2FE,
    emissiveIntensity: 1.0,
    roughness: 0.12,
    clippingPlanes
  });
  const matStrut = new THREE.MeshStandardMaterial({
    color: 0x64748B,
    metalness: 0.82,
    roughness: 0.22,
    clippingPlanes
  });

  // WARNA CONTROL SURFACES
  const colSplitter = aeroResult.components.splitter.choked ? 0xEF4444 : 0x06B6D4;
  const colCanard = 0xF97316;
  const colDiffuser = aeroResult.components.diffuser.stalled ? 0xEF4444 : 0x8B5CF6;
  const colWing = aeroResult.components.wing.stalled
    ? 0xEF4444
    : p.airbrakeActive
    ? 0xF59E0B
    : p.drsActive
    ? 0x10B981
    : 0x2563EB;

  const matSplitter = new THREE.MeshStandardMaterial({ color: colSplitter, metalness: 0.18, roughness: 0.32, clippingPlanes, clipShadows: true });
  const matCanard = new THREE.MeshStandardMaterial({ color: colCanard, metalness: 0.15, roughness: 0.35, clippingPlanes, clipShadows: true });
  const matDiffuser = new THREE.MeshStandardMaterial({ color: colDiffuser, metalness: 0.18, roughness: 0.35, side: THREE.DoubleSide, clippingPlanes });
  const matWing = new THREE.MeshStandardMaterial({ color: colWing, metalness: 0.20, roughness: 0.28, clippingPlanes, clipShadows: true });

  const chassisGroup = new THREE.Group();
  chassisGroup.position.set(0, hMid, 0);
  chassisGroup.rotation.z = pitchRad;
  root.add(chassisGroup);

  // =========================================================================
  // 1. BADAN NISSAN SKYLINE GT-R (R34) — SILUET 3-BOX COUPE + WHEEL ARCH CUTOUTS
  // =========================================================================
  // Y pusat roda relatif kepada chassisGroup
  const axleYLocal = wheelRadius - hMid;

  // 1A. Lower Body dengan potongan gerbang roda (wheel arch cutouts) yang bersih!
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.30, 0.05);
  lowerShape.lineTo(-2.34, 0.16);    // Bibir bawah bampar hadapan R34
  lowerShape.lineTo(-2.32, 0.44);    // Muncung hadapan tegak ikonik R34
  lowerShape.lineTo(-2.22, 0.56);    // Hujung bonet hadapan
  lowerShape.lineTo(-1.02, 0.72);    // Bonet panjang rata R34 ke pangkal cermin
  lowerShape.lineTo(1.56, 0.75);     // Garis bahu (beltline) rata & tajam
  lowerShape.lineTo(2.26, 0.76);     // Dek bonet belakang rata (notchback R34!)
  lowerShape.lineTo(2.33, 0.62);     // Atas bampar belakang
  lowerShape.lineTo(2.30, 0.16);     // Bawah bampar belakang

  // Potongan ruang Diffuser di belakang
  const diffStartX = Math.max(xRearAxle + archRadius + 0.04, 2.30 - p.diffuserLength / 1000);
  lowerShape.lineTo(diffStartX, 0.04);

  // Potongan gerbang roda BELAKANG (absarc dari kanan ke kiri)
  lowerShape.lineTo(xRearAxle + archRadius, 0.04);
  lowerShape.absarc(xRearAxle, axleYLocal, archRadius, 0, Math.PI, false);
  lowerShape.lineTo(xRearAxle - archRadius, 0.04);

  // Side sill antara roda belakang & hadapan
  lowerShape.lineTo(xFrontAxle + archRadius, 0.04);

  // Potongan gerbang roda HADAPAN (absarc dari kanan ke kiri)
  lowerShape.absarc(xFrontAxle, axleYLocal, archRadius, 0, Math.PI, false);
  lowerShape.lineTo(xFrontAxle - archRadius, 0.04);

  lowerShape.lineTo(-2.30, 0.05);
  lowerShape.closePath();

  const lowerW = W - 0.10;
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: lowerW,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2
  });
  lowerGeo.translate(0, 0, -lowerW / 2);
  const lowerMesh = new THREE.Mesh(lowerGeo, matBodyStatic);
  lowerMesh.castShadow = !isGhost;
  lowerMesh.receiveShadow = true;
  addCadEdges(lowerMesh, 20, 0x334155, 0.75, clippingPlanes);
  chassisGroup.add(lowerMesh);

  // 1B. Teras Dalaman (Inner Chassis Tub) supaya ruang tayar tidak tembus ke sebelah sana
  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.62, W - 0.72), matInnerTub);
  innerTub.position.set(0.0, 0.36, 0);
  chassisGroup.add(innerTub);

  // 1C. Kabin / Greenhouse R34 (Tumblehome realistik dengan bumbung rata & C-pillar tajam)
  const cabinW = W - 0.44;
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.02, 0.69);
  cabinShape.lineTo(-0.34, 1.22);    // A-pillar R34
  cabinShape.lineTo(0.60, 1.22);     // Bumbung rata R34
  cabinShape.lineTo(1.52, 0.74);     // C-pillar landai ke dek bonet
  cabinShape.lineTo(-1.02, 0.69);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinW,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  cabinGeo.translate(0, 0, -cabinW / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, matBodyStatic);
  cabinMesh.castShadow = !isGhost;
  addCadEdges(cabinMesh, 22, 0x334155, 0.75, clippingPlanes);
  chassisGroup.add(cabinMesh);

  // Kaca Kabin (Cermin Hadapan, Belakang & Tingkap Sisi)
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-0.92, 0.74);
  glassShape.lineTo(-0.32, 1.18);
  glassShape.lineTo(0.56, 1.18);
  glassShape.lineTo(1.40, 0.77);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: cabinW + 0.04,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1
  });
  glassGeo.translate(0, 0, -(cabinW + 0.04) / 2);
  const glassMesh = new THREE.Mesh(glassGeo, matGlass);
  addCadEdges(glassMesh, 25, 0x64748B, 0.55, clippingPlanes);
  chassisGroup.add(glassMesh);

  // B-Pillar pemisah tingkap sisi R34 (kiri & kanan)
  [-cabinW / 2 - 0.04, cabinW / 2 + 0.04].forEach((zOff) => {
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.02), matBodyStatic);
    bPillar.position.set(0.34, 0.97, zOff);
    bPillar.rotation.z = -0.14;
    addCadEdges(bPillar, 20, 0x334155, 0.7, clippingPlanes);
    chassisGroup.add(bPillar);
  });

  // Bumbung atas R34
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.035, cabinW + 0.02), matBodyStatic);
  roofCap.position.set(0.13, 1.23, 0);
  addCadEdges(roofCap, 20, 0x334155, 0.7, clippingPlanes);
  chassisGroup.add(roofCap);

  // 1D. Perincian Ikonik Skyline GT-R R34 (NACA Hood Duct, Intercooler, Lampu Segi Empat, Quad Taillights)
  // Liang udara NACA pada bonet hadapan R34
  const nacaDuct = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.16), matTrimDark);
  nacaDuct.position.set(-1.68, 0.65, -0.34);
  nacaDuct.rotation.z = -0.12;
  addCadEdges(nacaDuct, 20, 0x0F172A, 0.8, clippingPlanes);
  chassisGroup.add(nacaDuct);

  // Jeriji Hadapan Atas & Bukaan Intercooler Besar R34
  const grilleTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.72), matTrimDark);
  grilleTop.position.set(-2.34, 0.42, 0);
  addCadEdges(grilleTop, 20, 0x0F172A, 0.8, clippingPlanes);
  chassisGroup.add(grilleTop);

  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 1.08), matTrimDark);
  intercooler.position.set(-2.35, 0.21, 0);
  addCadEdges(intercooler, 20, 0x0F172A, 0.8, clippingPlanes);
  chassisGroup.add(intercooler);

  // Lampu Hadapan Segi Empat Ikonik R34
  [-0.64, 0.64].forEach((zOff) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.34), matHeadlight);
    hl.position.set(-2.30, 0.44, zOff);
    addCadEdges(hl, 20, 0x334155, 0.8, clippingPlanes);
    chassisGroup.add(hl);
  });

  // Cermin Sisi R34
  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.15), matBodyStatic);
    mirror.position.set(-0.70, 0.82, side * (cabinW / 2 + 0.14));
    addCadEdges(mirror, 20, 0x334155, 0.75, clippingPlanes);
    chassisGroup.add(mirror);
  });

  // Panel Belakang & 4 Lampu Bulat Berkembar Ikonik Skyline R34 (luar besar, dalam kecil)
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, W - 0.18), matTrimDark);
  rearPanel.position.set(2.34, 0.56, 0);
  chassisGroup.add(rearPanel);

  [-0.70, -0.49, 0.49, 0.70].forEach((zOff, idx) => {
    const r = (idx === 0 || idx === 3) ? 0.080 : 0.060;
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 20), matTaillight);
    tl.rotation.z = Math.PI / 2;
    tl.position.set(2.36, 0.56, zOff);
    chassisGroup.add(tl);
  });

  // Ekzos Besar Tunggal/Kembar di Kiri Belakang R34
  [-0.68, -0.56].forEach((zOff) => {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.14, 14), matStrut);
    ex.rotation.z = Math.PI / 2;
    ex.position.set(2.33, 0.16, zOff);
    chassisGroup.add(ex);
  });

  // Side Skirts GT3
  [-W / 2 + 0.02, W / 2 - 0.02].forEach((zOff) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.06), matTrimDark);
    skirt.position.set(0, 0.05, zOff);
    addCadEdges(skirt, 20, 0x0F172A, 0.7, clippingPlanes);
    chassisGroup.add(skirt);
  });

  // Lantai Rata Bawah
  const flatFloor = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.02, W - 0.22), matTrimDark);
  flatFloor.position.set(-0.2, 0.02, 0);
  chassisGroup.add(flatFloor);

  // =========================================================================
  // 2. CONTROL SURFACE #1: FRONT SPLITTER (SIAN) & CANARDS (JINGGA)
  // =========================================================================
  const L_spl = p.splitterLength / 1000;
  if (L_spl > 0.005) {
    const splGeo = new THREE.BoxGeometry(L_spl + 0.26, 0.022, W + 0.08);
    const splMesh = new THREE.Mesh(splGeo, matSplitter);
    splMesh.position.set(-2.33 - L_spl / 2 + 0.12, 0.018, 0);
    splMesh.castShadow = true;
    addCadEdges(splMesh, 20, 0x0F172A, 0.85, clippingPlanes);
    chassisGroup.add(splMesh);

    [-0.44, 0.44].forEach((zOff) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.24, 8), matStrut);
      strut.position.set(-2.33 - L_spl * 0.65, 0.12, zOff);
      strut.rotation.z = -0.32;
      chassisGroup.add(strut);
    });

    [-W / 2 - 0.045, W / 2 + 0.045].forEach((zOff) => {
      const sep = new THREE.Mesh(new THREE.BoxGeometry(L_spl + 0.18, 0.11, 0.016), matSplitter);
      sep.position.set(-2.33 - L_spl / 2 + 0.08, 0.062, zOff);
      addCadEdges(sep, 20, 0x0F172A, 0.85, clippingPlanes);
      chassisGroup.add(sep);
    });
  }

  if (p.canards > 0) {
    const levels = p.canards === 1 ? [0.22] : [0.19, 0.33];
    levels.forEach((yLvl, idx) => {
      [-1, 1].forEach((side) => {
        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.28 - idx * 0.04, 0.016, 0.14), matCanard);
        canard.position.set(-2.12 + idx * 0.05, yLvl, side * (W / 2 + 0.045));
        canard.rotation.z = 0.28;
        canard.rotation.y = side * 0.18;
        canard.castShadow = true;
        addCadEdges(canard, 20, 0x0F172A, 0.85, clippingPlanes);
        chassisGroup.add(canard);
      });
    });
  }

  // =========================================================================
  // 3. CONTROL SURFACE #2: REAR DIFFUSER & STRAKES (UNGU / MERAH STALL)
  // =========================================================================
  const L_diff = p.diffuserLength / 1000;
  const W_diff = 1.38;
  const thetaRad = (p.diffuserAngle * Math.PI) / 180;
  const diffRise = L_diff * Math.tan(thetaRad);

  const diffHyp = Math.sqrt(L_diff * L_diff + diffRise * diffRise);
  const diffRoof = new THREE.Mesh(new THREE.BoxGeometry(diffHyp, 0.02, W_diff), matDiffuser);
  const diffStart = 2.33 - L_diff;
  diffRoof.position.set(diffStart + L_diff / 2, 0.028 + diffRise / 2, 0);
  diffRoof.rotation.z = thetaRad;
  addCadEdges(diffRoof, 20, 0x0F172A, 0.8, clippingPlanes);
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
    finGeo.translate(diffStart, 0.016, zPos - 0.008);
    const finMesh = new THREE.Mesh(finGeo, matDiffuser);
    addCadEdges(finMesh, 20, 0x0F172A, 0.8, clippingPlanes);
    chassisGroup.add(finMesh);
  }

  // =========================================================================
  // 4. CONTROL SURFACE #3: REAR WING (BIRU / HIJAU DRS / KUNING AIRBRAKE / MERAH STALL)
  // =========================================================================
  if (p.wingEnabled) {
    const span = p.wingSpan / 1000;
    const chord = p.wingChord / 1000;
    const wingH = p.wingHeight / 1000;
    const wingX = 2.16;
    const deckY = 0.76;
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
    addCadEdges(wingMesh, 25, 0x0F172A, 0.85, clippingPlanes);
    wingPivot.add(wingMesh);
    wingGroup.add(wingPivot);

    const epH = p.endplateSize === 'S' ? 0.14 : p.endplateSize === 'M' ? 0.24 : 0.34;
    const epL = chord * 1.35;
    [-span / 2 - 0.009, span / 2 + 0.009].forEach((zOff) => {
      const matEndplateSolid = new THREE.MeshStandardMaterial({ color: 0x1E293B, metalness: 0.22, roughness: 0.45, clippingPlanes });
      const ep = new THREE.Mesh(new THREE.BoxGeometry(epL, epH, 0.016), matEndplateSolid);
      ep.position.set(chord * 0.12, -epH * 0.15, zOff);
      ep.castShadow = true;
      addCadEdges(ep, 20, 0x0F172A, 0.8, clippingPlanes);
      wingGroup.add(ep);
    });

    [-0.36, 0.36].forEach((zOff) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.11, wingH + 0.04, 0.02), matStrut);
      pylon.position.set(wingX - chord * 0.1, deckY + wingH / 2, zOff);
      pylon.castShadow = true;
      addCadEdges(pylon, 20, 0x0F172A, 0.75, clippingPlanes);
      chassisGroup.add(pylon);
    });
  }

  // =========================================================================
  // 5. EMPAT RODA & TAYAR SLICK GT3 (DUDUK TEPAT DALAM GERBANG RODA)
  // =========================================================================
  const wheelWidth = 0.29;
  const wheels = [];
  const wheelPositions = [
    [xFrontAxle, wheelRadius, -W / 2 + 0.16],
    [xFrontAxle, wheelRadius,  W / 2 - 0.16],
    [xRearAxle,  wheelRadius, -W / 2 + 0.16],
    [xRearAxle,  wheelRadius,  W / 2 - 0.16]
  ];

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 28), matTire);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    addCadEdges(tire, 35, 0x334155, 0.45, clippingPlanes);
    wGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.70, wheelRadius * 0.70, wheelWidth + 0.01, 20), matRim);
    rim.rotation.x = Math.PI / 2;
    wGroup.add(rim);

    // 6 Jejari Rim Ikonik R34 (Nismo LMGT4 / TE37 style)
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelRadius * 1.32, 0.036, wheelWidth + 0.018), matTrimDark);
      spoke.rotation.z = (s * Math.PI) / 6;
      wGroup.add(spoke);
    }

    root.add(wGroup);
    wheels.push(wGroup);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.07), matBrakeCaliper);
    caliper.position.set(wx + (wx < 0 ? 0.13 : -0.13), wy + 0.04, wz + (wz > 0 ? 0.10 : -0.10));
    root.add(caliper);
  });

  // =========================================================================
  // 6. VISUALISASI FIZIK 3D: GARISAN ARUS, PUSARAN, VEKTOR & CALLOUT BADGES (TIADA PERTINDIHAN)
  // =========================================================================
  const flowParticles = [];

  if (vizOptions.showStreamlines) {
    const streamGroup = new THREE.Group();
    const zOffsets = [-0.52, 0.0, 0.52];

    zOffsets.forEach((zOff) => {
      const upperPts = [
        new THREE.Vector3(-3.3, 0.35, zOff),
        new THREE.Vector3(-2.35, 0.46, zOff),
        new THREE.Vector3(-1.15, 0.84 + hMid, zOff),
        new THREE.Vector3(0.1, 1.36 + hMid, zOff),
        new THREE.Vector3(1.4, 1.02 + hMid, zOff),
        new THREE.Vector3(2.2, p.wingEnabled ? (0.84 + p.wingHeight / 1000 + hMid) : 0.88, zOff),
        new THREE.Vector3(3.5, p.wingEnabled ? (1.14 + p.wingHeight / 1000 + aeroResult.components.wing.cl * 0.18) : 0.82, zOff)
      ];
      const upperCurve = new THREE.CatmullRomCurve3(upperPts);
      streamGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(upperCurve.getPoints(40)),
        new THREE.LineBasicMaterial({ color: 0x3B82F6, transparent: true, opacity: 0.45 })
      ));
      flowParticles.push({ curve: upperCurve, t: Math.random(), speed: 0.35 });

      const diffExitY = hr + (p.diffuserLength / 1000) * Math.tan(thetaRad) * 0.65;
      const lowerPts = [
        new THREE.Vector3(-3.3, 0.08, zOff * 0.72),
        new THREE.Vector3(-2.3, hf * 0.55, zOff * 0.72),
        new THREE.Vector3(0.0, hMid * 0.55, zOff * 0.72),
        new THREE.Vector3(1.6, hr * 0.65, zOff * 0.72),
        new THREE.Vector3(2.4, Math.max(0.12, diffExitY), zOff * 0.72),
        new THREE.Vector3(3.5, Math.max(0.22, diffExitY + (aeroResult.components.diffuser.stalled ? 0.02 : 0.25)), zOff * 0.72)
      ];
      const lowerCurve = new THREE.CatmullRomCurve3(lowerPts);
      const lowerColor = aeroResult.components.diffuser.stalled ? 0xEF4444 : 0x06B6D4;
      streamGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(lowerCurve.getPoints(36)),
        new THREE.LineBasicMaterial({ color: lowerColor, transparent: true, opacity: 0.65 })
      ));
      flowParticles.push({ curve: lowerCurve, t: Math.random(), speed: 0.48 });
    });

    if (p.wingEnabled && aeroResult.components.wing.cl > 0.15) {
      const span = p.wingSpan / 1000;
      const yTip = hMid + 0.78 + p.wingHeight / 1000;
      const rVort = 0.04 + Math.min(0.11, aeroResult.components.wing.cl * 0.055);
      [-span / 2, span / 2].forEach((zTip) => {
        const dir = zTip > 0 ? 1 : -1;
        const vPts = [];
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const x = 2.32 + u * 2.0;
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

  // Penanda 3D CoG vs CoP, Vektor Daya & 4 Callout Badges yang terpisah kemas
  if (vizOptions.showVectors) {
    const vecGroup = new THREE.Group();

    const xCoG = xFrontAxle + (aeroResult.cogFromFrontPct / 100) * WB;
    const xCoP = xFrontAxle + (aeroResult.copFromFrontPct / 100) * WB;

    const cogMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xF59E0B, emissive: 0xD97706, emissiveIntensity: 0.5 })
    );
    cogMarker.position.set(xCoG, hMid + 1.36, 0);
    vecGroup.add(cogMarker);

    const copHex = (!aeroResult.aeroBalanceValid || aeroResult.aeroBalanceFrontPct > 53.5) ? '#EF4444' : '#06B6D4';
    const copMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 16, 16),
      new THREE.MeshStandardMaterial({ color: copHex, emissive: copHex, emissiveIntensity: 0.5 })
    );
    copMarker.position.set(xCoP, hMid + 1.36, 0);
    vecGroup.add(copMarker);

    vecGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([cogMarker.position.clone(), copMarker.position.clone()]),
      new THREE.LineBasicMaterial({ color: 0x0F172A })
    ));

    // Vektor Downforce & Drag
    const scaleDF = 0.00038;
    const lenF = Math.max(0.22, Math.min(1.45, Math.abs(aeroResult.F_df_front) * scaleDF));
    vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, aeroResult.F_df_front >= 0 ? -1 : 1, 0), new THREE.Vector3(xFrontAxle, 1.50, 0), lenF, 0x10B981, 0.15, 0.09));

    const lenR = Math.max(0.22, Math.min(1.45, Math.abs(aeroResult.F_df_rear) * scaleDF));
    vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, aeroResult.F_df_rear >= 0 ? -1 : 1, 0), new THREE.Vector3(xRearAxle, 1.50, 0), lenR, 0x10B981, 0.15, 0.09));

    const lenDrag = Math.max(0.30, Math.min(1.65, aeroResult.totalDrag * 0.00055));
    vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(2.42, 0.78, 0), lenDrag, 0xEF4444, 0.17, 0.10));

    // 1. Callout Front Aero (Kiri Hadapan)
    const frontDF = aeroResult.components.splitter.df + aeroResult.components.canards.df;
    addCalloutWithLeader(
      vecGroup,
      new THREE.Vector3(-2.30, hMid + 0.12, 0.65),
      new THREE.Vector3(-2.85, hMid + 0.85, 1.25),
      aeroResult.components.splitter.choked ? 'FRONT AERO · CHOKED!' : 'FRONT SPLITTER + CANARDS',
      `${frontDF.toFixed(0)} N  (h=${aeroResult.hf_dyn_mm.toFixed(0)}mm)`,
      aeroResult.components.splitter.choked ? '#EF4444' : '#06B6D4'
    );

    // 2. Callout Aero Balance (Atas Bumbung Tengah)
    const balAccent = aeroResult.status === 'danger' ? '#EF4444' : aeroResult.status === 'warn' ? '#F59E0B' : '#10B981';
    addCalloutWithLeader(
      vecGroup,
      new THREE.Vector3((xCoG + xCoP) * 0.5, hMid + 1.42, 0),
      new THREE.Vector3(-0.15, hMid + 2.02, 0),
      `AERO: ${aeroResult.balanceVerdict.split(' (')[0].toUpperCase()}`,
      `${aeroResult.aeroBalanceLabel} · DF ${aeroResult.downforceKgf.toFixed(0)} kgf`,
      balAccent
    );

    // 3. Callout Rear Wing (Atas Belakang Kanan — Jauh daripada Diffuser!)
    if (p.wingEnabled) {
      const wingYTop = hMid + 0.78 + p.wingHeight / 1000;
      const wTitle = aeroResult.components.wing.stalled
        ? 'REAR WING · STALL!'
        : p.airbrakeActive
        ? 'REAR WING · AIRBRAKE'
        : p.drsActive
        ? 'REAR WING · DRS AKTIF'
        : `REAR WING (${aeroResult.components.wing.effAoA.toFixed(1)}°)`;
      const wHex = aeroResult.components.wing.stalled ? '#EF4444' : p.airbrakeActive ? '#F59E0B' : p.drsActive ? '#10B981' : '#2563EB';
      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3(2.18, wingYTop + 0.08, -0.55),
        new THREE.Vector3(2.25, wingYTop + 0.88, -1.35),
        wTitle,
        `${aeroResult.components.wing.df.toFixed(0)} N · CL ${aeroResult.components.wing.cl.toFixed(2)}`,
        wHex
      );
    }

    // 4. Callout Rear Diffuser (Bawah Belakang — Sisi Kanan Bawah supaya 100% tidak bertindih!)
    addCalloutWithLeader(
      vecGroup,
      new THREE.Vector3(2.30, hMid + 0.14, 0.55),
      new THREE.Vector3(2.95, hMid + 0.42, 1.35),
      aeroResult.components.diffuser.stalled ? `DIFFUSER ${p.diffuserAngle.toFixed(1)}° · STALL!` : `REAR DIFFUSER (${p.diffuserAngle.toFixed(1)}°)`,
      `${aeroResult.components.diffuser.df.toFixed(0)} N · DRAG ${aeroResult.totalDrag.toFixed(0)} N`,
      aeroResult.components.diffuser.stalled ? '#EF4444' : '#8B5CF6'
    );

    root.add(vecGroup);
  }

  return { root, wheels, flowParticles };
}
