import * as T from 'three';

// Bake contact shading into the mesh once. Keep adjoining coplanar wall panels
// continuous by testing for mass in front of each face, not the panel edges.
export function contactBake(entries) {
  const blocks = entries.filter((e) =>
    ['Wall', 'Cabinet', 'Wardrobe', 'Chimney chase', 'Fridge', 'Base', 'Roof slab'].includes(e.info.kind),
  );
  const shaded = new Map();
  return (e, material) => {
    const {
      m,
      box,
      info: { kind, size },
    } = e;
    if (!['Wall', 'Ceiling', 'Floor', 'Chimney chase'].includes(kind) || !material.normalMap) return material;
    const region = box.clone().expandByScalar(1.1);
    const neighbors = blocks.filter((b) => b !== e && region.intersectsBox(b.box)).map((b) => b.box);
    const segments = size.map((v) => Math.min(56, Math.ceil(v * 2.2)));
    const g = (m.geometry = new T.BoxGeometry(...size, ...segments));
    const { position, normal } = g.attributes;
    const color = new Float32Array(position.count * 3);
    const center = box.getCenter(new T.Vector3()),
      p = new T.Vector3(),
      n = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      n.fromBufferAttribute(normal, i);
      p.fromBufferAttribute(position, i).add(center).addScaledVector(n, 0.083);
      const axis = n.y ? 'y' : n.x ? 'x' : 'z';
      let fade = 1;
      for (const b of neighbors) {
        if (p[axis] < b.min[axis] || p[axis] > b.max[axis]) continue;
        const dist = b.distanceToPoint(p);
        if (dist < 1.1) fade = Math.min(fade, 1 - 0.63 * (1 - dist / 1.1) ** 3);
      }
      const facing = n.x ? 0.9 : n.z ? 0.988 : 1;
      color.fill(fade * facing, i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new T.BufferAttribute(color, 3));
    if (!shaded.has(material)) {
      const copy = material.clone();
      copy.vertexColors = true;
      shaded.set(material, copy);
    }
    return shaded.get(material);
  };
}

// Deterministic, shared 512px tiles. No network requests or per-frame noise.
export function localSurface(name, roughness, metalness = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  let seed = 3859;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  if (name === 'Limewash') {
    const pixels = ctx.createImageData(512, 512);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = 229 + random() * 19;
      pixels.data.set([v, v - 3, v - 8, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
  } else if (name === 'Brushed stainless') {
    for (let i = 0; i < 512; i++) {
      ctx.fillStyle = 'hsl(210 8% ' + (63 + random() * 23) + '%)';
      ctx.fillRect(0, i, 512, 1);
    }
  } else if (name === 'Glazed sage') {
    ctx.fillStyle = '#e7e1d7';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 4; x++) {
        const u = x * 128 + 64 * (y % 2);
        ctx.fillStyle = 'hsl(164 16% ' + (48 + random() * 11) + '%)';
        ctx.fillRect(u, y * 64, 126, 62);
        ctx.fillStyle = '#ffffff44';
        ctx.fillRect(u + 1, y * 64 + 1, 124, 2);
      }
  } else {
    ctx.fillStyle = '#494747';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 30000; i++) {
      ctx.fillStyle = ['#ffffff49', '#b9ae9748', '#17171c6a'][i % 3];
      ctx.fillRect(random() * 512, random() * 512, 1 + random() * 3, 1 + random() * 2);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({ name, map, roughness, metalness });
}
