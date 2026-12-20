import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Cut a pocket in the cabinet itself so the steel bowl is open from above.
export function recess(mesh, device) {
  const { width: w, height: h, depth: d } = mesh.geometry.parameters;
  const dx = device.pos[0] - mesh.position.x,
    dz = device.pos[2] - mesh.position.z;
  const pieces = [];
  function box(x0, z0, x1, z1, height, y) {
    pieces.push(new T.BoxGeometry(x1 - x0, height, z1 - z0).translate((x0 + x1) / 2, y, (z0 + z1) / 2));
  }
  box(-w / 2, -d / 2, w / 2, d / 2, h - 0.76, -0.38);
  box(-w / 2, -d / 2, w / 2, dz - 1, 0.76, h / 2 - 0.38);
  box(-w / 2, dz + 1, w / 2, d / 2, 0.76, h / 2 - 0.38);
  box(-w / 2, dz - 1, dx - 0.63, dz + 1, 0.76, h / 2 - 0.38);
  box(dx + 0.63, dz - 1, w / 2, dz + 1, 0.76, h / 2 - 0.38);
  mesh.geometry = mergeGeometries(pieces);
}
export function sink(d, add) {
  const [x, y, z] = d.pos,
    dir = x < 19 ? -1 : 1;
  const steel = new T.MeshStandardMaterial({ color: 0xaab6bb, metalness: 0.65, roughness: 0.28 });
  const dark = new T.MeshStandardMaterial({ color: 0x233036, metalness: 0.4, roughness: 0.42 });
  const part = (kind, p, size, color = steel, shape = 'round') =>
    add(0, 'Fixtures', 13, kind, p, size, color, shape, false, d.id);
  const tube = (kind, points, radius) => {
    const curve = new T.CatmullRomCurve3(points.map(([a, b]) => new T.Vector3(dir * a, b, 0)));
    const geo = new T.TubeGeometry(curve, 36, radius, 14, false);
    geo.computeBoundingBox();
    const mid = geo.boundingBox.getCenter(new T.Vector3());
    const e = part(kind, [x + mid.x, y + mid.y, z], geo.boundingBox.getSize(new T.Vector3()).toArray());
    e.m.geometry = geo.translate(-mid.x, -mid.y, 0);
  };
  tube(
    'Gooseneck tap',
    [
      [0.704, 0],
      [0.704, 0.84],
      [0.63, 1.1],
      [0.38, 1.22],
      [0.1, 1.1],
      [0, 0.89],
      [0, 0.78],
    ],
    0.049,
  );
  part('Mixer base', [x + dir * 0.704, y + 0.1, z], [0.153, 0.27, 0.153], steel, 'disc');
  part('Mixer lever', [x + dir * 0.704, y + 0.194, z + 0.14], [0.065, 0.06, 0.29]);
  part('Aerator', [x, y + 0.795, z], [0.119, 0.15, 0.119], steel, 'disc');
  part('Strainer', [x, y - 0.62, z], [0.28, 0.02, 0.28], dark, 'disc');
  part('Drain cap', [x, y - 0.604, z], [0.164, 0.018, 0.164], steel, 'disc');
  const basin = part('Sink', [x, y - 0.31, z], [1.37, 0.74, 2.13]);
  const shell = [];
  function piece(a, b, c, w, h, l) {
    shell.push(new RoundedBoxGeometry(w, h, l, 2, 0.024).translate(a, b, c));
  }
  piece(0, -0.35, 0, 1.24, 0.04, 1.98);
  for (const side of [-1, 1]) {
    piece(side * 0.594, 0, 0, 0.055, 0.7, 1.975);
    piece(0, 0, side * 0.96, 1.16, 0.697, 0.06);
    piece(side * 0.626, 0.34, 0, 0.118, 0.06, 2.13);
    piece(0, 0.34, side * 0.997, 1.15, 0.06, 0.136);
  }
  basin.m.geometry = mergeGeometries(shell);
  return basin;
}
