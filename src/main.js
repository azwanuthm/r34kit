import './style.css';
import { PRESETS, TRACK_SCENARIOS, DRIVING_STYLES } from './presets.js';
import { solveCarAero, computeTradeoffCurve, getTradeoffBenchmarks, enforceConstraints, interpTraceAtS } from './aeroPhysics.js';
import { StudioViewer3D } from './viewer3D.js';
import {
  renderCpProfileSVG,
  renderTradeoffSVG,
  renderVirtualLapsHTML,
  renderCircuitSpeedTraceSVG,
  renderCircuitDeltaOrPhaseHTML,
  renderFullTelemetrySpeedSVG,
  renderFullTelemetryBottomSVG,
  renderFullTelemetrySummaryHTML,
  renderKusCurveSVG,
  renderFrictionCirclesSVG
} from './charts2D.js';
import {
  downloadBlob,
  exportSTLFromScene,
  exportSpeedSweepCSV,
  exportParamsTXT,
  exportLearningReportHTML
} from './paramExporter.js';

let state = { ...PRESETS.gt3_sepang.params };
let activePresetId = 'gt3_sepang';
let activeTab = 'kit'; // 'kit' | 'chassis' | 'circuit' | 'dynamic'
let activeChartTab = 'aero'; // 'aero' | 'dyn' | 'lap'
let activeTrackId = 'fuji'; // 'fuji' | 'sepang' | 'suzuka'
let telemetryExpanded = false;
let fullBottomMode = 'auto'; // 'auto' | 'delta' | 'ax'
let refResult = null;

let vizOptions = {
  activeTab: 'kit',
  showLabels: true,
  transparentBody: true,
  showCpMap: true,
  showStreamlines: true,
  showVectors: true,
  showGhostCar: true
};

const viewer = new StudioViewer3D(document.getElementById('canvas-container'));
let cadWorker = null;

const presetGrid = document.getElementById('preset-grid');
const presetDesc = document.getElementById('preset-desc');
const scenarioGrid = document.getElementById('scenario-grid');
const scenarioDesc = document.getElementById('scenario-desc');
const scenarioChallenge = document.getElementById('scenario-challenge');

