import './style.css';
import { PRESETS, TRACK_SCENARIOS } from './presets.js';
import { solveCarAero, computeTradeoffCurve, enforceConstraints } from './aeroPhysics.js';
import { StudioViewer3D } from './viewer3D.js';
import { renderCpProfileSVG, renderTradeoffSVG } from './charts2D.js';
import {
  downloadBlob,
  exportSTLFromScene,
  exportSpeedSweepCSV,
  exportParamsTXT,
  exportLearningReportHTML
} from './paramExporter.js';

let state = { ...PRESETS.gt3_sepang.params };
let activePresetId = 'gt3_sepang';
let refResult = null;
let vizOptions = {
  transparentBody: true,
  showCpMap: true,
  showStreamlines: true,
  showVectors: true
};

const viewer = new StudioViewer3D(document.getElementById('canvas-container'));
let cadWorker = null;

const presetGrid = document.getElementById('preset-grid');
const presetDesc = document.getElementById('preset-desc');
const scenarioGrid = document.getElementById('scenario-grid');
const scenarioDesc = document.getElementById('scenario-desc');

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
    const btn = document.createElement('button');
    btn.className = 'px-2.5 py-2 rounded-xl text-left border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/50 transition';
    btn.innerHTML = `<div class="text-[11px] font-bold text-slate-800">${sc.label}</div>
      <div class="text-[9.5px] text-slate-500 mt-0.5">${sc.speedKmh} km/j</div>`;
    btn.onclick = () => {
      state.speedKmh = sc.speedKmh;
      state.brakingG = sc.brakingG;
      state.drsActive = sc.drsActive && state.wingEnabled;
      state.airbrakeActive = sc.airbrakeActive && state.wingEnabled;
      scenarioDesc.innerHTML = `<strong>${sc.label}:</strong> ${sc.desc}`;
      syncInputsFromState();
      updateAll();
    };
    scenarioGrid.appendChild(btn);
  });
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
  setVal('inp-trackSpeed', state.speedKmh);
  setVal('inp-yawDeg', state.yawDeg);
  setVal('inp-brakingG', state.brakingG);
  setVal('inp-springFront', state.springFrontCorner);
  setVal('inp-springRear', state.springRearCorner);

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
    b.className = `surface-btn py-1 rounded-lg border text-[11px] font-semibold transition ${
      on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
    }`;
  });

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
}

let lastResult = null;

