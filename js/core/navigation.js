// ═══════════════════════════════════════════════════════════════
// 플레이어 위치와 이동
//   · 위치와 시선: px, pz, yaw, pitch / 키 상태 keys / 드래그 drag
//   · 걸을 수 있는 영역 can() (벽과 연못, 건물 충돌 범위는 여기서 고친다)
//   · 길찾기 pathTo(), 바닥 클릭 이동 walkTo(), 경로 따라 걷기 followPath()
//   · 미션으로 걸어가기 visitMission() (미션별 도착 위치와 시선 poses), approachMission()
//   · 클릭한 물체 판별 clickWalk()
//   · 카메라 반영 move()
// ═══════════════════════════════════════════════════════════════
// 포대화상 제단의 중심 좌표 (충돌 범위, 미션 표식, 제단 배치가 함께 쓴다)
const bx=3.75,bz=-4.84
let px=0,pz=12.25,yaw=.1,pitch=-.04,keys={},last=0,step=0,near=-1,drag=null
const land=$('#land'),hint=$('#hint')
function clearKeys(){stopWalk();keys={};drag=null}
function distance(i){return Math.hypot(px-targets[i].x,pz-targets[i].z)}
function ready(i){return i===0?abs(px+6)<1.17&&abs(pz-2)<2.96:distance(i)<[0,3.5,3.6,3.8,5.35][i]}
function interact(i){if(!s&&!dlg.open&&i>=0)visitMission(i+1)}
function can(x,z){
if(x< -9.18||x>10.24||z>12.55||z< -13.4)return false
if(x> -7.7&&x<3.7&&z< -6.05||Math.abs(x+2)<1.61&&z< -5.71)return false
if(x< -8.6&&z> -1.73&&z<5.66)return false; if(x> -10.3&&x< -1.78&&z> -1.58&&z<5.58&&abs(x+6)>.44)return false
if(abs(x)<1.92&&abs(z+2)<1.06)return false
if(x>8.64&&z> -12&&z<4.74)return false
if(abs(x-bx)<2.27&&abs(z-bz)<1.18||abs(x-bx)<.6&&abs(z-bz-1.1)<.5)return false
return true}
const walkGoal=new T.Mesh(new T.RingGeometry(.14,.19,40),new T.MeshBasicMaterial({color:0xffd687,side:T.DoubleSide,depthWrite:false}))
walkGoal.rotation.x=-pi/2;walkGoal.visible=false;world.add(walkGoal)
let route=[]
function stopWalk(){route=[];journey=null;hint.hidden=true;walkGoal.visible=false}
function clearPath(x,z,toX,toZ){
  const n=Math.ceil(Math.hypot(toX-x,toZ-z)/.07)
  for(let j=1;j<=n;j++)if(!can(x+(toX-x)*j/n,z+(toZ-z)*j/n))return false
  return true
}
// 평지에서는 바로 이동하고, 막힌 경우에만 20cm 격자에서 우회로를 찾는다.
function pathTo(x,z){
  if(!can(x,z))return []
  if(clearPath(px,pz,x,z))return [[x,z]]
  const width=106,size=width*134,queue=new Int32Array(size),parent=new Int32Array(size).fill(-1)
  const point=i=>[(i%width-48)/5,(Math.floor(i/width)-68)/5]
  let head=0,tail=0
  const start=(Math.round(pz*5)+68)*width+Math.round(px*5)+48
  for(const d of [0,1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
    const id=start+d,[a,b]=point(id)
    if(can(a,b)&&clearPath(px,pz,a,b)){queue[tail++]=id;parent[id]=id}
  }
  while(head<tail){
    const id=queue[head++],[a,b]=point(id)
    if(Math.hypot(a-x,b-z)<.32&&clearPath(a,b,x,z)){
      const path=[[x,z]]
      for(let j=id; ;j=parent[j]){
        path.push(point(j))
        if(parent[j]===j)break
      }
      const out=[]
      let u=px,v=pz
      while(path.length){
        const i=path.findIndex(q=>clearPath(u,v,...q))
        if(i<0)return []
        ;[u,v]=path[i];out.push([u,v]);path.length=i
      }
      return out
    }
    for(const next of [id+1,id-1,id+width,id-width]){
      if(parent[next]!==-1)continue
      const [u,v]=point(next)
      if(!can(u,v)||!clearPath(a,b,u,v))continue
      parent[next]=id;queue[tail++]=next
    }
  }
  return []
}
function walkTo(x,z){
  stopWalk()
  route=pathTo(x,z)
  if(!route.length){msg('걸어갈 수 있는 돌길을 눌러 주세요');return}
  msg('')
  walkGoal.position.set(x,.06+(abs(x+6)<.6?bridge(z):0),z)
  walkGoal.visible=true
}
// 미션 길찾기 전용 보행 속도(m/s), 가속도(m/s²), 한 걸음 길이(m)
const missionPace=1.32,walkAccel=2.2,stepLength=.72
function followPath(dt){
  let travel=4.1*dt
  if(journey){
    // 굽은 길의 중간 지점에서는 멈추지 않고 마지막 지점 직전에 감속한다.
    let left=0,x=px,z=pz
    for(const [a,b] of route){left+=Math.hypot(a-x,b-z);x=a;z=b}
    const speed=journey.speed
    const target=Math.min(missionPace,Math.sqrt(2*walkAccel*left))
    journey.speed=Math.max(speed-walkAccel*dt,Math.min(target,speed+walkAccel*dt))
    travel=(speed+journey.speed)*.5*dt
    if(left<.001)travel=.001
  }
  while(route.length&&travel>0){
    const [x,z]=route[0],d=Math.hypot(x-px,z-pz)
    step+=Math.min(d,travel)*(journey?2*pi/stepLength:2.8)
    if(d<=travel){px=x;pz=z;travel-=d;route.shift()}
    else{px+=(x-px)*travel/d;pz+=(z-pz)*travel/d;break}
  }
  walkGoal.visible=!!route.length
}
let journey=null
const missionName=m=>m===10?'대웅전':names[m]
// 미션별 도착 위치와 시선 [x, z, yaw, pitch]. i: 12지신 석상 번호. 재활 모드의 길 안내(js/rehab/walk.js)도 쓴다.
function missionPose(m,i=0){
  const poses=[null,[-6,2,pi/2,-1.08],[0,-2+Math.max(1.97,2.06/cam.aspect),0,-.099],[7.1,4-1.39*i,pi/2,-.14],[9.48,7.3,1.32,-.023],[bx,bz+Math.max(2.71,1.04/cam.aspect+.79),0,.055],[bx,bz+2.62,0,-.692]]
  return poses[m]||[-2,-4.92,0,.04]
}
function visitMission(m,guardian,slot){
  hideMissionTip()
  if(dlg.open)dlg.close()
  if(sanctuary.active)return
  if(m>=7)sanctuary.prepare()
  if((m===5||m===6)&&!window.budai){msg('포대화상을 불러오는 중입니다');return}
  if(m!==3&&!window.rigDone){msg('손 모델을 불러오는 중입니다');return}
  if(mode)playExit()
  clearKeys()
  const i=guardian??Math.max(0,animals.findIndex((_,n)=>!found.includes(n)))
  const [x,z,a,b]=missionPose(m,i)
  walkTo(x,z)
  if(!route.length)return
  journey={m,guardian,slot,x,z,a,b,settle:0,speed:0}
  hint.textContent=missionName(m)+' · 이동 중  ×'
  hint.hidden=false
}
function approachMission(dt){
  const j=journey
  if(!j)return
  const q=route[0],remaining=Math.hypot(j.x-px,j.z-pz)
  const heading=q&&remaining>1.45?Math.atan2(q[0]-px,pz-q[1]):j.a
  // 재활 모드에서는 시선을 더 천천히 돌린다.
  const calm=window.rehab?.on
  const turn=heading-yaw,f=1-Math.exp(-dt*(calm?2:4.2))
  yaw+=Math.atan2(sin(turn),cos(turn))*f
  pitch+=((remaining>1.45?-.095:j.b)-pitch)*f
  if(q)followPath(dt)
  if(route.length)return
  j.settle+=dt
  if(j.settle<(calm?2.4:.72)&&Math.abs(Math.sin((yaw-j.a)/2))+Math.abs(pitch-j.b)>.026)return
  if(j.m>=7&&!sanctuary.ready){
    hint.textContent='법당을 준비하고 있습니다 · 취소 ×'
    if(sanctuary.failed){stopWalk();msg('법당 로딩을 다시 시도해 주세요')}
    return
  }
  stopWalk();yaw=j.a;pitch=j.b
  // 재활 모드: 도착하면 기존 미션 대신 두 손 준비 화면으로 넘어간다 (js/rehab/flow.js).
  if(window.rehab?.on&&rehab.arrive(j))return
  if(j.m>=7){sanctuary.arrive(j.m);return}
  startPlay(j.m)
  if(j.m===2&&j.slot!=null)showWish(j.slot)
  if(j.m===3&&j.guardian!=null)recordGuardian(j.guardian)
}

function clickWalk(ray){
  let best=Infinity,mission=0,guardian
  function consider(m,d,j){
    if(d<best){best=d;mission=m;guardian=j}
  }
  function object(m,obj){
    if(!obj?.visible)return
    const hit=ray.intersectObject(obj,true)[0]
    if(hit)consider(m,hit.distance,hit.object.userData.guardian)
  }
  if(cam.position.z>-8.1){const doorHit=ray.ray.intersectBox(sanctuary.doorArea,V());if(doorHit)consider(7,doorHit.distanceTo(cam.position))}
  const seaPoint=ray.ray.intersectBox(sunriseHit,V())
  if(seaPoint&&!sunriseHit.containsPoint(cam.position))consider(4,seaPoint.distanceTo(cam.position))
  // 돌그릇을 직접 맞힌 경우에만 미션을 시작한다. 다리 난간과 상판은 통행 영역이다.
  object(1,coinBasin)
  const deck=loadedAssets[13]&&ray.intersectObject(loadedAssets[13],true)[0]
  if(deck&&deck.distance<best){
    walkTo(-6,Math.max(-1.5,Math.min(5.5,deck.point.z)))
    return
  }
  const rackHit=ray.ray.intersectBox(new T.Box3(V(-1.47,.06,-2.24),V(1.47,2.75,-1.76)),V())
  if(rackHit)consider(2,rackHit.distanceTo(cam.position))
  object(2,loadedAssets[12])
  object(6,chest)
  object(5,altar)
  const hit=ray.intersectObjects(sculptures.filter(Boolean),true)[0]
  if(hit)consider(3,hit.distance,hit.object.userData.guardian)
  const ground=ray.ray.intersectPlane(walkPlane,V())
  if(ground&&ground.distanceTo(cam.position)<best-.02){walkTo(ground.x,ground.z);return}
  if(mission===7){visitMission(10);return}
  if(mission===3&&guardian!=null){
    visitMission(3,guardian);return
  }
  if(mission===2){
    visitMission(2,null,hitLamp(ray))
    return
  }
  if(mission){visitMission(mission);return}
  stopWalk();msg('바닥이나 미션 표식을 눌러 주세요')
}
const walkPlane=new T.Plane(V(0,1,0),0)
function move(dt){
if(dlg.open)return
let k=c=>keys[c]?1:0,f=k('ArrowUp')-k('ArrowDown'),r=0
if(f||r)stopWalk();else if(journey){approachMission(dt);if(mode||sanctuary.active)return}else if(route.length)followPath(dt)
yaw+=(k('ArrowRight')-k('ArrowLeft'))*dt*1.9
let speed=(k('ShiftLeft')?5.6:3.45)*dt/Math.max(1,Math.hypot(f,r))
let x=px+(sin(yaw)*f+cos(yaw)*r)*speed,z=pz+(-cos(yaw)*f+sin(yaw)*r)*speed
if(can(x,pz))px=x;if(can(px,z))pz=z
if(f||r)step+=speed*2.8
cam.position.set(px+1.24*(mode===1?1:journey?.m===1?ease(0,1,1-Math.hypot(px+6,pz-2)/1.42):0),1.65+(abs(px+6)<.6?bridge(pz):0)+(window.rehab?.on?0:.026*sin(step)),pz)
cam.rotation.set(pitch,-yaw,0,'YXZ');cam.updateMatrixWorld()
}
