// ═══════════════════════════════════════════════════════════════
// 미션 4 · 일출 보기 (11초 감상, 합장은 선택)
//   · sunriseHit: 바다 쪽을 눌렀을 때 일출 미션으로 판정하는 영역
//   · sunriseMotion(): 해가 떠오르는 밝기 변화와 합장 손동작, 완료 판정
//   하늘과 해의 모양은 js/scenes/sky-sea.js 의 air(). 감상 시간은 js/core/state.js 의 duration[4].
// ═══════════════════════════════════════════════════════════════
const sunriseHit=new T.Box3(V(10.3,0,5),V(11,3,10))
// 일출 진행(밝기, 햇빛 세기)과 합장 손동작. u: 미션 시작 후 경과(초)
function sunriseMotion(t,u){
rememberTime(4,t-started)
let r=Math.min(1,Math.max(0,u)/11),rise=r*r*(3-2*r)
dayLight.value=rise;land.style.filter='brightness('+(.48+.52*rise)+') saturate('+(.72+.28*rise)+')';sunLight.intensity=.38+2.12*rise
if(r===1&&(phase==='rise'||!sun)){sun=true;elapsed[4]=0;update();if(phase==='rise')phase='day';info.textContent='일출 감상 완료';chime(524)}
if(phase==='praying'){
let h=Math.max(0,(t-wishTime)*.001),lift=ease(0,1.43,h)-ease(3.92,5.32,h),join=ease(.42,1.61,h)-ease(3.54,4.96,h),bow=ease(1.65,2.43,h)-ease(2.69,3.58,h)
cam.rotation.x=-.023-.09*bow
for(let [arm,sign] of [[right,1],[left,-1]]){
arm.position.set(sign*(-.00135+.17*(1-join)),-.128-.0022*(sign<0)-.46*(1-lift)-.025*bow+.002*sin(4*h),-.372-.04*bow)
arm.rotation.set(-.36+.014*(sign<0)-.18*(1-lift),sign*.28*(1-join),sign*.3*(1-join))
}
if(h>=5.33){hands.visible=false;phase=sun?'day':'rise';msg('소원이 이루어지길 기원합니다');action.hidden=false;action.textContent='다시 감상'}
}
}
