// ═══════════════════════════════════════════════════════════════
// 연못 · 잉어 · 폭포 · 다리 높이
//   · 연못 바닥 bed, 경계석(InstancedMesh), 바닥 자갈과 동전 장식
//   · 비단잉어: swimKoi (koi() 호출 한 줄이 한 마리. 위치, 궤도 반경, 크기, 속도, 색)
//   · 폭포 fall(), 물안개 mist
//   · 다리 보행 높이 bridge(), deckProfile (다리 모델 자체는 js/missions/3-zodiac.js 의 installScene)
//   · 돌그릇 받침, coinSeeds (돌그릇 안 엽전 배치용 난수. 난수 순서 때문에 여기서 뽑는다)
//   연못 수면 셰이더(pool)는 js/scenes/sky-sea.js.
// ═══════════════════════════════════════════════════════════════
const bed=new T.Mesh(new T.PlaneGeometry(8.2,6.2),new T.MeshStandardMaterial({map:stoneMap,color:0x5b6354}))
bed.rotation.x=-pi/2;bed.position.set(-6,-.6,2);world.add(bed)
// 석판 아래의 수직 면과 모서리를 둥글게 깎은 연못 경계석
{
 const wall=new T.MeshStandardMaterial({map:grain,color:0x544f40,roughness:1})
 const block=new T.BoxGeometry(1,.64,.225,8,5,4),v=block.attributes.position
 for(let i=0;i<v.count;i++){
   const p=new T.Vector3().fromBufferAttribute(v,i)
   const q=p.clone().clamp(new T.Vector3(-.47,-.294,-.083),new T.Vector3(.47,.294,.083))
   p.sub(q).normalize().multiplyScalar(.029).add(q)
   v.setXYZ(i,p.x,p.y,p.z)
 }
 block.computeVertexNormals()
 const uv=block.attributes.uv
 for(let i=0;i<v.count;i++)uv.setXY(i,.46+v.getX(i)*.19,.55+(v.getZ(i)-v.getY(i))*.19)
 const mat=new T.MeshStandardMaterial({map:stoneMap,bumpMap:grain,bumpScale:.002,roughness:.91,color:0xe3ebf1})
 const border=new T.InstancedMesh(block,mat,32),piece=new T.Object3D()
 let n=0
 for(const side of [-1,1])for(const east of [false,true]){
   const count=east?7:9,len=east?5.91:8.09
   const x=east?-6+side*3.93:-6,z=east?2:2+side*2.93
   const back=new T.Mesh(new T.BoxGeometry(len,.61,.12),wall)
   back.position.set(x,-.308,z);back.rotation.y=east?pi/2:0;world.add(back)
   for(let j=0;j<count;j++){
     const offset=len*((j+.5)/count-.5)
     piece.position.set(x+(east?0:offset),-.284+.003*sin(n*13),z+(east?offset:0))
     piece.rotation.y=back.rotation.y;piece.scale.set(len/count-.007,1,1)
     piece.updateMatrix();border.setMatrixAt(n,piece.matrix)
     border.setColorAt(n,new T.Color(0xc4bfb5).multiplyScalar(.91+.11*cos(n*49)));n++
   }
 }
 border.receiveShadow=true;border.castShadow=true;world.add(border)
}
// 연못 좌우의 돌과 다리 교각 사이로 도는 비단잉어
const koiSchool=new T.Group();world.add(koiSchool)
const swimKoi=(()=>{
 const fish=[],tau=Math.PI*2
 const eyeMat=new T.MeshStandardMaterial({color:0x17120f,roughness:.17})
 const eyeGeo=new T.SphereGeometry(.022,10,8)
 function koi(x,z,rx,rz,len,phase,speed,palette,level){
   const body=new T.Group();koiSchool.add(body);body.scale.setScalar(len)
   const pos=[],uv=[],indices=[],cols=32,n=40
   const cv=document.createElement('canvas');cv.width=512;cv.height=256
   const ctx=cv.getContext('2d')
   let seed=34+fish.length*73
   const rand=()=>((seed=seed*16807%2147483647)/2147483647)
   ctx.fillStyle=palette[0];ctx.fillRect(0,0,512,256)
   for(let j=0;j<8;j++){
     ctx.fillStyle=palette[j%4===3?2:1];ctx.beginPath()
     ctx.ellipse(54+j*57,122+(rand()-.5)*105,22+rand()*31,30+rand()*44,rand(),0,tau);ctx.fill()
   }
   for(let i=5;i<36;i++)for(let j=0;j<20;j++){
     ctx.strokeStyle='rgba(89,48,26,.22)';ctx.lineWidth=1.2
     ctx.beginPath();ctx.arc(i*14,14*j+(i%2)*7,8,-1.19,1.19);ctx.stroke()
   }
   const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace
   const skin=new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xfff3e3,emissiveIntensity:1.04,roughness:.39})
   for(let i=0;i<=n;i++){
     const u=i/n,r=.126*Math.sqrt(Math.max(0,Math.sin(Math.PI*Math.pow(u,.76))))*(1-.76*u*u)
     for(let j=0;j<=cols;j++){
       const a=tau*(j/cols-.5)
       pos.push(.44-.79*u,.88*r*Math.cos(a),r*Math.sin(a));uv.push(u,j/cols)
       const k=i*(cols+1)+j
       if(i<n&&j<cols)indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)
     }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals()
   body.add(new T.Mesh(geo,skin))
   const fins=new T.MeshBasicMaterial({color:palette[3],transparent:true,opacity:.87,side:T.DoubleSide,depthWrite:false})
   function fin(points){
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
     const faces=[];for(let j=2;j<points.length;j++)faces.push(0,j-1,j)
     g.setIndex(faces);body.add(new T.Mesh(g,fins))
   }
   for(const s of [-1,1]){
     const eye=new T.Mesh(eyeGeo,eyeMat);eye.position.set(.317,.034,s*.084);body.add(eye)
     fin([[.17,0,s*.06],[.13,0,s*.166],[.032,-.021,s*.21],[-.027,-.029,s*.18],[.068,0,s*.068]])
     fin([[-.11,0,s*.046],[-.224,0,s*.114],[-.217,0,s*.031]])
   }
   fin([[-.29,0,0],[-.46,.094,.079],[-.59,.112,.107],[-.526,0,0],[-.59,-.112,-.107],[-.46,-.094,-.079]])
   fin([[.12,.048,0],[-.025,.153,0],[-.199,.087,0],[-.257,.026,0]])
   const moving=body.children.filter(m=>m.geometry!==eyeGeo).map(m=>[m.geometry.attributes.position,m.geometry.attributes.position.array.slice()])
   const shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x091815,transparent:true,opacity:.27,depthWrite:false}))
   shadow.rotation.order='YXZ';shadow.rotation.x=-Math.PI/2;shadow.scale.set(.41*len,.12*len,1);koiSchool.add(shadow)
   fish.push(t=>{
     const a=phase+t*speed+.064*Math.sin(t*.81+phase)
     body.position.set(x+rx*Math.cos(a),level+.017*Math.sin(2*a),z+rz*Math.sin(a))
     const dir=Math.sign(speed)
     body.rotation.y=Math.atan2(-dir*rz*Math.cos(a),-dir*rx*Math.sin(a))
     body.rotation.z=.023*Math.sin(2*a)
     shadow.position.set(body.position.x-.07,-.592,body.position.z+.035);shadow.rotation.y=body.rotation.y
     for(const [p,rest] of moving){
       for(let i=0;i<p.count;i++){
         const b=Math.max(0,.26-rest[3*i])
         p.setZ(i,rest[i*3+2]+b*b*(.205*Math.sin(5.4*t+phase-b*5.2)-.103*dir))
       }
       p.needsUpdate=true
     }
   })
 }
 const red=['#fff6df','#f43c0a','#ef5810','#ffe1bb'],gold=['#ffba28','#ff7c0d','#fff1b1','#ffc767'],black=['#fff5de','#ff4c10','#202331','#ffebda']
 for(const [i,p] of [red,gold,black].entries())koi(-4.09,1.95,.27,1.99,.56+i*.039,i*2.095,.39,p,-.35-i*.029)
 koi(-3.38,.48,.59,.56,.48,1.7,-.68,red,-.35)
 koi(-3.47,4.19,.59,.265,.44,3.19,-.72,gold,-.35)
 for(let i=0;i<4;i++)koi(-8.15,2,.709,2.19,.58+.047*i,i*1.57,-.35,[gold,black,red,red][i],-.372-i*.037)
 return t=>{if(cam.position.distanceToSquared(pool.position)<240)for(const swim of fish)swim(t*.001)}
})()