function switchChartTab(tabName) {
  activeChartTab = tabName;
  document.querySelectorAll('.chart-tab-btn').forEach((b) => {
    const on = b.dataset.charttab === tabName;
    b.className = `chart-tab-btn py-1 rounded-md transition ${on ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;
  });
  document.getElementById('chart-pane-aero').classList.toggle('hidden', tabName !== 'aero');
  document.getElementById('chart-pane-dyn').classList.toggle('hidden', tabName !== 'dyn');
  document.getElementById('chart-pane-lap').classList.toggle('hidden', tabName !== 'lap');
}

function updateTrackPills() {
  document.querySelectorAll('.track-pill-btn').forEach((b) => {
    const on = b.dataset.track === activeTrackId;
    b.className = `track-pill-btn py-1 rounded-lg border transition ${
      on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
    }`;
  });
  document.querySelectorAll('.full-track-btn').forEach((b) => {
    const on = b.dataset.fulltrack === activeTrackId;
    b.className = `full-track-btn px-2.5 py-1 rounded-md transition ${
      on ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
    }`;
  });
}

function syncLockRefButtons() {
  const locked = Boolean(refResult);
  const btnRight = document.getElementById('btn-lock-ref');
  const btnFull = document.getElementById('btn-lock-ref-full');
  if (btnRight) {
    btnRight.textContent = locked ? 'Padam (A) ✕' : 'Kunci (A)';
    btnRight.className = locked
      ? 'px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-semibold transition shrink-0'
      : 'px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-semibold transition shrink-0';
  }
  if (btnFull) {
    btnFull.textContent = locked ? 'Padam Rujukan (A) ✕' : 'Kunci Rujukan (A)';
    btnFull.className = locked
      ? 'px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold transition'
      : 'px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-semibold transition';
  }
}

function setTelemetryExpanded(open) {
  telemetryExpanded = Boolean(open);
  const modalEl = document.getElementById('telemetry-modal');
  if (modalEl) modalEl.classList.toggle('hidden', !telemetryExpanded);
  if (telemetryExpanded) {
    updateTrackPills();
    updateAll();
  }
}

function renderDrivingStyleButtons() {
  const grid = document.getElementById('driving-style-grid');
  const descEl = document.getElementById('driving-style-desc');
  if (!grid) return;
  grid.innerHTML = '';
  Object.values(DRIVING_STYLES).forEach((st) => {
    const on = state.drivingStyle === st.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `px-2 py-1.5 rounded-xl text-left border transition ${
      on
        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
        : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40'
    }`;
    btn.innerHTML = `<div class="text-[10.8px] font-bold leading-tight">${st.label}</div>
      <div class="text-[9px] ${on ? 'text-indigo-100' : 'text-slate-500'} mt-0.5">${st.sub}</div>`;
    btn.onclick = () => {
      activePresetId = 'custom';
      state.drivingStyle = st.id;
      renderPresetButtons();
      renderDrivingStyleButtons();
      updateAll();
    };
    grid.appendChild(btn);
  });
  const curSt = DRIVING_STYLES[state.drivingStyle] || DRIVING_STYLES.standard;
  if (descEl) {
    descEl.innerHTML = `<strong>${curSt.label}:</strong> ${curSt.desc}`;
  }
}

function attachFullTelemetryHover(curTrack, refTrack) {
  const spdWrap = document.getElementById('full-chart-speed');
  const botWrap = document.getElementById('full-chart-bottom');
  const readoutEl = document.getElementById('full-trace-readout');
  if (!spdWrap || !readoutEl || !curTrack) return;

  const spdSvg = spdWrap.querySelector('.full-speed-svg');
  const botSvg = botWrap ? botWrap.querySelector('.full-bottom-svg') : null;
  if (!spdSvg) return;

  const defaultHTML = () => {
    if (refTrack) {
      const dt = curTrack.totalSec - refTrack.totalSec;
      const cls = dt <= -0.015 ? 'text-emerald-300' : dt >= 0.015 ? 'text-rose-300' : 'text-slate-300';
      return `<span>${curTrack.name} · Gaya: ${curTrack.drivingStyleLabel} · Hover graf untuk kursor telemetri segerak</span><span class="${cls} font-bold">${curTrack.formatted} (${dt >= 0 ? '+' : ''}${dt.toFixed(2)}s vs A)</span>`;
    }
    return `<span>${curTrack.name} · Gaya: ${curTrack.drivingStyleLabel} · Panel kiri kekal aktif untuk talaan langsung!</span><span class="text-sky-300 font-bold">${curTrack.formatted} · V_peak ${curTrack.vPeakKmh.toFixed(1)} km/j</span>`;
  };
  readoutEl.innerHTML = defaultHTML();

  const W = parseFloat(spdSvg.dataset.w) || 900;
  const H_S = parseFloat(spdSvg.dataset.h) || 232;
  const padL = parseFloat(spdSvg.dataset.padl);
  const padR = parseFloat(spdSvg.dataset.padr);
  const padT = parseFloat(spdSvg.dataset.padt);
  const padB = parseFloat(spdSvg.dataset.padb);
  const L = parseFloat(spdSvg.dataset.len);
  const vMin = parseFloat(spdSvg.dataset.vmin);
  const vMax = parseFloat(spdSvg.dataset.vmax);
  const plotW = W - padL - padR;
  const plotHS = H_S - padT - padB;

  const xhairS = spdSvg.querySelector('.full-xhair');
  const xdotS = spdSvg.querySelector('.full-xdot');
  const xdotRef = spdSvg.querySelector('.full-xdot-ref');

  const xhairB = botSvg ? botSvg.querySelector('.full-xhair') : null;
  const xdotB = botSvg ? botSvg.querySelector('.full-xdot-bot') : null;
  const botMode = botSvg ? botSvg.dataset.mode : 'ax';
  const H_B = botSvg ? parseFloat(botSvg.dataset.h) : 162;
  const padTB = botSvg ? parseFloat(botSvg.dataset.padt) : 24;
  const padBB = botSvg ? parseFloat(botSvg.dataset.padb) : 22;
  const plotHB = H_B - padTB - padBB;

  const handleMove = (svgEl, evt) => {
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((evt.clientX - rect.left) / rect.width) * W;
    const frac = Math.max(0, Math.min(1, (svgX - padL) / plotW));
    const s = frac * L;
    const xPos = padL + frac * plotW;

    const cPt = interpTraceAtS(curTrack.trace, s);
    const yS = padT + ((vMax - Math.max(vMin, Math.min(vMax, cPt.vKmh))) / (vMax - vMin)) * plotHS;

    if (xhairS) { xhairS.setAttribute('x1', xPos.toFixed(1)); xhairS.setAttribute('x2', xPos.toFixed(1)); xhairS.setAttribute('opacity', '0.85'); }
    if (xdotS) { xdotS.setAttribute('cx', xPos.toFixed(1)); xdotS.setAttribute('cy', yS.toFixed(1)); xdotS.setAttribute('opacity', '1'); }

    let rPt = null;
    if (refTrack && refTrack.trace) {
      rPt = interpTraceAtS(refTrack.trace, s);
      const yRef = padT + ((vMax - Math.max(vMin, Math.min(vMax, rPt.vKmh))) / (vMax - vMin)) * plotHS;
      if (xdotRef) { xdotRef.setAttribute('cx', xPos.toFixed(1)); xdotRef.setAttribute('cy', yRef.toFixed(1)); xdotRef.setAttribute('opacity', '1'); }
    }

    if (xhairB && xdotB) {
      xhairB.setAttribute('x1', xPos.toFixed(1)); xhairB.setAttribute('x2', xPos.toFixed(1)); xhairB.setAttribute('opacity', '0.85');
      let yB = padTB + plotHB / 2;
      if (botMode === 'delta' && rPt) {
        const dtLim = parseFloat(botSvg.dataset.dtlim) || 1;
        const dt = cPt.t - rPt.t;
        yB = padTB + ((dtLim - Math.max(-dtLim, Math.min(dtLim, dt))) / (2 * dtLim)) * plotHB;
      } else {
        const gMin = parseFloat(botSvg.dataset.gmin) || -2.4;
        const gMax = parseFloat(botSvg.dataset.gmax) || 1.2;
        const ax = cPt.axG || 0;
        yB = padTB + ((gMax - Math.max(gMin, Math.min(gMax, ax))) / (gMax - gMin)) * plotHB;
      }
      xdotB.setAttribute('cx', xPos.toFixed(1)); xdotB.setAttribute('cy', yB.toFixed(1)); xdotB.setAttribute('opacity', '1');
    }

    const phaseTxt = cPt.phase === 'brake' ? 'BREK' : cPt.phase === 'coast' ? 'LUNCUR' : cPt.phase === 'corner' ? 'SELEKOH' : 'PECUT';
    const axTxt = `${(cPt.axG || 0) >= 0 ? '+' : ''}${(cPt.axG || 0).toFixed(2)}G`;
    let rightTxt = `${cPt.vKmh.toFixed(1)} km/j · a_x ${axTxt}`;
    let rightCls = cPt.phase === 'brake' ? 'text-rose-300' : cPt.phase === 'coast' ? 'text-amber-300' : cPt.phase === 'corner' ? 'text-sky-300' : 'text-emerald-300';

    if (rPt) {
      const dt = cPt.t - rPt.t;
      rightTxt = `${cPt.vKmh.toFixed(1)} vs ${rPt.vKmh.toFixed(1)} km/j · a_x ${axTxt} · Δt ${dt >= 0 ? '+' : ''}${dt.toFixed(2)}s`;
      rightCls = dt <= -0.01 ? 'text-emerald-300' : dt >= 0.01 ? 'text-rose-300' : 'text-slate-200';
    }

    readoutEl.innerHTML = `<span class="truncate">${(s / 1000).toFixed(2)} km · [${phaseTxt}] ${cPt.label}</span><span class="${rightCls} font-bold shrink-0">${rightTxt}</span>`;
  };

  const handleLeave = () => {
    if (xhairS) xhairS.setAttribute('opacity', '0');
    if (xdotS) xdotS.setAttribute('opacity', '0');
    if (xdotRef) xdotRef.setAttribute('opacity', '0');
    if (xhairB) xhairB.setAttribute('opacity', '0');
    if (xdotB) xdotB.setAttribute('opacity', '0');
    readoutEl.innerHTML = defaultHTML();
  };

  [spdSvg, botSvg].filter(Boolean).forEach((svgEl) => {
    svgEl.onpointermove = (e) => handleMove(svgEl, e);
    svgEl.onpointerleave = handleLeave;
  });
}

function attachLapTraceHover(curTrack, refTrack) {
  const speedWrap = document.getElementById('chart-lap-speed');
  const deltaWrap = document.getElementById('chart-lap-delta');
  const readoutEl = document.getElementById('lap-trace-readout');
  if (!speedWrap || !readoutEl || !curTrack) return;

  const speedSvg = speedWrap.querySelector('.lap-speed-svg');
  const deltaSvg = deltaWrap ? deltaWrap.querySelector('.lap-delta-svg') : null;
  if (!speedSvg) return;

  const defaultReadoutHTML = () => {
    if (refTrack) {
      const dtTot = curTrack.totalSec - refTrack.totalSec;
      const dtCls = dtTot <= -0.015 ? 'text-emerald-300' : dtTot >= 0.015 ? 'text-rose-300' : 'text-slate-300';
      return `<span>${curTrack.shortName} · ${curTrack.formatted} (V<sub>pk</sub> ${curTrack.vPeakKmh.toFixed(0)})</span><span class="${dtCls} font-bold">${dtTot >= 0 ? '+' : ''}${dtTot.toFixed(2)}s vs A</span>`;
    }
    return `<span>${curTrack.shortName} · Hover graf untuk telemetri</span><span class="text-sky-300 font-bold">${curTrack.formatted}</span>`;
  };
  readoutEl.innerHTML = defaultReadoutHTML();

  const padL = parseFloat(speedSvg.dataset.padl);
  const padR = parseFloat(speedSvg.dataset.padr);
  const padT = parseFloat(speedSvg.dataset.padt);
  const padB = parseFloat(speedSvg.dataset.padb);
  const L = parseFloat(speedSvg.dataset.len);
  const vMin = parseFloat(speedSvg.dataset.vmin);
  const vMax = parseFloat(speedSvg.dataset.vmax);
  const plotW = 280 - padL - padR;
  const plotH = 136 - padT - padB;

  const xhairS = speedSvg.querySelector('.lap-xhair');
  const xdotS = speedSvg.querySelector('.lap-xdot');
  const xdotRef = speedSvg.querySelector('.lap-xdot-ref');

  const xhairD = deltaSvg ? deltaSvg.querySelector('.lap-xhair') : null;
  const xdotD = deltaSvg ? deltaSvg.querySelector('.lap-xdot-dt') : null;
  const dtLim = deltaSvg ? parseFloat(deltaSvg.dataset.dtlim) : 1;
  const padTD = deltaSvg ? parseFloat(deltaSvg.dataset.padt) : 16;
  const padBD = deltaSvg ? parseFloat(deltaSvg.dataset.padb) : 18;
  const plotHD = 104 - padTD - padBD;

  const handleMove = (svgEl, evt) => {
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((evt.clientX - rect.left) / rect.width) * 280;
    const frac = Math.max(0, Math.min(1, (svgX - padL) / plotW));
    const s = frac * L;
    const xPos = padL + frac * plotW;

    const cPt = interpTraceAtS(curTrack.trace, s);
    const yS = padT + ((vMax - Math.max(vMin, Math.min(vMax, cPt.vKmh))) / (vMax - vMin)) * plotH;

    if (xhairS) { xhairS.setAttribute('x1', xPos.toFixed(1)); xhairS.setAttribute('x2', xPos.toFixed(1)); xhairS.setAttribute('opacity', '0.85'); }
    if (xdotS) { xdotS.setAttribute('cx', xPos.toFixed(1)); xdotS.setAttribute('cy', yS.toFixed(1)); xdotS.setAttribute('opacity', '1'); }

    let rightTxt = `${cPt.vKmh.toFixed(0)} km/j`;
    let rightCls = cPt.phase === 'brake' ? 'text-rose-300' : cPt.phase === 'corner' ? 'text-sky-300' : 'text-emerald-300';

    if (refTrack && refTrack.trace) {
      const rPt = interpTraceAtS(refTrack.trace, s);
      const yRef = padT + ((vMax - Math.max(vMin, Math.min(vMax, rPt.vKmh))) / (vMax - vMin)) * plotH;
      if (xdotRef) { xdotRef.setAttribute('cx', xPos.toFixed(1)); xdotRef.setAttribute('cy', yRef.toFixed(1)); xdotRef.setAttribute('opacity', '1'); }

      const dt = cPt.t - rPt.t;
      if (xhairD && xdotD) {
        const yD = padTD + ((dtLim - Math.max(-dtLim, Math.min(dtLim, dt))) / (2 * dtLim)) * plotHD;
        xhairD.setAttribute('x1', xPos.toFixed(1)); xhairD.setAttribute('x2', xPos.toFixed(1)); xhairD.setAttribute('opacity', '0.85');
        xdotD.setAttribute('cx', xPos.toFixed(1)); xdotD.setAttribute('cy', yD.toFixed(1)); xdotD.setAttribute('opacity', '1');
      }
      rightTxt = `${cPt.vKmh.toFixed(0)} vs ${rPt.vKmh.toFixed(0)} · Δt ${dt >= 0 ? '+' : ''}${dt.toFixed(2)}s`;
      rightCls = dt <= -0.01 ? 'text-emerald-300' : dt >= 0.01 ? 'text-rose-300' : 'text-slate-200';
    }

    readoutEl.innerHTML = `<span class="truncate">${(s / 1000).toFixed(2)} km · ${cPt.label}</span><span class="${rightCls} font-bold shrink-0">${rightTxt}</span>`;
  };

  const handleLeave = () => {
    if (xhairS) xhairS.setAttribute('opacity', '0');
    if (xdotS) xdotS.setAttribute('opacity', '0');
    if (xdotRef) xdotRef.setAttribute('opacity', '0');
    if (xhairD) xhairD.setAttribute('opacity', '0');
    if (xdotD) xdotD.setAttribute('opacity', '0');
    readoutEl.innerHTML = defaultReadoutHTML();
  };

  [speedSvg, deltaSvg].filter(Boolean).forEach((svgEl) => {
    svgEl.onpointermove = (e) => handleMove(svgEl, e);
    svgEl.onpointerleave = handleLeave;
  });
}

function renderPresetButtons() {
  presetGrid.innerHTML = '';
  Object.values(PRESETS).forEach((pr) => {
    const active = pr.id === activePresetId;
    const btn = document.createElement('button');
    btn.className = `px-2.5 py-2 rounded-xl text-left border transition ${
      active
        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
    }`;
    btn.innerHTML = `<div class="text-[11px] font-bold leading-tight">${pr.label.split(' (')[0]}</div>
      <div class="text-[9.5px] ${active ? 'text-blue-100' : 'text-slate-400'} mt-0.5">${pr.badge}</div>`;
    btn.onclick = () => {
      activePresetId = pr.id;
      state = { ...pr.params };
      syncInputsFromState();
      renderPresetButtons();
      renderScenarioButtons();
      renderDrivingStyleButtons();
      updateAll();
    };
    presetGrid.appendChild(btn);
  });
  const cur = PRESETS[activePresetId];
  presetDesc.innerHTML = cur
    ? `<strong>${cur.label}:</strong> ${cur.desc}`
    : 'Konfigurasi tersuai oleh pelajar.';
}

function renderScenarioButtons() {
  scenarioGrid.innerHTML = '';
  Object.values(TRACK_SCENARIOS).forEach((sc) => {
    const active = state.activeScenario === sc.id;
    const btn = document.createElement('button');
    btn.className = `px-2.5 py-2 rounded-xl text-left border transition ${
      active
        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
        : 'border-slate-200 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50/50'
    }`;
    btn.innerHTML = `<div class="text-[11px] font-bold leading-tight">${sc.label}</div>
      <div class="text-[9.5px] ${active ? 'text-blue-100' : 'text-slate-500'} mt-0.5">${sc.sub}</div>`;
    btn.onclick = () => {
      state.activeScenario = sc.id;
      state.speedKmh = sc.speedKmh;
      state.maneuverAyG = sc.maneuverAyG;
      state.brakingG = sc.brakingG;
      state.throttlePct = sc.throttlePct;
      state.drsActive = sc.drsActive && state.wingEnabled;
      state.airbrakeActive = sc.airbrakeActive && state.wingEnabled;
      syncInputsFromState();
      renderScenarioButtons();
      updateAll();
    };
    scenarioGrid.appendChild(btn);
  });
  const activeSc = TRACK_SCENARIOS[state.activeScenario] || TRACK_SCENARIOS.corner;
  scenarioDesc.innerHTML = `<strong>${activeSc.label}:</strong> ${activeSc.desc}`;
  if (scenarioChallenge) {
    scenarioChallenge.innerHTML = `<strong>🎯 Cabaran Mini:</strong> ${activeSc.challenge}`;
  }
}

function syncDynamicSecondSlider() {
  const lbl = document.getElementById('lbl-dynSecond');
  const valEl = document.getElementById('val-dynSecond');
  const inp = document.getElementById('inp-dynSecond');

  if (state.activeScenario === 'braking' || state.activeScenario === 'heavy_brake') {
    lbl.textContent = 'Nyahpecutan Brek (G)';
    inp.min = '0.2'; inp.max = '1.8'; inp.step = '0.1';
    inp.value = state.brakingG;
    valEl.textContent = `${state.brakingG.toFixed(1)} G`;
    valEl.className = 'font-mono font-semibold text-rose-600';
  } else if (state.activeScenario === 'corner_exit') {
    lbl.textContent = 'Pendikit Keluar Hairpin (%)';
    inp.min = '0'; inp.max = '100'; inp.step = '5';
    inp.value = state.throttlePct;
    valEl.textContent = `${state.throttlePct}% Gas`;
    valEl.className = 'font-mono font-semibold text-emerald-600';
  } else if (state.activeScenario === 'straight') {
    lbl.textContent = 'Pendikit Laluan Lurus (%)';
    inp.min = '0'; inp.max = '100'; inp.step = '5';
    inp.value = state.throttlePct;
    valEl.textContent = `${state.throttlePct}% Gas`;
    valEl.className = 'font-mono font-semibold text-blue-600';
  } else {
    lbl.textContent = 'Daya Selekoh Sasaran (G)';
    inp.min = '0.3'; inp.max = '2.1'; inp.step = '0.05';
    inp.value = state.maneuverAyG;
    valEl.textContent = `${state.maneuverAyG.toFixed(2)} G`;
    valEl.className = 'font-mono font-semibold text-amber-600';
  }
}

function syncInputsFromState() {
  state = enforceConstraints(state);
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  };
  setVal('inp-splitterLength', state.splitterLength);
  setVal('inp-frontRideHeight', state.frontRideHeight);
  setVal('inp-diffuserAngle', state.diffuserAngle);
  setVal('inp-diffuserLength', state.diffuserLength);
  setVal('inp-rearRideHeight', state.rearRideHeight);
  setVal('sel-wingProfile', state.wingProfile);
  setVal('inp-wingAoA', state.wingAoA);
  setVal('inp-wingSpan', state.wingSpan);
  setVal('inp-wingChord', state.wingChord);
  setVal('inp-wingHeight', state.wingHeight);
  setVal('inp-speedKmh', state.speedKmh);
  setVal('inp-dynSpeed', state.speedKmh);
  setVal('inp-yawDeg', state.yawDeg);
  setVal('inp-springFront', state.springFrontCorner);
  setVal('inp-springRear', state.springRearCorner);
  setVal('inp-arbFront', state.arbFront);
  setVal('inp-arbRear', state.arbRear);
  setVal('inp-brakeBias', state.brakeBiasFront);
  setVal('inp-awdSplit', state.awdFrontPct);

  syncDynamicSecondSlider();

  document.getElementById('chk-wingEnabled').checked = state.wingEnabled;
  document.getElementById('wing-controls').style.opacity = state.wingEnabled ? '1' : '0.45';
  document.getElementById('wing-controls').style.pointerEvents = state.wingEnabled ? 'auto' : 'none';

  document.querySelectorAll('.canard-btn').forEach((b) => {
    const on = Number(b.dataset.canards) === state.canards;
    b.className = `canard-btn py-1.5 rounded-lg border text-[11px] font-semibold transition ${
      on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
    }`;
  });
  document.querySelectorAll('.strake-btn').forEach((b) => {
    const on = Number(b.dataset.strakes) === state.diffuserStrakes;
    b.className = `strake-btn py-1 rounded-lg border text-[11px] font-semibold transition ${
      on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
    }`;
  });
  document.querySelectorAll('.ep-btn').forEach((b) => {
    const on = b.dataset.ep === state.endplateSize;
    b.className = `ep-btn py-1 rounded-lg border text-[11px] font-semibold transition ${
      on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
    }`;
  });
  document.querySelectorAll('.surface-btn').forEach((b) => {
    const on = b.dataset.surface === state.trackSurface;
    const activeCls = b.dataset.surface === 'wet'
      ? 'border-sky-600 bg-sky-600 text-white'
      : 'border-blue-600 bg-blue-600 text-white';
    b.className = `surface-btn py-1 rounded-lg border text-[10.5px] font-semibold transition ${
      on ? activeCls : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
    }`;
  });

  const btnAbs = document.getElementById('btn-abs');
  if (btnAbs) {
    btnAbs.textContent = state.absEnabled
      ? 'Motorsport ABS: ON (GT3 4-Saluran)'
      : 'Motorsport ABS: OFF (Mekanikal Tulen)';
    btnAbs.className = `w-full py-1.5 px-2.5 rounded-xl border text-[11px] font-semibold transition ${
      state.absEnabled
        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-sky-50'
    }`;
  }

  const btnDrs = document.getElementById('btn-drs');
  btnDrs.textContent = state.drsActive ? 'DRS: AKTIF (-12°)' : 'DRS: TUTUP';
  btnDrs.className = `py-2 px-2 rounded-xl border text-xs font-semibold transition ${
    state.drsActive ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50'
  }`;

  const btnAir = document.getElementById('btn-airbrake');
  btnAir.textContent = state.airbrakeActive ? 'Airbrake: AKTIF' : 'Airbrake: TUTUP';
  btnAir.className = `py-2 px-2 rounded-xl border text-xs font-semibold transition ${
    state.airbrakeActive ? 'bg-amber-500 text-white border-amber-500' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-amber-50'
  }`;

  const btnLapDrs = document.getElementById('btn-lap-drs');
  if (btnLapDrs) {
    btnLapDrs.disabled = !state.wingEnabled;
    btnLapDrs.style.opacity = state.wingEnabled ? '1' : '0.45';
    btnLapDrs.textContent = state.lapAutoDrs ? 'Auto-DRS: ON (Lurus)' : 'Auto-DRS: OFF';
    btnLapDrs.className = `py-2 px-2 rounded-xl border text-[11px] font-semibold transition ${
      state.lapAutoDrs
        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50'
    }`;
  }

  const btnLapAir = document.getElementById('btn-lap-airbrake');
  if (btnLapAir) {
    btnLapAir.disabled = !state.wingEnabled;
    btnLapAir.style.opacity = state.wingEnabled ? '1' : '0.45';
    btnLapAir.textContent = state.lapAutoAirbrake ? 'Auto-Airbrake: ON' : 'Auto-Airbrake: OFF';
    btnLapAir.className = `py-2 px-2 rounded-xl border text-[11px] font-semibold transition ${
      state.lapAutoAirbrake
        ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-amber-50'
    }`;
  }
}

let lastResult = null;
let rafPending = false;

function scheduleUpdate() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    updateAll();
  });
}

function updateAll() {
  const isWindTunnel = (activeTab === 'kit');
  const res = solveCarAero(state, { isWindTunnel });
  lastResult = res;
  const p = res.params;
  const dyn = res.dynamics4W;

  // Label Tab 1 & Tab 2
  document.getElementById('val-splitterLength').textContent = `${p.splitterLength} mm`;
  document.getElementById('val-frontRideHeight').textContent = `${p.frontRideHeight} mm`;
  document.getElementById('val-diffuserAngle').textContent = `${p.diffuserAngle.toFixed(1)}°`;
  document.getElementById('val-diffuserLength').textContent = `${p.diffuserLength} mm`;
  document.getElementById('val-rearRideHeight').textContent = `${p.rearRideHeight} mm`;
  document.getElementById('val-wingAoA').textContent = `${p.wingAoA.toFixed(1)}°`;
  document.getElementById('val-wingSpan').textContent = `${p.wingSpan} mm`;
  document.getElementById('val-wingChord').textContent = `${p.wingChord} mm`;
  document.getElementById('val-wingHeight').textContent = `${p.wingHeight} mm`;
  document.getElementById('val-speedKmh').textContent = `${p.speedKmh} km/j (${res.speedMs.toFixed(1)} m/s)`;
  document.getElementById('val-yawDeg').textContent = `${p.yawDeg.toFixed(1)}°`;

  // Label Tab 3 (Casis & AWD)
  document.getElementById('val-lltd-badge').textContent = `LLTD: ${res.lltdFrontPct.toFixed(1)}% F`;
  document.getElementById('val-springFront').textContent = `${p.springFrontCorner} N/mm (${res.fnFrontHz.toFixed(2)} Hz)`;
  document.getElementById('val-springRear').textContent = `${p.springRearCorner} N/mm (${res.fnRearHz.toFixed(2)} Hz)`;
  document.getElementById('val-arbFront').textContent = `${p.arbFront} kNm/rad`;
  document.getElementById('val-arbRear').textContent = `${p.arbRear} kNm/rad`;
  document.getElementById('val-brakeBias').textContent = `${p.brakeBiasFront.toFixed(1)}% F (Opt ${dyn.optBrakeBiasPct.toFixed(0)}%)`;
  document.getElementById('val-awdSplit').textContent = p.awdFrontPct === 0 ? '0:100 RWD' : `${p.awdFrontPct}:${100 - p.awdFrontPct} AWD`;

  // Label & Kad Tab 4 (Dinamik Berpandu)
  document.getElementById('val-dynSpeed').textContent = `${p.speedKmh} km/j`;
  syncDynamicSecondSlider();

  document.getElementById('d-radius').textContent = Number.isFinite(dyn.turnRadius_m)
    ? `R = ${Math.round(dyn.turnRadius_m)} m (${dyn.handlingState.split(' (')[0]})`
    : dyn.handlingState;
  document.getElementById('d-centrip').textContent = dyn.ayG > 0.05
    ? `${(dyn.centripetalForceN / 1000).toFixed(1)} kN · Roll ${dyn.rollAngleDeg.toFixed(1)}°`
    : dyn.axG < -0.15
    ? `Brek ${Math.abs(dyn.axG).toFixed(1)}G · Drag ${res.totalDrag.toFixed(0)} N`
    : `Pecut ${dyn.axG.toFixed(2)}G · Drag ${res.totalDrag.toFixed(0)} N`;

  const dBeta = document.getElementById('d-beta');
  if (dBeta) {
    dBeta.textContent = `β ${dyn.bodySlipAngleDeg >= 0 ? '+' : ''}${dyn.bodySlipAngleDeg.toFixed(1)}° · δ ${dyn.steerAngleDeg.toFixed(1)}°`;
    dBeta.className = `font-mono font-semibold text-right ${dyn.isSpinOut ? 'text-rose-400' : Math.abs(dyn.bodySlipAngleDeg) > 6 || dyn.steerAngleDeg > 8 ? 'text-amber-300' : 'text-emerald-300'}`;
  }

  const cw = dyn.criticalWheel;
  const dTire = document.getElementById('d-tire');
  const cwTag = cw.shortTag ? ` ${cw.shortTag}` : '';
  dTire.textContent = `${cw.id}: ${Math.round(cw.util * 100)}%${cwTag} (${(cw.Fz / 1000).toFixed(1)} kN)`;
  dTire.className = `font-mono font-semibold text-right ${cw.saturated ? 'text-rose-400' : cw.absActive ? 'text-sky-300' : cw.util >= 0.8 ? 'text-amber-300' : 'text-cyan-300'}`;

  // Lencana Sisi 0.65G (Trail-Braking) & Lencana Motorsport ABS
  const tbPill = document.getElementById('trail-brake-pill');
  if (tbPill) {
    tbPill.classList.toggle('hidden', p.activeScenario !== 'braking');
    tbPill.textContent = `Sisi ${p.maneuverAyG.toFixed(2)}G`;
  }
  const absPill = document.getElementById('abs-active-pill');
  if (absPill) {
    absPill.classList.toggle('hidden', !p.absEnabled);
    absPill.textContent = dyn.absIntervened ? 'ABS AKTIF' : 'ABS ON';
  }
  const dYaw = document.getElementById('d-yaw');
  if (dYaw) {
    const ayw = res.aeroYaw;
    if (ayw && ayw.active) {
      const lossTag = ayw.rearDfLossPct >= 5 ? ` (−${ayw.rearDfLossPct.toFixed(0)}% DF Blkg)` : '';
      dYaw.textContent = `${ayw.psiFrontDeg >= 0 ? '+' : ''}${ayw.psiFrontDeg.toFixed(1)}° / ${ayw.psiRearDeg >= 0 ? '+' : ''}${ayw.psiRearDeg.toFixed(1)}°${lossTag}`;
      dYaw.className = `font-mono font-semibold ${ayw.rearDfLossPct >= 14 ? 'text-rose-400' : ayw.rearDfLossPct >= 5 ? 'text-amber-300' : 'text-sky-300'}`;
    } else {
      dYaw.textContent = `${p.yawDeg >= 0 ? '+' : ''}${p.yawDeg.toFixed(1)}° (Lurus)`;
      dYaw.className = 'font-mono font-semibold text-slate-300';
    }
  }

  // Kotak Naratif Sebab-Akibat di Tab 4
  const narBox = document.getElementById('narrative-box');
  narBox.textContent = res.narrativeText;
  narBox.className = res.status === 'danger'
    ? 'p-3 rounded-xl bg-rose-50/90 border border-rose-200 text-[11px] text-rose-900 leading-relaxed'
    : res.status === 'warn'
    ? 'p-3 rounded-xl bg-amber-50/90 border border-amber-200 text-[11px] text-amber-900 leading-relaxed'
    : 'p-3 rounded-xl bg-emerald-50/90 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed';

  // Kad Metrik Gelap (Kanan Bawah)
  const uPct = Math.round(res.underbodySharePct);
  const upPct = Math.max(0, 100 - uPct);
  const srcShort = (res.dfUnderbody + res.dfUpper) > 20 ? `${uPct}:${upPct}` : 'Base';
  document.getElementById('m-df').textContent = `${res.totalDownforce.toFixed(0)} N (${res.downforceKgf.toFixed(0)}kg · ${srcShort})`;
  document.getElementById('m-drag').textContent = `${res.totalDrag.toFixed(0)} N · L/D ${res.ldRatio.toFixed(2)}`;
  document.getElementById('m-bal').textContent = `${res.aeroBalanceLabel} · ${res.lltdFrontPct.toFixed(1)}%`;
  const kusEl = document.getElementById('m-kus');
  kusEl.textContent = `${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)} °/g · ${res.vCrossKmh ? `V×${res.vCrossKmh.toFixed(0)}` : 'Stabil'}`;
  kusEl.className = `font-mono font-semibold ${res.kusCurrent < 0 ? 'text-rose-400' : 'text-emerald-300'}`;
  document.getElementById('m-rh').textContent = `${res.hf_dyn_mm.toFixed(0)}/${res.hr_dyn_mm.toFixed(0)} (${res.hf_brake_check_mm.toFixed(0)}) · ${res.fnAvgHz.toFixed(1)}Hz`;
  document.getElementById('m-corner').textContent = `${res.corneringG80.toFixed(2)} G · ${res.corneringG200.toFixed(2)} G`;
  document.getElementById('m-perf').textContent = `${res.vMaxKmh.toFixed(0)} km/j · ${res.brakingDist200to80_m.toFixed(1)} m`;

  // SATU SUMBER KEBENARAN STATUS (Banner Atas + Lencana Tab 4 + Lencana Kanan Bawah)
  const banner = document.getElementById('status-banner');
  const mBadge = document.getElementById('badge-metric-status');
  const dynBadge = document.getElementById('dyn-badge');

  if (res.status === 'danger') {
    banner.className = 'px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tracking-wide bg-rose-50 text-rose-700 border border-rose-200';
    banner.textContent = `AMARAN · ${res.warnings[0]?.title || res.balanceVerdict}`;
    mBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
    mBadge.textContent = 'KRITIKAL';
    dynBadge.className = 'px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-rose-500/20 text-rose-300';
    dynBadge.textContent = 'AMARAN';
  } else if (res.status === 'warn') {
    banner.className = 'px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tracking-wide bg-amber-50 text-amber-800 border border-amber-200';
    banner.textContent = `PERHATIAN · ${res.balanceVerdict}`;
    mBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
    mBadge.textContent = res.balanceMode === 'net_lift' ? 'DAYA ANGKAT' : 'PERHATIAN';
    dynBadge.className = 'px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-amber-500/20 text-amber-300';
    dynBadge.textContent = 'PERHATIAN';
  } else {
    banner.className = 'px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tracking-wide bg-emerald-50 text-emerald-700 border border-emerald-200';
    banner.textContent = `SEIMBANG · L/D ${res.ldRatio.toFixed(2)} · K_us ${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)}`;
    mBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    mBadge.textContent = 'LANCAR';
    dynBadge.className = 'px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-500/20 text-emerald-300';
    dynBadge.textContent = 'SEIMBANG';
  }

  // Diagnostik Pintar Kontekstual (hanya dipaparkan jika ada amaran, atau ringkas jika sihat di Tab 1-3)
  const diagBox = document.getElementById('diag-box');
  if (res.warnings.length === 0) {
    diagBox.innerHTML = (activeTab === 'dynamic' || activeTab === 'circuit')
      ? ''
      : `<div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800">
          <strong>✓ Reka Bentuk Seimbang:</strong> Aliran lancar (L/D ${res.ldRatio.toFixed(2)}), imbangan ${res.aeroBalanceLabel}, dan K<sub>us</sub> stabil (${res.kusCurrent >= 0 ? '+' : ''}${res.kusCurrent.toFixed(2)} °/g).
        </div>`;
  } else {
    diagBox.innerHTML = res.warnings.map((w) => {
      const cls = w.level === 'danger'
        ? 'bg-rose-50 border-rose-200 text-rose-800'
        : w.level === 'warn'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-sky-50 border-sky-200 text-sky-800';
      return `<div class="p-2.5 rounded-xl border text-[11px] leading-snug ${cls}">
        <strong>${w.title}:</strong> ${w.msg}
      </div>`;
    }).join('');
  }

  // Graf 2D SVG
  document.getElementById('chart-cp').innerHTML = renderCpProfileSVG(
    res.cpProfile,
    refResult ? refResult.cpProfile : null,
    res.components.diffuser.stalled
  );
  const tradeoffPts = computeTradeoffCurve(p);
  const benchmarks = getTradeoffBenchmarks(p.trackSurface);
  document.getElementById('chart-tradeoff').innerHTML = renderTradeoffSVG(tradeoffPts, res, refResult, benchmarks);
  const lapBar = document.getElementById('lap-times-bar');
  if (lapBar) {
    lapBar.innerHTML = renderVirtualLapsHTML(res.virtualLaps, refResult ? refResult.virtualLaps : null);
    lapBar.querySelectorAll('.lap-jump-btn').forEach((btn) => {
      btn.onclick = () => {
        activeTrackId = btn.dataset.trackJump;
        updateTrackPills();
        switchChartTab('lap');
        updateAll();
      };
    });
  }
  if (res.virtualLaps) {
    const curTr = res.virtualLaps[activeTrackId] || res.virtualLaps.fuji;
    const refTr = (refResult && refResult.virtualLaps) ? refResult.virtualLaps[activeTrackId] : null;
    const lapSpdEl = document.getElementById('chart-lap-speed');
    const lapDelEl = document.getElementById('chart-lap-delta');
    const lblBot = document.getElementById('lbl-lap-bottom');
    if (lapSpdEl) lapSpdEl.innerHTML = renderCircuitSpeedTraceSVG(curTr, refTr);
    if (lapDelEl) lapDelEl.innerHTML = renderCircuitDeltaOrPhaseHTML(curTr, refTr);
    if (lblBot) {
      lblBot.innerHTML = refTr
        ? '2. Lengkung Delta Masa &Delta;t(s) Gaya F1 (vs Rujukan A)'
        : '2. Pecahan Fasa &amp; Masa Sektor (S1–S3)';
    }
    attachLapTraceHover(curTr, refTr);

    // Kemas kini Tab 3 (Litar): Kad Trio Asia, Profil Litar & Kad Nasihat Jurutera Litar
    const cGrid = document.getElementById('circuit-card-grid');
    if (cGrid) {
      const tracksArr = [res.virtualLaps.fuji, res.virtualLaps.sepang, res.virtualLaps.suzuka];
      cGrid.innerHTML = tracksArr.map((tr) => {
        const isSel = tr.id === activeTrackId;
        const isRec = tr.id === res.virtualLaps.bestTrackId;
        let subLine = `${tr.vPeakKmh.toFixed(0)} km/j`;
        if (refResult && refResult.virtualLaps && refResult.virtualLaps[tr.id]) {
          const dt = tr.totalSec - refResult.virtualLaps[tr.id].totalSec;
          subLine = `${dt >= 0 ? '+' : ''}${dt.toFixed(2)}s`;
        }
        return `
          <button type="button" data-circuit-pick="${tr.id}" class="circuit-pick-btn px-2 py-2 rounded-xl text-left border transition ${
            isSel
              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
              : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50'
          }">
            <div class="flex items-center justify-between text-[10.5px] font-bold">
              <span>${tr.shortName}</span>
              ${isRec ? `<span class="w-1.5 h-1.5 rounded-full ${isSel ? 'bg-amber-300' : 'bg-blue-600'}" title="Karakter litar paling sesuai"></span>` : ''}
            </div>
            <div class="font-mono text-[11.5px] font-bold mt-0.5">${tr.formatted}</div>
            <div class="font-mono text-[9px] ${isSel ? 'text-blue-100' : 'text-slate-500'}">${subLine}</div>
          </button>`;
      }).join('');
      cGrid.querySelectorAll('.circuit-pick-btn').forEach((b) => {
        b.onclick = () => {
          activeTrackId = b.dataset.circuitPick;
          updateTrackPills();
          updateAll();
        };
      });
    }

    const cProfEl = document.getElementById('circuit-profile-desc');
    if (cProfEl) {
      cProfEl.innerHTML = `<strong>${curTr.name} (${(curTr.lengthM / 1000).toFixed(2)} km):</strong> ${curTr.profileDesc}`;
    }

    const cAdvEl = document.getElementById('circuit-advice-box');
    if (cAdvEl) {
      const pt = curTr.phaseTimes;
      const aeroTags = [
        p.lapAutoDrs ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-mono">AUTO-DRS</span>' : '',
        p.lapAutoAirbrake ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono">AUTO-AIRBRK</span>' : ''
      ].filter(Boolean).join(' ');
      cAdvEl.innerHTML = `
        <div class="flex items-center justify-between pb-1.5 border-b border-slate-800">
          <span class="font-bold text-white text-[11.5px]">Nasihat Jurutera · ${curTr.shortName}</span>
          <div class="flex items-center gap-1">${aeroTags || '<span class="text-[9.5px] font-mono text-sky-300">Aero Asas</span>'}</div>
        </div>
        <div class="flex justify-between text-[10.5px] font-mono text-slate-300">
          <span>Pecut ${pt.accelPct.toFixed(0)}% · Selekoh ${pt.cornerPct.toFixed(0)}% · Brek ${pt.brakePct.toFixed(0)}%</span>
          <span class="text-sky-300 font-bold">V<sub>pk</sub> ${curTr.vPeakKmh.toFixed(0)}</span>
        </div>
        <p class="text-[11px] text-slate-200 leading-relaxed pt-0.5">${curTr.advice}</p>`;
    }

    // Kemas kini Paparan Telemetri Layar Lebar jika sedang dibuka
    if (telemetryExpanded) {
      const fSpdEl = document.getElementById('full-chart-speed');
      const fBotEl = document.getElementById('full-chart-bottom');
      const fCardEl = document.getElementById('full-telemetry-cards');
      const fStyleEl = document.getElementById('full-style-badge');
      const fBotTitle = document.getElementById('full-bottom-title');

      if (fStyleEl) fStyleEl.textContent = `Gaya: ${curTr.drivingStyleLabel}`;
      if (fSpdEl) fSpdEl.innerHTML = renderFullTelemetrySpeedSVG(curTr, refTr);

      const effectiveBotMode = (fullBottomMode === 'delta' && refTr)
        ? 'delta'
        : (fullBottomMode === 'auto' && refTr)
        ? 'delta'
        : 'ax';

      document.querySelectorAll('.bot-mode-btn').forEach((b) => {
        const isDeltaBtn = b.dataset.botmode === 'delta';
        b.disabled = isDeltaBtn && !refTr;
        b.style.opacity = (isDeltaBtn && !refTr) ? '0.45' : '1';
        const active = b.dataset.botmode === effectiveBotMode;
        b.className = `bot-mode-btn px-2 py-0.5 rounded-md transition ${
          active ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
        }`;
      });
      if (fBotTitle) {
        fBotTitle.innerHTML = effectiveBotMode === 'delta'
          ? '2. Lengkung Delta Masa Terkumpul &Delta;t(s) Gaya F1 (Semasa vs Rujukan A)'
          : '2. Profil Pecutan &amp; Nyahpecutan Membujur a<sub>x</sub>(s) (+G Pecut / −G Brek &amp; Luncur)';
      }
      if (fBotEl) fBotEl.innerHTML = renderFullTelemetryBottomSVG(curTr, refTr, effectiveBotMode);
      if (fCardEl) fCardEl.innerHTML = renderFullTelemetrySummaryHTML(curTr, refTr);
      attachFullTelemetryHover(curTr, refTr);
    }
  }
  document.getElementById('chart-kus').innerHTML = renderKusCurveSVG(
    res.kusCurve,
    refResult ? refResult.kusCurve : null,
    res
  );
  document.getElementById('chart-friction').innerHTML = renderFrictionCirclesSVG(dyn);

  // Model 3D Kontekstual
  vizOptions.activeTab = activeTab;
  viewer.updateCar(res, vizOptions);
}

// ==================== PENGENDALI ACARA ====================

function highlightCamBtn(camName) {
  document.querySelectorAll('.cam-btn').forEach((b) => {
    const on = b.dataset.cam === camName;
    b.className = on
      ? 'cam-btn px-2 py-1 rounded-full text-blue-600 bg-blue-50 font-semibold transition'
      : 'cam-btn px-1.5 py-1 rounded-full hover:bg-slate-100 transition';
  });
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.onclick = () => {
    const prevTab = activeTab;
    activeTab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.dataset.tab === activeTab;
      b.className = `tab-btn py-1.5 rounded-lg transition ${on ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;
    });
    ['kit', 'chassis', 'circuit', 'dynamic'].forEach((t) => {
      document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== activeTab);
    });
    // Pemetaan 1-ke-1 antara Tab Kiri dan Panel Graf Kanan:
    // 1. Kit -> Aero | 2. Casis -> Dinamik | 3. Litar -> Litar v(s) | 4. Dinamik -> Dinamik
    if (activeTab === 'kit') switchChartTab('aero');
    else if (activeTab === 'circuit') switchChartTab('lap');
    else switchChartTab('dyn');

    if (activeTab === 'dynamic' && prevTab !== 'dynamic') {
      viewer.setCameraPreset('iso', true);
      highlightCamBtn('iso');
    } else if (prevTab === 'dynamic' && activeTab !== 'dynamic') {
      viewer.setCameraPreset('iso', false);
      highlightCamBtn('iso');
    }
    updateAll();
  };
});

