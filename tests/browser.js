import { withHouse } from '../scripts/browser.js';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { rooms, scenarios } from '../js/building.js';
await withHouse(async (page, download) => {
  const click = (sel) => page.locator(sel).evaluate((el) => el.click());
  const file = async (sel) => readFile(await (await download(sel)).path());
  const model = JSON.parse(await file('[data-file="Model JSON"]'));
  console.log(model.components.length, 'components', model.issues.length, 'issues');
  assert.ok(model.issues.some((i) => i.evidence.includes('Footing exceeds plot')));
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
  await page.waitForTimeout(1000);
  await click('#walk');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.down('w');
  await page.waitForTimeout(2400);
  await page.keyboard.up('w');
  assert.equal(await page.textContent('#location'), 'Parking');
  await click('#use');
  await page.waitForTimeout(1000);
  await page.keyboard.down('w');
  await page.waitForFunction(() => document.querySelector('#location').textContent === 'Foyer', null, {
    timeout: 6000,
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
      mapping: 'standard',
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      axes: [0, 0, 0, 0],
    };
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
  await press(3);
  await press(12);
  assert.ok(await page.isVisible('#mini'));
  await press(9);
  assert.ok(await page.isVisible('#actions'));
  await press(8);
  assert.ok(await page.isVisible('#studio'));
  console.log('Standard controller and hidden play UI verified');
});