function updateAll() {
  const res = solveCarAero(state);
  lastResult = res;
  const p = res.params;

  // Label nilai slider Tab 1 & Tab 2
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

  // Label Tab 3 (Suspensi, Kelajuan, Brek)
  document.getElementById('val-springFront').textContent = `${p.springFrontCorner} N/mm (${res.fnFrontHz.toFixed(2)} Hz)`;
  document.getElementById('val-springRear').textContent = `${p.springRearCorner} N/mm (${res.fnRearHz.toFixed(2)} Hz)`;
  document.getElementById('val-trackSpeed').textContent = `${p.speedKmh} km/j`;
  document.getElementById('val-brakingG').textContent = `${p.brakingG.toFixed(1)} G`;

  // Telemetri Platform di Tab 3
  document.getElementById('lbl-cop-pos').textContent = res.aeroBalanceValid
    ? `● CoP: ${res.copFromFrontPct.toFixed(1)}% WB`
    : `● CoP: ${res.aeroBalanceLabel}`;
  document.getElementById('bar-cop-pin').style.left = `${Math.max(5, Math.min(95, res.copFromFrontPct))}%`;

  const absDelta = Math.abs(res.deltaCopPct);
  const dirStr = absDelta < 0.2 ? '' : res.deltaCopPct < 0 ? ' ke Depan' : ' ke Blkg';
  const deltaEl = document.getElementById('val-deltaCop');
  deltaEl.textContent = res.aeroBalanceValid
    ? `${absDelta.toFixed(1)}%${dirStr} (${res.pitchStabilityLabel})`
    : res.pitchStabilityLabel;
  deltaEl.className = `font-mono font-semibold ${(!res.aeroBalanceValid || absDelta > 3.5) ? 'text-amber-300' : 'text-emerald-300'}`;

  document.getElementById('val-squatF').textContent = `${res.squatFront_mm.toFixed(1)} mm (Brek: ${res.hf_brake_check_mm.toFixed(0)}mm)`;
  document.getElementById('val-squatR').textContent = `${res.squatRear_mm.toFixed(1)} mm (Roll: ${res.rollDeg200.toFixed(1)}°)`;

  // Bar "Downforce Murah vs Mahal"
  const uPct = Math.round(res.underbodySharePct);
  const upPct = Math.max(0, 100 - uPct);
  document.getElementById('lbl-df-under').textContent = `Lantai (Murah): ${uPct}%`;
  document.getElementById('lbl-df-upper').textContent = `Atas (Mahal): ${upPct}%`;
  document.getElementById('bar-df-under').style.width = `${uPct}%`;
  document.getElementById('bar-df-upper').style.width = `${upPct}%`;
  document.getElementById('lbl-ld-under').textContent = `L/D Lantai: ${res.underbodyLD.toFixed(1)}`;
  document.getElementById('lbl-ld-upper').textContent = `L/D Sayap: ${res.upperLD.toFixed(1)}`;

  // Kad Metrik Gelap (Kanan Bawah)
  document.getElementById('m-df').textContent = `${res.totalDownforce.toFixed(0)} N (${res.downforceKgf.toFixed(0)} kgf)`;
  document.getElementById('m-source').textContent = (res.dfUnderbody + res.dfUpper) > 20 ? `${uPct}% Lantai · ${upPct}% Atas` : 'Tiada Kit Aktif';
  document.getElementById('m-drag').textContent = `${res.totalDrag.toFixed(0)} N · L/D ${res.ldRatio.toFixed(2)}`;
  document.getElementById('m-bal').textContent = res.aeroBalanceValid
    ? `${res.aeroBalanceFrontPct.toFixed(1)}% F (${res.deltaCopPct >= 0 ? '+' : ''}${res.deltaCopPct.toFixed(1)}%)`
    : res.aeroBalanceLabel;
  document.getElementById('m-rh').textContent = `${res.hf_dyn_mm.toFixed(0)}/${res.hr_dyn_mm.toFixed(0)} (${res.hf_brake_check_mm.toFixed(0)}) · ${res.fnAvgHz.toFixed(1)}Hz`;
  document.getElementById('m-corner').textContent = `${res.corneringG80.toFixed(2)} G · ${res.corneringG200.toFixed(2)} G`;
  document.getElementById('m-perf').textContent = `${res.vMaxKmh.toFixed(0)} km/j · ${res.brakingDist200to80_m.toFixed(1)} m`;

  // Banner Status & Lencana Metrik
  const banner = document.getElementById('status-banner');
  const mBadge = document.getElementById('badge-metric-status');
  if (res.status === 'danger') {
    banner.className = 'pointer-events-auto px-4 py-1 rounded-full text-[11px] font-semibold tracking-wide shadow-sm border bg-rose-50/95 text-rose-800 border-rose-200';
    banner.textContent = `AMARAN FIZIK — ${res.warnings[0]?.title.toUpperCase() || res.balanceVerdict.toUpperCase()}`;
    mBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
    mBadge.textContent = 'KRITIKAL';
  } else if (res.status === 'warn') {
    banner.className = 'pointer-events-auto px-4 py-1 rounded-full text-[11px] font-semibold tracking-wide shadow-sm border bg-amber-50/95 text-amber-800 border-amber-200';
    banner.textContent = `PERHATIAN — ${res.balanceVerdict.toUpperCase()} (${res.aeroBalanceLabel})`;
    mBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
    mBadge.textContent = res.balanceMode === 'net_lift' ? 'DAYA ANGKAT' : 'PERHATIAN';
  } else {
    banner.className = 'pointer-events-auto px-4 py-1 rounded-full text-[11px] font-semibold tracking-wide shadow-sm border bg-emerald-50/95 text-emerald-800 border-emerald-200';
    banner.textContent = `${res.balanceVerdict.toUpperCase()} — ALIRAN LANCAR (${p.speedKmh} KM/J · L/D ${res.ldRatio.toFixed(2)})`;
    mBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    mBadge.textContent = 'LANCAR';
  }

  // Diagnostik Pintar
  const diagBox = document.getElementById('diag-box');
  if (res.warnings.length === 0) {
    diagBox.innerHTML = `<div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800">
      <strong>✓ Platform &amp; Aero Seimbang:</strong> Aliran pada splitter, diffuser dan sayap belakang melekat lancar, manakala anjakan CoP kekal terkawal (${res.pitchStabilityLabel}).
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
  document.getElementById('chart-tradeoff').innerHTML = renderTradeoffSVG(tradeoffPts, res, refResult);

  // Model 3D
  viewer.updateCar(res, vizOptions);
}

// ==================== PENGENDALI ACARA ====================

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.onclick = () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.className = `tab-btn py-1.5 rounded-lg transition ${on ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;
    });
    ['kit', 'cfd', 'track'].forEach((t) => {
      document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tab);
    });
  };
});

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.cam-btn').forEach((b) => {
      b.className = 'cam-btn px-2.5 py-1 rounded-full hover:bg-slate-100 transition';
    });
    btn.className = 'cam-btn px-2.5 py-1 rounded-full text-blue-600 bg-blue-50 font-semibold transition';
    viewer.setCameraPreset(btn.dataset.cam);
  };
});

