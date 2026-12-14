/* The phone posters and the editable UI share the original 1332 × 2748 artboard.
   During the entrance the screen is drawn from the original 375 × 812 layers.
   The final frame is the asset used by the Figma page. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const travel = 'cubic-bezier(.85,0,.15,1)';
  const settle = 'cubic-bezier(.45,0,.55,1)';
  const ready = new WeakMap();
  const running = new WeakSet();
  const definitions = [
    ['[data-node-id="7766:1324"]', 'support'],
    ['#support-phone', 'support'],
    ['[data-node-id="7766:1225"] > div', 'flights'],
  ];
  async function mount(host, kind) {
    const poster = host.querySelector(':scope > img');
    await poster.decode();
    const shell = document.createElement('div');
    shell.className = 'phone-ui';
    shell.setAttribute('aria-hidden', 'true');
    const viewport = document.createElement('div');
    viewport.className = 'phone-screen-clip';
    viewport.append(document.querySelector('#screen-' + kind).content.cloneNode(true));
    const screen = viewport.firstElementChild;
    // Match the status bar, hardware, time and lens on the original device.
    const hardware = poster.cloneNode(false);
    hardware.alt = '';
    hardware.removeAttribute('class');
    hardware.removeAttribute('loading');
    hardware.className = 'phone-status';
    shell.append(viewport, hardware);
    host.append(shell);
    const size = () => {
      const width = parseFloat(getComputedStyle(poster).width);
      const height = width * 2748 / 1332;
      shell.style.width = width + 'px';
      shell.style.height = height + 'px';
      screen.style.transform = 'scale(' + (width * 1211.36084 / 1332 / 375) + ',' + (height * 2623 / 2748 / 812) + ')';
    };
    size();
    const observer = new ResizeObserver(size);
    observer.observe(host);
    await Promise.all([document.fonts.ready, ...Array.from(shell.querySelectorAll('img'), im => im.decode())]);
    return { shell, screen };
  }

  function prepare(host, kind) {
    if (!ready.has(host)) ready.set(host, mount(host, kind));
    return ready.get(host);
  }

  function enterLayer(element, frames, at, duration, easing = travel) {
    return element.animate(frames, { delay: at, duration, fill: 'backwards', easing });
  }

  async function playLayers(ui, kind) {
    const { shell, screen } = ui;
    const layer = id => screen.querySelector('[data-screen-layer="' + id + '"]');
    const scene = {
      support: { header:11725, footer:11714, items:[11740,11744,11748,11752,11770], times:[260,980,1690,2340,3140] },
      flights: { header:11992, footer:12010, items:[11776,11805,11834,11863,11892,11927,11960], times:[80,160,240,320,400,480,560] },
    }[kind];
    const animations = [];
    const add = (el, frames, at, duration, ease) => {
      if (el) animations.push(enterLayer(el, frames, at, duration, ease));
    };
    add(layer(scene.header), [{translate:'0 -48px',opacity:0},{translate:'0 0',opacity:1}], 0, 920);
    add(layer(scene.footer), [{translate:'0 55px',opacity:0},{translate:'0 0',opacity:1}], kind==='support'?150:1540,850);
    const groupedMessages = screen.closest('[data-message-motion="grouped"]');
    scene.items.forEach((id,i) => {
      const el = layer(id);
      const chat = kind==='support';
      const from = chat ? ((i===2 || i===4) ? '13px 20px' : '-13px 20px') : '0 110px';
      add(el, [{ translate: from, opacity:0, scale: chat ? '.97' : '1' },
        { translate:'0 -2px', opacity:1, scale:'1', offset:.82 },
        { translate:'0 0', opacity:1, scale:'1' }], scene.times[i], chat?620:1150);
      if (groupedMessages) return;
      // Original SVG icons and text settle after their card's glass background.
      const details = el ? [...el.querySelectorAll('p,img[src$=".svg"]')] : [];
      details.forEach((child,j) => add(child,[{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],scene.times[i]+200+Math.min(j,8)*35,410,settle));
    });
    shell.style.opacity = '1';
    await Promise.all(animations.map(a => a.finished.catch(()=>{})));
    await new Promise(resolve=>setTimeout(resolve,380));
    await shell.animate([{opacity:1},{opacity:0}],{duration:160,easing:'ease-out'}).finished;
    shell.style.opacity = '0';
  }

  async function play(host, kind) {
    if (reduced.matches || running.has(host)) return;
    running.add(host);
    try {
      const ui = await prepare(host, kind);
      if (!reduced.matches) await playLayers(ui, kind);
    } finally { running.delete(host); }
  }

  for (const [selector,kind] of definitions) {
    const host=document.querySelector(selector);
    if (!host) continue;
    const warm=new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting || reduced.matches) return;
      warm.disconnect();prepare(host,kind).catch(()=>{});
    },{rootMargin:'950px 0px'});
    const visible=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting) return;
      visible.disconnect();
      play(host,kind).catch(()=>{});
    },{threshold:.13});
    warm.observe(host); visible.observe(host);
    if (host.id==='support-phone') {
      host.setAttribute('role','button'); host.tabIndex=0;
      host.setAttribute('aria-label','Повторить анимацию чата поддержки');
      host.addEventListener('click',()=>play(host,kind).catch(()=>{}));
      host.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();host.click();}});
    }
  }
})();
