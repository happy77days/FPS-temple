// ═══════════════════════════════════════════════════════════════
// 입력: 터치·마우스·키보드
//   · 시선 돌리기 look(), 화면(#land) 포인터 처리 (탭이면 클릭 판정으로 넘긴다)
//   · 키보드 document.onkeydown (방향키 이동, E 상호작용, F 공양, H 안내, B 도감, R 입구, Esc)
//   · 입구로 돌아가기 homeWalk(), 조작 안내 창 helpWalk()
// ═══════════════════════════════════════════════════════════════
function look(dx,dy){if(sanctuary.busy||mode&&mode!==3)return;yaw+=dx*.004;pitch=Math.min(1.39,Math.max(-1.39,pitch-dy*.004))}
land.onpointerdown=e=>{if(mode===5){rubPointer(e,true);return}if(locked()||e.button!==0)return;land.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,n:0}}
land.onpointermove=e=>{if(mode===5){rubPointer(e,false);return}if(locked()||!drag||drag.id!==e.pointerId)return
let dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.n+=abs(dx)+abs(dy);drag.x=e.clientX;drag.y=e.clientY;look(dx,dy)}
document.addEventListener('mousemove',e=>{if(locked()&&!s)look(e.movementX,e.movementY)})
land.onpointerup=e=>{
if(mode===5){if(rub.id===e.pointerId)releaseRub();return}
if(e.button!==0)return
if(locked()||drag?.id===e.pointerId&&drag.n<7){
drag=null
let ray=new T.Raycaster();ray.setFromCamera(locked()?{x:0,y:0}:{x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},cam)
if(sanctuary.active){sanctuary.click(ray);return}
if(!mode||mode===3){clickWalk(ray);return}
if(mode===2){if(phase==='rack')pickSlot(ray);return}
if(mode&&mode!==3){playClick();return}
}drag=null}
land.onpointercancel=()=>{releaseRub();drag=null}
hint.onclick=stopWalk
window.addEventListener('blur',clearKeys)
document.addEventListener("pointerlockchange",clearKeys)
document.addEventListener('pointerlockerror',()=>msg('드래그로 시선을 돌릴 수 있습니다'))
document.onkeydown=e=>{
if(dlg.open)return
if(sanctuary.active){if(e.key==='Escape'){if(sanctuary.task==='drum')sanctuary.leaveDrum();else stopWalk()};return}
if(!mode&&e.key==='Escape')stopWalk()
if(mode&&e.key==='Escape'){playExit();return}
if(mode&&mode!==3){
if(['Space','KeyE','Enter'].includes(e.code)){e.preventDefault();if(!e.repeat)playClick()}return}
if(mode===3&&e.code==='KeyE'){if(!e.repeat)scan();return}
if(!mode&&e.code==='KeyF'&&ready(4)&&!e.repeat){visitMission(6);return}
keys[e.code]=true
if(!e.repeat&&e.code==='KeyE')interact(near)
if(!e.repeat&&e.code==='KeyH')helpWalk();if(!e.repeat&&e.code==='KeyB')openAtlas()
if(!e.repeat&&e.code==='KeyR')homeWalk()
}
document.onkeyup=e=>keys[e.code]=false
function homeWalk(){px=0;pz=12.25;pitch=-.04;yaw=.1;clearKeys();go(0)}
function helpWalk(){
  exitMouse();clearKeys()
  modal('산책 안내',(phone?'<p>화면을 손가락으로 밀어 둘러보고, 바닥을 톡 눌러 걸어가세요.</p><p>미션 아이콘이나 지도 번호를 길게 누르면 이름이 보입니다. 손을 떼고 짧게 탭하면 이동합니다. 이동 중에는 아래의 ×를 눌러 멈출 수 있습니다.</p><p>석상을 터치하면 도감에 기록됩니다. 대웅전은 정면 문을 터치해 들어가세요. 포대화상은 배의 금빛 테두리 안을 손가락으로 문질러 주세요.</p>':'<p>바닥을 클릭하면 금빛 원까지 걸어갑니다. 다른 바닥을 눌러 목적지를 바꾸거나 Esc로 멈추세요. 화면을 드래그하면 시선이 돌아갑니다.</p><p>아이콘, 지도 번호 또는 산책 기록을 누르면 해당 장소까지 자동으로 걸어갑니다. 포대화상과 그 앞 복전함은 각각 눌러 보세요.</p><p>십이지신상은 직접 누르면 도감에 기록됩니다. B키로 도감을 열 수 있습니다. 대웅전은 정면 문을 클릭해 들어가세요.</p><p>포대화상은 배의 금빛 테두리 안에서 마우스 왼쪽 버튼을 누른 채 여러 번 문질러 주세요.</p>')+'<p>'+names.slice(1).map((n,i)=>(i+1)+' · '+n).join('<br>')+'</p>'+btn('미션 선택','journal()','primary')+btn('입구로 돌아가기','homeWalk()'))
}
