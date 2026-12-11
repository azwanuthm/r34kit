// Pembina Geometri 3D Parametrik BNR34 GT3 v19 + Visualisasi Dinamik Pemanduan Kontekstual (Gaya aero-ebon)
import * as THREE from 'three';
import { CAR_SPECS, WING_PROFILES } from './presets.js';

// Skala 3D: 1 unit Three.js = 1 meter (1000 mm)
// X: Hadapan (-2.30) ke Belakang (+2.30) | Y: Atas (+Y), Jalan Y=0 | Z: Kanan (-Z) ke Kiri (+Z)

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

function addCadEdges(mesh, thresholdDeg = 22, color = 0x334155, opacity = 0.72, clippingPlanes = []) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, clippingPlanes })
  );
  mesh.add(line);
}

function createCalloutSprite(title, subtitle, accentHex = '#2563EB', bgHex = 'rgba(15, 23, 42, 0.92)') {
  const canvas = document.createElement('canvas');
  canvas.width = 450;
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
  ctx.font = 'bold 22px Inter, system-ui, sans-serif';
  ctx.fillText(title, 34, 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 34, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.22, 0.304, 1);
  sprite.renderOrder = 999;
  return sprite;
}

function addCalloutWithLeader(parent, anchorPos, labelPos, title, subtitle, accentHex, bgHex) {
  const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorPos, labelPos]);
  const lineMat = new THREE.LineBasicMaterial({ color: accentHex, transparent: true, opacity: 0.9 });
  parent.add(new THREE.Line(lineGeo, lineMat));

  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 10, 10),
    new THREE.MeshBasicMaterial({ color: accentHex })
  );
  dot.position.copy(anchorPos);
  parent.add(dot);

  const sprite = createCalloutSprite(title, subtitle, accentHex, bgHex);
  sprite.position.copy(labelPos);
  parent.add(sprite);
}


/**
 * Membina Siluet Hologram "Ghost Car" Minimalis untuk Ramalan Posisi & Sudut Gelincir (β) di Tab 4.
 * Sengaja dibuat bersih tanpa garisan dalaman/jejari rim supaya tidak berserabut dengan kereta utama.
 */
function buildGhostCarSilhouette(p, accentHex, xCoGLocal, clippingPlanes, visualSteerRad = 0, visualRollRad = 0, pitchRad = 0, hMid = 0.06) {
  const ghostRoot = new THREE.Group();
  const W = 1.84;
  const WB = CAR_SPECS.wheelbase_mm / 1000;
  const xFrontAxle = -WB / 2;
  const xRearAxle = WB / 2;
  const wheelRadius = 0.335;

  // Offset dalaman supaya pusat putaran ghostRoot jatuh TEPAT pada CoG kereta!
  const carFrame = new THREE.Group();
  carFrame.position.set(-xCoGLocal, 0, 0);
  ghostRoot.add(carFrame);

  // Jasad tersuspensi Ghost Car (ikut ride height, pitch & olengan roll casis!)
  const sprungWrap = new THREE.Group();
  sprungWrap.position.set(0, hMid, 0);
  sprungWrap.rotation.z = pitchRad;
  sprungWrap.rotation.x = visualRollRad;
  carFrame.add(sprungWrap);

  const matHolo = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    clippingPlanes
  });

  const matHoloEdge = new THREE.LineBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.72,
    clippingPlanes
  });

  const matHoloWheel = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    clippingPlanes
  });

  // 1. Cangkerang Badan Ringkas BNR34
  const shellShape = new THREE.Shape();
  shellShape.moveTo(-2.30, 0.06);
  shellShape.lineTo(-2.34, 0.44);
  shellShape.lineTo(-2.22, 0.56);
  shellShape.lineTo(-1.02, 0.72);
  shellShape.lineTo(1.56, 0.75);
  shellShape.lineTo(2.26, 0.76);
  shellShape.lineTo(2.33, 0.60);
  shellShape.lineTo(2.30, 0.08);
  shellShape.closePath();

  const shellW = W - 0.12;
  const shellGeo = new THREE.ExtrudeGeometry(shellShape, { depth: shellW, bevelEnabled: false });
  shellGeo.translate(0, 0, -shellW / 2);
  const shellMesh = new THREE.Mesh(shellGeo, matHolo);
  shellMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(shellGeo, 30), matHoloEdge));
  sprungWrap.add(shellMesh);

  // 2. Siluet Kabin BNR34
  const cabW = W - 0.46;
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-1.02, 0.72);
  cabShape.lineTo(-0.34, 1.22);
  cabShape.lineTo(0.60, 1.22);
  cabShape.lineTo(1.52, 0.75);
  cabShape.closePath();
  const cabGeo = new THREE.ExtrudeGeometry(cabShape, { depth: cabW, bevelEnabled: false });
  cabGeo.translate(0, 0, -cabW / 2);
  const cabMesh = new THREE.Mesh(cabGeo, matHolo);
  cabMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(cabGeo, 30), matHoloEdge));
  sprungWrap.add(cabMesh);

  // 3. Siluet Sayap Belakang (jika dipasang)
  if (p.wingEnabled) {
    const span = p.wingSpan / 1000;
    const chord = p.wingChord / 1000;
    const wingH = p.wingHeight / 1000;
    const wingPlate = new THREE.Mesh(new THREE.BoxGeometry(chord, 0.035, span), matHolo);
    wingPlate.position.set(2.16, 0.78 + wingH, 0);
    wingPlate.add(new THREE.LineSegments(new THREE.EdgesGeometry(wingPlate.geometry, 25), matHoloEdge));
    sprungWrap.add(wingPlate);
  }

  // 4. Empat Silinder Roda Minimalis (Roda hadapan MEMBELOK mengikut sudut stereng visualSteerRad!)
  const wGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.27, 20);
  [
    { x: xFrontAxle, z:  W / 2 - 0.16, front: true },
    { x: xFrontAxle, z: -W / 2 + 0.16, front: true },
    { x: xRearAxle,  z:  W / 2 - 0.16, front: false },
    { x: xRearAxle,  z: -W / 2 + 0.16, front: false }
  ].forEach(({ x, z, front }) => {
    const wHolder = new THREE.Group();
    wHolder.position.set(x, wheelRadius, z);
    if (front) wHolder.rotation.y = visualSteerRad;
    const wm = new THREE.Mesh(wGeo, matHoloWheel);
    wm.rotation.x = Math.PI / 2;
    wm.add(new THREE.LineSegments(new THREE.EdgesGeometry(wGeo, 35), matHoloEdge));
    wHolder.add(wm);
    carFrame.add(wHolder);
  });

  // 5. Titik CoG Hologram di pusat putaran ghostRoot
  const ghostCogDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 12, 12),
    new THREE.MeshBasicMaterial({ color: accentHex })
  );
  ghostCogDot.position.set(0, 0.45, 0);
  ghostRoot.add(ghostCogDot);

  return ghostRoot;
}

