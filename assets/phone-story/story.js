const stage = document.querySelector('.stage');
const story = stage.parentElement;
const surface = document.querySelector('.hero-surface');
const masthead = document.querySelector('.masthead');
const intro = document.querySelector('.intro');
const platform = document.querySelector('.platform');
const ribbon = document.querySelector('.client-ribbon');
const track = ribbon.querySelector('.ribbon-track');
const duplicate = track.firstElementChild.cloneNode(true);
duplicate.setAttribute('aria-hidden','true');
track.append(duplicate);
const facts = document.querySelector('.facts');
const mobileFacts = document.querySelector('.mobile-facts');
const metricCard = facts.querySelector('.metrics');
const credentials = facts.querySelector('.credentials');
const slot = facts.querySelector('.phone-slot');
const device = document.querySelector('.device');
const poster = device.querySelector('.poster');
const flightPoster = slot.querySelector('img');
const homeURL = poster.src;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width:700px)');
const clamp = x => Math.max(0,Math.min(1,x));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = x => x*x*(3-2*x);

// Use the main page's word reveal in both directions on one paused timeline.
const wordSpring = 'linear(0,.0214,.0746,.1463,.2273,.3111,.3934,.4714,.5434,.6087,.667,.7184,.7632,.8019,.8351,.8634,.8873,.9074,.9243,.9383,.9499,.9595,.9674,.9738,.9791,.9834,.9868,.9896,.9918,.9936,.995,.9962,.997,.9977,.9983,.9987,1)';
const easing = CSS.supports('animation-timing-function',wordSpring) ? wordSpring : 'cubic-bezier(.2,.75,.3,1)';
document.documentElement.style.setProperty('--copy-ease',easing);
const reveals = [];
let total = 0;
function reveal(element,delay) {
  const animation = element.animate([{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)'}],
    {duration:1100,delay,easing,fill:'both'});
  animation.pause();
  reveals.push(animation);
  total = Math.max(total,delay+1100);
}
function words(element,delay) {
  const fragment = document.createDocumentFragment();
  let i=0;
  for (const token of element.textContent.split(/([ \n]+)/)) {
    if (!token.trim()) { fragment.append(token); continue; }
    const word=document.createElement('span');
    word.className='word';
    word.textContent=token;
    fragment.append(word);
    reveal(word,delay+i++*65);
  }
  element.replaceChildren(fragment);
}
words(intro.querySelector('h1'),0);
words(intro.querySelector('p'),90);
words(platform,120);
reveal(ribbon,170);
reveal(intro.querySelector('.actions'),220);

let geometry,frame,phone,modelReady=false,screenStart,lastScreen,lastTexture=-1,lastCopy=-1;
const fallbackCrop={left:.25,right:.75,top:.02,bottom:.98};
const entrance=performance.now();
let lastInsets;

// Share the main site's 60% corner smoothing across cards and the menu panel.
const corners=new ResizeObserver(entries=>{
  for(const {target:el,borderBoxSize} of entries){
    const box=borderBoxSize?.[0];
    const w=box?.inlineSize ?? el.offsetWidth, h=box?.blockSize ?? el.offsetHeight;
    const radius=parseFloat(getComputedStyle(el).borderTopLeftRadius);
    const path=window.trivioSquirclePath(w,h,radius);
    if(!path) continue;
    const clip='path("'+path+'")';
    if(el.parentElement===facts || el.parentElement===mobileFacts){
      el.style.clipPath=clip;
    } else {
      el.style.setProperty('--smooth-outline',clip);
    }
  }
});
for(const el of [...facts.children,document.querySelector('.compact-menu nav')]) corners.observe(el);
// Each connector grows from the current dot to the next row's dot.
const metrics=[...metricCard.querySelectorAll('[data-count]')].map(number=>({
  number,row:number.closest('dl > div'),target:Number(number.textContent.replace(/\D/g,''))
}));
const formatMetric=new Intl.NumberFormat('ru-RU',{useGrouping:'always'});
const countTime=850, connectTime=360;
// Sample the menu's native timing function for numeric and geometric progress alike.
const menuEase=getComputedStyle(document.documentElement).getPropertyValue('--button-ease').trim();
const metricClock=new Animation(new KeyframeEffect(null,[],{duration:1000,easing:menuEase,fill:'both'}));
function metricProgress(fraction){
  if(fraction<=0) return 0;
  if(fraction>=1) return 1;
  metricClock.currentTime=fraction*1000;
  return metricClock.effect.getComputedTiming().progress;
}
let metricPhase, metricFrame, lastMetricReveal=0;

function setMetricPhase(phase){
  if(phase===metricPhase) return;
  metricPhase=phase;
  cancelAnimationFrame(metricFrame);
  const started=performance.now();
  function paint(now){
    const elapsed=now-started;
    metrics.forEach(({number,row,target},i)=>{
      const local=elapsed-i*(countTime+connectTime);
      const count=phase==='static'?1:metricProgress(local/countTime);
      const value=count===1?target:Math.floor(target*count);
      const formatted=formatMetric.format(value);
      if(number.textContent!==formatted) number.textContent=formatted;
      row.classList.toggle('counting',phase==='static'||(phase==='playing'&&local>=0));
      row.classList.toggle('counted',count===1);
      row.style.setProperty('--line-fill',phase==='static'?1:metricProgress((local-countTime)/connectTime));
    });
    if(phase==='playing') {
      if(elapsed<metrics.length*(countTime+connectTime)) metricFrame=requestAnimationFrame(paint);
      else metricPhase='finished';
    }
  }
  paint(started);
}
function measure() {
  lastInsets=undefined;
  if (!reduced.matches) {
    const w=stage.clientWidth,h=stage.clientHeight;
    const rect=slot.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
    const top=rect.top-bounds.top,left=rect.left-bounds.left;
    const frameX=surface.offsetLeft,frameY=surface.offsetTop;
    const frameW=surface.clientWidth,frameH=surface.clientHeight;
    const frameRadius=parseFloat(getComputedStyle(surface).getPropertyValue('--hero-radius'));
    const copyBottom=intro.offsetTop+intro.offsetHeight;
    const mobile=narrow.matches;
    const crop=phone?.crop ?? fallbackCrop;
    const silhouette=crop.bottom-crop.top;
    const homeHeight=(mobile ? Math.max(1,frameH-copyBottom-14) : frameH)*.88;
    // Show 67.5% of the viewport, with the last fifth of the handset below the frame.
    // A narrow three-column layout also has to fit the width of the actual hardware.
    const hardwareAspect=(crop.right-crop.left)/silhouette;
    const finalHeight=Math.min(h,rect.width/hardwareAspect,rect.height/.8)*.675/.8;
    const initial=homeHeight/silhouette,final=finalHeight/silhouette;
    const centerX=(crop.left+crop.right)/2;
    geometry={
      initial,frameW,frameH,frameRadius,final,stageHeight:h,sideTravel:left,
      x:frameW*(mobile?.30:.51)+(.5-centerX)*initial,
      y:frameH+homeHeight*.2-(crop.bottom-.5)*initial,
      endX:left-frameX+rect.width/2+(.5-centerX)*final,
      endY:top-frameY+rect.height+finalHeight*.2-(crop.bottom-.5)*final,
      insets:[top-frameY,w-left-rect.width-frameX,h-top-rect.height-frameY,left-frameX],
      travel:Math.max(1,story.offsetHeight-h),
    };
    device.style.width=initial+'px';
  }
  schedule();
}
function seekCopy(time) {
  if(time===lastCopy) return;
  for(const animation of reveals) animation.currentTime=time;
  lastCopy=time;
}
function draw(now) {
  frame=0;
  if(document.documentElement.classList.contains('active')===reduced.matches){configure();return;}
  if(reduced.matches) {
    seekCopy(total);
    if(phone) phone.render(0,Math.round(device.clientWidth),4);
    return;
  }
  const scroll=scrollY;
  const g=geometry;
  const progress=clamp(scroll/g.travel);
  const p=smooth(progress);
  // The backdrop narrows into the middle grid column.
  const shrink=smooth(clamp((progress-.035)/.90));
  const edges=g.insets.map(inset=>inset*shrink);
  const insets=edges.map(v=>v.toFixed(2)+'px').join(' ');
  if(insets!==lastInsets){
    const [y,r,b,x]=edges;
    const width=g.frameW-x-r,height=g.frameH-y-b;
    surface.style.setProperty('--frame-transform',
      'translate3d('+x+'px,'+y+'px,0) scale('+width/g.frameW+','+height/g.frameH+')');
    surface.style.setProperty('--ribbon-shade',1-shrink);
    const path=window.trivioSquirclePath(width,height,g.frameRadius,x,y);
    masthead.style.setProperty('--hero-shrink',shrink);
    // Blend the header as the dark frame withdraws from behind its controls.
    const light=smooth(clamp((shrink-.06)/.42));
    masthead.style.setProperty('--header-light',(light*100)+'%');
    surface.style.clipPath=path ? 'path("'+path+'")' : 'inset('+insets+')';
    lastInsets=insets;
  }
  const copyTime=Math.min(total,now-entrance)*(1-clamp(progress/.25));
  seekCopy(copyTime);
  intro.inert=ribbon.inert=platform.inert=progress>=.24;
  facts.inert=progress<.52;
  track.style.animationPlayState=ribbon.inert ? 'paused' : 'running';
  if(!narrow.matches) {
    const slide=smooth(clamp((progress-.34)/.55));
    const content=smooth(clamp((progress-.48)/.46));
    // Rearm only on a later entrance. Leaving never interrupts a running count.
    if(content>0 && lastMetricReveal===0 && metricPhase==='finished') setMetricPhase('waiting');
    if(slide===1 && metricPhase==='waiting') setMetricPhase('playing');
    lastMetricReveal=content;
    facts.style.setProperty('--side-offset',((1-slide)*g.sideTravel)+'px');
    facts.style.setProperty('--facts-opacity',content);
    facts.style.setProperty('--facts-blur',((1-content)*7)+'px');
  }
  if(modelReady && scroll < g.travel + g.stageHeight) {
    const scale=mix(1,g.final/g.initial,shrink);
    const x=mix(g.x,g.endX,shrink);
    const y=mix(g.y,g.endY,shrink);
    device.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+scale+')';
    const yaw=360*p;
    const flights=yaw>=180;
    // Switch textures behind the handset. Each newly revealed face owns its
    // entrance clock, including the home screen on the return journey.
    if(flights!==lastScreen) screenStart=undefined;
    const approachingFront=flights ? yaw>=255 : yaw<=105;
    if(approachingFront && screenStart===undefined) screenStart=now;
    const duration=flights?2.45:4;
    const t=screenStart===undefined ? 0 : Math.min(duration,(now-screenStart)/1000);
    if(phone) {
      const dirty=flights!==lastScreen||t!==lastTexture;
      phone.render(yaw,Math.round(Math.max(g.initial,g.final)),dirty?t:undefined,flights);
    } else {
      poster.style.transform='perspective(900px) rotateY('+yaw+'deg)';
      if(flights!==lastScreen) poster.src=flights?flightPoster.src:homeURL;
    }
    if(flights!==lastScreen) device.setAttribute('aria-label',flights?'Экран поиска авиабилетов Trivio. Рейсы Москва — Санкт-Петербург':'Главный экран Trivio. Баланс, согласования и предстоящая поездка');
    lastScreen=flights;
    lastTexture=t;
    if(screenStart!==undefined && t<duration) schedule();
  }
  if(now-entrance<total) schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
function configure(){
  lastInsets=undefined;
  lastTexture=-1;
  lastScreen=undefined;
  if(narrow.matches && metricCard.parentElement!==mobileFacts) {
    mobileFacts.append(metricCard,credentials);
  } else if(!narrow.matches && metricCard.parentElement!==facts) {
    slot.before(metricCard);
    slot.after(credentials);
  }
  document.documentElement.classList.toggle('active',!reduced.matches);
  if(reduced.matches || narrow.matches) setMetricPhase('static');
  else if(!metricPhase || metricPhase==='static') {
    lastMetricReveal=0;
    setMetricPhase('waiting');
  }
  if(reduced.matches) {
    device.removeAttribute('style');poster.removeAttribute('style');surface.removeAttribute('style');
    masthead.style.removeProperty('--header-light');
    masthead.style.removeProperty('--hero-shrink');
    intro.inert=ribbon.inert=platform.inert=facts.inert=false;
    for(const key of ['--facts-opacity','--side-offset','--facts-blur']) facts.style.removeProperty(key);
  }
  measure();
}
configure();
const observer=new ResizeObserver(measure);
for(const el of [story,stage,intro,slot])observer.observe(el);
function trackHeroScroll(){
  if(!reduced.matches) schedule();
}
new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting) addEventListener('scroll',trackHeroScroll,{passive:true});
  else removeEventListener('scroll',trackHeroScroll);
  // Settle the hero and fixed header when a native jump skips the scroll-driven scene.
  schedule();
}).observe(story);
addEventListener('pageshow',configure);
reduced.addEventListener('change',configure);
narrow.addEventListener('change',configure);

