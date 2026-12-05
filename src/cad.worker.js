// Web Worker Eksport .STEP Multi-Body (mm) menggunakan Replicad + OpenCascade (Lazy-Loaded)
let ocLoaded = false;
let replicadMod = null;

async function initOpenCascade() {
  if (ocLoaded) return replicadMod;
  const [ocInit, wasmUrlMod, replicad] = await Promise.all([
    import('replicad-opencascadejs/src/replicad_single.js'),
    import('replicad-opencascadejs/src/replicad_single.wasm?url'),
    import('replicad')
  ]);
  const initFn = ocInit.default || ocInit;
  const OC = await initFn({
    locateFile: () => wasmUrlMod.default
  });
  replicad.setOC(OC);
  replicadMod = replicad;
  ocLoaded = true;
  return replicad;
}

self.onmessage = async (e) => {
  const { type, params, includeDomain } = e.data;
  if (type !== 'EXPORT_STEP') return;

  try {
    self.postMessage({ status: 'progress', message: 'Memuatkan enjin CAD OpenCascade (WASM)...' });
    const { draw, makeBox, makeCompound } = await initOpenCascade();

    self.postMessage({ status: 'progress', message: 'Membina geometri Multi-Body GT-R R35 GT3 (unit mm)...' });

    const W = 1895;
    const hf = params.frontRideHeight;
    const hr = params.rearRideHeight;
    const hMid = (hf + hr) * 0.5;
    const diffLen = params.diffuserLength;
    const diffStart = 2280 - diffLen;

    const bodies = [];

    // 1. JASAD BADAN UTAMA GT-R R35 (Profil sisi 2D di-extrude sepanjang lebar Z dalam mm)
    const bodyProfile = draw([-2320, hMid + 40])
      .lineTo([-2360, hMid + 240])
      .lineTo([-2220, hMid + 560])
      .lineTo([-1120, hMid + 720])
      .lineTo([-320,  hMid + 1240])
      .lineTo([680,   hMid + 1240])
      .lineTo([1620,  hMid + 840])
      .lineTo([2260,  hMid + 800])
      .lineTo([2350,  hMid + 560])
      .lineTo([2280,  hMid + 140])
      .lineTo([diffStart, hMid + 20])
      .lineTo([-2320, hMid + 20])
      .close();

    const bodySolid = bodyProfile
      .sketchOnPlane('XY')
      .extrude(W - 140)
      .translate([0, 0, -(W - 140) / 2]);
    bodies.push(bodySolid);

    // 2. JASAD FRONT SPLITTER (mm)
    if (params.splitterLength > 5) {
      const L_spl = params.splitterLength + 280;
      const splBox = makeBox(
        [-2340 - params.splitterLength, hMid + 5, -(W + 60) / 2],
        [-2340 - params.splitterLength + L_spl, hMid + 23, (W + 60) / 2]
      );
      bodies.push(splBox);
    }

    // 3. JASAD REAR DIFFUSER + STRAKES (mm)
    const thetaRad = (params.diffuserAngle * Math.PI) / 180;
    const diffRise = Math.max(40, diffLen * Math.tan(thetaRad));
    const W_diff = 1480;
    const numFins = params.diffuserStrakes + 2;
    for (let i = 0; i < numFins; i++) {
      const zPos = -W_diff / 2 + (i / (numFins - 1)) * W_diff;
      const fin = draw([diffStart, hMid + 10])
        .lineTo([2340, hMid + 10])
        .lineTo([2340, hMid + 10 + diffRise])
        .lineTo([diffStart, hMid + 28])
        .close()
        .sketchOnPlane('XY')
        .extrude(14)
        .translate([0, 0, zPos - 7]);
      bodies.push(fin);
    }

    // 4. JASAD REAR WING + ENDPLATES (mm)
    if (params.wingEnabled) {
      const span = params.wingSpan;
      const chord = params.wingChord;
      const wingY = hMid + 800 + params.wingHeight;
      const wingX = 2180;
      const aoaDeg = params.wingAoA;

      // Profil sayap terbalik berbilang titik (ringkas & solid untuk STEP)
      const cam = params.wingProfile === 'e423' ? 0.085 : params.wingProfile === 'naca4412' ? 0.04 : 0.0;
      const thick = 0.12;
      const wingSketch = draw([-0.35 * chord, 0])
        .lineTo([0.0 * chord, -(cam + thick * 0.55) * chord])
        .lineTo([0.35 * chord, -(cam * 0.8 + thick * 0.32) * chord])
        .lineTo([0.65 * chord, 0])
        .lineTo([0.35 * chord, -(cam * 0.8 - thick * 0.25) * chord])
        .lineTo([0.0 * chord, -(cam - thick * 0.45) * chord])
        .close();

      const wingSolid = wingSketch
        .sketchOnPlane('XY')
        .extrude(span)
        .translate([0, 0, -span / 2])
        .rotate(aoaDeg, [0, 0, 0], [0, 0, 1])
        .translate([wingX, wingY, 0]);
      bodies.push(wingSolid);

      // Endplates Kiri & Kanan
      const epH = params.endplateSize === 'S' ? 140 : params.endplateSize === 'M' ? 240 : 340;
      const epL = chord * 1.35;
      [-span / 2 - 14, span / 2].forEach((zStart) => {
        const ep = makeBox(
          [wingX - epL * 0.4, wingY - epH * 0.65, zStart],
          [wingX + epL * 0.6, wingY + epH * 0.35, zStart + 14]
        );
        bodies.push(ep);
      });
    }

    // 5. DOMAIN TEROWONG ANGIN CFD (Jika diminta — Multi-Body CFD)
    if (includeDomain) {
      const domainBox = makeBox(
        [-7000, 0, -3500],
        [11000, 4500, 3500]
      );
      bodies.push(domainBox);
    }

    self.postMessage({ status: 'progress', message: 'Menjana fail .STEP Multi-Body...' });
    const compound = makeCompound(bodies);
    const stepBlob = compound.blobSTEP();
    const buffer = await stepBlob.arrayBuffer();

    self.postMessage(
      { status: 'done', buffer, filename: includeDomain ? 'GTR_R35_GT3_CFD_Domain.step' : 'GTR_R35_GT3_RacingKit.step' },
      [buffer]
    );
  } catch (err) {
    self.postMessage({ status: 'error', message: err?.message || String(err) });
  }
};
