/* Naura RevealWords / RevealCopy and lib/framer, expressed as native web
   animations. The spring curves below were sampled by the same Motion spring
   generator as Naura (visualDuration .72, bounce .04 / .60, bounce .20). */
(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches || !('IntersectionObserver' in window)) return;
  const root=document.documentElement;
  const ease='cubic-bezier(.16,1,.3,1)';
  const wordSpring='linear(0,.0214,.0746,.1463,.2273,.3111,.3934,.4714,.5434,.6087,.667,.7184,.7632,.8019,.8351,.8634,.8873,.9074,.9243,.9383,.9499,.9595,.9674,.9738,.9791,.9834,.9868,.9896,.9918,.9936,.995,.9962,.997,.9977,.9983,.9987,1)';
  const copySpring='linear(0,.0314,.1086,.2111,.3239,.4369,.5433,.6392,.7227,.7932,.8511,.8975,.9336,.961,.9811,.9952,1.0047,1.0106,1.0138,1.0151,1.015,1.0141,1.0127,1.011,1.0093,1.0076,1.0061,1.0047,1.0036,1.0026,1.0018,1.0012,1,1)';
  const countFormat = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' });
  const countClock = new Animation(new KeyframeEffect(null, [], { duration: 1000, easing: 'cubic-bezier(0.83, 0, 0.17, 1)', fill: 'both' }));
  const countJobs = new Set();
  function sampleCount(fraction) {
    if (fraction <= 0) return 0;
    if (fraction >= 1) return 1;
    countClock.currentTime = fraction * 1000;
    return countClock.effect.getComputedTiming().progress;
  }
  const pageTokens = getComputedStyle(root);
  const slide = {
    from: { opacity: 0, translate: '0 100%' }, to: { opacity: 1, translate: '0 0' },
    duration: parseFloat(pageTokens.getPropertyValue('--hero-device-duration')),
    easing: pageTokens.getPropertyValue('--motion-ease-in-out').trim()
  };
  const styles = {
    'hero-device': { ...slide, from: { opacity: 1, translate: '0 100%' }, to: { opacity: 1, translate: '0 0' } },
    'pocket-device': { ...slide, from: { opacity: 1, translate: '0 100%' }, to: { opacity: 1, translate: '0 0' } },
    'hero-gradient': {
      from: { opacity: 0, filter: 'blur(64px)' }, to: { opacity: 1, filter: 'blur(0px)' },
      duration: 1800, easing: ease
    },
    'feature-card': { ...slide, from: {opacity: 0}, to: {opacity: 1} },
    handset: { ...slide, from: {opacity: 0, translate: '0 100px'} },
    'hero-rise': {from:{opacity:0,translate:'0 40px'},to:{opacity:1,translate:'0 0'}, duration:700},
    'hero-copy': {from:{opacity:0,translate:'0 35px'},to:{opacity:1,translate:'0 0'}, duration:1050,easing:copySpring},
    // Keep reading positions fixed and unify all section/card fades with feature-card.
    rise: { ...slide, from: { opacity: 0 }, to: { opacity: 1 } },
    copy: { ...slide, from: { opacity: 0 }, to: { opacity: 1 } },
    card: { ...slide, from: { opacity: 0 }, to: { opacity: 1 } },
    object: {from:{opacity:0,translate:'0 45px',transform:'perspective(900px) rotateX(12deg) rotateY(-9deg) scale(.92)'},to:{opacity:1,translate:'0 0',transform:'perspective(900px) rotateX(0) rotateY(0) scale(1)'},duration:1050},
    photo: { ...slide, from: { opacity: 0 }, to: { opacity: 1 } },
    'photo-background': { ...slide, from: { opacity: 0 }, to: { opacity: 1 } },
    device:{from:{opacity:0,translate:'0 72px',scale:'.97'},to:{opacity:1,translate:'0 0',scale:'1'},duration:1150},
  };
  const headingWords = new WeakMap();
  function splitWords(heading) {
    // Preserve the author's spaces, non-breaking spaces and explicit <br>s.
    const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode()) nodes.push(walker.currentNode);
    const words=[];
    for (const node of nodes) {
      const fragment=document.createDocumentFragment();
      for (const token of node.data.split(/([ \t\r\n]+)/)) {
        if (!token || !token.trim()) { fragment.append(token); continue; }
        const word=document.createElement('span');
        word.textContent=token;word.className='reveal-word';words.push(word);fragment.append(word);
      }
      node.replaceWith(fragment);
    }
    return words;
  }

  function enter(element) {
    if (!element || element.dataset.entered) return;
    element.dataset.entered='true';
    observer.unobserve(element);
    if (reduce.matches) return;
    const delay=Number(element.dataset.delay || 0);
    if(element.dataset.entry==='words') {
      const prepared = headingWords.get(element);
      const words = prepared?.[0]?.isConnected ? prepared : splitWords(element);
      for(const [i,word] of words.entries()) {
        word.animate([{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)'}],
          {duration:1100,delay:delay+i*65,easing:wordSpring,fill:'backwards'});
      }
      return;
    }
    const type = element.dataset.entry;
    if (type === 'count') {
      const finalText = element.textContent.trim();
      const match = finalText.match(/^(.*?)(\d[\d\s\u00a0]*)(.*)$/);
      if (!match) return;
      const [, prefix, rawNumber, suffix] = match;
      const target = Number(rawNumber.replace(/[\s\u00a0]+/g, ''));
      if (!Number.isFinite(target)) return;
      element.setAttribute('aria-label', finalText);
      const duration = Number(element.dataset.duration || 1500);
      element.textContent = prefix + '0' + suffix;
      const startAt = performance.now() + delay;
      const job = {
        frame: 0,
        finish() {
          cancelAnimationFrame(this.frame);
          element.textContent = finalText;
          countJobs.delete(this);
        }
      };
      countJobs.add(job);
      function step(now) {
        const elapsed = now - startAt;
        if (elapsed <= 0) {
          job.frame = requestAnimationFrame(step);
          return;
        }
        const fraction = Math.min(1, elapsed / duration);
        if (fraction >= 1) {
          job.finish();
          return;
        }
        const value = Math.round(target * sampleCount(fraction));
        const formatted = prefix + countFormat.format(value) + suffix;
        if (element.textContent !== formatted) element.textContent = formatted;
        job.frame = requestAnimationFrame(step);
      }
      job.frame = requestAnimationFrame(step);
      return;
    }
    if (type === 'route-pills') {
      const drop = element.offsetHeight + 4;
      element.querySelectorAll('.v2-route-badge').forEach((badge, index) => {
        badge.animate([{translate: '0 ' + drop + 'px'}, {translate: '0 0'}],
          {duration: slide.duration, easing: slide.easing, delay: delay + index * 160, fill: 'backwards'});
      });
      element.querySelectorAll('.v2-route-sep').forEach((sep, index) => {
        sep.animate([{opacity: 0}, {opacity: 1}],
          {duration: 520, easing: ease, delay: delay + 260 + index * 160, fill: 'backwards'});
      });
      return;
    }
    if (type === 'route-arc') {
      const arcSvg = element.querySelector('.v3-route-arc-svg');
      if (arcSvg) {
        arcSvg.animate([{clipPath: 'inset(0 100% 0 0)'}, {clipPath: 'inset(0 0% 0 0)'}],
          {duration: 980, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', delay, fill: 'backwards'});
      }
      // Lead with the rightmost badge (bus -> plane -> train) so all 3 emerge left-to-right along the arc without colliding.
      const nodes = [...element.querySelectorAll('.v3-route-node')].reverse();
      const durations = [1200, 1050, 900];
      nodes.forEach((node, index) => {
        const target = node.dataset.arcStop || '50%';
        node.animate([{offsetDistance: '0%'}, {offsetDistance: target}], {
          duration: durations[index] || 1000,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          delay: delay + index * 160,
          fill: 'backwards'
        });
      });
      return;
    }
    if (type === 'card-art' || type === 'logo-sequence') {
      const artwork = type === 'logo-sequence' ? [...element.children] : [element];
      const card = element.closest('[data-entry="feature-card"], [data-entry="static-card"]');
      const distance = (card ? card.offsetHeight : element.offsetHeight) + 2;
      artwork.forEach((item, index) => {
        item.animate([{translate: '0 ' + distance + 'px'}, {translate: '0 0'}],
          {duration: slide.duration, easing: slide.easing, delay: delay + index * 160, fill: 'backwards'});
      });
      return;
    }
    if (type === 'gauge' || type === 'columns' || type === 'pocket-stage' || type === 'static-card') return; // CSS animates the shapes as a group; static containers never fade.
    const effect = element.hasAttribute('data-reveal-group')
      ? styles['feature-card']
      : styles[type];
    if(effect) element.animate([effect.from,effect.to],{duration:effect.duration,delay,easing:effect.easing || ease,fill:'backwards'});
  }
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries) if(e.isIntersecting) enter(e.target);
  },{threshold:.02,rootMargin:'0px 0px -2% 0px'});
  // Trigger the shell, heading and artwork from the card boundary. Two cards
  // on the same row therefore start together even if their illustrations sit
  // at different heights inside them.
  const groups = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const card = entry.target;
      groups.unobserve(card);
      enter(card);
      card.querySelectorAll('[data-entry]').forEach(enter);
    }
  }, {threshold:0, rootMargin:'96px 0px'});
  const elements=[...document.querySelectorAll('[data-entry]')];
  // Prepare text before scrolling; the visibility callback only starts its animation.
  for (const element of elements) {
    if (element.dataset.entry === 'words') headingWords.set(element, splitWords(element));
    if (element.dataset.entry === 'hero-device' || element.dataset.entry === 'hero-gradient') { enter(element); continue; }
    const group = element.closest('[data-reveal-group]');
    if (!group) observer.observe(element);
    else if (group === element) groups.observe(group);
  }
  root.classList.add('motion-ready');
  document.addEventListener('focusin',e=>{
    // A keyboard jump into a section immediately reveals its interactive context.
    let element=e.target;
    while(element) {if(element.hasAttribute('data-entry')) enter(element);element=element.parentElement;}
  });
  reduce.addEventListener('change',e=>{
    if(!e.matches)return;
    root.classList.remove('motion-ready');observer.disconnect();groups.disconnect();
    for (const job of [...countJobs]) job.finish();
    for (const animation of document.getAnimations()) {
      if (animation.playState !== 'finished' && Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
    }
  });
})();
