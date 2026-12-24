// ═══════════════════════════════════════════════════════════════
// 미션 5 · 포대화상 배 문지르기 / 미션 6 · 복전함 공양하기
//   · 제단 altar, 복전함 chest, buildShrine() (석단, 복전함, 포대화상 모델)
//   · 미션 5: 문지르는 영역 bellyArea(), 포인터 처리 rubPointer(), 진행 표시 rubStatus(), 손동작 rubPose()
//            필요한 문지르기 거리는 rubPointer 의 rub.w*7 (금빛 타원 반폭의 7배)
//   · 미션 6: 동전 넣기 시작 shrineAction(), 손동작과 카메라 giveCoin()
//   · 두 미션 공통 완료 처리 finishShrine()
// ═══════════════════════════════════════════════════════════════

// 대웅전 동쪽의 포대화상과 복전함
const altar=new T.Group(),chest=new T.Group()
altar.position.set(bx,.046,bz);world.add(altar);altar.add(chest)
chest.position.set(0,0,1.09)
async function buildShrine(){
  const mat=(color,roughness=.7,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map})
  const stone=mat(0xadaaa3,.92,0,grain),edge=mat(0xd2ccc0,.86,0,grain),deep=mat(0x807d77,.9,0,grain)
  const blue=mat(0x607078,.54,.25,grain),brass=mat(0xbf8c50,.39,.48),ink=mat(0x170f0a),ivory=mat(0xfff5db)
  for(const material of [stone,edge,deep]){stoneFinish(material,1);material.bumpMap=grain;material.bumpScale=.002}
  const cube=new T.BoxGeometry()
  function slab(parent,m,x,y,z,w,h,d){
    const o=attach(parent,cube,m,x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;return o
  }
  for(const [y,h,w,d,m] of [[.065,.13,4.16,1.82,deep],[.17,.08,4.06,1.72,edge],[.415,.41,3.88,1.58,stone],[.665,.09,4,1.68,deep],[.765,.11,4.16,1.8,edge]])
    slab(altar,m,0,y,0,w,h,d)
  const petal=new T.SphereGeometry(1,16,10)
  for(let i=-1;i<=1;i++){
    slab(altar,stone,i*.93,.043,1.92,.81,.086,.61)
    slab(altar,deep,i*1.24,.415,.8,1.15,.36,.03)
    slab(altar,stone,i*1.24,.415,.818,1.11,.32,.02)
    for(let j=-3;j<=3;j++){
      const a=j*.446,p=attach(altar,petal,edge,i*1.24+.21*sin(a),.319+.124*cos(a),.835)
      p.scale.set(.049,.116,.027);p.rotation.z=-a
    }
  }
  slab(chest,blue,0,.335,0,.78,.55,.44)
  for(let i of [-1,1]){
    slab(chest,deep,i*.334,.055,0,.072,.11,.41)
    slab(chest,brass,i*.374,.335,.22,.025,.54,.016)
  }
  slab(chest,brass,0,.62,0,.85,.036,.51)
  slab(chest,blue,0,.65,0,.87,.032,.52)
  slab(chest,brass,0,.516,.226,.24,.066,.014)
  slab(chest,ink,0,.516,.235,.208,.036,.008)
  const sign=document.createElement('canvas');sign.width=512;sign.height=180
  const ctx=sign.getContext('2d')
  ctx.fillStyle='#f2e6cc';ctx.fillRect(0,0,512,180);ctx.strokeStyle='#905a38';ctx.lineWidth=8;ctx.strokeRect(7,7,498,166)
  ctx.fillStyle='#711e0c';ctx.font='bold 120px Batang,serif';ctx.textAlign='center';ctx.fillText('복 전 함',256,133)
  const label=new T.CanvasTexture(sign);label.anisotropy=8;label.colorSpace=T.SRGBColorSpace
  attach(chest,new T.PlaneGeometry(.435,.153),new T.MeshBasicMaterial({map:label,toneMapped:false}),0,.31,.226)
  const cup=new T.LatheGeometry([[0,0],[.055,0],[.045,.024],[.08,.05],[.088,.092],[.08,.093],[.07,.056],[0,.034]].map(a=>new T.Vector2(...a)),32)
  attach(chest,cup,ivory,.21,.667,0)
  const shadow=document.createElement('canvas');shadow.width=shadow.height=128
  const pen=shadow.getContext('2d'),fade=pen.createRadialGradient(64,64,6,64,64,64)
  fade.addColorStop(0,'#231502ed');fade.addColorStop(.68,'#27190799');fade.addColorStop(1,'#27190700')
  pen.fillStyle=fade;pen.fillRect(0,0,128,128)
  const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),color:0x16120f,transparent:true,depthWrite:false})
  for(const [x,y,z,w,d] of [[0,.824,0,3.84,1.7],[0,.002,1.09,1.3,.88],[-.19,.668,0,.33,.22],[.21,.668,0,.21,.16]]){
    attach(y===.668?chest:altar,new T.PlaneGeometry(w,d),shade,x,y,z).rotation.x=-pi/2
  }
  const encoded='assets/690c19a1b9b81bdb.glb'
  registerModels([encoded])
  const bytes=await takeModel(encoded)
  new HallLoader().setMeshoptDecoder(window.decoder).parse(bytes.buffer,'',model=>{
    const root=model.scene;root.rotation.y=-pi/2
    const bounds=new T.Box3().setFromObject(root),center=bounds.getCenter(V()),scale=3.14/bounds.getSize(V()).x
    root.scale.multiplyScalar(scale);root.position.set(-center.x*scale,.82-bounds.min.y*scale,-center.z*scale)
    root.traverse(o=>{if(o.isMesh){
      o.castShadow=o.receiveShadow=true
      const m=o.material;m.metalness=.39;m.roughness=.34;m.emissiveMap=m.map;m.emissive.setHex(0xffda92);m.emissiveIntensity=.39;m.map.anisotropy=8
    }})
    altar.add(root)
    const mini=root.clone();mini.scale.multiplyScalar(.073);mini.position.set(-.19,.667+(root.position.y-.82)*.073,0);chest.add(mini)
    root.traverse(o=>{if(o.isMesh)warmMap(o.material.map)})
    gpu.shadowMap.needsUpdate=true;window.budai=root;dawn.complete()
  },assetError)
}
dawn.reserve();buildShrine().catch(assetError)
// 배 표면에 투영한 타원 안에서 실제로 움직인 거리만 기록한다.
const belly=document.createElement('div')
belly.id='belly';$('#walk').append(belly)
const rub={x:0,y:0,w:1,h:1,id:null,last:null,tx:0,ty:0,u:0,v:0,press:0,stamp:0}
function bellyArea(){
  const q=V(bx,1.69,bz+.79).project(cam)
  const scale=innerHeight/(2*Math.tan(cam.fov*pi/360)*(cam.position.z-bz-.79))
  rub.x=(1+q.x)*innerWidth/2;rub.y=(1-q.y)*innerHeight/2
  rub.w=.515*scale;rub.h=.269*scale
  Object.assign(belly.style,{left:rub.x+'px',top:rub.y+'px',width:2*rub.w+'px',height:2*rub.h+'px'})
}
function rubStatus(){
  const n=Math.floor(elapsed[5]*100/duration[5])
  info.textContent=names[5]+' · '+n+'%'
  belly.style.setProperty('--level',n+'%')
}
function releaseRub(){
  rub.id=null;rub.last=null;belly.classList.remove('pressed')
}
function rubPointer(e,begin){
  if(mode!==5||phase!=='rub'||!e.isPrimary)return
  const u=(e.clientX-rub.x)/rub.w,v=(e.clientY-rub.y)/rub.h
  if(u*u+v*v>1){
    rub.last=null
    if(begin)msg('황금빛 원 안에서 배를 문질러 주세요')
    return
  }
  if(begin){
    if(e.button!==0)return
    rub.id=e.pointerId;land.setPointerCapture(e.pointerId)
    belly.classList.add('pressed');msg('')
  }
  rub.tx=u;rub.ty=v
  if(rub.id!==e.pointerId)return
  if(rub.last){
    const pixels=Math.hypot(e.clientX-rub.last.x,e.clientY-rub.last.y)
    // 1px 미만의 느린 움직임은 버리지 않고 기준점을 유지해 다음 이벤트와 합산한다.
    if(pixels<1)return
    const value=elapsed[5]+duration[5]*pixels/(rub.w*7)
    if(value>=duration[5]){
      releaseRub();finishShrine();return
    }
    elapsed[5]=value;rubStatus()
  }
  rub.last={x:e.clientX,y:e.clientY}
}
function rubPose(t){
  if(phase!=='rub')return
  const f=1-Math.exp(-Math.max(0,t-rub.stamp)*.024)
  rub.stamp=t
  rub.u+=(rub.tx-rub.u)*f;rub.v+=(rub.ty-rub.v)*f
  rub.press+=((rub.id===null?0:1)-rub.press)*f
  const u=rub.u,v=rub.v,p=rub.press
  const z=.611+.041*(u*u+v*v)+.026*p
  const unit=2*z*Math.tan(cam.fov*pi/360)/innerHeight
  hands.position.set(0,0,0);hands.scale.setScalar(1)
  right.scale.setScalar(Math.min(1.04,cam.aspect*1.52))
  right.rotation.set(-.12+.22*v,-1.46-.29*u,.36-.2*u+.09*v,'ZXY')
  right.position.set((rub.x+u*rub.w-innerWidth/2)*unit+.014,(innerHeight/2-rub.y-v*rub.h)*unit-.032-.057*(1-p),-z)
  belly.style.setProperty('--x',(50+50*u)+'%')
  belly.style.setProperty('--y',(50+50*v)+'%')
}
land.addEventListener('lostpointercapture',releaseRub)
window.addEventListener('blur',releaseRub)
window.addEventListener('resize',()=>{
  if(mode===5&&phase==='rub'){
    releaseRub();cam.position.z=bz+Math.max(2.71,1.04/cam.aspect+.79)
    cam.updateMatrixWorld();bellyArea()
  }
})