document.querySelectorAll('.chart-tab-btn').forEach((btn) => {
  btn.onclick = () => switchChartTab(btn.dataset.charttab);
});

document.querySelectorAll('.track-pill-btn').forEach((btn) => {
  btn.onclick = () => {
    activeTrackId = btn.dataset.track;
    updateTrackPills();
    updateAll();
  };
});

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.onclick = () => {
    highlightCamBtn(btn.dataset.cam);
    viewer.setCameraPreset(btn.dataset.cam, activeTab === 'dynamic');
  };
});

document.getElementById('chk-labels').onchange = (e) => {
  vizOptions.showLabels = e.target.checked;
  if (lastResult) viewer.updateCar(lastResult, vizOptions);
};
document.getElementById('chk-transparent').onchange = (e) => {
  vizOptions.transparentBody = e.target.checked;
  if (lastResult) viewer.updateCar(lastResult, vizOptions);
};
document.getElementById('chk-section').onchange = (e) => {
  viewer.setSectionView(e.target.checked);
  if (lastResult) viewer.updateCar(lastResult, vizOptions);
};
document.getElementById('viz-cp').onchange = (e) => { vizOptions.showCpMap = e.target.checked; updateAll(); };
document.getElementById('viz-stream').onchange = (e) => { vizOptions.showStreamlines = e.target.checked; updateAll(); };
document.getElementById('viz-vectors').onchange = (e) => { vizOptions.showVectors = e.target.checked; updateAll(); };
document.getElementById('viz-ghost').onchange = (e) => { vizOptions.showGhostCar = e.target.checked; updateAll(); };

