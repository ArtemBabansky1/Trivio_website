/* The phone posters and the editable UI share the original 1332 × 2748 artboard.
   During the entrance the screen is drawn from the original 375 × 812 layers.
   The final frame is the asset used by the Figma page. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const travel = 'cubic-bezier(.85,0,.15,1)';
  const settle = 'cubic-bezier(.45,0,.55,1)';
  const ready = new WeakMap();
  const running = new WeakSet();
  const clockListeners = new Set();
  const definitions = [
    ['#hero-devices [data-node-id="7764:525"]', 'home'],
    ['.feature-max-phone', 'max'],
    ['[data-node-id="7766:1324"]', 'support'],
    ['#support-phone', 'support'],
    ['[data-node-id="7766:1225"] > div', 'flights'],
  ];

  // Shared minute-boundary clock ticker for all live iPhone clocks on the page.
  function scheduleClockTick() {
    const now = new Date();
    const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
    setTimeout(() => {
      for (const fn of clockListeners) fn();
      scheduleClockTick();
    }, msToNextMinute);
  }
  scheduleClockTick();

  function formatLocalTime() {
    const now = new Date();
    return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }

  function updateMacOSClock() {
    const now = new Date();
    const timeText = formatLocalTime();
    const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const months = ['янв.', 'фев.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сен.', 'окт.', 'ноя.', 'дек.'];
    const dateText = days[now.getDay()] + ' ' + now.getDate() + ' ' + months[now.getMonth()];
    document.querySelectorAll('#macos-time, [data-macos-time]').forEach(el => { el.textContent = timeText; });
    document.querySelectorAll('#macos-date, [data-macos-date]').forEach(el => { el.textContent = dateText; });
  }
  updateMacOSClock();
  (function tickMacOSClock() {
    const now = new Date();
    const ms = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
    setTimeout(() => { updateMacOSClock(); tickMacOSClock(); }, ms);
  })();

  // Scale & animate the vector MacBook Hero dashboard using the exact iPhone easing curves.
  const mbViewport = document.getElementById('macbook-ui');
  if (mbViewport) {
    const dash = mbViewport.querySelector('.mb-dashboard');
    const scaleDash = () => {
      const w = mbViewport.clientWidth;
      if (w > 0 && dash) dash.style.transform = 'scale(' + (w / 1441) + ')';
    };
    scaleDash();
    new ResizeObserver(scaleDash).observe(mbViewport);

    const playMacBook = () => {
      if (reduced.matches || !dash) return;
      const topEls = [...dash.querySelectorAll('[data-mb-anim="top"]')];
      const botEls = [...dash.querySelectorAll('[data-mb-anim="bottom"]')];
      topEls.forEach((el, i) => {
        el.animate(
          [{ translate: '0 -48px', opacity: 0 }, { translate: '0 0', opacity: 1 }],
          { delay: i * 110, duration: 920, fill: 'backwards', easing: travel }
        );
      });
      botEls.forEach((el) => {
        const order = Math.max(0, Number(el.dataset.mbOrder || 2) - 2);
        el.animate(
          [
            { translate: '0 110px', opacity: 0 },
            { translate: '0 -3px', opacity: 1, offset: .82 },
            { translate: '0 0', opacity: 1 }
          ],
          { delay: 100 + order * 85, duration: 1150, fill: 'backwards', easing: travel }
        );
      });
      // Finance charts: start as perfect circles (30×30 vertical, 14×14 horizontal) and grow ease-in-out.
      dash.querySelectorAll('.mb-bar').forEach((bar, i) => {
        const targetH = bar.style.height || getComputedStyle(bar).height;
        bar.animate(
          [{ height: '30px' }, { height: targetH }],
          { delay: 620 + i * 70, duration: 760, fill: 'backwards', easing: 'ease-in-out' }
        );
      });
      dash.querySelectorAll('.mb-cat-bar').forEach((bar, i) => {
        const targetW = bar.style.width || getComputedStyle(bar).width;
        bar.animate(
          [{ width: '14px' }, { width: targetW }],
          { delay: 680 + i * 95, duration: 760, fill: 'backwards', easing: 'ease-in-out' }
        );
      });
    };
    setTimeout(playMacBook, 480);
  }

  // V2 Pocket MacBook (Loyalty UI, Figma 8062:4161) + Vector SVG iPhone with live clock & arriving MAX notification.
  const pocketMbViewport = document.getElementById('pocket-macbook-ui');
  if (pocketMbViewport) {
    const lpDash = pocketMbViewport.querySelector('.lp-dashboard');
    const scalePocketDash = () => {
      const w = pocketMbViewport.clientWidth;
      if (w > 0 && lpDash) lpDash.style.transform = 'scale(' + (w / 1440) + ')';
    };
    scalePocketDash();
    new ResizeObserver(scalePocketDash).observe(pocketMbViewport);

    const numFmt = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' });
    const animatePocketCounters = () => {
      lpDash.querySelectorAll('[data-lp-count]').forEach((el, idx) => {
        const target = Number(el.dataset.lpCount);
        if (!Number.isFinite(target)) return;
        const start = performance.now() + 420 + idx * 110;
        const dur = 950;
        const step = (now) => {
          const p = Math.max(0, Math.min(1, (now - start) / dur));
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = numFmt.format(Math.round(target * eased));
          if (p < 1) requestAnimationFrame(step);
          else el.textContent = numFmt.format(target);
        };
        requestAnimationFrame(step);
      });
    };

    const playPocketMacBook = () => {
      if (reduced.matches || !lpDash) return;
      const topEls = [...lpDash.querySelectorAll('[data-lp-anim="top"]')];
      const botEls = [...lpDash.querySelectorAll('[data-lp-anim="bottom"]')];
      const rows = [...lpDash.querySelectorAll('[data-lp-row]')];
      topEls.forEach((el, i) => {
        el.animate(
          [{ translate: '0 -38px', opacity: 0 }, { translate: '0 0', opacity: 1 }],
          { delay: 140 + i * 95, duration: 860, fill: 'backwards', easing: travel }
        );
      });
      botEls.forEach((el) => {
        const order = Math.max(0, Number(el.dataset.lpOrder || 2) - 2);
        el.animate(
          [
            { translate: '0 88px', opacity: 0 },
            { translate: '0 -3px', opacity: 1, offset: .82 },
            { translate: '0 0', opacity: 1 }
          ],
          { delay: 220 + order * 95, duration: 1080, fill: 'backwards', easing: travel }
        );
      });
      rows.forEach((row, i) => {
        row.animate(
          [{ translate: '0 22px', opacity: 0 }, { translate: '0 0', opacity: 1 }],
          { delay: 560 + i * 85, duration: 640, fill: 'backwards', easing: settle }
        );
      });
      animatePocketCounters();
    };

    const pocketHost = document.getElementById('v2-pocket') || pocketMbViewport;
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        playPocketMacBook();
      }, { threshold: 0.16 });
      obs.observe(pocketHost);
    } else {
      playPocketMacBook();
    }
  }

  const pocketIphone = document.getElementById('v2-pocket-iphone');
  if (pocketIphone) {
    const statusTimeEl = document.getElementById('pocket-ios-status-time');
    const lockTimeEl = document.getElementById('pocket-ios-time');
    const lockDateEl = document.getElementById('pocket-ios-date');
    const notifEl = document.getElementById('pocket-ios-notif');

    const updatePocketIosClock = () => {
      const t = formatLocalTime();
      const d = formatLocalDate();
      if (statusTimeEl) statusTimeEl.textContent = t;
      if (lockTimeEl) lockTimeEl.textContent = t;
      if (lockDateEl) lockDateEl.textContent = d;
    };
    updatePocketIosClock();
    clockListeners.add(updatePocketIosClock);

    const notifSpring = 'linear(0,.0314,.1086,.2111,.3239,.4369,.5433,.6392,.7227,.7932,.8511,.8975,.9336,.961,.9811,.9952,1.0047,1.0106,1.0138,1.0151,1.015,1.0141,1.0127,1.011,1.0093,1.0076,1.0061,1.0047,1.0036,1.0026,1.0018,1.0012,1,1)';
    let notifAnim = null;
    let sheenTimer = 0;

    const playNotifArrival = (delayMs = 0) => {
      if (!notifEl) return;
      clearTimeout(sheenTimer);
      notifAnim?.cancel();
      notifEl.classList.remove('is-shimmer');
      if (reduced.matches) {
        notifEl.classList.add('is-arrived');
        return;
      }
      notifEl.classList.add('is-arrived');
      notifAnim = notifEl.animate(
        [
          { opacity: 0, transform: 'translate3d(0, -18px, 0) scale(0.96)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
        ],
        {
          delay: delayMs,
          duration: 820,
          fill: 'backwards',
          easing: notifSpring
        }
      );
      notifAnim.finished.then(() => {
        sheenTimer = setTimeout(() => {
          notifEl.classList.remove('is-shimmer');
          void notifEl.offsetWidth;
          notifEl.classList.add('is-shimmer');
        }, 120);
      }).catch(() => {});
    };

    if (reduced.matches) {
      if (notifEl) notifEl.classList.add('is-arrived');
    } else if ('IntersectionObserver' in window) {
      const pocketHost = document.getElementById('v2-pocket') || pocketIphone;
      const obs = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        playNotifArrival(980);
      }, { threshold: 0.16 });
      obs.observe(pocketHost);
    } else {
      playNotifArrival(450);
    }

    pocketIphone.addEventListener('click', () => playNotifArrival(0));
    pocketIphone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        playNotifArrival(0);
      }
    });
  }

  function formatLocalDate() {
    const str = new Intl.DateTimeFormat('ru-RU', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  // Ported from assets/phone-story/screen.js: cubic-bezier(.85,0,.15,1) & (.45,0,.55,1)
  function easeCurve(t, a) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 12; i++) {
      const u = (lo + hi) / 2, v = 1 - u;
      const x = 3 * v * v * u * a + 3 * v * u * u * (1 - a) + u * u * u;
      if (x < t) lo = u;
      else hi = u;
    }
    const u = (lo + hi) / 2;
    return u * u * (3 - 2 * u);
  }

  // Reconstructs a smooth 2D background gradient inside [x0..x1, y0..y1] from its 4 edges.
  function inpaintCoons(ctx, x0, y0, x1, y1) {
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const img = ctx.getImageData(x0, y0, w, h);
    const d = img.data;
    const idx = (x, y) => (y * w + x) * 4;
    const cTL = idx(0, 0), cTR = idx(w - 1, 0), cBL = idx(0, h - 1), cBR = idx(w - 1, h - 1);
    for (let y = 1; y < h - 1; y++) {
      const v = y / (h - 1), iv = 1 - v;
      const iL = idx(0, y), iR = idx(w - 1, y);
      for (let x = 1; x < w - 1; x++) {
        const u = x / (w - 1), iu = 1 - u;
        const iT = idx(x, 0), iB = idx(x, h - 1);
        const o = idx(x, y);
        for (let c = 0; c < 3; c++) {
          const val = iu * d[iL + c] + u * d[iR + c]
                    + iv * d[iT + c] + v * d[iB + c]
                    - iu * iv * d[cTL + c] - u * iv * d[cTR + c]
                    - iu * v * d[cBL + c] - u * v * d[cBR + c];
          d[o + c] = Math.max(0, Math.min(255, Math.round(val)));
        }
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, x0, y0);
  }

  const homeCards = [
    [15, 141, 345, 80, 20, .08], [15, 236, 165, 160, 20, .16], [195, 236, 165, 160, 20, .24],
    [15, 411, 345, 50, 24, .32], [15, 476, 310, 208, 20, .40], [340, 476, 310, 208, 20, .48],
  ];

  // Crisp iOS battery icon matching #v2-pocket-iphone (translucent shell + inset fill + terminal nub).
  function drawIosBattery(ctx, x, y) {
    const rrect = (rx, ry, rw, rh, rr) => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, rw, rh, rr);
      else ctx.rect(rx, ry, rw, rh);
    };
    ctx.save();
    rrect(x + 0.55, y + 0.55, 22.9, 10.9, 3.2);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(5, 5, 5, 0.38)';
    ctx.stroke();
    rrect(x + 2.55, y + 2.55, 18.9, 6.9, 1.7);
    ctx.fillStyle = '#050505';
    ctx.fill();
    ctx.beginPath();
    const nx = x + 25.0;
    const ny = y + 3.9;
    const nh = 4.2;
    ctx.moveTo(nx, ny);
    ctx.bezierCurveTo(nx + 1.0, ny + 0.28, nx + 1.55, ny + 1.1, nx + 1.55, ny + nh / 2);
    ctx.bezierCurveTo(nx + 1.55, ny + nh - 1.1, nx + 1.0, ny + nh - 0.28, nx, ny + nh);
    ctx.closePath();
    ctx.fillStyle = 'rgba(5, 5, 5, 0.45)';
    ctx.fill();
    ctx.restore();
  }

  // Scale 1332 × 2748 artboard source rects to any optimized poster resolution.
  function posterScale(poster) {
    return {
      sx: (poster.naturalWidth || 1332) / 1332,
      sy: (poster.naturalHeight || 2748) / 2748,
    };
  }

  // Replace baked "14:04" and solid battery using the poster's own adjacent status-bar pixels (zero color mismatch).
  function paintStatusClock(ctx, poster) {
    const { sx, sy } = posterScale(poster);
    ctx.save();
    ctx.drawImage(
      poster,
      (60.32 + 112 * 1211.36 / 375) * sx, (62 + 16 * 2623 / 812) * sy, (4 * 1211.36 / 375) * sx, (22 * 2623 / 812) * sy,
      40, 16, 58, 22
    );
    ctx.fillStyle = '#050505';
    ctx.font = '600 14.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "TT Neoris", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatLocalTime(), 66.5, 27.5);
    // Replace baked solid battery (322.16..349.10, 21.05..33.43) with crisp iOS battery matching Pocket iPhone.
    ctx.drawImage(
      poster,
      (60.32 + 318 * 1211.36 / 375) * sx, (62 + 19 * 2623 / 812) * sy, (2.5 * 1211.36 / 375) * sx, (17 * 2623 / 812) * sy,
      320, 19, 32, 17
    );
    drawIosBattery(ctx, 322.2, 21.55);
    ctx.restore();
  }

  async function mountHome(host) {
    const poster = host.querySelector(':scope > img');
    await poster.decode();
    const shell = document.createElement('div');
    shell.className = 'phone-ui';
    shell.setAttribute('aria-hidden', 'true');
    const viewport = document.createElement('div');
    viewport.className = 'phone-screen-clip';
    const canvas = document.createElement('canvas');
    const ratio = 2;
    canvas.width = 375 * ratio;
    canvas.height = 812 * ratio;
    canvas.style.cssText = 'display:block;width:100%;height:100%;';
    viewport.append(canvas);
    shell.append(viewport);
    host.append(shell);
    const size = () => {
      const width = parseFloat(getComputedStyle(poster).width);
      const height = width * 2748 / 1332;
      shell.style.width = width + 'px';
      shell.style.height = height + 'px';
    };
    size();
    new ResizeObserver(size).observe(host);

    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const { sx, sy } = posterScale(poster);
    const paint = (x, y, w, h, dy = 0) => ctx.drawImage(
      poster,
      (60.32 + x * 1211.36 / 375) * sx, (62 + y * 2623 / 812) * sy, (w * 1211.36 / 375) * sx, (h * 2623 / 812) * sy,
      x, y + dy, w, h
    );
    const drawHome = (t) => {
      if (t >= 3.65) {
        paint(0, 0, 375, 812);
        paintStatusClock(ctx, poster);
        return;
      }
      ctx.fillStyle = '#f6f8fc';
      ctx.fillRect(0, 0, 375, 812);
      for (const [x, y, w, h, r, at] of [...homeCards].reverse()) {
        const phase = t - at;
        const dy = (836 - y + 5) * (1 - easeCurve(phase / 1.25, .85)) - 5 * (1 - easeCurve((phase - 1.25) / .35, .45));
        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y + dy, w, h, r);
        else ctx.rect(x, y + dy, w, h);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y + dy, w, h);
        ctx.globalAlpha = easeCurve((phase - .68) / .7, .85);
        paint(x, y, Math.min(375 - x, w), h, dy);
        ctx.restore();
      }
      ctx.globalAlpha = easeCurve((t - 2.06) / .52, .85);
      paint(140, 692, 96, 16);
      ctx.globalAlpha = easeCurve((t - 2.18) / .6, .45);
      paint(0, 724, 375, 88, 84 * (1 - easeCurve((t - 2.42) / .85, .85)));
      ctx.globalAlpha = 1;
      paint(0, 45, 375, 83, -123 * (1 - easeCurve(t / 1.1, .85)));
      paint(0, 0, 375, 48);
      paintStatusClock(ctx, poster);
    };

    let settled = false;
    clockListeners.add(() => {
      if (settled) paintStatusClock(ctx, poster);
    });

    if (!reduced.matches) {
      drawHome(0);
      shell.style.opacity = '1';
    }

    return {
      shell,
      drawHome,
      setSettled: (v) => { settled = v; },
    };
  }

  async function playHome(ui) {
    const { shell, drawHome, setSettled } = ui;
    setSettled(false);
    drawHome(0);
    shell.style.opacity = '1';
    const start = performance.now();
    await new Promise(resolve => {
      const tick = (now) => {
        const t = (now - start) / 1000;
        drawHome(t);
        if (t < 3.65) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    drawHome(4);
    setSettled(true);
  }

  // Max lock-screen iPhone (1230 × 2540): seamlessly inpaint baked 9:41 + date and render live time/date.
  async function mountMax(host) {
    const poster = host.querySelector(':scope > img');
    await poster.decode();
    const W = 615, H = 1270;
    const clean = document.createElement('canvas');
    clean.width = W;
    clean.height = H;
    const cleanCtx = clean.getContext('2d', { willReadFrequently: true });
    cleanCtx.drawImage(poster, 0, 0, W, H);
    // Erase baked top-left 9:41, center date, and center big 9:41 via smooth Coons gradient fill.
    inpaintCoons(cleanCtx, 90, 54, 154, 85);
    inpaintCoons(cleanCtx, 190, 161, 425, 198);
    inpaintCoons(cleanCtx, 170, 205, 430, 314);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.className = 'phone-max-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');

    const draw = () => {
      const time = formatLocalTime();
      const date = formatLocalDate();
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(clean, 0, 0);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Top-left status bar time
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 22.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "TT Neoris", sans-serif';
      ctx.fillText(time, 121.5, 69.5);
      // Lock-screen date
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "SF Pro Display", "TT Neoris", sans-serif';
      ctx.fillText(date, 307.5, 179.5);
      // Lock-screen large time
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.font = '600 124px -apple-system, BlinkMacSystemFont, "SF Pro Rounded", "SF Pro Display", sans-serif';
      ctx.fillText(time, 307.5, 261);
      ctx.restore();
    };
    draw();
    clockListeners.add(draw);
    host.append(canvas);
    return { canvas, draw };
  }

  // Persistent live status-bar clock + crisp iOS battery overlay for support & flights phones (zero background seam).
  async function attachStatusClock(host) {
    const poster = host.querySelector(':scope > img');
    if (!poster) return;
    await poster.decode();
    const canvas = document.createElement('canvas');
    const ratio = 2;
    canvas.width = 58 * ratio;
    canvas.height = 22 * ratio;
    canvas.className = 'phone-live-clock';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const { sx, sy } = posterScale(poster);
    const draw = () => {
      ctx.drawImage(
        poster,
        (60.32 + 112 * 1211.36 / 375) * sx, (62 + 16 * 2623 / 812) * sy, (4 * 1211.36 / 375) * sx, (22 * 2623 / 812) * sy,
        0, 0, 58, 22
      );
      ctx.fillStyle = '#050505';
      ctx.font = '600 14.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "TT Neoris", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatLocalTime(), 26.5, 11.5);
    };
    const battCanvas = document.createElement('canvas');
    const battRatio = 3;
    battCanvas.width = 32 * battRatio;
    battCanvas.height = 17 * battRatio;
    battCanvas.className = 'phone-live-battery';
    battCanvas.setAttribute('aria-hidden', 'true');
    const battCtx = battCanvas.getContext('2d');
    battCtx.scale(battRatio, battRatio);
    battCtx.drawImage(
      poster,
      (60.32 + 318 * 1211.36 / 375) * sx, (62 + 19 * 2623 / 812) * sy, (2.5 * 1211.36 / 375) * sx, (17 * 2623 / 812) * sy,
      0, 0, 32, 17
    );
    drawIosBattery(battCtx, 2.2, 2.55);
    const size = () => {
      const width = parseFloat(getComputedStyle(poster).width);
      const height = width * 2748 / 1332;
      canvas.style.left = (width * (60.32 + 40 * 1211.36 / 375) / 1332) + 'px';
      canvas.style.top = (height * (62 + 16 * 2623 / 812) / 2748) + 'px';
      canvas.style.width = (width * (58 * 1211.36 / 375) / 1332) + 'px';
      canvas.style.height = (height * (22 * 2623 / 812) / 2748) + 'px';
      battCanvas.style.left = (width * (60.32 + 320 * 1211.36 / 375) / 1332) + 'px';
      battCanvas.style.top = (height * (62 + 19 * 2623 / 812) / 2748) + 'px';
      battCanvas.style.width = (width * (32 * 1211.36 / 375) / 1332) + 'px';
      battCanvas.style.height = (height * (17 * 2623 / 812) / 2748) + 'px';
    };
    draw();
    size();
    new ResizeObserver(size).observe(host);
    clockListeners.add(draw);
    host.append(canvas, battCanvas);
  }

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
    const liveClock = host.querySelector(':scope > .phone-live-clock');
    if (liveClock) host.insertBefore(shell, liveClock);
    else host.append(shell);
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
    if (!ready.has(host)) {
      const task = kind === 'home' ? mountHome(host)
        : kind === 'max' ? mountMax(host)
        : mount(host, kind);
      ready.set(host, task);
    }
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
    if (running.has(host)) return;
    if (reduced.matches) {
      if (kind === 'home') {
        const ui = await prepare(host, kind);
        ui.drawHome(4);
        ui.setSettled(true);
        ui.shell.style.opacity = '1';
      }
      return;
    }
    running.add(host);
    try {
      const ui = await prepare(host, kind);
      if (kind === 'home') await playHome(ui);
      else if (!reduced.matches) await playLayers(ui, kind);
    } finally { running.delete(host); }
  }

  for (const [selector,kind] of definitions) {
    const host=document.querySelector(selector);
    if (!host) continue;
    if (kind === 'home') {
      prepare(host, kind).then(() => {
        const delay = Math.max(0, Number(host.dataset.delay || 0) + 180 - performance.now());
        setTimeout(() => play(host, kind).catch(() => {}), delay);
      }).catch(() => {});
      continue;
    }
    if (kind === 'max') {
      const warmMax = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        warmMax.disconnect();
        prepare(host, kind).catch(() => {});
      }, { rootMargin: '950px 0px' });
      warmMax.observe(host);
      continue;
    }
    const warmClock = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      warmClock.disconnect();
      attachStatusClock(host).catch(() => {});
    }, { rootMargin: '950px 0px' });
    warmClock.observe(host);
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
