import * as T from 'three';
import { plot, rooms, floors, palette, stages, scenarios } from './building.js';
import { bounds } from './model.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
const V = T.Vector3;
export function audit(c, w) {
  const issues = [];
  function issue(id, priority, evidence, next, status = 'Open') {
    const component = w.entries.find((e) => e.info.id === id).info;
    const room = rooms.find((r) => r.id === component.room);
    issues.push({
      id,
      priority,
      floor: ['Ground', 'Upper', 'Terrace'][component.f],
      room: room.name,
      evidence,
      next,
      status,
    });
  }
  const feet = w.entries.filter((e) => e.info.kind === 'Footing');
  const beds = w.entries.filter((e) => e.info.kind === 'Excavation bed');
  for (const pad of feet) {
    const above = pad.box.clone().expandByScalar(0.0001);
    const supported = w.entries.some(
      (e) =>
        e.info.kind === 'Column' &&
        e.info.f === 0 &&
        Math.abs(e.box.min.y - pad.box.max.y) < 0.001 &&
        [e.box.min, e.box.max].every((p) => above.containsPoint(new V(p.x, pad.box.max.y, p.z))),
    );
    const under = beds.some(
      (b) =>
        Math.abs(b.box.max.y - pad.box.min.y) < 0.001 &&
        [pad.box.min, pad.box.max].every((p) =>
          b.box
            .clone()
            .expandByScalar(0.0001)
            .containsPoint(new V(p.x, pad.box.min.y, p.z)),
        ),
    );
    if (!supported || !under)
      issue(pad.info.id, 'High', 'Incomplete base contact', 'Check full column and footing footprints');
  }
  const frame = w.entries.filter((e) => e.info.layer === 'Structure'),
    walls = w.entries.filter((e) => e.info.kind === 'Wall');
  for (const e of frame) {
    const { min, max } = e.box;
    if (min.x < -0.001 || min.z < -0.001 || max.x > 38.001 || max.z > plot.depth)
      issue(
        e.info.id,
        'High',
        e.info.kind + ' exceeds plot',
        'Survey boundary and review eccentric or combined foundation options with engineer',
      );
    if (
      e.info.kind === 'Column' &&
      !frame.some(
        (b) =>
          b !== e &&
          Math.abs(b.box.max.y - min.y) < 0.05 &&
          b.box.containsPoint(new V(e.m.position.x, b.box.max.y, e.m.position.z)),
      )
    )
      issue(e.info.id, 'High', 'No support at column base', 'Check vertical continuity');
  }
  for (const e of w.entries.filter((e) => e.info.kind === 'Door')) {
    const o = c.openings.find((o) => o.id === e.info.action);
    const check = new T.Box3().setFromCenterAndSize(
      new V(o.x, o.y + 3.5, o.z),
      new V(
        o.axis === 'X' ? o.width - 0.001 : 0.18,
        o.head - o.y - 0.001,
        o.axis === 'Y' ? o.width - 0.001 : 0.18,
      ),
    );
    const obstruction = [...walls, ...frame, ...w.entries.filter((e) => e.info.layer === 'Furniture')].find(
      (b) => check.intersectsBox(b.box),
    );
    if (obstruction)
      issue(e.info.id, 'High', 'Opening overlaps ' + obstruction.info.id, 'Check clear opening');
  }
  for (const e of w.entries.filter((e) => e.info.kind === 'Base' || e.info.kind === 'Roof slab')) {
    const expected = e.info.f === 0 ? (e.m.position.z > plot.house + 2 ? 0.85 : 1) : floors[e.info.f];
    if (Math.abs(e.box.max.y - expected) > 0.01)
      issue(e.info.id, 'High', 'Slab level mismatch', 'Reconcile top elevation');
  }
  for (const e of w.entries.filter(
    (e) => e.info.kind === 'Heater' || e.info.kind.endsWith(' unit') || e.info.kind === 'AC',
  )) {
    const zone = e.box.clone().expandByScalar(0.5);
    const conflict = w.entries.find(
      (other) => other.info.layer === 'Furniture' && other.solid && zone.intersectsBox(other.box),
    );
    if (conflict)
      issue(
        e.info.id,
        'Review',
        'Equipment near ' + conflict.info.id,
        'Check service access against manufacturer clearance',
      );
  }
  for (const e of w.routes) {
    const points = e.route.points;
    for (const b of frame) {
      const box = b.box.clone().expandByScalar(e.route.radius + 0.01);
      if (
        points.slice(1).some((p, i) => {
          const a = new V(...points[i]),
            d = new V(...p).sub(a),
            len = d.length();
          const hit = new T.Ray(a, d.normalize()).intersectBox(box, new V());
          return box.containsPoint(a) || (hit && hit.distanceTo(a) <= len);
        })
      )
        issue(
          e.info.id,
          'Review',
          e.route.id + ' crosses ' + b.info.id,
          'Reroute or obtain penetration review',
        );
    }
  }
  for (const [layer, message, next] of [
    [
      'Structure',
      'Eccentric boundary pads, loads, reinforcement, soil, seismic and tank support unverified',
      'Review boundary pad moments, ties or combined foundations and bearing using surveyed limits and soil report',
    ],
    [
      'Masonry',
      'Side openings and flush roof edges at plot limits',
      'Confirm setbacks, neighbours and daylight',
    ],
    [
      'Power',
      'Illustrative circuits and protective equipment',
      'Verify supply, protection, backup, earthing and load schedule',
    ],
    [
      'Drain',
      'Illustrative falls, venting and outlet levels',
      'Confirm invert levels, sewer, trap and vent details',
    ],
    ['Air', 'Duct and condenser space provisional', 'Check maintenance and exhaust clearances'],
    ['Cold', 'Supply source and water pressure unknown', 'Confirm mains, storage, pump and pipe sizing'],
  ])
    issue(w.entries.find((e) => e.info.layer === layer).info.id, 'High', message, next);
  const parapet = w.entries.find((e) => e.info.kind === 'Parapet');
  issue(parapet.info.id, 'High', 'Parapet reconciled to 2.5 ft', 'Verify fall protection and local rules');
  issue(
    parapet.info.id,
    'Review',
    'Chimney opening coordinated with roof slab',
    'Verify flue, flashing and fire separation',
  );
  issue(
    w.entries.find((e) => e.info.kind === 'Door').info.id,
    'Resolved',
    'Detached leaves replaced',
    'Verify door swings on site',
    'Modeled',
  );
  return issues;
}
export function quantities(c, upper = true, roof = true) {
  const map = new Map();
  function count(k, n, u) {
    if (!map.has(k)) map.set(k, { key: 'service' + k.replaceAll(' ', ''), label: k, unit: u, qty: 0 });
    map.get(k).qty += n;
  }
  const include = (e) => !e.f || (e.f === 1 ? upper : roof);
  for (const r of c.services.routes.filter(include)) count(r.system + ' route', r.feet, 'ft');
  for (const d of c.services.devices.filter(include)) count(d.kind, 1, 'pcs');
  return [...map.values()].map((i) => ({ ...i, qty: +i.qty.toFixed(2) }));
}
export function records(c, w, issues, s, site) {
  return {
    version: 2,
    coordinates: 'feet, x width / y height / z depth',
    site,
    plot,
    floors,
    rooms,
    stages,
    scenarios,
    components: w.entries.map((e) => e.info),
    openings: c.openings,
    ...c.services,
    issues,
    quantities: quantities(c),
    simulation: s,
  };
}
export function csv(list) {
  const fields = Object.keys(Object.assign({}, ...list));
  return [fields, ...list.map((row) => fields.map((k) => row[k] ?? ''))]
    .map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
}
export function checklist(c, w) {
  return rooms.map((r) => {
    const parts = w.entries.filter((e) => e.info.room === r.id);
    const devices = c.services.devices.filter((d) => d.room === r.id);
    return {
      room: r.name,
      floor: r.f,
      finish: r.finish,
      lights: devices.filter((d) => d.style).length,
      water: devices.filter((d) => d.branch).map((d) => d.kind),
      devices: devices.map((d) => d.kind),
      contents: [...new Set(parts.map((e) => e.info.kind))],
      pending: 'Site, finishes, circuit and clearance review',
    };
  });
}
export function drawing(w, view, f) {
  const side = view === 'Elevation' || view === 'Section';
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -12 68 80" width="816" height="960"><rect x="-4" y="-12" width="68" height="80" fill="#fff"/><g font-family="sans-serif" fill="#183549"><text x="0" y="-7" font-size="2">' +
    view +
    ' · ' +
    ['Ground', 'Upper', 'Roof'][f] +
    '</text><text x="0" y="-4" font-size="1">Concept review · feet · 38 × 59.83 plot</text>';
  for (const e of w.entries) {
    const { layer, f: level, kind } = e.info;
    if (!side && level !== f && !(level === 0 && e.route)) continue;
    const { min: a, max: b } = e.box;
    if (e.route || layer === 'Rebar') continue;
    if (side) {
      if (view === 'Section' && (a.x > 19 || b.x < 19)) continue;
      const section = view === 'Section';
      svg +=
        '<rect x="' +
        (section ? a.z : a.x) +
        '" y="' +
        (29 - b.y) +
        '" width="' +
        (section ? b.z - a.z : b.x - a.x) +
        '" height="' +
        (b.y - a.y) +
        '" fill="none" stroke="#496573" stroke-width=".055"/>';
    } else if (
      kind === 'Wall' ||
      kind === 'Parapet' ||
      (view === 'Frame' && layer === 'Structure') ||
      (view === 'Ceiling' && e.device)
    ) {
      svg +=
        '<rect x="' +
        a.x +
        '" y="' +
        a.z +
        '" width="' +
        (b.x - a.x) +
        '" height="' +
        (b.z - a.z) +
        '" fill="' +
        (layer === 'Structure' ? '#c17825' : e.device ? '#f58304' : '#718198') +
        '" opacity=".6"/>';
    }
  }
  let row = 1;
  for (const [system, col] of Object.entries(palette)) {
    if (
      !(
        view === 'Water'
          ? ['Cold', 'Hot', 'Rain', 'Drain']
          : view === 'Electrical'
            ? ['Data', 'Power']
            : view === 'Ceiling'
              ? ['Air']
              : []
      ).includes(system)
    )
      continue;
    svg += '<text x="42" y="' + row++ * 2 + '" font-size="1.3" fill="' + col + '">' + system + '</text>';
    for (const e of w.routes.filter((e) => e.route.system === system && e.route.f === f))
      svg +=
        '<polyline fill="none" stroke="' +
        col +
        '" stroke-width=".12" points="' +
        e.route.points.map(([x, y, z]) => x + ',' + z).join(' ') +
        '"/>';
  }
  return svg + '</g></svg>';
}
export function exporter(c, w) {
  const send = (data, name, type = 'application/octet-stream') =>
    c.downloadBlob(new Blob([data], { type }), name);
  async function geometry(kind) {
    if (kind === 'glb') await w.ready;
    const exportGroup = new T.Group(),
      printing = !['glb', 'obj'].includes(kind);
    for (const e of w.entries) {
      const { layer, f, stage } = e.info;
      if (kind === 'services' ? !e.route : e.route || layer === 'Rebar' || layer === 'Structure' || stage < 4)
        continue;
      if (printing && kind !== 'services') {
        if (f !== (kind === 'roof' ? 2 : kind === 'floor2' ? 1 : 0) || e.info.pos[1] < 0) continue;
        if (kind === 'structure' && ['Fixtures', 'Furniture', 'Joinery', 'Finishes'].includes(layer))
          continue;
      }
      const m = e.m.clone();
      m.visible = true;
      m.material = e.mat;
      if (e.exportGeometry) {
        m.geometry = e.exportGeometry;
        for (const child of m.children.slice(e.detailOffset)) child.visible = true;
      }
      if (printing) {
        m.position.copy(e.base);
        m.scale.setScalar(1);
        const hinge = w.motors.find((a) => a.e === e && a.swing);
        if (hinge) m.rotation.y = hinge.closed;
      }
      if (f === 2) m.position.y += 9.9;
      exportGroup.add(m);
    }
    if (kind === 'roof') {
      const lugs = c.printLugs.clone();
      lugs.position.y = 9.9;
      exportGroup.add(lugs);
    }
    if (kind === 'glb') {
      exportGroup.scale.setScalar(0.3048);
      const tracks = [];
      for (const e of w.entries.filter((e) => e.info.kind === 'Fan')) {
        const times = [0, 0.25, 0.5, 0.75, 1];
        const q = times.flatMap((t) =>
          new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), t * 2 * Math.PI).toArray(),
        );
        tracks.push(new T.QuaternionKeyframeTrack(e.m.name + '.quaternion', times, q));
      }
      const clips = [new T.AnimationClip('Ceiling fans', 1, tracks)];
      const data = await new GLTFExporter().parseAsync(exportGroup, {
        binary: true,
        maxTextureSize: 1024,
        animations: clips,
      });
      send(data, 'house.glb');
      return;
    }
    if (kind === 'obj') {
      exportGroup.scale.setScalar(+c.scaleSelect.value);
      exportGroup.updateMatrixWorld();
      send(new OBJExporter().parse(exportGroup), 'house_model.obj');
      return;
    }
    exportGroup.rotation.x = Math.PI / 2;
    exportGroup.scale.setScalar(+c.scaleSelect.value);
    const min = bounds(exportGroup).min;
    exportGroup.position.sub(min);
    exportGroup.updateMatrixWorld(true);
    send(new STLExporter().parse(exportGroup, { binary: true }), 'house_' + kind + '.stl');
  }
  for (const [key, kind] of Object.entries({
    struct: 'structure',
    full: 'furnished',
    floor2: 'floor2',
    roof: 'roof',
  }))
    document.getElementById('export-stl-' + key).onclick = () => geometry(kind);
  document.getElementById('export-obj').onclick = () => geometry('obj');
  return { send, geometry };
}
