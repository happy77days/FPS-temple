// ═══════════════════════════════════════════════════════════════
// 여러 장면이 함께 쓰는 재질과 조각 도우미
//   · grain: 돌 질감 노이즈 텍스처 (rnd()를 가장 먼저 소비한다. 위치를 옮기지 않는다)
//   · stoneFinish(): 석재 재질에 결과 얼룩을 더하는 셰이더 보정
//   · piece()/box()/col()/rock()/line(): 같은 모양을 한 번에 그리는 인스턴스 조각 등록
//     등록한 조각은 js/scenes/courtyard-lanterns.js 끝에서 InstancedMesh로 만들어진다.
// ═══════════════════════════════════════════════════════════════
let tile=document.createElement('canvas');tile.width=tile.height=256;let ctx=tile.getContext('2d')
for(let i=0;i<65536;i++){let n=185+rnd()*70;ctx.fillStyle='rgb('+n+','+n+','+n+')';ctx.fillRect(i%256,i>>8,1,1)}
for(let j=0;j<600;j++){ctx.fillStyle='rgba(70,56,48,.055)';ctx.fillRect(rnd()*256,rnd()*256,rnd()*13,1+rnd()*4)}
let grain=new T.CanvasTexture(tile)
function stoneFinish(mat,amount){
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localStone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalStone=position;')
    shader.fragmentShader='varying vec3 localStone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 rockP=localStone*274.;
      float fleck=fract(sin(dot(floor(rockP),vec3(12.389,42.81,7.97)))*4821.7);
      float grainFade=1.-smoothstep(.5,2.6,length(fwidth(rockP)));
      float stain=sin(rockP.x*.1+sin(rockP.z*.3))*sin(rockP.y*.116+rockP.z*.09);
      diffuseColor.rgb*=1.+(stain*.076+(fleck-.5)*.31*grainFade)*${amount.toFixed(2)};
    `)
  }
  mat.customProgramCacheKey=()=> 'stone'+amount
}


const geos={b:new T.BoxGeometry(),o:new T.SphereGeometry(.5,12,9),c:new T.CylinderGeometry(.5,.5,1,12),r:new T.SphereGeometry(.5,phone?6:9,phone?4:6)}
let batches={},obj=new T.Object3D()
function piece(type,x,y,z,a,b,d,color,rx=0,ry=0,rz=0,bright=false){
obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(a,b,d);obj.updateMatrix()
let key=type+(bright?'lit':'');(batches[key]??=[]).push([obj.matrix.clone(),new T.Color(color),type,bright])
}
const box=(...a)=>piece('b',...a),col=(...a)=>piece('c',...a),rock=(...a)=>piece('r',...a)
function line(a,b,r,color){let v=new T.Vector3(...a),q=new T.Vector3(...b),u=q.clone().sub(v);obj.position.copy(v.add(q).multiplyScalar(.5));obj.scale.set(r,u.length(),r);obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.normalize());obj.updateMatrix();(batches.c??=[]).push([obj.matrix.clone(),new T.Color(color),'c',false])}
