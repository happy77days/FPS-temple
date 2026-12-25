// ═══════════════════════════════════════════════════════════════
// 엔진 기반: 모델·텍스처 로더, 렌더러, 모바일 품질 조절, 공용 도우미
//   · 모델 내려받기: registerModels, modelBytes, preloadModels, takeModel, assetError
//   · 텍스처: sceneTexture, repeatMap, warmMap
//   · 렌더러와 카메라: T(=THREE), world, cam, gpu, size()
//   · 모바일: phone, lowMemory, quality, mobileFrame() (30fps 상한과 해상도 조절)
//   · 거리별 정밀도(LOD): outdoorModel, initDetails, updateDetails
//   · 공용 도우미: rnd()(시드 난수), pi/cos/sin/abs, V()(벡터), attach(), ease()
//   주의: rnd()는 호출 순서가 풍경 배치를 결정한다. 장면 파일에서 rnd()를 쓰는 문장의 순서를 바꾸지 않는다.
// ═══════════════════════════════════════════════════════════════

// 같은 파일은 한 번만 내려받는다. 해시가 바뀐 파일만 새로 요청한다.
const modelRequests=new Map()
// 파일 전송 완료와 3D 장면 배치 완료를 따로 표시한다. 실패 후 재요청도 한 번만 센다.
const pendingModels=new Set()
function registerModels(urls){
 for(const url of urls)if(url&&!pendingModels.has(url)){pendingModels.add(url);dawn.models(1)}
}

