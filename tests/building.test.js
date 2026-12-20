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
    for (const port of d.branch
      ? [d.supply, d.waste].filter(Boolean)
      : [d.powerPort, d.condensatePort].filter(Boolean)) {
      assert.ok(
        routes.some((r) => d.paths.includes(r.id) && r.points.some((p) => p.every((x, i) => port[i] === x))),
        d.id,
      );
    }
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

test('Mixed services have separate terminals and gravity drainage descends to the collector', () => {
  const route = (id) => routes.find((r) => r.id === id);
  for (const d of devices.filter((d) => d.branch || d.condensatePort)) {
    const path = d.paths.map(route).filter((r) => r.system === 'Drain');
    assert.deepEqual(path[0].points[0], d.waste ?? d.condensatePort);
    for (let i = 1; i < path.length; i++) {
      if (path[i].id.startsWith('Stack ')) {
        const [x, y, z] = path[i - 1].points.at(-1);
        const drop = path[i].points.at(-2);
        assert.ok(drop[0] === x && drop[2] === z && drop[1] < y);
      } else assert.deepEqual(path[i - 1].points.at(-1), path[i].points[0]);
    }
    assert.equal(path.at(-1).id, 'Sewer');
    if (d.supply) assert.deepEqual(route(d.id + ' supply').points.at(-1), d.supply);
    if (d.hot) assert.deepEqual(route(d.id + ' hot').points.at(-1), d.supply);
    if (d.kind === 'Shower') assert.deepEqual(d.waste, by(d.room + '-Floor drain').pos);
  }
  for (const r of routes.filter((r) => ['Drain', 'Rain'].includes(r.system)))
    assert.ok(
      r.points.slice(1).every((p, i) => p[1] < r.points[i][1]),
      r.id,
    );
});
test('Kitchen extract paths originate over the matching hob and end at the plot face', () => {
  for (const r of rooms.filter((r) => r.name.startsWith('Kitchen'))) {
    const hob = by(r.id + '-Hob'),
      fan = by(r.id + '-Exhaust');
    const duct = routes.find((a) => a.id === r.id + ' duct');
    assert.deepEqual(fan.pos, duct.points[0]);
    assert.ok(hob.pos[0] === fan.pos[0] && hob.pos[2] === fan.pos[2] && hob.pos[1] < fan.pos[1]);
    assert.ok([0, 38].includes(duct.points.at(-1)[0]));
  }
});
