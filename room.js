(() => {
  const view = document.querySelector('#museum-canvas');
  const gl = view.getContext('webgl', {antialias:true, alpha:false});
  const inspect = document.querySelector('#inspect');
  const playerIcon = document.querySelector('#map-player');
  const camera = {x:0, y:1.68, z:3.2, yaw:0, pitch:.025};
  const room = {halfWidth:8, depth:16, height:4.8};
  const exhibits = [
    {x:0,z:15.87, ux:1,uz:0, nx:0,nz:-1,width:5.2,height:3.02,y:2.26},
    {x:-7.87,z:10.3, ux:0,uz:1, nx:1,nz:0,width:4.25,height:2.7,y:2.16},
    {x:7.87,z:10.3, ux:0,uz:-1, nx:-1,nz:0,width:4.25,height:2.7,y:2.16},
    {x:0,z:.13, ux:-1,uz:0, nx:0,nz:1,width:4.1,height:2.32,y:2.08}
  ];
  const keys = new Set();
  const touchKeys = new Map();
  const moves = {w:'w',a:'a',s:'s',d:'d',q:'q',e:'e',arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'};
  const limit = (value,min,max) => Math.max(min,Math.min(max,value));
  const blocked = () => Boolean(document.querySelector('dialog[open]'));
  let gesture, highlighted = -1, animation = 0, previousTime = 0, dirty = true;

  function showFallback() {
    cancelAnimationFrame(animation);
    view.hidden = true;
    for(const selector of ['#aim','#controls','#inspect','#touch-controls','.minimap']){
      document.querySelector(selector).hidden = true;
    }
    document.querySelector('#fallback').hidden = false;
    directory.hidden = false;
    directoryToggle.setAttribute('aria-expanded','true');
  }
  if(!gl){showFallback();return;}

  const vertex = `
    attribute vec3 point;
    attribute vec3 normal;
    attribute vec4 tint;
    attribute vec2 texcoord;
    uniform vec3 eye;
    uniform vec4 angle;
    uniform vec2 focal;
    varying vec3 place;
    varying vec3 direction;
    varying vec4 shade;
    varying vec2 uv;
    void main(){
      vec3 r=point-eye;
      float x=r.x*angle.x-r.z*angle.y;
      float forward=r.x*angle.y+r.z*angle.x;
      float y=r.y*angle.z-forward*angle.w;
      float depth=forward*angle.z+r.y*angle.w;
      gl_Position=vec4(focal.x*x,focal.y*y,depth*1.0024-.12015,depth);
      place=point;
      direction=normal;
      shade=tint;
      uv=texcoord;
    }`;
  const fragment = `
    precision mediump float;
    uniform sampler2D artwork;
    uniform float textured;
    varying vec3 place,direction;
    varying vec4 shade;
    varying vec2 uv;
    float softLight(vec2 delta,float spread){
      return exp(-dot(delta,delta)*spread);
    }
    void main(){
      if(textured>.5){
        gl_FragColor=vec4(texture2D(artwork,uv).rgb,1.);
        return;
      }
      vec3 color=shade.rgb;
      float variation=fract(sin(dot(floor(place*145.),vec3(34.1,7.7,51.3)))*758.23);
      float light=.64 + .17*max(direction.y,0.);
      if(shade.a>.5 && shade.a<1.5){
        vec2 plank=vec2(place.x/.45,place.z/2.7);
        plank.y+=mod(floor(plank.x),3.)/3.;
        float seam=max(step(.986,fract(plank.x)),step(.992,fract(plank.y)));
        float grain=sin(place.x*76.+sin(place.z*3.)*1.4)*.039;
        color*=(1.+grain+(fract(sin(floor(plank.x)*25.+floor(plank.y)*17.)*875.2)-.5)*.24-seam*.27);
        light+=.22*softLight(place.xz-vec2(0.,13.),.08);
        light+=.18*softLight(place.xz-vec2(-5.9,10.3),.16);
        light+=.18*softLight(place.xz-vec2(5.9,10.3),.16);
      }
      if(shade.a>1.5 && shade.a<2.5){
        float pool=0.;
        if(direction.z<-.5)pool=softLight(place.xy-vec2(0.,2.7),.13);
        if(abs(direction.x)>.5)pool=softLight(place.zy-vec2(10.3,2.7),.17);
        if(direction.z>.5)pool=softLight(place.xy-vec2(0.,2.6),.17);
        light+= .4*pool+.12*smoothstep(0.,2.2,place.y);
        color=mix(color,color*vec3(1.08,1.01,.88),pool*.45);
      }
      if(shade.a>2.5)light=1.18;
      gl_FragColor=vec4(color*light+(variation-.5)*.017,1.);
    }`;
  function compile(kind, source){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program=gl.createProgram();
  try{
    gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  }catch(error){
    console.error(error);
    showFallback();
    return;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.13,.12,.11,1);
  const attribute = Object.fromEntries(['point','normal','tint','texcoord'].map(name=>[name,gl.getAttribLocation(program,name)]));
  const uniform = Object.fromEntries(['eye','angle','focal','textured'].map(name=>[name,gl.getUniformLocation(program,name)]));
  const roomVertices=[];
  const hung=[];
  const material=(hex,kind=0)=>[
    parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,
    parseInt(hex.slice(4,6),16)/255,kind
  ];
  function quad(target,points,normal,color){
    const uv=[[0,0],[1,0],[1,1],[0,1]];
    for(const i of [0,1,2,0,2,3])target.push(...points[i],...normal,...color,...uv[i]);
  }
  function cube(x,y,z,w,h,d,color){
    const X=x+w,Y=y+h,Z=z+d;
    const face=(a,b,c,e,normal)=>quad(roomVertices,[a,b,c,e],normal,color);
    face([x,y,z],[X,y,z],[X,y,Z],[x,y,Z],[0,-1,0]);
    face([x,Y,z],[x,Y,Z],[X,Y,Z],[X,Y,z],[0,1,0]);
    face([x,y,z],[x,Y,z],[X,Y,z],[X,y,z],[0,0,-1]);
    face([x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z],[0,0,1]);
    face([x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z],[-1,0,0]);
    face([X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z],[1,0,0]);
  }
  const stone=material('cbc2b1',2);
  const ceiling=material('62584b');
  const trim=material('42332b');
  const wallWidth=room.halfWidth*2;
  cube(-8,-.14,0,wallWidth,.14,16,material('9f7b59',1));
  cube(-8,room.height,0,wallWidth,.15,16,ceiling);
  cube(-8,0,16,wallWidth,4.8,.15,stone);
  cube(-8,0,-.15,wallWidth,4.8,.15,stone);
  cube(-8.15,0,0,.15,4.8,16,stone);
  cube(8,0,0,.15,4.8,16,stone);
  for(const z of [.02,15.94])cube(-7.98,0,z,15.96,.15,.04,trim);
  for(const x of [-7.98,7.92])cube(x,0,.02,.06,.15,15.96,trim);
  for(let z=1.15;z<16;z+=1.9)cube(-8,4.67,z,16,.13,.12,trim);
  const light=material('fff2d9',3);
  for(const x of [-6.95,0,6.95]){
    cube(x-.05,4.67,1.6,.1,.1,12.7,trim);
    for(const z of [2.2,6.4,10.3,13.6]){
      cube(x-.17,4.48,z-.13,.34,.2,.26,trim);
      cube(x-.13,4.465,z-.09,.26,.02,.18,light);
    }
  }
  function panel(exhibit,centerU,centerY,width,height,offset){
    const point=(u,y)=>[
      exhibit.x+exhibit.ux*u+exhibit.nx*offset,y,exhibit.z+exhibit.uz*u+exhibit.nz*offset
    ];
    const u=centerU-width/2,v=centerY-height/2;
    return [point(u,v),point(u+width,v),point(u+width,v+height),point(u,v+height)];
  }
  function bufferFor(vertices){
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    return {buffer,count:vertices.length/12};
  }
  function textureFor(image){
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return texture;
  }
  function printCard(width,height,background,write){
    const image=document.createElement('canvas');
    image.width=width;
    image.height=height;
    const pen=image.getContext('2d');
    pen.fillStyle=background;
    pen.fillRect(0,0,width,height);
    write(pen);
    return image;
  }
  function hang(exhibit,u,y,w,h,offset,image){
    const vertices=[];
    quad(vertices,panel(exhibit,u,y,w,h,offset),[exhibit.nx,0,exhibit.nz],[1,1,1,0]);
    hung.push({...bufferFor(vertices),texture:textureFor(image)});
  }
  const frameOuter=material('48372e');
  const matting=material('ded4c3');
  function populate(){
    for(const [index,exhibit] of exhibits.entries()){
      const {width,height,y,nx,nz}=exhibit;
      const normal=[nx,0,nz];
      quad(roomVertices,panel(exhibit,0,y,width+.3,height+.3,-.024),normal,frameOuter);
      quad(roomVertices,panel(exhibit,0,y,width+.17,height+.17,-.016),normal,matting);
      let image=document.createElement('canvas');
      if(index<3)renderArt(image,index,0,640,Math.round(640*height/width));
      else image=printCard(640,362,'#e9e2ff',pen=>{
        pen.textAlign='center';
        pen.fillStyle='#58409a';
        pen.font='italic 92px Georgia';
        pen.fillText('___ + ___',320,157);
        pen.fillText('= ?',320,266);
      });
      hang(exhibit,0,y,width,height,0,image);
      const title=index===3?'관객의 벽':works[index][1];
      const label=printCard(540,100,'#eae1d1',pen=>{
        pen.fillStyle='#302822';
        pen.font='bold 53px "Malgun Gothic",sans-serif';
        pen.textAlign='center';
        pen.textBaseline='middle';
        pen.fillText(title,270,51);
      });
      hang(exhibit,0,y-height/2-.42,2.42,.448,0,label);
    }
  }
  populate();
  const geometry=bufferFor(roomVertices);
  const verticalFocal=1/Math.tan(Math.PI/6);
  function horizontalFocal(){
    return verticalFocal*view.height/view.width;
  }
  function drawGeometry(mesh){
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    for(const [name,size,offset] of [['point',3,0],['normal',3,3],['tint',4,6],['texcoord',2,10]]){
      gl.enableVertexAttribArray(attribute[name]);
      gl.vertexAttribPointer(attribute[name],size,gl.FLOAT,false,48,offset*4);
    }
    gl.uniform1f(uniform.textured,mesh.texture?1:0);
    gl.bindTexture(gl.TEXTURE_2D,mesh.texture||null);
    gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }

  function pick(screenX,screenY){
    const c=Math.cos(camera.yaw),s=Math.sin(camera.yaw);
    const pitchCos=Math.cos(camera.pitch),pitchSin=Math.sin(camera.pitch);
    const x=screenX/horizontalFocal();
    const y=screenY/verticalFocal;
    const forward=pitchCos-y*pitchSin;
    const ray={x:c*x+s*forward,y:y*pitchCos+pitchSin,z:-s*x+c*forward};
    let hit=-1,depth=Infinity;
    for(const [i,work] of exhibits.entries()){
      const towards=work.nx*ray.x+work.nz*ray.z;
      if(towards>=-.0001)continue;
      const t=((work.x-camera.x)*work.nx+(work.z-camera.z)*work.nz)/towards;
      if(t<=0||t>=depth)continue;
      const u=(camera.x+ray.x*t-work.x)*work.ux+(camera.z+ray.z*t-work.z)*work.uz;
      const v=camera.y+ray.y*t-work.y;
      if(Math.abs(u)<=work.width/2+.16 && v<=work.height/2+.16 && v>=-work.height/2-.65){
        hit=i;
        depth=t;
      }
    }
    return hit;
  }
  function pointerWork(event){
    const rect=view.getBoundingClientRect();
    return pick(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
  }
  function render(){
    const ratio=Math.min(devicePixelRatio,1.8);
    const width=Math.round(view.clientWidth*ratio),height=Math.round(view.clientHeight*ratio);
    if(!width||!height)return;
    if(view.width!==width||view.height!==height){
      view.width=width;
      view.height=height;
      gl.viewport(0,0,width,height);
    }
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(uniform.eye,camera.x,camera.y,camera.z);
    gl.uniform4f(uniform.angle,Math.cos(camera.yaw),Math.sin(camera.yaw),Math.cos(camera.pitch),Math.sin(camera.pitch));
    gl.uniform2f(uniform.focal,horizontalFocal(),verticalFocal);
    drawGeometry(geometry);
    for(const mesh of hung)drawGeometry(mesh);
    playerIcon.style.left=(camera.x+8)/16*100+'%';
    playerIcon.style.top=(1-camera.z/16)*100+'%';
    playerIcon.style.setProperty('--heading',camera.yaw+'rad');
    highlighted=pick(0,0);
    inspect.hidden=highlighted<0;
    if(highlighted>=0)inspect.textContent=(highlighted===3?'관객의 벽':works[highlighted][1])+' 열기';
    dirty=false;
  }
  function step(time){
    const dt=Math.min(.05,(time-previousTime)/1000 || 0);
    previousTime=time;
    if(!blocked()){
      const pressed = key => Number(keys.has(key)||[...touchKeys.values()].includes(key));
      const forward=pressed('w')-pressed('s'),side=pressed('d')-pressed('a');
      const turn=pressed('e')-pressed('q');
      if(forward||side||turn){
        camera.yaw+=turn*dt*1.6;
        const speed=3.5*dt/Math.max(1,Math.hypot(forward,side));
        const c=Math.cos(camera.yaw), s=Math.sin(camera.yaw);
        camera.x=limit(camera.x+(side*c+forward*s)*speed,-7.3,7.3);
        camera.z=limit(camera.z+(forward*c-side*s)*speed,.68,15.3);
        dirty=true;
      }
      if(dirty)render();
    }
    animation=requestAnimationFrame(step);
  }
  function clearControls(){
    keys.clear();
    touchKeys.clear();
    gesture=null;
  }
  function selectWork(index){
    if(index<0||blocked())return;
    clearControls();
    openWork(index);
  }
  inspect.onclick=()=>selectWork(highlighted);
  view.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0||blocked())return;
    view.focus({preventScroll:true});
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY,yaw:camera.yaw,pitch:camera.pitch,dragged:false};
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove',event=>{
    if(gesture?.id===event.pointerId){
      const x=event.clientX-gesture.x,y=event.clientY-gesture.y;
      if(Math.hypot(x,y)>5)gesture.dragged=true;
      if(gesture.dragged){
        camera.yaw=gesture.yaw-x*.0046;
        camera.pitch=limit(gesture.pitch+y*.0039,-.64,.67);
        dirty=true;
      }
    }else view.classList.toggle('over',pointerWork(event)>=0);
  });
  view.addEventListener('pointerup',event=>{
    if(gesture?.id===event.pointerId&&!gesture.dragged)selectWork(pointerWork(event));
    gesture=null;
  });
  view.addEventListener('lostpointercapture',()=>{gesture=null;});
  for(const button of document.querySelectorAll('[data-move]')){
    button.onpointerdown=event=>{
      button.setPointerCapture(event.pointerId);
      touchKeys.set(event.pointerId,button.dataset.move);
    };
    button.onlostpointercapture=event=>touchKeys.delete(event.pointerId);
  }
  window.addEventListener('keydown',event=>{
    if(blocked()||event.ctrlKey||event.metaKey||event.altKey)return;
    const key=event.key.toLowerCase();
    if(key==='enter'&&document.activeElement===view){
      if(highlighted>=0)selectWork(highlighted);
      return;
    }
    if(!(key in moves))return;
    event.preventDefault();
    keys.add(moves[key]);
  });
  window.addEventListener('keyup',event=>keys.delete(moves[event.key.toLowerCase()]));
  window.addEventListener('blur',clearControls);
  document.addEventListener('visibilitychange',clearControls);
  new MutationObserver(()=>{if(blocked())clearControls();else dirty=true;}).observe(workDialog,{attributes:true,attributeFilter:['open']});
  new MutationObserver(()=>{if(blocked())clearControls();}).observe(byId('notes-dialog'),{attributes:true,attributeFilter:['open']});
  new ResizeObserver(()=>{dirty=true;}).observe(view);
  view.addEventListener('webglcontextlost',showFallback);
  animation=requestAnimationFrame(step);
})();
