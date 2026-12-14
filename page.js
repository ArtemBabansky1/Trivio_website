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
  document.fonts.ready.then(() => {
    const list = selectedService.parentElement;
    let width;
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      requestAnimationFrame(fitServiceText);
    }).observe(list);
  });

  function selectService(next) {
    if (selectedService === next) return;
    const previousCopy = selectedService.querySelector('.service-copy');
    selectedService.setAttribute('aria-expanded', 'false');
    selectedService.removeAttribute('aria-describedby');
    previousCopy.setAttribute('aria-hidden', 'true');

    const nextCopy = next.querySelector('.service-copy');
    next.setAttribute('aria-expanded', 'true');
    next.setAttribute('aria-describedby', nextCopy.id);
    nextCopy.setAttribute('aria-hidden', 'false');
    selectedService = next;
    byId('service-illustration').dispatchEvent(new CustomEvent('policychange', {detail: next.dataset.service}));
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
  pop?.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open')return;
    const box=language.getBoundingClientRect();
    const zoom=box.width/language.offsetWidth;
    pop.style.left=box.left/zoom+'px';
    pop.style.top=(box.bottom+8)/zoom+'px';
  });
})();
