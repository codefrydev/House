import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rooms, network, stages, scenarios, length } from '../js/building.js';
import { scenario, active, tick, blocked } from '../js/simulation.js';
import { quantities } from '../js/review.js';
const services = network(),
  { devices, routes } = services;
const by = (id) => devices.find((d) => d.id === id);
test('Every room has switchable lighting and identified circuits', () => {
  for (const r of rooms) {
    const lamps = devices.filter((d) => d.style && d.room === r.id);
    assert.ok(lamps.length, r.name);
    for (const d of lamps) assert.ok(d.circuit && by(d.switch));
  }
});
test('Routes have finite dimensions, unique IDs and connected terminals', () => {
  const ids = new Set(routes.map((r) => r.id));
  assert.equal(ids.size, routes.length);
  assert.equal(new Set(devices.map((d) => d.id)).size, devices.length);
  for (const r of routes) {
    assert.ok(r.feet > 0 && r.feet === length(r.points), r.id);
  }
  for (const d of devices) {
    for (const p of d.paths) assert.ok(ids.has(p), p);
    if (d.branch) {
      assert.ok(d.paths.includes('Sewer'));
      if (d.kind !== 'Floor drain') assert.ok(d.paths.includes('Fill'));
    } else assert.ok(d.paths.includes('Mains'));
    assert.ok(
      routes.some((r) => r.points.some((p) => p === d.pos || p.every((x, i) => d.pos[i] === x))),
      d.id,
    );
  }
});
test('Isolation, outage, replacement and tank scenarios', () => {
  const loss = scenario(2),
    light = by('R18-Ceiling');
  assert.ok(active(loss, light));
  assert.ok(!active(loss, by('R1-Ceiling')));
  loss.off[light.circuit] = true;
  assert.ok(!active(loss, light));
  const failed = scenario(3);
  assert.ok(!active(failed, light));
  failed.failed = '';
  assert.ok(active(failed, light));
  const leak = scenario(6),
    sink = by('R13-Sink');
  assert.ok(active(leak, sink));
  leak.closed[sink.branch] = true;
  assert.ok(!active(leak, sink));
  const dry = scenario(4);
  tick(dry, devices, 40);
  assert.equal(dry.tank, 0);
  assert.ok(!active(dry, sink));
  assert.equal(stages.length, 16);
  scenarios.forEach((name, i) => {
    const s = scenario(i);
    assert.equal(s.scenario, name);
    tick(s, devices, 1);
    assert.ok(Number.isFinite(s.energy));
  });
});
test('Doors block passage and overhead clearance is respected', () => {
  const door = { min: { x: 2, z: 4, y: 1 }, max: { x: 5, z: 4.15, y: 8 } };
  assert.ok(blocked(3, 3.8, 1, 5, [door]));
  assert.ok(!blocked(3, 3.8, 1, 5, []));
  assert.ok(!blocked(3, 4, 10.9, 5, [door]));
});
test('Quantity totals follow floor selection', () => {
  const count = (f) => quantities({ services }, f, false).find((i) => i.label === 'WC').qty;
  assert.equal(count(false), 3);
  assert.equal(count(true), 5);
});
import { controller, stick } from '../js/controller.js';
test('DualSense axes, dead zone, held buttons and disconnect', () => {
  const read = controller();
  const pad = {
    connected: true,
    index: 0,
    mapping: 'standard',
    axes: [0.09, 0, -0.8, 0.5],
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: [0, 7].includes(i) })),
  };
  const input = read([null, pad]);
  assert.deepEqual(input.move, [0, 0]);
  assert.ok(input.look[0] < 0 && input.look[1] > 0);
  assert.ok(input.run);
  assert.deepEqual(input.pressed, [0, 7]);
  assert.deepEqual(read([pad]).pressed, []);
  assert.ok(read([]).disconnected);
  assert.deepEqual(read([pad]).pressed, [0, 7]);
  assert.deepEqual(stick(0, -1), [0, -1]);
});

test('Drain is passive even with stale saved state, and closed valves stop showers', () => {
  const sim = scenario(0);
  for (const r of rooms.filter((r) => r.name.includes('bath'))) {
    const drain = by(r.id + '-Floor drain'),
      shower = by(r.id + '-Shower');
    sim.on[drain.id] = sim.on[shower.id] = true;
    assert.equal(active(sim, drain), false);
    assert.equal(active(sim, shower), true);
    sim.closed[r.id] = true;
    assert.equal(active(sim, shower), false);
  }
});

test('Controller vibration handles pulse fallback, unavailable hardware and cancellation', async (t) => {
  const { haptics } = await import('../js/controller.js');
  const events = [];
  const pad = {
    hapticActuators: [{ pulse: (amp, time) => events.push([amp, time]), reset: () => events.push('stop') }],
  };
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'navigator', old);
    else delete globalThis.navigator;
  });
  const motor = haptics();
  motor.pulse('switch', 0, false);
  motor.pulse('switch', 1);
  motor.pulse('flush', 0);
  motor.stop();
  assert.deepEqual(events, [[0.34, 310], 'stop']);
  pad.vibrationActuator = { playEffect: () => Promise.reject(new Error('unavailable')) };
  motor.pulse('door', 0);
});