const menu=document.querySelector('.compact-menu');
// Pointer and keyboard focus share one timeline per label, including through a click.
const rollDuration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--button-duration')) * 1000;
for (const words of document.querySelectorAll('.button-words')) {
  const button = words.closest('a, button, summary');
  const hitArea = button.closest('.webinar-item, #cases article') || button;
  words.dataset.rollManaged = '';
  let roll, returnTimer, pressed = false;
  function enter() {
    clearTimeout(returnTimer);
    if (!roll) {
      roll = words.animate([{transform:'translateY(0)'}, {transform:'translateY(-100%)'}],
        {duration:reduced.matches ? 0 : rollDuration, easing:menuEase, fill:'both'});
    } else if (roll.playbackRate < 0) {
      roll.reverse();
    }
  }
  function leave() {
    if (button.matches(':focus-visible') || hitArea.matches(':hover') || !roll) return;
    clearTimeout(returnTimer);
    if (pressed) {
      const current = roll;
      current.finished.then(() => {
        if (roll !== current || hitArea.matches(':hover') || button.matches(':focus-visible')) return;
        roll.cancel();
        roll = null;
        pressed = false;
      }).catch(() => {});
    } else if (roll.playbackRate > 0) {
      returnTimer = setTimeout(() => roll?.reverse(), 70);
    }
  }
  hitArea.addEventListener('pointerenter', enter);
  hitArea.addEventListener('pointerleave', leave);
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) enter(); });
  button.addEventListener('blur', leave);
  button.addEventListener('pointerdown', () => { pressed = true; enter(); });
}
document.addEventListener('click',e=>{
  if(menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open=false;
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}});
device.querySelector('canvas').addEventListener('webglcontextlost',()=>{
  phone=null;lastScreen=undefined;device.classList.remove('loaded');measure();
});
async function mount(){
  try {
    await Promise.all([poster.decode(),flightPoster.decode()]);
    const {createPhone}=await import('./model.js');
    phone=await createPhone(device.querySelector('canvas'),poster,flightPoster);
    // Upload textures and compile materials while the device is still offscreen.
    const pixels=geometry ? Math.round(geometry.initial) : device.clientWidth;
    phone.render(0,pixels,0);
    device.classList.add('loaded');
  } catch(error) {
    console.warn('3D-просмотр недоступен.',error);
  }
  measure();
  modelReady=true;
  device.classList.add('ready');
  if(!reduced.matches && scrollY < geometry.travel*.25) {
    const style=getComputedStyle(document.documentElement);
    const duration=1000;
    const easing=style.getPropertyValue('--button-ease').trim();
    const lift=geometry.frameH-geometry.y+geometry.initial*.57;
    device.animate([{translate:'0 '+lift+'px',opacity:0},{translate:'0 0',opacity:1}],{duration,easing});
  }
}
mount();
