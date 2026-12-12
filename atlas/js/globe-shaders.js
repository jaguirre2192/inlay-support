export const VERTEX = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

// `atlasUnfold` (which at open = 0 is `atlasGlobe`), plus the ground the globe stands on: the
// paper, the sphere's soft shadow and the shadow on the desk below, turning to sea as it opens.
export const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D map;
uniform vec2 size; uniform float dpr;
uniform vec2 center;      // latitude, longitude facing the viewer (radians)
uniform vec2 scene;       // the map's size in its own units
uniform vec3 sphere;      // centre and radius, CSS px
uniform vec4 target;      // where the flat world sits on screen (one copy), CSS px
uniform vec4 box;         // the outline the sphere eases into: the map's band across the window
uniform float open, dark, preview, shown;
uniform vec3 paper, ink;
out vec4 colour;
const float PI = 3.14159265;
float rawY(float p){ float p2 = p * p, p4 = p2 * p2; return p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))); }
vec2 mapUV(float phi, float lon){
  float s = 39300. / (2. * PI * 0.8707);
  float p2 = phi * phi, p4 = p2 * p2;
  float f = 0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4));
  return vec2(19650. + s * lon * f, s * (rawY(PI * 0.5) - rawY(phi))) / scene;
}
void main(){
  vec2 pos = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  float e = open;
  float radius = max(sphere.z, 1.);
  vec2 n = vec2((pos.x - sphere.x) / radius, -(pos.y - sphere.y) / radius);
  float r = length(n);
  // Off the sphere, read the picture at its edge, the way it will stretch out.
  vec2 m = r < 0.999 ? n : n / max(r, 0.001) * 0.999;
  float mr = min(r, 0.999);
  float fwd = sqrt(max(0., 1. - mr * mr));
  float sl = sin(center.x), cl = cos(center.x);
  float phi = asin(clamp(m.y * cl + fwd * sl, -1., 1.));
  float lon = center.y + atan(m.x, fwd * cl - m.y * sl);
  lon = atan(sin(lon), cos(lon));
  vec2 guv = mapUV(phi, lon);
  // The flat map wraps round the Pacific: take the copy nearest to where the globe reads.
  vec2 fuv = (pos - target.xy) / target.zw;
  fuv.x += floor(guv.x - fuv.x + 0.5);
  float beyond = smoothstep(0.98, 1.25, r);
  vec2 uv = mix(guv, fuv, max(e, beyond));
  // Mip level from the picture's own spacing, ignoring the jumps at the seam.
  vec2 gx = dFdx(uv), gy = dFdy(uv);
  gx.x -= floor(gx.x + 0.5); gy.x -= floor(gy.x + 0.5);
  vec3 rgb = textureGrad(map, vec2(fract(uv.x), uv.y), gx, gy).rgb;

  // Before the illustrated map arrives the same projection draws a ruled paper sphere.
  vec3 stock = dark > 0.5 ? vec3(0.16, 0.23, 0.25) : vec3(0.89, 0.92, 0.91);
  rgb = mix(stock, rgb, shown);
  float look = (1. - e) * (1. - e);
  // Light from the upper left, as on the flat map, fading as it flattens.
  float lit = dot(vec3(m, fwd), normalize(vec3(-0.35, 0.5, 0.8)));
  rgb *= mix(1., dark > 0.5 ? (0.90 + 0.15 * lit) : (0.88 + 0.14 * lit), look);
  vec3 haze = dark > 0.5 ? vec3(0.10, 0.15, 0.16) : vec3(0.96, 0.94, 0.90);
  rgb = mix(rgb, haze, (dark > 0.5 ? 0.22 : 0.14) * smoothstep(0.86, 1., mr) * look);
  // A faint pencil graticule every 15 degrees, thinning out toward the limb.
  float dpp = 57.2958 / radius;
  float latL = abs(fract(phi * 57.2958 / 15. + 0.5) - 0.5) * 15.;
  float lonL = abs(fract(lon * 57.2958 / 15. + 0.5) - 0.5) * 15. * cos(phi);
  float line = 1. - smoothstep(0., dpp * 0.9, min(latL, lonL));
  vec3 pencil = dark > 0.5 ? vec3(0.55, 0.65, 0.66) : vec3(0.36, 0.45, 0.46);
  rgb = mix(rgb, pencil, mix(0.09, 0.13, preview) * line * (1. - smoothstep(0.75, 1., mr)) * look);
  // A warm rim of light on the upper left, a cool shade on the lower right.
  vec2 tw = m / max(mr, 0.001);
  float key = dot(tw, vec2(-0.6, 0.8));
  float rim = smoothstep(0.89, 1., mr) * look * max(key, 0.);
  rgb = mix(rgb, vec3(1., 0.90, 0.71), rim * (dark > 0.5 ? 0.24 : 0.38));
  float shade = smoothstep(0.35, 1., mr) * look * max(-key, 0.);
  rgb *= mix(vec3(1.), vec3(0.81, 0.90, 0.97), shade);

  // The outline: the circle easing into the map's band (signed distances, CSS px).
  float dC = length(pos - sphere.xy) - radius;
  vec2 hb = box.zw * 0.5;
  vec2 q = abs(pos - (box.xy + hb)) - hb;
  float dB = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
  float d = mix(dC, dB, e);
  float cov = clamp(0.5 - d * dpr, 0., 1.);
  // The sphere's hairline edge (AtlasStyle.rule), gone as it opens.
  float stroke = clamp((0.5 - abs(dC + 0.5)) * dpr + 0.5, 0., 1.) * look;
  rgb = mix(rgb, ink, 0.12 * stroke);

  // Around it, the paper the globe stood on turns into the map's sea.
  vec3 sea = texture(map, vec2(0.002, 0.5)).rgb;
  vec3 ground = mix(paper, sea, smoothstep(0.2, 1., e));
  float side = radius * 2.;
  float ds = length(pos - (sphere.xy + vec2(0., side * 0.025))) - radius;
  float halo = (dark > 0.5 ? 0.5 : 0.16) * 0.55 * (1. - smoothstep(-side * 0.05, side * 0.05, ds));
  vec2 el = (pos - (sphere.xy + vec2(0., side * 0.54))) / vec2(side * 0.35, side * 0.04);
  float ed = (length(el) - 1.) * side * 0.04;
  float desk = (dark > 0.5 ? 0.35 : 0.10) * (1. - smoothstep(-side * 0.035, side * 0.035, ed));
  ground *= 1. - clamp(halo + desk, 0., 0.9) * look;
  colour = vec4(mix(ground, rgb, cov), 1.);
}`;