function bindSlider(id, key, isFloat = false) {
  const el = document.getElementById(id);
  el.oninput = (e) => {
    activePresetId = 'custom';
    state[key] = isFloat ? parseFloat(e.target.value) : parseInt(e.target.value, 10);
    if (key === 'speedKmh') {
      document.getElementById('inp-speedKmh').value = state.speedKmh;
      document.getElementById('inp-dynSpeed').value = state.speedKmh;
    }
    state = enforceConstraints(state);
    renderPresetButtons();
    scheduleUpdate();
  };
}

bindSlider('inp-splitterLength', 'splitterLength');
bindSlider('inp-frontRideHeight', 'frontRideHeight');
bindSlider('inp-diffuserAngle', 'diffuserAngle', true);
bindSlider('inp-diffuserLength', 'diffuserLength');
bindSlider('inp-rearRideHeight', 'rearRideHeight');
bindSlider('inp-wingAoA', 'wingAoA', true);
bindSlider('inp-wingSpan', 'wingSpan');
bindSlider('inp-wingChord', 'wingChord');
bindSlider('inp-wingHeight', 'wingHeight');
bindSlider('inp-speedKmh', 'speedKmh');
bindSlider('inp-dynSpeed', 'speedKmh');
bindSlider('inp-yawDeg', 'yawDeg', true);
bindSlider('inp-springFront', 'springFrontCorner');
bindSlider('inp-springRear', 'springRearCorner');
bindSlider('inp-arbFront', 'arbFront');
bindSlider('inp-arbRear', 'arbRear');
bindSlider('inp-brakeBias', 'brakeBiasFront', true);
bindSlider('inp-awdSplit', 'awdFrontPct');

