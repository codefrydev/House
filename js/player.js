import * as T from 'three';
import { floors, plot, locate } from './building.js';
import { material, bounds } from './model.js';
import { controller, haptics } from './controller.js';
import { blocked } from './simulation.js';
export function player(c, world, ui) {
  const { scene, camera, controls, renderer } = c,
    canvas = renderer.domElement;
  const avatar = new T.Group(),
    limbs = [];
  function piece(g, color, x, y, z, parent = avatar) {
    const m = new T.Mesh(g, material(color));
    m.castShadow = true;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const skin = 0xab704c,
    hair = 0x2a201b,
    shirt = 0x285e59,
    trousers = 0x283449;
  function profile(points, tint, offset, depth, parent = avatar) {
    const g = new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      24,
    );
    const obj = piece(g, tint, 0, offset, 0, parent);
    obj.scale.z = depth;
    return obj;
  }
  profile(
    [
      [0, 0],
      [0.49, 0],
      [0.46, 0.45],
      [0.55, 1.15],
      [0.62, 1.39],
      [0.55, 1.49],
      [0.2, 1.62],
      [0, 1.62],
    ],
    shirt,
    2.65,
    0.62,
  );
  profile(
    [
      [0, 0],
      [0.46, 0.03],
      [0.47, 0.41],
      [0, 0.42],
    ],
    trousers,
    2.32,
    0.72,
  );
  piece(new T.CylinderGeometry(0.16, 0.19, 0.34), skin, 0, 4.33, 0);
  piece(new T.SphereGeometry(0.39, 22, 16), skin, 0, 4.87, -0.05).scale.set(0.86, 1.25, 1);
  piece(new T.SphereGeometry(0.404, 24, 16), hair, 0, 5.04, -0.015).scale.set(0.91, 0.96, 1.06);
  piece(new T.SphereGeometry(0.31, 16, 12), hair, 0, 4.84, 0.12).scale.set(1.04, 1.12, 0.84);
  for (const side of [-1, 1]) {
    piece(new T.SphereGeometry(0.076, 10, 8), skin, 0.33 * side, 4.84, -0.035).scale.y = 1.6;
    for (const leg of [false, true]) {
      const joint = new T.Group(),
        bend = new T.Group();
      joint.position.set(side * (leg ? 0.235 : 0.61), leg ? 2.53 : 4, 0);
      bend.position.y = leg ? -1.17 : -0.89;
      avatar.add(joint);
      joint.add(bend);
      if (leg) {
        profile(
          [
            [0, -1.31],
            [0.164, -1.21],
            [0.19, -0.79],
            [0.23, -0.24],
            [0.23, 0],
            [0, 0.18],
          ],
          trousers,
          0,
          1.15,
          joint,
        );
        profile(
          [
            [0, -1.21],
            [0.134, -1.14],
            [0.18, -0.5],
            [0.158, -0.04],
            [0, 0.1],
          ],
          trousers,
          0,
          1.16,
          bend,
        );
        piece(new T.SphereGeometry(0.21, 14, 8), 0xe9e3d5, 0, -1.19, -0.12, bend).scale.set(0.9, 0.72, 1.75);
      } else {
        piece(new T.CapsuleGeometry(0.145, 0.58), skin, 0, -0.52, 0, joint);
        piece(new T.CapsuleGeometry(0.198, 0.39), shirt, 0, -0.14, 0, joint);
        profile(
          [
            [0, -0.77],
            [0.083, -0.74],
            [0.128, -0.29],
            [0.13, 0.01],
            [0, 0.08],
          ],
          skin,
          0,
          1.1,
          bend,
        );
        piece(new T.SphereGeometry(0.12, 12, 8), skin, 0, -0.86, 0, bend).scale.set(0.72, 1.62, 1);
        joint.rotation.z = side * 0.08;
      }
      limbs.push({ joint, bend, leg, sign: leg ? side : -side });
    }
  }
  const flash = new T.SpotLight(0xffedd9, 0, 32, 0.47, 0.45, 1.25);
  scene.add(avatar, flash, flash.target);
  avatar.visible = false;
  const keys = new Set(),
    p = new T.Vector3(),
    state = { walking: false, third: false, paused: false, f: 0, yaw: 0, pitch: 0, flash: false };
  const ray = new T.Raycaster(),
    dir = new T.Vector3(),
    joy = [0, 0];
  let solids = [],
    boxes = [],
    drag,
    step = 0,
    vertical = 0;
  const poll = controller(),
    feedback = haptics();
  let stride = 0,
    colliding = false;
  function pulse(kind) {
    if (state.walking && !state.paused)
      feedback.pulse(kind, state.padIndex, document.getElementById('rumble').checked);
  }
  document.getElementById('rumble').onchange = () => {
    feedback.stop();
    pulse('switch');
  };

  let touch;
  const reset = () => {
    keys.clear();
    feedback.stop();
    joy.fill(0);
    drag = touch = null;
  };
  window.addEventListener('blur', reset);
  function refresh() {
    solids = world.entries.filter(
      (e) =>
        e.solid &&
        e.info.stage <= ui.stage &&
        !(e.info.layer === 'Structure' && ui.stage >= 12 && e.info.kind !== 'Column') &&
        e.info.kind !== 'Excavation bed',
    );
    boxes = solids.map((e) => bounds(e.m));
  }
  function floor(x, z) {
    return state.f ? floors[state.f] + 0.065 : z > plot.house ? 0.86 : 1.065;
  }
  function free(x, z, h = 5.6) {
    return (
      x > 0.7 &&
      z > 0.7 &&
      x < 37.3 &&
      z < (state.f ? plot.house : plot.depth) - 0.7 &&
      !blocked(x, z, floor(x, z), h, boxes)
    );
  }
  function start(f = 0, x = 19, z = 53, yaw = 0) {
    if (ui.stage < 5 || (f === 1 && ui.stage < 8) || (f === 2 && ui.stage < 9)) return false;
    state.f = f;
    refresh();
    let target;
    for (let i = 0; i < 1500 && !target; i++) {
      const radius = Math.sqrt(i) * 0.27,
        a = i * 2.4,
        X = x + radius * Math.cos(a),
        Z = z + radius * Math.sin(a);
      if (free(X, Z)) target = [X, floor(X, Z), Z];
    }
    if (!target) return false;
    p.set(...target);
    Object.assign(state, { walking: true, paused: false, yaw, pitch: -0.06 });
    controls.enabled = false;
    camera.fov = 72;
    camera.updateProjectionMatrix();
    reset();
    return true;
  }
  function stop() {
    state.walking = false;
    state.paused = false;
    reset();
    controls.enabled = true;
    avatar.visible = false;
    flash.intensity = 0;
    camera.fov = 42;
    camera.updateProjectionMatrix();
    document.exitPointerLock?.();
  }
  function look(dx, dy) {
    state.yaw -= dx * 0.004;
    state.pitch = T.MathUtils.clamp(state.pitch - dy * 0.004, -1.43, 1.43);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (state.walking && !state.paused) {
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.46)
        touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else drag = [e.clientX, e.clientY, e.pointerId];
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.walking || state.paused) return;
    if (document.pointerLockElement === canvas) look(e.movementX, e.movementY);
    else if (e.pointerId === touch?.id) {
      joy[0] = T.MathUtils.clamp((e.clientX - touch.x) / 42, -1, 1);
      joy[1] = T.MathUtils.clamp((e.clientY - touch.y) / 42, -1, 1);
    } else if (drag && drag[2] === e.pointerId) {
      look(e.clientX - drag[0], e.clientY - drag[1]);
      drag = [e.clientX, e.clientY, e.pointerId];
    }
  });
  canvas.addEventListener('dblclick', () => {
    if (state.walking && !state.paused && !matchMedia('(pointer:coarse)').matches)
      canvas.requestPointerLock?.()?.catch(() => {});
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(k, (e) => {
      if (touch?.id === e.pointerId) {
        touch = null;
        joy.fill(0);
      }
      if (drag?.[2] === e.pointerId) drag = null;
    });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('keydown', (e) => {
    if (!state.walking) return;
    if (!e.repeat) ui.key(e.code);
    if (!state.paused) keys.add(e.code);
  });
  function update(dt) {
    let pads;
    try {
      pads = navigator.getGamepads?.();
    } catch {
      /* Embedded browsers may disable gamepads. */
    }
    const pad = poll(pads);
    state.padIndex = pad.index;
    if (state.connected !== pad.connected) {
      state.connected = pad.connected;
      document.getElementById('gamepad').textContent = pad.connected
        ? 'Controller connected · controls'
        : 'PS5 controller & touch';
    }
    if (pad.disconnected && state.walking && !state.paused) ui.key('Escape');
    if (pad.pressed.includes(9)) ui.key(state.walking ? 'Escape' : 'Start');
    else if (state.walking) {
      if (state.paused && pad.pressed.includes(8)) ui.key('Exit');
      else
        for (const [i, k] of [
          [0, 'KeyE'],
          [1, 'Crouch'],
          [2, 'KeyF'],
          [3, 'KeyV'],
          [12, 'KeyM'],
          [5, 'KeyX'],
          [4, 'KeyL'],
          [13, 'KeyB'],
          [14, 'BracketLeft'],
          [15, 'BracketRight'],
        ])
          if (pad.pressed.includes(i)) ui.key(k);
    }
    if (!state.walking) {
      controls.update();
      return;
    }
    if (state.paused) return;
    look(pad.look[0] * dt * 650, pad.look[1] * dt * 490);
    const crouch = keys.has('KeyC') || state.crouch;
    const dx = +keys.has('KeyD') - keys.has('KeyA') + joy[0] + pad.move[0],
      dz = +keys.has('KeyS') - keys.has('KeyW') + joy[1] + pad.move[1];
    const speed =
      (dt * (crouch ? 3 : pad.run || keys.has('ShiftLeft') ? 10 : 5.6)) / Math.max(1, Math.hypot(dx, dz));
    const a = state.yaw,
      h = crouch ? 3.55 : 5.6;
    const x = p.x + speed * (dx * Math.cos(a) + dz * Math.sin(a)),
      z = p.z + speed * (dz * Math.cos(a) - dx * Math.sin(a));
    const lastX = p.x,
      lastZ = p.z;
    if (free(x, p.z, h)) p.x = x;
    if (free(p.x, z, h)) p.z = z;
    const travel = Math.hypot(p.x - lastX, p.z - lastZ);
    const hit = Math.hypot(dx, dz) > 0.3 && travel < 0.0001 && dt > 0;
    if (hit && !colliding) pulse('impact');
    colliding = hit;
    stride += travel;
    if (stride >= 2.4) {
      stride %= 2.4;
      pulse('step');
    }
    vertical -= 32 * dt;
    p.y += vertical * dt;
    if (p.y <= floor(p.x, p.z)) {
      p.y = floor(p.x, p.z);
      vertical = 0;
    }
    avatar.position.copy(p);
    avatar.rotation.y = a;
    if (crouch) avatar.position.y -= 1.18;
    avatar.visible = state.third;
    step += travel * 1.45;
    for (const { joint, bend, leg, sign } of limbs) {
      const swing = dx || dz ? sign * Math.sin(step) : 0;
      joint.rotation.x = swing * (crouch ? 0.18 : 0.4) + (leg && crouch ? 1.05 : 0);
      bend.rotation.x = leg
        ? crouch
          ? -2.1
          : -Math.max(0, sign * Math.cos(step)) * (dx || dz ? 0.52 : 0)
        : 0.17 + 0.14 * Math.abs(swing);
    }
    camera.rotation.set(state.pitch, a, 0, 'YXZ');
    camera.position.copy(p);
    camera.position.y += crouch ? 3.1 : 5.1;
    camera.getWorldDirection(dir);
    flash.position.copy(camera.position);
    flash.target.position.copy(camera.position).add(dir);
    flash.intensity = state.flash ? 64 : 0;
    if (state.third) {
      const back = dir.clone().negate();
      back.y += 0.22;
      back.normalize();
      ray.set(camera.position, back);
      ray.far = 6.7;
      const hit = ray.intersectObjects(
        solids.map((e) => e.m),
        false,
      )[0];
      const dist = hit ? Math.max(0.05, hit.distance - 0.3) : 6.5;
      camera.position.addScaledVector(back, dist);
      avatar.visible = dist > 1;
    }
    state.room = locate(state.f, p.x, p.z);
  }
  return {
    pulse,
    state,
    p,
    start,
    stop,
    refresh,
    free,
    update,
    reset,
    save: () => [state.f, p.x, p.z, state.yaw],
  };
}
