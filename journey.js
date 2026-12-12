(() => {
  const journey = document.querySelector('#journey');
  const chapters = journey.querySelector('.chapters');
  const caption = journey.querySelector('.chapter-caption');
  const tabs = [...chapters.querySelectorAll('button')];
  const panels = tabs.map(button => document.getElementById(button.getAttribute('aria-controls')));
  const [folio, award, reel] = panels;
  const film = reel.querySelector('video');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const captions = [
    'Turn the pages to see the illustration and entry stamp for each country.',
    'Four countries so far. Add Greece to this sample journey to earn the fifth stamp.',
    'Watch the year unfold, one country at a time, in an eight-second film.'
  ];
  const initialMilestone = captions[1];
  function openChapter(index) {
    if (index !== 2) film.pause();
    else if (!film.poster) film.poster = '/assets/collection/journey/finale.jpg';
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-pressed', String(i === index));
      panels[i].hidden = i !== index;
    });
    caption.textContent = captions[index];
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => openChapter(i)));
  caption.textContent = captions[0];
  chapters.hidden = false;

  // Never let the example continue playing under the rest of the gallery.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) film.pause();
    }).observe(film);
  }

  const certificate = award.querySelector('.certificate');
  const stamp = award.querySelector('button');
  stamp.addEventListener('click', () => {
    const earned = certificate.classList.toggle('collected');
    certificate.querySelector('[role=status]').textContent = earned ? 'Collected · October 2026' : '4 of 5 countries';
    stamp.textContent = earned ? 'Reset sample' : 'Mark Greece as visited';
    captions[1] = earned ? 'Greece completes the set. Your fifth country earns a place in the collection.' : initialMilestone;
    caption.textContent = captions[1];
  });

  const places = [
    ['PT','Portugal','February'], ['ES','Spain','March'], ['MA','Morocco','May'],
    ['IT','Italy','August'], ['GR','Greece','October']
  ];
  const stack = folio.querySelector('.leaves');
  const pager = folio.querySelector('.page-turn');
  const label = pager.querySelector('span');
  const current = stack.querySelector('img');
  let position = 0, target = 0, revision = 0, turn;
  async function flip(step) {
    const request = ++revision;
    target = (target + step + places.length) % places.length;
    const [id, name, month] = places[target];
    const next = new Image();
    next.src = '/assets/collection/journey/' + id + '.jpg';
    try { await next.decode(); }
    catch {
      if (request === revision) {
        target = position;
        label.textContent = 'Page unavailable. Try again.';
      }
      return;
    }
    if (request !== revision) return;
    turn?.cancel();
    const old = current.cloneNode();
    old.setAttribute('aria-hidden','true');
    current.alt = name + ', ' + month + ' 2026. Illustrated passport page with entry stamp.';
    current.src = next.src;
    position = target;
    label.textContent = name + ' · ' + (position + 1) + ' of ' + places.length;
    if (reduce.matches || !old.animate || current.src === old.src) return;
    old.style.transformOrigin = step > 0 ? 'left center' : 'right center';
    stack.append(old);
    turn = old.animate([
      {transform:'rotateY(0deg)', opacity:1},
      {transform:'rotateY(' + -step*65 + 'deg)', opacity:.88, offset:.7},
      {transform:'rotateY(' + -step*90 + 'deg)', opacity:0}
    ], {duration:510, easing:'cubic-bezier(.3,.08,.18,1)', fill:'forwards'});
    turn.oncancel = turn.onfinish = () => old.remove();
  }
  pager.hidden = false;
  pager.querySelectorAll('button').forEach((button, i) => {
    button.addEventListener('click', () => flip(i ? 1 : -1));
  });
  pager.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    flip(event.key === 'ArrowRight' ? 1 : -1);
  });
  let start;
  stack.addEventListener('pointerdown', e => {
    start = e.isPrimary ? {id:e.pointerId, x:e.clientX, y:e.clientY} : null;
    if (start) stack.setPointerCapture(e.pointerId);
  });
  stack.addEventListener('pointercancel', () => { start = null; });
  stack.addEventListener('pointerup', e => {
    if (start?.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > Math.max(35, Math.abs(e.clientY - start.y)*1.4)) flip(dx < 0 ? 1 : -1);
    start = null;
  });
  stack.addEventListener('dragstart', e => e.preventDefault());
})();
