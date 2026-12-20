import { schedules } from './coordination.js';
import { effects } from './effects.js';
import { finish } from './finishes.js';
import * as T from 'three';
import { plot, rooms, floors, stages, scenarios, palette } from './building.js';
import { initial, scenario, tick, active, styles, lamp, powered, blocked } from './simulation.js';
import { model, material, visible, bounds, lamps } from './model.js';
import { player } from './player.js';
import { audit, records, csv, checklist, drawing, exporter, quantities } from './review.js';
import { mount, $ } from './ui.js';
const V = T.Vector3;
export function studio(c) {
  const {
    scene,
    renderer,
    camera,
    controls,
    services,
    roofGroup,
    floor2Group,
    columnsGroup,
    dirLight,
    hemi,
    fillLight,
  } = c;
  const w = model(c),
    issues = audit(c, w),
    files = exporter(c, w);
  const finishFrame = finish(c, w),
    fx = effects(c, w);
  dirLight.target.position.set(19, 0, 30);
  scene.add(dirLight.target);
  mount(w, issues);
  let prefs = {};
  try {
    prefs = JSON.parse(localStorage.getItem('house-v2')) || {};
  } catch {}
  let sim = prefs.sim || initial(),
    site = prefs.site || {},
    timer,
    tab = 0,
    transparent = false,
    separated = false,
    isolated = false,
    trace = false,
    coverage = false,
    selected,
    playback,
    flushes = {},
    sound;
  // A pending flush must not turn into permanent water use on reload.
  for (const d of services.devices) if (d.kind === 'WC') delete sim.on[d.id];
  const ui = { stage: 16, key };
  const hero = player(c, w, ui),
    state = hero.state;
  const byId = new Map(w.entries.map((e) => [e.info.id, e]));
  const curtainMat = material(0xb3bec2, { transparent: true, opacity: 0.12, depthWrite: false });
  const selectedMat = new T.MeshBasicMaterial({
    color: 0x00ffe1,
    depthTest: false,
    transparent: true,
    opacity: 0.95,
  });

  const layerChecks = [...document.querySelectorAll('[data-layer]')];
  const sky = new T.Color(0xdce4df),
    night = new T.Color(0x0e1926);
  const on = (id, fn) => ($(id).onclick = fn);
  function msg(text) {
    $('message').textContent = text;
    clearTimeout(timer);
    timer = setTimeout(() => ($('message').textContent = ''), 2800);
  }
  function toggle(k, v) {
    const el = $('toggle-' + k);
    if (el.checked !== v) {
      el.checked = v;
      el.onchange({ target: el });
    }
  }
  function menu(open) {
    $('orb').setAttribute('aria-expanded', String(open));
    $('nav').hidden = !open;
    if (open) {
      fold(false);
      if (!document.body.classList.contains('ui-hidden')) c.toggleUI();
    }
  }
  function fold(open) {
    $('studio').hidden = !open;
    if (open) menu(false);
  }
  function gameUI() {
    document.body.classList.toggle('playing', state.walking);
    document.body.classList.toggle('paused', state.paused);
    $('actions').hidden = !state.paused;
    if (state.walking) {
      fold(false);
      menu(false);
      document.activeElement?.blur();
      $('orb').setAttribute('aria-label', state.paused ? 'Resume walk' : 'Pause walk');
    } else $('orb').setAttribute('aria-label', 'House menu');
  }
  on('orb', () => (state.walking ? key('Escape') : menu($('nav').hidden)));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !state.walking) {
      if (!document.body.classList.contains('ui-hidden')) c.toggleUI();
      else if (!$('nav').hidden) menu(false);
      else fold(false);
    }
  });
  renderer.domElement.addEventListener('pointerdown', () => menu(false));
  function save() {
    try {
      localStorage.setItem(
        'house-v2',
        JSON.stringify({
          site,
          sim,
          appearance: $('appearance').value,
          quality: $('quality').value,
          rumble: $('rumble').checked,
          sound: $('sound').checked,
          walk: state.walking ? hero.save() : prefs.walk,
        }),
      );
    } catch {}
  }
  window.addEventListener('pagehide', save);
  for (const el of document.querySelectorAll('[data-site]')) {
    el.value = site[el.dataset.site] || '';
    el.onchange = () => {
      site[el.dataset.site] = el.value;
      save();
    };
  }
  const board = new T.GridHelper(60, 30, 0x68867c, 0x9caba6);
  board.position.set(19, -0.15, 30);
  scene.add(board);
  const line = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(
      [
        [0, 0],
        [38, 0],
        [38, plot.depth],
        [0, plot.depth],
      ].map(([x, z]) => new V(x, 0, z)),
    ),
    new T.LineBasicMaterial({ color: 0x354e42 }),
  );
  scene.add(line);
  const marker = new T.Box3Helper(new T.Box3(), 0xff6743);
  scene.add(marker);
  marker.visible = false;
  const lightPool = Array.from({ length: 8 }, () => new T.PointLight(0xffc280, 0, 14, 1.5));
  scene.add(...lightPool);
  const circles = w.lights.map((e) => {
    const m = new T.Mesh(
      new T.CircleGeometry(4.6, 32),
      new T.MeshBasicMaterial({ color: 0xffb237, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.copy(e.m.position);
    m.position.y = floors[e.info.f] + 0.21;
    m.visible = false;
    scene.add(m);
    return m;
  });
  const drops = new Float32Array(1800);
  for (let i = 0; i < drops.length; i += 3) {
    drops[i] = ((i * 7.75) % 50) - 6;
    drops[i + 1] = (i * 7.13) % 35;
    drops[i + 2] = ((i * 2.47) % 72) - 6;
  }
  const rain = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(drops, 3)),
    new T.PointsMaterial({ color: 0x89bdeb, size: 0.13 }),
  );
  scene.add(rain);
  const flows = w.routes.map((e) => {
    const m = new T.Mesh(
      new T.SphereGeometry(0.145, 6, 5),
      new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }),
    );
    m.renderOrder = 12;
    scene.add(m);
    return { m, e, path: new T.CurvePath() };
  });
  for (const { e, path } of flows) {
    const pts = e.route.points.map((p) => new V(...p));
    pts.slice(1).forEach((p, i) => path.add(new T.LineCurve3(pts[i], p)));
  }
  const streams = services.devices
    .filter((d) => ['Shower', 'Basin', 'Sink', 'Garden tap'].includes(d.kind))
    .map((d) => {
      const shower = d.kind === 'Shower';
      const h = shower ? 6.53 : d.kind === 'Basin' ? 0.91 : d.kind === 'Sink' ? 1.31 : 0.78;
      const m = new T.Group();
      const jets = shower ? 18 : 1;
      const water = material(0xade3ef, {
        transparent: true,
        opacity: 0.65,
        roughness: 0.1,
        depthWrite: false,
      });
      const tube = new T.CylinderGeometry(shower ? 0.009 : 0.027, shower ? 0.012 : 0.036, h, 6);
      for (let i = 0; i < jets; i++) {
        const jet = new T.Mesh(tube, water);
        const t = i * 2.4,
          r = 0.058 * Math.sqrt(i);
        jet.position.set(r * Math.sin(t) * 1.6, -h / 2, r * Math.cos(t) * 1.6);
        jet.rotation.set(-jet.position.z * 0.12, 0, jet.position.x * 0.12);
        m.add(jet);
      }
      m.position.set(...d.pos);
      m.position.y += shower ? -0.055 : d.kind === 'Sink' ? 0.72 : 0.77;
      scene.add(m);
      return { d, m };
    });
  for (const k of ['dims', 'labels', 'openings-dims', 'swings']) toggle(k, false);
  $('destination').value = 17;
  $('appearance').value = prefs.appearance || 'Realistic';
  $('quality').value = prefs.quality || (innerWidth < 760 ? 'Low' : 'Medium');
  $('rumble').checked = prefs.rumble ?? true;
  $('rumble').addEventListener('change', save);
  $('sound').checked = !!prefs.sound;
  function quality() {
    const q = $('quality').selectedIndex;
    renderer.shadowMap.enabled = q > 0;
    renderer.setPixelRatio(Math.min(devicePixelRatio, [0.85, 1.25, 2][q]));
    lightPool.forEach((l, i) => (l.visible = i < [2, 5, 8][q]));
  }
  $('quality').onchange = quality;
  quality();
  function refresh() {
    const stage = ui.stage,
      building = tab === 1,
      engineering = tab === 2 && !state.walking;
    const exposed = engineering || (building && (!state.walking || stage < 13)) || transparent;
    const layers = new Set(layerChecks.filter((el) => el.checked).map((el) => el.dataset.layer));
    board.visible = line.visible = building && stage < 6;
    columnsGroup.visible = exposed || $('view-mode').value === 'xray';
    c.f2FrameGroup.visible = floor2Group.visible;
    const gap = separated ? 6 : 0;
    floor2Group.position.y = c.f2FrameGroup.position.y = gap;
    roofGroup.position.y = (floor2Group.visible ? 9.9 : 0) + gap * 2;
    const paths = [...(selected?.device?.paths || [selected?.info.kind])];
    const selectedDevice = selected?.device;
    const related = new Set([
      selectedDevice?.switch,
      selectedDevice?.circuit ? 'Distribution ' + Math.min(1, selectedDevice.f) : null,
    ]);
    if (selectedDevice?.kind === 'Switch')
      for (const d of services.devices.filter((d) => d.switch === selectedDevice.id)) {
        related.add(d.id);
        paths.push(...d.paths.filter((p) => !paths.includes(p)));
      }
    const legacy = $('view-mode').value;
    for (const e of w.entries) {
      const { m, info: i, route } = e;
      let show = i.stage <= stage && (!engineering || layers.has(i.layer));
      if (i.layer === 'Rebar') show &&= exposed;
      if (route || palette[i.layer]) show &&= exposed || (trace && paths.includes(i.kind));
      if (i.layer === 'Furniture') show &&= $('toggle-furniture').checked && legacy !== 'xray';
      if (i.layer === 'Joinery') show &&= $('toggle-doors').checked;
      if (isolated && engineering)
        show &&= e === selected || paths.includes(i.kind) || (related.has(i.action) && !!i.action);
      if (i.kind === 'Excavation bed' && stage > 4 && !engineering) show = false;
      m.visible = show;
      const highlight = trace && ((route && paths.includes(i.kind)) || (i.action && related.has(i.action)));
      m.renderOrder = highlight ? 10 : 0;
      if (highlight) m.material = selectedMat;
      else if (transparent && ['Masonry', 'Slabs', 'Joinery', 'Furniture', 'Structure'].includes(i.layer))
        m.material = curtainMat;
      else if (legacy === 'realistic' || !c.originalMaterials.has(m)) m.material = e.mat;
    }
    scene.updateMatrixWorld(true);
    hero.refresh();
    $('progress').textContent = stage + ' / 16 · ' + stages[stage - 1];
    $('stage').value = stage;
    $('eligible').textContent =
      stage < 5
        ? 'Walking unlocks when the base is present.'
        : 'Available · Ground' + (stage >= 8 ? ' / Upper' : '') + (stage >= 9 ? ' / Terrace' : '');
    $('visit').disabled = stage < 5;
    $('walk').disabled = stage < 5;
    $('walk').textContent = state.walking ? 'Exit walk' : 'Walk inside';
    $('game').hidden = !state.walking;
    $('inspector').hidden = tab === 1 || (tab === 0 && !selected);
    $('xray').textContent = transparent ? 'Solid walls' : 'Transparent';
    $('explode').textContent = separated ? 'Stack floors' : 'Separate floors';
    $('only').textContent = isolated ? 'End isolation' : 'Isolate selection';
    $('coverage').textContent = coverage ? 'Hide footprints' : 'Show light footprints';
    $('clock').textContent = String(sim.hour).padStart(2, '0') + ':00';
    $('hour').value = sim.hour;
    $('scenario').value = scenarios.indexOf(sim.scenario);
  }
  function shell(f, roof) {
    toggle('floor2', f);
    toggle('roof', roof);
  }
  function overview(exterior = false) {
    shell(exterior, exterior);
    c.setCamera(exterior ? [61, 36, 112] : [41, 78, 91], [innerWidth > 740 ? 9 : 19, exterior ? 10 : 4, 30]);
    if (innerWidth < 740) {
      camera.position.sub(controls.target).multiplyScalar(1.6).add(controls.target);
      controls.update();
    }
  }
  function leave() {
    if (state.walking) {
      prefs.walk = hero.save();
      hero.stop();
      save();
    }
    gameUI();
    fold(true);
  }
  function show(index, keep = false) {
    clearInterval(playback);
    playback = null;
    $('play').textContent = 'Play construction';
    menu(false);
    if (!keep) leave();
    if (!keep) {
      for (const cb of layerChecks) cb.checked = true;
    }
    tab = index;
    marker.visible = false;
    separated = isolated = trace = coverage = false;
    transparent = index === 2;
    if (!keep) ui.stage = index === 1 ? 1 : 16;
    $('slice').value = 40;
    c.clipPlane.constant = 40;
    document.querySelectorAll('[data-tab]').forEach((el, i) => {
      el.classList.toggle('active', i === tab);
      $('tab' + i).hidden = i !== tab;
      if (i === tab) $('title').textContent = el.textContent;
    });
    if (!state.walking) {
      if (index === 0) overview();
      else if (index !== 3) {
        overview(true);
        c.setCamera([55, 56, 93], [10, 7, 28]);
      }
    }
    if ((index === 2 || index === 3) && !selected) select(w.lights.find((e) => e.device.room === 'R18'));
    refresh();
  }
  function enter(f, x, z, yaw = 0, third = false) {
    if (c.measuring()) $('btn-measure').click();
    if (!$('view-mode').value.startsWith('real')) {
      $('view-mode').value = 'realistic';
      c.applyViewMode();
    }
    if (!document.body.classList.contains('ui-hidden')) c.toggleUI();
    for (const k of ['dims', 'labels', 'openings-dims', 'swings']) toggle(k, false);
    for (const k of ['furniture', 'doors']) toggle(k, true);
    separated = isolated = transparent = trace = false;
    marker.visible = false;
    layerChecks.forEach((el) => (el.checked = true));
    $('wall-height').value = 100;
    $('wall-height').dispatchEvent(new Event('input'));
    c.clipPlane.constant = 40;
    shell(true, true);
    refresh();
    if (!hero.start(f, x, z, yaw)) return msg('No accessible floor here at this stage.');
    state.third = third;
    fold(false);
    refresh();
    $('mini').hidden = true;
    hud = 0;
    gameUI();
  }
  function visit(third) {
    const r = rooms[+$('destination').value];
    const bath = r.name.includes('bath');
    if (r.name.startsWith('Kitchen')) {
      enter(r.f, ...r.spawn, r.name === 'Kitchen 2' ? 1.32 : -1.49, third);
      state.pitch = -0.46;
      return;
    }
    enter(r.f, ...r.spawn, bath ? (r.name === 'East bath' ? 2.17 : -2.17) : 0, third);
    if (bath) state.pitch = -0.47;
  }
  for (const el of document.querySelectorAll('[data-tab]')) el.onclick = () => show(+el.dataset.tab);
  on('tools', () => {
    menu(false);
    fold(false);
    c.toggleUI();
  });
  on('fold', () => fold(false));
  on('overview', () => {
    leave();
    overview();
    refresh();
  });
  on('exterior', () => {
    leave();
    overview(true);
    refresh();
  });
  on('first', () => visit(false));
  on('third', () => visit(true));
  on('resume', () => (prefs.walk ? enter(...prefs.walk) : msg('Walk first to save your position.')));
  on('plan', () => $('btn-blueprint').click());
  on('estimate', () => $('btn-cost').click());
  on('walk', () => {
    if (state.walking) {
      leave();
      overview(tab !== 0);
      refresh();
    } else enter(0, 19, tab === 1 ? 42 : 53);
  });
  on('visit', () => enter(0, 19, 42));
  on('clear', () => {
    localStorage.removeItem('house-v2');
    window.removeEventListener('pagehide', save);
    location.reload();
  });
  function stage(n) {
    ui.stage = Math.max(1, Math.min(16, n));
    if (state.walking && ui.stage < [5, 8, 9][state.f]) {
      leave();
      overview(true);
    }
    refresh();
    if (state.walking && !hero.free(hero.p.x, hero.p.z)) enter(0, 19, 42);
  }
  $('stage').oninput = (e) => stage(+e.target.value);
  on('next', () => stage(ui.stage + 1));
  on('back', () => stage(ui.stage - 1));
  on('play', () => {
    if (playback) {
      clearInterval(playback);
      playback = null;
      $('play').textContent = 'Play construction';
      return;
    }
    if (ui.stage === 16) stage(1);
    $('play').textContent = 'Pause construction';
    playback = setInterval(() => {
      if (!state.paused) stage(ui.stage + 1);
      if (ui.stage === 16) $('play').click();
    }, 2000);
  });
  for (const el of layerChecks) el.onchange = refresh;
  for (const el of document.querySelectorAll('.controls-panel input,.controls-panel select'))
    el.addEventListener('change', refresh);
  $('view-floor2').addEventListener('click', refresh);
  on('xray', () => {
    transparent = !transparent;
    refresh();
  });
  on('explode', () => {
    if (state.walking) return msg('Exit walk first');
    separated = !separated;
    refresh();
  });
  on('all', () => {
    layerChecks.forEach((el) => (el.checked = true));
    isolated = trace = false;
    marker.visible = false;
    refresh();
  });
  on('only', () => {
    if (!selected) return msg('Select a component first');
    isolated = !isolated;
    refresh();
  });
  $('slice').oninput = (e) => {
    c.clipPlane.constant = +e.target.value;
  };
  $('issue').onchange = () => {
    const i = issues[+$('issue').value];
    $('finding').textContent =
      i.priority +
      ' · ' +
      i.evidence +
      ' — ' +
      i.next +
      (i.requestedInputs ? ' · Needed from owner — ' + i.requestedInputs : '');
  };
  $('issue').onchange();
  on('focus', () => {
    const e = byId.get(issues[+$('issue').value].id);
    select(e);
    trace = true;
    refresh();
    marker.box.copy(bounds(e.m));
    marker.visible = true;
    const p = marker.box.getCenter(new V());
    c.setCamera(
      p
        .clone()
        .add(new V(10, 14, 20))
        .toArray(),
      p.toArray(),
    );
  });
  const sheets = ['Frame', 'Water', 'Electrical', 'Ceiling', 'Elevation', 'Section'];
  on('svg', () =>
    files.send(drawing(w, sheets[+$('sheet').value], +$('sheetFloor').value), 'review.svg', 'image/svg+xml'),
  );
  for (const el of document.querySelectorAll('[data-file]'))
    el.onclick = async () => {
      const type = el.dataset.file;
      try {
        if (type.includes('CSV')) {
          const { pads, edges, circuits, falls } = schedules(records(c, w, issues, sim, site));
          const list = {
            'Pads CSV': pads,
            'Edges CSV': edges,
            'Circuits CSV': circuits,
            'Falls CSV': falls,
            'Review CSV': issues,
            'Devices CSV': services.devices,
            'Rooms CSV': checklist(c, w),
            'Quantities CSV': quantities(c),
          }[type];
          files.send(csv(list), type.split(' ')[0] + '.csv', 'text/csv');
        } else if (type === 'Model JSON')
          files.send(
            JSON.stringify(records(c, w, issues, sim, site), null, 2),
            'house.json',
            'application/json',
          );
        else await files.geometry(type === 'Services STL' ? 'services' : type.toLowerCase());
      } catch (err) {
        console.error(err);
        msg('Export failed · ' + err.message);
      }
    };
  const options = [...w.items.values()].sort((a, b) => Number(!!b.device) - Number(!!a.device));
  for (const e of options) {
    const r = rooms.find((r) => r.id === e.info.room);
    $('device').add(
      new Option(
        ['G', 'U', 'T'][e.info.f] + ' · ' + r.name + ' · ' + e.info.kind + ' / ' + e.info.action,
        e.info.id,
      ),
    );
  }
  $('device').onchange = () => {
    select(byId.get($('device').value));
    refresh();
  };
  function select(e) {
    if (!e) return;
    if (w.items.get(e.info.action)?.device) e = w.items.get(e.info.action);
    selected = e;
    trace = false;
    $('device').value = e.info.id;
    const d = e.device,
      i = e.info;
    $('inspector').hidden = false;
    $('lamp').hidden = !d?.style;
    $('isolate').hidden = !d || d.kind === 'Floor drain';
    $('trace').hidden = !d && !e.route;
    $('use').disabled =
      d?.kind === 'Floor drain' ||
      (!d &&
        i.kind !== 'Valve' &&
        !w.motors.some((m) => m.e.info.action === i.action) &&
        !['Tank', 'Cistern'].includes(i.action));
    if (d?.style) {
      const cfg = lamp(sim, d);
      for (const k of ['dim', 'style', 'temp']) $(k).value = cfg[k];
    }
    spec();
  }
  function spec() {
    if (!selected) return;
    const { device: d, info: i } = selected;
    const cfg = d?.style ? lamp(sim, d) : null;
    $('spec').textContent =
      i.kind +
      ' · ' +
      i.id +
      ' · ' +
      (selected.route
        ? selected.route.feet.toFixed(1) + ' ft'
        : i.pos.map((x) => x.toFixed(1)).join(', ') + ' ft') +
      (d?.circuit ? ' · ' + d.circuit + (powered(sim, d) ? '' : ' disconnected') : '') +
      (d?.switch ? ' · ' + d.switch : '') +
      (cfg ? ' · ' + styles[cfg.style][0] + ' W · ' + cfg.dim + '%' : '') +
      (d?.hot ? ' · hot & cold' : '') +
      (d?.branch ? ' · ' + (sim.closed[d.branch] ? 'valve closed' : 'valve open') : '') +
      (i.action === 'Tank' ? ' · ' + Math.round(sim.tank) + '%' : '');
    $('use').textContent =
      i.kind === 'Valve'
        ? sim.closed[i.action.split(' ')[0]]
          ? 'Open valve'
          : 'Close valve'
        : d?.kind === 'Floor drain'
          ? 'Passive drain'
          : d
            ? d.id === sim.failed
              ? 'Replace failed lamp'
              : d.kind === 'Switch'
                ? 'Switch room'
                : active(sim, d)
                  ? 'Turn off'
                  : 'Turn on'
            : 'Operate';
    if (d)
      $('isolate').textContent = d.branch
        ? sim.closed[d.branch]
          ? 'Open valve'
          : 'Close valve'
        : sim.off[d.circuit]
          ? 'Restore circuit'
          : 'Isolate circuit';
  }
  function operate(e) {
    if (!e || state.paused) return;
    const parent = w.items.get(e.info.action);
    if (parent?.device) e = parent;
    const { device: d, info: i } = e;
    if (d?.kind === 'Floor drain') return msg('Passive drain · select Trace to view discharge');
    if (e.route) return;
    if (ui.stage < i.stage) return msg('Unavailable in this stage');
    const fault = (d?.circuit && !powered(sim, d)) || (d?.branch && (sim.closed[d.branch] || sim.tank <= 0));
    hero.pulse(fault ? 'fault' : d?.kind === 'WC' ? 'flush' : d?.branch ? 'water' : d ? 'switch' : 'door');
    if ($('sound').checked) {
      sound ??= new AudioContext();
      const osc = sound.createOscillator(),
        g = sound.createGain();
      g.gain.value = 0.03;
      osc.connect(g).connect(sound.destination);
      osc.start();
      osc.stop(sound.currentTime + 0.055);
    }
    if (i.kind === 'Valve') {
      const branch = i.action.split(' ')[0];
      sim.closed[branch] = !sim.closed[branch];
    } else if (d) {
      if (d.kind === 'Switch') {
        const list = services.devices.filter((a) => a.switch === d.id),
          v = !list.some((a) => active(sim, a));
        list.forEach((a) => {
          sim.on[a.id] = v;
          if (v && lamp(sim, a).dim === 0) sim.lamps[a.id].dim = 85;
        });
        sim.on[d.id] = v;
      } else if (sim.failed === d.id) {
        sim.failed = '';
        sim.on[d.id] = true;
        msg('Lamp replaced');
      } else {
        sim.on[d.id] = !active(sim, d);
        if (d.style && sim.on[d.id] && lamp(sim, d).dim === 0) sim.lamps[d.id].dim = 85;
        if (d.kind === 'WC') {
          sim.on[d.id] = !fault;
          flushes[d.id] = sim.elapsed + 3;
        }
        if (d.circuit && !powered(sim, d)) msg('Circuit unavailable');
        if (d.branch && (sim.closed[d.branch] || sim.tank <= 0)) msg('No supply');
      }
    } else if (i.action === 'Tank' || i.action === 'Cistern')
      msg('Overhead tank · ' + Math.round(sim.tank) + '%');
    else if (i.action?.startsWith('Distribution')) {
      show(3);
      select(w.lights.find((e) => e.info.f === i.f));
      msg('Select a device to isolate its circuit');
    } else if (i.action) sim.on[i.action] = !(sim.on[i.action] ?? defaultOpen(i.action));
    if (d && d.kind !== 'Switch' && !d.style) msg(d.kind + ' · ' + (active(sim, d) ? 'on' : 'off'));
    if (selected === e) spec();
    save();
  }
  on('use', () => operate(selected));
  on('trace', () => {
    trace = !trace;
    transparent = trace;
    if (trace && !state.walking) shell(true, true);
    refresh();
  });
  on('isolate', () => {
    const d = selected.device;
    if (d.branch) sim.closed[d.branch] = !sim.closed[d.branch];
    else sim.off[d.circuit] = !sim.off[d.circuit];
    spec();
    save();
  });
  for (const k of ['dim', 'style', 'temp'])
    $(k).oninput = () => {
      const d = selected.device;
      sim.lamps[d.id] = { style: $('style').value, dim: +$('dim').value, temp: +$('temp').value };
      if (sim.failed === d.id) sim.failed = '';
      spec();
      save();
    };
  function hour(n) {
    sim.hour = n;
    refresh();
  }
  $('hour').oninput = (e) => hour(+e.target.value);
  on('day', () => hour(12));
  on('night', () => hour(22));
  on('coverage', () => {
    coverage = !coverage;
    refresh();
    msg('Illustrative footprint only · no lux calculation');
  });
  for (const id of ['allLights', 'dark'])
    on(id, () => {
      w.lights.forEach((e) => (sim.on[e.device.id] = id === 'allLights'));
      spec();
    });
  function run(n) {
    sim = scenario(n);
    flushes = {};
    show(3);
    overview();
    const instructions = [
      'Hob and basin running',
      'Compare lighting after dark',
      'Only backup circuits remain powered',
      'Replace the foyer lamp',
      'Storage depletes until supply stops',
      'Pump disabled with tap open',
      'Kitchen 2 leak · isolate the valve',
      'Follow the runoff to collection',
      'Inspect concealed services',
      'Inspect rough-in',
      'Check furniture and passages',
      'Enter through the front door',
    ];
    $('result').textContent = instructions[n];
    const focus = [
      'R5-Basin',
      'R18-Ceiling',
      'R18-Ceiling',
      'R18-Ceiling',
      'R13-Sink',
      'R19-Pump',
      'R13-Sink',
      'Roof runoff',
    ][n];
    if (focus) select(w.items.get(focus));
    if (n === 6 || n === 7) {
      trace = true;
      transparent = true;
      overview(true);
    }
    if (n === 8) show(2);
    if (n === 9) {
      show(1);
      stage(10);
    }
    if (n >= 10) enter(0, 19, n === 11 ? 53 : 31, 0, n === 10);
    refresh();
    save();
  }
  on('run', () => run(+$('scenario').value));
  on('reset', () => {
    sim = initial();
    flushes = {};
    show(3);
    overview();
    select(w.items.get('R18-Ceiling'));
    $('result').textContent = 'Systems reset';
    refresh();
    save();
  });
  function key(k) {
    if (k === 'Start') {
      visit(false);
      return;
    }
    if (k === 'Exit') {
      $('walk').click();
      return;
    }
    if (k === 'Escape') {
      state.paused = !state.paused;
      hero.reset();
      document.exitPointerLock?.();
      gameUI();
      return;
    }
    if (state.paused) return;
    if (k === 'Crouch') state.crouch = !state.crouch;
    if (k === 'KeyV') state.third = !state.third;
    if (k === 'KeyE') {
      proximity();
      operate(nearest);
    }
    if (k === 'KeyL') operate(w.items.get(state.room?.id + '-Switch'));
    if (['KeyB', 'BracketLeft', 'BracketRight'].includes(k)) {
      proximity();
      const e = nearest?.device?.style
        ? nearest
        : w.lights.find((a) => a.device.room === state.room?.id && visible(a.m));
      if (!e || ui.stage < 13) return;
      const d = e.device,
        cfg = { ...lamp(sim, d) };
      if (k === 'KeyB') {
        const choices = d.kind === 'Ceiling' ? ['Downlight', 'Spot', 'Pendant'] : ['Sconce', 'Spot'];
        cfg.style = choices[(choices.indexOf(cfg.style) + 1) % choices.length];
        if (sim.failed === d.id) sim.failed = '';
      } else cfg.dim = T.MathUtils.clamp(cfg.dim + (k === 'BracketLeft' ? -15 : 15), 5, 100);
      sim.lamps[d.id] = cfg;
      sim.on[d.id] = true;
      hero.pulse(powered(sim, d) ? 'switch' : 'fault');
      save();
    }
    if (k === 'KeyF') {
      state.flash = !state.flash;
      hero.pulse('switch');
    }
    if (k === 'KeyX') {
      transparent = !transparent;
      refresh();
    }
    if (k === 'KeyM') $('mini').hidden = !$('mini').hidden;
  }
  for (const [id, k] of Object.entries({
    roomSwitch: 'KeyL',
    changeBulb: 'KeyB',
    near: 'KeyE',
    camera: 'KeyV',
    pause: 'Escape',
    torch: 'KeyF',
    map: 'KeyM',
    duck: 'Crouch',
    endWalk: 'Exit',
  }))
    on(id, () => {
      if (state.paused && k !== 'Exit' && k !== 'Escape') key('Escape');
      key(k);
    });

  const mini = $('mini').getContext('2d');
  function map() {
    mini.clearRect(0, 0, 190, 300);
    mini.fillStyle = '#c6d7cb';
    for (const e of w.entries) {
      if (!e.solid || !visible(e.m) || e.info.f !== state.f || e.info.layer === 'Slabs') continue;
      const { min: a, max: b } = e.box;
      if (a.y > hero.p.y + 4) continue;
      mini.fillRect(a.x * 5, a.z * 5, Math.max(1, (b.x - a.x) * 5), Math.max(1, (b.z - a.z) * 5));
    }
    mini.save();
    mini.translate(hero.p.x * 5, hero.p.z * 5);
    mini.rotate(-state.yaw);
    mini.fillStyle = '#ff9949';
    mini.beginPath();
    mini.moveTo(0, -10);
    mini.lineTo(6, 6);
    mini.lineTo(-6, 6);
    mini.fill();
    mini.restore();
  }
  const ray = new T.Raycaster(),
    meshes = w.entries.map((e) => e.m);
  let down, nearest;
  renderer.domElement.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (state.paused || !down || c.measuring() || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
      return;
    ray.setFromCamera(
      document.pointerLockElement
        ? { x: 0, y: 0 }
        : { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 },
      camera,
    );
    const hits = ray
      .intersectObjects(meshes, false)
      .filter((h) => visible(h.object) && h.point.y < c.clipPlane.constant);
    const target =
      hits.find((h) => state.walking || !transparent || byId.get(h.object.name)?.info.action) || hits[0];
    if (!target) return;
    const ent = byId.get(target.object.name);
    if (state.walking) {
      if (ent.info.action && reachable(ent, target.point)) operate(ent);
      else if (document.pointerLockElement) key('KeyE');
      return;
    }
    if (ent.info.action || tab === 2) {
      select(ent);
      fold(true);
      refresh();
    }
  });
  const walls = w.entries.filter((e) => ['Wall', 'Door'].includes(e.info.kind));
  function reachable(e, point) {
    const eye = hero.p.clone();
    eye.y += state.crouch ? 3 : 5;
    const delta = point.clone().sub(eye),
      dist = delta.length();
    if (dist > 8 || e.info.f !== state.f) return false;
    ray.set(eye, delta.normalize());
    ray.far = dist - 0.13;
    const blocked = ray.intersectObjects(
      walls.filter((b) => b !== e && visible(b.m)).map((b) => b.m),
      false,
    ).length;
    ray.far = Infinity;
    return !blocked;
  }
  function proximity() {
    let best = 7;
    nearest = null;
    const eye = hero.p.clone();
    eye.y += state.crouch ? 3 : 5;
    ray.setFromCamera({ x: 0, y: 0 }, camera);
    const hit = ray
      .intersectObjects(meshes, false)
      .find((a) => visible(a.object) && a.point.y < c.clipPlane.constant);
    const aimed = hit && byId.get(hit.object.name);
    if (aimed?.info.action && reachable(aimed, hit.point)) {
      nearest = w.items.get(aimed.info.action) || aimed;
      best = -1;
    }
    const gaze = camera.getWorldDirection(new V());
    for (const e of options) {
      if (best < 0) break;
      if (
        e.device?.kind === 'Floor drain' ||
        !visible(e.m) ||
        e.info.f !== state.f ||
        e.route ||
        (!e.device &&
          !w.motors.some((a) => a.e === e) &&
          !e.info.action?.startsWith('Distribution') &&
          e.info.action !== 'Tank')
      )
        continue;
      const delta = e.box.getCenter(new V()).sub(eye),
        dist = delta.length();
      if (dist > 6.5) continue;
      const alignment = delta.normalize().dot(gaze);
      if (alignment < 0.24) continue;
      const score = dist * 0.6 + 6 * (1 - alignment);
      if (score >= best) continue;
      if (!reachable(e, e.box.getCenter(new V()))) continue;
      if (score < best) {
        best = score;
        nearest = e;
      }
    }
    $('near').hidden = !nearest;
    if (nearest) $('near').textContent = 'E · ' + nearest.info.kind;
  }
  const defaultOpen = (id) => /^(Door|Gate|Curtain)/.test(id);
  function motion(dt) {
    let changed = false;
    for (const a of w.motors) {
      const { e, axis, delta, closed, swing } = a,
        m = e.m,
        id = e.info.action;
      const target = Number(!!(sim.on[id] ?? defaultOpen(id)) !== !!a.inverse);
      if (a.t === target) continue;
      const old = a.t ?? target;
      const t = old + T.MathUtils.clamp(target - old, -dt * 2.6, dt * 2.6);
      function move(t) {
        if (swing) m.rotation.y = closed + swing * t;
        else if (a.scale) m.scale[axis] = 1 - delta * t;
        else {
          m.position[axis] = e.base[axis] + delta * t;
          if (a.expand) m.scale[axis] = 1 + t * (a.expand - 1);
        }
        e.box = bounds(m);
      }
      move(t);
      if (
        state.walking &&
        e.solid &&
        e.info.f === state.f &&
        blocked(hero.p.x, hero.p.z, hero.p.y, 5.5, [e.box])
      ) {
        move(old);
        sim.on[id] = !target;
        msg('Move clear of the opening');
        continue;
      }
      a.t = t;
      changed = true;
    }
    if (changed && state.walking) hero.refresh();
  }
  const indicators = options.filter(
    (e) =>
      e.device &&
      !e.device.style &&
      ['TV', 'Hob', 'Outlet', 'Fridge', 'Exhaust', 'Pump', 'AC', 'Washer', 'Heater', 'Wi-Fi'].includes(
        e.device.kind,
      ),
  );
  const switches = options
    .filter((e) => e.device?.kind === 'Switch')
    .map((e) => ({ e, loads: w.lights.filter((a) => a.device.switch === e.device.id) }));
  function lighting(dt) {
    for (const { e, loads } of switches) {
      const lit = loads.some((a) => active(sim, a.device));
      if (e.rocker) {
        e.rocker.rotation[e.info.size[0] < e.info.size[2] ? 'z' : 'x'] = lit ? 0.22 : -0.22;
        e.rocker.material.emissiveIntensity = lit ? 0.55 : 0;
      }
    }
    const sun = Math.max(0, Math.sin(((sim.hour - 6) * Math.PI) / 12));
    const realistic =
      $('appearance').selectedIndex === 0 &&
      !transparent &&
      !isolated &&
      $('view-mode').value === 'realistic' &&
      (state.walking || tab !== 2);
    finishFrame(sun, realistic);
    scene.background.copy(night).lerp(sky, sun);
    hemi.intensity = 0.085 + sun * (state.walking ? 0.68 : 1.34);
    fillLight.intensity = sun * 0.32;
    dirLight.intensity = sun * 2.15;
    const angle = ((sim.hour - 12) * Math.PI) / 12 + ((Number(site.Bearing) || 0) * Math.PI) / 180;
    dirLight.position.set(19 + 60 * Math.sin(angle), 10 + sun * 60, 30 + 50 * Math.cos(angle));
    const candidates = [];
    w.lights.forEach((e, i) => {
      const { m, device: d } = e,
        cfg = lamp(sim, d),
        lit = ui.stage >= 13 && visible(m) && active(sim, d);
      const [watts, , h] = styles[cfg.style];
      m.geometry = lamps[cfg.style];
      m.position.y = e.base.y + (styles[d.style][2] - h) / 2;
      e.mat.emissive.setHex(
        cfg.temp <= 3000
          ? cfg.temp === 2700
            ? 0xffac52
            : 0xffc27d
          : cfg.temp === 4000
            ? 0xffe3bb
            : 0xdceaff,
      );
      e.mat.emissiveIntensity = lit ? cfg.dim / 55 : 0;
      circles[i].visible = coverage && lit;
      circles[i].scale.setScalar(Math.sqrt((cfg.dim * watts) / 1200));
      if (lit && (!state.walking || state.f === d.f)) {
        const p = m.getWorldPosition(new V());
        p.y -= 0.42;
        candidates.push({
          p,
          color: e.mat.emissive,
          power: watts * cfg.dim * 0.012,
          dist: p.distanceToSquared(camera.position),
        });
      }
    });
    fx(dt, state.walking, realistic, sun, sim.scenario === 'Heavy rainfall');
    candidates.sort((a, b) => a.dist - b.dist);
    lightPool.forEach((l, i) => {
      const a = candidates[i];
      l.intensity = a?.power || 0;
      if (a) {
        l.position.copy(a.p);
        l.color.copy(a.color);
      }
    });
    for (const e of indicators) {
      const d = e.device;
      e.mat.emissive.setHex(d.kind === 'Hob' ? 0xff4300 : 0x43abba);
      e.mat.emissiveIntensity = active(sim, d) ? 0.75 : 0;
      if (e.indicator) e.indicator.emissiveIntensity = active(sim, d) ? 2 : 0;
    }
    for (const e of options) if (e.device?.kind === 'Fan' && active(sim, e.device)) e.m.rotation.y += dt * 6;
  }
  const valves = options.filter((e) => e.info.kind === 'Valve');
  const toilets = options.filter((e) => e.water);
  function hydraulics(dt) {
    for (const valve of valves)
      valve.m.rotation.z = sim.closed[valve.info.action.split(' ')[0]] ? Math.PI / 2 : 0;
    rain.visible = sim.scenario === 'Heavy rainfall';
    if (rain.visible) {
      for (let i = 1; i < drops.length; i += 3) {
        const overHouse =
          drops[i - 1] >= 0 && drops[i - 1] <= plot.width && drops[i + 1] >= 0 && drops[i + 1] <= plot.house;
        const min = overHouse ? (floor2Group.visible ? 20.91 : 10.96) : 0;
        drops[i] -= dt * 24;
        if (drops[i] < min) drops[i] = 35;
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }
    for (const { d, m } of streams) {
      m.visible = active(sim, d) && visible(w.items.get(d.id).m);
      if (m.visible) m.children[0].material.opacity = 0.56 + 0.13 * Math.sin(sim.elapsed * 27);
    }
    for (const e of toilets) {
      const flushing = active(sim, e.device);
      e.water.m.position.y = e.water.base.y + (flushing ? 0.065 * Math.sin(sim.elapsed * 9) : 0);
      e.water.m.scale.setScalar(flushing ? 1.24 : 1);
    }
    for (const [id, t] of Object.entries(flushes))
      if (sim.elapsed >= t) {
        sim.on[id] = false;
        delete flushes[id];
      }
    const running = new Set(
      services.devices.filter((d) => d.branch && active(sim, d)).flatMap((d) => d.paths),
    );
    for (const { m, e, path } of flows) {
      m.visible =
        visible(e.m) &&
        (running.has(e.route.id) ||
          (rain.visible && e.route.system === 'Rain') ||
          (trace && selected?.device?.paths.includes(e.route.id)));
      if (m.visible) {
        m.position.copy(path.getPoint((sim.elapsed * 0.24) % 1));
        m.position.y += e.m.parent.position.y - (e.info.f === 2 ? 9.9 : 0);
      }
    }
  }
  const clock = new T.Clock();
  let hud = 0,
    saveTime = 0;
  function frame() {
    const interval = clock.getDelta(),
      dt = state.paused ? 0 : Math.min(interval, 0.08);
    motion(dt);
    hero.update(dt);
    const watts = ui.stage === 16 ? tick(sim, services.devices, dt) : 0;
    lighting(dt);
    hydraulics(dt);
    hud -= dt;
    saveTime += dt;
    if (saveTime > 4) {
      save();
      saveTime = 0;
    }
    if (hud <= 0) {
      hud = 0.15;
      if (state.walking) {
        proximity();
        map();
      }
      $('location').textContent = state.walking
        ? state.room?.name || 'Walk'
        : tab === 1
          ? 'Stage ' + ui.stage
          : sim.scenario;
      $('energy').textContent = 'Lighting · ' + (1000 * sim.energy).toFixed(2) + ' Wh · illustrative';
      $('stats').textContent =
        watts +
        ' W lights · ' +
        Math.round(sim.tank) +
        '% tank' +
        (rain.visible ? ' · ' + Math.floor(sim.collected) + ' L captured' : '');
      spec();
    }
  }
  motion(0);
  show(0);
  return {
    frame,
    world: w,
    get walking() {
      return state.walking;
    },
    costs: (upper, roof) => quantities(c, upper, roof),
  };
}
