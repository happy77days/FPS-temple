// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 건강한 손 한쪽으로 산책하기
//   · 방향: 앞으로 밀면 전진, 몸 쪽으로 당기면 후진, 왼쪽·오른쪽으로 옮기면 회전.
//       좌우는 거울처럼 보이는 미리보기 화면 그대로 고정이다 (AXIS). 화면 속 손이 왼쪽으로 가면 좌회전, 오른쪽이면 우회전.
//       앞뒤는 기준 재기에서 환자가 실제로 움직인 방향을 쓴다. 앞으로 미는 동작은 카메라 위치에 따라 화면에서 아래로,
//       비스듬히, 또는 깊이로만 보이므로 화면 축에 고정할 수 없다 (위로 올리면 전진으로 고정했더니 앞으로 밀 때 후진이 됐다).
//   · 기준 재기: calibStart(), calibTick()  편한 자세 2초 → 앞, 왼쪽, 오른쪽, 몸 쪽 순으로 방향별 범위(cal.dir)를 잰다
//   · 방향 판별: measure(), control()      손이 움직인 방향이 잰 방향 가운데 어느 것에 가장 가까운지로 고른다.
//       범위의 20% 이내 정지, 20~40% 미리 보기, 40% 이상 입력 (REST, FIRE). 전진은 밀고 있는 동안, 회전과 후진은 한 번만.
//       가장 멀리 민 곳의 절반(LET_GO) 아래로 되돌리면 입력이 풀리고, 손이 멈춘 자리가 다음 입력의 처음 위치(anchor)가 된다.
//       처음 위치로 정확히 돌아오지 않아도 된다. 되돌아오는 움직임이 반대 방향 입력으로 읽히지 않게 평소 자리(cal.base)도 함께 본다.
//   · 손 위치는 [옆, 위아래, 깊이] 세 값으로 본다 (vec). 정면에서 찍는 카메라는 "앞으로 밀기"가 화면에서 거의 안 움직이고
//       깊이만 변하므로, 깊이가 없으면 앞뒤를 좌우와 가를 수 없다. 깊이가 너무 흔들리면 기준 재기에서 끈다 (cal.depth).
//   · 이동: drive()                        전진 속도(PACE), 30° 회전(TURN), 한 구간 후진(BACK). 천천히 출발하고 천천히 멈춘다.
//   · 길 안내: setDest(), guide, 바닥 화살표(chevrons)와 도착 고리(goalRing), 이동 진행 progress()
//   · 커서: anchorCursor(), cursorPoint()  메뉴에서 건강한 손의 움직임을 화면 좌표로 바꾼다
//   숫자(20%, 40%, 30°, 속도)는 사용성 시험에서 조정할 값이라 이 파일 맨 위에 모았다.
//   고친 뒤에는 tests/rehab-sim.cjs 로 확인한다 (카메라 원근, 떨림, 어긋난 복귀를 흉내 낸 방향 인식 검사).
// ═══════════════════════════════════════════════════════════════
const rehabWalk=(()=>{
 const REST=.2,FIRE=.4          // 정지 영역과 입력 기준 (잰 범위에 대한 비율)
 const LET_GO=.5                // 가장 멀리 민 곳의 이 비율 아래로 되돌리면 입력을 푼다 (정지 영역까지 다 돌아오지 않아도 된다)
 const CONFIRM=.2               // 같은 방향으로 입력 기준을 이 시간(초) 넘게 넘어야 입력으로 친다. 튀는 값과 스쳐 가는 방향을 거른다.
 const SETTLE=.5                // 손이 이 시간(초) 한자리에 머물면 멈췄다고 본다
 const DEPTH=.6                 // 깊이를 화면 위 움직임에 견준 비중. 깊이는 더 흔들려서 낮게 잡는다. 0 이면 깊이를 쓰지 않는다.
 const PACE=1.25,ACCEL=.9,BRAKE=1.8   // 전진 속도(m/s), 출발 가속과 멈춤 감속(m/s²)
 const TURN=pi/6,TURN_TIME=1.2  // 한 번에 도는 각도와 걸리는 시간(초)
 const BACK=1.2,BACK_TIME=1.8   // 한 구간 후진 거리(m)와 시간(초)
 const ARRIVE=2.6               // 목적지까지 남은 길이 이만큼이면 나머지는 자동으로 걸어 도착한다 (m)
 const order=['F','L','R','B']
 const words={F:'앞으로',L:'왼쪽으로',R:'오른쪽으로',B:'몸 쪽으로'}
 // 좌우는 거울 모드로 고정한다. 손목 좌표는 뒤집지 않은 영상 기준(x 는 환자의 왼쪽이 +)이고 미리보기는 좌우를 뒤집어
 // 보여 주므로, x 가 커지는 쪽이 화면에서 왼쪽이다. 앞뒤(F, B)는 여기에 없고 기준 재기에서 잰 방향을 쓴다.
 const AXIS={L:[1,0,0],R:[-1,0,0]}
 // base: 평소 손을 두는 자리, dir: 방향별로 잰 움직임, depth: 깊이를 쓰는지(1) 끄는지(0), noise: 가만히 있을 때의 떨림(sd 는 축별)
 const cal={side:'R',base:null,dir:{},tilt:0,depth:1,noise:.01,sd:[0,0,0]}
 const vec=hand=>[hand.x,hand.y,DEPTH*cal.depth*(hand.d||0)]
 const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],norm=v=>Math.hypot(v[0],v[1],v[2]),inner=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 // 손이 한자리(반지름 r 안)에 머문 시간을 잰다. 속도가 아니라 자리로 보므로 손이 조금 떨려도 멈춘 것으로 친다.
 function stillness(){
  let ref=null,t=0
  return {tick(p,dt,r){if(!ref||norm(minus(p,ref))>r){ref=p;t=0}else t+=dt;return t},reset(){ref=null;t=0}}
 }

 // ── 기준 재기 ──
 // reach: 이번 방향에서 처음 위치로부터 가장 멀리 간 거리, far: 그때의 움직임
 // flat, along: 좌우를 잴 때만 쓴다. 화면 위에서 가장 멀리 간 거리와, 그 가운데 재는 쪽(AXIS)으로 간 거리
 const calib={step:-1,still:0,far:null,reach:0,flat:0,along:0,out:false,back:0,note:'',edge:false,stat:null,other:null,tries:0}
 function resetStep(){calib.far=null;calib.reach=calib.flat=calib.along=0;calib.out=false;calib.back=0;calib.edge=false;calib.other=null}
 function calibStart(side){
  cal.side=side;cal.base=null;cal.dir={};cal.depth=1;cal.noise=.01;anchor=null
  Object.assign(calib,{step:-1,still:0,note:'',stat:null,tries:0});resetStep()
 }
 // hand: 건강한 쪽 손목 (없으면 null), other: 반대쪽 손목. 반환: 'lost' | 'posture' | 'measure' | 'done'
 function calibTick(hand,dt,other){
  if(calib.step>=order.length)return 'done'
  if(!hand){calib.still=0;calib.stat=null;return 'lost'}
  if(calib.step<0){
   // 편한 자세: 손이 2초 동안 한자리(어깨 너비의 12% 안)에 있으면 그 평균이 처음 위치다. 그동안의 흔들림으로 떨림 크기를 잰다.
   const p=[hand.x,hand.y,hand.d||0],s=calib.stat
   if(!s||Math.hypot(p[0]-s.ref[0],p[1]-s.ref[1])>.12){calib.stat={ref:p,n:0,sum:[0,0,0],sq:[0,0,0]};calib.still=0;return 'posture'}
   calib.still+=dt;s.n++
   for(let i=0;i<3;i++){s.sum[i]+=p[i];s.sq[i]+=p[i]*p[i]}
   if(calib.still>=2){
    const mean=s.sum.map(v=>v/s.n),sd=s.sq.map((v,i)=>Math.sqrt(Math.max(0,v/s.n-mean[i]*mean[i])))
    // 깊이 값이 없거나 가만히 있어도 크게 흔들리면 깊이를 쓰지 않고 화면 위 움직임만 본다.
    cal.depth=hand.d!==undefined&&sd[2]<.12?1:0
    cal.sd=[sd[0],sd[1],DEPTH*cal.depth*sd[2]];cal.noise=norm(cal.sd)
    cal.base=[mean[0],mean[1],DEPTH*cal.depth*mean[2]];cal.tilt=rehabTracker.pose.tilt
    calib.step=0;calib.stat=null;resetStep();chime(660)
   }
   return 'posture'
  }
  const key=order[calib.step],side=AXIS[key],d=minus(vec(hand),cal.base),length=norm(d)
  if(length>calib.reach){calib.reach=length;calib.far=d}
  if(side){calib.flat=Math.max(calib.flat,Math.hypot(d[0],d[1]));calib.along=Math.max(calib.along,inner(d,side))}
  if(calib.reach>=.12)calib.out=true
  if(hand.edge&&length>.1)calib.edge=true
  // 고른 손은 가만히 있는데 반대쪽 손이 크게 움직이면 마비된 쪽을 반대로 고른 것일 수 있다.
  if(other?.ok){
   calib.other||=[other.x,other.y]
   if(!calib.out&&Math.hypot(other.x-calib.other[0],other.y-calib.other[1])>.35)calib.note='반대쪽 손이 움직이고 있어요. 이전으로 돌아가 마비된 쪽을 확인해 주세요.'
  }
  // 멀리 갔다가 처음 위치 쪽으로 돌아와 잠깐 머물면 그 방향의 범위를 저장한다. 정확히 제자리가 아니어도 된다.
  calib.back=calib.out&&length<Math.max(.09,calib.reach*.4)?calib.back+dt:0
  if(calib.back>.25){
   const v=calib.far,keep=w=>{cal.dir[key]=w;calib.step++;calib.tries=0;calib.note='';chime(calib.step===order.length?880:660)}
   if(side){
    // 좌우: 방향은 화면 축 그대로 두고 그쪽으로 간 거리만 범위로 삼는다. 다른 쪽으로 움직였으면 다시 잰다.
    if(calib.flat<.15){calib.tries++;calib.note='조금 더 크게 움직여 볼까요?'}
    else if(calib.along<Math.max(.15,.6*calib.flat)){calib.tries++;calib.note='화면 속 손이 '+words[key]+' 가게 움직여 주세요.'}
    else keep(side.map(n=>n*calib.along))
   }else{
    // 앞뒤: 환자가 움직인 방향 그대로 쓴다. 좌우(화면 축)나 이미 잰 방향과 비슷하면 가를 수 없으므로 다시 잰다.
    const like=u=>!!u&&inner(u,v)/norm(u)/calib.reach>.8,other=cal.dir[key==='F'?'B':'F']
    if(calib.reach<.15){calib.tries++;calib.note=calib.tries>1?'움직임이 작게 보여요. 카메라가 손을 위에서 내려다보게 하면 더 잘 보여요.':'조금 더 크게 움직여 볼까요?'}
    else if(like(other)){calib.tries++;calib.note='앞에서 잰 방향과 비슷해요. '+words[key]+' 움직여 주세요.'}
    else if(like(AXIS.L)||like(AXIS.R)){calib.tries++;calib.note='옆으로 옮긴 것처럼 보여요. '+words[key]+' 움직여 주세요.'}
    else keep(v)
   }
   resetStep()
  }
  return calib.step>=order.length?'done':'measure'
 }
 // 움직이기 어려운 방향은 건너뛴다. 그 방향 조작은 꺼지고 자동 걷기로 대신한다.
 function calibSkip(){if(calib.step>=0&&calib.step<order.length){cal.dir[order[calib.step]]=null;calib.step++;calib.tries=0;calib.note='';resetStep()}}
 const calibrated=()=>!!cal.base&&calib.step>=order.length

 // ── 방향 판별 ──
 // origin 에서 본 손의 움직임을 방향별로 잰다. r: 잰 범위에 대한 비율, c: 그 방향과 얼마나 나란한지(코사인), l: 그 방향으로 움직인 거리.
 // 너무 작게 잰 범위는 떨림에 흔들리지 않게 최소 길이(.18)로 본다.
 function measure(p,origin){
  const d=minus(p,origin),n=norm(d),r={},c={},l={}
  for(const key of order){
   const v=cal.dir[key]
   if(!v){r[key]=l[key]=0;c[key]=-2;continue}
   const m=norm(v),along=inner(d,v)/m
   l[key]=Math.max(0,along);r[key]=l[key]/Math.max(.18,m);c[key]=n>1e-6?along/n:0
  }
  return {r,c,l}
 }
 // anchor: 지금 입력을 재는 처음 위치. 입력이 풀린 뒤 손이 멈춘 자리로 옮겨 간다.
 // point: 방향판에 그릴 손 위치 ([화면에서 오른쪽, 몸 쪽] 이 +, 1 이 잰 범위 끝)
 // fresh: 메뉴를 닫았거나 손을 다시 찾은 직후 (아직 입력이 없었다)
 const ctl={latched:'',preview:'',armed:false,fire:'',peak:0,over:0,wait:0,aim:'',fresh:true,point:[0,0]}
 const rest=stillness()
 // calm: 떨림을 덜어 낸 손 위치. 손이 멈췄는지 볼 때만 쓴다. shake: 지금 손목 좌표가 떨리는 크기.
 let anchor=null,calm=null,shake=0
 const follow=(o,p,k)=>{for(let i=0;i<3;i++)o[i]+=k*(p[i]-o[i])}
 function control(hand,dt){
  const p=vec(hand)
  anchor||=cal.base.slice()
  // 지금 처음 위치(anchor)와 평소 자리(base) 양쪽에서 재고 작은 쪽을 쓴다.
  // 덜 돌아온 자리에서 다시 밀 때는 anchor 가, 그 자리에서 마저 돌아올 때는 base 가 잘못된 입력을 막는다.
  const a=measure(p,anchor),h=measure(p,cal.base),r={}
  let best='',near=-2,next=-2,most=0,away=0
  for(const key of order){
   r[key]=Math.min(a.r[key],h.r[key]);most=Math.max(most,r[key]);away=Math.max(away,h.r[key])
   if(!cal.dir[key])continue
   if(a.c[key]>near){next=near;near=a.c[key];best=key}else if(a.c[key]>next)next=a.c[key]
  }
  if(calm)follow(calm,p,1-Math.exp(-dt/.12));else calm=p.slice()
  // 멈췄다고 보는 범위는 지금 떨림의 세 배로 잡는다. 손이 화면 끝에서 쉬어 좌표가 크게 떨려도 멈춘 것을 알아본다.
  // (기다린 시간에 따라 범위를 넓히면 천천히 돌아오는 손을 멈췄다고 잘못 본다. 시뮬레이션으로 확인했다.)
  shake+=(1-Math.exp(-dt/.5))*(norm(minus(p,calm))-shake)
  const top=best?r[best]:0,still=rest.tick(calm.slice(),dt,Math.max(.05,3*cal.noise,3*shake))
  ctl.fire='';ctl.point=[Math.max(-1.25,Math.min(1.25,r.R-r.L)),Math.max(-1.25,Math.min(1.25,r.B-r.F))]
  if(ctl.latched){
   const now=r[ctl.latched];ctl.peak=Math.max(ctl.peak,now);ctl.preview=''
   // 손을 절반 넘게 되돌려야 입력이 끝난다. 민 자리에 그대로 있는 동안에는 다음 입력을 받지 않는다
   // (거기서 다음 입력을 받으면 돌아오는 움직임이 반대 방향 입력이 된다).
   if(now<Math.max(REST,LET_GO*Math.min(1,ctl.peak))){ctl.latched='';ctl.armed=false;ctl.wait=0}
   return
  }
  if(!ctl.armed){
   // 입력이 풀린 뒤에는 손이 멈출 때까지 기다린다. 돌아오다가 처음 위치를 지나쳐도 반대 방향 입력이 되지 않는다.
   ctl.preview='';ctl.wait+=dt
   // 메뉴를 닫은 직후에는 손이 평소 자리에 있으면 기다리지 않고 바로 받는다.
   if(ctl.fresh&&away<REST){anchor=cal.base.slice();ctl.armed=true;ctl.over=0}
   else if(still>=SETTLE||ctl.wait>2.5){anchor=p;ctl.armed=true;ctl.over=0}
   return
  }
  if(most<REST){
   ctl.preview='';ctl.over=0
   // 평소 자리 근처로 돌아왔으면 처음 위치도 평소 자리로 되돌린다.
   if(away<REST)anchor=cal.base.slice()
   // 손이 멈춰 있는 동안 평소 자리가 손을 천천히 따라간다. 자세가 조금씩 바뀌어도 어긋나지 않는다.
   // (더 빨리 따라가게 하면 천천히 미는 동작까지 따라가서 입력이 사라진다. 시뮬레이션으로 확인했다.)
   if(still>=SETTLE)follow(cal.base,p,1-Math.exp(-dt/5))
   return
  }
  // 입력 기준에 못 미친 자리에 2초 넘게 멈춰 있으면 거기서 쉬는 것으로 보고 그 자리를 처음 위치로 삼는다.
  if(still>2)anchor=p
  // 움직인 방향이 어느 한 방향과 뚜렷이 가깝지 않으면(대각선) 기다린다.
  if(top<REST||near<.5||near-next<.1){ctl.preview='';ctl.over=0;return}
  ctl.preview=best
  if(top<FIRE||best!==ctl.aim){ctl.over=0;ctl.aim=best;return}
  ctl.over+=dt
  if(ctl.over>=CONFIRM){ctl.latched=ctl.fire=best;ctl.peak=top;ctl.armed=ctl.fresh=false;ctl.preview='';ctl.over=0}
 }
 // 인식이 끊기거나 메뉴를 닫은 뒤에는 손이 멈춘 자리에서 다시 시작한다.
 function release(){ctl.latched=ctl.preview=ctl.fire='';ctl.armed=false;ctl.fresh=true;ctl.wait=ctl.over=0;ctl.point=[0,0];rest.reset();calm=null;shake=0;mv.target=0}
 function reanchor(hand){cal.base=vec(hand);anchor=cal.base.slice();release()}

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
 // 커서는 화면 위 움직임만 쓴다 (깊이는 흔들려서 커서가 떨린다).
 // 앞뒤로 잰 방향이 화면에서 거의 안 움직이는 카메라(정면)에서는 손을 올리면 위로, 내리면 아래로 간다.
 const cur={origin:null,x:0,y:0,still:0}
 const flat=key=>{const v=cal.dir[key];return v&&Math.hypot(v[0],v[1])>=.15?[v[0],v[1]]:null}
 function axis(dx,dy,plus,less,fallback){
  let v=flat(plus),u=flat(less)
  if(!v&&!u){v=fallback;u=[-fallback[0],-fallback[1]]}
  v||=[-u[0],-u[1]];u||=[-v[0],-v[1]]
  const along=w=>{const n=Math.hypot(w[0],w[1]);return Math.max(0,dx*w[0]+dy*w[1])/n/Math.max(.18,n)}
  return along(v)-along(u)
 }
 function anchorCursor(hand){cur.origin=hand?[hand.x,hand.y]:null;cur.still=0}
 // rect: 커서가 움직일 화면 영역. 범위의 80%까지 움직이면 가장자리에 닿는다.
 function cursorPoint(hand,rect,dt){
  if(!cur.origin){
   // 손이 0.6초쯤 가만히 있으면 그 자리를 화면 가운데로 삼는다.
   cur.still=hand.speed<.3?cur.still+dt:0
   if(cur.still<.6)return null
   cur.origin=[hand.x,hand.y];cur.x=cur.y=0
  }
  const dx=hand.x-cur.origin[0],dy=hand.y-cur.origin[1],k=1-Math.exp(-dt*9)
  // 영상은 뒤집지 않은 좌표라 환자의 오른쪽이 x 가 작은 쪽이다.
  cur.x+=k*(Math.max(-1,Math.min(1,axis(dx,dy,'R','L',[-.35,0])/.8))-cur.x)
  cur.y+=k*(Math.max(-1,Math.min(1,axis(dx,dy,'B','F',[0,.3])/.8))-cur.y)
  return [rect.left+rect.width*(.5+.5*cur.x),rect.top+rect.height*(.5+.5*cur.y)]
 }
 return {cal,calib,calibStart,calibTick,calibSkip,calibrated,order,words,measure,ctl,control,release,reanchor,mv,fire,busy,halt,drive,nav,setDest,survey,drawGuide,hideGuide,progress,arriving,anchorCursor,cursorPoint}
})()
