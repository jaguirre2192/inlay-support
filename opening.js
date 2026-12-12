(() => {
  const opening = document.querySelector('.opening');
  const video = opening.querySelector('.orb');
  const panels = [...opening.querySelectorAll('.stage > *')];
  const views = opening.querySelector('.views');
  const buttons = views.querySelectorAll('button');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0, visible = false, manual = false;

  function updateMotion() {
    if (!visible || selected !== 0 || document.hidden || reduce.matches || navigator.connection?.saveData) {
      video.pause();
      return;
    }
    if (!video.src) video.src = video.dataset.src;
    if (!video.ended) video.play().catch(() => {}); // The poster stands alone.
  }

  function selectView(index) {
    selected = index;
    panels.forEach((panel, i) => {
      panel.setAttribute('aria-hidden', String(i !== index));
      buttons[i].setAttribute('aria-pressed', String(i === index));
    });
    if (index === 0 && video.ended) video.currentTime = 0;
    updateMotion();
  }

  views.hidden = false;
  buttons.forEach((button, i) => {
    button.onclick = () => {
      manual = true;
      selectView(i);
    };
  });
  // A deliberate selection always wins. Keep scrolling entirely native.
  const wide = matchMedia('(min-width: 950px) and (min-height: 650px)');
  window.addEventListener('scroll', () => {
    if (manual || reduce.matches || !wide.matches || document.querySelector('dialog[open]')) return;
    const progress = window.scrollY / innerHeight;
    const next = progress < .12 ? 0 : progress < .32 ? 1 : 2;
    if (selected !== next) selectView(next);
  }, { passive: true });
  reduce.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateMotion();
  }).observe(video);

  const platform = /Android/i.test(navigator.userAgent) ? 'android' :
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'apple' : null;
  if (platform) opening.querySelector('[data-os="' + platform + '"]').classList.add('preferred');
  const install = document.querySelector('.install');
  const scan = opening.querySelector('.scan');
  if (install.showModal) {
    scan.hidden = false;
    scan.onclick = () => install.showModal();
    install.addEventListener('click', e => {
      if (e.target === install && !install.matches(':hover')) install.close();
    });
  }
})();