function modelBytes(url){
 if(!modelRequests.has(url))modelRequests.set(url,(async()=>{
   for(let attempt=0;;attempt++){
    try{
     const response=await fetch(url)
     if(!response.ok)throw Error('model '+response.status)
     const bytes=new Uint8Array(await response.arrayBuffer())
     if(bytes[0]!==103||bytes[1]!==108)throw Error('invalid model')
     if(pendingModels.delete(url))dawn.fetched()
     return bytes
    }catch(e){
     if(attempt>=1){modelRequests.delete(url);throw e}
     await new Promise(r=>setTimeout(r,500))
    }
   }
 })())
 return modelRequests.get(url)
}
function preloadModels(urls){
 for(const url of urls)if(url)modelBytes(url).catch(()=>{})
}
async function takeModel(url){
 const bytes=await modelBytes(url)
 modelRequests.delete(url)
 return bytes
}
function assetError(e){
 dawn.fail();console.error(e)
}
const phone=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0&&matchMedia('(hover: none)').matches
document.documentElement.classList.toggle('phone',phone)
const lowMemory=phone&&navigator.deviceMemory>0&&navigator.deviceMemory<=4
let quality=lowMemory?1:2,frameDeadline=0,sampleStart=0,draws=0,goodSamples=0
const T=THREE,world=new T.Scene(),cam=new T.PerspectiveCamera(74,innerWidth/innerHeight,.045,230),gpu=new T.WebGLRenderer({antialias:true,canvas:$('#land')})
gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFSoftShadowMap;gpu.shadowMap.autoUpdate=false;gpu.shadowMap.needsUpdate=true
// 휴대폰은 화질 단계(quality 0~2)에 따라 화면 1칸당 1 / 1.35 / 1.75 픽셀로 그린다. 1보다 낮추면 풍경이 네모나게 깨져 보인다.
// 둘째 배열은 화면 전체 픽셀 수 상한이다 (태블릿처럼 큰 화면에서 지나치게 무거워지지 않도록).
function size(){
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 const pixels=innerWidth*innerHeight
 const ratio=phone?Math.min(devicePixelRatio,[1,1.35,1.75][quality],Math.sqrt([440000,820000,1400000][quality]/pixels)):Math.min(Math.max(devicePixelRatio,1.15),2,2560/innerWidth,Math.sqrt(3900000/pixels))
 gpu.setDrawingBufferSize(innerWidth,innerHeight,ratio)
 sampleStart=draws=goodSamples=0
}
// GLB에 미리 만든 원거리 삼각형 인덱스만 추가하고 정점과 재질은 공유한다.
const detailSets=new WeakMap(),detailObjects=[]
const lastDetailEye=new T.Vector3(Infinity,0,0)
async function outdoorModel(bytes){
 const gltf=await new HallLoader().setMeshoptDecoder(window.decoder).parseAsync(bytes.buffer,'')
 const ids=gltf.parser.json.meshes[0].extras?.lodViews
 if(phone&&ids){
  const buffers=await Promise.all(ids.map(id=>gltf.parser.getDependency('bufferView',id)))
  gltf.scene.traverse(mesh=>{
   if(!mesh.isMesh)return
   const high=mesh.geometry
   high.computeBoundingSphere()
   const levels=buffers.map(data=>{
    const g=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(high.attributes))g.setAttribute(name,attr)
    g.setIndex(new T.BufferAttribute(new Uint16Array(data),1))
    g.boundingSphere=high.boundingSphere
    return g
   })
   detailSets.set(high,[high,...levels])
  })
 }
 return gltf.scene
}
function initDetails(){
 if(!phone)return
 world.updateMatrixWorld(true)
 world.traverse(mesh=>{
  const levels=detailSets.get(mesh.geometry)
  if(!levels)return
  const sphere=levels[0].boundingSphere.clone().applyMatrix4(mesh.matrixWorld)
  const near=levels.length===2?6:Math.max(3.4,Math.min(9,sphere.radius*2.6))
  detailObjects.push({mesh,levels,center:sphere.center,near,level:0})
 })
 updateDetails()
}
function updateDetails(){
 if(!phone||lastDetailEye.distanceToSquared(cam.position)<.04)return
 lastDetailEye.copy(cam.position)
 for(const item of detailObjects){
  const {mesh,levels,center,near}=item
  const distance=center.distanceTo(cam.position)
  // 가까워질 때와 멀어질 때의 경계를 달리해 전환 깜빡임을 막는다.
  let n=item.level
  while(n<levels.length-1&&distance>near*(n+1)*1.06)n++
  while(n>0&&distance<near*n*.94)n--
  if(n!==item.level){mesh.geometry=levels[n];item.level=n}
 }
}
function mobileFrame(t){
 if(document.hidden){frameDeadline=sampleStart=draws=goodSamples=0;return false}
 // 30fps 상한. 다음 프레임 시각을 누적해 60/90/120Hz 화면 모두에서 일정한 간격을 유지한다.
 if(t<frameDeadline-1)return false
 frameDeadline=Math.max(frameDeadline+1000/30,t+1)
 if(!window.sceneReady||!window.coastReady||!window.rigDone)return true
 if(!sampleStart){sampleStart=t;return true}
 draws++
 if(t-sampleStart>=2800){
   const fps=draws*1000/(t-sampleStart),old=quality
   goodSamples=fps>28?goodSamples+1:0
   if(fps<23&&quality>0)quality--
   else if(goodSamples>=4&&quality<(lowMemory?1:2))quality++
   if(quality!==old){size();lastMirror=-1}
   sampleStart=t;draws=0
 }
 return true
}
size();addEventListener('resize',size)
let seed=7913;function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const pi=Math.PI,cos=Math.cos,sin=Math.sin,abs=Math.abs
// ── 텍스처 로더 ──
const shoreMaps=new T.TextureLoader()
// 모바일에서는 준비된 텍스처를 미리 전송해 마지막 프레임의 작업을 분산한다.
function warmMap(map){
 if(phone&&map?.image&&gpu.initTexture)gpu.initTexture(map)
}
// 텍스처는 이미지 디코딩 후, 모델은 장면에 배치한 후에만 진행률에 반영한다.
T.DefaultLoadingManager.onError=()=>dawn.fail()
function sceneTexture(url,onLoad){
 dawn.reserve()
 return shoreMaps.load(url,texture=>{if(onLoad)onLoad(texture);else warmMap(texture);dawn.complete()},undefined,assetError)
}
function repeatMap(src,srgb=false){const m=sceneTexture(src);m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=Math.min(8,gpu.capabilities.getMaxAnisotropy());if(srgb)m.colorSpace=T.SRGBColorSpace;return m}
// ── 공용 도우미 ──
const V=(...a)=>new T.Vector3(...a)
function attach(parent,g,m,x=0,y=0,z=0){let mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh}
const ease=(lo,hi,v)=>{let q=Math.min(1,Math.max(0,(v-lo)/(hi-lo)));return q*q*(3-2*q)}
