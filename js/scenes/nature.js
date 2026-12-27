// ═══════════════════════════════════════════════════════════════
// 자연물: 바위 · 절벽 · 소나무 · 난간 · 돌그릇 · 거북
//   loadNature(): natureRaw 의 모델을 불러온 뒤 place()/boulder()/cliff()/tree() 로 배치한다.
//   pineSprays(): 소나무의 잎 부분에 솔잎 다발을 심는다. pineMaterial(): 모델의 회색 얼룩을 메우고 바람을 넣는다.
//   바람: pineWind(시간), pineSwayGLSL(흔들림 계산). 세기는 pineSwayGLSL 맨 아래 숫자로 조절한다.
//   주의: 배치 좌표에 rnd()가 섞여 있어 줄을 넣거나 빼면 그 뒤 바위들의 모양이 달라진다.
// ═══════════════════════════════════════════════════════════════
// ── 바람 ──
// pineWind.value 는 초 단위 시간이며 main.js 의 frame() 이 매 프레임 넣는다.
// 줄기는 위로 갈수록 크게 휘고, 줄기에서 먼 가지는 따로 잔잔하게 떨린다. 나무마다 서 있는 자리로 박자를 달리한다.
// 모델과 솔잎 다발이 같은 함수를 써야 솔잎이 가지에서 떨어지지 않는다. 세기를 바꾸려면 맨 아래 return 의 숫자(미터)를 고친다.
const pineWind={value:0}
const pineSwayGLSL=`
uniform float pineWind;
vec3 pineSway(vec3 world,float h,float r,vec3 base,float size){
  float phase=base.x*.37+base.z*.29;
  float gust=.6+.4*sin(pineWind*.31+phase*.5);
  float bend=h*h*(sin(pineWind*.85+phase)+.4*sin(pineWind*1.7+phase*1.3));
  float limb=smoothstep(.3,.7,h)*smoothstep(.04,.3,r);
  vec3 f=vec3(sin(pineWind*1.9+world.x*.8+world.y*.6),sin(pineWind*2.4+world.z*.9+world.x*.5),sin(pineWind*2.1+world.y*.7+world.z*.8));
  return size*gust*(vec3(.075,0.,.045)*bend+limb*f*vec3(.028,.04,.028));
}
`
const glsl=v=>v.toFixed(5)
// 소나무 모델(Tripo-FBX 의 Pine.fbx 와 같은 모델) 재질: 바람에 흔들리게 하고, 텍스처에서 색이 칠해지지 않은 회색 얼룩을 솔잎 색으로 메운다.
function pineMaterial(a,box){
  const size=box.getSize(V()),mid=box.getCenter(V())
  a.onBeforeCompile=shader=>{
    shader.uniforms.pineWind=pineWind
    shader.vertexShader=pineSwayGLSL+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    {
      vec3 pineWorld=(modelMatrix*vec4(position,1.)).xyz;
      vec3 pineMove=pineSway(pineWorld,clamp((position.y-(${glsl(box.min.y)}))/${glsl(size.y)},0.,1.),length(position.xz-vec2(${glsl(mid.x)},${glsl(mid.z)})),modelMatrix[3].xyz,length(modelMatrix[1].xyz)*.11);
      mvPosition.xyz+=(viewMatrix*vec4(pineMove,0.)).xyz;
      gl_Position=projectionMatrix*mvPosition;
    }`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec4 pineTexel=texture2D(map,vMapUv);
    {
      float top=max(pineTexel.r,max(pineTexel.g,pineTexel.b)),low=min(pineTexel.r,min(pineTexel.g,pineTexel.b));
      float blank=(1.-smoothstep(.08,.22,(top-low)/max(top,.0001)))*smoothstep(.05,.12,top);
      float grain=fract(sin(dot(floor(vMapUv*230.),vec2(12.9898,78.233)))*43758.5453);
      pineTexel.rgb=mix(pineTexel.rgb,vec3(.05,.092,.03)*(.7+.6*grain),blank);
    }
    diffuseColor*=pineTexel;`).replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=pineTexel.rgb;')
  }
}
// 솔잎 다발: 모델의 잎 부분(텍스처가 초록이나 회색인 삼각형) 위에 솔잎 방울을 그린 판을 고르게 심는다. 여러 그루가 같은 메시를 공유한다.
function pineSprays(root,group,sz){
  let seed=1031
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  // 판 한 장에 솔잎 방울 여러 송이. 방울마다 어두운 속잎을 먼저 깔고 밝은 겉잎을 사방으로 뻗는다.
  const c=document.createElement('canvas');c.width=512;c.height=256
  const g=c.getContext('2d');g.lineCap='round'
  const tufts=[]
  for(let j=0;j<16;j++){
    const a=random()*6.283,r=Math.sqrt(random())
    tufts.push([256+168*r*cos(a),136+62*r*sin(a),40+random()*24])
  }
  tufts.sort((p,q)=>p[1]-q[1])
  for(const [x,y,R] of tufts){
    const shade=.72+random()*.5
    for(let layer=0;layer<2;layer++)for(let i=0;i<(layer?92:70);i++){
      // 위쪽으로 더 많이 뻗도록 각도를 치우친다 (0 = 위).
      const b=(random()+random()-1)*(layer?2.5:3.14),l=R*(layer?.55+random()*.55:.3+random()*.45)
      const v=(layer?46+random()*58:20+random()*26)*shade
      g.strokeStyle='rgb('+Math.floor(v*.86)+','+Math.floor(v*1.08+12)+','+Math.floor(v*.44)+')'
      g.lineWidth=layer?1.5+random()*1.5:3.2+random()*2.2
      g.beginPath();g.moveTo(x+sin(b)*R*.07,y-cos(b)*R*.07);g.lineTo(x+sin(b)*l,y-cos(b)*l);g.stroke()
    }
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  // 잘라 낸 솔잎 가장자리가 멀리서 계단 모양으로 깨져 보이지 않도록, 가장자리 한 픽셀을 반투명으로 계산해
  // 안티에일리어싱(alphaToCoverage)이 부드럽게 섞도록 한다. 아래 onBeforeCompile 의 alphatest 교체와 한 쌍이다.
  const mat=new T.MeshStandardMaterial({map:tex,alphaTest:.3,alphaToCoverage:true,side:T.DoubleSide,roughness:1,emissiveMap:tex,emissive:0x5c5c50})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pineWind=pineWind
    // 판이 심긴 자리는 모델과 똑같이 움직이고, 솔잎 끝(판의 위쪽)만 조금 더 빠르게 떤다.
    shader.vertexShader=pineSwayGLSL+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    {
      vec3 anchor=instanceMatrix[3].xyz,pineWorld=(modelMatrix*vec4(anchor,1.)).xyz;
      float pineSize=length(modelMatrix[1].xyz)*.11;
      vec3 pineMove=pineSway(pineWorld,clamp(anchor.y/${glsl(sz.y)},0.,1.),length(anchor.xz),modelMatrix[3].xyz,pineSize);
      pineMove+=pineSize*uv.y*.034*vec3(sin(pineWind*3.1+pineWorld.x*2.1+pineWorld.z*1.3),.5*sin(pineWind*3.7+pineWorld.y*2.3),cos(pineWind*2.8+pineWorld.z*1.9));
      mvPosition.xyz+=(viewMatrix*vec4(pineMove,0.)).xyz;
      gl_Position=projectionMatrix*mvPosition;
    }`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    float pineEdge=smoothstep(alphaTest,alphaTest+max(fwidth(diffuseColor.a),.0001),diffuseColor.a);
    if(pineEdge==0.)discard;`).replace('#include <opaque_fragment>',`#include <opaque_fragment>
    gl_FragColor.a=pineEdge;`)
  }
  // 잎 삼각형 고르기: 텍스처를 작게 그려 삼각형 중심의 색을 읽는다. 갈색(줄기·가지)은 뺀다.
  const pick=document.createElement('canvas');pick.width=pick.height=256
  const pen=pick.getContext('2d',{willReadFrequently:true})
  root.updateMatrixWorld(true)
  const spots=[]
  let total=0
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry.index||!o.material.map?.image)return
    pen.drawImage(o.material.map.image,0,0,256,256)
    const px=pen.getImageData(0,0,256,256).data
    const p=o.geometry.attributes.position,uv=o.geometry.attributes.uv,ix=o.geometry.index
    const A=V(),B=V(),C=V()
    for(let j=0;j<ix.count;j+=3){
      const i=ix.getX(j),k=ix.getX(j+1),l=ix.getX(j+2)
      const u=(uv.getX(i)+uv.getX(k)+uv.getX(l))/3,v=(uv.getY(i)+uv.getY(k)+uv.getY(l))/3
      const n=4*(Math.min(255,Math.max(0,Math.floor(v*256)))*256+Math.min(255,Math.max(0,Math.floor(u*256))))
      if(px[n]>px[n+1]*1.06)continue
      A.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);B.fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld);C.fromBufferAttribute(p,l).applyMatrix4(o.matrixWorld)
      total+=B.clone().sub(A).cross(C.clone().sub(A)).length()
      spots.push([total,A.clone(),B.clone(),C.clone()])
    }
  })
  if(!spots.length)return
  const count=phone?560:980,sprays=new T.InstancedMesh(new T.PlaneGeometry(1,.5),mat,count)
  const dummy=new T.Object3D(),tint=new T.Color()
  // 밑동과 뿌리(나무 높이의 15% 아래)에는 심지 않는다. 뿌리의 이끼 무늬가 잎으로 뽑혀서, 밑동이 마당에 걸친 나무는
  // 솔잎 다발이 돌바닥을 뚫고 솟아 보였다. 가장 낮은 가지는 높이의 25% 부근이라 가지의 솔잎은 그대로다.
  // 뽑는 순서(random)는 그대로 두고 맨 끝에서 건너뛰므로 나머지 다발의 자리와 색은 변하지 않는다. planted: 실제로 심은 수.
  let planted=0
  for(let i=0;i<count;i++){
    // 넓은 삼각형일수록 자주 뽑히도록 누적 넓이에서 이분 탐색한다.
    const want=random()*total
    let lo=0,hi=spots.length-1
    while(lo<hi){const m=(lo+hi)>>1;if(spots[m][0]<want)lo=m+1;else hi=m}
    const [,A,B,C]=spots[lo]
    let u=random(),v=random();if(u+v>1){u=1-u;v=1-v}
    dummy.position.copy(A).addScaledVector(B.clone().sub(A),u).addScaledVector(C.clone().sub(A),v)
    // 셋 중 둘은 세워서 옆에서 풍성해 보이게, 하나는 눕혀서 아래에서 올려다볼 때 빈틈을 메운다.
    if(i%3)dummy.rotation.set(random()*.9-.45,random()*pi,random()*.5-.25)
    else dummy.rotation.set(-pi/2+random()*.8-.4,random()*pi*2,random()*.6-.3,'YXZ')
    dummy.scale.setScalar(.085+random()*.105)
    dummy.updateMatrix()
    const light=.74+.42*random()+.16*dummy.position.y/sz.y
    tint.setRGB(light*(.94+.12*random()),light,light*(.86+.2*random()))
    if(dummy.position.y<sz.y*.15)continue
    sprays.setMatrixAt(planted,dummy.matrix);sprays.setColorAt(planted++,tint)
  }
  sprays.count=planted
  // 바람에 움직인 만큼 여유를 두어, 화면 가장자리에서 솔잎이 갑자기 사라지지 않게 한다.
  sprays.computeBoundingSphere();sprays.boundingSphere.radius+=.06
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
if(name==='Pine'){a.color.setHex(0x919d79);a.side=T.DoubleSide;pineMaterial(a,bb)}
else{stoneFinish(a,.8);a.side=T.DoubleSide}
if(name==='Basin')a.color.setHex(0xc3c9d0)
if(name==='Cliff')a.color.setHex(0xd8cfc5)
if(name==='Rail')a.color.setHex(0xeae4da)
warmMap(a.map)
}})
if(name==='Pine')pineSprays(root,m,sz)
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
