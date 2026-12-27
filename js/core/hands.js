// ═══════════════════════════════════════════════════════════════
// 1인칭 손
//   · hands(카메라에 붙은 그룹), right, left
//   · fitHands(): 손 모델을 불러와 자세 네 가지를 만든다 (coin 집기, open 펴기, flat 손바닥, prayer 합장)
//   · arm.pose('자세') 로 전환, soften('자세', 0~1) 로 손가락 펴짐 조절
//   · 팔: 손 모델의 손목 아래 부분을 팔꿈치 자리까지 휘어 늘여서 만든다 (armGLSL, armAxes, armCuts, armSwell, armLead, updateArms).
//     따로 붙인 모델이 아니라 손과 한 덩어리라서 손목에 이음매가 없다. 손을 어디에 두든 팔은 화면 밖 몸 쪽으로 이어진다.
//   손을 움직이는 코드는 각 미션 파일의 *Motion 함수와 법당의 tick()에 있다.
// ═══════════════════════════════════════════════════════════════
world.add(cam)
const hands=new T.Group();cam.add(hands);hands.visible=false
const right=new T.Group(),left=new T.Group();hands.add(right,left);left.scale.x=-1
const handFill=new T.PointLight(0xffdbb7,.045,1.2,2);handFill.position.set(.09,.04,-.18);hands.add(handFill)
const activeHands={};for(let parent of [right,left])parent.pose=function(key){for(let m of this.children)m.visible=m.name===key}
// ── 팔 ──
// 손 모델은 손목 조금 아래에서 평평하게 잘려 있다. 그 끝부분(armCuts 길이만큼)의 정점을, 손목에서 팔꿈치까지 이어지는 곡선을 따라 다시 놓는다.
//   · 곡선: 손목(armRoot)에서 손목이 뻗은 방향(armAxis)으로 나가다가 팔꿈치(armElbow)로 휜다. 팔꿈치는 화면 밖에 있다.
//   · 길이: 손목 가까이는 모델 그대로의 길이이고, 멀어질수록 길게 늘인다 (피부 무늬가 손목 근처에서 늘어져 보이지 않게).
//   · 굵기: 손목 단면 모양 그대로 시작해 22cm 에 걸쳐 armSwell 만큼 굵어지며 둥글어진다.
//     세로 화면처럼 손을 작게 줄여 그릴 때(hands.scale < 1)는 팔꿈치로 갈수록 armGrow 배까지 더 굵혀, 몸 쪽 팔이 가늘어 보이지 않게 한다.
// 정점마다 arm = (팔 구간에서의 위치: 손목 0 → 모델 끝 1, 손목 굵기로 곧게 편 대롱의 단면 위 자리 2개). x 가 0 이면 손바닥과 손가락이라 움직이지 않는다.
// armSide·armFront 는 그 단면의 두 축, armShape = (모델에 들어 있는 팔 구간의 길이, 손목의 평균 반지름, 굵어지는 정도, 손목이 곧게 나가는 정도).
// armAxes: 손목이 뻗은 방향 = 모델이 잘린 면의 바깥 방향. 동전 집는 손은 비스듬히 잘려 있다 (잘린 면에 놓인 정점들의 법선 평균으로 잰 값).
// armCuts: 모델 끝에서부터 팔로 쓰는 길이. 모델의 가장 긴 변을 1로 본 값이고, 손목이 가장 가는 곳까지다.
const armAxes={coin:[.579,-.775,.251],open:[0,-1,0],flat:[0,-1,0],prayer:[0,-1,0]}
const armCuts={coin:.17,open:.23,flat:.23,prayer:.23}
// armSwell: 손목에 견준 팔뚝의 굵기 - 1. 동전 집는 손은 모델의 손목이 이미 굵어서 조금만 굵힌다.
const armSwell={coin:.1,open:.42,flat:.42,prayer:.42}
// armLead: 팔이 손목 방향으로 곧게 나가다가 팔꿈치 쪽으로 꺾이는 지점 (팔 길이에 대한 비율). 합장은 손목이 크게 젖혀지는 자세라 일찍 꺾는다.
const armLead={coin:.35,open:.35,flat:.35,prayer:.14}
const armGLSL=`
attribute vec3 arm;
uniform vec3 armElbow,armRoot,armAxis,armSide,armFront;uniform vec4 armShape;uniform float armGrow;
vec3 armTurn(vec3 v,vec3 a,vec3 b){
  vec3 w=cross(a,b);
  return v+cross(w,v)+cross(w,cross(w,v))/max(1.+dot(a,b),.05);
}
`
const armBend=`
vec3 armPoint=position,armDir=armAxis;
if(arm.x>0.){
  float span=length(armElbow-armRoot);
  float far=armShape.x*arm.x+max(span-armShape.x,0.)*arm.x*arm.x*arm.x;
  float u=clamp(far/span,0.,1.);
  vec3 lead=armRoot+armAxis*span*armShape.w;
  armPoint=mix(mix(armRoot,lead,u),mix(lead,armElbow,u),u);
  armDir=normalize(mix(lead-armRoot,armElbow-lead,u));
  float thick=smoothstep(0.,.22,far);
  vec2 off=mix(arm.yz,normalize(arm.yz+1e-6)*armShape.y,.5*thick)*(1.+armShape.z*thick)*mix(1.,armGrow,pow(u,1.5));
  armPoint+=armTurn(armSide*off.x+armFront*off.y,armAxis,armDir);
}
`
// 팔꿈치 자리: 카메라 기준으로 몸 옆 아래(좌우 0.3m, 아래 0.55m, 뒤 0.12m). 손목이 그보다 낮게 내려가면 팔꿈치도 따라 내려간다.
// main.js 의 frame() 이 손 위치를 다 정한 뒤 매 프레임 부른다. 손마다 재질이 따로라서 오른팔과 왼팔이 서로 다른 쪽으로 휜다.
const armSpace=new T.Matrix4(),armWrist=V()
function updateArms(){
  if(!hands.visible)return
  hands.updateMatrix()
  for(const side of [right,left]){
    if(!side.visible)continue
    side.updateMatrix();armSpace.multiplyMatrices(hands.matrix,side.matrix)
    for(const group of side.children){
      if(!group.visible)continue
      for(const mesh of group.children){
        const bend=mesh.material.userData.arm
        if(!bend)continue
        armWrist.copy(bend.armRoot.value).applyMatrix4(armSpace)
        bend.armGrow.value=1/armSpace.getMaxScaleOnAxis()
        bend.armElbow.value.set(side===right?.3:-.3,Math.min(-.55,armWrist.y-.25),.12).applyMatrix4(armSpace.clone().invert())
      }
    }
  }
}
function palmSurface(a){
const step=.025,ny=46,nz=36,at=(y,z)=>[(y+.56)/step,(z+.44)/step]
let low=new Float32Array(ny*nz).fill(9)
for(let i=0;i<a.count;i++){let [r,c]=at(a.getY(i),a.getZ(i)),k=Math.round(r)*nz+Math.round(c);low[k]=Math.min(low[k],a.getX(i))}
const near=(src,fn)=>{let out=new Float32Array(src);for(let r=0;r<ny;r++)for(let c=0;c<nz;c++){let v=[];for(let dr=-1;dr<2;dr++)for(let dc=-1;dc<2;dc++){let rr=r+dr,cc=c+dc;if(rr>=0&&cc>=0&&rr<ny&&cc<nz&&src[rr*nz+cc]<9)v.push(src[rr*nz+cc])}
if(v.length)out[r*nz+c]=fn(v,src[r*nz+c])}return out}
const mean=v=>v.reduce((p,q)=>p+q,0)/v.length
for(let n=0;n<40;n++)low=near(low,(v,own)=>own<9?own:mean(v))
for(let n=0;n<2;n++)low=near(low,mean)
return (y,z)=>{let [r,c]=at(y,z),r0=Math.floor(r),c0=Math.floor(c),u=r-r0,w=c-c0,k=r0*nz+c0
return (low[k]*(1-w)+low[k+1]*w)*(1-u)+(low[k+nz]*(1-w)+low[k+nz+1]*w)*u}}
async function fitHands(){
let raw={"Pinch":"assets/a183f20533dbc96e.glb","Cup":"","Prayer":"assets/e02356cf0e7c2d8c.glb"}
const poses=[
['Pinch','coin',3,.177],
['Prayer','open',0,.232],
['Prayer','flat',0,.264],
['Prayer','prayer',0,.264]]
const handSources=new Map()
registerModels(Object.values(raw));preloadModels(Object.values(raw))
dawn.reserve(poses.filter(([name])=>raw[name]).length+1)
for(const [name,pose,turn,size] of poses){
if(!raw[name])continue
if(!handSources.has(name))handSources.set(name,await new HallLoader().setMeshoptDecoder(window.decoder).parseAsync((await modelBytes(raw[name])).buffer,''))
const gltf=handSources.get(name)
let root=gltf.scene;root.rotation.y=turn*pi/2;root.updateMatrixWorld(true)
let bb=new T.Box3().setFromObject(root),mid=bb.getCenter(V(0,0,0)),dim=bb.getSize(V(0,0,0)),f=1/Math.max(dim.x,dim.y,dim.z)
let group=new T.Group();group.name=pose;let morphMeshes=[]
root.traverse(o=>{if(!o.isMesh)return
let g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.translate(-mid.x,-mid.y,-mid.z);g.scale(f,f,f)
let a=g.attributes.position,blend=new Float32Array(a.count*3)
let palm=pose==='prayer'?palmSurface(a):null,shade=palm?new Float32Array(a.count*3):null
for(let i=0;i<a.count;i++){
let x=a.getX(i),y=a.getY(i),z=a.getZ(i)
if(pose==='prayer'){
  const gap=x-palm(y,z)
  const contact=.5*(gap+Math.sqrt(gap*gap+.000025))
  const dark=.54+.46*ease(.002,.048,contact)
  a.setX(i,contact+.003)
  shade.set([dark,dark,dark],3*i)
}
if(pose==='open'){
  // 손가락이 종이등의 둥근 옆면을 따라 감싸도록 손 전체를 연속 변형한다.
  const bend=ease(-.09,.43,y)
  const depth=z-.08*bend
  a.setXYZ(i,x-.29*depth*depth-.041*bend,y-.018*bend,depth)
}
if(pose==='coin'){
let thumb=ease(.06,.31,z)*ease(.04,.37,y)
let index=(1-ease(.04,.29,z))*ease(.14,.39,y)
let folded=(1-ease(-.09,.07,x))*(1-ease(.05,.19,y))*ease(-.36,-.05,y)
blend.set([-.065*index-.038*folded+.056*thumb,.065*index+.022*folded-.028*thumb,.061*thumb-.05*index-.065*folded],3*i)
}else if(pose==='open'){
let high=ease(-.18,.32,y)
blend.set([.028*high,.066*high,.128*high],3*i)
}}
g.morphAttributes.position=[new T.BufferAttribute(blend,3)];g.morphTargetsRelative=true;g.scale(size,size,size)
let attr=g.morphAttributes.position[0];for(let j=0;j<attr.count;j++){attr.setXYZ(j,blend[j*3]*size,blend[j*3+1]*size,blend[j*3+2]*size)}
// 팔 구간 표시: 손목 방향이 아래(-y)를 향하도록 돌려 놓고 잰다. 모델 끝에서 armCuts 만큼을 24층으로 나눠 층마다 단면의 중심과
// 반지름(16방향 바깥 반지름의 평균)을 재고, 정점마다 "손목 굵기로 곧게 편 대롱" 위에서의 자기 자리를 적어 둔다.
const axis=V(...armAxes[pose]).normalize(),toDown=new T.Quaternion().setFromUnitVectors(axis,V(0,-1,0)),fromDown=toDown.clone().invert()
const spot=[];let low=9
for(let i=0;i<a.count;i++){spot.push(V(a.getX(i),a.getY(i),a.getZ(i)).applyQuaternion(toDown));low=Math.min(low,spot[i].y)}
const cut=low+armCuts[pose]*size,layerOf=y=>Math.max(0,Math.min(24,(cut-y)/(cut-low)*24))
const layers=Array.from({length:25},()=>({edge:[9,-9,9,-9],rim:new Float32Array(16),x:0,z:0,r:0}))
const inArm=p=>p.y<cut+(cut-low)/48
for(const p of spot)if(inArm(p)){const e=layers[Math.round(layerOf(p.y))].edge;e[0]=Math.min(e[0],p.x);e[1]=Math.max(e[1],p.x);e[2]=Math.min(e[2],p.z);e[3]=Math.max(e[3],p.z)}
layers.forEach(l=>{l.x=(l.edge[0]+l.edge[1])/2;l.z=(l.edge[2]+l.edge[3])/2})
for(const p of spot)if(inArm(p)){const l=layers[Math.round(layerOf(p.y))],x=p.x-l.x,z=p.z-l.z,k=Math.floor((Math.atan2(z,x)/(2*pi)+.5)*16)%16;l.rim[k]=Math.max(l.rim[k],Math.hypot(x,z))}
layers.forEach(l=>{const filled=l.rim.filter(v=>v>0);l.r=filled.length?filled.reduce((p,q)=>p+q,0)/filled.length:0})
const armMark=new Float32Array(a.count*3)
spot.forEach((p,i)=>{
  if(p.y>=cut)return
  const t=layerOf(p.y),k=Math.min(23,Math.floor(t)),f=t-k,l=layers[k],m=layers[k+1]
  const grow=Math.min(4,layers[0].r/Math.max(1e-5,l.r+(m.r-l.r)*f))
  armMark.set([Math.max(1e-4,Math.min(1,(cut-p.y)/(cut-low))),(p.x-l.x-(m.x-l.x)*f)*grow,(p.z-l.z-(m.z-l.z)*f)*grow],3*i)
})
g.setAttribute('arm',new T.BufferAttribute(armMark,3))
const armNumbers={root:V(layers[0].x,cut,layers[0].z).applyQuaternion(fromDown),axis,side:V(1,0,0).applyQuaternion(fromDown),front:V(0,0,1).applyQuaternion(fromDown),shape:new T.Vector4(cut-low,layers[0].r,armSwell[pose],armLead[pose])}
// UV 경계에 겹쳐 있는 정점은 같은 방향으로 빛을 받게 한다.
const sums=new Map(),ids=[]
// 같은 위치의 UV 분할 정점에 면적 가중 법선을 공유하고 동작 끝의 법선도 보간한다.
for(let j=0;j<a.count;j++){
  const key=[a.getX(j),a.getY(j),a.getZ(j)].map(v=>Math.round(v*1e6)).join('/')
  if(!sums.has(key))sums.set(key,V())
  ids.push(sums.get(key))
}
function smoothNormals(position){
 const n=new T.BufferAttribute(new Float32Array(position.count*3),3)
 for(const sum of sums.values())sum.set(0,0,0)
 const p=V(),q=V(),r=V(),idx=g.index.array
 for(let i=0;i<idx.length;i+=3){
   const u=idx[i],v=idx[i+1],w=idx[i+2]
   p.fromBufferAttribute(position,u)
   q.fromBufferAttribute(position,v).sub(p)
   r.fromBufferAttribute(position,w).sub(p)
   q.cross(r)
   ids[u].add(q);ids[v].add(q);ids[w].add(q)
 }
 for(const sum of sums.values())sum.normalize()
 ids.forEach((v,i)=>n.setXYZ(i,v.x,v.y,v.z))
 return n
}
const normals=smoothNormals(a)
g.setAttribute('normal',normals)
if(pose==='coin'||pose==='open'){
 const extended=a.clone()
 for(let i=0;i<blend.length;i++)extended.array[i]+=blend[i]
 const delta=smoothNormals(extended)
 for(let i=0;i<delta.array.length;i++)delta.array[i]-=normals.array[i]
 g.morphAttributes.normal=[delta]
}else{
 delete g.morphAttributes.position
}
g.computeBoundingSphere()
if(shade)g.setAttribute('color',new T.BufferAttribute(shade,3))
// 오른손과 왼손은 팔이 휘는 쪽이 달라서 재질을 따로 만든다 (skin 을 손마다 한 번씩 부른다).
const skin=()=>{
const mat=o.material.clone()
mat.userData.arm={armElbow:{value:armNumbers.root.clone().addScaledVector(armNumbers.axis,.4)},armRoot:{value:armNumbers.root},armAxis:{value:armNumbers.axis},armSide:{value:armNumbers.side},armFront:{value:armNumbers.front},armShape:{value:armNumbers.shape},armGrow:{value:1}}
mat.vertexColors=!!shade
mat.color.setRGB(1.32,1.28,1.24)
mat.metalness=0;mat.roughness=.73;mat.map.anisotropy=8
mat.emissive.setHex(0xffeadd);mat.emissiveIntensity=.24
mat.side=T.FrontSide
// 손가락 UV 경계에 남은 밝은 무채색을 피부색으로 보정한다. 발광에도 동일한 색을 사용한다.
mat.customProgramCacheKey=()=>pose==='coin'?'hand-grip':'hand-open'
mat.onBeforeCompile=shader=>{
 const grip=pose==='coin'
 Object.assign(shader.uniforms,mat.userData.arm)
 shader.vertexShader=armGLSL+shader.vertexShader.replace('#include <beginnormal_vertex>',armBend+`
   #include <beginnormal_vertex>
   if(arm.x>0.)objectNormal=armTurn(objectNormal,armAxis,armDir);
 `).replace('#include <begin_vertex>',`
   #include <begin_vertex>
   if(arm.x>0.)transformed=armPoint;
 `)
 if(grip){
   shader.vertexShader='varying float foldMask;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     foldMask=1.-smoothstep(.015,.055,position.y);
   `)
   shader.fragmentShader='varying float foldMask;\n'+shader.fragmentShader
 }
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float pale=1.-smoothstep(.46,.73,(diffuseColor.r-diffuseColor.b)/max(diffuseColor.r,.001));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.45,.28)*clamp(diffuseColor.r,.08,.46),pale);
   ${grip?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.123,.073),.94*foldMask);':''}
 `).replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;')
}
return mat}
let mesh=attach(group,g,skin());morphMeshes.push(mesh)
// 팔은 손 모델의 원래 범위 밖으로 뻗으므로, 손이 화면 밖에 있어도 팔은 그려지도록 화면 밖 생략을 끈다.
mesh.frustumCulled=false;mesh.userData.skin=skin
})
right.add(group);let mirror=group.clone();left.add(mirror)
mirror.children.forEach((copy,i)=>{copy.material=group.children[i].userData.skin();copy.frustumCulled=false})
activeHands[pose]=[group,mirror];group.visible=mirror.visible=false;dawn.complete()
}
for(const url of Object.values(raw))modelRequests.delete(url)
window.rigDone=true;dawn.complete()
}
function soften(key,u){for(let g of activeHands[key]||[])for(let mesh of g.children)if(mesh.morphTargetInfluences?.length)mesh.morphTargetInfluences[0]=u}
fitHands().catch(assetError)
