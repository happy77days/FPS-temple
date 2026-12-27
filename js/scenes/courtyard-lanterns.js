// ═══════════════════════════════════════════════════════════════
// 마당 위 연등 줄, 그리고 인스턴스 조각 마무리
//   · 기둥 사이에 늘어진 연등 다섯 줄: colors, lamp()
//   · 바람: lanternWind(시간), lanternSwayGLSL(흔들림 계산), hung()(줄에 매달린 조각 표시)
//   · 맨 아래 반복문: 지금까지 piece()로 등록한 조각(batches)을 InstancedMesh로 만든다.
//     이 파일보다 뒤에서 box()/col()/rock()을 부르면 화면에 나오지 않는다.
// ═══════════════════════════════════════════════════════════════
const red=0x9f4028,wood=0x543029
const colors=[0xf35856,0xffbf42,0xf274a9,0x54b1d4,0xffe7ba]
function lamp(x,y,z,r,color){
piece('o',x,y,z,r,r*1.14,r,color,0,0,0,true)
for(let k of [-1,1])col(x,y+k*r*.535,z,.48*r,.1*r,.48*r,wood)
for(let k of [-1,0,1])col(x+k*r*.09,y-r*.78,z,r*.044,r*.46,r*.044,red)
}
// ── 바람 ──
// lanternWind.value 는 초 단위 시간이며 main.js 의 frame() 이 매 프레임 넣는다.
// 1) 줄 전체가 두 기둥 꼭대기를 잇는 선을 축으로 앞뒤로 흔들린다. 많이 늘어진 가운데가 가장 크게 움직이고 기둥에 묶인 양 끝은 멈춰 있다.
// 2) 연등은 줄에 매단 자리를 축으로 한 번 더 흔들린다. 옆 등과 박자가 조금씩 달라 바람이 줄을 따라 지나가는 것처럼 보인다.
// hang = (매단 자리 x, 매단 자리 y, 줄의 z, 기둥 꼭대기 높이). 줄 토막은 x·y 가 0 이고, 줄에 달리지 않은 조각은 전부 0 이라 움직이지 않는다.
// 세기를 바꾸려면 각도(라디안) 숫자를 고친다: 줄은 swing, 연등은 fore(앞뒤)와 side(좌우).
const lanternWind={value:0}
const lanternSwayGLSL=`
uniform float lanternWind;
attribute vec4 hang;
vec3 lanternSway(vec3 p){
  if(hang.w==0.)return p;
  float t=lanternWind,x=p.x;
  if(hang.y>0.){
    x=hang.x;
    float phase=hang.x*.55+hang.z*.9+2.*fract(sin(hang.x*12.9898+hang.z*78.233)*43758.5453);
    float gust=.6+.4*sin(t*.31+hang.z*.4+hang.x*.1);
    float fore=gust*(.075*sin(t*1.25+phase)+.03*sin(t*2.3+phase*1.6));
    float side=gust*(.045*sin(t*1.05+phase*.8)+.018*sin(t*2.+phase*1.3));
    vec3 q=p-hang.xyz;
    q.xy=vec2(q.x*cos(side)-q.y*sin(side),q.x*sin(side)+q.y*cos(side));
    q.yz=vec2(q.y*cos(fore)-q.z*sin(fore),q.y*sin(fore)+q.z*cos(fore));
    p=q+hang.xyz;
  }
  float swing=(.6+.4*sin(t*.27+hang.z*.6))*(.045*sin(t*.8+hang.z*.9+x*.12)+.018*sin(t*1.7+hang.z*1.7-x*.2));
  vec2 d=p.yz-hang.wz;
  p.yz=hang.wz+vec2(d.x*cos(swing)-d.y*sin(swing),d.x*sin(swing)+d.y*cos(swing));
  return p;
}
`
// add() 가 등록한 조각(줄 토막, 연등)에 매달린 자리를 적어 둔다. 맨 아래 반복문이 이것을 hang 으로 넘긴다.
function hung(spot,add){
const from={c:batches.c?.length??0,olit:batches.olit?.length??0}
add()
for(const key in from)for(let i=from[key];i<(batches[key]?.length??0);i++)batches[key][i][4]=spot
}
for(let j=0;j<5;j++){
let Z=-6+j*4,h=5.7-j*.15
for(let x of [-10,10])if(x>0||j!==2)col(x,h/2,Z,.091,h,.091,wood);if(j===2)line([-10,h,Z],[-11.62,h+.51,Z-2],.03,wood)
let prev
for(let i=-13;i<=13;i++){
let x=i*10/13,y=h-1.37*(1-(i/13)**2),p=[x,y,Z]
if(prev)hung([0,0,Z,h],()=>line(prev,p,.028,wood));prev=p;if(i>-13&&i<13)hung([x,y,Z,h],()=>lamp(x,y-.28,Z,.45,colors[(i+15+j*2)%5]))}}
for(let [k,arr] of Object.entries(batches)){
let [, ,type,lit]=arr[0],mat=lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial({map:grain,roughness:.88,flatShading:false})
if(lit){
let paper=document.createElement('canvas');paper.width=256;paper.height=128
let c=paper.getContext('2d'),gr=c.createLinearGradient(0,0,0,128)
for(let [pos,v] of [[0,'#82624b'],[.19,'#bd9e87'],[.52,'#fffbed'],[.74,'#dfbdaa'],[1,'#775244']])gr.addColorStop(pos,v)
c.fillStyle=gr;c.fillRect(0,0,256,128);c.fillStyle='#4a30225e'
for(let y=2;y<128;y+=5)c.fillRect(0,y,256,1)
for(let x=0;x<256;x+=16)c.fillRect(x,0,1,128)
let tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace
mat=new T.MeshStandardMaterial({map:tex,roughness:.76})
mat.onBeforeCompile=sh=>sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.31;\n#include <opaque_fragment>')
}
// 줄에 매달린 조각이 있는 묶음(연등 몸통, 원기둥)에만 바람 셰이더를 넣는다. 그림자는 원래 자리 그대로 둔다(그림자는 가끔만 다시 그린다).
let geo=geos[type]
if(arr.some(e=>e[4])){
let spots=new Float32Array(arr.length*4);arr.forEach((e,i)=>{if(e[4])spots.set(e[4],i*4)})
geo=geo.clone();geo.setAttribute('hang',new T.InstancedBufferAttribute(spots,4))
let before=mat.onBeforeCompile
mat.onBeforeCompile=sh=>{before(sh);sh.uniforms.lanternWind=lanternWind
sh.vertexShader=lanternSwayGLSL+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
{
  vec4 hangPos=instanceMatrix*vec4(transformed,1.);
  hangPos.xyz=lanternSway(hangPos.xyz);
  mvPosition=modelViewMatrix*hangPos;
  gl_Position=projectionMatrix*mvPosition;
}`)}
mat.customProgramCacheKey=()=>'hang'+k
}
let m=new T.InstancedMesh(geo,mat,arr.length);arr.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)});m.castShadow=!lit;m.receiveShadow=true;world.add(m)}
