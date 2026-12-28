// ═══════════════════════════════════════════════════════════════
// 공용 상태와 화면 UI
//   · 아이콘(paths, icon), 미션 이름(names), 십이지신 이름(animals, han)
//   · 미션 진행 상태: c(동전 성공 수), coinDone, lanternDone, found(찾은 석상), sun,
//     blessed, offered, hallBow, hallIncense, mokCount → done(), count()
//   · 연등 소원 저장: wishes, wishKey, cleanWish, restoreWishes (localStorage)
//   · 상단 "산책 기록" 갱신 update(), 안내 문구 msg(), 대화상자 modal()
//   · 산책 기록 창 journal(), 초기화 confirmWalkReset()/resetWalk(), 전체 화면 fullscreen()
// ═══════════════════════════════════════════════════════════════
const 
$=s=>document.querySelector(s),dlg=$('dialog'),body=document.body
const paths=[
'M2 10Q12 8 12 3Q12 8 22 10L18 11H6Z M6 11V20M18 11V20M10 20V14H14V20M3 21H21',
'M12 2A10 10 0 1 0 12.01 2M12 5A7 7 0 1 0 12.01 5M10 10H14V14H10Z',
'M8 4H16V6C22 8 21 17 16 18H8C3 17 2 8 8 6ZM8 6H16M12 2V4M12 6C8 9 8 15 12 18C16 15 16 9 12 6M9 20H15M12 20V23',
'M4 20V17H20V20ZM6 17Q5 13 9 10C3 1 10 1 12 8C15 1 21 1 15 10Q19 13 18 17M10 13H10.1M14 13H14.1M3 22H21',
'M2 16H22M6 16A6 6 0 0 1 18 16M12 3V6M4 6L6 8M20 6L18 8M2 11L4 12M22 11L20 12M5 19H19M9 22H15',
'M12 20Q4 14 12 3Q20 14 12 20ZM12 20Q2 19 3 7Q7 8 9 11M12 20Q22 19 21 7Q17 8 15 11M12 20Q3 23 1 13L4 14M12 20Q21 23 23 13L20 14',
'M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15',
'M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15',
'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18','M5 15a7 7 0 1 1 14 0a7 7 0 0 1-14 0M12 15l9-12']
const icon=i=>'<svg viewBox="0 0 24 24" aria-hidden=true><path d="'+paths[i]+'"/></svg>', names=['사찰 전경','동전 던지기','연등 달기','12지신 찾기','일출 보기','포대화상 배 문지르기','복전함 공양하기','법당 절하기','법당 향 올리기','목탁 치기'],animals='쥐 소 호랑이 토끼 용 뱀 말 양 원숭이 닭 개 돼지'.split(' '),han='子丑寅卯辰巳午未申酉戌亥'
$('#brand').innerHTML=icon(5)+'<div><strong>해동용궁사</strong><small>부산 · 새벽 산책</small></div>'
$('#sound').innerHTML=icon(6);$('#full').innerHTML=icon(7)
let s=0,c=0,found=[],sun=false,note,audio,gain,playing=false
let hallBow=false,hallIncense=false,mokCount=0
let blessed=false,offered=false
const wishKey='FPS-temple:lantern:v2:',wishes=Array(14).fill('')
let selectedSlot=3
function cleanWish(text){return Array.from(text.trim().replace(/\s+/gu,' ')).slice(0,20).join('').trim()}
let wishStorage=true,coinDone=false,lanternDone=false
const duration={4:11000,5:5330,6:2620},elapsed={4:0,5:0,6:0}
// 산책 진행은 현재 페이지에서만 유지한다. 연등 14칸은 별도로 복원한다.
function restoreWishes(){
  try{
    for(let i=0;i<wishes.length;i++)wishes[i]=cleanWish(localStorage.getItem(wishKey+i)||'')
    for(const version of [1,2,3])localStorage.removeItem('FPS-temple:progress:v'+version)
  }catch{wishStorage=false}
}
restoreWishes()
function rememberTime(id,ms){
  if(ms<=0||done()[id])return
  elapsed[id]=Math.min(duration[id]-1,Math.floor(ms))
}
// 뒤로 가기 캐시로 복귀할 때도 새 산책으로 시작한다.
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
const done=()=>[false,coinDone||c>=3,lanternDone,found.length==12,sun,blessed,offered,hallBow,hallIncense,mokCount>0],count=()=>done().filter(Boolean).length
function update(){
window.syncBowlCoins?.()
$('#log').innerHTML=window.rehab?.on?rehab.logText():'산책 기록 <b>'+count()+' / 9</b>'
if(window.walkReset)return;$('nav').innerHTML=names.map((n,i)=>'<button class="'+(s===i?'on':'')+'" onclick="go('+i+')">'+icon(i)+n+(done()[i]?' ✓':'')+'</button>').join('')
}
function msg(t){clearTimeout(note);$('#notice').textContent=t;note=setTimeout(()=>$('#notice').textContent='',2600)}
function btn(t,f,cls=''){return '<button class="'+cls+'" onclick="'+f+'">'+t+'</button>'}
function go(i){if(window.walkReset){walkReset();$('#walk').hidden=false}
dlg.close();s=0;update()}
function modal(t,h){dlg.innerHTML='<h2>'+t+'</h2>'+h+btn('닫기','dlg.close()');if(!dlg.open)dlg.showModal();if(phone)dlg.scrollTop=0}


function journal(){
  if(window.rehab?.on){rehab.showResults();return}
  if(window.walkReset)walkReset()
  const partial=[c+'/3','미완료',found.length+'/12',...[4,5,6].map(i=>elapsed[i]?'진행 중 '+Math.floor(100*elapsed[i]/duration[i])+'%':'미완료'),'미완료','미완료',mokCount+'회']
  const rows=names.slice(1).map((name,i)=>{
    const status=i===0&&coinDone&&c<3?'완료 · 재도전 '+c+'/3':done()[i+1]?'완료':partial[i]
    return btn((i+1)+'　'+name+'<b>'+status+'　›</b>','visitMission('+(i+1)+')','trip')
  }).join('')
  modal('산책 기록 · '+count()+' / 9','<p>미션을 누르면 그 장소로 이동합니다.</p>'+rows+'<p>'+(wishStorage?'재접속하면 산책 기록은 초기화되고 연등 소원만 이 브라우저에 남습니다.':'브라우저 저장소를 확인해 주세요. 소원이 저장되지 않을 수 있습니다.')+'</p>'+btn('법당 염불 음원 선택','pickPrayer()')+btn('산책 기록만 초기화','confirmWalkReset()')+btn('연등까지 모두 초기화','resetWalk()'))
}
function confirmWalkReset(){
  modal('산책 기록 초기화','<p>9개 미션의 진행 기록을 지우고 입구로 돌아갑니다. 걸어 둔 연등과 소원은 그대로 남습니다.</p>'+btn('기록만 지우기','resetWalk(true)','primary'))
}
function resetWalk(keepWishes=false){
  if(!keepWishes&&!confirm('모든 사람의 연등과 소원, 산책 기록을 전부 지울까요?'))return
  if(mode)playExit()
  lanternDone=hallBow=hallIncense=coinDone=blessed=offered=sun=false;elapsed[4]=elapsed[5]=elapsed[6]=0;c=0;found=[];mokCount=0
  if(!keepWishes){wishes.fill('');wishes.forEach((_,i)=>{renderSlot(i);try{localStorage.removeItem(wishKey+i)}catch{wishStorage=false}})}
  go(0);homeWalk()
}
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{msg('브라우저의 전체 화면 기능을 사용해 주세요')}}

go(0)
