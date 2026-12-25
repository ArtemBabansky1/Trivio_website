(() => {
  const byId = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') document.documentElement.classList.add('keyboard-focus');
  });
  document.addEventListener('pointerdown', () => document.documentElement.classList.remove('keyboard-focus'), {capture: true});

  // Keep the initial copy, crop and intentional line breaks exactly as designed.
  const tabs = [...byId('role-tabs').querySelectorAll('[role=tab]')];
  const panel = byId('role-panel');
  const title = byId('role-title');
  const bullets = [...byId('role-benefits').querySelectorAll('p')];
  const photo = byId('role-photo').querySelector('img');
  const initial = {title: title.textContent.trim(), bullets: bullets.map(p => p.innerHTML), photo: photo.getAttribute('src'), alt: photo.alt};
  const roles = JSON.parse(byId('role-data').textContent);
  const roleContent = panel.querySelector('.role-content');
  const easing = getComputedStyle(document.documentElement).getPropertyValue('--motion-ease-in-out').trim();
  const slideRole = panel.dataset.roleMotion === 'slide';
  let requestedRole = 0;
  let displayedRole = 0;
  let roleVersion = 0;
  let roleFade;

  // Stack the variants in one grid cell so line wrapping sets a stable height at any width.
  function stackRoleVariants(original, fill) {
    const stack = document.createElement('div');
    stack.className = 'role-variants';
    original.before(stack);
    stack.append(original);
    return [original, ...roles.map(role => {
      const variant = original.cloneNode(true);
      variant.removeAttribute('id');
      variant.removeAttribute('data-entry');
      variant.inert = true;
      fill(variant, role);
      stack.append(variant);
      return variant;
    })];
  }

  const variants = slideRole ? [
    stackRoleVariants(title, (heading, role) => { heading.textContent = role.title; }),
    stackRoleVariants(byId('role-benefits'), (list, role) => {
      list.querySelectorAll('p').forEach((point, i) => { point.textContent = role.points[i]; });
    })
  ] : [];

  function fadeRole(to) {
    const duration = to ? (slideRole ? 520 : 400) : (slideRole ? 340 : 250);
    if (slideRole) {
      panel.style.setProperty('--role-duration', duration + 'ms');
      panel.toggleAttribute('data-role-leaving', to === 0);
    }
    const from = getComputedStyle(roleContent).opacity;
    roleFade?.cancel();
    roleContent.style.opacity = String(to);
    roleFade = roleContent.animate([{opacity: from}, {opacity: to}], {duration, easing});
    return roleFade.finished.catch(() => {});
  }

  function renderRole(index, active) {
    displayedRole = index;
    panel.setAttribute('aria-labelledby', tabs[index].id);
    if (slideRole) {
      for (const group of variants) {
        group.forEach((element, i) => { element.inert = i !== index; });
      }
    } else {
      title.textContent = active.title;
      title.setAttribute('aria-label',active.title);
      bullets.forEach((bullet,i) => {
        if (index) bullet.textContent = active.points[i];
        else bullet.innerHTML = initial.bullets[i];
      });
    }
    photo.classList.toggle('alternate-photo', Boolean(index));
    photo.src = active.photo; photo.alt = active.alt;
  }

  async function selectRole(index) {
    if (index === requestedRole) return;
    requestedRole = index;
    const version = ++roleVersion;
    const active = index ? roles[index - 1] : initial;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    if (reduced.matches) {
      roleFade?.cancel();
      panel.removeAttribute('data-role-leaving');
      roleContent.style.opacity = '1';
      renderRole(index, active);
      return;
    }
    if (index !== displayedRole) {
      const nextPhoto = new Image();
      nextPhoto.src = active.photo;
      await Promise.all([fadeRole(0), nextPhoto.decode().catch(() => {})]);
      if (version !== roleVersion) return;
      renderRole(index, active);
    }
    fadeRole(1);
  }
  tabs.forEach((tab,i) => {
    tab.addEventListener('click', () => selectRole(i));
    tab.addEventListener('keydown', event => {
      const keys = {ArrowRight:(i+1)%tabs.length, ArrowLeft:(i+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1};
      if (!(event.key in keys)) return;
      event.preventDefault();
      tabs[keys[event.key]].focus();
      selectRole(keys[event.key]);
    });
  });

  const serviceButtons = [...document.querySelectorAll('[data-service]')];
  let selectedService = serviceButtons.find(button => button.getAttribute('aria-expanded') === 'true');
  // The balanced lines have an intrinsic width smaller than the wrapping limit.
  // Keep the existing horizontal padding and hug the longest rendered line.
  function fitServiceText() {
    for (const button of serviceButtons) {
      const copy = button.querySelector('.service-copy');
      copy.style.removeProperty('width');
      const style = getComputedStyle(copy);
      const zoom = copy.getBoundingClientRect().width / parseFloat(style.width);
      if (!zoom) continue;
      const range = document.createRange();
      range.selectNodeContents(copy);
      const widest = Math.max(...Array.from(range.getClientRects(), r => r.width / zoom));
      copy.style.width = Math.ceil(widest + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 1) + 'px';
      const label = getComputedStyle(button.querySelector('.service-label'));
      button.style.setProperty('--label-width', label.width);
      button.style.setProperty('--label-height', label.height);
      button.style.setProperty('--copy-width', style.width);
      button.style.setProperty('--copy-height', style.height);
    }
  }
  if (selectedService) {
    document.fonts.ready.then(() => {
      const list = selectedService.parentElement;
      let width;
      new ResizeObserver(([entry]) => {
        if (entry.contentRect.width === width) return;
        width = entry.contentRect.width;
        requestAnimationFrame(fitServiceText);
      }).observe(list);
    });
  }

  function selectService(next) {
    if (!selectedService || selectedService === next) return;
    const previousCopy = selectedService.querySelector('.service-copy');
    selectedService.setAttribute('aria-expanded', 'false');
    selectedService.removeAttribute('aria-describedby');
    previousCopy.setAttribute('aria-hidden', 'true');

    const nextCopy = next.querySelector('.service-copy');
    next.setAttribute('aria-expanded', 'true');
    next.setAttribute('aria-describedby', nextCopy.id);
    nextCopy.setAttribute('aria-hidden', 'false');
    selectedService = next;
    byId('service-illustration')?.dispatchEvent(new CustomEvent('policychange', {detail: next.dataset.service}));
  }
  serviceButtons.forEach(button => button.addEventListener('click', () => selectService(button)));

  const viewport = byId('webinar-viewport');
  if (viewport) {
    const track = byId('webinar-track');
    const prev = byId('webinar-prev');
    const next = byId('webinar-next');
    const scrollClock = new Animation(new KeyframeEffect(null, [], {duration: 1000, easing, fill: 'both'}));
    const easeInOut = t => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      scrollClock.currentTime = t * 1000;
      return scrollClock.effect.getComputedTiming().progress;
    };
    let scrollFrame = 0;
    let scrollTarget = null;
    const stopScroll = () => {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollFrame = 0;
      scrollTarget = null;
    };
    const scrollCards = dir => {
      const step = parseFloat(getComputedStyle(track.firstElementChild).width) + parseFloat(getComputedStyle(track).columnGap);
      const end = viewport.scrollWidth - viewport.clientWidth;
      const base = scrollFrame && scrollTarget !== null ? scrollTarget : viewport.scrollLeft;
      const raw = (Math.round(base / step) + dir) * step;
      const target = Math.max(0, Math.min(end, raw >= end - 2 ? end : raw));
      if (reduced.matches || Math.abs(target - viewport.scrollLeft) < 1) {
        stopScroll();
        viewport.scrollLeft = target;
        syncArrows();
        return;
      }
      const start = viewport.scrollLeft;
      const distance = target - start;
      const duration = 560;
      const started = performance.now();
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollTarget = target;
      const tick = now => {
        const t = Math.min(1, (now - started) / duration);
        viewport.scrollLeft = start + distance * easeInOut(t);
        if (t < 1) {
          scrollFrame = requestAnimationFrame(tick);
        } else {
          scrollFrame = 0;
          scrollTarget = null;
          syncArrows();
        }
      };
      scrollFrame = requestAnimationFrame(tick);
    };
    function syncArrows() {
      prev.disabled=viewport.scrollLeft<=1;
      next.disabled=viewport.scrollLeft>=viewport.scrollWidth-viewport.clientWidth-2;
    }
    prev.addEventListener('click',()=>scrollCards(-1));
    next.addEventListener('click',()=>scrollCards(1));
    viewport.addEventListener('scroll',syncArrows,{passive:true});
    viewport.addEventListener('wheel',stopScroll,{passive:true});
    viewport.addEventListener('touchstart',stopScroll,{passive:true});
    new ResizeObserver(syncArrows).observe(viewport);
    viewport.addEventListener('keydown', e=>{
      if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
      e.preventDefault();scrollCards(e.key==='ArrowLeft'?-1:1);
    });
    let drag=null, suppressClick=false;
    viewport.addEventListener('pointerdown', e=>{
      stopScroll();
      if(e.pointerType!=='mouse' || e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,left:viewport.scrollLeft};
    });
    viewport.addEventListener('dragstart',e=>e.preventDefault());
    viewport.addEventListener('pointermove',e=>{
      if(!drag || drag.id!==e.pointerId)return;
      const delta=e.clientX-drag.x;
      if(!viewport.hasPointerCapture(e.pointerId) && Math.abs(delta)<6)return;
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add('dragging');
      const zoom=viewport.getBoundingClientRect().width/viewport.offsetWidth;
      viewport.scrollLeft=drag.left-delta/zoom;
      suppressClick=true;
    });
    function release() {
      drag=null;viewport.classList.remove('dragging');
      setTimeout(()=>{suppressClick=false;},0);
    }
    window.addEventListener('pointerup',release);
    window.addEventListener('pointercancel',release);
    viewport.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopPropagation();}},true);
    syncArrows();
  }

  // Each local form uses native validation; no contact data is stored or sent.
  const result=byId('form-result');
  document.querySelectorAll('form[aria-label]').forEach(form=>{
    const phone=form.querySelector('input[type=tel]');
    if (phone) {
      phone.maxLength=28;
      phone.addEventListener('input',()=>{
        const digits=phone.value.replace(/\D/g,'').length;
        phone.setCustomValidity(phone.value && (digits<7 || digits>15) ? 'Введите номер телефона от 7 до 15 цифр.' : '');
      });
    }
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(form.reportValidity()) result.showModal();
    });
  });
  result.addEventListener('click',event=>{if(event.target===result) {
    const b=result.getBoundingClientRect();
    if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom) result.close();
  }});
  const language=byId('language'), pop=byId('language-options');
  let activeLanguageTrigger = language;
  language?.addEventListener('click', () => { activeLanguageTrigger = language; });
  pop?.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open' || !activeLanguageTrigger)return;
    const box=activeLanguageTrigger.getBoundingClientRect();
    const zoom=box.width/activeLanguageTrigger.offsetWidth;
    pop.style.left=box.left/zoom+'px';
    pop.style.top=(box.bottom+8)/zoom+'px';
  });

  // Floating sticky header: mirrors #header-row, reveals on scroll-up below #clients,
  // adapts to dark sections (#stories, #footer), and hides when #clients re-enters at top.
  const heroHeader = byId('header-row');
  const clientsSection = byId('clients');
  if (heroHeader && clientsSection) {
    const wrapper = document.createElement('div');
    wrapper.id = 'floating-header';
    wrapper.className = 'floating-header';
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.inert = true;

    const bar = document.createElement('div');
    bar.className = 'floating-header-bar';

    const row = heroHeader.cloneNode(true);
    row.removeAttribute('id');
    row.removeAttribute('data-entry');
    row.removeAttribute('data-entered');
    row.classList.add('floating-header-row');

    const actions = row.querySelector('[data-node-id="7622:1805"]');
    if (actions) actions.classList.add('floating-header-actions');

    const clonedPop = row.querySelector('#language-options');
    if (clonedPop) clonedPop.remove();

    const clonedLang = row.querySelector('#language');
    if (clonedLang) {
      clonedLang.id = 'floating-language';
      clonedLang.addEventListener('click', () => { activeLanguageTrigger = clonedLang; });
    }

    const logoImg = row.querySelector('img[src*="trivio-logo.svg"]');
    if (logoImg) {
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 -0.5 131.6 33.6');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('overflow', 'visible');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('class', 'floating-header-logo');
      const paths = [
        'M97.7184 6.23092C97.7184 7.4076 96.8046 8.35653 95.6713 8.35653C94.5374 8.35653 93.6236 7.4076 93.6236 6.23092H89.931V32.1175H93.6236C93.6236 30.9409 94.5374 29.992 95.6713 29.992C96.8046 29.992 97.7184 30.9409 97.7184 32.1175H101.412V19.1742V6.23092H97.7184Z',
        'M17.6991 23.4625V32.1186H13.8333C6.74614 32.1186 3.22147 28.5878 3.22147 21.5263V14.7305H0V6.22627H3.22147V9.53674e-07H13.3785V6.22627H17.5854V14.7305H13.3785V21.7161C13.3785 22.3236 13.5302 22.7791 13.8333 23.0449C14.1365 23.3107 14.5913 23.4625 15.2736 23.4625H17.6991Z',
        'M35.5181 7.13612C36.9969 6.21504 38.5895 5.75451 40.182 5.75451V16.7691H37.3002C35.3664 16.7691 33.9634 17.1145 33.0534 17.8054C32.1433 18.4962 31.6883 19.6859 31.6883 21.4129V32.1205H21.5262V5.9464H31.6883V10.7821C32.7501 9.28531 34.0392 8.0572 35.5181 7.13612Z',
        'M72.0138 22.4385L76.177 6.23092H87.0631L78.3929 32.1175H65.5968L56.9267 6.23092H67.8127L72.0138 22.4385Z',
        'M110.907 30.9841C108.824 29.9087 107.196 28.3341 106.022 26.2986C104.848 24.2631 104.28 21.882 104.28 19.1552C104.28 16.4284 104.848 14.0473 106.022 12.0118C107.196 9.97631 108.824 8.44012 110.907 7.36474C112.99 6.28941 115.3 5.75172 117.913 5.75172C120.526 5.75172 122.836 6.28941 124.919 7.36474C127.002 8.44012 128.63 10.0147 129.804 12.0118C130.978 14.0473 131.546 16.4284 131.546 19.1552C131.546 21.882 130.978 24.2631 129.804 26.2986C128.63 28.3341 127.002 29.8703 124.919 30.9841C122.836 32.0978 120.526 32.5971 117.913 32.5971C115.3 32.5971 112.99 32.0978 110.907 30.9841ZM120.299 22.5733C120.943 21.8052 121.246 20.6914 121.246 19.1936C121.246 17.6958 120.905 16.582 120.299 15.8139C119.655 15.0459 118.86 14.6618 117.913 14.6618C116.966 14.6618 116.171 15.0459 115.527 15.8139C114.884 16.582 114.581 17.6958 114.581 19.1936C114.581 20.6914 114.884 21.8052 115.527 22.5733C116.133 23.3414 116.966 23.7255 117.951 23.7255C118.935 23.7255 119.655 23.3414 120.299 22.5733Z',
        'M46.9047 32.1175C46.9047 30.9426 47.8569 29.9951 49.0375 29.9951C50.2181 29.9951 51.1703 30.9426 51.1703 32.1175H55.0169V6.23092H51.1703C51.1703 7.4059 50.2181 8.35343 49.0375 8.35343C47.8569 8.35343 46.9047 7.4059 46.9047 6.23092H43.0581V32.0797L46.9047 32.1175Z'
      ];
      for (const d of paths) {
        const p = document.createElementNS(svgNS, 'path');
        p.setAttribute('d', d);
        p.setAttribute('fill', 'currentColor');
        svg.append(p);
      }
      logoImg.replaceWith(svg);
    }

    row.querySelectorAll('[data-node-id]').forEach(el => el.removeAttribute('data-node-id'));
    row.removeAttribute('data-node-id');

    bar.append(row);
    wrapper.append(bar);
    document.body.append(wrapper);

    const darkSections = [byId('stories'), byId('footer')].filter(Boolean);
    let lastY = window.scrollY;
    let deltaAccum = 0;
    let visible = false;
    let rafId = 0;

    function setVisible(next) {
      if (visible === next) return;
      visible = next;
      wrapper.classList.toggle('is-visible', next);
      wrapper.setAttribute('aria-hidden', String(!next));
      wrapper.inert = !next;
      if (!next && pop && activeLanguageTrigger === clonedLang && pop.matches(':popover-open')) {
        pop.hidePopover();
      }
    }

    function syncTheme() {
      const scale = bar.offsetWidth ? bar.getBoundingClientRect().width / bar.offsetWidth : 1;
      const probeY = 51 * scale;
      const onDark = darkSections.some(section => {
        const rect = section.getBoundingClientRect();
        return rect.top <= probeY && rect.bottom >= probeY;
      });
      wrapper.classList.toggle('is-dark', onDark);
    }

    function onScroll() {
      rafId = 0;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;

      syncTheme();

      // Hide whenever #clients (the two client marquee rows) is visible at or above top of viewport.
      if (clientsSection.getBoundingClientRect().bottom > 0) {
        deltaAccum = 0;
        setVisible(false);
        return;
      }

      if (dy === 0) return;
      if ((dy > 0 && deltaAccum < 0) || (dy < 0 && deltaAccum > 0)) deltaAccum = 0;
      deltaAccum += dy;

      if (deltaAccum <= -10) {
        setVisible(true);
      } else if (deltaAccum >= 10) {
        setVisible(false);
      }
    }

    const scheduleScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(onScroll);
    };
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', syncTheme, { passive: true });
    syncTheme();
  }

  // Lock each client marquee's loop distance to the exact CSS-pixel offset between groups.
  const tracks = [...document.querySelectorAll('.client-track')];
  if (tracks.length) {
    const syncMarquees = () => {
      for (const track of tracks) {
        const groups = track.querySelectorAll('.client-group');
        if (groups.length < 2) continue;
        const shift = groups[1].offsetLeft - groups[0].offsetLeft;
        if (shift > 0) track.style.setProperty('--marquee-shift', -shift + 'px');
      }
    };
    const logos = tracks.flatMap(t => [...t.querySelectorAll('img')]);
    Promise.all(logos.map(img => img.decode().catch(() => {}))).then(syncMarquees);
    syncMarquees();
    window.addEventListener('resize', syncMarquees, { passive: true });
  }

  // Custom progress-fill vertical scrollbar (V2).
  const v2Scrollbar = byId('v2-scrollbar');
  const v2ScrollFill = byId('v2-scrollbar-fill');
  if (v2Scrollbar && v2ScrollFill) {
    let sbRaf = 0;
    const syncScrollbar = () => {
      sbRaf = 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      v2ScrollFill.style.height = (progress * 100).toFixed(3) + '%';
    };
    const scheduleScrollbar = () => {
      if (!sbRaf) sbRaf = requestAnimationFrame(syncScrollbar);
    };
    const scrubTo = (clientY) => {
      const rect = v2Scrollbar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: ratio * maxScroll, behavior: 'auto' });
    };
    let dragging = false;
    v2Scrollbar.addEventListener('pointerdown', (e) => {
      dragging = true;
      v2Scrollbar.classList.add('is-dragging');
      try { v2Scrollbar.setPointerCapture(e.pointerId); } catch {}
      scrubTo(e.clientY);
    });
    v2Scrollbar.addEventListener('pointermove', (e) => {
      if (dragging) scrubTo(e.clientY);
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      v2Scrollbar.classList.remove('is-dragging');
      try { if (v2Scrollbar.hasPointerCapture(e.pointerId)) v2Scrollbar.releasePointerCapture(e.pointerId); } catch {}
    };
    v2Scrollbar.addEventListener('pointerup', endDrag);
    v2Scrollbar.addEventListener('pointercancel', endDrag);
    v2Scrollbar.addEventListener('click', (e) => scrubTo(e.clientY));
    window.addEventListener('scroll', scheduleScrollbar, { passive: true });
    window.addEventListener('resize', scheduleScrollbar, { passive: true });
    new ResizeObserver(scheduleScrollbar).observe(document.documentElement);
    syncScrollbar();
  }
})();
