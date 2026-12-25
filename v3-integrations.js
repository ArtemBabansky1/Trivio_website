/* Version 3 — Interactive Integrations Accordion + Continuously Morphing Architecture Diagram.
   Every node, bezier wire, and data-packet stays mounted and smoothly transforms into the next
   integration topology, strictly centered inside the 605 x 450 white card. */
(() => {
  const root = document.getElementById('v3-integrations');
  if (!root) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const items = [...root.querySelectorAll('.v3-acc-item')];
  const stage = root.querySelector('.v3-diag-stage');
  const nodeEls = [...root.querySelectorAll('.v3-node')];
  const edgeEls = [...root.querySelectorAll('.v3-edge')];
  const packetEls = [...root.querySelectorAll('.v3-packet')];

  if (!stage || nodeEls.length < 5 || edgeEls.length < 5) return;

  const ICONS = {
    trivio: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    shieldCheck: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 9.8-4-1.6-7-5.3-7-9.8V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
    penSign: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    folderCheck: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="M9.5 13.5l1.8 1.8 3.7-3.8"/>',
    plane: '<path d="M17.8 19.2L16 11l3.5-3.5a1.5 1.5 0 0 0-2.1-2.1L14 8.9 5.8 7.1 4.4 8.5l6.4 3.4-2.8 2.8-2.4-.6-1.1 1.1 3.2 1.8 1.8 3.2 1.1-1.1-.6-2.4 2.8-2.8 3.4 6.4 1.6-1.1z"/>',
    exchange: '<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/><circle cx="12" cy="12" r="2"/>',
    fileCheck: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5"/><path d="M9.5 14.5l1.8 1.8 3.5-3.6"/>',
    receipt: '<path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3H5z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    database: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>',
    chartBars: '<path d="M4 20h16"/><rect x="6" y="12" width="3" height="8" rx="1"/><rect x="11" y="7" width="3" height="13" rx="1"/><rect x="16" y="10" width="3" height="10" rx="1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a4.5 4.5 0 0 1 5 5"/>',
    orgTree: '<rect x="9" y="3" width="6" height="4" rx="1"/><rect x="3" y="16" width="6" height="4" rx="1"/><rect x="15" y="16" width="6" height="4" rx="1"/><path d="M12 7v4M6 16v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M9.5 15l1.7 1.7 3.3-3.4"/>',
    codeApi: '<path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/><path d="M14 5l-4 14"/>',
    layers: '<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>',
    keyLock: '<circle cx="8" cy="14" r="4"/><path d="M11.2 11.2L20 4"/><path d="M17 6.5l2 2M14.5 8.5l2 2"/>',
    pieChart: '<path d="M12 3a9 9 0 1 0 9 9h-9V3z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17"/><ellipse cx="12" cy="12" rx="4" ry="9"/>'
  };

  function iconMarkup(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.trivio}</svg>`;
  }

  // Coordinate space: 605 x 450 — balanced 44px equal outer margin on all 4 sides
  // (left = 44, right = 44, top = 44, bottom = 44) for node size 164 x 64 (half 82 x 32)
  // and hub size 176 x 70 centered at (302.5, 225).
  // Accent palette from Figma 8047:2935: Blue (#0055FE), Orange (#F96C00), Purple (#754CFF), Pink (#EC72FF).
  const STATES = {
    '1c-erp': {
      nodes: [
        { x: 302.5, y: 225, title: '1С:БП и ERP', sub: 'Учётный контур', icon: 'database', accent: '' },
        { x: 184, y: 76, title: 'Trivio', sub: 'Билеты и отели', icon: 'plane', accent: '' },
        { x: 421, y: 76, title: 'Закрывающие', sub: 'Счета, акты, УПД', icon: 'fileCheck', accent: 'orange' },
        { x: 126, y: 374, title: 'Авансовый отчёт', sub: 'АО-1 в 1 клик', icon: 'clipboard', accent: 'pink' },
        { x: 479, y: 374, title: 'Проводки и НДС', sub: 'Счета 71 · 26 · 44', icon: 'chartBars', accent: 'purple' }
      ],
      edges: [
        { from: 1, to: 0, bend: -24, primary: true, dashed: false, bidir: false },
        { from: 1, to: 2, bend: 14, primary: false, dashed: true, bidir: false },
        { from: 2, to: 0, bend: 24, primary: true, dashed: false, bidir: false },
        { from: 0, to: 3, bend: -26, primary: true, dashed: false, bidir: false },
        { from: 0, to: 4, bend: 26, primary: true, dashed: false, bidir: false }
      ]
    },

    '1c-zup': {
      nodes: [
        { x: 302.5, y: 225, title: 'Trivio', sub: 'Профили и лимиты', icon: 'trivio', accent: '' },
        { x: 126, y: 118, title: '1С:ЗУП', sub: 'Кадры и паспорта', icon: 'users', accent: 'orange' },
        { x: 126, y: 332, title: 'Оргструктура', sub: 'Отделы и филиалы', icon: 'orgTree', accent: '' },
        { x: 479, y: 76, title: 'Приказ Т-9', sub: 'Автосоздание', icon: 'fileCheck', accent: 'pink' },
        { x: 479, y: 374, title: 'Табель и статус', sub: 'Отмены и правки', icon: 'calendar', accent: 'purple' }
      ],
      edges: [
        { from: 1, to: 0, bend: -22, primary: true, dashed: false, bidir: true },
        { from: 2, to: 0, bend: 22, primary: true, dashed: false, bidir: false },
        { from: 0, to: 3, bend: -24, primary: true, dashed: false, bidir: false },
        { from: 0, to: 4, bend: 24, primary: true, dashed: false, bidir: false },
        { from: 3, to: 4, bend: 18, primary: false, dashed: true, bidir: false }
      ]
    },

    'edo': {
      nodes: [
        { x: 302.5, y: 225, title: 'Оператор ЭДО', sub: 'Диадок · СБИС', icon: 'exchange', accent: '' },
        { x: 126, y: 76, title: 'Поставщики', sub: 'Авиа, ж/д и отели', icon: 'plane', accent: '' },
        { x: 126, y: 374, title: 'Trivio · Реестр', sub: 'Сводный УПД / Акт', icon: 'receipt', accent: 'orange' },
        { x: 479, y: 76, title: 'Бухгалтерия', sub: 'Подпись УКЭП', icon: 'shieldCheck', accent: 'pink' },
        { x: 479, y: 374, title: 'Вычет НДС', sub: 'Архив ФНС · ПДП', icon: 'folderCheck', accent: 'purple' }
      ],
      edges: [
        { from: 1, to: 0, bend: -24, primary: true, dashed: false, bidir: false },
        { from: 2, to: 0, bend: 24, primary: true, dashed: false, bidir: false },
        { from: 0, to: 3, bend: -24, primary: true, dashed: false, bidir: false },
        { from: 0, to: 4, bend: 24, primary: true, dashed: false, bidir: false },
        { from: 3, to: 4, bend: 18, primary: false, dashed: true, bidir: false }
      ]
    },

    'kedo': {
      nodes: [
        { x: 302.5, y: 225, title: 'Trivio · КЭДО', sub: 'HRlink · Контур', icon: 'trivio', accent: '' },
        { x: 126, y: 76, title: 'Сотрудник', sub: 'Заявка на поездку', icon: 'user', accent: '' },
        { x: 479, y: 76, title: 'Руководитель', sub: 'Приказ Т-9 · УКЭП', icon: 'shieldCheck', accent: 'orange' },
        { x: 184, y: 374, title: 'Подпись онлайн', sub: 'УНЭП · Госключ', icon: 'penSign', accent: 'purple' },
        { x: 421, y: 374, title: 'АО-1 и архив', sub: 'Хранение без бумаг', icon: 'folderCheck', accent: 'pink' }
      ],
      edges: [
        { from: 1, to: 0, bend: -22, primary: true, dashed: false, bidir: false },
        { from: 0, to: 2, bend: -22, primary: true, dashed: false, bidir: false },
        { from: 0, to: 3, bend: -22, primary: true, dashed: false, bidir: false },
        { from: 3, to: 4, bend: -14, primary: true, dashed: false, bidir: false },
        { from: 0, to: 4, bend: 22, primary: false, dashed: true, bidir: false }
      ]
    },

    'api': {
      nodes: [
        { x: 302.5, y: 225, title: 'Trivio Open API', sub: 'REST · Webhooks', icon: 'codeApi', accent: '' },
        { x: 164, y: 76, title: 'ERP / СЭД', sub: 'Бюджеты и заявки', icon: 'layers', accent: '' },
        { x: 479, y: 124, title: 'SSO / AD', sub: 'Единый вход SAML', icon: 'keyLock', accent: 'orange' },
        { x: 126, y: 326, title: 'BI-аналитика', sub: 'Дашборды трат', icon: 'pieChart', accent: 'purple' },
        { x: 441, y: 374, title: 'Корп. портал', sub: 'Статусы и события', icon: 'globe', accent: 'pink' }
      ],
      edges: [
        { from: 0, to: 1, bend: -24, primary: true, dashed: false, bidir: true },
        { from: 0, to: 2, bend: 24, primary: true, dashed: false, bidir: true },
        { from: 0, to: 3, bend: 24, primary: true, dashed: false, bidir: false },
        { from: 0, to: 4, bend: -24, primary: true, dashed: false, bidir: true },
        { from: 1, to: 3, bend: -20, primary: false, dashed: true, bidir: false }
      ]
    }
  };

  function computeEdgeCurve(nodes, edge) {
    const a = nodes[edge.from];
    const b = nodes[edge.to];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const bend = edge.bend || 0;
    const c1x = a.x + dx * 0.34 + nx * bend;
    const c1y = a.y + dy * 0.34 + ny * bend;
    const c2x = a.x + dx * 0.66 + nx * bend;
    const c2y = a.y + dy * 0.66 + ny * bend;
    return [a.x, a.y, c1x, c1y, c2x, c2y, b.x, b.y];
  }

  function curveToPath(c) {
    return `M ${c[0].toFixed(1)} ${c[1].toFixed(1)} C ${c[2].toFixed(1)} ${c[3].toFixed(1)}, ${c[4].toFixed(1)} ${c[5].toFixed(1)}, ${c[6].toFixed(1)} ${c[7].toFixed(1)}`;
  }

  function easeOutQuintic(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const inv = 1 - t;
    return 1 - inv * inv * inv * inv * (1 - 0.12 * t);
  }

  let activeKey = 'kedo';
  let currentCurves = STATES[activeKey].edges.map(e => computeEdgeCurve(STATES[activeKey].nodes, e));
  let fromCurves = currentCurves.map(c => [...c]);
  let targetCurves = currentCurves.map(c => [...c]);
  let morphStart = 0;
  const MORPH_DURATION = 680;
  let swapTimer = 0;
  let hoveredNode = -1;

  function applyState(key, instant = false) {
    const state = STATES[key];
    if (!state) return;
    activeKey = key;

    items.forEach(item => {
      const open = item.dataset.integration === key;
      item.classList.toggle('is-open', open);
      const btn = item.querySelector('.v3-acc-trigger');
      if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    state.nodes.forEach((n, idx) => {
      const el = nodeEls[idx];
      if (!el) return;
      el.style.transform = `translate3d(${n.x}px, ${n.y}px, 0) translate(-50%, -50%)`;
      el.classList.remove('is-accent-purple', 'is-accent-pink', 'is-accent-orange');
      if (n.accent) el.classList.add('is-accent-' + n.accent);
    });

    state.edges.forEach((edge, idx) => {
      const pathEl = edgeEls[idx];
      if (!pathEl) return;
      pathEl.classList.toggle('is-primary', Boolean(edge.primary));
      pathEl.classList.toggle('is-dashed', Boolean(edge.dashed));
    });

    const nextCurves = state.edges.map(e => computeEdgeCurve(state.nodes, e));
    if (instant || reduced.matches) {
      currentCurves = nextCurves.map(c => [...c]);
      fromCurves = nextCurves.map(c => [...c]);
      targetCurves = nextCurves.map(c => [...c]);
      morphStart = 0;
      edgeEls.forEach((el, idx) => el.setAttribute('d', curveToPath(currentCurves[idx])));
    } else {
      fromCurves = currentCurves.map(c => [...c]);
      targetCurves = nextCurves;
      morphStart = performance.now();
    }

    const writeCopy = () => {
      state.nodes.forEach((n, idx) => {
        const el = nodeEls[idx];
        if (!el) return;
        const ico = el.querySelector('.v3-node-ico');
        const t = el.querySelector('.v3-node-title');
        const s = el.querySelector('.v3-node-sub');
        if (ico) ico.innerHTML = iconMarkup(n.icon);
        if (t) t.textContent = n.title;
        if (s) s.textContent = n.sub;
        el.classList.remove('is-swapping');
      });
    };

    clearTimeout(swapTimer);
    if (instant || reduced.matches) {
      writeCopy();
    } else {
      nodeEls.forEach(el => el.classList.add('is-swapping'));
      swapTimer = setTimeout(writeCopy, 155);
    }

    updateHoverHighlight();
  }

  function updateHoverHighlight() {
    const edges = STATES[activeKey].edges;
    edgeEls.forEach((pathEl, idx) => {
      if (hoveredNode < 0) {
        pathEl.classList.remove('is-highlighted', 'is-dimmed');
        return;
      }
      const incident = edges[idx].from === hoveredNode || edges[idx].to === hoveredNode;
      pathEl.classList.toggle('is-highlighted', incident);
      pathEl.classList.toggle('is-dimmed', !incident);
    });
  }

  nodeEls.forEach((el, idx) => {
    el.addEventListener('mouseenter', () => { hoveredNode = idx; updateHoverHighlight(); });
    el.addEventListener('mouseleave', () => { hoveredNode = -1; updateHoverHighlight(); });
  });

  items.forEach((item, idx) => {
    const btn = item.querySelector('.v3-acc-trigger');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const key = item.dataset.integration;
      if (key && key !== activeKey) applyState(key, false);
    });
    btn.addEventListener('keydown', (e) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      let nextIdx = idx;
      if (e.key === 'ArrowDown') nextIdx = (idx + 1) % items.length;
      else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + items.length) % items.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = items.length - 1;
      const targetItem = items[nextIdx];
      const targetBtn = targetItem.querySelector('.v3-acc-trigger');
      if (targetBtn) targetBtn.focus();
      if (targetItem.dataset.integration) applyState(targetItem.dataset.integration, false);
    });
  });

  let visible = false;
  let rafId = 0;

  function tick(now) {
    if (!visible) { rafId = 0; return; }
    if (morphStart > 0) {
      const p = Math.min(1, (now - morphStart) / MORPH_DURATION);
      const k = easeOutQuintic(p);
      for (let i = 0; i < currentCurves.length; i++) {
        const a = fromCurves[i];
        const b = targetCurves[i];
        const c = currentCurves[i];
        for (let j = 0; j < 8; j++) c[j] = a[j] + (b[j] - a[j]) * k;
        edgeEls[i].setAttribute('d', curveToPath(c));
      }
      if (p >= 1) morphStart = 0;
    }

    if (!reduced.matches) {
      const edges = STATES[activeKey].edges;
      for (let i = 0; i < packetEls.length; i++) {
        const pathEl = edgeEls[i];
        const dotEl = packetEls[i];
        const edge = edges[i];
        if (!pathEl || !dotEl || !edge) continue;
        const total = pathEl.getTotalLength();
        if (total <= 1) continue;
        const speed = edge.dashed ? 0.00024 : 0.00034;
        let phase = (now * speed + i * 0.21) % 1;
        if (edge.bidir) {
          const cycle = (now * 0.00028 + i * 0.19) % 2;
          phase = cycle <= 1 ? cycle : 2 - cycle;
        }
        const pt = pathEl.getPointAtLength(total * phase);
        dotEl.setAttribute('cx', pt.x.toFixed(1));
        dotEl.setAttribute('cy', pt.y.toFixed(1));
        const edgeAlpha = Math.sin(phase * Math.PI);
        const dim = hoveredNode >= 0 && edge.from !== hoveredNode && edge.to !== hoveredNode ? 0.18 : 1;
        dotEl.setAttribute('opacity', (Math.min(1, edgeAlpha * 2.2) * dim).toFixed(2));
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!rafId && visible) rafId = requestAnimationFrame(tick);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) startLoop();
    }, { rootMargin: '120px 0px' });
    io.observe(root);
  } else {
    visible = true;
    startLoop();
  }

  applyState('kedo', true);
})();
