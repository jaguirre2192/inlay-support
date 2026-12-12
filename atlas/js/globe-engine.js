import { paintPlaces } from './placeart.js';
import { VERTEX, FRAGMENT } from './globe-shaders.js';

// ---- the shared WebGL2 canvas --------------------------------------------------------------
let engine = null;
export function getEngine() {
  if (engine) return engine;
  const canvas = document.createElement('canvas');
  canvas.className = 'globe-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return (engine = { failed: true });
  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('globe shader: ' + gl.getShaderInfoLog(s));
    return s;
  };
  try {
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('globe program: ' + gl.getProgramInfoLog(prog));
    const u = {};
    for (const name of ['map', 'size', 'dpr', 'center', 'scene', 'sphere', 'target', 'box', 'open', 'dark', 'preview', 'shown', 'paper', 'ink']) u[name] = gl.getUniformLocation(prog, name);
    // A complete sampler for the graticule while the map tiles are being painted.
    const blank = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
    engine = { canvas, gl, blank, prog, u, vao: gl.createVertexArray(), texture: null, key: null, painting: null, size: [1, 1], dpr: 1, width: 0 };
    canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); engine.lost = true; engine.texture = null; engine.key = null; });
  } catch (err) {
    console.error(err);
    engine = { failed: true };
  }
  return engine;
}

/**
 * Puts the shared canvas in `host` and keeps it sized to it; `onResize` runs after each fit.
 * Hosts stack: the newest holds the canvas, and when it lets go the one before takes it back
 * (the launch can sit over a mounted, hidden GlobeView). Returns a detach function.
 */
export const hosts = [];
export function mount(host, onResize) {
  const e = getEngine();
  const entry = { host, onResize, ro: null };
  const fit = () => {
    if (hosts[hosts.length - 1] !== entry) return;
    const r = host.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    e.size = [Math.max(1, r.width), Math.max(1, r.height)]; e.dpr = dpr;
    const w = Math.round(e.size[0] * dpr), hh = Math.round(e.size[1] * dpr);
    if (e.canvas.width !== w || e.canvas.height !== hh) { e.canvas.width = w; e.canvas.height = hh; }
    entry.onResize?.();
  };
  entry.fit = fit;
  hosts.push(entry);
  host.prepend(e.canvas);
  entry.ro = new ResizeObserver(fit); entry.ro.observe(host); fit();
  return {
    set onResize(f) { entry.onResize = f; },
    detach() {
      entry.ro.disconnect();
      const top = hosts[hosts.length - 1] === entry;
      hosts.splice(hosts.indexOf(entry), 1);
      if (!top) return;
      if (e.canvas.parentNode === host) e.canvas.remove();
      const back = hosts[hosts.length - 1];
      if (back) { back.host.prepend(e.canvas); back.fit(); }
    },
  };
}

export const keyOf = (visited, wanted, dark) => `${dark ? 'd' : 'l'}|${[...visited].sort().join(',')}|${[...wanted].sort().join(',')}`;
const nextFrame = () => new Promise((r) => setTimeout(r, 0));

/**
 * Paints the flat atlas into the globe's texture: 8192 wide where the GPU allows (and the
 * device isn't a small, low-memory one), else 4096; in four vertical strips so no canvas
 * passes Safari's 16.7-megapixel limit, uploaded into one mipmapped texture.
 */
export function prepareGlobe(world, visited, wanted, dark) {
  const e = getEngine();
  if (e.failed) return Promise.reject(new Error('WebGL2 unavailable'));
  const key = keyOf(visited, wanted, dark);
  if (e.key === key && e.texture) return Promise.resolve();
  if (e.painting?.key === key) return e.painting.promise;
  const gl = e.gl, job = { key };
  job.promise = (async () => {
    const [, , W, H] = world.frame;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const small = (navigator.deviceMemory && navigator.deviceMemory < 4) || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
    const widths = (small ? [4096] : [8192, 4096]).filter((w) => w <= max);
    if (!widths.length) widths.push(Math.min(4096, max));
    const strip = document.createElement('canvas');
    for (const width of widths) {
      const height = Math.round(width * H / W), levels = Math.floor(Math.log2(width)) + 1, tile = width / 4;
      while (gl.getError() !== gl.NO_ERROR) { /* clear */ }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, width, height);
      if (gl.getError() !== gl.NO_ERROR) { gl.deleteTexture(tex); continue; }
      strip.width = tile; strip.height = height;
      const ctx = strip.getContext('2d');
      if (!ctx) { gl.deleteTexture(tex); continue; }
      let ok = true;
      for (let i = 0; i < 4; i++) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, tile, height);
        await paintPlaces(ctx, world, { rect: [i * W / 4, 0, W / 4, H], width: tile, height, inked: visited, outlined: wanted, dark, sea: true, paperAll: true });
        if (e.painting !== job || e.lost) { gl.deleteTexture(tex); return; }
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, i * tile, 0, gl.RGBA, gl.UNSIGNED_BYTE, strip);
        if (gl.getError() !== gl.NO_ERROR) { ok = false; break; }
        await nextFrame();
      }
      if (!ok) { gl.deleteTexture(tex); continue; }
      // A preview frame may have changed the binding during the last yield.
      if (e.painting !== job || e.lost) { gl.deleteTexture(tex); return; }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      strip.width = strip.height = 1;
      if (e.texture) gl.deleteTexture(e.texture);
      e.texture = tex; e.key = key; e.width = width;
      return;
    }
    throw new Error('The globe’s picture could not be made.');
  })();
  e.painting = job;
  job.promise.finally(() => { if (e.painting === job) e.painting = null; }).catch(() => {});
  return job.promise;
}

const PAPER = { light: [0xFB, 0xF8, 0xF1], dark: [0x1A, 0x22, 0x20] };
const INK = { light: [0x1F, 0x2B, 0x27], dark: [0xEF, 0xE8, 0xD8] };
const unit = (c) => c.map((v) => v / 255);

/** One frame: the globe facing lat/lon, part way (`open`) to the flat world at `target`. */
export function draw({ lat, lon, sphere, target, open = 0, dark, preview = false, shown = 1 }) {
  const e = engine; if (!e || e.failed || e.lost) return;
  const gl = e.gl, u = e.u, [w, hh] = e.size;
  gl.viewport(0, 0, e.canvas.width, e.canvas.height);
  gl.useProgram(e.prog);
  gl.bindVertexArray(e.vao);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.texture ?? e.blank);
  gl.uniform1i(u.map, 0);
  gl.uniform2f(u.size, w, hh); gl.uniform1f(u.dpr, e.dpr);
  gl.uniform2f(u.center, lat * Math.PI / 180, lon * Math.PI / 180);
  gl.uniform2f(u.scene, e.scene[0], e.scene[1]);
  gl.uniform3f(u.sphere, sphere[0], sphere[1], sphere[2]);
  const tg = target ?? [0, 0, w, w * e.scene[1] / e.scene[0]];
  gl.uniform4f(u.target, tg[0], tg[1], tg[2], tg[3]);
  // The flat map wraps sideways, so its band runs the window's full width.
  gl.uniform4f(u.box, -4, tg[1], w + 8, tg[3]);
  gl.uniform1f(u.open, open); gl.uniform1f(u.dark, dark ? 1 : 0); gl.uniform1f(u.preview, preview ? 1 : 0); gl.uniform1f(u.shown, e.texture ? shown : 0);
  gl.uniform3fv(u.paper, unit(dark ? PAPER.dark : PAPER.light));
  gl.uniform3fv(u.ink, unit(dark ? INK.dark : INK.light));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
