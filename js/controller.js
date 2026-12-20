// DualSense via browser standard mapping (USB or Bluetooth). No vendor HID access.
export function stick(x = 0, y = 0) {
  const radius = Math.hypot(x, y);
  if (radius < 0.16) return [0, 0];
  const gain = Math.min(1, (radius - 0.16) / 0.84) / radius;
  return [x * gain, y * gain];
}
export function controller() {
  let previous = new Set(),
    index = null;
  return (pads) => {
    const connected = Array.from(pads ?? []).filter((p) => p?.connected && p.mapping === 'standard');
    const pad = connected.find((p) => p.index === index) ?? connected[0];
    const disconnected = index !== null && pad?.index !== index;
    if (pad?.index !== index) previous = new Set();
    index = pad?.index ?? null;
    const held = new Set();
    pad?.buttons.forEach((b, i) => {
      if (b.pressed || b.value > 0.55) held.add(i);
    });
    const pressed = [...held].filter((i) => !previous.has(i));
    previous = held;
    const [x, y, u, v] = pad?.axes ?? [];
    return {
      index,
      connected: !!pad,
      disconnected,
      pressed,
      move: stick(x, y),
      look: stick(u, v),
      run: held.has(10) || held.has(7),
    };
  };
}

// Browser rumble is optional. Missing hardware and rejected effects must never
// block an interaction or leave the motor running on pause.
const pulses = {
  switch: [42, 0.07, 0.35],
  door: [105, 0.28, 0.16],
  water: [150, 0.13, 0.22],
  flush: [310, 0.34, 0.26],
  fault: [165, 0.52, 0.42],
  step: [32, 0.08, 0.04],
  impact: [75, 0.31, 0.09],
};
export function haptics() {
  let actuator,
    last = 0;
  function stop() {
    try {
      actuator?.reset?.()?.catch(() => {});
    } catch {}
    actuator = null;
  }
  function pulse(kind, index, enabled = true) {
    if (!enabled || index == null) return;
    const now = performance.now();
    if (kind === 'step' && now < last + 180) return;
    if (kind === 'impact' && now < last + 300) return;
    try {
      const pad = navigator.getGamepads?.()[index];
      actuator = pad?.vibrationActuator ?? pad?.hapticActuators?.[0];
      if (!actuator) return;
      const [duration, strongMagnitude, weakMagnitude] = pulses[kind] ?? pulses.switch;
      last = now;
      const result = actuator.playEffect
        ? actuator.playEffect('dual-rumble', { duration, strongMagnitude, weakMagnitude, startDelay: 0 })
        : actuator.pulse?.(Math.max(strongMagnitude, weakMagnitude), duration);
      result?.catch(() => {});
    } catch {}
  }
  return { pulse, stop };
}
