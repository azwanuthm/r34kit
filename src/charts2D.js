// Penjana Graf SVG Vektor 2D v20 (Profil Cp, Trade-Off, Kus(V), Bulatan 4 Tayar & Surihan Halaju 3-Fasa v(s) + Delta F1)
import { interpTraceAtS } from './aeroPhysics.js';

export function renderCpProfileSVG(cpProfile, refCpProfile, isDiffuserStalled) {
  const W = 280, H = 122;
  const padL = 32, padR = 10, padT = 16, padB = 22;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  const cpMax = 0.4, cpMin = -2.0;
  const xMap = (u) => padL + u * plotW;
  const yMap = (cp) => padT + ((cpMax - Math.max(cpMin, Math.min(cpMax, cp))) / (cpMax - cpMin)) * plotH;

  const toPath = (pts) => pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.u).toFixed(1)},${yMap(pt.cp).toFixed(1)}`).join(' ');
  const yZero = yMap(0);
  const mainPath = toPath(cpProfile);
  const fillPath = `${mainPath} L${xMap(1).toFixed(1)},${yZero.toFixed(1)} L${xMap(0).toFixed(1)},${yZero.toFixed(1)} Z`;
  const refPath = refCpProfile ? toPath(refCpProfile) : '';

  const strokeCol = isDiffuserStalled ? '#EF4444' : '#2563EB';
  const fillCol = isDiffuserStalled ? 'rgba(239,68,68,0.14)' : 'rgba(37,99,235,0.14)';

  return `
  <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto select-none">
    <rect x="${padL}" y="${padT}" width="${plotW * 0.22}" height="${plotH}" fill="rgba(6,182,212,0.07)"/>
    <rect x="${padL + plotW * 0.72}" y="${padT}" width="${plotW * 0.28}" height="${plotH}" fill="rgba(139,92,246,0.08)"/>
    <line x1="${padL}" y1="${yZero}" x2="${W - padR}" y2="${yZero}" stroke="#94A3B8" stroke-dasharray="3,2" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(-1.0)}" x2="${W - padR}" y2="${yMap(-1.0)}" stroke="#E2E8F0" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(-2.0)}" x2="${W - padR}" y2="${yMap(-2.0)}" stroke="#E2E8F0" stroke-width="1"/>
    <path d="${fillPath}" fill="${fillCol}"/>
    ${refPath ? `<path d="${refPath}" fill="none" stroke="#9333EA" stroke-width="1.4" stroke-dasharray="4,2"/>` : ''}
    <path d="${mainPath}" fill="none" stroke="${strokeCol}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="${padL - 4}" y="${yZero + 3}" text-anchor="end" font-size="8.5" fill="#64748B">0.0</text>
    <text x="${padL - 4}" y="${yMap(-1.0) + 3}" text-anchor="end" font-size="8.5" fill="#64748B">-1.0</text>
    <text x="${padL - 4}" y="${yMap(-2.0) + 3}" text-anchor="end" font-size="8.5" fill="#64748B">-2.0</text>
    <text x="${padL + plotW * 0.11}" y="${H - 6}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#0891B2">Splitter</text>
    <text x="${padL + plotW * 0.47}" y="${H - 6}" text-anchor="middle" font-size="8.5" fill="#64748B">Lantai Rata</text>
    <text x="${padL + plotW * 0.86}" y="${H - 6}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#7C3AED">Diffuser</text>
    <text x="${W - padR}" y="11" text-anchor="end" font-size="8.5" font-weight="600" fill="${strokeCol}">
      ${isDiffuserStalled ? 'STALL (Runtuh)' : 'Sedutan Cp (-)'}
    </text>
  </svg>`;
}

export function renderTradeoffSVG(curvePts, currentRes, refRes, benchmarks = []) {
  const W = 280, H = 136;
  const padL = 34, padR = 12, padT = 18, padB = 22;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  const allV = [
    ...curvePts.map((pt) => pt.vMaxKmh),
    currentRes.vMaxKmh,
    ...(refRes ? [refRes.vMaxKmh] : []),
    ...benchmarks.map((b) => b.vMaxKmh)
  ];
  const allG = [
    ...curvePts.map((pt) => pt.corneringG),
    currentRes.corneringG200,
    ...(refRes ? [refRes.corneringG200] : []),
    ...benchmarks.map((b) => b.corneringG)
  ];

  const vMin = Math.floor((Math.min(...allV) - 10) / 10) * 10;
  const vMax = Math.ceil((Math.max(...allV) + 12) / 10) * 10;
  const gMin = Math.max(0.6, Math.floor((Math.min(...allG) - 0.14) * 5) / 5);
  const gMax = Math.ceil((Math.max(...allG) + 0.18) * 5) / 5;

  const vSpan = Math.max(30, vMax - vMin);
  const gSpan = Math.max(0.4, gMax - gMin);

  const xMap = (v) => padL + ((Math.max(vMin, Math.min(vMax, v)) - vMin) / vSpan) * plotW;
  const yMap = (g) => padT + ((gMax - Math.max(gMin, Math.min(gMax, g))) / gSpan) * plotH;

  // Pisahkan lengkung kepada fasa normal (melekat) vs cabang pulangan menyusut / stall (merah putus-putus)
  let peakIdx = 0;
  for (let i = 1; i < curvePts.length; i++) {
    if (curvePts[i].corneringG >= curvePts[peakIdx].corneringG && !curvePts[i].stalled) {
      peakIdx = i;
    }
  }
  const normalPts = curvePts.slice(0, peakIdx + 1);
  const stallPts = curvePts.slice(peakIdx);
  const toPath = (pts) => pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.vMaxKmh).toFixed(1)},${yMap(pt.corneringG).toFixed(1)}`).join(' ');
  const normalPath = normalPts.length > 1 ? toPath(normalPts) : '';
  const stallPath = stallPts.length > 1 ? toPath(stallPts) : '';

  const pStart = curvePts[0];
  const pEnd = curvePts[curvePts.length - 1];
  const cx = xMap(currentRes.vMaxKmh);
  const cy = yMap(currentRes.corneringG200);

  // Penanda halus 3 pratetap industri (LD, GT3, TA) sebagai rujukan Pareto Frontier
  const benchMarksSVG = benchmarks.map((b) => {
    const bx = xMap(b.vMaxKmh);
    const by = yMap(b.corneringG);
    const dx = b.tag === 'LD' ? 5 : b.tag === 'TA' ? -6 : 5;
    const anchor = b.tag === 'TA' ? 'end' : 'start';
    return `
      <polygon points="${bx.toFixed(1)},${(by - 3).toFixed(1)} ${(bx + 3).toFixed(1)},${by.toFixed(1)} ${bx.toFixed(1)},${(by + 3).toFixed(1)} ${(bx - 3).toFixed(1)},${by.toFixed(1)}" fill="#94A3B8" opacity="0.85"/>
      <text x="${(bx + dx).toFixed(1)}" y="${(by + 2.5).toFixed(1)}" text-anchor="${anchor}" font-size="6.8" font-weight="700" fill="#94A3B8">${b.tag}</text>
    `;
  }).join('');

  let refSVG = '';
  if (refRes) {
    const rx = xMap(refRes.vMaxKmh);
    const ry = yMap(refRes.corneringG200);
    refSVG = `
      <line x1="${rx.toFixed(1)}" y1="${ry.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#9333EA" stroke-width="1.2" stroke-dasharray="2,2" opacity="0.75"/>
      <circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="4.0" fill="#9333EA" stroke="#FFFFFF" stroke-width="1.4"/>
    `;
  }

  const gMid = 0.5 * (gMin + gMax);
  const vMid = Math.round((0.5 * (vMin + vMax)) / 5) * 5;

  return `
  <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto select-none">
    <!-- Garis grid bersih -->
    <line x1="${padL}" y1="${yMap(gMax).toFixed(1)}" x2="${W - padR}" y2="${yMap(gMax).toFixed(1)}" stroke="#F1F5F9" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(gMid).toFixed(1)}" x2="${W - padR}" y2="${yMap(gMid).toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(gMin).toFixed(1)}" x2="${W - padR}" y2="${yMap(gMin).toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>
    <line x1="${xMap(vMid).toFixed(1)}" y1="${padT}" x2="${xMap(vMid).toFixed(1)}" y2="${H - padB}" stroke="#F1F5F9" stroke-width="1"/>

    <!-- Petunjuk Konteks Litar & Arah Pareto Frontier -->
    <text x="${padL + 3}" y="${padT + 8}" font-size="6.8" font-weight="700" fill="#0EA5E9">↑ Selekoh (Suzuka)</text>
    <text x="${W - padR - 2}" y="${padT + 8}" text-anchor="end" font-size="6.8" font-weight="700" fill="#10B981">↗ Lebih Cekap</text>
    <text x="${W - padR - 2}" y="${H - padB - 4}" text-anchor="end" font-size="6.8" font-weight="700" fill="#64748B">Lurus (Fuji) →</text>

    <!-- 3 Rujukan Pratetap Industri -->
    ${benchMarksSVG}

    <!-- Lengkung Sapuan Sudut Sayap (0° -> 18°): Normal vs Stall/Diminishing -->
    ${normalPath ? `<path d="${normalPath}" fill="none" stroke="#475569" stroke-width="1.8" stroke-linecap="round"/>` : ''}
    ${stallPath ? `<path d="${stallPath}" fill="none" stroke="#EF4444" stroke-width="1.6" stroke-dasharray="3,2" stroke-linecap="round"/>` : ''}

    <!-- Label Hujung Sudut Sayap (0° & 18°) -->
    ${pStart ? `<text x="${(xMap(pStart.vMaxKmh) + 4).toFixed(1)}" y="${(yMap(pStart.corneringG) + 9).toFixed(1)}" font-size="6.8" font-weight="700" fill="#475569">0°</text>` : ''}
    ${pEnd ? `<text x="${(xMap(pEnd.vMaxKmh) - 4).toFixed(1)}" y="${(yMap(pEnd.corneringG) + 9).toFixed(1)}" text-anchor="end" font-size="6.8" font-weight="700" fill="#EF4444">18°</text>` : ''}

    <!-- Titik Rujukan A & Titik Operasi Semasa -->
    ${refSVG}
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.8" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.7"/>

    <!-- Paksi Y & X -->
    <text x="${padL - 4}" y="${(yMap(gMax) + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#64748B">${gMax.toFixed(1)}G</text>
    <text x="${padL - 4}" y="${(yMap(gMid) + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#64748B">${gMid.toFixed(1)}G</text>
    <text x="${padL - 4}" y="${(yMap(gMin) + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#64748B">${gMin.toFixed(1)}G</text>
    <text x="${padL}" y="${H - 6}" text-anchor="start" font-size="8" fill="#64748B">${vMin}</text>
    <text x="${xMap(vMid).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="8" fill="#64748B">${vMid}</text>
    <text x="${W - padR}" y="${H - 6}" text-anchor="end" font-size="8" fill="#64748B">${vMax} km/j</text>

    <!-- Bacaan Semasa di Pengepala -->
    <text x="${padL}" y="11" font-size="7.5" font-weight="600" fill="#64748B">Sapuan Sayap 0°–18°</text>
    <text x="${W - padR}" y="11" text-anchor="end" font-size="8.2" font-weight="700" fill="#2563EB">
      ${currentRes.vMaxKmh.toFixed(0)} km/j · ${currentRes.corneringG200.toFixed(2)} G
    </text>
  </svg>`;
}

