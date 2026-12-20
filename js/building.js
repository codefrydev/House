export const styles = {
  Downlight: [12, 1, 0.22],
  Spot: [7, 0.56, 0.36],
  Pendant: [18, 1.18, 1.95],
  Sconce: [9, 0.65, 0.65],
};
// World coordinates are [width, elevation, depth] in feet, origin at back left.
export const plot = { width: 38, depth: 59.8333, house: 47.8333, outer: 0.75, parapet: 2.5 };
// Illustrative eccentric pads. Keep the existing grid, full pad area and
// column footprint. Clip only the bedding margin at a plot edge.
export function foundationCenter(x, z, half = 2) {
  return [Math.max(half, Math.min(plot.width - half, x)), Math.max(half, Math.min(plot.depth - half, z))];
}
export function pipeRadius(system) {
  return system === 'Drain' ? 0.103 : system === 'Air' ? 0.14 : 0.054;
}
export const floors = [1, 10.9, 20.8];
export const stages = [
  'Site survey',
  'Excavation & beds',
  'Footings & starter bars',
  'Plinth & columns',
  'Buried services & base',
  'Ground frame',
  'Masonry & lintels',
  'Upper frame & slab',
  'Upper masonry & roof',
  'Service rough-in',
  'Waterproofing & screeds',
  'Floors & joinery',
  'Fixtures & paint',
  'Furniture & appliances',
  'Exterior & planting',
  'Handover',
];
export const scenarios = [
  'Normal morning',
  'Night walkthrough',
  'Power failure',
  'Light failure',
  'Water shortage',
  'Pump failure',
  'Pipe leakage',
  'Heavy rainfall',
  'Maintenance',
  'Construction inspection',
  'Furniture clearance',
  'Guest walkthrough',
];
export const palette = {
  Cold: '#22b8ff',
  Hot: '#ff6655',
  Drain: '#ac83ff',
  Rain: '#27e5cd',
  Power: '#ffb432',
  Data: '#ec69bd',
  Air: '#91d946',
};
export const rooms = [];
function room(f, name, bounds, spawn, wall, finish = 'Limestone') {
  rooms.push({ id: 'R' + (rooms.length + 1), name, f, bounds, spawn, wall, finish });
}
for (const f of [0, 1]) {
  for (const [i, x, z] of [
    [0, 0, 0],
    [1, 23.5, 0],
    [2, 0, 35.33],
    [3, 23.5, 35.33],
  ]) {
    room(
      f,
      f && i === 3 ? 'Guest study' : 'Bedroom ' + (f ? i + 5 : [3, 4, 1, 2][i]),
      [x + 0.75, z + 0.75, x + 13.75, z + 11.75],
      [x + (x ? 5 : 9), z + 7],
      [x + (x ? 0.82 : 13.68), z + 7],
      'Oak',
    );
  }
  room(f, 'West bath', [14.25, 0.75, 18.75, 7.83], [15.9, 4.7], [14.32, 4.6], 'Porcelain');
  room(f, 'East bath', [19.25, 0.75, 23.75, 7.83], [22.1, 4.7], [23.68, 4.6], 'Porcelain');
}
room(0, 'Kitchen 2', [0.75, 12.25, 7.25, 21.25], [4.8, 17], [7.18, 17]);
room(0, 'Kitchen 1', [27.25, 19.25, 37.25, 28.25], [31, 24], [27.32, 22]);
room(0, 'Common bath', [31.25, 12.25, 37.25, 18.75], [33, 15.7], [31.32, 16], 'Porcelain');
room(0, 'Puja', [0.75, 30.58, 5.25, 35.58], [3, 31.8], [2, 30.65]);
room(0, 'Study nook', [27.42, 28.75, 37.25, 36.08], [32, 33], [37.18, 33], 'Oak');
room(0, 'Foyer', [14.25, 36.08, 23.75, 47.08], [20.9, 42], [23.68, 40]);
room(0, 'Parking', [0, 47.8333, 38, 59.8333], [19, 53], [22, 47.9], 'Pavers');
room(1, 'Balcony', [14.25, 41.08, 23.75, 47.08], [19, 44], [21, 41.15], 'Porcelain');
room(0, 'Dining', [18, 20, 25, 28], [21, 20.15], [26.68, 21]);
room(0, 'Fireplace', [0.75, 23, 5, 29], [4.5, 26], [0.82, 29]);
room(0, 'Living', [0.75, 8.33, 37.25, 35.58], [17, 31], [17, 35.51]);
room(1, 'Upper lounge', [0.75, 8.33, 37.25, 40.58], [19, 31], [21, 40.51]);
room(2, 'Terrace', [0, 0, 38, 47.8333], [19, 33], [19, 47.25], 'Weather tile');
export const inside = ([l, b, r, t], x, z) => x >= l && x <= r && z >= b && z <= t;
export function locate(f, x, z) {
  const list = rooms.filter((r) => r.f === f);
  return (
    list.find((r) => inside(r.bounds, x, z)) ||
    list.reduce((a, b) => (distance(a.spawn, [x, z]) < distance(b.spawn, [x, z]) ? a : b))
  );
}
export function distance(a, b) {
  return Math.hypot(...a.map((v, i) => v - b[i]));
}
export const length = (points) => points.slice(1).reduce((n, p, i) => n + distance(points[i], p), 0);
export function network() {
  const devices = [],
    routes = [];
  function route(id, system, points, f, stage = 10) {
    const path = [];
    for (const p of points) {
      if (['Power', 'Data', 'Cold', 'Hot'].includes(system)) {
        // Collapse doubled-back elbows without removing equipment waypoints.
        const a = path.at(-2),
          b = path.at(-1);
        if (
          a &&
          id !== 'Incoming' &&
          id !== 'Backup' &&
          a.filter((v, i) => v !== b[i] || v !== p[i]).length === 1
        )
          path.pop();
      }
      if (!path.length || distance(p, path.at(-1)) > 0.001) path.push(p);
    }
    routes.push({ id, system, radius: pipeRadius(system), points: path, f, stage, feet: length(path) });
    return id;
  }
  const boards = [
    [23.35, 6, 39],
    [23.35, 15.9, 39],
    [23.35, 15.9, 39],
  ];
  const tank = [19, 21.6, 5],
    pump = [9, 1.7, 50];
  route(
    'Incoming',
    'Cold',
    [
      [3, -1, plot.depth],
      [3, -1, 58],
      [3, 1.45, 58],
      [3, 1.45, 57.6],
      [3, -1, 57.6],
      [3, -1, 52],
      [8, -1, 52],
      [9, -1, 52],
      [9, -1, 50],
      pump,
    ],
    0,
    5,
  );
  route(
    'Fill',
    'Cold',
    [
      pump,
      [9, 1.7, 49.72],
      [9, -0.36, 49.72],
      [9, -0.36, 47.96],
      [9, 8.99, 47.96],
      [9, 8.99, 46.5],
      [9, 8.4, 46.5],
      [9, 8.4, 4],
      [15, 8.4, 4],
      [15, 23.94, 4],
      [15.5, 23.94, 4],
    ],
    0,
  );
  route(
    'Overflow',
    'Rain',
    [
      [21, 24, 2],
      [21, 23.97, 1],
      [21, -0.5, 1],
      [21, -0.8, 54],
      [5, -1, 54.22],
    ],
    2,
  );
  route(
    'Roof runoff',
    'Rain',
    [
      [36, 20.86, 46],
      [37, 20.81, 46],
      [37, -0.5, 46],
      [37, -0.73, 54],
      [5, -1, 54],
    ],
    2,
  );
  route(
    'Balcony runoff',
    'Rain',
    [
      [22, 10.96, 46],
      [22, 8.38, 46],
      [37, 8.12, 46],
    ],
    1,
  );
  // Split shared runs at their junctions. Draw and count each segment once.
  const tap = (x) => [x, -1.65 + Math.abs(33 - x) * 0.011, 44];
  const taps = new Set([33]);
  const drops = new Map();
  route(
    'Sewer',
    'Drain',
    [tap(33), [33, -1.9, 48], [33, -2, 51], [35, -2.1, 55], [35, -2.25, plot.depth]],
    0,
    5,
  );
  route(
    'Mains',
    'Power',
    [
      [22, -0.6, plot.depth],
      [22, -0.6, 59],
      [22, 4, 59],
      [22, 4, 58.65],
      [22, -1.14, 58.65],
      [22, -1.14, 48],
      [22, 4, 48],
      [23.35, 4, 48],
      [23.35, 4, 39],
      boards[0],
    ],
    0,
    5,
  );
  route('Riser', 'Power', boards.slice(0, 2), 1);
  route('Earth', 'Power', [boards[0], [23.35, 1.4, 39], [23.35, 1.4, 50.5], [23.35, -3, 50.5]], 0);
  route('Solar', 'Power', [boards[1], [23.35, 21.2, 39], [31, 21.2, 39]], 2);
  route('Backup', 'Power', [[23, 2, 41.4], [23, 2, 40], [23.35, 2, 40], [23.35, 2, 39], boards[0]], 0);
  const router = [17, 7, 35.4];
  // Keep horizontal distribution away from door heads and corner posts.
  function conduit(start, end, level, channel) {
    const [sx, , sz] = start,
      [x, , z] = end;
    if (z >= 49) return [start, [sx, -0.46, sz], [sx, -0.46, 50.4], [x, -0.46, 50.4], [x, -0.46, z], end];
    if (z > 46) channel = level > 20 ? 47.52 : 48.16;
    let way = [
      [sx, level, sz],
      [sx, level, channel],
      [x, level, channel],
      [x, level, z],
    ];
    if (level > 17 && level < 19 && z < 8 && x > 14 && x < 24) {
      const chase = x < 19 ? 18.1 : 19.9;
      way =
        sz < 8
          ? [
              [sx, level, sz],
              [x, level, sz],
              [x, level, z],
            ]
          : [
              [sx, level, sz],
              [sx, level, 10],
              [chase, level, 10],
              [chase, level, z],
              [x, level, z],
            ];
    }
    if (z === 48.4)
      way = [
        [sx, level, sz],
        [sx, level, 39.55],
        [x, level, 39.55],
        [x, level, z],
      ];
    return [start, ...way, end];
  }
  function device(r, kind, pos, load = 'Sockets', options = {}) {
    let f = r.f,
      h = floors[f],
      id = r.id + '-' + kind,
      board = Math.min(f, 1),
      circuit = (board ? 'U' : 'G') + ' · ' + load;
    const d = {
      id,
      room: r.id,
      f,
      kind,
      pos,
      circuit,
      paths: ['Mains', ...(load === 'Backup' ? ['Backup'] : []), ...(board ? ['Riser'] : [])],
      ...options,
    };
    const [x, y, z] = pos,
      level = h + (f === 2 ? 0.3 : f ? 7.32 : 7.68);
    const sw = [r.wall[0], h + (f === 2 ? 1.1 : 4), r.wall[1]];
    let via = !!options.style;
    if (via) d.switch = r.id + '-Switch';

    const channel =
      z < 11.7
        ? 10
        : z > 46
          ? 49
          : z > 32 && z < 36
            ? 34
            : z > 28 && z < 32
              ? 29.5
              : z > 19 && z < 28
                ? 20.55
                : z;
    // Terminate powered equipment at the connector instead of sharing its
    // hydraulic centerline. All offsets are within the modeled enclosure.
    d.powerPort =
      kind === 'Heater'
        ? [x - 0.22, y + 0.41, z + 0.2]
        : kind === 'Washer'
          ? [x + 0.7, y, z + 0.4]
          : kind === 'Pump'
            ? [x + 0.25, y, z]
            : pos;
    if (via) {
      d.paths.push(d.switch + ' feed', route(id + ' feed', 'Power', conduit(sw, pos, level, channel), f));
    } else
      d.paths.push(
        route(
          id + ' feed',
          'Power',
          conduit(boards[f], d.powerPort, level, kind === 'Heater' ? d.powerPort[2] : channel),
          f,
        ),
      );
    if (load === 'Data' && distance(router, pos) > 0.01)
      d.paths.push(
        route(
          id + ' signal',
          'Data',
          [router, [17, 7, 34], ...conduit([17, 7, 34], pos, level + 0.12, channel).slice(1)],
          f,
        ),
      );
    devices.push(d);
    return d;
  }
  // One roof header and one riser per chase. Separate takeoffs prevent
  // stacked valve bodies and duplicate full-height fixture branches.
  route('Tank header', 'Cold', [tank, [19, 21.6, 7]], 2);
  function water(r, kind, pos, hot = false) {
    const { f, id: branch } = r,
      [x, y, z] = pos,
      h = floors[f],
      id = branch + '-' + kind;
    const stack = x < 10 ? 7.52 : x > 28 ? 36.95 : 19;
    const sz = x < 10 ? 13 : x > 28 ? 18.35 : 4;
    // Reference position stays at the rendered fixture. Connect actual ports,
    // keeping wall drops out of the open bowl and shower spray.
    const shower = kind === 'Shower',
      common = x > 30;
    const side = x < 19 ? 1 : -1;
    const supply = shower
      ? common
        ? [x, h + 3.6, z - 1.34]
        : [x - side * 1.34, h + 3.6, z]
      : kind === 'Sink'
        ? [x - side * 0.704, y, z]
        : kind === 'Basin'
          ? common
            ? [x, y, z + 0.755]
            : [x + side * 0.755, y, z]
          : kind === 'WC'
            ? [x + (common ? 1.08 : side * 0.815), h + 1.93, z]
            : pos;
    const waste = shower
      ? [x, h + 0.2, z + 0.7]
      : kind === 'Sink'
        ? [x, y - 0.62, z]
        : kind === 'Basin'
          ? [x, y - 0.139, z]
          : pos;
    function delivery(origin, hotLine) {
      const [u, v, w] = supply;
      if (shower) {
        const level = h + (hotLine ? 3.38 : 3.16);
        const chase = common ? 12.39 : 0.59;
        const sx = hotLine ? stack - 0.16 : stack;
        const around = common
          ? [[u, level, chase]]
          : [
              [u + side * 0.18, level, chase],
              [u + side * 0.18, level, 1.18],
              [u - side * 0.24, level, 1.18],
              [u - side * 0.24, level, w],
            ];
        return [
          origin,
          [origin[0], level, origin[2]],
          [sx, level, origin[2]],
          [sx, level, chase],
          ...around,
          [u, level, w],
          supply,
        ];
      }
      if (r.name === 'Parking')
        return [origin, [origin[0], -0.32, origin[2]], [origin[0], -0.32, w], [u, -0.32, w], supply];
      const level = h + (hotLine ? 1.76 : 2);
      return [origin, [origin[0], level, origin[2]], [origin[0], level, w], [u, level, w], supply];
    }
    const paths = [];
    if (kind !== 'Floor drain') {
      const riser = 'Cold riser ' + stack;
      const vx = stack === 19 ? 18.7 : stack === 7.52 ? 7.16 : 36.64;
      const offsets = {
        'West bath': -0.46,
        'East bath': 0.46,
        'Kitchen 2': 0.43,
        Parking: -0.43,
        'Kitchen 1': 0.47,
        'Common bath': -0.47,
      };
      const valve = [vx, h + 2, sz + offsets[r.name]];
      if (!routes.some((p) => p.id === riser))
        route(
          riser,
          'Cold',
          [
            [19, 21.6, 7],
            [vx, 21.6, 7],
            [vx, 21.6, sz],
            [vx, 3, sz],
          ],
          0,
        );
      paths.push('Incoming', 'Fill', 'Tank header', riser);
      const key = branch + ' branch';
      if (!routes.some((p) => p.id === key)) route(key, 'Cold', [[vx, h + 2, sz], valve], f);
      paths.push(key, route(id + ' supply', 'Cold', delivery(valve, false), f));
      if (hot) {
        const heater =
          r.name === 'Kitchen 1' ? [34.6, h + 6.9, 19.63] : [stack + (x < stack ? -0.68 : 0.68), h + 6.9, sz];
        if (!devices.some((d) => d.id === branch + '-Heater')) {
          const unit = device(r, 'Heater', heater, 'Heaters');
          unit.paths.push(
            'Incoming',
            'Fill',
            'Tank header',
            riser,
            key,
            route(
              branch + ' heater inlet',
              'Cold',
              [valve, [vx, h + 6.9, valve[2]], [vx, h + 6.9, heater[2]], heater],
              f,
            ),
          );
        }
        paths.push(branch + ' heater inlet', route(id + ' hot', 'Hot', delivery(heater, true), f));
      }
    }
    const drain = f ? h - 0.3 : -0.65;
    taps.add(stack);
    const trunk = 'Stack ' + stack;
    if (!routes.some((p) => p.id === trunk)) {
      route(
        trunk,
        'Drain',
        [
          ...(stack === 19
            ? [
                [19, 21.9, 6.5],
                [19, 18.85, 6.5],
                [19, 18.84, sz],
              ]
            : [[stack, 21.9, sz]]),
          [stack, -1.35, sz],
          tap(stack),
        ],
        0,
      );
    }
    const outlet = shower ? branch + '-Floor drain waste' : id + ' waste';
    paths.push(
      shower
        ? outlet
        : route(
            outlet,
            'Drain',
            [waste, [x, drain, z], [stack, drain - 0.08, z], [stack, drain - 0.18, sz]],
            f,
          ),
      trunk,
      'Sewer',
    );
    devices.push({
      id,
      kind,
      room: branch,
      f,
      pos,
      paths,
      branch,
      hot,
      supply: kind === 'Floor drain' ? undefined : supply,
      waste,
    });
  }
  for (const r of rooms) {
    const {
        f,
        name,
        bounds: [l, b, t, e],
        wall: [u, v],
      } = r,
      h = floors[f],
      x = (l + t) / 2,
      z = (b + e) / 2;
    const outdoor = /Parking|Terrace|Balcony/.test(name),
      bath = name.includes('bath'),
      bed = /Bedroom|Guest/.test(name),
      kitchen = name.includes('Kitchen'),
      large = /Living|lounge/.test(name);
    device(r, 'Switch', [u, h + (f === 2 ? 1.1 : 4), v], 'Lights');
    function light(kind, X, Y, Z, style = 'Downlight', backup = false) {
      device(r, kind, [X, Y, Z], backup ? 'Backup' : 'Lights', {
        style,
        watts: styles[style][0],
      });
    }
    if (outdoor) light('Security', u, h + (f === 2 ? 2 : 7), v, 'Sconce', true);
    else
      light(
        'Ceiling',
        bed ? x + 2 : x,
        h - 1 + (name === 'Dining' ? 8 : 9.8),
        large ? 30 : z,
        name === 'Dining' ? 'Pendant' : 'Downlight',
        name === 'Foyer',
      );
    if (large || bed) {
      device(r, 'Fan', [x, h + 7.75, large ? 24 : z], 'Fans');
      const condenser = large ? 26 : x < 19 ? 4 + f * 3 : 34 - f * 3;
      const rear = bed && b < 10;
      const ax = rear ? (x < 19 ? 8.6 : 29.4) : large ? u : u + (u < 19 ? -0.52 : 0.52),
        az = rear ? 11.35 : large ? v - 0.54 : x > 19 ? 39.05 : v;
      const ac = device(r, 'AC', [ax, h + 7.3, az], 'Cooling');
      ac.paths.push(
        route(
          r.id + ' refrigerant',
          'Air',
          [
            [ax, h + 7.3, az],
            [ax, 21.601, az],
            [condenser, 21.601, az],
          ],
          f,
        ),
      );
      const dx = rear || large ? ax + 0.78 : ax,
        dz = rear || large ? az : az + 0.66;
      taps.add(dx);
      const outlet = (ac.condensatePort = [dx, h + 6.92, dz]);
      const lower = drops.get(dx + ',' + dz);
      const drainID = r.id + ' condensate';
      const drop = lower ? [outlet, lower.pos] : [outlet, [dx, -0.68, dz], tap(dx)];
      ac.paths.push(route(drainID, 'Drain', drop, f));
      if (lower) ac.paths.push(lower.route);
      else drops.set(dx + ',' + dz, { pos: outlet, route: drainID });
      ac.paths.push('Sewer');
      light('Reading', x - 2, h + 8.74, large ? 16 : z, 'Spot');
    }
    if (large) {
      light('Emergency', 10, h + 8.75, 29, 'Spot', true);
      device(r, 'Smoke detector', [15, h + 8.8, 18], 'Backup');
      device(r, 'Wi-Fi', [17, h + 6, 35.4], 'Data');
      device(r, 'TV', [12.7, h + 3.5, 35.25], 'Data');
    }
    if (bed) light('Bedside', x < 19 ? 2.1 : 35.9, h + 2.45, b + 8.92, 'Sconce');
    if (!outdoor && !bath) device(r, 'Outlet', [u, h + 1.5, v]);
    if (bath) {
      const rearBath = bath && x < 30;
      const ventX = rearBath ? (x < 19 ? 18.3 : 19.7) : u,
        ventZ = rearBath ? 1.15 : v,
        ventY = h + (rearBath ? 7.6 : 7.8);
      const exhaust = device(r, 'Exhaust', [ventX, ventY, ventZ], 'Fans');
      exhaust.paths.push(
        route(
          r.id + ' duct',
          'Air',
          [[ventX, ventY, ventZ], rearBath ? [ventX, ventY, 0] : x > 30 ? [38, ventY, ventZ] : [0, ventY, v]],
          f,
        ),
      );
    }
    if (bath) {
      const [wx, wz, bx, bz, sx, sz] =
        x > 30
          ? [35.9, 17.4, 32.5, 17.7, 35.8, 13.7]
          : x < 19
            ? [17.7, 5, 17.7, 6.85, 15.7, 2.3]
            : [20.3, 5, 20.3, 6.85, 22.3, 2.3];
      water(r, 'WC', [wx, h + 1.5, wz]);
      water(r, 'Basin', [bx, h + 2.74, bz], true);
      water(r, 'Shower', [sx, h + 6.8, sz], true);
      water(r, 'Floor drain', [sx, h + 0.2, sz + 0.7]);
      light('Mirror', bx + (x > 30 ? 0 : x < 19 ? 0.74 : -0.74), h + 6, bz + (x > 30 ? 0.74 : 0), 'Spot');
    }
    if (kitchen) {
      const left = x < 10,
        a = left ? 1.675 : 36,
        c = left ? 16.2 : 23.6;
      water(r, 'Sink', [a, h + 2.8, c], true);
      const hobX = left ? 4.2 : 31.3,
        hobZ = left ? 13.3 : 26.8;
      device(r, 'Hob', [hobX, h + 2.84, hobZ], 'Cooking');
      const fan = device(r, 'Exhaust', [hobX, h + 5.84, hobZ], 'Fans');
      fan.paths.push(
        route(r.id + ' duct', 'Air', [fan.pos, [hobX, 8.8, hobZ], [left ? 0 : plot.width, 8.8, hobZ]], f),
      );
      device(r, 'Fridge', [left ? 1.715 : 28.5, h + 2.93, left ? 13.35 : 20.5], 'Appliances');
      light('Counter', a, h + 8.7, c, 'Spot');
    }
    if (name === 'Foyer') light('Entry', 19, h + 7.8, 48.4, 'Sconce', true);
    if (name === 'Parking') {
      water(r, 'Garden tap', [3, 2.9, 48]);
      water(r, 'Laundry', [6, 3.8, 49]);
      device(r, 'Washer', [6, 3.6, 49], 'Appliances');
      device(r, 'Pump', pump, 'Pump').paths.push('Incoming', 'Fill');
      device(r, 'CCTV', [25, 9, 48], 'Data');
      device(r, 'Doorbell', [22, 5.5, 48], 'Data');
    }
  }
  for (const side of [-1, 1]) {
    const points = [...taps].filter((x) => side * (x - 33) >= 0).sort((a, b) => side * (b - a));
    for (let i = 0; i < points.length - 1; i++) {
      const x = points[i];
      const segment = route('Collector ' + x, 'Drain', [tap(x), tap(points[i + 1])], 0, 5);
      for (const d of devices) {
        const tail = d.paths.at(-2);
        if (d.paths.at(-1) !== 'Sewer') continue;
        if (routes.find((r) => r.id === tail).points.at(-1)[0] === x) d.paths.splice(-1, 0, segment);
      }
    }
  }
  return { devices, routes };
}