document.getElementById('chk-transparent').onchange = (e) => {
  vizOptions.transparentBody = e.target.checked;
  if (lastResult) viewer.updateCar(lastResult, vizOptions);
};

document.getElementById('chk-section').onchange = (e) => {
  viewer.setSectionView(e.target.checked);
  if (lastResult) viewer.updateCar(lastResult, vizOptions);
};

function bindSlider(id, key, isFloat = false) {
  const el = document.getElementById(id);
  el.oninput = (e) => {
    activePresetId = 'custom';
    state[key] = isFloat ? parseFloat(e.target.value) : parseInt(e.target.value, 10);
    if (key === 'speedKmh') {
      document.getElementById('inp-speedKmh').value = state.speedKmh;
      document.getElementById('inp-trackSpeed').value = state.speedKmh;
    }
    state = enforceConstraints(state);
    renderPresetButtons();
    updateAll();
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
bindSlider('inp-trackSpeed', 'speedKmh');
bindSlider('inp-yawDeg', 'yawDeg', true);
bindSlider('inp-brakingG', 'brakingG', true);
bindSlider('inp-springFront', 'springFrontCorner');
bindSlider('inp-springRear', 'springRearCorner');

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

document.getElementById('viz-cp').onchange = (e) => { vizOptions.showCpMap = e.target.checked; updateAll(); };
document.getElementById('viz-stream').onchange = (e) => { vizOptions.showStreamlines = e.target.checked; updateAll(); };
document.getElementById('viz-vectors').onchange = (e) => { vizOptions.showVectors = e.target.checked; updateAll(); };

const btnLockRef = document.getElementById('btn-lock-ref');
btnLockRef.onclick = () => {
  if (refResult) {
    refResult = null;
    btnLockRef.textContent = 'Kunci Rujukan (A)';
    btnLockRef.className = 'px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10.5px] font-semibold transition';
  } else {
    refResult = lastResult;
    btnLockRef.textContent = 'Padam Rujukan (A) ✕';
    btnLockRef.className = 'px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[10.5px] font-semibold transition';
  }
  updateAll();
};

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

document.getElementById('btn-step-car').onclick = () => triggerStepExport(false);
document.getElementById('btn-step-cfd').onclick = () => triggerStepExport(true);
document.getElementById('btn-stl').onclick = () => exportSTLFromScene(viewer.getCarRootForSTL());
document.getElementById('btn-csv').onclick = () => exportSpeedSweepCSV(state);
document.getElementById('btn-txt').onclick = () => exportParamsTXT(lastResult);
document.getElementById('btn-report-html').onclick = () => exportLearningReportHTML(lastResult);

const modal = document.getElementById('modal-guide');
document.getElementById('btn-open-guide').onclick = () => modal.classList.remove('hidden');
document.getElementById('btn-close-guide').onclick = () => modal.classList.add('hidden');
modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };

renderPresetButtons();
renderScenarioButtons();
syncInputsFromState();
updateAll();
