import express from 'express'
import { load } from 'cheerio'
import { fileURLToPath } from 'node:url'
import { createLocalReq, logoutOperation } from 'payload'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { payload, editorLogin, editorEmail, navigation } from './store.mjs'
import { normalizeChanges } from './editor-layout.mjs'
import { blocks, renderHome, menuButtons, validLink } from './home.mjs'

const app=express()
const cms=fileURLToPath(new URL('../',import.meta.url))
const root=path.resolve(cms,'..')
const port=Number(process.env.PORT || 48272)
const hosts=new Set(['127.0.0.1:'+port,'localhost:'+port])
app.disable('x-powered-by')
app.use((req,res,next)=>{
  if (!hosts.has(req.get('host'))) return res.sendStatus(403)
  if (!['GET','HEAD'].includes(req.method) && req.get('origin')!=='http://'+req.get('host')) return res.sendStatus(403)
  res.set('X-Content-Type-Options','nosniff')
  res.set('Referrer-Policy','same-origin')
  next()
})
app.use(express.json({limit:'256kb'}))
app.use('/admin',express.static(path.join(cms,'ui'),{index:'index.html',maxAge:0}))
app.use('/admin-icons',express.static(path.join(cms,'node_modules/lucide-static/icons')))
app.use('/thumbnails',express.static(path.join(cms,'thumbs')))
app.use('/assets',express.static(path.join(root,'assets'),{maxAge:'1h'}))
app.use('/fonts',express.static(path.join(root,'fonts'),{maxAge:'7d'}))
const siteFiles=['corners.js','hero-fluid.js','layout.css','lock-screen.html','motion.css','page.js','phones.js','policies.js','reveal.js','site.css','tokens.css','trip-picker.js','v2.css','v3.css','v3-integrations.js','version-switcher.css','version-switcher.js']
const mimeTypes={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8'}
function sendCompressed(req,res,buf,type,cacheControl){
  res.set('Cache-Control',cacheControl).set('Vary','Accept-Encoding').type(type)
  const ae=req.get('accept-encoding')||''
  if(ae.includes('br')) return res.set('Content-Encoding','br').send(zlib.brotliCompressSync(buf,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:4}}))
  if(ae.includes('gzip')) return res.set('Content-Encoding','gzip').send(zlib.gzipSync(buf))
  res.send(buf)
}
for(const name of siteFiles){
  const filePath=path.join(root,name)
  const type=mimeTypes[path.extname(name)]||'application/octet-stream'
  app.get('/'+name,(req,res)=>sendCompressed(req,res,fs.readFileSync(filePath),type,req.query.v?'public, max-age=604800':'no-cache'))
}
const all=async collection=>(await payload.find({collection,depth:0,pagination:false,sort:'id'})).docs
// Only published menu destinations belong to the workspace, including on older databases.
const menuKeys=navigation.map(item=>item.key)
const storedPages=await payload.find({collection:'pages',where:{key:{in:menuKeys}},pagination:false,depth:0})
const pageMetadata=new Map(storedPages.docs.map(row=>[row.key,row.metadata]))
const pages=navigation.map(({key,title,parent,path,kind})=>{
  const metadata=pageMetadata.get(key)||{}
  return {...metadata,key,title,parent,path,kind,outgoing:(metadata.outgoing||[]).filter(target=>target!==key && menuKeys.includes(target))}
})
const blockDocs=new Map((await all('blocks')).map(row=>[row.key,{...row,changes:normalizeChanges(row.key,row.changes)}]))
const marketing=new Map((await all('marketing')).map(row=>[row.id,row]))
function homepage() {
  const rules=[...marketing.values()].filter(r=>r.kind==='events' && r.details?.scope==='Новый сайт' && r.details.enabled && r.details.target)
    .map(r=>({name:r.details.identifier,target:r.details.target}))
  const services=[...marketing.values()].filter(r=>r.kind==='services' && r.details?.scope==='Новый сайт' && r.details.enabled)
    .map(r=>({provider:r.details.provider,id:r.details.identifier}))
  let html=renderHome(Object.fromEntries([...blockDocs].map(([key,r])=>[key,r.changes||{}])),rules.length>0)
  if(rules.length || services.length) html=html.replace('</body>','<script type="application/json" id="tracking-rules">'+JSON.stringify({rules,services}).replaceAll('<','\\u003c')+'</script><script src="/tracking.js" defer></script></body>')
  return html
}
let publicHTML=homepage()
app.get(['/','/index.html','/v1','/v1/'],(req,res)=>sendCompressed(req,res,Buffer.from(publicHTML,'utf8'),'text/html; charset=utf-8','no-cache'))
app.get(['/v2','/v2/','/v2.html'],(req,res)=>sendCompressed(req,res,fs.readFileSync(path.join(root,'v2.html')),'text/html; charset=utf-8','no-cache'))
app.get(['/v3','/v3/','/v3.html'],(req,res)=>sendCompressed(req,res,fs.readFileSync(path.join(root,'v3.html')),'text/html; charset=utf-8','no-cache'))
app.get('/tracking.js',(_,res)=>res.sendFile(path.join(cms,'server','tracking.js')))
app.use('/api',(_,res,next)=>{res.set('Cache-Control','no-store');next()})
app.post('/api/login',async(req,res)=>{
  try{
    const login=String(req.body.login ?? req.body.email ?? '').trim()
    const email=login===editorLogin ? editorEmail : login
    const {token}=await payload.login({collection:'users',data:{email,password:String(req.body.password)}})
    res.cookie('trivio-session',token,{httpOnly:true,sameSite:'strict',path:'/api',maxAge:7*86400000}).json({ok:true})
  }catch{res.status(401).json({error:'Проверьте логин и пароль. После нескольких попыток повторите вход через минуту.'})}
})
app.use('/api',async(req,res,next)=>{
  const token=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('trivio-session='))?.slice(15)
  if(!token)return res.status(401).json({error:'Войдите в редактор'})
  const {user}=await payload.auth({headers:new Headers({authorization:'JWT '+token})})
  if(!user)return res.status(401).json({error:'Войдите в редактор'})
  req.editor=user
  next()
})
app.get('/api/previews/:part',(req,res)=>{
  const selector={header:'#header-row',footer:'#footer'}
  if(!Object.hasOwn(selector,req.params.part))return res.sendStatus(404)
  const $=load(publicHTML)
  const part=$(selector[req.params.part])
  part.find('img').removeAttr('loading')
  res.type('html').send(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><base href="/">
    <link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="layout.css">
    <link rel="stylesheet" href="site.css"><link rel="stylesheet" href="admin/shared-preview.css">
    </head><body inert>${$.html(part)}</body></html>`)
})
app.post('/api/logout',async(req,res)=>{
  await logoutOperation({collection:payload.collections.users,req:await createLocalReq({user:req.editor},payload)})
  res.clearCookie('trivio-session',{path:'/api'}).json({ok:true})
})
function blockView(block){
  const {updatedAt,changes}=blockDocs.get(block.id)
  const fields=block.fields.map(f=>({...f,value:changes?.[f.key]??f.value}))
  return {...block,updatedAt,fields,hiddenLinks:(changes.hiddenLinks||[]).filter(key=>fields.some(f=>f.key===key)),extraButtons:changes.extraButtons||[],
    ...(block.id==='header'?{menuButtons:menuButtons(block.fields,changes)}:{})}
}
const recordView=r=>({id:r.id,kind:r.kind,title:r.title,...r.details,updatedAt:r.updatedAt,imported:Boolean(r.seedKey)})
app.get('/api/workspace',(req,res)=>res.json({email:req.editor.email,pages,blocks:blocks.map(blockView),records:[...marketing.values()].map(recordView)}))
class RequestError extends Error{constructor(status,message){super(message);this.status=status}}
function requireCurrent(actual,expected){
  if(actual!==expected)throw new RequestError(409,'Запись обновлена в другом окне. Скопируйте правку и обновите страницу.')
}
// A single local server serializes read/compare/write across tabs.
let pending=Promise.resolve()
function write(route){return (req,res,next)=>{const job=pending.then(()=>route(req,res));pending=job.catch(()=>{});job.catch(next)}}
app.put('/api/blocks/:key',write(async(req,res)=>{
  const block=blocks.find(b=>b.id===req.params.key)
  if(!block)throw new RequestError(404,'Блок не найден')
  const row=blockDocs.get(block.id)
  requireCurrent(row.updatedAt,req.body.updatedAt)
  const values=req.body.values
  if(!values || typeof values!=='object' || Array.isArray(values))throw new RequestError(400,'Проверьте поля блока')
  const changes={...row.changes}
  for(const [key,v] of Object.entries(values)){
    const field=block.fields.find(f=>f.key===key)
    if(key==='menuButtons' && block.id==='header'){
      const defaults=menuButtons(block.fields,{})
      const validId=id=>defaults.some(item=>item.id===id)||/^custom-[a-f0-9-]{36}$/.test(id)
      if(!Array.isArray(v)||!v.every(item=>item&&typeof item.id==='string'&&validId(item.id)&&typeof item.label==='string'&&item.label.trim()&&typeof item.url==='string'&&validLink(item.url))||new Set(v.map(item=>item.id)).size!==v.length)throw new RequestError(400,'Проверьте подписи и ссылки кнопок меню')
      changes.menuButtons=v.map(({id,label,url})=>({id,label:label.trim(),url}))
      continue
    }
    if(key==='extraButtons' && block.buttonGroups.length){
      if(!Array.isArray(v)||!v.every(item=>item&&typeof item.id==='string'&&/^custom-[a-f0-9-]{36}$/.test(item.id)&&block.buttonGroups.includes(item.group)&&typeof item.label==='string'&&item.label.trim()&&typeof item.url==='string'&&validLink(item.url))||new Set(v.map(item=>item.id)).size!==v.length)throw new RequestError(400,'Проверьте кнопки блока')
      changes.extraButtons=v.map(({id,group,label,url})=>({id,group,label:label.trim(),url}))
      continue
    }
    if(key==='hiddenLinks' && block.buttonGroups.length){
      const allowed=new Set(block.fields.filter(f=>f.kind==='url'&&f.group!=='Главное меню'&&block.fields.some(c=>c.kind==='button'&&c.pair===f.pair&&c.group===f.group)).map(f=>f.key))
      if(!Array.isArray(v)||!v.every(id=>allowed.has(id)))throw new RequestError(400,'Неизвестная кнопка')
      changes.hiddenLinks=[...new Set(v)]
      continue
    }
    if(field?.kind==='locales'){
      if(!Array.isArray(v)||!v.length||!v.every(item=>typeof item?.label==='string'&&item.label.trim()&&typeof item.url==='string'&&validLink(item.url)&&/^(?:https?:\/\/|\/)/i.test(item.url)))throw new RequestError(400,'Для каждого языка укажите название и путь от / или полный адрес сайта')
      const locales=v.map(({label,url})=>({label:label.trim(),url}))
      if(JSON.stringify(locales)===JSON.stringify(field.value))delete changes[key]
      else changes[key]=locales
      continue
    }
    if(!field||typeof v!=='string'||v.length>10000||(field.kind==='url'&&!validLink(v)))throw new RequestError(400,'Проверьте текст и адрес ссылки')
    if(v===field.value)delete changes[key]
    else changes[key]=v
  }
  const saved=await payload.update({collection:'blocks',id:row.id,data:{changes},user:req.editor,overrideAccess:false})
  blockDocs.set(block.id,saved);publicHTML=homepage()
  res.json(blockView(block))
}))
function marketingData(body,old){
  const kind=old?.kind||body.kind
  if(!['links','services','events'].includes(kind)||!body.title?.trim()||body.title.length>250)throw new RequestError(400,'Укажите название')
  const details={...old?.details,scope:old?.details.scope||'Новый сайт'}
  for(const key of ['description','url','trigger','identifier','category','target','provider']){
    if(typeof body[key]==='string')details[key]=body[key].trim().slice(0,4000)
  }
  if(kind==='links'&&(!validLink(details.url)||!/^https?:\/\//i.test(details.url)))throw new RequestError(400,'Нужна полная ссылка с https:// или http://')
  if(kind==='services' && details.scope==='Новый сайт'){
    const providers={gtm:/^GTM-[A-Z0-9]+$/,ga4:/^G-[A-Z0-9]+$/,ym:/^[1-9]\d{4,11}$/}
    if(details.provider && details.provider!=='registry' && (!Object.hasOwn(providers,details.provider)||!providers[details.provider].test(details.identifier||'')))throw new RequestError(400,'Проверьте публичный ID выбранного сервиса')
    details.enabled=Boolean(body.enabled && Object.hasOwn(providers,details.provider))
  }
  if(kind==='events' && details.scope==='Новый сайт'){
    if(!/^[a-zA-Z][\w.-]{0,79}$/.test(details.identifier||''))throw new RequestError(400,'Код события должен начинаться с латинской буквы')
    const validTargets=['scroll100','form:trial','form:stories','form:contact',...blocks.map(blockView).flatMap(b=>[...b.fields.filter(f=>f.kind==='url'&&f.group!=='Главное меню'&&!b.hiddenLinks.includes(f.key)).map(f=>'link:'+b.trackScope+':'+f.key),...[...(b.menuButtons||[]),...b.extraButtons].map(item=>'link:'+b.trackScope+':'+item.id+'/href')])]
    if(!validTargets.includes(details.target))throw new RequestError(400,'Выберите действие на главной')
    details.enabled=Boolean(body.enabled)
  }
  return {kind,title:body.title.trim(),details}
}
app.post('/api/marketing',write(async(req,res)=>{
  const data=marketingData(req.body)
  const row=await payload.create({collection:'marketing',data,user:req.editor,overrideAccess:false})
  marketing.set(row.id,row);publicHTML=homepage();res.status(201).json(recordView(row))
}))
app.put('/api/marketing/:id',write(async(req,res)=>{
  const old=marketing.get(Number(req.params.id))
  if(!old)throw new RequestError(404,'Запись не найдена')
  requireCurrent(old.updatedAt,req.body.updatedAt)
  const row=await payload.update({collection:'marketing',id:old.id,data:marketingData(req.body,old),user:req.editor,overrideAccess:false})
  marketing.set(row.id,row);publicHTML=homepage();res.json(recordView(row))
}))
app.delete('/api/marketing/:id',write(async(req,res)=>{
  const row=marketing.get(Number(req.params.id))
  if(!row||row.seedKey)throw new RequestError(400,'Можно удалить только собственную запись')
  requireCurrent(row.updatedAt,req.body.updatedAt)
  await payload.delete({collection:'marketing',id:row.id,user:req.editor,overrideAccess:false})
  marketing.delete(row.id);publicHTML=homepage();res.json({ok:true})
}))
app.use((err,req,res,next)=>{
  if(!err.status||err.status>=500)console.error(err)
  res.status(err.status||500).json({error:err.status&&err.status<500?err.message:'Не удалось выполнить операцию'})
})
app.listen(port,'127.0.0.1',()=>console.log('Trivio · http://127.0.0.1:'+port+'/admin/'))
