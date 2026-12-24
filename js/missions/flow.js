// ═══════════════════════════════════════════════════════════════
// 미션 공통 진행 (야외 미션 1~6)
//   · mode: 현재 미션 번호(0이면 산책 중), phase: 미션 안의 단계
//   · startPlay(m): 미션 시작. 미션별 시작 위치, 안내 문구, 버튼 글자는 여기서 정한다.
//   · resetMode()/playExit(): 미션 종료와 뒷정리
//   · playClick(): 가운데 버튼(#action)이나 화면을 눌렀을 때
//   · handMotion(t): 매 프레임 미션별 동작 함수로 넘긴다
//       1 coinMotion → 1-coin.js      2 lanternMotion → 2-lantern.js
//       4 sunriseMotion → 4-sunrise.js   5 rubPose, 6 giveCoin → 5-6-budai.js
//   법당 미션 7~9는 mode를 쓰지 않고 7-9-sanctuary.js 안에서 따로 진행한다.
// ═══════════════════════════════════════════════════════════════
let mode=0,originPose=null,started=0,shot=null,flight=null,heldPower=0,foundMark=null,phase='',wishTime=0
const playBar=$('#playBar'),action=$('#action'),info=$('#readout'),tip=$('#tip'),powerUI=$('#powerUI')

function zoomTo(fov){if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}}
function resetMode(returnPose=true){
if(mode===2&&phase==='hanging')lamps[selectedSlot].lamp.visible=true
if(mode===5){
  releaseRub();belly.hidden=true;right.rotation.order='XYZ'
}
if(mode===6)soften('coin',0)
zoomTo(74)
if(mode&&returnPose&&originPose&&mode!==3)[px,pz,yaw,pitch]=originPose
if(shot){world.remove(shot);shot=null}
if(flight){world.remove(flight);flight=null}
if(foundMark){world.remove(foundMark);foundMark=null}
mode=0;originPose=null;phase='';dlg.close();clearKeys();hands.visible=targetRing.visible=false
body.removeAttribute('data-mode');playBar.hidden=true;powerUI.hidden=true;land.style.filter='';dayLight.value=1;sunLight.intensity=2.5;lastMirror=-1;msg('');update();if(returnPose)move(0)
}
function startPlay(m){if(!window.rigDone&&m!==3){msg('손 모델을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');return}action.disabled=false;right.rotation.x=left.rotation.x=0;
if(mode===3&&m===3){scan();return}
if(mode)resetMode(false)
exitMouse();clearKeys();mode=m;originPose=[px,pz,yaw,pitch];body.dataset.mode=m;started=performance.now();phase='ready';step=0
playBar.hidden=false;action.hidden=false;powerUI.hidden=m!==1;tip.hidden=false;tip.textContent='';info.textContent=''
right.visible=true;left.visible=m!==1;right.rotation.set(0,0,0);left.rotation.set(0,0,0);hands.visible=m===1||m===2;lucky.visible=m===1;lamp3.visible=m===2
// ── 1 동전 던지기: 다리 중앙에서 돌그릇을 내려다본다
if(m===1){
px=-6;pz=2;yaw=pi/2;pitch=-1.08;targetRing.visible=true
right.pose('coin');action.textContent='동전 던지기';tip.textContent=phone?'눈금이 금빛 구간에 오면 화면을 터치하세요':'눈금이 금빛 구간에 오면 클릭 또는 Space'
}
// ── 2 연등 달기: 거치대 앞
if(m===2){
px=0;pz=.65;yaw=0;pitch=-.17;right.pose('open');left.pose('open');overview()
}
// ── 3 12지신 찾기: 자리를 옮기지 않고 걸어 다니며 찾는다
if(m===3){action.textContent=phone?'도감':'도감 B';tip.textContent=phone?'바닥을 탭해 이동하고 석상을 터치하세요':'바닥을 눌러 이동하고 석상을 클릭하세요';counter()}
// ── 4 일출 보기: 동쪽 난간 앞
if(m===4){
px=9.48;pz=7.3;yaw=1.32;pitch=-.023;info.textContent='동해 일출';tip.textContent='';action.textContent='두 손 모아 소원 빌기';phase='rise'
if(!sun&&elapsed[4]){started-=elapsed[4];info.textContent='동해 일출 · 이어보기'}
}
// ── 5 포대화상 배 문지르기: 제단 정면
if(m===5){
  px=bx;pz=bz+Math.max(2.71,1.04/cam.aspect+.79);yaw=0;pitch=.055
  phase='rub';action.hidden=true;hands.visible=true;left.visible=false;right.pose('flat')
  Object.assign(rub,{u:.7,v:.5,tx:.7,ty:.5,press:0,stamp:started})
  move(0);belly.hidden=false;bellyArea();rubStatus()
  tip.textContent='금빛 테두리 안을 누른 채 좌우로 문질러 주세요'
}
// ── 6 복전함 공양하기: 복전함을 내려다본다
if(m===6){
  px=bx;pz=bz+2.62;yaw=0;pitch=-.692
  info.textContent=names[m];tip.textContent='가상 동전 한 닢을 올립니다'
  action.textContent=elapsed[m]?'공양 이어가기':'동전 넣기'
  right.pose('coin');left.visible=false;hands.visible=lucky.visible=true
}
move(0);lastMirror=-1;msg('')
}
function playClick(){
if(dlg.open||!mode)return
if(mode===5||mode===6){shrineAction();return}
if(mode===1&&!shot){
if(c>=3){c=0;update();hands.visible=lucky.visible=true;action.textContent='동전 던지기';return}
shot=lucky.clone();world.add(shot);shot.visible=false;lucky.visible=true
shot.userData={slot:c,t:performance.now(),start:lucky.getWorldPosition(V(0,0,0)),v:heldPower,scale:lucky.getWorldScale(V(0,0,0)).x}
shot.position.copy(shot.userData.start);action.disabled=true
}
else if(mode===2)wishInput()
else if(mode===3)openAtlas()
else if(mode===4){
if(phase==='praying')return
if(action.textContent==='다시 감상'){started=performance.now()-elapsed[4];phase='rise';tip.textContent='';action.textContent='두 손 모아 소원 빌기';return}
phase='praying';wishTime=performance.now();hands.visible=true;left.visible=right.visible=true
right.pose('prayer');left.pose('prayer');action.hidden=true
}}
function handMotion(t){
let k=Math.min(1,cam.aspect/1.2),u=(t-started)/1000
hands.scale.setScalar(k);hands.position.set(0,0,-.45*(1-k))
hands.rotation.set(0,0,0);right.scale.set(1,1,1);left.scale.set(-1,1,1)
if(mode===5){rubPose(t);return}
if(mode===6&&phase!=='finished'){giveCoin(t,k);return}
if(mode===1)coinMotion(t,u)
if(mode===2)lanternMotion(t,u,k)
if(mode===4)sunriseMotion(t,u)
}

function playExit(){if(mode===2&&phase==="hanging")update();resetMode();right.rotation.x=left.rotation.x=0;action.disabled=false;lucky.visible=true}
action.onclick=playClick;$('#backWalk').onclick=playExit
