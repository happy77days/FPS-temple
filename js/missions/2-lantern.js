// ═══════════════════════════════════════════════════════════════
// 미션 2 · 연등 달기 (소원 쓰기)
//   · 모델: unpackModel(), 연등 paperLamp, 거치대 buildRack(), 기와지붕 roofTiles()
//   · 손에 든 연등 lamp3, 소원 종이 그리기 tag(), 두 줄 나누기 wishColumns(), 띄어쓰기 다듬기 spaceWish()
//   · 거치대에 걸린 연등 14개 lamps, renderSlot(), 자리 고르기 pickSlot()/hitLamp()
//   · 창: 소원 쓰기 wishInput(), 소원 보기 showWish(), 수정 editWish(), 내리기 removeWish(), 저장 putWish()
//   · lanternMotion(): 연등을 들고 다가가 거는 카메라와 손동작
//   · 바람: 걸린 연등 흔들기 swayLanterns(), 소원 종이 나부끼기 flutterTags()
//   소원 저장 키와 글자 수 제한(cleanWish)은 js/core/state.js.
// ═══════════════════════════════════════════════════════════════
// Tripo 모델 풀기: 위치·법선·텍스처 좌표를 압축해 담아 둔 것
function unpackModel(o){
const b=Uint8Array.from(atob(o.d),c=>c.charCodeAt(0)).buffer,n=o.n,q=new Uint16Array(b,0,n*3),g=new T.BufferGeometry()
g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(q,(v,i)=>o.min[i%3]+v/65535*(o.max[i%3]-o.min[i%3])),3))
const N=new Int8Array(b,n*6,n*4),m=new Float32Array(n*3);for(let i=0;i<n;i++)for(let c=0;c<3;c++)m[3*i+c]=N[4*i+c]/127
g.setAttribute('normal',new T.Float32BufferAttribute(m,3));g.setAttribute('uv',new T.Float32BufferAttribute(Float32Array.from(new Uint16Array(b,n*10,n*2),v=>v/65535),2))
g.setIndex(Array.from(new Uint16Array(b,n*14,o.t)))
const map=sceneTexture(o.img);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;o.d=o.img=null
return {g,map}}
const paperLamp=unpackModel(tripoLantern),LAMP=.55,ROOF=.98
const lampMaterial=(color,glow,power)=>new T.MeshStandardMaterial({map:paperLamp.map,emissiveMap:paperLamp.map,color,emissive:glow,emissiveIntensity:power,roughness:.85,metalness:0})
// 또렷한 기와지붕 (암키와·수키와·막새·용마루)
function roofTiles(){
const X=1.97,D=.84,eave=2.3,top=2.69,COLS=25,pitch=2*X/COLS,ROWS=7
let sd=4021;const rand=()=>(sd=sd*16807%2147483647)/2147483647
function paint(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));let m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=4;return m}
const tileMap=paint(512,512,g=>{
g.fillStyle='#4a4f56';g.fillRect(0,0,512,512)
for(let n=0;n<240;n++){let x=rand()*512,y=rand()*512,r=16+rand()*60,a=.03+rand()*.07,col=rand()<.55?'30,33,38':rand()<.7?'126,131,136':'104,104,82'
for(let ox of [-512,0,512])for(let oy of [-512,0,512]){if(x+ox+r<0||x+ox-r>512||y+oy+r<0||y+oy-r>512)continue;let q=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);q.addColorStop(0,`rgba(${col},${a})`);q.addColorStop(1,`rgba(${col},0)`);g.fillStyle=q;g.fillRect(x+ox-r,y+oy-r,2*r,2*r)}}
for(let n=0;n<15000;n++){let v=rand()<.55?24:160;g.fillStyle=`rgba(${v},${v},${v+4},${rand()*.17})`;g.fillRect(rand()*512,rand()*512,1+rand()*1.6,1+rand()*1.6)}})
const tile={p:[],n:[],u:[],c:[],i:[]},slate=(x,y,z)=>[(x+y*.6)/.8,(abs(z)+y*.7)/.8]
function put(to,geo,shade=1,uv=null){
let {position:P,normal:N,uv:U}=geo.attributes,base=to.p.length/3
if(geo.index)for(let j of geo.index.array)to.i.push(base+j);else for(let j=0;j<P.count;j++)to.i.push(base+j)
for(let i=0;i<P.count;i++){let x=P.getX(i),y=P.getY(i),z=P.getZ(i);to.p.push(x,y,z);to.n.push(N.getX(i),N.getY(i),N.getZ(i));to.u.push(...(uv?uv(x,y,z,i):[U.getX(i),U.getY(i)]));to.c.push(shade,shade,shade)}}
function rod(to,a,b,r,shade=1,uv=null,seg=12,r2=r){
let A=V(...a),B=V(...b),d=B.clone().sub(A),g=new T.CylinderGeometry(r2,r,d.length(),seg);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));A.add(B).multiplyScalar(.5);g.translate(A.x,A.y,A.z);put(to,g,shade,uv)}
function loft(to,rings,shade,uv,flat=false,close=false){
let p=[],ix=[],n=rings[0].length;for(let r of rings)for(let v of r)p.push(v.x,v.y,v.z)
for(let i=0;i<rings.length-1;i++)for(let j=0;j<(close?n:n-1);j++){let a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;ix.push(a,c,b,b,c,d)}
if(close)for(let q of [0,(rings.length-1)*n])for(let j=1;j<n-1;j++)ix.push(q,q+j,q+j+1)
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix)
if(flat)g=g.toNonIndexed();g.computeVertexNormals();put(to,g,shade,uv)}
// 지붕 곡면: t=0 용마루, t=1 처마
const lift=x=>.15*Math.pow(abs(x)/X,3)
const roofY=(x,t)=>eave+(top-eave)*(.68*(1-t)+.32*(1-t)*(1-t))+lift(x)*(.5+.5*t)
const strip=(y0,w,h,x)=>[V(x,y0-h/2,-w/2),V(x,y0-h/2,w/2),V(x,y0+h/2,w/2),V(x,y0+h/2,-w/2)]
const xs=Array.from({length:33},(_,i)=>-X+.02+i*(2*X-.04)/32)
for(let side of [1,-1]){
const at=(x,t,up=0)=>V(x,roofY(x,t)+up,side*t*D)
for(let r=0;r<ROWS;r++)for(let k=0;k<COLS;k++){
let rings=[],h=((k*37+r*61)%17)/17
for(let [t,up] of [[r/ROWS,.0],[(r+1)/ROWS+.012,.017]])rings.push(Array.from({length:5},(_,j)=>{let u=j/4;return at(-X+(k+u)*pitch,Math.min(1.012,t),up-.024*(1-(2*u-1)**2))}))
loft(tile,rings,.68+.2*h,slate)
rings=rings.slice(1).concat([rings[1].map(v=>v.clone().add(V(0,-.02,0)))]);loft(tile,rings,.42,slate)}
for(let k=0;k<=COLS;k++)for(let r=0;r<ROWS;r++){
let x=-X+k*pitch,h=((k*53+r*29)%19)/19
loft(tile,[[r/ROWS,.031],[(r+1)/ROWS+.012,.037]].map(([t,q])=>Array.from({length:7},(_,j)=>{let a=j/6*pi;return at(x+q*cos(a),Math.min(1.02,t),.002+q*1.05*sin(a)+(roofY(x,t)-roofY(x+q*cos(a),t)))})),.84+.3*h,slate)}
for(let k=0;k<=COLS;k++){let x=-X+k*pitch,y=roofY(x,1)+.006,z=side*D*1.012
rod(tile,[x,y,z-side*.012],[x,y-.006,z+side*.02],.039,1.02,slate,18);rod(tile,[x,y-.004,z+side*.018],[x,y-.006,z+side*.026],.027,1.3,slate,18);rod(tile,[x,y-.005,z+side*.024],[x,y-.006,z+side*.031],.009,1.02,slate,10)
if(k<COLS){let q=new T.Shape(),w=pitch/2-.03;q.moveTo(-w,.004);q.quadraticCurveTo(0,-.036,w,.004);q.lineTo(w*.8,-.034);q.quadraticCurveTo(0,-.088,-w*.8,-.034);q.closePath()
let g=new T.ExtrudeGeometry(q,{depth:.016,bevelEnabled:false,curveSegments:8});g.translate(x+pitch/2,roofY(x+pitch/2,1)+.012,z-.008);put(tile,g,.93,slate)}}
for(let e of [1,-1]){let x=e*(X-.045),ts=Array.from({length:13},(_,i)=>.03+i*.08)
for(let [w,y0,h,c] of [[.105,.034,.03,.72],[.085,.062,.03,.95]])loft(tile,ts.map(t=>{let v=at(x,t,y0);return [V(x-w/2,v.y-h/2,v.z),V(x+w/2,v.y-h/2,v.z),V(x+w/2,v.y+h/2,v.z),V(x-w/2,v.y+h/2,v.z)]}),c,slate,true,true)
loft(tile,ts.map(t=>{let v=at(x,t,.076);return Array.from({length:9},(_,j)=>V(x+.037*cos(j/8*pi),v.y+.037*sin(j/8*pi),v.z))}),1.05,slate)
let v=at(x,.99,.072);rod(tile,[x,v.y,v.z-side*.01],[x,v.y,v.z+side*.022],.045,1.05,slate,18);rod(tile,[x,v.y,v.z+side*.02],[x,v.y,v.z+side*.028],.03,1.3,slate,18)
}
}
// 용마루
for(let [w,y0,h,c] of [[.2,-.028,.134,.7],[.15,.054,.03,.95],[.17,.083,.026,.75],[.13,.109,.026,1]])loft(tile,xs.map(x=>strip(roofY(x,0)+y0,w,h,x)),c,slate,true,true)
loft(tile,xs.map(x=>Array.from({length:11},(_,j)=>V(x,roofY(x,0)+.12+.05*sin(j/10*pi),.05*cos(j/10*pi)))),1.08,slate)
for(let e of [1,-1]){let q=new T.Shape();q.moveTo(-.09,-.06);q.lineTo(.09,-.06);q.lineTo(.1,.08);q.quadraticCurveTo(.085,.2,0,.235);q.quadraticCurveTo(-.085,.2,-.1,.08);q.closePath()
let g=new T.ExtrudeGeometry(q,{depth:.026,bevelSize:.006,bevelThickness:.006,bevelSegments:2,curveSegments:14});let place=(g,c)=>{g.rotateY(e*pi/2);g.rotateZ(-e*.16);g.translate(e*(X-.005),roofY(X,0)+.02,0);put(tile,g,c,slate)};g.translate(0,0,-.013);place(g,.95)
for(let [r,d,c] of [[.058,.03,1.2],[.044,.036,.8],[.018,.042,1.25]]){let disc=new T.CylinderGeometry(r,r,d,24);disc.rotateX(pi/2);disc.translate(0,.1,d/2+.004);place(disc,c)}}
const g=new T.BufferGeometry();for(let [n,a,k] of [['position',tile.p,3],['normal',tile.n,3],['uv',tile.u,2],['color',tile.c,3]])g.setAttribute(n,new T.Float32BufferAttribute(a,k))
g.setIndex(tile.i)
return new T.Mesh(g,new T.MeshStandardMaterial({map:tileMap,emissiveMap:tileMap,emissive:0xffffff,emissiveIntensity:.16,roughness:.82,metalness:0,vertexColors:true,side:T.DoubleSide}))}
// 연등 거치대: 4분의 1 조각을 뒤집어 앞뒤·좌우 대칭으로, 칸은 7칸 x 2줄
function buildRack(){
const rack=new T.Group(),{g:part,map}=unpackModel(tripoRack),P=part.attributes.position,N=part.attributes.normal,U=part.attributes.uv,I=part.index.array
const p=[],nn=[],u=[],ix=[],cell=.39
for(let sx of [1,-1])for(let sz of [1,-1]){const base=p.length/3
for(let i=0;i<P.count;i++){p.push(P.getX(i)*sx,P.getY(i),P.getZ(i)*sz);nn.push(N.getX(i)*sx,N.getY(i),N.getZ(i)*sz);u.push(U.getX(i),U.getY(i))}
for(let i=0;i<I.length;i+=3)sx*sz>0?ix.push(base+I[i],base+I[i+1],base+I[i+2]):ix.push(base+I[i],base+I[i+2],base+I[i+1])}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix)
const frame=new T.Mesh(g,new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.24,roughness:.9,metalness:0}))
let sd=4021;const rand=()=>(sd=sd*16807%2147483647)/2147483647,c=document.createElement('canvas');c.width=64;c.height=512;const w=c.getContext('2d');w.fillStyle='#592a20';w.fillRect(0,0,64,512)
for(let n=0;n<260;n++){w.fillStyle=rand()<.6?`rgba(30,10,6,${.05+rand()*.2})`:`rgba(140,76,56,${.05+rand()*.16})`;w.fillRect(rand()*64,rand()*512-60,.6+rand()*1.6,60+rand()*260)}
const grainMap=new T.CanvasTexture(c);grainMap.colorSpace=T.SRGBColorSpace
const bars=new T.InstancedMesh(new T.BoxGeometry(.034,1.34,.046),new T.MeshStandardMaterial({map:grainMap,emissiveMap:grainMap,emissive:0xffffff,emissiveIntensity:.24,roughness:.88}),6),M=new T.Matrix4()
for(let k=0;k<6;k++)bars.setMatrixAt(k,M.makeTranslation((k-2.5)*cell,1.25,0))
// 칸살이 가로대에 물리는 받침
const feet=new T.InstancedMesh(new T.BoxGeometry(.114,.03,.07),bars.material,24);[.59,1.215,1.3,1.905].forEach((y,j)=>{for(let k=0;k<6;k++)feet.setMatrixAt(j*6+k,M.makeTranslation((k-2.5)*cell*1.012,y,0))})
const roof=roofTiles();roof.scale.setScalar(ROOF)
for(let m of [frame,roof,bars,feet]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;rack.add(m)}
rack.position.set(0,.01,-2);return rack}
const lamp3=new T.Group()
attach(lamp3,paperLamp.g,lampMaterial(0xffb263,0xff9c42,.95)).scale.setScalar(LAMP)
const wishCard=document.createElement('canvas')
wishCard.width=512;wishCard.height=1152
const cardMap=new T.CanvasTexture(wishCard)
cardMap.colorSpace=T.SRGBColorSpace
cardMap.anisotropy=Math.min(8,gpu.capabilities.getMaxAnisotropy())
// 종이와 확대 화면은 동일한 캔버스를 사용한다. 첫 열은 왼쪽부터 읽는다.
// 사용자가 넣은 공백은 유지하고 자주 쓰는 소원 문구에서만 경계를 보완한다.
function spaceWish(value){
 const original=cleanWish(value)
 const spaced=original
   .replace(/우리(?=가족|부모님|엄마|아빠|아이|집안)/gu,'우리 ')
   .replace(/(가족|부모님|엄마|아빠|아이들|친구들|사람들|모두|올해|내년|오늘|내일|매일|항상|언제나|새해|앞으로)(이|가|도|는|은|의|이랑|과|와|를|을|에게|께서|에는|에)?(?=모두|다함께|다같이|항상|늘|오래|건강|행복|평안|무탈|잘되|잘될|잘돼|잘살|좋은|웃|합격|사랑|소원|복많이)/gu,'$1$2 ')
   .replace(/(모두|다함께|다같이)(?=건강|행복|평안|무탈|잘|합격)/gu,'$1 ')
   .replace(/(건강하고|건강하게|건강하시고|행복하고|행복하게|행복하시고|무탈하고|무탈하게|평안하고|평안하게|하는일|바라는일|모든|좋은|올해도|새해에도|항상|언제나|오래오래|열심히|많이)(?=[가-힣])/gu,'$1 ')
   .replace(/(하는|바라는|좋은)(?=일)/gu,'$1 ')
   .replace(/(일이|일들|일들이|일마다|소원이|꿈이|시험에|대학에|원하는|꼭|잘)(?=잘되|잘돼|잘풀|이루|합격|대학|취업|풀리|되길|되게|되기를|되세요)/gu,'$1 ')
   .replace(/(될|할|지낼|살|이룰|갈)(수)(있|없)/gu,'$1 $2 $3')
   .replace(/(이루어|이뤄|되게|지켜|도와|합격하게|건강하게|행복하게)(?=주세요|해주|해 주)/gu,'$1 ')
   .replace(/(해|하게|지켜|도와)(?=주세요)/gu,'$1 ')
   .replace(/([,!?，。])(?=[가-힣A-Za-z])/gu,'$1 ')
 return Array.from(spaced).length<=20?spaced:original
}
const wishGap=.43
const wishUnits=line=>line.reduce((total,ch)=>total+(ch===' '?wishGap:1),0)
function wishColumns(text){
 const chars=Array.from(cleanWish(text))
 if(chars.length<2)return [chars]
 let best=Infinity,columns
 for(let i=1;i<chars.length;i++){
   const a=chars.slice(0,i),b=chars.slice(i)
   if(a.at(-1)===' ')continue
   const boundary=b[0]===' '
   if(boundary)b.shift()
   if(!b.length)continue
   const gap=Math.abs(wishUnits(a)-wishUnits(b))
   const cost=gap+(boundary?0:12)+(/^[,.!?。…)]$/u.test(b[0])?30:0)
   if(cost<best){best=cost;columns=[a,b]}
 }
 return columns
}
function tag(text,group,ink){
  const cardMap=ink.map,wishCard=cardMap.image
  const lines=wishColumns(text),height=Math.max(...lines.map(wishUnits))
  const step=151,pad=68
  const width=lines.length===1?312:470,length=Math.ceil(step*height+pad*2)
  const unit=Math.min(.128/470,.226/length)
  for(const face of group.children){
    if(face.material!==ink)continue
    face.scale.set(width*unit,length*unit,1)
    face.position.y=-.177-length*unit/2
  }
  if(wishCard.width!==width||wishCard.height!==length){
    cardMap.dispose()
    wishCard.width=width;wishCard.height=length
  }
  const ctx=wishCard.getContext('2d')
  ctx.fillStyle='#fff0cb';ctx.fillRect(0,0,width,length)
  ctx.strokeStyle='#ac6b29';ctx.lineWidth=6;ctx.strokeRect(14,14,width-28,length-28)
  ctx.lineWidth=2;ctx.strokeRect(25,25,width-50,length-50)
  ctx.fillStyle='#381b10';ctx.textAlign='center';ctx.textBaseline='middle'
  const style=getComputedStyle(document.body)
  ctx.font=style.fontWeight+' 145px '+style.fontFamily
  lines.forEach((line,j)=>{
    const x=lines.length===1?width/2:149+172*j
    let y=pad+step/2
    for(const ch of line){
      if(ch===' '){y+=step*wishGap;continue}
      ctx.fillText(ch,x,y,150)
      y+=step
    }
  })
  cardMap.needsUpdate=true
}
const paperFace=new T.PlaneGeometry(1,1)
const paperInk=new T.MeshBasicMaterial({map:cardMap})
// side: 앞면 1, 뒷면 -1. 바람에 나부낄 때(flutterTags) 어느 쪽 종이인지 구분한다.
for(const k of [1,-1]){const face=attach(lamp3,paperFace,paperInk,0,-.321,.073*k);face.rotation.y=k<0?pi:0;face.userData.side=k}
hands.add(lamp3)
const lanternRack=new T.Group();world.add(lanternRack)
const slotName=i=>(i<7?'윗줄 ':'아랫줄 ')+(i%7+1)+'번'
const slotPoint=i=>V((i%7-3)*.39,i<7?1.635:.945,-2)
const lamps=wishes.map((text,i)=>{
  const lamp=lamp3.clone()
  lamp.position.copy(slotPoint(i))
  const map=new T.CanvasTexture(document.createElement('canvas'))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=cardMap.anisotropy
  const ink=new T.MeshBasicMaterial({map})
  for(const part of lamp.children){
    if(part.material===paperInk)part.material=ink
    part.userData.slot=i
  }
  lamp.visible=!!text;lanternRack.add(lamp)
  if(text)tag(text,lamp,ink)
  return {lamp,ink}
})
// ── 바람 ──
// 소원 종이: 윗변(연등 아래 매단 곳)을 축으로 앞뒤로 나부끼고 살짝 돌아간다. strength 0 이면 가만히 늘어진다.
function flutterTags(group,time,phase,strength){
  const swing=strength*(.085*sin(time*1.9+phase*1.7)+.04*sin(time*3.3+phase*2.9))
  const twist=strength*.11*sin(time*1.4+phase*2.3)
  for(const face of group.children){
    if(face.geometry!==paperFace)continue
    const side=face.userData.side,half=face.scale.y/2
    face.rotation.set(swing,(side<0?pi:0)+twist,0)
    face.position.y=-.177-half*cos(swing);face.position.z=.073*side-half*sin(swing)
  }
}
// 거치대에 걸린 연등: 매단 자리(등 꼭대기)를 축으로 천천히 흔들린다. main.js 의 frame() 이 매 프레임 부른다.
// 방금 건 연등은 멈춘 자세에서 시작해 서서히 흔들리게 해서, 손에서 놓는 순간 튀지 않는다.
paperLamp.g.computeBoundingBox()
const lampTop=LAMP*paperLamp.g.boundingBox.max.y
function swayLanterns(t){
  const time=t*.001
  for(let i=0;i<lamps.length;i++){
    const lamp=lamps[i].lamp
    if(!lamp.visible){lamp.userData.hung=0;continue}
    if(!lamp.userData.hung)lamp.userData.hung=t
    const phase=i*1.37,gust=(.6+.4*sin(time*.31+i*.4))*ease(0,2600,t-lamp.userData.hung)
    const side=gust*(.03*sin(time*1.15+phase)+.012*sin(time*2.1+phase*1.6))
    const fore=gust*(.022*sin(time*.9+phase*.8)+.01*sin(time*1.9+phase))
    lamp.rotation.set(fore,0,side)
    lamp.position.set((i%7-3)*.39+lampTop*sin(side),(i<7?1.635:.945)+lampTop*(1-cos(side)*cos(fore)),-2-lampTop*cos(side)*sin(fore))
    flutterTags(lamp,time,phase,gust)
  }
}
function renderSlot(i){
  const {lamp,ink}=lamps[i]
  lamp.visible=!!wishes[i]
  if(lamp.visible)tag(wishes[i],lamp,ink)
  else {ink.map.image.width=ink.map.image.height=1;ink.map.needsUpdate=true}
}
function hitLamp(ray){
  lanternRack.updateWorldMatrix(true,true)
  return ray.intersectObjects(lanternRack.children.filter(o=>o.visible),true)[0]?.object.userData.slot
}
function pickSlot(ray){
  const hit=hitLamp(ray)
  if(hit!=null){showWish(hit);return}
  const p=ray.ray.intersectPlane(new T.Plane(V(0,0,1),2),V())
  if(!p||Math.abs(p.x)>1.365||p.y<.566||p.y>1.96)return
  const i=Math.round(p.x/.39)+3+(p.y<1.275?7:0)
  if(wishes[i])showWish(i);else wishInput(i)
}
function overview(){
  phase='rack';hands.visible=lamp3.visible=false;action.hidden=false
  const total=wishes.filter(Boolean).length
  info.textContent='소원 연등 · '+total+' / 14'
  tip.textContent=total===14?'연등을 눌러 수정하거나 내려 주세요':total?'빈칸은 소원 쓰기 · 연등은 보기와 수정':'거치대의 빈칸을 눌러 소원을 적어 주세요'
  action.textContent=total===14?'연등 관리':'소원 쓰기'
}
function rackButtons(selected){
  return '<div class="wishSlots">'+wishes.map((v,i)=>'<button type="button" class="'+(v?'lit ':'')+(selected===i?'selected':'')+'" aria-label="'+slotName(i)+(v?' 연등 보기':' 빈칸')+'" onclick="chooseWish('+i+')">'+(i%7+1)+'</button>').join('')+'</div>'
}
function chooseWish(i){
  if(dlg.open&&$('#wishForm')&&!wishes[i]&&!wishes[selectedSlot]){
    selectedSlot=i
    dlg.querySelector('h2').textContent='소원 쓰기 · '+slotName(i)
    dlg.querySelector('.wishSlots').outerHTML=rackButtons(i)
    $('#wishForm input').focus();return
  }
  dlg.close()
  if(wishes[i])showWish(i);else wishInput(i)
}
function showWish(i){
  if(!wishes[i]||dlg.open)return
  selectedSlot=i;clearKeys();msg('')
  modal('소원 연등 · '+slotName(i),'<canvas id="wishZoom" role="img"></canvas>'+btn('소원 수정','editWish()','primary')+btn('연등 내리기','removeWish()','removeLamp'))
  const zoom=$('#wishZoom'),paper=lamps[i].ink.map.image
  zoom.width=paper.width;zoom.height=paper.height
  zoom.setAttribute('aria-label',wishes[i])
  zoom.getContext('2d').drawImage(paper,0,0)
}
function editWish(){dlg.close();wishInput(selectedSlot)}
function removeWish(){
  const i=selectedSlot
  if(!confirm(slotName(i)+' 연등과 소원 내용을 삭제할까요?'))return
  dlg.close();putWish(i,'');overview();msg('연등을 내렸습니다')
}
function putWish(i,text){
  wishes[i]=text
  lanternDone=!!text||(lanternDone&&wishes.some(Boolean))
  try{
    if(text)localStorage.setItem(wishKey+i,text)
    else localStorage.removeItem(wishKey+i)
    wishStorage=true
  }catch{wishStorage=false}
  renderSlot(i);update()
}
function wishInput(i=wishes.findIndex(v=>!v)){
  if(phase==='hanging'||dlg.open)return
  if(i<0){modal('연등 관리','<p>모든 자리에 연등이 걸려 있습니다. 관리할 연등을 선택하세요.</p>'+rackButtons(-1));return}
  selectedSlot=i
  const editing=!!wishes[i]
  const choice=editing?'':'<p>거치대와 같은 순서입니다. 금색은 걸린 연등입니다.</p>'+rackButtons(i)
  const note=wishStorage?'이 브라우저를 쓰는 사람은 누구나 소원을 보고 수정하거나 내릴 수 있습니다.':'이 브라우저에서는 소원이 저장되지 않을 수 있습니다.'
  modal((editing?'소원 수정':'소원 쓰기')+' · '+slotName(i),'<form id="wishForm">'+choice+'<p id="wishRule">띄어쓰기 포함 20자 이내</p><input aria-label="소원" aria-describedby="wishRule" placeholder="우리 가족 모두 건강하고 행복하길" maxlength="20" required><p>'+note+'</p><button class="primary" type="submit">'+(editing?'수정 저장':'연등 걸기')+'</button></form>')
  const input=$('#wishForm input')
  input.value=wishes[i];input.focus()
  const preview=document.createElement('label')
  preview.style.cssText='display:block;font:inherit;margin-top:10px;line-height:1.5'
  const auto=document.createElement('input');auto.type='checkbox';auto.checked=!editing
  auto.style.cssText='display:inline-block;width:auto;height:auto;margin:0 6px 0 0;padding:0;vertical-align:middle'
  const sample=document.createElement('span')
  preview.append(auto,'띄어쓰기 다듬기',sample);input.after(preview)
  function showSpacing(){
    const raw=cleanWish(input.value),suggestion=spaceWish(raw)
    preview.hidden=raw===suggestion
    preview.style.display=preview.hidden?'none':'block'
    sample.textContent=auto.checked?' · '+suggestion:''
  }
  input.addEventListener('input',showSpacing);auto.onchange=showSpacing;showSpacing()
  $('#wishForm').onsubmit=e=>{
    e.preventDefault()
    const val=auto.checked?spaceWish(input.value):cleanWish(input.value),idx=selectedSlot
    if(!val){input.focus();return}
    dlg.close();putWish(idx,val)
    if(editing){overview();showWish(idx);return}
    tag(val,lamp3,paperInk)
    destination.copy(slotPoint(idx))
    lamps[idx].lamp.visible=false
    phase='hanging';wishTime=started=performance.now()
    hands.visible=right.visible=left.visible=lamp3.visible=true;action.hidden=true
    tip.textContent=slotName(idx)+'에 소원을 걸고 있어요'
    flight=new T.Group()
  }
}


