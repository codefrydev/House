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
    const path = points.filter((p, i) => !i || distance(p, points[i - 1]) > 0.001);
    routes.push({ id, system, radius: pipeRadius(system), points: path, f, stage, feet: length(path) });
    return id;
  }
  const boards = [
    [23.35, 6, 39],
    [23.35, 15.9, 39],
    [23.35, 15.9, 39],
  ];
  const tank = [19, 21.6, 4],
    pump = [9, 1.7, 50];
  route(
    'Incoming',
    'Cold',
    [
      [3, -1, plot.depth],
      [3, -1, 58],
      [3, 1.45, 58],
      [3, 1.45, 52],
      [3, -1, 52],
      [8, -1, 52],
      [9, -1, 52],
      [9, -1, 50],
      pump,
    ],
    0,
    5,
  );
  route('Fill', 'Cold', [pump, [9, 8.7, 50], [9, 8.7, 4], [19, 8.7, 4], tank], 0);
  route(
    'Overflow',
    'Rain',
    [
      [21, 24, 4],
      [21, 24, 1],
      [21, -1, 1],
      [21, -1, 54],
      [5, -1, 54],
    ],
    2,
  );
  route(
    'Roof runoff',
    'Rain',
    [
      [36, 20.86, 46],
      [37, 20.86, 46],
      [37, -1, 46],
      [37, -1, 54],
      [5, -1, 54],
    ],
    2,
  );
  route(
    'Balcony runoff',
    'Rain',
    [
      [22, 10.96, 46],
      [22, 8.6, 46],
      [37, 8.6, 46],
      [37, -1, 46],
    ],
    1,
  );
  route(
    'Sewer',
    'Drain',
    [
      [33, -1.9, 48],
      [33, -2, 51],
      [35, -2.1, 55],
      [35, -2.25, plot.depth],
    ],
    0,
    5,
  );
  route(
    'Mains',
    'Power',
    [[22, -0.6, plot.depth], [22, 4, 59], [22, 4, 48], [23.35, 4, 48], [23.35, 4, 39], boards[0]],
    0,
    5,
  );
  route('Riser', 'Power', boards.slice(0, 2), 1);
  route('Earth', 'Power', [boards[0], [23.35, 1.4, 39], [23.35, 1.4, 50.5], [23.35, -3, 50.5]], 0);
  route('Solar', 'Power', [boards[1], [23.35, 21.2, 39], [31, 21.2, 39]], 2);
  route('Backup', 'Power', [[23, 2, 40], [23.35, 2, 40], boards[0]], 0);
  const router = [17, 7, 35.4];
  // Keep horizontal distribution away from door heads and corner posts.
  function conduit(start, end, level, channel) {
    const [sx, , sz] = start,
      [x, , z] = end;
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
        [x, level, sz],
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
      paths: ['Mains', ...(board ? ['Riser'] : [])],
      ...options,
    };
    const [x, y, z] = pos,
      level = h + (f === 2 ? 0.3 : f ? 7.32 : 7.68);
    const sw = [r.wall[0], h + 4, r.wall[1]];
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
    if (via) {
      d.paths.push(d.switch + ' feed', route(id + ' feed', 'Power', conduit(sw, pos, level, channel), f));
    } else d.paths.push(route(id + ' feed', 'Power', conduit(boards[f], pos, level, channel), f));
    if (load === 'Data')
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
  function water(r, kind, pos, hot = false) {
    const { f, id: branch } = r,
      [x, y, z] = pos,
      h = floors[f],
      id = branch + '-' + kind;
    const stack = x < 10 ? 7.52 : x > 28 ? 36.95 : 19;
    const sz = x < 10 ? 13 : x > 28 ? 18.35 : 4;
    const paths = [];
    if (kind !== 'Floor drain') {
      paths.push('Incoming', 'Fill');
      const key = branch + ' branch',
        valve = [stack, h + 2, sz];
      if (!routes.some((p) => p.id === key))
        route(key, 'Cold', [tank, [19, 21.6, sz], [stack, 21.6, sz], valve], f);
      paths.push(key, route(id + ' supply', 'Cold', [valve, [stack, h + 2, z], [x, h + 2, z], pos], f));
      if (hot) {
        const heater = [stack + (x < stack ? -0.68 : 0.68), h + 6.9, r.name === 'Kitchen 1' ? 20 : sz];
        if (!devices.some((d) => d.id === branch + '-Heater')) {
          const unit = device(r, 'Heater', heater, 'Heaters');
          unit.paths.push(
            'Incoming',
            'Fill',
            key,
            route(
              branch + ' heater inlet',
              'Cold',
              [valve, [stack, h + 6.9, sz], [stack, h + 6.9, heater[2]], heater],
              f,
            ),
          );
        }
        paths.push(
          branch + ' heater inlet',
          route(id + ' hot', 'Hot', [heater, [heater[0], h + 6.9, z], [x, h + 6.9, z], pos], f),
        );
      }
    }
    const drain = f ? h - 0.3 : -0.65;
    const trunk = 'Stack ' + stack;
    if (!routes.some((p) => p.id === trunk)) {
      route(
        trunk,
        'Drain',
        [
          [stack, 21.9, sz],
          [stack, -1.35, sz],
          [stack, -1.48, 44],
          [33, -1.65, 44],
          [33, -1.9, 48],
        ],
        0,
      );
    }
    paths.push(
      route(
        id + ' waste',
        'Drain',
        [pos, [x, drain, z], [stack, drain - 0.08, z], [stack, drain - 0.18, sz]],
        f,
      ),
      trunk,
      'Sewer',
    );
    devices.push({ id, kind, room: branch, f, pos, paths, branch, hot });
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
    device(r, 'Switch', [u, h + 4, v], 'Lights');
    function light(kind, X, Y, Z, style = 'Downlight', backup = false) {
      device(r, kind, [X, Y, Z], backup ? 'Backup' : 'Lights', {
        style,
        watts: style === 'Pendant' ? 18 : 12,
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
            [ax, 21.4, az],
            [condenser, 21.4, az],
          ],
          f,
        ),
      );
      ac.paths.push(
        'Sewer',
        route(
          r.id + ' condensate',
          'Drain',
          [
            [ax, h + 7.3, az],
            [ax, -0.68, az],
            [ax, -0.86, 44],
            [33, -1.12, 44],
            [33, -1.9, 48],
          ],
          f,
        ),
      );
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
    if (bath || kitchen) {
      const rearBath = bath && x < 30;
      const ventX = rearBath ? (x < 19 ? 18.3 : 19.7) : u,
        ventZ = rearBath ? 1.15 : name === 'Kitchen 1' ? 21.4 : v,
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
        a = left ? 1.6 : 36,
        c = left ? 16.2 : 23.6;
      water(r, 'Sink', [a, h + 2.96, c], true);
      device(r, 'Hob', [left ? 4.2 : 31.3, h + 3, left ? 13.3 : 26.8], 'Cooking');
      device(r, 'Fridge', [left ? 1.75 : 28.5, h + 4, left ? 14.35 : 21.55], 'Appliances');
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
  return { devices, routes };
}
