/* Page behaviour. PLAN (from build.py) holds colors, lib, days, meals, targets, progress and hero. */
{
Object.assign(C,PLAN.colors);
const $=i=>document.getElementById(i),lib=PLAN.lib;
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,now=()=>performance.now()/1000;
let live=[],paused=calm;
/* sharp canvases that match their width */
const fit=new ResizeObserver(es=>es.forEach(e=>{const c=e.target,r=Math.min(2,devicePixelRatio||1),w=Math.round(c.clientWidth*r);if(w&&c.width!==w){c.width=w;c.height=Math.round(w*250/360);c._dirty=1}}));
const seen=new IntersectionObserver(es=>es.forEach(e=>{e.target._vis=e.isIntersecting}),{rootMargin:'80px'});
function paint(c,id,sec,cam){const x=c.getContext('2d'),k=c.width/360;x.setTransform(k,0,0,k,0,0);return drawFrame(x,id,sec,undefined,cam)}
const breath=['breathe out','','breathe in'];
function tick(){
  const t=now();
  for(const s of live){const c=s.c;if(!c._vis||!c.width)continue;if(s.off!==null&&!c._dirty)continue;c._dirty=0;
    const sec=s.off!==null?s.off:t-s.t0,ph=paint(c,s.anim,sec);
    if(ph!==s.ph){s.ph=ph;const cap=EX[s.anim].cap;s.q.innerHTML=cap.length>1?esc(cap[ph])+(breath[ph]?'<i>'+breath[ph]+'</i>':''):esc(cap[0])}}
  hero(t);requestAnimationFrame(tick)
}
/* hero: two reps of each main lift in turn */
const HL=PLAN.hero,hc=$('heroc'),HCAM=[180,139,1.25];let hi=-1;
function hero(t){if(!hc._vis||!hc.width||(calm&&!hc._dirty))return;hc._dirty=0;const n=calm?0:Math.floor(t/(REPSUM*2))%HL.length;
  if(n!==hi){hi=n;$('herol').textContent=HL[n][1]}paint(hc,HL[n][0],calm?.9:t%(REPSUM*2),HCAM)}
fit.observe(hc);seen.observe(hc);

/* training days */
function setPause(s,p){if(p&&s.off===null)s.off=now()-s.t0;else if(!p&&s.off!==null){s.t0=now()-s.off;s.off=null}
  s.b.setAttribute('aria-pressed',p);s.b.setAttribute('aria-label',(p?'Play':'Pause')+' the '+s.name+' animation')}
function syncAll(){$('pauseall').textContent=paused?'Play all':'Pause all'}
const card=(it,i)=>{const e={...lib[it.ex],...it};return `<article class="ex">${e.anim?`<button type="button" class="stage" data-i="${i}"><canvas></canvas><span class="cue" aria-hidden="true"></span><span class="pz" aria-hidden="true"></span></button>`:''}
<div class="body"><div><h4>${esc(e.name)}</h4>${e.alt?`<p class="alt">${esc(e.alt)}</p>`:''}</div>
<p class="rx"><b>${esc(e.big)}</b><span>${esc(e.small)}</span></p>
<ul>${e.points.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="no"><b>Avoid</b> ${esc(e.avoid)}</p><p class="hit"><b>Works</b> ${esc(e.works)}</p>
${e.videos.length?`<div class="vids">${e.videos.map(v=>`<a href="https://www.youtube.com/shorts/${esc(v.id)}" target="_blank" rel="noopener"><span>${esc(v.label)}<small>${esc(v.by)}, YouTube Short</small></span></a>`).join('')}</div>`:''}</div></article>`};
const list=c=>c?`<div class="reset body"><h4>${esc(c.title)}</h4><ul>${c.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'';
const D=PLAN.days,days=D.map(d=>d.day),FULL={mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
$('tabs').style.gridTemplateColumns=`repeat(${D.length},minmax(0,1fr))`;
$('tabs').innerHTML=D.map(d=>`<button type="button" role="tab" id="tab-${d.day}" data-d="${d.day}" aria-controls="cards">${FULL[d.day].slice(0,3)}<small>${esc(d.tab)}</small></button>`).join('');
let cur='';
function show(k){
  const d=D.find(x=>x.day===k)||D[0];cur=d.day;
  live.forEach(s=>{fit.unobserve(s.c);seen.unobserve(s.c)});
  document.querySelectorAll('#tabs button').forEach(b=>{const on=b.dataset.d===cur;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
  $('dname').textContent=FULL[cur]+'. '+d.title;$('dnote').textContent=d.note||'';
  $('cards').innerHTML=d.items.map(card).join('')+list(d.checklist);
  live=[...document.querySelectorAll('.stage')].map((b,i)=>{const it={...lib[d.items[b.dataset.i].ex],...d.items[b.dataset.i]};
    const s={b,anim:it.anim,name:it.name,c:b.firstChild,q:b.children[1],t0:now()-i*.55,off:paused?.9:null,ph:-1};
    s.c._dirty=1;setPause(s,paused);b.onclick=()=>{setPause(s,s.off===null);s.c._dirty=1};fit.observe(s.c);seen.observe(s.c);return s});
}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){show(b.dataset.d);try{history.replaceState(null,'','#'+cur)}catch(x){}
  if($('tabs').getBoundingClientRect().top<2)$('train').querySelector('.dhead').scrollIntoView({block:'start'})}});
$('tabs').addEventListener('keydown',e=>{const s={ArrowRight:1,ArrowLeft:-1}[e.key];if(!s)return;show(days[(days.indexOf(cur)+s+days.length)%days.length]);$('tab-'+cur).focus()});
$('pauseall').onclick=()=>{paused=!paused;live.forEach(s=>{setPause(s,paused);s.c._dirty=1});syncAll()};
const hash=()=>location.hash.slice(1),today=Object.keys(FULL)[(new Date().getDay()+6)%7];
show(days.includes(hash())?hash():today);syncAll();
if(days.includes(hash()))$('train').scrollIntoView();
addEventListener('hashchange',()=>{if(days.includes(hash())&&hash()!==cur){show(hash());$('train').scrollIntoView()}});
requestAnimationFrame(tick);

/* meals: tap an option and the day's total updates */
if($('meals')){
  const M=PLAN.meals,T=PLAN.targets,pick=M.map(()=>0);
  $('meals').innerHTML=M.map((m,i)=>`<div class="meal" role="radiogroup" aria-label="${esc(m.name)}" style="--n:${m.options.length}"><div><h3>${esc(m.name)}</h3><p>${esc(m.about)}</p></div>${m.options.map((o,k)=>`<button type="button" class="opt${m.options.length<2?' only':''}" role="radio" data-m="${i}" data-o="${k}" aria-checked="${!k}"><strong>${esc(o.name)}</strong><ul>${o.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><span class="m">${o.kcal} kcal: ${o.p} g protein, ${o.c} g carbs, ${o.f} g fat</span></button>`).join('')}</div>`).join('');
  const total=()=>{const s=k=>M.reduce((a,m,i)=>a+m.options[pick[i]][k],0),n=x=>x.toLocaleString('en-IN'),[lo,hi2]=T.kcal;
    $('tot').innerHTML=[['kcal',s('kcal'),(lo+hi2)/2,`of ${n(lo)}–${n(hi2)} kcal`],['g protein',s('p'),T.protein,`of ${T.protein} g`],['g carbs',s('c'),T.carbs,`of ${T.carbs} g`],['g fat',s('f'),T.fat,T.fatIsCap?`cap ${T.fat} g`:`of ${T.fat} g`]].map(r=>`<div><b>${n(r[1])} ${r[0]}</b><div class="tr"><i style="width:${Math.min(100,r[1]/r[2]*100)}%"></i></div><span>${r[3]}</span></div>`).join('')};
  $('meals').addEventListener('click',e=>{const b=e.target.closest('.opt');if(!b)return;const i=+b.dataset.m;pick[i]=+b.dataset.o;b.parentNode.querySelectorAll('.opt').forEach(o=>o.setAttribute('aria-checked',o===b));total()});
  total();
}
/* on-pace weight chart, or plain check-in dots when there is no weight target */
const ch=$('chart');
if(ch){
  const P=PLAN.progress,N=P.weeks,wk=[];for(let w=0;w<=N;w+=P.every)wk.push(w);
  const has=P.start&&P.target,mid=has?(P.target[0]+P.target[1])/2:0,v=w=>P.start+(mid-P.start)*w/N,top=Math.max(P.start||0,mid),gap=Math.abs(P.start-mid)||1;
  const draw=()=>{const W=ch.clientWidth;if(!W)return;const h=has?270:120,l=22,r=30,X=w=>l+(W-l-r)*w/N,Y=w=>has?40+(top-v(w))/gap*136:50,base=has?236:86;
    ch.setAttribute('viewBox',`0 0 ${W} ${h}`);ch.style.height=h+'px';
    ch.innerHTML=`<rect x="0" y="${base}" width="${W}" height="3"/>`+wk.map(w=>`<rect x="${X(w)-1}" y="${Y(w)}" width="2" height="${base-Y(w)}" opacity=".28"/>`).join('')
    +`<path d="M${X(0)} ${Y(0)}L${X(N)} ${Y(N)}" stroke="#0A0A0A" stroke-width="6" fill="none"/>`
    +wk.map(w=>`<circle cx="${X(w)}" cy="${Y(w)}" r="${w===N?11:8}" fill="#fff" stroke="#0A0A0A" stroke-width="4"/>${has?`<text x="${X(w)}" y="${Y(w)-19}" text-anchor="middle" font-family="Anton,Impact,sans-serif" font-size="${W<420?15:19}">${w===N?P.target.join('–'):v(w).toFixed(w?1:Number.isInteger(P.start)?0:1)}</text>`:''}<text x="${X(w)}" y="${base+24}" text-anchor="${w?'middle':'start'}" ${w?'':'dx="-14"'} font-family="Inter,sans-serif" font-weight="600" font-size="14">${w?w:'Week 0'}</text>`).join('')};
  const chartRO=new ResizeObserver(draw);chartRO.observe(ch);
}
}
