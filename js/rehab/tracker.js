// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 웹캠과 MediaPipe Pose (동작 인식)
//   · start()/stop(): 카메라 켜기와 끄기. 영상은 이 기기 안에서만 처리하고 저장하거나 보내지 않는다.
//   · load(): js/vendor/mediapipe 의 포즈 모델을 불러온다 (GPU 가 안 되면 CPU)
//   · tick(now): 새 영상 프레임이 있으면 포즈를 한 번 계산한다 (main.js 의 frame → rehab.before 가 부른다)
//   · pose: 계산 결과. 좌표는 "어깨 가운데를 원점, 어깨 너비를 1"로 한 몸 기준 단위다.
//       L, R   환자의 왼쪽·오른쪽 손목 {x,y,d,ok,speed,edge}. 좌표는 뒤집지 않은 영상 기준이라 환자의 오른손이 x 가 작은 쪽이다.
//              d 는 깊이(어깨보다 카메라에 가까울수록 작다), edge 는 손목이 영상 가장자리에 닿았는지.
//              손목이 영상 밖으로 나가도 MediaPipe 는 visibility 를 낮추지 않고 좌표를 가장자리 근처에 붙여서 내놓는다 (실측).
//              그래서 ok 는 잠깐 끊겨도 KEEP 동안 유지하고, 가장자리에 닿은 것은 edge 로 따로 알린다.
//       both   두 손목의 가운데 점, gap 두 손목 사이 거리, tilt 어깨 기울기(rad)
//       mid, sw 어깨 가운데와 어깨 너비(영상 좌표, 천천히 따라간다), neck 귀에서 어깨까지의 높이 {L,R}. 보상동작 기록(stages.js)에 쓴다.
//   · draw(ctx,w,h,mark): 미리보기에 영상과 어깨·팔 선, 손목 표시를 그린다. 거울처럼 좌우를 뒤집어 보여 준다.
//   · feed(landmarks): 카메라 없이 좌표를 직접 넣는다 (tests/rehab.cjs 에서 쓴다)
//   모델을 바꾸려면 MODEL 의 파일 이름을 바꾼다 (pose_landmarker_full.task 가 더 정확하지만 느리다).
// ═══════════════════════════════════════════════════════════════
const rehabTracker=(()=>{
 const base=new URL('js/vendor/mediapipe/',document.baseURI).href
 const MODEL=base+'pose_landmarker_lite.task'
 const video=document.createElement('video')
 video.muted=true;video.playsInline=true;video.setAttribute('playsinline','')
 let stream=null,landmarker=null,loading=null,vision=null,delegate='',lastFrame=-1,lastRun=0,cost=25,fake=false,failures=0
 const KEEP=350                 // 손목 인식이 끊겨도 이 시간(ms) 동안은 보이는 것으로 친다. 한두 프레임 흐려져도 걷기가 끊기지 않게 한다.
 const pose={seen:false,at:0,aspect:4/3,sw:.2,mid:null,zmid:0,tilt:0,neck:{L:null,R:null},L:null,R:null,both:null,gap:9,raw:null}
 // 떨림은 줄이고 움직임은 바로 따라가는 필터 (One Euro)
 function smoother(minCut=1.3,beta=2.2){
  let x,y,vx=0,vy=0,last=0
  const alpha=(cut,dt)=>{const r=2*Math.PI*cut*dt;return r/(r+1)}
  return (nx,ny,t)=>{
   if(x===undefined||t-last>.6||t<last){x=nx;y=ny;vx=vy=0;last=t;return [x,y,0]}
   const dt=Math.max(.001,t-last);last=t
   const a=alpha(1,dt);vx+=a*((nx-x)/dt-vx);vy+=a*((ny-y)/dt-vy)
   const speed=Math.hypot(vx,vy),k=alpha(minCut+beta*speed,dt)
   x+=k*(nx-x);y+=k*(ny-y)
   return [x,y,speed]
  }
 }
 const filters={L:smoother(),R:smoother()}
 // 깊이는 화면 좌표보다 열 배쯤 흔들려서 더 느리게(0.7Hz) 따라간다.
 function slow(cut=.7){
  let v,last=0
  return (n,t)=>{
   if(v===undefined||t-last>.6||t<last){v=n;last=t;return v}
   const dt=Math.max(.001,t-last),r=2*Math.PI*cut*dt;last=t
   v+=r/(r+1)*(n-v);return v
  }
 }
 const depths={L:slow(),R:slow()},okAt={L:-1e9,R:-1e9}
 let frameAt=0
 // landmarks: MediaPipe Pose 의 33개 점 (x,y 는 영상 크기에 대한 비율). 11·12 어깨, 13·14 팔꿈치, 15·16 손목. 홀수가 환자의 왼쪽.
 function accept(lm,now){
  pose.at=now;pose.raw=lm||null
  if(!lm||lm.length<17){pose.seen=false;return}
  const a=pose.aspect,t=now/1000,P=i=>[lm[i].x*a,lm[i].y]
  const ls=P(11),rs=P(12),sw=Math.hypot(ls[0]-rs[0],ls[1]-rs[1])
  if(!(sw>.03)){pose.seen=false;return}
  const mid=[(ls[0]+rs[0])/2,(ls[1]+rs[1])/2]
  // 몸통은 천천히 움직이므로 어깨 기준은 느리게 따라간다. 손목 좌표가 어깨의 떨림을 타지 않게 한다.
  const k=pose.mid&&now-frameAt<600?1-Math.exp(-Math.max(1,now-frameAt)/350):1
  frameAt=now
  const zmid=(lm[11].z+lm[12].z)/2,deep=Number.isFinite(zmid)
  if(k===1){pose.mid=mid;pose.sw=sw;pose.zmid=deep?zmid:0}
  else{pose.mid[0]+=k*(mid[0]-pose.mid[0]);pose.mid[1]+=k*(mid[1]-pose.mid[1]);pose.sw+=k*(sw-pose.sw);if(deep)pose.zmid+=k*(zmid-pose.zmid)}
  pose.tilt=Math.atan2(ls[1]-rs[1],ls[0]-rs[0])
  // 귀에서 어깨까지의 높이(어깨 너비 대비). 어깨를 으쓱하면 줄어든다. 귀가 안 보이면 null.
  const drop=(i,shoulder)=>{const e=lm[i];return e&&(e.visibility??1)>=.5&&Number.isFinite(e.y)?(shoulder[1]-e.y)/sw:null}
  pose.neck={L:drop(7,ls),R:drop(8,rs)}
  for(const [side,i] of [['L',15],['R',16]]){
   const p=lm[i],w=P(i)
   const clear=(p.visibility??1)>=.4&&p.x>-.15&&p.x<1.15&&p.y>-.15&&p.y<1.2
   if(clear)okAt[side]=now
   const [x,y,speed]=filters[side]((w[0]-pose.mid[0])/pose.sw,(w[1]-pose.mid[1])/pose.sw,t)
   // z 는 x 와 같은 척도(영상 너비)라서 어깨 너비로 나누면 x, y 와 같은 몸 기준 단위가 된다.
   const d=deep&&Number.isFinite(p.z)?depths[side]((p.z-pose.zmid)*a/pose.sw,t):undefined
   pose[side]={x,y,d,ok:now-okAt[side]<=KEEP,speed,edge:p.x<.04||p.x>.96||p.y<.02||p.y>.96,img:[p.x,p.y]}
  }
  const L=pose.L,R=pose.R
  pose.gap=Math.hypot(L.x-R.x,L.y-R.y)
  // 포갠 손은 한쪽 손목이 가려지지만 추정 위치는 계속 나오므로 두 점의 가운데를 그대로 쓴다.
  pose.both=L.ok||R.ok?{x:(L.x+R.x)/2,y:(L.y+R.y)/2,speed:Math.max(L.speed,R.speed),img:[(L.img[0]+R.img[0])/2,(L.img[1]+R.img[1])/2]}:null
  pose.seen=true
 }
 async function load(){
  if(landmarker||fake)return
  loading||=(async()=>{
   vision=await import(base+'vision_bundle.mjs')
   const files=await vision.FilesetResolver.forVisionTasks(base+'wasm')
   const make=kind=>vision.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MODEL,delegate:kind},runningMode:'VIDEO',numPoses:1})
   try{landmarker=await make('GPU');delegate='GPU'}
   catch(e){console.warn('GPU 동작 인식을 쓸 수 없어 CPU 로 바꿉니다',e);landmarker=await make('CPU');delegate='CPU'}
   tracker.remake=make
  })()
  try{await loading}catch(e){loading=null;throw e}
 }
 async function start(){
  if(fake)return
  if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(Error('camera api'),{name:'NotSupportedError'})
  if(!stream){
   stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}})
   video.srcObject=stream
   await video.play()
  }
  pose.aspect=video.videoWidth/video.videoHeight||4/3
  await load()
 }
 function stop(){
  if(stream)for(const track of stream.getTracks())track.stop()
  stream=null;video.srcObject=null;pose.seen=false;pose.raw=null
 }
 function tick(now){
  if(fake||!landmarker||!stream||video.readyState<2)return
  if(video.currentTime===lastFrame||now-lastRun<Math.min(110,Math.max(30,cost*1.6)))return
  lastFrame=video.currentTime;lastRun=now
  const began=performance.now()
  try{
   const result=landmarker.detectForVideo(video,began)
   cost+=.2*(performance.now()-began-cost);failures=0
   pose.aspect=video.videoWidth/video.videoHeight||pose.aspect
   accept(result.landmarks?.[0],began)
  }catch(e){
   // GPU 계산이 계속 실패하면 CPU 로 다시 만든다.
   if(++failures===3&&delegate==='GPU'&&tracker.remake){
    console.warn('GPU 동작 인식이 실패해 CPU 로 바꿉니다',e)
    delegate='CPU';const old=landmarker;landmarker=null
    tracker.remake('CPU').then(made=>{landmarker=made;try{old.close()}catch{}}).catch(console.error)
   }
  }
 }
 // 미리보기: 영상을 캔버스에 꽉 채우고(가운데 맞춰 자르기) 어깨·팔 선과 손목 표시를 그린다.
 //   mark: 'L' | 'R' (금색 손목) | 'both' (두 손 위치) | '' (표시 없음)
 function draw(ctx,w,h,mark){
  const vw=video.videoWidth,vh=video.videoHeight
  let sx=0,sy=0,sw=1,sh=1
  ctx.fillStyle='#16222f';ctx.fillRect(0,0,w,h)
  // 거울을 보듯 좌우를 뒤집어 그린다. 오른손을 오른쪽으로 옮기면 화면에서도 오른쪽으로 간다.
  ctx.save();ctx.translate(w,0);ctx.scale(-1,1)
  try{paint()}finally{ctx.restore()}
  function paint(){
  if(vw&&stream){
   const scale=Math.max(w/vw,h/vh)
   sw=w/scale/vw;sh=h/scale/vh;sx=(1-sw)/2;sy=(1-sh)/2
   ctx.drawImage(video,sx*vw,sy*vh,sw*vw,sh*vh,0,0,w,h)
  }
  const lm=pose.raw
  if(!lm||!pose.seen||performance.now()-pose.at>700)return
  const at=p=>[(p[0]-sx)/sw*w,(p[1]-sy)/sh*h],point=i=>at([lm[i].x,lm[i].y])
  ctx.lineWidth=Math.max(2,w/110);ctx.lineCap='round';ctx.strokeStyle='#fff3cfcc'
  ctx.beginPath()
  for(const chain of [[15,13,11,12,14,16]])chain.forEach((i,n)=>{const [x,y]=point(i);n?ctx.lineTo(x,y):ctx.moveTo(x,y)})
  ctx.stroke()
  for(const i of [11,12,13,14,15,16]){const [x,y]=point(i);ctx.fillStyle='#fff3cf';ctx.beginPath();ctx.arc(x,y,w/90,0,7);ctx.fill()}
  const spot=mark==='both'?pose.both:pose[mark]
  if(!spot)return
  const [x,y]=at(spot.img),r=w/22
  ctx.fillStyle=mark==='both'?'#8ff0b5':'#ffd66e';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=r*1.6
  ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();ctx.shadowBlur=0
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()
  }
 }
 const tracker={
  pose,video,start,stop,load,tick,draw,
  // 최근 0.7초 안에 사람이 잡혔는지
  get live(){return pose.seen&&performance.now()-pose.at<700},
  get ready(){return fake||!!landmarker},
  get camera(){return fake||!!stream},
  get info(){return {delegate,cost:Math.round(cost),fake}},
  feed(landmarks,aspect=4/3){fake=true;pose.aspect=aspect;accept(landmarks,performance.now())}
 }
 return tracker
})()
