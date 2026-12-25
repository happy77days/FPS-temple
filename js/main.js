// ═══════════════════════════════════════════════════════════════
// 프레임 루프와 시작
//   frame(t): 매 프레임 순서 = 잉어 → 바람(소나무·연등) → 법당 tick → 이동/표식/손동작 → LOD → 소리 → 반사 → 렌더
//   마지막 줄에서 법당 준비를 시작하고 dawn.seal() 로 로딩 집계를 닫는다.
// ═══════════════════════════════════════════════════════════════

function frame(t){requestAnimationFrame(frame);if(phone&&!mobileFrame(t))return;let dt=Math.min(journey ? .18 :.06,Math.max(0,(t-last)/1000));last=t;if(s)return
swimKoi(t)
pineWind.value=t*.001;swayLanterns(t)
if(!sanctuary.tick(t,dt)){
if(!mode||mode===3)move(dt)
if(!mode)hud();else if(mode===3){drawmap()}else handMotion(t)
}
updateDetails()
mixWater()
let show=hands.visible;hands.visible=false;animateCoast(t);hands.visible=show;sanctuary.render()}
window.walkReset=()=>{if(mode)playExit();clearKeys()}
go(0);sanctuary.prepare();dawn.seal()
