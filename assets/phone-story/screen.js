// The original home artwork is 375 × 812 inside the high-resolution phone poster.
export function phoneScreen(homePoster, flightPoster) {
  let poster = homePoster;
  const surface = document.createElement('canvas');
  const ratio = 2;
  surface.width = 375 * ratio;
  surface.height = 812 * ratio;
  const ctx = surface.getContext('2d');
  ctx.scale(ratio, ratio);
  const paint = (x, y, w, h, dy = 0) => ctx.drawImage(poster,
    60.32 + x * 1211.36 / 375, 62 + y * 2623 / 812, w * 1211.36 / 375, h * 2623 / 812,
    x, y + dy, w, h);

  // CSS cubic-bezier(.85,0,.15,1) for travel and (.45,0,.55,1) for settling.
  function ease(t, a) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 12; i++) {
      const u = (lo + hi) / 2, v = 1 - u;
      const x = 3*v*v*u*a + 3*v*u*u*(1-a) + u*u*u;
      if (x < t) lo = u;
      else hi = u;
    }
    const u = (lo + hi) / 2;
    return u*u*(3-2*u);
  }

  const cards = [
    [15,141,345,80,20,.08], [15,236,165,160,20,.16], [195,236,165,160,20,.24],
    [15,411,345,50,24,.32], [15,476,310,208,20,.40], [340,476,310,208,20,.48],
  ];
  // The GLB has its own camera island. Keep the artwork's clock and radios.
  function clearBakedIsland() {
    ctx.drawImage(poster, 60.32+137*1211.36/375,62+8*2623/812,2,39*2623/812,142,8,91,39);
  }
  function drawHome(t) {
    if (t >= 3.65) {paint(0,0,375,812);clearBakedIsland();return;}
    ctx.fillStyle = '#f6f8fc';
    ctx.fillRect(0,0,375,812);
    // Paint back to front, so earlier cards remain in front as rows cross.
    for (const [x,y,w,h,r,at] of [...cards].reverse()) {
      const phase = t-at;
      const dy = (836-y+5)*(1-ease(phase/1.25,.85)) - 5*(1-ease((phase-1.25)/.35,.45));
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x,y+dy,w,h,r);
      ctx.clip();
      ctx.fillStyle = 'white';
      ctx.fillRect(x,y+dy,w,h);
      ctx.globalAlpha = ease((phase-.68)/.7,.85);
      paint(x,y,Math.min(375-x,w),h,dy);
      ctx.restore();
    }
    ctx.globalAlpha = ease((t-2.06)/.52,.85);
    paint(140,692,96,16);
    ctx.globalAlpha = ease((t-2.18)/.6,.45);
    paint(0,724,375,88,84*(1-ease((t-2.42)/.85,.85)));
    ctx.globalAlpha = 1;
    paint(0,45,375,83,-123*(1-ease(t/1.1,.85)));
    paint(0,0,375,48);
    clearBakedIsland();
  }
  function drawFlights(t) {
    if (t >= 2.45) { paint(0,0,375,812); clearBakedIsland(); return; }
    ctx.fillStyle='#f6f8fc';
    ctx.fillRect(0,0,375,812);
    for (let row=0;row<6;row++) {
      const y=144+row*112;
      const progress=ease((t-.08*(row+1))/1.15,.85);
      ctx.globalAlpha=progress;
      paint(12,y,351,Math.min(110,812-y),105*(1-progress));
    }
    const head=ease(t/.92,.85);
    ctx.globalAlpha=head;
    paint(0,51,375,80,-48*(1-head));
    const footer=ease((t-1.54)/.85,.85);
    ctx.globalAlpha=footer;
    paint(0,740,375,72,55*(1-footer));
    ctx.globalAlpha=1;
    paint(0,0,375,51);
    clearBakedIsland();
  }
  function draw(time,flights=false) {
    poster=flights ? flightPoster : homePoster;
    if(flights) drawFlights(time);
    else drawHome(time);
  }
  draw(4);
  return {surface, draw};
}
