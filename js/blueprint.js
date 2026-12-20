// 2D Engineering Drawing (Architectural CAD SVG Sheet)
const PLOT_W = 38.0;
const PLOT_D = 59.8333;
const HOUSE_D = 47.8333;
const EXT_T = 0.75;

// Coordinate transform: feet -> SVG px (left margin 110, top margin 75, scale 12 px/ft)
const S = 12;
const OX = 115;
const OY = 75;
const sx = (x) => OX + x * S;
const sy = (y) => OY + y * S;

function rect(x0, y0, x1, y1, fill, stroke = 'none', sw = 0, extra = '') {
  return `<rect x="${sx(x0).toFixed(1)}" y="${sy(y0).toFixed(1)}" width="${((x1 - x0) * S).toFixed(1)}" height="${((y1 - y0) * S).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
}

function line(x0, y0, x1, y1, stroke = '#0f172a', sw = 1, dash = '') {
  const d = dash ? `stroke-dasharray="${dash}"` : '';
  return `<line x1="${sx(x0).toFixed(1)}" y1="${sy(y0).toFixed(1)}" x2="${sx(x1).toFixed(1)}" y2="${sy(y1).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" ${d}/>`;
}

function text(x, y, str, size = 10, color = '#0f172a', weight = '600', anchor = 'middle', extra = '') {
  return `<text x="${sx(x).toFixed(1)}" y="${sy(y).toFixed(1)}" font-family="Inter, -apple-system, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}" ${extra}>${str}</text>`;
}

function wallX(x0, x1, y0, y1, ops = []) {
  if (!ops.length) return rect(x0, y0, x1, y1, '#1e293b');
  const sOps = [...ops].sort((a, b) => a[0] - b[0]);
  let cx = x0;
  let out = '';
  for (const [ox0, ox1] of sOps) {
    const a = Math.max(cx, ox0);
    const b = Math.min(x1, ox1);
    if (a > cx) out += rect(cx, y0, a, y1, '#1e293b');
    cx = Math.max(cx, b);
  }
  if (cx < x1) out += rect(cx, y0, x1, y1, '#1e293b');
  return out;
}

function wallY(x0, x1, y0, y1, ops = []) {
  if (!ops.length) return rect(x0, y0, x1, y1, '#1e293b');
  const sOps = [...ops].sort((a, b) => a[0] - b[0]);
  let cy = y0;
  let out = '';
  for (const [oy0, oy1] of sOps) {
    const a = Math.max(cy, oy0);
    const b = Math.min(y1, oy1);
    if (a > cy) out += rect(x0, cy, x1, a, '#1e293b');
    cy = Math.max(cy, b);
  }
  if (cy < y1) out += rect(x0, cy, x1, y1, '#1e293b');
  return out;
}

function winX(x0, x1, y0, y1, tag) {
  const ym = (y0 + y1) / 2;
  const xm = (x0 + x1) / 2;
  return (
    rect(x0, y0, x1, y1, '#e0f2fe', '#0284c7', 1) +
    line(x0, ym - 0.12, x1, ym - 0.12, '#0284c7', 1.2) +
    line(x0, ym + 0.12, x1, ym + 0.12, '#0284c7', 1.2) +
    text(xm, y0 - 0.65, tag, 8.5, '#0369a1', '700')
  );
}

function winY(x0, x1, y0, y1, tag) {
  const xm = (x0 + x1) / 2;
  const ym = (y0 + y1) / 2;
  return (
    rect(x0, y0, x1, y1, '#e0f2fe', '#0284c7', 1) +
    line(xm - 0.12, y0, xm - 0.12, y1, '#0284c7', 1.2) +
    line(xm + 0.12, y0, xm + 0.12, y1, '#0284c7', 1.2) +
    text(x0 > 20 ? x1 + 1.3 : x0 - 1.3, ym + 0.25, tag, 8.5, '#0369a1', '700')
  );
}

function doorArc(hx, hy, r, a0, a1, lx, ly, tag, tx, ty) {
  const xStart = sx(hx + Math.cos(a0) * r);
  const yStart = sy(hy + Math.sin(a0) * r);
  const xEnd = sx(hx + Math.cos(a1) * r);
  const yEnd = sy(hy + Math.sin(a1) * r);
  const sweep = a1 > a0 ? 1 : 0;
  const R = (r * S).toFixed(1);
  return (
    line(hx, hy, lx, ly, '#b45309', 2) +
    `<path d="M ${xStart.toFixed(1)} ${yStart.toFixed(1)} A ${R} ${R} 0 0 ${sweep} ${xEnd.toFixed(1)} ${yEnd.toFixed(1)}" fill="none" stroke="#d97706" stroke-width="1" stroke-dasharray="3,2"/>` +
    text(tx, ty, tag, 8, '#b45309', '700')
  );
}

function dimChain(x0, y0, x1, y1, label, offsetDir = 'h') {
  const tick = 0.55;
  let s = line(x0, y0, x1, y1, '#475569', 1);
  if (offsetDir === 'h') {
    s += line(x0, y0 - tick, x0, y0 + tick, '#475569', 1);
    s += line(x1, y1 - tick, x1, y1 + tick, '#475569', 1);
    s += text((x0 + x1) / 2, y0 - 0.55, label, 9.5, '#0f172a', '700');
  } else {
    s += line(x0 - tick, y0, x0 + tick, y0, '#475569', 1);
    s += line(x1 - tick, y1, x1 + tick, y1, '#475569', 1);
    const mx = sx(x0) - 8;
    const my = sy((y0 + y1) / 2);
    s += `<text x="${mx}" y="${my}" font-family="Inter, sans-serif" font-size="9.5" font-weight="700" fill="#0f172a" text-anchor="middle" transform="rotate(-90 ${mx} ${my})">${label}</text>`;
  }
  return s;
}

export function renderBlueprintSVG({ floor = 'gf', showGrid = true, doorSchedule = [], windowSchedule = [] }) {
  const isF2 = floor === '2f';
  const W = 1120;
  const H = 850;
  let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

  // Drawing border & subtle grid
  svg += `<rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>`;
  svg += `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="#94a3b8" stroke-width="0.75"/>`;

  // Base floor fill
  svg += rect(0, 0, PLOT_W, HOUSE_D, '#f8fafc', '#cbd5e1', 1);
  if (!isF2) {
    svg += rect(0, HOUSE_D, PLOT_W, PLOT_D, '#f1f5f9', '#cbd5e1', 1);
  }

  // Structural RCC Column Grid (18 columns)
  if (showGrid) {
    const gridX = [0.375, 14.0, 24.0, 37.625];
    const gridY = [0.375, 12.0, 35.83, 47.455];
    const xNames = ['A', 'B', 'C', 'D'];
    const yNames = ['1', '2', '3', '4'];
    gridX.forEach((gx, i) => {
      svg += line(gx, -1.5, gx, HOUSE_D + 1.2, '#ef4444', 0.6, '4,4');
      svg += `<circle cx="${sx(gx)}" cy="${sy(-2.1)}" r="9" fill="#fff" stroke="#ef4444" stroke-width="1"/>`;
      svg += text(gx, -1.85, xNames[i], 9, '#ef4444', '700');
    });
    gridY.forEach((gy, i) => {
      svg += line(-1.5, gy, PLOT_W + 1.2, gy, '#ef4444', 0.6, '4,4');
      svg += `<circle cx="${sx(-2.1)}" cy="${sy(gy)}" r="9" fill="#fff" stroke="#ef4444" stroke-width="1"/>`;
      svg += text(-2.1, gy + 0.3, yNames[i], 9, '#ef4444', '700');
    });
  }

  // Simplified 2D CAD Furniture Outlines
  if (!isF2) {
    // Beds
    svg += rect(1.0, 3.0, 7.2, 8.5, '#e2e8f0', '#64748b', 0.9);
    svg += rect(30.8, 3.0, 37.0, 8.5, '#e2e8f0', '#64748b', 0.9);
    svg += rect(1.0, 39.0, 7.2, 44.5, '#e2e8f0', '#64748b', 0.9);
    svg += rect(30.8, 39.0, 37.0, 44.5, '#e2e8f0', '#64748b', 0.9);
    // Living sofas & dining
    svg += rect(10.5, 19.0, 15.0, 21.4, '#e2e8f0', '#64748b', 0.9);
    svg += rect(14.5, 21.6, 17.0, 26.8, '#e2e8f0', '#64748b', 0.9);
    svg += rect(11.6, 22.8, 13.6, 25.6, '#f1f5f9', '#64748b', 0.8);
    svg += rect(19.8, 21.0, 23.2, 27.4, '#e2e8f0', '#64748b', 0.9);
    // Kitchen counters
    svg += rect(0.8, 12.4, 2.55, 21.0, '#cbd5e1', '#475569', 0.9);
    svg += rect(2.55, 12.4, 6.2, 14.2, '#cbd5e1', '#475569', 0.9);
    svg += rect(35.0, 19.4, 37.1, 28.0, '#cbd5e1', '#475569', 0.9);
    svg += rect(28.5, 25.8, 35.0, 28.0, '#cbd5e1', '#475569', 0.9);
    svg += rect(27.4, 19.4, 32.4, 21.6, '#cbd5e1', '#475569', 0.9);
    // Study desk & Puja altar
    svg += rect(27.0, 29.0, 35.0, 31.1, '#e2e8f0', '#64748b', 0.9);
    svg += rect(1.0, 33.2, 4.9, 35.4, '#fef3c7', '#d97706', 0.9);
  } else {
    svg += rect(1.0, 3.0, 7.2, 8.5, '#e2e8f0', '#64748b', 0.9);
    svg += rect(30.8, 3.0, 37.0, 8.5, '#e2e8f0', '#64748b', 0.9);
    svg += rect(1.0, 39.0, 7.2, 44.5, '#e2e8f0', '#64748b', 0.9);
    svg += rect(30.8, 39.0, 37.0, 44.5, '#e2e8f0', '#64748b', 0.9);
    svg += rect(11.0, 20.0, 17.5, 22.4, '#e2e8f0', '#64748b', 0.9);
    svg += rect(12.2, 23.6, 16.2, 26.2, '#f1f5f9', '#64748b', 0.8);
  }

  // Exterior & Interior Walls
  svg += wallX(0, PLOT_W, 0, EXT_T, [[4.5, 9.5], [15.5, 17.5], [20.5, 22.5], [28.5, 33.5]]);
  svg += winX(4.5, 9.5, 0, EXT_T, 'W2');
  svg += winX(15.5, 17.5, 0, EXT_T, 'V1');
  svg += winX(20.5, 22.5, 0, EXT_T, 'V1');
  svg += winX(28.5, 33.5, 0, EXT_T, 'W2');

  if (!isF2) {
    svg += wallY(0, EXT_T, EXT_T, HOUSE_D - EXT_T, [[3.75, 8.75], [14.5, 19.0], [39.0, 44.0]]);
    svg += winY(0, EXT_T, 3.75, 8.75, 'W2');
    svg += winY(0, EXT_T, 14.5, 19.0, 'W3');
    svg += winY(0, EXT_T, 39.0, 44.0, 'W2');

    svg += wallY(PLOT_W - EXT_T, PLOT_W, EXT_T, HOUSE_D - EXT_T, [[3.75, 8.75], [14.0, 16.5], [21.5, 25.5], [39.0, 44.0]]);
    svg += winY(PLOT_W - EXT_T, PLOT_W, 3.75, 8.75, 'W2');
    svg += winY(PLOT_W - EXT_T, PLOT_W, 14.0, 16.5, 'V2');
    svg += winY(PLOT_W - EXT_T, PLOT_W, 21.5, 25.5, 'W4');
    svg += winY(PLOT_W - EXT_T, PLOT_W, 39.0, 44.0, 'W2');

    svg += wallX(0, PLOT_W, HOUSE_D - EXT_T, HOUSE_D, [[4.5, 10.0], [16.5, 21.5], [28.0, 33.5]]);
    svg += winX(4.5, 10.0, HOUSE_D - EXT_T, HOUSE_D, 'W1');
    svg += winX(28.0, 33.5, HOUSE_D - EXT_T, HOUSE_D, 'W1');
  } else {
    svg += wallY(0, EXT_T, EXT_T, HOUSE_D - EXT_T, [[3.75, 8.75], [17.5, 22.5], [39.0, 44.0]]);
    svg += winY(0, EXT_T, 3.75, 8.75, 'W2');
    svg += winY(0, EXT_T, 17.5, 22.5, 'W2');
    svg += winY(0, EXT_T, 39.0, 44.0, 'W2');

    svg += wallY(PLOT_W - EXT_T, PLOT_W, EXT_T, HOUSE_D - EXT_T, [[3.75, 8.75], [18.0, 24.0], [39.0, 44.0]]);
    svg += winY(PLOT_W - EXT_T, PLOT_W, 3.75, 8.75, 'W2');
    svg += winY(PLOT_W - EXT_T, PLOT_W, 18.0, 24.0, 'W1');
    svg += winY(PLOT_W - EXT_T, PLOT_W, 39.0, 44.0, 'W2');

    svg += wallX(0, 14.25, HOUSE_D - EXT_T, HOUSE_D, [[4.5, 10.0]]);
    svg += winX(4.5, 10.0, HOUSE_D - EXT_T, HOUSE_D, 'W1');
    svg += line(14.25, HOUSE_D - 0.35, 23.75, HOUSE_D - 0.35, '#0284c7', 2); // Balcony railing
    svg += wallX(23.75, PLOT_W, HOUSE_D - EXT_T, HOUSE_D, [[28.0, 33.5]]);
    svg += winX(28.0, 33.5, HOUSE_D - EXT_T, HOUSE_D, 'W1');
  }

  // Interior walls (Back Row)
  svg += wallY(13.75, 14.25, EXT_T, 8.33);
  svg += wallY(18.75, 19.25, EXT_T, 11.75);
  svg += wallY(23.75, 24.25, EXT_T, 8.33);
  svg += wallX(14.25, 18.75, 7.83, 8.33, [[14.75, 17.08]]);
  svg += wallX(19.25, 23.75, 7.83, 8.33, [[20.92, 23.25]]);
  svg += wallX(EXT_T, PLOT_W - EXT_T, 11.75, 12.25, [[11.08, 13.75], [24.25, 26.92]]);

  // Chimney Chase
  svg += rect(0.75, 24.25, 2.45, 27.75, '#cbd5e1', '#1e293b', 1.2);

  if (!isF2) {
    svg += wallY(14.25, 14.75, 12.25, 14.0);
    svg += wallY(23.25, 23.75, 12.25, 14.0);
    // Kitchen 2 & Puja Room
    svg += wallY(7.25, 7.75, 12.25, 21.75, [[18.58, 21.25]]);
    svg += wallX(EXT_T, 7.25, 21.25, 21.75);
    svg += wallX(EXT_T, 5.25, 30.08, 30.58);
    svg += wallY(5.25, 5.75, 30.08, 35.58, [[31.0, 34.8]]);
    // Common Toilet & Kitchen 1
    svg += wallY(30.75, 31.25, 12.25, 19.25, [[12.6, 14.93]]);
    svg += wallX(26.75, PLOT_W - EXT_T, 18.75, 19.25);
    svg += wallY(26.75, 27.25, 19.25, 28.75, [[22.5, 27.5]]);
    svg += wallX(27.25, PLOT_W - EXT_T, 28.25, 28.75);
    // Front Row
    svg += wallX(EXT_T, 19.25, 35.58, 36.08);
    svg += wallY(13.75, 14.25, 35.58, HOUSE_D - EXT_T, [[36.3, 38.97]]);
    svg += wallY(23.75, 24.25, 35.58, HOUSE_D - EXT_T);
    svg += wallY(26.92, 27.42, 28.75, 36.08);
    svg += wallX(24.25, 26.92, 35.58, 36.08, [[24.25, 26.92]]);

    // Parking compound walls & open sliding gate
    svg += wallY(0, 0.6, HOUSE_D, PLOT_D);
    svg += wallY(PLOT_W - 0.6, PLOT_W, HOUSE_D, PLOT_D);
    svg += wallX(0, 22.0, PLOT_D - 0.6, PLOT_D);
    svg += wallX(PLOT_W - 0.6, PLOT_W, PLOT_D - 0.6, PLOT_D);
    svg += rect(7.0, PLOT_D - 0.95, 22.0, PLOT_D - 0.65, '#334155');
  } else {
    svg += wallX(EXT_T, 13.75, 35.58, 36.08, [[11.0, 13.67]]);
    svg += wallY(13.75, 14.25, 35.58, HOUSE_D - EXT_T);
    svg += wallX(14.25, 23.75, 40.58, 41.08, [[17.5, 20.5]]);
    svg += wallY(23.75, 24.25, 35.58, HOUSE_D - EXT_T);
    svg += wallY(26.92, 27.42, 28.75, 36.08);
    svg += wallX(24.25, 26.92, 35.58, 36.08, [[24.25, 26.92]]);
  }

  // Door Swings & Tags
  svg += doorArc(11.08, 11.75, 2.67, Math.PI, Math.PI * 1.5, 8.41, 11.75, 'D2', 12.4, 11.2);
  svg += doorArc(26.92, 11.75, 2.67, -Math.PI / 2, 0, 29.59, 11.75, 'D1', 25.6, 11.2);
  svg += doorArc(14.75, 7.83, 2.33, -Math.PI / 2, 0, 14.75, 5.5, 'D3', 16.0, 9.4);
  svg += doorArc(23.25, 7.83, 2.33, Math.PI, Math.PI * 1.5, 23.25, 5.5, 'D3', 22.0, 9.4);
  if (!isF2) {
    svg += doorArc(16.5, HOUSE_D - 0.1, 2.2, -Math.PI / 2, 0, 16.5, HOUSE_D - 2.3, 'MD', 19.0, HOUSE_D - 1.5);
    svg += doorArc(21.5, HOUSE_D - 0.1, 2.2, Math.PI, Math.PI * 1.5, 21.5, HOUSE_D - 2.3, '', 19.0, HOUSE_D - 1.5);
    svg += doorArc(31.25, 12.6, 2.33, 0, Math.PI / 2, 33.58, 12.6, 'D3', 30.0, 14.2);
    svg += doorArc(7.25, 21.25, 2.67, Math.PI, Math.PI * 1.5, 4.58, 21.25, 'D2', 8.7, 20.3);
    svg += doorArc(13.75, 36.3, 2.67, Math.PI / 2, Math.PI, 11.08, 36.3, 'D1', 15.0, 37.8);
    svg += doorArc(24.25, 36.08, 2.67, 0, Math.PI / 2, 24.25, 38.75, 'D1', 25.6, 35.2);
    svg += text(6.4, 33.1, 'DP', 8, '#b45309', '700');
    svg += text(26.0, 25.2, 'DK', 8, '#b45309', '700');
  } else {
    svg += doorArc(17.5, 40.58, 2.8, -Math.PI / 2, 0, 17.5, 37.8, 'DB', 19.5, 40.1);
  }

  // RCC Column Squares
  if (showGrid) {
    const colCoords = [
      [0.375, 0.375], [14.0, 0.375], [24.0, 0.375], [37.625, 0.375],
      [0.375, 12.0], [14.0, 12.0], [24.0, 12.0], [37.625, 12.0],
      [0.375, 21.5], [37.625, 28.5],
      [0.375, 35.83], [14.0, 35.83], [24.0, 35.83], [37.625, 35.83],
      [0.375, 47.455], [14.0, 47.455], [24.0, 47.455], [37.625, 47.455],
    ];
    colCoords.forEach(([cx, cy]) => {
      svg += rect(cx - 0.42, cy - 0.5, cx + 0.42, cy + 0.5, '#dc2626', '#7f1d1d', 0.8);
    });
  }

  // Room Labels & Dimensions
  const labels = !isF2 ? [
    ['BEDROOM 3', "13'-0\" × 11'-0\"", 7.2, 6.2],
    ['ATT. TOILET 1', "4'-6\" × 7'-1\"", 16.5, 4.5],
    ['ATT. TOILET 2', "4'-6\" × 7'-1\"", 21.5, 4.5],
    ['BEDROOM 4', "13'-0\" × 11'-0\"", 30.8, 6.2],
    ['KITCHEN 2', "6'-6\" × 9'-0\"", 4.0, 16.8],
    ['PUJA', "4'-6\" × 5'-0\"", 3.0, 33.0],
    ['COMMON TOILET', "6'-0\" × 6'-6\"", 34.2, 15.5],
    ['KITCHEN 1', "10'-0\" × 9'-0\"", 32.2, 23.8],
    ['LIVING / DINING HALL', "19'-0\" × 23'-4\"", 16.8, 24.2],
    ['BEDROOM 1', "13'-0\" × 11'-0\"", 7.2, 41.5],
    ['ENTRANCE FOYER', "9'-6\" × 11'-6\"", 19.0, 42.0],
    ['STUDY NOOK', "10'-0\" × 7'-4\"", 32.2, 32.4],
    ['BEDROOM 2', "13'-0\" × 11'-0\"", 30.8, 41.5],
    ['PARKING BAY', "15'-0\" × 12'-0\"", 29.5, 50.8],
  ] : [
    ['BEDROOM 5 (2F)', "13'-0\" × 11'-0\"", 7.2, 6.2],
    ['ATT. TOILET 1', "4'-6\" × 7'-1\"", 16.5, 4.5],
    ['ATT. TOILET 2', "4'-6\" × 7'-1\"", 21.5, 4.5],
    ['BEDROOM 6 (2F)', "13'-0\" × 11'-0\"", 30.8, 6.2],
    ['UPPER LOUNGE (2F)', "36'-6\" × 23'-4\"", 19.0, 24.0],
    ['BEDROOM 7 (2F)', "13'-0\" × 11'-0\"", 7.2, 41.5],
    ['BALCONY (2F)', "9'-6\" × 6'-3\"", 19.0, 44.2],
    ['STUDY / GUEST (2F)', "13'-0\" × 11'-6\"", 30.8, 41.5],
  ];
  labels.forEach(([t, d, rx, ry]) => {
    svg += text(rx, ry - 0.3, t, 8.5, '#0f172a', '700');
    svg += text(rx, ry + 0.9, d, 7.5, '#475569', '500');
  });

  // Outer Dimension Chains
  svg += dimChain(0, -3.5, PLOT_W, -3.5, '38\'-0" (PLOT WIDTH)', 'h');
  svg += dimChain(-3.8, 0, -3.8, PLOT_D, '59\'-10" (TOTAL PLOT)', 'v');
  svg += dimChain(PLOT_W + 2.5, 0, PLOT_W + 2.5, HOUSE_D, '47\'-10" (HOUSE)', 'v');
  if (!isF2) {
    svg += dimChain(PLOT_W + 2.5, HOUSE_D, PLOT_W + 2.5, PLOT_D, '12\'-0" (PARKING)', 'v');
    svg += dimChain(22.0, PLOT_D + 2.2, 37.4, PLOT_D + 2.2, '15\'-5" GATE', 'h');
  }

  // Right-Hand Engineering Panel: Door/Window Schedule + Notes + Title Block
  const px = 635;
  svg += `<rect x="${px}" y="30" width="455" height="790" fill="#f8fafc" stroke="#0f172a" stroke-width="1.2"/>`;
  svg += `<text x="${px + 14}" y="54" font-family="Inter, sans-serif" font-size="12" font-weight="700" fill="#0f172a">DOOR &amp; WINDOW SCHEDULE</text>`;
  svg += `<line x1="${px}" y1="64" x2="${px + 455}" y2="64" stroke="#94a3b8" stroke-width="1"/>`;

  let ty = 84;
  svg += `<text x="${px + 14}" y="${ty}" font-family="Inter, sans-serif" font-size="9.5" font-weight="700" fill="#475569">TAG</text>`;
  svg += `<text x="${px + 58}" y="${ty}" font-family="Inter, sans-serif" font-size="9.5" font-weight="700" fill="#475569">TYPE</text>`;
  svg += `<text x="${px + 205}" y="${ty}" font-family="Inter, sans-serif" font-size="9.5" font-weight="700" fill="#475569">SIZE (W × H)</text>`;
  svg += `<text x="${px + 305}" y="${ty}" font-family="Inter, sans-serif" font-size="9.5" font-weight="700" fill="#475569">SILL / LOC</text>`;
  ty += 8;

  const schedRows = [
    ...doorSchedule.map((d) => ({ tag: d.tag, type: d.type, size: `${d.w} × ${d.h}`, loc: `0'-0" • ${d.loc}`, clr: '#b45309' })),
    ...windowSchedule.map((w) => ({ tag: w.tag, type: w.type, size: `${w.w} × ${w.h}`, loc: `${w.sill} • ${w.loc}`, clr: '#0369a1' })),
  ];
  // Deduplicate by tag+size for clean engineering summary
  const seen = new Set();
  const uniqueRows = schedRows.filter((r) => {
    const k = `${r.tag}|${r.size}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  uniqueRows.forEach((r) => {
    ty += 19;
    svg += `<line x1="${px + 10}" y1="${ty - 13}" x2="${px + 445}" y2="${ty - 13}" stroke="#e2e8f0" stroke-width="0.7"/>`;
    svg += `<text x="${px + 14}" y="${ty}" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="${r.clr}">${r.tag}</text>`;
    svg += `<text x="${px + 58}" y="${ty}" font-family="Inter, sans-serif" font-size="10" fill="#0f172a">${r.type}</text>`;
    svg += `<text x="${px + 205}" y="${ty}" font-family="Inter, sans-serif" font-size="10" font-weight="600" fill="#0f172a">${r.size}</text>`;
    svg += `<text x="${px + 305}" y="${ty}" font-family="Inter, sans-serif" font-size="9.5" fill="#475569">${r.loc}</text>`;
  });

  // General Architectural & External Stairs Notes
  const ny = 435;
  svg += `<line x1="${px}" y1="${ny}" x2="${px + 455}" y2="${ny}" stroke="#0f172a" stroke-width="1"/>`;
  svg += `<text x="${px + 14}" y="${ny + 22}" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="#0f172a">GENERAL ENGINEERING NOTES</text>`;
  const notes = [
    '1. STAIRS: NO interior staircase or mumty. External stairs will be',
    '   integrated outside later for 2F / attached-house access.',
    '2. WALLS: 9" (0.75 ft) Exterior Brick, 6" (0.50 ft) Interior Partition.',
    '3. LEVELS: Plinth +1\'-0" | GF Ceiling 9\'-0" | 2F Ceiling 9\'-0" | Slab 10.8".',
    '4. STRUCTURE: 18 RCC Columns (9" × 12") with M20 (1:1.5:3) frame.',
    '5. ALL DIMENSIONS ARE IN FEET & INCHES. DO NOT SCALE DRAWING.',
  ];
  notes.forEach((n, i) => {
    svg += `<text x="${px + 14}" y="${ny + 44 + i * 18}" font-family="Inter, sans-serif" font-size="9.5" fill="${i < 2 ? '#b91c1c' : '#334155'}" font-weight="${i < 2 ? '700' : '500'}">${n}</text>`;
  });

  // Title Block & North Arrow
  const tby = 670;
  svg += `<line x1="${px}" y1="${tby}" x2="${px + 455}" y2="${tby}" stroke="#0f172a" stroke-width="1.5"/>`;
  svg += `<text x="${px + 14}" y="${tby + 24}" font-family="Inter, sans-serif" font-size="13" font-weight="800" fill="#0f172a">UNIFIED RESIDENTIAL FLOOR PLAN</text>`;
  svg += `<text x="${px + 14}" y="${tby + 44}" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="#0284c7">${isF2 ? 'SECOND FLOOR PLAN (PROPOSED)' : 'GROUND FLOOR PLAN (MAIN)'}</text>`;
  svg += `<text x="${px + 14}" y="${tby + 66}" font-family="Inter, sans-serif" font-size="10" fill="#334155">Plot: 38\'-0" × 59\'-10" (2,274 sq.ft) • Built-up: 1,818 sq.ft/floor</text>`;
  svg += `<text x="${px + 14}" y="${tby + 84}" font-family="Inter, sans-serif" font-size="10" fill="#334155">Parking Yard: 456 sq.ft • Columns: 18 Nos (9" × 12")</text>`;
  svg += `<text x="${px + 14}" y="${tby + 114}" font-family="Inter, sans-serif" font-size="9.5" font-weight="600" fill="#475569">DWG NO: ARCH-01-${isF2 ? '2F' : 'GF'}   |   SCALE: 1:100   |   UNITS: FT-IN</text>`;

  // North Arrow
  const nx = px + 412;
  const ncy = tby + 58;
  svg += `<circle cx="${nx}" cy="${ncy}" r="22" fill="#fff" stroke="#0f172a" stroke-width="1.2"/>`;
  svg += `<polygon points="${nx},${ncy - 16} ${nx - 7},${ncy + 6} ${nx},${ncy + 1} ${nx + 7},${ncy + 6}" fill="#0f172a"/>`;
  svg += `<text x="${nx}" y="${ncy + 18}" font-family="Inter, sans-serif" font-size="9" font-weight="800" fill="#0f172a" text-anchor="middle">N</text>`;

  svg += '</svg>';
  return svg;
}