// Slider ke-2 kontekstual di Tab 4 Dinamik
document.getElementById('inp-dynSecond').oninput = (e) => {
  const val = parseFloat(e.target.value);
  if (state.activeScenario === 'braking' || state.activeScenario === 'heavy_brake') state.brakingG = val;
  else if (state.activeScenario === 'corner_exit' || state.activeScenario === 'straight') state.throttlePct = Math.round(val);
  else state.maneuverAyG = val;
  state = enforceConstraints(state);
  scheduleUpdate();
};

document.getElementById('sel-wingProfile').onchange = (e) => {
  activePresetId = 'custom';
  state.wingProfile = e.target.value;
  renderPresetButtons();
  updateAll();
};

document.getElementById('chk-wingEnabled').onchange = (e) => {
  activePresetId = 'custom';
  state.wingEnabled = e.target.checked;
  syncInputsFromState();
  renderPresetButtons();
  updateAll();
};

document.querySelectorAll('.canard-btn').forEach((b) => {
  b.onclick = () => {
    activePresetId = 'custom';
    state.canards = Number(b.dataset.canards);
    syncInputsFromState();
    renderPresetButtons();
    updateAll();
  };
});

document.querySelectorAll('.strake-btn').forEach((b) => {
  b.onclick = () => {
    activePresetId = 'custom';
    state.diffuserStrakes = Number(b.dataset.strakes);
    syncInputsFromState();
    renderPresetButtons();
    updateAll();
  };
});

