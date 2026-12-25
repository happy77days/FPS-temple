// ═══════════════════════════════════════════════════════════════
// 자연물: 바위 · 절벽 · 소나무 · 난간 · 돌그릇 · 거북
//   loadNature(): natureRaw 의 모델을 불러온 뒤 place()/boulder()/cliff()/tree() 로 배치한다.
//   pineSprays(): 소나무 수관에 솔잎 다발을 붙인다.
//   주의: 배치 좌표에 rnd()가 섞여 있어 줄을 넣거나 빼면 그 뒤 바위들의 모양이 달라진다.
// ═══════════════════════════════════════════════════════════════
// 소나무 수관의 실제 정점에 솔잎 다발을 붙인다. 여러 그루가 같은 메시를 공유한다.
function pineSprays(root,group,mid,sz){
  let seed=1031
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const c=document.createElement('canvas');c.width=256;c.height=160
  const g=c.getContext('2d')
  for(let j=0;j<92;j++){
    const a=random()*6.283,r=Math.sqrt(random()),x=128+96*r*cos(a),y=88+43*r*sin(a)
    const L=.57+random()*.54
    for(let i=0;i<32;i++){
      const b=random()*4.36-2.18,l=(9+random()*27)*L
      const v=28+random()*54+(96-y)*.54
      g.strokeStyle='rgb('+Math.floor(v*.9)+','+Math.floor(v+14)+','+Math.floor(v*.52)+')'
      g.lineWidth=1+random()*1.6;g.beginPath();g.moveTo(x,y);g.lineTo(x+sin(b)*l,y-cos(b)*l);g.stroke()
    }
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshStandardMaterial({map:tex,alphaTest:.34,side:T.DoubleSide,roughness:1,emissiveMap:tex,emissive:0x545449})
  const count=380,sprays=new T.InstancedMesh(new T.PlaneGeometry(1,.62),mat,count)
  root.updateMatrixWorld(true)
  let points=[]
  root.traverse(o=>{
    if(!o.isMesh)return
    const p=o.geometry.attributes.position
    for(let j=0;j<p.count;j+=3){
      const q=V().fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld)
      if(q.y>sz.y*.59&&Math.hypot(q.x,q.z)>.065)points.push(q)
    }
  })
  if(!points.length)return
  const dummy=new T.Object3D()
  for(let i=0;i<count;i++){
    dummy.position.copy(points[Math.floor(random()*points.length)])
    dummy.rotation.set(random()*.88-.44,random()*pi,random()*.46-.23)
    dummy.scale.setScalar(.087+random()*.101)
    dummy.updateMatrix();sprays.setMatrixAt(i,dummy.matrix)
  }
  group.add(sprays)
}
const natureRaw={"Basin":"assets/576850ab23f88bda.glb","Cliff":"assets/8858942a897d8496.glb","Pine":"assets/89b195506c1fb7a2.glb","Rail":"assets/f8772ed4c6d9343c.glb","Rock":"assets/ef059a304341759a.glb","Turtle":"assets/012fd688ce5193e5.glb"}
let coinBasin
async function loadNature(){
let models={}
dawn.reserve(Object.values(natureRaw).filter(Boolean).length+1)
registerModels(Object.values(natureRaw))
preloadModels(Object.values(natureRaw))
for(let name of ['Basin','Turtle','Rail','Rock','Cliff','Pine']){
if(!natureRaw[name])continue
let b=await takeModel(natureRaw[name])
natureRaw[name]=null
let root=await outdoorModel(b);dawn.complete()
if(name==='Turtle'){
root.rotation.set(.31,0,.335)
root.traverse(o=>{
 if(!o.isMesh||!o.geometry.index)return
 const g=o.geometry,v=g.attributes.position,ix=g.index.array,keep=[]
 for(let j=0;j<ix.length;j+=3){
 let retain=true
 for(let k=0;k<3;k++){
 let a=ix[j+k]
 if(v.getX(a)<-.284||(v.getX(a)<-.268&&v.getZ(a)>.165)||(v.getX(a)>.31&&v.getY(a)<-.135)||v.getY(a)+.35*v.getX(a)-.34*v.getZ(a)<-.092)retain=false
 }
 if(retain)keep.push(ix[j],ix[j+1],ix[j+2])
 }
 g.setIndex(keep);o.material.side=T.DoubleSide
})
}
let bb=new T.Box3().setFromObject(root),sz=bb.getSize(new T.Vector3()),mid=bb.getCenter(new T.Vector3())
root.position.sub(mid);root.position.y+=sz.y*.5
let m=new T.Group();m.add(root);m.scale.set(1/sz.x,1/sz.y,1/sz.z)
root.traverse(o=>{if(o.isMesh){
o.receiveShadow=true;o.castShadow=true
let a=o.material;a.roughness=.89;a.metalness=0;a.emissiveMap=a.map;a.emissive.setHex(0xffffff)
a.emissiveIntensity=({Pine:.27,Rock:.14,Cliff:.17,Basin:.2,Rail:.23,Turtle:.24})[name]
if(a.map)a.map.anisotropy=8
if(name==='Pine'){a.color.setHex(0x919d79);a.side=T.DoubleSide}
else{stoneFinish(a,.8);a.side=T.DoubleSide}
if(name==='Basin')a.color.setHex(0xc3c9d0)
if(name==='Cliff')a.color.setHex(0xd8cfc5)
if(name==='Rail')a.color.setHex(0xeae4da)
warmMap(a.map)
}})
if(name==='Pine')pineSprays(root,m,mid,sz)
models[name]=m
}
function place(name,x,y,z,sx,sy,sz,rot=0,tx=0,tz=0){
if(!models[name])return
let outer=new T.Group();outer.add(models[name].clone());outer.scale.set(sx,sy,sz)
outer.position.set(x,y,z);outer.rotation.set(tx,rot,tz,'YXZ');world.add(outer);return outer}
function boulder(x,y,z,w,h,d,rot=rnd()*6.28){place('Rock',x,y,z,w,h,d,rot,rnd()*.26-.13,rnd()*.16-.08)}
function cliff(x,y,z,w,h,d,rot){place('Cliff',x,y,z,w,h,d,rot)}
function tree(x,y,z,h,r){place('Pine',x,y,z,h*1.12,h,h*1.04,r)}
for(let j=0;j<10;j++)place('Rail',10.63,-.008,-12.8+j*2.57,.32,1.12,2.84,j%2*pi)
for(let j=0;j<8;j++)for(let z of [-14,13.55])place('Rail',-9.64+j*2.7,-.01,z,.32,1.09,3,pi*.5)
coinBasin=place('Basin',-3.47,.134,2,1.06,.632,1.06,.3)
boulder(-3.47,-.57,2,1.46,.79,1.36,.22)
boulder(-3.22,-.57,3.32,1.34,.82,1.32,-.6)
place('Turtle',-3.20,.045,3.34,.9,.53,1.11,-3.18)
for(let j=0;j<13;j++){
let z=-.84+rnd()*5.6
if(Math.abs(z-2)>.9)boulder(-9.47,-.57,z,.82+rnd(),.6+rnd()*.57,.99)
}
for(let j=0;j<11;j++){
let x=-9.2+j*.69
if(abs(x+6)<1.74)continue
for(let z of [-.57,4.57]){
 const w=.61+rnd()*.24,h=.48+rnd()*.20
 boulder(x,-.59,z,w,h,.54,(rnd()-.5)*.52)
}}
for(let j=0;j<6;j++){
 const h=.49+rnd()*.16
 boulder(-2.39-.035*sin(j*5),-.59,-.32+j*.925,.405,h,.74+.11*cos(j*3),(rnd()-.5)*.31)
}
for(let j=0;j<6;j++){
let z=-13+j*5.3
cliff(10.65,-5.61,z,7.5,5.34,5.3,pi*.5+.07*sin(j*32))
edgeFoam(12.35,z,3.4)}
for(let j=0;j<22;j++){
let z=-26+j*2.7,x=13.3+rnd()**2*9.8,k=1.9+rnd()*2.65
boulder(x,-4.14,z,k,.85+rnd()*1.83,k*.88);edgeFoam(x,z,k*.48)}
for(const side of [-1,1])for(let j=-2;j<=2;j++){
  boulder(16+2.9*j,-6.36,side*(32+1.7*sin(j)),10.3,10.6-1.8*Math.abs(j),9.2,.54*j)
}
foamTex.needsUpdate=true
for(let j=0;j<5;j++){
let x=-14+j*5.36
if(j===4){
  for(const k of [-1,1]){
    rnd();rnd()
    boulder(x-.95,-2.9,17.85*k,7.21,7.65,7.23,.4*k)
    boulder(x+1.82,-2.42,17.7*k,5.57,5.83,6.4,-.61*k)
    boulder(x+3.6,-2.7,17.82*k,4.02,4.81,5.36,.9*k)
  }
}else{
cliff(x,-2.7,-17.65,7.65,7.55+rnd()*3.68,10.6,-pi*.5+.18*sin(j*8))
cliff(x,-3,16.85,7.6,6.45+rnd()*1.8,10.1,pi*.5+.13*cos(j*2))
}
tree(x,-.26,x>-9&&x<7?-19.6:-14.27,8.18+rnd()*2.3,rnd()*6.3)
tree(x,-.42,14.12,7.96+rnd()*2.82,rnd()*6.3)
}
for(let j=0;j<6;j++){
let z=-14+j*5.56
cliff(-16.8,-3.25,z,8.7,8.64+rnd()*2.32,10.4,.17*cos(j*3))
tree(-13.6,.08,z,7.68+rnd()*3.46,rnd()*pi*2)
}
for(let j=0;j<15;j++){
let z=-13+j*1.96
if(abs(z-2)<1.8)continue
boulder(-11.64,-.76,z,3.17,2.45+rnd()*2.42,3.6)}
tree(-10.85,1.32,-3.28,6.41,1.84);tree(-11.3,1.34,6.81,5.45,-1.13)
tree(-8.76,1.66,-18.5,8.17,2.51)
boulder(-12.33,-1.2,2,3.02,5.45,4.78,0)
boulder(-11.63,-.75,1.99,3.53,2.97,3.41,.1)
boulder(-10.05,-.56,.39,2.15,2.72,1.88,.65)
boulder(-10.56,-.81,3.61,2.47,3.43,1.85,-.38)
boulder(-11.5,.54,.29,2.62,4.2,2.18)
boulder(-11.85,.23,3.76,2.65,4.35,2.2)
boulder(-9.29,-.64,3.55,1.77,1.34,1.58)
gpu.shadowMap.needsUpdate=true;lastMirror=-1;window.coastReady=true;dawn.complete()
}
loadNature().catch(assetError)
