import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { buildConfig, getPayload } from 'payload'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { blocks, legacyHeaderChanges } from './home.mjs'
import { normalizeChanges } from './editor-layout.mjs'

const folder = process.env.TRIVIO_DATA_DIR || path.join(os.homedir(), 'Library/Application Support/Trivio Website 2')
mkdirSync(folder, { recursive: true, mode: 0o700 })
function privateValue(filename) {
  const file = path.join(folder, filename)
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('base64url'), { mode: 0o600, flag: 'wx' })
  return readFileSync(file, 'utf8').trim()
}
export const editorEmail = 'editor@trivio.local'
export const editorLogin = 'trivio'
const readData = name => JSON.parse(readFileSync(new URL('../data/'+name+'.json', import.meta.url)))
const authenticated = ({ req }) => Boolean(req.user)
const access = Object.fromEntries(['create','read','update','delete'].map(key=>[key,authenticated]))
const text = (name, extra={}) => ({name,type:'text',...extra})
const json = name => ({name,type:'json'})
const collections = [
  { slug:'users', auth:{ tokenExpiration:60*60*24*7, maxLoginAttempts:8, lockTime:60000 }, fields:[], access },
  { slug:'pages', access, fields:[text('key',{unique:true,required:true}),text('title',{required:true}),text('parent'),text('path'),text('kind'),json('metadata')] },
  { slug:'blocks', access, fields:[text('key',{unique:true,required:true}),text('title'),json('changes')] },
  { slug:'marketing', access, fields:[text('seedKey',{unique:true}),text('kind',{required:true}),text('title',{required:true}),json('details')] },
]
const config = buildConfig({
  secret:privateValue('payload-secret'), collections,
  db:sqliteAdapter({client:{url:'file:'+path.join(folder,'content.sqlite')},push:true}),
  typescript:{autoGenerate:false},telemetry:false,
})
export const payload = await getPayload({config})
async function seed(collection, key, records) {
  const existing=await payload.find({collection,pagination:false,depth:0,select:{[key]:true}})
  const seen=new Set(existing.docs.map(row=>row[key]))
  for(const row of records) if(!seen.has(row[key])) await payload.create({collection,data:row})
}
if (!(await payload.count({collection:'users'})).totalDocs) {
  const password=privateValue('local-password')
  await payload.create({collection:'users',data:{email:editorEmail,password}})
  writeFileSync(path.join(folder,'Локальный вход.txt'),'Адрес: http://127.0.0.1:48272/admin/\nЛогин: '+editorLogin+'\nПароль: '+password+'\n',{mode:0o600})
}
export const navigation=readData('pages')
await seed('pages','key',navigation.map(({key,title,parent,path,kind,...metadata})=>({key,title,parent,path,kind,metadata})))
const previousHero=await payload.find({collection:'blocks',where:{key:{equals:'hero'}},limit:1})
const headerChanges=legacyHeaderChanges(normalizeChanges('hero',previousHero.docs[0]?.changes))
await seed('blocks','key',blocks.map(b=>({key:b.id,title:b.title,changes:b.id==='header'?headerChanges:{}})))
await seed('marketing','seedKey',Object.entries(readData('smm')).flatMap(([kind,arr])=>arr.map(({title,...details},i)=>({seedKey:kind+'-'+i,kind,title,details}))))
