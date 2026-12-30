// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 두 손 미션 (횟수 세기와 여섯 장면)
//   두 손목의 가운데 점을 두 손의 위치로 쓴다. 두 손목이 가까이 있을 때만 세고, 떨어지거나 안 보이면 실패가 아니라 잠시 멈춘다.
//   · begin(mission, level, severity) → tick() 이 매 프레임 단계(run.phase)를 진행한다
//       enter 장면 준비 → settle 두 손을 모은 처음 위치 확인 → measure 연습 한 번(편하게 닿는 거리 재기)
//       → cue "마비된 손부터" → 동작 단계 → done
//       reach: out(목표까지) → hold(머물기) → back(돌아오기)       wipe: out → out2 → back
//       carry: grab(1초 두면 잡힘) → out → release(1초 머물면 놓임) → back
//     목표 거리 = 편하게 닿은 거리(reach) × 난이도 비율(data.js 의 frac). 목표에 닿고 처음 위치로 돌아와야 한 번이다.
//   · stages: 미션별 장면 연결. 기존 미션 장면을 그대로 쓰고 손의 위치만 넘겨 준다.
//       enter 장면 시작, ready 준비됐는지, layout 화면의 시작·목표 자리, frame 손 모델과 물체 움직이기,
//       on 닿음·놓음·한 번 완료 때의 효과, finish 세트 완료 처리, exit 장면 나가기
//   · 판정 숫자: HOME 처음 위치로 본 범위, HOLD 머무는 범위, 기울기와 손 간격 기준은 tick() 안에 있다.
//   · 기록: run.stat 에 세트 동안의 시도 횟수, 운동 범위, 보상동작(watch, COMP)을 모으고 report() 가 한 세트의 기록으로 돌려준다.
//       시도: 목표 거리의 40%(TRY) 넘게 갔다가 처음 자리로 돌아온 한 번. 그 가운데 목표에 닿고 돌아온 것이 수행 횟수(성공)다.
//       운동 범위: 시도마다 처음 자리에서 가장 멀리 간 거리 (어깨 너비 = 1 단위, 영상 위의 거리라 추정치다).
//       begin() 의 opts 로 치료사 설정(횟수 total, 목표 비율 frac, 방향별 범위 상한 limit, 보상동작 민감도 sens)을 받는다.
// ═══════════════════════════════════════════════════════════════
const rehabStage=(()=>{
 const HOME=.25,HOLD=.8,TRY=.4
 // 보상동작으로 보는 기준. 세트를 시작할 때(두 손을 모은 처음 자세)와 견준다. hold 초 넘게 이어지면 한 번으로 센다.
 //   lean 어깨선 기울기 변화(rad, 약 8°): 몸통을 옆으로 기울이거나 한쪽 어깨만 올림
 //   hike 귀와 어깨 사이가 줄어든 정도(어깨 너비 대비): 어깨 으쓱
 //   shift 어깨 가운데가 옮겨 간 거리, closer 어깨 너비가 커진 비율(카메라 쪽으로 다가옴): 몸통 숙임·이동
 // 사람을 대상으로 맞춘 값이 아니라 처음 정한 값이다. 치료사가 민감도(sens)로 조절한다.
 const COMP={lean:.14,hike:.1,shift:.25,closer:.13,hold:.4}
 const HIGH='두 손이 가슴보다 높아요. 조금만 내려주세요.',OVER='정해 둔 범위를 넘었어요. 이만큼만 움직여도 충분해요.'
 const reach={}     // 방향별로 두 손이 편하게 닿은 거리 {forward:[x,y], side:[x,y], up:[x,y], wipe:[[x,y],[x,y]]}
 const run={on:false,done:false}
 let stage=null
 const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
 const low=()=>innerHeight*.7      // 아래 안내 줄에 가리지 않는 가장 낮은 자리
 // 손에 든 물체(ref)가 화면의 point 자리에 오도록 손 전체를 옮긴다.
 function pull(ref,point){
  cam.updateMatrixWorld(true)
  const p=ref.getWorldPosition(V()).applyMatrix4(cam.matrixWorldInverse)
  const unit=-p.z*2*Math.tan(cam.fov*pi/360)/innerHeight
  hands.position.x+=(point[0]-innerWidth/2)*unit-p.x
  hands.position.y+=(innerHeight/2-point[1])*unit-p.y
 }
 function screen(v){const p=v.clone().project(cam);return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]}

 // ── 미션별 장면 ──
 const stages={
  // 1 포대화상 배 닦기: 기존 미션 5의 배 위 손(rub)을 두 손 위치로 움직인다.
  1:{
   enter(){if(mode!==5)startPlay(5)},
   ready:()=>mode===5,
   layout(r,s){
    const c=[rub.x,rub.y],w=rub.w,h=rub.h
    if(r.step.kind==='wipe'){const k=r.severity==='mod'?.5:.78;return {start:c,targets:[[c[0]+s*k*w,c[1]],[c[0]-s*k*w,c[1]]],labels:['','']}}
    if(r.step.kind==='carry')return {start:c,targets:[[c[0]+s*(r.severity==='mod'?1.3:1.6)*w,c[1]+.45*h]],labels:['바구니']}
    return {start:[c[0],Math.min(c[1]+2.1*h,low())],targets:[c],labels:['수건']}
   },
   frame(r,view){
    rub.tx=(view.hand[0]-rub.x)/rub.w;rub.ty=(view.hand[1]-rub.y)/rub.h
    const on=rub.tx*rub.tx+rub.ty*rub.ty<1
    rub.id=on?'rehab':null;belly.classList.toggle('pressed',on)
    elapsed[5]=duration[5]*.999*r.count/r.total;rubStatus()
   },
   finish(){blessed=true;elapsed[5]=0},
   exit(){if(mode===5)playExit()}
  },
  // 2 소원 동전 넣기: 기존 미션 1의 다리 위 장면. 레벨 3에서 놓으면 동전이 돌그릇으로 떨어진다.
  2:{
   enter(){if(mode!==1)startPlay(1)},
   ready:()=>mode===1&&performance.now()-started>700,
   layout(r,s){
    const c=screen(targetRing.position),span=Math.min(innerWidth*.26,innerHeight*.4)
    if(r.level===0){const y=Math.min(low(),c[1]+span*.9);return {start:[c[0],y],targets:[[c[0],y-span*.6]],labels:['동전']}}
    const start=[c[0]-s*span,c[1]]
    return r.level===1?{start,targets:[[c[0]-s*span*(r.severity==='mod'?.5:.38),c[1]]],labels:['그릇 옆']}:{start,targets:[c],labels:['그릇'],heldToken:false,placedToken:false}
   },
   frame(r,view){
    // 기존 미션은 세 닢이 들어가면 손을 치운다. 재활에서는 계속 넣을 수 있게 둘째 닢 상태로 되돌린다.
    if(c>=3&&!shot){c=2;syncBowlCoins()}
    // 레벨 1 은 동전을 목표 자리에 놓아 두고 두 손만 가져간다. 레벨 2 는 처음부터, 레벨 3 은 잡은 뒤에 동전이 손을 따라온다.
    if(!shot)lucky.visible=r.level<2||view.grabbed
    hands.visible=true;right.visible=r.level>0
    pull(lucky,r.level?view.hand:view.lay.targets[0])
   },
   on(event){
    if(event!=='release'||shot)return
    shot=lucky.clone();world.add(shot);shot.visible=false
    shot.userData={slot:c,t:performance.now(),start:lucky.getWorldPosition(V()),v:.5,scale:lucky.getWorldScale(V()).x}
    shot.position.copy(shot.userData.start)
   },
   finish(){coinDone=true},
   exit(){right.visible=true;if(mode===1)playExit()}
  },
  // 3 연등 달기: 기존 미션 2의 거치대 앞 장면. 두 손으로 연등을 받쳐 줄 높이까지 올린다.
  3:{
   enter(){if(mode!==2)startPlay(2);tag('건강하세요',lamp3,paperInk)},
   ready:()=>mode===2&&phase==='rack',
   layout(r){
    const x=innerWidth/2,y=low()
    if(r.level===0)return {start:[x,y],targets:[[x,y-innerHeight*.2]],labels:['연등']}
    return {start:[x,y],targets:[[x,y-innerHeight*(r.severity==='mod'?.27:.35)]],labels:['줄'],heldToken:false}
   },
   frame(r,view){
    // 레벨 1 은 연등을 목표 자리에 놓아 두고 두 손만 가져간다 (손 모델 없이 초록 표식만 움직인다).
    const k=Math.min(1,cam.aspect/1.2),holding=r.level===1||r.level===2&&view.grabbed,p=V(0,-.115,-.613)
    hands.visible=true;hands.scale.setScalar(k);hands.position.set(0,0,-.45*(1-k));hands.rotation.set(0,0,0)
    lamp3.visible=holding||!r.level;lamp3.position.copy(p);lamp3.rotation.z=0;lamp3.scale.setScalar(.85)
    for(const [arm,sign] of [[right,1],[left,-1]]){
     arm.visible=r.level>0;arm.pose('open');arm.scale.set(sign,1,1)
     arm.position.copy(p).add(V(sign*.087,-.047,.077));arm.rotation.set(-.15,-sign*.94,sign*.32)
    }
    soften('open',holding?0:.6)
    pull(lamp3,r.level?view.hand:view.lay.targets[0])
   },
   finish(){lanternDone=true},
   exit(){right.visible=left.visible=true;if(mode===2)playExit()}
  },
  // 4 대웅전 문 열기: 계단을 올라 문 앞에 서서 빗장을 민다. 세트를 마치면 문이 활짝 열리고 법당으로 들어간다.
  4:{
   wait:'계단을 올라 문 앞으로 가고 있어요',
   enter(){sanctuary.arrive(10,true)},
   ready:()=>sanctuary.latchReady,
   layout(r,s){
    const x=innerWidth/2,y=innerHeight*.52,span=Math.min(innerWidth*.2,innerHeight*.34)
    if(r.level===0)return {start:[x,low()],targets:[[x,y]],labels:['빗장']}
    return {start:[x,y],targets:[[x+s*span*(r.level===2?1:r.severity==='mod'?.75:.9),y]],labels:[r.level===1?'여기까지':'끝']}
   },
   frame(r,view){
    const a=clamp(view.along)
    sanctuary.latch=r.level===0?(view.phase==='back'?.04:0):r.level===1?(r.severity==='mod'?.24:.5)*a:view.grabbed?a:view.phase==='back'?1:0
   },
   on(event,r){if(event==='touch'&&r.level)hallEffect('open')},
   finish(){sanctuary.enter()},
   settled:()=>sanctuary.inside&&!sanctuary.busy,
   exit(){if(sanctuary.task==='latch')rehabUI.fade(()=>sanctuary.quitLatch())}
  },
  // 5 목탁 울리기: 기존 미션 9의 목탁 앞에 앉은 장면. 두 손을 내리거나 목탁채를 놓을 때 목탁이 울린다.
  5:{
   wait:'목탁 앞에 앉고 있어요',
   enter(){sanctuary.drum()},
   ready:()=>sanctuary.drumReady,
   layout(r,s){
    const x=innerWidth/2,y=low()
    if(r.level===0)return {start:[x,y],targets:[[x,y-innerHeight*.18]],labels:['목탁']}
    if(r.level===1)return {start:[x,y],targets:[[x,y-innerHeight*(r.severity==='mod'?.24:.32)]],labels:['여기까지']}
    return r.step.dir==='up'?{start:[x,y],targets:[[x,y-innerHeight*.32]],labels:['목탁 위']}:{start:[x-s*innerWidth*.1,y-innerHeight*.1],targets:[[x+s*innerWidth*.1,y-innerHeight*.1]],labels:['목탁 위']}
   },
   frame(){},
   on(event,r){
    if(r.level===0&&event==='touch')chime(392)
    if(r.level===1&&event==='rep'||r.level===2&&event==='release')sanctuary.beat()
   },
   finish(){if(!mokCount){mokCount=1;update()}},
   exit(){sanctuary.leaveDrum()}
  },
  // 6 일출 맞이하기: 기존 미션 4의 장면. 함께 한 횟수만큼 해가 떠오른다 (started 를 옮겨 일출 진행도를 정한다).
  6:{
   shown:0,
   enter(){if(mode!==4)startPlay(4);this.shown=clamp((performance.now()-started)/11000)},
   ready:()=>mode===4,
   before(r,t,dt){
    const want=r.done?1:Math.min(.97,(r.count+clamp(r.peak))/r.total)
    this.shown+=(want-this.shown)*(1-Math.exp(-dt*2.2))
    if(r.done&&this.shown>.995)this.shown=1
    started=t-11000*this.shown
   },
   layout(r,s){
    const sunAt=screen(V(1,.02,-.27).normalize().multiplyScalar(180).add(cam.position))
    const x=clamp(sunAt[0],innerWidth*.3,innerWidth*.7),y=low()
    if(r.level===0)return {start:[x,y],targets:[[x,y-innerHeight*.13]],labels:['해']}
    if(r.level===1)return {start:[x,y],targets:[[x,y-innerHeight*(r.severity==='mod'?.26:.34)]],labels:['여기까지']}
    return {start:[x,y-innerHeight*.06],targets:[[x+s*innerWidth*.17,y-innerHeight*.24]],labels:['구름']}
   },
   frame(){},
   finish(){},
   exit(){if(mode===4)playExit()}
  }
 }

 // ── 횟수 세기 ──
 function begin(mission,level,severity,opts={}){
  const step=rehabData.step(mission,level,severity),sev=rehabData.severities[severity]
  const mark=()=>({n:0,t:0,on:false,over:0})
  Object.assign(run,{on:true,done:false,logged:false,mission,level,severity,step,total:opts.total||mission.reps[severity][level],count:0,
   phase:'enter',since:performance.now(),base:null,still:0,sum:[0,0],n:0,hold:0,grabbed:false,peak:0,along:0,side:0,hand:null,why:'',note:'',
   apart:0,lean:0,outAt:0,fastUntil:0,holdTime:step.kind==='carry'?1:sev.hold[level],frac:(opts.frac||sev.frac[level])*step.scale,
   limit:opts.limit||{},sens:opts.sens||1,ref:null,
   stat:{secs:0,tries:0,n:0,sum:0,max:0,far:0,prog:0,fast:0,apart:0,lost:0,comp:{lean:mark(),hike:mark(),shift:mark()}}})
  stage=stages[mission.id];stage.enter(run)
  resetMeasure()
 }
 function resetMeasure(){Object.assign(run,{far:null,farLen:0,out:false,axis:null,pos:null,posLen:0,neg:null,negLen:0})}
 const go=name=>{run.phase=name;run.since=performance.now();run.hold=0}
 const emit=name=>stage.on?.(name,run)
 const first=()=>run.step.kind==='carry'?'grab':'out'
 const scaled=(v,f)=>[v[0]*f,v[1]*f]
 function goals(){
  const r=reach[run.step.dir];if(!r)return null
  // 떨림만으로 닿지 않도록 목표는 어깨 너비의 8% 보다 가깝게 잡지 않는다. 치료사가 정한 범위 상한이 있으면 그보다 멀리 잡지 않는다.
  const cap=limit()
  const near=v=>{const len=Math.hypot(v[0],v[1]);return scaled(v,Math.max(.08/len,Math.min(run.frac,cap?cap/len:9)))}
  return run.step.kind==='wipe'?[near(r[0]),near(r[1])]:[near(r)]
 }
 // 이번 동작 방향의 범위 상한 (어깨 너비 단위, 없으면 0). 좌우로 닦기는 옆 방향 상한을 쓴다.
 const limit=()=>run.limit[run.step.dir==='wipe'?'side':run.step.dir]||0
 // 화면에서 목표를 놓을 쪽: 영상의 +x 는 환자의 왼쪽이고 화면에서는 왼쪽(-)에 그린다.
 const sign=g=>g&&g[0][0]>0?-1:1
 // 연습 한 번: 편하게 닿는 데까지 갔다가 돌아오면 그 거리를 저장한다.
 function measure(both,d,length){
  const dir=run.step.dir
  // 가슴보다 높이 올린 구간은 거리에 넣지 않는다.
  const high=dir==='up'&&both.y<.3
  const cap=limit(),over=!!cap&&length>cap*1.15
  run.note=high?HIGH:over?OVER:run.note===HIGH||run.note===OVER?'':run.note
  if(dir==='wipe'){
   if(!run.axis&&length>=.15)run.axis=[d[0]/length,d[1]/length]
   if(run.axis){
    const s=d[0]*run.axis[0]+d[1]*run.axis[1]
    if(s>run.posLen){run.posLen=s;run.pos=d}
    if(-s>run.negLen){run.negLen=-s;run.neg=d}
   }
   run.farLen=Math.max(run.posLen,run.negLen)
  }else if(length>run.farLen&&!high){run.farLen=length;run.far=d}
  if(run.farLen>=.15)run.out=true
  if(!run.out||length>Math.max(.07,run.farLen*.3)||both.speed>.6)return
  if(run.farLen<.15){run.note='조금 더 크게 움직여 볼까요?';resetMeasure();return}
  if(dir==='wipe'){
   if(run.negLen<.12){run.note='반대쪽으로도 한 번 움직여 주세요.';return}
   reach.wipe=[run.pos,run.neg]
  }else reach[dir]=run.far
  run.note='';chime(660);go('cue')
 }
 // pose: rehabTracker.pose, live: 최근에 사람이 잡혔는지, tilt0: 기준 자세의 어깨 기울기, held: 쉬는 중(횟수를 세지 않는다)
 function tick(pose,live,t,dt,tilt0,held=false){
  if(!run.on)return
  stage.before?.(run,t,dt)
  run.held=held
  if(run.done||held)return
  if(run.phase==='enter'){if(stage.ready())go('settle');else return}
  const both=live?pose.both:null,shape=rehabData.shapes[run.mission.shape]
  // 실패로 처리하지 않고 멈추는 경우: 안 보임, 두 손이 떨어짐, 몸이 기욺
  let why=''
  if(!both)why='lost'
  else{
   run.apart=pose.gap>shape.gap+(run.why==='apart'?-.06:.1)?run.apart+dt:0
   const lean=Math.atan2(sin(pose.tilt-tilt0),cos(pose.tilt-tilt0))
   run.lean=abs(lean)>(run.why==='lean'?.2:.27)?run.lean+dt:0
   if(run.apart>.5)why='apart';else if(run.lean>.8)why='lean'
  }
  // 기록: 연습을 마친 뒤부터 센다. 멈춘 까닭이 새로 생긴 횟수(안 보임, 두 손 떨어짐)와 보상동작.
  const counting=run.phase!=='settle'&&run.phase!=='measure'&&run.phase!=='cue',st=run.stat
  if(counting){
   if(why&&why!==run.why&&why!=='lean')st[why]++
   if(both)watch(pose,dt)
  }
  run.why=why
  if(why){run.still=0;run.hold=0;return}
  const p=[both.x,both.y]
  if(run.phase==='settle'){
   // 두 손을 모은 채 0.8초 가만히 있으면 그 자리가 시작 위치다.
   if(both.speed<.3){run.still+=dt;run.sum[0]+=p[0];run.sum[1]+=p[1];run.n++}else{run.still=0;run.sum=[0,0];run.n=0}
   if(run.still>=.8){
    run.base=[run.sum[0]/run.n,run.sum[1]/run.n]
    // 이때의 자세가 보상동작을 가리는 기준이 된다.
    run.ref={tilt:pose.tilt,mid:pose.mid.slice(),sw:pose.sw,neck:shrug(pose)}
    resetMeasure();go(reach[run.step.dir]?'cue':'measure')
   }
   return
  }
  const d=[p[0]-run.base[0],p[1]-run.base[1]],length=Math.hypot(d[0],d[1])
  run.d=d
  if(run.phase==='measure'){measure(both,d,length);return}
  const G=goals(),al=G.map(g=>(d[0]*g[0]+d[1]*g[1])/(g[0]*g[0]+g[1]*g[1]))
  const g=G[0],size=Math.hypot(g[0],g[1])
  run.along=al[0];run.alongs=al;run.side=(d[1]*g[0]-d[0]*g[1])/(size*size)
  const home=al.every(a=>a<=HOME)&&abs(run.side)<.6
  if(run.phase==='cue'){if(t-run.since>1600)go(first());return}
  // 쉬는 동안 시작 위치를 조금씩 따라간다.
  if(home&&both.speed<.12&&(run.phase==='out'||run.phase==='grab')){const k=1-Math.exp(-dt/5);run.base[0]+=k*d[0];run.base[1]+=k*d[1]}
  const kind=run.step.kind
  if(run.phase==='grab'){
   run.hold=home?run.hold+dt:0
   if(run.hold>=1){run.grabbed=true;chime(588);emit('grab');go('out')}
  }else if(run.phase==='out'){
   run.peak=Math.max(run.peak,al[0])
   if(home)run.outAt=0;else if(!run.outAt)run.outAt=t
   if(al[0]>=1){
    // 한 방향에 1.2초도 안 걸렸으면 천천히 하도록 알려 준다 (횟수는 그대로 센다).
    if(run.outAt&&t-run.outAt<1200){run.fastUntil=t+4000;st.fast++}
    run.outAt=0;chime(784);emit('touch')
    go(kind==='wipe'?'out2':kind==='carry'?'release':run.holdTime?'hold':'back')
   }
  }else if(run.phase==='out2'){
   if(al[1]>=1){chime(784);emit('touch');go('back')}
  }else if(run.phase==='hold'||run.phase==='release'){
   if(al[0]>=HOLD){
    run.hold+=dt
    if(run.hold>=run.holdTime){
     if(run.phase==='release'){run.grabbed=false;emit('release')}else emit('hold')
     chime(880);go('back')
    }
   }else{run.hold=0;if(al[0]<.4)go('out')}
  }else if(run.phase==='back'&&home){
   run.count++;run.peak=0;emit('rep');chime(988)
   if(run.count>=run.total){run.done=true;run.phase='done';stage.finish(run)}
   else go(first())
  }
  // 기록: 처음 자리를 떠나 있는 동안 가장 멀리 간 거리와 목표까지 간 정도를 보고, 돌아오면 시도 한 번으로 센다.
  // 좌우로 닦기는 반대쪽으로 넘어가며 가운데를 지나므로(out2) 그때는 끊지 않고 한 번으로 본다.
  st.secs+=dt
  if(!home){st.far=Math.max(st.far,length);st.prog=Math.max(st.prog,...al)}
  else if(run.phase!=='out2'){
   if(st.prog>=TRY){st.tries++;st.n++;st.sum+=st.far;st.max=Math.max(st.max,st.far)}
   st.far=st.prog=0
  }
 }
 const shrug=pose=>{const n=pose.neck;return n&&n.L!==null&&n.R!==null?(n.L+n.R)/2:null}
 // 보상동작: 기준 자세에서 벗어난 정도가 기준을 넘은 채 COMP.hold 초 이어지면 한 번(n)으로 세고, 이어진 시간(t)을 더한다.
 function watch(pose,dt){
  const ref=run.ref,marks=run.stat.comp,neck=shrug(pose)
  const level={
   lean:abs(Math.atan2(sin(pose.tilt-ref.tilt),cos(pose.tilt-ref.tilt)))/COMP.lean,
   hike:ref.neck!==null&&neck!==null?(ref.neck-neck)/COMP.hike:0,
   shift:Math.max(Math.hypot(pose.mid[0]-ref.mid[0],pose.mid[1]-ref.mid[1])/ref.sw/COMP.shift,(pose.sw/ref.sw-1)/COMP.closer)
  }
  for(const key in marks){
   const m=marks[key],v=level[key]/run.sens
   if(m.on){m.t+=dt;if(v<.75)m.on=false}
   else{m.over=v>=1?m.over+dt:0;if(m.over>=COMP.hold){m.on=true;m.n++;m.t+=m.over;m.over=0}}
  }
 }
 // 한 세트의 기록. 거리는 어깨 너비 = 1 단위다 (js/rehab/records.js 가 cm 추정치로 바꿔 보여 준다).
 function report(){
  const st=run.stat,r=reach[run.step.dir],len=v=>Math.hypot(v[0],v[1]),round=v=>+v.toFixed(3)
  const far=r?(run.step.kind==='wipe'?(len(r[0])+len(r[1]))/2:len(r)):null,cap=limit()
  return {
   id:run.mission.id,level:run.level,severity:run.severity,kind:run.step.kind,dir:run.step.dir,
   count:run.count,total:run.total,complete:run.done,tries:Math.max(st.tries,run.count),secs:Math.round(st.secs),
   reach:r?round(far):null,goal:r?round(len(goals()[0])):null,capped:!!(r&&cap&&cap<far*run.frac),
   range:st.n?{mean:round(st.sum/st.n),max:round(st.max)}:null,
   comp:Object.fromEntries(Object.entries(st.comp).map(([k,m])=>[k,[m.n,+m.t.toFixed(1)]])),
   apart:st.apart,lost:st.lost,fast:st.fast
  }
 }
 // 화면 표식과 손 모델. 장면의 자체 손동작(handMotion, 법당 tick)이 끝난 뒤에 부른다.
 function frame(){
  if(!run.on||run.phase==='enter'||!stage.ready()){rehabUI.stage(null);return}
  const G=run.base&&run.phase!=='settle'&&run.phase!=='measure'?goals():null
  const lay=stage.layout(run,sign(G)),start=lay.start,phase=run.phase
  let hand=start.slice()
  if(run.base&&run.d&&!run.why){
   if(G){
    // 목표 방향으로 간 만큼 화면의 시작→목표 선을 따라가고, 옆으로 벗어난 만큼은 조금만 보여 준다.
    lay.targets.forEach((at,i)=>{const a=clamp(run.alongs?.[i]??0,0,1.2);hand[0]+=a*(at[0]-start[0]);hand[1]+=a*(at[1]-start[1])})
    const t=lay.targets[0],ux=t[0]-start[0],uy=t[1]-start[1],flip=run.step.dir==='forward'?1:-1,side=clamp(run.side,-.5,.5)*.6*flip
    hand[0]+=-uy*side;hand[1]+=ux*side
   }else if(phase==='measure'){
    const k=innerHeight*.45
    hand=[start[0]-run.d[0]*k,start[1]+(run.step.dir==='forward'?-1:1)*run.d[1]*k]
   }
  }
  run.hand=hand
  const view={hand,lay,along:run.along,grabbed:run.grabbed,phase}
  stage.frame(run,view)
  const carry=run.step.kind==='carry'&&G
  const current=phase==='out2'?1:0,going=phase==='out'||phase==='out2'||phase==='hold'||phase==='release'
  rehabUI.stage(run.done||run.held?null:{
   start,startHot:phase==='back'||phase==='grab'||phase==='settle'||phase==='cue',
   targets:G?lay.targets.map((at,i)=>({at,label:lay.labels[i],hot:going&&i===current,dim:!(going&&i===current)})):[],
   hand,hold:phase==='grab'?run.hold:run.holdTime?run.hold/run.holdTime:0,tone:run.why?'warn':run.grabbed?'held':'',
   token:!carry?null:phase==='grab'||phase==='cue'?{at:start,label:run.step.thing}
    :run.grabbed?(lay.heldToken===false?null:{at:hand,label:run.step.thing,held:true})
    :phase==='back'&&lay.placedToken!==false?{at:lay.targets[0],label:run.step.thing}:null
  })
 }
 // 아래 안내 줄에 쓸 문구 [큰 글씨, 작은 글씨]
 function words(){
  const sev=rehabData.severities[run.severity],shape=rehabData.shapes[run.mission.shape],step=run.step
  const pace='마비된 손부터 움직여 보세요. 한 방향에 '+sev.pace
  if(run.phase==='enter')return [stage.wait||'장면을 준비하고 있어요','두 손을 모은 채 잠시 기다려 주세요.']
  if(run.why==='lost')return ['두 손이 보이지 않아 잠시 멈췄어요','두 손이 화면에 보이게 놓아주세요. 다시 보이면 이어서 해요.']
  if(run.why==='apart')return ['두 손을 다시 모아주세요',shape.how]
  if(run.why==='lean')return ['몸이 기울었어요. 바로 앉아 쉬었다 해요','어깨가 올라가거나 몸이 기울면 거리를 줄여요.']
  if(run.phase==='settle')return ['두 손을 모은 채 편하게 놓아주세요','이 자리가 시작 위치가 돼요.']
  if(run.phase==='measure')return ['연습 한 번 · '+rehabData.practice[step.dir],run.note||'이 거리로 목표를 정해요. 횟수에는 넣지 않아요.']
  if(run.phase==='cue')return ['마비된 손부터 움직여 보세요',sev.help]
  const slow=performance.now()<run.fastUntil?'조금 더 천천히 움직여 보세요. 한 방향에 '+sev.pace:''
  if(run.phase==='grab')return [step.thing+' 위에 두 손을 1초 두면 잡혀요',run.mission.once]
  if(run.phase==='hold')return ['그대로 1초 머물러요',pace]
  if(run.phase==='release')return ['그대로 1초 머물면 놓여요',pace]
  if(run.phase==='back')return [step.kind==='wipe'?'가운데로 돌아오세요':'천천히 처음 자리로 돌아오세요',slow||run.mission.care]
  if(run.phase==='out2')return ['반대쪽으로 닦아주세요',slow||pace]
  return [step.ask,slow||pace]
 }
 function exit(){
  if(!run.on)return
  run.on=false;rehabUI.stage(null)
  stage.exit(run)
 }
 // 쉬었다가 이어 할 때: 두 손을 모은 자리를 다시 확인하고 이어서 센다. again 이면 편하게 닿는 거리도 다시 잰다.
 function resume(again=false){
  if(!run.on||run.done)return
  if(again)delete reach[run.step.dir]
  if(run.phase==='enter')return
  // 쉬기 전에 나가 있던 움직임은 닿지 못한 시도로 남긴다. 보상동작 기준 자세는 다시 잡는다.
  const st=run.stat
  if(st.prog>=TRY){st.tries++;st.n++;st.sum+=st.far;st.max=Math.max(st.max,st.far)}
  st.far=st.prog=0
  for(const key in st.comp)Object.assign(st.comp[key],{on:false,over:0})
  Object.assign(run,{still:0,sum:[0,0],n:0,grabbed:false,note:'',why:''});go('settle')
 }
 // 환자가 바뀌면 앞사람이 잰 "편하게 닿는 거리"를 지운다.
 function forget(){for(const key in reach)delete reach[key]}
 return {run,reach,begin,tick,frame,words,exit,resume,report,forget,settled:()=>!stage?.settled||stage.settled()}
})()
