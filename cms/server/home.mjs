import { load } from 'cheerio'
import { markContainers, describeField } from './editor-layout.mjs'
import { readFileSync } from 'node:fs'

const template = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
const names = {
  header: 'Шапка', hero: 'Первый экран', clients: 'Клиенты', numbers: 'Trivio в цифрах',
  features: 'Возможности сервиса', roles: 'Роли сотрудников', support: 'Поддержка',
  services: 'Услуги', trial: 'Тестовый доступ', stories: 'Кейсы и вебинары',
  security: 'Удобство и безопасность', contact: 'Заявка на подключение', footer: 'Подвал',
}
// Each repeatable row uses the original design's link styles.
const buttonSamples={
  header:{'Действия в главном меню':'7622:1810'},
  hero:{'Заголовок и кнопки':'7622:1821'},
  footer:{'Логотип и соцсети':'7766:1247','Услуги':'7766:1258','Полезное':'7766:1271','Прочее':'7766:1280','Контакты':'7766:1291','Правовые документы':'7766:1305'},
}
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function validLink(value) {
  if (!value || /[\s\\\x00-\x1f]/.test(value) || value.startsWith('//')) return false
  if (value.startsWith('#') || value.startsWith('/')) return true
  try { return ['https:', 'http:', 'tel:', 'mailto:'].includes(new URL(value).protocol) } catch { return false }
}

