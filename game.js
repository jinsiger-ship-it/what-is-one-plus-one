const el = id => document.getElementById(id);
const tasks = [
  {place:'12번', name:'마우스 문의', hint:'게임 진행 중 · 조작 불가', symbol:'12'},
  {place:'18번', name:'라면 주문', hint:'조리 전 · 동료에게 부탁 가능', symbol:'18'},
  {place:'카운터', name:'좌석 문의', hint:'두 손님이 나란히 앉고 싶어 함', symbol:'↗'}
];
let time, active, records, ready, previous, audio;
const clock = minute => '21:'+String(minute).padStart(2,'0');
function tone(frequency=480) {
  if (!audio || el('sound').getAttribute('aria-pressed') !== 'true') return;
  const osc=audio.createOscillator(), gain=audio.createGain();
  osc.frequency.value=frequency;
  gain.gain.setValueAtTime(.055,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime+.17);
}
el('sound').onclick=()=>{
  const on=el('sound').getAttribute('aria-pressed')==='false';
  if(on && !audio) audio=new AudioContext();
  el('sound').setAttribute('aria-pressed',String(on));
  el('sound').textContent=on?'소리 켬':'소리 끔';
  tone();
};
el('about').onclick=()=>el('notes').showModal();

function screen(phase,title) {
  el('phase').textContent=phase;
  el('title').textContent=title;
  el('content').replaceChildren();
  el('clock').textContent=clock(time);
  el('count').textContent=records.filter(r=>r.end!==null).length+' / 3';
  const seated=records[2].end!==null;
  el('occupancy').textContent=seated?'전 좌석 이용 중':'빈자리 16 · 17번';
  pins.forEach((pin,i)=>{
    const done=records[i].end!==null;
    const pending=i===1 && ready!==null && !done;
    pin.className='pin'+(done?' done':pending?' pending':active===i?' current':'');
    pin.textContent=(done?'✓ ':'')+tasks[i].place+(pending?' · 조리':'');
    pin.disabled=active!==null || done || pending;
    pin.setAttribute('aria-label',tasks[i].place+' '+tasks[i].name+(done?' 완료':''));
    pin.onclick=()=>begin(i);
  });
  drawShop({seated});
  if(matchMedia('(prefers-reduced-motion: no-preference)').matches)
    el('content').animate([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:190});
}
function add(tag,className,html) {
  const node=document.createElement(tag);
  node.className=className;
  node.innerHTML=html;
  el('content').append(node);
  return node;
}
function action(label,callback,kind='primary') {
  const button=add('button',kind,label);
  button.onclick=()=>{tone();callback();el('title').focus()};
  return button;
}
function advance(minutes) {
  time+=minutes;
  if(ready!==null && time>=ready && records[1].end===null){
    records[1].end=ready;
    records[1].response='동료가 18번에 라면을 전달하고 주문이 맞는지 확인했다.';
    records[1].lesson='역할을 나누면 조리 중에도 다른 손님을 도울 수 있다.';
  }
}
function choose(label,minutes,callback) {
  action('<span>'+label+'</span><span class="tail">+'+minutes+'분</span>',()=>{
    records[active].steps.push(label);
    advance(minutes);
    callback();
  },'choice');
}
function queue() {
  active=null;
  const waiting=tasks.map((_,i)=>i).filter(i=>records[i].start===null);
  if(!waiting.length && records.every(r=>r.end!==null)) return results();
  screen('상황 분석 · 우선순위',waiting.length?'누구부터 도와줄까요?':'동료가 조리 중이에요');
  if(waiting.length) add('p','desc',(time?'아직 응대하지 않은 손님은 '+time+'분째 기다리고 있어요.':'동료 한 명과 근무 중입니다. 세 요청이 동시에 들어왔어요.')+' 매장의 말풍선이나 아래 요청을 누르세요.');
  waiting.forEach(i=>{
    const t=tasks[i];
    const btn=action('<span class="symbol">'+t.symbol+'</span><span>'+t.place+' · '+t.name+'<small>'+t.hint+'</small></span><span class="tail">→</span>',()=>begin(i),'choice');
    btn.onmouseenter=()=>pins[i].classList.add('hot');
    btn.onmouseleave=()=>pins[i].classList.remove('hot');
    pins[i].onmouseenter=()=>btn.classList.add('hot');
    pins[i].onmouseleave=()=>btn.classList.remove('hot');
  });
  if(ready!==null) add('p','tip',records[1].end===null?'동료가 라면을 조리 중입니다. '+clock(ready)+'에 전달합니다.':clock(ready)+' · '+records[1].response);
  if(!waiting.length) action('전달 확인하기 · +'+(ready-time)+'분',()=>{advance(ready-time);results()});
  else add('small','','선택한 행동에만 시간이 흐릅니다.');
}
function begin(i) {
  if(active!==null || records[i].start!==null) return;
  active=i;
  records[i].start=time;
  [mouse,food,seats][i]();
  el('title').focus();
}
function question(phase,title,quote) {
  screen(tasks[active].place+' · '+phase,title);
  add('p','quote',quote);
}
function back() {
  action('다른 요청 먼저 보기',()=>{records[active].start=null;queue()},'secondary');
}
function finish(response,lesson) {
  const record=records[active];
  Object.assign(record,{end:time,response,lesson});
  screen(tasks[active].place+' · 처리 완료','손님의 반응');
  add('p','quote',response);
  add('p','tip',lesson);
  add('small','','첫 응대까지 '+record.start+'분 · 처리에 '+(time-record.start)+'분');
  action(records.every(r=>r.end!==null)?'근무 결과 보기 →':'매장으로 돌아가기 →',queue);
  tone(740);
}
function mouse(){
  question('문제 정의','무엇부터 확인할까요?',time>=3?'“몇 분째 게임을 못 하고 있어요. 마우스 좀 봐주세요.”':'“게임 중인데 마우스가 안 움직여요.”');
  choose('“게임 밖에서도 커서가 안 움직이나요?”',1,()=>diagnose('“바탕화면에서는 움직여요.”','폐쇄형 질문으로 증상이 나타나는 범위를 좁혔어요.'));
  choose('“어떤 화면에서 언제부터 그랬어요?”',1,()=>diagnose('“설정 창을 열고 나서요. 바탕화면은 잘돼요.”','개방형 질문으로 문제가 시작된 순간까지 알아냈어요.'));
  choose('예비 마우스로 바로 교체한다',2,()=>diagnose('“바꿔도 똑같아요. 바탕화면에선 잘 움직이는데…”','교체 후에도 증상이 같아요. 이제 게임 화면을 살펴볼 차례예요.'));
  back();
}
function diagnose(reply,tip){
  question('목표 설정 · 해결안 선정','어디까지 확인할까요?',reply);
  add('p','desc',tip+' 게임 위에 설정 창이 열려 있어요.');
  const fix=()=>finish('“설정 창을 닫으니까 시점이 돌아가요. 이제 돼요!”','목표를 게임 안에서의 조작 회복으로 정하고, 손님이 직접 움직여 보며 해결을 확인했어요.');
  choose('설정 창을 닫고 게임에서 직접 조작해 보도록 한다',1,fix);
  choose('바탕화면에서 움직이는 걸 보고 응대를 마친다',1,()=>{
    question('재문의 · 피드백','12번에서 다시 불렀어요','“게임에서는 여전히 안 돼요.”');
    add('p','desc','손님이 하려던 동작을 기준으로 다시 확인해 보세요.');
    choose('설정 창을 닫고 게임 안에서 조작을 확인한다',1,fix);
  });
}
function food(){
  question('해결안 선정','라면은 누가 준비할까요?',time>=3?'“아까 주문했는데 얼마나 더 걸릴까요?”':'“18번 라면 하나요. 얼마나 걸려요?”');
  add('p','desc','주방에 동료가 있어요. 주문 전달에 1분, 조리와 배달에 3분이 걸립니다.');
  choose('동료에게 주문을 넘기고 4분 뒤 도착한다고 안내한다',1,()=>{
    ready=time+3;
    screen('18번 · 역할 분담','동료가 조리를 시작했어요');
    add('p','quote','“네, 자리에서 기다릴게요.”');
    add('p','tip',clock(ready)+'에 동료가 전달하고 확인합니다. 그동안 다른 요청을 처리할 수 있어요.');
    action('매장으로 돌아가기 →',queue);
  });
  choose('3분 걸린다고 안내하고 직접 조리해 전달한다',3,()=>finish('“네, 제가 주문한 거 맞아요!”','직접 조리하면 전달 시간을 줄일 수 있어요. 그동안 다른 요청이 얼마나 기다렸는지도 살펴보세요.'));
  back();
}
function seats(){
  question('조건 확인','어디로 안내할까요?',time>=3?'“기다렸는데 아직 둘이 붙어 앉을 수 있나요?”':'“친구랑 옆에 앉고 싶은데 두 자리 있나요?”');
  add('p','desc','매장 현황에서 두 자리의 위치와 사용 여부를 확인하세요.');
  const seat=()=>finish('“16번이랑 17번이네요. 같이 앉았어요!”','두 자리가 비어 있고 서로 붙어 있다는 조건을 모두 확인했어요. 매장에도 두 손님이 표시됩니다.');
  choose('16번과 17번을 안내하고 착석을 확인한다',1,seat);
  choose('17번과 18번을 안내한다',1,()=>{
    question('재문의 · 피드백','한 자리가 사용 중이에요','“18번에는 이미 사람이 있는데요?”');
    choose('빈자리 16번과 17번으로 다시 안내한다',1,seat);
  });
  back();
}
function results(){
  active=null;
  const order=[0,1,2].sort((a,b)=>records[a].start-records[b].start);
  const longest=order[2];
  const wait=records[longest].start;
  screen('근무 완료 · 실행과 피드백',time+'분 만에 세 요청을 해결했어요');
  add('p','desc',tasks[longest].place+' 손님이 첫 응대까지 가장 오래 기다렸어요 ('+wait+'분). 기록을 펼쳐 선택과 반응을 확인해 보세요.');
  order.forEach(i=>{
    const r=records[i];
    add('details','record','<summary>'+tasks[i].place+' · 대기 '+r.start+'분 · '+clock(r.end)+' 완료</summary><p>'+r.steps.join(' → ')+'</p><p>'+r.response+'</p><p>'+r.lesson+'</p>');
  });
  const overlap=ready===null?0:Math.min(3,Math.max(...records.filter((_,i)=>i!==1).map(r=>r.end))-(ready-3));
  add('p','tip',overlap>0?'동료가 조리하는 동안 '+overlap+'분을 다른 손님 응대에 썼어요. 다음에는 12번의 게임 중단 시간을 비교해 보세요.':'라면 주문을 먼저 동료에게 넘기면 다른 요청과 조리 시간을 겹칠 수 있어요. 12번 손님의 대기는 어떻게 달라질까요?');
  if(previous) add('small','','직전 근무와 비교 · 총 '+previous.time+' → '+time+'분 / 최장 대기 '+previous.wait+' → '+wait+'분 / 게임 중단 '+previous.mouse+' → '+records[0].end+'분');
  previous={time,wait,mouse:records[0].end};
  action('다른 순서로 다시 하기 ↺',reset);
}
function reset(){
  time=0;
  ready=null;
  records=tasks.map(()=>({start:null,end:null,steps:[]}));
  queue();
}
el('restart').onclick=()=>{
  if(time && !records.every(r=>r.end!==null) && !confirm('진행 중인 근무를 처음부터 다시 시작할까요?')) return;
  reset();
  el('title').focus();
};
reset();