function shrineAction(){
  if(phase==='rub'||phase==='offering')return
  if(phase==='finished'){const next=11-mode;visitMission(next);return}
  wishTime=performance.now()-elapsed[mode];action.hidden=true;hands.visible=true
    phase='offering';tip.textContent='가상 동전을 복전함에 넣고 있어요'
    shot=lucky.clone();shot.visible=false;world.add(shot)
}
function finishShrine(){
  if(mode===5)blessed=true;else offered=true
  elapsed[mode]=0
  phase='finished';hands.visible=lucky.visible=false;action.hidden=false
  belly.hidden=true
  info.textContent=mode===5?'포대화상 배 문지르기 완료':'공양 완료'
  tip.textContent=mode===5?'평안과 행복이 함께하기를 기원합니다':'마음을 담아 공양했습니다'
  action.textContent=names[11-mode];update();chime(mode===5?528:784)
}
function giveCoin(t,k){
  const h=phase==='offering'?Math.max(0,(t-wishTime)/1000):0
  if(phase==='offering')rememberTime(6,t-wishTime)
  const reach=ease(0,1.22,h)-ease(1.62,2.54,h)
  const opening=ease(1.17,1.53,h)
  cam.position.set(bx,1.65-.36*reach,bz+2.62-.52*reach)
  cam.rotation.x=-.692-.11*reach
  cam.updateMatrixWorld()
  hands.scale.setScalar(k+(.98-k)*reach);hands.position.z=-.45*(1-k)*(1-reach)
  right.rotation.set(-.22*reach,.09*reach,-.08+.08*reach)
  const grip=V(-.074,.088,.037).applyQuaternion(right.quaternion)
  const goal=hands.worldToLocal(V(bx,.562,bz+1.435)).sub(grip)
  right.position.set(.235,-.143+.004*sin(t*.002),-.41)
  right.position.lerp(goal,reach);right.position.y-=.46*ease(1.84,2.61,h)
  soften('coin',opening)
  lucky.position.copy(right.position).add(grip);lucky.rotation.set(pi/2*reach,-.25*(1-reach),0)
  lucky.scale.setScalar(.84+.16*reach)
  if(shot&&h>=1.22){
    if(!shot.visible){
      shot.visible=true;lucky.visible=false
      shot.rotation.set(pi/2,0,0);shot.scale.setScalar(.98)
    }
    shot.position.set(bx,.562,bz+1.435-.24*ease(1.22,1.77,h))
    if(h>=1.78){world.remove(shot);shot=null;chime(988)}
  }
  if(h>=2.62)finishShrine()
}