export function renderVirtualLapsHTML(currentLaps, refLaps) {
  if (!currentLaps) return '';
  const items = [currentLaps.fuji, currentLaps.sepang, currentLaps.suzuka];
  return items.map((tr) => {
    const isBest = tr.id === currentLaps.bestTrackId;
    let subHtml = `<span class="text-slate-500">${tr.vPeakKmh.toFixed(0)} km/j</span>`;
    if (refLaps && refLaps[tr.id]) {
      const dt = tr.totalSec - refLaps[tr.id].totalSec;
      if (Math.abs(dt) < 0.015) {
        subHtml = '<span class="text-slate-500">±0.00s</span>';
      } else if (dt < 0) {
        subHtml = `<span class="text-emerald-600 font-bold">${dt.toFixed(2)}s</span>`;
      } else {
        subHtml = `<span class="text-rose-600 font-bold">+${dt.toFixed(2)}s</span>`;
      }
    }
    const cardCls = isBest
      ? 'bg-blue-50/90 border-blue-300 hover:bg-blue-100/80'
      : 'bg-slate-50/90 border-slate-200/80 hover:bg-slate-100';
    return `
      <button type="button" data-track-jump="${tr.id}" class="lap-jump-btn w-full rounded-lg border px-1.5 py-1 text-center cursor-pointer transition ${cardCls}" title="${tr.name} (${(tr.lengthM / 1000).toFixed(2)} km) — Klik untuk lihat surihan halaju v(s)">
        <div class="flex items-center justify-center gap-1 text-[9px] font-bold ${isBest ? 'text-blue-700' : 'text-slate-600'}">
          <span>${tr.shortName}</span>
          ${isBest ? '<span class="w-1.5 h-1.5 rounded-full bg-blue-600"></span>' : ''}
        </div>
        <div class="font-mono text-[10.8px] font-bold text-slate-900 leading-tight mt-0.5">${tr.formatted}</div>
        <div class="font-mono text-[8.8px] leading-tight mt-0.5">${subHtml}</div>
      </button>`;
  }).join('');
}

