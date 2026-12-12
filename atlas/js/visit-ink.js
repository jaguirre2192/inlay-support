import { contains } from './inlr.js';

export const motion = matchMedia('(prefers-reduced-motion: reduce)');
const duration = 1250;

// For concave countries the centroid may be at sea. Find the nearest
// coastline on the main ring, then step just inside it.
function origin(place) {
  const { ring, centre: [x, y] } = place.mainland;
  if (!ring || contains(place.rings, x, y)) return [x, y];
  let best = Infinity, point = [x, y];
  for (let i = 0; i < ring.length; i += 2) {
    const dx = ring[i] - x, dy = ring[i + 1] - y;
    const distance = dx * dx + dy * dy;
    if (distance < best) {
      best = distance;
      point = [ring[i], ring[i + 1]];
    }
  }
  for (const scale of [1.08, 1.03, 1.01]) {
    const candidate = [x + (point[0] - x) * scale, y + (point[1] - y) * scale];
    if (contains(place.rings, ...candidate)) return candidate;
  }
  return point;
}

// One clock for the illustration, camera and seal. A stalled image must
// never hold up an earned milestone or keep an animation alive indefinitely.
export function visitInk(place, lift, previous, ready, onStart, wake) {
  const now = performance.now();
  const centre = origin(place);
  const [, , w, h] = place.row.focus;
  const radius = Math.max(1, Math.hypot(w, h) * 0.6);
  const from = previous?.progress ?? (lift ? 1 : 0);
  const length = lift ? 440 * from : duration * (1 - from);
  let start = lift ? now : null;
  let finish;
  const settled = new Promise(resolve => { finish = resolve; });
  const deadline = setTimeout(finish, 2200);
  const fallback = lift ? null : setTimeout(wake, 1010);
  function complete() { clearTimeout(fallback); clearTimeout(deadline); finish(); }
  return {
    lift, centre, radius, settled, complete, progress: from,
    get waiting() { return start == null; },
    advance(time) {
      if (start == null) {
        if (!motion.matches && time - now < 1000 && !ready()) return false;
        clearTimeout(fallback);
        start = time;
        if (!motion.matches && time - now < 1000) onStart?.(centre);
      }
      const t = motion.matches || !length ? 1 : Math.min(1, (time - start) / length);
      this.progress = from + ((lift ? 0 : 1) - from) * t;
      if (t >= 0.74) complete();
      return t === 1;
    }
  };
}

// Noise is fixed in the paper's coordinates. The irregular front only
// travels forward, with a narrow band of wet pigment that dries behind it.
export const inkShader = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 world;
uniform sampler2D art;
uniform float opacity;
uniform vec3 reveal;
uniform float radius;
out vec4 o;
float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
             mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
void main() {
  vec4 c = texture(art, uv);
  float a = opacity;
  if (reveal.z >= 0.) {
    vec2 p = (world - reveal.xy) / radius;
    float fibre = .105*(grain(p*6.)-.5) + .042*(grain(p*27.)-.5) + .018*(grain(p*110.)-.5);
    // Compress distant islands into the final part of the spread.
    float d = length(p);
    float travel = min(d,.82) + .22*(1.-exp(-4.*max(0.,d-.82)));
    float front = 1.4 * (1.-pow(1.-reveal.z,1.5)) - .08;
    float wet = front - travel + fibre;
    a *= smoothstep(0., .10, wet);
    c.rgb *= mix(vec3(.78,.82,.81), vec3(1.), smoothstep(.035,.17,wet));
  }
  o = vec4(c.rgb*c.a*a, c.a*a);
}`;
