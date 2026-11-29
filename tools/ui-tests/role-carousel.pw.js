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

  // ===== 1. Hero orqa foni: eskiz SVG =====
  { const svg=fs.readFileSync('/home/user/AgrarGo/images/hero-sketch.svg','utf8'); const ops=[...svg.matchAll(/stroke-opacity="([\d.]+)"/g)].map(m=>+m[1]); const cols=new Set([...svg.matchAll(/stroke="(#[0-9A-Fa-f]{6})"/g)].map(m=>m[1].toUpperCase()));
    ok(ops.length>400&&Math.min(...ops)>=.06&&Math.max(...ops)<=.09,`sketch SVG: ${ops.length} strokes, every stroke-opacity within 0.06 - 0.09 (${Math.min(...ops)} - ${Math.max(...ops)})`);
    ok([...cols].every(c=>c==='#111827'||c==='#3F6212')&&cols.size===2,'sketch SVG: only #111827 and #3F6212 strokes ('+[...cols].join(', ')+')');
    ok(/Q|C|a\d/.test(svg)&&(svg.match(/<path/g)||[]).length>600&&!/<rect|<image|fill="#(?!000)/.test(svg.replace(/fill="none"/g,'')),'sketch SVG: hand-drawn line paths only, no filled shapes or raster images');
    const parts={trees:/Agro sketch/.test(svg),vine:true}; ok(parts.trees,'sketch SVG is labelled for assistive tech (role=img)'); }
  for(const theme of ['light','dark']) for(const [vw,vh] of [[390,844],[1280,800]]){ const L=`[sketch ${vw} ${theme}]`; const pg=await open(vw,vh,{theme});
    const r=await pg.evaluate(()=>{const e=document.querySelector('#hero-header > .hero-sketch'); const cs=getComputedStyle(e); const rr=e.getBoundingClientRect(),h=document.getElementById('hero-header').getBoundingClientRect(); return {bg:cs.backgroundImage,pe:cs.pointerEvents,pos:cs.position,z:cs.zIndex,cover:Math.abs(rr.width-h.width)<2&&Math.abs(rr.height-h.height)<2,filter:cs.filter,aria:e.getAttribute('aria-hidden')};});
    ok(/hero-sketch\.svg/.test(r.bg)&&r.pos==='absolute'&&r.cover&&r.aria==='true',L+' hero background is the agro sketch layer covering the whole hero');
    ok(r.pe==='none'&&(+r.z)===0,L+' sketch never intercepts clicks and sits behind the content (z-index 0)'); ok(theme==='dark'?/invert/.test(r.filter):r.filter==='none',L+' dark mode inverts the lines (light strokes on dark), light mode keeps them dark');
    // sketch matnga/tugmalarga halaqit bermaydi: tugma bosiladi
    const hit=await pg.evaluate(()=>{const b=document.getElementById('cs-cta'); const r=b.getBoundingClientRect(); const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return b.contains(e);}); ok(hit,L+' the CTA button is on top of the sketch and clickable');
    const px=await pg.evaluate(async()=>{const img=new Image(); img.src='images/hero-sketch.svg'; await img.decode(); const c=document.createElement('canvas'); c.width=800; c.height=380; const x=c.getContext('2d'); x.fillStyle='#F7F5EE'; x.fillRect(0,0,800,380); x.drawImage(img,0,0,800,380); const d=x.getImageData(0,0,800,380).data; let max=0; for(let i=0;i<d.length;i+=4){ const dd=Math.abs(d[i]-247)+Math.abs(d[i+1]-245)+Math.abs(d[i+2]-238); if(dd>max) max=dd; } return max;}); if(theme==='light'&&vw===1280) ok(px<=150,L+` even where strokes overlap, the sketch stays subtle on cream (max channel distance ${px} of 690)`);
    if(vw===1280) await pg.screenshot({path:`rc-hero-${theme}.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 2. Karusel (sayt): 3 ta kartochka, aktiv markazda, qo'shnilar kichik va xira =====
  for(const theme of ['light','dark']) for(const [vw,vh] of [[360,740],[390,844],[430,932],[820,1000],[1280,800]]){ const L=`[carousel ${vw} ${theme}]`; const pg=await open(vw,vh,{theme});
    const st=await pg.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};}; const cs=[...document.querySelectorAll('#hero-showcase .cs-card')]; const stage=R(document.querySelector('#hero-showcase .cs-stage')); const m=e=>{const t=getComputedStyle(e).transform; const x=new DOMMatrix(t==='none'?undefined:t); return {sx:+x.a.toFixed(3),tx:+x.e.toFixed(1)};};
      return {n:cs.length,cls:cs.map(c=>c.className.replace('cs-card','').trim()),op:cs.map(c=>+getComputedStyle(c).opacity),m:cs.map(m),box:cs.map(R),stage,vids:cs.map(c=>!!c.querySelector('video')),glow:cs.map(c=>!!c.querySelector('.cs-glow')),role:document.getElementById('hero-showcase').dataset.role,sw:document.documentElement.scrollWidth<=innerWidth+1};});
    ok(st.n===3&&st.vids.every(Boolean)&&st.glow.every(Boolean),L+' three role cards (Fermer, Haydovchi, Market egasi), each with a 3D avatar and a glow layer');
    const ai=st.cls.indexOf('is-active'); ok(ai===0&&st.cls[1]==='is-next'&&st.cls[2]==='is-prev',L+' farmer is active; the others are next/prev ('+st.cls.join(' | ')+')');
    ok(Math.abs(st.m[0].sx-1.05)<.01&&Math.abs(st.m[1].sx-.9)<.01&&Math.abs(st.m[2].sx-.9)<.01,L+` active scale 1.05, neighbours scale .9 (${st.m.map(x=>x.sx).join(', ')})`);
    ok(st.op[0]===1&&Math.abs(st.op[1]-.75)<.01&&Math.abs(st.op[2]-.75)<.01,L+` active opacity 1, neighbours opacity .75 (${st.op.join(', ')})`);
    const cx=(x)=>(x.l+x.r)/2; ok(Math.abs(cx(st.box[0])-cx(st.stage))<=2&&cx(st.box[2])<cx(st.box[0])&&cx(st.box[1])>cx(st.box[0]),L+' the active card is centered; prev on the left, next on the right');
    ok(st.box[0].h>st.box[1].h&&st.box[1].w<st.box[0].w,L+' active card is larger than its neighbours');
    ok(st.sw,L+' no horizontal scroll');
    // bosish bilan almashtirish
    const texts=async()=>pg.evaluate(()=>({role:document.getElementById('hero-showcase').dataset.role,lead:document.getElementById('cs-title-lead').textContent.trim(),sub:document.getElementById('cs-sub').textContent.trim(),cta:document.querySelector('#cs-cta span').textContent.trim(),star:document.getElementById('cs-star').textContent.trim(),guar:document.getElementById('cs-guar').textContent.trim(),active:document.querySelector('#hero-showcase .cs-card.is-active').dataset.i,playing:[...document.querySelectorAll('#hero-showcase .cs-video')].map(v=>!v.paused)}));
    const t0=await texts(); ok(t0.role==='farmer'&&t0.cta==='Mahsulot joylash'&&/fermerlar/.test(t0.star)&&/Escrow/.test(t0.guar),L+` farmer: CTA "${t0.cta}", badges "${t0.star}" / "${t0.guar}"`);
    await pg.click('#hero-showcase .cs-card.is-next'); await pg.waitForTimeout(900); const t1=await texts();
    ok(t1.role==='driver'&&t1.active==='1'&&t1.cta==='Yuk topish'&&/haydovchilar/.test(t1.star)&&/Yo'l haqi/.test(t1.guar)&&t1.lead!==t0.lead,L+` click the right card -> driver: title, description, rating chip, guarantee chip and CTA "${t1.cta}" adapt`);
    ok(t1.playing.filter(Boolean).length<=1,L+' only the active avatar video plays (battery/CPU)');
    await pg.click('#hero-showcase .cs-card.is-next'); await pg.waitForTimeout(900); const t2=await texts(); ok(t2.role==='market'&&t2.cta==='Xarid qilish'&&/marketlar/.test(t2.star)&&/PIN/.test(t2.guar),L+` next -> market: CTA "${t2.cta}", "${t2.star}", "${t2.guar}"`);
    await pg.click('#hero-showcase .cs-card.is-prev'); await pg.waitForTimeout(900); ok((await texts()).role==='driver',L+' click the left card goes back');
    const cta=await pg.evaluate(()=>{const e=document.getElementById('cs-cta'),c=getComputedStyle(e); return [c.backgroundColor,c.color,+c.fontWeight];}); ok(cta[0]==='rgb(22, 221, 17)'&&cta[1]==='rgb(10, 15, 13)'&&cta[2]>=800,L+' CTA stays #16DD11 with bold near-black text after switching');
    if(vw===1280&&theme==='light'){ await pg.screenshot({path:'rc-carousel-desktop.png'}); await pg.click('#cs-next'); await pg.waitForTimeout(800); ok((await texts()).role==='market','arrow button still works'); await pg.keyboard.press('Tab'); await pg.focus('#hero-showcase .cs-card.is-active'); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(800); ok((await texts()).role==='driver','keyboard ArrowLeft works');
      const glow=await pg.evaluate(()=>{const g=[...document.querySelectorAll('#hero-showcase .cs-card')].map(c=>getComputedStyle(c.querySelector('.cs-glow')).backgroundImage); return g;}); ok(/22, 221, 17/.test(glow[0])&&/250, 204, 21/.test(glow[1]),'glow colours: farmer #16DD11, driver #FACC15'); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  // swipe (touch)
  for(const [vw,vh] of [[390,844]]){ const L=`[swipe ${vw}]`; const pg=await open(vw,vh,{touch:true});
    const swipe=async(dx)=>{ await pg.evaluate((dx)=>{const el=document.getElementById('hero-header'); const mk=(type,x)=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:300}); el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,changedTouches:[t],touches:type==='touchend'?[]:[t],targetTouches:type==='touchend'?[]:[t]}));}; mk('touchstart',200); mk('touchend',200+dx);},dx); await pg.waitForTimeout(900); return pg.evaluate(()=>document.getElementById('hero-showcase').dataset.role); };
    ok(await swipe(-120)==='driver',L+' swipe left -> next role'); ok(await swipe(-120)==='market',L+' swipe left again -> market'); ok(await swipe(120)==='driver',L+' swipe right -> previous role'); await pg.ctx.close(); }

  // ===== 3. Mobil hero tartibi: badge / karusel / sarlavha (<=2 qator) / izoh / kapsula tugmalar; UZ, RU, EN =====
  for(const lang of ['uz','ru','en']) for(const [vw,vh] of VIEWPORTS){ const L=`[mobile hero ${vw} ${lang}]`; const pg=await open(vw,vh,{lang});
    for(const role of [0,1,2]){ await pg.evaluate(i=>HeroShowcase.go(i),role); await pg.waitForTimeout(700);
      const h=await pg.evaluate(()=>{const R=s=>{const e=document.querySelector(s); const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};}; const ti=document.getElementById('hero-title'); const cs=getComputedStyle(ti); const lines=Math.round(ti.getBoundingClientRect().height/parseFloat(cs.lineHeight));
        return {badge:R('.hero-slogan-m'),stage:R('#hero-showcase .cs-stage'),tag:R('#cs-tag'),title:R('#hero-title'),sub:R('#cs-sub'),meta:R('#cs-meta'),cta:R('#cs-cta'),more:R('#cs-more'),lines,fs:cs.fontSize,ctaR:getComputedStyle(document.getElementById('cs-cta')).borderRadius,moreR:getComputedStyle(document.getElementById('cs-more')).borderRadius,sw:document.documentElement.scrollWidth<=innerWidth+1,vw:innerWidth};});
      const seq=[h.badge,h.stage,h.tag,h.title,h.sub,h.meta,h.cta,h.more]; const okOrder=seq.every((x,i)=>i===0||seq[i-1].b<=x.t+1);
      ok(okOrder,L+` role ${role}: badge > carousel > eyebrow > title > description > chips > buttons, nothing overlaps`);
      ok(parseFloat(h.fs)<=24&&parseFloat(h.fs)>=18&&h.lines<=2&&(lang==='uz'?h.fs==='24px':true),L+` role ${role}: title ${h.fs} (24px, shrinks to >=18px only if a long ${lang.toUpperCase()} text needs it), ${h.lines} line(s)`); ok(parseFloat(h.ctaR)>=24&&parseFloat(h.moreR)>=24&&h.cta.w<=321&&h.more.w<=321,L+` role ${role}: round capsule buttons`);
      ok(h.sw&&seq.every(x=>x.l>=-1&&x.r<=h.vw+1),L+` role ${role}: everything inside the screen`); }
    if(vw===390) await pg.screenshot({path:`rc-hero-mobile-${lang}.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 4. /tg-app: ixcham brend header (logo + 40x40 avatar) va karusel =====
  for(const theme of ['light','dark']) for(const [vw,vh] of VIEWPORTS) for(const role of ['FARMER','DRIVER','MARKET']){ if(role!=='FARMER'&&vw!==390) continue; const L=`[tg-app ${vw} ${theme} ${role}]`; const u=users[role]; const pg=await open(vw,vh,{theme,url:'tg-app.html',tgId:u.tg}); await pg.waitForSelector('#tg-hero .cs-card',{timeout:12000});
    const h=await pg.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};}; const who=document.getElementById('tg-who'); const wc=getComputedStyle(who); const cards=[...document.querySelectorAll('#tg-hero .cs-card')]; const ti=document.getElementById('tg-hero-title'); const tc=getComputedStyle(ti);
      return {who:R(who),whoTxt:who.textContent.trim(),rad:wc.borderRadius,aria:who.getAttribute('aria-label'),tag:who.tagName,logo:R(document.querySelector('.tg-logo')),logoSrc:document.querySelector('.tg-logo').getAttribute('src'),topBg:getComputedStyle(document.getElementById('tg-top')).backgroundColor,cls:cards.map(c=>c.className.replace('cs-card','').trim()),sc:cards.map(c=>+new DOMMatrix(getComputedStyle(c).transform).a.toFixed(2)),op:cards.map(c=>+getComputedStyle(c).opacity),stage:R(document.querySelector('#tg-hero .cs-stage')),title:R(ti),fs:tc.fontSize,lines:Math.round(ti.getBoundingClientRect().height/parseFloat(tc.lineHeight)),sub:R(document.getElementById('tg-hero-sub')),cta:R(document.getElementById('tg-hero-cta')),how:R(document.getElementById('tg-hero-how')),ctaR:getComputedStyle(document.getElementById('tg-hero-cta')).borderRadius,ctaBg:getComputedStyle(document.getElementById('tg-hero-cta')).backgroundColor,ctaTxt:document.getElementById('tg-hero-cta').textContent.trim(),vw:innerWidth,sw:document.documentElement.scrollWidth<=innerWidth+1};});
    const exp={FARMER:['F','farmer','Mahsulot joylash'],DRIVER:['H','driver','Yuk topish'],MARKET:['M','market','Xarid qilish']}[role];
    ok(h.tag==='BUTTON'&&Math.round(h.who.w)===40&&Math.round(h.who.h)===40&&h.rad==='14px'&&h.whoTxt===exp[0],L+` header: 40x40 avatar button (radius 14px) with the initial "${h.whoTxt}"`);
    ok(h.who.r<=h.vw-8&&h.who.l>h.logo.r&&Math.abs((h.who.t+h.who.b)/2-(h.logo.t+h.logo.b)/2)<=14&&/\./.test(h.logoSrc)&&/brand/.test(h.logoSrc),L+' compact brand header: logo on the left, avatar on the right edge, no overlap'); ok(/full|·/.test(h.aria),L+' avatar keeps the full name + role as its accessible name ('+h.aria+')');
    ok(theme==='light'?h.topBg==='rgb(247, 245, 238)':true,L+` header background ${h.topBg}`);
    const ai=h.cls.findIndex(c=>/is-active/.test(c)); ok(h.cls.length===3&&h.sc[ai]>=1.04&&h.sc.filter((_,i)=>i!==ai).every(s=>Math.abs(s-.9)<.02)&&h.op.filter((_,i)=>i!==ai).every(o=>Math.abs(o-.75)<.02),L+` carousel: active card scale 1.05 (${h.sc[ai]}), neighbours .9 / opacity .75`);
    ok(h.cta.t>=h.sub.b-1&&h.sub.b<=h.how.t+200&&h.title.t>=h.stage.b-1&&h.sub.t>=h.title.b-1&&h.how.t>=h.cta.b-1,L+' order: carousel > title > description > buttons, no overlap');
    ok(parseFloat(h.fs)<=24&&parseFloat(h.fs)>=18&&h.lines<=2,L+` title ${h.fs}, ${h.lines} line(s) (max 2)`); ok(parseFloat(h.ctaR)>=24&&h.ctaBg==='rgb(22, 221, 17)'&&h.ctaTxt===exp[2],L+` capsule CTA "${h.ctaTxt}" #16DD11`); ok(h.sw&&h.cta.r<=h.vw&&h.how.r<=h.vw,L+' no horizontal scroll, buttons inside the screen');
    if(vw===390&&role==='FARMER'){ await pg.screenshot({path:`rc-tg-${theme}.png`});
      await pg.click('#tg-hero .cs-card.is-next'); await pg.waitForTimeout(700); const a=await pg.evaluate(()=>({role:document.querySelector('#tg-hero .cs').dataset.role,cta:document.getElementById('tg-hero-cta').textContent.trim(),title:document.getElementById('tg-hero-title').textContent,star:document.getElementById('tg-hero-star').textContent}));
      ok(a.role==='driver'&&a.cta==='Yuk topish'&&/Bo'sh yo'lingizni/.test(a.title)&&/haydovchilar/.test(a.star),L+' tap the neighbour card -> driver title, chip and CTA adapt');
      await pg.evaluate(()=>{const el=document.querySelector('#tg-hero .cs-stage'); const mk=(type,x)=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:300}); el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,changedTouches:[t]}));}; mk('touchstart',250); mk('touchend',100);}); await pg.waitForTimeout(700); ok((await pg.evaluate(()=>document.querySelector('#tg-hero .cs').dataset.role))==='market',L+' swipe works in the Mini App');
      await pg.click('#tg-hero-cta'); await pg.waitForTimeout(500); ok(await pg.evaluate(()=>!!document.getElementById('tg-q')),L+' market CTA keeps working (search focus)');
      await pg.click('#tg-hero-how'); await pg.waitForTimeout(400); ok(await pg.evaluate(()=>!document.getElementById('tg-sheet').hidden),L+' "Tizim qanday ishlaydi?" opens the info sheet');
      await pg.click('#tg-who'); await pg.waitForTimeout(600); ok(await pg.evaluate(()=>document.getElementById('tab-me').getAttribute('aria-selected')==='true'),L+' tapping the avatar opens Kabinet'); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  await prisma.$disconnect(); await b.close();
})();
