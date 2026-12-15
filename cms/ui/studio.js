const app=document.querySelector('#app')
const drawer=document.querySelector('#drawer')
const notice=document.querySelector('#notice')
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const icon=(name,size=18)=>`<i class="icon" aria-hidden="true" style="--icon:url('/admin-icons/${name}.svg');--size:${size}px"></i>`
const img=(src,cls='')=>`<img class="${cls}" alt="" loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}">`
const act=(action,key='')=>`data-action="${action}" data-key="${esc(key)}"`
const button=(action,key,label,glyph='',cls='')=>`<button class="${cls}" ${act(action,key)}>${glyph?icon(glyph,16):''}${esc(label)}</button>`
const tool=(action,label,glyph)=>`<button class="icon-btn" aria-label="${label}" title="${label}" ${act(action)}>${icon(glyph,16)}</button>`
const groups={'g:services':'briefcase-business','g:media':'newspaper','nav:home':'info','/about':'building-2','/tariffs':'receipt','/contacts':'phone'}
const smmNames={links:'UTM-ссылки',events:'События',services:'Сервисы'}
const smmIcons={links:'link-2',events:'mouse-pointer-click',services:'plug'}
const state={section:'map',sectionKey:null,view:'tree',focus:'/',selected:'/',inspector:'blocks',search:'',page:0,zoom:1,smm:'links',filter:'Все'}
let data, pages, children
let closeGuard, timer
function notify(message){clearTimeout(timer);notice.textContent=message;notice.classList.add('on');timer=setTimeout(()=>notice.classList.remove('on'),3800)}
async function request(url,method='GET',body){
  const response=await fetch('/api/'+url,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})})
  const result=await response.json()
  if(!response.ok){if(response.status===401&&url!=='login')login();throw Error(result.error||'Не удалось загрузить данные')}
  return result
}
async function load(){
  try {
    data=await request('workspace')
    pages=new Map(data.pages.map(p=>[p.key,p]))
    children=new Map()
    for(const p of data.pages){if(!children.has(p.parent))children.set(p.parent,[]);children.get(p.parent).push(p)}
    syncHash();render()
  } catch(e){if(!app.querySelector('.login'))app.innerHTML='<main class="boot">'+esc(e.message)+' <button onclick="location.reload()">Обновить</button></main>'}
}
function login(){
  app.innerHTML=`<main class="login"><form class="login-form"><img class="wordmark" src="/assets/trivio-logo.svg" alt="Trivio"><p class="muted">Управление сайтом</p><h1>Вход в студию</h1><label>Логин<input name="login" type="text" value="trivio" autocapitalize="none" spellcheck="false" autocomplete="username" required></label><label>Пароль<input name="password" type="password" autocomplete="current-password" required></label><p class="error" role="alert"></p><button class="primary" type="submit">Войти ${icon('arrow-right',16)}</button></form><div class="login-art"><img src="/assets/hero-macbook.webp" alt=""></div></main>`
  app.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const b=f.querySelector('button');b.disabled=true;try{await request('login','POST',Object.fromEntries(new FormData(f)));await load()}catch(err){f.querySelector('.error').textContent=err.message}finally{b.disabled=false}}
}
function syncHash(){
  const params=new URLSearchParams(location.hash.slice(1))
  const area=params.get('area'),sectionKey=params.get('page')
  state.sectionKey=pages.has(sectionKey)&&sectionKey!=='/'?sectionKey:null
  state.section=area==='page'&&state.sectionKey?'page':['home','smm','header','footer'].includes(area)?area:'map'
  if(smmNames[params.get('tab')])state.smm=params.get('tab')
  state.focus=pages.has(params.get('branch'))?params.get('branch'):'/'
  state.selected=pages.has(params.get('node'))?params.get('node'):state.focus
  state.page=selectedTreePage()
}
function urlState(){const p=new URLSearchParams({area:state.section});if(state.section==='smm')p.set('tab',state.smm);else if(state.section==='page')p.set('page',state.sectionKey);else if(state.section==='map'){p.set('branch',state.focus);p.set('node',state.selected)}history.replaceState(null,'','#'+p)}
function counts(k){return children.get(k)||[]}
function descendants(key){
  const queue=[...counts(key)];let n=0
  while(queue.length){const p=queue.pop();if(p.kind==='page')n++;queue.push(...counts(p.key))}
  return n
}
function titleOf(key){return pages.get(key)?.title||'Главная'}
function pathTo(key){const keys=[];while(key&&pages.has(key)){keys.unshift(key);key=pages.get(key).parent}return keys}
function art(p){return p.thumb?'/thumbnails/'+p.thumb+'.webp':p.picture||''}
function shortIcon(p){return p.key==='/'?'house':groups[p.key]||(p.protected?'lock-keyhole':'file-text')}
function sideItems(parent,activePath){
 return `<ul class="side-pages">${counts(parent).map(page=>{
   const selected=activePath.at(-1)===page.key
   const nested=counts(page.key).length>0
   const expanded=nested&&activePath.includes(page.key)
   return `<li><button class="side-page" ${act('page',page.key)} ${selected?'aria-current="page"':''} ${nested?'aria-expanded="'+expanded+'"':''} title="${esc(page.title)} · ${esc(page.path)}"><span>${esc(page.title)}</span>${nested?icon(expanded?'chevron-down':'chevron-right',12):''}</button>${expanded?sideItems(page.key,activePath):''}</li>`
 }).join('')}</ul>`
}
function sectionMenu(){
 const activePath=state.section==='page'?pathTo(state.sectionKey):state.section==='map'?pathTo(state.selected):[]
 return counts('/').map(group=>`<section class="side-section" aria-label="${esc(group.title)}">
   <button class="side-group group-heading ${activePath.includes(group.key)?'in-path':''}" ${act('page',group.key)} ${activePath.at(-1)===group.key?'aria-current="page"':''}>
     ${icon(shortIcon(group),16)}${esc(group.title)}
   </button>${counts(group.key).length?sideItems(group.key,activePath):''}</section>`).join('')
}
function side(){
 const nav=(area,glyph,title)=>`<button class="side-nav ${state.section===area?'active':''}" ${act('area',area)}>${icon(glyph)}${title}</button>`
 const sectionLink=(key,glyph,label)=>`<button class="side-group ${state.section===key?'current':''}" ${state.section===key?'aria-current="page"':''} ${act('area',key)}>${icon(glyph,16)}${label}</button>`
 return `<aside class="sidebar"><div class="brand"><img class="wordmark" src="/assets/trivio-logo.svg" alt="Trivio"><span>Studio</span></div>
   <nav class="side-scroll" aria-label="Навигация студии"><div class="caption">Рабочее пространство</div>
   ${nav('map','workflow','Карта сайта')}${nav('smm','radio-tower','SMM')}<div class="side-sep"></div>
   <div class="caption">Разделы сайта</div>${sectionLink('home','house','Главная')}
   <div class="section-menu">${sectionMenu()}</div>
   ${sectionLink('header','panel-top','Шапка')}${sectionLink('footer','panel-bottom','Подвал')}</nav>
   <div class="user"><span class="avatar">T</span><div><strong>Редактор</strong><small>Локальный проект</small></div>${tool('logout','Выйти','log-out')}</div></aside>`
}
const sectionTitles={map:'Карта сайта',home:'Главная',smm:'SMM',header:'Шапка',footer:'Подвал'}
function crumbs(){
 const items=[`<span>Рабочее пространство</span>`]
 if(state.section==='map'){
   const path=pathTo(state.selected).slice(1)
   items.push(path.length?button('branch','/','Карта сайта'):'<strong>Карта сайта</strong>')
   path.forEach((key,i)=>items.push(i===path.length-1?`<strong title="${esc(titleOf(key))}">${esc(titleOf(key))}</strong>`:button('branch',key,titleOf(key))))
 }else if(state.section==='page'){
   const path=pathTo(state.sectionKey).slice(1)
   items.push(button('branch','/','Карта сайта'))
   path.forEach((key,i)=>items.push(i===path.length-1?`<strong>${esc(titleOf(key))}</strong>`:button('page',key,titleOf(key))))
 }else items.push(`<strong>${sectionTitles[state.section]}</strong>`)
 return items.join('<b aria-hidden="true">/</b>')
}
function header(){
 const map=state.section==='map'
 const controls=map?searchBox()+`<div class="switch" aria-label="Вид карты">${button('view','tree','Дерево','workflow',state.view==='tree'?'selected':'')}${button('view','list','Список','list',state.view==='list'?'selected':'')}</div>`:''
 return `<header class="top ${map?'map-top':''}"><nav class="crumb" aria-label="Путь к странице">${crumbs()}</nav>${controls}<a class="outline" target="_blank" rel="noopener" href="${state.section==='footer'?'/#footer':state.section==='header'?'/#header-row':'/'}">Открыть сайт ${icon('arrow-up-right',15)}</a></header>`
}
function searchBox(){return `<label class="search">${icon('search',16)}<input id="search" placeholder="${state.section==='map'?'Найти страницу':'Найти запись'}" aria-label="Поиск" value="${esc(state.search)}"><kbd>⌘ K</kbd></label>`}
function render(){
  urlState()
  const smm=state.section==='smm'
  const tools=smm?`<div class="heading"><h1>SMM</h1>${button('new','',addTitle(),'plus','primary')}</div><div class="toolbar"><div class="switch">${Object.keys(smmNames).map(key=>button('smm',key,smmNames[key],smmIcons[key],state.smm===key?'selected':'')).join('')}</div>${searchBox()}</div>`:''
  const oldNav=app.querySelector('.side-scroll')
  const scrollTop=oldNav?.scrollTop||0
  const focused=oldNav?.contains(document.activeElement)?document.activeElement.closest('[data-action]'):null
  const oldTop=focused?.getBoundingClientRect().top
  app.innerHTML=`<div class="shell">${side()}<main class="main">${header()}<div class="work ${smm?'':'tree-work'}">${tools}<div id="area"></div></div></main></div>`
  const newNav=app.querySelector('.side-scroll')
  newNav.scrollTop=scrollTop
  if(!oldNav && ['map','page'].includes(state.section)){
    const selected=newNav.querySelector('[aria-current="page"]')
    if(selected && selected.getBoundingClientRect().bottom>newNav.getBoundingClientRect().bottom){
      newNav.scrollTop+=selected.getBoundingClientRect().bottom-newNav.getBoundingClientRect().bottom
    }
  }
  if(focused){
    const replacement=newNav.querySelector('[data-action="'+CSS.escape(focused.dataset.action)+'"][data-key="'+CSS.escape(focused.dataset.key)+'"]')
    if(replacement){
      newNav.scrollTop+=replacement.getBoundingClientRect().top-oldTop
      replacement.focus({preventScroll:true})
    }
  }
  renderArea()
  app.querySelector('#search')?.addEventListener('input',e=>{state.search=e.target.value;state.page=0;renderArea()})
}
function homeBlocks(){
 return `<section class="home-map" aria-label="Дерево блоков главной страницы"><div class="home-tree">
   <div class="home-root">${icon('house',18)}<strong>Главная</strong></div>
   <ol class="home-blocks">${data.blocks.filter(b=>!b.shared).map(block=>`<li>
   <button class="home-block" ${act('edit-block',block.id)} aria-label="Редактировать ${esc(block.title)}">
     ${img('/thumbnails/'+block.id+'.webp')}<strong>${esc(block.title)}</strong>${icon('pencil',15)}
   </button></li>`).join('')}</ol></div></section>`
}
function renderArea(){
  if(state.section==='header'||state.section==='footer')return editBlock(state.section,true)
  if(state.section==='page'){
    document.querySelector('#area').innerHTML=`<section class="home-map pending-tree" aria-label="Дерево блоков: ${esc(titleOf(state.sectionKey))}"><span>В разработке</span></section>`
    return
  }
  document.querySelector('#area').innerHTML=state.section==='map'?`<div class="map-layout"><div id="board">${state.view==='tree'&&!state.search?tree():list()}</div>${inspector()}</div>`:state.section==='home'?homeBlocks():smm()
  if(state.section==='map'&&state.view==='tree'&&!state.search)wireCanvas()
}
function preview(p,cls=''){const src=art(p);return src?img(src,cls):`<span class="no-art ${cls}">${icon(shortIcon(p),26)}</span>`}
function rootCard(p,x,y){
 return `<button class="root-node graph-node ${state.selected===p.key?'picked':''}" style="left:${x}px;top:${y}px" ${act('select',p.key)}>${preview(p,'node-preview')}<span class="root-label"><span class="root-glyph">${icon(shortIcon(p),16)}</span><span><strong>${esc(p.title)}</strong><small>${esc(p.path||'Раздел сайта')}</small></span></span></button>`
}
const treePageSize=8
function selectedTreePage(){
 const index=counts(state.focus).findIndex(page=>page.key===state.selected)
 return index<0?0:Math.floor(index/treePageSize)
}
function tree(){
 const p=pages.get(state.focus), kids=counts(p.key)
 const size=treePageSize,total=Math.max(1,Math.ceil(kids.length/size))
 state.page=Math.min(state.page,total-1)
 const slice=kids.slice(state.page*size,(state.page+1)*size)
 const h=Math.max(412,slice.length*68+52), w=586, mid=h/2
 const rootX=26,rootWidth=196,childX=280,start=mid-(slice.length-1)*34
 let lines='',nodes=''
 slice.forEach((c,i)=>{
   const y=start+i*68
   lines+=`<path d="M ${rootX+rootWidth} ${mid} C 257 ${mid},244 ${y},${childX} ${y}"/>`
   const sub=c.kind==='group'?`${descendants(c.key)} стр.`:c.path
   nodes+=`<button class="child-node graph-node ${state.selected===c.key?'picked':''}" style="left:${childX}px;top:${y-26}px" ${c.kind==='alias'?act('page',c.key):act(counts(c.key).length?'branch':'select',c.key)}><span class="node-glyph">${icon(shortIcon(c),18)}</span><span class="child-label"><strong>${esc(c.title)}</strong><small>${esc(sub)}</small></span>${icon(counts(c.key).length?'chevron-right':'file',14)}</button>`
 })
 return `<section class="canvas" aria-label="Дерево страниц"><div class="viewport"><div class="scroll-plane"><div class="graph" style="width:${w}px;height:${h}px"><svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${lines}</svg>${rootCard(p,rootX,mid-76)}${nodes}</div></div></div><div class="canvas-foot"><span class="legend"><i></i>Страница <i></i>Раздел</span><div class="zoom">${tool('minus','Уменьшить','minus')}<output id="scale"></output>${tool('plus','Увеличить','plus')}${tool('fit','Вписать дерево','scan')}</div></div>${total>1?pagination(total):''}</section>`
}
function wireCanvas(){
 const v=document.querySelector('.viewport'),g=v.querySelector('.graph'),plane=v.querySelector('.scroll-plane')
 const update=()=>{
  if(!v.isConnected){observer.disconnect();return}
  const compact=matchMedia('(max-width:680px)').matches
  const graphKids=[...g.querySelectorAll('.child-node')]
  if(compact){
    const width=Math.max(270,v.clientWidth-20)
    g.style.width=width+'px';g.style.height=(96+graphKids.length*60)+'px'
    g.querySelector('.root-node').style.cssText='left:10px;top:8px;width:'+(width-22)+'px'
    const svg=g.querySelector('svg')
    svg.setAttribute('viewBox','0 0 '+width+' '+g.offsetHeight)
    svg.innerHTML=graphKids.map((n,i)=>{
      const y=86+i*60;n.style.cssText='left:38px;top:'+y+'px;width:'+(width-50)+'px'
      return '<path d="M 23 66 V '+(y+12)+' Q 23 '+(y+25)+' 37 '+(y+25)+'"/>'
    }).join('')
  }else if(g.querySelector('.root-node').style.top==='8px'){renderArea();return}
  const factor=compact?1:Math.min(1,(v.clientWidth-22)/g.offsetWidth,(Math.max(v.clientHeight,290)-10)/g.offsetHeight)
  const z=Math.max(.36,factor)*state.zoom
  g.style.transform='scale('+z+')'
  plane.style.width=(g.offsetWidth*z)+'px';plane.style.height=(g.offsetHeight*z)+'px'
  document.querySelector('#scale').textContent=Math.round(z*100)+'%'
 }
 const observer=new ResizeObserver(update);observer.observe(v);requestAnimationFrame(update)
 let drag=null
 v.onpointerdown=e=>{if(e.target.closest('button')||e.pointerType==='touch')return;drag=[e.clientX,e.clientY,v.scrollLeft,v.scrollTop];v.setPointerCapture(e.pointerId)}
 v.onpointermove=e=>{if(drag){v.scrollLeft=drag[2]+drag[0]-e.clientX;v.scrollTop=drag[3]+drag[1]-e.clientY}}
 v.onpointerup=v.onpointercancel=()=>drag=null
}
function pagination(total){return `<div class="pager">${state.page?tool('prev','Назад','chevron-left'):''}<span>${state.page+1} / ${total}</span>${state.page+1<total?tool('next','Далее','chevron-right'):''}</div>`}
function list(){
 const q=state.search.trim().toLocaleLowerCase('ru')
 const rows=data.pages.filter(p=>p.kind==='page'&&(q?(p.title+' '+p.path+(p.key==='/'?' О сервисе':'')).toLocaleLowerCase('ru').includes(q):state.focus==='/'||pathTo(p.key).includes(state.focus)))
 const slice=rows.slice(state.page*22,(state.page+1)*22)
 return `<section class="list">${q?`<div class="board-head"><span>Результаты поиска</span><small>${rows.length}</small></div>`:''}<div class="page-list">${slice.map(p=>`<button class="list-row ${state.selected===p.key?'picked':''}" ${act('select',p.key)}>${icon(shortIcon(p),16)}<span><strong>${esc(p.title)}</strong><small>${esc(p.path)}</small></span>${icon('chevron-right',14)}</button>`).join('')||'<div class="empty">Страницы не найдены</div>'}</div>${rows.length>22?pagination(Math.ceil(rows.length/22)):''}</section>`
}
function pageServices(p){
 if(!p.services?.length)return ''
 const rows=data.records.filter(r=>r.kind==='services' && p.services.includes(r.provider))
 return rows.length?`<details><summary>Интеграции в HTML · ${rows.length}</summary>${rows.map(r=>button('record',r.id,r.title,'plug','related')).join('')}</details>`:''
}
function inspector(){
 const p=pages.get(state.selected),home=p.key==='/',kids=counts(p.key),src=art(p)
 const links=home?[...new Set(data.blocks.flatMap(b=>blockLinks(b).map(f=>{try{const u=new URL(f.value,'https://trivio.ru');return u.host==='trivio.ru'&&pages.has(u.pathname)&&u.pathname!=='/'?u.pathname:null}catch{return null}})).filter(Boolean))]:p.outgoing||[],incoming=data.pages.filter(n=>n.outgoing?.includes(p.key))
 let details=''
 if(home&&state.inspector==='blocks'){
 details=`<div class="block-list">${data.blocks.filter(b=>!b.shared).map((b,i)=>`<button class="block-row" ${act('edit-block',b.id)}>${img('/thumbnails/'+b.id+'.webp','block-thumb')}<span><strong>${esc(b.title)}</strong><small>Блок ${String(i+1).padStart(2,'0')}</small></span>${icon('chevron-right',14)}</button>`).join('')}</div>`
 }else if(p.kind==='group'){
 details=`<h3>Страницы раздела <span>${kids.length}</span></h3>${related(kids)}`
 }else{
 details=`<h3>Переходы со страницы <span>${links.length}</span></h3>${related(links.map(k=>pages.get(k)).filter(Boolean))}<details><summary>Входящие с действующего сайта · ${incoming.length}</summary>${related(incoming)}</details>${pageServices(p)}`
 }
 return `<aside class="inspector"><div class="inspect-top">${icon('panel-right',15)} Инспектор</div><div class="inspect-scroll"><div class="inspect-hero">${src?preview(p,'cover'):''}<div class="ins-title"><span class="blue-icon">${icon(shortIcon(p),19)}</span><h2>${esc(p.title)}</h2></div><div class="meta">${p.kind==='group'?'Раздел сайта':esc(p.path)}</div><div class="state-label"><i class="dot ${home?'':'neutral'}"></i>${home?'Новый дизайн · десктоп':p.kind==='group'?descendants(p.key)+' страниц':p.protected?'Доступ ограничен':esc(p.source)}</div>${home?button('area','home','Редактировать главную','pencil','open-page'):''}${p.kind==='page'?`<a class="open-page" href="${home?'/':'https://trivio.ru'+esc(p.path)}" target="_blank" rel="noopener">Открыть страницу ${icon('arrow-up-right',14)}</a>`:''}</div>${home?`<div class="detail-tabs">${button('inspect','blocks','Блоки · '+data.blocks.filter(b=>!b.shared).length,'',state.inspector==='blocks'?'active':'')}${button('inspect','links','Связи','',state.inspector==='links'?'active':'')}</div>`:''}${details}</div></aside>`
}
function related(rows){return rows.length?rows.map(p=>`<button class="related" ${act('locate',p.key)}>${icon(shortIcon(p),14)}<span>${esc(p.title)}</span>${icon('chevron-right',12)}</button>`).join(''):'<p class="quiet">Нет подтверждённых переходов.</p>'}
function addTitle(){return {links:'Создать ссылку',events:'Добавить событие',services:'Добавить сервис'}[state.smm]}
function smm(){
 const q=state.search.toLowerCase()
 const rows=data.records.filter(r=>r.kind===state.smm&&(state.filter==='Все'||r.scope===state.filter)&&(r.title+' '+(r.url||r.identifier||r.description||'')).toLowerCase().includes(q))
 return `<section class="registry"><div class="board-head"><span>${icon(smmIcons[state.smm],16)}${smmNames[state.smm]} <small>${rows.length}</small></span><select id="scope" aria-label="Версия сайта">${['Все','Действующий сайт','Новый сайт'].map(s=>`<option ${state.filter===s?'selected':''}>${s}</option>`).join('')}</select></div><div class="record-head"><span>Название</span><span>${state.smm==='links'?'Адрес':state.smm==='events'?'Условие':'Назначение'}</span><span>Версия сайта</span></div>${rows.map(r=>`<button class="record-row" ${act('record',r.id)}><span class="record-name"><i class="record-icon">${icon(smmIcons[r.kind],18)}</i><strong>${esc(r.title)}</strong></span><span class="record-desc">${esc(r.url||r.trigger||r.description||r.identifier||'—')}</span><small><i class="dot ${r.imported?'neutral':''}"></i>${esc(r.scope)}</small></button>`).join('')||'<div class="empty">Записей по этому запросу нет</div>'}</section>`
}
function closeDialog(force=false){
 if(!force&&closeGuard&&!closeGuard()){confirmDiscard();return}
 closeGuard=null
 drawer.close()
}
drawer.addEventListener('cancel',e=>{e.preventDefault();if(!drawer.querySelector('.block-editor'))closeDialog()})
function modal(title,sub,body){
 drawer.innerHTML=`<div class="drawer-head"><div>${sub?`<div class="eyebrow">${esc(sub)}</div>`:''}<h2 id="drawer-title">${esc(title)}</h2></div>${tool('close','Закрыть','x')}</div>${body}`
 if(!drawer.open)drawer.showModal()
}
function dirtyGuard(form){
 const initial=JSON.stringify([...new FormData(form)])
 closeGuard=()=>initial===JSON.stringify([...new FormData(form)])
}
let onDiscard
function confirmDiscard(action=()=>closeDialog(true)){
 const dialog=document.querySelector('#discard-dialog')
 if(dialog.open)return
 onDiscard=action
 dialog.showModal()
 dialog.querySelector('[value=keep]').focus()
}
const discardDialog=document.querySelector('#discard-dialog')
discardDialog.addEventListener('close',()=>{
 if(discardDialog.returnValue==='discard')onDiscard?.()
 onDiscard=null
 discardDialog.returnValue=''
})
function showError(form,error){form.querySelector('.error').textContent=error.message}
function localeRow(locale){
 return `<div class="locale-row">
   <label class="field"><span>Подпись</span><input name="locale-label" value="${esc(locale.label)}" required></label>
   <label class="field"><span>Ссылка на локаль</span><input name="locale-url" value="${esc(locale.url)}" placeholder="/en/" required></label>
   <button type="button" class="outline remove-locale">Удалить язык</button>
 </div>`
}
function blockField({field:f,index:i}){
 if(f.kind==='locales')return `<details class="locale-editor"><summary>Языки</summary><div class="locale-list">${f.value.map(localeRow).join('')}</div><button type="button" class="outline add-locale">Добавить язык</button></details>`
 const control=f.kind==='url'?`<input id="v${i}" name="v${i}" value="${esc(f.value)}" required>`:`<textarea id="v${i}" name="v${i}" rows="${f.value.length>100||f.value.includes('\n')?3:1}">${esc(f.value)}</textarea>`
 return `<div class="field" data-field-kind="${f.kind}"><label for="v${i}">${esc(f.label)}</label>${control}</div>`
}
function trashButton(){
 return `<button type="button" class="trash-button" aria-label="Удалить кнопку" title="Удалить кнопку">${icon('trash-2',15)}</button>`
}
function menuRow(item,n){
 const id=esc(item.id)
 return `<fieldset class="button-fields menu-button" data-id="${id}"><legend>Кнопка ${n}</legend>${trashButton()}
   <label class="field"><span>Подпись</span><input name="menu-label" value="${esc(item.label)}" required></label>
   <div class="field"><label for="menu-url-${id}">Ссылка</label><input id="menu-url-${id}" name="menu-url-${id}" value="${esc(item.url)}" required></div></fieldset>`
}
function blockGroup(name,items,block){
 let contents='',count=0
 const seen=new Set()
 if(name==='Главное меню'){
   contents=`<div class="menu-buttons">${block.menuButtons.map((item,i)=>menuRow(item,i+1)).join('')}</div><button class="outline add-menu" type="button">${icon('plus',14)}Добавить кнопку</button>`
 }else for(const item of items){
   const pair=item.field.pair
   const members=pair?items.filter(entry=>entry.field.pair===pair):[]
   const caption=members.find(entry=>entry.field.kind==='button')
   const url=members.find(entry=>entry.field.kind==='url')
   if(!caption||!url){
     contents+=item.field.submit?`<fieldset class="button-fields"><legend>Кнопка отправки</legend>${blockField(item)}</fieldset>`:blockField(item)
     continue
   }
   if(seen.has(pair))continue
   seen.add(pair)
   const removed=block.hiddenLinks.includes(url.field.key)
   if(!block.buttonGroups.includes(name)){
     if(!removed)contents+=`<fieldset class="button-fields"><legend>Кнопка ${++count}</legend>${blockField(caption)}${blockField(url)}</fieldset>`
     continue
   }
   contents+=`<fieldset class="button-fields fixed-button" data-key="${esc(url.field.key)}" ${removed?'disabled hidden':''}><legend>Кнопка ${removed?'':++count}</legend>${trashButton()}${blockField(caption)}${blockField(url)}</fieldset><button class="outline restore-button" type="button" ${removed?'':'hidden'}>Вернуть кнопку «${esc(caption.field.value)}»</button>`
 }
 if(block.buttonGroups.includes(name)){
   const added=block.extraButtons.filter(item=>item.group===name)
   contents+=`<div class="extra-buttons" data-group="${esc(name)}">${added.map(item=>menuRow(item,++count)).join('')}</div><button class="outline add-extra" type="button">${icon('plus',14)}Добавить кнопку</button>`
 }
 return `<fieldset class="edit-container"><legend>${esc(name)}</legend>${contents}</fieldset>`
}
function blockLinks(block){
 const fields=block.fields.filter(f=>f.kind==='url'&&f.group!=='Главное меню'&&!block.hiddenLinks.includes(f.key))
 const links=fields.map(f=>{
   const caption=block.fields.find(c=>c.group===f.group&&c.pair===f.pair&&c.kind==='button')
   return {...f,label:caption?.value||f.label}
 })
 return links.concat([...(block.menuButtons||[]),...block.extraButtons].map(item=>({key:item.id+'/href',group:item.group||'Главное меню',label:item.label,value:item.url})))
}
function editBlock(id,inline=false){
 let block=data.blocks.find(b=>b.id===id)
 const groups=new Map()
 block.fields.forEach((field,index)=>{
   if(!groups.has(field.group))groups.set(field.group,[])
   groups.get(field.group).push({field,index})
 })
 const fields=[...groups].map(([name,items])=>blockGroup(name,items,block)).join('')
 const preview=inline?'':`<a class="block-preview preview-${id}" href="/#${id}" target="_blank" rel="noopener" aria-label="Открыть блок на странице">${img('/thumbnails/'+id+'.webp')}</a>`
 const thumbnail=inline?`<aside class="shared-preview"><h2>Предпросмотр</h2><iframe class="thumbnail-${id}" title="Миниатюра: ${esc(block.title)}" src="/api/previews/${id}" sandbox="allow-same-origin" tabindex="-1"></iframe></aside>`:''
 const html=`<form class="drawer-form block-editor ${inline?'shared-editor':''}">${thumbnail}<div class="drawer-body">${preview}${fields}</div><div class="drawer-foot"><p class="error" role="alert"></p><button class="primary" type="submit">Сохранить изменения</button></div></form>`
 const host=inline?document.querySelector('#area'):drawer
 if(inline)host.innerHTML=html
 else modal(block.title,'',html)
 const form=host.querySelector('form')
 const frame=form.querySelector('.shared-preview iframe')
 if(frame)frame.addEventListener('load',()=>{
   const body=frame.contentDocument?.body
   if(!body)return
   const fit=()=>{
     const height=Math.ceil(body.getBoundingClientRect().height)
     if(height>0&&frame.style.height!==height+'px')frame.style.height=height+'px'
   }
   const observer=new frame.contentWindow.ResizeObserver(fit)
   observer.observe(body)
   frame.contentWindow.addEventListener('resize',fit)
   fit()
 })
 dirtyGuard(form)
 const list=form.querySelector('.locale-list')
 if(list){
   const updateRemoval=()=>list.querySelectorAll('.remove-locale').forEach(b=>b.disabled=list.children.length===1)
   updateRemoval()
   form.querySelector('.add-locale').onclick=()=>{
     list.insertAdjacentHTML('beforeend',localeRow({label:'',url:''}))
     updateRemoval()
     list.lastElementChild.querySelector('input').focus()
   }
   list.onclick=e=>{
     const remove=e.target.closest('.remove-locale')
     if(remove){remove.closest('.locale-row').remove();updateRemoval()}
   }
   list.addEventListener('invalid',()=>list.closest('details').open=true,true)
 }
 const menu=form.querySelector('.menu-buttons')
 const renumber=group=>group.querySelectorAll('.button-fields:not([hidden])').forEach((row,i)=>row.querySelector('legend').textContent='Кнопка '+(i+1))
 form.addEventListener('click',e=>{
   const add=e.target.closest('.add-menu,.add-extra')
   if(add){
     const list=add.previousElementSibling
     const group=list.closest('.edit-container')
     list.insertAdjacentHTML('beforeend',menuRow({id:'custom-'+crypto.randomUUID(),label:'',url:''},group.querySelectorAll('.button-fields:not([hidden])').length+1))
     list.lastElementChild.querySelector('input').focus()
     return
   }
   const remove=e.target.closest('.trash-button')
   const restore=e.target.closest('.restore-button')
   if(!remove&&!restore)return
   const row=restore?restore.previousElementSibling:remove.closest('.button-fields')
   const group=row.closest('.edit-container')
   if(row.matches('.menu-button'))row.remove()
   else{
     row.disabled=row.hidden=!restore
     row.nextElementSibling.hidden=Boolean(restore)
   }
   renumber(group)
 })
 form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('[type=submit]');b.disabled=true;try{
  const values={}
  if(menu){
    const buttons=[...menu.children].map(row=>({id:row.dataset.id,label:row.querySelector('[name=menu-label]').value.trim(),url:row.querySelector('[name^=menu-url-]').value.trim()}))
    if(JSON.stringify(buttons)!==JSON.stringify(block.menuButtons))values.menuButtons=buttons
  }
  const hidden=[...form.querySelectorAll('.fixed-button[hidden]')].map(row=>row.dataset.key)
  if(block.buttonGroups.length){
    if(hidden.length!==block.hiddenLinks.length||hidden.some(key=>!block.hiddenLinks.includes(key)))values.hiddenLinks=hidden
    const extras=[...form.querySelectorAll('.extra-buttons .menu-button')].map(row=>({id:row.dataset.id,group:row.parentElement.dataset.group,label:row.querySelector('[name=menu-label]').value.trim(),url:row.querySelector('[name^=menu-url-]').value.trim()}))
    if(JSON.stringify(extras)!==JSON.stringify(block.extraButtons))values.extraButtons=extras
  }
  block.fields.forEach((f,i)=>{
    if(f.group==='Главное меню')return
    if(f.kind==='locales'){
      const locales=[...list.children].map(row=>({label:row.querySelector('[name=locale-label]').value.trim(),url:row.querySelector('[name=locale-url]').value.trim()}))
      if(JSON.stringify(locales)!==JSON.stringify(f.value))values[f.key]=locales
    }else{
      const control=form.elements.namedItem('v'+i)
      if(!control)return
      const v=control.value
      if(v!==f.value)values[f.key]=v
    }
  })
  if(Object.keys(values).length){const saved=await request('blocks/'+id,'PUT',{values,updatedAt:block.updatedAt});data.blocks[data.blocks.indexOf(block)]=saved;block=saved}
  if(inline && form.isConnected){
    dirtyGuard(form)
    if(Object.keys(values).length)frame.src='/api/previews/'+id+'?v='+encodeURIComponent(block.updatedAt)
  }
  else if(!inline){closeDialog(true);renderArea()}
  notify('Изменения сохранены')
 }catch(err){showError(form,err)}finally{b.disabled=false}}
}
function input(name,label,value='',required=false,placeholder=''){return `<label class="field"><span>${esc(label)}</span><input name="${name}" value="${esc(value)}" ${required?'required':''} placeholder="${esc(placeholder)}"></label>`}
function eventTargets(){
 return [{key:'scroll100',title:'Прокрутка · до конца страницы'},...['trial','stories','contact'].map(id=>({key:'form:'+id,title:'Проверенная локальная форма · '+data.blocks.find(b=>b.id===id).title})),...data.blocks.flatMap(b=>blockLinks(b).map(f=>({key:'link:'+b.trackScope+':'+f.key,title:b.title+' · '+f.group+' · '+f.label+' · '+f.value})))]
}
function recordEditor(existing){
 const r=existing||{kind:state.smm,scope:'Новый сайт'}
 let body=input('title','Название',r.title,true)
 if(r.kind==='links'){
   let u;try{u=new URL(r.url)}catch{}
   const parts=['source','medium','campaign','content','term']
   const vals=parts.map(k=>u?.searchParams.get('utm_'+k)||'')
   if(u)parts.forEach(k=>u.searchParams.delete('utm_'+k))
   body+=input('base','Целевой адрес',u?.href||'',true,'https://trivio.ru/')+`<div class="form-grid">${parts.map((k,i)=>input('utm_'+k,'utm_'+k,vals[i],false,['telegram','social','webinar','',''][i])).join('')}</div><label class="field"><span>Размеченная ссылка</span><output class="url-output"></output></label><button type="button" class="outline copy">${icon('copy',15)} Скопировать ссылку</button>`
 }else if(r.kind==='services'){
   body+=input('category','Назначение',r.category,true,'Аналитика, формы, менеджер тегов…')
   if(!r.imported)body+=`<label class="field"><span>Способ подключения</span><select name="provider">${[['registry','Запись в реестре'],['gtm','Google Tag Manager'],['ga4','Google Analytics 4'],['ym','Яндекс Метрика']].map(([k,t])=>`<option value="${k}" ${r.provider===k?'selected':''}>${t}</option>`).join('')}</select></label>`
   body+=input('identifier','Публичный ID счётчика или контейнера',r.identifier)
   if(!r.imported)body+=`<label class="check"><input type="checkbox" name="enabled" ${r.enabled?'checked':''}> Включить подключение после согласия посетителя</label>`
 }else{
   if(!r.imported){
     const targets=eventTargets()
     const missing=r.target&&!targets.some(t=>t.key===r.target)
     body+=`<label class="field"><span>Кнопка или действие</span><select name="target" required><option value="">Выберите действие</option>${missing?'<option value="" selected disabled>Прежняя кнопка удалена</option>':''}${targets.map(o=>`<option value="${esc(o.key)}" ${o.key===r.target?'selected':''}>${esc(o.title)}</option>`).join('')}</select></label><label class="check"><input type="checkbox" name="enabled" ${r.enabled?'checked':''}> Отслеживать событие</label>`
   }
   body+=input('identifier','Код события',r.identifier,true,'cta_click')
   body+=input('trigger','Условие срабатывания',r.trigger,false,'Когда фиксировать событие')
 }
 body+=`<label class="field"><span>Описание</span><textarea name="description" rows="3">${esc(r.description||'')}</textarea></label>`
 if(r.kind==='services'&&!r.imported)body+='<p class="quiet">Скрипт выбранного сервиса загружается на https://trivio.ru после сигнала согласия. На локальном сайте события доступны в dataLayer.</p>'
 if(r.source)body+=`<a class="source" href="${esc(r.source)}" target="_blank" rel="noopener">Источник на действующем сайте ${icon('arrow-up-right',14)}</a>`
 modal(r.title||addTitle(),'SMM / '+smmNames[r.kind],`<form class="drawer-form"><div class="drawer-body">${body}</div><div class="drawer-foot"><p class="error" role="alert"></p>${r.id&&!r.imported?'<button class="delete" type="button">Удалить</button>':'<span>'+esc(r.scope)+'</span>'}<button class="primary" type="submit">Сохранить</button></div></form>`)
 const form=drawer.querySelector('form');dirtyGuard(form)
 if(r.kind==='events'&&!r.id){
   const target=form.elements.target
   let lastTitle='',lastCode=''
   target.addEventListener('change',()=>{
     const name=target.selectedOptions[0].textContent
     const title=form.elements.title,code=form.elements.identifier
     if(!title.value||title.value===lastTitle)title.value=lastTitle=target.value?name.slice(0,250):''
     if(!code.value||code.value===lastCode)code.value=lastCode=target.value.replace(/[^a-zA-Z0-9_]/g,'_')
   })
 }
 function tagged(){
   try{const url=new URL(form.elements.base.value);if(!['http:','https:'].includes(url.protocol))return ''
     for(const field of ['source','medium','campaign','content','term']){const k='utm_'+field,v=form.elements.namedItem(k).value.trim();if(v)url.searchParams.set(k,v);else url.searchParams.delete(k)}
     return url.href
   }catch{return ''}
 }
 if(r.kind==='links'){
   const refresh=()=>form.querySelector('output').textContent=tagged()||'Введите целевой адрес'
   form.addEventListener('input',refresh);refresh()
   form.querySelector('.copy').onclick=async()=>{if(!tagged())return showError(form,Error('Введите полный адрес'));try{await navigator.clipboard.writeText(tagged());notify('Ссылка скопирована')}catch{showError(form,Error('Выделите готовую ссылку и скопируйте её'))}}
 }
 form.querySelector('.delete')?.addEventListener('click',async()=>{if(!confirm('Удалить запись из SMM?'))return;try{await request('marketing/'+r.id,'DELETE',{updatedAt:r.updatedAt});data.records=data.records.filter(x=>x.id!==r.id);closeDialog(true);renderArea();notify('Запись удалена')}catch(e){showError(form,e)}})
 form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('[type=submit]');b.disabled=true;try{
  const values=Object.fromEntries(new FormData(form))
  const saved=await request('marketing'+(r.id?'/'+r.id:''),r.id?'PUT':'POST',{...values,kind:r.kind,updatedAt:r.updatedAt,url:r.kind==='links'?tagged():undefined,enabled:form.elements.enabled?.checked||false})
  if(r.id)data.records[data.records.findIndex(x=>x.id===r.id)]=saved;else data.records.unshift(saved)
  closeDialog(true);state.search='';state.filter='Все';render();notify('Запись сохранена')
 }catch(err){showError(form,err)}finally{b.disabled=false}}
}
document.addEventListener('change',e=>{if(e.target.id==='scope'){state.filter=e.target.value;renderArea()}})
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return
 const {action,key}=el.dataset
 if(document.querySelector('.shared-editor') && !drawer.open && closeGuard && !closeGuard()){
   confirmDiscard(()=>{closeGuard=null;el.click()})
   return
 }
 switch(action){
 case 'close':return closeDialog()
 case 'logout':try{await request('logout','POST',{});data=null;location.hash='';login()}catch(err){notify(err.message)}return
 case 'area':state.section=key;state.search='';state.page=0;break
 case 'page':state.section='page';state.sectionKey=key;break
 case 'smm':state.smm=key;state.filter='Все';state.search='';break
 case 'view':state.view=key;state.page=0;state.search='';break
 case 'locate':
 case 'branch':state.section='map';state.focus=counts(key).length?key:pages.get(key).parent||'/';state.selected=key;state.search='';state.page=selectedTreePage();state.zoom=1;state.view='tree';break
 case 'select':state.selected=key;urlState();document.querySelector('.section-menu').innerHTML=sectionMenu();document.querySelector('.crumb').innerHTML=crumbs();renderArea();if(innerWidth<=680)document.querySelector('.inspector').scrollIntoView({block:'start'});return
 case 'inspect':state.inspector=key;return renderArea()
 case 'next':state.page++;return renderArea()
 case 'prev':state.page=Math.max(0,state.page-1);return renderArea()
 case 'plus':state.zoom=Math.min(3,state.zoom+.2);return renderArea()
 case 'minus':state.zoom=Math.max(.5,state.zoom-.2);return renderArea()
 case 'fit':state.zoom=1;return renderArea()
 case 'edit-block':return editBlock(key)
 case 'record':return recordEditor(data.records.find(r=>String(r.id)===key))
 case 'new':return recordEditor()
 }
 render()
})
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'&&!drawer.open){e.preventDefault();document.querySelector('#search')?.focus()}})
window.addEventListener('hashchange',()=>{
 if(!data)return
 if(document.querySelector('.shared-editor') && closeGuard && !closeGuard()){
   const next=location.hash
   urlState()
   confirmDiscard(()=>{closeGuard=null;location.hash=next})
   return
 }
 syncHash();render()
})
load()
