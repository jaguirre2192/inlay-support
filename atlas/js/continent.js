// Small cut-outs from the atlas itself. Frame the recognisable landmass,
// with the Pacific seam moved out of the way for Oceania.
import { h } from 'preact';

const frames = {
  europe: [17100, 600, 7900, 5400],
  asia: [22800, 3100, 13900, 9100],
  africa: [16600, 5150, 11400, 11900],
  'north-america': [2350, 0, 16700, 9800],
  'south-america': [7600, 7900, 9500, 10500],
  oceania: [30000, 8400, 11100, 9200],
};

const outlines = new WeakMap();
function outline(place, wrap) {
  if (outlines.has(place)) return outlines.get(place);
  let d = '';
  for (const ring of place.rings) {
    let lastX, lastY, path = '', points = 0;
    for (let i = 0; i < ring.length; i += 2) {
      const x = Math.round(ring[i] + (wrap && ring[i] < 10000 ? wrap : 0));
      const y = Math.round(ring[i + 1]);
      if (points && Math.abs(x - lastX) + Math.abs(y - lastY) < 75) continue;
      path += (points ? ' ' : 'M') + x + ',' + y;
      lastX = x; lastY = y; points++;
    }
    if (points >= 3) d += path + 'Z';
  }
  outlines.set(place, d);
  return d;
}

export function Continent({ world, group, visited }) {
  const paper = [], ink = [];
  for (const id of world.byGroup[group]) {
    const place = world.places.get(id);
    if (place) (visited.has(id) ? ink : paper).push(outline(place, group === 'oceania' && world.frame[2]));
  }
  return h('svg', { class: 'mini-map', 'aria-hidden': 'true', viewBox: frames[group].join(' ') },
    h('path', { d: paper.join(''), opacity: 0.3 }),
    h('path', { d: ink.join('') }));
}
