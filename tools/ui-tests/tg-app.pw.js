const BE='/home/user/AgrarGo/backend/node_modules/'; const { PrismaClient } = require(BE+'@prisma/client'); const bcrypt = require(BE+'bcrypt');
const { chromium } = require('playwright-core'); const fs=require('fs'); const crypto=require('crypto');
const API='http://localhost:3000'; const PW='parol1234'; const BOT='1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const rnd=()=>'+99890'+String(Math.floor(1000000+Math.random()*8999999));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
const call=async(path,body,tok,method='POST')=>{const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json();}catch(e){}return {status:r.status,body:j};};
const PNG=Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5f645400000000049454e44ae426082','hex');
const signInit=(user,over={},token=BOT)=>{const f={auth_date:String(Math.floor(Date.now()/1000)),query_id:'AAH1',user:JSON.stringify(user),...over}; const pairs=Object.entries(f).map(([k,v])=>`${k}=${v}`).sort(); const secret=crypto.createHmac('sha256','WebAppData').update(token).digest(); const hash=crypto.createHmac('sha256',secret).update(pairs.join('\n')).digest('hex'); const p=new URLSearchParams(f); p.set('hash',hash); return p.toString();};
const VIEWPORTS=[[360,740],[390,844],[430,932]];
(async()=>{
  const prisma=new PrismaClient();
  const reg=async(kind,body)=>{ const r=await call('/auth/'+kind+'/register',body); if(!r.body.accessToken) throw new Error('register '+kind+' '+JSON.stringify(r.body)); return {token:r.body.accessToken,user:r.body.user,phone:body.phone}; };
  const farmer=await reg('farmer',{phone:rnd(),password:PW,fullName:'Fermer TG',farmName:'Agro TG',region:'Samarqand',district:'Siyob',address:'Dehqon 5'});
  const market=await reg('market',{phone:rnd(),password:PW,fullName:'Market TG',companyName:'Mkt TG',region:'Toshkent shahri',district:'Chilonzor',address:'Bunyodkor 12'});
  const driver=await reg('driver',{phone:rnd(),password:PW,fullName:'Haydovchi TG',vehicleType:'Isuzu',plateNumber:'01A'+(100+Date.now()%800)+'TG',capacityKg:30000,region:'Samarqand'});
  const TGID={farmer:880001,market:880002,driver:880003,stranger:880099}; const stamp=Date.now()%100000; for(const k of ['farmer','market','driver']) TGID[k]+=stamp*10;
  for(const [k,a] of [['farmer',farmer],['market',market],['driver',driver]]) await prisma.user.update({where:{id:a.user.id},data:{telegramChatId:String(TGID[k]),telegramLinkedAt:new Date()}});
  // --- Bitim: mahsulot, bron, tasdiq, escrow, haydovchi, yo'lda ---
  const prod=(await call('/products',{name:'Pomidor TG',category:'Sabzavot',quantityKg:20000,pricePerKg:3000},farmer.token)).body;
  const mkDeal=async(kgs)=>{ const bk=(await call('/bookings',{productId:prod.id,quantityKg:kgs},market.token)).body; await call(`/bookings/${bk.id}/approve`,null,farmer.token,'PATCH'); return bk; };
  const bk1=await mkDeal(700); await call('/payments/init',{bookingId:bk1.id},market.token);
  const open=(await call('/shipments/available',null,driver.token,'GET')).body; const sid=open.find(s=>s.bookingId===bk1.id).id;
  await call(`/shipments/${sid}/accept`,{},driver.token);
  const dmine=(await call('/shipments/mine',null,driver.token,'GET')).body.find(s=>s.id===sid);
  ok((await call(`/shipments/${sid}/confirm-pickup`,{pin:dmine.pin.pickup},farmer.token)).status===200,'setup: shipment is IN_TRANSIT (pickup PIN confirmed)');
  const delPin=(await call('/shipments/mine',null,market.token,'GET')).body.find(s=>s.id===sid).pin.delivery;
  const bk2=await mkDeal(300); // APPROVED, escrow to'lanmagan (market: to'lash kartochkasi)
  const bk3=await mkDeal(200); await call('/payments/init',{bookingId:bk3.id},market.token); // haydovchi uchun ochiq yuk (bidding)
  const bidShip=(await call('/shipments/available',null,driver.token,'GET')).body.find(s=>s.bookingId===bk3.id).id;
  await call('/market-prices',null,null,'GET');

  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8'); const LEAF='/tmp/claude-0/pw/node_modules/leaflet/dist/';
  const open_=async(vw,vh,{tgUser=null,badSig=false,theme,token=null,colorScheme='light',lang=null,url='tg-app.html',index=false}={})=>{
    const ctx=await b.newContext({locale:'uz-UZ',viewport:{width:vw,height:vh},serviceWorkers:'block',hasTouch:true,isMobile:vw<700,deviceScaleFactor:2});
    await ctx.route('https://agrargo-backend.onrender.com/**',async r=>{const q=r.request();const resp=await fetch(q.url().replace('https://agrargo-backend.onrender.com',API),{method:q.method(),headers:q.headers(),body:q.postDataBuffer()||undefined});r.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:Buffer.from(await resp.arrayBuffer())});});
    await ctx.route('https://telegram.org/**',r=>r.fulfill({contentType:'application/javascript',body:'/* SDK mock addInitScript orqali */'}));
    await ctx.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await ctx.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    await ctx.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(LEAF+'leaflet.js')}));
    await ctx.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',r=>r.fulfill({contentType:'text/css',body:fs.readFileSync(LEAF+'leaflet.css')}));
    await ctx.route(/tile\.openstreetmap\.org/,r=>r.fulfill({contentType:'image/png',body:PNG}));
    const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.ctx=ctx; pg.authCalls=[]; pg.on('request',q=>{ if(q.url().includes('/telegram/webapp/auth')) pg.authCalls.push(q.postData()); });
    const initData=tgUser?signInit(tgUser,{},badSig?'999:WRONG_TOKEN_WRONG_TOKEN_WRONG_TOKEN_1':BOT):'';
    await pg.addInitScript(([init,theme,tok,cs,lg,useTg])=>{
      window.tailwind=window.tailwind||{}; try{ if(theme) localStorage.setItem('agrargo_theme',theme); if(lg) localStorage.setItem('agrargo_lang',lg); if(tok) sessionStorage.setItem('tg_token',tok); }catch(e){}
      if(!useTg) return;
      const calls=[]; window.__tg={calls,main:{text:'',visible:false,active:true,h:[]},back:{visible:false,h:[]}};
      window.Telegram={WebApp:{initData:init,initDataUnsafe:{},colorScheme:cs,platform:'android',version:'8.0',
        ready(){calls.push('ready')},expand(){calls.push('expand')},setHeaderColor(c){calls.push('header:'+c)},setBackgroundColor(c){calls.push('bg:'+c)},disableVerticalSwipes(){},close(){calls.push('close')},
        requestContact(cb){calls.push('requestContact'); window.__contactCb=cb;},
        MainButton:{get isVisible(){return window.__tg.main.visible},setParams(p){const m=window.__tg.main; if(p.text!==undefined)m.text=p.text; if(p.is_visible!==undefined)m.visible=p.is_visible; if(p.is_active!==undefined)m.active=p.is_active;},onClick(fn){window.__tg.main.h.push(fn)},offClick(fn){const h=window.__tg.main.h;const i=h.indexOf(fn);if(i>=0)h.splice(i,1)},show(){window.__tg.main.visible=true},hide(){window.__tg.main.visible=false},showProgress(){calls.push('progress')},hideProgress(){}},
        BackButton:{get isVisible(){return window.__tg.back.visible},show(){window.__tg.back.visible=true},hide(){window.__tg.back.visible=false},onClick(fn){window.__tg.back.h.push(fn)}},
        HapticFeedback:{notificationOccurred(k){calls.push('haptic:'+k)}}}};
    },[initData,theme||null,token,colorScheme,lang,!!tgUser]);
    await pg.goto('http://localhost:8080/'+url); await pg.waitForTimeout(index?3300:1800); return pg; };
  const tgMain=pg=>pg.evaluate(()=>({text:window.__tg.main.text,visible:window.__tg.main.visible,active:window.__tg.main.active}));
  const fireMain=pg=>pg.evaluate(()=>{window.__tg.main.h.slice().forEach(f=>f());});
  const fireBack=pg=>pg.evaluate(()=>{window.__tg.back.h.slice().forEach(f=>f());});
  const tab=async(pg,t)=>{ await pg.click('#tab-'+t); await pg.waitForTimeout(1300); };
  /** Telefon ekranlari: gorizontal scroll yo'q, ustma-ust tushish yo'q (barcha bosiladigan elementlar o'z markazida topilishi va juftlari kesishmasligi), 44px */
  const layout=async(pg,L)=>{
    const r=await pg.evaluate(()=>{
      const vw=innerWidth, vh=innerHeight; const out={sw:document.documentElement.scrollWidth<=vw+1,small:[],occl:[],overlap:[]};
      const sheetOpen=!document.getElementById('tg-sheet').hidden; const scope=sheetOpen?document.getElementById('tg-sheet-card'):document;
      const els=[...scope.querySelectorAll('button,input:not([type=hidden]),select,textarea,a[href]')].filter(e=>{ if(e.closest('[hidden]')||e.hidden) return false; if(e.closest('.leaflet-control, .leaflet-container')) return false; const cs=getComputedStyle(e); if(cs.display==='none'||cs.visibility==='hidden') return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; });
      // Kontent maydoni: yuqorida yopishqoq sarlavha, pastda navigatsiya — ularning ostiga scroll bo'lgan elementlar chetlab o'tiladi
      const tabsEl=document.getElementById('tg-tabs'), topEl=document.getElementById('tg-top');
      const minTop=sheetOpen?0:topEl.getBoundingClientRect().bottom-1, maxBottom=sheetOpen||tabsEl.hidden?vh:tabsEl.getBoundingClientRect().top+1;
      const vis=els.filter(e=>{const r=e.getBoundingClientRect(); return r.top>=Math.max(minTop,0)&&r.bottom<=maxBottom&&r.right>0&&r.left<vw;});
      for(const e of vis){ const r=e.getBoundingClientRect(); if(r.height<43.5) out.small.push((e.id||e.className||e.tagName)+':'+Math.round(r.height)); }
      for(const e of vis){ const r=e.getBoundingClientRect(); const cx=Math.min(Math.max(r.left+r.width/2,1),vw-1), cy=Math.min(Math.max(r.top+r.height/2,1),vh-1); const top=document.elementFromPoint(cx,cy); if(top&&!(e===top||e.contains(top)||top.contains(e))) out.occl.push((e.id||e.className||e.tagName)+' <- '+(top.id||top.className||top.tagName)+' @'+Math.round(cx)+','+Math.round(cy)+' sy'+Math.round(scrollY)+' er'+[r.left,r.top,r.right,r.bottom].map(Math.round).join('/')+' tr'+(function(){const q=top.getBoundingClientRect(); return [q.left,q.top,q.right,q.bottom].map(Math.round).join('/');})()); }
      for(let i=0;i<vis.length;i++)for(let j=i+1;j<vis.length;j++){ const a=vis[i],c=vis[j]; if(a.contains(c)||c.contains(a)) continue; const x=a.getBoundingClientRect(),y=c.getBoundingClientRect(); if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1){ const top=document.elementFromPoint((Math.max(x.left,y.left)+Math.min(x.right,y.right))/2,(Math.max(x.top,y.top)+Math.min(x.bottom,y.bottom))/2); out.overlap.push((a.id||a.className)+' x '+(c.id||c.className)); } }
      return out; });
    await pg.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await pg.waitForTimeout(150);
    const endOk=await pg.evaluate(()=>{ if(!document.getElementById('tg-sheet').hidden) return true; const tabs=document.getElementById('tg-tabs'); const last=[...document.querySelectorAll('#tg-view > *')].filter(e=>e.getBoundingClientRect().height>0).pop(); return !last||tabs.hidden||last.getBoundingClientRect().bottom<=tabs.getBoundingClientRect().top+1; }); await pg.evaluate(()=>window.scrollTo(0,0));
    ok(endOk,L+' last item is reachable above the bottom navigation');
    ok(r.sw,L+' no horizontal scroll'); ok(r.small.length===0,L+' all buttons/inputs >= 44px tall '+JSON.stringify(r.small.slice(0,4))); ok(r.occl.length===0,L+' nothing is covered by another element '+JSON.stringify(r.occl.slice(0,3))); ok(r.overlap.length===0,L+' no overlapping controls '+JSON.stringify(r.overlap.slice(0,3)));
  };

  // ===== 1. Avtorizatsiya =====
  { const pg=await open_(390,844,{tgUser:{id:TGID.farmer,first_name:'Fermer'}});
    const calls=await pg.evaluate(()=>window.__tg.calls); ok(calls.includes('ready')&&calls.includes('expand'),'WebApp.ready() and expand() are called');
    ok(pg.authCalls.length===1&&JSON.parse(pg.authCalls[0]).initData.includes('hash='),'POST /telegram/webapp/auth sent with the signed initData');
    ok(await pg.evaluate(()=>!document.getElementById('tg-login-form')&&!document.getElementById('tg-tabs').hidden),'passwordless login: no form, tab bar shown');
    ok((await pg.locator('#tg-who').getAttribute('aria-label')).includes('Fermer TG')&&(await pg.locator('#tg-who').innerText()).trim()==='F','avatar button: initial "F", full account name in its accessible label'); ok(await pg.evaluate(()=>window.__tg.calls.some(c=>c.startsWith('header:'))),'header colour set to the clay background');
    await pg.ctx.close(); }
  { const pg=await open_(390,844,{tgUser:{id:TGID.farmer,first_name:'Fermer'},badSig:true});
    ok(await pg.evaluate(()=>!!document.getElementById('tg-login-form')&&document.getElementById('tg-tabs').hidden),'forged initData (wrong signature) is blocked: login form, no access');
    ok(/yaroqsiz|eskirgan/i.test(await pg.locator('.tg-hero p').innerText()),'explains that the signature is invalid'); await pg.ctx.close(); }
  { const pg=await open_(390,844,{tgUser:{id:TGID.stranger,first_name:'Begona'}});
    ok(await pg.evaluate(()=>/Akkaunt ulanmagan/.test(document.querySelector('.tg-hero h2').textContent)),'valid signature but unlinked Telegram: "Akkaunt ulanmagan" screen');
    const m=await tgMain(pg); ok(m.visible&&/Telefon raqamni ulashish/.test(m.text),'Telegram MainButton offers "share phone number"');
    await fireMain(pg); await pg.waitForTimeout(300); ok(await pg.evaluate(()=>window.__tg.calls.includes('requestContact')),'MainButton calls WebApp.requestContact()');
    await layout(pg,'[unlinked 390]'); await pg.ctx.close(); }
  { const pg=await open_(390,844,{}); ok(await pg.evaluate(()=>!!document.getElementById('tg-login-form')),'outside Telegram: phone + password form');
    await pg.fill('#tg-phone',farmer.phone); await pg.fill('#tg-pass','xato-parol'); await pg.click('#tg-login-go'); await pg.waitForTimeout(900); ok(await pg.evaluate(()=>document.getElementById('tg-login-msg').textContent.length>3),'wrong password shows an error');
    await pg.fill('#tg-pass',PW); await pg.click('#tg-login-go'); await pg.waitForTimeout(1500); ok(await pg.evaluate(()=>document.querySelectorAll('.tg-tab').length===4),'correct password opens the 4-tab app'); await pg.ctx.close(); }

  // ===== 2. Bo'limlar (har bir telefon o'lchamida) =====
  for(const [vw,vh] of VIEWPORTS){
    const L=`[${vw}x${vh}]`;
    // --- Fermer: Bozor + e'lon joylash ---
    let pg=await open_(vw,vh,{tgUser:{id:TGID.farmer,first_name:'Fermer'}});
    const tabsI=await pg.evaluate(()=>[...document.querySelectorAll('.tg-tab')].map(t=>({id:t.dataset.tab,txt:t.textContent.trim(),h:t.getBoundingClientRect().height,sel:t.getAttribute('aria-selected')})));
    ok(tabsI.map(t=>t.id).join()==='market,loads,deals,me'&&tabsI.every(t=>t.h>=44)&&tabsI[0].sel==='true',L+' bottom navigation: 4 tabs (Bozor, Yuklar, Bitimlar, Kabinet), touch-friendly');
    await pg.waitForSelector('.tg-prod'); ok(await pg.locator('.tg-prod').count()>=1&&/Pomidor TG/.test(await pg.locator('#tg-list').innerText()),L+' market: fresh listings shown'); ok(await pg.locator('#tg-add').count()===1&&await pg.locator('[data-buy]').count()===0,L+' farmer sees "+ E\'lon joylash", no buy button');
    await pg.fill('#tg-q','pomidor'); await pg.waitForTimeout(900); ok(await pg.locator('.tg-prod').count()>=1,L+' quick search finds the product'); await pg.fill('#tg-q','topilmaydigan-xyz'); await pg.waitForTimeout(900); ok(await pg.locator('#tg-list .tg-empty').count()===1,L+' search with no match shows the empty state'); await pg.fill('#tg-q','');
    await pg.click('.tg-fc[data-cat="Sabzavot"]'); await pg.waitForTimeout(800); ok(await pg.locator('.tg-prod').count()>=1,L+' category chip filters'); await pg.click('.tg-fc[data-cat=""]'); await pg.waitForTimeout(500);
    await layout(pg,L+' market');
    await pg.click('#tg-add'); await pg.waitForTimeout(500);
    ok(await pg.evaluate(()=>!document.getElementById('tg-sheet').hidden&&window.__tg.back.visible),L+' "+ E\'lon joylash" opens a sheet and shows the Telegram BackButton');
    let m=await tgMain(pg); ok(m.visible&&/E'lon joylash/.test(m.text),L+' Telegram MainButton "E\'lon joylash" is active');
    ok(await pg.evaluate(()=>{const f=document.getElementById('tg-p-photo'); return f.getAttribute('capture')==='environment'&&f.accept==='image/*';}),L+' phone camera upload (capture=environment)');
    await layout(pg,L+' post sheet');
    const pname='Bodring TG '+vw+' '+Date.now(); await pg.fill('#tg-p-name',pname); await pg.selectOption('#tg-p-cat','Sabzavot'); await pg.fill('#tg-p-qty','1500'); await pg.fill('#tg-p-price','4200'); await pg.setInputFiles('#tg-p-photo',{name:'p.png',mimeType:'image/png',buffer:PNG}); await pg.waitForTimeout(200);
    ok(/1/.test(await pg.evaluate(()=>document.querySelector('#tg-sheet-card .tg-muted:last-child').textContent)),L+' photo selection is reported');
    await fireMain(pg); await pg.waitForTimeout(2200);
    const row=await prisma.product.findFirst({where:{name:pname}}); ok(!!row&&Number(row.quantityKg)===1500&&Number(row.pricePerKg)===4200&&row.photos.length===1,L+' listing created from the field with a photo (MainButton)');
    ok(await pg.evaluate(()=>document.getElementById('tg-sheet').hidden&&!window.__tg.back.visible&&!window.__tg.main.visible),L+' sheet closed, BackButton/MainButton hidden');
    await pg.click('#tg-add'); await pg.waitForTimeout(400); await fireBack(pg); await pg.waitForTimeout(300); ok(await pg.evaluate(()=>document.getElementById('tg-sheet').hidden),L+' BackButton closes the sheet');
    // --- Kabinet ---
    await tab(pg,'me'); const kv=await pg.evaluate(()=>({bal:document.getElementById('tg-balance').textContent,rate:document.getElementById('tg-rating').textContent,prices:document.querySelectorAll('#tg-prices .tg-price-row').length,langs:[...document.querySelectorAll('.tg-seg[data-lang]')].map(x=>x.dataset.lang)}));
    ok(/so'm/.test(kv.bal)&&kv.rate.length>1&&kv.langs.join()==='uz,ru,en',L+` cabinet: balance "${kv.bal}", rating, language switch`);
    await layout(pg,L+' cabinet');
    await pg.click('.tg-seg[data-lang="ru"]'); await pg.waitForTimeout(900); ok(/Кабинет/.test(await pg.locator('#tab-me').innerText())&&/Поступило/i.test(await pg.locator('#tg-kv').innerText()),L+' language switch to RU re-renders the app');
    await pg.click('.tg-seg[data-lang="en"]'); await pg.waitForTimeout(900); ok(/Dashboard/.test(await pg.locator('#tab-me').innerText())&&/Received/i.test(await pg.locator('#tg-kv').innerText())&&/Market/.test(await pg.locator('#tab-market').innerText()),L+' language switch to EN');
    await pg.click('.tg-seg[data-lang="uz"]'); await pg.waitForTimeout(700); ok(await pg.evaluate(()=>I18N.lang)==='uz'&&/Kabinet/.test(await pg.locator('#tab-me').innerText()),L+' back to Uzbek');
    ok(pg.errs.length===0,L+' farmer: no page errors '+pg.errs.join('|')); await pg.ctx.close();

    // --- Market: sotib olish (Escrow), PIN, to'lash ---
    pg=await open_(vw,vh,{tgUser:{id:TGID.market,first_name:'Market'}});
    await pg.waitForSelector('[data-buy]'); ok(await pg.locator('#tg-add').count()===0,L+' market sees "Sotib olish (Escrow)", not "+ E\'lon"');
    await pg.click('[data-buy] >> nth=0'); await pg.waitForTimeout(500);
    m=await tgMain(pg); ok(m.visible&&!m.active&&/Sotib olish \(Escrow\)/.test(m.text),L+' MainButton is disabled until a quantity is entered');
    await pg.fill('#tg-qty','250'); await pg.waitForTimeout(200); m=await tgMain(pg); ok(m.active,L+' MainButton enabled after quantity'); const unit=Number((await pg.locator('#tg-sheet-card .tg-muted').nth(0).innerText()).replace(/\s/g,'').match(/(\d+)so/)[1]); ok((await pg.locator('#tg-sheet-card .tg-price').innerText()).replace(/\s/g,'').startsWith(String(250*unit)),L+' total price is calculated live (250 kg x '+unit+')');
    await layout(pg,L+' buy sheet');
    const before=await prisma.booking.count({where:{marketId:(await prisma.market.findFirst({where:{userId:market.user.id}})).id}}); await fireMain(pg); await pg.waitForTimeout(1500);
    ok((await prisma.booking.count({where:{marketId:(await prisma.market.findFirst({where:{userId:market.user.id}})).id}}))===before+1,L+' 1 tap creates the booking (Escrow flow)');
    await tab(pg,'deals');
    const md=await pg.evaluate(()=>({pay:document.querySelectorAll('[data-pay]').length,pin:(document.querySelector('.tg-pin')||{}).textContent,maps:document.querySelectorAll('.ltm').length}));
    ok(md.pay>=1,L+' approved booking awaiting escrow shows "Escrow\'ga to\'lash"'); ok(md.pin===delPin,L+' market sees its receiving PIN ('+delPin+')'); ok(md.maps===1,L+' live map is shown for the load on the road');
    await layout(pg,L+' deals (market)'); ok(pg.errs.length===0,L+' market: no page errors '+pg.errs.join('|')); await pg.ctx.close();
  }

  // ===== 3. Haydovchi: bidding, Live-Location paneli, PIN bilan yetkazish =====
  { const [vw,vh]=[390,844]; const L='[driver 390]'; const pg=await open_(vw,vh,{tgUser:{id:TGID.driver,first_name:'Haydovchi'}});
    await tab(pg,'loads'); await pg.waitForSelector('[data-bid]');
    ok(await pg.locator('#tg-live').count()===1&&/Jonli joylashuv/.test(await pg.locator('#tg-live h3').innerText()),L+' live-location panel');
    ok(/Jonli|Signal kutilmoqda|Aloqa uzildi/.test(await pg.locator('#tg-live-state').innerText()),L+' panel shows the tracking state: '+(await pg.locator('#tg-live-state').innerText()).replace(/\s+/g,' ').slice(0,50));
    ok(await pg.evaluate(()=>/Telegram chatida|Share My Live/.test(document.getElementById('tg-live').innerText)),L+' Telegram live-location instructions');
    await layout(pg,L+' loads');
    await pg.click(`[data-bid="${bidShip}"]`); await pg.waitForTimeout(900);
    const rec=await pg.evaluate(()=>({txt:document.getElementById('tg-sheet-card').innerText,val:document.getElementById('tg-bid').value}));
    ok(/Tavsiya oralig'i/.test(rec.txt)&&Number(rec.val)>=1000,L+' bid sheet has the price calculator (recommended range, prefilled '+rec.val+')'); await layout(pg,L+' bid sheet');
    const bidVal=Math.round(Number(rec.val)*0.9/1000)*1000; await pg.fill('#tg-bid',String(Math.round(Number(rec.val)*0.5/1000)*1000)); await fireMain(pg); await pg.waitForTimeout(400); ok(/oralig'ida/.test(await pg.locator('#tg-toast').innerText())&&!(await prisma.shipmentBid.findFirst({where:{shipmentId:bidShip}})),L+' out-of-range bid is rejected with the allowed range'); await pg.fill('#tg-bid',String(bidVal)); await pg.fill('#tg-bid-note','Ertaga ertalab yuklayman'); await fireMain(pg); await pg.waitForTimeout(1500);
    const bid=await prisma.shipmentBid.findFirst({where:{shipmentId:bidShip}}); ok(!!bid&&Number(bid.price)===bidVal,L+' driver bid saved ('+bidVal+' so\'m)');
    // GPS yuborish (navigator.geolocation mock)
    await pg.evaluate(()=>{ window.__geoCbs=[]; navigator.geolocation.watchPosition=function(ok){ window.__geoCbs.push(ok); return 7; }; navigator.geolocation.clearWatch=function(){ window.__geoStopped=true; }; });
    await tab(pg,'loads'); await pg.waitForSelector('#tg-gps-toggle:not([disabled])',{timeout:8000}); await pg.click('#tg-gps-toggle'); await pg.waitForTimeout(300);
    await pg.evaluate(()=>window.__geoCbs.forEach(cb=>cb({timestamp:Date.now(),coords:{latitude:39.9,longitude:67.1,speed:15,accuracy:10}}))); await pg.waitForTimeout(1500);
    const tr=await prisma.shipmentTracking.findUnique({where:{shipmentId:sid}}); ok(!!tr&&Math.abs(tr.lat-39.9)<1e-6&&tr.source==='app'&&Math.abs(tr.speedKmh-54)<1,L+' in-app GPS toggle posts to the tracking table (source=app, 54 km/h)');
    await pg.click('#tg-gps-toggle'); ok(await pg.evaluate(()=>window.__geoStopped===true),L+' GPS can be stopped');
    // Bitimlar: jonli xarita + PIN
    await tab(pg,'deals'); await pg.waitForSelector('.ltm .ltm-map-ready',{timeout:10000});
    const ltm=await pg.evaluate(()=>({status:document.querySelector('.ltm').dataset.status,speed:document.querySelector('.ltm-stat[data-k=speed] .ltm-stat-v').textContent,km:document.querySelector('.ltm-stat[data-k=km] .ltm-stat-v').textContent,eta:document.querySelector('.ltm-stat[data-k=eta] .ltm-stat-v').textContent,pinA:!!document.querySelector('.ltm-pin-green'),pinB:!!document.querySelector('.ltm-pin-gold'),truck:!!document.querySelector('.ltm-truck')}));
    ok(ltm.status==='LIVE'&&/54/.test(ltm.speed)&&/km/.test(ltm.km)&&/·/.test(ltm.eta),L+' LiveTrackingMap: LIVE, speed '+ltm.speed+', left '+ltm.km+', ETA '+ltm.eta);
    ok(ltm.pinA&&ltm.pinB&&ltm.truck,L+' map has A (green), B (gold) and the truck marker');
    await layout(pg,L+' deals (driver)');
    ok(await pg.locator('[data-deliver]').isDisabled(),L+' deliver button is disabled until a 4-digit PIN is typed');
    await pg.fill('[data-pin]','0000'); await pg.waitForTimeout(200); m=await tgMain(pg); ok(m.visible&&/PIN/.test(m.text),L+' MainButton "PIN bilan tasdiqlash (Escrow)" appears');
    await fireMain(pg); await pg.waitForTimeout(1500); ok((await prisma.shipment.findUniqueOrThrow({where:{id:sid}})).status==='IN_TRANSIT'&&await pg.evaluate(()=>document.getElementById('tg-toast').textContent.length>3),L+' wrong PIN is rejected with a message (shipment stays IN_TRANSIT)');
    await pg.fill('[data-pin]',delPin); await pg.waitForTimeout(200); await fireMain(pg); await pg.waitForTimeout(2200);
    const done=await prisma.shipment.findUniqueOrThrow({where:{id:sid}}); const pay=await prisma.payment.findFirst({where:{bookingId:bk1.id}});
    ok(done.status==='DELIVERED',L+' correct PIN delivers the load'); ok(pay&&pay.status==='RELEASED',L+' escrow money released to the farmer ('+(pay&&pay.status)+')');
    ok(pg.errs.length===0,L+' driver: no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 4. Mavzu: Telegram'ning qora temasi e'tiborga olinmaydi (standart — Yorug' #F7F5EE); qora rejim faqat foydalanuvchi tanlasa =====
  { const pg=await open_(390,844,{tgUser:{id:TGID.farmer,first_name:'F'},colorScheme:'dark'}); await pg.waitForSelector('.tg-prod');
    const c=await pg.evaluate(()=>({t:document.documentElement.dataset.theme,bg:getComputedStyle(document.body).backgroundColor,ink:getComputedStyle(document.querySelector('.tg-title')).color}));
    ok(c.t==='light'&&c.bg==='rgb(247, 245, 238)','Telegram colorScheme=dark is ignored: the Mini App opens in Light #F7F5EE ('+c.bg+')'); await layout(pg,'[light 390 (tg dark scheme)]');
    await tab(pg,'me'); await pg.click('#tg-theme [data-theme="dark"]'); await pg.waitForTimeout(400);
    const d=await pg.evaluate(()=>({t:document.documentElement.dataset.theme,bg:getComputedStyle(document.body).backgroundColor,card:getComputedStyle(document.querySelector('.tg-card')).backgroundColor,ink:getComputedStyle(document.querySelector('.tg-title')).color}));
    ok(d.t==='dark'&&d.bg==='rgb(15, 23, 42)'&&d.ink==='rgb(241, 245, 249)','the user switches to Dark from the Kabinet tab -> dark Claymorphism ('+d.bg+')'); await layout(pg,'[dark 390]'); await pg.ctx.close(); }
  { const pg=await open_(390,844,{tgUser:{id:TGID.farmer,first_name:'F'}}); await pg.waitForSelector('.tg-prod'); const c=await pg.evaluate(()=>({bg:getComputedStyle(document.body).backgroundColor,card:getComputedStyle(document.querySelector('.tg-prod')).backgroundColor,sh:getComputedStyle(document.querySelector('.tg-prod')).boxShadow}));
    ok(c.bg==='rgb(247, 245, 238)'&&c.card==='rgb(251, 249, 246)'&&c.sh!=='none','light = Soft Claymorphism: #F7F5EE background, rounded clay cards ('+c.bg+')');
    ok(await pg.evaluate(()=>/Inter/.test(getComputedStyle(document.body).fontFamily)&&/Plus Jakarta/.test(getComputedStyle(document.querySelector('h2')).fontFamily)),'same typography as the site (Inter + Plus Jakarta Sans)'); await pg.ctx.close(); }
  await prisma.$disconnect(); await b.close();
})();
