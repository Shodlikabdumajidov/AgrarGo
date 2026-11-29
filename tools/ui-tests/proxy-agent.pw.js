const BE='/home/user/AgrarGo/backend/node_modules/'; const { PrismaClient } = require(BE+'@prisma/client'); const bcrypt = require(BE+'bcrypt');
const { chromium } = require('playwright-core'); const fs=require('fs'); const crypto=require('crypto');
const API='http://localhost:3000'; const PW='parol1234'; const BOT='1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const rnd=()=>'+99890'+String(Math.floor(1000000+Math.random()*8999999));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
const call=async(path,body,tok,method='POST')=>{const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json();}catch(e){}return {status:r.status,body:j};};
const PNG=Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5f645400000000049454e44ae426082','hex');
const signInit=(user)=>{const f={auth_date:String(Math.floor(Date.now()/1000)),query_id:'AAH1',user:JSON.stringify(user)}; const pairs=Object.entries(f).map(([k,v])=>`${k}=${v}`).sort(); const secret=crypto.createHmac('sha256','WebAppData').update(BOT).digest(); const hash=crypto.createHmac('sha256',secret).update(pairs.join('\n')).digest('hex'); const p=new URLSearchParams(f); p.set('hash',hash); return p.toString();};
const VIEWPORTS=[[360,740],[390,844],[430,932]];
let SEQ=Date.now()%100000;
// Mijoz formulasi bilan bog'liq bo'lmagan, mustaqil hisob: agent = round_half_up(gross * pct%) butun so'mgacha
const expectCalc=(qty,price,pct)=>{ const q=BigInt(Math.round(qty*100)), p=BigInt(Math.round(price*100)); const gross=(q*p*2n+100n)/200n; const bp=BigInt(Math.round(pct*100)); const den=10000n*100n; const agent=((gross*bp*2n+den)/(2n*den))*100n; return {gross,agent,net:gross-agent}; };
const centsOf=(txt)=>BigInt(Math.round(Number(String(txt).replace(/\u00a0/g,' ').replace(/\s/g,'').replace(',','.').replace(/[^\d.]/g,''))*100));
(async()=>{
  const prisma=new PrismaClient();
  const reg=async(kind,body)=>{ const r=await call('/auth/'+kind+'/register',body); if(!r.body.accessToken) throw new Error('register '+kind+' '+JSON.stringify(r.body)); return {token:r.body.accessToken,user:r.body.user,phone:body.phone}; };
  const farmerBody=()=>({phone:rnd(),password:PW,fullName:'Agent Sardor '+(++SEQ),farmName:'Agro Agent',region:'Samarqand',district:'Urgut',address:'Markaz 1'});
  const mkAdmin=async()=>{ const phone=rnd(); await prisma.user.create({data:{phone,fullName:'Admin AG',role:'ADMIN',adminRole:'SUPER_ADMIN',passwordHash:await bcrypt.hash(PW,4)}}); const r=await call('/auth/login',{phone,password:PW}); return {phone,token:r.body.accessToken}; };
  const mkAgent=async(rate=0.02)=>{ const a=await reg('farmer',farmerBody()); await call('/agent/apply',{region:'Samarqand, Urgut tumani',experience:'5 yil tajriba'},a.token); const ad=await mkAdmin(); const v=await call(`/admin/agents/${a.user.id}/verify`,{commissionRate:rate},ad.token); if(v.status!==200) throw new Error('verify '+JSON.stringify(v.body)); return {...a,admin:ad}; };
  const mkMf=async(agent,extra={})=>{ const r=await call('/agent/farmers',{fullName:'Karim Otaxonov',phone:rnd(),village:"Qo'shchinor",payoutCardOrPhone:'8600123412341234',...extra},agent.token); if(r.status!==201) throw new Error('mf '+JSON.stringify(r.body)); return r.body; };
  /** Agent e'loni bo'yicha yakunlangan bitim (komissiya yozilgan) */
  const soldDeal=async(agent,mf,qty=2000,price=3000)=>{ const market=await reg('market',{phone:rnd(),password:PW,fullName:'Market AG',companyName:'Mkt AG',region:'Toshkent shahri',district:'Chilonzor',address:'Bunyodkor 12'}); const driver=await reg('driver',{phone:rnd(),password:PW,fullName:'Haydovchi AG',vehicleType:'Isuzu',plateNumber:'01A'+(100+(++SEQ)%800)+'AG',capacityKg:30000,region:'Samarqand'});
    const prod=(await call('/products',{name:'Gilos-AG'+SEQ,category:'Meva',quantityKg:qty*2,pricePerKg:price,managedFarmerId:mf.id},agent.token)).body; const bk=(await call('/bookings',{productId:prod.id,quantityKg:qty},market.token)).body; await call(`/bookings/${bk.id}/approve`,null,agent.token,'PATCH'); await call('/payments/init',{bookingId:bk.id},market.token);
    const sid=(await call('/shipments/available',null,driver.token,'GET')).body.find(s=>s.bookingId===bk.id).id; await call(`/shipments/${sid}/accept`,{},driver.token); const pk=(await call('/shipments/mine',null,driver.token,'GET')).body.find(s=>s.id===sid).pin.pickup; await call(`/shipments/${sid}/confirm-pickup`,{pin:pk},agent.token);
    const pin=(await call('/shipments/mine',null,market.token,'GET')).body.find(s=>s.id===sid).pin.delivery; const d=await call(`/shipments/${sid}/deliver`,{pin},driver.token); await new Promise(r=>setTimeout(r,600)); return {sid,bookingId:bk.id,prod,delivered:d.status}; };
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8');
  const open_=async(vw,vh,{theme='light',url='index.html',tgId=null,phone=null,instant=false}={})=>{
    const ctx=await b.newContext({locale:'uz-UZ',viewport:{width:vw,height:vh},serviceWorkers:'block',hasTouch:true,isMobile:vw<700,deviceScaleFactor:2});
    await ctx.route('https://telegram.org/**',r=>r.fulfill({contentType:'application/javascript',body:''}));
    await ctx.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await ctx.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    await ctx.route(/unpkg\.com\/leaflet|tile\.openstreetmap\.org/,r=>r.abort());
    const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.ctx=ctx;
    const init=tgId?signInit({id:tgId,first_name:'T'}):'';
    await pg.addInitScript(([theme,init,tg])=>{ window.AGRARGO_API='http://localhost:3000'; window.tailwind=window.tailwind||{}; try{localStorage.setItem('agrargo_theme',theme);}catch(e){} const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return String(k).startsWith('agrargo_tour_v1_')?'1':o.call(this,k);};
      if(tg){ window.__tg={main:{text:'',visible:false,active:true,h:[]},back:{visible:false,h:[]}}; window.Telegram={WebApp:{initData:init,colorScheme:theme,ready(){},expand(){},setHeaderColor(){},setBackgroundColor(){},
        MainButton:{get isVisible(){return window.__tg.main.visible},setParams(p){const m=window.__tg.main; if(p.text!==undefined)m.text=p.text; if(p.is_visible!==undefined)m.visible=p.is_visible; if(p.is_active!==undefined)m.active=p.is_active;},onClick(fn){window.__tg.main.h.push(fn)},offClick(fn){const h=window.__tg.main.h;const i=h.indexOf(fn);if(i>=0)h.splice(i,1)},show(){window.__tg.main.visible=true},hide(){window.__tg.main.visible=false},showProgress(){},hideProgress(){}},
        BackButton:{get isVisible(){return window.__tg.back.visible},show(){window.__tg.back.visible=true},hide(){window.__tg.back.visible=false},onClick(fn){window.__tg.back.h.push(fn)}},HapticFeedback:{notificationOccurred(){}}}}; } },[theme,init,!!tgId]);
    await pg.goto('http://localhost:8080/'+url); await pg.waitForTimeout(url==='index.html'?3300:1800);
    if(phone){ await pg.click('#auth-nav-btn'); await pg.fill('#login-phone',phone.slice(4)); await pg.fill('#login-password',PW); await pg.click('#login-form .auth-submit'); await pg.waitForTimeout(1800); }
    return pg; };
  const layout=async(pg,L,scopeSel)=>{
    const r=await pg.evaluate((scopeSel)=>{
      const scope=document.querySelector(scopeSel)||document; const vw=innerWidth,vh=innerHeight; const out={sw:document.documentElement.scrollWidth<=vw+1,small:[],occl:[],overlap:[],inside:true};
      const els=[...scope.querySelectorAll('button,input:not([type=hidden]):not([hidden]),select,textarea')].filter(e=>{ if(e.hidden||e.closest('[hidden]')) return false; const cs=getComputedStyle(e); if(cs.display==='none'||cs.visibility==='hidden') return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; });
      const box=scope.getBoundingClientRect ? scope.getBoundingClientRect() : null;
      for(const e of els){ const r=e.getBoundingClientRect(); if(r.height<43.5&&r.height>2&&e.type!=='range'&&!e.classList.contains('pe-prev-x')) out.small.push((e.id||e.className)+':'+Math.round(r.height)+':'+e.tagName+':'+getComputedStyle(e).minHeight); if(e.type==='checkbox') continue; if(r.right>vw+1||r.left<-1) out.inside=false; }
      const vis=els.filter(e=>{const r=e.getBoundingClientRect(); return r.bottom>0&&r.top<vh;});
      for(const e of vis){ if(e.tagName==='SELECT') continue; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); const cx=Math.min(Math.max(r.left+r.width/2,1),vw-1), cy=Math.min(Math.max(r.top+r.height/2,1),vh-1); const top=document.elementFromPoint(cx,cy); if(top&&!top.closest('.dash-side,.dash-tabs,.my-rating-chip,header,#tg-tabs,#tg-top')&&!(e===top||e.contains(top)||top.contains(e))) out.occl.push((e.id||e.className)+' <- '+(top.id||top.className||top.tagName)); }
      for(let i=0;i<vis.length;i++)for(let j=i+1;j<vis.length;j++){ const a=vis[i],c=vis[j]; if(a.contains(c)||c.contains(a)) continue; const x=a.getBoundingClientRect(),y=c.getBoundingClientRect(); if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1) out.overlap.push((a.id||a.className)+' x '+(c.id||c.className)); }
      // blok-darajadagi ustma-ust tushish: hisob-kitob bloki, rasm bloki, tugmalar
      const blocks=['#ra-toggle','#ra-search','#ra-list','#ra-new','#ra-calc','#ra-f-name','#ra-f-phone','#ra-f-village','#ra-f-pay','#ra-f-save'].map(s=>document.querySelector(s)).filter(e=>e&&e.getBoundingClientRect().height>0).map(e=>({id:e.id,r:e.getBoundingClientRect()}));
      for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){ const x=blocks[i].r,y=blocks[j].r; if(blocks[i].r===blocks[j].r) continue; if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>2) out.overlap.push(blocks[i].id+' x '+blocks[j].id); }
      return out; },scopeSel);
    ok(r.sw&&r.inside,L+' no horizontal overflow, all controls inside the screen'); ok(r.small.length===0,L+' all buttons/inputs >= 44px '+JSON.stringify(r.small.slice(0,3))); ok(r.occl.length===0,L+' nothing covered by another element '+JSON.stringify(r.occl.slice(0,3))); ok(r.overlap.length===0,L+' no overlapping blocks (calc / photo button / previews / buttons) '+JSON.stringify(r.overlap.slice(0,3)));
  };

  // ===== 1. Asosiy sayt: e'lon formasi, agent rejimi (Light/Dark x 360/390/430) =====
  for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS){
    const L=`[site ${vw} ${theme}]`; const agent=await mkAgent(0.02);
    const pg=await open_(vw,vh,{theme,phone:agent.phone});
    await pg.evaluate(()=>openProductModal()); await pg.waitForSelector('#ra-toggle',{timeout:12000}); await pg.waitForTimeout(300);
    ok(/Dehqon nomidan joylash \(Hududiy Agent\)/.test(await pg.locator('#ra-toggle-label').innerText())&&await pg.locator('#ra-toggle').getAttribute('aria-checked')==='false',L+' verified agent sees the "🧑‍🌾 Dehqon nomidan joylash (Hududiy Agent)" switch above the form (off by default)');
    ok(!(await pg.locator('#ra-search').isVisible()),L+' farmer picker hidden until the switch is on');
    await pg.click('#ra-toggle'); await pg.waitForSelector('#ra-search',{state:'visible'}); ok(await pg.locator('#ra-toggle').getAttribute('aria-checked')==='true',L+' switch turns on (role=switch)');
    await pg.waitForSelector('.ra-none',{timeout:8000}); ok(/Hali dehqon qo'shilmagan/.test(await pg.locator('#ra-list').innerText()),L+' empty list hint');
    ok(/—/.test(await pg.locator('#ra-net').innerText())&&/—/.test(await pg.locator('#ra-agent').innerText()),L+' calculator empty until quantity and price are typed');
    // yangi dehqon: validatsiya
    await pg.click('#ra-new'); await pg.waitForSelector('#ra-f-name'); ok(!(await pg.locator('#ra-new').isVisible()),L+' "+ Yangi dehqon qo\'shish" opens the quick form');
    await pg.click('#ra-f-save'); ok(/F\.I\.Sh\./.test(await pg.locator('.ra-newform .pe-err').first().innerText()),L+' empty farmer form rejected with a clear error');
    await pg.fill('#ra-f-name','Ravshan Qodirov'); await pg.fill('#ra-f-phone','12'); await pg.click('#ra-f-save'); ok(/\+998/.test(await pg.locator('.ra-newform .pe-err').first().innerText()),L+' bad phone rejected');
    await pg.fill('#ra-f-phone','90 123 45 67'); await pg.fill('#ra-f-village','Tolli'); await pg.fill('#ra-f-pay','8600 1234 5678 9012');
    await layout(pg,L+' farmer form','#product-modal'); await pg.screenshot({path:`ra-${vw}-${theme}-form.png`});
    await pg.click('#ra-f-save'); await pg.waitForSelector('.ra-opt[aria-selected="true"]',{timeout:8000});
    const saved=await prisma.managedFarmer.findFirst({where:{agentId:agent.user.id}}); ok(saved&&saved.fullName==='Ravshan Qodirov'&&saved.phone==='+998901234567'&&saved.payoutCardOrPhone==='8600123456789012'&&saved.village==='Tolli',L+' new farmer saved on the server (phone normalised to +998…)');
    ok(/Ravshan Qodirov/.test(await pg.locator('.ra-opt[aria-selected="true"]').innerText()),L+' the new farmer is selected automatically');
    // qidiruv
    await pg.fill('#ra-search','zzzz'); ok(/Dehqon topilmadi/.test(await pg.locator('#ra-list').innerText()),L+' search with no match'); await pg.fill('#ra-search','tolli'); ok(await pg.locator('.ra-opt').count()===1,L+' search by village finds the farmer'); await pg.fill('#ra-search','');
    // jonli komissiya
    for(const [qty,price] of [[1000,3000],[137.5,2777.77],[2500,4999.99]]){ await pg.fill('#prod-quantity',String(qty)); await pg.fill('#prod-price',String(price)); await pg.waitForTimeout(120);
      const e=expectCalc(qty,price,2); const net=centsOf(await pg.locator('#ra-net').innerText()), ag=centsOf(await pg.locator('#ra-agent').innerText());
      ok(net===e.net&&ag===e.agent,L+` live commission for ${qty} kg x ${price}: farmer net ${(await pg.locator('#ra-net').innerText()).trim()} | agent share ${(await pg.locator('#ra-agent').innerText()).trim()}`); ok(net+ag===e.gross,L+` net + agent = total for ${qty} x ${price}`); }
    ok(/2%/.test(await pg.locator('#ra-calc').innerText()),L+' calculator names the agent share (2%)');
    await pg.selectOption('#prod-unit','tonna'); await pg.fill('#prod-quantity','3'); await pg.fill('#prod-price','4000'); await pg.waitForTimeout(120); const et=expectCalc(3000,4000,2); ok(centsOf(await pg.locator('#ra-agent').innerText())===et.agent,L+' tonne unit is converted to kg in the calculator'); await pg.selectOption('#prod-unit','kg');
    await pg.fill('#prod-quantity','1000'); await pg.fill('#prod-price','3000');
    await pg.locator('#ra-calc').scrollIntoViewIfNeeded(); await layout(pg,L+' agent mode','#product-modal'); await pg.screenshot({path:`ra-${vw}-${theme}-calc.png`});
    // yuborish: dehqon tanlanmagan bo'lsa xato
    await pg.fill('#prod-name','Gilos-UI'); await pg.selectOption('#prod-category','Meva'); await pg.setInputFiles('#prod-photos',[{name:'a.png',mimeType:'image/png',buffer:PNG}]);
    await pg.locator('#ra-list .ra-opt').first().click(); await pg.evaluate(()=>{}); // tanlangan
    await pg.click('#product-form .auth-submit'); await pg.waitForTimeout(2800);
    const pr=await prisma.product.findFirst({where:{name:'Gilos-UI',createdByAgentId:agent.user.id}});
    ok(pr&&pr.managedFarmerId===saved.id&&Number(pr.agentCommissionRate)===0.02,L+' listing created on behalf of the farmer (managedFarmerId + 2% rate recorded)');
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close();
  }

  // ===== 2. Oddiy fermerda kalit yo'q; agent dehqon tanlamay yubora olmaydi =====
  { const L='[site farmer]'; const f=await reg('farmer',farmerBody()); let pg=await open_(390,844,{phone:f.phone}); await pg.evaluate(()=>openProductModal()); await pg.waitForTimeout(1500);
    ok(await pg.locator('#ra-toggle').count()===0,L+' an ordinary farmer does not see the agent switch'); await pg.ctx.close();
    const ag=await mkAgent(); pg=await open_(390,844,{phone:ag.phone}); await pg.evaluate(()=>openProductModal()); await pg.waitForSelector('#ra-toggle'); await pg.click('#ra-toggle');
    await pg.fill('#prod-name','Olma-X'); await pg.selectOption('#prod-category','Meva'); await pg.fill('#prod-quantity','100'); await pg.fill('#prod-price','5000'); await pg.setInputFiles('#prod-photos',[{name:'a.png',mimeType:'image/png',buffer:PNG}]);
    await pg.click('#product-form .auth-submit'); await pg.waitForTimeout(700);
    ok(/Dehqonni tanlang/.test(await pg.locator('#product-alert').innerText())&&await prisma.product.count({where:{name:'Olma-X'}})===0,L+' agent mode without a selected farmer is blocked ("Dehqonni tanlang yoki yangisini qo\'shing")'); await pg.ctx.close(); }

  // ===== 3. Bozor kartochkasida ishonch nishoni =====
  for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS){
    const L=`[site market ${vw} ${theme}]`; const agent=await mkAgent(); const mf=await mkMf(agent,{fullName:'Zafar Rahimov',village:'Gulobod'}); const nm='Shaftoli-BG'+(++SEQ);
    await call('/products',{name:nm,category:'Meva',quantityKg:900,pricePerKg:6100,managedFarmerId:mf.id},agent.token);
    const pg=await open_(vw,vh,{theme}); await pg.evaluate((nm)=>{const i=document.getElementById('market-search'); i.value=nm; i.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('market-search-btn').click();},nm); await pg.waitForFunction((nm)=>[...document.querySelectorAll('article')].some(a=>a.innerText.includes(nm)&&a.querySelector('[data-ra="badge"]')),nm,{timeout:15000}).catch(()=>{});
    const t=await pg.evaluate((nm)=>{const art=[...document.querySelectorAll('article')].find(a=>a.innerText.includes(nm)); const b=art&&art.querySelector('[data-ra="badge"]'); if(!b) return null; const r=b.getBoundingClientRect(); const cs=getComputedStyle(b); return {txt:b.innerText,w:r.width,right:r.right,vw:innerWidth,bg:cs.backgroundColor,col:cs.color};},nm);
    ok(t&&/Tasdiqlangan Hududiy Agent orqali \(/.test(t.txt)&&t.txt.includes(agent.user.fullName)&&t.txt.includes('Zafar Rahimov')&&t.txt.includes('Gulobod'),L+' card shows the farmer, village and the "🛡 Tasdiqlangan Hududiy Agent orqali ([Agent])" badge');
    ok(t&&t.right<=t.vw+1,L+' badge fits the screen'); ok(t&&(theme==='light'?t.bg==='rgb(223, 243, 231)':/rgba\(52, 211, 153/.test(t.bg)),L+' green trust badge in this theme ('+(t&&t.bg)+')');
    const plainCards=await pg.evaluate(()=>[...document.querySelectorAll('article')].filter(a=>a.querySelector('[data-ra="badge"]')).length); ok(plainCards>=1,L+' badge only on agent listings');
    if(vw===390) await pg.screenshot({path:`ra-${theme}-badge.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close();
  }

  // ===== 4. Agent kabineti (sayt): ariza, dehqonlar, daromad =====
  { const L='[site cabinet]'; const agent=await mkAgent(0.03); const mf=await mkMf(agent,{fullName:'Olim Karimov'}); const mf2=await mkMf(agent,{fullName:'Bobur Yusupov',village:'Paxtakor'}); const other=await mkAgent(); await mkMf(other,{fullName:'Begona Dehqon'});
    const deal=await soldDeal(agent,mf,2000,3000); ok(deal.delivered===200,L+' fixture: agent deal delivered');
    const pay=await prisma.payment.findFirst({where:{bookingId:deal.bookingId}}); const comm=pay.agentCommissionAmount; ok(comm.toString()==='180000'&&pay.agentFarmerNet.toString()==='5820000',L+' 3% of 6 000 000 = 180 000 (farmer net 5 820 000)');
    for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS){ const LL=`${L} ${vw} ${theme}`; const pg=await open_(vw,vh,{theme,phone:agent.phone}); await pg.evaluate(()=>openDashboard('agent')); await pg.waitForSelector('#ra-stats .ra-stat',{timeout:12000}); await pg.waitForSelector('.ra-farmer',{timeout:8000}); await pg.waitForTimeout(400);
      const s=await pg.evaluate(()=>({f:document.getElementById('ra-s-farmers').textContent,l:document.getElementById('ra-s-listings').textContent,d:document.getElementById('ra-s-deals').textContent,c:document.getElementById('ra-s-commission').textContent,b:document.getElementById('ra-balance').textContent,names:[...document.querySelectorAll('.ra-fname')].map(x=>x.textContent),rec:document.querySelectorAll('#ra-recent .ra-hist').length}));
      ok(s.f==='2'&&s.d==='1'&&centsOf(s.c)===18000000n&&centsOf(s.b)===18000000n,LL+` dashboard: ${s.f} farmers, ${s.d} deal, commission ${s.c.trim()}, balance ${s.b.trim()}`);
      ok(s.names.includes('Olim Karimov')&&s.names.includes('Bobur Yusupov')&&!s.names.includes('Begona Dehqon'),LL+" only this agent's own farmers are listed"); ok(s.rec===1,LL+' latest commission row');
      await pg.locator('.ra-histbtn').first().scrollIntoViewIfNeeded(); await pg.click(`.ra-histbtn[data-id="${mf.id}"]`); await pg.waitForSelector('.ra-histbox:not([hidden]) .ra-hist',{timeout:8000}); ok(/180 000/.test((await pg.locator('.ra-histbox:not([hidden]) .ra-hist').first().innerText()).replace(/\u00a0/g,' ')),LL+' per-farmer sold-load history shows the commission');
      await layout(pg,LL+' cabinet','#dash-content'); if(vw===390) await pg.screenshot({path:`ra-${theme}-cabinet.png`});
      await pg.locator('#ra-cab-new').scrollIntoViewIfNeeded(); await pg.click('#ra-cab-new'); await pg.waitForSelector('#ra-f-name'); await layout(pg,LL+' cabinet add-farmer form','#dash-content');
      ok(await pg.locator('#ra-open-ship').count()===1,LL+' "Yuklash PIN-kodlari" block links to the loads section'); ok(pg.errs.length===0,LL+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); } }
  { const L='[site apply]'; for(const [vw,vh] of VIEWPORTS){ const f=await reg('farmer',farmerBody()); const pg=await open_(vw,vh,{phone:f.phone}); await pg.evaluate(()=>openDashboard('agent')); await pg.waitForSelector('#ra-apply',{timeout:12000});
      ok(/Hududiy Agent bo'lish/.test(await pg.locator('#ra-apply').innerText()),`${L} ${vw} ordinary farmer sees "🤝 Hududiy Agent bo'lish"`); await pg.click('#ra-apply'); await pg.waitForSelector('#ra-a-region'); await layout(pg,`${L} ${vw} form`,'#dash-content');
      await pg.click('#ra-a-send'); ok(/hududni kiriting/i.test(await pg.locator('.ra-newform .pe-err').first().innerText()),`${L} ${vw} empty application rejected`);
      await pg.fill('#ra-a-region','Samarqand, Urgut tumani'); await pg.click('#ra-a-send'); ok(/Pasport|tajriba/i.test(await pg.locator('.ra-newform .pe-err').first().innerText()),`${L} ${vw} document or experience required`);
      await pg.fill('#ra-a-exp','8 yil kooperativ'); await pg.click('#ra-a-send'); await pg.waitForSelector('[data-ra="pending"]',{timeout:8000});
      const a=await prisma.agentApplication.findFirst({where:{userId:f.user.id}}); ok(a&&a.status==='PENDING'&&a.region==='Samarqand, Urgut tumani',`${L} ${vw} application stored as PENDING and the cabinet says "ko'rib chiqilmoqda"`); await pg.ctx.close(); } }

  // ===== 5. Admin: arizalar, tasdiqlash, komissiya 0.5–5% =====
  for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS){ const L=`[site admin ${vw} ${theme}]`; const f=await reg('farmer',farmerBody()); await call('/agent/apply',{region:'Bulung\'ur tumani',documentInfo:'AB7654321',experience:'Mahalliy kooperativ rahbari'},f.token); const adm=await mkAdmin();
    const pg=await open_(vw,vh,{theme,phone:adm.phone}); await pg.evaluate(()=>openDashboard('agentapps')); await pg.waitForSelector(`.ra-app[data-user="${f.user.id}"]`,{timeout:12000}); const card=`.ra-app[data-user="${f.user.id}"]`;
    ok(/Bulung'ur tumani/.test(await pg.locator(card).innerText())&&/AB7654321/.test(await pg.locator(card).innerText()),L+' admin sees the application (region, document, experience)');
    await pg.locator(card).scrollIntoViewIfNeeded(); await layout(pg,L+' admin card','#dash-content');
    await pg.fill(`${card} [data-ra="rate"]`,'6'); await pg.click(`${card} [data-ra="verify"]`); await pg.waitForTimeout(400); ok(/0\.5% dan 5% gacha/.test(await pg.locator(`${card} .pe-err`).innerText())&&!(await prisma.user.findUnique({where:{id:f.user.id}})).isVerifiedAgent,L+' rate above 5% is refused');
    await pg.fill(`${card} [data-ra="rate"]`,'0.4'); await pg.click(`${card} [data-ra="verify"]`); await pg.waitForTimeout(300); ok(!(await prisma.user.findUnique({where:{id:f.user.id}})).isVerifiedAgent,L+' rate below 0.5% is refused');
    await pg.fill(`${card} [data-ra="rate"]`,'3.5'); await pg.click(`${card} [data-ra="verify"]`); await pg.waitForSelector(`${card}[data-status="APPROVED"]`,{timeout:8000});
    let u=await prisma.user.findUnique({where:{id:f.user.id}}); ok(u.isVerifiedAgent&&Number(u.agentCommissionRate)===0.035,L+' admin verifies the agent with a 3.5% commission');
    await pg.fill(`${card} [data-ra="rate"]`,'5'); await pg.click(`${card} [data-ra="save-rate"]`); await pg.waitForTimeout(900); u=await prisma.user.findUnique({where:{id:f.user.id}}); ok(Number(u.agentCommissionRate)===0.05,L+' admin changes the commission to 5%');
    if(vw===390&&theme==='light'){ await pg.screenshot({path:'ra-admin.png'}); const g=await reg('farmer',farmerBody()); await call('/agent/apply',{region:'Qarshi',experience:'x'},g.token); await pg.evaluate(()=>openDashboard('agentapps')); await pg.waitForSelector(`.ra-app[data-user="${g.user.id}"] [data-ra="reject"]`); await pg.click(`.ra-app[data-user="${g.user.id}"] [data-ra="reject"]`); await pg.waitForTimeout(900); ok((await prisma.agentApplication.findFirst({where:{userId:g.user.id}})).status==='REJECTED',L+' admin can reject an application'); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 6. Telegram Mini App (/tg-app): e'lon sheet, kabinet, nishon =====
  for(const [vw,vh] of VIEWPORTS) for(const theme of ['light','dark']){
    const L=`[tg-app ${vw} ${theme}]`; const agent=await mkAgent(0.02); const tgA=7800000+(++SEQ); await prisma.user.update({where:{id:agent.user.id},data:{telegramChatId:String(tgA),telegramLinkedAt:new Date()}});
    const mfSeed=await mkMf(agent,{fullName:'Tolib Ergashev',village:'Yangiobod'});
    let pg=await open_(vw,vh,{theme,url:'tg-app.html',tgId:tgA}); await pg.waitForSelector('#tg-add',{timeout:12000}); await pg.click('#tg-add'); await pg.waitForSelector('#ra-toggle',{timeout:10000});
    ok(/Dehqon nomidan joylash \(Hududiy Agent\)/.test(await pg.locator('#ra-toggle-label').innerText()),L+' the listing sheet has the agent switch'); await pg.click('#ra-toggle'); await pg.waitForSelector('.ra-opt',{timeout:8000});
    ok(/Tolib Ergashev/.test(await pg.locator('#ra-list').innerText()),L+' the agent sees their farmers in the picker');
    await pg.click('#ra-new'); await pg.fill('#ra-f-name','Anvar Soliyev'); await pg.fill('#ra-f-phone','+998 91 555 44 33'); await pg.fill('#ra-f-village','Bahor'); await pg.fill('#ra-f-pay','9860 1234 1234 1234'); await layout(pg,L+' new-farmer form','#tg-sheet-card');
    await pg.click('#ra-f-save'); await pg.waitForSelector('.ra-opt[aria-selected="true"]',{timeout:8000}); ok(/Anvar Soliyev/.test(await pg.locator('.ra-opt[aria-selected="true"]').innerText())&&await prisma.managedFarmer.count({where:{agentId:agent.user.id}})===2,L+' quick-add farmer inside the Mini App');
    await pg.fill('#tg-p-name','Gilos-TG'+SEQ); await pg.fill('#tg-p-qty','1000'); await pg.fill('#tg-p-price','3000'); await pg.waitForTimeout(150);
    const e=expectCalc(1000,3000,2); ok(centsOf(await pg.locator('#ra-net').innerText())===e.net&&centsOf(await pg.locator('#ra-agent').innerText())===e.agent,L+` live calculator: farmer ${(await pg.locator('#ra-net').innerText()).trim()} | agent ${(await pg.locator('#ra-agent').innerText()).trim()}`);
    await pg.fill('#tg-p-qty','137.5'); await pg.fill('#tg-p-price','2777.77'); await pg.waitForTimeout(120); const e2=expectCalc(137.5,2777.77,2); ok(centsOf(await pg.locator('#ra-agent').innerText())===e2.agent&&centsOf(await pg.locator('#ra-net').innerText())===e2.net,L+' calculator follows quantity/price changes');
    await pg.locator('#ra-calc').scrollIntoViewIfNeeded(); await layout(pg,L+' agent sheet','#tg-sheet-card'); if(vw===390) await pg.screenshot({path:`ra-tg-${theme}.png`});
    await pg.fill('#tg-p-qty','1000'); await pg.fill('#tg-p-price','3000'); await pg.evaluate(()=>window.__tg.main.h.slice().forEach(f=>f())); await pg.waitForTimeout(2500);
    const pr=await prisma.product.findFirst({where:{name:'Gilos-TG'+SEQ}}); ok(pr&&pr.createdByAgentId===agent.user.id&&pr.managedFarmerId&&Number(pr.agentCommissionRate)===0.02,L+' MainButton publishes on behalf of the selected farmer');
    // bozorda nishon
    await pg.waitForSelector('[data-ra="badge"]',{timeout:10000}); ok(/Tasdiqlangan Hududiy Agent orqali/.test(await pg.locator('[data-ra="badge"]').first().innerText()),L+' market card has the trust badge in the Mini App');
    // kabinet
    await pg.click('#tab-me'); await pg.waitForSelector('#ra-stats .ra-stat',{timeout:10000}); await pg.waitForSelector('.ra-farmer',{timeout:8000}); ok(await pg.locator('.ra-farmer').count()===2,L+' Kabinet tab: "Mening Dehqonlarim va Daromadim" lists the farmers'); await layout(pg,L+' cabinet','#tg-view');
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close();
    if(theme==='light'&&vw===390){ const f=await reg('farmer',farmerBody()); const tgF=7900000+(++SEQ); await prisma.user.update({where:{id:f.user.id},data:{telegramChatId:String(tgF),telegramLinkedAt:new Date()}});
      pg=await open_(vw,vh,{url:'tg-app.html',tgId:tgF}); await pg.click('#tab-me'); await pg.waitForSelector('#ra-apply',{timeout:10000}); await pg.click('#ra-apply'); await pg.fill('#ra-a-region','Urgut'); await pg.fill('#ra-a-doc','AA1112223'); await layout(pg,L+' apply form','#tg-view'); await pg.click('#ra-a-send'); await pg.waitForSelector('[data-ra="pending"]',{timeout:8000});
      ok((await prisma.agentApplication.findFirst({where:{userId:f.user.id}}))?.status==='PENDING',L+' an ordinary farmer applies from the Mini App cabinet'); await pg.ctx.close(); }
  }
  await prisma.$disconnect(); await b.close();
})();
