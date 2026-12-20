import { scenarios, rooms } from './building.js';
export const styles = {
  Downlight: [12, 1, 0.22],
  Spot: [7, 0.56, 0.36],
  Pendant: [18, 1.18, 1.95],
  Sconce: [9, 0.65, 0.65],
};
export function initial(i = 0) {
  return {
    scenario: scenarios[i],
    hour: [1, 2, 3].includes(i) ? 21 : 8,
    tank: i === 4 ? 12 : 85,
    failed: i === 3 ? 'R18-Ceiling' : '',
    off: {},
    closed: {},
    on: {},
    lamps: {},
    collected: 0,
    elapsed: 0,
    energy: 0,
  };
}
export function lamp(s, d) {
  return s.lamps[d.id] ?? { style: d.style, dim: 85, temp: 3000 };
}
export function powered(s, d) {
  return !s.off[d.circuit] && (s.scenario !== 'Power failure' || d.circuit.endsWith('Backup'));
}
export function active(s, d) {
  if (d.kind === 'Floor drain') return false;
  if (d.branch)
    return (
      s.tank > 0 &&
      !s.closed[d.branch] &&
      (s.on[d.id] || (s.scenario === 'Pipe leakage' && d.id === 'R13-Sink'))
    );
  if (!powered(s, d) || s.failed === d.id) return false;
  if (d.style) return (s.on[d.id] ?? true) && lamp(s, d).dim > 0;
  if (d.kind === 'Pump')
    return (
      s.scenario !== 'Pump failure' && s.scenario !== 'Water shortage' && s.tank < 99 && (s.on[d.id] ?? true)
    );
  return !!s.on[d.id];
}
export function tick(s, devices, dt) {
  s.elapsed += dt;
  let flow = 0,
    watts = 0,
    fill = 0;
  for (const d of devices) {
    if (!active(s, d)) continue;
    if (d.style) {
      const config = lamp(s, d);
      watts += (styles[config.style][0] * config.dim) / 100;
    }
    if (d.kind === 'Pump') fill = 1.4;
    if (d.branch) flow += d.kind === 'WC' ? 1.3 : 0.8;
  }
  if (s.scenario === 'Water shortage') flow += 0.45;
  if (s.scenario === 'Heavy rainfall') s.collected += dt * 1.6;
  s.tank = Math.min(100, Math.max(0, s.tank + (fill - flow) * dt));
  s.energy += (watts * dt) / 3600000;
  return Math.round(watts);
}
export function scenario(index) {
  const s = initial(index);
  if (index === 0) {
    s.on['R14-Hob'] = true;
    s.on['R5-Basin'] = true;
  }
  if (index === 4 || index === 5) s.on['R13-Sink'] = true;
  if (index === 6) s.on['R19-Pump'] = false;
  if (index === 10) for (const r of rooms) s.on[r.id + '-Fan'] = true;
  return s;
}
// A cylinder against axis-aligned solids, evaluated separately per movement axis.
export function blocked(x, z, y, h, boxes, r = 0.69) {
  return boxes.some(
    ({ min, max }) =>
      max.y > y + 0.32 &&
      min.y < y + h &&
      Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z)) < r,
  );
}
