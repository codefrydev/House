import * as T from 'three';
import { floors } from './building.js';

// Offset hardware toward the mounting wall, mirroring both rear suites.
export function bathroom(d, add, { matSteel, matGlass }) {
  const {
    f,
    kind,
    id,
    pos: [x, y, z],
  } = d;
  const base = floors[f],
    wc = kind === 'WC',
    shower = kind === 'Shower',
    alongZ = x > 30 && !wc;
  const sign = alongZ ? (shower ? -1 : 1) : shower ? (x < 19 ? -1 : 1) : x > 19 && x < 30 ? -1 : 1;
  const ceramic = new T.MeshStandardMaterial({ color: 0xf9f8f4, roughness: 0.18 });
  function part(
    name,
    offset,
    height,
    width,
    tall,
    depth,
    tint = matSteel,
    shape = 'round',
    solid = false,
    action = id,
  ) {
    return add(
      f,
      'Fixtures',
      13,
      name,
      [x + (alongZ ? 0 : offset * sign), height, z + (alongZ ? offset * sign : 0)],
      alongZ ? [width, tall, depth] : [depth, tall, width],
      tint,
      shape,
      solid,
      action,
    );
  }
  if (shower) {
    part('Shower tray', 0, base + 0.12, 2.63, 0.106, 2.64, ceramic, 'round', false, null);
    part('Shower tile', 1.422, base + 3.82, 2.73, 7.36, 0.047, ceramic, 'box', false, null);
    const side = x < 19 ? 1 : -1;
    add(
      f,
      'Fixtures',
      13,
      'Shower screen',
      [x + side * 1.295, base + 3.46, z],
      [0.055, 6.56, 2.62],
      matGlass,
      'box',
      true,
    );
    for (const end of [-1, 1])
      add(
        f,
        'Fixtures',
        13,
        'Screen post',
        [x + side * 1.295, base + 3.47, z + end * 1.31],
        [0.078, 6.6, 0.077],
        matSteel,
      );
    part('Shower mixer', 1.34, base + 3.6, 0.75, 0.22, 0.24);
    part('Shower riser', 1.27, base + 5.25, 0.071, 3.34, 0.071, matSteel, 'disc');
    part('Shower arm', 0.705, y + 0.12, 0.088, 0.09, 1.49);
    part('Shower neck', 0, y + 0.075, 0.11, 0.15, 0.11, matSteel, 'disc');
    return part(kind, 0, y, 0.64, 0.12, 0.64, matSteel, 'disc');
  }
  if (wc) {
    part('Pedestal', 0.14, base + 0.57, 0.82, 1.02, 0.99, ceramic, 'disc', true);
    const back = x > 30 ? 1.08 : 0.815;
    part('Flush tank', back, base + 1.93, 1.35, 1.46, 0.45, ceramic, 'round', true);
    part('Flush button', back, base + 2.677, 0.155, 0.052, 0.155, matSteel, 'disc');
  } else {
    part('Vanity', 0.335, base + 1.47, 1.69, 1.83, 1.42, 0xa87553, 'round', true);
    part('Vanity pull', -0.395, base + 2.12, 0.65, 0.06, 0.08);
    part(
      'Vanity mirror',
      0.986,
      base + 4.58,
      1.56,
      2.39,
      0.088,
      new T.MeshStandardMaterial({ color: 0xb2c6d0, metalness: 0.86, roughness: 0.1 }),
      'round',
      false,
      null,
    );
    part('Mixer', 0.755, y + 0.3, 0.114, 1.26, 0.114, matSteel, 'disc');
    part('Spout', 0.375, y + 0.8, 0.096, 0.095, 0.82);
    part('Lever', 0.64, y + 0.954, 0.08, 0.052, 0.34);
  }
  const a = wc ? (x > 30 ? 0.845 : 0.704) : 0.656,
    b = wc ? 0.615 : 0.815;
  if (wc) part('Tank support', x > 30 ? 0.82 : 0.62, base + 1.19, 0.94, 0.37, 0.52, ceramic, 'round');
  const water = part(
    wc ? 'Flush water' : 'Basin strainer',
    0,
    y - (wc ? 0.087 : 0.139),
    wc ? b * 0.91 : 0.18,
    0.025,
    wc ? a * 0.91 : 0.18,
    wc ? 0x80c8d7 : matSteel,
    'disc',
  );
  const bowl = part(kind, 0, y, b * 2, 0.66, a * 2, ceramic, 'disc', true);
  const profile = [
    [0, -0.42],
    [0.55, -0.42],
    [0.9, -0.22],
    [1, 0.15],
    [0.99, 0.22],
    [0.94, 0.24],
    [0.84, 0.24],
    [0.81, 0.2],
    [0.72, -0.01],
    [0.42, -0.23],
    [0, -0.24],
  ];
  bowl.m.geometry = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    40,
  ).scale(alongZ ? b : a, 1, alongZ ? a : b);
  bowl.m.geometry.translate(0, 0.09, 0);
  if (wc) bowl.water = water;
  return bowl;
}
