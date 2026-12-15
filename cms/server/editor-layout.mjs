// Containers are keyed to the same Figma nodes as the landing page.
// A more specific group can sit inside a larger one (e.g. consent inside a form).
const fig = id => `[data-node-id="${id}"]`
const container = (id, name) => [fig(id), name]
const cards = (ids, title='Карточка') => ids.map((id,i)=>container(id, title+' '+(i+1)))
const roleNames=['Сотрудник','Бухгалтер','Тревел-координатор','Руководитель']
const layout={
  hero:[['#header-row > a','Логотип'],['#header-row nav','Главное меню'],container('7622:1805','Действия в главном меню'),container('7622:1815','Заголовок и кнопки')],
  clients:[['.client-marquee:first-child','Первая строка'],['.client-marquee:last-child','Вторая строка']],
  numbers:[...cards(['7751:252','7751:256','7751:259']),container('7751:249','Аккредитации и сертификаты')],
  features:[container('7621:1741','Основной контейнер'),...cards(['7753:269','7753:283','7753:276','7753:291','7753:273','7753:287'])],
  roles:[container('7621:1757','Основной контейнер'),['#role-panel',roleNames[0]],...roleNames.map((name,i)=>['#role-'+i,name]),[fig('7751:93'),'Общая кнопка']],
  support:[container('7621:1762','Поддержка 24/7'),container('7621:1769','Поддержка в MAX')],
  services:[container('7754:592','Основной контейнер'),...['Авиабилеты','Поезда','Проживание','Трансфер'].map((name,i)=>['[data-service="'+['flights','trains','hotels','transfer'][i]+'"]',name])],
  trial:[container('7764:532','Заголовок формы'),container('7764:537','Поля и отправка'),container('7764:550','Согласие и ссылки')],
  stories:[container('7764:662','Заголовок кейсов'),...cards(['7764:556','7764:568','7764:580'],'Кейс'),['#webinar-heading','Заголовок вебинаров'],container('7764:681','Ближайший вебинар'),...cards(['7764:695','7764:705','7764:715','7764:725','7764:735','7764:745'],'Карточка ленты'),['#webinar-signup','Подписка'],container('7764:775','Согласие на подписку')],
  security:[container('7765:880','Основной контейнер'),...cards(['7765:889','7765:886','7765:895','7765:898'])],
  contact:[['#contact-caption','Заголовок формы'],['form','Поля заявки'],['.trip-picker','Количество командировок'],container('7765:1206','Рассылка'),container('7765:1215','Отправка заявки'),container('7765:1219','Согласие и ссылки')],
  footer:[container('7766:1236','Логотип и соцсети'),container('7766:1255','Услуги'),container('7766:1268','Полезное'),container('7766:1277','Прочее'),container('7766:1288','Контакты'),container('7766:1299','Реквизиты'),container('7766:1304','Правовые документы'),container('7766:1309','Аккредитации')],
}
const semanticFields=[
  ['heading','Заголовок',['7764:560','7764:572','7764:584','7764:690','7764:702','7764:712','7764:722','7764:732','7764:742','7764:752','7766:1257','7766:1270','7766:1279','7766:1290']],
  ['text','Описание',['7764:563','7764:575','7764:587','7764:692','7764:704','7764:714','7764:724','7764:734','7764:744','7764:754']],
  ['text','Метка',['7764:687','7764:699','7764:709','7764:719','7764:729','7764:739','7764:749']],
  ['text','Первый текст',['7751:164']],['text','Второй текст',['7751:193']],['text','Третий текст',['7751:204']],
  ['button','Основная кнопка',['7621:1745']],
]
// Annotations are applied only to the detached editorial model, never to the public page.
export function markContainers($){
  for(const [section,groups] of Object.entries(layout)){
    for(const [selector,name] of groups){
      $('#'+section).find(selector).attr('data-edit-group',name)
    }
  }
  $('#form-result').attr('data-edit-group','Сообщение после отправки')
  for(const [kind,label,ids] of semanticFields){
    $(ids.map(fig).join(',')).attr({'data-edit-kind':kind,'data-edit-label':label})
  }
  $('.service-label').attr({'data-edit-kind':'heading','data-edit-label':'Заголовок'})
  $('.service-copy').attr({'data-edit-kind':'text','data-edit-label':'Описание'})
  $('#role-tabs p').attr('data-edit-label','Название вкладки')
  $('#role-benefits p').each((i,el)=>$(el).attr('data-edit-label','Пункт '+(i+1)))
}
export function describeField($,el,field){
  const node=$(el)
  const role=field.key.match(/^role-data\/role-(\d+)(?:-(\d+))?$/)
  if(role)return {...field,group:roleNames[Number(role[1])+1],label:role[2]===undefined?'Заголовок':'Пункт '+(Number(role[2])+1)}
  const group=node.closest('[data-edit-group]').attr('data-edit-group')
  if(!group)throw new Error('Не найден контейнер поля '+field.key)
  const kind=field.kind==='url'?'url':node.attr('data-edit-kind')||field.kind
  let label=field.label
  if(kind==='url')label='Адрес ссылки · '+label
  else if(node.attr('data-edit-label'))label=node.attr('data-edit-label')
  else if(kind==='text' && label==='Текст')label='Описание'
  else if(kind==='button')label='Подпись'
  if(node.closest('.client-group').length)label='Компания'
  if(field.key.includes('/placeholder'))label='Поле «'+field.value+'»'
  if(kind==='button' && node.closest('button[type=submit]').length)return {...field,kind,label:'Подпись',group,submit:true}
  const link=node.closest('a[href]')
  if(link.length && (kind==='button'||kind==='url')){
    const pair=link.attr('data-node-id') || 'inline-'+link.parent().children('a').index(link)
    return {...field,kind,label:kind==='url'?'Ссылка':'Подпись',group,pair}
  }
  return {...field,kind,label,group}
}

// Older databases may override either of the two lines from the Figma export.
const joinedParagraphs={
  numbers:[
    ['7751:254','компаний доверяют нам','организацию командировок'],
    ['7751:258','поездок оформляем','каждый день'],
    ['7751:204','Сертифицированы','ФСТЭК России'],
  ],
  stories:[
    ['7764:664','Как компании оптимизируют командировки','и превращают их в эффективный бизнес-инструмент'],
    ['7764:670','Наши последние','вебинары'],
  ],
}
export function normalizeChanges(section,stored){
  const changes={...stored}
  if(section==='hero' && 'language-options/run' in changes){
    changes.locales??=[{label:changes['language-options/run'],url:'/'}]
    delete changes['language-options/run']
  }
  for(const [id,first,last] of joinedParagraphs[section]||[]){
    const a=id+'/text',b=a+'/1',key=id+'/paragraph'
    if(!(a in changes || b in changes))continue
    changes[key]??=[changes[a]??first,changes[b]??last].map(s=>s.trim()).filter(Boolean).join(' ')
    delete changes[a]
    delete changes[b]
  }
  return changes
}
