// Motion for the explanatory home page: sections rise into view as you scroll, and the hero's layers
// (the menu on the table, the phone in front) drift at different speeds. Nothing here is needed to
// read the page: without this script, or with reduced motion, everything is simply shown.
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function reveal() {
  if (reduce.matches || !('IntersectionObserver' in window)) return;
  const items = document.querySelectorAll('.band h2, .howto li, .detail-copy, .closeup, .rulegrid li, .faqlist details');
  document.documentElement.classList.add('motion');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  items.forEach((el, i) => { el.classList.add('reveal'); el.style.transitionDelay = `${(i % 4) * 60}ms`; io.observe(el); });
  // Tab scrolls a control only just into view, which can be too little to start its fade-in: show it (and any
  // fading block around it) as soon as it has focus, so keyboard focus is never on something invisible
  document.addEventListener('focusin', (e) => {
    for (let el = e.target.closest?.('.reveal:not(.in)'); el; el = el.parentElement?.closest('.reveal:not(.in)')) {
      el.classList.add('in'); io.unobserve(el);
    }
  });
}

function parallax() {
  const layers = [...document.querySelectorAll('.scene [data-depth]')];
  if (!layers.length) return;
  let raf = 0;
  const draw = () => {
    raf = 0;
    const y = reduce.matches ? 0 : Math.min(window.scrollY, 700);
    for (const el of layers) el.style.setProperty('--py', String(-y * 0.12 * Number(el.dataset.depth)));
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(draw); }, { passive: true });
  reduce.addEventListener?.('change', draw);
}

reveal();
parallax();
