/* Consume the private fragment before fetching the editor or its assets. */
window.inlayIncomingPrint = location.hash === '#editor' ? '' : location.hash.slice(1);
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
const studioURL = new URL(location.href);
if (studioURL.searchParams.get('sample') === '1') {
  if (window.inlayIncomingPrint) {
    // A private print link always takes precedence, including after a reload.
    studioURL.searchParams.delete('sample');
    history.replaceState(null, '', studioURL);
  } else {
    document.documentElement.dataset.sample = 'true';
  }
}