// Each editable value is bound to its source node. Mixed markup keeps its
// individual text runs so editing a caption cannot remove a link or an icon.
function documentModel(changes = {}, render = false, tracking = false) {
  const $ = load(template)
  if (!render) markContainers($)
  const blocks = []
  for (const [id, title] of Object.entries(names)) {
    const trackScope=id==='header'?'hero':id
    const groups=buttonSamples[id]||{}
    const additions=render?(changes[id]?.extraButtons||[]):[]
    const samples=new Map(additions.map(item=>{
      const link=$('[data-node-id="'+groups[item.group]+'"]')
      return [item.group,{parent:link.parent(),sample:link.clone()}]
    }))
    const fields = []
    const ids = new Map()
    function add(el, suffix, kind, label, value, set) {
      const ref = $(el).closest('[data-node-id], [id]').first()
      const anchor = ref.attr('data-node-id') || ref.attr('id') || id
      const base = anchor + '/' + suffix
      const index = ids.get(base) || 0
      ids.set(base, index + 1)
      const key = index ? base + '/' + index : base
      if (!render) fields.push(describeField($, el, { key, kind, label, value }))
      if (tracking && kind === 'url') $(el).attr('data-track-key', 'link:'+trackScope+':'+key)
      const replacement = changes[id]?.[key]
      if(render && kind==='url' && changes[id]?.hiddenLinks?.includes(key)) {
        const link=$(el)
        if(link.is('article > a') && link.find('p').length>1){
          link.removeAttr('href data-track-key')
          link.find('p').last().parent().remove()
        }else if(!link.attr('data-node-id')){
          link.replaceWith(link.contents())
        }else link.remove()
        return
      }
      if (render && typeof replacement === 'string' && replacement !== value) set(replacement)
    }
    const root=id==='header'?'#header-row':'#'+id
    const elements=$(root).find('*').filter((_,el)=>id!=='hero'||!$(el).closest('#header-row').length).toArray()
    if (id === 'contact') elements.push(...$('#form-result').find('*').toArray())
    for (const el of elements) {
      const node = $(el)
      if (id === 'header' && node.is('#language-options')) {
        const locales = node.children('a').map((_,a)=>({
          label:$(a).clone().children('span').remove().end().text().trim(), url:$(a).attr('href')
        })).get()
        if (!render) fields.push({key:'locales',kind:'locales',label:'Языки',group:'Действия в главном меню',value:locales})
        else if (changes.header?.locales) {
          node.empty()
          for (const {label,url} of changes.header.locales) {
            const link=$('<a>').attr('href',url).text(label)
            if(url==='/') link.attr('aria-current','page').append(' <span aria-hidden="true">✓</span>')
            node.append(link)
          }
        }
      }
      if (node.closest('#language-options,svg,script,style,template,.client-group[aria-hidden=true],.macbook-screen').length || (id === 'hero' && node.text() === '✓')) continue
      const children = node.contents().toArray()
      const textNodes = children.filter(n => n.type === 'text' && n.data.trim())
      const heading = node.closest('h1,h2,h3,h4').length > 0
      const button = node.closest('a, button').length > 0
      const kind = heading ? 'heading' : button ? 'button' : 'text'
      const label = heading ? 'Заголовок' : button ? 'Подпись кнопки или ссылки' : 'Текст'
      if (textNodes.length && children.every(n => n.type === 'text' || n.name === 'br')) {
        const value = children.map(n => n.name === 'br' ? '\n' : n.data).join('').trim()
        add(el, node.attr('data-content-key') || 'text', kind, label, value, v => {
          node.html(escape(v).replaceAll('\n', '<br>'))
          if (node.attr('aria-label') === value.replace(/\s+/g, ' ')) node.attr('aria-label', v.replace(/\s+/g, ' '))
        })
      } else {
        for (const n of textNodes) {
          const value = n.data.trim()
          add(el, 'run', kind, label, value, v => { n.data = n.data.replace(value, () => v); if (node.hasClass('service-label')) node.parent().attr('aria-label', v) })
        }
      }
      if (el.name === 'a' && node.attr('href')) {
        const name = (node.attr('aria-label') || node.text().trim() || node.attr('data-name') || node.find('img').attr('alt') || 'Ссылка').replace(/\s+/g,' ').trim()
        if(id==='footer' && !node.text().trim() && node.attr('aria-label') && node.attr('href')!=='#top'){
          add(el,'accessible-label','button','Подпись',node.attr('aria-label'),v=>node.attr({'aria-label':v,title:v}))
        }
        add(el, 'href', 'url', name.slice(0, 90), node.attr('href'), v => node.attr('href', v))
      }
      if (node.attr('placeholder')) add(el, 'placeholder', 'text', 'Подсказка поля', node.attr('placeholder'), v => node.attr('placeholder', v))
    }
    if(render && id==='header' && changes.header?.menuButtons){
      const nav=$('#header-row nav')
      const sample=nav.children('a').first().clone()
      nav.empty().addClass('custom-menu')
      for(const {id:buttonId,label,url} of changes.header.menuButtons){
        const a=sample.clone().attr('href',url).removeAttr('data-node-id data-track-key')
        a.find('p').removeAttr('data-node-id').text(label)
        if(tracking)a.attr('data-track-key','link:hero:'+buttonId+'/href')
        nav.append(a)
      }
    }
    for(const item of additions){
      const {parent,sample}=samples.get(item.group)
      const a=sample.clone().attr('href',item.url).removeAttr('data-node-id')
      a.find('[data-node-id]').removeAttr('data-node-id')
      if(a.children('p').length)a.children('p').text(item.label)
      else a.empty().text(item.label).attr({'aria-label':item.label,class:'extra-social-link'})
      if(tracking)a.attr('data-track-key','link:'+trackScope+':'+item.id+'/href')
      parent.addClass('custom-button-row').append(a)
    }
    if (render && id === 'clients') {
      $('.client-track').each((_,track)=>{
        const source=$(track).find('.client-group').first()
        $(track).find('.client-group[aria-hidden=true]').html(source.html())
      })
    }
    if (id === 'roles') {
      const roles = JSON.parse($('#role-data').text())
      roles.forEach((role, i) => {
        const label = role.title
        add($('#role-data')[0], 'role-'+i, 'heading', 'Роль · '+label, role.title, v => { role.title = v })
        role.points.forEach((point, j) => add($('#role-data')[0], 'role-'+i+'-'+j, 'text', label+' · пункт '+(j+1), point, v => { role.points[j] = v }))
      })
      if (render) $('#role-data').text(JSON.stringify(roles).replaceAll('<','\\u003c'))
    }
    blocks.push({id,title,fields,trackScope,buttonGroups:Object.keys(groups),shared:id==='header'||id==='footer'})
  }
  return render ? $.html() : blocks
}
export const blocks = documentModel()
export const renderHome = (changes, tracking) => tracking || Object.values(changes).some(v => Object.keys(v).length) ? documentModel(changes, true, tracking) : template

export function menuButtons(fields,changes){
  if(changes.menuButtons)return changes.menuButtons
  const menu=fields.filter(f=>f.group==='Главное меню')
  return menu.filter(f=>f.kind==='url').map(f=>{
    const caption=menu.find(c=>c.pair===f.pair&&c.kind==='button')
    return {id:f.pair,label:changes[caption.key]??caption.value,url:changes[f.key]??f.value}
  })
}

export function legacyHeaderChanges(hero){
  const keys=new Set(blocks.find(b=>b.id==='header').fields.map(f=>f.key))
  const changes=Object.fromEntries(Object.entries(hero).filter(([key])=>keys.has(key)||key==='menuButtons'))
  if(hero.hiddenLinks)changes.hiddenLinks=hero.hiddenLinks.filter(key=>keys.has(key))
  return changes
}
