// ═══════════════════════════════════════════════════════════════
// 하늘 · 햇빛 · 바다 · 물 반사
//   · 안개와 조명: world.fog, sunLight
//   · 하늘과 해: waveLib(셰이더 공용 부분, air()), sky, dayLight(일출 진행도 0~1)
//   · 바다: sea(파도 셰이더), foamTex/edgeFoam(해안 포말)
//   · 반사: reflectTarget, animateCoast() (바닥과 연못에 비치는 풍경을 다시 그린다)
//   · 연못 수면: pool (연못 바닥·잉어·폭포는 js/scenes/pond.js)
// ═══════════════════════════════════════════════════════════════
world.fog=new T.FogExp2(0xfad6ae,.021)
const sunLight=new T.DirectionalLight(0xffddaa,2.5);sunLight.position.set(27,17,-9);sunLight.castShadow=true
Object.assign(sunLight.shadow.camera,{left:-24,right:24,top:23,bottom:-23,near:.5,far:70});sunLight.shadow.mapSize.setScalar(phone?(lowMemory?1024:1536):innerWidth<800?2048:3072);sunLight.shadow.normalBias=.018;sunLight.shadow.bias=-.00025
world.add(sunLight,new T.HemisphereLight(0xfff7ed,0xc6bac0,1.56))
// Coastal daylight and water
const dayLight={value:1},seconds={value:0}
const horizon={value:repeatMap('assets/1331530298351d7a.webp')}
const waveLib=`
uniform float time;
uniform sampler2D pano;uniform float dawnAmount;
varying vec3 pos;
varying vec2 coord;
float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return .52*noise(p)+.26*noise(p*2.07+2.3)+.14*noise(p*4.3)+.08*noise(p*8.5);}
#define sun normalize(vec3(1.,mix(-.056,.076,dawnAmount),-.27))
vec3 air(vec3 d){
float lon=atan(d.z,d.x);float alt=asin(clamp(d.y,-1.,1.));
float u=.599+(lon+.2637)/6.283185;
vec3 c=texture2D(pano,vec2(u,.510+max(0.,alt-.074)*.313+min(0.,alt-.074)*.109)).rgb;
float a=length(d-sun);
// Remove the fixed highlight in the panorama, leaving one moving sun.
float offset=lon+.2637;
float mask=1.-smoothstep(.035,.245,length(vec2(offset,(alt-.074)*1.65)));
if(mask>0.){
  float v=.510+max(0.,alt-.074)*.313+min(0.,alt-.074)*.109;
  vec3 leftSky=texture2D(pano,vec2(.558+offset*.06,v)).rgb;
  vec3 rightSky=texture2D(pano,vec2(.640+offset*.06,v)).rgb;
  c=mix(c,mix(leftSky,rightSky,smoothstep(-.24,.24,offset)),mask);
}
float daylight=smoothstep(.0,.85,dawnAmount);
float horizonHaze=exp(-abs(alt)*5.);
c=mix(c,vec3(.98,.736,.565),.29*horizonHaze);
float haze=exp(-a*a*9.)*.27+exp(-a*15.)*.48;
vec3 warm=mix(vec3(1.,.61,.37),vec3(1.,.848,.676),daylight);
c=mix(c,warm,haze);
float aureole=.61*exp(-a*29.)+.41*exp(-a*74.);
c=mix(c,vec3(1.,.931,.815),aureole);
float rim=smoothstep(.0155,.0185,a);
vec3 disk=mix(vec3(1.,.756,.49),vec3(1.,.986,.913),.30+.70*daylight);
return mix(disk,c,rim);}
`
function shaderMesh(g,vertex,fragment,extra={},opts={}){
let m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{time:seconds,pano:horizon,dawnAmount:dayLight,...extra},side:T.DoubleSide,vertexShader:'varying vec3 pos;varying vec2 coord;uniform float time;void main(){coord=uv;pos=(modelMatrix*vec4(position,1.)).xyz;'+vertex+'gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}',fragmentShader:waveLib+fragment,...opts}));world.add(m);return m}
let sky=shaderMesh(new T.SphereGeometry(170,54,38),'',`void main(){gl_FragColor=vec4(air(normalize(pos-cameraPosition)),1.);}`,{},{depthWrite:false})
sky.renderOrder=-100
const seaShape=new T.PlaneGeometry(1,1,190,240),seaPts=seaShape.attributes.position
for(let i=0;i<seaPts.count;i++){
let a=seaPts.getX(i)+.5,b=seaPts.getY(i)*2
seaPts.setXYZ(i,7+24*a+114*a**4,-3.18,b*(30+107*b**6))}
let sprayMap=document.createElement('canvas');sprayMap.width=sprayMap.height=512;let sprayCtx=sprayMap.getContext('2d')
function edgeFoam(x,z,r){let a=x*8,b=256+z*8,c=sprayCtx.createRadialGradient(a,b,0,a,b,r*8+12);c.addColorStop(0,'white');c.addColorStop(.61,'#eee');c.addColorStop(1,'#ffffff00');sprayCtx.fillStyle=c;sprayCtx.fillRect(a-r*8-14,b-r*8-14,r*16+28,r*16+28)}
let foamTex=new T.CanvasTexture(sprayMap);foamTex.flipY=false
let sea=shaderMesh(seaShape,`
float x=pos.x,z=pos.z;
float h=sin(x*1.09+time*1.72+sin(z*.61)*.68)+.54*sin(x*2.04+z*.83+time*2.21)+.34*sin(z*1.5-x*3.15-time*3.);
pos.y+=.19*h+.045*h*h;`,`
uniform sampler2D shore;
float waves(vec2 p){
float a=p.x+time*1.6;
float s=sin(a*1.09+sin(p.y*.61)*.68)+.54*sin(p.x*2.04+p.y*.83+time*2.21)+.34*sin(p.y*1.5-p.x*3.15-time*3.);
return .16*s+.13*fb(p*vec2(2.9,1.55)+vec2(time*2.,time*.35))+.083*fb(p*vec2(8.2,4.3)-vec2(time*2.1,time))+.04*fb(p*vec2(18.,8.)+time*1.8);}
void main(){
vec3 v=normalize(cameraPosition-pos);vec2 p=pos.xz;
float dst=distance(cameraPosition,pos);
float eps=.025+dst*.0017;
float h=waves(p);vec3 n=normalize(vec3(h-waves(p+vec2(eps,0.)),eps*1.6,h-waves(p+vec2(0.,eps))));
vec3 r=reflect(-v,n);float fres=pow(1.-max(.0,dot(n,v)),3.);
float glint=max(0.,dot(r,sun));
float sunlane=exp(-pow(abs(v.z-.26)*10.,2.));
vec3 deep=mix(vec3(.073,.22,.262),vec3(.29,.484,.487),smoothstep(-.28,.54,h));
vec3 c=mix(deep,air(vec3(r.x,abs(r.y),r.z)),.16+.5*fres);
c=mix(c,vec3(.72,.67,.61),smoothstep(26.,158.,dst)*.93);
float sparkle=(pow(glint,115.)*.25+pow(glint,1350.)*1.22+sunlane*smoothstep(.1,1.,fres)*.52)*smoothstep(.025,.63,dawnAmount);
c=mix(c,vec3(1.,.91,.764),1.-exp(-sparkle*1.85));
float rim=texture2D(shore,vec2(p.x/64.,.5+p.y/64.)+(r.xz*.005)).r*step(abs(p.y),31.)*step(p.x,62.);
float turbulent=fb(p*2.4+vec2(time*.92,time*.2));
float foam=smoothstep(.77,1.1,rim*.83+turbulent*.65+sin(p.x*1.8+time*2.2+p.y*.64)*.16)+smoothstep(.37,.51,pos.y+3.18)*smoothstep(.31,.73,turbulent);
c=mix(c,vec3(.96,.965,.948),clamp(foam*(.64+.48*turbulent),0.,1.));
gl_FragColor=vec4(c,1.);}`,{shore:{value:foamTex}})
sea.frustumCulled=false
// shared reflection of scenery
// 휴대폰은 화면 방향에 맞춰 긴 쪽을 384 로 한다. 세로 화면에서 가로 모양 그림을 쓰면 반사가 위아래로 늘어나 뭉개진다.
const mirrorSize=()=>phone?(innerWidth<innerHeight?[230,384]:[384,230]):[640,384]
const reflectTarget=new T.WebGLRenderTarget(...mirrorSize(),{type:phone?T.UnsignedByteType:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),rcam=cam.clone(),reflMatrix=new T.Matrix4()
const reflectVars={reflection:{value:reflectTarget.texture},rp:{value:reflMatrix}}
const pool=shaderMesh(new T.PlaneGeometry(8,6),'',`
uniform mat4 rp;uniform sampler2D reflection;
void main(){
vec2 q=pos.xz;vec3 v=normalize(cameraPosition-pos);float dist=length(q-vec2(-9.19,2.));
vec2 u=q*4.+vec2(time*.5,0.);
vec2 dis=vec2(fb(u),fb(u*1.52+time*.42))-.5;
dis+=normalize(q-vec2(-9.19,2.))*sin(17.*dist-time*5.)*exp(-dist*.72)*.4;
vec4 clip=rp*vec4(pos.x,0.,pos.z,1.);vec2 st=clip.xy/clip.w*.5+.5;
vec3 c=pow(max(textureLod(reflection,st+dis*.067,0.).rgb,vec3(.0)),vec3(.4545));
float foam=(1.-smoothstep(.28,1.34,dist+dis.x*.72))*(.55+.7*fb(u*2.+time));
vec3 water=mix(vec3(.055,.142,.131),c*vec3(.86,.93,.92),.4+pow(1.-abs(v.y),3.)*.5);
water+=vec3(.56,.51,.42)*smoothstep(.245,.414,dis.x)*.56;
gl_FragColor=vec4(mix(water,vec3(.93,.97,.94),foam),.29+.60*(1.-abs(v.y))+.28*foam);}`,reflectVars,{transparent:true,depthWrite:false})
pool.rotation.x=-pi/2;pool.position.set(-6,-.24,2);pool.renderOrder=1


let lastMirror=-1,mirroredAt=new T.Vector3(199,199,199),mirroredDirection=new T.Vector3()
addEventListener('resize',()=>{const [w,h]=mirrorSize();if(reflectTarget.width!==w){reflectTarget.setSize(w,h);lastMirror=-1}})
function animateCoast(t){
seconds.value=t*.001;sky.position.copy(cam.position)
if(phone&&quietHall&&sanctuary.angle===0){lastMirror=-1;return}
let dir=cam.getWorldDirection(new T.Vector3())
let shift=mirroredAt.distanceTo(cam.position)>.08||mirroredDirection.distanceTo(dir)>.038
if(lastMirror<0||t-lastMirror>(phone?(shift?[360,250,170][quality]:3000):shift?100:1900)){
// copy 의 둘째 인자 false: 카메라에 붙은 손 모델까지 복사하지 않는다. 빼면 반사를 갱신할 때마다 손 복사본이 rcam 에 쌓인다.
rcam.copy(cam,false);rcam.position.y=-cam.position.y;rcam.up.set(0,-1,0);let v=dir.clone();v.y=-v.y;rcam.lookAt(v.add(rcam.position));rcam.updateMatrixWorld()
reflMatrix.multiplyMatrices(rcam.projectionMatrix,rcam.matrixWorldInverse)
for(let m of [...paving,pool,bed,sea,koiSchool])m.visible=false
gpu.setRenderTarget(reflectTarget);gpu.render(world,rcam);gpu.setRenderTarget(null)
for(let m of [...paving,pool,bed,sea,koiSchool])m.visible=true
mirroredAt.copy(cam.position);mirroredDirection.copy(dir);lastMirror=t
}
}
