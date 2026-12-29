/* Movement engine for fitness-plan-page. EX = every animated movement, CAM = its camera.
   To add one, read references/adding-movements.md. */
/* ---------- Movement engine: a jointed athlete drawn on canvas ---------- */
const UA=31,FA=29,TH=46,SH=44,TO=54,RAD=Math.PI/180,FLOOR=232;
const C={bg:'#FFD400',floor:'#EDC000',frame:'#CFA500',pad:'#8A6D00',far:'#7A6000',farShort:'#F3E4A0',ink:'#121212',white:'#FFFFFF',red:'#FF2A1A',dim:'#B08C00'};
let g=null; // current 2d context

const dirDown=a=>[Math.sin(a*RAD),Math.cos(a*RAD)];     // 0 down, 90 forward, 180 up
const dirUp=a=>[Math.sin(a*RAD),-Math.cos(a*RAD)];      // 0 up, 90 forward
const mv=(p,d,l)=>[p[0]+d[0]*l,p[1]+d[1]*l];
const mix=(a,b,u)=>typeof a==='number'?a+(b-a)*u:Array.isArray(a)?a.map((v,i)=>mix(v,b[i],u)):a;
const lerpPose=(A,B,u)=>{const o={};for(const k in A)o[k]=B&&B[k]!==undefined?mix(A[k],B[k],u):A[k];return o};
function ik(a,b,l1,l2,s){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1e-6,ux=dx/d,uy=dy/d;
  const c=Math.max(Math.abs(l1-l2)+.5,Math.min((l1+l2)*.999,d));
  const x=(l1*l1-l2*l2+c*c)/(2*c),h=Math.sqrt(Math.max(0,l1*l1-x*x));
  return [[a[0]+ux*x-uy*h*s,a[1]+uy*x+ux*h*s],[a[0]+ux*c,a[1]+uy*c]];
}
/* primitives */
function capPath(a,b,ra,rb){
  const an=Math.atan2(b[1]-a[1],b[0]-a[0]),d=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-6;
  const o=Math.acos(Math.max(-1,Math.min(1,(ra-rb)/d)));
  g.beginPath();g.arc(a[0],a[1],ra,an+o,an-o,false);g.arc(b[0],b[1],rb,an-o,an+o,false);g.closePath();
}
function cap(a,b,ra,rb,f,cut){capPath(a,b,ra,rb);if(cut){g.lineWidth=cut;g.strokeStyle=C.bg;g.lineJoin='round';g.stroke()}g.fillStyle=f;g.fill()}
function dot(p,r,f){g.beginPath();g.arc(p[0],p[1],r,0,7);g.fillStyle=f;g.fill()}
function ell(p,rx,ry,rot,f){g.beginPath();g.ellipse(p[0],p[1],rx,ry,rot,0,7);g.fillStyle=f;g.fill()}
function line(a,b,w,f,capStyle){g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineWidth=w;g.strokeStyle=f;g.lineCap=capStyle||'round';g.stroke()}
function poly(pts,f,round){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fillStyle=f;if(round){g.lineWidth=round;g.lineJoin='round';g.strokeStyle=f;g.stroke()}g.fill()}
function rect(x,y,w,h,f,r){g.beginPath();g.roundRect(x,y,w,h,r||0);g.fillStyle=f;g.fill()}
function glow(k){ // muscle colour from resting to fully working
  const a=[70,16,12],b=[255,42,26];k=Math.max(0,Math.min(1,k));
  return `rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*k)).join(',')})`;
}
/* equipment */
const kit={
  floor(){rect(0,FLOOR,360,40,C.floor)},
  shadow(x,w){ell([x,FLOOR+3],w,4,0,'rgba(18,18,18,.16)')},
  plate(p,r,f){dot(p,r,f||C.ink);g.lineWidth=2;g.strokeStyle=C.bg;g.beginPath();g.arc(p[0],p[1],r*.68,0,7);g.stroke();dot(p,r*.24,C.white)},
  barEnd(p){dot(p,5,C.white);dot(p,2.4,C.ink)},
  dbEnd(p,f){dot(p,9.5,f||C.ink);dot(p,4,f?C.farShort:C.white)},
  db(p,ang,f){const d=[Math.cos(ang*RAD),Math.sin(ang*RAD)],n=[-d[1],d[0]];line(mv(p,d,-12),mv(p,d,12),3.5,f||C.white,'butt');
    for(const s of[-1,1]){const c=mv(p,d,s*13);poly([mv(mv(c,d,-4),n,-7.5),mv(mv(c,d,4),n,-7.5),mv(mv(c,d,4),n,7.5),mv(mv(c,d,-4),n,7.5)],f||C.ink,2)}},
  bench(x,y,w){rect(x+10,y+8,7,FLOOR-y-8,C.frame);rect(x+w-17,y+8,7,FLOOR-y-8,C.frame);rect(x,y,w,10,C.pad,4)},
  padLine(a,b,w){line(a,b,w||10,C.pad)},
  stack(x,u,h){h=h||206;const y=FLOOR-h;rect(x,y,5,h,C.frame);rect(x+31,y,5,h,C.frame);rect(x-3,y-4,42,8,C.frame,2);
    const top=FLOOR-78-u*26;line([x+18,y],[x+18,top],1.5,C.pad,'butt');
    for(let i=0;i<4;i++)rect(x+8,top+i*9,20,7,C.pad,1.5);for(let i=0;i<4;i++)rect(x+8,FLOOR-40+i*9,20,7,C.dim,1.5)},
  cable(a,b){line(a,b,1.8,C.ink,'butt')},
  pulley(p){dot(p,7,C.pad);dot(p,2.5,C.bg)},
};
/* ---------- side-view athlete ---------- */
function solveSide(p){
  const c=p.c||0,t1=p.t-c/2,t2=p.t+c/2,mid=mv(p.hip,dirUp(t1),TO/2),sh=mv(mid,dirUp(t2),TO/2);
  const j={hip:p.hip,mid,sh,t1,t2,head:mv(mv(sh,dirUp(t2),9),dirUp(t2+(p.n||0)),15),neck:mv(sh,dirUp(t2),6),nk:t2+(p.n||0)};
  const arm=(k,o)=>{const q=[o[0]+(p.so?p.so[0]:0),o[1]+(p.so?p.so[1]:0)],ua=p.ua||UA,fa=p.fa||FA;
    if(p['e'+k])return[q,p['e'+k],p['h'+k]];
    if(p['u'+k]!==undefined){const e=mv(q,dirDown(p['u'+k]),ua);return[q,e,mv(e,dirDown(p['f'+k]),fa)]}
    const r=ik(q,p['h'+k],ua,fa,p.es||1);return[q,r[0],r[1]]};
  const leg=(k,o)=>{if(p['th'+k]!==undefined){const kn=mv(o,dirDown(p['th'+k]),TH);return[o,kn,mv(kn,dirDown(p['s'+k]),SH)]}
    const r=ik(o,p['a'+k],TH,SH,p.ks||-1);return[o,r[0],r[1]]};
  j.aN=arm('N',sh);j.lN=leg('N',p.hip);
  const D=p.d===undefined?1:p.d,off=v=>[v[0]+5*D,v[1]-2*D];
  j.aF=(p.eF||p.uF!==undefined||p.hF)?arm('F',off(sh)):j.aN.map(off);
  j.lF=(p.thF!==undefined||p.aF)?leg('F',off(p.hip)):j.lN.map(off);
  j.ft=p.ft||0;j.ftF=p.ftF===undefined?(p.ft||0):p.ftF;j.toe=p.toe;j.toeF=p.toeF;
  return j;
}
function shoe(an,ft,toe,f){
  if(toe){const v=[toe[0]-an[0],toe[1]-an[1]],l=Math.hypot(...v)||1,d=[v[0]/l,v[1]/l];cap(mv(an,d,-4),toe,6,4.2,f);return}
  const a=ft*RAD,r=(x,y)=>[an[0]+x*Math.cos(a)-y*Math.sin(a),an[1]+x*Math.sin(a)+y*Math.cos(a)];
  cap(r(-3,2.5),r(13,4),5.4,3.8,f);
}
function drawLeg(l,near,ft,toe){
  const f=near?C.ink:C.far;
  if(near){cap(l[0],l[1],13,8.5,f,3);cap(l[1],l[2],8,4.6,f,3)}else{cap(l[0],l[1],12,8,f);cap(l[1],l[2],7.6,4.4,f)}
  const d=[l[2][0]-l[1][0],l[2][1]-l[1][1]],n=Math.hypot(...d)||1,b=[-d[1]/n,d[0]/n],m=[l[1][0]+d[0]*.3+b[0]*3,l[1][1]+d[1]*.3+b[1]*3];
  ell(m,12,6.4,Math.atan2(d[1],d[0]),f);
  if(near)cap(l[0],l[1],13,8.5,f);
  const s=[l[0][0]+(l[1][0]-l[0][0])*.46,l[0][1]+(l[1][1]-l[0][1])*.46];
  cap(l[0],s,13.4,11.8,near?C.white:C.farShort);
  shoe(l[2],ft,toe,near?C.white:C.farShort);
}
function drawArm(a,near){
  const f=near?C.ink:C.far;
  if(near){cap(a[0],a[1],9.4,6.4,f,3);cap(a[1],a[2],6.6,4.2,f,3);dot(a[0],10,f);cap(a[0],a[1],9.4,6.4,f)}
  else{cap(a[0],a[1],8.8,6.2,f);cap(a[1],a[2],6.4,4.2,f)}
  dot(a[2],5.2,f);
}
function drawTorso(j){
  const fr=[Math.cos(j.t2*RAD),Math.sin(j.t2*RAD)];
  cap(j.neck,j.head,6.5,7,C.ink);
  cap(j.hip,j.mid,13,12.5,C.ink);cap(j.mid,j.sh,12.5,14.5,C.ink);
  ell(mv(mv(j.sh,dirUp(j.t2),-9),fr,5),12,10.5,j.t2*RAD,C.ink);
  ell(j.head,10.8,12.6,j.nk*RAD,C.ink);
  const hf=[Math.cos(j.nk*RAD),Math.sin(j.nk*RAD)],hu=dirUp(j.nk); // headband + nose
  dot(mv(mv(j.head,hf,10.4),hu,-1.5),2.4,C.ink);
  g.save();g.beginPath();g.ellipse(j.head[0],j.head[1],10.8,12.6,j.nk*RAD,0,7);g.clip();
  line(mv(mv(j.head,hu,5),hf,-14),mv(mv(j.head,hu,5),hf,14),4,C.white,'butt');g.restore();
  cap(j.hip,mv(j.hip,dirUp(j.t1),7),13.4,13,C.white);
}
const along=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
function sideMuscle(j,z,k){
  const f=glow(k),fr=[Math.cos(j.t2*RAD),Math.sin(j.t2*RAD)],dn=dirUp(j.t2),T=j.t2*RAD;
  const T1=j.t1*RAD,f1=[Math.cos(T1),Math.sin(T1)];
  const seg=(l,side,s,e,o,ra,rb)=>{const d=[l[1][0]-l[0][0],l[1][1]-l[0][1]],n=Math.hypot(...d)||1,q=[d[1]/n*side*o,-d[0]/n*side*o];
    const a=along(l[0],l[1],s),b=along(l[0],l[1],e);cap([a[0]+q[0],a[1]+q[1]],[b[0]+q[0],b[1]+q[1]],ra,rb,f)};
  const Z={
    chest:()=>ell(mv(mv(j.sh,dn,-13),fr,9),7.5,13,T,f),
    lats:()=>ell(mv(mv(j.sh,dn,-22),fr,-6),6.5,15,T+.12,f),
    back:()=>ell(mv(mv(j.sh,dn,-5),fr,-8),5.5,10,T,f),
    lowback:()=>ell(mv(mv(j.hip,dirUp(j.t1),17),f1,-7),4.5,11,T1,f),
    abs:()=>{ell(mv(mv(j.mid,dirUp(j.t1),-7),f1,7),4.6,8.5,T1,f);ell(mv(mv(j.mid,dn,5),fr,7.5),4.6,7,T,f)},
    glute:()=>ell(mv(j.hip,f1,-7),7.5,9,T1,f),
    quad:()=>seg([j.lN[0],j.lN[1]],1,.5,.92,3.2,5.6,4),
    ham:()=>seg([j.lN[0],j.lN[1]],-1,.5,.92,3.6,5.2,3.6),
    calf:()=>seg([j.lN[1],j.lN[2]],-1,.14,.5,3.4,5.2,3),
    delt:()=>dot(j.aN[0],8,f),
    rear:()=>ell(mv(j.aN[0],fr,-3),6,8,T,f),
    bi:()=>seg([j.aN[0],j.aN[1]],1,.34,.84,1.8,4.4,3.6),
    tri:()=>seg([j.aN[0],j.aN[1]],-1,.3,.86,1.8,4.6,3.6),
    fore:()=>seg([j.aN[1],j.aN[2]],1,.12,.6,.6,4.4,3),
  };Z[z]&&Z[z]();
}
/* ---------- front / back-view athlete ---------- */
function solveFront(p){
  const x=p.x||180,sw=p.sw||22,j={x,sy:p.sy,hy:p.hy,head:[x+(p.hx||0),p.sy-25],arms:[],legs:[]};
  for(const s of[1,-1]){
    const S=[x+s*sw,p.sy],pick=k=>(s===-1&&p[k+'L'])||p[k],h=pick('h'),H=[x+s*h[0],h[1]],e=pick('e');
    const ua=p.ua||UA,fa=p.fa||FA;
    if(e)j.arms.push([S,[x+s*e[0],e[1]],H]);else{const r=ik(S,H,ua,fa,(p.es||-1)*s);j.arms.push([S,r[0],r[1]])}
    {const k=pick('k'),a=pick('a');j.legs.push([[x+s*10,p.hy],[x+s*k[0],k[1]],[x+s*a[0],a[1]]])}
  }
  return j;
}
function frontLeg(l,s){
  cap(l[0],l[1],12,8.6,C.ink,3);cap(l[1],l[2],8.4,4.8,C.ink,3);cap(l[0],l[1],12,8.6,C.ink);
  ell(along(l[1],l[2],.32),8.2,12,0,C.ink);
  cap(l[0],along(l[0],l[1],.5),12.4,11.6,C.white);
  cap([l[2][0],l[2][1]+2],[l[2][0]+s*4,l[2][1]+5],5.6,5,C.white);
}
function frontTorso(j,back){
  const {x,sy,hy}=j;
  j.legs.forEach((l,i)=>frontLeg(l,i?-1:1));
  poly([[x-15,sy],[x+15,sy],[x+19,sy+18],[x+10.5,hy-15],[x+9,hy],[x-9,hy],[x-10.5,hy-15],[x-19,sy+18]],C.ink,11);
  poly([[x-6,sy-10],[x+6,sy-10],[x+18,sy-1],[x-18,sy-1]],C.ink,5);
  poly([[x-9,hy-5],[x+9,hy-5],[x+10,hy+5],[x-10,hy+5]],C.white,9);
  ell(j.head,10.6,12.8,0,C.ink);
  g.save();g.beginPath();g.ellipse(j.head[0],j.head[1],10.6,12.8,0,0,7);g.clip();line([x-16,j.head[1]-5],[x+16,j.head[1]-5],4,C.white,'butt');g.restore();
}
function frontArm(a){cap(a[0],a[1],9.4,6.4,C.ink,3);cap(a[1],a[2],6.6,4.2,C.ink,3);dot(a[0],10,C.ink);cap(a[0],a[1],9.4,6.4,C.ink);dot(a[2],5.2,C.ink)}
function frontMuscle(j,z,k){
  const f=glow(k),{x,sy,hy}=j,both=fn=>{fn(1);fn(-1)},arm=(i,s,e,ra,rb,o)=>{const l=j.arms[i];cap(along(l[0],l[1],s),along(l[0],l[1],e),ra,rb,f)};
  const Z={
    chest:()=>both(s=>ell([x+s*10,sy+12],9.5,8,s*-.12,f)),
    lats:()=>both(s=>ell([x+s*13,sy+24],7,17,s*.2,f)),
    traps:()=>poly([[x,sy-9],[x+12,sy+2],[x,sy+22],[x-12,sy+2]],f,3),
    abs:()=>both(s=>{for(let i=0;i<3;i++)rect(x+s*5-4,sy+25+i*8.5,8,6.8,f,2)}),
    obl:()=>both(s=>ell([x+s*13,hy-18],4.5,9,s*.15,f)),
    delt:()=>j.arms.forEach(a=>dot(a[0],8,f)),
    deltR:()=>dot(j.arms[0][0],8,f),
    tri:()=>{arm(0,.35,.85,4.6,3.6);arm(1,.35,.85,4.6,3.6)},
    bi:()=>{arm(0,.35,.85,4.6,3.6);arm(1,.35,.85,4.6,3.6)},
  };Z[z]&&Z[z]();
}
/* ---------- the exercises ---------- */
const standL=[180,226];
const seatLegs={k:[25,196],a:[27,226]};
const EX={
 bench:{hot:['chest','tri'],track:j=>j.aN[2],cap:['Press up','Squeeze','Lower to mid-chest'],
  A:{hip:[212,152],t:-90,n:0,hN:[172,135],ua:27,fa:27,aN:[250,226],d:.7},B:{hip:[212,152],t:-90,hN:[160,95],ua:31,fa:29,aN:[250,226],d:.7},
  bg(j){kit.shadow(190,90);rect(112,96,6,136,C.frame);rect(108,98,16,6,C.frame);kit.bench(110,165,118);kit.plate([j.aN[2][0]+4,j.aN[2][1]-2],24,C.far)},
  fg(j){kit.barEnd(j.aN[2])}},
 pulldown:{view:'back',hot:['lats','bi'],track:j=>[214,j.arms[0][2][1]-2],cap:['Elbows down','Squeeze the lats','Reach up slowly'],
  A:{sy:120,hy:176,h:[57,72],es:1,...seatLegs},B:{sy:122,hy:176,h:[57,108],es:1,...seatLegs},
  bg(j,u){kit.shadow(180,60);const y=j.arms[0][2][1];rect(98,18,6,214,C.frame);rect(256,18,6,214,C.frame);rect(94,14,172,8,C.frame,3);kit.pulley([180,24]);kit.cable([180,28],[180,y-5]);
    line([118,y-2],[242,y-2],4.5,C.white);line([118,y-2],[106,y+8],4.5,C.white);line([242,y-2],[254,y+8],4.5,C.white);
    rect(174,196,12,36,C.frame);rect(150,186,60,10,C.pad,4)},
  fg(){}},
 ohp:{view:'front',hot:['delt','tri'],track:j=>j.arms[0][2],cap:['Press overhead','Arms tall','Lower to ear height'],
  A:{sy:118,hy:176,e:[47,138],h:[48,109],...seatLegs},B:{sy:118,hy:176,e:[34,90],h:[27,62],...seatLegs},
  bg(){kit.shadow(180,60);rect(160,84,40,98,C.pad,8);rect(174,190,12,42,C.frame);rect(150,186,60,10,C.pad,4)},
  fg(j){j.arms.forEach(a=>kit.db([a[2][0],a[2][1]-1],0))}},
 row:{hot:['lats','back','bi'],track:j=>j.aN[2],cap:['Elbows back','Squeeze shoulder blades','Reach forward slowly'],
  A:{hip:[112,184],t:14,hN:[180,146],aN:[190,202],ft:-62},B:{hip:[112,184],t:-5,hN:[128,158],aN:[190,202],ft:-62},
  bg(j,u){kit.shadow(130,80);kit.stack(300,u);rect(70,198,82,9,C.pad,4);rect(82,206,6,26,C.frame);rect(138,206,6,26,C.frame);rect(150,216,150,6,C.frame);line([206,222],[216,176],7,C.frame);kit.pulley([297,150]);kit.cable([293,150],[j.aN[2][0]+10,j.aN[2][1]])},
  fg(j){const h=j.aN[2];line([h[0]+8,h[1]],[h[0],h[1]-7],3,C.white);line([h[0]+8,h[1]],[h[0],h[1]+7],3,C.white)}},
 latraise:{view:'front',hot:['delt'],track:j=>j.arms[0][2],arc:1,cap:['Lead with elbows','Shoulder height','Lower slowly'],
  A:{sy:84,hy:138,ang:6,k:[13,183],a:[15,226]},B:{sy:84,hy:138,ang:84,k:[13,183],a:[15,226]},
  pre(p){const d=dirDown(p.ang),d2=dirDown(p.ang+10);p.e=[22+d[0]*UA,p.sy+d[1]*UA];p.h=[p.e[0]+d2[0]*FA,p.e[1]+d2[1]*FA]},
  bg(){kit.shadow(180,44)},fg(j){j.arms.forEach((a,i)=>kit.db([a[2][0],a[2][1]+3],i?-8:8))}},
 curl:{hot:['bi'],track:j=>j.aN[2],arc:1,cap:['Curl up','Squeeze','Lower all the way'],
  A:{hip:[178,137],t:0,uN:3,fN:8,aN:[176,226]},B:{hip:[178,137],t:-1,uN:6,fN:146,aN:[176,226]},
  bg(j){kit.shadow(182,40);kit.plate([j.aF[2][0]+2,j.aF[2][1]],19,C.far)},fg(j){kit.barEnd(j.aN[2])}},
 pushdown:{hot:['tri'],track:j=>j.aN[2],arc:1,cap:['Push down, split the rope','Lock out','Up to forearms level'],
  A:{hip:[160,138],t:9,uN:4,fN:112,aN:[158,226]},B:{hip:[160,138],t:9,uN:4,fN:8,aN:[158,226]},
  bg(j,u){kit.shadow(165,42);kit.stack(262,u);rect(206,24,60,7,C.frame,2);kit.pulley([212,34]);kit.cable([208,36],[j.aN[2][0]+3,j.aN[2][1]-13])},
  fg(j){const h=j.aN[2];line([h[0]+3,h[1]-14],[h[0]-1,h[1]+7],4,C.white);dot([h[0]-1,h[1]+8],4,C.ink)}},
 treadmill:{cyc:1.15,hot:['glute','calf','ham'],cap:['Tall chest, arms swinging, hands off the rails'],
  fn(t){const s=Math.sin(t*2*Math.PI),c=Math.cos(t*2*Math.PI),b=Math.abs(c)*2;
    const foot=ph=>{const a=(t+ph)%1,st=a<.6;const x=st?36-72*(a/.6):-36+72*((a-.6)/.4);const lift=st?0:Math.sin((a-.6)/.4*Math.PI)*15;return[172+x,224-x*.2-lift-8]};
    return{hip:[172,133-b],t:8,uN:-s*26-2,fN:-s*26+38,uF:s*26-2,fF:s*26+38,aN:foot(0),aF:foot(.5),ft:-11,d:.4}},
  bg(j,u,t){kit.shadow(180,110);poly([[92,232],[92,222],[268,186],[268,198],[110,232]],C.pad,4);
    g.save();g.setLineDash([12,10]);g.lineDashOffset=((t*72)%22);line([96,222],[266,187],2.5,C.bg,'butt');g.restore();
    line([258,196],[276,96],7,C.frame);line([276,98],[244,104],6,C.frame);rect(262,78,26,18,C.pad,3)},fg(){}},
 squat:{hot:['quad','glute'],track:j=>[j.sh[0]-7,j.sh[1]-5],cap:['Drive up','Stand tall','Sit down, knees over toes'],
  A:{hip:[144,184],t:40,n:-24,aN:[178,226],ua:23,fa:23,bo:0},B:{hip:[176,138],t:5,n:-3,aN:[178,226],ua:23,fa:23},
  pre(p){const s=mv(p.hip,dirUp(p.t),TO);p.hN=[s[0]+3,s[1]-2];p.eN=[s[0]-5-p.t*.2,s[1]+22];p.eF=p.eN;p.hF=p.hN},
  bg(j){kit.shadow(178,46);rect(262,40,7,192,C.frame);rect(246,228,40,5,C.frame);rect(250,150,14,6,C.frame);kit.plate([j.sh[0]-7,j.sh[1]-5],25,C.far)},
  fg(j){kit.barEnd([j.sh[0]-7,j.sh[1]-5])}},
 rdl:{hot:['ham','glute'],track:j=>j.aN[2],cap:['Hips forward','Squeeze glutes','Push hips back'],
  A:{hip:[146,150],t:76,n:-22,hN:[190,194],aN:[176,226]},B:{hip:[176,137],t:2,n:0,hN:[186,143],aN:[176,226]},
  bg(j){kit.shadow(180,46)},fg(j){kit.dbEnd([j.aN[2][0]+1,j.aN[2][1]+3])},mid(j){kit.dbEnd([j.aF[2][0]+3,j.aF[2][1]+2],C.far)}},
 legpress:{hot:['quad','glute'],track:j=>j.lN[2],cap:['Push through mid-foot','Soft knees','Lower with control'],
  A:{hip:[132,196],t:-52,n:16,hN:[152,206],aN:[166,154],ft:-52,ks:1},B:{hip:[132,196],t:-52,n:16,hN:[152,206],aN:[193,134],ft:-52,ks:1},
  bg(j,u){kit.shadow(150,96);const d=[.707,-.707],a=mv(j.lN[2],d,8);line([150,214],[292,72],7,C.frame);line([196,232],[196,176],7,C.frame);line([276,232],[276,90],7,C.frame);
    line([72,154],[118,208],13,C.pad);line([118,210],[150,214],12,C.pad);line([84,232],[100,190],7,C.frame);
    line(mv(a,[.707,.707],-26),mv(a,[.707,.707],26),8,C.pad);kit.plate(mv(a,d,20),21,C.far)},fg(){}},
 lyingcurl:{hot:['ham'],track:j=>j.lN[2],arc:1,cap:['Curl to glutes','Squeeze','Lower for 3 seconds'],
  A:{hip:[176,164],t:88,n:-12,hN:[252,196],thN:-92,sN:-86,es:-1,ft:80},B:{hip:[176,164],t:88,n:-12,hN:[252,196],thN:-92,sN:-208,es:-1,ft:-46},
  bg(j,u){kit.shadow(180,96);rect(126,178,122,10,C.pad,4);rect(150,186,7,46,C.frame);rect(226,186,7,46,C.frame);kit.stack(300,u,150);line([233,206],[300,206],6,C.frame);line([252,184],[252,200],5,C.frame);
    line(j.lN[1],mv(j.lN[2],[0,0],0),4,C.frame);},
  fg(j){const d=[j.lN[2][0]-j.lN[1][0],j.lN[2][1]-j.lN[1][1]],n=Math.hypot(...d),b=[-d[1]/n,d[0]/n];const q=along(j.lN[1],j.lN[2],.84);dot(mv(q,b,11),8,C.pad);dot(mv(q,b,11),3,C.bg)}},
 calf:{hot:['calf'],track:j=>j.lN[2],cap:['Rise onto big toe','Pause 1 second','Deep heel stretch'],
  A:{hip:[176,132],t:1,uN:30,fN:150,aN:[174,220],toe:[193,212],toeF:[198,210]},B:{hip:[180,108],t:1,uN:30,fN:150,aN:[180,196],toe:[193,212],toeF:[198,210]},
  bg(j,u){kit.shadow(180,60);rect(182,216,60,16,C.frame,3);rect(250,22,7,210,C.frame);const y=j.sh[1]-13;line([j.sh[0]-12,y],[252,y],7,C.frame);line([j.sh[0]-12,y],[j.sh[0]+14,y],11,C.pad)},fg(){}},
 legraise:{hot:['abs'],track:j=>j.lN[1],arc:1,cap:['Knees to chest','Tuck the pelvis','Lower, no swing'],
  A:{hip:[180,140],t:0,hN:[180,26],thN:2,sN:-4,es:1,ft:30},B:{hip:[186,138],t:-16,c:14,n:18,hN:[180,26],thN:118,sN:14,es:1,ft:20},
  bg(){rect(96,14,6,218,C.frame);rect(258,14,6,218,C.frame);rect(92,20,176,7,C.pad,3);kit.shadow(180,30)},fg(){}},
 plank:{hold:1,hot:['abs','glute'],cap:['Hold · breathe · squeeze everything'],
  A:{hip:[166,203],t:80,n:-8,uN:0,fN:90,thN:-81,sN:-81,toe:[80,227],toeF:[86,225],d:.6},B:{hip:[166,201.5],t:80,n:-8,uN:0,fN:90,thN:-81,sN:-81,toe:[80,227],toeF:[86,225],d:.6},
  bg(j){kit.shadow(165,96);rect(56,230,224,4,C.pad,2)},
  fg(j,u){g.save();g.setLineDash([6,6]);line([j.head[0]-6,j.head[1]-24],[j.lN[2][0]-2,j.lN[2][1]-24],2.2,C.white,'butt');g.restore()}},
 hipflexor:{hold:1,hot:['quad'],track:j=>j.hip,cap:['Tuck the tailbone, shift forward, hold'],
  A:{hip:[156,179],t:0,thN:-10,sN:-94,aF:[222,226],uN:16,fN:70,ft:172},B:{hip:[176,186],t:-5,thN:-33,sN:-94,aF:[222,226],uN:16,fN:62,ft:172},
  bg(){kit.shadow(170,80);rect(92,229,110,5,C.pad,2)},fg(){}},
 hamstring:{hold:1,hot:['ham'],track:j=>j.sh,arc:1,cap:['Hinge at the hips, flat back, hold'],
  A:{hip:[128,176],t:2,hN:[168,184],aN:[214,214],aF:[172,224],ft:-58,ftF:0},B:{hip:[128,176],t:38,n:-14,hN:[196,196],aN:[214,214],aF:[172,224],ft:-58,ftF:0},
  bg(){kit.shadow(160,80);rect(92,190,62,9,C.pad,4);rect(98,198,6,34,C.frame);rect(142,198,6,34,C.frame);line([94,192],[84,120],7,C.frame)},fg(){}},
 doorway:{view:'front',hold:1,hot:['chest','delt'],track:j=>[180,j.sy+14],cap:['Step through, open the chest, hold'],
  A:{sy:82,hy:136,sw:21,e:[60,92],h:[63,62],k:[12,182],a:[14,224]},B:{sy:92,hy:150,sw:25,e:[60,92],h:[63,62],k:[15,192],kL:[11,188],a:[20,234],aL:[12,224]},
  bg(){kit.shadow(180,44);rect(108,10,14,222,C.pad);rect(238,10,14,222,C.pad);rect(100,2,160,12,C.pad);rect(122,14,4,218,C.frame);rect(234,14,4,218,C.frame)},fg(){}},
 incline:{hot:['chest','delt'],track:j=>j.aN[2],cap:['Press up and in','Squeeze upper chest','Lower to upper chest'],
  A:{hip:[196,184],t:-58,n:4,hN:[170,140],ua:27,fa:27,aN:[240,226]},B:{hip:[196,184],t:-58,n:4,hN:[158,98],ua:31,fa:29,aN:[240,226]},
  bg(j){kit.shadow(190,80);line([134,146],[190,198],13,C.pad);line([188,200],[222,200],11,C.pad);line([150,166],[140,232],7,C.frame);line([206,204],[206,232],7,C.frame);kit.dbEnd([j.aF[2][0]+3,j.aF[2][1]-2],C.far)},
  fg(j){kit.dbEnd(j.aN[2])}},
 pecdeck:{view:'front',hot:['chest'],track:j=>j.arms[0][2],cap:['Hug the handles together','Squeeze 1 second','Open to a stretch'],
  A:{sy:118,hy:176,e:[50,126],h:[78,120],...seatLegs},B:{sy:118,hy:176,e:[37,134],h:[8,126],...seatLegs},
  bg(j){kit.shadow(180,70);rect(160,72,40,110,C.pad,8);rect(174,14,12,60,C.frame);rect(96,14,168,8,C.frame,3);rect(174,190,12,42,C.frame);rect(150,186,60,10,C.pad,4)},
  fg(j){j.arms.forEach((a,i)=>{const s=i?-1:1,x=a[2][0]+s*3;line([180+s*74,20],[x+s*4,a[2][1]-24],4,C.frame);line([x,a[2][1]-22],[x,a[2][1]+20],6,C.white);dot(a[2],5.4,C.ink)})}},
 machinepress:{hot:['delt','tri'],track:j=>j.aN[2],cap:['Press up','Almost straight','Lower to chin level'],
  A:{hip:[158,182],t:-7,uN:36,fN:166,aN:[200,226]},B:{hip:[158,182],t:-7,uN:150,fN:174,aN:[200,226]},
  bg(j,u){kit.shadow(170,70);kit.stack(72,u);line([140,114],[146,192],12,C.pad);rect(140,198,54,9,C.pad,4);rect(160,206,7,26,C.frame);line([96,100],[j.aN[2][0]-2,j.aN[2][1]-3],6,C.frame)},
  fg(j){const h=j.aN[2];line([h[0]-7,h[1]],[h[0]+8,h[1]],6,C.white);dot(h,4.4,C.ink)}},
 cablelat:{view:'front',hot:['deltR'],track:j=>j.arms[0][2],arc:1,cap:['Lead with the elbow','Shoulder height','Resist the way down'],
  A:{sy:84,hy:138,ang:-14,hL:[34,140],eL:[42,112],k:[13,183],a:[15,226]},B:{sy:84,hy:138,ang:84,hL:[34,140],eL:[42,112],k:[13,183],a:[15,226]},
  pre(p){const d=dirDown(p.ang),d2=dirDown(p.ang+8);p.e=[22+d[0]*UA,p.sy+d[1]*UA];p.h=[p.e[0]+d2[0]*FA,p.e[1]+d2[1]*FA]},
  bg(j,u){kit.shadow(180,44);kit.stack(70,u);kit.pulley([114,206])},
  fg(j){const h=j.arms[0][2];kit.cable([118,204],h);line([h[0]-3,h[1]+5],[h[0]+5,h[1]-3],5,C.white);dot(h,4.2,C.ink)}},
 ohext:{hot:['tri'],track:j=>j.aN[2],arc:1,cap:['Extend up and forward','Lock out','Deep stretch behind head'],
  A:{hip:[182,140],t:20,n:4,uN:152,fN:298,aN:[210,226],aF:[152,224],ftF:8},B:{hip:[182,140],t:20,n:4,uN:148,fN:146,aN:[210,226],aF:[152,224],ftF:8},
  bg(j,u){kit.shadow(180,56);kit.stack(58,u);kit.pulley([100,150]);kit.cable([104,148],[j.aN[2][0]-8,j.aN[2][1]+4])},
  fg(j){const h=j.aN[2];line([h[0]-9,h[1]+4],[h[0]+4,h[1]-2],4.5,C.white);dot([h[0]+5,h[1]-3],3.8,C.ink)}},
 pullup:{view:'back',hot:['lats','bi'],track:j=>[180,j.sy],cap:['Drive elbows to ribs','Chin over the bar','Lower to a full hang'],
  A:{sy:88,hy:142,h:[36,33],es:1,k:[13,184],a:[14,206]},B:{sy:54,hy:109,h:[36,33],es:1,k:[13,151],a:[14,173]},
  bg(j){rect(92,12,7,220,C.frame);rect(261,12,7,220,C.frame);rect(88,12,184,8,C.frame,3);line([147,20],[147,33],5,C.frame);line([213,20],[213,33],5,C.frame);const y=j.legs[0][1][1]+8;rect(146,y,68,10,C.pad,4);rect(176,y+8,8,FLOOR-y-8,C.frame);kit.shadow(180,40)},
  fg(j){j.arms.forEach(a=>{line([a[2][0],a[2][1]-9],[a[2][0],a[2][1]+9],6,C.white);dot(a[2],5,C.ink)})}},
 dbrow:{hot:['lats','rear'],track:j=>j.aN[2],cap:['Elbow to hip','Pause','Lower to full stretch'],
  A:{hip:[138,146],t:80,n:-14,hN:[196,196],eF:[206,166],hF:[208,190],aN:[128,226],thF:18,sF:-92,es:1},B:{hip:[138,146],t:78,n:-14,hN:[166,160],eF:[206,166],hF:[208,190],aN:[128,226],thF:18,sF:-92,es:1},
  bg(){kit.shadow(165,84);kit.bench(104,196,146)},fg(j){kit.db([j.aN[2][0],j.aN[2][1]+3],0)}},
 facepull:{hot:['rear','back'],track:j=>j.aN[2],cap:['Pull to eye level, hands apart','Thumbs back','Reach out slowly'],
  A:{hip:[142,138],t:-2,eN:[170,82],hN:[198,74],eF:[174,80],hF:[202,72],aN:[132,226],aF:[164,226]},B:{hip:[142,138],t:-7,eN:[118,82],hN:[136,60],eF:[126,78],hF:[146,56],aN:[132,226],aF:[164,226]},
  bg(j,u){kit.shadow(150,46);kit.stack(290,u);kit.pulley([284,62]);const m=[j.aN[2][0]+22,j.aN[2][1]+2];kit.cable([280,62],m);line(m,j.aF[2],4,C.farShort)},
  fg(j){const m=[j.aN[2][0]+22,j.aN[2][1]+2];line(m,j.aN[2],4,C.white);dot(j.aN[2],5,C.ink)}},
 inclinecurl:{hot:['bi'],track:j=>j.aN[2],arc:1,cap:['Curl, elbows still','Squeeze','Lower to a full stretch'],
  A:{hip:[184,182],t:-42,n:14,uN:-6,fN:-2,aN:[232,226]},B:{hip:[184,182],t:-42,n:14,uN:-2,fN:138,aN:[232,226]},
  bg(j){kit.shadow(180,76);line([128,128],[176,194],13,C.pad);line([176,198],[212,198],11,C.pad);line([146,164],[126,232],7,C.frame);line([196,202],[196,232],7,C.frame);kit.dbEnd([j.aF[2][0]+3,j.aF[2][1]],C.far)},
  fg(j){kit.dbEnd(j.aN[2])}},
 hammer:{hot:['bi','fore'],track:j=>j.aN[2],arc:1,cap:['Thumbs up, curl','Squeeze','Lower slowly'],
  A:{hip:[178,137],t:0,uN:2,fN:6,aN:[176,226]},B:{hip:[178,137],t:-1,uN:5,fN:140,aN:[176,226]},
  ang:j=>Math.atan2(j.aN[2][1]-j.aN[1][1],j.aN[2][0]-j.aN[1][0])/RAD+90,
  bg(j){kit.shadow(182,40);kit.db([j.aF[2][0]+2,j.aF[2][1]],EX.hammer.ang(j),C.far)},fg(j){kit.db(j.aN[2],EX.hammer.ang(j));dot(j.aN[2],5,C.ink)}},
 cablecrunch:{hot:['abs'],track:j=>j.head,arc:1,cap:['Ribs to hips','Squeeze the abs','Uncurl slowly'],
  A:{hip:[142,182],t:8,c:0,thN:8,sN:-93,ft:172},B:{hip:[140,182],t:52,c:60,n:22,thN:10,sN:-93,ft:172},
  pre(p){const t2=p.t+(p.c||0)/2,t1=p.t-(p.c||0)/2,s=mv(mv(p.hip,dirUp(t1),27),dirUp(t2),27);const f=[Math.cos(t2*RAD),Math.sin(t2*RAD)];p.hN=mv(mv(s,dirUp(t2+(p.n||0)),22),f,13);p.es=-1;p.hF=p.hN},
  bg(j,u){kit.shadow(160,70);rect(88,229,110,5,C.pad,2);kit.stack(262,u);rect(206,24,60,7,C.frame,2);kit.pulley([212,34]);kit.cable([208,38],[j.aN[2][0],j.aN[2][1]-8])},
  fg(j){const h=j.aN[2];line([h[0],h[1]-10],[h[0],h[1]+6],4.5,C.white);dot(h,4.6,C.ink)}},
 deadbug:{cyc:4.4,hot:['abs'],cap:['Opposite arm and leg, low back stays flat'],
  fn(t){const e=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2,w=(q)=>{const a=((t+q)%1)*2;if(a>1)return 0;return a<.5?e(a*2):e((1-a)*2)};const a=w(0),b=w(.5);
    return{hip:[190,217],t:-90,n:6,uN:mix(180,262,a),fN:mix(180,266,a),thF:mix(180,104,a),sF:mix(92,96,a),uF:mix(180,262,b),fF:mix(180,266,b),thN:mix(180,104,b),sN:mix(92,96,b),ft:-80,ftF:-80,k:.55+.45*Math.max(a,b)}},
  bg(){kit.shadow(180,100);rect(66,230,230,4,C.pad,2)},fg(){}},
 splitsquat:{hot:['quad','glute'],track:j=>j.hip,cap:['Drive through front foot','Stand tall','Drop straight down'],
  A:{hip:[176,184],t:16,n:-8,aN:[198,226],aF:[104,184],ftF:110,uN:0,fN:2},B:{hip:[182,146],t:7,n:-3,aN:[198,226],aF:[104,184],ftF:110,uN:0,fN:2},
  bg(j){kit.shadow(180,70);kit.bench(60,192,64)},fg(j){kit.db([j.aN[2][0],j.aN[2][1]+4],0)}},
 legext:{hot:['quad'],track:j=>j.lN[2],arc:1,cap:['Straighten the knees','Squeeze 1 second','Lower slowly'],
  A:{hip:[138,166],t:-14,thN:88,sN:-8,uN:8,fN:20,ft:0},B:{hip:[138,166],t:-14,thN:88,sN:82,uN:8,fN:20,ft:-30},
  bg(j,u){kit.shadow(160,76);kit.stack(60,u,160);line([116,112],[128,172],13,C.pad);rect(118,181,66,10,C.pad,4);rect(142,190,8,42,C.frame);line([96,214],[146,214],6,C.frame);line([184,184],[184,214],6,C.frame);line(j.lN[1],j.lN[2],5,C.frame)},
  fg(j){const l=j.lN,d=[l[2][0]-l[1][0],l[2][1]-l[1][1]],n=Math.hypot(...d),b=[d[1]/n,-d[0]/n],q=along(l[1],l[2],.84);dot(mv(q,b,11),8,C.pad);dot(mv(q,b,11),3,C.bg)}},
 seatcurl:{hot:['ham'],track:j=>j.lN[2],arc:1,cap:['Heels under the seat','Squeeze','Return slowly'],
  A:{hip:[138,166],t:-6,thN:88,sN:76,uN:20,fN:70,ft:-30},B:{hip:[138,166],t:4,thN:88,sN:-26,uN:20,fN:70,ft:10},
  bg(j,u){kit.shadow(160,76);kit.stack(60,u,160);line([120,112],[128,172],13,C.pad);rect(118,181,58,10,C.pad,4);rect(138,190,8,42,C.frame);line([96,214],[146,214],6,C.frame);line(j.lN[1],j.lN[2],5,C.frame)},
  fg(j){const l=j.lN,d=[l[2][0]-l[1][0],l[2][1]-l[1][1]],n=Math.hypot(...d),b=[-d[1]/n,d[0]/n],q=along(l[1],l[2],.82);dot(mv(q,b,12),8,C.pad);dot(mv(q,b,12),3,C.bg);dot([l[1][0]-10,l[1][1]-16],8,C.pad);dot([l[1][0]-10,l[1][1]-16],3,C.bg)}},
 hipthrust:{hot:['glute','ham'],track:j=>j.hip,arc:1,cap:['Drive hips up','Squeeze glutes','Lower with control'],
  A:{hip:[156,212],t:-52,n:34,aN:[214,226],ft:0},B:{hip:[166,180],t:-88,n:46,aN:[214,226],ft:0},
  pre(p){const b=mv(p.hip,[Math.cos(p.t*RAD),Math.sin(p.t*RAD)],17);p.hN=[b[0]+1,b[1]+1];p.es=1},
  bg(j){kit.shadow(170,84);kit.bench(66,190,54);const b=mv(j.hip,[Math.cos(j.t1*RAD),Math.sin(j.t1*RAD)],17);kit.plate([b[0]+3,b[1]-1],24,C.far)},
  fg(j){const b=mv(j.hip,[Math.cos(j.t1*RAD),Math.sin(j.t1*RAD)],17);dot(b,8,C.pad);kit.barEnd(b)}},
 seatcalf:{hot:['calf'],track:j=>j.lN[2],cap:['Press onto toes','Pause','Stretch for 1–2 seconds'],
  A:{hip:[138,178],t:2,uN:36,fN:74,aN:[186,220],toe:[205,211],toeF:[210,209]},B:{hip:[138,178],t:2,uN:36,fN:82,aN:[187,200],toe:[205,211],toeF:[210,209]},
  bg(j){kit.shadow(170,76);rect(106,192,58,9,C.pad,4);rect(130,200,8,32,C.frame);rect(192,216,50,16,C.frame,3);line([236,220],[236,140],7,C.frame);const k=j.lN[1];line([236,146],[k[0],k[1]-16],6,C.frame);kit.plate([222,j.lN[1][1]-30],16,C.far)},
  fg(j){const k=j.lN[1];line([k[0]-16,k[1]-14],[k[0]+6,k[1]-15],9,C.pad)}},
 bike:{cyc:.95,hot:['quad','ham','calf'],cap:['Easy pace, you can still talk'],
  fn(t){const a=t*2*Math.PI,cx=176,cy=192,r=18;return{hip:[146,118],t:30,n:-12,hN:[226,112],aN:[cx+Math.cos(a)*r-4,cy+Math.sin(a)*r-6],aF:[cx-Math.cos(a)*r-4,cy-Math.sin(a)*r-6],ft:6,d:.5,k:.5+.5*Math.max(0,Math.cos(a-.6)),cr:[cx,cy,a,r]}},
  bg(j,u,t,p){kit.shadow(180,86);kit.plate([238,190],36,C.far);line([176,192],[150,142],7,C.frame);line([176,192],[238,190],6,C.frame);line([238,190],[226,122],7,C.frame);line([226,122],[236,112],6,C.pad);line([110,230],[270,230],6,C.frame);line([176,192],[150,230],6,C.frame);line([238,190],[250,230],6,C.frame);rect(126,133,42,8,C.pad,4);
    const[cx,cy,a,r]=p.cr;line([cx,cy],[cx-Math.cos(a)*r,cy-Math.sin(a)*r],5,C.pad)},
  fg(j,u,t,p){const[cx,cy,a,r]=p.cr;line([cx,cy],[cx+Math.cos(a)*r,cy+Math.sin(a)*r],4,C.white);dot([cx,cy],6,C.white);dot([cx,cy],2.4,C.ink)}},
 fold:{hold:1,hot:['ham','calf','lowback'],track:j=>j.head,arc:1,cap:['Reach, breathe, never bounce'],
  A:{hip:[172,137],t:0,n:0,uN:172,fN:176,aN:[176,226]},B:{hip:[158,141],t:118,n:26,c:30,uN:4,fN:0,aN:[176,226]},
  bg(){kit.shadow(176,46)},fg(){}},
 pushup:{hot:['chest','tri'],track:j=>j.sh,cap:['Push the floor away','Lock out','Lower chest to floor'],
  A:{hip:[169.5,210.5],t:84,n:-16,hN:[216,227],es:1,thN:-84,sN:-84,toe:[83,229],toeF:[89,228],d:.6},B:{hip:[164.5,189],t:69.7,n:-8,hN:[216,227],es:1,thN:-69.7,sN:-69.7,toe:[83,229],toeF:[89,228],d:.6},
  bg(){kit.shadow(150,96);rect(56,230,204,4,C.pad,2)},fg(){}},
 lunge:{hot:['quad','glute'],track:j=>j.hip,cap:['Drive through front foot','Stand tall','Drop straight down'],
  A:{hip:[164,184],t:6,n:-3,aN:[204,226],aF:[112,214],ftF:62,uN:0,fN:2},B:{hip:[166,150],t:3,n:0,aN:[204,226],aF:[112,214],ftF:62,uN:0,fN:2},
  bg(){kit.shadow(164,76)},fg(j){kit.db([j.aN[2][0],j.aN[2][1]+4],0)}},
 walk:{cyc:1.05,hot:['glute','calf'],cap:['8,000 to 10,000 steps, every day'],
  fn(t){const s=Math.sin(t*2*Math.PI),c=Math.cos(t*2*Math.PI),b=Math.abs(c)*2;
    const foot=ph=>{const a=(t+ph)%1,st=a<.6;const x=st?34-68*(a/.6):-34+68*((a-.6)/.4);return[176+x,226-(st?0:Math.sin((a-.6)/.4*Math.PI)*13)]};
    return{hip:[176,139-b],t:3,uN:-s*24-2,fN:-s*24+20,uF:s*24-2,fF:s*24+20,aN:foot(0),aF:foot(.5),d:.4}},
  bg(j,u,t){kit.shadow(178,46);g.save();g.setLineDash([26,20]);g.lineDashOffset=(t*68)%46;line([-20,244],[380,244],3,C.bg,'butt');g.restore()},fg(){}},
};
const CAM={bench:[176,160,1.4],pulldown:[180,126,1.05],ohp:[180,142,1.25],row:[204,138,1.22],latraise:[180,138,1.2],curl:[186,141,1.25],pushdown:[208,130,1.15],treadmill:[184,136,1.18],squat:[184,136,1.2],rdl:[178,141,1.25],legpress:[182,151,1.35],lyingcurl:[212,158,1.3],calf:[190,125,1.12],legraise:[180,123,1.1],plank:[170,180,1.55],hipflexor:[166,157,1.38],hamstring:[156,155,1.38],doorway:[180,130,1.1],incline:[190,154,1.35],pecdeck:[180,131,1.12],machinepress:[152,140,1.22],cablelat:[166,136,1.18],ohext:[164,131,1.15],pullup:[180,124,1.05],dbrow:[172,162,1.45],facepull:[214,136,1.18],inclinecurl:[180,157,1.38],hammer:[186,141,1.25],cablecrunch:[190,133,1.13],deadbug:[182,176,1.5],splitsquat:[152,143,1.28],legext:[158,150,1.32],seatcurl:[158,150,1.32],hipthrust:[170,174,1.5],seatcalf:[176,154,1.36],bike:[190,137,1.2],fold:[180,126,1.1],walk:[178,140,1.22],pushup:[162,180,1.5],lunge:[164,142,1.25]};
/* ---------- render one frame ---------- */
const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const REP=[1,.45,1.9,.35],REPSUM=3.7;
function phase(sec){let s=sec%REPSUM;if(s<REP[0])return[ease(s/REP[0]),0];s-=REP[0];if(s<REP[1])return[1,1];s-=REP[1];if(s<REP[2])return[1-ease(s/REP[2]),2];return[0,2]}
function poseAt(E,u){const p=lerpPose(E.A,E.B,u);if(E.pre)E.pre(p);return p}
const solve=(E,p)=>E.view?solveFront(p):solveSide(p);
function trail(E){
  if(!E.track||E.fn)return;if(!E._tr)E._tr=Array.from({length:17},(_,i)=>E.track(solve(E,poseAt(E,i/16))).slice());
  g.save();g.setLineDash([2,6]);g.lineCap='round';g.lineWidth=3;g.strokeStyle=C.white;g.beginPath();E._tr.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();g.restore();
}
/* draws exercise id at time sec; returns the caption index */
function drawFrame(ctx,id,sec,fixedU,cam){
  g=ctx;const E=EX[id];let u,ph=0,t=0,p;
  if(E.fn){t=sec/E.cyc;p=E.fn(((t%1)+1)%1);u=p.k===undefined?.75:p.k}
  else if(E.hold){const s=sec%9;u=fixedU!==undefined?fixedU:s<1.6?ease(s/1.6):s<7.4?1:s<8.6?1-ease((s-7.4)/1.2):0;p=poseAt(E,u)}
  else{[u,ph]=fixedU!==undefined?[fixedU,0]:phase(sec);p=poseAt(E,u)}
  const j=solve(E,p),k=E.hold?.35+.65*u*(.82+.18*Math.sin(sec*2.6)):E.fn?u:.12+.88*u;
  g.fillStyle=C.bg;g.fillRect(0,0,360,250);const cm=cam||CAM[id];g.save();g.translate(180-cm[0]*cm[2],125-cm[1]*cm[2]);g.scale(cm[2],cm[2]);rect(-200,FLOOR,800,80,C.floor);
  E.bg(j,u,t,p);trail(E);
  if(E.view){
    frontTorso(j);E.hot.filter(z=>!/^(delt|tri|bi)/.test(z)).forEach(z=>frontMuscle(j,z,k));
    j.arms.forEach(frontArm);E.hot.filter(z=>/^(delt|tri|bi)/.test(z)).forEach((z,i)=>frontMuscle(j,z,k*(E.hot.indexOf(z)?.62:1)));
  }else{
    drawArm(j.aF,false);if(E.mid)E.mid(j);drawLeg(j.lF,false,j.ftF,j.toeF);drawTorso(j);
    const torsoZ=/^(chest|lats|back|lowback|abs)$/,legZ=/^(glute|quad|ham|calf)$/;
    const kk=z=>k*(E.hot.indexOf(z)?.68:1);
    E.hot.filter(z=>torsoZ.test(z)).forEach(z=>sideMuscle(j,z,kk(z)));
    drawLeg(j.lN,true,j.ft,j.toe);E.hot.filter(z=>legZ.test(z)).forEach(z=>sideMuscle(j,z,kk(z)));
    drawArm(j.aN,true);E.hot.filter(z=>!torsoZ.test(z)&&!legZ.test(z)).forEach(z=>sideMuscle(j,z,kk(z)));
  }
  E.fg(j,u,t,p);g.restore();
  return E.cap.length===1?0:ph;
}
