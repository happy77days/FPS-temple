// ═══════════════════════════════════════════════════════════════
// 법당 (대웅전 정면과 내부) · 미션 7 절하기 / 8 향 올리기 / 9 목탁 치기
//   전체가 sanctuary 하나의 클로저다. 아래 순서로 들어 있으며, 괄호 안 낱말로 검색하면 바로 찾는다.
//     1. 재질과 도우미                    (taenghwa 탱화, surface, block, card, detail)
//     2. 정면 외관: 기단과 계단, 창호, 처마  ("돌기단과 중앙 계단", "앞면 3칸", outsideRoof)
//     3. 문짝과 문고리                     (doorFace, leaves)
//     4. 실내: 마루, 천장, 불단, 광배       (planks, altarGroup)
//     5. 향과 촛불                         (sticks, smoke, flames)
//     6. 실내 모델 목록과 불러오기          (packedShrine, loadRoom)
//     7. 가구 배치                         (furnish: 방석 mats, 연등, 불상, 향로, 목탁)
//     8. 미션 9 목탁                       (drumStart, beat, drumTick, leaveDrum)
//     9. 들어가기와 실내 이동               (arrive, approachInside, cross, 버튼 hallBar, 나가기 leave)
//    10. 미션 7 절 pray() · 마루에 얹는 손 자세 restPalm() · 손 그림자 palmShadows, 미션 8 향 light(), 방석에 앉기 sit() · 일어서기 riseThen()
//    11. 실내 클릭 판정                    (click, canStand)
//    12. 매 프레임 진행 tick()             (task 별: ascent 계단 오르기, door 문 통과, stairs 내려가기,
//                                          approach 걸어가기, bow 절, incense 향, drum 목탁, stand 목탁 뒤 일어서기,
//                                          sit 방석에 앉기, rise 방석에서 일어서기)
//    13. 렌더링 render()                   (모바일에서 문이 닫힌 동안 야외 생략)
// ═══════════════════════════════════════════════════════════════


