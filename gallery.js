const works=[
  ['water','남은 한 방울','두 물방울이 닿으면 그 사이의 선이 사라진다. 물은 늘었는데 셀 수 있는 방울은 하나가 됐다. 나는 처음에 무엇을 세고 있었을까?','발산적 사고','물의 양을 볼 때와 방울의 개수를 볼 때, 같은 장면에서 서로 다른 답이 나온다.','합쳐 보기','두 물방울이 하나로 합쳐진다.'],
  ['type','나란히 쓴 1','코드를 배우면서 따옴표 두 개가 답을 바꾼다는 게 재미있었다. 자바스크립트에서 1 + 1은 2지만, "1" + "1"은 "11"이 된다.','융통성','덧셈 기호를 그대로 두고, 양을 더하는 일에서 글자를 이어 쓰는 일로 관점을 옮겼다.','이어 보기','숫자 1 두 개가 나란히 놓여 11이 된다.'],
  ['seat','친구의 옆자리','PC방에서 “두 자리 있어요?”라는 말을 들으면 좌석표에서 빈칸 두 개를 찾는다. 그러다 한 번 더 묻게 된다. “두 분, 같이 앉으실 거예요?”','문제 정의','따로 앉아도 되는지 물어보면 손님이 찾는 자리가 달라진다. 내게 이 더하기의 답은 고개만 돌려도 친구 화면이 보이는 거리다.','붙여 보기','떨어져 있던 두 PC방 좌석이 옆자리가 된다.'],
  ['visitor','당신의 1+1은?','무엇 두 개를 더하면 뜻밖의 답이 나올까요? 예시를 내 말로 바꿔 보세요.']
];
const byId=id=>document.getElementById(id);
const range=byId('range'), motion=byId('motion');
const workDialog=byId('work-dialog');
const fields=[...document.querySelectorAll('label input')];
const positions=[0,0,0];
let index,frame,drag;
function stop(){
  cancelAnimationFrame(frame);
  frame=null;
}
function update(value){
  const t=Math.max(0,Math.min(1,value));
  positions[index]=t;
  range.value=Math.round(t*1000);
  range.setAttribute('aria-valuetext',Math.round(t*100)+'%');
  motion.textContent=frame?'Ⅱ 멈추기':t===1?'↶ 되돌리기':'▶ '+works[index][5];
  paint(index,t);
}
motion.onclick=()=>{
  const start=positions[index];
  if(frame){stop();update(start);return}
  const end=start===1?0:1;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){update(end);return}
  const begin=performance.now();
  function tick(now){
    const fraction=Math.min(1,(now-begin)/1800);
    frame=fraction<1?requestAnimationFrame(tick):null;
    update(start+(end-start)*(1-Math.cos(fraction*Math.PI))/2);
  }
  frame=requestAnimationFrame(tick);
};
range.oninput=()=>{stop();update(range.value/1000)};
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  stop();
  const rect=canvas.getBoundingClientRect();
  drag={x:e.clientX,start:positions[index],direction:e.clientX<rect.left+rect.width/2?1:-1};
  canvas.setPointerCapture(e.pointerId);
  update(drag.start);
};
canvas.onpointermove=e=>{
  if(drag&&canvas.hasPointerCapture(e.pointerId)){
    const distance=(e.clientX-drag.x)*drag.direction;
    update(drag.start+distance/(canvas.clientWidth*[.19,.14,.12][index]));
  }
};
canvas.onlostpointercapture=()=>{drag=null};
function inscribe(){
  const wall=byId('inscription');
  wall.replaceChildren();
  const empty=fields.every(field=>!field.value.trim());
  fields.forEach((field,i)=>{
    if(i){
      const symbol=document.createElement('em');
      symbol.textContent=i===1?'+':'=';
      wall.append(symbol);
    }
    const word=document.createElement('span');
    word.textContent=empty?field.placeholder:field.value.trim()||'?';
    wall.append(word);
  });
}
byId('form').oninput=inscribe;
function openWork(workIndex){
  if(workDialog.open)return;
  stop();
  drag=null;
  index=workIndex;
  const [,title,body,concept,description,,alt]=works[index];
  const visitor=index===3;
  byId('title').textContent=title;
  byId('number').textContent=visitor?'관객의 벽':'작품 '+(index+1)+' / 3';
  byId('body').textContent=body;
  byId('inscription').hidden=byId('form').hidden=!visitor;
  byId('idea').hidden=canvas.hidden=document.querySelector('.transport').hidden=visitor;
  if(visitor)inscribe();
  else{
    const label=document.createElement('b');
    label.textContent=concept;
    byId('idea').replaceChildren(label,description);
    canvas.setAttribute('aria-label',alt);
  }
  directory.hidden=true;
  directoryToggle.setAttribute('aria-expanded','false');
  workDialog.showModal();
  if(!visitor)update(positions[index]);
}
workDialog.addEventListener('close',()=>{
  stop();
  drag=null;
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  if(!byId('museum-canvas').hidden)byId('museum-canvas').focus({preventScroll:true});
  else directoryToggle.focus({preventScroll:true});
});
const directoryToggle=byId('directory-toggle');
const directory=byId('directory');
directoryToggle.onclick=()=>{
  directory.hidden=!directory.hidden;
  directoryToggle.setAttribute('aria-expanded',String(!directory.hidden));
};
for(const button of directory.querySelectorAll('[data-work]')){
  button.onclick=()=>openWork(Number(button.dataset.work));
}
byId('notes').onclick=()=>byId('notes-dialog').showModal();
function openLinkedWork(){
  const linked=works.findIndex(work=>'#'+work[0]===location.hash);
  if(linked>=0)openWork(linked);
}
window.addEventListener('hashchange',openLinkedWork);
openLinkedWork();
new ResizeObserver(()=>{
  if(workDialog.open&&index!==3)paint(index,positions[index]);
}).observe(canvas);
