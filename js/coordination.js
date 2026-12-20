import { plot, styles } from './building.js';

export const inputs = [
  ['Location', 'City, state, country and approving authority'],
  ['Bearing', 'North bearing in degrees relative to the plan'],
  ['Survey', 'Plot survey, setbacks, street side, levels and benchmark'],
  ['Soil', 'Soil report, groundwater and any structural drawings'],
  ['Loads', 'Proposed materials, future floors and roof equipment'],
  ['Neighbours', 'Open space, shared walls and adjacent heights per side'],
  ['Utilities', 'Utility entry locations and service provider'],
  ['Power', 'Voltage, phase, sanctioned load and meter position'],
  ['Appliances', 'Equipment ratings, backup loads, desired hours and solar plans'],
  ['Drainage', 'Sewer or septic, connection position, invert and storm outlet'],
  ['Cooling', 'AC, extractor and hood models, outdoor and discharge locations'],
  ['Water', 'Source, hours, pressure, flow, occupants, tanks and pump data'],
  ['Terrace', 'Intended use, edge treatment and local guard requirements'],
  ['Fireplace', 'Decorative or live, fuel, appliance and flue instructions'],
];

// Geometry and schedules only. No load, protection or pressure assumptions.
export function schedules({ components, openings, devices, routes, simulation }) {
  const pads = components
    .filter((c) => c.kind === 'Footing')
    .map((p) => {
      const col = components.find(
        (c) =>
          c.kind === 'Column' && !c.f && [0, 2].every((j) => Math.abs(c.pos[j] - p.pos[j]) < p.size[j] / 2),
      );
      const dx = col?.pos[0] - p.pos[0],
        dz = col?.pos[2] - p.pos[2];
      return {
        id: p.id,
        column: col?.id,
        xFt: p.pos[0],
        zFt: p.pos[2],
        columnOffsetXFt: dx,
        columnOffsetZFt: dz,
        review: !col ? 'Missing column' : dx || dz ? 'Eccentric' : 'Centered',
      };
    });
  const edges = openings
    .filter(
      (o) => o.kind === 'Window' && (o.z < plot.outer || o.x < plot.outer || o.x > plot.width - plot.outer),
    )
    .map((o) => ({
      ...o,
      edge: o.z < plot.outer ? 'Rear' : o.x < plot.outer ? 'Left' : 'Right',
      review: 'Survey, setback, opening permission and adjacent wall pending',
    }));
  const circuits = [];
  for (const circuit of new Set(devices.map((d) => d.circuit).filter(Boolean))) {
    const loads = devices.filter((d) => d.circuit === circuit && d.kind !== 'Switch');
    const lamps = loads.filter((d) => d.style);
    const pending = loads.filter((d) => !d.style).map((d) => d.id);
    circuits.push({
      circuit,
      lamps: lamps.length,
      fullLampWatts: lamps.reduce((n, d) => n + styles[simulation?.lamps?.[d.id]?.style || d.style][0], 0),
      unratedPoints: pending.join(' | '),
      devices: loads.map((d) => d.id).join(' | '),
      review: 'Concept grouping only. Verify loads, diversity, protection, earthing and backup.',
    });
  }
  const falls = [];
  for (const r of routes.filter((r) => ['Drain', 'Rain'].includes(r.system))) {
    r.points.slice(1).forEach(([x, y, z], i) => {
      const [u, v, w] = r.points[i],
        run = Math.hypot(x - u, z - w);
      falls.push({
        route: r.id,
        segment: i + 1,
        fromCenterFt: v,
        toCenterFt: y,
        runFt: +run.toFixed(3),
        fallPercent: run ? +((100 * (v - y)) / run).toFixed(3) : 'Vertical',
        review: y >= v ? 'Check direction' : 'Downhill only. Inverts and sizing unverified.',
      });
    });
  }
  return { pads, edges, circuits, falls };
}
