// Penjana Graf SVG Vektor 2D (Profil Tekanan Cp Bawah Lantai & Lengkung Trade-Off)

export function renderCpProfileSVG(cpProfile, refCpProfile, isDiffuserStalled) {
  const W = 280;
  const H = 122;
  const padL = 32, padR = 10, padT = 16, padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // Paksi Y: Cp dari +0.4 (atas) ke -2.0 (bawah) — sedutan ke bawah supaya intuitif!
  const cpMax = 0.4;
  const cpMin = -2.0;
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
    <!-- Zon Splitter & Diffuser -->
    <rect x="${padL}" y="${padT}" width="${plotW * 0.22}" height="${plotH}" fill="rgba(6,182,212,0.07)"/>
    <rect x="${padL + plotW * 0.72}" y="${padT}" width="${plotW * 0.28}" height="${plotH}" fill="rgba(139,92,246,0.08)"/>

    <!-- Grid mendatar -->
    <line x1="${padL}" y1="${yZero}" x2="${W - padR}" y2="${yZero}" stroke="#94A3B8" stroke-dasharray="3,2" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(-1.0)}" x2="${W - padR}" y2="${yMap(-1.0)}" stroke="#E2E8F0" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(-2.0)}" x2="${W - padR}" y2="${yMap(-2.0)}" stroke="#E2E8F0" stroke-width="1"/>

    <!-- Kawasan sedutan -->
    <path d="${fillPath}" fill="${fillCol}"/>
    ${refPath ? `<path d="${refPath}" fill="none" stroke="#9333EA" stroke-width="1.4" stroke-dasharray="4,2"/>` : ''}
    <path d="${mainPath}" fill="none" stroke="${strokeCol}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>

    <!-- Label paksi Y -->
    <text x="${padL - 4}" y="${yZero + 3}" text-anchor="end" font-size="8.5" fill="#64748B">0.0</text>
    <text x="${padL - 4}" y="${yMap(-1.0) + 3}" text-anchor="end" font-size="8.5" fill="#64748B">-1.0</text>
    <text x="${padL - 4}" y="${yMap(-2.0) + 3}" text-anchor="end" font-size="8.5" fill="#64748B">-2.0</text>

    <!-- Label paksi X -->
    <text x="${padL + plotW * 0.11}" y="${H - 6}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#0891B2">Splitter</text>
    <text x="${padL + plotW * 0.47}" y="${H - 6}" text-anchor="middle" font-size="8.5" fill="#64748B">Lantai Rata</text>
    <text x="${padL + plotW * 0.86}" y="${H - 6}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#7C3AED">Diffuser</text>
    <text x="${W - padR}" y="11" text-anchor="end" font-size="8.5" font-weight="600" fill="${strokeCol}">
      ${isDiffuserStalled ? 'STALL (Runtuh)' : 'Sedutan Cp (-)'}
    </text>
  </svg>`;
}

export function renderTradeoffSVG(curvePts, currentRes, refRes) {
  const W = 280;
  const H = 122;
  const padL = 34, padR = 12, padT = 16, padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vMin = 240, vMax = 335;
  const gMin = 1.25, gMax = 2.45;

  const xMap = (v) => padL + ((Math.max(vMin, Math.min(vMax, v)) - vMin) / (vMax - vMin)) * plotW;
  const yMap = (g) => padT + ((gMax - Math.max(gMin, Math.min(gMax, g))) / (gMax - gMin)) * plotH;

  const path = curvePts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xMap(pt.vMaxKmh).toFixed(1)},${yMap(pt.corneringG).toFixed(1)}`).join(' ');

  const cx = xMap(currentRes.vMaxKmh);
  const cy = yMap(currentRes.corneringG);

  let refDot = '';
  if (refRes) {
    const rx = xMap(refRes.vMaxKmh);
    const ry = yMap(refRes.corneringG);
    refDot = `<circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="4.2" fill="#9333EA" stroke="#FFFFFF" stroke-width="1.5"/>`;
  }

  return `
  <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto select-none">
    <!-- Grid -->
    <line x1="${padL}" y1="${yMap(1.5)}" x2="${W - padR}" y2="${yMap(1.5)}" stroke="#E2E8F0" stroke-width="1"/>
    <line x1="${padL}" y1="${yMap(2.0)}" x2="${W - padR}" y2="${yMap(2.0)}" stroke="#E2E8F0" stroke-width="1"/>
    <line x1="${xMap(260)}" y1="${padT}" x2="${xMap(260)}" y2="${H - padB}" stroke="#F1F5F9" stroke-width="1"/>
    <line x1="${xMap(300)}" y1="${padT}" x2="${xMap(300)}" y2="${H - padB}" stroke="#F1F5F9" stroke-width="1"/>

    <!-- Lengkung Trade-off (AoA 0..18 deg) -->
    <path d="${path}" fill="none" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="3,2"/>

    <!-- Titik Rujukan A & Titik Operasi Semasa -->
    ${refDot}
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.8"/>

    <!-- Label paksi -->
    <text x="${padL - 4}" y="${yMap(2.0) + 3}" text-anchor="end" font-size="8.5" fill="#64748B">2.0G</text>
    <text x="${padL - 4}" y="${yMap(1.5) + 3}" text-anchor="end" font-size="8.5" fill="#64748B">1.5G</text>
    <text x="${xMap(260)}" y="${H - 6}" text-anchor="middle" font-size="8.5" fill="#64748B">260</text>
    <text x="${xMap(300)}" y="${H - 6}" text-anchor="middle" font-size="8.5" fill="#64748B">300 km/j</text>
    <text x="${W - padR}" y="11" text-anchor="end" font-size="8.5" font-weight="600" fill="#2563EB">
      ${currentRes.vMaxKmh.toFixed(0)} km/j · ${currentRes.corneringG.toFixed(2)} G
    </text>
  </svg>`;
}
