// ═══════════════════════════════════════════════════════════════
// 마당 바닥
//   · 돌 포장 재질 groundMat (물웅덩이와 반사 포함), 포장 면 paving
//   · 마당 아래 석축 (box)
// ═══════════════════════════════════════════════════════════════
const paving=[]
const stoneMap=repeatMap('assets/af59aa16547d23b4.jpg',true),normMap=repeatMap('assets/2f11e2162d95cd4d.webp'),armMap=repeatMap('assets/a662f06ee09182f1.webp')
let groundMat=new T.MeshStandardMaterial({map:stoneMap,normalMap:normMap,normalScale:new T.Vector2(.72,.72),roughnessMap:armMap,roughness:.64,metalness:0,color:0xdde2eb})
groundMat.onBeforeCompile=sh=>{
Object.assign(sh.uniforms,reflectVars)
sh.vertexShader='varying vec3 stonePoint;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstonePoint=(modelMatrix*vec4(position,1.)).xyz;')
sh.fragmentShader='uniform sampler2D reflection;uniform mat4 rp;varying vec3 stonePoint;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float grey=dot(diffuseColor.rgb,vec3(.299,.587,.114));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(grey),.65)*1.35;
float pat=texture2D(roughnessMap,stonePoint.xz*.048).r;
float puddle=smoothstep(.44,.98,.64+sin(stonePoint.x*.92+sin(stonePoint.z*1.14))*.09+.13*cos(stonePoint.z*1.7+stonePoint.x*.25)+.5*(pat-.76)+grey*.2);
diffuseColor.rgb*=1.-.2*puddle;`).replace('#include <opaque_fragment>',`
vec4 spot=rp*vec4(stonePoint,1.);
vec2 uv2d=spot.xy/spot.w*.5+.5;
vec2 warp=(texture2D(normalMap,vNormalMapUv).xy-.5)*.016;
vec3 reflected=vec3(0.);float total=0.;
for(int i=-${phone?1:2};i<=${phone?1:2};i++){float w=exp(-.27*float(i*i));reflected+=w*min(textureLod(reflection,uv2d+warp+vec2(0.,float(i)*.022),2.8).rgb,vec3(1.));total+=w;}
reflected/=total;
float shine=dot(reflected,vec3(.299,.587,.114));
reflected=mix(vec3(shine),reflected,.8)*(1./(1.+.55*shine))*mix(vec3(1.),diffuseColor.rgb*1.7,.3);
float edgeMask=smoothstep(.0,.07,min(min(uv2d.x,uv2d.y),min(1.-uv2d.x,1.-uv2d.y)));
outgoingLight=mix(outgoingLight,reflected,.66*puddle*(.1+.9*pow(1.-abs(normalize(cameraPosition-stonePoint).y),2.5))*edgeMask);
#include <opaque_fragment>`)
}
for(let [x,z,wid,len] of [[-.5,-8,23,14],[-.5,9.5,23,9],[-11,2,2,6],[4.5,2,13,6]]){
let geo=new T.PlaneGeometry(wid,len),a=geo.attributes.position,b=geo.attributes.uv
for(let i=0;i<a.count;i++)b.setXY(i,(a.getX(i)+x)/5.8,(a.getY(i)-z)/5.8)
let m=new T.Mesh(geo,groundMat);m.rotation.x=-pi/2;m.position.set(x,0,z);m.receiveShadow=true;world.add(m);paving.push(m)
}
box(-.5,-2.57,-.5,23,3.85,29,0x615d56)
