// ═══════════════════════════════════════════════════════════════
// 대웅전 외관 (지붕 모델)
//   loadDaeung(): GLB에서 지붕만 남기고 벽체와 처마 돌출부를 잘라 낸다.
//   벽, 문, 기단, 계단, 법당 내부는 js/missions/7-9-sanctuary.js.
// ═══════════════════════════════════════════════════════════════
const daeungData='assets/68ee67d8e9c16f5d.glb'
function loadDaeung(buffer,backup=false){
new HallLoader().setMeshoptDecoder(window.decoder).parse(buffer,'',model=>{
let root=model.scene;root.rotation.y=backup?-pi/2:-1*pi/2
root.name=backup?'OriginalHall':'DaeungMulti'
let bounds=new T.Box3().setFromObject(root),d=bounds.getSize(V3()),center=bounds.getCenter(V3())
function V3(){return new T.Vector3()}
let scale=Math.min(12.4/d.x,9.7/d.z,8.7/d.y)
root.scale.multiplyScalar(scale);root.position.set(-2-center.x*scale,-bounds.min.y*scale,-10.95-center.z*scale)
root.traverse(o=>{
  if(!o.isMesh||o.userData.eaves)return
  o.castShadow=o.receiveShadow=true
  // 트리포 지붕만 남기고, 기존 벽체와 처마의 연등 돌출부는 삼각형 단위로 제외한다.
  const geo=o.geometry, pos=geo.attributes.position, ix=geo.index.array
  const keep=[],valid=new Uint8Array(pos.count),pt=new T.Vector3()
  root.updateMatrixWorld(true)
  for(let i=0;i<pos.count;i++){
    pt.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
    const u=Math.abs(pt.x+2),v=Math.abs(pt.z+10.95)
    if(pt.y<3.88+.265*Math.pow(Math.max(u/4.99,v/4.64),5))continue
    if(!backup&&pt.y<4.53&&((u<2.09&&v>3.88)||(v<2.55&&u>4.83)))continue
    valid[i]=1
  }
  for(let i=0;i<ix.length;i+=3){
    if(valid[ix[i]]&&valid[ix[i+1]]&&valid[ix[i+2]])keep.push(ix[i],ix[i+1],ix[i+2])
  }
  geo.setIndex(keep)
  const m=o.material
  m.emissiveMap=m.map;m.emissive.setHex(0xffffff);m.emissiveIntensity=backup?.95:0.82
  if(!backup){m.metalness=0;m.roughness=.83}
})
root.traverse(o=>{if(o.isMesh)warmMap(o.material.map)})
world.add(root);gpu.shadowMap.needsUpdate=true;window.temple=root;dawn.complete()
},err=>{
  assetError(err)

})
}
registerModels([daeungData]);dawn.reserve();takeModel(daeungData).then(b=>loadDaeung(b.buffer)).catch(assetError)
