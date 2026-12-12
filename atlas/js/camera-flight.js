// Interpolate visible width and centre along a circular arc in pan/zoom
// space. Travel happens mostly while the camera is wide, so even a flight
// between tiny islands lands without sweeping sideways at full zoom.
export function cameraFlight(from, to, span) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const distance = 1.6 * Math.hypot(dx, dy);
  const a = span / from.scale, b = span / to.scale;
  const pan = distance > Math.min(a, b) * 1e-4;
  const centre = pan ? (distance ** 2 + b ** 2 - a ** 2) / (2 * distance) : 0;
  const radius = Math.hypot(centre, a);
  const start = Math.asinh(-centre / a);
  const length = pan ? Math.asinh((distance - centre) / b) - start : Math.log(b / a);
  return {
    duration: Math.min(1350, 370 + 175 * Math.abs(length)),
    at(t) {
      const u = t * t * (3 - 2 * t);
      const angle = start + length * u;
      const p = pan ? (centre + radius * Math.tanh(angle)) / distance : u;
      const scale = pan ? span * Math.cosh(angle) / radius : from.scale * Math.exp(-length * u);
      return { x: from.x + dx * p, y: from.y + dy * p, scale };
    }
  };
}
