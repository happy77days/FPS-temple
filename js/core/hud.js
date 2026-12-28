// ═══════════════════════════════════════════════════════════════
// 화면 표식과 미니맵
//   · 미션 표식(화면에 떠 있는 둥근 아이콘): targets(3D 위치), pins, hud()
//   · 미니맵: map, marks(지도 위 번호 위치), mapPoint(), drawmap()
//   · 이름 말풍선: showMissionTip()/hideMissionTip(), 길게 누르기 미리보기 hold
// ═══════════════════════════════════════════════════════════════
let targets=[V(-3.47,.782,2),V(0,1.6,-2),V(9.38,1.6,4),V(10.52,1.48,7.45),V(bx,2.03,bz)]
targets.push(V(bx,.85,bz+1.2))
const pins=targets.map((p,i)=>{
  const el=document.createElement('button');el.className='wp';el.hidden=true
  el.setAttribute('aria-label',names[i+1]);el.innerHTML=i===5?'<svg viewBox="0 0 24 24"><path d="M3 7h18v13H3zM2 4h20v3H2zm6 7h8" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>':icon(i+1)
  el.onpointerenter=e=>{if(e.pointerType!=='touch')showMissionTip(el,i+1)}
  el.onpointerleave=hideMissionTip
  el.onfocus=()=>{if(el.matches(':focus-visible'))showMissionTip(el,i+1)}
  el.onblur=hideMissionTip
  el.onclick=()=>visitMission(i+1);$('#walk').append(el);return el
})
function hud(){
const mapBounds=phone?map.getBoundingClientRect():null,completed=done()
targets[2].z=4-1.39*Math.min(11,Math.max(0,Math.round((4-pz)/1.39)))
near=-1;let best=99
for(let i=0;i<targets.length;i++){
let p=targets[i].clone(),el=pins[i],dist=distance(i),ok=ready(i)
if(ok&&dist<best){near=i;best=dist}
if(i===1)p.y=3.15
if(i===2)p.y=2.88
if(i===3)p.y=1.53
if(i===4)p.y=ok?3.92:3.54
p.project(cam)
let on=p.z<1&&p.z>-1&&abs(p.x)<1.06&&abs(p.y)<.91
if(i===3&&p.z<1&&p.z>-1&&p.x>1&&p.x<3.3&&innerWidth>(phone?620:740)){on=true;p.x=1;p.y=-.28}
el.hidden=!on
if(on){
  const x=Math.max(23,Math.min(innerWidth-23,innerWidth*(.5+p.x*.5)))
  let y=Math.max(106,Math.min(innerHeight-56,innerHeight*(.5-p.y*.5)))
  if(phone){
    const r=mapBounds,limit=r.width&&x>r.left-26?r.top-13:innerHeight-34
    y=Math.min(y,limit)
    const occupied=v=>pins.slice(0,i).some(o=>!o.hidden&&Math.hypot(x-parseFloat(o.style.left),v-parseFloat(o.style.top))<46)
    if(occupied(y)){
      const free=[48,-48,96,-96,144,-144].map(d=>y+d).find(v=>v>=99&&v<=limit&&!occupied(v))
      if(free!=null)y=free
      else {el.hidden=true;continue}
    }
  }else for(const other of pins.slice(0,i))if(!other.hidden&&Math.abs(x-parseFloat(other.style.left))<39&&Math.abs(y-parseFloat(other.style.top))<42)y=parseFloat(other.style.top)+46
  el.style.left=x+'px';el.style.top=y+'px';el.classList.toggle('complete',completed[i+1])
}}
if(ready(4)&&Math.cos(yaw-Math.atan2(bx-px,pz-bz))>.83)near=4
hint.hidden=!journey
drawmap()
}
const map=$('#map'),mc=map.getContext('2d')
// 가까운 두 활동도 따로 선택할 수 있도록 지도 위에서 표식 간격을 확보한다.
const marks=phone?[[-3.47,2],[0,-1.8],[10.1,1.15],[9.2,7.8],[5.6,-6.6],[5.15,-.7],[-7.35,-10.35],[-2.15,-10.35],[3.05,-10.35]]:[[-3.47,2],[0,-1.65],[9,1.5],[9,7.65],[5.4,-6],[4.8,-1.38],[-6.65,-10],[-2,-10],[2.65,-10]]
map.setAttribute('aria-label','미션 지도')
const missionTip=document.createElement('div')
missionTip.id='missionTip';missionTip.hidden=true
missionTip.setAttribute('role','tooltip');document.body.append(missionTip)
let hoveredMission=0
function hideMissionTip(){missionTip.hidden=true;hoveredMission=0}
function showMissionTip(anchor,id){
  if(!id||journey||dlg.open||sanctuary.active)return hideMissionTip()
  hoveredMission=anchor===map?id:0
  missionTip.textContent=(anchor===map?id+' · ':'')+missionName(id)
  missionTip.hidden=false
  const r=anchor.getBoundingClientRect(),half=missionTip.offsetWidth/2+8
  missionTip.style.left=Math.min(innerWidth-half,Math.max(half,r.left+r.width/2))+'px'
  missionTip.style.top=(r.top>90?r.top-13:r.bottom+missionTip.offsetHeight+10)+'px'
}
window.addEventListener('blur',hideMissionTip)
window.addEventListener('resize',hideMissionTip)
document.addEventListener('pointerdown',hideMissionTip,true)
document.addEventListener('keydown',e=>{if(e.key!=='Tab')hideMissionTip()})
function mapPoint(e){
  const r=map.getBoundingClientRect()
  const x=((e.clientX-r.left-map.clientLeft)*240/map.clientWidth-120)/7.8
  const z=((e.clientY-r.top-map.clientTop)*240/map.clientHeight-120)/7.8
  let closest=-1,d=phone?Math.max(3.25,12*240/(7.8*map.clientWidth)):2.63
  if(Math.abs(x+6)<.62&&z>=-1.5&&z<=5.5)return {closest:-1,x:-6,z}
  marks.forEach(([u,v],i)=>{const dist=Math.hypot(x-u,z-v);if(dist<d){closest=i;d=dist}})
  return {closest,x,z}
}
map.onpointermove=e=>{
  if(e.pointerType!=='touch')showMissionTip(map,mapPoint(e).closest+1)
}
map.onpointerleave=hideMissionTip
// 짧은 탭은 기존 click으로 처리하고 길게 누르거나 손가락을 끌면 뒤따르는 클릭을 막는다.
let hold=null,blockedTap=null
function releasePreview(){
 if(!hold)return
 clearTimeout(hold.timer)
 hold.el.classList.remove('preview')
 hold=null
 hideMissionTip()
}
function cancelPreview(){
 if(hold)blockedTap=hold.el
 releasePreview()
}
for(const [index,el] of [...pins,map].entries()){
 el.addEventListener('contextmenu',e=>{if(hold||phone)e.preventDefault()})
 el.addEventListener('pointerdown',e=>{
   blockedTap=null
   if(e.pointerType!=='touch'||!e.isPrimary)return
   cancelPreview()
   const id=el===map?mapPoint(e).closest+1:index+1
   if(!id)return
   el.setPointerCapture(e.pointerId)
   hold={el,pointer:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
     blockedTap=el
     el.classList.add('preview')
     showMissionTip(el,id)
   },450)}
 })
 el.addEventListener('pointermove',e=>{
   if(hold?.pointer===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>12)cancelPreview()
 })
 el.addEventListener('pointerup',e=>{if(hold?.pointer===e.pointerId)releasePreview()})
 for(const type of ['pointercancel','lostpointercapture'])el.addEventListener(type,e=>{if(hold?.pointer===e.pointerId)cancelPreview()})
 el.addEventListener('click',e=>{
   if(blockedTap===el&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}
   blockedTap=null
 },true)
}
for(const event of ['resize','blur'])window.addEventListener(event,cancelPreview)
document.addEventListener('visibilitychange',cancelPreview)
map.onclick=e=>{
  const {closest,x,z}=mapPoint(e)
  if(closest>=0)visitMission(closest+1)
  else walkTo(x,z)
}
// 위치, 경로, 완료 상태가 그대로면 미니맵의 기존 캔버스를 유지한다.
let mapState='',lastRoute=null
function drawmap(){
  const completed=done()
  // 재활 모드(js/rehab/flow.js)에서는 여섯 장소와 목적지까지의 길을 그린다.
  const rz=window.rehab?.on?rehab:null,path=rz&&!route.length?rz.guide:route
  const state=[px,pz,yaw,route.length,journey?.m,hoveredMission,completed.reduce((bits,v,i)=>v?bits|(1<<i):bits,0),rz?rz.mapKey():''].join('|')
  if(lastRoute===route&&mapState===state)return
  lastRoute=route;mapState=state
  const g=mc;g.clearRect(0,0,480,480);g.save();g.scale(2,2);g.translate(120,120);g.scale(7.8,7.8)
  g.fillStyle='#e6d4a633';g.fillRect(-11,-14,22,27)
  g.fillStyle='#619ea9';g.fillRect(-10,-1,8,6);g.fillRect(11,-14,5,27)
  g.fillStyle='#be835d';g.fillRect(-7.9,-13.4,10.25,6.6)
  g.fillStyle='#e4d3b4';g.fillRect(-7,-1,2,6)
  g.strokeStyle='#f4ddb980';g.lineWidth=.25;g.strokeRect(-7.9,-13.4,10.25,6.6)
  if(path.length){
    g.strokeStyle='#ffe9ad';g.lineWidth=.22;g.setLineDash([.39,.31])
    g.beginPath();g.moveTo(px,pz);for(const [a,b] of path)g.lineTo(a,b);g.stroke();g.setLineDash([])
  }

  if(rz)for(const m of rz.mapMarks()){
    g.fillStyle=m.done?'#88e3b8':'#ffd18a';g.strokeStyle=m.hot?'white':'#53351d';g.lineWidth=m.hot?.39:.14
    g.beginPath();g.arc(m.x,m.z,phone?2.31:1.66,0,7);g.fill();g.stroke()
    g.fillStyle='#281b12';g.font=phone?'bold 3.45px sans-serif':'bold 2.23px sans-serif';g.textAlign='center';g.fillText(m.label,m.x,m.z+(phone?1.21:.78))
  }
  else marks.forEach(([x,z],i)=>{
    g.fillStyle=completed[i+1]?'#88e3b8':i>5?'#fff1cc':'#ffd18a'
    const highlighted=journey?.m===i+1||hoveredMission===i+1
    g.strokeStyle=highlighted?'white':'#53351d';g.lineWidth=highlighted?.39:.14
    g.beginPath();g.arc(x,z,phone?2.31:1.66,0,7);g.fill();g.stroke()
    g.fillStyle='#281b12';g.font=phone?'bold 3.45px sans-serif':'bold 2.23px sans-serif';g.textAlign='center';g.fillText(i+1,x,z+(phone?1.21:.78))
  })
  g.translate(px,pz);g.rotate(yaw);g.fillStyle='#fff';g.strokeStyle='#182423';g.lineWidth=.25;g.beginPath();g.moveTo(0,-1.44);g.lineTo(.94,1.12);g.lineTo(0,.65);g.lineTo(-.94,1.12);g.closePath();g.fill();g.stroke();g.restore()
}
