/* The four policy compositions are from Tumodo's travel-features slider.
   The Trivio service buttons control a single stage. */
(() => {
  const host = document.getElementById('service-illustration');
  const root = host.attachShadow({mode: 'open'});
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('assets/policies/scenes.css', document.currentScript.src);
  const styled = new Promise(resolve => {
    stylesheet.onload = resolve;
    stylesheet.onerror = resolve;
  });
  root.append(stylesheet);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animateExit = host.hasAttribute('data-animate-exit');
  const travel = 'cubic-bezier(.85,0,.15,1)';
  const settle = 'cubic-bezier(.45,0,.55,1)';
  const cardDuration = 700;
  const cardStagger = 90;
  const labels = {flights:'перелётов', trains:'поездок на поезде', hotels:'проживания', transfer:'трансферов'};
  let canvas, visible = false, ready = false, played = false;
  let leaving = false, pendingScene;

  function fit() {
    if (!canvas) return;
    const [x, y, w, h] = canvas.dataset.view.split(' ').map(Number);
    const {clientWidth: width, clientHeight: height} = host;
    const scale = Math.min(width / w, height / h);
    canvas.style.transform = 'translate(' + ((width - w * scale) / 2 - x * scale) + 'px,' +
      ((height - h * scale) / 2 - y * scale) + 'px) scale(' + scale + ')';
  }
  function distanceToBottom(item, bottom, scale) {
    const anchor = item.dataset.measure
      ? canvas.querySelector('[data-motion-id="'+item.dataset.measure+'"]') : item;
    return (bottom - anchor.getBoundingClientRect().top) / scale + 24;
  }
  function verticalTransform(y) {
    return 'translate3d(0,'+y+'px,0)';
  }
  function enter() {
    if (!canvas || !visible || !ready || played) return;
    played = true;
    canvas.style.visibility = 'visible';
    if (reduced.matches) return;
    const scale = canvas.getBoundingClientRect().width / canvas.offsetWidth;
    const bottom = host.getBoundingClientRect().bottom;
    const cards = Array.from(canvas.querySelectorAll('[data-order]'), item => ({
      item,
      order: Number(item.dataset.order),
      y: Math.max(80, distanceToBottom(item, bottom, scale))
    }));
    for (const {item, order, y} of cards) {
      if (animateExit) {
        item.animate([{transform:verticalTransform(y)}, {transform:verticalTransform(0)}],
          {duration:cardDuration, delay:cardStagger * order, easing:'ease-in-out', fill:'backwards'});
      } else {
        item.animate([
          {translate:'0 '+y+'px', easing:travel},
          {translate:'0 -5px', offset:1250/1600, easing:settle},
          {translate:'0 0'}
        ], {duration:1600, delay:80 + 80 * order, fill:'backwards'});
      }
    }
    for (const element of canvas.querySelectorAll('[data-appear]')) {
      const originalDelay = Number(element.dataset.appear);
      const order = Number(element.closest('[data-order]')?.dataset.order ?? 2);
      const detailStagger = Math.max(0, originalDelay - (830 + 80 * order));
      // Start the details as their card settles so both motions read clearly.
      const delay = animateExit ? cardDuration + cardStagger * order + detailStagger : originalDelay;
      element.animate([{translate:'0 12px',opacity:0},{translate:'0 0',opacity:1}],
        {duration:animateExit ? 320 : 650, delay, easing:settle, fill:'backwards'});
    }
    const car = canvas.querySelector('[data-car]');
    if (car) {
      const offer = canvas.querySelector('[data-motion-id="3330:12574"]');
      const x = 15 - (car.getBoundingClientRect().left - offer.getBoundingClientRect().left) / scale;
      car.style.transformOrigin = 'left center';
      car.animate([{translate:x+'px 0',scale:'1.3 1'},{translate:'0 0',scale:'1'}],
        {
          delay:animateExit ? cardDuration + cardStagger + 45 : 980,
          duration:animateExit ? 650 : 1100,
          easing:animateExit ? 'ease-in-out' : travel,
          fill:'backwards'
        });
    }
  }
  function exitCards() {
    const scale = canvas.getBoundingClientRect().width / canvas.offsetWidth;
    const bottom = host.getBoundingClientRect().bottom;
    // Keep details at their current state if the user switches during an entrance.
    canvas.getAnimations({subtree:true}).forEach(animation => animation.pause());
    const cards = Array.from(canvas.querySelectorAll('[data-order]'), item => {
      const transform = getComputedStyle(item).transform;
      const from = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
      const to = from + Math.max(0, distanceToBottom(item, bottom, scale));
      return {item, order:Number(item.dataset.order), from, to};
    });
    const lastOrder = Math.max(...cards.map(card => card.order));
    const animations = [];
    for (const {item, order, from, to} of cards) {
      if (from === to) continue;
      item.getAnimations().forEach(animation => animation.cancel());
      animations.push(item.animate([{transform:verticalTransform(from)}, {transform:verticalTransform(to)}], {
        duration:390, delay:45 * (lastOrder - order),
        easing:'cubic-bezier(.45,.1,.76,.55)', fill:'both'
      }));
    }

    for (const detail of canvas.querySelectorAll('[data-appear]')) {
      if (detail.closest('[data-order]')) continue;
      const {opacity} = getComputedStyle(detail);
      animations.push(detail.animate([{opacity}, {opacity:0}],
        {duration:160, easing:settle, fill:'both'}));
    }
    return Promise.allSettled(animations.map(animation => animation.finished));
  }
  function prepareScene(key) {
    const template = document.getElementById('policy-'+key);
    const next = document.importNode(template.content.firstElementChild, true);
    next.style.visibility = 'hidden';
    const imagesReady = Promise.all(Array.from(next.querySelectorAll('img'), image => image.decode().catch(()=>{})));
    return {next, imagesReady};
  }
  async function show(key, scene) {
    canvas?.remove();
    canvas = null; ready = false; played = false;
    if (!key) { host.setAttribute('aria-hidden','true'); return; }
    host.removeAttribute('aria-hidden');
    host.setAttribute('aria-label','Настройка правил '+labels[key]);
    const {next, imagesReady} = scene ?? prepareScene(key);
    root.append(next); canvas = next;
    fit();
    await Promise.all([styled, document.fonts.ready, imagesReady]);
    if (canvas !== next) return;
    ready = true; fit(); enter();
  }
  async function select(key) {
    if (key === host.dataset.policy) return;
    host.dataset.policy = key;
    const shouldLeave = animateExit && played && visible && !reduced.matches;
    if (leaving || shouldLeave) pendingScene = key ? prepareScene(key) : undefined;
    if (leaving) return;
    if (shouldLeave) {
      leaving = true;
      await exitCards();
      leaving = false;
    }
    show(host.dataset.policy, pendingScene);
    pendingScene = undefined;
  }

  new ResizeObserver(fit).observe(host);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; enter(); }, {threshold:.08}).observe(host);
  host.addEventListener('policychange', e => select(e.detail));
  reduced.addEventListener('change', () => {
    if (reduced.matches && canvas) canvas.getAnimations({subtree:true}).forEach(a=>a.finish());
  });
  select(document.querySelector('.service-pill[aria-expanded=true]').dataset.service);
})();
