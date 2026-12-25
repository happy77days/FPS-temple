// ═══════════════════════════════════════════════════════════════
// 미션 3 · 12지신 찾기, 그리고 야외 모델 설치
//   · 도감 창 openAtlas()/book(), 석상 기록 recordGuardian(), 화면 중앙 조준 scan(), 진행 표시 counter()
//   · installScene(): rawModels 를 차례로 불러와 배치한다
//       0~11  십이지신 석상 (자·축·인·묘·진·사·오·미·신·유·술·해 순서, rotations 는 정면 보정)
//       13    돌다리 (보행 높이 표 deckProfile 도 여기서 채운다)
//       12    연등 거치대 (모델 없이 buildRack() 으로 만든다)
//     석상별 보정: 6번 말은 좌우 대칭으로 다시 만들고, 3번 토끼는 손과 상자를 새로 조각한다.
// ═══════════════════════════════════════════════════════════════
function openAtlas(){clearKeys();book()}function book(){modal('십이지신 도감',(phone?'<p>난간을 따라 걸으며 석상을 터치해 도감에 기록하세요.</p>':'<p>난간을 따라 걸으며 석상을 직접 클릭하세요. 화면 중앙에 석상을 맞춘 뒤 E를 눌러도 됩니다.</p>')+'<div id=book>'+animals.map((a,i)=>'<div class="'+(found.includes(i)?'found':'')+'">'+han[i]+'<br>'+a+'</div>').join('')+'</div>')}
let sculptures=[],loadedAssets=[],rotations=[2,2,2,1,2,2,3,2,2,2,2,2,3,0]
// 기록한 석상 바닥에 놓는 금색 고리. 하나만 만들어 두고 석상마다 자리를 옮겨 쓴다.
const foundRing=new T.Mesh(new T.TorusGeometry(.67,.014,8,64),new T.MeshBasicMaterial({color:0xffcc69}))
foundRing.rotation.x=pi/2
function recordGuardian(i){
if(!mode)startPlay(3)
foundMark=foundRing;foundMark.position.set(9.38,.085,4-1.39*i);world.add(foundMark)
if(!found.includes(i)){found.push(i);chime(420+i*30);update()}
counter();msg(han[i]+' · '+animals[i]+'상  '+found.length+' / 12'+(found.length===12?'  모두 찾았어요!':''))
}
const rawModels=["assets/f173ca816aadd0e6.glb","assets/d0f32189744bf3b0.glb","assets/e1ccb298ac305b86.glb","assets/6f5f7b5094092ec3.glb","assets/d766bd6a53451ad9.glb","assets/f547084337293188.glb","assets/2267f8f092bc013c.glb","assets/b60c426e0bfb6d06.glb","assets/b0f2e9ed26daa184.glb","assets/0ab17d9568b49976.glb","assets/67bf5a9e0a088563.glb","assets/be965a91805ceb3d.glb","","assets/cf4e72bf665522f2.glb"]
function counter(){info.textContent=found.length===12?'십이지신 모두 발견':'십이지신  '+found.length+' / 12'}
function scan(){
let ray=new T.Raycaster();ray.setFromCamera({x:0,y:0},cam)
let hit=ray.intersectObjects(sculptures.filter(Boolean),true)[0]
if(hit&&hit.distance<4.6)recordGuardian(hit.object.userData.guardian)
else msg('가까운 석상에 화면 중앙의 점을 맞춰 주세요')
}
async function installScene(){
dawn.reserve(rawModels.filter(Boolean).length+1)
loadedAssets[12]=buildRack();world.add(loadedAssets[12]);gpu.shadowMap.needsUpdate=true
registerModels(rawModels)
preloadModels([rawModels[13],...rawModels.slice(0,4)])
// 다운로드 중에 야외 재질별로 한 번만 컴파일을 시작한다. 첫 렌더가 최종 준비를 확인한다.
if(phone&&gpu.compileAsync&&gpu.extensions.has('KHR_parallel_shader_compile')){
 const preview=new T.Group(),materials=new Set()
 world.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||materials.has(o.material))return
  materials.add(o.material)
  preview.add(new T.Mesh(o.geometry,o.material))
 })
 gpu.compileAsync(preview,cam,world).catch(e=>console.warn(e))
}
for(let i of [13,0,1,2,3,4,5,6,7,8,9,10,11]){
if(!rawModels[i])continue
let bytes=await takeModel(rawModels[i]);rawModels[i]=null
if(i<8)preloadModels([rawModels[i+4]])
let model=await outdoorModel(bytes)
if(i===6)model.traverse(o=>{
if(!o.isMesh||!o.geometry.index)return
const g=o.geometry,{position:P,normal:N,uv:U}=g.attributes,I=g.index.array,pts=[],ns=[],uvs=[],indices=[],cache=new Map()
function vertex(j){return [P.getX(j),P.getY(j),P.getZ(j),N.getX(j),N.getY(j),N.getZ(j),U.getX(j),U.getY(j),j]}
function cut(a,b){
if(a[8]>b[8])[a,b]=[b,a]
let t=a[0]/(a[0]-b[0]),r=a.map((u,k)=>u+(b[k]-u)*t)
r[0]=r[3]=0;r[8]=a[8]+'x'+b[8];return r}
function add(v,side){
let key=side+':'+v[8]
if(cache.has(key))return cache.get(key)
let id=pts.length/3
pts.push(side*v[0],v[1],v[2]);ns.push(side*v[3],v[4],v[5]);uvs.push(v[6],v[7])
cache.set(key,id);return id}
for(let n=0;n<I.length;n+=3){
let face=[vertex(I[n]),vertex(I[n+1]),vertex(I[n+2])],clip=[]
for(let j=0;j<3;j++){let a=face[j],b=face[(j+1)%3];if(a[0]>=0)clip.push(a);if(a[0]*b[0]<0)clip.push(cut(a,b))}
for(let j=2;j<clip.length;j++){
let a=clip[0],b=clip[j-1],c=clip[j]
indices.push(add(a,1),add(b,1),add(c,1),add(a,-1),add(c,-1),add(b,-1))}}
let m=new T.BufferGeometry()
for(let [attr,arr,size] of [['position',pts,3],['normal',ns,3],['uv',uvs,2]])m.setAttribute(attr,new T.Float32BufferAttribute(arr,size))
m.setIndex(indices);m.normalizeNormals();m.computeBoundingBox();m.computeBoundingSphere()
o.geometry=m;g.dispose();o.material.side=T.DoubleSide;window.fixedHorse=o
})


model.rotation.y=rotations[i]*pi/2
let bb=new T.Box3().setFromObject(model),mid=bb.getCenter(V(0,0,0)),sz=bb.getSize(V(0,0,0)),group=new T.Group()
model.position.sub(mid);model.position.y+=sz.y/2;group.add(model)
let tint=i===6?.85:.24
model.traverse(o=>{if(o.isMesh){
o.castShadow=o.receiveShadow=true
if(i<12)o.userData.guardian=i
if(i<12){
  stoneFinish(o.material,1)
  if(i===6)o.material.color.setRGB(1.58,1.61,1.66)
  if(i===3){
    // 토끼 원본의 따뜻한 조명색을 제거하고 석재의 결, 조각의 명암은 유지한다.
    const material=o.material,finish=material.onBeforeCompile
    material.color.setScalar(1)
    material.customProgramCacheKey=()=> 'rabbitGranite'
    material.onBeforeCompile=shader=>{
      finish(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float rabbitLuma=dot(diffuseColor.rgb,vec3(.299,.587,.114));
        diffuseColor.rgb=vec3(.988,1.,1.)*min(.435,.88*sqrt(rabbitLuma));
      `).replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;')
    }
  }
}
let mat=o.material;mat.emissiveMap=mat.map;mat.emissive.setHex(0xffffff);mat.emissiveIntensity=tint;mat.roughness=.95;mat.metalness=0
if(mat.map)mat.map.anisotropy=8
if(i<12){mat.side=T.DoubleSide;mat.shadowSide=T.FrontSide;mat.emissiveIntensity=i===6?.64:.19}
}})
if(i<12){
let h=i===3?2.45:2.27
group.scale.set(Math.min(h/sz.y,1.28/sz.x),h/sz.y,Math.min(h/sz.y,1.21/sz.z))
group.position.set(9.38,.005,4-1.39*i);sculptures[i]=group
// 원본에 함께 구워진 받침을 공통 석단 안에 묻는다. 단위는 월드 미터.
const sole=[.212,.216,.207,.307,.236,.224,.242,.215,.203,.201,.232,.203][i]
const top=.27
model.position.y+=(top-sole)/group.scale.y
const stone=new T.MeshStandardMaterial({map:grain,roughness:.94,color:0x989590,bumpMap:grain,bumpScale:.003,emissive:0x303033})
stoneFinish(stone,.92)
const footing=new T.Group()
footing.scale.set(1/group.scale.x,1/group.scale.y,1/group.scale.z)
group.add(footing)
if(i===3){
  // 정면 기준 좌우, 높이, 앞쪽 깊이. 기존 소매와 상자 뚜껑은 유지한다.
  const grip=new T.Group()
  grip.rotation.y=-pi/2
  grip.position.y=-group.position.y
  footing.add(grip)
  group.updateMatrixWorld(true)
  model.traverse(mesh=>{
    if(!mesh.isMesh)return
    const pos=mesh.geometry.attributes.position,p=new T.Vector3(),inv=mesh.matrixWorld.clone().invert()
    for(let j=0;j<pos.count;j++){
      p.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld)
      const x=Math.abs(p.z-group.position.z),d=group.position.x-p.x
      if(d<.315||x>.253||p.y<1.245||p.y>1.494)continue
      const w=(1-ease(.185,.253,x))*ease(1.245,1.284,p.y)*(1-ease(1.443,1.494,p.y))
      p.x+=Math.max(0,d-.319)*w
      p.applyMatrix4(inv);pos.setXYZ(j,p.x,p.y,p.z)
    }
    pos.needsUpdate=true
  })
  const granite=new T.MeshStandardMaterial({color:0xbcbcbc,roughness:1,emissive:0x111111,vertexColors:true,side:T.DoubleSide})
  stoneFinish(granite,.68)
  function carved(geo,x,y,z,mat=granite){
    const n=geo.attributes.normal,p=geo.attributes.position,colors=[]
    for(let k=0;k<n.count;k++){
      const light=.46+.39*n.getY(k)+.18*n.getX(k)+.16*n.getZ(k)
      const shade=Math.max(.12,light)*(y?(.65+Math.min(1,p.getY(k)*14)*.22):(.6+.4*ease(.31,.44,p.getZ(k))))
      colors.push(shade,shade,shade)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const m=attach(grip,geo,mat,x,y,z)
    m.userData.guardian=i;m.castShadow=m.receiveShadow=true
    return m
  }
  function chest(w,h,d,y){
    const shape=new T.Shape(),a=w/2,b=d/2,r=.009
    shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r)
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);shape.lineTo(-a+r,b)
    shape.quadraticCurveTo(-a,b,-a,b-r);shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b)
    const g=new T.ExtrudeGeometry(shape,{depth:h-.008,bevelSegments:3,bevelThickness:.004,bevelSize:.004})
    g.rotateX(-pi/2);carved(g,0,y+.004,.371)
  }
  chest(.207,.128,.152,1.354)
  chest(.218,.029,.164,1.475)
  chest(.207,.022,.152,1.501)
  carved(new T.CylinderGeometry(.018,.018,.009,24).rotateX(pi/2),0,1.458,.455)
  carved(new T.TorusGeometry(.018,.0035,8,32),0,1.436,.464)
  chest(.212,.014,.156,1.353)
  // 각 관절을 따라 두께가 줄어드는 곡면을 만들고 끝을 둥글게 닫는다.
  function digit(side,points,ratio=1){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(side*x,y,z)))
    const g=new T.TubeGeometry(curve,36,1,16,false),p=g.attributes.position
    for(let k=0;k<=36;k++){
      const t=k/36,center=curve.getPointAt(t),f=t*(points.length-1)
      const a=Math.min(points.length-2,Math.floor(f)),u=f-a
      const r=(points[a][3]*(1-u)+points[a+1][3]*u)*Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(t-.82)/.18),2)))
      for(let q=0;q<=16;q++){
        const n=k*17+q,v=new T.Vector3().fromBufferAttribute(p,n).sub(center)
        p.setXYZ(n,center.x+r*v.x,center.y+r*v.y*ratio,center.z+r*v.z)
      }
    }
    g.computeVertexNormals();carved(g,0,0,0)
  }
  for(const side of [-1,1]){
    digit(side,[[.19,1.398,.265,.058],[.17,1.38,.339,.057],[.141,1.345,.393,.061],[.105,1.326,.419,.051],[.065,1.327,.421,.034]],.81)
    for(let j=0;j<4;j++){
      const y=1.36-j*.021,z=.467-j*.011,x=.026+[.007,0,.009,.026][j],r=.014-j*.0007
      digit(side,[[.155,y+.009,z-.06,r*1.31],[.119,y-.004,z-.008,r*1.19],[.088,y-.006,z+.008,r*1.07],[x+.016,y+.001,z+.007,r],[x,y+.007,z-.005,r*.87]])
    }
    digit(side,[[.176,1.369,.353,.039],[.151,1.393,.398,.037],[.123,1.41,.432,.027],[.099,1.412,.453,.024],[.076,1.402,.458,.021]])
  }
}
function course(width,depth,y,height){
  const bevel=.008,w=width/2-bevel,d=depth/2-bevel,c=.024
  const outline=new T.Shape()
  outline.moveTo(-w+c,-d)
  for(const [a,b] of [[w-c,-d],[w,-d+c],[w,d-c],[w-c,d],[-w+c,d],[-w,d-c],[-w,-d+c],[-w+c,-d]])outline.lineTo(a,b)
  const geo=new T.ExtrudeGeometry(outline,{depth:height-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2})
  geo.rotateX(-pi/2)
  const slab=attach(footing,geo,stone,0,y+bevel,0)
  slab.userData.guardian=i;slab.castShadow=slab.receiveShadow=true
}
course(1.30,1.28,-.008,.094)
course(1.24,1.244,.086,.114)
course(1.30,1.28,.20,top-.20)
}else{
group.scale.set(3.08/sz.x,2.24/sz.y,7.1/sz.z);group.position.set(-6,-1.02,2)
group.updateMatrixWorld(true)
// 98e88a676884b3fc.glb 돌다리 중앙 3개 지점에서 7cm 간격으로 측정한 보행 높이(m).
// 다리 메시나 배치가 바뀌면 높이를 다시 측정한다.
const profile=[0.19696,0.217587,0.238099,0.258307,0.278266,0.298259,0.317905,0.337287,0.356197,0.375187,0.394014,0.413788,0.431636,0.448812,0.462605,0.474815,0.487518,0.500868,0.513798,0.525692,0.537693,0.550089,0.56221,0.574331,0.582942,0.591172,0.59911,0.60711,0.615264,0.622803,0.628901,0.634414,0.639821,0.645161,0.65037,0.655351,0.659701,0.662083,0.663906,0.665583,0.667275,0.669146,0.671008,0.672848,0.674493,0.676169,0.6769,0.674944,0.672833,0.670771,0.668739,0.666456,0.664052,0.661528,0.658931,0.656252,0.651229,0.64487,0.638483,0.631885,0.625556,0.618927,0.612123,0.605317,0.598781,0.590819,0.581932,0.573158,0.563633,0.554168,0.54471,0.534745,0.524188,0.513125,0.500695,0.486646,0.472512,0.458449,0.44353,0.429252,0.412967,0.395922,0.378873,0.361301,0.342549,0.324362,0.306477,0.288192,0.269136,0.250871,0.232164,0.21342,0.193766,0.173455,0.151334,0.128755,0.106643,0.084452,0.062429,0.040629,0.017464]





deckProfile=profile.map((v,j)=>Math.max(0,Math.min(j*.075,(100-j)*.075,profile.slice(Math.max(0,j-3),j+4).reduce((a,b)=>a+b,0)/Math.min(7,j+4,104-j))))
}
group.traverse(o=>{if(o.isMesh)warmMap(o.material.map)})
world.add(group);loadedAssets[i]=group;gpu.shadowMap.needsUpdate=true;dawn.complete()
await new Promise(r=>setTimeout(r,8))
}
window.sceneReady=true;dawn.complete()
}
installScene().catch(assetError)
