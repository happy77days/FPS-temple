// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 건강한 손 한쪽으로 산책하기
//   · 기준 재기: calibStart(), calibTick()  편한 자세 2초 → 앞, 왼쪽, 오른쪽, 몸 쪽 순으로 방향별 범위(cal.dir)를 잰다
//   · 방향 판별: ratios(), control()      범위의 20% 이내 정지, 20~40% 미리 보기, 40% 이상 입력 (REST, FIRE)
//       전진은 밀고 있는 동안, 회전과 후진은 한 번만. 처음 위치(정지 영역)로 돌아와야 다음 입력을 받는다.
//   · 이동: drive()                        전진 속도(PACE), 30° 회전(TURN), 한 구간 후진(BACK). 천천히 출발하고 천천히 멈춘다.
//   · 길 안내: setDest(), guide, 바닥 화살표(chevrons)와 도착 고리(goalRing), 이동 진행 progress()
//   · 커서: anchorCursor(), cursorPoint()  메뉴에서 건강한 손의 움직임을 화면 좌표로 바꾼다
//   숫자(20%, 40%, 30°, 속도)는 사용성 시험에서 조정할 값이라 이 파일 맨 위에 모았다.
// ═══════════════════════════════════════════════════════════════
const rehabWalk=(()=>{
 const REST=.2,FIRE=.4          // 정지 영역과 입력 기준 (잰 범위에 대한 비율)
 const PACE=1.25,ACCEL=.9,BRAKE=1.8   // 전진 속도(m/s), 출발 가속과 멈춤 감속(m/s²)
 const TURN=pi/6,TURN_TIME=1.2  // 한 번에 도는 각도와 걸리는 시간(초)
 const BACK=1.2,BACK_TIME=1.8   // 한 구간 후진 거리(m)와 시간(초)
 const ARRIVE=2.6               // 목적지까지 남은 길이 이만큼이면 나머지는 자동으로 걸어 도착한다 (m)
 const order=['F','L','R','B']
 const words={F:'앞으로',L:'왼쪽으로',R:'오른쪽으로',B:'몸 쪽으로'}
 const cal={side:'R',base:null,dir:{},tilt:0}

 // ── 기준 재기 ──
 const calib={step:-1,still:0,sum:[0,0],n:0,far:null,reach:0,out:false,note:''}
 function resetStep(){calib.far=null;calib.reach=0;calib.out=false}
 function calibStart(side){
  cal.side=side;cal.base=null;cal.dir={}
  Object.assign(calib,{step:-1,still:0,sum:[0,0],n:0,note:''});resetStep()
 }
 // hand: 건강한 쪽 손목 (없으면 null). 반환: 'lost' | 'posture' | 'measure' | 'done'
 function calibTick(hand,dt){
  if(calib.step>=order.length)return 'done'
  if(!hand){calib.still=0;calib.n=0;calib.sum=[0,0];return 'lost'}
  if(calib.step<0){
   // 편한 자세: 손이 2초 동안 가만히 있으면 그 평균 위치가 처음 위치다.
   if(hand.speed<.25){calib.still+=dt;calib.sum[0]+=hand.x;calib.sum[1]+=hand.y;calib.n++}
   else{calib.still=0;calib.n=0;calib.sum=[0,0]}
   if(calib.still>=2&&calib.n){
    cal.base=[calib.sum[0]/calib.n,calib.sum[1]/calib.n];cal.tilt=rehabTracker.pose.tilt
    calib.step=0;resetStep();chime(660)
   }
   return 'posture'
  }
  const d=[hand.x-cal.base[0],hand.y-cal.base[1]],length=Math.hypot(d[0],d[1])
  if(length>calib.reach){calib.reach=length;calib.far=d}
  if(calib.reach>=.14)calib.out=true
  // 멀리 갔다가 처음 위치 근처로 돌아오면 그 방향의 범위를 저장한다.
  if(calib.out&&length<Math.max(.07,calib.reach*.3)&&hand.speed<.6){
   const v=calib.far,alike=Object.values(cal.dir).some(u=>u&&(u[0]*v[0]+u[1]*v[1])/Math.hypot(u[0],u[1])/calib.reach>.85)
   if(calib.reach<.15)calib.note='조금 더 크게 움직여 볼까요?'
   else if(alike)calib.note='앞에서 잰 방향과 비슷해요. '+words[order[calib.step]]+' 움직여 주세요.'
   else{cal.dir[order[calib.step]]=v;calib.step++;calib.note='';chime(calib.step===order.length?880:660)}
   resetStep()
  }
  return calib.step>=order.length?'done':'measure'
 }
 // 움직이기 어려운 방향은 건너뛴다. 그 방향 조작은 꺼지고 자동 걷기로 대신한다.
 function calibSkip(){if(calib.step>=0&&calib.step<order.length){cal.dir[order[calib.step]]=null;calib.step++;calib.note='';resetStep()}}
 const calibrated=()=>!!cal.base&&calib.step>=order.length

 // ── 방향 판별 ──
 // 처음 위치에서 벗어난 정도를 방향별 범위에 대한 비율로 바꾼다. 너무 작게 잰 범위는 떨림에 흔들리지 않게 최소 길이로 본다.
 function ratios(hand,origin=cal.base,mirror=false){
  const dx=hand.x-origin[0],dy=hand.y-origin[1],out={}
  for(const key of order){
   let v=cal.dir[key],sign=1
   if(!v&&mirror){v=cal.dir[{F:'B',B:'F',L:'R',R:'L'}[key]];sign=-1}
   if(!v){out[key]=0;continue}
   const n=Math.hypot(v[0],v[1])
   out[key]=Math.max(0,sign*(dx*v[0]+dy*v[1])/n/Math.max(.18,n))
  }
  return out
 }
 const ctl={latched:'',preview:'',armed:false,fire:''}
 function control(hand,dt){
  const r=ratios(hand)
  let best='',top=0,second=0
  for(const key of order){const v=r[key];if(v>top){second=top;top=v;best=key}else if(v>second)second=v}
  ctl.fire=''
  if(top<REST){
   ctl.latched='';ctl.preview='';ctl.armed=true
   // 가만히 쉬는 동안 처음 위치를 조금씩 따라가 자세가 살짝 바뀌어도 어긋나지 않게 한다.
   if(hand.speed<.15){const k=1-Math.exp(-dt/6);cal.base[0]+=k*(hand.x-cal.base[0]);cal.base[1]+=k*(hand.y-cal.base[1])}
   return
  }
  if(ctl.latched||!ctl.armed){ctl.preview='';return}
  // 대각선은 비율이 큰 한 방향만 고르고, 거의 같으면 기다린다.
  if(top-second<.05){ctl.preview='';return}
  if(top>=FIRE){ctl.latched=ctl.fire=best;ctl.armed=false;ctl.preview=''}
  else ctl.preview=best
 }
 // 인식이 끊기거나 메뉴를 닫은 뒤에는 처음 위치에서 다시 시작한다.
 function release(){ctl.latched=ctl.preview=ctl.fire='';ctl.armed=false;mv.target=0}
 function reanchor(hand){cal.base=[hand.x,hand.y];release()}

 // ── 이동 ──
 const mv={speed:0,target:0,turn:null,back:null,stuck:0}
 function fire(dir){
  if(dir==='L'||dir==='R')mv.turn={from:yaw,by:dir==='L'?-TURN:TURN,t:0}
  if(dir==='B')mv.back={done:0,t:0}
 }
 const busy=()=>!!(mv.turn||mv.back)
 function halt(){mv.speed=mv.target=0;mv.turn=mv.back=null}
 // 매 프레임: 전진 중이면 걷고, 회전과 후진은 시작한 한 번을 끝까지 부드럽게 마친다. 화면을 위아래로 흔들지 않는다.
 function drive(dt){
  mv.target=ctl.latched==='F'&&!busy()?PACE:0
  mv.speed=mv.target>mv.speed?Math.min(mv.target,mv.speed+ACCEL*dt):Math.max(mv.target,mv.speed-BRAKE*dt)
  if(mv.turn){
   const tn=mv.turn;tn.t=Math.min(1,tn.t+dt/TURN_TIME)
   yaw=tn.from+tn.by*ease(0,1,tn.t)
   if(tn.t===1)mv.turn=null
  }
  if(mv.back){
   const b=mv.back;b.t=Math.min(1,b.t+dt/BACK_TIME)
   const want=BACK*ease(0,1,b.t),d=want-b.done;b.done=want
   const x=px-sin(yaw)*d,z=pz+cos(yaw)*d
   if(can(x,pz))px=x;if(can(px,z))pz=z
   if(b.t===1)mv.back=null
  }
  if(mv.speed>0){
   // 길 안내 방향과 50° 안으로 맞으면 그쪽으로 천천히 돌려 준다 (30°씩만 돌 수 있어서 생기는 어긋남을 메운다).
   const next=nav.guide.find(q=>Math.hypot(q[0]-px,q[1]-pz)>.5)
   if(next&&mv.target){
    const want=Math.atan2(next[0]-px,pz-next[1]),off=Math.atan2(sin(want-yaw),cos(want-yaw))
    if(abs(off)<.87)yaw+=Math.max(-.5*dt,Math.min(.5*dt,off))
   }
   const d=mv.speed*dt,x=px+sin(yaw)*d,z=pz-cos(yaw)*d,ox=px,oz=pz
   if(can(x,pz))px=x;if(can(px,z))pz=z
   mv.stuck=Math.hypot(px-ox,pz-oz)<d*.2?mv.stuck+dt:0
  }else mv.stuck=0
  pitch+=(-.07-pitch)*(1-Math.exp(-dt*2))
 }

 // ── 길 안내 ──
 const nav={mission:null,pose:null,guide:[],remain:0,total:1,at:[1e9,0],checked:0}
 const gold=new T.MeshBasicMaterial({color:0xffd98a,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide})
 const shape=new T.Shape()
 for(const [i,[x,y]] of [[0,.26],[.3,-.06],[.3,-.2],[0,.1],[-.3,-.2],[-.3,-.06]].entries())i?shape.lineTo(x,y):shape.moveTo(x,y)
 const chevronGeometry=new T.ShapeGeometry(shape);chevronGeometry.rotateX(-pi/2)
 const chevrons=Array.from({length:6},()=>{const m=new T.Mesh(chevronGeometry,gold.clone());m.visible=false;m.renderOrder=3;world.add(m);return m})
 const goalRing=new T.Mesh(new T.RingGeometry(.34,.43,48),gold);goalRing.rotation.x=-pi/2;goalRing.visible=false;goalRing.renderOrder=3;world.add(goalRing)
 const ground=(x,z)=>.05+(abs(x+6)<.6?bridge(z):0)
 function setDest(mission){
  nav.mission=mission;nav.pose=mission?missionPose(mission.game):null
  nav.guide=[];nav.at=[1e9,0];nav.total=0
  if(mission)survey(true)
  else hideGuide()
 }
 function hideGuide(){for(const c of chevrons)c.visible=false;goalRing.visible=false}
 // 지금 자리에서 목적지까지의 길을 다시 찾는다. 40cm 넘게 움직였을 때만 한다.
 function survey(force){
  if(!nav.pose||sanctuary.active)return
  if(!force&&Math.hypot(px-nav.at[0],pz-nav.at[1])<.4)return
  nav.at=[px,pz]
  const path=pathTo(nav.pose[0],nav.pose[1])
  const here=Math.hypot(px-nav.pose[0],pz-nav.pose[1])
  if(path.length||here<.05)nav.guide=path
  let length=0,x=px,z=pz
  for(const [a,b] of nav.guide){length+=Math.hypot(a-x,b-z);x=a;z=b}
  nav.remain=length
  if(!nav.total)nav.total=Math.max(1,length)
 }
 // 길 위 1.3m 앞부터 0.9m 간격으로 화살표를 놓는다.
 function drawGuide(t){
  if(!nav.pose||sanctuary.active||!nav.guide.length){hideGuide();return}
  let x=px,z=pz,walked=0,n=0,want=1.3
  for(const [a,b] of nav.guide){
   const length=Math.hypot(a-x,b-z)
   while(n<chevrons.length&&want<=walked+length&&want<nav.remain-.7){
    const f=(want-walked)/length,c=chevrons[n],cx=x+(a-x)*f,cz=z+(b-z)*f
    c.position.set(cx,ground(cx,cz),cz);c.rotation.y=-Math.atan2(a-x,z-b);c.visible=true
    c.material.opacity=.5+.4*(.5+.5*sin(t*.004-n*.9))
    n++;want+=.9
   }
   walked+=length;x=a;z=b
  }
  for(;n<chevrons.length;n++)chevrons[n].visible=false
  goalRing.position.set(nav.pose[0],ground(nav.pose[0],nav.pose[1])+.01,nav.pose[1]);goalRing.visible=nav.remain>.6
 }
 // 이동 진행: 처음 잰 길이를 3~4m 구간으로 나눠 지금 몇 번째 구간인지 알려 준다.
 function progress(){
  const segments=Math.max(1,Math.min(5,Math.round(nav.total/3.5)))
  const f=nav.total?Math.min(1,Math.max(0,1-nav.remain/nav.total)):1
  return {segments,now:Math.min(segments,Math.floor(f*segments)+1),fraction:f}
 }
 const arriving=()=>!!nav.pose&&nav.remain<ARRIVE&&(nav.guide.length>0||nav.remain<.05)

 // ── 커서 ──
 const cur={origin:null,x:0,y:0,still:0}
 function anchorCursor(hand){cur.origin=hand?[hand.x,hand.y]:null;cur.still=0}
 // rect: 커서가 움직일 화면 영역. 범위의 80%까지 움직이면 가장자리에 닿는다.
 function cursorPoint(hand,rect,dt){
  if(!cur.origin){
   // 손이 0.6초쯤 가만히 있으면 그 자리를 화면 가운데로 삼는다.
   cur.still=hand.speed<.3?cur.still+dt:0
   if(cur.still<.6)return null
   cur.origin=[hand.x,hand.y];cur.x=cur.y=0
  }
  const r=ratios(hand,cur.origin,true),k=1-Math.exp(-dt*9)
  cur.x+=k*(Math.max(-1,Math.min(1,(r.R-r.L)/.8))-cur.x)
  cur.y+=k*(Math.max(-1,Math.min(1,(r.B-r.F)/.8))-cur.y)
  return [rect.left+rect.width*(.5+.5*cur.x),rect.top+rect.height*(.5+.5*cur.y)]
 }
 return {cal,calib,calibStart,calibTick,calibSkip,calibrated,order,words,ratios,ctl,control,release,reanchor,mv,fire,busy,halt,drive,nav,setDest,survey,drawGuide,hideGuide,progress,arriving,anchorCursor,cursorPoint}
})()
