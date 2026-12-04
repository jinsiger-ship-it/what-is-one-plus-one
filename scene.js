// Orthographic projection of the shop, in floor units. Faces are painted back to front.
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const pins = [...document.querySelectorAll('.pin')];
let angle = .53, zoom = 1, drag = null;
let shop = {done:[], active:null};

function drawShop(state = shop) {
  shop = state;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  ctx.scale(ratio, ratio);
  const c = Math.cos(angle), s = Math.sin(angle);
  const scale = Math.min(w / (14*c + 9*s + 1.4), h / ((14*s+9*c)*.52+4.7)) * zoom;
  const project = ([x,y,z]) => [
    w/2 + ((x-7)*c-(y-4.5)*s)*scale,
    h/2 + (((x-7)*s+(y-4.5)*c)*.52 + (1.5-z)*.855)*scale
  ];
  function face(points, color, glow = 0) {
    ctx.beginPath();
    points.map(project).forEach(([x,y],i)=> i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = ctx.shadowColor = color;
    ctx.shadowBlur = glow*ratio;
    ctx.lineWidth = .55;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
  }
  function box(x,y,z,a,b,t,top,front=top,side=front) {
    const u=x+a, v=y+b, k=z+t;
    face([[x,v,z],[u,v,z],[u,v,k],[x,v,k]],front);
    face([[u,y,z],[u,v,z],[u,v,k],[u,y,k]],side);
    face([[x,y,k],[u,y,k],[u,v,k],[x,v,k]],top);
  }
  function panel(x,y,z,a,t,color,glow=0) {
    face([[x,y,z],[x+a,y,z],[x+a,y,z+t],[x,y,z+t]],color,glow);
  }
  function sign(x,y,z,label,size,color,side=false) {
    ctx.save();
    ctx.translate(...project([x,y,z]));
    ctx.transform(side?s:c,side?-c*.52:s*.52,0,.855,0,0);
    ctx.font = '900 '+(size*scale)+'px Arial';
    ctx.fillStyle = ctx.shadowColor = color;
    ctx.shadowBlur = 9*ratio;
    ctx.fillText(label,0,0);
    ctx.restore();
  }
  const mint='#64ffe1', pink='#ff73b6', purple='#a690ff', dark='#20203d';
  const metal=['#68659c','#363559','#282747'];
  const black=['#393956','#202039','#15162e'];
  box(0,0,-.48,14,9,.23,...black);
  box(0,0,-.25,14,9,.06,purple,'#8a65ff','#55cde5');
  box(0,0,-.19,14,9,.19,...metal);
  for(let x=0;x<14;x++) for(let y=0;y<9;y++){
    box(x,y,0,.975,.975,0,(x+y)%2?'#504d78':'#55527f');
  }
  box(0,0,0,14,.18,3.45,'#9186c9','#312e58','#56518b');
  box(0,.18,0,.18,8.82,3.45,'#9186c9','#56518b','#242446');
  panel(.2,.19,3.2,13.75,.055,purple,12);
  panel(.2,.19,.22,13.75,.045,mint,9);
  for(let x=.5;x<14;x+=.42) panel(x,.2,.5,.07,2.5,'#403b69');
  panel(5,.215,2.24,6.1,.85,dark);
  sign(5.32,.23,2.42,'NIGHT  SHIFT',.72,mint);
  face([[.19,.2,3.2],[.19,9,3.2],[.19,9,3.25],[.19,.2,3.25]],pink,12);
  sign(.21,8.55,2.18,'SNACK BAR',.57,pink,true);
  // Stocked drinks cabinet
  box(.45,.45,0,2.42,1,2.65,...black);
  panel(.56,1.46,.18,2.2,2.24,'#466197');
  for(let row=0;row<4;row++){
    const z=.28+row*.52;
    panel(.6,1.48,z,2.12,.035,mint,5);
    for(let i=0;i<9;i++) {
      panel(.68+i*.22,1.49,z+.06,.135,.32,[pink,mint,'#ffbf69'][Math.floor(i/3)]);
      panel(.68+i*.22,1.5,z+.16,.135,.06,'#eff4ff');
    }
  }
  function person(x,y,z,shirt,hair) {
    box(x,y,z,.62,.44,.65,shirt,shirt,'#504567');
    box(x+.06,y,z+.65,.51,.44,.48,'#ffc69c','#eba77e','#ca8669');
    box(x+.03,y-.025,z+.83,.57,.49,.36,hair);
    box(x+.56,y+.13,z+.77,.08,.19,.22,...black);
  }
  function station(x,y,id,occupied) {
    const accent = id%2 ? mint : purple;
    box(x,y,0,2.85,1.12,.88,...black);
    box(x,y,.88,2.89,1.18,.1,...metal);
    panel(x+.04,y+1.19,.89,2.8,.035,accent,5);
    box(x+.82,y+.28,.98,.49,.25,.18,...black);
    box(x+.26,y+.25,1.13,1.72,.105,.95,...black);
    panel(x+.32,y+.36,1.19,1.6,.82,occupied?'#4f50bd':'#303453',occupied?8:0);
    if(occupied){
      face([[x+.32,y+.37,1.2],[x+1.2,y+.37,1.92],[x+1.92,y+.37,1.2]],'#9374ee');
      face([[x+.8,y+.38,1.2],[x+1.57,y+.38,1.76],[x+1.92,y+.38,1.2]],'#52c7df');
    }
    sign(x+.41,y+.39,1.69,String(id),.26,'#ffffff');
    box(x+2.18,y+.12,.98,.52,.75,1.04,...black);
    for(let j=0;j<2;j++){
      const z=1.12+j*.41;
      panel(x+2.27,y+.88,z,.32,.31,accent,5);
      panel(x+2.34,y+.89,z+.07,.18,.17,dark);
    }
    box(x+.46,y+.69,.98,1.14,.34,.05,...black);
    for(let j=0;j<3;j++) box(x+.52,y+.73+j*.09,1.04,1,.026,0,[mint,purple,pink][j]);
    box(x+1.82,y+.8,.98,.16,.21,.07,...black);
    box(x+.65,y+1.48,.02,1.11,.83,.1,...black);
    box(x+1.11,y+1.76,.12,.22,.24,.42,...metal);
    box(x+.72,y+1.37,.53,1,.9,.18,...black);
    if(occupied) person(x+.87,y+1.48,.69,id===12?'#fa9766':'#7771d2',id===18?'#805244':'#302039');
    box(x+.73,y+2.07,.7,.97,.23,.86,...black);
    box(x+.91,y+2.07,1.56,.61,.23,.22,...black);
    for(const dx of [.81,1.54]) panel(x+dx,y+2.31,.8,.07,.68,accent);
  }
  const objects=[];
  for(let row=0;row<2;row++) for(let col=0;col<3;col++){
    const x=4.6+col*3, y=.65+row*4.1, id=(row?16:11)+col;
    objects.push([x+1.4,y+1.2,()=>station(x,y,id,![16,17].includes(id)||shop.seated)]);
  }
  objects.push([2,5,()=>{
    box(.45,3,0,1,3.4,.98,...metal);
    for(let i=0;i<5;i++) box(.57,3.25+i*.49,.98,.53,.34,.32,['#f79c61',pink,mint][i%3]);
    person(2.12,5.25,.65,'#9f83ff','#332445');
    box(.54,6.15,0,3.32,1,1.05,...metal);
    box(.5,6.1,1.05,3.42,1.12,.1,'#bab1e6','#7368ad','#51477e');
    sign(.98,7.16,.32,'ORDER',.48,pink);
    box(2.26,6.43,1.15,.93,.16,.55,...black);
    if(!shop.seated){
      box(2.72,7.74,0,.52,.38,.64,...black);
      person(2.66,7.7,.64,'#ffae62','#604039');
    }
  }]);
  objects.sort((a,b)=>(a[0]-b[0])*s+(a[1]-b[1])*c).forEach(item=>item[2]());
  [[8.8,2,2.15],[11.85,6,2.15],[2.4,6.4,2.05]].forEach((point,i)=>{
    const [x,y]=project(point);
    pins[i].style.left=Math.max(44,Math.min(w-44,x))+'px';
    pins[i].style.top=Math.max(44,Math.min(h-8,y))+'px';
  });
}
canvas.onpointerdown = event => {
  drag={x:event.clientX,angle};
  canvas.setPointerCapture(event.pointerId);
};
canvas.onpointermove = event => {
  if(!drag) return;
  angle=Math.max(.28,Math.min(.98,drag.angle+(event.clientX-drag.x)*.003));
  drawShop();
};
canvas.onlostpointercapture=()=>{drag=null};
document.querySelector('#resetView').onclick=()=>{angle=.53;zoom=1;drawShop()};
for(const [id,delta] of [['plus',.12],['minus',-.12]]) {
  document.getElementById(id).onclick=()=>{zoom=Math.max(.8,Math.min(1.32,zoom+delta));drawShop()};
}
new ResizeObserver(()=>drawShop()).observe(canvas);
