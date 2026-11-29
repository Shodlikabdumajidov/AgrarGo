// 3D personajlar karuseli (Hero va /tg-app) + hero orqa foni (agro eskiz) + tg-app avatar header
const BE='/home/user/AgrarGo/backend/node_modules/'; const { PrismaClient } = require(BE+'@prisma/client');
const { chromium } = require('playwright-core'); const fs=require('fs'); const crypto=require('crypto');
const API='http://localhost:3000'; const PW='parol1234'; const BOT='1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const rnd=()=>'+99890'+String(Math.floor(1000000+Math.random()*8999999));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
const call=async(path,body)=>{const r=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json();};
const signInit=(user)=>{const f={auth_date:String(Math.floor(Date.now()/1000)),query_id:'AAH1',user:JSON.stringify(user)}; const pairs=Object.entries(f).map(([k,v])=>`${k}=${v}`).sort(); const secret=crypto.createHmac('sha256','WebAppData').update(BOT).digest(); const hash=crypto.createHmac('sha256',secret).update(pairs.join('\n')).digest('hex'); const p=new URLSearchParams(f); p.set('hash',hash); return p.toString();};
const VIEWPORTS=[[360,740],[390,844],[430,932]];
(async()=>{
  const prisma=new PrismaClient();
  const mk=async(kind,body)=>{ const r=await call('/auth/'+kind+'/register',body); if(!r.accessToken) throw new Error(JSON.stringify(r)); await prisma.user.update({where:{id:r.user.id},data:{telegramChatId:String(7000000+Math.floor(Math.random()*999999)),telegramLinkedAt:new Date()}}); return {...r,phone:body.phone,tg:Number((await prisma.user.findUnique({where:{id:r.user.id}})).telegramChatId)}; };
  const users={ FARMER:await mk('farmer',{phone:rnd(),password:PW,fullName:'Sardor Fermerov',farmName:'Agro RC',region:'Samarqand',district:'Siyob',address:'Dehqon 5'}),
    DRIVER:await mk('driver',{phone:rnd(),password:PW,fullName:'Hamid Haydov',vehicleType:'Isuzu',plateNumber:'01A'+(100+Math.floor(Math.random()*800))+'RC',capacityKg:30000,region:'Samarqand'}),
    MARKET:await mk('market',{phone:rnd(),password:PW,fullName:'Mirzo Marketov',companyName:'Mkt RC',region:'Toshkent shahri',district:'Chilonzor',address:'Bunyodkor 12'}) };
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8');
  const open=async(vw,vh,{theme='light',lang=null,url='index.html',tgId=null,touch=false}={})=>{
    const ctx=await b.newContext({locale:'uz-UZ',viewport:{width:vw,height:vh},serviceWorkers:'block',hasTouch:touch}); const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.ctx=ctx;
    await ctx.route('https://telegram.org/**',r=>r.fulfill({contentType:'application/javascript',body:''}));
    await ctx.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await ctx.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    const init=tgId?signInit({id:tgId,first_name:'T'}):'';
    await pg.addInitScript(([theme,lang,init,tg])=>{ window.AGRARGO_API='http://localhost:3000'; window.tailwind=window.tailwind||{}; try{ if(!tg){localStorage.setItem('agrargo_theme',theme);} else if(theme==='dark') localStorage.setItem('tg_theme','dark'); if(lang) localStorage.setItem('agrargo_lang',lang);}catch(e){} const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return String(k).startsWith('agrargo_tour_v1_')?'1':o.call(this,k);};
      if(tg){ window.Telegram={WebApp:{initData:init,colorScheme:'dark',ready(){},expand(){},setHeaderColor(){},setBackgroundColor(){},MainButton:{setParams(){},onClick(){},offClick(){},show(){},hide(){},showProgress(){},hideProgress(){}},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{notificationOccurred(){}}}}; } },[theme,lang,init,!!tgId]);
    await pg.goto('http://localhost:8080/'+url); await pg.waitForTimeout(url==='index.html'?3300:2200); return pg; };
  const overlap=(a,c)=>Math.min(a.r,c.r)-Math.max(a.l,c.l)>1&&Math.min(a.b,c.b)-Math.max(a.t,c.t)>1;

  // ===== 1. Orqa fon: eskiz chizmalar butunlay olib tashlangan — toza #F7F5EE =====
  ok(!fs.existsSync('/home/user/AgrarGo/images/hero-sketch.svg')&&!fs.existsSync('/home/user/AgrarGo/tools/make-hero-sketch.py'),'sketch-art files are deleted (hero-sketch.svg, generator script)');
  ok(!/hero-sketch/.test(fs.readFileSync('/home/user/AgrarGo/index.html','utf8')+fs.readFileSync('/home/user/AgrarGo/css/hero-showcase.css','utf8')+fs.readFileSync('/home/user/AgrarGo/css/brand.css','utf8')+fs.readFileSync('/home/user/AgrarGo/sw.js','utf8')),'no reference to the sketch layer is left in HTML, CSS or the service worker');
  for(const theme of ['light','dark']) for(const [vw,vh] of [[390,844],[1280,800]]){ const L=`[background ${vw} ${theme}]`; const pg=await open(vw,vh,{theme});
    const r=await pg.evaluate(()=>{const h=document.getElementById('hero-header'); const imgs=[...h.querySelectorAll('*')].concat([h]).map(e=>getComputedStyle(e).backgroundImage).filter(x=>x!=='none'&&!/gradient/.test(x)); return {layer:!!h.querySelector('.hero-sketch'),imgs,bg:getComputedStyle(document.body).backgroundColor,hbg:getComputedStyle(h).backgroundColor};});
    ok(!r.layer&&r.imgs.length===0,L+' no drawn trees / buildings / fields: the hero has no background image at all ('+r.imgs.join(',')+')');
    if(theme==='light') ok(/rgb\(24[0-9], 24[0-9], 2[34][0-9]\)|rgba\(0, 0, 0, 0\)/.test(r.hbg),L+' the hero sits on the plain cream page background ('+r.hbg+')');
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 2. Desktop (>= 768px): klassik ikki ustun — bitta aktiv personaj, ramkasiz, fon ustida; karusel yo'q =====
  for(const theme of ['light','dark']) for(const [vw,vh] of [[768,1024],[1024,800],[1280,800]]){ const L=`[desktop ${vw} ${theme}]`; const pg=await open(vw,vh,{theme});
    const st=await pg.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};};
      const cards=[...document.querySelectorAll('#hero-showcase .cs-card')]; const vids=[...document.querySelectorAll('#hero-showcase .cs-video')]; const vis=vids.filter(v=>+getComputedStyle(v).opacity>.5);
      const title=R(document.getElementById('hero-title')); const stage=R(document.querySelector('#hero-showcase .cs-stage')); const act=vis[0]?R(vis[0]):null;
      return {cardDisplay:[...new Set(cards.map(c=>getComputedStyle(c).display))],cardsFramed:cards.some(c=>{const cs=getComputedStyle(c); return cs.boxShadow!=='none'||parseFloat(cs.borderTopWidth)>0||(cs.backgroundColor!=='rgba(0, 0, 0, 0)'&&cs.display!=='contents');}),visible:vis.length,scales:vids.map(v=>+new DOMMatrix(getComputedStyle(v).transform==='none'?undefined:getComputedStyle(v).transform).a.toFixed(2)),stage,title,act,ctrl:getComputedStyle(document.querySelector('#hero-showcase .cs-ctrl')).display,chips:!!document.getElementById('cs-meta'),ghost:getComputedStyle(document.getElementById('cs-more')).display,sw:document.documentElement.scrollWidth<=innerWidth+1,role:document.getElementById('hero-showcase').dataset.role};});
    ok(st.cardDisplay.length===1&&st.cardDisplay[0]==='contents'&&!st.cardsFramed,L+' the 3-card carousel is gone: card shells are transparent wrappers, no frame, shadow or background');
    ok(st.visible===1&&st.act&&st.act.b<=st.stage.b+2,L+' exactly ONE character is visible (the active role), standing directly on the page background');
    ok(st.stage.r<=st.title.l+1,L+' classic two columns: character on the left, text on the right'); ok(Math.abs(st.stage.w/st.stage.h-0.75)<0.02||vw<1024,L+' character stage keeps the classic 3:4 proportion');
    ok(!st.chips,L+' no trust badges ("Oylik TOP-3 ..." / "... kafolatlangan") in the hero'); ok(st.ghost==='none',L+' classic single CTA (the second capsule is a mobile-only button)'); ok(st.sw,L+' no horizontal scroll');
    if(vw>=1024) ok(st.ctrl!=='none',L+' classic arrows + dots are back');
    // rol almashtirish (o'qlar/nuqtalar/klaviatura): matn va CTA moslashadi
    const pick=async()=>pg.evaluate(()=>({role:document.getElementById('hero-showcase').dataset.role,cta:document.querySelector('#cs-cta span').textContent.trim(),lead:document.getElementById('cs-title-lead').textContent.trim(),vis:[...document.querySelectorAll('#hero-showcase .cs-video')].map(v=>+getComputedStyle(v).opacity>.5)}));
    await pg.evaluate(()=>HeroShowcase.go(1)); await pg.waitForTimeout(1000); const d=await pick(); ok(d.role==='driver'&&d.cta==='Yuk topish'&&d.vis.filter(Boolean).length===1&&d.vis[1],L+' switching role: only the driver is visible, CTA "Yuk topish"');
    await pg.evaluate(()=>HeroShowcase.go(2)); await pg.waitForTimeout(1000); const m=await pick(); ok(m.role==='market'&&m.cta==='Xarid qilish'&&m.vis.filter(Boolean).length===1&&m.vis[2],L+' market: only the market owner is visible, CTA "Xarid qilish"');
    const cta=await pg.evaluate(()=>{const c=getComputedStyle(document.getElementById('cs-cta')); return [c.backgroundColor,c.color,+c.fontWeight];}); ok(cta[0]==='rgb(22, 221, 17)'&&cta[1]==='rgb(10, 15, 13)'&&cta[2]>=800,L+' CTA stays #16DD11 with bold near-black text');
    if(vw===1280&&theme==='light'){ await pg.screenshot({path:'rc-hero-desktop.png'}); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 3. Mobil (< 768px): ramkasiz, shaffof personajlar karuseli; nishonlar yo'q =====
  for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS){ const L=`[mobile carousel ${vw} ${theme}]`; const pg=await open(vw,vh,{theme,touch:true});
    const st=await pg.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};}; const cs=[...document.querySelectorAll('#hero-showcase .cs-card')]; const stage=R(document.querySelector('#hero-showcase .cs-stage')); const m=e=>{const t=getComputedStyle(e).transform; return +new DOMMatrix(t==='none'?undefined:t).a.toFixed(3);};
      const frame=cs.map(c=>{const k=getComputedStyle(c); const v=getComputedStyle(c.querySelector('.cs-video')); return {bg:k.backgroundColor,bgi:k.backgroundImage,bw:k.borderTopWidth,sh:k.boxShadow,br:k.borderRadius,ov:k.overflow,vsh:v.boxShadow,vf:v.filter,vbg:v.backgroundColor};});
      const blob=getComputedStyle(document.querySelector('#hero-showcase .cs-blob')).display; const glows=cs.map(c=>c.querySelector('.cs-glow')?getComputedStyle(c.querySelector('.cs-glow')).display:'none'); const before=getComputedStyle(document.getElementById('hero-header'),'::before').display;
      const vh=cs.map(c=>R(c.querySelector('.cs-video'))); const slogan=R(document.querySelector('.hero-slogan-m'));
      return {n:cs.length,cls:cs.map(c=>c.className.replace('cs-card','').trim()),sc:cs.map(m),op:cs.map(c=>+getComputedStyle(c).opacity),frame,blob,glows,before,stage,vh,slogan,chips:!!document.getElementById('cs-meta')||!!document.querySelector('.cs-chip'),sw:document.documentElement.scrollWidth<=innerWidth+1};});
    ok(st.n===3&&st.cls[0]==='is-active'&&st.cls[1]==='is-next'&&st.cls[2]==='is-prev',L+' three roles: farmer active, driver next, market prev');
    ok(Math.abs(st.sc[0]-1.1)<.01&&Math.abs(st.sc[1]-.85)<.01&&Math.abs(st.sc[2]-.85)<.01,L+` active scale 1.10, neighbours scale .85 (${st.sc.join(', ')})`);
    ok(st.op[0]===1&&Math.abs(st.op[1]-.7)<.01&&Math.abs(st.op[2]-.7)<.01,L+` active opacity 1, neighbours opacity .7 (${st.op.join(', ')})`);
    ok(st.frame.every(f=>f.bg==='rgba(0, 0, 0, 0)'&&f.bgi==='none'&&parseFloat(f.bw)===0&&f.sh==='none'&&f.vsh==='none'&&f.vbg==='rgba(0, 0, 0, 0)'&&f.ov==='visible'),L+' NO frames: transparent background, no border, no box-shadow, nothing clipped');
    ok(st.blob==='none'&&st.glows.every(g=>g==='none')&&st.before==='none'&&st.frame.every(f=>!/drop-shadow|blur/.test(f.vf)),L+' NO glow: no coloured halo behind or around the characters');
    ok(Math.round(st.stage.h)===250&&st.vh[0].h>=220&&st.vh[0].h<=252,L+` characters are large: stage ${Math.round(st.stage.h)}px, active character ${Math.round(st.vh[0].h)}px`);
    ok(st.stage.t-st.slogan.b>=12,L+' the stage is pushed down with a top margin ('+Math.round(st.stage.t-st.slogan.b)+'px below the badge row)');
    ok(!st.chips,L+' no trust-badge capsules in the hero'); ok(st.sw,L+' no horizontal scroll');
    // almashish: bosish va surish
    const texts=async()=>pg.evaluate(()=>({role:document.getElementById('hero-showcase').dataset.role,lead:document.getElementById('cs-title-lead').textContent.trim(),cta:document.querySelector('#cs-cta span').textContent.trim(),active:document.querySelector('#hero-showcase .cs-card.is-active').dataset.i}));
    await pg.click('#hero-showcase .cs-card.is-next'); await pg.waitForTimeout(900); const t1=await texts(); ok(t1.role==='driver'&&t1.cta==='Yuk topish'&&t1.active==='1',L+' tap the right character -> driver (title, text and CTA adapt)');
    await pg.click('#hero-showcase .cs-card.is-prev'); await pg.waitForTimeout(900); ok((await texts()).role==='farmer',L+' tap the left character -> back to farmer');
    const swipe=async(dx)=>{ await pg.evaluate((dx)=>{const el=document.getElementById('hero-header'); const mk=(type,x)=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:300}); el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,changedTouches:[t],touches:type==='touchend'?[]:[t],targetTouches:type==='touchend'?[]:[t]}));}; mk('touchstart',200); mk('touchend',200+dx);},dx); await pg.waitForTimeout(900); return pg.evaluate(()=>document.getElementById('hero-showcase').dataset.role); };
    ok(await swipe(-120)==='driver',L+' swipe left -> next role'); ok(await swipe(-120)==='market',L+' swipe left -> market'); ok(await swipe(120)==='driver',L+' swipe right -> previous role');
    const cta=await pg.evaluate(()=>{const c=getComputedStyle(document.getElementById('cs-cta')); return [c.backgroundColor,c.color,+c.fontWeight];}); ok(cta[0]==='rgb(22, 221, 17)'&&cta[1]==='rgb(10, 15, 13)'&&cta[2]>=800,L+' main CTA #16DD11 with bold near-black text');
    if(vw===390) await pg.screenshot({path:`rc-hero-mobile-${theme}.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  // Mobil hero tartibi: badge / personajlar / sarlavha (<=2 qator) / izoh / yashil tugma + ikkinchi tugma (nishonlarsiz); UZ, RU, EN
  for(const lang of ['uz','ru','en']) for(const [vw,vh] of VIEWPORTS){ const L=`[mobile hero ${vw} ${lang}]`; const pg=await open(vw,vh,{lang});
    for(const role of [0,1,2]){ await pg.evaluate(i=>HeroShowcase.go(i),role); await pg.waitForTimeout(700);
      const h=await pg.evaluate(()=>{const R=s=>{const e=document.querySelector(s); const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};}; const ti=document.getElementById('hero-title'); const cs=getComputedStyle(ti); const lines=Math.round(ti.getBoundingClientRect().height/parseFloat(cs.lineHeight));
        return {badge:R('.hero-slogan-m'),stage:R('#hero-showcase .cs-stage'),tag:R('#cs-tag'),title:R('#hero-title'),sub:R('#cs-sub'),cta:R('#cs-cta'),more:R('#cs-more'),lines,fs:cs.fontSize,ctaR:getComputedStyle(document.getElementById('cs-cta')).borderRadius,moreR:getComputedStyle(document.getElementById('cs-more')).borderRadius,chips:document.querySelectorAll('.cs-chip').length,sw:document.documentElement.scrollWidth<=innerWidth+1,vw:innerWidth};});
      const seq=[h.badge,h.stage,h.tag,h.title,h.sub,h.cta,h.more]; const okOrder=seq.every((x,i)=>i===0||seq[i-1].b<=x.t+1);
      ok(okOrder,L+` role ${role}: badge > characters > eyebrow > title > description > green button > second button (no badges between), nothing overlaps`);
      ok(parseFloat(h.fs)<=24&&parseFloat(h.fs)>=18&&h.lines<=2&&(lang==='uz'?h.fs==='24px':true),L+` role ${role}: title ${h.fs} (24px; shrinks to >=18px only when a long ${lang.toUpperCase()} text needs it), ${h.lines} line(s)`);
      ok(h.chips===0,L+` role ${role}: the description is followed directly by the buttons (no capsule badges)`); ok(parseFloat(h.ctaR)>=24&&parseFloat(h.moreR)>=24&&h.cta.w<=321&&h.more.w<=321,L+` role ${role}: round capsule buttons`);
      ok(h.sw&&seq.every(x=>x.l>=-1&&x.r<=h.vw+1),L+` role ${role}: everything inside the screen`); }
    if(vw===390) await pg.screenshot({path:`rc-hero-mobile-${lang}.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 4. /tg-app: ixcham brend header (logo + 40x40 avatar) va karusel =====
  for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS) for(const role of ['FARMER','DRIVER','MARKET']){ if(role!=='FARMER'&&vw!==390) continue; const L=`[tg-app ${vw} ${theme} ${role}]`; const u=users[role]; const pg=await open(vw,vh,{theme,url:'tg-app.html',tgId:u.tg}); await pg.waitForSelector('#tg-hero .cs-card',{timeout:12000});
    const h=await pg.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};}; const who=document.getElementById('tg-who'); const wc=getComputedStyle(who); const cards=[...document.querySelectorAll('#tg-hero .cs-card')]; const ti=document.getElementById('tg-hero-title'); const tc=getComputedStyle(ti);
      return {who:R(who),whoTxt:who.textContent.trim(),rad:wc.borderRadius,aria:who.getAttribute('aria-label'),tag:who.tagName,logo:R(document.querySelector('.tg-logo')),logoSrc:document.querySelector('.tg-logo').getAttribute('src'),topBg:getComputedStyle(document.getElementById('tg-top')).backgroundColor,cls:cards.map(c=>c.className.replace('cs-card','').trim()),frames:cards.map(c=>{const k=getComputedStyle(c); return {bg:k.backgroundColor,bw:k.borderTopWidth,sh:k.boxShadow};}),glow:[...document.querySelectorAll('#tg-hero .cs-glow')].filter(g=>getComputedStyle(g).display!=='none').length,chips:document.querySelectorAll('#tg-hero .cs-chip').length,sc:cards.map(c=>+new DOMMatrix(getComputedStyle(c).transform).a.toFixed(2)),op:cards.map(c=>+getComputedStyle(c).opacity),stage:R(document.querySelector('#tg-hero .cs-stage')),title:R(ti),fs:tc.fontSize,lines:Math.round(ti.getBoundingClientRect().height/parseFloat(tc.lineHeight)),sub:R(document.getElementById('tg-hero-sub')),cta:R(document.getElementById('tg-hero-cta')),how:R(document.getElementById('tg-hero-how')),ctaR:getComputedStyle(document.getElementById('tg-hero-cta')).borderRadius,ctaBg:getComputedStyle(document.getElementById('tg-hero-cta')).backgroundColor,ctaTxt:document.getElementById('tg-hero-cta').textContent.trim(),vw:innerWidth,sw:document.documentElement.scrollWidth<=innerWidth+1};});
    const exp={FARMER:['F','farmer','Mahsulot joylash'],DRIVER:['H','driver','Yuk topish'],MARKET:['M','market','Xarid qilish']}[role];
    ok(h.tag==='BUTTON'&&Math.round(h.who.w)===40&&Math.round(h.who.h)===40&&h.rad==='14px'&&h.whoTxt===exp[0],L+` header: 40x40 avatar button (radius 14px) with the initial "${h.whoTxt}"`);
    ok(h.who.r<=h.vw-8&&h.who.l>h.logo.r&&Math.abs((h.who.t+h.who.b)/2-(h.logo.t+h.logo.b)/2)<=14&&/\./.test(h.logoSrc)&&/brand/.test(h.logoSrc),L+' compact brand header: logo on the left, avatar on the right edge, no overlap'); ok(/full|·/.test(h.aria),L+' avatar keeps the full name + role as its accessible name ('+h.aria+')');
    ok(theme==='light'?h.topBg==='rgb(247, 245, 238)':true,L+` header background ${h.topBg}`);
    const ai=h.cls.findIndex(c=>/is-active/.test(c)); ok(h.cls.length===3&&Math.abs(h.sc[ai]-1.1)<.01&&h.sc.filter((_,i)=>i!==ai).every(s=>Math.abs(s-.85)<.02)&&h.op.filter((_,i)=>i!==ai).every(o=>Math.abs(o-.7)<.02),L+` characters: active scale 1.10 (${h.sc[ai]}), neighbours .85 / opacity .7`);
    ok(h.frames.every(f=>f.bg==='rgba(0, 0, 0, 0)'&&parseFloat(f.bw)===0&&f.sh==='none')&&Math.round(h.stage.h)===250&&h.glow===0&&h.chips===0,L+' frameless transparent characters (no card, border, shadow or glow), stage 250px, no badges');
    ok(h.cta.t>=h.sub.b-1&&h.sub.b<=h.how.t+200&&h.title.t>=h.stage.b-1&&h.sub.t>=h.title.b-1&&h.how.t>=h.cta.b-1,L+' order: carousel > title > description > buttons, no overlap');
    ok(parseFloat(h.fs)<=24&&parseFloat(h.fs)>=18&&h.lines<=2,L+` title ${h.fs}, ${h.lines} line(s) (max 2)`); ok(parseFloat(h.ctaR)>=24&&h.ctaBg==='rgb(22, 221, 17)'&&h.ctaTxt===exp[2],L+` capsule CTA "${h.ctaTxt}" #16DD11`); ok(h.sw&&h.cta.r<=h.vw&&h.how.r<=h.vw,L+' no horizontal scroll, buttons inside the screen');
    if(vw===390&&role==='FARMER'){ await pg.screenshot({path:`rc-tg-${theme}.png`});
      await pg.click('#tg-hero .cs-card.is-next'); await pg.waitForTimeout(700); const a=await pg.evaluate(()=>({role:document.querySelector('#tg-hero .cs').dataset.role,cta:document.getElementById('tg-hero-cta').textContent.trim(),title:document.getElementById('tg-hero-title').textContent}));
      ok(a.role==='driver'&&a.cta==='Yuk topish'&&/Bo'sh yo'lingizni/.test(a.title),L+' tap the neighbour card -> driver title, chip and CTA adapt');
      await pg.evaluate(()=>{const el=document.querySelector('#tg-hero .cs-stage'); const mk=(type,x)=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:300}); el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,changedTouches:[t]}));}; mk('touchstart',250); mk('touchend',100);}); await pg.waitForTimeout(700); ok((await pg.evaluate(()=>document.querySelector('#tg-hero .cs').dataset.role))==='market',L+' swipe works in the Mini App');
      await pg.click('#tg-hero-cta'); await pg.waitForTimeout(500); ok(await pg.evaluate(()=>!!document.getElementById('tg-q')),L+' market CTA keeps working (search focus)');
      await pg.click('#tg-hero-how'); await pg.waitForTimeout(400); ok(await pg.evaluate(()=>!document.getElementById('tg-sheet').hidden),L+' "Tizim qanday ishlaydi?" opens the info sheet');
      await pg.click('#tg-who'); await pg.waitForTimeout(600); ok(await pg.evaluate(()=>document.getElementById('tab-me').getAttribute('aria-selected')==='true'),L+' tapping the avatar opens Kabinet'); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  await prisma.$disconnect(); await b.close();
})();
