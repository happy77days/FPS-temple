// ═══════════════════════════════════════════════════════════════
// 프레임 루프와 시작
//   frame(t): 매 프레임 순서 = (재활 모드 입력) → 잉어 → 바람(소나무·마당 연등 줄·거치대 연등) → 법당 tick → 이동/표식/손동작 → LOD → 소리 → 반사 → 렌더
//   prepareShaders(): 시작 화면에서 셰이더를 미리 만든다 (boot.js 가 첫 장면을 그린 직후 부른다).
//   마지막 줄에서 법당 준비를 시작하고 dawn.seal() 로 로딩 집계를 닫는다.
// ═══════════════════════════════════════════════════════════════

function frame(t){requestAnimationFrame(frame);if(phone&&!mobileFrame(t))return;let dt=Math.min(journey ? .18 :.06,Math.max(0,(t-last)/1000));last=t;if(s)return
// 재활 모드(js/rehab/flow.js): 웹캠 동작을 읽어 이동과 미션에 반영한다. 꺼져 있으면 아무 일도 하지 않는다.
window.rehab?.before(t,dt)
swimKoi(t)
pineWind.value=lanternWind.value=t*.001;swayLanterns(t)
if(!sanctuary.tick(t,dt)){
if(!mode||mode===3)move(dt)
if(!mode)hud();else if(mode===3){drawmap()}else handMotion(t)
}
window.rehab?.after(t,dt)
updateDetails()
mixWater()
let show=hands.visible;hands.visible=false;animateCoast(t);hands.visible=show;sanctuary.render()}
window.walkReset=()=>{if(mode)playExit();clearKeys()}
// 미션 도중 화면이 멈추지 않도록, 처음 쓸 때 시간이 걸리는 준비를 시작 화면에서 끝낸다.
// 1) 셰이더: 손에 붙은 조명(handFill)은 손이 보일 때만 켜진다. 조명 개수가 바뀌면 모든 재질이 셰이더를 새로 만들어야 해서,
//    그대로 두면 손이 처음 나오는 순간(첫 미션, 법당 문 열기)에 1~3초 멈춘다. 손이 있을 때와 없을 때, 그리고 반사 그림용 셰이더를
//    모두 만들어 둔다. compile 은 법당 안처럼 아직 보이지 않는 물체도 포함한다. 마지막은 평소 상태(손 없음, 화면)로 끝낸다.
// 2) 텍스처: 법당 안처럼 나중에 보이는 물체의 그림을 미리 그래픽 카드로 보낸다.
function prepareShaders(){
 const shown=hands.visible,sent=new Set()
 world.traverse(o=>{
  for(const m of [].concat(o.material||[]))for(const v of Object.values(m)){
   if(!v||!v.isTexture||sent.has(v)||!v.image||v.image.complete===false||!v.image.width)continue
   sent.add(v);gpu.initTexture(v)
  }
 })
 hands.visible=true;gpu.compile(world,cam)
 hands.visible=false
 gpu.setRenderTarget(reflectTarget);gpu.compile(world,rcam);gpu.setRenderTarget(null)
 gpu.compile(world,cam)
 hands.visible=shown
}
go(0);sanctuary.prepare();dawn.seal()
