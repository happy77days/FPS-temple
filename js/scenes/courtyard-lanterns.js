// ═══════════════════════════════════════════════════════════════
// 마당 위 연등 줄, 그리고 인스턴스 조각 마무리
//   · 기둥 사이에 늘어진 연등 다섯 줄: colors, lamp()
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
for(let j=0;j<5;j++){
let Z=-6+j*4,h=5.7-j*.15
for(let x of [-10,10])if(x>0||j!==2)col(x,h/2,Z,.091,h,.091,wood);if(j===2)line([-10,h,Z],[-11.62,h+.51,Z-2],.03,wood)
let prev
for(let i=-13;i<=13;i++){
let x=i*10/13,y=h-1.37*(1-(i/13)**2),p=[x,y,Z]
if(prev)line(prev,p,.028,wood);prev=p;if(i>-13&&i<13)lamp(x,y-.28,Z,.45,colors[(i+15+j*2)%5])}}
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
let m=new T.InstancedMesh(geos[type],mat,arr.length);arr.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)});m.castShadow=!lit;m.receiveShadow=true;world.add(m)}
