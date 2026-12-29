// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 화면 요소 (모양과 색은 index.html 의 "재활 모드" CSS)
//   · #rzHud      산책 화면: 다음 목적지 카드(dest), 방향판과 손 위치 점(pad), 안내 문구와 이동 진행(guide, progress), 자동 걷기 버튼
//   · #rzMission  미션 화면: 미션 카드(아이콘, 레벨과 손 모양 칩)와 함께 한 횟수(mission), 아래 안내 줄(prompt), 잠시 쉬기 버튼
//                 함께 한 횟수는 8번 이하이면 연꽃 표시(.rz-pips)로, 더 많으면 막대로 보여 준다.
//   · #rzStage    미션 표식: 시작 고리, 목표 고리, 두 손 위치, 옮기는 물건(stage)
//   · #rzCam      웹캠 미리보기와 인식 상태 배지(badge). 패널에 .rz-camslot 이 있으면 그 안으로 옮겨진다.
//   · #rzPanel    가운데 패널(panel): 시작 설정, 기준 재기, 미션 선택, 도착, 완료, 휴식, 결과
//   · #rzStop     즉시 멈춤, #rzMenu 미션 선택
//   · #rzCursor   손으로 옮기는 커서(cursor). 버튼 위에 2초 머물면 누른다. 도중에 벗어나면 취소된다.
//   버튼을 눌렀을 때 할 일은 js/rehab/flow.js 가 정한다 (panel 의 handlers, on 의 이름).
// ═══════════════════════════════════════════════════════════════
const rehabUI=(()=>{
 const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l8 9h-5v10h-6v-10H4z"/></svg>'
 const root=document.createElement('div')
 root.id='rehab';root.hidden=true
 root.innerHTML=`
<div id="rzFade"></div>
<div id="rzStage" hidden>
 <i class="rz-line"></i>
 <div class="rz-ring rz-start"><span>시작</span></div>
 <div class="rz-ring rz-target"><span></span></div>
 <div class="rz-ring rz-target"><span></span></div>
 <div class="rz-token"><span></span></div>
 <div class="rz-hand"></div>
</div>
<div id="rzHud" hidden>
 <div id="rzDest"><i class="rz-thumb"></i><div><small>다음 목적지</small><strong></strong><span></span></div><button id="rzOther" data-on="other">다른 곳 보기</button></div>
 <div id="rzIdle" hidden><strong></strong><span></span></div>
 <div id="rzBar">
  <div id="rzPad" aria-hidden="true">
   <i data-dir="F">${arrow}<em>전진</em></i><i data-dir="L">${arrow}<em>좌회전</em></i>
   <i data-dir="R">${arrow}<em>우회전</em></i><i data-dir="B">${arrow}<em>후진</em></i><b></b>
  </div>
  <div id="rzGuide"><strong></strong><span></span><div class="rz-progress"><label></label><i><b></b></i></div></div>
  <button id="rzAuto" data-on="auto">자동 걷기</button>
 </div>
</div>
<div id="rzMission" hidden>
 <div id="rzCard"><i class="rz-thumb"></i><div><strong></strong><div class="rz-chips"></div></div><div class="rz-count"><label>함께 한 횟수 · <em></em></label><div class="rz-pips"></div><i><b></b></i></div></div>
 <div id="rzPrompt"><div><strong></strong><span></span></div><button id="rzPause" class="gold" data-on="pause">잠시 쉬기</button></div>
</div>
<div id="rzCamHome"><div id="rzCam"><canvas width="320" height="240"></canvas><span class="rz-badge" role="status"></span></div></div>
<div id="rzPanel" hidden><div class="rz-card" role="dialog" aria-modal="true"></div></div>
<div id="rzTop"><button id="rzMenu" data-on="menu">미션 선택</button><button id="rzStop" data-on="stop">즉시 멈춤</button></div>
<div id="rzCursor" hidden></div>`
 document.body.append(root)
 const $$=s=>root.querySelector(s)
 const hudEl=$$('#rzHud'),missionEl=$$('#rzMission'),stageEl=$$('#rzStage'),panelEl=$$('#rzPanel'),card=$$('.rz-card')
 const cam=$$('#rzCam'),camHome=$$('#rzCamHome'),canvas=cam.querySelector('canvas'),pen=canvas.getContext('2d'),badgeEl=cam.querySelector('.rz-badge')
 const cursorEl=$$('#rzCursor'),fadeEl=$$('#rzFade')
 let handlers={},actions={}
 // 화면에 늘 있는 버튼(data-on)과 패널 안 버튼(data-act)을 한곳에서 받는다.
 root.addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button||button.disabled)return
  const fixed=button.dataset.on,act=button.dataset.act
  if(fixed)actions[fixed]?.(button)
  else if(act)handlers[act]?.(button)
 })
 const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
 // ── 패널 ──
 function panel(html,on={},{wide=false}={}){
  handlers=on
  card.innerHTML=html;card.classList.toggle('wide',wide);card.scrollTop=0
  panelEl.hidden=false
  const slot=card.querySelector('.rz-camslot')
  ;(slot||camHome).append(cam);cam.classList.toggle('boxed',!!slot)
  resetCursor()
  return card
 }
 function closePanel(){
  if(panelEl.hidden)return
  panelEl.hidden=true;handlers={};camHome.append(cam);cam.classList.remove('boxed');card.innerHTML='';cursor(null)
 }
 // ── 미리보기와 배지 ──
 function badge(value,tone='ok'){text(badgeEl,value);badgeEl.dataset.tone=tone;badgeEl.hidden=!value}
 function drawCam(mark){if(cam.offsetParent)rehabTracker.draw(pen,canvas.width,canvas.height,mark)}
 // ── 산책 화면 ──
 const pads=Object.fromEntries([...root.querySelectorAll('#rzPad i')].map(el=>[el.dataset.dir,el]))
 function hud(show){hudEl.hidden=!show}
 // 미션 아이콘(둥근 틀). id 가 바뀔 때만 다시 그린다.
 function thumb(el,id){if(el.dataset.id!==String(id||'')){el.dataset.id=id||'';el.innerHTML=id?rehabIcons.get('m'+id):''}}
 function dest(title,sub,id){text($$('#rzDest strong'),title);text($$('#rzDest span'),sub);thumb($$('#rzDest .rz-thumb'),id)}
 // dir: 'F'|'L'|'R'|'B'|'' , state: 'preview'(미리 보기) | 'active'(입력)
 // point: 손이 처음 위치에서 움직인 정도 (거울처럼 보이는 화면 그대로 [오른쪽, 아래] 가 +, 1 이 잰 범위 끝). 가운데 점이 따라 움직이고, 점선 원(40%)을 넘으면 입력이다.
 const padDot=$$('#rzPad b')
 function pad(dir,state,point){
  for(const key in pads){const el=pads[key];el.className=key===dir?state:''}
  const move=point?'translate('+(2*point[0]).toFixed(2)+'em,'+(2*point[1]).toFixed(2)+'em)':''
  if(padDot.style.transform!==move)padDot.style.transform=move
 }
 function guide(main,sub){text($$('#rzGuide strong'),main);text($$('#rzGuide span'),sub)}
 function progress(label,fraction){text($$('.rz-progress label'),label);$$('.rz-progress b').style.width=Math.round(100*Math.min(1,Math.max(0,fraction)))+'%'}
 function auto(label,gold){const b=$$('#rzAuto');text(b,label);b.classList.toggle('gold',!!gold)}
 function idle(title,sub){const el=$$('#rzIdle');el.hidden=!title;if(title){text(el.firstElementChild,title);text(el.lastElementChild,sub)}}
 // ── 미션 화면 ──
 // chips: 이름 아래에 붙는 칩 글자들 (첫 칩은 금색으로 채운다)
 const chipsEl=$$('.rz-chips'),pipsEl=$$('.rz-pips'),barEl=$$('.rz-count>i')
 let chipsKey='',pipsKey=''
 function mission(show,name,chips,count,total,id){
  missionEl.hidden=!show;if(!show)return
  text($$('#rzCard strong'),name);thumb($$('#rzCard .rz-thumb'),id)
  const key=chips.join('|')
  if(key!==chipsKey){chipsKey=key;chipsEl.innerHTML=chips.map((c,i)=>'<span class="rz-chip'+(i?'':' fill')+'"></span>').join('');chips.forEach((c,i)=>{chipsEl.children[i].textContent=c})}
  text($$('.rz-count em'),count+' / '+total+'회')
  const pips=total<=8
  pipsEl.hidden=!pips;barEl.hidden=pips
  if(!pips){barEl.firstElementChild.style.width=100*count/total+'%';return}
  if(pipsKey!==count+'/'+total){pipsKey=count+'/'+total;pipsEl.innerHTML=Array.from({length:total},(_,i)=>'<span class="'+(i<count?'on':'')+'"></span>').join('')}
 }
 function prompt(main,sub,pauseLabel){text($$('#rzPrompt strong'),main);text($$('#rzPrompt span'),sub);if(pauseLabel)text($$('#rzPause'),pauseLabel)}
 // ── 미션 표식 ──
 const startEl=$$('.rz-start'),targetEls=[...root.querySelectorAll('.rz-target')],tokenEl=$$('.rz-token'),handEl=$$('.rz-hand'),lineEl=$$('.rz-line')
 const put=(el,p)=>{el.style.left=p[0]+'px';el.style.top=p[1]+'px'}
 // s: {start:[x,y], targets:[{at:[x,y],label,hot}], hand:[x,y], hold:0~1, tone, token:{at,label}|null}
 function stage(s){
  stageEl.hidden=!s;if(!s)return
  startEl.hidden=!s.start;if(s.start){put(startEl,s.start);startEl.classList.toggle('hot',!!s.startHot)}
  targetEls.forEach((el,i)=>{
   const t=s.targets[i];el.hidden=!t;if(!t)return
   put(el,t.at);text(el.firstElementChild,t.label||'');el.classList.toggle('hot',!!t.hot);el.classList.toggle('dim',!!t.dim)
  })
  const t=s.targets[0]
  lineEl.hidden=!(s.start&&t)
  if(s.start&&t){
   const dx=t.at[0]-s.start[0],dy=t.at[1]-s.start[1]
   put(lineEl,s.start);lineEl.style.width=Math.hypot(dx,dy)+'px';lineEl.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
  }
  tokenEl.hidden=!s.token;if(s.token){put(tokenEl,s.token.at);text(tokenEl.firstElementChild,s.token.label);tokenEl.classList.toggle('held',!!s.token.held)}
  handEl.hidden=!s.hand;if(s.hand){put(handEl,s.hand);handEl.style.setProperty('--p',s.hold||0);handEl.dataset.tone=s.tone||''}
 }
 // ── 커서 ──
 const dwell=2000
 let hot=null,since=0,spent=null,fresh=true
 function resetCursor(){hot=null;spent=null;fresh=true;root.querySelectorAll('.rz-hot').forEach(el=>el.classList.remove('rz-hot'))}
 function cursor(point,now=performance.now()){
  if(!point){if(!cursorEl.hidden){cursorEl.hidden=true;resetCursor()}return}
  cursorEl.hidden=false;cursorEl.style.transform='translate('+point[0]+'px,'+point[1]+'px)'
  let target=document.elementFromPoint(point[0],point[1])?.closest('button')
  if(target&&(!root.contains(target)||target.disabled))target=null
  // 패널이 열릴 때 이미 커서 밑에 있던 버튼과 방금 누른 버튼은, 커서가 한 번 벗어났다가 다시 올라와야 눌린다.
  if(fresh){fresh=false;spent=target}
  if(target!==spent)spent=null
  if(target===spent)target=null
  if(target!==hot){hot?.classList.remove('rz-hot');hot=target;since=now;hot?.classList.add('rz-hot')}
  const p=hot?Math.min(1,(now-since)/dwell):0
  cursorEl.style.setProperty('--p',p)
  if(hot&&p>=1){const button=hot;button.classList.remove('rz-hot');hot=null;spent=button;button.click()}
 }
 // 장면이 갑자기 바뀌는 곳에서는 화면을 잠깐 어둡게 한다.
 function fade(change){
  fadeEl.classList.add('on')
  setTimeout(()=>{try{change()}finally{setTimeout(()=>fadeEl.classList.remove('on'),120)}},300)
 }
 return {
  root,card,panel,closePanel,badge,drawCam,hud,dest,pad,guide,progress,auto,idle,mission,prompt,stage,cursor,resetCursor,fade,
  show(on){root.hidden=!on;document.body.classList.toggle('rehab',on)},
  on(map){actions=map},
  get panelOpen(){return !panelEl.hidden},
  top(menu,stop){$$('#rzMenu').hidden=!menu;$$('#rzStop').hidden=!stop}
 }
})()
