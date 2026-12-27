// ═══════════════════════════════════════════════════════════════
// 1인칭 손
//   · hands(카메라에 붙은 그룹), right, left
//   · fitHands(): 손 모델을 불러와 자세 네 가지를 만든다 (coin 집기, open 펴기, flat 손바닥, prayer 합장)
//   · arm.pose('자세') 로 전환, soften('자세', 0~1) 로 손가락 펴짐 조절
//   손을 움직이는 코드는 각 미션 파일의 *Motion 함수와 법당의 tick()에 있다.
// ═══════════════════════════════════════════════════════════════
world.add(cam)
const hands=new T.Group();cam.add(hands);hands.visible=false
const right=new T.Group(),left=new T.Group();hands.add(right,left);left.scale.x=-1
const handFill=new T.PointLight(0xffdbb7,.045,1.2,2);handFill.position.set(.09,.04,-.18);hands.add(handFill)
const activeHands={};for(let parent of [right,left])parent.pose=function(key){for(let m of this.children)m.visible=m.name===key}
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
// 손바닥과 손가락을 유지하고 원본 모델의 손목 끝만 짧게 정리한다.
const wrist=pose==='coin'?-.30:-.205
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
if(y<wrist){
  const d=wrist-y,end=ease(wrist,-.5,y)
  const cx=pose==='coin'?.20:pose==='prayer'?.082:0
  const taper=1-.53*end
  a.setXYZ(i,cx+(a.getX(i)-cx)*taper,wrist-d/(1+7*d),a.getZ(i)*taper)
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
const mat=o.material.clone()
mat.vertexColors=!!shade
mat.color.setRGB(1.32,1.28,1.24)
mat.metalness=0;mat.roughness=.73;mat.map.anisotropy=8
mat.emissive.setHex(0xffeadd);mat.emissiveIntensity=.24
mat.side=T.FrontSide
// 손가락 UV 경계에 남은 밝은 무채색을 피부색으로 보정한다. 발광에도 동일한 색을 사용한다.
mat.customProgramCacheKey=()=>pose==='coin'?'hand-grip':'hand-open'
mat.onBeforeCompile=shader=>{
 const grip=pose==='coin'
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
let mesh=attach(group,g,mat);morphMeshes.push(mesh)
})
right.add(group);let mirror=group.clone();left.add(mirror)
activeHands[pose]=[group,mirror];group.visible=mirror.visible=false;dawn.complete()
}
for(const url of Object.values(raw))modelRequests.delete(url)
window.rigDone=true;dawn.complete()
}
function soften(key,u){for(let g of activeHands[key]||[])for(let mesh of g.children)if(mesh.morphTargetInfluences?.length)mesh.morphTargetInfluences[0]=u}
fitHands().catch(assetError)
