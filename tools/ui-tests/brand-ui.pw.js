// Brend palitrasi #16DD11, mobil hero, ixcham kabinet tugmasi, pill qidiruv / RU navbar, tg-app yorug' rejim va logo
const BE='/home/user/AgrarGo/backend/node_modules/'; const { PrismaClient } = require(BE+'@prisma/client'); const bcrypt = require(BE+'bcrypt');
const { chromium } = require('playwright-core'); const fs=require('fs'); const crypto=require('crypto');
const API='http://localhost:3000'; const PW='parol1234'; const BOT='1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const rnd=()=>'+99890'+String(Math.floor(1000000+Math.random()*8999999));
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
const call=async(path,body,tok,method='POST')=>{const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json();}catch(e){}return {status:r.status,body:j};};
const signInit=(user)=>{const f={auth_date:String(Math.floor(Date.now()/1000)),query_id:'AAH1',user:JSON.stringify(user)}; const pairs=Object.entries(f).map(([k,v])=>`${k}=${v}`).sort(); const secret=crypto.createHmac('sha256','WebAppData').update(BOT).digest(); const hash=crypto.createHmac('sha256',secret).update(pairs.join('\n')).digest('hex'); const p=new URLSearchParams(f); p.set('hash',hash); return p.toString();};
const SAGE=/84a99b|84a59d|132,\s*169,\s*155/i;
(async()=>{
  const prisma=new PrismaClient();
  const reg=async(kind,body)=>{ const r=await call('/auth/'+kind+'/register',body); if(!r.body.accessToken) throw new Error('register '+kind+' '+JSON.stringify(r.body)); return {token:r.body.accessToken,user:r.body.user,phone:body.phone}; };
  const users={ FARMER:await reg('farmer',{phone:rnd(),password:PW,fullName:'Sardor Fermerov',farmName:'Agro BR',region:'Samarqand',district:'Siyob',address:'Dehqon 5'}),
    MARKET:await reg('market',{phone:rnd(),password:PW,fullName:'Mirzo Marketov',companyName:'Mkt BR',region:'Toshkent shahri',district:'Chilonzor',address:'Bunyodkor 12'}),
    DRIVER:await reg('driver',{phone:rnd(),password:PW,fullName:'Hamid Haydov',vehicleType:'Isuzu',plateNumber:'01A'+(100+Math.floor(Math.random()*800))+'BR',capacityKg:30000,region:'Samarqand'}) };
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8');
  const open=async(vw,vh,{theme='light',lang=null,phone=null,url='index.html',tgId=null,tgScheme='dark'}={})=>{
    const ctx=await b.newContext({locale:'uz-UZ',viewport:{width:vw,height:vh},serviceWorkers:'block'}); const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.ctx=ctx;
    await ctx.route('https://telegram.org/**',r=>r.fulfill({contentType:'application/javascript',body:''}));
    await ctx.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);"}));
    await ctx.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    const init=tgId?signInit({id:tgId,first_name:'T'}):'';
    await pg.addInitScript(([theme,lang,init,tg,scheme])=>{ window.AGRARGO_API='http://localhost:3000'; window.tailwind=window.tailwind||{}; try{ if(!tg){localStorage.setItem('agrargo_theme',theme);} if(lang) localStorage.setItem('agrargo_lang',lang);}catch(e){} const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return String(k).startsWith('agrargo_tour_v1_')?'1':o.call(this,k);};
      if(tg){ window.__tg={main:{visible:false,h:[]},back:{visible:false,h:[]}}; window.Telegram={WebApp:{initData:init,colorScheme:scheme,ready(){},expand(){},setHeaderColor(c){window.__tg.header=c;},setBackgroundColor(){},MainButton:{setParams(){},onClick(){},offClick(){},show(){},hide(){},showProgress(){},hideProgress(){}},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{notificationOccurred(){}}}}; } },[theme,lang,init,!!tgId,tgScheme]);
    await pg.goto('http://localhost:8080/'+url); await pg.waitForTimeout(url==='index.html'?3300:1800);
    if(phone){ await pg.click('#auth-nav-btn'); await pg.fill('#login-phone',phone.slice(4)); await pg.fill('#login-password',PW); await pg.click('#login-form .auth-submit'); await pg.waitForTimeout(1800); }
    return pg; };
  const rgb=(s)=>{const m=/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s); return m?[+m[1],+m[2],+m[3]]:null;};
  const lum=(c)=>{const f=v=>{v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);}; return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2]);};
  const ratio=(a,b)=>{const x=lum(a),y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};

  // ===== 1. Palitra: sage yo'q, CTA #16DD11 + #0A0F0D, hover #12B80E =====
  { const files=['css/light.css','css/light.extra.css','css/clay.css','css/news.css','css/hero-showcase.css','css/glass-carousel.css','css/agro-store.css','css/tg-app.css','css/partial-escrow.css','css/regional-agent.css','css/brand.css','index.html','tg-app.html','js/app.js','js/tg-app.js'];
    const bad=files.filter(f=>SAGE.test(fs.readFileSync('/home/user/AgrarGo/'+f,'utf8'))); ok(bad.length===0,'no muted sage green (#84A59D / #84A99B / rgb(132,169,155)) left in any stylesheet, page or script '+bad.join(',')); }
  for(const theme of ['light','dark']){ const L=`[palette ${theme}]`; const pg=await open(1280,800,{theme});
    const c=await pg.evaluate(()=>{const e=document.getElementById('cs-cta'),cs=getComputedStyle(e); return {bg:cs.backgroundColor,col:cs.color,fw:+cs.fontWeight};});
    ok(c.bg==='rgb(22, 221, 17)'&&c.col==='rgb(10, 15, 13)'&&c.fw>=800,L+` "Mahsulot joylash" CTA: #16DD11 background, #0A0F0D bold text (${c.bg} / ${c.col} / ${c.fw})`);
    await pg.hover('#cs-cta'); await pg.waitForTimeout(300); ok(await pg.evaluate(()=>getComputedStyle(document.getElementById('cs-cta')).backgroundColor)==='rgb(18, 184, 14)',L+' CTA hover: #12B80E');
    const all=await pg.evaluate(()=>{const bad=[]; for(const e of document.querySelectorAll('body *')){ const cs=getComputedStyle(e); const s=cs.backgroundColor+'|'+cs.color+'|'+cs.borderTopColor+'|'+cs.boxShadow+'|'+cs.backgroundImage; if(/rgba?\(132, 169, 155/.test(s)) bad.push(e.tagName+'.'+String(e.className).slice(0,40)); } return bad.slice(0,5);}); ok(all.length===0,L+' no element renders the sage colour '+all.join(','));
    const cta2=await pg.evaluate(()=>{const e=document.getElementById('news-all'); const cs=getComputedStyle(e); return [cs.backgroundColor,cs.color];}); ok(cta2[0]==='rgb(22, 221, 17)'&&cta2[1]==='rgb(10, 15, 13)',L+' "Barcha yangiliklarni ko\'rish" uses the same brand CTA');
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  { const pg=await open(1280,800,{theme:'light',phone:users.FARMER.phone}); await pg.evaluate(()=>openDashboard('overview')); await pg.waitForTimeout(800);
    const t=await pg.evaluate(()=>{const e=document.querySelector('.dash-tab.active'); const cs=getComputedStyle(e); return [cs.backgroundColor,cs.color,+cs.fontWeight];}); ok(t[0]==='rgb(22, 221, 17)'&&t[1]==='rgb(10, 15, 13)'&&t[2]>=800,'active dashboard tab: #16DD11 with dark bold text ('+t.join(' / ')+')');
    const ac=await pg.evaluate(()=>{const e=document.querySelector('.auth-submit'); return e?getComputedStyle(e).backgroundColor:null;}); ok(ac==='rgb(22, 221, 17)','auth/submit buttons are brand green'); await pg.ctx.close(); }

  // ===== 2. Mobil hero: markazlashgan ustun (<768), desktop/planshetda 2 ustun saqlanadi =====
  for(const theme of ['light','dark']) for(const vw of [360,390,430,767]){ const L=`[hero ${vw} ${theme}]`; const pg=await open(vw,vw<400?740:900,{theme});
    const h=await pg.evaluate(()=>{const R=s=>{const e=document.querySelector(s); const r=e.getBoundingClientRect(); return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height};}; const g=getComputedStyle(document.querySelector('#hero-header > .grid')); const ti=getComputedStyle(document.getElementById('hero-title')), su=getComputedStyle(document.getElementById('cs-sub')), cta=getComputedStyle(document.getElementById('cs-cta')); const sub=document.getElementById('cs-sub');
      return {fd:g.flexDirection,ai:g.alignItems,disp:g.display,badge:R('.hero-slogan-m'),stage:R('.cs-stage'),title:R('#hero-title'),sub:R('#cs-sub'),cta:R('#cs-cta'),tfs:ti.fontSize,tlh:ti.lineHeight,tfw:ti.fontWeight,tcol:getComputedStyle(document.querySelector('#hero-title .hero-lead')).color,gcol:getComputedStyle(document.querySelector('#hero-title .hero-grad')).color,ta:ti.textAlign,sfs:su.fontSize,slines:Math.round(sub.getBoundingClientRect().height/parseFloat(su.lineHeight)),cbg:cta.backgroundColor,sw:document.documentElement.scrollWidth<=innerWidth+1,vw:innerWidth};});
    const cx=(r)=>(r.l+r.r)/2;
    ok(h.disp==='flex'&&h.fd==='column'&&h.ai==='center',L+' hero is a vertical centered column (flex-col items-center)');
    ok(h.badge.b<=h.stage.t+1&&h.stage.b<=h.title.t+1&&h.title.b<=h.sub.t+1&&h.sub.b<=h.cta.t+1,L+' order top to bottom: badge > 3D character > title > description > button, no overlap');
    ok(Math.round(h.stage.h)===250&&Math.abs(cx(h.stage)-h.vw/2)<=3,L+` frameless 3D characters: stage 250px high and centered (${Math.round(h.stage.h)}px)`);
    ok(h.tfs==='24px'&&Math.abs(parseFloat(h.tlh)/24-1.25)<.01&&+h.tfw===800&&h.ta==='center',L+` title 24px / 1.25 / 800 centered (${h.tfs}, ${h.tlh}, ${h.tfw})`);
    ok(theme==='light'?(h.tcol==='rgb(17, 24, 39)'&&h.gcol==='rgb(17, 24, 39)'):(h.tcol==='rgb(248, 250, 252)'),L+` title colour ${theme==='light'?'#111827':'light on dark'} (${h.tcol})`);
    ok(h.sfs==='14px'&&h.slines<=3,L+` description 14px, max 3 lines (${h.slines})`);
    ok(h.cbg==='rgb(22, 221, 17)'&&h.cta.w<=320.5&&h.cta.w>=Math.min(300,h.vw-40)&&Math.abs(cx(h.cta)-h.vw/2)<=3,L+` full-width (max-w-xs) #16DD11 button (${Math.round(h.cta.w)}px) centered`);
    ok(h.sw,L+' no horizontal scroll'); await pg.screenshot({path:`br-hero-${vw}-${theme}.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  for(const vw of [768,1024,1280]){ const L=`[hero ${vw}]`; const pg=await open(vw,900,{theme:'light'});
    const r=await pg.evaluate(()=>{const st=document.querySelector('.cs-stage').getBoundingClientRect(), t=document.getElementById('hero-title').getBoundingClientRect(); return {stageRight:st.right,titleLeft:t.left,fd:getComputedStyle(document.querySelector('#hero-header > .grid')).flexDirection};});
    ok(r.stageRight<=r.titleLeft+1&&r.fd!=='column',L+' two-column layout (character left, text right) is kept at >= 768px'); await pg.ctx.close(); }

  // ===== 3. Header: kirgan foydalanuvchi uchun ixcham 40x40 bosh harf tugmasi =====
  for(const [vw,vh] of [[360,740],[390,844],[430,932],[1280,800]]) for(const [role,exp,rt] of [['MARKET','M','М'],['FARMER','F','Ф'],['DRIVER','H','В']]){ const L=`[kabinet ${vw} ${role}]`; const pg=await open(vw,vh,{phone:users[role].phone});
    const r=await pg.evaluate(()=>{const e=document.getElementById('auth-nav-btn'); const r=e.getBoundingClientRect(),cs=getComputedStyle(e); const nr=document.getElementById('nav-right').getBoundingClientRect(); return {w:r.width,h:r.height,rad:cs.borderRadius,txt:document.getElementById('auth-nav-avatar').textContent.trim(),right:r.right,navRight:nr.right,inside:r.left>=0&&r.right<=innerWidth,label:getComputedStyle(document.getElementById('auth-nav-label')).position,aria:e.getAttribute('aria-label'),compact:e.classList.contains('is-compact'),sw:document.documentElement.scrollWidth<=innerWidth+1};});
    ok(Math.round(r.w)===40&&Math.round(r.h)===40&&r.rad==='14px'&&r.compact,L+` compact 40x40 button, border-radius 14px (${Math.round(r.w)}x${Math.round(r.h)}, ${r.rad})`);
    ok(r.txt===exp,L+` shows only one initial: "${r.txt}"`); ok(r.inside&&Math.abs(r.right-r.navRight)<=2&&r.sw,L+' sits at the right edge of the header; nothing overflows');
    ok(!!r.aria&&r.aria.length>2,L+' accessible name keeps the full user name ('+r.aria+')');
    await pg.click('#auth-nav-btn'); await pg.waitForTimeout(400); ok(await pg.evaluate(()=>document.getElementById('account-menu').classList.contains('open')),L+' click opens the cabinet menu');
    if(vw===390&&role==='MARKET'){ await pg.screenshot({path:'br-header-390.png'}); const ctr=await pg.evaluate(()=>{const e=document.getElementById('auth-nav-btn'),s=document.getElementById('auth-nav-avatar'); const a=e.getBoundingClientRect(), t=document.createRange(); t.selectNodeContents(s.firstChild); const b=t.getBoundingClientRect(); return Math.abs((b.left+b.right)/2-(a.left+a.right)/2)<=2&&Math.abs((b.top+b.bottom)/2-(a.top+a.bottom)/2)<=3;}); ok(ctr,L+' initial is centered in the square'); await pg.evaluate(()=>I18N.setLang('ru')); await pg.waitForTimeout(500); ok(await pg.evaluate(()=>document.getElementById('auth-nav-avatar').textContent.trim())===rt,L+' RU: initial follows the language ('+rt+')'); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  { const pg=await open(1280,800); const r=await pg.evaluate(()=>({txt:document.getElementById('auth-nav-label').textContent.trim(),compact:document.getElementById('auth-nav-btn').classList.contains('is-compact'),w:document.getElementById('auth-nav-btn').getBoundingClientRect().width})); ok(!r.compact&&r.txt==='Kabinetga Kirish'&&r.w>100,'logged out: the wide "Kabinetga Kirish" button is unchanged'); await pg.ctx.close(); }

  // ===== 4. RU navbar va pill qidiruv =====
  for(const lang of ['uz','ru','en']) for(const vw of [1024,1180,1280,1440]){ const L=`[navbar ${vw} ${lang}]`; const pg=await open(vw,800,{lang,phone:users.MARKET.phone});
    const r=await pg.evaluate(()=>{const R=s=>{const e=document.querySelector(s); if(!e||getComputedStyle(e).display==='none') return null; const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,w:r.width,h:r.height};}; const nav=[...document.querySelectorAll('#nav-right > *, #nav-right > div > button')].filter(e=>e.getBoundingClientRect().width>0); const btns=[...document.querySelectorAll('#main-nav button')].filter(e=>e.getBoundingClientRect().width>0); const s=document.getElementById('nav-search'); const sc=getComputedStyle(s); const box=s.firstElementChild; const bc=getComputedStyle(box); const sb=document.getElementById('market-search-btn'), sbc=getComputedStyle(sb); const sbr=sb.getBoundingClientRect();
      return {inside:btns.every(b=>{const r=b.getBoundingClientRect(); return r.left>=-1&&r.right<=innerWidth+1;}),nowrap:btns.filter(b=>b.id!=='dropdown-btn').every(b=>getComputedStyle(b).whiteSpace==='nowrap'),sw:document.documentElement.scrollWidth<=innerWidth+1,sWidth:s.getBoundingClientRect().width,smin:sc.minWidth,smax:sc.maxWidth,sflex:sc.flexGrow,rad:bc.borderRadius,ov:bc.overflow,auth:R('#auth-nav-btn'),post:R('.nav-post-ad'),sbW:sbr.width,sbH:sbr.height,sbRad:sbc.borderRadius,sbBg:sbc.backgroundColor,sbIc:getComputedStyle(sb.querySelector('i')).color,rowEq:Math.abs(document.getElementById('lang-btn').getBoundingClientRect().top-document.getElementById('auth-nav-btn').getBoundingClientRect().top)<40};});
    ok(r.inside&&r.sw&&r.nowrap,L+' every header button stays on screen, white-space: nowrap, no horizontal scroll'); ok(r.auth&&r.auth.r<=vw+1&&r.auth.w>=39,L+' the cabinet button is not squeezed out');
    ok(r.sWidth>=139&&r.sWidth<=321&&r.smin==='140px'&&r.smax==='320px'&&+r.sflex>=1,L+` search: flex 1, min 140, max 320 (${Math.round(r.sWidth)}px)`);
    ok(parseFloat(r.rad)>=999,L+' search container is a pill (border-radius 9999px)'); ok(Math.round(r.sbW)===34&&Math.round(r.sbH)===34&&parseFloat(r.sbRad)>=999,L+` magnifier button is a ${Math.round(r.sbW)}x${Math.round(r.sbH)} circle`);
    ok(r.sbBg==='rgb(250, 204, 21)'&&r.sbIc==='rgb(17, 24, 39)',L+' yellow #FACC15 magnifier with a dark icon');
    if(vw===1280){ await pg.focus('#market-search'); await pg.waitForTimeout(300); const f=await pg.evaluate(()=>getComputedStyle(document.getElementById('nav-search').firstElementChild).boxShadow); ok(/rgba\(22, 221, 17, 0\.4\)/.test(f),L+' focus-within: smooth #16DD11 ring (ring-2 /40)');
      await pg.click('#dropdown-btn'); await pg.waitForTimeout(400); const dd=await pg.evaluate(()=>{const m=document.getElementById('custom-dropdown-menu'); const r=m.getBoundingClientRect(); const el=document.elementFromPoint(r.left+r.width/2,r.top+30); return {vis:r.height>40&&getComputedStyle(m).visibility!=='hidden'&&getComputedStyle(m).opacity!=='0',hit:!!(el&&m.contains(el))};}); ok(dd.vis&&dd.hit,L+' the category dropdown still opens and is not clipped by the pill');
      await pg.screenshot({path:`br-nav-${lang}.png`}); }
    ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }
  for(const vw of [360,390,430]){ const L=`[search mobile ${vw}]`; const pg=await open(vw,800,{}); await pg.click('#nav-search-toggle'); await pg.waitForTimeout(500);
    const r=await pg.evaluate(()=>{const e=document.getElementById('market-search-btn'); const r=e.getBoundingClientRect(); const box=document.getElementById('nav-search').firstElementChild.getBoundingClientRect(); return {w:r.width,h:r.height,inside:r.right<=box.right+1&&r.left>=box.left,rad:getComputedStyle(e).borderRadius,boxRad:getComputedStyle(document.getElementById('nav-search').firstElementChild).borderRadius};});
    ok(Math.round(r.w)===34&&Math.round(r.h)===34&&r.inside&&parseFloat(r.rad)>=999&&parseFloat(r.boxRad)>=999,L+' pill search with a 34px circular magnifier inside the capsule'); await pg.ctx.close(); }

  // ===== 5. /tg-app: Telegram qora temasi e'tiborga olinmaydi — yorug' (#F7F5EE); logo ko'rinadi; qora rejim faqat Kabinetdan =====
  { const tgM=7600000+Math.floor(Math.random()*90000); await prisma.user.update({where:{id:users.MARKET.user.id},data:{telegramChatId:String(tgM),telegramLinkedAt:new Date()}});
    for(const vw of [360,390,430]){ const L=`[tg-app ${vw}]`; const pg=await open(vw,800,{url:'tg-app.html',tgId:tgM,tgScheme:'dark'}); await pg.waitForSelector('#tg-tabs .tg-tab',{timeout:12000});
      const r=await pg.evaluate(()=>({th:document.documentElement.dataset.theme,bg:getComputedStyle(document.body).backgroundColor,topBg:getComputedStyle(document.getElementById('tg-top')).backgroundColor,hdr:window.__tg.header,logo:document.querySelector('.tg-logo').getAttribute('src'),lbg:getComputedStyle(document.querySelector('.tg-logo')).backgroundColor,ls:localStorage.getItem('tg_theme')}));
      ok(r.th==='light'&&r.bg==='rgb(247, 245, 238)'&&r.topBg==='rgb(247, 245, 238)'&&r.hdr==='#F7F5EE',L+` Telegram colorScheme=dark is ignored: Light mode #F7F5EE (${r.bg})`); ok(r.ls===null,L+' nothing stored: the default stays light');
      const px=await pg.evaluate(async()=>{const img=document.querySelector('.tg-logo'); await img.decode(); const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight; const x=c.getContext('2d'); x.drawImage(img,0,0); const d=x.getImageData(0,0,c.width,c.height).data; const cnt={}; for(let i=0;i<d.length;i+=4){ if(d[i+3]<250) continue; const k=d[i]+','+d[i+1]+','+d[i+2]; cnt[k]=(cnt[k]||0)+1; } return Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,2).map(e=>e[0]);});
      ok(px[0]==='17,24,39'&&px[1]==='22,221,17',L+` logo pixels: "Agrar" #111827 and "Go" #16DD11 (${px.join(' | ')})`);
      ok(ratio([17,24,39],[247,245,238])>=14,L+' logo contrast on the cream background '+ratio([17,24,39],[247,245,238]).toFixed(1)+':1');
      if(vw===390){ await pg.screenshot({path:'br-tg-light.png'}); await pg.click('#tab-me'); await pg.waitForSelector('#tg-theme',{timeout:8000});
        ok(await pg.locator('#tg-theme .tg-seg').count()===2,L+' Kabinet: Light / Dark switch'); await pg.click('#tg-theme [data-theme="dark"]'); await pg.waitForTimeout(400);
        const d=await pg.evaluate(()=>({th:document.documentElement.dataset.theme,ls:localStorage.getItem('tg_theme'),lbg:getComputedStyle(document.querySelector('.tg-logo')).backgroundColor,bg:getComputedStyle(document.body).backgroundColor}));
        ok(d.th==='dark'&&d.ls==='dark'&&d.lbg==='rgb(247, 245, 238)',L+` the user can switch to Dark themselves; the logo stays legible on a cream pill (${d.lbg})`); await pg.screenshot({path:'br-tg-dark.png'});
        await pg.reload(); await pg.waitForSelector('#tg-tabs .tg-tab',{timeout:12000}); ok(await pg.evaluate(()=>document.documentElement.dataset.theme)==='dark',L+' the chosen Dark mode survives a reload');
        await pg.click('#tab-me'); await pg.waitForSelector('#tg-theme'); await pg.click('#tg-theme [data-theme="light"]'); await pg.waitForTimeout(300); ok(await pg.evaluate(()=>document.documentElement.dataset.theme)==='light',L+' and can go back to Light'); }
      ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); } }
  await prisma.$disconnect(); await b.close();
})();
