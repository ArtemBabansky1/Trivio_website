(() => {
  const {rules,services} = JSON.parse(document.getElementById('tracking-rules').textContent)
  let connected=false
  function connect(){
    if(connected || !['trivio.ru','www.trivio.ru'].includes(location.hostname) || location.protocol!=='https:')return
    connected=true
    window.dataLayer??=[]
    const load=src=>{const script=document.createElement('script');script.async=true;script.src=src;document.head.append(script)}
    for(const {provider,id} of services){
      if(provider==='gtm'){
        window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'})
        load('https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(id))
      }else if(provider==='ga4'){
        window.gtag??=function(){window.dataLayer.push(arguments)}
        window.gtag('js',new Date());window.gtag('config',id)
        load('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id))
      }else if(provider==='ym'){
        window.ym??=function(){(window.ym.a??=[]).push(arguments)}
        window.ym.l=Date.now();window.ym(Number(id),'init',{trackLinks:true})
        load('https://mc.yandex.ru/metrika/tag.js')
      }
    }
  }
  if(window.trivioMarketingConsent===true)connect()
  window.addEventListener('trivio:marketing-consent',e=>{if(e.detail===true)connect()})
  const emit = target => {
    for (const rule of rules.filter(r => r.target === target)) {
      window.dataLayer ??= []
      window.dataLayer.push({event:rule.name, target})
      if(connected)for(const service of services){
        if(service.provider==='ga4')window.gtag('event',rule.name,{send_to:service.id})
        if(service.provider==='ym')window.ym(Number(service.id),'reachGoal',rule.name)
      }
    }
  }
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-track-key]')
    if (link) emit(link.dataset.trackKey)
  }, true)
  document.addEventListener('submit', e => {
    if (e.target.matches('form[aria-label]') && e.target.checkValidity()) {
      const block=e.target.closest('main > section')
      if(block)emit('form:'+block.id)
    }
  },true)
  function checkScroll(){
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-2){
      emit('scroll100')
      removeEventListener('scroll',checkScroll)
    }
  }
  addEventListener('scroll',checkScroll,{passive:true})
})()
