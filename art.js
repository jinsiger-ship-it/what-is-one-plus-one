const canvas=document.querySelector('#artwork-canvas');
const surface=document.createElement('canvas');
const gl=surface.getContext('webgl',{antialias:false});
let program;
if(gl){
  program=gl.createProgram();
  function attach(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
  }
  attach(gl.VERTEX_SHADER,'attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}');
  attach(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform vec2 size;
    uniform float t;
    float shape(vec2 p){
      float d=1.26*(1.-t);
      vec2 shift=vec2(d,-.27*d);
      float a=length(p-shift);
      float b=length(p+shift);
      float k=.68;
      float h=max(k-abs(a-b),0.)/k;
      return min(a,b)-h*h*k*.25-1.-.16*t*t;
    }
    float spot(vec2 p,vec2 center,vec2 radius){
      vec2 q=(p-center)/radius;
      return exp(-dot(q,q));
    }
    void main(){
      vec2 uv=gl_FragCoord.xy/size;
      vec2 p=(uv-vec2(.5,.56))*size/min(size.x/5.8,size.y/4.);
      vec3 deep=vec3(.035,.27,.60), ice=vec3(.80,.96,1.);
      vec3 bg=mix(vec3(.37,.66,.90),ice,.28+.55*uv.y-.24*uv.x);
      float shadow=shape(p-vec2(.12,-.23));
      bg=mix(bg,deep,.62*exp(-max(shadow,0.)*5.));
      float d=shape(p);
      vec2 n=vec2(shape(p+vec2(.002,0.))-d,shape(p+vec2(0.,.002))-d)/.002;
      float r=clamp(1.+d/(1.+.33*t),0.,1.);
      vec2 q=n*r;
      vec3 drop=mix(ice,deep,clamp(.46+.56*q.y+.24*q.x+.22*r*r,0.,1.));
      drop+=vec3(.12,.27,.3)*spot(q,vec2(.26,-.53),vec2(.6,.38));
      drop=mix(drop,deep,.72*smoothstep(.87,1.,r));
      drop+=vec3(.54,.78,1.)*exp(-abs(r-.975)*108.)*(.7+.3*n.y);
      vec2 spec=vec2(dot(q,vec2(.8,.6)),dot(q,vec2(-.6,.8)));
      drop+=vec3(.93)*spot(spec,vec2(-.02,.73),vec2(.29,.065));
      drop+=vec3(.88)*spot(spec,vec2(.34,.65),vec2(.048,.034));
      drop+=vec3(.7,.9,1.)*exp(-abs(r-.83)*25.)*pow(max(0.,dot(n,vec2(.55,-.835))),4.);
      vec3 color=mix(drop,bg,smoothstep(-.006,.006,d));
      float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
      gl_FragColor=vec4(color+(grain-.5)*.014,1.);
    }`);
  gl.linkProgram(program);
  if(gl.getProgramParameter(program,gl.LINK_STATUS)){
    gl.useProgram(program);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const attr=gl.getAttribLocation(program,'pos');
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
  }else program=null;
}
function water(ctx,w,h,t){
  const target=ctx.canvas;
  if(program && !gl.isContextLost()){
    if(surface.width!==target.width || surface.height!==target.height){
      surface.width=target.width;
      surface.height=target.height;
      gl.viewport(0,0,surface.width,surface.height);
    }
    gl.uniform2f(gl.getUniformLocation(program,'size'),surface.width,surface.height);
    gl.uniform1f(gl.getUniformLocation(program,'t'),t);
    gl.drawArrays(gl.TRIANGLES,0,3);
    ctx.drawImage(surface,0,0,w,h);
    return;
  }
  const unit=Math.min(w/5.8,h/4);
  for(const dir of [-1,1]){
    const x=w/2+dir*unit*1.26*(1-t), y=h*.44+dir*unit*.34*(1-t),r=unit*(1+.33*t);
    const g=ctx.createRadialGradient(x-r*.45,y-r*.5,0,x,y,r);
    ['white','#4696d7','#aff4ff','#337dbb'].forEach((color,i)=>g.addColorStop([0,.24,.86,1][i],color));
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
}
function typeArt(ctx,w,h,t){
  ctx.fillStyle='#ffe6cc';
  ctx.fillRect(0,0,w,h);
  const size=Math.min(w*.46,h*.83);
  ctx.strokeStyle='#d58c7155';
  ctx.beginPath();
  for(let x=w/2%32;x<w;x+=32){ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let y=h*.44%32;y<h;y+=32){ctx.moveTo(0,y);ctx.lineTo(w,y)}
  ctx.stroke();
  ctx.font='bold '+size+'px Georgia';
  ctx.textAlign='center';
  const glyph=ctx.measureText('1');
  for(const dir of [-1,1]){
    ctx.save();
    ctx.translate(w/2+dir*(glyph.width*.47+size*.34*(1-t)),h*.43+dir*size*.08*(1-t));
    ctx.rotate(dir*.16*(1-t));
    ctx.fillStyle=dir===1?'#a22721':'#ef4a29';
    ctx.fillText('1',0,glyph.actualBoundingBoxAscent/2);
    ctx.restore();
  }
}
function seatsArt(ctx,w,h,t){
  const ratio=ctx.canvas.width/w;
  const c=Math.cos(.41),s=Math.sin(.41);
  const scale=Math.min(w/11.2,h/7.3);
  const project=([x,y,z])=>[w/2+(x*c-y*s)*scale,h*.46+((x*s+y*c)*.52+(.83-z)*.855)*scale];
  const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.67);
  bg.addColorStop(0,'#55508d');bg.addColorStop(1,'#191936');
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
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

  for(const dir of [-1,1]){
    const x=dir*(1.55+1.45*(1-t))-1.55;
    box(x,-1.5,-.27,3.1,3,.27,'#595483','#393557','#292745');
    panel(x,1.51,-.15,3.1,.04,mint,9);
    station(x+.1,-1.18,dir<0?12:13,true);
  }
}
function renderArt(target,index,t,width,height,pixelRatio=1){
  if(index>=3||!width||!height)return;
  const targetWidth=Math.round(width*pixelRatio);
  const targetHeight=Math.round(height*pixelRatio);
  if(target.width!==targetWidth||target.height!==targetHeight){
    target.width=targetWidth;
    target.height=targetHeight;
  }
  const context=target.getContext('2d');
  context.save();
  context.scale(target.width/width,target.height/height);
  context.clearRect(0,0,width,height);
  if(index===0){
    context.fillStyle='#badde9';
    context.fillRect(0,0,width,height);
  }
  [water,typeArt,seatsArt][index](context,width,height,t);
  context.restore();
}
function paint(index,t){
  renderArt(canvas,index,t,canvas.clientWidth,canvas.clientHeight,Math.min(devicePixelRatio,2));
}