export function renderKusCurveSVG(kusCurve, refKusCurve, currentRes) {
  const W = 280, H = 122;
  const padL = 34, padR = 10, padT = 16, padB = 22;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  const allK = [
    ...kusCurve.map((pt) => pt.kus),
    currentRes.kusCurrent,
    ...(refKusCurve ? refKusCurve.map((pt) => pt.kus) : [])
  ];
  const peakK = Math.max(0.75, ...allK);
  const lowK = Math.min(-0.45, ...allK);
  const kMax = Math.max(0.85, Math.ceil((peakK + 0.12) * 5) / 5);
  const kMin = Math.min(-0.55, Math.floor((lowK - 0.10) * 5) / 5);
  const xMap = (v) => padL + ((Math.max(60, Math.min(300, v)) - 60) / 240) * plotW;
  const yMap = (k) => padT + ((kMax - Math.max(kMin, Math.min(kMax, k))) / (kMax - kMin)) * plotH;

  const yZero = yMap(0);
  const toPath = (pts) => pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.speedKmh).toFixed(1)},${yMap(pt.kus).toFixed(1)}`).join(' ');
  const mainPath = toPath(kusCurve);
  const refPath = refKusCurve ? toPath(refKusCurve) : '';

  const isOS = currentRes.kusCurrent < 0;
  const lineCol = isOS ? '#EF4444' : '#059669';
  const cx = xMap(currentRes.params.speedKmh);
  const cy = yMap(currentRes.kusCurrent);

  const crossBadge = currentRes.vCrossKmh
    ? `<circle cx="${xMap(currentRes.vCrossKmh).toFixed(1)}" cy="${yZero.toFixed(1)}" r="3.5" fill="#EF4444"/><text x="${xMap(currentRes.vCrossKmh).toFixed(1)}" y="${(yZero - 5).toFixed(1)}" text-anchor="middle" font-size="7.8" font-weight="700" fill="#DC2626">V_cross ${currentRes.vCrossKmh.toFixed(0)}</text>`
    : '';

  return `
  <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto select-none">
    <rect x="${padL}" y="${yZero.toFixed(1)}" width="${plotW}" height="${(padT + plotH - yZero).toFixed(1)}" fill="rgba(239,68,68,0.08)"/>
    <rect x="${padL}" y="${padT}" width="${plotW}" height="${(yZero - padT).toFixed(1)}" fill="rgba(16,185,129,0.06)"/>
    <line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}" stroke="#475569" stroke-dasharray="4,2" stroke-width="1.2"/>
    <line x1="${padL}" y1="${yMap(kMax * 0.75).toFixed(1)}" x2="${W - padR}" y2="${yMap(kMax * 0.75).toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(kMin * 0.75).toFixed(1)}" x2="${W - padR}" y2="${yMap(kMin * 0.75).toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>
    ${refPath ? `<path d="${refPath}" fill="none" stroke="#9333EA" stroke-width="1.4" stroke-dasharray="4,2"/>` : ''}
    <path d="${mainPath}" fill="none" stroke="${lineCol}" stroke-width="2.1" stroke-linecap="round"/>
    ${crossBadge}
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="${lineCol}" stroke="#FFFFFF" stroke-width="1.5"/>
    <text x="${padL - 4}" y="${(yMap(kMax * 0.75) + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#64748B">+${(kMax * 0.75).toFixed(1)}</text>
    <text x="${padL - 4}" y="${(yZero + 3).toFixed(1)}" text-anchor="end" font-size="8" font-weight="700" fill="#334155">0.0</text>
    <text x="${padL - 4}" y="${(yMap(kMin * 0.75) + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#64748B">${(kMin * 0.75).toFixed(1)}</text>
    <text x="${padL + 4}" y="${padT + 9}" font-size="7.5" font-weight="600" fill="#059669">Understeer (+)</text>
    <text x="${padL + 4}" y="${padT + plotH - 3}" font-size="7.5" font-weight="600" fill="#DC2626">Oversteer (−)</text>
    <text x="${xMap(60)}" y="${H - 6}" text-anchor="start" font-size="8" fill="#64748B">60</text>
    <text x="${xMap(180)}" y="${H - 6}" text-anchor="middle" font-size="8" fill="#64748B">180</text>
    <text x="${xMap(300)}" y="${H - 6}" text-anchor="end" font-size="8" fill="#64748B">300 km/j</text>
    <text x="${W - padR}" y="11" text-anchor="end" font-size="8.1" font-weight="700" fill="${lineCol}">
      K_us @ ${(currentRes.kusAyRef ?? 1.0).toFixed(2)}G: ${currentRes.kusCurrent >= 0 ? '+' : ''}${currentRes.kusCurrent.toFixed(2)} °/g
    </text>
  </svg>`;
}

/**
 * Bulatan Cengkaman 4 Tayar (G-G Friction Circles) — Susun atur lapang, SIFAR pertindihan teks!
 */
export function renderFrictionCirclesSVG(dynamics4W) {
  const W = 280, H = 172;
  const wList = [
    { w: dynamics4W.wheels.FL, cx: 66,  cy: 56 },
    { w: dynamics4W.wheels.FR, cx: 214, cy: 56 },
    { w: dynamics4W.wheels.RL, cx: 66,  cy: 118 },
    { w: dynamics4W.wheels.RR, cx: 214, cy: 118 }
  ];

  const drawOne = ({ w, cx, cy }) => {
    const r = Math.max(11.5, Math.min(19.5, 11.5 + ((w.Fz - 1500) / 6000) * 8));
    const clampU = Math.min(1.12, w.util);
    const angle = Math.atan2(-w.ux, -w.uy); // Selekoh kiri -> daya sisi F_y menunjuk ke KIRI (-X dalam pandangan atas 2D)
    const vx = cx + Math.cos(angle) * r * Math.min(1.02, clampU);
    const vy = cy + Math.sin(angle) * r * Math.min(1.02, clampU);

    const col = w.util >= 0.98 ? '#EF4444' : w.absActive ? '#0284C7' : w.util >= 0.80 ? '#F59E0B' : '#10B981';
    const fillBg = w.util >= 0.98 ? 'rgba(239,68,68,0.14)' : w.absActive ? 'rgba(2,132,199,0.12)' : 'rgba(15,23,42,0.035)';
    const tagTxt = w.shortTag ? ` ${w.shortTag}` : '';

    return `
      <circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${fillBg}" stroke="${col}" stroke-width="1.6"/>
      <line x1="${(cx - r).toFixed(1)}" y1="${cy}" x2="${(cx + r).toFixed(1)}" y2="${cy}" stroke="#CBD5E1" stroke-width="0.7"/>
      <line x1="${cx}" y1="${(cy - r).toFixed(1)}" x2="${cx}" y2="${(cy + r).toFixed(1)}" stroke="#CBD5E1" stroke-width="0.7"/>
      <line x1="${cx}" y1="${cy}" x2="${vx.toFixed(1)}" y2="${vy.toFixed(1)}" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="2.6" fill="${col}"/>
      <text x="${cx}" y="${(cy - r - 4.5).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#334155">${w.id} · ${(w.Fz / 1000).toFixed(1)}kN</text>
      <text x="${cx}" y="${(cy + r + 9.5).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="700" fill="${col}">${Math.round(w.util * 100)}%${tagTxt}</text>
    `;
  };

  return `
  <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto select-none">
    <!-- Jalur Tajuk Bersih di Atas -->
    <rect x="4" y="2" width="${W - 8}" height="17" rx="5" fill="#F1F5F9"/>
    <text x="${W / 2}" y="13.5" text-anchor="middle" font-size="7.9" font-weight="700" fill="#334155">${dynamics4W.modeLabel}</text>
    <!-- Siluet casis tengah -->
    <rect x="121" y="46" width="38" height="82" rx="9" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.1"/>
    <text x="140" y="84" text-anchor="middle" font-size="8" font-weight="700" fill="#475569">BNR34</text>
    <text x="140" y="95" text-anchor="middle" font-size="7" fill="#94A3B8">GT3</text>
    <text x="140" y="42" text-anchor="middle" font-size="6.8" font-weight="600" fill="#64748B">▲ DEPAN</text>
    ${wList.map(drawOne).join('')}
    <!-- Kapsyen Mikro Pedagogi (Menerangkan Fz & Lebihan Potensi) -->
    <rect x="4" y="155" width="${W - 8}" height="14" rx="4" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="0.6"/>
    <text x="${W / 2}" y="164.5" text-anchor="middle" font-size="6.8" font-weight="600" fill="#64748B">Saiz = Beban Fz · Hijau = Baki potensi · Merah = Had dilepasi</text>
  </svg>`;
}


/**
 * Graf Surihan Halaju 4-Fasa Litar v(s) untuk Panel Kanan (280 x 136 px) — v20
 * Kod warna: Hijau (#10B981) = Pecut, Kuning/Amber (#F59E0B) = Luncur (Coast), Merah (#EF4444) = Zon Brek, Biru (#2563EB) = Selekoh
 */
export function renderCircuitSpeedTraceSVG(curTrack, refTrack) {
  if (!curTrack || !curTrack.trace || curTrack.trace.length < 2) return '';
  const W = 280, H = 136;
  const padL = 32, padR = 10, padT = 17, padB = 25;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  const L = curTrack.lengthM;
  const vMaxAxis = 320;
  const vMinAxis = 40;
  const xMap = (s) => padL + (Math.max(0, Math.min(L, s)) / L) * plotW;
  const yMap = (v) => padT + ((vMaxAxis - Math.max(vMinAxis, Math.min(vMaxAxis, v))) / (vMaxAxis - vMinAxis)) * plotH;

  const phaseColors = { accel: '#10B981', coast: '#F59E0B', brake: '#EF4444', corner: '#2563EB' };
  const phasePaths = [];
  const tr = curTrack.trace;
  let segPhase = tr[1].phase;
  let segCoords = [`M${xMap(tr[0].s).toFixed(1)},${yMap(tr[0].vKmh).toFixed(1)}`];

  for (let i = 1; i < tr.length; i++) {
    const pt = tr[i];
    if (pt.phase !== segPhase) {
      phasePaths.push(`<path d="${segCoords.join(' ')}" fill="none" stroke="${phaseColors[segPhase] || '#2563EB'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`);
      segPhase = pt.phase;
      const prev = tr[i - 1];
      segCoords = [
        `M${xMap(prev.s).toFixed(1)},${yMap(prev.vKmh).toFixed(1)}`,
        `L${xMap(pt.s).toFixed(1)},${yMap(pt.vKmh).toFixed(1)}`
      ];
    } else {
      segCoords.push(`L${xMap(pt.s).toFixed(1)},${yMap(pt.vKmh).toFixed(1)}`);
    }
  }
  phasePaths.push(`<path d="${segCoords.join(' ')}" fill="none" stroke="${phaseColors[segPhase] || '#2563EB'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`);

  let refPathSVG = '';
  if (refTrack && refTrack.trace && refTrack.trace.length > 1) {
    const rPath = refTrack.trace
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(pt.vKmh).toFixed(1)}`)
      .join(' ');
    refPathSVG = `<path d="${rPath}" fill="none" stroke="#9333EA" stroke-width="1.35" stroke-dasharray="3.5,2" opacity="0.88"/>`;
  }

  const marks = (curTrack.landmarks || []).filter((lm) => lm.shortMark);
  const marksSVG = marks.map((lm) => {
    const mx = xMap(lm.s);
    return `
      <line x1="${mx.toFixed(1)}" y1="${padT}" x2="${mx.toFixed(1)}" y2="${padT + plotH}" stroke="#E2E8F0" stroke-width="0.8" stroke-dasharray="2,2"/>
      <text x="${mx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="6.7" font-weight="700" fill="#475569">${lm.name}</text>
    `;
  }).join('');

  const gridY = [100, 200, 300].map((v) => `
    <line x1="${padL}" y1="${yMap(v).toFixed(1)}" x2="${W - padR}" y2="${yMap(v).toFixed(1)}" stroke="#E2E8F0" stroke-width="0.85"/>
    <text x="${padL - 4}" y="${(yMap(v) + 2.8).toFixed(1)}" text-anchor="end" font-size="7.6" fill="#64748B">${v}</text>
  `).join('');

  const px = xMap(curTrack.vPeakS);
  const py = yMap(curTrack.vPeakKmh);
  const hasCoast = (curTrack.phaseTimes?.coastPct || 0) > 0.4;

  return `
  <svg viewBox="0 0 ${W} ${H}" data-padl="${padL}" data-padr="${padR}" data-padt="${padT}" data-padb="${padB}" data-len="${L}" data-vmin="${vMinAxis}" data-vmax="${vMaxAxis}" class="lap-speed-svg w-full h-auto select-none cursor-crosshair">
    ${gridY}
    ${marksSVG}
    ${refPathSVG}
    ${phasePaths.join('')}
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="#0F172A" stroke="#FFFFFF" stroke-width="1"/>
    <text x="${Math.min(W - padR - 2, px + 4).toFixed(1)}" y="${Math.max(padT + 8, py - 3).toFixed(1)}" font-size="7" font-weight="700" fill="#0F172A">${curTrack.vPeakKmh.toFixed(0)} km/j</text>

    <text x="${padL}" y="11" font-size="6.8" font-weight="700">
      <tspan fill="#10B981">━ Pecut</tspan>
      ${hasCoast ? '<tspan fill="#D97706" dx="4">━ Coast</tspan>' : ''}
      <tspan fill="#EF4444" dx="4">━ Brek</tspan>
      <tspan fill="#2563EB" dx="4">━ Selekoh</tspan>
      ${refTrack ? '<tspan fill="#9333EA" dx="4">┈ A</tspan>' : ''}
    </text>
    <text x="${W - padR}" y="11" text-anchor="end" font-size="7.5" font-weight="700" fill="#0F172A">${curTrack.formatted}</text>

    <text x="${padL}" y="${H - 2}" text-anchor="start" font-size="6.8" fill="#94A3B8">0 km (Lurus Utama)</text>
    <text x="${W - padR}" y="${H - 2}" text-anchor="end" font-size="6.8" fill="#94A3B8">${(L / 1000).toFixed(2)} km</text>

    <line class="lap-xhair" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1" stroke-dasharray="2,2" opacity="0"/>
    <circle class="lap-xdot-ref" cx="${padL}" cy="${padT}" r="3" fill="#9333EA" stroke="#FFFFFF" stroke-width="1.2" opacity="0"/>
    <circle class="lap-xdot" cx="${padL}" cy="${padT}" r="3.4" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.3" opacity="0"/>
    <rect class="lap-hover-zone" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent"/>
  </svg>`;
}

/**
 * Graf Bawah Kontekstual di Panel Kanan `Litar v(s)` (280 px):
 * - Tanpa Kunci (A): Bar Pecahan 4 Fasa (Pecut/Luncur/Selekoh/Brek) + 3 Sektor + Tenaga Brek/Enjin (MJ)
 * - Dengan Kunci (A): Lengkung Delta Masa Terkumpul Δt(s) gaya F1
 */
export function renderCircuitDeltaOrPhaseHTML(curTrack, refTrack) {
  if (!curTrack) return '';

  if (!refTrack || !refTrack.trace) {
    const pt = curTrack.phaseTimes;
    const secs = curTrack.sectors || [];
    const hasCoast = (pt.coastPct || 0) > 0.4;
    return `
      <div class="p-1.5 space-y-1.5">
        <div>
          <div class="flex justify-between text-[9.3px] font-semibold text-slate-600 mb-1">
            <span>Pecahan Fasa (${curTrack.drivingStyleLabel || 'Piawai'})</span>
            <span class="font-mono text-slate-800">${curTrack.formatted}</span>
          </div>
          <div class="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-200">
            <div style="width:${pt.accelPct.toFixed(1)}%" class="bg-emerald-500 h-full" title="Pecut: ${pt.accelSec.toFixed(2)}s"></div>
            ${hasCoast ? `<div style="width:${pt.coastPct.toFixed(1)}%" class="bg-amber-400 h-full" title="Luncur (Coast): ${pt.coastSec.toFixed(2)}s"></div>` : ''}
            <div style="width:${pt.cornerPct.toFixed(1)}%" class="bg-blue-600 h-full" title="Selekoh: ${pt.cornerSec.toFixed(2)}s"></div>
            <div style="width:${pt.brakePct.toFixed(1)}%" class="bg-rose-500 h-full" title="Brek: ${pt.brakeSec.toFixed(2)}s"></div>
          </div>
          <div class="flex justify-between text-[8.6px] font-mono font-semibold mt-1">
            <span class="text-emerald-700">Pecut ${pt.accelPct.toFixed(0)}%</span>
            ${hasCoast ? `<span class="text-amber-600">Coast ${pt.coastPct.toFixed(0)}%</span>` : ''}
            <span class="text-blue-700">Selekoh ${pt.cornerPct.toFixed(0)}%</span>
            <span class="text-rose-600">Brek ${pt.brakePct.toFixed(0)}%</span>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-1">
          ${secs.map((s) => `
            <div class="rounded-lg bg-white border border-slate-200 px-1.5 py-0.5 text-center">
              <div class="text-[8.5px] font-bold text-slate-500">${s.id}</div>
              <div class="font-mono text-[10.2px] font-bold text-slate-900">${s.sec.toFixed(2)}s</div>
            </div>
          `).join('')}
        </div>

        <div class="flex justify-between text-[8.8px] font-mono bg-slate-100/90 rounded-lg px-2 py-1 text-slate-700">
          <span>Brek: <strong class="text-rose-600">${(curTrack.brakeEnergyMJ || 0).toFixed(1)} MJ</strong></span>
          <span>Enjin: <strong class="text-emerald-700">${(curTrack.engineEnergyMJ || 0).toFixed(1)} MJ</strong></span>
        </div>
      </div>`;
  }

  // MOD B: LENGKUNG DELTA MASA TERKUMPUL Δt(s)
  const W = 280, H = 104;
  const padL = 32, padR = 10, padT = 16, padB = 18;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const L = curTrack.lengthM;

  const N = 110;
  const pts = [];
  let maxAbsDt = 0.25;
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * L;
    const cPt = interpTraceAtS(curTrack.trace, s);
    const rPt = interpTraceAtS(refTrack.trace, s);
    const dt = cPt.t - rPt.t;
    if (Math.abs(dt) > maxAbsDt) maxAbsDt = Math.abs(dt);
    pts.push({ s, dt });
  }
  const dtLim = Math.ceil(maxAbsDt * 4) / 4;

  const xMap = (s) => padL + (s / L) * plotW;
  const yMap = (dt) => padT + ((dtLim - Math.max(-dtLim, Math.min(dtLim, dt))) / (2 * dtLim)) * plotH;
  const y0 = yMap(0);

  const linePath = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(pt.dt).toFixed(1)}`).join(' ');
  const greenArea = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(Math.min(0, pt.dt)).toFixed(1)}`).join(' ')
    + ` L${xMap(L).toFixed(1)},${y0.toFixed(1)} L${xMap(0).toFixed(1)},${y0.toFixed(1)} Z`;
  const redArea = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(Math.max(0, pt.dt)).toFixed(1)}`).join(' ')
    + ` L${xMap(L).toFixed(1)},${y0.toFixed(1)} L${xMap(0).toFixed(1)},${y0.toFixed(1)} Z`;

  const finalDt = curTrack.totalSec - refTrack.totalSec;
  const finalCol = finalDt <= -0.015 ? '#059669' : finalDt >= 0.015 ? '#DC2626' : '#475569';
  const finalTxt = `${finalDt >= 0 ? '+' : ''}${finalDt.toFixed(2)}s vs A`;

  return `
  <svg viewBox="0 0 ${W} ${H}" data-padl="${padL}" data-padr="${padR}" data-padt="${padT}" data-padb="${padB}" data-len="${L}" data-dtlim="${dtLim}" class="lap-delta-svg w-full h-auto select-none cursor-crosshair">
    <line x1="${padL}" y1="${yMap(dtLim).toFixed(1)}" x2="${W - padR}" y2="${yMap(dtLim).toFixed(1)}" stroke="#F1F5F9" stroke-width="0.8"/>
    <line x1="${padL}" y1="${yMap(-dtLim).toFixed(1)}" x2="${W - padR}" y2="${yMap(-dtLim).toFixed(1)}" stroke="#F1F5F9" stroke-width="0.8"/>
    <path d="${redArea}" fill="rgba(239,68,68,0.22)"/>
    <path d="${greenArea}" fill="rgba(16,185,129,0.22)"/>
    <line x1="${padL}" y1="${y0.toFixed(1)}" x2="${W - padR}" y2="${y0.toFixed(1)}" stroke="#475569" stroke-dasharray="3,2" stroke-width="1.1"/>
    <path d="${linePath}" fill="none" stroke="${finalCol}" stroke-width="1.9" stroke-linecap="round"/>

    <text x="${padL - 4}" y="${(yMap(dtLim) + 3).toFixed(1)}" text-anchor="end" font-size="7.2" fill="#DC2626">+${dtLim.toFixed(2)}s</text>
    <text x="${padL - 4}" y="${(y0 + 2.8).toFixed(1)}" text-anchor="end" font-size="7.2" font-weight="700" fill="#334155">0.00</text>
    <text x="${padL - 4}" y="${(yMap(-dtLim) + 3).toFixed(1)}" text-anchor="end" font-size="7.2" fill="#059669">-${dtLim.toFixed(2)}s</text>

    <text x="${padL + 3}" y="${padT + 8}" font-size="6.6" font-weight="700" fill="#DC2626">▲ Ketinggalan (+s)</text>
    <text x="${padL + 3}" y="${padT + plotH - 3}" font-size="6.6" font-weight="700" fill="#059669">▼ Mendahului (−s)</text>

    <text x="${padL}" y="11" font-size="7.3" font-weight="700" fill="#475569">Delta Masa Terkumpul &Delta;t(s)</text>
    <text x="${W - padR}" y="11" text-anchor="end" font-size="7.6" font-weight="700" fill="${finalCol}">${finalTxt}</text>
    <text x="${W / 2}" y="${H - 4}" text-anchor="middle" font-size="6.8" fill="#64748B">Klik "⤢ Besarkan" untuk paparan telemetri layar lebar</text>

    <line class="lap-xhair" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1" stroke-dasharray="2,2" opacity="0"/>
    <circle class="lap-xdot-dt" cx="${padL}" cy="${y0.toFixed(1)}" r="3.2" fill="${finalCol}" stroke="#FFFFFF" stroke-width="1.2" opacity="0"/>
    <rect class="lap-hover-zone" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent"/>
  </svg>`;
}

