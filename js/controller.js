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
      connected: !!pad,
      disconnected,
      pressed,
      move: stick(x, y),
      look: stick(u, v),
      run: held.has(10) || held.has(7),
    };
  };
}
