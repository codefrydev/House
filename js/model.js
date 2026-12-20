import { recess, sink } from './kitchen.js';
import { bathroom } from './bathroom.js';
import * as T from 'three';
import { styles } from './simulation.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plot, rooms, floors, locate, palette, foundationCenter } from './building.js';

// Profiles in local feet, with the top of each replacement at the same mounting point.
const profiles = {
  Downlight: [
    [0, -0.11],
    [0.42, -0.11],
    [0.5, -0.07],
    [0.5, 0.045],
    [0.39, 0.045],
    [0.39, 0.11],
    [0, 0.11],
  ],
  Pendant: [
    [0, -0.975],
    [0.51, -0.975],
    [0.59, -0.91],
    [0.47, -0.61],
    [0.115, -0.36],
    [0.026, -0.3],
    [0.026, 0.87],
    [0.17, 0.87],
    [0.17, 0.975],
    [0, 0.975],
  ],
  Spot: [
    [0, -0.18],
    [0.235, -0.18],
    [0.28, -0.12],
    [0.23, 0.14],
    [0.13, 0.18],
    [0, 0.18],
  ],
};
export const lamps = Object.fromEntries(
  Object.keys(styles).map((style) => [
    style,
    style === 'Sconce'
      ? new T.SphereGeometry(0.325, 28, 18)
      : new T.LatheGeometry(
          profiles[style].map((p) => new T.Vector2(...p)),
          36,
        ),
  ]),
);
const V = T.Vector3;
export const bounds = (m) => new T.Box3().setFromObject(m);
export const material = (color, options = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.64, ...options });
export const visible = (m) => !!m.visible && (!m.parent || visible(m.parent));
export function model(c) {
  const {
    rootGroup,
    columnsGroup,
    floor2Group,
    roofGroup,
    openings,
    services,
    matGlass,
    matSteel,
    matWoodMed,
    matWhite,
    matCounter,
    matSofa,
  } = c;
  const entries = [],
    items = new Map(),
    cache = new Map(),
    motors = [],
    routes = [],
    lights = [];
  const groups = [rootGroup, floor2Group, roofGroup];
  function register(m, f, layer, stage, kind, solid = false, action = null) {
    const id = layer + '-' + (entries.length + 1);
    const pos = m.position.toArray();
    if (f === 2) pos[1] += 9.9;
    const box = bounds(m);
    if (f === 2) box.translate(new V(0, 9.9, 0));
    const info = {
      id,
      layer,
      stage,
      kind,
      f,
      room: locate(f, pos[0], pos[2]).id,
      pos,
      size: box.getSize(new V()).toArray(),
      color: '#' + m.material.color.getHexString(),
      status: 'Concept',
      action,
    };
    m.name = id;
    const e = { m, info, solid, mat: m.material, base: m.position.clone(), box };
    entries.push(e);
    if (action) items.set(action, e);
    return e;
  }
  const color = (k) => {
    if (k.isMaterial) return k;
    if (!cache.has(k)) cache.set(k, material(k));
    return cache.get(k);
  };
  function add(f, layer, stage, kind, pos, size, tint, shape = 'box', solid = false, action = null) {
    const [w, h, d] = size;
    const key = shape + size;
    if (!cache.has(key))
      cache.set(
        key,
        shape === 'round'
          ? new RoundedBoxGeometry(w, h, d, 1, 0.14)
          : shape === 'ball'
            ? new T.SphereGeometry(0.5, 16, 10).scale(w, h, d)
            : shape === 'disc'
              ? new T.CylinderGeometry(0.5, 0.5, 1, 20).scale(w, h, d)
              : new T.BoxGeometry(w, h, d),
      );
    const m = new T.Mesh(cache.get(key), color(tint));
    m.position.set(...pos);
    if (f === 2) m.position.y -= 9.9;
    m.castShadow = m.receiveShadow = true;
    groups[f].add(m);
    return register(m, f, layer, stage, kind, solid, action);
  }
  function furniture(f, kind, pos, size, tint, shape = 'round', solid = false, action = null) {
    return add(f, 'Furniture', 14, kind, pos, size, tint, shape, solid, action);
  }
  const slate = 0x253439,
    oak = 0xaf7752,
    brass = 0xd6a55d,
    linen = 0xf3e7d1;
  const old = [];
  for (const g of [...groups, columnsGroup])
    g.traverse((m) => {
      if (m.isMesh) old.push(m);
    });
  for (const m of old) {
    const p = m.parent,
      a = m.material,
      { x, y, z } = m.position;
    const frame = p === columnsGroup || p === c.f2FrameGroup;
    const f =
      p === roofGroup
        ? 2
        : [floor2Group, c.f2FurnitureGroup, c.f2DoorsGroup, c.f2FrameGroup].includes(p)
          ? 1
          : 0;
    const { width: w, height: h, depth: d } = m.geometry.parameters;
    const furn = p === c.furnitureGroup || p === c.f2FurnitureGroup;
    let layer = 'Masonry',
      stage = f ? 9 : 7,
      kind = 'Wall',
      solid = true,
      action;
    if (frame) {
      layer = 'Structure';
      kind = y < 0 ? 'Footing' : h > 6 ? 'Column' : 'Beam';
      stage = f ? 8 : y < 0 ? 3 : y < 1 || h > 6 ? 4 : 6;
    } else if (furn) {
      layer = 'Furniture';
      stage = z > 48 ? 15 : 14;
      kind = 'Fitting';
      if (a === matWhite && w < 2) {
        m.removeFromParent();
        continue;
      } else if (a === matWhite && h === 1.5) {
        kind = 'Bed';
        m.geometry = new RoundedBoxGeometry(w, h, d, 2, 0.18);
        for (const offset of [-1.3, 1.3])
          furniture(f, 'Pillow', [x + (x < 19 ? -1.8 : 1.8), y + 1, z + offset], [1.5, 0.52, 2.25], linen);
        furniture(
          f,
          'Nightstand',
          [x + (x < 19 ? -2 : 2), y, z + 3.67],
          [1.5, 1.5, 1.55],
          oak,
          'round',
          true,
        );
      } else if (a === matSofa) {
        kind = 'Sofa';
        m.geometry = new RoundedBoxGeometry(w, h, d, 2, 0.18);
        const side = d > w;
        furniture(
          f,
          'Backrest',
          [x + (side ? w / 2 - 0.28 : 0), y + 0.9, z - (side ? 0 : d / 2 - 0.28)],
          side ? [0.54, 2.2, d - 0.08] : [w - 0.08, 2.2, 0.54],
          0xa8947b,
        );
        for (const offset of [-1, 1])
          furniture(
            f,
            'Cushion',
            [
              x + (side ? w / 2 - 0.76 : offset * w * 0.26),
              y + 1.29,
              z + (side ? offset * d * 0.26 : -d / 2 + 0.76),
            ],
            side ? [0.38, 0.88, 0.98] : [0.98, 0.88, 0.38],
            offset > 0 ? 0x55746a : 0xc07852,
          );
      } else if (h > 6 || (a === matCounter && h > 2.6)) {
        kind = h > 6 ? 'Wardrobe' : 'Cabinet';
        const side = d > w,
          dir = side ? (x < 19 ? 1 : -1) : (z > 34 && z < 38) || z < 22 ? 1 : -1;
        const bowl = services.devices.find(
          (device) =>
            device.kind === 'Sink' &&
            Math.abs(device.pos[0] - x) < w / 2 &&
            Math.abs(device.pos[2] - z) < d / 2,
        );
        if (bowl) recess(m, bowl);
        const n = Math.ceil(Math.max(w, d) / 2.2),
          span = Math.max(w, d) / n;
        for (let i = 0; i < n; i++) {
          const offset = span * (i - (n - 1) / 2);
          const door = furniture(
            f,
            'Cabinet front',
            [x + (side ? dir * (w / 2 + 0.045) : offset), y, z + (side ? offset : dir * (d / 2 + 0.045))],
            side ? [0.08, h - 0.18, span - 0.2] : [span - 0.2, h - 0.18, 0.08],
            oak,
            'box',
            false,
            'Cabinet ' + items.size,
          );
          motors.push({ e: door, axis: side ? 'z' : 'x', delta: span * 0.75 });
          const handle = furniture(
            f,
            'Pull',
            [
              door.m.position.x + (side ? dir * 0.08 : 0),
              y + 0.3,
              door.m.position.z + (side ? 0 : dir * 0.08),
            ],
            [0.085, 0.56, 0.085],
            brass,
            'disc',
          );
          handle.info.action = door.info.action;
          motors.push({ e: handle, axis: side ? 'z' : 'x', delta: span * 0.75 });
        }
      } else if (a === c.matPlant) {
        kind = 'Shrub';
        m.geometry = new T.DodecahedronGeometry(0.88, 1);
      }
    } else if (p === roofGroup) {
      kind =
        Math.abs(h - 0.9) < 0.0001 && a !== c.matIntWall
          ? 'Roof slab'
          : Math.abs(h - plot.parapet) < 0.0001
            ? 'Parapet'
            : w === 7
              ? 'Tank'
              : 'Roof detail';
      layer = kind === 'Roof slab' ? 'Slabs' : 'Masonry';
      stage = kind === 'Tank' ? 13 : 9;
      if (kind === 'Tank') action = 'Tank';
    } else if (a === matGlass || a === c.matFrame || p === c.winFramesGroup) {
      stage = 12;
      layer = 'Joinery';
      kind = a === matGlass ? 'Window' : 'Frame';
      if (a === matGlass) action = 'Window ' + items.size;
    } else if (h < 0.12) {
      layer = 'Finishes';
      stage = 12;
      kind = 'Floor';
      solid = false;
    } else if (a === c.matSlab || y < 0.5) {
      kind = z > 50 && h < 0.85 ? 'Planter curb' : 'Base';
      layer = 'Slabs';
      stage = f ? 8 : 5;
    } else if (z > 48) {
      stage = 15;
      kind = 'Boundary';
      if (w === 15) {
        kind = action = 'Gate';
        layer = 'Joinery';
      }
    }
    if (m.userData.kind) {
      kind = m.userData.kind;
      if (kind === 'Flashing allowance') {
        layer = 'Finishes';
        stage = 11;
        solid = false;
      }
    }
    const e = register(m, f, layer, stage, kind, solid, action);
    if (action === 'Gate') motors.push({ e, axis: 'x', delta: 15.4, inverse: true });
    if (kind === 'Window') {
      motors.push({ e, axis: w > d ? 'x' : 'z', scale: true, delta: 0.48 });
      if (h > 3 && w > d) {
        const sign = z < 20 ? 1 : -1;
        furniture(f, 'Curtain rod', [x, y + h / 2 + 0.65, z + sign * 0.65], [w + 1, 0.09, 0.09], brass);
        for (const side of [-1, 1]) {
          const curtain = furniture(
            f,
            'Curtain',
            [x + side * w * 0.49, y - 0.7, z + sign * 0.65],
            [0.55, h + 2.6, 0.13],
            linen,
            'round',
            false,
            'Curtain ' + items.size,
          );
          motors.push({
            e: curtain,
            axis: 'x',
            delta: -side * w * 0.24,
            expand: (w / 0.55) * 0.5,
            inverse: true,
          });
        }
      }
    }
  }

  for (const o of openings) {
    const { x, z, y, head, f, axis, width: w, kind, id } = o,
      along = axis === 'X';
    const dims = (a, b, d) => (along ? [a, b, d] : [d, b, a]);
    add(f, 'Structure', f ? 9 : 7, 'Lintel', [x, head + 0.27, z], dims(w + 0.8, 0.48, 0.42), 0xa1aab4);
    if (kind === 'Window') {
      add(
        f,
        'Finishes',
        12,
        'Sill',
        [x < 1 ? 0.45 : x > 37 ? 37.55 : x, y - 0.08, z < 1 ? 0.45 : z],
        dims(w - 0.025, 0.14, z > 47 ? 1 : 0.86),
        linen,
      );
      if (z > 47) add(f, 'Masonry', 12, 'Sunshade', [x, head + 0.4, z + 0.85], [w + 1, 0.2, 1.7], linen);
      continue;
    }
    if (kind !== 'Door') continue;
    for (const side of w === 5
      ? [-1, 1]
      : [(x < 19 && z < 9) || (x > 30 && z < 15) || (x < 15 && z > 35) || (x > 24 && z > 35) ? -1 : 1]) {
      const len = w === 5 ? w / 2 : w;
      const hinge = [x + (along ? (side * w) / 2 : 0), y + 3.52, z + (along ? 0 : (side * w) / 2)];
      const sign = along ? (z < 20 || z > 45 || z === 40.83 ? -1 : 1) : x < 15 ? -1 : 1;
      const leaf = add(
        f,
        'Joinery',
        12,
        'Door',
        hinge,
        [len - 0.04, 6.88, 0.14],
        matWoodMed,
        'box',
        true,
        id,
      );
      leaf.m.geometry = leaf.m.geometry.clone().translate(len / 2, 0, 0);
      const closed = along ? (side > 0 ? Math.PI : 0) : (side * Math.PI) / 2;
      const swing = along ? (sign * side * Math.PI) / 2 : (-sign * side * Math.PI) / 2;
      leaf.m.rotation.y = closed;
      const handle = new T.Mesh(new T.BoxGeometry(0.14, 0.45, 0.32), color(brass));
      handle.position.set(len - 0.32, -0.25, 0);
      leaf.m.add(handle);
      motors.push({ e: leaf, closed, swing });
    }
  }
  for (const [x, z] of c.colCoords) {
    const [bx, bz] = foundationCenter(x, z, 2.15);
    add(0, 'Structure', 2, 'Excavation bed', [bx, -3.13, bz], [4.3, 0.26, 4.3], 0x805e42);
    for (const sign of [-1, 1])
      for (const dir of [-1, 1]) {
        add(
          0,
          'Rebar',
          3,
          'Starter',
          [x + sign * 0.25, -0.72, z + dir * 0.32],
          [0.05, 4, 0.05],
          0xd86b44,
          'disc',
        );
        add(
          0,
          'Rebar',
          6,
          'Vertical bar',
          [x + sign * 0.25, 5.64, z + dir * 0.32],
          [0.05, 8.72, 0.05],
          0xd86b44,
          'disc',
        );
        add(
          1,
          'Rebar',
          8,
          'Vertical bar',
          [x + sign * 0.25, 14.95, z + dir * 0.32],
          [0.05, 9.9, 0.05],
          0xd86b44,
          'disc',
        );
      }
  }
  // Separate weathering and ceiling layers follow the slab openings.
  for (const e of entries.filter(
    (e) => e.info.kind === 'Roof slab' || (e.info.kind === 'Base' && e.info.f === 1),
  )) {
    const {
      pos: [x, , z],
      size: [w, , d],
      f,
    } = e.info;
    add(f, 'Finishes', 11, 'Screed', [x, floors[f] + 0.006, z], [w - 0.02, 0.008, d - 0.02], 0xc6b9a4);
    if (f === 2)
      add(f, 'Finishes', 12, 'Terrace tiles', [x, 20.842, z], [w - 0.012, 0.038, d - 0.012], 0xd0baa3);
    const ceiling = add(
      f,
      'Finishes',
      12,
      'Ceiling',
      [x, floors[f] - 0.93, z],
      [w - 0.012, 0.05, d - 0.012],
      0xf4eee4,
    );
    ceiling.m.castShadow = false;
  }
  add(
    0,
    'Finishes',
    11,
    'Damp barrier',
    [19, 1.004, plot.house / 2],
    [37.98, 0.006, plot.house - 0.02],
    0xc5bfb4,
  );
  for (const [x, z, w, d] of [
    [19, 0.25, 38, 0.5],
    [19, plot.house - 0.25, 38, 0.5],
    [0.25, plot.house / 2, 0.5, plot.house - 1],
    [37.75, plot.house / 2, 0.5, plot.house - 1],
  ]) {
    add(2, 'Finishes', 15, 'Coping', [x, floors[2] + plot.parapet + 0.06, z], [w, 0.12, d], linen);
  }
  for (const f of [0, 1]) {
    const y = floors[f];
    for (const [x, z] of [
      [19, 4],
      [7.52, 13],
      [36.95, 18.35],
    ]) {
      add(f, 'Drain', 10, 'Sleeve', [x, y - 0.35, z], [0.46, 0.7, 0.46], slate, 'disc');
      add(f, 'Cold', 10, 'Access panel', [x + 0.28, y + 2, z], [0.06, 1.1, 1.12], 0xa6b6bc);
    }
  }
  for (const [x, z] of [
    [1.8, 16.2],
    [36, 23.6],
  ]) {
    const side = x < 19 ? 1 : -1;
    add(0, 'Finishes', 12, 'Backsplash', [x - side * 0.96, 3.96, z], [0.08, 0.32, 4.15], 0x9bb8ad);
    for (const dz of x < 19 ? [-2.9] : [-3.07, 3.08])
      furniture(0, 'Wall cabinet', [x < 19 ? 1.36 : 36.64, 7.24, z + dz], [1.22, 2.5, 1.42], oak, 'box');
  }
  for (const z of [22, 24.2, 26.4])
    for (const x of [18.68, 24.32]) furniture(0, 'Chair back', [x, 3.3, z], [0.14, 2.05, 1.16], oak);
  for (const x of [15.3, 16.7, 18.1])
    furniture(
      0,
      'Framed panel',
      [x, 6.25, 36.14],
      [1.17, 2.25, 0.1],
      x === 16.7 ? 0x4c7568 : 0xad6744,
      'box',
    );
  for (const r of rooms) {
    const {
        f,
        name,
        bounds: [l, b, t, e],
      } = r,
      y = floors[f];
    if (r.finish === 'Porcelain')
      add(
        f,
        'Finishes',
        11,
        'Membrane',
        [(l + t) / 2, y + 0.014, (b + e) / 2],
        [t - l, 0.006, e - b],
        0x427782,
      );
    if (/Bedroom|Guest/.test(name)) {
      if (l > 10 || b < 30)
        furniture(
          f,
          'Writing desk',
          [l < 10 ? 9 : 29, y + 1.25, b + 1],
          [2.6, 2.5, 1.55],
          oak,
          'round',
          true,
        );
      else if (f) furniture(f, 'Writing desk', [12.5, y + 1.25, 44], [2, 2.5, 3.1], oak, 'round', true);
      add(f, 'Finishes', 12, 'Skirting', [(l + t) / 2, y + 0.235, b + 0.03], [t - l, 0.34, 0.06], oak);
    }
  }
  for (const f of [0, 1]) {
    const h = floors[f];
    furniture(f, 'Media panel', [12.7, h + 3.7, 35.36], [4.6, 2.65, 0.15], slate);
  }
  furniture(0, 'Shoe bench', [15.2, 2, 41], [1.6, 1.8, 3.5], oak, 'round', true);
  for (const y of [5, 6.5, 8]) furniture(0, 'Mandir shelf', [2.9, y, 35], [3.8, 0.14, 0.65], brass);
  for (const x of [16, 22]) {
    furniture(1, 'Balcony stool', [x, 11.9, 44], [1.5, 2, 1.5], oak, 'disc', true);
    furniture(1, 'Plant', [x, 12.4, 46], [1.2, 2.7, 1.2], 0x527851, 'ball');
  }
  for (const x of [12, 26])
    for (let i = 0; i < 8; i++)
      add(0, 'Finishes', 15, 'Facade batten', [x + i * 0.21 - 1, 5.5, 47.93], [0.12, 8.9, 0.17], oak);
  const plant = (f, k, p, s, col = slate, stage = 13) =>
    add(f, 'Fixtures', stage, k, p, s, col, 'round', true, k);
  plant(0, 'Cistern', [8, -1, 52], [5, 2, 3], 0x487184, 5);
  plant(0, 'Water meter', [3, 1.45, 58], [0.6, 1, 0.6]);
  plant(0, 'Collection', [5, -1, 54], [2.8, 2, 0.9], 0x529d92, 5);
  plant(0, 'Inspection chamber', [35, -1.2, 55], [2, 2.2, 2], 0x796c62, 5);
  add(0, 'Fixtures', 13, 'Meter pedestal', [22, 2.05, 59], [0.62, 2.3, 0.42], slate);
  add(0, 'Fixtures', 13, 'Meter plinth', [3, 0.9, 58], [0.78, 0.1, 0.75], slate);
  plant(0, 'Main meter', [22, 4, 59], [1, 1.6, 0.5]);
  plant(0, 'Inverter', [23, 2, 40], [1, 1.8, 1]);
  plant(2, 'Solar provision', [31, 21.2, 39], [6, 0.22, 4], 0x304870, 15);
  for (const [f, y] of [
    [0, 6],
    [1, 15.9],
  ]) {
    add(f, 'Fixtures', 13, 'Board backplate', [23.64, y, 39], [0.22, 1.85, 1.23], slate);
    const panel = plant(f, 'Distribution ' + f, [23.35, y, 39], [0.36, 2, 1.4]);
    for (const [i, kind] of ['Main isolator', 'Surge protection', 'Circuit protection'].entries()) {
      add(
        f,
        'Fixtures',
        13,
        kind,
        [23.15, y + 0.54 - i * 0.54, 39],
        [0.08, 0.25, 0.97],
        i === 1 ? 0xffc456 : linen,
        'box',
        false,
        panel.info.action,
      );
    }
  }
  plant(0, 'Battery', [23, 2, 41.4], [1, 1.8, 1.45]);
  add(0, 'Power', 5, 'Earth electrode', [23.35, -1, 50.5], [0.14, 4, 0.14], brass, 'disc');
  for (const r of services.routes) {
    const { points, system, id, f, stage } = r;
    const radius = r.radius;
    const pieces = [];
    for (let i = 1; i < points.length; i++) {
      const a = new V(...points[i - 1]),
        b = new V(...points[i]),
        d = b.clone().sub(a);
      const mid = a.clone().lerp(b, 0.5);
      const geo = new T.CylinderGeometry(radius, radius, d.length(), 8);
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()));
      geo.translate(mid.x, mid.y - (f === 2 ? 9.9 : 0), mid.z);
      pieces.push(geo);
    }
    const m = new T.Mesh(mergeGeometries(pieces), new T.MeshBasicMaterial({ color: palette[system] }));
    groups[f].add(m);
    const entry = register(m, f, system, stage, id, false, id);
    entry.route = r;
    entry.info.pos = points[0];
    entry.info.room =
      rooms.find((r) => id.startsWith(r.id + '-') || id.startsWith(r.id + ' '))?.id ||
      locate(f, points[0][0], points[0][2]).id;
    routes.push(entry);
    if (id.endsWith('Switch feed'))
      add(f, 'Power', 10, 'Junction box', points.at(-2), [0.28, 0.28, 0.28], slate);
    if (id.endsWith(' waste')) add(f, 'Drain', 10, 'Trap', points[1], [0.33, 0.28, 0.35], 0xb4b4c2, 'round');
    if (id.includes('refrigerant')) {
      const [x, y, z] = points.at(-1);
      plant(2, id + ' unit', [x, y, z], [2, 1.2, 1.1], linen);
      for (const dx of [-0.74, 0.74])
        add(2, 'Fixtures', 13, 'Condenser rail', [x + dx, 20.931, z], [0.18, 0.14, 1.24], matSteel);
    }
    if (id.endsWith('branch'))
      add(f, 'Cold', 10, 'Valve', points.at(-1), [0.38, 0.32, 0.38], brass, 'disc', false, id);
    if (id.startsWith('Stack'))
      add(0, 'Drain', 10, 'Cleanout', points.at(-2), [0.44, 0.35, 0.44], slate, 'disc');
  }
  for (const d of services.devices) {
    const { f, kind: k, pos: p, id, style } = d,
      [x, y, z] = p;
    let size = [0.32, 0.36, 0.26],
      col = linen,
      shape = 'round';
    if (style) {
      col = material(linen, { emissive: 0xffce86 });
      size = [0.72, 0.16, 0.72];
      shape = 'disc';
    }
    if (k === 'Fan') add(f, 'Fixtures', 13, 'Downrod', [x, y + 0.62, z], [0.085, 1.23, 0.085], slate, 'disc');
    if (k === 'Fan') {
      size = [0.64, 0.45, 0.64];
      shape = 'disc';
      col = oak;
    }
    if (k === 'AC')
      size = z === 11.35 || d.room === 'R23' || d.room === 'R24' ? [2.5, 1, 0.6] : [0.6, 1, 2.5];
    if (k === 'AC') {
      const rear = z === 11.35,
        across = size[0] > 1,
        gap = rear ? 0.1 : across ? 0.31 : 0.29;
      add(
        f,
        'Fixtures',
        13,
        'AC backplate',
        [x + (across ? 0 : (x < 19 ? 1 : -1) * (0.3 + gap / 2)), y, z + (across ? 0.3 + gap / 2 : 0)],
        across ? [2.22, 0.73, gap] : [gap, 0.73, 2.22],
        slate,
      );
    }
    if (k === 'Exhaust' && z === 1.15)
      add(f, 'Fixtures', 13, 'Extractor sleeve', [x, y, 0.885], [0.24, 0.3, 0.27], slate);
    if (k === 'Heater' && z === 4)
      add(
        f,
        'Fixtures',
        13,
        'Heater bracket',
        [x + (x < 19 ? 0.4025 : -0.4025), y, z],
        [0.055, 1, 0.52],
        slate,
      );
    if (k === 'Switch' || k === 'Outlet') {
      const horizontal = ['R16', 'R19', 'R20', 'R23', 'R24', 'R25'].includes(d.room);
      size = horizontal ? [0.42, 0.44, 0.12] : [0.12, 0.44, 0.42];
      if (k === 'Outlet') col = slate;
    }
    if (k === 'Heater' || k === 'Pump') size = [0.75, 1.45, 0.75];
    if (k === 'Washer') size = [2.1, 2.65, 2.1];
    if (k === 'Floor drain') {
      size = [0.4, 0.04, 0.4];
      col = slate;
    }
    if (k === 'Garden tap') {
      add(
        f,
        'Fixtures',
        13,
        'Mixer',
        [x - 0.49, y + 0.48, z],
        [0.09, 0.74, 0.09],
        matSteel,
        'disc',
        false,
        id,
      );
      add(
        f,
        'Fixtures',
        13,
        'Spout',
        [x - 0.3, y + 0.81, z],
        [0.43, 0.085, 0.085],
        matSteel,
        'box',
        false,
        id,
      );
    }
    if (k === 'Exhaust' && ['R13', 'R14'].includes(d.room)) size = [0.32, 0.29, 0.26];
    if (k === 'Hob') {
      size = [1.85, 0.08, 1.1];
      col = slate;
      const control = d.room + '-Exhaust';
      add(f, 'Finishes', 12, 'Backsplash', [x, 5.25, x < 19 ? 12.296 : 28.204], [2.74, 2.9, 0.08], 0x9bb8ad);
      add(f, 'Fixtures', 14, 'Hood', [x, y + 3, z], [2.2, 0.36, 1.5], matSteel, 'round', false, control);
      add(
        f,
        'Fixtures',
        14,
        'Hood riser',
        [x, (y + 3.18 + 8.8) / 2, z],
        [0.82, 8.8 - y - 3.18, 0.78],
        matSteel,
        'box',
        false,
        control,
      );
      for (const offset of [-0.66, 0, 0.66])
        add(
          f,
          'Fixtures',
          14,
          'Grease filter',
          [x + offset, y + 2.8, z],
          [0.585, 0.038, 1.18],
          slate,
          'round',
          false,
          control,
        );
      const end = x < 19 ? 0.75 : 37.25;
      add(f, 'Fixtures', 14, 'Duct cover', [(x + end) / 2, 8.8, z], [Math.abs(end - x), 0.51, 0.59], linen);
    }
    if (k === 'Fridge') {
      size = x < 19 ? [1.63, 5.74, 1.9] : [1.98, 5.74, 2];
      col = 0xa8b2b6;
    }
    if (k === 'TV') {
      size = [4.3, 2.4, 0.08];
      col = 0x101922;
    }
    if (['TV', 'Hob', 'Outlet', 'Fridge', 'Exhaust', 'Pump', 'AC', 'Washer', 'Heater', 'Wi-Fi'].includes(k))
      col = material(col.isMaterial ? col.color : col);
    const ent =
      k === 'Sink'
        ? sink(d, add)
        : ['WC', 'Shower', 'Basin'].includes(k)
          ? bathroom(d, add, c)
          : add(
              f,
              'Fixtures',
              13,
              k,
              p,
              size,
              col,
              shape,
              ['Washer', 'Pump', 'Heater', 'Fridge'].includes(k),
              id,
            );
    ent.device = d;
    ent.info.room = d.room;
    if (style) {
      ent.m.geometry = lamps[style];
      ent.box = bounds(ent.m);
      if (f === 2) ent.box.translate(new V(0, 9.9, 0));
      ent.info.size = ent.box.getSize(new V()).toArray();
      lights.push(ent);
    }
    if (k === 'Fan')
      for (let i = 0; i < 3; i++) {
        const blade = new T.Mesh(new T.BoxGeometry(1.65, 0.055, 0.28).translate(1.02, 0, 0), color(oak));
        blade.rotation.y = (i * 2 * Math.PI) / 3;
        ent.m.add(blade);
      }
  }
  return { entries, items, motors, routes, lights };
}