// 대웅전 중앙 문턱을 원점으로 한 법당
const sanctuary=(()=>{
 const X=-2,Y=.91,Z=-8.08,W=3.35,D=5.1,H=3.15
 const root=new T.Group(),room=new T.Group(),leaves=[],mats=[],flames=[],smoke=[]
 root.position.set(X,Y,Z);world.add(root);root.add(room);room.visible=false
 const panel=new T.PlaneGeometry(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,10)
 const images=["assets/99d34445942a5c43.webp","assets/0b3dc75d5222d28c.webp","assets/bf3d8c1b9d0abf6f.webp"].map(s=>{
   const tex=sceneTexture(s,loaded=>{for(const f of loaded.userData.finish)f()})
   tex.userData.finish=[];return tex
 })
 function basic(color){return new T.MeshBasicMaterial({color,side:T.DoubleSide})}
 // 각 파일의 좌우 두 폭을 같은 GPU 텍스처로 공유한다.
 const paintings=['assets/taenghwa-altar.webp','assets/taenghwa-side.webp'].map(url=>{
   const tex=sceneTexture(url,loaded=>warmMap(loaded))
   tex.colorSpace=T.SRGBColorSpace
   tex.anisotropy=Math.min(8,gpu.capabilities.getMaxAnisotropy())
   return tex
 })
 function taenghwa(parent,atlas,side,x,y,z,w,h,angle=0){
   const geometry=panel.clone(),uv=geometry.attributes.uv
   // 경계 너머의 이웃 그림이 보이지 않도록 양 끝에 여백을 남긴다.
   for(let i=0;i<uv.count;i++)uv.setX(i,(side<0?0:.5)+.002+.496*uv.getX(i))
   const art=attach(parent,geometry,new T.MeshBasicMaterial({map:paintings[atlas],color:0xcdb697}),x,y,z)
   art.name='Taenghwa-'+atlas+'-'+side
   art.scale.set(w,h,1);art.rotation.y=angle
 }
 function surface(i,x,y,w,h,tint=0xffffff){
   const a=images[i].clone();a.colorSpace=T.SRGBColorSpace;a.anisotropy=4
   a.repeat.set(w/1344,h/756);a.offset.set(x/1344,1-(y+h)/756)
   const refresh=()=>{a.image=images[i].image;a.needsUpdate=true}
   if(images[i].image)refresh();else images[i].userData.finish.push(refresh)
   return new T.MeshBasicMaterial({map:a,color:tint,side:T.DoubleSide})
 }
 function block(parent,m,x,y,z,w,h,d){
   const o=attach(parent,cube,m,x,y,z);o.scale.set(w,h,d);return o
 }
 function card(parent,m,x,y,z,w,h,angle=0){
   const o=attach(parent,panel,m,x,y,z);o.scale.set(w,h,1);o.rotation.y=angle;return o
 }
 const lacquer=basic(0x502219),oak=basic(0x321811),tealWood=basic(0x234637),rim=basic(0xa97337)
 // 황동 표면에 창호와 촛불이 반사되도록 실내 색을 담은 반사 맵을 만든다.
 const env=document.createElement('canvas');env.width=512;env.height=256
 const ec=env.getContext('2d'),skyTone=ec.createLinearGradient(0,0,0,256)
 for(const [u,c] of [[0,'#130906'],[.32,'#422514'],[.46,'#f2c982'],[.51,'#231009'],[.64,'#885634'],[1,'#1b0a04']])skyTone.addColorStop(u,c)
 ec.fillStyle=skyTone;ec.fillRect(0,0,512,256)
 for(const x of [32,48,64,80,236,280,398,418,438]){
   ec.fillStyle='#fff1c6';ec.fillRect(x,55,11,71)
 }
 const reflection=new T.CanvasTexture(env);reflection.colorSpace=T.SRGBColorSpace;reflection.mapping=T.EquirectangularReflectionMapping
 const gilt=new T.MeshStandardMaterial({color:0xf8ba63,metalness:.91,roughness:.23,envMap:reflection,envMapIntensity:1.45})
 function turned(parent,m,x,y,z,profile){
   const geo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),40)
   return attach(parent,geo,m,x,y,z)
 }
 function haze(parent,x,y,z,size,color,opacity){
   const sprite=new T.Sprite(new T.SpriteMaterial({map:soft,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
   sprite.scale.setScalar(size);sprite.position.set(x,y,z);parent.add(sprite);return sprite
 }
 const glow=document.createElement('canvas');glow.width=glow.height=128
 const gc=glow.getContext('2d'),blur=gc.createRadialGradient(64,64,0,64,64,64)
 for(const [n,v] of [[0,1],[.12,.61],[.38,.18],[.7,.035],[1,0]])blur.addColorStop(n,'rgba(255,255,255,'+v+')')
 gc.fillStyle=blur;gc.fillRect(0,0,128,128)
 const soft=new T.CanvasTexture(glow)
 function shade(parent,x,y,z,w,d,alpha){
   const m=new T.MeshBasicMaterial({map:soft,color:0x140803,transparent:true,opacity:alpha,depthWrite:false})
   card(parent,m,x,y,z,w,d).rotation.x=-pi/2
 }
 const timber=surface(0,105,269,69,143),pattern=surface(2,565,10,256,65)
 const bronze=gilt.clone();bronze.color.setHex(0xb28254);bronze.roughness=.31
 // 문짝과 외벽이 함께 쓰는 정면 기준 좌표. 문턱은 로컬 y=0이다.
 const facade=new T.Group();root.add(facade)
 const references=["assets/0d600b1aa8fd56f1.webp","assets/528d3e1c09c275c7.webp","assets/53f5871a956b23b6.webp"].map(src=>sceneTexture(src))
 function detail(i,x,y,w,h,tint=0xffffff){
   const tex=references[i].clone()
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
   tex.repeat.set(w/1344,h/756);tex.offset.set(x/1344,1-(y+h)/756)
   return new T.MeshBasicMaterial({map:tex,color:tint})
 }
 const redPine=detail(0,523,397,15,132),lintel=detail(0,551,311,244,25),oakBeam=detail(0,565,372,212,11)
 const granite=document.createElement('canvas');granite.width=granite.height=384
 const brush=granite.getContext('2d'),pixels=brush.createImageData(384,384)
 let seedStone=331
 for(let j=0;j<pixels.data.length;j+=4){
   seedStone=seedStone*16807%2147483647
   const v=seedStone/2147483647,x=j/4%384,y=Math.floor(j/1536)
   const gray=186+89*(v-.5)+3*Math.sin(x*.03+y*.008)+3*Math.cos(y*.044-x*.004)-(v<.07?70:0)
   pixels.data.set([gray+9,gray+4,gray,255],j)
 }
 brush.putImageData(pixels,0,0)
 const stoneTexture=new T.CanvasTexture(granite);stoneTexture.colorSpace=T.SRGBColorSpace;stoneTexture.anisotropy=8
 const grayStone=new T.MeshStandardMaterial({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.003,color:0xc3c1be,roughness:.94})
 const slabStone=grayStone.clone();slabStone.color.setHex(0xf6f1e5)
 stoneFinish(grayStone,1);stoneFinish(slabStone,1)
 const recess=basic(0x291b14),green=basic(0x364a37),patina=basic(0x3e5644)
 const entrySkin=detail(0,562,388,50,148),entryBase=detail(0,565,485,47,51)
 const rose=detail(0,566,487,43,14),frieze=detail(0,551,339,242,31)
 const fillet=basic(0x947442)
 function beam(m,x,y,z,w,h,d){const obj=block(facade,m,x,y,z,w,h,d);obj.castShadow=obj.receiveShadow=true;return obj}
 function jamb(x,z){
    const post=attach(facade,new T.CylinderGeometry(.129,.148,2.33,32),redPine,x,1.235,z)
    post.castShadow=true
    attach(facade,new T.CylinderGeometry(.14,.139,.34,32),detail(0,519,294,26,71),x,2.243,z)
    turned(facade,slabStone,x,0,z,[[.2,0],[.2,.04],[.184,.054],[.172,.09],[.154,.122],[.13,.122]])
 }
 // 돌기단과 중앙 계단
 beam(grayStone,0,-.526,-2.67,8.64,.758,7.42)
 beam(slabStone,0,-.093,-2.67,8.81,.16,7.56)
 for(let i=0;i<7;i++){
   const top=-.015-.129*i
   for(const k of [-1,0,1])beam(slabStone,k*.88,top-.067,1.19+.15*i,.878,.134,.1495)
 }
 for(const side of [-1,1]){
   const ramp=beam(slabStone,side*1.373,-.365,1.635,.15,.235,1.405);ramp.rotation.x=.707
   beam(grayStone,side*1.373,-.64,1.354,.14,.507,.53)
   for(let j=0;j<3;j++){
     const x=side*(1.63+j*1.205)
     beam(slabStone,x,.251,.953,.124,.525,.137)
     beam(slabStone,x,.542,.953,.167,.075,.171)
     attach(facade,ball,slabStone,x,.627,.953).scale.setScalar(.074)
   }
   for(const y of [.134,.438])beam(slabStone,side*2.835,y,.953,2.43,.083,.103)
   for(let i=0;i<6;i++)turned(facade,slabStone,side*(1.83+i*.401),.169,.953,[[.051,0],[.064,.04],[.042,.065],[.038,.143],[.06,.195],[.054,.24]])
   // 석등
   const x=side*2.02
   turned(facade,grayStone,x,-.903,1.62,[[0,0],[.267,.004],[.262,.08],[.205,.128],[.136,.176],[.105,.29],[.091,.564],[.148,.618],[.211,.663],[.214,.726],[0,.726]])
   beam(recess,x,-.012,1.62,.269,.349,.269)
   for(const a of [-1,1])for(const b of [-1,1])beam(slabStone,x+.136*a,-.012,1.62+.136*b,.06,.346,.06)
   const cap=attach(facade,new T.CylinderGeometry(.105,.374,.161,4),grayStone,x,.238,1.62);cap.rotation.y=pi/4
   attach(facade,ball,slabStone,x,.346,1.62).scale.set(.079,.086,.079)
 }
 // 앞면 3칸의 전통 창호
 for(const side of [-1,1]){
   jamb(side*1.226,.093);jamb(side*3.493,.093)
   beam(recess,side*2.365,1.1,-.047,2.36,2.22,.13)
   for(let j=0;j<4;j++){
     const x=side*(1.602+j*.495)
     card(facade,entrySkin,x,1.086,.031,.493,2.048)
     beam(patina,x-.237,1.085,.042,.021,2.06,.033)
     beam(patina,x+.237,1.085,.042,.021,2.06,.033)
   }
   for(const y of [.05,2.127])beam(oakBeam,side*2.36,y,.045,2.11,.083,.101)
   for(const x of [side*2.29,side*2.395])attach(facade,new T.TorusGeometry(.045,.008,8,24),bronze,x,1.044,.085)
   beam(lacquer,side*3.475,1.18,-2.77,.139,2.41,5.48)
   card(facade,detail(1,379,346,583,190),side*3.551,1.105,-2.733,5.412,2.15,side*pi/2)
   for(const z of [-1.59,-3.86,-5.466])jamb(side*3.508,z)
   beam(lintel,side*3.504,2.349,-2.76,.252,.318,5.72)
   beam(oakBeam,side*3.51,2.19,-2.76,.218,.074,5.72)
 }
 beam(lacquer,0,1.155,-5.48,7.01,2.35,.16)
 card(facade,detail(2,214,284,919,234),0,1.113,-5.572,6.94,2.181,pi)
 for(const x of [-2.079,-.776,.776,2.079])jamb(x,-5.565)
 beam(oakBeam,0,2.196,.022,7.13,.091,.184)
 beam(frieze,0,2.337,.025,7.06,.2,.149)
 beam(lintel,0,2.532,.003,7.36,.209,.275)
 // 외부 처마의 밑면과 덮개는 실내 천장을 가리지 않게 분리한다.
 const roofStart=facade.children.length
 beam(recess,0,2.532,-2.76,7.39,.19,5.8)
 beam(oakBeam,0,2.664,.03,7.66,.099,.44)
  // 서로 맞물리는 처마의 윗면, 끝단, 아랫면을 같은 윤곽으로 만든다.
 const tileStrip=detail(0,554,108,230,91,0xd6cebe),soffit=detail(0,573,180,207,32,0xb4a394)
 const brackets=detail(0,344,222,154,82,0xdfd9cc)
 const shadeWood=basic(0x281b14)
 beam(shadeWood,0,2.742,-2.87,7.46,.53,5.99)
 beam(lintel,0,2.556,.16,7.59,.295,.135)
 for(let side=0;side<4;side++){
   const edge=new T.Group();facade.add(edge);edge.position.z=-2.87;edge.rotation.y=side*pi/2
   const w=side%2?4.64:4.99,d=side%2?4.99:4.64
   function strip(material,lo,hi){
     const verts=[],uv=[],ids=[]
     for(let i=0;i<48;i++){
       for(let k=0;k<2;k++){
         const f=(i+k)/24-1
         for(const [a,y] of [lo,hi]){
           const lift=.34*Math.pow(Math.abs(f),4)*a
           verts.push(f*w*a,y+lift,d*a);uv.push(((i%8)+k)/8,y===lo[1]?0:1)
         }
       }
       const b=i*4;ids.push(b,b+2,b+1,b+1,b+2,b+3)
     }
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
     g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids)
     material.side=T.DoubleSide
     attach(edge,g,material)
   }
   strip(soffit,[.52,2.395],[1,2.87])
   strip(soffit,[1,2.87],[1,3.045])
   strip(tileStrip,[1,3.045],[.58,3.624])
   const n=side%2?8:10
   for(let i=0;i<n;i++){
     const u=(i+.5)/n*2-1
     block(edge,brackets,u*(side%2?2.84:3.54),2.507,(side%2?3.68:3.07),side%2?.714:.712,.38,.27)
   }
 }
 const outsideRoof=new T.Group()
 outsideRoof.add(...facade.children.slice(roofStart))
 facade.add(outsideRoof)
 for(const s of [-1,1]){
   for(let j=0;j<2;j++){
     const y=-.715+.359*j
     for(let i=0;i<4;i++)beam((i+j)%3?grayStone:slabStone,s*(1.795+.712*i),y,1.045,.705,.35,.069)
     for(let i=0;i<9;i++)beam((i+j)%4?grayStone:slabStone,s*4.315,y,.617-i*.821,.074,.35,.812)
   }
 }

 const namePlate=detail(0,595,216,155,66)
 beam(lacquer,0,2.401,.437,1.29,.446,.113)
 card(facade,namePlate,0,2.401,.498,1.285,.443)
 // 하나의 축에 맞춘 문살과 문고리
 const doorSkin=entrySkin
 function doorFace(pivot,u){
   for(const k of [-1,1]){
     for(const offset of [-.25,.25]){
       const x=u+offset
       card(pivot,entrySkin,x,1.093,k*.041,.486,2.058,k<0?pi:0)
       card(pivot,entryBase,x,.429,k*.043,.466,.682,k<0?pi:0)
       card(pivot,rose,x,.642,k*.045,.425,.146,k<0?pi:0)
       for(const z of [-.215,.215])block(pivot,fillet,x+z,1.431,k*.047,.008,1.248,.009)
     }
   }
 }


 for(const s of [-1,1]){
   const pivot=new T.Group();pivot.position.set(s*1.05,0,.02);root.add(pivot);leaves.push(pivot)
   block(root,oakBeam,s*1.084,1.1,.025,.068,2.2,.124)
   const u=-s*.525
   block(pivot,tealWood,u,1.085,0,1.05,2.17,.074)
   doorFace(pivot,u)
   for(const k of [-1,1]){
     block(pivot,bronze,-s*.953,1.08,k*.061,.091,.138,.019)
     attach(pivot,new T.TorusGeometry(.057,.009,12,36),bronze,-s*.953,1.045,k*.099)
     const knob=attach(pivot,ball,bronze,-s*.953,1.099,k*.088);knob.scale.setScalar(.024)
   }
   for(const a of [.026,.525,1.024])block(pivot,green,-s*a,1.085,0,.05,2.17,.11)
   for(const a of [.059,.779,2.123])block(pivot,green,u,a,0,1.047,.067,.117)
   block(room,oak,s*2.25,1.57,-.115,2.3,3.16,.13)
   for(let j=0;j<4;j++)card(room,doorSkin,s*(1.4+j*.55),1.1,-.19,.51,2.17,pi)
   block(room,oak,s*W,H/2,-D/2,.075,H,D)
   block(room,timber,s*3.26,.225,-2.48,.065,.45,4.96)
   block(room,oak,s*3.206,.45,-2.48,.092,.076,4.96)
   for(let j=0;j<6;j++){
     const z=-.41-j*.75
     card(room,pattern,s*3.28,2.382,z,.72,.156,-s*pi/2)
     if(s>0&&j<4)haze(room,3.08,1.58,z,2.3,0xffbb67,.21)
     block(room,timber,s*(W-.065),1.42,z-.37,.11,2.84,.086)
   }
   block(room,oak,s*3.178,1.57,-3.68,.085,1.85,1.61)
   taenghwa(room,1,s,s*3.09,1.57,-3.68,1.41,1.68,-s*pi/2)
   block(room,pattern,s*3.19,2.69,-2.55,.29,.32,D)
 }
 block(root,slabStone,0,.009,0,2.27,.054,.31)
 block(room,pattern,0,2.68,-.11,W*2,.91,.18)
 // 나뭇결과 창살을 통과하는 아침 빛
 const cv=document.createElement('canvas');cv.width=1536;cv.height=1152
 const ctx=cv.getContext('2d')
 let seed=1977
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 ctx.fillStyle='#160b08';ctx.fillRect(0,0,1536,1152)
 ctx.save();ctx.translate(1536,0);ctx.rotate(Math.PI/2)
 for(let j=0;j<20;j++)for(let i=-1;i<5;i++){
   const x=i*306+(j%3)*102,y=j*77
   ctx.fillStyle='hsl('+(20+random()*6)+',46%,'+(19+random()*12)+'%)';ctx.fillRect(x,y,304,75)
   ctx.fillStyle='#dfab743e';ctx.fillRect(x+1,y,302,2);ctx.fillRect(x,y,2,75)
   for(let r=0;r<31;r++){
     ctx.strokeStyle=r%2?'#30100724':'#ffcf9e12'
     ctx.beginPath();const h=y+random()*71
     ctx.moveTo(x,h);ctx.bezierCurveTo(x+78,h-5,x+132,h+5,x+303,h+2);ctx.stroke()
   }
   for(let n=0;n<140;n++){
     ctx.fillStyle=random()<.55?'rgba(32,10,2,.12)':'rgba(249,193,120,.08)'
     ctx.fillRect(x+random()*164,y+random()*69,random()*134,1+random()*1.6)
   }
 }
 ctx.restore()
 const lit=document.createElement('canvas');lit.width=cv.width;lit.height=cv.height
 const lw=lit.getContext('2d')
 lw.transform(.85,.03,-.64,.72,1200,70)
 lw.fillStyle='#ffdb94'
 for(let j=0;j<6;j++)for(let i=0;i<12;i++)for(let k=0;k<7;k++){
   const x=i*54+(k%2)*27,y=j*222+k*27
   lw.beginPath();lw.moveTo(x,y);lw.lineTo(x+21,y+13);lw.lineTo(x,y+25);lw.lineTo(x-21,y+13);lw.closePath();lw.fill()
 }
 ctx.save();ctx.globalCompositeOperation='screen';ctx.filter='blur(2.1px)';ctx.globalAlpha=.64;ctx.drawImage(lit,0,0)
 ctx.filter='blur(28px)';ctx.globalAlpha=.52;ctx.drawImage(lit,0,0)
 ctx.restore()
 const ft=new T.CanvasTexture(cv);ft.colorSpace=T.SRGBColorSpace;ft.anisotropy=8
 const planks=new T.MeshBasicMaterial({map:ft})
 planks.onBeforeCompile=sh=>{
   sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',[
    'float grazing=pow(1.0-vMapUv.y,2.0);',
    'float beam=exp(-pow(abs(vMapUv.x-.79)*4.4,2.0));',
    'outgoingLight+=vec3(.14,.078,.035)*beam*(.25+grazing);',
    '#include <opaque_fragment>'].join('\n'))
 }
 card(room,planks,0,0,-D/2,2*W,D).rotation.x=-pi/2
 block(room,oak,0,H+.048,-D/2,6.71,.09,D)
 for(const s of [-1,1]){
   block(room,pattern,s*1.38,2.991,-2.53,.15,.24,D)
   block(room,timber,s*1.38,2.858,-2.53,.19,.05,D)
 }
 const darken=ctx.createRadialGradient(780,575,150,780,575,1020)
 darken.addColorStop(0,'#1f0b0200');darken.addColorStop(1,'#1b0902aa')
 ctx.fillStyle=darken;ctx.fillRect(0,0,1536,1152)
 const altarGroup=new T.Group();room.add(altarGroup)
 const A=altarGroup
 block(A,oak,0,1.56,-5.06,6.72,3.16,.11)
 // 불상 사진 대신 금색 광배와 불화를 삼존불 뒤에 배치한다.
 block(A,lacquer,0,1.58,-4.987,3.45,2.12,.024)
 for(const s of [-1,1]){
   taenghwa(A,0,s,s*2.3,1.614,-4.907,1.31,1.508)
 }
 for(const i of [-1,0,1]){
   const x=i*1.02,y=i?1.81:1.941
   attach(A,new T.CircleGeometry(.385,64),basic(0x234038),x,y,-4.953)
   for(const r of [.395,.364,.307])attach(A,new T.TorusGeometry(r,.008,6,64),gilt,x,y,-4.932)
 }
 shade(room,0,.009,-4.04,8.1,1.26,.9)
 const incense=new T.Group();A.add(incense);incense.position.set(0,0,-3.58)
 shade(room,0,.009,-3.58,2,.91,.88)
 shade(incense,0,.451,0,.66,.49,.95)
 // 한 자루의 선향을 손끝에서 향로까지 그대로 옮긴다.
 const sticks=new T.Group();incense.add(sticks);sticks.visible=false;sticks.name='SingleIncense'
 const pinchY=.871,tipY=1.006
 const powder=grain.clone();powder.wrapS=powder.wrapT=T.RepeatWrapping
 powder.repeat.set(.18,2.7);powder.needsUpdate=true
 function segment(lo,hi,r1,r2,mat){
   return attach(sticks,new T.CylinderGeometry(r2,r1,hi-lo,20),mat,0,(lo+hi)/2,0)
 }
 const sandal=new T.MeshStandardMaterial({color:0x80502e,map:powder,roughness:.98,bumpMap:powder,bumpScale:.00018,emissive:0x291407})
 segment(.603,.972,.0051,.0049,sandal)
 segment(.972,.984,.0049,.0048,basic(0x392217))
 const coal=segment(.984,.991,.0049,.005,basic(0xff7432))
 const ember=haze(sticks,0,.988,.002,.067,0xff7126,.7)
 const ash=new T.MeshStandardMaterial({color:0xd7d2c8,roughness:1,map:grain,bumpMap:grain,bumpScale:.00038,emissive:0x53504b})
 segment(.991,tipY,.0051,.0044,ash)
 attach(sticks,ball,ash,0,tipY,0).scale.set(.0044,.0023,.0044)
 for(let j=0;j<52;j++){
   const mist=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xe7e7ed,transparent:true,depthWrite:false,opacity:0}))
   smoke.push(mist);sticks.add(mist)
 }
 for(const x of [-2.57,-1.92,-.69,.69,1.92,2.57]){
   shade(A,x,.632,-4.075,.4,.26,.86)
   haze(A,x,1.056,-4.07,.79,0xff9c3e,.37)
   haze(A,x,1.055,-4.07,.24,0xffae45,.92)
   flames.push(attach(A,ball,basic(0xffffcb),x,1.054,-4.075))
 }
 // Tripo 법당 원본은 모델별로 한 번만 해제하고 같은 종류의 메시와 재질을 공유한다.
 const packedShrine={
Altar:'assets/f3bcc33cae258be8.glb',
Beam:'assets/c2d60b9eb1b8bd49.glb',
Bowl:'assets/6e9c47e726d7117c.glb',
Bracket:'assets/bafbc4409a699de6.glb',
Burner:'assets/d7f1f4af30329874.glb',
Candle:'assets/27eba4b29e833b4a.glb',
Canopy:'assets/99f99316b7439f33.glb',
Center:'assets/81bf3dd7075d3956.glb',
Column:'assets/e925c430601343eb.glb',
Frame:'assets/f1f95024d4168491.glb',
Fruit:'assets/792db613b311413d.glb',
Lantern:'assets/10fdfe43df654b57.glb',
Left:'assets/aae7ad514795f86a.glb',
Lotus:'assets/d74942a20fb7186b.glb',

Pad:'assets/08a25279cfab24cb.glb',
Right:'assets/40ecebf8d401b1b7.glb',
Screen:'assets/2390b83ac4d38eb0.glb',
Table:'assets/afbbec424b5be22e.glb',
Tile:'assets/000a959b6067a705.glb',
Vase:'assets/6a7c981ae96e8bcf.glb',
 }
 const shrineModels=new Map()
 packedShrine.Moktak='assets/b3aff9a3df8f530e.glb';
 packedShrine.Mallet='assets/687eb50a35654a5c.glb';

 let shrineReady,failed=false,ready=false
 function prepare(){
   if(!shrineReady){
     failed=false
     shrineReady=loadRoom().catch(e=>{failed=true;shrineReady=null;assetError(e);return 0})
   }
   return shrineReady
 }
 async function loadRoom(){
   const entries=Object.entries(packedShrine).filter(([name])=>!shrineModels.has(name))
   registerModels(entries.map(([,url])=>url))
   preloadModels(entries.slice(0,5).map(([,url])=>url))
   dawn.reserve(Object.keys(packedShrine).length+1)
   for(const [index,[name,encoded]] of entries.entries()){

     const bytes=await takeModel(encoded)
     if(entries[index+5])preloadModels([entries[index+5][1]])
     const gltf=await new HallLoader().setMeshoptDecoder(window.decoder).parseAsync(bytes.buffer,'')
     const model=gltf.scene
     model.rotation.y=({Beam:0,Frame:0,Moktak:0,Mallet:0}[name]??-1)*pi/2
     if(name==='Beam')model.rotation.z=pi/2
     if(name==='Tile')model.rotation.x=pi/2
     if(name==='Pad')model.rotation.x=-pi/2
     const bounds=new T.Box3().setFromObject(model,true)
     const size=bounds.getSize(V()),center=bounds.getCenter(V())
     model.position.set(-center.x,-bounds.min.y,-center.z)
     model.traverse(o=>{
       if(!o.isMesh)return
       const m=o.material
       if(m.map)m.map.anisotropy=4
       const metal=['Center','Left','Right','Bowl','Burner','Candle'].includes(name)
       const glow=name==='Lotus'||name==='Lantern'
       m.emissiveMap=m.map;m.emissive.setHex(glow?0xffdbac:0xffe3ca)
       m.emissiveIntensity=glow?1.25:metal?.52:name==='Screen'?.76:.34
       if(name==='Frame'){m.color.setHex(0xbc8744);m.emissive.setHex(0xcd8838)}
       if(name==='Column'){m.color.setHex(0xaf8d78);m.emissiveIntensity=.18}
       m.roughness=metal?.38:.82;m.metalness=metal?.39:0
       if(metal){m.envMap=reflection;m.envMapIntensity=.73}
       if(name==='Moktak'||name==='Mallet'){
         m.roughness=.38;m.metalness=0;m.emissiveIntensity=.23
         m.envMap=reflection;m.envMapIntensity=.23
         const bowl=name==='Moktak'
         m.customProgramCacheKey=()=> 'polishedWood'+name
         m.onBeforeCompile=shader=>{
           shader.vertexShader='varying vec3 timber;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntimber=position;')
           shader.fragmentShader='varying vec3 timber;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
             #include <color_fragment>
             vec3 p=timber;
             float sat=diffuseColor.r-diffuseColor.b;
             float tone=mix(.8,clamp(.56+diffuseColor.r*2.,.46,1.38),smoothstep(.004,.055,sat));
             float grain=length(vec2(p.x-.08,p.z+.21))+.13*p.y+.012*sin(p.x*28.+p.z*8.);
             float rings=.095*sin(grain*157.)+.045*sin(grain*335.)+.08*sin(grain*68.);
             diffuseColor.rgb=vec3(.245,.077,.033)*tone*(1.+rings);
             ${bowl?`
             vec3 v=vec3(.372*p.x-.929*p.z,p.y,.929*p.x+.372*p.z)-vec3(.258,0.,.024);
             float arc=v.y-.072+.14*v.x;
             float slit=(1.-smoothstep(.007,.017,abs(arc)))*smoothstep(-.165,-.14,v.x)*smoothstep(-.04,.045,v.z);
             float port=(1.-smoothstep(.038,.046,length(vec2(v.x+.14,arc))))*smoothstep(.02,.09,v.z);
             diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.002,.001),max(slit,port));
             `:'diffuseColor.rgb*=.76;'}
           `).replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;')
         }
       }

     })
     const group=new T.Group();group.add(model)
     group.scale.set(1/size.x,1/size.y,1/size.z)
     shrineModels.set(name,group);dawn.complete()
   }
   furnish()
   room.updateMatrixWorld(true)
   ready=true;dawn.complete()
   return shrineModels.size
 }
 function place(parent,name,x,y,z,w,h,d,angle=0){
   const obj=new T.Group();obj.name='Tripo '+name
   obj.position.set(x,y,z);obj.rotation.y=angle;obj.scale.set(w,h,d)
   const src=shrineModels.get(name)
   if(src)obj.add(src.clone())
   parent.add(obj)
   return obj
 }
 function furnish(){
   for(let i=0;i<4;i++)for(let j=0;j<4;j++)
     place(room,'Tile',(i-1.5)*1.675,H-.09,-.638-j*1.275,1.674,.094,1.274)
   for(let j=0;j<5;j++)for(let k=-2;k<=2;k++)
     place(room,'Beam',k*1.32,2.89,-.11-j*1.21,1.33,.21,.18)
   for(const s of [-1,1]){
     for(let j=0;j<3;j++){
       const z=-.24-2.18*j
       place(room,'Column',s*3.05,0,z,.263,2.78,.263)
       place(room,'Bracket',s*2.97,2.55,z,.5,.45,.46,-s*pi/2)
     }
     for(let j=0;j<4;j++)place(room,'Screen',s*3.263,.477,-.41-j*.75,.69,1.82,.071,-s*pi/2)
     place(room,'Frame',s*3.106,.612,-3.68,1.635,1.943,.079,-s*pi/2)
     for(let i=0;i<3;i++)for(let j=0;j<3;j++){
       const x=s*(1.03+i*.747),z=-1.03-j*.94
       shade(room,x,.005,z,1.26,1.15,.91)
       mats.push(place(room,'Pad',x,.003,z,.633,.09,.568,(random()-.5)*.064))
     }
     for(let i=0;i<3;i++)for(let j=0;j<8;j++){
       const x=s*(1.71+i*.395),z=-.66-j*.414,y=2.61+.048*i
       const lamp=place(room,'Lantern',x,y-.151,z,.286,.407,.286,j*.46)
       if((i+j)%3!==0)lamp.traverse(o=>{
         if(!o.isMesh)return
         o.material=o.material.clone()
         const gold=(i+j)%3===1
         o.material.emissive.setHex(gold?0xffce6c:0xffadc1)
         o.material.onBeforeCompile=shader=>{
           shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
             #include <emissivemap_fragment>
             if(diffuseColor.r>diffuseColor.g*1.35){
               totalEmissiveRadiance=mix(totalEmissiveRadiance,emissive*diffuseColor.r,.77);
               diffuseColor.rgb=mix(diffuseColor.rgb,vec3(diffuseColor.r),.54);
             }
           `)
         }
       })
       if(j%2===0)haze(room,x,y-.1,z+.08,.72,0xffbb66,.25)
       block(room,oak,x,(3.11+y+.21)/2,z,.009,3.11-y-.21,.009)
     }
   }
   for(let i=-2;i<=2;i++){
     place(A,'Altar',i*1.286,0,-4.47,1.284,.603,.99)
     place(A,'Altar',i*.662,.625,-4.61,.661,.284,.694)
   }
   for(const [y,z,w,d] of [[.604,-4.47,6.51,1.02],[.908,-4.61,3.36,.72]]){
     block(A,lacquer,0,y,z,w,.046,d)
     block(A,rim,0,y,z+d/2,w,.006,.005)
   }
   place(A,'Canopy',0,2.351,-4.382,4.06,.731,1.21)
   block(A,lacquer,0,2.365,-4.409,3.59,.149,1.075)
   for(const y of [2.287,2.439])block(A,rim,0,y,-3.867,3.61,.016,.024)
   for(let k=-3;k<=3;k++){
     card(A,surface(1,576,197,41,16),k*.51,2.365,-3.864,.506,.132)
     card(A,surface(0,536,90,78,71),k*.51,2.286,-4.409,.503,1.038).rotation.x=pi/2
   }
   for(let k=-10;k<=10;k++){
     const h=.065+.059*Math.abs(sin(k*pi/5))
     block(A,rim,k*.164,2.29-h/2,-3.887,.008,h,.008)
     attach(A,ball,gilt,k*.164,2.29-h,-3.887).scale.set(.021,.034,.021)
   }
   for(const s of [-1,1]){
     place(A,'Column',s*1.703,.621,-4.321,.203,1.684,.204)
     place(A,'Bracket',s*1.703,2.104,-4.321,.392,.236,.389)
   }
   for(const [name,i] of [['Left',-1],['Center',0],['Right',1]]){
     const x=i*1.02
     place(A,name,x,.929,-4.591,i?.881:.999,i?1.068:1.202,.733,-i*.079)
     shade(A,x,.936,-4.59,1.3,.92,.93)
     haze(A,x,1.58,-4.59,1.66,0xffbb60,.15)
   }
   for(const s of [-1,1]){
     place(A,'Frame',s*2.30,.707,-4.926,1.546,1.762,.07)
     place(A,'Vase',s*2.88,.625,-4.461,.44,.576,.411)
     place(A,'Fruit',s*2.23,.625,-4.414,.454,.292,.381)
     place(A,'Lotus',s*.48,.625,-4.096,.249,.41,.23)
     for(const [x,z,r] of [[2.88,-4.461,.56],[2.23,-4.414,.54],[.48,-4.096,.29],[.99,-4.087,.27],[1.24,-4.087,.27],[1.703,-4.321,.47]])shade(A,s*x,.63,z,r,r*.88,.87)
     haze(A,s*.48,.978,-4.014,.499,0xff9761,.39)
     for(const k of [.99,1.24])place(A,'Bowl',s*k,.626,-4.087,.192,.145,.189)
   }
   for(const x of [-2.57,-1.92,-.69,.69,1.92,2.57])
     place(A,'Candle',x,.626,-4.075,.154,.393,.145)
   place(incense,'Table',0,0,0,1.11,.448,.591)
   place(incense,'Burner',0,.446,0,.459,.208,.383)
   // 향로의 평평한 안쪽 면을 덮되 금속 테두리는 드러낸다.
   {
     const cv=document.createElement('canvas');cv.width=cv.height=384
     const g=cv.getContext('2d'),im=g.createImageData(384,384)
     let seed=7241
     const rand=()=>((seed=seed*16807%2147483647)/2147483647)
     for(let y=0;y<384;y++)for(let x=0;x<384;x++){
       const k=(y*384+x)*4,r=Math.hypot(x-192,y-192)/192
       const fine=rand(),v=(.72+fine*.56+.11*sin(.21*x+sin(y*.24))*cos(y*.14)+.065*cos(x*.05+y*.06))*(1-.56*r**9)
       im.data.set([119*v,80*v,49*v,255],k)
     }
     g.putImageData(im,0,0)
     for(let i=0;i<11500;i++){
       const x=rand()*384,y=rand()*384,r=.28+rand()**3*2
       g.fillStyle=['#462d1bc4','#291b12aa','#b08a5d9c','#886543ba'][i%4]
       g.beginPath();g.ellipse(x,y,r,r*.73,rand()*pi,0,2*pi);g.fill()
     }
     const soil=new T.CanvasTexture(cv);soil.colorSpace=T.SRGBColorSpace
     const top=new T.RingGeometry(.00001,1,80,18),p=top.attributes.position
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),y=p.getY(i)
       p.setXYZ(i,.209*x,.175*y,.0023+(1-x*x-y*y)*(.005+.0012*sin(x*23)*cos(y*16)+.002*rand()))
     }
     top.computeVertexNormals()
     const earth=attach(incense,top,new T.MeshStandardMaterial({map:soil,bumpMap:soil,bumpScale:.0015,roughness:1,emissiveMap:soil,emissive:0xffffff,emissiveIntensity:.28}),0,.645,0)
     earth.rotation.x=-pi/2
   }
   moktak=place(incense,'Moktak',-.39,.448,.024,.24,.155,.296,-1.19)
   const mallet=place(striker,'Mallet',0,.199,0,.0455,.0425,.398)
   mallet.rotation.x=pi/2
   mallet.position.z=-.02125
   shade(incense,-.387,.450,.024,.32,.23,.76)
   drumShadow=incense.children.at(-1)
   drumHome=moktak.position.clone()
   drumRest=moktak.quaternion.clone()
 }

 let swing=1,inside=false,task='',since=0,origin,closeAt=0,angle=0,startAngle=0,incenseTime=0
 let openingCue=false,closingCue=false
 let hallGoal=0
 // 재활 모드(js/rehab)의 "대웅전 문 열기": 계단을 오른 뒤 문 앞에 서서(latch) 두 손이 민 만큼(latchGoal 0~1) 문을 연다.
 let wantLatch=false,latchGoal=0
 // seated: 방석에 앉아 있는 동안 참. afterRise: 일어선 뒤 이어서 할 일 (다른 버튼을 눌렀을 때).
 let seated=false,afterRise=null
