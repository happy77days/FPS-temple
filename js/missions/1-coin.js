// ═══════════════════════════════════════════════════════════════
// 미션 1 · 동전 던지기 (다리 위에서 돌그릇으로)
//   · 엽전 모양 makeCoin(), 손에 든 엽전 lucky
//   · 돌그릇 바닥의 엽전 bowlCoins, 성공한 세 닢 landedCoins, syncBowlCoins()
//   · 과녁 고리 targetRing
//   · coinMotion(): 눈금(heldPower), 던지는 손동작, 동전 궤적, 성공 판정(금빛 구간 ±0.18)
//   시작 설정은 flow.js 의 startPlay(m===1), 버튼 처리는 playClick(mode===1).
// ═══════════════════════════════════════════════════════════════
function makeCoin(){
let group=new T.Group(),brass=new T.MeshStandardMaterial({color:0xda9a32,roughness:.39,metalness:.36}),edge=new T.MeshStandardMaterial({color:0xffd578,roughness:.37,metalness:.22})
let outline=new T.Shape();outline.absarc(0,0,.0345,0,2*pi,false)
let hole=new T.Path();hole.moveTo(-.007,-.007);hole.lineTo(-.007,.007);hole.lineTo(.007,.007);hole.lineTo(.007,-.007);hole.closePath();outline.holes=[hole]
attach(group,new T.ExtrudeGeometry(outline,{depth:.003,bevelSegments:2,bevelSize:.0009,bevelThickness:.0005,curveSegments:44}),brass,0,0,-.0015)
for(let k of [-1,1])attach(group,new T.TorusGeometry(.0316,.0015,10,64),edge,0,0,k*.0018)
let cv=document.createElement('canvas');cv.width=cv.height=384;let cx=cv.getContext('2d');cx.font='bold 80px Batang,serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle='#623907'
;[...('常平通寶')].forEach((ch,i)=>cx.fillText(ch,...[[192,84],[192,300],[303,192],[81,192]][i]))
let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;attach(group,new T.PlaneGeometry(.068,.068),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),0,0,.0023)
return group}
let lucky=makeCoin();hands.add(lucky)
// 돌그릇 바닥의 엽전은 부품별로 한 번씩 묶어 렌더링한다.
const bowlCoins=new T.Group()
world.add(bowlCoins)
const coinBeds=[]
for(const [radius,num,y] of [[0,1,.646],[.068,6,.646],[.136,12,.646],[.204,18,.646],[.272,24,.646],[.34,30,.646],[.042,3,.654],[.113,10,.654],[.184,16,.654],[.255,22,.654],[.325,28,.654]]){
  for(let i=0;i<num;i++){
    const [a,b,d]=coinSeeds[coinBeds.length%coinSeeds.length],angle=(i+(y>.65?.43:0))*2*pi/num
    const disc=new T.Object3D()
    disc.position.set(-3.47+radius*cos(angle),y+b*.001,2+radius*sin(angle))
    disc.rotation.set(-pi/2+(b-.5)*.085,(d-.5)*.085,a*2*pi)
    disc.scale.setScalar(.88+a*.09);disc.updateMatrix()
    coinBeds.push([disc.matrix,new T.Color([0xb88143,0xd7b572,0x998167,0xac9e87,0xe1ae59][Math.floor(5*d)%5])])
  }
}
for(const part of lucky.children){
  if(part.position.z<-.002)continue
  const mat=part.material.clone()
  if(mat.isMeshStandardMaterial){mat.color.setHex(part.position.z>0?0xfff6db:0xd4c5b6);mat.metalness=.23}
  const batch=new T.InstancedMesh(part.geometry,mat,coinBeds.length)
  part.updateMatrix()
  coinBeds.forEach(([m,color],i)=>{
    batch.setMatrixAt(i,new T.Matrix4().multiplyMatrices(m,part.matrix))
    if(mat.isMeshStandardMaterial)batch.setColorAt(i,color)
  })
  bowlCoins.add(batch)
}
// 성공한 세 닢은 손에 든 엽전과 같은 모양으로 따로 남긴다.
const landedCoins=[[.04,-.155,-.42],[.112,.12,.35],[-.095,.025,-.12]].map(([x,z,spin],i)=>{
  const coin=lucky.clone()
  coin.position.set(-3.47+x,.666,2+z)
  coin.rotation.set(-pi/2,0,spin-pi/2)
  coin.scale.setScalar(1.38)
  for(const part of coin.children)if(part.material.isMeshStandardMaterial){
    part.material=part.material.clone()
    part.material.color.setHex(part.position.z>0?0xffef90:0xffba26)
    part.material.emissive.setHex(part.position.z>0?0xffce51:0xff9b14)
    part.material.emissiveIntensity=.55
  }
  bowlCoins.add(coin);coin.visible=i<c
  return coin
})
function syncBowlCoins(){
  landedCoins.forEach((coin,i)=>coin.visible=i<c&&!(mode===1&&shot?.userData.slot===i))
}
const targetRing=new T.Mesh(new T.TorusGeometry(.377,.015,8,64),new T.MeshBasicMaterial({color:0xffdf80}));targetRing.rotation.x=pi/2;targetRing.position.set(-3.47,.79,2)
world.add(targetRing);targetRing.visible=false
// 눈금, 던지는 손동작, 동전 궤적과 성공 판정. t: 현재 시각(ms), u: 미션 시작 후 경과(초)
function coinMotion(t,u){
let dt=shot?Math.max(0,(t-shot.userData.t)*.001):0
let load=ease(0,.245,dt)-ease(.245,.485,dt),reach=ease(.215,.565,dt)-ease(.63,1.21,dt)
let open=ease(.4,.56,dt)-ease(.8,1.13,dt)
let dip=(1-ease(.0,.46,u))+ease(.77,1.16,dt)-ease(1.22,1.65,dt)
right.position.set(.243+.022*load-.105*reach+.003*cos(u*1.6),-.146+.003*sin(2.4*u)-.055*load+.116*reach-.38*dip,-.411+.024*load-.18*reach)
right.rotation.set(.18*load-.41*reach,-.055+.19*reach,-.065-.16*load+.24*reach)
soften('coin',open)
lucky.position.copy(V(-.074,.088,.037).applyQuaternion(right.quaternion).add(right.position));lucky.rotation.copy(right.rotation);lucky.rotateY(-.25);lucky.scale.setScalar(.84)
if(shot){
let data=shot.userData,d=data.v-.5,hit=abs(d)<=.18,h=ease(0,1,0)
if(dt>=.465){
if(!data.launch){data.launch=lucky.getWorldPosition(V(0,0,0));data.q=lucky.getWorldQuaternion(new T.Quaternion());data.scale=lucky.getWorldScale(V(0,0,0)).x}
lucky.visible=dt>1.16&&c+(hit?1:0)<3
h=Math.min(1,(dt-.465)/.795)
const rest=landedCoins[data.slot]
let end=hit?rest.position.clone():V(-3.47,-.22,2+.13*d)
if(hit){end.x-=.043;end.z+=d*.20}
if(!hit)end.x=-3.47+Math.sign(d)*(.72+abs(d)*.54)
shot.visible=hit||h<1;shot.position.lerpVectors(data.launch,end,h);shot.position.y+=3.1*h*(1-h)
shot.quaternion.copy(data.q);shot.rotateX(h*5.48*pi);shot.rotateZ(h*2.72);shot.scale.setScalar(data.scale+(.99-data.scale)*h)
if(hit){
  const settle=ease(.70,1,h)
  shot.quaternion.slerp(rest.quaternion,settle)
  shot.scale.lerp(rest.scale,settle)
  if(h>.94&&!data.sunlit){
    data.sunlit=true
    shot.children.forEach((part,i)=>part.material=rest.children[i].material)
  }
  if(h===1){
    const u=Math.min(1,Math.max(0,(dt-1.26)/.38))
    const bounce=u<.65?.048*4*(u/.65)*(1-u/.65):.011*4*((u-.65)/.35)*(1-(u-.65)/.35)
    shot.position.lerpVectors(end,rest.position,1-(1-u)**2)
    shot.position.y+=bounce
    shot.rotateY(.36*sin(4*pi*u)*(1-u))
    shot.rotateZ(-.58*sin(pi*u))
  }
}
if(h===1&&!data.scored){data.scored=true
if(hit){c++;if(c>=3)coinDone=true;chime(920);update();msg(c===3?'세 번 성공! 행운을 빌어요':'돌그릇에 들어갔어요!')}
else{chime(210);msg(d>0?'조금 더 약하게 던져 보세요':'조금 더 세게 던져 보세요')}}
if(dt>=1.64){world.remove(shot);shot=null;syncBowlCoins();action.disabled=false;lucky.visible=true}
}}
if(!shot)heldPower=.5-.5*cos(u*2.23)
$('#pNeedle').style.left=heldPower*100+'%';info.textContent='행운의 동전  '+c+' / 3';targetRing.scale.setScalar(1+.036*sin(u*4))
if(c>=3){action.textContent='다시 도전';tip.textContent='동전 던지기 완료';powerUI.hidden=true;lucky.visible=hands.visible=false}
else{powerUI.hidden=false;hands.visible=true;tip.textContent=phone?'금빛 구간에서 화면 터치':'금빛 구간에서 클릭 또는 Space'}
}
