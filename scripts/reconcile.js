// Component indices change when pieces are split. Resolve historical findings
// by grid coordinates, opening/device identifiers or service names.
import { readFileSync } from 'node:fs';
import { foundationCenter } from '../js/building.js';
import { csv } from '../js/review.js';
const baseline = JSON.parse(readFileSync(new URL('./baseline.json', import.meta.url)));
const pending = [
  'Loads, reinforcement',
  'Side openings',
  'Illustrative circuits',
  'Illustrative falls',
  'Duct and condenser',
  'Supply source',
  'Parapet',
  'Chimney',
];
const fmt = (point) => point.map((x) => Number(x.toFixed(3))).join(' / ');
export function reconcile(model) {
  const active = model.issues.filter((i) => i.status === 'Open');
  const ledger = baseline.map(([original, floor, room, evidence, key, start], index) => {
    let component,
      change,
      check,
      retained = false;
    if (evidence.endsWith('exceeds plot')) {
      const [x, z] = foundationCenter(start[0], start[2], key === 'Footing' ? 2 : 2.15);
      component = model.components.find(
        (c) => c.kind === key && Math.abs(c.pos[0] - x) < 0.001 && Math.abs(c.pos[2] - z) < 0.001,
      );
      change =
        'Moved ' + key.toLowerCase() + ' inward to ' + fmt([x, z]) + ' ft (X/Z). Column grid retained.';
      check = 'Plot containment and base contact only. Eccentric loading remains open.';
    } else if (evidence.startsWith('Opening')) {
      component = model.components.find((c) => c.action === key);
      const door = model.openings.find((o) => o.id === key);
      change =
        'Moved ' +
        key +
        ' along wall to ' +
        fmt([door.x, door.z]) +
        ' ft (X/Z) retaining ' +
        door.width.toFixed(2) +
        ' ft opening.';
      check = 'Clear of frame and fixed furniture in opening plane';
    } else if (evidence.startsWith('Equipment')) {
      component = model.components.find((c) => c.action === key);
      change = key + ' moved to ' + fmt(component.pos) + ' ft (X/Y/Z)';
      check = 'No furniture in 0.5 ft screening envelope. Manufacturer check pending.';
    } else if (evidence.includes(' crosses ')) {
      component = model.components.find((c) => c.kind === key);
      const route = model.routes.find((r) => r.id === key);
      change = 'Revised ' + route.id + ' via ' + route.points.map(fmt).join(' → ') + ' ft (X/Y/Z)';
      check = 'All segments screened against frame using modeled radius plus 0.01 ft';
    } else {
      const topic = pending.find((p) => evidence.startsWith(p));
      const match =
        topic &&
        active.find((i) => i.evidence.startsWith(topic === pending[0] ? 'Eccentric boundary' : topic));
      retained = true;
      if (!match) throw Error('Review item needs reconciliation: ' + evidence);
      component = model.components.find((c) => c.id === match.id);
      change = match.evidence;
      check = match.next;
    }
    if (!component) throw Error('No replacement component for ' + original);
    // A geometric pass and a pending engineering review can share a marker.
    const open = retained || active.some((i) => i.id === component.id && !i.requestedInputs);
    return {
      number: index + 1,
      original,
      floor,
      room,
      evidence,
      current: component.id,
      status: open ? 'Open' : 'Model check passed',
      change,
      check,
    };
  });
  return csv(ledger).replaceAll('\r\n', '\n') + '\n';
}