/**
 * Melukis anak panah melengkung (Yaw/Spin Arc) mengelilingi Ghost Car semasa Oversteer / Spin-Out
 */
function buildYawSpinArc(radius, colorHex, intensity) {
  const grp = new THREE.Group();
  const arcSpan = Math.PI * (0.45 + 0.45 * intensity); // 80° hingga 160° lengkung putaran
  const startAng = -0.35; // bermula dari belakang-kanan menuju kiri-hadapan (putaran CCW ke dalam selekoh kiri)
  const pts = [];
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const a = startAng + (i / segs) * arcSpan;
    // Dalam Three.js, sudut positif dari +X ke -Z ialah CW; dari -X ke +Z (pusing kiri) ialah -cos(a), +sin(a)
    pts.push(new THREE.Vector3(-Math.cos(a) * radius, 0.88, Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.036, 8, false),
    new THREE.MeshBasicMaterial({ color: colorHex })
  );
  grp.add(tube);

  // Kepala anak panah pada hujung lengkung putaran
  const pEnd = pts[pts.length - 1];
  const pPrev = pts[pts.length - 2];
  const dir = pEnd.clone().sub(pPrev).normalize();
  grp.add(new THREE.ArrowHelper(dir, pEnd.clone().sub(dir.clone().multiplyScalar(0.25)), 0.55, colorHex, 0.28, 0.18));
  return grp;
}

