import { reconcile } from '../scripts/reconcile.js';
import { withHouse } from '../scripts/browser.js';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { rooms, scenarios } from '../js/building.js';
await withHouse(async (page, download) => {
  const click = (sel) => page.locator(sel).evaluate((el) => el.click());
  const file = async (sel) => readFile(await (await download(sel)).path());
  const model = JSON.parse(await file('[data-file="Model JSON"]'));
  const ledger = reconcile(model);
  assert.equal(ledger.trim().split('\n').length, 93);
  assert.equal(ledger.match(/"Model check passed"/g)?.length, 84);
  console.log(model.components.length, 'components', model.issues.length, 'issues');
  for (const room of rooms.filter((r) => r.name.includes('bath'))) {
    const parts = model.components.filter((c) => c.room === room.id);
    for (const kind of [
      'Shower tray',
      'Shower mixer',
      'Shower screen',
      'Vanity mirror',
      'Flush button',
      'Vanity',
      'Basin',
      'WC',
      'Floor drain',
    ]) {
      assert.equal(parts.filter((c) => c.kind === kind).length, 1, room.id + ' ' + kind);
    }
    for (const [part, device] of [
      ['Flush button', 'WC'],
      ['Shower mixer', 'Shower'],
      ['Spout', 'Basin'],
    ])
      assert.equal(parts.find((c) => c.kind === part).action, room.id + '-' + device);
  }
  for (const kind of ['Sink', 'Gooseneck tap', 'Strainer', 'Hood', 'Hood riser', 'Duct cover'])
    assert.equal(model.components.filter((c) => c.kind === kind).length, 2, kind);
  const open = model.issues.filter((i) => i.status === 'Open');
  assert.deepEqual(
    open.filter((i) =>
      /crosses|exceeds plot|overlaps|Equipment near|base contact|No support/.test(i.evidence),
    ),
    [],
  );
  assert.equal(open.length, 8);
  assert.equal(new Set(open.map((i) => i.id)).size, 8);
  assert.ok(open.every((i) => i.requestedInputs));
  assert.ok(open.some((i) => i.evidence.includes('Eccentric boundary')));
  for (const kind of ['Footing', 'Excavation bed']) {
    const pieces = model.components.filter((c) => c.kind === kind);
    assert.equal(pieces.length, 18);
    for (const c of pieces)
      for (const [axis, limit] of [
        [0, 38],
        [2, model.plot.depth],
      ]) {
        const half = c.size[axis] / 2;
        assert.ok(c.pos[axis] >= half - 0.0001 && c.pos[axis] + half <= limit + 0.0001);
      }
  }
  for (const r of model.routes) assert.ok(r.radius > 0);
  assert.equal(model.openings.filter((o) => o.kind === 'Door').length, 16);
  assert.ok(
    model.openings
      .filter((o) => o.kind === 'Door' && o.width > 2.5 && o.width < 3)
      .every((o) => o.width > 2.66),
  );
  assert.ok(
    model.components.every((e) => e.pos.every(Number.isFinite) && e.size.every((x) => x > 0)),
    'invalid geometry',
  );
  // Reject overlapping, coplanar faces on the finished architectural boxes.
  const fixed = model.components.filter(
    (i) =>
      ['Masonry', 'Slabs', 'Finishes', 'Furniture', 'Fixtures', 'Joinery'].includes(i.layer) &&
      !['Door', 'Shrub'].includes(i.kind),
  );
  assert.ok(!fixed.some((e) => e.kind === 'Car' || e.kind === 'Wheel'));
  for (const [i, a] of fixed.entries())
    for (const b of fixed.slice(0, i)) {
      const delta = a.pos.map((x, j) => Math.abs(x - b.pos[j]));
      if (!delta.every((d, j) => d < (a.size[j] + b.size[j]) / 2 - 0.00005)) continue;
      assert.ok(
        !delta.some((d, j) => Math.abs(d - Math.abs(a.size[j] - b.size[j]) / 2) < 0.00005),
        'Coplanar ' + a.kind + ' ' + a.id + ' and ' + b.kind + ' ' + b.id,
      );
    }
  for (const type of ['full', 'struct', 'floor2', 'roof']) {
    const stl = await file('#export-stl-' + type);
    assert.equal(stl.length, 84 + 50 * stl.readUInt32LE(80));
  }
  const glb = await file('[data-file="GLB"]');
  assert.equal(glb.toString('utf8', 0, 4), 'glTF');
  assert.ok(JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12))).animations.length > 0);
  assert.ok(JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12))).images.length >= 20);
  const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  const walls = doc.materials.filter((m) => m.name?.startsWith('white_plaster_02'));
  assert.ok(walls.length && walls.every((m) => !m.emissiveFactor?.some((n) => n > 0)));
  assert.ok(doc.meshes.some((m) => m.primitives.some((p) => p.attributes.COLOR_0 != null)));
  console.log('GLB', glb.length);
  await click('#plan');
  await click('#bp-floor-2f');
  await page.waitForSelector('#blueprint-sheet svg');
  await click('#close-blueprint-btn');
  await click('#estimate');
  await page.waitForSelector('#cost-body input');
  await click('#close-cost-btn');
  await click('[data-tab="1"]');
  assert.equal(await page.isDisabled('#visit'), true);
  for (let i = 1; i < 16; i++) await click('#next');
  assert.equal(await page.isDisabled('#visit'), false);
  await click('[data-tab="2"]');
  await click('#focus');
  await click('#explode');
  await click('[data-tab="3"]');
  for (let i = 0; i < scenarios.length; i++) {
    await page.selectOption('#scenario', String(i));
    await click('#run');
    await click('#reset');
  }
  await click('[data-tab="0"]');
  for (const [i, r] of rooms.entries()) {
    await page.selectOption('#destination', String(i));
    await click(i % 2 ? '#first' : '#third');
    await page.waitForFunction(() => !document.getElementById('game').hidden, null, { timeout: 3000 });
    await page.waitForTimeout(350);
    const location = await page.textContent('#location');
    assert.equal(location, r.name);
    await click('#walk');
  }
  console.log('Visited', rooms.length, 'rooms');
  // Approach the entrance with both leaves closed, then reopen them.
  const door = model.openings.find((o) => o.kind === 'Door' && o.width === 5);
  const record = model.components.findLast((e) => e.action === door.id);
  await page.selectOption('#device', record.id);
  await click('#use');
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        function advance() {
          if (++frames === 12) resolve();
          else requestAnimationFrame(advance);
        }
        advance();
      }),
  );
  await click('#walk');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.down('w');
  await page.waitForTimeout(2400);
  await page.keyboard.up('w');
  assert.equal(await page.textContent('#location'), 'Parking');
  await click('#use');
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        function advance() {
          if (++frames === 12) resolve();
          else requestAnimationFrame(advance);
        }
        advance();
      }),
  );
  await page.keyboard.down('w');
  await page.waitForFunction(() => document.querySelector('#location').textContent === 'Foyer', null, {
    timeout: 18000,
  });
  await page.keyboard.up('w');
  console.log('Door collision verified');
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('#actions'));
  await page.keyboard.press('Escape');
  await click('#walk');
});
await withHouse(
  async (page) => {
    await page.tap('#third');
    for (const id of ['camera', 'torch', 'map', 'endWalk']) {
      await page.tap('#orb');
      await page.tap('#' + id);
    }
    await page.tap('#orb');
    await page.tap('[data-tab="3"]');
    await page.screenshot({ path: '/tmp/view4.jpg' });
  },
  { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
);
await withHouse(async (page) => {
  await page.evaluate(() => {
    const pad = {
      index: 0,
      vibrationActuator: {
        playEffect: (type, cfg) => {
          window.rumbles.push([type, cfg]);
          return Promise.resolve();
        },
      },
      mapping: 'standard',
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      axes: [0, 0, 0, 0],
    };
    window.rumbles = [];
    window.testPad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  const press = async (i) => {
    await page.evaluate((i) => (window.testPad.buttons[i].pressed = true), i);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    await page.evaluate((i) => (window.testPad.buttons[i].pressed = false), i);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
  };
  await page.click('#orb');
  await page.click('[data-tab="0"]');
  await press(9);
  assert.ok(
    (await page.isHidden('#studio')) && (await page.isHidden('#launcher')) && (await page.isHidden('#mini')),
  );
  const sim = () => page.evaluate(() => JSON.parse(localStorage.getItem('house-v2')).sim);
  await press(4);
  assert.equal((await sim()).on['R18-Ceiling'], false);
  await press(13);
  await press(14);
  const lamps = Object.values((await sim()).lamps);
  assert.ok(lamps.some((l) => l.dim === 70));
  const pulses = await page.evaluate(() => window.rumbles);
  assert.ok(pulses.length >= 3 && pulses.every(([type, cfg]) => type === 'dual-rumble' && cfg.duration > 0));
  await page.evaluate(() => document.getElementById('rumble').click());
  await press(4);
  assert.equal(await page.evaluate(() => window.rumbles.length), pulses.length);
  await press(3);
  await press(12);
  assert.ok(await page.isVisible('#mini'));
  await press(9);
  assert.ok(await page.isVisible('#actions'));
  await press(8);
  assert.ok(await page.isVisible('#studio'));
  console.log('Standard controller and hidden play UI verified');
});

// Aim from the west bathroom spawn. Exercise the actual picking path and the
// shared state of the mixer, flush, switch and individual luminaire.
await withHouse(async (page) => {
  await page.selectOption('#destination', '4');
  await page.click('#first');
  let last = [-2.17, -0.47];
  for (const [yaw, pitch, id, on] of [
    [-1.685, -0.757, 'WC', true],
    [-2.27, -0.445, 'Basin', true],
    [0.083, 0.596, 'Shower', true],
    [1.507, -0.634, 'Switch', false],
    [-1.1, 1.36, 'Ceiling', true],
  ]) {
    const x = (last[0] - yaw) * 250,
      y = (last[1] - pitch) * 250;
    last = [yaw, pitch];
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await page.mouse.move(640 + x, 360 + y);
    await page.mouse.up();
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    if (id === 'Shower') await page.keyboard.press('e');
    else await page.mouse.click(640, 360);
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('house-v2')).sim.on);
    assert.equal(state['R5-' + id], on, id);
    if (id === 'Switch' || id === 'Ceiling') assert.equal(state['R5-Mirror'], false);
  }
  console.log('Bathroom controls and independent lights verified');
});

await withHouse(async (page) => {
  const settle = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
  for (const i of [12, 13]) {
    await page.selectOption('#destination', String(i));
    await page.click('#first');
    await settle();
    await page.mouse.click(640, i === 12 ? 456 : 368);
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await page.mouse.move(i === 12 ? 930 : 1026, i === 12 ? 200 : 186);
    await page.mouse.up();
    await settle();
    await page.mouse.click(640, 360);
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('house-v2')).sim.on);
    for (const device of ['Sink', 'Exhaust']) assert.equal(state[rooms[i].id + '-' + device], true);
    await page.keyboard.press('Escape');
    await page.click('#endWalk');
  }
  console.log('Both kitchen mixers and hood controls verified');
});
