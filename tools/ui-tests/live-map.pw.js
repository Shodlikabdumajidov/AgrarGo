const BE='/home/user/AgrarGo/backend/node_modules/'; const { PrismaClient } = require(BE+'@prisma/client');
const { chromium } = require('playwright-core'); const fs=require('fs'); const crypto=require('crypto');
const API='http://localhost:3000'; const PW='parol1234'; const BOT='1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const rnd=()=>'+99890'+String(Math.floor(1000000+Math.random()*8999999));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
const call=async(path,body,tok,method='POST')=>{const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json();}catch(e){}return {status:r.status,body:j};};
const PNG=Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5f645400000000049454e44ae426082','hex');
const signInit=(user)=>{const f={auth_date:String(Math.floor(Date.now()/1000)),query_id:'AAH1',user:JSON.stringify(user)}; const pairs=Object.entries(f).map(([k,v])=>`${k}=${v}`).sort(); const secret=crypto.createHmac('sha256','WebAppData').update(BOT).digest(); const hash=crypto.createHmac('sha256',secret).update(pairs.join('\n')).digest('hex'); const p=new URLSearchParams(f); p.set('hash',hash); return p.toString();};
(async()=>{
  const prisma=new PrismaClient();
  const reg=async(kind,body)=>{ const r=await call('/auth/'+kind+'/register',body); if(!r.body.accessToken) throw new Error(JSON.stringify(r.body)); return {token:r.body.accessToken,user:r.body.user,phone:body.phone}; };
  const farmer=await reg('farmer',{phone:rnd(),password:PW,fullName:'Fermer LM',farmName:'Agro LM',region:'Samarqand',district:'Siyob',address:'Dehqon 5'});
  const market=await reg('market',{phone:rnd(),password:PW,fullName:'Market LM',companyName:'Mkt LM',region:'Toshkent shahri',district:'Chilonzor',address:'Bunyodkor 12'});
  const driver=await reg('driver',{phone:rnd(),password:PW,fullName:'Haydovchi LM',vehicleType:'Isuzu',plateNumber:'01A'+(100+Date.now()%800)+'LM',capacityKg:30000,region:'Samarqand'});
  const tgId=770000+Date.now()%100000; await prisma.user.update({where:{id:market.user.id},data:{telegramChatId:String(tgId),telegramLinkedAt:new Date()}});
  const prod=(await call('/products',{name:'Sabzi LM',category:'Sabzavot',quantityKg:20000,pricePerKg:3000},farmer.token)).body;
  const bk=(await call('/bookings',{productId:prod.id,quantityKg:600},market.token)).body; await call(`/bookings/${bk.id}/approve`,null,farmer.token,'PATCH'); await call('/payments/init',{bookingId:bk.id},market.token);
  const sid=(await call('/shipments/available',null,driver.token,'GET')).body.find(s=>s.bookingId===bk.id).id; await call(`/shipments/${sid}/accept`,{},driver.token);
  const pin=(await call('/shipments/mine',null,driver.token,'GET')).body.find(s=>s.id===sid).pin.pickup; await call(`/shipments/${sid}/confirm-pickup`,{pin},farmer.token);
  const send=async(lat,lng,speed,ago=0)=>call(`/shipments/${sid}/location`,{lat,lng,speedKmh:speed,timestamp:new Date(Date.now()-ago).toISOString()},driver.token);
  ok((await send(39.700,66.98,50,9*60000)).status===200,'setup: first GPS point posted');

  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8'); const LEAF='/tmp/claude-0/pw/node_modules/leaflet/dist/';
  const open_=async(vw,vh,{tg=false,theme='light',url,abortStream=false}={})=>{
    const ctx=await b.newContext({locale:'uz-UZ',viewport:{width:vw,height:vh},serviceWorkers:'block',hasTouch:vw<700,isMobile:vw<700});
    if(abortStream) await ctx.route('**/tracking/*/stream',r=>r.abort());
    await ctx.route('https://telegram.org/**',r=>r.fulfill({contentType:'application/javascript',body:''}));
    await ctx.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await ctx.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    await ctx.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(LEAF+'leaflet.js')}));
    await ctx.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',r=>r.fulfill({contentType:'text/css',body:fs.readFileSync(LEAF+'leaflet.css')}));
    await ctx.route(/tile\.openstreetmap\.org/,r=>r.fulfill({contentType:'image/png',body:PNG}));
    const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.ctx=ctx; pg.streams=[]; pg.on('request',q=>{ if(q.url().includes('/stream')) pg.streams.push(q.url()); });
    await pg.addInitScript(([theme,init,tg])=>{ window.tailwind=window.tailwind||{}; window.AGRARGO_API='http://localhost:3000'; try{localStorage.setItem('agrargo_theme',theme);}catch(e){} const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return String(k).startsWith('agrargo_tour_v1_')?'1':o.call(this,k);};
      if(tg){ window.Telegram={WebApp:{initData:init,colorScheme:theme,ready(){},expand(){},MainButton:{setParams(){},onClick(){},offClick(){},hide(){},show(){},isVisible:false},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{notificationOccurred(){}}}}; } },[theme,tg?signInit({id:tgId,first_name:'M'}):'',tg]);
    await pg.goto('http://localhost:8080/'+url); await pg.waitForTimeout(2000); return pg; };
  const stat=(pg,k)=>pg.evaluate(k=>document.querySelector(`.ltm-stat[data-k=${k}] .ltm-stat-v`).textContent,k);
  const truckPos=pg=>pg.evaluate(()=>{const e=document.querySelector('.ltm-truck'); const m=e&&e.closest('.leaflet-marker-icon'); return m?m.style.transform:null;});

  // ===== Mini App ichida: SSE orqali real vaqt =====
  { const pg=await open_(390,844,{tg:true,url:'tg-app.html'}); await pg.click('#tab-deals'); await pg.waitForSelector('.ltm .ltm-map-ready',{timeout:10000}); await pg.waitForTimeout(800);
    ok(await pg.evaluate(()=>document.querySelector('.ltm').dataset.status)==='LIVE','LiveTrackingMap starts LIVE from the snapshot');
    ok(await pg.evaluate(()=>!!document.querySelector('.ltm-pin-green')&&!!document.querySelector('.ltm-pin-gold')&&!!document.querySelector('.ltm-truck')),'A (green) and B (gold) markers + truck icon');
    ok(pg.streams.length>=1,'subscribed to the SSE stream (/tracking/:id/stream)');
    const km0=await stat(pg,'km'), p0=await truckPos(pg), sp0=await stat(pg,'speed'); ok(/50/.test(sp0),'speed shown: '+sp0);
    const t0=Date.now(); await send(39.736,66.98,72,6*60000); // ~4 km shimolga (72 km/soat — ishonarli tezlik)
    await pg.waitForFunction(()=>/72/.test(document.querySelector('.ltm-stat[data-k=speed] .ltm-stat-v').textContent),null,{timeout:6000}); const dt=Date.now()-t0;
    ok(dt<4000,'a new GPS point reaches the map in real time via SSE ('+dt+' ms, no page reload / polling)');
    await pg.waitForTimeout(1800); const km1=await stat(pg,'km'), p1=await truckPos(pg), eta1=await stat(pg,'eta');
    ok(km1!==km0&&/km/.test(km1),'remaining distance updates ('+km0+' -> '+km1+')'); ok(/·\s*\d\d:\d\d/.test(eta1),'ETA with arrival time: '+eta1); ok(p0&&p1&&p0!==p1,'truck marker moved on the map (animated)');
    const rot=await pg.evaluate(()=>document.querySelector('.ltm-truck-body').style.transform); ok(/rotate\(/.test(rot)&&await pg.evaluate(()=>document.querySelector('.ltm').dataset.heading!==undefined),'truck rotates to its direction of travel ('+rot+')');
    ok(await pg.evaluate(()=>/oldin/.test(document.querySelector('.ltm-last').textContent)),'"last signal" counter ticks: '+(await pg.locator('.ltm-last').innerText()));
    // Signal yo'qolishi (15 daqiqa): snapshot SIGNAL_LOST ko'rsatadi, oxirgi nuqta saqlanadi
    await prisma.shipmentTracking.update({where:{shipmentId:sid},data:{updatedAt:new Date(Date.now()-20*60000)}});
    await pg.evaluate(()=>TgApp.state.maps[0].refresh()); await pg.waitForTimeout(900);
    const lost=await pg.evaluate(()=>({st:document.querySelector('.ltm').dataset.status,banner:document.querySelector('.ltm-banner').textContent,hidden:document.querySelector('.ltm-banner').hidden,badge:document.querySelector('.ltm-badge').textContent,eta:document.querySelector('.ltm-stat[data-k=eta] .ltm-stat-v').textContent,truck:!!document.querySelector('.ltm-truck')}));
    ok(lost.st==='SIGNAL_LOST'&&!lost.hidden&&/Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi/.test(lost.banner),'signal lost: banner "'+lost.banner+'"'); ok(lost.truck&&lost.eta==='—','last point stays on the map, ETA cleared');
    await send(39.772,66.98,60,2*60000); await pg.waitForFunction(()=>document.querySelector('.ltm').dataset.status==='LIVE',null,{timeout:6000}); ok(await pg.evaluate(()=>document.querySelector('.ltm-banner').hidden),'a new point restores LIVE and hides the banner');
    // til
    await pg.click('#tab-me'); await pg.waitForTimeout(800); await pg.click('.tg-seg[data-lang="ru"]'); await pg.waitForTimeout(600); await pg.click('#tab-deals'); await pg.waitForSelector('.ltm .ltm-map-ready',{timeout:8000}); await pg.waitForTimeout(600);
    ok(/Скорость/i.test(await pg.locator('.ltm-stat[data-k=speed]').innerText())&&/Прибытие/i.test(await pg.locator('.ltm-stat[data-k=eta]').innerText()),'map labels translate (RU)');
    ok(pg.errs.length===0,'no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== SSE bo'lmasa — polling zaxirasi =====
  { const pg=await open_(390,844,{tg:true,url:'tg-app.html',abortStream:true}); await pg.click('#tab-deals'); await pg.waitForSelector('.ltm .ltm-map-ready',{timeout:10000});
    await send(39.790,66.98,66,60000); await pg.waitForFunction(()=>/66/.test(document.querySelector('.ltm-stat[data-k=speed] .ltm-stat-v').textContent),null,{timeout:16000});
    ok(true,'SSE blocked: the map still updates by polling (fallback)'); await pg.ctx.close(); }

  // ===== Asosiy saytda: faol buyurtma kartochkasida bir xil komponent =====
  for(const theme of ['light','dark']){
    const pg=await open_(390,844,{url:'index.html',theme}); await pg.click('#auth-nav-btn'); await pg.fill('#login-phone',market.phone.slice(4)); await pg.fill('#login-password',PW); await pg.click('#login-form .auth-submit'); await pg.waitForTimeout(1800);
    await pg.evaluate(()=>openDashboard('shipments')); await pg.waitForSelector('.ltm .ltm-map-ready',{timeout:12000}); await pg.waitForTimeout(800);
    const d=await pg.evaluate(()=>({n:document.querySelectorAll('.ltm').length,st:document.querySelector('.ltm').dataset.status,pins:document.querySelectorAll('.ltm-pin').length,truck:!!document.querySelector('.ltm-truck'),speed:document.querySelector('.ltm-stat[data-k=speed] .ltm-stat-v').textContent,bg:getComputedStyle(document.querySelector('.ltm')).backgroundColor,sw:document.documentElement.scrollWidth<=innerWidth+1,w:document.querySelector('.ltm').getBoundingClientRect().width,vw:innerWidth}));
    ok(d.n===1&&d.st==='LIVE'&&d.pins===2&&d.truck,`[site ${theme}] active order card shows the same LiveTrackingMap (LIVE, A+B+truck)`);
    ok(theme==='light'?d.bg==='rgb(251, 249, 246)':d.bg==='rgb(27, 36, 51)',`[site ${theme}] clay card colours adapt to the theme (${d.bg})`); ok(d.sw&&d.w<=d.vw,`[site ${theme}] fits the phone screen without horizontal scroll`);
    const spd=theme==='dark'?83:81; await send(theme==='dark'?39.798:39.794,66.98,spd,theme==='dark'?10000:40000); await pg.waitForFunction(s=>new RegExp(String(s)).test(document.querySelector('.ltm-stat[data-k=speed] .ltm-stat-v').textContent),spd,{timeout:6000}); ok(true,`[site ${theme}] real-time update arrives on the website too`);
    const low=await pg.evaluate(()=>{ const t=document.querySelector('.ltm-stat-v'); const c=getComputedStyle(t).color, bg=getComputedStyle(t.parentElement).backgroundColor; const p=s=>s.match(/[\d.]+/g).slice(0,3).map(Number); const L=a=>{a=a.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}; const x=L(p(c)),y=L(p(bg)); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); });
    ok(low>=4.5,`[site ${theme}] stat text contrast ${low.toFixed(1)}:1`);
    ok(pg.errs.length===0,`[site ${theme}] no page errors `+pg.errs.join('|')); await pg.ctx.close(); }
  await prisma.$disconnect(); await b.close();
})();