export function buildCarAssembly(aeroResult, vizOptions, clippingPlanes) {
  const p = aeroResult.params;
  const dyn = aeroResult.dynamics4W;
  const isDynamicTab = vizOptions.activeTab === 'dynamic';
  const isChassisTab = vizOptions.activeTab === 'chassis';
  const isWindTunnelTab = vizOptions.activeTab === 'kit' || vizOptions.activeTab === 'circuit';
  const showLabels = vizOptions.showLabels !== false;
  const showGhostCar = vizOptions.showGhostCar !== false;

  const root = new THREE.Group();
  root.name = 'GTR_R34_GT3_Assembly';

  // Petunjuk visual permukaan litar basah (kilauan biru-kelabu lutsinar di atas asfalt)
  if (p.trackSurface === 'wet') {
    const wetSheen = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0EA5E9,
        roughness: 0.14,
        metalness: 0.25,
        transparent: true,
        opacity: 0.10,
        depthWrite: false
      })
    );
    wetSheen.rotation.x = -Math.PI / 2;
    wetSheen.position.set(-2.0, 0.004, 0);
    root.add(wetSheen);
  }

  const W = 1.84;
  const WB = CAR_SPECS.wheelbase_mm / 1000; // 2.665 m
  const xFrontAxle = -WB / 2;
  const xRearAxle = WB / 2;
  const wheelRadius = 0.335;
  const archRadius = 0.385;

  const hf = aeroResult.hf_dyn_mm / 1000;
  const hr = aeroResult.hr_dyn_mm / 1000;
  const pitchRad = Math.atan2(hr - hf, WB);
  const hMid = (hf + hr) * 0.5;

  // Olengan casis visual: aktif di Tab 4 Dinamik dan juga pratonton di Tab 3 Casis (supaya pelarasan ARB terus kelihatan!)
  const activeRollDeg = isDynamicTab ? dyn.rollAngleDeg : (isChassisTab ? aeroResult.rollDegPerG * 1.15 : 0);
  const visualRollRad = ((isDynamicTab && dyn.ayG > 0.05) || isChassisTab)
    ? -Math.min(0.18, ((activeRollDeg * Math.PI) / 180) * 3.2)
    : 0;

  // Sudut belokan roda hadapan (ke kiri = +Z) apabila di Tab 4 Dinamik
  // Skala 1.85x (had 26°) supaya sudut biasa kemas dan understeer berat jelas memulas roda hadapan ke kiri!
  const visualSteerRad = (isDynamicTab && dyn.ayG > 0.05)
    ? Math.min(0.46, ((dyn.steerAngleDeg * Math.PI) / 180) * 1.85)
    : 0;

  // Palet Warna Studio
  const isGhost = vizOptions.transparentBody !== false;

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
  const matTire = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.05, clippingPlanes });
  const matRim = new THREE.MeshStandardMaterial({ color: 0xCBD5E1, metalness: 0.72, roughness: 0.22, clippingPlanes });
  const isBrakingVisual = (p.brakingG > 0.15 && !isWindTunnelTab) || isChassisTab;
  const frontBrakeIntensity = isBrakingVisual ? Math.max(0.2, ((p.brakeBiasFront - 48) / 20) * (p.brakingG > 0.15 ? 2.4 : 1.1)) : 0.0;
  const rearBrakeIntensity = isBrakingVisual ? Math.max(0.2, ((68 - p.brakeBiasFront) / 20) * (p.brakingG > 0.15 ? 2.4 : 1.1)) : 0.0;
  const matBrakeFront = new THREE.MeshStandardMaterial({
    color: frontBrakeIntensity > 1.2 ? 0xEF4444 : 0xF59E0B,
    emissive: 0xDC2626,
    emissiveIntensity: frontBrakeIntensity,
    metalness: 0.45,
    roughness: 0.30,
    clippingPlanes
  });
  const matBrakeRear = new THREE.MeshStandardMaterial({
    color: rearBrakeIntensity > 1.2 ? 0xEF4444 : 0xF59E0B,
    emissive: 0xDC2626,
    emissiveIntensity: rearBrakeIntensity,
    metalness: 0.45,
    roughness: 0.30,
    clippingPlanes
  });
  const matTaillight = new THREE.MeshStandardMaterial({
    color: 0xEF4444,
    emissive: 0xDC2626,
    emissiveIntensity: p.brakingG > 0.2 ? 3.2 : 1.0,
    roughness: 0.2,
    clippingPlanes
  });
  const matHeadlight = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xE0F2FE, emissiveIntensity: 1.0, roughness: 0.12, clippingPlanes });
  const matStrut = new THREE.MeshStandardMaterial({ color: 0x64748B, metalness: 0.82, roughness: 0.22, clippingPlanes });

  // Warna Control Surfaces (Peka Peta Cp atau Warna Kod Komponen)
  const useColorMap = vizOptions.showCpMap !== false;
  const colSplitter = aeroResult.components.splitter.choked ? 0xEF4444 : (useColorMap ? 0x06B6D4 : 0x334155);
  const colCanard = useColorMap ? 0xF97316 : 0x334155;
  const colDiffuser = aeroResult.components.diffuser.stalled ? 0xEF4444 : (useColorMap ? 0x8B5CF6 : 0x334155);
  const colWing = aeroResult.components.wing.stalled
    ? 0xEF4444
    : p.airbrakeActive
    ? 0xF59E0B
    : p.drsActive
    ? 0x10B981
    : (useColorMap ? 0x2563EB : 0x334155);

  const matSplitter = new THREE.MeshStandardMaterial({ color: colSplitter, metalness: 0.18, roughness: 0.32, clippingPlanes, clipShadows: true });
  const matCanard = new THREE.MeshStandardMaterial({ color: colCanard, metalness: 0.15, roughness: 0.35, clippingPlanes, clipShadows: true });
  const matDiffuser = new THREE.MeshStandardMaterial({ color: colDiffuser, metalness: 0.18, roughness: 0.35, side: THREE.DoubleSide, clippingPlanes });
  const matWing = new THREE.MeshStandardMaterial({ color: colWing, metalness: 0.20, roughness: 0.28, clippingPlanes, clipShadows: true });

  // Kumpulan Jasad Tersuspensi (Pitch + Roll)
  const chassisGroup = new THREE.Group();
  chassisGroup.position.set(0, hMid, 0);
  chassisGroup.rotation.z = pitchRad;
  chassisGroup.rotation.x = visualRollRad;
  root.add(chassisGroup);

  // =========================================================================
  // 1. BADAN NISSAN SKYLINE GT-R (BNR34) — SILUET 3-BOX + GERBANG RODA
  // =========================================================================
  const axleYLocal = wheelRadius - hMid;
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.30, 0.05);
  lowerShape.lineTo(-2.34, 0.16);
  lowerShape.lineTo(-2.32, 0.44);
  lowerShape.lineTo(-2.22, 0.56);
  lowerShape.lineTo(-1.02, 0.72);
  lowerShape.lineTo(1.56, 0.75);
  lowerShape.lineTo(2.26, 0.76);
  lowerShape.lineTo(2.33, 0.62);
  lowerShape.lineTo(2.30, 0.16);

  const diffStartX = Math.max(xRearAxle + archRadius + 0.04, 2.30 - p.diffuserLength / 1000);
  lowerShape.lineTo(diffStartX, 0.04);
  lowerShape.lineTo(xRearAxle + archRadius, 0.04);
  lowerShape.absarc(xRearAxle, axleYLocal, archRadius, 0, Math.PI, false);
  lowerShape.lineTo(xRearAxle - archRadius, 0.04);
  lowerShape.lineTo(xFrontAxle + archRadius, 0.04);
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

  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.62, W - 0.72), matInnerTub);
  innerTub.position.set(0.0, 0.36, 0);
  chassisGroup.add(innerTub);

  const cabinW = W - 0.44;
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.02, 0.69);
  cabinShape.lineTo(-0.34, 1.22);
  cabinShape.lineTo(0.60, 1.22);
  cabinShape.lineTo(1.52, 0.74);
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

  [-cabinW / 2 - 0.04, cabinW / 2 + 0.04].forEach((zOff) => {
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.02), matBodyStatic);
    bPillar.position.set(0.34, 0.97, zOff);
    bPillar.rotation.z = -0.14;
    addCadEdges(bPillar, 20, 0x334155, 0.7, clippingPlanes);
    chassisGroup.add(bPillar);
  });

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.035, cabinW + 0.02), matBodyStatic);
  roofCap.position.set(0.13, 1.23, 0);
  addCadEdges(roofCap, 20, 0x334155, 0.7, clippingPlanes);
  chassisGroup.add(roofCap);

  const nacaDuct = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.16), matTrimDark);
  nacaDuct.position.set(-1.68, 0.65, -0.34);
  nacaDuct.rotation.z = -0.12;
  addCadEdges(nacaDuct, 20, 0x0F172A, 0.8, clippingPlanes);
  chassisGroup.add(nacaDuct);

  const grilleTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.72), matTrimDark);
  grilleTop.position.set(-2.34, 0.42, 0);
  chassisGroup.add(grilleTop);

  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 1.08), matTrimDark);
  intercooler.position.set(-2.35, 0.21, 0);
  chassisGroup.add(intercooler);

  [-0.64, 0.64].forEach((zOff) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.34), matHeadlight);
    hl.position.set(-2.30, 0.44, zOff);
    addCadEdges(hl, 20, 0x334155, 0.8, clippingPlanes);
    chassisGroup.add(hl);
  });

  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.15), matBodyStatic);
    mirror.position.set(-0.70, 0.82, side * (cabinW / 2 + 0.14));
    addCadEdges(mirror, 20, 0x334155, 0.75, clippingPlanes);
    chassisGroup.add(mirror);
  });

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

  [-0.68, -0.56].forEach((zOff) => {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.14, 14), matStrut);
    ex.rotation.z = Math.PI / 2;
    ex.position.set(2.33, 0.16, zOff);
    chassisGroup.add(ex);
  });

  [-W / 2 + 0.02, W / 2 - 0.02].forEach((zOff) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.06), matTrimDark);
    skirt.position.set(0, 0.05, zOff);
    chassisGroup.add(skirt);
  });

  const flatFloor = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.02, W - 0.22), matTrimDark);
  flatFloor.position.set(-0.2, 0.02, 0);
  chassisGroup.add(flatFloor);

  // =========================================================================
  // 2. FRONT SPLITTER & CANARDS
  // =========================================================================
  const L_spl = p.splitterLength / 1000;
  if (L_spl > 0.005) {
    const splMesh = new THREE.Mesh(new THREE.BoxGeometry(L_spl + 0.26, 0.022, W + 0.08), matSplitter);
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
  // 3. REAR DIFFUSER & STRAKES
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
  // 4. REAR WING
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
  // 5. EMPAT RODA (DENGAN SUDUT STERENG RODA HADAPAN & GEGELUNG CENGKAMAN DI TAB 4)
  // =========================================================================
  // Nota orientasi: Hadapan=-X, Kiri=+Z (FL, RL), Kanan=-Z (FR, RR)
  const wheelWidth = 0.29;
  const wheels = [];
  const wheelDefs = [
    { id: 'FL', x: xFrontAxle, z:  W / 2 - 0.16, front: true },
    { id: 'FR', x: xFrontAxle, z: -W / 2 + 0.16, front: true },
    { id: 'RL', x: xRearAxle,  z:  W / 2 - 0.16, front: false },
    { id: 'RR', x: xRearAxle,  z: -W / 2 + 0.16, front: false }
  ];

  wheelDefs.forEach(({ id, x, z, front }) => {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(x, wheelRadius, z);
    if (front) steerGroup.rotation.y = visualSteerRad;
    root.add(steerGroup);

    const spinGroup = new THREE.Group();
    steerGroup.add(spinGroup);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 28), matTire);
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    addCadEdges(tire, 35, 0x334155, 0.45, clippingPlanes);
    spinGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.70, wheelRadius * 0.70, wheelWidth + 0.01, 20), matRim);
    rim.rotation.x = Math.PI / 2;
    spinGroup.add(rim);

    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelRadius * 1.32, 0.036, wheelWidth + 0.018), matTrimDark);
      spoke.rotation.z = (s * Math.PI) / 6;
      spinGroup.add(spoke);
    }

    wheels.push(spinGroup);

    const brakeMat = front ? matBrakeFront : matBrakeRear;
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.16, 0.075), brakeMat);
    caliper.position.set(front ? 0.13 : -0.13, 0.04, z > 0 ? 0.10 : -0.10);
    steerGroup.add(caliper);

    // Cakera brek menyala merah-jingga mengikut Brake Bias semasa brek atau talaan Casis
    if (isBrakingVisual) {
      const discGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(wheelRadius * 0.56, wheelRadius * 0.56, wheelWidth + 0.024, 20),
        new THREE.MeshBasicMaterial({
          color: (front ? frontBrakeIntensity : rearBrakeIntensity) > 1.1 ? 0xEF4444 : 0xF97316,
          transparent: true,
          opacity: Math.min(0.75, 0.18 + (front ? frontBrakeIntensity : rearBrakeIntensity) * 0.25)
        })
      );
      discGlow.rotation.x = Math.PI / 2;
      steerGroup.add(discGlow);
    }

    // GEGELUNG CENGKAMAN 3D DI ATAS JALAN (Hanya di Tab 4 Dinamik!)
    if (isDynamicTab) {
      const wData = dyn.wheels[id];
      const padRadius = 0.24 + Math.min(0.28, (wData.Fz / 6500) * 0.24);
      const padColor = wData.saturated ? 0xEF4444 : wData.util >= 0.80 ? 0xF59E0B : 0x10B981;

      const ringGeo = new THREE.RingGeometry(padRadius * 0.72, padRadius, 32);
      const ringMat = new THREE.MeshBasicMaterial({ color: padColor, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.016, z);
      root.add(ring);

      const discGeo = new THREE.CircleGeometry(padRadius * 0.72 * Math.min(1.0, wData.util), 28);
      const discMat = new THREE.MeshBasicMaterial({ color: padColor, side: THREE.DoubleSide, transparent: true, opacity: 0.26 });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, 0.014, z);
      root.add(disc);
    }
  });

  // =========================================================================
  // 6. GARISAN ARUS & PUSARAN (STREAMLINES)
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
        new THREE.LineBasicMaterial({ color: 0x3B82F6, transparent: true, opacity: isDynamicTab ? 0.26 : 0.45 })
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
      const yawUnsealWarn = aeroResult.aeroYaw?.active && aeroResult.aeroYaw.rearDfLossPct >= 14.0;
      const lowerColor = aeroResult.components.diffuser.stalled
        ? 0xEF4444
        : yawUnsealWarn
        ? 0xF97316
        : 0x06B6D4;
      streamGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(lowerCurve.getPoints(36)),
        new THREE.LineBasicMaterial({ color: lowerColor, transparent: true, opacity: isDynamicTab ? 0.35 : 0.65 })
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
          new THREE.LineBasicMaterial({ color: 0x8B5CF6, transparent: true, opacity: isDynamicTab ? 0.25 : 0.45 })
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

    // Condongkan garisan arus & pusaran mengikut Segi Tiga Halaju (Tab 4: -psiCogDeg) atau Angin Sisi (Tab 1/2: -yawDeg)
    // Konvensyen Three.js (-X depan, +Z kiri): rotY(-psi) menghalakan angin dari depan-kanan (-X,-Z) ke belakang-kiri (+X,+Z)!
    const psiStreamDeg = isDynamicTab
      ? (aeroResult.aeroYaw?.active ? aeroResult.aeroYaw.psiCogDeg : 0)
      : p.yawDeg;
    if (Math.abs(psiStreamDeg) > 0.25) {
      streamGroup.rotation.y = -(psiStreamDeg * Math.PI) / 180;
    }
    root.add(streamGroup);

    // Penunjuk Arah Angin Sisi (Crosswind Cue) di permukaan lantai apabila |yawDeg| > 0.5° dalam Tab 1/2
    if (!isDynamicTab && Math.abs(p.yawDeg) > 0.5) {
      const cwRad = (p.yawDeg * Math.PI) / 180;
      const cwDir = new THREE.Vector3(Math.cos(cwRad), 0, Math.sin(cwRad)).normalize();
      const sideSign = p.yawDeg > 0 ? -1 : 1; // angin datang dari sisi -Z jika yaw > 0, sisi +Z jika yaw < 0
      [-1.1, 0.7].forEach((xStart) => {
        const origin = new THREE.Vector3(xStart - cwDir.x * 1.1, 0.05, sideSign * 2.15 - cwDir.z * 0.6);
        root.add(new THREE.ArrowHelper(cwDir, origin, 1.55, 0x0EA5E9, 0.26, 0.16));
      });
    }
  }

  // =========================================================================
  // 7. VISUALISASI FIZIK KONTEKSTUAL: TAB 4 DINAMIK VS TAB 1-3 AERO STUDIO
  // =========================================================================
  const vecGroup = new THREE.Group();

  // Sfera CoG & CoP sentiasa ditunjukkan jika Vektor aktif
  const xCoG = xFrontAxle + (aeroResult.cogFromFrontPct / 100) * WB;
  const xCoP = xFrontAxle + (aeroResult.copFromFrontPct / 100) * WB;

  if (vizOptions.showVectors) {
    const cogMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xF59E0B, emissive: 0xD97706, emissiveIntensity: 0.5 })
    );
    cogMarker.position.set(xCoG, hMid + 1.36, 0);
    vecGroup.add(cogMarker);

    const copHex = (!aeroResult.aeroBalanceValid || aeroResult.aeroBalanceFrontPct > 53.5) ? '#EF4444' : '#06B6D4';
    const copMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 16, 16),
      new THREE.MeshStandardMaterial({ color: copHex, emissive: copHex, emissiveIntensity: 0.5 })
    );
    copMarker.position.set(xCoP, hMid + 1.36, 0);
    vecGroup.add(copMarker);

    vecGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([cogMarker.position.clone(), copMarker.position.clone()]),
      new THREE.LineBasicMaterial({ color: 0x0F172A })
    ));

    if (isDynamicTab) {
      // --- MOD TAB 4 DINAMIK v11: LALUAN BERPANGKAL PADA CoG + SUDUT GELINCIR (β) + HOLOGRAM GHOST CAR ---
      // Garis plumb menegak dari sfera emas CoG terus ke pangkal laluan di atas jalan
      const cogPlumb = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(xCoG, hMid + 1.36, 0),
          new THREE.Vector3(xCoG, 0.03, 0)
        ]),
        new THREE.LineDashedMaterial({ color: 0xF59E0B, dashSize: 0.12, gapSize: 0.08 })
      );
      cogPlumb.computeLineDistances();
      vecGroup.add(cogPlumb);

      const sMax = 6.2;   // Panjang lengkung CoG di hadapan kereta utama
      const sGhost = 5.4; // Jarak ramalan Ghost Car (sifar pertindihan dengan muncung kereta utama!)

      if (dyn.ayG > 0.05) {
        // 1. Garis Laluan Sasaran Kelabu (bermula tepat di xCoG, berkadar terus dengan 1/R = a_y / V^2!)
        //    vs Laluan Sebenar CoG (mengikut cogCurvatureScale berterusan tanpa lompatan!)
        const baseCurv = Math.max(0.026, Math.min(0.165, 12.0 / Math.max(45, dyn.turnRadius_m)));
        const actualCurv = Math.max(0.008, baseCurv * dyn.cogCurvatureScale);

        const targetPts = [];
        const actualPts = [];
        for (let i = 0; i <= 32; i++) {
          const s = (i / 32) * sMax;
          const xPos = xCoG - s;
          targetPts.push(new THREE.Vector3(xPos, 0.026, baseCurv * s * s));
          actualPts.push(new THREE.Vector3(xPos, 0.042, actualCurv * s * s));
        }

        const targetLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(targetPts),
          new THREE.LineDashedMaterial({ color: 0x64748B, dashSize: 0.24, gapSize: 0.15 })
        );
        targetLine.computeLineDistances();
        vecGroup.add(targetLine);

        const actualCol = dyn.regime === 'spin_out'
          ? 0xEF4444
          : (dyn.regime === 'understeer_plow' || dyn.regime === 'understeer' || dyn.regime === 'mild_oversteer')
          ? 0xF59E0B
          : 0x10B981;

        const actualCurve = new THREE.CatmullRomCurve3(actualPts);
        const tubeGeo = new THREE.TubeGeometry(actualCurve, 36, 0.045, 8, false);
        vecGroup.add(new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: actualCol })));

        // Anak panah vektor halaju CoG pada hujung laluan sebenar
        const endPt = actualPts[actualPts.length - 1];
        const prevEnd = actualPts[actualPts.length - 2];
        const tanDir = endPt.clone().sub(prevEnd).normalize();
        vecGroup.add(new THREE.ArrowHelper(tanDir, endPt.clone().sub(tanDir.clone().multiplyScalar(0.35)), 0.72, actualCol, 0.30, 0.19));

        // 2. Anak Panah Daya Memusat (F_c menunjuk ke pusat selekoh +Z dari CoG)
        const lenFc = Math.max(0.7, Math.min(2.1, dyn.ayG * 1.1));
        vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(xCoG, 0.85, 0.2), lenFc, 0x0284C7, 0.24, 0.14));

        // 3. SILUET HOLOGRAM "GHOST CAR" (Boleh ditogol di bar atas!)
        // CoG Ghost Car diletakkan tepat pada laluan CoG di sGhost; orientasinya = tangentYaw + Sudut Gelincir Badan (β)
        const gx = xCoG - sGhost;
        const gz = actualCurv * sGhost * sGhost;
        const tangentYaw = Math.atan2(2 * actualCurv * sGhost, 1.0); // positif = pusing ke kiri (+Z)
        const betaRad = (dyn.bodySlipAngleDeg * Math.PI) / 180;
        const ghostYaw = tangentYaw + betaRad;

        if (showGhostCar) {
          const ghostCar = buildGhostCarSilhouette(p, actualCol, xCoG, clippingPlanes, visualSteerRad, visualRollRad, pitchRad, hMid);
          ghostCar.position.set(gx, 0.0, gz);
          ghostCar.rotation.y = ghostYaw;
          vecGroup.add(ghostCar);

          // Lukis garis haluan muncung (heading) vs vektor halaju CoG apabila gelincir ketara (|β| >= 5°) atau spin_out!
          if (Math.abs(dyn.bodySlipAngleDeg) >= 5.0 || dyn.isSpinOut) {
            const headDir = new THREE.Vector3(-Math.cos(ghostYaw), 0, Math.sin(ghostYaw));
            const velDir = new THREE.Vector3(-Math.cos(tangentYaw), 0, Math.sin(tangentYaw));
            // Vektor halaju CoG (Sian cerah) keluar dari CoG Ghost Car
            vecGroup.add(new THREE.ArrowHelper(velDir, new THREE.Vector3(gx, 0.48, gz), 2.55, 0x06B6D4, 0.26, 0.15));
            // Garis arah muncung (Heading) Ghost Car
            const headLine = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(gx, 0.48, gz),
                new THREE.Vector3(gx + headDir.x * 2.85, 0.48, gz + headDir.z * 2.85)
              ]),
              new THREE.LineDashedMaterial({ color: actualCol, dashSize: 0.16, gapSize: 0.10 })
            );
            headLine.computeLineDistances();
            vecGroup.add(headLine);
          }

          // Anak Panah Putaran Yaw / Spin mengelilingi Ghost Car semasa Oversteer / Spin-Out!
          if (dyn.yawSpinRateCue > 0.15) {
            const spinArc = buildYawSpinArc(1.55, dyn.isSpinOut ? 0xEF4444 : 0xF59E0B, dyn.yawSpinRateCue);
            spinArc.position.set(gx, 0.0, gz);
            vecGroup.add(spinArc);
          }
        }
      } else {
        // Lurus Puncak / Brek Hujung Lurus: Laluan lurus dari CoG ke hadapan (-X) + Ghost Car lurus
        const straightCol = (aeroResult.components.splitter.choked || dyn.criticalWheel.saturated)
          ? 0xEF4444
          : dyn.axG < -0.15
          ? 0xF59E0B
          : 0x2563EB;
        const straightPts = [new THREE.Vector3(xCoG, 0.04, 0), new THREE.Vector3(xCoG - sMax, 0.04, 0)];
        const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(straightPts), 12, 0.042, 8, false);
        vecGroup.add(new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: straightCol })));
        vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(xCoG - sMax + 0.2, 0.04, 0), 0.65, straightCol, 0.28, 0.18));

        if (showGhostCar) {
          const ghostCar = buildGhostCarSilhouette(p, straightCol, xCoG, clippingPlanes, 0, 0, pitchRad, hMid);
          ghostCar.position.set(xCoG - sGhost, 0.0, 0);
          vecGroup.add(ghostCar);
        }
      }

      // Vektor Brek (Mengikut Brake Bias Depan vs Belakang) atau Pecutan ATTESA AWD (Depan vs Belakang)
      if (dyn.axG < -0.15) {
        const brkTotLen = Math.min(2.4, Math.abs(dyn.axG) * 1.35);
        const fBias = p.brakeBiasFront / 100;
        vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(xFrontAxle, 0.12, 0), Math.max(0.35, brkTotLen * fBias), 0xEF4444, 0.20, 0.12));
        vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(xRearAxle, 0.12, 0), Math.max(0.35, brkTotLen * (1 - fBias)), 0xF97316, 0.20, 0.12));
      } else if (dyn.axG > 0.08) {
        const accTotLen = Math.min(2.6, Math.max(0.75, dyn.axG * 2.4));
        const awdF = p.awdFrontPct / 100;
        if (awdF > 0.02) {
          vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(xFrontAxle - 0.15, 0.12, 0), Math.max(0.35, accTotLen * awdF), 0x06B6D4, 0.20, 0.12));
        }
        vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(xRearAxle - 0.15, 0.12, 0), Math.max(0.35, accTotLen * (1 - awdF)), 0x10B981, 0.20, 0.12));
      }
    } else {
      // --- MOD TAB 1-3: VEKTOR DOWNFORCE & DRAG PIAWAI ---
      const scaleDF = 0.00038;
      const lenF = Math.max(0.22, Math.min(1.45, Math.abs(aeroResult.F_df_front) * scaleDF));
      vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, aeroResult.F_df_front >= 0 ? -1 : 1, 0), new THREE.Vector3(xFrontAxle, 1.50, 0), lenF, 0x10B981, 0.15, 0.09));

      const lenR = Math.max(0.22, Math.min(1.45, Math.abs(aeroResult.F_df_rear) * scaleDF));
      vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, aeroResult.F_df_rear >= 0 ? -1 : 1, 0), new THREE.Vector3(xRearAxle, 1.50, 0), lenR, 0x10B981, 0.15, 0.09));

      const yawRadVis = (p.yawDeg * Math.PI) / 180;
      const dragDir = new THREE.Vector3(Math.cos(yawRadVis), 0, Math.sin(yawRadVis)).normalize();
      const lenDrag = Math.max(0.30, Math.min(1.65, aeroResult.totalDrag * 0.00055));
      vecGroup.add(new THREE.ArrowHelper(dragDir, new THREE.Vector3(2.42, 0.78, 0), lenDrag, 0xEF4444, 0.17, 0.10));

      // Pratonton Vektor Agihan Tork ATTESA AWD di Tab 3 (Casis) supaya pelajar nampak agihan depan vs belakang!
      if (isChassisTab) {
        const frontFrac = p.awdFrontPct / 100;
        const rearFrac = 1 - frontFrac;
        if (frontFrac > 0.02) {
          vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(xFrontAxle, 0.08, 0), 0.35 + frontFrac * 1.45, 0x10B981, 0.18, 0.11));
        }
        vecGroup.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(xRearAxle, 0.08, 0), 0.35 + rearFrac * 1.45, 0x10B981, 0.18, 0.11));
      }
    }
  }

  // --- LABEL 3D TERAPUNG (KONTEKSTUAL MENGIKUT TAB!) ---
  if (showLabels) {
    if (isDynamicTab) {
      // 3 LABEL FOKUS PEMANDUAN TAB 4 — DISUSUN KEMAS UNTUK KAMERA CHASE-ISO & ATAS
      const pathHex = dyn.regime === 'spin_out'
        ? '#EF4444'
        : (dyn.regime === 'understeer_plow' || dyn.regime === 'understeer' || dyn.regime === 'mild_oversteer')
        ? '#F59E0B'
        : dyn.ayG <= 0.05
        ? '#2563EB'
        : '#10B981';
      const rText = Number.isFinite(dyn.turnRadius_m) ? `R=${Math.round(dyn.turnRadius_m)}m` : 'LURUS';
      const baseCurvLbl = dyn.ayG > 0.05 ? Math.max(0.026, Math.min(0.165, 12.0 / Math.max(45, dyn.turnRadius_m))) : 0;
      const actCurvLbl = Math.max(0.008, baseCurvLbl * dyn.cogCurvatureScale);
      const gxLbl = xCoG - 5.4;
      const gzLbl = dyn.ayG > 0.05 ? actCurvLbl * 5.4 * 5.4 : 0;

      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3(gxLbl, 1.15, gzLbl),
        new THREE.Vector3(gxLbl, 2.25, gzLbl + (dyn.ayG > 0.05 ? 0.65 : 0)),
        `RAMALAN: ${dyn.handlingState.toUpperCase()}`,
        `${rText} · β ${dyn.bodySlipAngleDeg >= 0 ? '+' : ''}${dyn.bodySlipAngleDeg.toFixed(1)}° · δ ${dyn.steerAngleDeg.toFixed(1)}°`,
        pathHex
      );

      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3(xCoG, hMid + 1.38, 0),
        new THREE.Vector3(xCoG + 0.6, hMid + 2.15, 0.8),
        dyn.ayG > 0.05 ? `DAYA MEMUSAT (${dyn.ayG.toFixed(2)}G)` : dyn.axG < -0.15 ? `BREK LURUS (${Math.abs(dyn.axG).toFixed(1)}G)` : `KELAJUAN LURUS (${p.speedKmh} KM/J)`,
        dyn.ayG > 0.05
          ? `Roll ${dyn.rollAngleDeg.toFixed(1)}° · LLTD ${aeroResult.lltdFrontPct.toFixed(0)}% F`
          : `DF ${aeroResult.downforceKgf.toFixed(0)} kgf · h_f ${aeroResult.hf_dyn_mm.toFixed(0)}mm`,
        '#0284C7'
      );

      const cw = dyn.criticalWheel;
      const cwDef = wheelDefs.find((d) => d.id === cw.id) || wheelDefs[1];
      const cwHex = cw.saturated ? '#EF4444' : cw.util >= 0.80 ? '#F59E0B' : '#10B981';
      const cwStatus = cw.shortTag || (cw.saturated ? 'TEPU!' : 'CENGKAM');
      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3(cwDef.x, 0.35, cwDef.z),
        new THREE.Vector3(cwDef.x + 1.1, 1.25, cwDef.z < 0 ? -1.85 : 1.85),
        `TAYAR KRITIKAL: ${cw.id} (${cwStatus})`,
        `${Math.round(cw.util * 100)}% Had · Fz ${(cw.Fz / 1000).toFixed(1)} kN`,
        cwHex
      );
    } else {
      // MOD TAB 1-3: 4 LABEL KOMPONEN AERO
      const frontDF = aeroResult.components.splitter.df + aeroResult.components.canards.df;
      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3(-2.30, hMid + 0.12, 0.65),
        new THREE.Vector3(-2.85, hMid + 0.85, 1.25),
        aeroResult.components.splitter.choked ? 'FRONT AERO · CHOKED!' : 'FRONT SPLITTER + CANARDS',
        `${frontDF.toFixed(0)} N  (h=${aeroResult.hf_dyn_mm.toFixed(0)}mm)`,
        aeroResult.components.splitter.choked ? '#EF4444' : '#06B6D4'
      );

      const balAccent = aeroResult.status === 'danger' ? '#EF4444' : aeroResult.status === 'warn' ? '#F59E0B' : '#10B981';
      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3((xCoG + xCoP) * 0.5, hMid + 1.42, 0),
        new THREE.Vector3(-0.15, hMid + 2.02, 0),
        `AERO: ${aeroResult.balanceVerdict.split(' (')[0].toUpperCase()}`,
        `${aeroResult.aeroBalanceLabel} · DF ${aeroResult.downforceKgf.toFixed(0)} kgf`,
        balAccent
      );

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

      addCalloutWithLeader(
        vecGroup,
        new THREE.Vector3(2.30, hMid + 0.14, 0.55),
        new THREE.Vector3(2.95, hMid + 0.42, 1.35),
        aeroResult.components.diffuser.stalled ? `DIFFUSER ${p.diffuserAngle.toFixed(1)}° · STALL!` : `REAR DIFFUSER (${p.diffuserAngle.toFixed(1)}°)`,
        `${aeroResult.components.diffuser.df.toFixed(0)} N · DRAG ${aeroResult.totalDrag.toFixed(0)} N`,
        aeroResult.components.diffuser.stalled ? '#EF4444' : '#8B5CF6'
      );
    }
  }

  root.add(vecGroup);
  return { root, wheels, flowParticles };
}