document.querySelectorAll('.ep-btn').forEach((b) => {
  b.onclick = () => {
    activePresetId = 'custom';
    state.endplateSize = b.dataset.ep;
    syncInputsFromState();
    renderPresetButtons();
    updateAll();
  };
});

document.querySelectorAll('.surface-btn').forEach((b) => {
  b.onclick = () => {
    activePresetId = 'custom';
    state.trackSurface = b.dataset.surface;
    syncInputsFromState();
    renderPresetButtons();
    updateAll();
  };
});

document.getElementById('btn-abs').onclick = () => {
  activePresetId = 'custom';
  state.absEnabled = !state.absEnabled;
  syncInputsFromState();
  renderPresetButtons();
  updateAll();
};

document.getElementById('btn-drs').onclick = () => {
  state.drsActive = !state.drsActive;
  if (state.drsActive) state.airbrakeActive = false;
  syncInputsFromState();
  updateAll();
};

document.getElementById('btn-airbrake').onclick = () => {
  state.airbrakeActive = !state.airbrakeActive;
  if (state.airbrakeActive) state.drsActive = false;
  syncInputsFromState();
  updateAll();
};

function toggleLockRef() {
  refResult = refResult ? null : lastResult;
  if (refResult) fullBottomMode = 'auto';
  syncLockRefButtons();
  updateAll();
}

