import { h } from 'preact';

// Keep the two-letter country code visible until the flag loads, including when offline.
// The key replaces the entire image when filtering reuses a row for another place.
export function Flag({ id }) {
  return h('span', { class: 'flag', 'aria-hidden': 'true' }, id.toUpperCase(),
    h('img', {
      key: id, alt: '', loading: 'lazy', decoding: 'async',
      src: '/print/assets/flags/' + id.toLowerCase() + '.svg',
      onLoad: (event) => event.currentTarget.classList.add('loaded'),
    }));
}
