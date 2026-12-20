import { contactBake, localSurface } from './surfaces.js';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { floors } from './building.js';

// Map at real-world scale across adjoining pieces instead of stretching each box.
function unwrap(m, period) {
  const geo = (m.geometry = m.geometry.clone());
  const { position: p, normal: n, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + m.position.x,
      y = p.getY(i) + m.position.y,
      z = p.getZ(i) + m.position.z;
    const horizontal = Math.abs(n.getY(i)) > 0.6;
    uv.setXY(i, (horizontal || Math.abs(n.getZ(i)) > 0.6 ? x : z) / period, (horizontal ? -z : y) / period);
  }
}
export function finish(c, w) {
  const detailSets = [];
  const shadeContact = contactBake(w.entries),
    steel = localSurface('Brushed stainless', 0.29, 0.55),
    stone = localSurface('Honed granite', 0.37),
    tile = localSurface('Glazed sage', 0.27);
  const loader = new T.TextureLoader(),
    pending = [],
    sets = new Map(),
    mats = new Map();
  function surface(name, tint = 0xffffff, roughness = 0.8, normal = 0.45) {
    const key = [name, tint, roughness, normal].join('/');
    if (!mats.has(key)) {
      if (!sets.has(name)) {
        const textures = ['diff', 'nor_gl', 'rough'].map((suffix, i) => {
          let tex;
          pending.push(
            new Promise((resolve, reject) => {
              tex = loader.load('./assets/' + name + '_' + suffix + '.jpg', resolve, undefined, reject);
            }),
          );
          tex.userData.mimeType = 'image/jpeg';
          tex.wrapS = tex.wrapT = T.RepeatWrapping;
          tex.anisotropy = Math.min(4, c.renderer.capabilities.getMaxAnisotropy());
          if (!i) tex.colorSpace = T.SRGBColorSpace;
          return tex;
        });
        sets.set(name, textures);
      }
      const [map, normalMap, roughnessMap] = sets.get(name);
      const mat = new T.MeshStandardMaterial({
        name,
        color: tint,
        map,
        normalMap,
        roughnessMap,
        metalnessMap: roughnessMap,
        metalness: 0,
        roughness,
      });
      mat.normalScale.setScalar(normal);
      if (name === 'fabric_pattern_07') {
        // Keep the woven relief but use a neutral yarn base for coloured upholstery.
        mat.color.multiply(new T.Color(1.8, 5.3, 5.8));
      }
      if (name === 'wool_boucle') mat.color.multiply(new T.Color(2.35, 2.6, 3.0));
      if (name === 'wood_table_001') mat.color.multiply(new T.Color(2.4, 5, 6));
      mats.set(key, mat);
    }
    return mats.get(key);
  }
  const oak = surface('white_oak_veneer'),
    walnut = surface('wood_table_001'),
    plaster = surface('white_plaster_02', 0xe8e8e9, 0.96, 0.32);
  plaster.map = localSurface('Limewash', 0.95).map;
  plaster.normalScale.setScalar(0.12);
  const brass = new T.MeshStandardMaterial({ color: 0xdbac63, metalness: 0.78, roughness: 0.32 });
  const china = new T.MeshStandardMaterial({ color: 0xfff6dc, roughness: 0.19 });
  const dark = new T.MeshStandardMaterial({ color: 0x1a2526, roughness: 0.47, metalness: 0.3 });
  function cloth(tint) {
    const cloth = surface('wool_boucle', tint, 0.98, 0.48);
    cloth.map = null;
    cloth.color.setHex(tint).multiplyScalar(0.65);
    return cloth;
  }
  const parts = new Map();
  function detail(parent, geo, mat, x, y, z) {
    const child = new T.Mesh(geo, mat);
    child.position.set(x, y, z);
    child.castShadow = child.receiveShadow = true;
    parent.add(child);
    return child;
  }
  function piece(m, mat, x, y, z, a, b, d, r = 0.04) {
    const key = [a, b, d, r].join('/');
    if (!parts.has(key)) parts.set(key, new RoundedBoxGeometry(a, b, d, 1, r));
    return detail(m, parts.get(key), mat, x, y, z);
  }
  const shadows = [];
  const shadowTex = new T.CanvasTexture(document.createElement('canvas'));
  const canvas = shadowTex.image;
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  fade.addColorStop(0, '#0e0a06a0');
  fade.addColorStop(0.56, '#0e0a0655');
  fade.addColorStop(1, '#0e0a0600');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const shade = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (const e of w.entries) {
    const { m, info: i, mat } = e;
    const [a, b, d] = i.size,
      [x, y, z] = i.pos,
      k = i.kind;
    if (e.device?.style || e.route || ['Structure', 'Rebar'].includes(i.layer)) continue;
    const base = mat,
      originalGeometry = m.geometry,
      count = m.children.length;
    function use(material, period = 5) {
      material = shadeContact(e, material);
      if (material.vertexColors) e.printGeometry = originalGeometry;
      m.material = e.mat = material;
      if (c.originalMaterials.has(m)) c.originalMaterials.set(m, material);
      i.finish = material.name;
      if (material.map || material.normalMap) unwrap(m, period);
    }
    if (
      [
        'Sink',
        'Hood',
        'Hood riser',
        'Fridge',
        'Gooseneck tap',
        'Mixer base',
        'Mixer lever',
        'Aerator',
        'Drain cap',
      ].includes(k)
    )
      use(steel, 2);
    else if (k === 'Backsplash' || k === 'Shower tile') use(tile, 4);
    else if (mat === c.matExtWall) use(surface('white_plaster_02', 0xb9afa0, 0.94, 0.42), 8);
    else if (mat === c.matWoodFloor) use(surface('wood_floor'), 8);
    else if (k === 'Terrace tiles') use(surface('concrete_pavement_02'), 9);
    else if (mat === c.matMarble) use(surface('marble_01', 0xecf5ff, 0.56, 0.23), 9);
    else if (mat === c.matPaver) use(surface('blue_floor_tiles_01'), 7);
    else if (mat === c.matBathFloor) use(surface('marble_01', 0xc7e5ed, 0.42, 0.19), 5.4);
    else if (k === 'Vanity') use(oak, 3);
    else if (
      mat === c.matIntWall ||
      mat === c.matExtWall ||
      k === 'Ceiling' ||
      k === 'Parapet' ||
      k === 'Boundary'
    )
      use(plaster, 7);
    else if (mat === c.matRug) use(surface('fabric_pattern_07', 0x765741), 4.5);
    else if (
      k === 'Door' ||
      (k === 'Frame' && mat === c.matWoodDark) ||
      k === 'Wardrobe' ||
      k === 'Skirting' ||
      k === 'Facade batten'
    )
      use(walnut, 5);
    else if (
      ['Cabinet front', 'Wall cabinet', 'Shoe bench', 'Nightstand', 'Chair back', 'Mandir shelf'].includes(k)
    )
      use(oak);
    else if (k === 'Cushion') use(surface('wool_boucle', 0xddaa75, 0.94, 0.55), 2);
    else if (['Bed', 'Pillow', 'Backrest', 'Sofa', 'Curtain'].includes(k) || (k === 'Fitting' && b === 0.25))
      use(cloth(mat.color.getHex()), 1.4);
    else if (k === 'Cabinet') use(stone, 3);
    else if (k === 'Fitting' && mat === c.matWoodDark) use(walnut);
    else if (k === 'Fitting' && mat === c.matWoodMed) use(oak);
    if (k === 'Door') {
      for (const side of [-1, 1]) {
        piece(m, oak, a / 2, 0, side * 0.08, a - 0.28, 6.56, 0.04);
        for (const dy of [-2.2, -0.85, 0.5, 1.85])
          piece(m, brass, a / 2, dy, side * 0.108, a - 0.31, 0.018, 0.018);
        piece(m, brass, a - 0.43, -0.22, side * 0.16, 0.34, 0.07, 0.07);
      }
    }
    if (k === 'Curtain') {
      const geo = (m.geometry = new T.BoxGeometry(a, b, d, 32, 1, 1));
      const pos = geo.attributes.position;
      for (let j = 0; j < pos.count; j++)
        pos.setZ(j, pos.getZ(j) + 0.078 * Math.cos((pos.getX(j) * 10 * Math.PI) / a));
      geo.computeVertexNormals();
    }
    if (k === 'Sofa') {
      const side = d > a;
      const legH = 0.26;
      const deckH = b - legH;
      m.geometry = new RoundedBoxGeometry(a, deckH, d, 2, 0.14).translate(0, legH / 2, 0);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          detail(
            m,
            new T.CylinderGeometry(0.08, 0.055, legH + 0.04, 10),
            walnut,
            sx * (a / 2 - 0.25),
            -b / 2 + (legH + 0.04) / 2,
            sz * (d / 2 - 0.25),
          );
      const len = side ? d : a;
      const armW = 0.42;
      const armH = 0.72;
      const hasArm = [-1, 1].map((end) => {
        const ex = side ? x : x + end * (a / 2);
        const ez = side ? z + end * (d / 2) : z;
        return !w.entries.some(
          (other) =>
            other !== e &&
            other.info.kind === 'Sofa' &&
            other.info.f === i.f &&
            Math.abs(other.info.pos[0] - ex) < (other.info.size[0] + (side ? a : 0)) / 2 + 0.6 &&
            Math.abs(other.info.pos[2] - ez) < (other.info.size[2] + (side ? 0 : d)) / 2 + 0.6,
        );
      });
      for (let idx = 0; idx < 2; idx++) {
        if (!hasArm[idx]) continue;
        const end = idx === 0 ? -1 : 1;
        piece(
          m,
          cloth(0xc8b9a3),
          side ? -0.25 : end * (a / 2 - armW / 2 - 0.02),
          b / 2 + armH / 2 - 0.02,
          side ? end * (d / 2 - armW / 2 - 0.02) : 0.25,
          side ? a - 0.58 : armW,
          armH,
          side ? armW : d - 0.58,
          0.13,
        );
      }
      const insetStart = hasArm[0] ? armW + 0.02 : 0;
      const insetEnd = hasArm[1] ? armW + 0.02 : 0;
      const span = len - insetStart - insetEnd;
      const centerShift = (insetStart - insetEnd) / 2;
      const n = Math.max(1, Math.round(span / 2.1));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n - 0.5;
        piece(
          m,
          cloth(0xe4d1b1),
          side ? -0.22 : centerShift + span * t,
          b / 2 + 0.16,
          side ? centerShift + span * t : 0.22,
          side ? a - 0.52 : span / n - 0.04,
          0.36,
          side ? span / n - 0.04 : d - 0.52,
          0.13,
        );
      }
    }
    if (k === 'Backrest') {
      m.geometry = new RoundedBoxGeometry(a, b, d, 2, 0.18);
    }
    if (k === 'Cushion') {
      m.geometry = new RoundedBoxGeometry(a, b, d, 2, 0.12);
      if (d > a) m.rotation.z = -0.22;
      else m.rotation.x = -0.22;
    }
    if (k === 'Bed') {
      piece(m, oak, 0, -0.49, 0, a + 0.05, 0.44, d + 0.05, 0.09);
      piece(m, cloth(0xefe4d2), 0, 0.48, 0, a - 0.07, 0.62, d - 0.03, 0.18);
    }
    const chair = k === 'Fitting' && Math.abs(b - 1.8) < 0.001 && a < 1.1;
    const dining = k === 'Fitting' && Math.abs(a - 3.4) < 0.001 && b === 2.5;
    const coffee = k === 'Fitting' && Math.abs(b - 1.3) < 0.001;
    if (chair || dining || coffee || k === 'Writing desk' || (k === 'Fitting' && Math.abs(b - 2.5) < 0.001)) {
      const thick = chair ? 0.29 : 0.16;
      m.geometry = new RoundedBoxGeometry(a, thick, d, 2, 0.065).translate(0, (b - thick) / 2, 0);
      use(chair ? cloth(0x64857b) : coffee ? walnut : oak, 4);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const radius = chair ? 0.05 : 0.092;
          detail(
            m,
            new T.CylinderGeometry(radius * 1.3, radius, b - thick - 0.067, 10),
            chair ? walnut : dark,
            sx * a * 0.38,
            (0.067 - thick) / 2,
            sz * d * 0.38,
          );
        }
      if (dining) {
        for (const sx of [-1, 1])
          for (const t of [-2.2, 0, 2.2]) {
            detail(m, new T.CylinderGeometry(0.425, 0.355, 0.055, 32), china, sx * 0.9, 1.28, t);
            detail(m, new T.TorusGeometry(0.4, 0.01, 6, 32), brass, sx * 0.9, 1.312, t).rotation.x =
              Math.PI / 2;
            detail(m, new T.CylinderGeometry(0.12, 0.09, 0.31, 16), china, sx * 0.54, 1.405, t + 0.52);
          }
        detail(
          m,
          new T.LatheGeometry(
            [
              [0.01, 0],
              [0.28, 0],
              [0.33, 0.5],
              [0.15, 0.86],
              [0.15, 1],
              [0.12, 1],
              [0.11, 0.8],
            ].map((p) => new T.Vector2(...p)),
            24,
          ),
          brass,
          0,
          1.25,
          0,
        );
      }
    }
    if (k === 'AC') {
      const side = a < d,
        sign = x < 19 ? -1 : 1;
      for (let j = 0; j < 3; j++)
        piece(
          m,
          dark,
          side ? -sign * 0.306 : 0,
          -0.27 + j * 0.093,
          side ? 0 : z < 12 || z > 34 ? -0.306 : 0.306,
          side ? 0.04 : 2.22,
          0.038,
          side ? 2.22 : 0.04,
        );
    }
    if (k === 'Hood') {
      const led = dark.clone();
      led.emissive.setHex(0x7affd0);
      led.emissiveIntensity = 0;
      const face = x < 19 ? 1 : -1;
      piece(m, led, 0.66, -0.035, face * 0.753, 0.23, 0.046, 0.02);
      w.items.get(i.action).indicator = led;
    }
    if (k === 'Hob')
      for (const side of [-1, 1])
        detail(m, new T.TorusGeometry(0.31, 0.024, 6, 28), dark, 0.44 * side, 0.052, 0).rotation.x =
          Math.PI / 2;
    if (k === 'Outlet' || k === 'Switch') {
      const side = a < d;
      if (k === 'Switch') {
        const mat = dark.clone();
        mat.emissive.setHex(0x74dac4);
        e.rocker = piece(m, mat, 0, 0, 0, side ? 0.156 : 0.245, 0.265, side ? 0.245 : 0.156);
      } else
        for (const t of [-0.085, 0.085])
          piece(
            m,
            k === 'Outlet' ? china : dark,
            side ? 0 : t,
            0,
            side ? t : 0,
            side ? 0.14 : 0.075,
            k === 'Outlet' ? 0.09 : 0.19,
            side ? 0.075 : 0.14,
          );
    }
    if (k === 'Fridge') {
      const side = x < 19;
      piece(m, dark, side ? a / 2 + 0.045 : -0.65, 0, side ? 0.65 : d / 2 + 0.045, 0.09, 1.65, 0.09);
      piece(
        m,
        dark,
        side ? a / 2 : 0,
        1.04,
        side ? 0 : d / 2,
        side ? 0.03 : a - 0.12,
        0.04,
        side ? d - 0.12 : 0.03,
      );
    }
    if (k === 'Fan') for (const blade of m.children) blade.material = walnut;
    if (k === 'TV') piece(m, dark, 0, 0, 0.05, a + 0.1, b + 0.1, 0.08);
    if (k === 'Shrub' || k === 'Plant') {
      const leaves = new T.IcosahedronGeometry(0.28, 0);
      for (let j = 0; j < 17; j++) {
        const angle = j * 2.4;
        detail(
          m,
          leaves,
          mat,
          0.68 * Math.cos(angle),
          Math.sin(j * 1.6) * 0.48,
          0.68 * Math.sin(angle),
        ).scale.y = 1.4;
      }
    }
    if (m.geometry !== originalGeometry || count !== m.children.length) {
      const finished = m.geometry;
      e.exportGeometry = finished;
      e.detailOffset = count;
      detailSets.push({ e, base, originalGeometry, finished, additions: m.children.slice(count) });
    }
    if (
      i.layer === 'Furniture' &&
      a > 0.8 &&
      d > 0.8 &&
      b > 0.7 &&
      Math.abs(y - b / 2 - floors[i.f]) < 0.12
    ) {
      const contact = new T.Mesh(plane, shade);
      contact.position.set(x, floors[i.f] + 0.072, z);
      contact.scale.set(a * 1.62, 1, d * 1.62);
      m.parent.add(contact);
      shadows.push({ contact, e });
    }
  }
  const pmrem = new T.PMREMGenerator(c.renderer),
    room = new RoomEnvironment();
  c.scene.environment = pmrem.fromScene(room, 0.05).texture;
  room.dispose();
  pmrem.dispose();
  c.renderer.toneMapping = T.ACESFilmicToneMapping;
  c.renderer.toneMappingExposure = 0.99;
  c.dirLight.shadow.normalBias = 0.035;
  c.dirLight.shadow.radius = 3;
  w.ready = Promise.all(pending);
  let detailed = true;
  return (sun, realistic) => {
    if (detailed !== realistic || !realistic) {
      detailed = realistic;
      for (const { e, base, originalGeometry, finished, additions } of detailSets) {
        e.m.geometry = detailed ? finished : originalGeometry;
        if ([base, e.mat].includes(e.m.material)) e.m.material = detailed ? e.mat : base;
        for (const obj of additions) obj.visible = detailed;
      }
    }

    c.scene.environmentIntensity = 0.035 + 0.2 * sun;
    for (const { contact, e } of shadows) contact.visible = realistic && e.m.visible;
  };
}