/**
 * =========================================================================
 * PAPARAN TELEMETRI LAYAR LEBAR (FULL-WIDTH PIT-WALL TELEMETRY SUITE — 900 px)
 * =========================================================================
 */
export function renderFullTelemetrySpeedSVG(curTrack, refTrack) {
  if (!curTrack || !curTrack.trace || curTrack.trace.length < 2) return '';
  const W = 900, H = 232;
  const padL = 52, padR = 22, padT = 28, padB = 38;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  const L = curTrack.lengthM;
  const vMin = 40, vMax = 320;
  const xMap = (s) => padL + (Math.max(0, Math.min(L, s)) / L) * plotW;
  const yMap = (v) => padT + ((vMax - Math.max(vMin, Math.min(vMax, v))) / (vMax - vMin)) * plotH;

  const phaseColors = { accel: '#059669', coast: '#D97706', brake: '#DC2626', corner: '#2563EB' };
  const tr = curTrack.trace;
  const phasePaths = [];
  let segPhase = tr[1].phase;
  let segCoords = [`M${xMap(tr[0].s).toFixed(1)},${yMap(tr[0].vKmh).toFixed(1)}`];

  for (let i = 1; i < tr.length; i++) {
    const pt = tr[i];
    if (pt.phase !== segPhase) {
      phasePaths.push(`<path d="${segCoords.join(' ')}" fill="none" stroke="${phaseColors[segPhase] || '#2563EB'}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`);
      segPhase = pt.phase;
      const prev = tr[i - 1];
      segCoords = [
        `M${xMap(prev.s).toFixed(1)},${yMap(prev.vKmh).toFixed(1)}`,
        `L${xMap(pt.s).toFixed(1)},${yMap(pt.vKmh).toFixed(1)}`
      ];
    } else {
      segCoords.push(`L${xMap(pt.s).toFixed(1)},${yMap(pt.vKmh).toFixed(1)}`);
    }
  }
  phasePaths.push(`<path d="${segCoords.join(' ')}" fill="none" stroke="${phaseColors[segPhase] || '#2563EB'}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`);

  let refPathSVG = '';
  if (refTrack && refTrack.trace && refTrack.trace.length > 1) {
    const rPath = refTrack.trace
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(pt.vKmh).toFixed(1)}`)
      .join(' ');
    refPathSVG = `<path d="${rPath}" fill="none" stroke="#9333EA" stroke-width="1.9" stroke-dasharray="5,3" opacity="0.88"/>`;
  }

  // Sempadan Sektor S1 | S2 | S3
  const secLines = [1 / 3, 2 / 3].map((f, idx) => `
    <line x1="${xMap(L * f).toFixed(1)}" y1="${padT}" x2="${xMap(L * f).toFixed(1)}" y2="${padT + plotH}" stroke="#94A3B8" stroke-dasharray="4,4" stroke-width="1.1"/>
    <text x="${(xMap(L * f) - 5).toFixed(1)}" y="${padT + 12}" text-anchor="end" font-size="9.5" font-weight="700" fill="#94A3B8">S${idx + 1} | S${idx + 2}</text>
  `).join('');

  // Semua mercu tanda selekoh dipaparkan lengkap tanpa bertindih!
  const lmSVG = (curTrack.landmarks || []).map((lm) => {
    const mx = xMap(lm.s);
    return `
      <line x1="${mx.toFixed(1)}" y1="${padT}" x2="${mx.toFixed(1)}" y2="${padT + plotH + 4}" stroke="#E2E8F0" stroke-width="1"/>
      <text x="${mx.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" font-size="9.6" font-weight="700" fill="#334155">${lm.name}</text>
    `;
  }).join('');

  const yGrid = [80, 140, 200, 260, 320].map((v) => `
    <line x1="${padL}" y1="${yMap(v).toFixed(1)}" x2="${W - padR}" y2="${yMap(v).toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>
    <text x="${padL - 8}" y="${(yMap(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10.2" fill="#475569">${v}</text>
  `).join('');

  const px = xMap(curTrack.vPeakS);
  const py = yMap(curTrack.vPeakKmh);
  const pt = curTrack.phaseTimes;

  return `
  <svg viewBox="0 0 ${W} ${H}" data-w="${W}" data-h="${H}" data-padl="${padL}" data-padr="${padR}" data-padt="${padT}" data-padb="${padB}" data-len="${L}" data-vmin="${vMin}" data-vmax="${vMax}" class="full-speed-svg w-full h-auto select-none cursor-crosshair">
    ${yGrid}
    ${lmSVG}
    ${secLines}
    ${refPathSVG}
    ${phasePaths.join('')}

    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.6"/>
    <text x="${Math.min(W - padR - 4, px + 8).toFixed(1)}" y="${Math.max(padT + 12, py - 5).toFixed(1)}" font-size="10.2" font-weight="700" fill="#0F172A">V_peak ${curTrack.vPeakKmh.toFixed(1)} km/j</text>

    <text x="${padL}" y="17" font-size="10.5" font-weight="700" fill="#0F172A">
      Surihan Halaju 4-Fasa v(s) — ${curTrack.name} (${curTrack.drivingStyleLabel})
    </text>
    <text x="${W - padR}" y="17" text-anchor="end" font-size="10.2" font-weight="700">
      <tspan fill="#059669">━ Pecut (${pt.accelPct.toFixed(0)}%)</tspan>
      <tspan fill="#D97706" dx="10">━ Luncur (${pt.coastPct.toFixed(0)}%)</tspan>
      <tspan fill="#DC2626" dx="10">━ Brek (${pt.brakePct.toFixed(0)}%)</tspan>
      <tspan fill="#2563EB" dx="10">━ Selekoh (${pt.cornerPct.toFixed(0)}%)</tspan>
      ${refTrack ? `<tspan fill="#9333EA" dx="10">┈ A (${refTrack.formatted})</tspan>` : ''}
    </text>

    <text x="${padL}" y="${H - 5}" text-anchor="start" font-size="9.5" fill="#64748B">0.00 km (Keluar Selekoh Akhir → Lurus Utama)</text>
    <text x="${W - padR}" y="${H - 5}" text-anchor="end" font-size="9.5" fill="#64748B">${(L / 1000).toFixed(2)} km</text>
    <text x="15" y="${padT + plotH / 2}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#334155" transform="rotate(-90 15 ${padT + plotH / 2})">Halaju (km/j)</text>

    <line class="full-xhair" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1.3" stroke-dasharray="3,2" opacity="0"/>
    <circle class="full-xdot-ref" cx="${padL}" cy="${padT}" r="4.2" fill="#9333EA" stroke="#FFFFFF" stroke-width="1.5" opacity="0"/>
    <circle class="full-xdot" cx="${padL}" cy="${padT}" r="4.8" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.7" opacity="0"/>
    <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent"/>
  </svg>`;
}

export function renderFullTelemetryBottomSVG(curTrack, refTrack, mode = 'auto') {
  if (!curTrack || !curTrack.trace) return '';
  const showDelta = (mode === 'delta' || (mode === 'auto' && Boolean(refTrack && refTrack.trace))) && Boolean(refTrack && refTrack.trace);
  const W = 900, H = 162;
  const padL = 52, padR = 22, padT = 24, padB = 22;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const L = curTrack.lengthM;
  const xMap = (s) => padL + (Math.max(0, Math.min(L, s)) / L) * plotW;

  const secLines = [1 / 3, 2 / 3].map((f) => `
    <line x1="${xMap(L * f).toFixed(1)}" y1="${padT}" x2="${xMap(L * f).toFixed(1)}" y2="${padT + plotH}" stroke="#CBD5E1" stroke-dasharray="4,4" stroke-width="1"/>
  `).join('');

  if (showDelta) {
    const N = 180;
    const pts = [];
    let maxAbsDt = 0.25;
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * L;
      const dt = interpTraceAtS(curTrack.trace, s).t - interpTraceAtS(refTrack.trace, s).t;
      if (Math.abs(dt) > maxAbsDt) maxAbsDt = Math.abs(dt);
      pts.push({ s, dt });
    }
    const dtLim = Math.ceil(maxAbsDt * 4) / 4;
    const yMap = (dt) => padT + ((dtLim - Math.max(-dtLim, Math.min(dtLim, dt))) / (2 * dtLim)) * plotH;
    const y0 = yMap(0);

    const linePath = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(pt.dt).toFixed(1)}`).join(' ');
    const greenArea = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(Math.min(0, pt.dt)).toFixed(1)}`).join(' ')
      + ` L${xMap(L).toFixed(1)},${y0.toFixed(1)} L${xMap(0).toFixed(1)},${y0.toFixed(1)} Z`;
    const redArea = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(Math.max(0, pt.dt)).toFixed(1)}`).join(' ')
      + ` L${xMap(L).toFixed(1)},${y0.toFixed(1)} L${xMap(0).toFixed(1)},${y0.toFixed(1)} Z`;

    const finalDt = curTrack.totalSec - refTrack.totalSec;
    const finalCol = finalDt <= -0.015 ? '#059669' : finalDt >= 0.015 ? '#DC2626' : '#475569';

    return `
    <svg viewBox="0 0 ${W} ${H}" data-mode="delta" data-w="${W}" data-h="${H}" data-padl="${padL}" data-padr="${padR}" data-padt="${padT}" data-padb="${padB}" data-len="${L}" data-dtlim="${dtLim}" class="full-bottom-svg w-full h-auto select-none cursor-crosshair">
      <line x1="${padL}" y1="${yMap(dtLim).toFixed(1)}" x2="${W - padR}" y2="${yMap(dtLim).toFixed(1)}" stroke="#F1F5F9" stroke-width="1"/>
      <line x1="${padL}" y1="${yMap(-dtLim).toFixed(1)}" x2="${W - padR}" y2="${yMap(-dtLim).toFixed(1)}" stroke="#F1F5F9" stroke-width="1"/>
      ${secLines}
      <path d="${redArea}" fill="rgba(239,68,68,0.22)"/>
      <path d="${greenArea}" fill="rgba(16,185,129,0.22)"/>
      <line x1="${padL}" y1="${y0.toFixed(1)}" x2="${W - padR}" y2="${y0.toFixed(1)}" stroke="#475569" stroke-dasharray="4,3" stroke-width="1.3"/>
      <path d="${linePath}" fill="none" stroke="${finalCol}" stroke-width="2.4" stroke-linecap="round"/>

      <text x="${padL - 8}" y="${(yMap(dtLim) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#DC2626">+${dtLim.toFixed(2)}s</text>
      <text x="${padL - 8}" y="${(y0 + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#334155">0.00s</text>
      <text x="${padL - 8}" y="${(yMap(-dtLim) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#059669">-${dtLim.toFixed(2)}s</text>

      <text x="${padL + 6}" y="${padT + 12}" font-size="9" font-weight="700" fill="#DC2626">▲ Ketinggalan berbanding A (+s)</text>
      <text x="${padL + 6}" y="${padT + plotH - 5}" font-size="9" font-weight="700" fill="#059669">▼ Mendahului berbanding A (−s)</text>

      <text x="${padL}" y="15" font-size="10.2" font-weight="700" fill="#0F172A">Lengkung Delta Masa Terkumpul &Delta;t(s) Gaya F1 (Semasa vs Rujukan A)</text>
      <text x="${W - padR}" y="15" text-anchor="end" font-size="10.5" font-weight="700" fill="${finalCol}">Jumlah: ${finalDt >= 0 ? '+' : ''}${finalDt.toFixed(2)}s vs A</text>
      <text x="15" y="${padT + plotH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#334155" transform="rotate(-90 15 ${padT + plotH / 2})">Δt (saat)</text>

      <line class="full-xhair" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1.3" stroke-dasharray="3,2" opacity="0"/>
      <circle class="full-xdot-bot" cx="${padL}" cy="${y0.toFixed(1)}" r="4.4" fill="${finalCol}" stroke="#FFFFFF" stroke-width="1.5" opacity="0"/>
      <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent"/>
    </svg>`;
  }

  // MOD PECUTAN MEMBUJUR a_x(s) (+G Pecut / -0.3G Luncur / -1.8G Brek)
  const gMax = 1.2;
  const gMin = -2.4;
  const yMap = (g) => padT + ((gMax - Math.max(gMin, Math.min(gMax, g))) / (gMax - gMin)) * plotH;
  const y0 = yMap(0);

  const phaseColors = { accel: '#059669', coast: '#D97706', brake: '#DC2626', corner: '#94A3B8' };
  const tr = curTrack.trace;
  const axPaths = [];
  let segPhase = tr[1].phase;
  let segCoords = [`M${xMap(tr[0].s).toFixed(1)},${yMap(tr[0].axG || 0).toFixed(1)}`];
  for (let i = 1; i < tr.length; i++) {
    const pt = tr[i];
    if (pt.phase !== segPhase) {
      axPaths.push(`<path d="${segCoords.join(' ')}" fill="none" stroke="${phaseColors[segPhase] || '#475569'}" stroke-width="2.1" stroke-linejoin="round"/>`);
      segPhase = pt.phase;
      const prev = tr[i - 1];
      segCoords = [
        `M${xMap(prev.s).toFixed(1)},${yMap(prev.axG || 0).toFixed(1)}`,
        `L${xMap(pt.s).toFixed(1)},${yMap(pt.axG || 0).toFixed(1)}`
      ];
    } else {
      segCoords.push(`L${xMap(pt.s).toFixed(1)},${yMap(pt.axG || 0).toFixed(1)}`);
    }
  }
  axPaths.push(`<path d="${segCoords.join(' ')}" fill="none" stroke="${phaseColors[segPhase] || '#475569'}" stroke-width="2.1" stroke-linejoin="round"/>`);

  let refAxSVG = '';
  if (refTrack && refTrack.trace && refTrack.trace.length > 1) {
    const rPath = refTrack.trace
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.s).toFixed(1)},${yMap(pt.axG || 0).toFixed(1)}`)
      .join(' ');
    refAxSVG = `<path d="${rPath}" fill="none" stroke="#9333EA" stroke-width="1.3" stroke-dasharray="4,3" opacity="0.72"/>`;
  }

  return `
  <svg viewBox="0 0 ${W} ${H}" data-mode="ax" data-w="${W}" data-h="${H}" data-padl="${padL}" data-padr="${padR}" data-padt="${padT}" data-padb="${padB}" data-len="${L}" data-gmin="${gMin}" data-gmax="${gMax}" class="full-bottom-svg w-full h-auto select-none cursor-crosshair">
    ${[1.0, 0.0, -1.0, -2.0].map((gv) => `
      <line x1="${padL}" y1="${yMap(gv).toFixed(1)}" x2="${W - padR}" y2="${yMap(gv).toFixed(1)}" stroke="${gv === 0 ? '#475569' : '#E2E8F0'}" stroke-dasharray="${gv === 0 ? '4,3' : ''}" stroke-width="${gv === 0 ? '1.3' : '0.9'}"/>
      <text x="${padL - 8}" y="${(yMap(gv) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="${gv < 0 ? '#DC2626' : gv > 0 ? '#059669' : '#334155'}">${gv > 0 ? '+' : ''}${gv.toFixed(1)}G</text>
    `).join('')}
    ${secLines}
    ${refAxSVG}
    ${axPaths.join('')}

    <text x="${padL}" y="15" font-size="10.2" font-weight="700" fill="#0F172A">Profil Pecutan &amp; Nyahpecutan Membujur a_x(s) — Beban Pecut (+G), Luncur (−0.25G) &amp; Brek (−G)</text>
    <text x="${W - padR}" y="15" text-anchor="end" font-size="9.5" font-weight="700" fill="#64748B">Kerja Brek: ${(curTrack.brakeEnergyMJ || 0).toFixed(2)} MJ</text>
    <text x="15" y="${padT + plotH / 2}" text-anchor="middle" font-size="9.8" font-weight="700" fill="#334155" transform="rotate(-90 15 ${padT + plotH / 2})">a_x (G)</text>

    <line class="full-xhair" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1.3" stroke-dasharray="3,2" opacity="0"/>
    <circle class="full-xdot-bot" cx="${padL}" cy="${y0.toFixed(1)}" r="4.4" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.5" opacity="0"/>
    <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent"/>
  </svg>`;
}

export function renderFullTelemetrySummaryHTML(curTrack, refTrack) {
  if (!curTrack) return '';
  const pt = curTrack.phaseTimes;
  const secs = curTrack.sectors || [];

  let lapDeltaBadge = '<span class="text-slate-400">Tekan Kunci (A) untuk banding</span>';
  if (refTrack) {
    const dt = curTrack.totalSec - refTrack.totalSec;
    const cls = dt <= -0.015 ? 'text-emerald-600' : dt >= 0.015 ? 'text-rose-600' : 'text-slate-600';
    lapDeltaBadge = `<span class="${cls} font-bold">${dt >= 0 ? '+' : ''}${dt.toFixed(2)}s</span> <span class="text-slate-400">(A: ${refTrack.formatted})</span>`;
  }

  const sectorItems = secs.map((s, idx) => {
    let dHtml = '<div class="text-[9.5px] text-slate-400 font-mono">—</div>';
    if (refTrack && refTrack.sectors && refTrack.sectors[idx]) {
      const ds = s.sec - refTrack.sectors[idx].sec;
      const cls = ds <= -0.01 ? 'text-emerald-600' : ds >= 0.01 ? 'text-rose-600' : 'text-slate-500';
      dHtml = `<div class="text-[9.5px] font-mono font-bold ${cls}">${ds >= 0 ? '+' : ''}${ds.toFixed(2)}s</div>`;
    }
    return `
      <div class="text-center">
        <div class="text-[9.5px] font-bold text-slate-500">${s.id}</div>
        <div class="font-mono text-[12px] font-bold text-slate-900">${s.sec.toFixed(2)}s</div>
        ${dHtml}
      </div>`;
  }).join('');

  const fmtEnergyDelta = (val, refVal) => {
    if (!refVal || refVal < 0.01) return '';
    const pct = ((val - refVal) / refVal) * 100;
    const cls = pct <= -1.0 ? 'text-emerald-600' : pct >= 1.0 ? 'text-rose-600' : 'text-slate-500';
    return `<span class="${cls} font-bold">(${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)</span>`;
  };

  return `
    <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
      <div class="text-[9.8px] font-bold uppercase tracking-wide text-slate-500">1. Masa Pusingan &amp; V<sub>peak</sub></div>
      <div class="flex items-baseline justify-between mt-1">
        <span class="font-mono text-lg font-extrabold text-slate-900">${curTrack.formatted}</span>
        <span class="font-mono text-xs font-bold text-blue-600">${curTrack.vPeakKmh.toFixed(1)} km/j</span>
      </div>
      <div class="text-[10.5px] font-mono mt-0.5">${lapDeltaBadge}</div>
    </div>

    <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
      <div class="text-[9.8px] font-bold uppercase tracking-wide text-slate-500 mb-1">2. Masa 3 Sektor (vs A)</div>
      <div class="grid grid-cols-3 gap-1 divide-x divide-slate-200">${sectorItems}</div>
    </div>

    <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
      <div class="text-[9.8px] font-bold uppercase tracking-wide text-slate-500">3. Pecahan 4 Fasa</div>
      <div class="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-200 my-1.5">
        <div style="width:${pt.accelPct.toFixed(1)}%" class="bg-emerald-500 h-full"></div>
        <div style="width:${pt.coastPct.toFixed(1)}%" class="bg-amber-400 h-full"></div>
        <div style="width:${pt.cornerPct.toFixed(1)}%" class="bg-blue-600 h-full"></div>
        <div style="width:${pt.brakePct.toFixed(1)}%" class="bg-rose-500 h-full"></div>
      </div>
      <div class="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] font-mono font-semibold">
        <span class="text-emerald-700">Pecut: ${pt.accelPct.toFixed(0)}% (${pt.accelSec.toFixed(1)}s)</span>
        <span class="text-amber-600">Luncur: ${pt.coastPct.toFixed(0)}% (${pt.coastSec.toFixed(1)}s)</span>
        <span class="text-blue-700">Selekoh: ${pt.cornerPct.toFixed(0)}% (${pt.cornerSec.toFixed(1)}s)</span>
        <span class="text-rose-600">Brek: ${pt.brakePct.toFixed(0)}% (${pt.brakeSec.toFixed(1)}s)</span>
      </div>
    </div>

    <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
      <div class="text-[9.8px] font-bold uppercase tracking-wide text-slate-500">4. Haba Brek &amp; Tenaga Enjin</div>
      <div class="space-y-1 mt-1 text-[10.8px] font-mono">
        <div class="flex justify-between">
          <span class="text-slate-600">Kerja Brek:</span>
          <span><strong class="text-rose-600">${(curTrack.brakeEnergyMJ || 0).toFixed(2)} MJ</strong> ${fmtEnergyDelta(curTrack.brakeEnergyMJ, refTrack?.brakeEnergyMJ)}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-600">Tenaga Enjin:</span>
          <span><strong class="text-emerald-700">${(curTrack.engineEnergyMJ || 0).toFixed(2)} MJ</strong> ${fmtEnergyDelta(curTrack.engineEnergyMJ, refTrack?.engineEnergyMJ)}</span>
        </div>
      </div>
      <div class="text-[9.5px] text-slate-500 mt-1">Gaya: <strong>${curTrack.drivingStyleLabel}</strong></div>
    </div>`;
}