document.getElementById('btn-lock-ref').onclick = toggleLockRef;
document.getElementById('btn-lock-ref-full').onclick = toggleLockRef;
document.getElementById('btn-report-full').onclick = () => exportLearningReportHTML(lastResult);

document.getElementById('btn-expand-telemetry').onclick = () => setTelemetryExpanded(true);
document.getElementById('btn-expand-telemetry-left').onclick = () => setTelemetryExpanded(true);
document.getElementById('btn-close-telemetry').onclick = () => setTelemetryExpanded(false);

document.querySelectorAll('.full-track-btn').forEach((btn) => {
  btn.onclick = () => {
    activeTrackId = btn.dataset.fulltrack;
    updateTrackPills();
    updateAll();
  };
});

document.querySelectorAll('.bot-mode-btn').forEach((btn) => {
  btn.onclick = () => {
    if (btn.dataset.botmode === 'delta' && !refResult) return;
    fullBottomMode = btn.dataset.botmode;
    updateAll();
  };
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && telemetryExpanded) {
    setTelemetryExpanded(false);
  }
});

function triggerStepExport(includeDomain) {
  const statusEl = document.getElementById('export-status');
  statusEl.classList.remove('hidden');
  statusEl.textContent = 'Memulakan Web Worker CAD...';

  if (!cadWorker) {
    cadWorker = new Worker(new URL('./cad.worker.js', import.meta.url), { type: 'module' });
  }
  cadWorker.onmessage = (e) => {
    const { status, message, buffer, filename } = e.data;
    if (status === 'progress') {
      statusEl.textContent = message;
    } else if (status === 'done') {
      downloadBlob(new Blob([buffer], { type: 'application/step' }), filename);
      statusEl.textContent = `✓ Berjaya dieksport: ${filename}`;
      setTimeout(() => statusEl.classList.add('hidden'), 4000);
    } else if (status === 'error') {
      statusEl.textContent = `Ralat eksport STEP: ${message}`;
    }
  };
  cadWorker.postMessage({ type: 'EXPORT_STEP', params: state, includeDomain });
}

