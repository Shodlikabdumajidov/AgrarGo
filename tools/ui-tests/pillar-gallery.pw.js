// "Daladan peshtaxtagacha": kengayuvchi vertikal pill-galereya + (qisqa tekshiruv) Agro-News TOP-3 va kirish eshigi
const { chromium } = require('playwright-core'); const fs=require('fs');
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1;};
const TXT={
  uz:{h2:'Daladan peshtaxtagacha',titles:["Fermer va Bog'bonlar",'Sifat va Saralash','Sovutkichli Omborlar','Ishonchli Logistika',"Market va Do'konlar","Xavfsiz To'lov (Escrow)"],infos:['Daladan yangi uzilgan hosil','Plastik yashiklarda standart qadoqlash','Zamonaviy saqlash tizimi','GPS kuzatuvdagi yuk mashinalari','Shahardagi peshtaxtalar','Kafolatlangan hisob-kitob'],stage:'Bosqich 1'},
  ru:{h2:'От поля до прилавка',titles:['Фермеры и садоводы','Качество и сортировка','Холодильные склады','Надёжная логистика','Магазины и маркеты','Безопасная оплата (Escrow)'],infos:['Свежесобранный урожай прямо с поля','Стандартная упаковка в пластиковых ящиках','Современная система хранения','Грузовики под GPS-контролем','Городские прилавки','Гарантированный расчёт'],stage:'Этап 1'},
  en:{h2:'From field to shelf',titles:['Farmers and gardeners','Quality and sorting','Cold-storage warehouses','Reliable logistics','Markets and stores','Safe payment (Escrow)'],infos:['Freshly picked harvest straight from the field','Standard packing in plastic crates','A modern storage system','Trucks under GPS tracking','City shelves','Guaranteed settlement'],stage:'Stage 1'}
};
(async()=>{
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'}); const css=fs.readFileSync('tw.css','utf8');
  const open=async(vw,vh,{theme='light',lang=null,reduced=false,touch=false,blockImg=false}={})=>{
    const ctx=await b.newContext({locale:'uz-UZ',viewport:{width:vw,height:vh},serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference',hasTouch:touch}); const pg=await ctx.newPage(); pg.errs=[]; pg.on('pageerror',e=>pg.errs.push(e.message)); pg.ctx=ctx;
    await ctx.route('https://cdn.tailwindcss.com/**',r=>r.fulfill({contentType:'application/javascript',body:"var s=document.createElement('style');s.textContent="+JSON.stringify(css)+";document.head.appendChild(s);window.tailwind=window.tailwind||{};"}));
    await ctx.route('https://unpkg.com/aos**',r=>r.fulfill({contentType:'application/javascript',body:'window.AOS={init(){}}'}));
    if(blockImg) await ctx.route('**/images/journey/**',r=>r.abort());
    await pg.addInitScript(([theme,lang])=>{ window.AGRARGO_API='http://localhost:3000'; window.tailwind=window.tailwind||{}; try{localStorage.setItem('agrargo_theme',theme); if(lang) localStorage.setItem('agrargo_lang',lang);}catch(e){} const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return String(k).startsWith('agrargo_tour_v1_')?'1':o.call(this,k);}; },[theme,lang]);
    await pg.goto('http://localhost:8080/index.html'); await pg.waitForTimeout(3000); await pg.evaluate(()=>document.getElementById('journey').scrollIntoView()); await pg.waitForTimeout(1200); return pg; };
  const snap=(pg)=>pg.evaluate(()=>{const ps=[...document.querySelectorAll('.pg-pill')]; return ps.map(p=>{const cs=getComputedStyle(p),r=p.getBoundingClientRect(),c=getComputedStyle(p.querySelector('.pg-copy')); return {open:p.classList.contains('is-open'),fg:+(+cs.flexGrow).toFixed(2),w:r.width,h:r.height,rad:cs.borderTopLeftRadius,tr:cs.transition,copy:+c.opacity,vis:c.visibility,title:p.querySelector('.pg-t').textContent,info:p.querySelector('.pg-s').textContent,badge:getComputedStyle(p.querySelector('.pg-badge')).backgroundColor,badgeTxt:p.querySelector('.pg-badge').textContent.trim()};});});

  // ===== 1. Desktop: oval kapsulalar, flex 3.5 / 0.7, hover/click bilan kengayish =====
  for(const theme of ['light','dark']) for(const [vw,vh] of [[1024,800],[1280,900],[1440,900]]){ const L=`[gallery ${vw} ${theme}]`; const pg=await open(vw,vh,{theme});
    const lay=await pg.evaluate(()=>{const g=document.querySelector('.pg').getBoundingClientRect(),h=document.querySelector('.pg-head').getBoundingClientRect(); return {n:document.querySelectorAll('.pg-pill').length,gl:g.left,gr:g.right,hr:h.right,ht:h.top,hb:h.bottom,gt:g.top,gb:g.bottom,sw:document.documentElement.scrollWidth<=innerWidth+1,h2:document.getElementById('pg-title').textContent.trim(),stack:getComputedStyle(document.getElementById('journey')).gridTemplateColumns.split(' ').length};});
    let s=await snap(pg);
    ok(lay.n===6&&s.every(p=>Math.round(p.h)===420),L+' six vertical pills, each 420px high'); ok(s.every(p=>parseFloat(p.rad)>=200||p.rad==='9999px'),L+' pill shape: border-radius 9999px ('+s[0].rad+')');
    ok(s[0].open&&s[0].fg===3.5&&s.slice(1).every(p=>!p.open&&p.fg===.7),L+' initial state: one pill expanded (flex 3.5), the other five slim (flex 0.7)'); ok(s[0].w/s[1].w>=4&&s[0].w<s[0].h,L+` expanded pill is ~${(s[0].w/s[1].w).toFixed(1)}x wider than a slim one and stays a tall oval`);
    ok(/flex/.test(s[0].tr)&&/0\.5s/.test(s[0].tr)&&/cubic-bezier\(0\.25, 1, 0\.5, 1\)/.test(s[0].tr),L+' transition: flex 0.5s cubic-bezier(0.25, 1, 0.5, 1)');
    ok(lay.h2===TXT.uz.h2&&(lay.stack===2?lay.hr<=lay.gl+2:true),L+' section title and short description sit on the left'); ok(lay.sw,L+' no horizontal scroll');
    for(const i of [3,5,1]){ await pg.hover(`.pg-pill[data-i="${i}"]`); await pg.waitForTimeout(900); s=await snap(pg);
      ok(s[i].open&&s[i].fg===3.5&&s.filter((_,k)=>k!==i).every(p=>!p.open&&p.fg===.7),L+` hover pill ${i+1}: it expands, the others shrink back`);
      ok(s[i].copy===1&&s[i].vis==='visible'&&s[i].title===TXT.uz.titles[i]&&s[i].info===TXT.uz.infos[i]&&s[i].badge==='rgb(22, 221, 17)'&&/Bosqich/.test(s[i].badgeTxt),L+` expanded pill shows "${s[i].title}", "${s[i].info}" and the #16DD11 stage badge`);
      ok(s.filter((_,k)=>k!==i).every(p=>p.copy===0),L+' slim pills show no text'); ok(s[i].w>=s[(i+1)%6].w*4,L+` width animates to ${Math.round(s[i].w)}px`); }
    await pg.click('.pg-pill[data-i="4"]'); await pg.waitForTimeout(700); ok((await snap(pg))[4].open,L+' click expands a pill');
    await pg.mouse.move(5,5); await pg.waitForTimeout(300); // sichqoncha cho'zilayotgan kapsulalar ustida turib qolmasin
    await pg.focus('.pg-pill[data-i="4"]'); await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(700); ok((await snap(pg))[5].open,L+' keyboard ArrowRight moves to the next pill'); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(150); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(700); ok((await snap(pg))[3].open,L+' keyboard ArrowLeft goes back');
    // rasmlar: yuklangan; escrow — SVG illyustratsiya
    const im=await pg.evaluate(()=>({imgs:[...document.querySelectorAll('.pg-img')].map(i=>i.complete&&i.naturalWidth>0),art:!!document.querySelector('.pg-pill[data-i="5"] svg.pg-art'),srcs:[...document.querySelectorAll('.pg-img')].map(i=>i.getAttribute('src'))}));
    ok(im.imgs.length===5&&im.imgs.every(Boolean)&&im.art,L+' 5 optimised photos loaded (images/journey/*.webp) + an SVG illustration for Escrow');
    if(vw===1280) await pg.locator('#journey').screenshot({path:`pg-desktop-${theme}.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 2. Sekin internet: rasmlar yuklanmasa ham buzilmaydi (gradient + piktogramma) =====
  { const pg=await open(1280,900,{blockImg:true}); await pg.waitForTimeout(800);
    const r=await pg.evaluate(()=>{const ps=[...document.querySelectorAll('.pg-pill')]; return {failed:[...document.querySelectorAll('.pg-img')].map(i=>i.classList.contains('is-failed')),grad:ps.map(p=>/gradient/.test(getComputedStyle(p).backgroundImage)),ico:ps.map(p=>{const s=p.querySelector('.pg-bg svg'); const r=s.getBoundingClientRect(); return r.width>20;}),txt:ps[0].querySelector('.pg-t').textContent,vis:getComputedStyle(ps[0].querySelector('.pg-copy')).opacity};});
    ok(r.failed.every(Boolean)&&r.grad.every(Boolean)&&r.ico.every(Boolean)&&r.txt===TXT.uz.titles[0]&&r.vis==='1','images blocked: every pill falls back to its brand gradient + pictogram, the text stays readable'); await pg.screenshot({path:'pg-fallback.png'}); await pg.ctx.close(); }
  // reduced motion
  { const pg=await open(1280,900,{reduced:true}); const t=await pg.evaluate(()=>getComputedStyle(document.querySelector('.pg-pill')).transitionDuration); ok(/^0s/.test(t),'prefers-reduced-motion: no expand animation ('+t+')'); await pg.hover('.pg-pill[data-i="2"]'); await pg.waitForTimeout(100); ok((await snap(pg))[2].open,'reduced motion: still expands instantly'); await pg.ctx.close(); }

  // ===== 3. Mobil (< 768px): 2 ustunli ixcham pill-kartochkalar + ma'lumot paneli =====
  for(const theme of ['light','dark']) for(const [vw,vh] of [[360,740],[390,844],[430,932],[767,900]]){ const L=`[gallery mobile ${vw} ${theme}]`; const pg=await open(vw,vh,{theme,touch:true});
    const r=await pg.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height};}; const ps=[...document.querySelectorAll('.pg-pill')]; const g=getComputedStyle(document.querySelector('.pg')); const rr=ps.map(R); let ov=0; for(let i=0;i<rr.length;i++)for(let j=i+1;j<rr.length;j++){const a=rr[i],c=rr[j]; if(Math.min(a.r,c.r)-Math.max(a.l,c.l)>1&&Math.min(a.b,c.b)-Math.max(a.t,c.t)>1) ov++;}
      return {cols:g.gridTemplateColumns.split(' ').length,minH:Math.min(...rr.map(x=>x.h)),rad:ps.map(p=>getComputedStyle(p).borderTopLeftRadius),ov,inside:rr.every(x=>x.l>=0&&x.r<=innerWidth+1),sw:document.documentElement.scrollWidth<=innerWidth+1,clip:ps.some(p=>{const t=p.querySelector('.pg-t'); return t.scrollWidth>t.clientWidth+1||t.getBoundingClientRect().right>p.getBoundingClientRect().right+1;}),info:getComputedStyle(document.getElementById('pg-info')).display,copyVis:ps.map(p=>+getComputedStyle(p.querySelector('.pg-copy')).opacity),slim:getComputedStyle(document.querySelector('.pg-s')).display};});
    ok(r.cols===2&&r.minH>=44&&r.rad.every(x=>parseFloat(x)>=40),L+` 2-column grid of compact pill cards (min height ${Math.round(r.minH)}px, fully rounded)`); ok(r.ov===0&&r.inside&&r.sw&&!r.clip,L+' no overlap, nothing clipped, no horizontal scroll'); ok(r.copyVis.every(v=>v===1),L+' every pill shows its title');
    for(const i of [3,5]){ await pg.tap(`.pg-pill[data-i="${i}"]`); await pg.waitForTimeout(600); const s=await pg.evaluate((i)=>{const p=document.querySelectorAll('.pg-pill')[i]; const f=document.getElementById('pg-info'); return {open:p.classList.contains('is-open'),n:document.querySelectorAll('.pg-pill.is-open').length,t:f.querySelector('.pg-info-t').textContent,s:f.querySelector('.pg-info-s').textContent,badge:f.querySelector('.pg-badge').textContent.trim(),bbg:getComputedStyle(f.querySelector('.pg-badge')).backgroundColor,disp:getComputedStyle(f).display,fits:(()=>{const r=f.getBoundingClientRect(); return r.left>=0&&r.right<=innerWidth+1;})()};},i);
      ok(s.open&&s.n===1&&s.t===TXT.uz.titles[i]&&s.s===TXT.uz.infos[i]&&/Bosqich/.test(s.badge)&&s.bbg==='rgb(22, 221, 17)'&&s.disp!=='none'&&s.fits,L+` tap pill ${i+1}: highlighted, info panel shows "${s.t}" with the #16DD11 badge`); }
    if(vw===390) await pg.locator('#journey').screenshot({path:`pg-mobile-${theme}.png`}); ok(pg.errs.length===0,L+' no page errors '+pg.errs.join('|')); await pg.ctx.close(); }

  // ===== 4. i18n =====
  for(const lang of ['ru','en']) for(const [vw,vh] of [[1280,900],[390,844]]){ const L=`[gallery i18n ${lang} ${vw}]`; const pg=await open(vw,vh,{lang});
    const r=await pg.evaluate(()=>({h2:document.getElementById('pg-title').textContent.trim(),badge:document.querySelector('#journey .rounded-full').textContent.trim(),titles:[...document.querySelectorAll('.pg-t')].map(e=>e.textContent),infos:[...document.querySelectorAll('.pg-s')].map(e=>e.textContent),stage:document.querySelector('.pg-pill .pg-badge').textContent.trim()}));
    ok(r.h2===TXT[lang].h2&&r.titles.join('|')===TXT[lang].titles.join('|')&&r.infos.join('|')===TXT[lang].infos.join('|')&&r.stage===TXT[lang].stage,L+' title, six stage names, short infos and stage badge are translated'); await pg.ctx.close(); }
  { const pg=await open(1280,900); await pg.evaluate(()=>I18N.setLang('en')); await pg.waitForTimeout(700); ok(await pg.evaluate(()=>document.querySelector('.pg-t').textContent)===TXT.en.titles[0],'[gallery] switching the language live re-renders the pills'); await pg.ctx.close(); }

  // ===== 5. Agro-News: TOP-3 + kirish eshigi (qisqa tekshiruv) =====
  for(const [vw,vh] of [[1280,900],[390,844]]){ const L=`[news ${vw}]`; const pg=await open(vw,vh); await pg.evaluate(()=>document.getElementById('news').scrollIntoView()); await pg.waitForTimeout(900);
    const n=await pg.evaluate(()=>({cards:document.querySelectorAll('#news-grid .nw-card').length,cols:getComputedStyle(document.getElementById('news-grid')).gridTemplateColumns.split(' ').length,bg:getComputedStyle(document.getElementById('news-all')).backgroundColor,txt:document.getElementById('news-all').textContent.trim()}));
    ok(n.cards===3&&n.cols===(vw>=768?3:1),L+` only the TOP-3 news (${n.cards}) in ${vw>=768?'one row of 3':'one column'}`); ok(n.bg==='rgb(22, 221, 17)'&&/Barcha yangiliklarni ko'rish/.test(n.txt),L+' centered #16DD11 "Barcha yangiliklarni ko\'rish" button');
    for(const sel of ['#news-all','#news-grid .nw-more']){ await pg.evaluate(()=>{closeWhModal&&closeWhModal(); closeAuthModal&&closeAuthModal();}); await pg.waitForTimeout(250); await pg.click(sel+(sel.includes('nw-more')?' >> nth=0':'')); await pg.waitForTimeout(600);
      const g=await pg.evaluate(()=>({auth:document.getElementById('auth-modal').classList.contains('open'),wh:document.getElementById('wh-modal').classList.contains('open'),msg:(document.getElementById('auth-alert')||{}).textContent||''}));
      ok(g.auth&&!g.wh&&/To'liq yangiliklar va AI tahlillarni ko'rish uchun tizimga kiring yoki ro'yxatdan o'ting/.test(g.msg),L+` guest clicking ${sel.includes('all')?'"Barcha yangiliklar"':'"Batafsil"'} opens the login / register window with the explanation`); }
    await pg.ctx.close(); }
  await b.close();
})();