const destination=V(0,1.635,-2)
// 연등을 들고 거치대로 다가가 거는 카메라와 손동작. u: 미션 시작 후 경과(초), k: 화면 비율에 따른 손 크기
function lanternMotion(t,u,k){
const h=phase==='hanging'?Math.max(0,(t-wishTime)/1000):0
const walk=ease(.1,1.69,h),zoom=ease(.75,1.8,h),placing=ease(.67,1.89,h),release=ease(1.91,2.42,h),lower=ease(2.13,2.89,h)
const close=walk*(1-ease(2.38,3.46,h))
const distance=Math.max(1.97,2.06/cam.aspect)
cam.position.set(destination.x*close,1.36+(destination.y+.095-1.36)*close,-2+distance*(1-close)+Math.max(.835,.52/cam.aspect)*close)
cam.rotation.set(-.099-.083*close,0,0,'YXZ')
zoomTo(74-15*zoom*close);cam.updateMatrixWorld()
if(phase!=='hanging')return
let endLocal=hands.worldToLocal(destination.clone())
let dest=V(.002*sin(u*1.65),-.115+.004*sin(u*2)-.45*(1-ease(0,.65,u)),-.613)
dest.lerp(endLocal,ease(1.32,1.85,h));dest.y+=.105*walk*(1-ease(1.35,1.86,h))
let scale=.85+(.99/k-.85)*placing
lamp3.position.copy(dest);lamp3.rotation.z=.023*sin(u*2.8)*(1-placing)
lamp3.scale.setScalar(scale);lamp3.visible=h<1.88
// 들고 걸어가는 동안에는 소원 종이가 나부끼고, 거는 순간에는 가만히 늘어진다.
flutterTags(lamp3,u,0,.8*(1-placing))
soften('open',release)
for(let [arm,sign] of [[right,1],[left,-1]]){
arm.scale.set(sign*scale/.85,scale/.85,scale/.85)
arm.position.copy(dest).add(V(sign*(.087+.092*release)*scale/.85,-.047-.41*lower+.014*placing,.077+.095*lower))
arm.rotation.set(-.15-.07*placing,sign*(-.94-.19*release),sign*(.32-.1*release)+lamp3.rotation.z)
arm.visible=h<2.88
}
if(h>=1.88)lamps[selectedSlot].lamp.visible=true
if(flight&&h>=3.46){
  flight=null;overview();chime(660)
  if(!wishStorage)msg('이 브라우저에서 저장할 수 없습니다')
}
}
