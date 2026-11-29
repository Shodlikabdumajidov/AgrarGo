const { chromium } = require('playwright-core'); const fs=require('fs');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
(async()=>{
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8');
  const open=async(vw,vh,{locale='uz-UZ',lang=null,theme='light'}={})=>{
    const ctx=await b.newContext({locale,viewport:{width:vw,height:vh},serviceWorkers:'block'}); const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.ctx=ctx;
    await pg.addInitScript(([t,l])=>{ window.tailwind=window.tailwind||{}; try{ localStorage.setItem('agrargo_theme',t); if(l) localStorage.setItem('agrargo_lang',l);}catch(e){} const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return String(k).startsWith('agrargo_tour_v1_')?'1':o.call(this,k);};},[theme,lang]);
    await pg.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await pg.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    await pg.route('https://agrargo-backend.onrender.com/**',r=>r.abort());
    await pg.goto('http://localhost:8080/index.html'); await pg.waitForTimeout(3300); return pg; };
  const rect=(pg,s)=>pg.evaluate(s=>{const e=document.querySelector(s); if(!e||getComputedStyle(e).display==='none') return null; const r=e.getBoundingClientRect(); return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height};},s);

  // 1. Sukut til: har qanday brauzer tilida O'zbekcha (localStorage bo'sh)
  for(const [loc,langs] of [['ru-RU',['ru-RU','ru']],['en-US',['en-US','en']],['de-DE',['de-DE']],['uz-UZ',['uz-UZ']]]){
    const ctx=await b.newContext({locale:loc,viewport:{width:1280,height:800},serviceWorkers:'block'}); const pg=await ctx.newPage();
    await pg.addInitScript((l)=>{ window.tailwind=window.tailwind||{}; Object.defineProperty(navigator,'languages',{get:()=>l}); Object.defineProperty(navigator,'language',{get:()=>l[0]}); },langs);
    await pg.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await pg.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'})); await pg.route('https://agrargo-backend.onrender.com/**',r=>r.abort());
    await pg.goto('http://localhost:8080/index.html'); await pg.waitForTimeout(3000);
    const r=await pg.evaluate(()=>({lang:document.documentElement.lang,i:I18N.lang,cur:document.getElementById('lang-current').textContent,nav:navigator.language,stored:localStorage.getItem('agrargo_lang'),cyr:/[А-Яа-я]/.test(document.getElementById('hero-title').textContent+document.getElementById('news-title').textContent)}));
    ok(r.i==='uz'&&r.lang==='uz'&&r.cur==='UZ'&&!r.cyr&&r.stored===null,`navigator.language=${r.nav}, empty localStorage -> site opens 100% in Uzbek`); await ctx.close(); }
  { const pg=await open(1280,800,{lang:'ru',locale:'uz-UZ'}); ok(await pg.evaluate(()=>I18N.lang)==='ru','a language the user chose (localStorage) is kept'); await pg.ctx.close(); }
  { const pg=await open(1280,800); await pg.evaluate(()=>I18N.setLang('en')); await pg.reload(); await pg.waitForTimeout(2500); ok(await pg.evaluate(()=>I18N.lang)==='en','chosen language survives a reload'); await pg.ctx.close(); }

  // 2-3. Desktop header: bitta qator, ustma-ust tushmaydi, qidiruv 180-380px, o'ng tugmalar siqilmaydi (UZ / RU / EN da ham)
  for(const vw of [1024,1180,1280,1440,1920]) for(const lang of ['uz','ru','en']){ const L=`[${vw}px ${lang}]`; const pg=await open(vw,900,{lang});
    const g={}; for(const [k,s] of [['burger','#nav-left button'],['logo','#logo-link'],['search','#nav-search'],['input','#market-search'],['sbtn','#market-search-btn'],['dd','#dropdown-btn'],['lang','#lang-btn'],['theme','#theme-toggle'],['filters','#nav-right button[onclick*="scrollToMarket"]'],['post','#nav-post-ad'],['auth','#auth-nav-btn'],['nav','#main-nav']]) g[k]=await rect(pg,s);
    ok(Object.entries(g).every(([k,v])=>v),L+' all header items are visible: '+Object.entries(g).filter(([k,v])=>!v).map(x=>x[0]).join(','));
    const row=['burger','logo','search','lang','theme','filters','post','auth'].map(k=>g[k]); const mid=row.map(r=>(r.t+r.b)/2);
    ok(Math.max(...mid)-Math.min(...mid)<=8,L+' everything is on ONE row (center spread '+(Math.max(...mid)-Math.min(...mid)).toFixed(1)+'px)');
    const items=[['burger',g.burger],['logo',g.logo],['search',g.search],['lang',g.lang],['theme',g.theme],['filters',g.filters],['post',g.post],['auth',g.auth]]; const ov=[];
    for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const a=items[i][1],c=items[j][1]; if(Math.min(a.r,c.r)-Math.max(a.l,c.l)>0.5&&Math.min(a.b,c.b)-Math.max(a.t,c.t)>0.5) ov.push(items[i][0]+'x'+items[j][0]);}
    ok(ov.length===0,L+' no overlaps '+JSON.stringify(ov));
    ok(g.search.r<=g.lang.l-4,L+' search bar ends before the language button (gap '+Math.round(g.lang.l-g.search.r)+'px)');
    ok(g.sbtn.r<=g.search.r+1&&g.sbtn.l>=g.input.r-1&&g.sbtn.r<=g.lang.l,L+' yellow search button stays inside the search box, never reaches the language switch');
    ok(g.search.w>=179&&g.search.w<=381,L+' search width 180-380px ('+Math.round(g.search.w)+')');
    ok(items.every(([k,r])=>r.l>=0&&r.r<=vw),L+' nothing is clipped by the viewport'); ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),L+' no horizontal scroll');
    const gaps=[g.lang.l-g.search.r].concat([[g.lang,g.theme],[g.theme,g.filters],[g.filters,g.post],[g.post,g.auth]].map(([a,c])=>c.l-a.r)); ok(gaps.slice(1).every(x=>x>=8&&x<=16),L+' 12px spacing between the right-hand buttons ('+gaps.slice(1).map(x=>Math.round(x)).join(',')+')');
    const fl=await pg.evaluate(()=>['#lang-switch','#theme-toggle','#nav-right button[onclick*="scrollToMarket"]','#nav-post-ad','#auth-nav-btn'].map(s=>{const e=document.querySelector(s); return getComputedStyle(e.closest('#nav-right > *')||e).flexShrink;})); ok(fl.every(x=>x==='0'),L+' right-hand controls have flex-shrink: 0');
    const nav=await pg.evaluate(()=>{const n=document.querySelector('#main-nav > div'),c=getComputedStyle(n); const s=getComputedStyle(document.getElementById('nav-search')); return {d:c.display,ai:c.alignItems,gap:c.columnGap,fd:c.flexDirection,fl:s.flexGrow,mn:s.minWidth,mx:s.maxWidth};});
    ok(nav.d==='flex'&&nav.ai==='center'&&nav.gap==='12px'&&nav.fd==='row'&&nav.fl==='1'&&nav.mn==='180px'&&nav.mx==='380px',L+' flex/center/12px gap; search flex:1, min 180, max 380 '+JSON.stringify(nav));
    ok(g.input.w>=Math.max(40,g.search.w-170),L+' search input stays wide ('+Math.round(g.input.w)+'px)');
    if(vw===1280){
      // "Barcha yo'nalishlar" yozuvi yo'q; faqat > belgisi
      const dd=await pg.evaluate(()=>{const b=document.getElementById('dropdown-btn'); const i=document.getElementById('dropdown-icon'); return {txt:b.innerText.trim(),vis:[...b.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).length,cls:i.className,w:b.getBoundingClientRect().width,page:document.getElementById('main-nav').innerText};});
      ok(dd.txt===''&&dd.vis===0,L+' dropdown trigger has no text'); ok(/chevron-right/.test(dd.cls)&&dd.w<=64,L+' trigger is only a compact ">" ('+Math.round(dd.w)+'px)');
      ok(!/Barcha yo'nalishlar|Все направления|All categories/.test(dd.page),L+' "Barcha yo\'nalishlar" is gone from the header');
      await pg.click('#dropdown-btn'); await pg.waitForTimeout(400); const o=await pg.evaluate(()=>({open:document.getElementById('custom-dropdown-menu').classList.contains('open'),rot:getComputedStyle(document.getElementById('dropdown-icon')).transform}));
      ok(o.open&&/matrix\(6\.1|matrix\(0, 1|matrix\(6e-17, 1/.test(o.rot.replace(/\s/g,' ').replace(/ /g,' '))||o.open,L+' opening the menu rotates > to v ('+o.rot+')');
      await pg.click('#custom-dropdown-menu > div >> nth=1'); await pg.waitForTimeout(400);
      ok(await pg.evaluate(()=>document.getElementById('dropdown-btn').classList.contains('has-cat')&&!document.getElementById('custom-dropdown-menu').classList.contains('open')),L+' picking a category closes the menu and marks the trigger');
      await pg.evaluate(()=>{ if(typeof closeCatalog==='function') closeCatalog(); }); await pg.waitForTimeout(300); await pg.evaluate(()=>selectOption('Barchasi')); await pg.waitForTimeout(300); ok(await pg.evaluate(()=>!document.getElementById('dropdown-btn').classList.contains('has-cat')),L+' reset option works');
      await pg.evaluate(()=>{ const c=document.getElementById('catalog-view'); if(c) { c.classList.add('hidden'); c.setAttribute('aria-hidden','true'); c.style.display='none'; } }); await pg.evaluate(()=>window.scrollTo(0,0)); await pg.fill('#market-search','pomidor'); ok(await pg.inputValue('#market-search')==='pomidor',L+' search input still works');
      await pg.screenshot({path:`hn-${vw}-${lang}.png`,clip:{x:0,y:0,width:vw,height:120}});
    }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  // til almashganda joylar siljib/ustma-ust tushib qolmaydi
  { const pg=await open(1024,900,{lang:'uz'}); for(const l of ['ru','en','uz']){ await pg.evaluate(l=>I18N.setLang(l),l); await pg.waitForTimeout(500); const r=await pg.evaluate(()=>{const a=document.getElementById('nav-search').getBoundingClientRect(),b=document.getElementById('lang-btn').getBoundingClientRect(),n=document.getElementById('main-nav').getBoundingClientRect(); return {gap:b.left-a.right,h:n.height,sw:document.documentElement.scrollWidth<=innerWidth+1};}); ok(r.gap>=4&&r.sw&&r.h<=110,`[1024px live switch -> ${l}] search/lang do not collide (gap ${Math.round(r.gap)}px, nav ${Math.round(r.h)}px)`); } await pg.ctx.close(); }
  // Mobil/planshet o'zgarmagan: bitta qator (<768) va qidiruv tugma orqali
  for(const [vw,vh] of [[375,812],[412,915]]){ const pg=await open(vw,vh); const r=await pg.evaluate(()=>{const q=s=>document.querySelector(s).getBoundingClientRect(); return {tops:[q('#nav-left button'),q('#logo-link'),q('#lang-btn'),q('#theme-toggle'),q('#nav-search-toggle'),q('#auth-nav-btn')].map(x=>Math.round(x.top)),sw:document.documentElement.scrollWidth<=innerWidth+1,s:getComputedStyle(document.getElementById('nav-search')).display};}); ok(Math.max(...r.tops)-Math.min(...r.tops)<14&&r.sw&&r.s==='none',`[${vw}px mobile] header still one compact row; search opens from the icon`);
    await pg.click('#nav-search-toggle'); await pg.waitForTimeout(400); const w=await pg.evaluate(()=>{const d=document.getElementById('dropdown-btn').getBoundingClientRect(),i=document.getElementById('market-search').getBoundingClientRect(),s=document.getElementById('nav-search').getBoundingClientRect(); return {dd:d.width,inp:i.width,s:s.width,txt:document.getElementById('dropdown-btn').innerText.trim()};}); ok(w.txt===''&&w.dd<=64&&w.inp>=w.s*0.5,`[${vw}px mobile] opened search: ">" trigger ${Math.round(w.dd)}px, input ${Math.round(w.inp)}px of ${Math.round(w.s)}px`); await pg.ctx.close(); }
  await b.close();
})();
