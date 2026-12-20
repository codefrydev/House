import {plot} from './building.js'
const {width:PLOT_W,depth:PLOT_D,house:HOUSE_D}=plot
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

export function renderBlueprintSVG({ world, openings, colCoords, labels, floor = 'gf', showGrid = true, doorSchedule = [], windowSchedule = [] }) {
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
    const gridY = [colCoords[0][1], 12.0, 35.83, 47.455];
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

  const level=Number(isF2)
  for(const {info:i,box} of world.entries){
    if(i.f!==level||!['Furniture','Masonry','Joinery'].includes(i.layer))continue
    const {min:a,max:b}=box
    if(a.y>(level?10.9:1)+4||i.kind==='Window'||i.kind==='Door'||i.kind==='Frame')continue
    const solid=i.layer==='Masonry'
    svg+=rect(a.x,a.z,b.x,b.z,solid?'#1e293b':'#e2e8f0',solid?'none':'#64748b',.65)
  }
  for(const o of openings.filter(o=>o.f===level)){
    const {x,z,width,kind,axis}=o,r=width/2
    const tag=[...doorSchedule,...windowSchedule].find(d=>d.id===o.id).tag
    if(kind==='Window')svg+=axis==='X'?winX(x-r,x+r,z-.375,z+.375,tag):winY(x-.375,x+.375,z-r,z+r,tag)
    else if(kind==='Arch')svg+=text(x+.65,z,tag,8,'#b45309')
    else for(const {e,closed,swing} of world.motors.filter(a=>a.e.info.action===o.id)){
      const [hx,,hz]=e.info.pos,len=width===5?r:width,angle=-closed-swing
      svg+=doorArc(hx,hz,len,-closed,angle,hx+len*Math.cos(angle),hz+len*Math.sin(angle),tag,x,z+.8)
    }
  }
  if(showGrid){
    colCoords.forEach(([cx, cy]) => {
      svg += rect(cx - 0.375, cy - 0.5, cx + 0.375, cy + 0.5, '#dc2626', '#7f1d1d', 0.8);
    });
  }

  // Room Labels & Dimensions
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
    ...doorSchedule.filter(d=>d.f===level).map((d) => ({ tag: d.tag, type: d.type, size: `${d.w} × ${d.h}`, loc: `0'-0" • ${d.loc}`, clr: '#b45309' })),
    ...windowSchedule.filter(d=>d.f===level).map((w) => ({ tag: w.tag, type: w.type, size: `${w.w} × ${w.h}`, loc: `${w.sill} • ${w.loc}`, clr: '#0369a1' })),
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
    svg += `<text x="${px + 305}" y="${ty}" font-family="Inter, sans-serif" font-size="9.5" fill="#475569">${r.loc.split(' · ').at(-1).split(' (')[0]}</text>`;
  });

  // General Architectural & External Stairs Notes
  const ny = 435;
  svg += `<line x1="${px}" y1="${ny}" x2="${px + 455}" y2="${ny}" stroke="#0f172a" stroke-width="1"/>`;
  svg += `<text x="${px + 14}" y="${ny + 22}" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="#0f172a">GENERAL ENGINEERING NOTES</text>`;
  const notes = [
    '1. CONCEPT ONLY. Verify all site, service and structural details.',
    '   Orientation is illustrative.',
    '2. WALLS: 9" (0.75 ft) Exterior Brick, 6" (0.50 ft) Interior Partition.',
    '3. LEVELS: Plinth +1\'-0" | GF Ceiling 9\'-0" | 2F Ceiling 9\'-0" | Slab 10.8".',
    '4. STRUCTURE: 18 RCC Columns (9" × 12") with M20 (1:1.5:3) frame.',
    '5. ALL DIMENSIONS ARE IN FEET &amp; INCHES. DO NOT SCALE DRAWING.',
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
  svg += `<text x="${px + 14}" y="${tby + 114}" font-family="Inter, sans-serif" font-size="9.5" font-weight="600" fill="#475569">DWG NO: ARCH-01-${isF2 ? '2F' : 'GF'}   |   NTS   |   UNITS: FT-IN</text>`;

  // North Arrow
  const nx = px + 412;
  const ncy = tby + 58;
  svg += `<circle cx="${nx}" cy="${ncy}" r="22" fill="#fff" stroke="#0f172a" stroke-width="1.2"/>`;
  svg += `<polygon points="${nx},${ncy - 16} ${nx - 7},${ncy + 6} ${nx},${ncy + 1} ${nx + 7},${ncy + 6}" fill="#0f172a"/>`;
  svg += `<text x="${nx}" y="${ncy + 18}" font-family="Inter, sans-serif" font-size="9" font-weight="800" fill="#0f172a" text-anchor="middle">N?</text>`;

  svg += '</svg>';
  return svg;
}