for(let j=0;j<860;j++){
let x=-9.96+rnd()*7.9,z=-.98+rnd()*5.96,k=.065+rnd()*.38
rock(x,-.565,z,k,k*.52,k*.84,[0x847361,0x665749,0x9c977c,0xa69781,0x504a42][j%5],rnd(),rnd())
if(j%4===0)col(x,-.433+rnd()*.02,z,.055+rnd()*.05,.007,.064,j%3?0xcfab63:0xb1aaa0)}
// Two rocky falls, spray and foam
function fall(x,y,z,width,height,reach,offset){
let g=new T.PlaneGeometry(1,1,38,40),at=g.attributes.position
for(let i=0;i<at.count;i++){
let u=at.getX(i),a=.5-at.getY(i)
at.setXYZ(i,x+reach*a+.075*sin(23*u+offset)+.027*sin(53*u),y-height*a*a,z+u*width*(1.+a*.19)+.045*sin(12*a+7*u))}
let f=shaderMesh(g,`pos.x+=.035*sin(21.*coord.x+8.*coord.y+time*3.);pos.z+=.021*sin(32.*coord.x+18.*coord.y+time*6.);`,`
void main(){
vec2 q=vec2(coord.x*28.,coord.y*6.+time*4.);
float a=fb(q+noise(vec2(q.x*.22,time*.8))*1.5),b=fb(q*vec2(3.1,1.8));
float fringe=smoothstep(.0,.19,min(coord.x,1.-coord.x)+.07*(b-.52));
float veil=smoothstep(.23,.68,.65*a+.24*b+.22*noise(vec2(q.x*.41,time*.54)));
float white=clamp(.15+a*.83+.22*b+.32*(1.-coord.y),0.,1.);
gl_FragColor=vec4(mix(vec3(.28,.42,.47),vec3(.99,.985,.958),white),fringe*(.18+veil*.9));}`,{},{transparent:true,depthWrite:false});f.renderOrder=3
}
fall(-11.68,4.15,1.55,1.18,2.12,1.27,0)
fall(-11.63,4.11,2.3,.46,2.11,1.27,5)
fall(-10.62,2.11,1.86,1.64,2.47,1.48,1)
fall(-10.58,2.04,2.81,.42,2.31,1.28,5)
let mistGeo=new T.BufferGeometry(),particles=[]
for(let j=0;j<620;j++)particles.push(rnd(),rnd(),rnd())
mistGeo.setAttribute('position',new T.Float32BufferAttribute(particles,3))
let mist=new T.Points(mistGeo,new T.ShaderMaterial({uniforms:{time:seconds},vertexShader:`
uniform float time;varying float alpha;
void main(){bool top=position.x<.29;float age=fract(time*(.83+position.y*.88)+position.x*14.);
vec3 p=top?vec3(-10.44,2.10,1.85):vec3(-9.23,-.21,2.);
p.z+=(position.z-.5)*(top?1.65:2.26)+age*.42*cos(position.z*84.);
p.y+=4.*age*(1.-age)*(.12+.54*position.y*position.y);p.x+=age*(.12+.87*position.y);
vec4 pt=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*pt;
gl_PointSize=clamp((position.y>.72?46.:196.)/max(.25,-pt.z),1.,140.);
alpha=(position.y>.72?.42:.115)*sin(age*3.14);}`,fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.91,.97,.99,alpha*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}`,transparent:true,depthWrite:false}))
mist.frustumCulled=false;mist.renderOrder=4;world.add(mist)


let deckProfile=null
function bridge(z){if(deckProfile){let f=Math.min(100,Math.max(0,(z+1.5)/7*100)),j=Math.min(99,Math.floor(f));return deckProfile[j]*(1-f+j)+deckProfile[j+1]*(f-j)}return .64*Math.max(0,1-((z-2)/3.5)**2)}
// 기존 장식 동전의 난수 순서를 유지해 주변 풍경을 보존한다.
const coinSeeds=Array.from({length:73},()=>[rnd(),rnd(),rnd()])
col(-3.47,.631,2,.795,.021,.795,0x706146)
