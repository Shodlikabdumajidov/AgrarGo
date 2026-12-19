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
(async()=>{
  const prisma=new PrismaClient();
  const reg=async(kind,body)=>{ const r=await call('/auth/'+kind+'/register',body); if(!r.body.accessToken) throw new Error('register '+kind+' '+JSON.stringify(r.body)); return {token:r.body.accessToken,user:r.body.user,phone:body.phone}; };
  /** Yangi fermer + market + haydovchi, yuk YO'LDA (PIN-kodlar bilan). qty kg, narx so'm/kg */
  const deal=async(qty=5000,price=3000)=>{ const n=++SEQ;
    const farmer=await reg('farmer',{phone:rnd(),password:PW,fullName:'Fermer PE',farmName:'Agro PE',region:'Samarqand',district:'Siyob',address:'Dehqon 5'});
    const market=await reg('market',{phone:rnd(),password:PW,fullName:'Market PE',companyName:'Mkt PE',region:'Toshkent shahri',district:'Chilonzor',address:'Bunyodkor 12'});
    const driver=await reg('driver',{phone:rnd(),password:PW,fullName:'Haydovchi PE',vehicleType:'Isuzu',plateNumber:'01A'+(100+n%800)+'PE',capacityKg:30000,region:'Samarqand'});
    const name='Pomidor-PE'+n; const prod=(await call('/products',{name,category:'Sabzavot',quantityKg:qty*2,pricePerKg:price},farmer.token)).body;
    const bk=(await call('/bookings',{productId:prod.id,quantityKg:qty},market.token)).body; await call(`/bookings/${bk.id}/approve`,null,farmer.token,'PATCH'); await call('/payments/init',{bookingId:bk.id},market.token);
    const sid=(await call('/shipments/available',null,driver.token,'GET')).body.find(s=>s.bookingId===bk.id).id; await call(`/shipments/${sid}/accept`,{},driver.token);
    const pk=(await call('/shipments/mine',null,driver.token,'GET')).body.find(s=>s.id===sid).pin.pickup; await call(`/shipments/${sid}/confirm-pickup`,{pin:pk},farmer.token);
    const pin=(await call('/shipments/mine',null,market.token,'GET')).body.find(s=>s.id===sid).pin.delivery; const payment=await prisma.payment.findFirst({where:{bookingId:bk.id}});
    return {farmer,market,driver,sid,bookingId:bk.id,pin,name,qty,payment}; };
  const propose=async(d,acc,reason='LOW_QUALITY')=>{ const fd=new FormData(); fd.append('acceptedQuantity',String(acc)); fd.append('rejectionReason',reason); fd.append('pin',d.pin); fd.append('comment','Yashiklar ezilgan'); fd.append('photos',new Blob([PNG],{type:'image/png'}),'a.png'); fd.append('photos',new Blob([PNG],{type:'image/png'}),'b.png'); const r=await fetch(API+`/orders/${d.sid}/partial-accept`,{method:'POST',headers:{Authorization:'Bearer '+d.market.token},body:fd}); return r.status; };
  // Server formulasi bilan bir xil hisob (Decimal HALF_UP) — mijoz hisobi shunga mos kelishi kerak
  const calc=(amount,tot,acc)=>{ const a=BigInt(Math.round(Number(amount)*100)); const t=BigInt(Math.round(tot*100)), c=BigInt(Math.round(acc*100)); const f=(a*c*2n+t)/(2n*t); return {fermer:f,refund:a-f}; };
  const num=(txt)=>BigInt(String(txt).replace(/[^\d]/g,'')||'0');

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
      for(const e of vis){ const r=e.getBoundingClientRect(); const cx=Math.min(Math.max(r.left+r.width/2,1),vw-1), cy=Math.min(Math.max(r.top+r.height/2,1),vh-1); const top=document.elementFromPoint(cx,cy); if(top&&!(e===top||e.contains(top)||top.contains(e))) out.occl.push((e.id||e.className)+' <- '+(top.id||top.className||top.tagName)); }
      for(let i=0;i<vis.length;i++)for(let j=i+1;j<vis.length;j++){ const a=vis[i],c=vis[j]; if(a.contains(c)||c.contains(a)) continue; const x=a.getBoundingClientRect(),y=c.getBoundingClientRect(); if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1) out.overlap.push((a.id||a.className)+' x '+(c.id||c.className)); }
      // blok-darajadagi ustma-ust tushish: hisob-kitob bloki, rasm bloki, tugmalar
      const blocks=['#pe-total','#pe-calc','#pe-camera','#pe-previews','#pe-submit'].map(s=>document.querySelector(s)).filter(e=>e&&e.getBoundingClientRect().height>0).map(e=>({id:e.id,r:e.getBoundingClientRect()}));
      for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){ const x=blocks[i].r,y=blocks[j].r; if(blocks[i].r===blocks[j].r) continue; if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>2) out.overlap.push(blocks[i].id+' x '+blocks[j].id); }
      return out; },scopeSel);
    ok(r.sw&&r.inside,L+' no horizontal overflow, all controls inside the screen'); ok(r.small.length===0,L+' all buttons/inputs >= 44px '+JSON.stringify(r.small.slice(0,3))); ok(r.occl.length===0,L+' nothing covered by another element '+JSON.stringify(r.occl.slice(0,3))); ok(r.overlap.length===0,L+' no overlapping blocks (calc / photo button / previews / buttons) '+JSON.stringify(r.overlap.slice(0,3)));
  };
  const card=(pg,name)=>pg.locator('#dash-content').locator('article, div.rounded-2xl, div.rounded-3xl',{hasText:name}).filter({has:pg.locator('[data-pe],.pe')}).first();

  // ===== 1. Asosiy sayt: xaridor modali (har bir telefon o'lchami, Light va Dark) =====
  for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS){
    const L=`[site ${vw} ${theme}]`; const d=await deal(5000,3000); const amount=d.payment.amount.toString();
    const pg=await open_(vw,vh,{theme,phone:d.market.phone});
    await pg.evaluate(()=>openDashboard('shipments')); await pg.waitForSelector('[data-pe="open"]',{timeout:12000});
    ok(await pg.locator('[data-pe="open"]').count()===1&&/qabul pin-kodingiz/i.test(await pg.locator('#dash-content').innerText()),L+' market card: "⚠️ Qisman qabul qilish / Muammo bor" next to the PIN box');
    await pg.click('[data-pe="open"]'); await pg.waitForSelector('#pe-qty',{timeout:8000}); await pg.waitForTimeout(300);
    const m=await pg.evaluate(()=>({open:document.getElementById('wh-modal').classList.contains('open'),total:document.getElementById('pe-total').textContent,fermer:document.getElementById('pe-fermer').textContent,refund:document.getElementById('pe-refund').textContent,cap:document.getElementById('pe-photos').getAttribute('capture'),acc:document.getElementById('pe-photos').accept,multi:document.getElementById('pe-photos').multiple,reasons:[...document.querySelectorAll('#pe-reason option')].map(o=>o.value),pinPh:document.getElementById('pe-pin').placeholder}));
    ok(m.open&&/5\s?000/.test(m.total.replace(/ /g,' ')),L+' modal opens and shows the total order quantity ('+m.total+')'); ok(/—/.test(m.fermer)&&/—/.test(m.refund),L+' calculation empty until a quantity is typed');
    ok(m.cap==='environment'&&m.acc==='image/*'&&m.multi===true,L+' photo input: accept=image/*, capture=environment, multiple (opens the phone camera)'); ok(m.reasons.join()==='DAMAGED_IN_TRANSIT,LOW_QUALITY,SHORTAGE',L+' reasons: damaged in transit / low quality / shortage');
    // real vaqtdagi hisob
    for(const acc of [4600,2500,0,4999.5]){ await pg.fill('#pe-qty',String(acc)); await pg.waitForTimeout(120); const t=await pg.evaluate(()=>({f:document.getElementById('pe-fermer').lastChild.textContent,r:document.getElementById('pe-refund').lastChild.textContent,x:document.getElementById('pe-rej').lastChild.textContent}));
      const e=calc(amount,5000,acc); const fe=num(t.f), re=num(t.r); const dec=(v)=>v; const toNum=(txt)=>BigInt(Math.round(Number(String(txt).replace(/ /g,' ').replace(/\s/g,'').replace(',','.').replace(/[^\d.]/g,''))*100));
      ok(toNum(t.f)===e.fermer&&toNum(t.r)===e.refund,L+` live calc for ${acc} kg: farmer ${t.f.trim()}, refund ${t.r.trim()} (exact to the tiyin)`); ok(toNum(t.f)+toNum(t.r)===BigInt(Math.round(Number(amount)*100)),L+` farmer + refund = total goods amount for ${acc} kg`); }
    await pg.fill('#pe-qty','4600'); const sv=await pg.evaluate(()=>document.getElementById('pe-range').value); ok(Number(sv)===4600,L+' slider follows the input'); await pg.evaluate(()=>{const r=document.getElementById('pe-range'); r.value='4000'; r.dispatchEvent(new Event('input',{bubbles:true}));}); ok(await pg.inputValue('#pe-qty')==='4000',L+' input follows the slider');
    await pg.fill('#pe-qty','4600'); ok(await pg.locator('#pe-hold').isVisible(),L+' damaged-in-transit shows the 15% driver holdback note'); await pg.selectOption('#pe-reason','LOW_QUALITY'); ok(!(await pg.locator('#pe-hold').isVisible()),L+' no holdback for other reasons'); await pg.selectOption('#pe-reason','DAMAGED_IN_TRANSIT');
    // foto: oldindan ko'rish va olib tashlash
    await pg.setInputFiles('#pe-photos',[{name:'a.png',mimeType:'image/png',buffer:PNG},{name:'b.png',mimeType:'image/png',buffer:PNG}]); await pg.waitForTimeout(250);
    ok(await pg.locator('#pe-previews .pe-prev').count()===2&&/2/.test(await pg.locator('#pe-photo-count').innerText()),L+' photo previews appear (2 photos)'); await pg.locator('.pe-prev-x').first().click(); ok(await pg.locator('#pe-previews .pe-prev').count()===1,L+' a photo can be removed');
    await pg.fill('#pe-comment','Yashiklar ezilgan'); await layout(pg,L+' modal','#wh-modal'); await pg.screenshot({path:`pe-${vw}-${theme}-form.png`});
    // xatolar: rasmsiz / PIN
    await pg.locator('.pe-prev-x').first().click(); await pg.click('#pe-submit'); ok(/Foto-dalil majburiy/.test(await pg.locator('#pe-error').innerText()),L+' no photo -> "Foto-dalil majburiy"');
    await pg.setInputFiles('#pe-photos',[{name:'a.png',mimeType:'image/png',buffer:PNG}]); await pg.fill('#pe-pin','12'); await pg.click('#pe-submit'); ok(/4 xonali/.test(await pg.locator('#pe-error').innerText()),L+' short PIN rejected');
    const bad=d.pin==='0000'?'1111':'0000'; await pg.fill('#pe-pin',bad); await pg.click('#pe-submit'); await pg.waitForTimeout(900); ok(/noto'g'ri/i.test(await pg.locator('#pe-error').innerText())&&(await prisma.shipment.findUnique({where:{id:d.sid}})).disputeStatus==='NONE',L+' wrong PIN rejected by the server');
    await pg.fill('#pe-pin',d.pin); await pg.click('#pe-submit'); await pg.waitForTimeout(2500);
    const s=await prisma.shipment.findUnique({where:{id:d.sid}}); ok(s.disputeStatus==='PARTIAL_PROPOSED'&&Number(s.acceptedQuantity)===4600&&s.evidencePhotos.length===1&&s.rejectionReason==='DAMAGED_IN_TRANSIT',L+' request saved (4600/5000 kg, 1 photo, reason)');
    ok(await pg.evaluate(()=>!document.getElementById('wh-modal').classList.contains('open')),L+' modal closed after sending'); await pg.waitForSelector('.pe-status[data-state="PARTIAL_PROPOSED"]',{timeout:8000});
    ok(/Fermer javobi kutilmoqda/.test(await pg.locator('.pe-status').first().innerText()),L+' market now sees "waiting for the farmer"'); ok(await pg.locator('[data-pe="open"]').count()===0,L+' partial button is gone once a request exists');
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close();
  }

  // ===== 2. Asosiy sayt: fermer — foto-dalil, lightbox, Roziman / E'tiroz =====
  for(const theme of ['light','dark']) for(const [vw,vh] of [[360,740],[430,932]]){
    const L=`[site farmer ${vw} ${theme}]`; const d=await deal(4000,2500); await propose(d,3600,'LOW_QUALITY');
    const pg=await open_(vw,vh,{theme,phone:d.farmer.phone}); await pg.evaluate(()=>openDashboard('shipments')); await pg.waitForSelector('.pe-status[data-state="PARTIAL_PROPOSED"]',{timeout:12000});
    const st=await pg.evaluate(()=>{const e=document.querySelector('.pe-status'); const b=e.querySelector('.pe-banner'); return {txt:e.innerText,banner:getComputedStyle(b).backgroundColor,thumbs:e.querySelectorAll('.pe-thumb').length,conf:!!e.querySelector('[data-pe=confirm]'),disp:!!e.querySelector('[data-pe=dispute]')};});
    ok(/Xaridor yukni qisman qabul qildi/.test(st.txt)&&/Yashiklar ezilgan/.test(st.txt),L+' yellow/gold banner "Xaridor yukni qisman qabul qildi" with the buyer comment'); ok(theme==='light'?st.banner==='rgb(253, 240, 200)':/rgba\(251, 191, 36/.test(st.banner),L+' banner is gold in this theme ('+st.banner+')');
    ok(st.thumbs===2&&st.conf&&st.disp,L+' 2 evidence thumbnails + "Roziman" and "E\'tiroz" buttons');
    const amount=d.payment.amount; const e=calc(amount.toString(),4000,3600); const fe=await pg.locator('.pe-status .pe-kv-green .pe-kv-v').first().innerText(); ok(BigInt(Math.round(Number(fe.replace(/ /g,' ').replace(/\s/g,'').replace(',','.').replace(/[^\d.]/g,''))*100))===e.fermer,L+' farmer payout shown exactly ('+fe.trim()+')');
    await pg.locator('.pe-thumb').first().click(); await pg.waitForSelector('.pe-lb'); ok(await pg.evaluate(()=>/\/uploads\/evidence\//.test(document.querySelector('.pe-lb-img').src)&&/1 \/ 2/.test(document.querySelector('.pe-lb-cnt').textContent)),L+' lightbox opens the full-size evidence'); await pg.click('.pe-lb-btn >> nth=1'); ok(/2 \/ 2/.test(await pg.locator('.pe-lb-cnt').innerText()),L+' lightbox next'); await pg.keyboard.press('Escape'); ok(await pg.locator('.pe-lb').count()===0,L+' Escape closes the lightbox');
    await layout(pg,L+' farmer card','.pe-status'); await pg.screenshot({path:`pe-${vw}-${theme}-farmer.png`});
    if(theme==='light'&&vw===360){ await pg.click('[data-pe="dispute"]'); await pg.waitForTimeout(200); await pg.fill('[data-pe="dispute-note"]','Rasm yukimga mos emas'); await pg.click('[data-pe="dispute-send"]'); await pg.waitForTimeout(1500);
      const s=await prisma.shipment.findUnique({where:{id:d.sid}}); ok(s.disputeStatus==='DISPUTED'&&s.partialDisputeNote==='Rasm yukimga mos emas',L+' "E\'tiroz bildirish" sends the deal to the moderator'); ok(/moderator ko'rib chiqmoqda/.test(await pg.locator('.pe-status').first().innerText()),L+' farmer sees the disputed state');
      // moderator (admin) paneli
      const aph=rnd(); await prisma.user.create({data:{phone:aph,fullName:'Admin PE',role:'ADMIN',adminRole:'SUPER_ADMIN',passwordHash:await bcrypt.hash(PW,4)}}); await pg.ctx.close();
      const ap=await open_(430,932,{theme,phone:aph}); await ap.evaluate(()=>openDashboard('pdisputes')); await ap.waitForSelector('.pe-qcard',{timeout:10000});
      const q=await ap.evaluate((sid)=>{const c=document.querySelector(`.pe-qcard[data-id="${sid}"]`); return c?{pct:c.querySelector('[data-pe=percent]').value,sum:c.querySelector('.pe-note').textContent,thumbs:c.querySelectorAll('.pe-thumb').length}:null;},d.sid);
      ok(q&&q.pct==='90'&&/Fermerga/.test(q.sum)&&q.thumbs===2,L+' moderator queue shows the dispute with photos and a percentage prefilled (90%)'); await layout(ap,L+' admin queue','.pe-queue');
      await ap.fill(`.pe-qcard[data-id="${d.sid}"] [data-pe=percent]`,'70'); await ap.waitForTimeout(150); ok(/Fermerga/.test(await ap.locator(`.pe-qcard[data-id="${d.sid}"] .pe-note`).innerText()),L+' moderator sees the live split for 70%');
      await ap.click(`.pe-qcard[data-id="${d.sid}"] [data-pe=resolve]`); await ap.waitForTimeout(2200); const r=await prisma.shipment.findUnique({where:{id:d.sid}}); const pay=await prisma.payment.findFirst({where:{bookingId:d.bookingId}});
      ok(r.status==='PARTIALLY_COMPLETED'&&r.adminFarmerPercent===70&&r.partialResolvedBy==='ADMIN'&&pay.status==='RELEASED'&&r.fermerPayout.add(r.buyerRefund).eq(amount),L+' moderator resolves at 70%: money split exactly, deal PARTIALLY_COMPLETED'); await ap.ctx.close(); continue; }
    if(theme==='dark'&&vw===360){ await pg.click('[data-pe="confirm"]'); await pg.waitForTimeout(2200); const s=await prisma.shipment.findUnique({where:{id:d.sid}}); const pay=await prisma.payment.findFirst({where:{bookingId:d.bookingId}});
      ok(s.status==='PARTIALLY_COMPLETED'&&s.partialResolvedBy==='FARMER'&&pay.status==='RELEASED'&&s.fermerPayout.eq(e.fermer/100n===0n?0:new (require(BE+'@prisma/client').Prisma.Decimal)(e.fermer.toString()).div(100)),L+' "Roziman, pulni yechish": escrow distributed at once, deal closed'); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close();
  }

  // ===== 3. Telegram Mini App (/tg-app): xaridor sheet + MainButton, fermer banner =====
  for(const [vw,vh] of VIEWPORTS) for(const theme of ['light','dark']){
    const L=`[tg-app ${vw} ${theme}]`; const d=await deal(3000,4000); const tgM=7700000+(++SEQ), tgF=tgM+1;
    await prisma.user.update({where:{id:d.market.user.id},data:{telegramChatId:String(tgM),telegramLinkedAt:new Date()}}); await prisma.user.update({where:{id:d.farmer.user.id},data:{telegramChatId:String(tgF),telegramLinkedAt:new Date()}});
    let pg=await open_(vw,vh,{theme,url:'tg-app.html',tgId:tgM}); await pg.click('#tab-deals'); await pg.waitForSelector('[data-pe="open"]',{timeout:10000});
    ok(true,L+' market sees "Qisman qabul qilish / Muammo bor" in the Deals tab'); await pg.click('[data-pe="open"]'); await pg.waitForSelector('#pe-qty',{timeout:8000});
    ok(await pg.evaluate(()=>!document.getElementById('tg-sheet').hidden&&window.__tg.back.visible&&window.__tg.main.visible&&/Qisman qabul qilish \(PIN bilan\)/.test(window.__tg.main.text)),L+' sheet + Telegram BackButton + MainButton "Qisman qabul qilish (PIN bilan)"');
    await pg.fill('#pe-qty','2700'); await pg.waitForTimeout(150); const amount=d.payment.amount.toString(); const e=calc(amount,3000,2700); const t=await pg.evaluate(()=>({f:document.getElementById('pe-fermer').lastChild.textContent,r:document.getElementById('pe-refund').lastChild.textContent}));
    const toNum=(txt)=>BigInt(Math.round(Number(String(txt).replace(/ /g,' ').replace(/\s/g,'').replace(',','.').replace(/[^\d.]/g,''))*100)); ok(toNum(t.f)===e.fermer&&toNum(t.r)===e.refund,L+' live amounts: farmer '+t.f.trim()+' / refund '+t.r.trim());
    await pg.fill('#pe-qty','2000'); await pg.waitForTimeout(100); const t2=await pg.evaluate(()=>document.getElementById('pe-fermer').lastChild.textContent); ok(toNum(t2)===calc(amount,3000,2000).fermer,L+' amounts change dynamically with the quantity');
    ok(await pg.evaluate(()=>{const f=document.getElementById('pe-photos'); return f.getAttribute('capture')==='environment'&&f.accept==='image/*'&&f.multiple;}),L+' camera input inside the Mini App');
    await pg.setInputFiles('#pe-photos',[{name:'a.png',mimeType:'image/png',buffer:PNG},{name:'b.png',mimeType:'image/png',buffer:PNG}]); await pg.fill('#pe-pin',d.pin); await pg.fill('#pe-comment','Ezilgan'); await pg.selectOption('#pe-reason','SHORTAGE'); await pg.waitForTimeout(200);
    await layout(pg,L+' sheet','#tg-sheet-card'); if(vw===390) await pg.screenshot({path:`pe-tg-${theme}.png`});
    await pg.evaluate(()=>window.__tg.main.h.slice().forEach(f=>f())); await pg.waitForTimeout(2500);
    const s=await prisma.shipment.findUnique({where:{id:d.sid}}); ok(s.disputeStatus==='PARTIAL_PROPOSED'&&Number(s.acceptedQuantity)===2000&&s.evidencePhotos.length===2&&s.rejectionReason==='SHORTAGE',L+' MainButton sends the request (2000/3000 kg, 2 photos)');
    ok(await pg.evaluate(()=>document.getElementById('tg-sheet').hidden),L+' sheet closed'); await pg.waitForSelector('.pe-status[data-state="PARTIAL_PROPOSED"]',{timeout:8000}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close();
    // fermer (Mini App): banner + lightbox + Roziman
    pg=await open_(vw,vh,{theme,url:'tg-app.html',tgId:tgF}); await pg.click('#tab-deals'); await pg.waitForSelector('.pe-status[data-state="PARTIAL_PROPOSED"]',{timeout:10000});
    ok(/Xaridor yukni qisman qabul qildi/.test(await pg.locator('.pe-status').innerText())&&await pg.locator('.pe-thumb').count()===2,L+' farmer sees the banner + 2 photos in the Deals tab');
    await pg.locator('.pe-thumb').first().click(); await pg.waitForSelector('.pe-lb'); await pg.keyboard.press('Escape');
    await layout(pg,L+' farmer deal','#tg-view');
    if(theme==='light'&&vw===390){ await pg.click('[data-pe="confirm"]'); await pg.waitForTimeout(2500); const f=await prisma.shipment.findUnique({where:{id:d.sid}}); ok(f.status==='PARTIALLY_COMPLETED'&&f.partialResolvedBy==='FARMER',L+' farmer taps "Roziman, pulni yechish" in the Mini App: deal closed'); }
    ok(pg.errs.length===0,L+' farmer: no page errors '+pg.errs.join('|')); await pg.ctx.close();
  }
  await prisma.$disconnect(); await b.close();
})();