document.getElementById('btn-lap-drs').onclick = () => {
  activePresetId = 'custom';
  state.lapAutoDrs = !state.lapAutoDrs;
  syncInputsFromState();
  renderPresetButtons();
  updateAll();
};

document.getElementById('btn-lap-airbrake').onclick = () => {
  activePresetId = 'custom';
  state.lapAutoAirbrake = !state.lapAutoAirbrake;
  syncInputsFromState();
  renderPresetButtons();
  updateAll();
};

const exportMenuBtn = document.getElementById('btn-export-menu');
const exportDropdown = document.getElementById('export-dropdown');
const closeExportMenu = () => exportDropdown.classList.add('hidden');
exportMenuBtn.onclick = (e) => {
  e.stopPropagation();
  exportDropdown.classList.toggle('hidden');
};
document.addEventListener('click', (e) => {
  if (!exportDropdown.contains(e.target) && e.target !== exportMenuBtn) {
    closeExportMenu();
  }
});

document.getElementById('btn-step-car').onclick = () => { closeExportMenu(); triggerStepExport(false); };
document.getElementById('btn-step-cfd').onclick = () => { closeExportMenu(); triggerStepExport(true); };
document.getElementById('btn-stl').onclick = () => { closeExportMenu(); exportSTLFromScene(viewer.getCarRootForSTL()); };
document.getElementById('btn-csv').onclick = () => { closeExportMenu(); exportSpeedSweepCSV(state); };
document.getElementById('btn-txt').onclick = () => { closeExportMenu(); exportParamsTXT(lastResult); };
document.getElementById('btn-report-top').onclick = () => exportLearningReportHTML(lastResult);

const modal = document.getElementById('modal-guide');
document.getElementById('btn-open-guide').onclick = () => modal.classList.remove('hidden');
document.getElementById('btn-close-guide').onclick = () => modal.classList.add('hidden');
modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

renderPresetButtons();
renderScenarioButtons();
renderDrivingStyleButtons();
syncLockRefButtons();
syncInputsFromState();
updateAll();
