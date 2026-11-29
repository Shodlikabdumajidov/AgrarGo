const BE='/home/user/AgrarGo/backend/node_modules/'; const { PrismaClient } = require(BE+'@prisma/client'); const bcrypt = require(BE+'bcrypt');
const { chromium } = require('playwright-core'); const fs=require('fs');
const API='http://localhost:3000'; const rnd=()=>'+99890'+String(Math.floor(1000000+Math.random()*8999999)); const PW='parol1234';
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
const call=async(path,body,tok,method='POST')=>{const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json();}catch(e){}return {status:r.status,body:j};};
const CYR=/[А-Яа-яЁё]/;
(async()=>{
  const prisma=new PrismaClient(); const fph=rnd(),mph=rnd(),dph=rnd(),aph=rnd();
  await prisma.user.create({data:{phone:aph,fullName:'Admin NW',role:'ADMIN',adminRole:'SUPER_ADMIN',passwordHash:await bcrypt.hash(PW,4)}});
  await call('/auth/farmer/register',{phone:fph,password:PW,fullName:'Fermer NW',farmName:'Agro NW',region:'Samarqand',district:'Siyob',address:'Dehqon 5'});
  await call('/auth/market/register',{phone:mph,password:PW,fullName:'Market NW',companyName:'Mkt NW',region:'Toshkent shahri',district:'Chilonzor',address:'Bunyodkor 12'});
  await call('/auth/driver/register',{phone:dph,password:PW,fullName:'Haydovchi NW',vehicleType:'Isuzu',plateNumber:'01A'+(100+Date.now()%800)+'NW',capacityKg:30000,region:'Samarqand'});
  const tokens={}; for(const [k,p] of [['FARMER',fph],['MARKET',mph],['DRIVER',dph],['ADMIN',aph]]) tokens[k]=(await call('/auth/login',{phone:p,password:PW})).body.accessToken;
  const apiNews=async(role)=>(await call('/news?limit=50',null,tokens[role]||null,'GET')).body;
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8');
  const open=async(vw,vh,theme,phone,lang,pre)=>{const ctx=await b.newContext({locale:'uz-UZ',viewport:{width:vw,height:vh},serviceWorkers:'block',hasTouch:vw<1000,isMobile:vw<700});
    await ctx.route('https://agrargo-backend.onrender.com/**',async r=>{const q=r.request();const resp=await fetch(q.url().replace('https://agrargo-backend.onrender.com','http://localhost:3000'),{method:q.method(),headers:q.headers(),body:q.postDataBuffer()||undefined});r.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:Buffer.from(await resp.arrayBuffer())});});
    const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.on('dialog',d=>d.accept()); pg.ctx=ctx; pg.news=[];
    pg.on('response',async r=>{ if(/\/news(\?|$)/.test(r.url())&&r.request().method()==='GET'){ try{pg.news.push({auth:!!r.request().headers()['authorization'],text:await r.text()});}catch(e){} } });
    await pg.addInitScript(([t,l])=>{window.tailwind=window.tailwind||{}; try{localStorage.setItem('agrargo_theme',t); if(l) localStorage.setItem('agrargo_lang',l);}catch(e){} const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return String(k).startsWith('agrargo_tour_v1_')?'1':o.call(this,k);};},[theme||'light',lang||null]);
    await pg.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await pg.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    if(pre) await pre(pg);
    await pg.goto('http://localhost:8080/index.html'); await pg.waitForTimeout(3300);
    if(phone){ await pg.evaluate(()=>{}); await pg.click('#auth-nav-btn'); await pg.fill('#login-phone',phone.slice(4)); await pg.fill('#login-password',PW); await pg.click('#login-form .auth-submit'); await pg.waitForTimeout(2000); }
    return pg;};
  const lum=c=>{const n=c.match(/[\d.]+/g).map(Number).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*n[0]+.7152*n[1]+.0722*n[2];};
  const contrast=async(pg,sel,label,theme)=>{
    const bad=await pg.evaluate(([sel,theme])=>{
      const parse=c=>{const m=c.match(/rgba?\(([^)]+)\)/); if(!m) return null; const p=m[1].split(',').map(Number); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};};
      const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
      const page=theme==='light'?{r:245,g:240,b:235}:{r:2,g:6,b:23};
      const bgOf=el=>{let n=el; const st=[]; while(n&&n.nodeType===1){const c=parse(getComputedStyle(n).backgroundColor); if(c&&c.a>0){st.push(c); if(c.a>=.98)break;} n=n.parentElement;} let base=page; for(let i=st.length-1;i>=0;i--){const c=st[i]; base={r:c.r*c.a+base.r*(1-c.a),g:c.g*c.a+base.g*(1-c.a),b:c.b*c.a+base.b*(1-c.a)};} return base;};
      const out=[]; document.querySelectorAll(sel+' *').forEach(el=>{ const own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1); if(!own) return; if(el.closest('.nw-lock-bg')) return; let g=el,grad=false; while(g&&g.id!==sel.slice(1)){ if(getComputedStyle(g).backgroundImage.includes('gradient')&&g.classList.contains('nw-login')){grad=true;break;} g=g.parentElement;} const cs=getComputedStyle(el); if(cs.display==='none'||cs.visibility==='hidden') return; const r=el.getBoundingClientRect(); if(!r.width||!r.height) return; const fg=parse(cs.color); if(!fg) return;
        // yumshoq gradient fonli bloklar (.nw-ai): fon sifatida eng qorong'i/yorug' to'xtash rangini hisobga olamiz
        let bg=bgOf(el); const ai=el.closest('.nw-ai'); if(ai&&!ai.classList.contains('locked')){ bg= theme==='light'?{r:230,g:240,b:238}:{r:20,g:50,b:55}; }
        const L1=lum(fg),L2=lum(bg); const ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05); if(ratio<3.2&&!grad) out.push(el.tagName+'.'+String(el.className).slice(0,26)+' "'+el.textContent.trim().slice(0,18)+'" '+ratio.toFixed(2)); });
      return out.slice(0,8);},[sel,theme]);
    ok(bad.length===0,`${label}: contrast OK ${JSON.stringify(bad)}`); };
  const inter=await apiNews(null);
  ok(inter.items.length>=5,'API: '+inter.items.length+' seeded news (3 languages, 4 categories)');

  for(const theme of ['light','dark']) for(const [vw,vh] of [[375,812],[768,1024],[1280,900]]){
    const L=`[${vw} ${theme} guest]`; const pg=await open(vw,vh,theme);
    await pg.evaluate(()=>document.getElementById('news').scrollIntoView()); await pg.waitForTimeout(900);
    const g=await pg.evaluate(()=>({cards:document.querySelectorAll('#news-grid .nw-card').length,ai:document.querySelectorAll('#news-grid .nw-card .nw-ai, #news-grid .nw-card .nw-ai-t').length,more:document.querySelectorAll('#news-grid .nw-card .nw-more').length,chips:document.querySelectorAll('#news-filters .nw-chip').length,filtersShown:getComputedStyle(document.getElementById('news-filters')).display!=='none',sw:document.documentElement.scrollWidth<=innerWidth+1,cols:getComputedStyle(document.getElementById('news-grid')).gridTemplateColumns.split(' ').length}));
    ok(g.cards===3&&g.more===3&&g.ai===0,L+` only the TOP-3 compact news cards (${g.cards}), each with "Batafsil" and NO inline AI block`);
    ok(g.cols===(vw>=768?3:1),L+` ${vw>=768?'3 cards in one row':'3 cards stacked in 1 column'} (${g.cols} column(s))`);
    ok(g.chips===0&&!g.filtersShown,L+' no category filters on the main page (they live in the full news section)');
    const cmp=await pg.evaluate(()=>{const cs=[...document.querySelectorAll('#news-grid .nw-card')]; const t=cs.map(c=>getComputedStyle(c.querySelector('.nw-title'))), m=cs.map(c=>getComputedStyle(c.querySelector('.nw-sum'))); const hs=cs.map(c=>Math.round(c.getBoundingClientRect().height)); return {tc:t.map(x=>x.webkitLineClamp),sc:m.map(x=>x.webkitLineClamp),hs:Math.max.apply(null,hs)-Math.min.apply(null,hs),max:Math.max.apply(null,hs)};});
    ok(cmp.tc.join()==='2,2,2'&&cmp.sc.join()==='2,2,2',L+' title and description clamped to 2 lines');
    ok(cmp.hs<=1&&cmp.max<=(vw<700?270:250),L+` all cards have the same compact height (${cmp.max}px, spread ${cmp.hs}px)`);
    // "Barcha yangiliklarni ko'rish ->" tugmasi: markazda, brend yashili
    const ab=await pg.evaluate(()=>{const b=document.getElementById('news-all'); const r=b.getBoundingClientRect(),g=document.getElementById('news-grid').getBoundingClientRect(); const cs=getComputedStyle(b); return {txt:b.textContent.trim(),bg:cs.backgroundColor,col:cs.color,fw:cs.fontWeight,cx:(r.left+r.right)/2,gx:(g.left+g.right)/2,below:r.top>=g.bottom-1,h:r.height,fits:r.left>=0&&r.right<=innerWidth};});
    ok(/Barcha yangiliklarni ko'rish/.test(ab.txt)&&ab.bg==='rgb(22, 221, 17)'&&ab.col==='rgb(10, 15, 13)'&&+ab.fw>=800,L+` "Barcha yangiliklarni ko'rish ->" button: #16DD11 with near-black bold text (${ab.bg})`);
    ok(Math.abs(ab.cx-ab.gx)<=3&&ab.below&&ab.fits&&ab.h>=44,L+' the button sits centered below the 3 cards and fits the screen');
    // mehmon "Batafsil" yoki "Barcha yangiliklar" bossa — Kirish/Ro'yxatdan o'tish oynasi + xabar
    const gate=async(sel,what)=>{ await pg.evaluate(()=>{closeWhModal(); if(typeof closeAuthModal==='function') closeAuthModal();}); await pg.waitForTimeout(250); await pg.click(sel); await pg.waitForTimeout(600);
      const r=await pg.evaluate(()=>({auth:document.getElementById('auth-modal').classList.contains('open'),wh:document.getElementById('wh-modal').classList.contains('open'),msg:(document.querySelector('#auth-modal [role=alert]:not(.hidden)')||document.querySelector('#auth-alert')||{}).textContent||'',dash:document.getElementById('dashboard-view').classList.contains('open')}));
      ok(r.auth&&!r.wh&&!r.dash&&/To'liq yangiliklar va AI tahlillarni ko'rish uchun tizimga kiring yoki ro'yxatdan o'ting/.test(r.msg.trim()),L+` guest: ${what} opens the login / register window with the explanation`); };
    await gate('#news-all','"Barcha yangiliklarni ko\'rish"'); await gate('#news-grid .nw-more >> nth=0','"Batafsil"');
    await pg.evaluate(()=>closeAuthModal&&closeAuthModal());
    ok(g.sw,L+' no horizontal scroll');
    const resp=pg.news.find(x=>!x.auth); ok(resp&&!/aiInsight|ai_insight|aiSource/.test(resp.text),L+' network response for a guest contains NO ai_insight fields');
    ok(!(await pg.evaluate(()=>/Fermer uchun|Haydovchi uchun|Market uchun/.test(document.getElementById('news').innerText))),L+' no role-specific AI text in the DOM');
    const geo=await pg.evaluate(()=>{const cs=[...document.querySelectorAll('#news-grid .nw-card')].map(c=>c.getBoundingClientRect()); let ov=0; for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){const a=cs[i],c=cs[j]; if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>1&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>1) ov++;} return {ov,inside:cs.every(r=>r.left>=0&&r.right<=innerWidth+1)};});
    ok(geo.ov===0&&geo.inside,L+' cards do not overlap and stay in the viewport');
    await contrast(pg,'#news',L+' news section',theme);
    await pg.screenshot({path:`nw-${vw}-${theme}-guest.png`});
    if(vw===1280&&theme==='light'){
      await pg.evaluate(()=>{closeWhModal(); closeAuthModal&&closeAuthModal();}); await pg.waitForTimeout(300);
      await pg.evaluate(()=>I18N.setLang('ru')); await pg.waitForTimeout(500);
      let t=await pg.evaluate(()=>({h:document.getElementById('news-title').textContent,more:document.querySelector('#news-grid .nw-more').textContent,all:document.getElementById('news-all').textContent.trim(),title:document.querySelector('#news-grid .nw-title').textContent}));
      ok(/Агро-логистические/i.test(t.h)&&/Подробнее/.test(t.more)&&/Смотреть все новости/.test(t.all)&&CYR.test(t.title),L+' RU: heading, button, "Batafsil" and news titles translated');
      await pg.click('#news-all'); await pg.waitForTimeout(500); ok(/Войдите или зарегистрируйтесь, чтобы видеть все новости и AI-аналитику/.test(await pg.evaluate(()=>document.getElementById('auth-modal').innerText)),L+' RU: login-gate message translated'); await pg.evaluate(()=>closeAuthModal&&closeAuthModal());
      await pg.evaluate(()=>I18N.setLang('en')); await pg.waitForTimeout(500);
      t=await pg.evaluate(()=>({h:document.getElementById('news-title').textContent,more:document.querySelector('#news-grid .nw-more').textContent,all:document.getElementById('news-all').textContent.trim(),title:document.querySelector('#news-grid .nw-title').textContent}));
      ok(/Agro-Logistics News/i.test(t.h)&&/Details/.test(t.more)&&/View all news/.test(t.all)&&!CYR.test(t.title),L+' EN: everything translated');
      await pg.click('#news-all'); await pg.waitForTimeout(500); ok(/Log in or sign up to see all news and AI analysis/.test(await pg.evaluate(()=>document.getElementById('auth-modal').innerText)),L+' EN: login-gate message translated'); await pg.evaluate(()=>closeAuthModal&&closeAuthModal());
    }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== Kirgan foydalanuvchi: roliga mos AI blok =====
  for(const [role,ph,ru,noun,hdr] of [['FARMER',fph,'farmer','Fermer','Fermer uchun'],['DRIVER',dph,'driver','Haydovchi','Haydovchi uchun'],['MARKET',mph,'market','Market','Market uchun']]) for(const [vw,vh,theme] of [[375,812,'light'],[1280,900,'dark']]){
    const L=`[${vw} ${theme} ${role}]`; const pg=await open(vw,vh,theme,ph);
    await pg.evaluate(()=>document.getElementById('news').scrollIntoView()); await pg.waitForTimeout(1200);
    const api=await apiNews(role); const first=api.items[0];
    await pg.click('#news-grid .nw-more >> nth=0'); await pg.waitForTimeout(700);
    const d=await pg.evaluate(()=>({cards:document.querySelectorAll('#news-grid .nw-card').length,inline:document.querySelectorAll('#news-grid .nw-card .nw-ai').length,open:[...document.querySelectorAll('#wh-body .nw-ai.open')].map(x=>({role:x.dataset.role,h:x.querySelector('.nw-ai-h').textContent.trim(),t:x.querySelector('.nw-ai-t').textContent.trim()})),locked:document.querySelectorAll('.nw-ai.locked').length,authReq:true}));
    ok(d.cards===3&&d.inline===0&&d.open.length===1&&d.locked===0,L+` cards stay compact (no inline AI); the "Batafsil" modal shows the open AI block (${d.open.length}), none locked`);
    ok(d.open.every(x=>x.role===role),L+' only the '+role+' insight is shown');
    ok(d.open[0].h==='✨ AI Maslahat ('+noun+' uchun)',L+' header: "'+d.open[0].h+'"');
    ok(d.open[0].t===first.aiInsight.uz,L+' text equals the server '+role+' insight (uz)');
    const others=['farmer','driver','market'].filter(r=>r!==ru); const all=await pg.evaluate(()=>document.body.innerText); const raw=(await call('/news?limit=50',null,tokens.ADMIN,'GET')).body.items.find(x=>x.id===first.id).aiInsights;
    ok(others.every(o=>!all.includes(raw[o].uz)),L+' other roles\' advice never reaches the page');
    ok(pg.news.some(x=>x.auth&&/aiInsight/.test(x.text)),L+' request carried the JWT and got the aiInsight');
    if(vw===375&&theme==='light'){ await pg.evaluate(()=>I18N.setLang('ru')); await pg.waitForTimeout(500); const t=await pg.evaluate(()=>[document.querySelector('#wh-body .nw-ai-h').textContent.trim(),document.querySelector('#wh-body .nw-ai-t').textContent.trim()]);
      ok(t[1]===first.aiInsight.ru&&/ИИ-совет/.test(t[0]),L+' RU: header + advice switch language ('+t[0]+')');
      await pg.evaluate(()=>I18N.setLang('en')); await pg.waitForTimeout(500); const e=await pg.evaluate(()=>[document.querySelector('#wh-body .nw-ai-h').textContent.trim(),document.querySelector('#wh-body .nw-ai-t').textContent.trim()]); ok(e[1]===first.aiInsight.en&&/AI Advice \(for /.test(e[0])&&!CYR.test(e[0]+e[1]),L+' EN: header + advice ('+e[0]+')');
      await pg.evaluate(()=>I18N.setLang('uz')); await pg.waitForTimeout(400); }
    await contrast(pg,'#wh-body',L+' news modal',theme);
    await pg.evaluate(()=>closeWhModal()); await contrast(pg,'#news',L+' news section',theme);
    ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),L+' no horizontal scroll');
    // ===== Kabinet bo'limi =====
    await pg.evaluate(()=>openDashboard('news')); await pg.waitForTimeout(1800);
    const tabs=await pg.evaluate(()=>[...document.querySelectorAll('.dash-tab')].map(x=>x.dataset.tab));
    ok(tabs.includes('news'),L+' cabinet menu has the "Yangiliklar va AI Tahlil" section');
    const cab=await pg.evaluate(()=>({title:document.querySelector('#dash-content h3').textContent,cards:document.querySelectorAll('#nw-cab-list .nw-card').length,open:document.querySelectorAll('#nw-cab-list .nw-ai.open').length,roles:[...new Set([...document.querySelectorAll('#nw-cab-list .nw-ai.open')].map(x=>x.dataset.role))],regions:[...document.querySelectorAll('#nw-cab-region option')].map(o=>o.value),chips:document.querySelectorAll('#nw-cab-chips .nw-chip').length}));
    ok(cab.title==='Yangiliklar va AI Tahlil'&&cab.cards>=4&&cab.open===cab.cards&&cab.roles.length===1&&cab.roles[0]===role,L+` cabinet: ${cab.cards} news with full ${role} AI summary`);
    ok(cab.regions.includes("Farg'ona")&&cab.regions.includes('Samarqand')&&cab.chips===5,L+' region select + category chips present');
    await pg.selectOption('#nw-cab-region',"Farg'ona"); await pg.waitForTimeout(900);
    const fr=await pg.evaluate(()=>[...document.querySelectorAll('#nw-cab-list .nw-card .nw-reg')].map(x=>x.textContent.trim())); ok(fr.length>=1&&fr.every(x=>x==="Farg'ona"),L+' region filter works ('+fr.length+' item)');
    await pg.click('#nw-cab-chips [data-cat="MARKET"]'); await pg.waitForTimeout(900); const e0=await pg.evaluate(()=>document.querySelectorAll('#nw-cab-list .nw-card').length+'|'+document.querySelectorAll('#nw-cab-list .nw-empty').length); ok(e0==='0|1','region + category combine (empty state)');
    await pg.selectOption('#nw-cab-region',''); await pg.waitForTimeout(900); const mk=await pg.evaluate(()=>[...document.querySelectorAll('#nw-cab-list .nw-card')].map(c=>c.dataset.cat)); ok(mk.length>=1&&mk.every(x=>x==='MARKET'),L+' category filter in the cabinet');
    await contrast(pg,'#dash-content',L+' cabinet news',theme);
    ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),L+' cabinet: no horizontal scroll');
    await pg.screenshot({path:`nw-${vw}-${theme}-${role}-cab.png`});
        if(vw===375){ await pg.evaluate(()=>{closeWhModal();}); await pg.waitForTimeout(300); await pg.click('#news-all'); await pg.waitForSelector('#nw-cab-list .nw-card',{timeout:10000}); await pg.waitForTimeout(500);
      const f=await pg.evaluate(()=>({dash:document.getElementById('dashboard-view').classList.contains('open'),cards:document.querySelectorAll('#nw-cab-list .nw-card').length,chips:[...document.querySelectorAll('#nw-cab-chips .nw-chip')].map(x=>x.textContent.trim()).join('|'),region:!!document.getElementById('nw-cab-region'),ai:document.querySelectorAll('#nw-cab-list .nw-ai.open').length}));
      ok(f.dash&&f.cards>=4&&f.chips==="Barchasi|Yo'llar|Qishloq xo'jaligi|Bozorlar|Yuk tashish"&&f.region&&f.ai>=1,L+` logged in: "Barcha yangiliklarni ko'rish" opens the full news section (${f.cards} news, category filters, region filter, role-based AI)`); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== Admin: yaratish (AI xulosa avtomatik), yashirish, o'chirish =====
  { const L='[admin]'; const pg=await open(1280,900,'light',aph); await pg.evaluate(()=>openDashboard('news')); await pg.waitForTimeout(1800);
    ok(await pg.locator('#nw-form').count()===1,L+' add-news form is available');
    const title='Samarqandda yuk mashinalari uchun yangi tunnel yo\'li ochildi '+Date.now();
    await pg.fill('#nw-f-title',title); await pg.fill('#nw-f-sum',"Yangi yo'l yuk mashinalarining yetkazib berish vaqtini qisqartirishi kutilmoqda, tirbandlik kamayadi."); await pg.selectOption('#nw-f-cat','LOGISTICS'); await pg.selectOption('#nw-f-reg','Samarqand');
    await pg.click('#nw-f-save'); await pg.waitForTimeout(2500);
    ok(/AI xulosalar avtomatik/.test(await pg.locator('#nw-f-msg').innerText()),L+' created: AI summaries generated automatically');
    const card=pg.locator('#nw-cab-list .nw-card',{hasText:title}); ok(await card.count()===1&&await card.locator('.nw-ai.open').count()===3,L+' new card shows all 3 role insights');
    const row=await prisma.agroNews.findFirst({where:{titleUz:title}}); ok(!!row&&row.aiInsightFarmerEn.length>40&&row.aiInsightDriverRu.length>40&&row.aiInsightMarketUz.length>40,L+' DB row has 9 insight texts');
    await card.locator('.nw-mini').first().click(); await pg.waitForTimeout(1500);
    ok((await prisma.agroNews.findFirst({where:{titleUz:title}})).isActive===false,L+' hide works'); ok((await apiNews(null)).items.every(x=>x.titleUz!==title),L+' hidden news disappears for guests');
    await pg.locator('#nw-cab-list .nw-card',{hasText:title}).locator('.nw-mini').nth(1).click(); await pg.waitForTimeout(1500);
    ok(!(await prisma.agroNews.findFirst({where:{titleUz:title}})),L+' delete works');
    await contrast(pg,'#dash-content',L+' admin news','light'); await pg.screenshot({path:'nw-admin.png'});
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== Manba nomi (RSS) =====
  { const L='[source]'; const row=await prisma.agroNews.create({data:{titleUz:"Daryo: Termiz yo'lida yuk mashinalari navbati",titleRu:'Daryo: очередь грузовиков на дороге в Термез',titleEn:'Daryo: truck queue on the Termez road',summaryUz:'Chegara yo\'lida yuk mashinalari navbati qisqardi.',summaryRu:'Очередь грузовиков сократилась.',summaryEn:'The truck queue has shortened.',category:'LOGISTICS',region:'Surxondaryo',sourceUrl:'https://daryo.uz/2026/11/15/nw-test-'+Date.now(),sourceName:'Daryo.uz',aiSource:'gemini',aiInsightFarmerUz:'farmer uz '.repeat(5),aiInsightFarmerRu:'farmer ru '.repeat(5),aiInsightFarmerEn:'farmer en '.repeat(5),aiInsightDriverUz:'driver uz '.repeat(5),aiInsightDriverRu:'driver ru '.repeat(5),aiInsightDriverEn:'driver en '.repeat(5),aiInsightMarketUz:'market uz '.repeat(5),aiInsightMarketRu:'market ru '.repeat(5),aiInsightMarketEn:'market en '.repeat(5)}});
    const pg=await open(1280,900,'light',fph); await pg.evaluate(()=>document.getElementById('news').scrollIntoView()); await pg.waitForTimeout(800);
    const c=pg.locator('#news-grid .nw-card[data-id="'+row.id+'"]'); ok(await c.count()===1,L+' RSS news card is listed');
    await c.locator('.nw-more').click(); await pg.waitForTimeout(600); const a=pg.locator('#wh-body .nw-src a'); ok((await a.innerText()).trim()==='Manba: Daryo.uz'&&(await a.getAttribute('href'))===row.sourceUrl&&(await a.getAttribute('target'))==='_blank'&&/noopener/.test(await a.getAttribute('rel')),L+' card shows "Manba: Daryo.uz" linking to the original article');
    await pg.evaluate(()=>I18N.setLang('ru')); await pg.waitForTimeout(500); ok(/Источник: Daryo\.uz/.test(await pg.locator('#wh-body .nw-src').innerText()),L+' RU: "Источник: Daryo.uz"');
    await pg.evaluate(()=>I18N.setLang('en')); await pg.waitForTimeout(500); ok(/Source: Daryo\.uz/.test(await pg.locator('#wh-body .nw-src').innerText()),L+' EN: "Source: Daryo.uz"');
    ok((await pg.locator('#wh-body .nw-ai.locked').count())===0,L+' logged-in user: the RSS news detail is not locked'); await pg.evaluate(()=>closeWhModal()); await contrast(pg,'#news',L+' source line','light'); await pg.ctx.close();
    await prisma.agroNews.delete({where:{id:row.id}}); }

  // ===== Cold start: 2 marta qayta urinish + zaxira yangiliklar =====
  for(const mode of ['down','recovers']) { const L='[cold start '+mode+']'; let n=0;
    const pg=await open(375,812,'light',null,null,async p=>{ await p.route(/\/news(\?|$)/,async r=>{ n++; if(mode==='down'||n<=2) return r.fulfill({status:503,contentType:'text/plain',body:'Service Unavailable'}); return r.fallback(); }); });
    await pg.evaluate(()=>document.getElementById('news').scrollIntoView()); await pg.waitForTimeout(1200);
    let s=await pg.evaluate(()=>({cards:document.querySelectorAll('#news-grid .nw-card').length,fb:document.querySelectorAll('#news-grid .nw-card[data-id^="fb-"]').length,note:(document.getElementById('news-note')||{}).textContent,err:/yuklab bo'lmadi/.test(document.getElementById('news-grid').innerText),open:document.querySelectorAll('#news-grid .nw-ai.open').length,locked:document.querySelectorAll('#news-grid .nw-ai.locked').length}));
    ok(s.cards>=4&&s.fb===s.cards&&!s.err,L+' after the first failure the section is NOT empty: '+s.cards+' fallback news, no error text');
    ok(/qayta yuklanmoqda/.test(s.note||''),L+' note: "'+(s.note||'').trim()+'"'); ok(s.open===0,L+' fallback cards carry no AI text');
    await pg.waitForTimeout(10500);
    s=await pg.evaluate(()=>({fb:document.querySelectorAll('#news-grid .nw-card[data-id^="fb-"]').length,real:document.querySelectorAll('#news-grid .nw-card:not([data-id^="fb-"])').length,note:(document.getElementById('news-note')||{}).textContent||''}));
    if(mode==='down'){ ok(n===3&&s.fb>=4&&s.real===0,L+' exactly 1 request + 2 retries ('+n+' requests), fallback stays visible'); ok(/vaqtincha javob bermayapti/.test(s.note),L+' note switches to "temporarily unavailable"'); }
    else { ok(n===3&&s.real>=4&&s.fb===0&&s.note==='',L+' third attempt succeeds ('+n+' requests): real news replace the fallback and the note disappears'); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  { const L='[cold start / cabinet]'; const pg=await open(1280,900,'light',fph,null,async p=>{ await p.route(/\/news(\?|$)/,r=>r.request().headers()['authorization']&&r.request().url().includes('limit=50')?r.fulfill({status:502,body:'Bad gateway'}):r.fallback()); });
    await pg.evaluate(()=>openDashboard('news')); await pg.waitForTimeout(1500);
    let c=await pg.evaluate(()=>({n:document.querySelectorAll('#nw-cab-list .nw-card').length,note:!!document.querySelector('#nw-cab-list .nw-note')})); ok(c.n===0,L+' (loading state while retrying)'); await pg.waitForTimeout(10500);
    c=await pg.evaluate(()=>({n:document.querySelectorAll('#nw-cab-list .nw-card').length,note:!!document.querySelector('#nw-cab-list .nw-note'),err:/yuklab bo'lmadi/.test(document.getElementById('nw-cab-list').innerText)})); ok(c.n>=4&&c.note&&!c.err,L+' cabinet shows '+c.n+' fallback news with a note instead of an error'); await pg.ctx.close(); }

  // ===== Admin: «Yangiliklarni hozir yangilash» =====
  { const L='[admin refresh]'; const pg=await open(1280,900,'light',aph); await pg.evaluate(()=>openDashboard('news')); await pg.waitForTimeout(1800);
    ok(await pg.locator('#nw-refresh').count()===1,L+' button "Yangiliklarni hozir yangilash" exists');
    const reqs=[]; pg.on('request',q=>{ if(q.url().includes('/news/refresh')) reqs.push(q.method()); });
    await pg.click('#nw-refresh'); await pg.waitForFunction(()=>/qo'shildi|davom|Xatolik|[Xx]ato/.test(document.getElementById('nw-refresh-msg').textContent),null,{timeout:60000}); const m=await pg.locator('#nw-refresh-msg').innerText();
    ok(reqs[0]==='POST'&&/^0 ta yangi yangilik qo'shildi/.test(m),L+' POST /news/refresh -> "'+m+'"'); ok(await pg.locator('#nw-refresh').isEnabled(),L+' button re-enabled');
    await pg.evaluate(()=>I18N.setLang('en')); await pg.waitForTimeout(400); ok(/Refresh news now/.test(await pg.locator('#nw-refresh').innerText()),L+' EN label'); await contrast(pg,'#dash-content',L+' admin','light');
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  await prisma.$disconnect(); await b.close();
})();