// 향상 좌표계에서 양손의 접점과 악기를 함께 움직인다.
let moktak,drumShadow,drumHome,drumRest,hitAt=-1,played=false,returnAt=-1
const striker=new T.Group(),stickHome=V(-.118,.471,.223)
incense.add(striker)
striker.position.copy(stickHome)
striker.rotation.z=pi/2
const stickRest=striker.quaternion.clone()
const drumUI=document.createElement('div')
drumUI.id='drumUI';drumUI.hidden=true
drumUI.innerHTML='<span></span><button id="beatDrum">목탁 치기</button><button id="leaveDrum">내려놓기</button>'
$('#walk').append(drumUI)
function drumLabel(){
 drumUI.firstChild.textContent=mokCount+'회'
}
function drumStart(){
 begin('drum')
 pitch=-.37;yaw=0
 prepareHands('coin');soften('coin',0)
 hands.scale.setScalar(1)
 drumUI.hidden=false
 hitAt=returnAt=-1;drumLabel()
 $('#beatDrum').disabled=true
 $('#leaveDrum').disabled=false
}
function beat(){
 if(task!=='drum'||hitAt>=0||returnAt>=0||$('#beatDrum').disabled)return
 hitAt=performance.now();played=false
}
// 세로 화면에서도 양손이 보이도록 앉고 일어서는 동안 같은 경로로 시점을 조절한다.
function drumCamera(f){
 const narrow=ease(.78,.39,cam.aspect)
 camera(px+.016*narrow*f,Y+1.405-.432*f,pz+(.32*narrow-.135)*f,0,-.37-(.298-.23*narrow)*f)
}
function drumTick(t,h){
 const f=ease(0,.78,h)
 drumCamera(f)
 const back=returnAt<0?0:Math.max(0,(t-returnAt)*.001)
 const lift=ease(.79,1.48,h)*(1-ease(0,.75,back))
 const reach=ease(.23,.8,h)*(1-ease(.76,1.28,back))
 const u=hitAt<0?0:Math.max(0,(t-hitAt)*.001)
 const strike=ease(.075,.184,u)-ease(.184,.49,u)
 const wind=ease(0,.075,u)-ease(.075,.184,u)
 const recoil=.009*(ease(.18,.23,u)-ease(.23,.43,u))
 const sway=.004*sin(h*2)*lift
 moktak.position.copy(drumHome).lerp(V(-.431,.601,.135),lift)
 moktak.position.y+=sway-recoil
 moktak.quaternion.copy(drumRest)
 moktak.rotateX(-.12*lift)
 drumShadow.material.opacity=.76-.64*lift
 striker.position.copy(stickHome).lerp(V(-.202,.742+sway,.298),lift)
 striker.position.y+=.081*sin(pi*lift)+.025*wind-.03*strike
 const tip=V(-.181,.125+.099*wind-.126*strike,-.317).normalize()
 striker.quaternion.copy(stickRest).slerp(new T.Quaternion().setFromUnitVectors(V(0,1,0),tip),lift)
 function grip(arm,point,side,tilt){
   const target=hands.worldToLocal(incense.localToWorld(point))
   arm.rotation.set(-.26+tilt,side*.24,-side*.24)
   arm.position.set(side*.235,-.53,-.32)
   arm.position.lerp(target,reach).sub(V(-side*.074,.071,.037).applyQuaternion(arm.quaternion))
 }
 grip(left,moktak.position.clone().add(V(-.107,.104,.021)),-1,-.1*lift)
 grip(right,striker.position.clone().add(V(0,.084,0).applyQuaternion(striker.quaternion)),1,.18*wind-.3*strike)
 hands.visible=reach>0
 if(hitAt>=0&&u>=.184&&!played){
   played=true;mokCount++;update();drumLabel();hallEffect('mok')
 }
 if(u>=.49)hitAt=-1
 $('#beatDrum').disabled=h<1.48||returnAt>=0
 if(back>=1.28){drumUI.hidden=true;hands.visible=false;begin('stand')}
}
function leaveDrum(){
 if(task!=='drum'||returnAt>=0)return
 returnAt=Math.max(performance.now(),since+1480,hitAt+490)
 $('#beatDrum').disabled=$('#leaveDrum').disabled=true
}
$('#beatDrum').onclick=beat
$('#leaveDrum').onclick=leaveDrum
 function arrive(m,latch=false){
   if(task||inside)return
   if(!ready){msg('법당 준비 중입니다');prepare();return}
   if(!window.temple||shrineModels.size!==Object.keys(packedShrine).length){msg('법당 준비 중입니다. 잠시 후 다시 눌러 주세요');return}
   hallGoal=m===10?0:m;wantLatch=latch
   begin('ascent')
 }
 function approachInside(m,x=m===9?-.366:0,z=m===9?-2.93:m===7?-1.68:-2.59){
   if(!inside||task)return
   if(seated){riseThen(()=>approachInside(m,x,z));return}
   begin('approach')
   hallGoal=m
   // 부드러운 보간의 최고 속도를 초당 1.1m로 제한한다.
   origin.push(X+x,Z+z,Math.max(.7,1.5*Math.hypot(X+x-px,Z+z-pz)/1.1))
 }
 const ui=document.createElement('div');ui.id='hallBar';ui.hidden=true
 ui.innerHTML='<button id="bowHall">절하기</button><button id="lightHall">향 올리기</button><button id="drumHall">목탁 치기</button><button id="seatHall">방석에 앉기</button><button id="exitHall">나가기</button>'
 $('#walk').append(ui)
 function status(){
    body.toggleAttribute('data-sanctum',inside||!!task)
    ui.hidden=!inside||!!task
    $('#lightHall').textContent=sticks.visible?'향 다시 올리기':'향 올리기'
    $('#seatHall').textContent=seated?'일어서기':'방석에 앉기'
 }
 function prepareHands(pose){
    hands.visible=true;lamp3.visible=lucky.visible=false
    hands.position.set(0,0,0);hands.scale.setScalar(pose==='coin'?1:Math.min(1,cam.aspect/1.1));hands.rotation.set(0,0,0)
    for(const [arm,s] of [[right,1],[left,-1]]){
      arm.visible=true;arm.pose(pose);arm.scale.set(s,1,1)
    }
 }
 function begin(name){
    clearKeys();msg('');task=name;since=performance.now();status()
    origin=[px,pz,yaw,pitch]
 }
 function cross(){
    if(task||dlg.open||mode&&mode!==3)return
    if(!ready){msg('법당 준비 중입니다');prepare();return}
    if(!window.rigDone||!window.temple||shrineModels.size!==Object.keys(packedShrine).length){msg('대웅전을 준비하고 있습니다');return}
    if(seated){riseThen(cross);return}
    if(mode===3)playExit()
    if(!angle)swing=inside?-1:1
    begin('door');room.visible=true;startAngle=angle;closeAt=0;openingCue=startAngle<.98;closingCue=false
    prepareHands('flat')
 }
 function pray(x=0,z=-1.68){
    if(task||!inside)return
    begin('bow');prepareHands('prayer');hands.scale.setScalar(1)
    px=X+x;pz=Z+z;yaw=Math.atan2(-x,D+z);pitch=0
 }
 // 절할 때 손바닥을 마루에 얹은 자세 (오른손, 몸이 -z 를 볼 때 기준. 왼손은 좌우를 뒤집어 쓴다).
 //   turn: 손끝을 몸 안쪽으로 돌린 각도.
 //   tip, roll: 손 모델을 바닥에 내려놓으면 저절로 얹히는 기울기. 새끼손가락 쪽 손날과 엄지 끝이 바닥에 닿는다.
 //   lift: 그 자세에서 모델의 가장 낮은 점이 마루에 닿는 높이. 모델에서 직접 재므로 각도를 바꿔도 손이 마루 밑으로 들어가지 않는다.
 let palmRest
 function restPalm(){
    if(palmRest)return palmRest
    const turn=.4,tip=.03,roll=.22
    const about=(x,y,z,angle)=>new T.Quaternion().setFromAxisAngle(V(x,y,z),angle)
    const q=about(0,1,0,turn-pi/2).multiply(about(0,0,1,pi/2+tip)).multiply(about(0,1,0,roll))
    let low=Infinity
    const p=V()
    for(const mesh of activeHands.flat[0].children){
      const a=mesh.geometry.attributes.position
      for(let i=0;i<a.count;i++)low=Math.min(low,p.fromBufferAttribute(a,i).applyQuaternion(q).y)
    }
    return palmRest={q,lift:.002-low,turn}
 }
 // 손 밑 그림자 두 장. 손이 마루에 가까워질수록 진해져서 손바닥이 마루에 얹힌 것이 보인다. 절하는 동안만 tick 의 bow 가 켠다.
 const palmShadows=[1,-1].map(()=>{
    const o=card(room,new T.MeshBasicMaterial({map:soft,color:0x140803,transparent:true,opacity:0,depthWrite:false}),0,.004,0,.31,.46)
    o.rotation.x=-pi/2;o.visible=false;return o
 })
 // 방석 18장의 자리 (furnish 의 Pad 배치와 같은 식). 지금 선 곳에서 가장 가까운 방석을 고른다.
 function nearestMat(){
    let best=null
    for(const s of [-1,1])for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const x=s*(1.03+i*.747),z=-1.03-j*.94,d=Math.hypot(X+x-px,Z+z-pz)
      if(!best||d<best[2])best=[x,z,d]
    }
    return best
 }
 function sit(){
    if(task||!inside||seated)return
    begin('sit');prepareHands('flat');hands.scale.setScalar(1)
    yaw=Math.atan2(X-px,D+pz-Z);pitch=0
 }
 // 방석에서 일어선다. next 가 있으면 일어선 뒤 이어서 실행한다. 가려던 길(route)은 그대로 둔다.
 function riseThen(next){
    if(task||!seated)return
    const path=route,goal=walkGoal.visible
    begin('rise');afterRise=next||null
    route=path;walkGoal.visible=goal
 }
 function light(){
    if(task||!inside)return
    begin('incense');prepareHands('coin');soften('coin',0);left.visible=false
    px=X;pz=Z-2.59;yaw=0;pitch=-.59
    sticks.visible=true;incenseTime=performance.now()
 }
 $('#bowHall').onclick=()=>approachInside(7)
 $('#lightHall').onclick=()=>approachInside(8)
 $('#drumHall').onclick=()=>approachInside(9)
 // 나가기: 문 앞까지 걸어가 돌아선 뒤 문을 열고 나간다. 도착 자리와 시선은 문 여는 동작(door)의 첫 장면과 같다.
 function leave(){approachInside(12,0,-1.17)}
 $('#exitHall').onclick=leave
 $('#seatHall').onclick=()=>{
    if(seated){riseThen();return}
    const [x,z]=nearestMat();approachInside(11,x,z)
 }
 const doorArea=new T.Box3(V(X-1.15,Y,Z-.14),V(X+1.15,Y+2.29,Z+.19))
 const floor=new T.Plane(V(0,1,0),-Y)
 function click(ray){
   if(task==='drum'){
     if(ray.intersectObject(moktak,true).length||ray.intersectObject(striker,true).length)beat()
     return
   }
   if(task)return
   if(ray.ray.intersectsBox(doorArea)||ray.intersectObjects(leaves,true).length){cross();return}
    if(moktak&&ray.intersectObject(moktak,true).length){approachInside(9);return}
    const mat=ray.intersectObjects(mats,true)[0]
    if(mat){
      const p=mat.point
      clearKeys();route=[[p.x,Math.max(Z-3.07,p.z)]]
      walkGoal.position.set(p.x,Y+.102,p.z);walkGoal.visible=true
      return
    }
    if(ray.intersectObjects(incense.children.filter(o=>o!==sticks),true).length){approachInside(8);return}
   const spot=ray.ray.intersectPlane(floor,V())
   if(spot&&canStand(spot.x,spot.z)){
     clearKeys();route=[[spot.x,spot.z]];walkGoal.position.set(spot.x,Y+.021,spot.z);walkGoal.visible=true
   }else if(ray.intersectObject(A,true).length)approachInside(7)
   else msg('마루나 방석을 누르면 그 자리로 이동합니다')
 }
 function canStand(x,z){return abs(x-X)<2.82&&z<Z-.53&&z>Z-3.08}
 function camera(x,y,z,a,b){
   cam.position.set(x,y,z);cam.rotation.set(b,-a,0,'YXZ');cam.updateMatrixWorld()
 }
 function finish(){task='';hands.visible=false;status();clearKeys()}
 function tick(t,dt){
   const h=Math.max(0,(t-since)/1000)
   if(closeAt&&t>=closeAt){
      if(closingCue){closingCue=false;hallEffect('swing')}
      angle=1-ease(0,850,t-closeAt)
      if(!angle){closeAt=0;room.visible=inside;hallEffect('shut')}
   }
   if(room.visible){
     flames.forEach((o,i)=>o.scale.set(.022,.056+.009*sin(t*.007+i),.022))
     if(sticks.visible){
       const time=(t-incenseTime)*.001
       ember.material.opacity=.66+.09*sin(5*time)+.06*sin(12*time)
       coal.material.color.setRGB(1,.152+.041*sin(5*time),.025)
       smoke.forEach((o,i)=>{
         const a=i/smoke.length,drift=time-a*3.6
         const width=.023+.196*a
         o.position.set(a*(.058*sin(drift*2.35)+.038*sin(drift*4.25)+.03),tipY+.007+a*.685,.028*a*sin(3*drift))
         o.scale.set(width,width+.048,1)
         o.material.opacity=.215*(1-a)**1.55*ease(0,.28,time-a*2.8)*(.86+.14*sin(5*drift))
       })
     }
   }
   if(task==='ascent'){
     // 계단 앞까지 두 걸음, 이후 디딤판 간격 15cm에 맞춰 일곱 걸음
     const lead=1.08,beat=.49
     const approach=ease(0,lead,h),steps=Math.max(0,Math.min(7,(h-lead)/beat))
     const n=Math.floor(steps),u=steps-n,lift=ease(.04,.82,u)
     const stride=n+lift,plant=sin(pi*u)**2
     const sway=.026*sin(pi*steps)+.018*sin(2*pi*approach)
     const z=3.16-.94*approach-.15*steps
     const eye=1.65+(Y-.015)*stride/7-.23*ease(0,7,steps)
     const look=.04-.62*approach+.29*ease(3.6,7,steps)
     camera(X+sway,eye+.017*plant+.017*sin(2*pi*approach)**2,Z+z,0,look-.011*plant)
     if(steps===7){
       finish()
       if(wantLatch){wantLatch=false;latchGoal=0;begin('latch');room.visible=true;swing=1;prepareHands('flat')}
       else cross()
     }
   }else if(task==='latch'){
     // 문 앞에 서서 두 손을 문에 댄 채, 재활 미션이 정해 주는 만큼만 문을 연다. 서는 자리와 손 모양은 door 의 처음 0.9초와 같다.
     const reach=ease(.15,.97,h)
     angle+=(latchGoal-angle)*(1-Math.exp(-dt*5))
     if(abs(latchGoal-angle)<.002)angle=latchGoal
     camera(X,Y+1.405,Z+1.17-.51*ease(0,.88,h),0,-.29)
     hands.visible=true
     for(const [arm,s] of [[right,1],[left,-1]]){
       arm.position.set(s*(.105+.48*angle+.07*(1-reach)),-.193+.064*angle-.48*(1-reach),-.38-.132*reach-.21*angle*reach)
       arm.rotation.set(-.29-.16*reach,-s*(1.2-.35*angle),s*(.13+.19*angle))
     }
   }else if(task==='approach'){
     const [ox,oz,oa,ob,x,z,duration]=origin
     const f=ease(0,duration,h),a=hallGoal===12?pi:hallGoal===7||hallGoal===11?Math.atan2(X-x,D+z-Z):0
     px=ox+(x-ox)*f;pz=oz+(z-oz)*f
     const bob=.014*sin(2*pi*Math.hypot(px-ox,pz-oz)/.62)*sin(pi*f)
     camera(px,Y+1.405+bob,pz,oa+Math.atan2(sin(a-oa),cos(a-oa))*f,ob*(1-f)+(hallGoal===8?-.59:hallGoal===9?-.37:hallGoal===12?-.29:0)*f)
     if(f===1){const target=hallGoal;hallGoal=0;finish();if(target===7)pray(x-X,z-Z);else if(target===9){if(window.rehab?.on){yaw=0;pitch=-.37;rehab.reached()}else drumStart()}else if(target===11)sit();else if(target===12)cross();else light()}
   }else if(task==='door'){
     const dir=inside?-1:1,a=inside?pi:0,walk=ease(1.88,3.6,h)
     const reach=ease(.15,.97,h)-ease(1.46,2.17,h),push=ease(.86,1.95,h)
     if(push>0&&openingCue){openingCue=false;hallEffect('open')}
     angle=startAngle+(1-startAngle)*push
     const dist=1.17-.51*ease(0,.88,h)-.59*sin(1.48*push)*(1-walk)-2.07*walk
     zoomTo(74+12*(inside?1-walk:walk))
     camera(X,Y+1.405+.025*sin(10*h)*sin(pi*walk),Z+dir*dist,a,-.29+(inside?.24:.115)*walk)
     hands.visible=h<2.17&&startAngle<.8
     for(const [arm,s] of [[right,1],[left,-1]]){
       arm.position.set(s*(.105+.48*push+.07*(1-reach)),-.193+.064*push-.48*(1-reach),-.38-.132*reach-.21*push*reach)
       arm.rotation.set(-.29-.16*reach,-s*(1.2-.35*push),s*(.13+.19*push))
     }
     if(h>=3.6){
       inside=!inside;px=X;pz=Z-dir*1.41;yaw=a;pitch=inside?-.175:-.05
       closingCue=true;closeAt=t+3000;finish()
       if(!inside){task='stairs';since=t;status()}
       else if(hallGoal)approachInside(hallGoal)
     }
   }else if(task==='stairs'){
     const f=ease(0,1.17,h)
     camera(X,1.405+Y+(.245-Y)*f+.025*sin(16*h)*sin(pi*f),Z+1.41+1.75*f,pi,-.05)
     if(f===1){pz=Z+3.16;finish()}
   }else if(task==='bow'){
     // 큰절 한 번: 합장하고 반배 → 무릎 꿇기 → 엎드려 두 손과 이마를 바닥에 → 몸을 일으켜 다시 합장 → 일어서기
     // narrow: 세로 화면(1)과 가로 화면(0). 세로에서는 좌우가 좁아 두 손을 모으고 조금 덜 엎드린다.
     const narrow=ease(.78,.39,cam.aspect)
     const raise=ease(0,.8,h)-ease(7,7.8,h),nod=ease(.8,1.3,h)-ease(1.3,1.8,h)
     const kneel=ease(1.7,2.8,h)-ease(5.9,7.1,h),bend=ease(2.7,3.8,h)-ease(4.9,6,h)
     const palms=ease(2.85,3.7,h)-ease(5,5.85,h),touch=ease(3.7,4.1,h)-ease(4.5,4.9,h)
     const reach=.4*bend
     // eye: 마루에서 잰 눈높이. 다 엎드리면 0.25m(세로 화면 0.33m). tilt: 고개 숙인 각도.
     const eye=1.405-.05*nod-.62*kneel-(.5-.08*narrow)*bend-.035*touch,tilt=-.2*nod-.1*kneel*(1-bend)-1.2*bend-.06*touch
     camera(px+sin(yaw)*reach,Y+eye,pz-cos(yaw)*reach,yaw,tilt)
     // 손바닥은 마루 위 정해진 자리(선 곳에서 앞으로 ahead, 좌우로 side)에 얹히고, 이마를 숙였다 드는 동안에도 그 자리에 머문다.
     // 손은 카메라에 붙어 있어서 그대로 두면 고개를 숙일 때 함께 마루 밑으로 내려간다. 그래서 손 위치를 고개 숙임과 무관한
     // 수평 좌표(눈 기준, x 오른쪽 · y 위 · z 뒤)로 계산한 뒤 카메라 기준으로 바꿔 넣는다. upright: 카메라→수평, level: 수평→카메라.
     const rest=restPalm(),side=.17-.09*narrow,ahead=.46+.03*narrow
     const upright=new T.Quaternion().setFromAxisAngle(V(1,0,0),tilt),level=upright.clone().invert()
     // land: 합장한 손(가슴 앞, 0)에서 마루에 얹은 손(1)까지. palms 보다 먼저 1 이 되어 손을 먼저 짚고 몸을 마저 숙이며, 일어날 때는 손을 나중에 뗀다.
     const land=ease(0,.8,palms)
     const hand=V(-.00135,-.128-.46*(1-raise),-.372).applyQuaternion(upright).lerp(V(side,rest.lift-eye,reach-ahead),land)
     // 내려가는 도중에도 마루 밑으로 들어가지 않게 막는다. 덜 눕힌 손은 손목 쪽이 더 낮으므로 그만큼(최대 6cm) 여유를 둔다.
     hand.y=Math.max(hand.y,rest.lift+.06*(1-land)-eye)
     const at=hand.clone().applyQuaternion(level)
     const turned=new T.Quaternion().setFromAxisAngle(V(1,0,0),-.36-.18*(1-raise)).slerp(level.multiply(rest.q),land)
     // 그림자는 손 바로 아래 마루에 깔고, 손이 마루에서 14cm 안으로 들어오면 나타난다.
     const near=land*(1-ease(0,.14,hand.y+eye-rest.lift))
     ;[[right,1],[left,-1]].forEach(([arm,s],i)=>{
       arm.pose(palms>.12?'flat':'prayer')
       arm.position.set(s*at.x,at.y,at.z)
       arm.quaternion.set(turned.x,s*turned.y,s*turned.z,turned.w)
       const shadow=palmShadows[i]
       shadow.visible=near>0;shadow.material.opacity=.9*near
       shadow.position.set(cam.position.x-X+cos(yaw)*s*hand.x-sin(yaw)*hand.z,.004,cam.position.z-Z+sin(yaw)*s*hand.x+cos(yaw)*hand.z)
       shadow.rotation.z=-yaw+s*rest.turn
     })
     if(h>7.85){hallBow=true;update();finish();chime(528);msg('절을 올렸습니다. 평안한 하루가 되기를 기원합니다')}
   }else if(task==='sit'){
     // 무릎을 굽히며 몸을 앞으로 숙였다가, 방석에 닿으면 허리를 편다. 앉은 눈높이는 마루에서 0.8m.
     const narrow=ease(.78,.39,cam.aspect)
     const down=ease(.1,1.45,h),lean=ease(.1,.8,h)-ease(.85,1.75,h),settle=ease(1.3,1.55,h)-ease(1.55,1.9,h)
     camera(px+sin(yaw)*.1*lean,Y+1.405-.605*down-.016*settle,pz-cos(yaw)*.1*lean,yaw,-.34*lean-.04*down)
     // 두 손은 무릎을 짚듯 내려갔다가 시야 밖으로 빠진다.
     const show=ease(.2,.75,h)-ease(1.2,1.75,h)
     for(const [arm,s] of [[right,1],[left,-1]]){
       arm.position.set(s*(.2-.1*narrow),-.25-.34*(1-show),-.4)
       arm.rotation.set(-.62,-s*1.2,s*.13)
     }
     hands.visible=show>0
     if(h>1.92){seated=true;finish();pitch=-.04;msg('방석에 앉았습니다. 화면을 끌어 둘러볼 수 있습니다')}
   }else if(task==='rise'){
     // 몸을 앞으로 숙이며 일어선다.
     const up=ease(0,1.05,h),lean=sin(pi*up)
     camera(px+sin(yaw)*.08*lean,Y+.8+.605*up,pz-cos(yaw)*.08*lean,yaw,pitch-.2*lean)
     if(up===1){
       const next=afterRise,path=route,goal=walkGoal.visible
       seated=false;afterRise=null;finish()
       if(next)next();else{route=path;walkGoal.visible=goal}
     }
   }else if(task==='incense'){
     const f=ease(0,1.4,h)-ease(1.65,2.87,h)
     // 몸을 일으키는 동안 시선도 정면으로 올려, 끝난 뒤의 시선(pitch=0)과 끊김 없이 이어지게 한다.
     camera(px,Y+1.405-.32*f,pz-.29*f,0,(-.59+.18*f)*(1-ease(1.65,2.87,h)))
     const reach=ease(.38,1.4,h),release=ease(1.42,1.84,h)
     // 손가락을 놓은 뒤 향로 가장자리를 벗어나야 손목을 내린다.
     const pull=ease(1.6,2.33,h),lower=ease(2.19,2.87,h)
     right.rotation.set(-.19,.08,-.12+.1*reach-.25*release)
     const grip=V(-.074,.088,.037).applyQuaternion(right.quaternion)
     const end=hands.worldToLocal(incense.localToWorld(V(0,pinchY,0)))
     const finger=V(.108,-.053-.37*(1-ease(0,.53,h)),-.51).lerp(end,reach)
     finger.y+=.084*sin(pi*reach)
     right.position.copy(finger).sub(grip)
     const clear=V(.074*release+.235*pull,.042*release+.047*pull-.72*lower,.22*pull+.08*lower)
     right.position.add(clear.applyQuaternion(cam.quaternion.clone().invert()).divideScalar(hands.scale.x))
     soften('coin',release*.18)
     if(h<1.4){
       sticks.rotation.z=.115*(1-reach)
       sticks.position.copy(incense.worldToLocal(hands.localToWorld(finger))).sub(V(0,pinchY,0).applyQuaternion(sticks.quaternion))
     }else if(sticks.rotation.z!==0||sticks.position.lengthSq()>0){
       sticks.position.set(0,0,0);sticks.rotation.z=0;chime(650)
     }
     if(h>2.9){hallIncense=true;update();finish();pitch=0;msg('향을 올렸습니다')}
   }else if(task==='drum'){
     drumTick(t,h)
   }else if(task==='stand'){
     const f=1-ease(0,.68,h)
     drumCamera(f)
     if(!f)finish()
   }else if(inside){
     if(!dlg.open){
       if(seated){
         // 앉은 채로 다른 자리를 누르면 먼저 일어선다. 숨 쉬듯 아주 조금 오르내린다.
         if(route.length)riseThen()
         else camera(px,Y+.8+.004*sin(t*.0017),pz,yaw,pitch)
       }else{
         if(route.length)followPath(dt)
         camera(px,Y+1.405+.014*sin(step),pz,yaw,pitch)
       }
     }
   }
   leaves[0].rotation.y=swing*angle*1.48;leaves[1].rotation.y=-swing*angle*1.48
   const underCeiling=task==='door'?cam.position.z<Z:inside
   setHallMix(underCeiling)
   outsideRoof.visible=!underCeiling
   if(window.temple)window.temple.visible=!underCeiling
   return inside||!!task
 }
 // 닫힌 법당 안에서만 외부 물체를 생략한다. 문이 열릴 때는 즉시 전체 장면을 복구한다.
 const outdoors=[]
 function render(){
   if(!phone||!inside||angle>0||task==='door'){gpu.render(world,cam);return}
   for(const item of world.children){
     if(item===root||item===cam||item.isLight||!item.visible)continue
     outdoors.push(item);item.visible=false
   }
   try{gpu.render(world,cam)}finally{
     for(const item of outdoors)item.visible=true
     outdoors.length=0
   }
 }
 // 재활 모드에서 쓰는 연결 지점 (js/rehab/stages.js, flow.js)
 //   latch: 문을 여는 정도 설정, latchReady: 문 앞에 섰는지, enter(): 문을 마저 열고 들어가기, quitLatch(): 그만두고 계단 아래로
 //   drum(): 목탁 앞에 앉기, drumReady: 목탁을 들었는지, goDrum(): 법당 안에서 목탁 앞으로 걷기, leave(): 문 밖으로 나가기
 const forRehab={
   set latch(v){latchGoal=Math.max(0,Math.min(1,v))},
   get latchReady(){return task==='latch'&&performance.now()-since>1000},
   enter(){if(task!=='latch')return;task='';cross();if(task==='door')since-=880},
   quitLatch(){if(task!=='latch')return;angle=latchGoal=0;room.visible=false;hands.visible=false;yaw=pi;pitch=-.05;task='stairs';since=performance.now();status()},
   drum(){if(inside&&!task)drumStart()},
   get drumReady(){return task==='drum'&&returnAt<0&&performance.now()-since>=1480},
   goDrum(){approachInside(9)},leave,beat,
   get inside(){return inside}
 }
 return Object.defineProperties({render,leaveDrum,arrive,prepare,get ready(){return ready},get failed(){return failed},get shrineReady(){return prepare()},tick,click,cross,doorArea,get active(){return inside||!!task},get busy(){return !!task},get angle(){return angle},get task(){return task},get seated(){return seated}},Object.getOwnPropertyDescriptors(forRehab))
})()
