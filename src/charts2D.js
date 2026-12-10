// Penjana Graf SVG Vektor 2D v16 (Profil Cp, Trade-Off, Kus(V) & Bulatan Geseran 4 Tayar Bersih Tanpa Pertindihan)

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
    <text x="${W - padR - 2}" y="${H - padB - 4}" text-anchor="end" font-size="6.8" font-weight="700" fill="#64748B">Lurus (Monza) →</text>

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
  const items = [currentLaps.monza, currentLaps.sepang, currentLaps.suzuka];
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
      ? 'bg-blue-50/90 border-blue-300'
      : 'bg-slate-50/90 border-slate-200/80';
    return `
      <div class="rounded-lg border px-1.5 py-1 text-center ${cardCls}" title="${tr.name} (${(tr.lengthM / 1000).toFixed(2)} km · ${tr.cornerSharePct}% selekoh)">
        <div class="flex items-center justify-center gap-1 text-[9px] font-bold ${isBest ? 'text-blue-700' : 'text-slate-600'}">
          <span>${tr.shortName}</span>
          ${isBest ? '<span class="w-1.5 h-1.5 rounded-full bg-blue-600"></span>' : ''}
        </div>
        <div class="font-mono text-[10.8px] font-bold text-slate-900 leading-tight mt-0.5">${tr.formatted}</div>
        <div class="font-mono text-[8.8px] leading-tight mt-0.5">${subHtml}</div>
      </div>`;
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
