// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 전체 진행 (UI 문서 "재활 미션 UI 구현"의 화면 순서)
//   state: patient 누가 운동하는지 고르기 → setup 시작 설정 → calib 기준 재기 → select 미션과 난이도 선택 → walk 한 손 산책
//          → arrive 도착과 두 손 준비 → mission 두 손 미션 → done 세트 완료 → rest 휴식 → return 산책 복귀 → walk …
//   over:  위에 덮는 화면. 'stop' 즉시 멈춤, 'result' 오늘의 결과. 닫으면 원래 state 화면으로 돌아간다.
//   · begin()/end(): 재활 모드 켜기와 끄기 (시작 화면의 "웹캠 재활 산책", 산책 화면의 "웹캠 재활" 버튼)
//   · before(t,dt)/after(t,dt): main.js 의 frame 이 장면 계산 앞뒤에서 부른다
//   · arrive(j)/reached(): 걸어서 도착했을 때 navigation.js 와 법당(7-9-sanctuary.js)이 부른다
//   · 화면: draw○○ 가 패널을 그리고 tick○○ 가 매 프레임 상태를 갱신한다
//   · 기록: save (난이도, 마비된 쪽, 고른 미션과 레벨, 오늘 방문한 장소와 마친 세트). 날짜가 바뀌면 오늘 기록은 비운다.
//       환자마다 따로 저장한다 (js/rehab/records.js). 이름이나 별명을 고르면(enter) 그 환자의 save 와 치료사 설정(plan)을 불러온다.
//       세트를 마치거나 도중에 끝내면 logSet 이 횟수, 시도, 운동 범위, 보상동작을 환자 기록에 남긴다. 관리자 모드(js/rehab/admin.js)에서 본다.
//       치료사 설정의 잠금(plan.lock)이 켜져 있으면 치료사가 정한 난이도, 레벨, 마비된 쪽은 환자 화면에서 바꿀 수 없다 (fixed).
//   기준 자세와 두 손이 닿는 거리는 카메라 위치에 따라 달라지므로 저장하지 않고 접속할 때마다 다시 잰다.
// ═══════════════════════════════════════════════════════════════
window.rehab=(()=>{
 const D=rehabData,W=rehabWalk,U=rehabUI,S=rehabStage,K=rehabTracker,I=rehabIcons,R=rehabRecords
 const fresh=()=>({severity:'mod',side:'L',mission:1,level:0,day:'',visited:[],sets:[]})
 const save=fresh()
 const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
 // 환자의 save 를 불러와 잘못된 값을 고치고, 날짜가 바뀌었으면 오늘 기록을 비운다.
 function load(saved){
  Object.assign(save,fresh(),saved||{})
  if(!D.severities[save.severity])save.severity='mod'
  if(save.side!=='R')save.side='L'
  if(!D.missions[save.mission-1])save.mission=1
  if(![0,1,2].includes(save.level))save.level=0
  if(save.day!==today()||!Array.isArray(save.visited)||!Array.isArray(save.sets)){save.day=today();save.visited=[];save.sets=[]}
 }
 load()
 const store=()=>R.keep(save)
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))

 // queued: 자동 걷기를 눌렀지만 법당을 드나드는 중이라 아직 출발하지 못했다. 나갈 수 있게 되면 이어서 걷는다.
 let on=false,state='off',over='',dest=null,place=null,arriveMode='',auto=false,through=false,sub='',queued=false
 let camState='',camError='',lost=0,found=0,idle=0,joined=0,apart=0,returned=false,restEnd=0,restRang=false,doneAt=0,paused=false,calibDone=0,retryAt=0
 let picked='',whoNote=''
 const healthy=()=>save.side==='L'?'R':'L'
 const handName=()=>healthy()==='R'?'오른손':'왼손'
 const sev=()=>D.severities[save.severity]
 const missionOf=id=>D.missions[id-1]
 const planned=()=>missionOf(save.mission)
 const doneSets=()=>save.sets.filter(s=>s.complete)
 const doneToday=id=>doneSets().some(s=>s.id===id)
 const check='<i class="rz-check">'+I.get('check')+'</i>'
 // pick: 알약 모양 선택 버튼, option: 체크 원과 설명이 붙은 선택 칸
 const pick=(act,value,label,chosen)=>'<button data-act="'+act+'" data-v="'+value+'" class="'+(chosen?'gold':'')+'">'+check+label+'</button>'
 const option=(act,value,label,note,chosen)=>'<button data-act="'+act+'" data-v="'+value+'" class="rz-opt'+(chosen?' chosen':'')+'">'+check+'<strong>'+label+'</strong><span>'+note+'</span></button>'
 const shapeCards=now=>'<div class="rz-shapes'+(now?' pick':'')+'">'+Object.entries(D.shapes).map(([name,s])=>'<div class="'+(name===now?'now':'')+'">'+I.get(name)+'<strong>'+name+'</strong><span>'+s.how+'</span><small>'+s.uses+'</small></div>').join('')+'</div>'
 const escNote='<p class="rz-small">화면의 즉시 멈춤 또는 키보드 Esc로 멈출 수 있어요.</p>'
 // ── 치료사 설정 (관리자 모드에서 환자마다 정한다) ──
 const plan=()=>R.plan()
 // 치료사가 정했고 잠가 둔 값인지 (key: severity, level, side)
 const fixed=key=>{const p=plan();return p.lock&&p[key]!==''}
 // 세트당 횟수: 치료사가 정했으면 그 값, 아니면 미션 표의 값
 const repsOf=(m,severity=save.severity,level=save.level)=>plan().reps||m.reps[severity][level]
 // 두 손 미션에 넘길 설정. 범위 상한(cm)은 어깨 너비로 나눠 몸 기준 단위로 바꾼다.
 function missionOptions(){
  const p=plan(),units=v=>v?v/p.shoulder:0
  return {total:+p.reps||0,frac:p.goal?p.goal/100:0,limit:{forward:units(p.limit.forward),side:units(p.limit.side),up:units(p.limit.up)},sens:{high:.75,mid:1,low:1.35}[p.sens]||1}
 }
 const memo=()=>{const p=R.patient;return p?.note?'<p class="rz-memo"><b>치료사 선생님의 한마디</b>'+esc(p.note)+'</p>':''}
 const setBy='<i class="rz-set">치료사 설정</i>'

 // ── 누가 운동하는지 고르기 ──
 // 이름이나 별명을 고르거나 새로 적는다. 기록은 그 이름으로 쌓이고 관리자 모드에서 본다.
 function drawPatient(){
  const list=R.list(),day=iso=>{const d=new Date(iso);return (d.getMonth()+1)+'월 '+d.getDate()+'일'}
  if(!R.find(picked))picked=''
  U.panel(`<h3>누가 운동하나요?</h3><p class="rz-sub">이름이나 별명을 정하면 운동 기록이 그 이름으로 저장돼요</p>
${list.length?'<div class="rz-people">'+list.map(p=>{const n=p.sessions.length;return '<button data-act="who" data-v="'+p.id+'" class="rz-opt'+(p.id===picked?' chosen':'')+'">'+check+'<strong>'+esc(p.name)+'</strong><span>'+(n?'최근 운동 '+day(p.sessions.at(-1).start)+' · 모두 '+n+'번':'처음이에요')+'</span></button>'}).join('')+'</div>':''}
<div class="rz-new"><input id="rzName" maxlength="20" autocomplete="off" placeholder="${list.length?'새 이름이나 별명':'이름이나 별명 (예: 봄이)'}" aria-label="새 이름이나 별명"><button data-act="add">추가</button></div>
<p class="rz-say">${whoNote}</p>
<p class="rz-small">이름과 기록은 이 기기의 이 브라우저에만 저장되고 다른 곳으로 보내지 않아요. 실명 대신 별명을 써도 돼요.</p>
<div class="rz-actions"><button data-act="quit">일반 산책으로</button><button data-act="admin">관리자 모드</button><button class="gold" data-act="start">시작하기</button></div>`,
  {who(b){picked=b.dataset.v;whoNote='';drawPatient()},add:addPatient,start(){if(typed())addPatient();if(picked)enter(picked);else{whoNote='이름이나 별명을 먼저 정해 주세요.';drawPatient()}},
   admin(){rehabAdmin.show(()=>{if(on&&state==='patient'&&!over)drawPatient()},picked)},quit:end})
  whoNote=''
  if(!list.length)U.card.querySelector('#rzName').focus()
 }
 const typed=()=>U.card.querySelector('#rzName')?.value.trim()||''
 function addPatient(){
  const p=R.add(typed())
  if(p)picked=p.id;else whoNote='이름이나 별명을 적어 주세요.'
  drawPatient()
 }
 // 고른 환자의 기억해 둔 값과 치료사 설정을 불러오고 시작 설정으로 넘어간다.
 function enter(id){
  R.select(id);S.forget();load(R.patient.save)
  const p=plan()
  for(const key of ['side','severity','level','mission'])if(p[key]!=='')save[key]=p[key]
  store();dest=place=null;state='setup';update();show()
 }
 // 세트 기록을 환자 기록에 남긴다. 한 세트에 한 번만 (완료, 도중에 끝내기, 재활 산책 끝내기 가운데 먼저 온 때).
 function logSet(complete){
  const r=S.run;if(!r.on||r.logged)return
  r.logged=true
  const record=S.report()
  if(complete||r.count)save.sets.push({id:r.mission.id,level:r.level,severity:r.severity,count:r.count,total:r.total,complete})
  if(complete||r.count||record.tries)R.log({...record,complete})
  store()
 }
 // 기준 재기에서 잰 건강한 손의 방향별 범위 (화면 위 거리, 어깨 너비 단위). 건너뛴 방향은 null.
 const walkRange=()=>Object.fromEntries(W.order.map(k=>{const v=W.cal.dir[k];return [k,v?+Math.hypot(v[0],v[1]).toFixed(3):null]}))

 // ── 시작 설정 ──
 function openCamera(){
  camState='loading';camError=''
  K.start().then(()=>{camState='ready'},e=>{
   console.warn(e);camState='error'
   const n=e?.name
   camError=n==='NotAllowedError'?'카메라 사용이 막혀 있어요. 주소창의 카메라 권한을 허용한 뒤 다시 켜 주세요.'
    :n==='NotFoundError'||n==='OverconstrainedError'?'연결된 카메라를 찾지 못했어요. 웹캠을 연결한 뒤 다시 켜 주세요.'
    :n==='NotReadableError'?'다른 프로그램이 카메라를 쓰고 있어요. 그 프로그램을 닫고 다시 켜 주세요.'
    :n==='NotSupportedError'?'이 브라우저에서는 카메라를 쓸 수 없어요. 최신 Chrome 이나 Edge 로 열어 주세요.'
    :'동작 인식을 시작하지 못했어요. 새로고침한 뒤 다시 시도해 주세요.'
  }).finally(()=>{if(on&&state==='setup'&&!over)drawSetup()})
 }
 function setupBadge(){
  // 카메라가 준비되면 건강한 손이 화면 안에 잘 들어와 있는지도 알려 준다.
  const hand=K.live?K.pose[healthy()]:null,fit=camState!=='ready'?'':!K.live?'사람이 보이지 않아요':!hand?.ok?handName()+'이 보이지 않아요':hand.edge?handName()+'이 화면 끝에 있어요':''
  U.badge(fit||(camState==='ready'?handName()+'으로 이동합니다':camState==='error'?'카메라 꺼짐':K.camera?'동작 인식 준비 중':'카메라를 켜는 중'),fit||camState==='error'?'warn':camState==='ready'?'ok':'wait')
 }
 function drawSetup(){
  U.panel(`<h3>두 손 재활 산책 준비</h3><p class="rz-sub rz-who"><span>편하게 앉아 내 몸에 맞는 기준을 맞춥니다</span><span>운동하는 분<b>${esc(R.patient.name)}</b></span><button data-act="who">바꾸기</button></p>${memo()}
<div class="rz-two"><div class="rz-form">
<label>난이도 선택</label>${fixed('severity')?'<p class="rz-tile"><strong>'+sev().name+'</strong>'+setBy+'<br>'+sev().help+'</p>':Object.entries(D.severities).map(([k,s])=>option('sev',k,s.name,s.help,save.severity===k)).join('')}
<label>마비된 쪽</label>${fixed('side')?'<p class="rz-tile"><strong>'+(save.side==='L'?'왼쪽':'오른쪽')+'</strong>'+setBy+'</p>':'<div class="rz-pick">'+pick('side','L','왼쪽',save.side==='L')+pick('side','R','오른쪽',save.side==='R')+'</div>'}
<label>${I.get('seat')}시작 자세 안내</label><p class="rz-tile">바퀴 없는 의자에 등 기대기 · 두 발은 바닥에 · 두 팔은 탁자 위에 따로</p>
</div><div><div class="rz-camslot"></div>
<p class="rz-small rz-camnote">상체와 두 손이 화면 안쪽에 넉넉히 보이게 맞춰 주세요. 손이 화면 끝에 걸리면 움직임을 읽지 못해요. 영상은 이 기기 안에서만 쓰고 저장하거나 보내지 않아요.</p></div></div>
${camState==='error'?'<p class="rz-say">'+camError+'</p>':''}
<div class="rz-actions rz-stick"><button data-act="quit">일반 산책으로</button>${camState==='error'?'<button class="gold" data-act="retry">카메라 다시 켜기</button>':'<button class="gold" data-act="calib"'+(camState==='ready'?'':' disabled')+'>기준 자세 측정하기</button>'}</div>`,
  {sev(b){if(fixed('severity'))return;save.severity=b.dataset.v;store();drawSetup()},side(b){if(fixed('side'))return;save.side=b.dataset.v;store();drawSetup()},
   who(){R.close();picked=R.patient.id;state='patient';show()},
   calib(){state='calib';calibDone=0;W.calibStart(healthy());show()},retry:openCamera,quit:end})
  setupBadge()
 }

 // ── 기준 재기 ──
 function drawCalib(){
  U.panel(`<h3>${handName()} 이동 범위 측정</h3><p class="rz-sub">앞으로 밀면 전진, 몸 쪽으로 당기면 후진이에요. 왼쪽과 오른쪽은 거울처럼 화면에 보이는 대로예요.<br>편한 만큼만 움직이면 그 범위에 맞춰 드려요</p>
<div class="rz-two"><div class="rz-camslot"></div><div class="rz-steps">
<ol>${W.order.map((k,i)=>'<li><b>'+(i+1)+'</b>'+W.words[k]+'</li>').join('')}</ol>
<div class="rz-progress"><label></label><i><b></b></i></div></div></div>
<p class="rz-say"></p>
<div class="rz-actions"><button data-act="back">이전</button><button data-act="again">처음부터 다시</button><button data-act="skip">이 방향 건너뛰기</button></div>`,
  {skip(){W.calibSkip()},again(){calibDone=0;W.calibStart(healthy())},back(){state='setup';show()}})
 }
 function tickCalib(hand,dt,t){
  const result=W.calibTick(hand,dt,K.live?K.pose[save.side]:null),step=W.calib.step,name=handName(),card=U.card,n=Math.max(0,Math.min(4,step)),key=W.order[step]
  const note=W.calib.note||(W.calib.edge?'손이 화면 끝에 닿았어요. 화면 안에서 움직이거나 카메라를 조금 멀리 두세요.':'')
  card.querySelectorAll('li').forEach((li,i)=>{li.className=i<step?(W.cal.dir[W.order[i]]?'done':'skipped'):i===step?'now':''})
  card.querySelector('.rz-progress label').textContent=step<0?'편한 자세 확인 중':result==='done'?'측정 완료　4 / 4':'측정 중　'+(n+1)+' / 4'
  card.querySelector('.rz-progress b').style.width=25*n+'%'
  card.querySelector('.rz-say').textContent=result==='lost'?name+'이 보이지 않아요. 화면에 보이게 올려 주세요.'
   :result==='posture'?name+'을 편한 자리에 가만히 놓아주세요. 편한 자세를 2초 확인해요.'
   :result==='done'?'측정을 마쳤어요.'
   :(note?note+' ':'')+name+'을 '+W.words[key]+' '+(key==='F'?'밀었다가':key==='B'?'당겼다가':'옮겼다가')+' 처음 위치 쪽으로 돌아오세요.'
  U.badge(result==='lost'?'손목 인식 대기 중':step<0?'편한 자세 2초 확인 중':'편한 자세 2초 확인 완료',result==='lost'?'warn':step<0?'wait':'ok')
  card.querySelector('[data-act=skip]').disabled=step<0||result==='done'
  if(result!=='done')return
  if(!calibDone){calibDone=t;R.open({side:save.side,walk:walkRange()})}
  else if(t-calibDone>900){calibDone=0;state='select';show()}
 }

 // ── 미션과 난이도 선택 ──
 function drawSelect(){
  const n=doneSets().length
  const reps=m=>plan().reps?plan().reps:m.reps[save.severity].join(' / ')
  U.panel(`<div class="rz-head"><h3>두 손으로 함께 하는 6가지 미션</h3>${fixed('severity')?'<span class="rz-chip fill">'+sev().name+' · 치료사 설정</span>':'<div class="rz-pick">'+pick('sev','mod','중등도',save.severity==='mod')+pick('sev','mild','경도',save.severity==='mild')+'</div>'}</div>
<div class="rz-tabs">${fixed('level')?'<span class="rz-chip">레벨 '+(save.level+1)+' · '+D.levels[save.level]+' · 치료사 설정</span>':D.levels.map((name,i)=>'<button data-act="level" data-v="'+i+'" class="'+(i===save.level?'gold':'')+'"><em>레벨 '+(i+1)+'</em>'+name+'</button>').join('')}</div>
<p class="rz-sec">세 가지 손 모양</p>${shapeCards('')}
<div class="rz-grid">${D.missions.map(m=>'<button data-act="mission" data-v="'+m.id+'" class="rz-mission'+(m.id===save.mission?' chosen':'')+'">'+(doneToday(m.id)?'<i class="rz-tag done">오늘 완료</i>':m.id===1&&!n?'<i class="rz-tag">추천 첫 미션</i>':'')+I.get('m'+m.id)+'<strong>'+m.id+'. '+m.name+'</strong><span class="rz-chip">'+m.shape+'</span><em>'+reps(m)+'회</em></button>').join('')}</div>
<div class="rz-foot"><div><span class="rz-notice">${I.get('clock')}세트 사이 ${sev().rest/60}분 휴식 · 어깨나 팔이 아프면 바로 멈추세요</span><span>오늘의 미션 ${n} / ${Math.max(1,n)}</span></div>
<div class="rz-actions">${dest?'<button data-act="back">돌아가기</button>':''}<button class="gold" data-act="go">선택한 미션으로 이동</button></div></div>`,
  {sev(b){if(fixed('severity'))return;save.severity=b.dataset.v;store();drawSelect()},level(b){if(fixed('level'))return;save.level=+b.dataset.v;store();drawSelect()},
   mission(b){save.mission=+b.dataset.v;store();drawSelect()},go(){stroll(planned())},back(){state='walk';W.release();show()}},{wide:true})
 }

 // ── 한 손 산책 ──
 // 앞으로 밀면 전진, 몸 쪽으로 당기면 후진. 좌우는 거울처럼 보이는 화면 그대로다 (walk.js 의 AXIS).
 const say={F:['앞으로 밀어주세요','손을 되돌리면 멈춰요'],L:['왼쪽으로 옮겨주세요','왼쪽으로 30° 돌아요'],R:['오른쪽으로 옮겨주세요','오른쪽으로 30° 돌아요'],B:['몸 쪽으로 당겨주세요','뒤로 한 구간 이동해요']}
 function stroll(m){
  if(journey)stopWalk()
  if(mode)playExit()
  dest=m;auto=queued=false;through=false;lost=0;sub='';idle=0
  state='walk';W.setDest(m);W.release();W.halt();show()
 }
 // 길 안내 방향에 맞는 다음 조작 (전진, 좌회전, 우회전)
 function suggest(){
  const q=W.nav.guide.find(p=>Math.hypot(p[0]-px,p[1]-pz)>.5);if(!q)return 'F'
  const want=Math.atan2(q[0]-px,pz-q[1]),off=Math.atan2(sin(want-yaw),cos(want-yaw)),key=abs(off)<.5?'F':off>0?'R':'L'
  return W.cal.dir[key]?key:'F'
 }
 // 목적지 가까이 오면 나머지 길은 자동으로 걸어 정해진 자리에 선다.
 function approach(){
  if(performance.now()<retryAt)return
  W.halt();auto=false;visitMission(dest.game)
  if(!journey)retryAt=performance.now()+1500
 }
 // 법당 안은 좁아서 직접 걷지 않고 목탁 앞이나 문 밖까지 걸어간다.
 function indoors(){
  if(sanctuary.busy)return
  if(dest.id===5)sanctuary.goDrum();else{through=true;sanctuary.leave()}
 }
 function toggleAuto(){
  if(!on||state!=='walk'||over)return
  if(journey){stopWalk();auto=queued=false;return}
  if(sub){sub='';lost=0;show()}
  if(sanctuary.busy){queued=!queued;return}
  startAuto()
 }
 // 법당 안에서는 먼저 목탁 앞이나 문 밖으로 가고, 밖에서는 목적지까지 걷는다.
 function startAuto(){
  if(sanctuary.inside){indoors();queued=dest.id!==5;return}
  queued=false;W.halt();visitMission(dest.game);auto=!!journey
 }
 function tickWalk(pose,hand,t,dt){
  const name=handName(),m=dest,pr=W.progress()
  U.dest(m.to,m.short+' 미션 · '+pr.segments+'구간',m.id)
  U.progress('이동 진행　'+pr.now+' / '+pr.segments+' 구간',pr.fraction)
  if(sanctuary.busy){
   U.pad('','');U.idle('');U.auto(queued?'자동 걷기 중지':'자동 걷기',queued);U.badge(name+' 인식 중')
   U.guide('법당을 드나들고 있어요',queued?'이어서 목적지까지 자동으로 걸어가요.':'도착할 때까지 손을 쉬어도 돼요.');return
  }
  if(queued&&!journey){startAuto();if(journey||sanctuary.busy)return}
  if(journey){
   W.survey();U.pad('','');U.idle('');U.badge(name+' 인식 중')
   U.guide(auto?'자동 걷기 중에는 손을 쉬어도 돼요':'거의 다 왔어요. 도착하고 있어요',auto?'멈추려면 자동 걷기 중지나 즉시 멈춤을 눌러요.':'손을 처음 위치에 편히 놓아주세요.')
   U.auto(auto?'자동 걷기 중지':'자동 걷기',auto);return
  }
  auto=false;U.auto('자동 걷기',false)
  if(through&&!sanctuary.active){through=false;W.survey(true);if(W.arriving()){approach();return}}
  // 손목을 놓치면 바로 멈추고, 1초 넘게 안 보이면 안내 화면을 띄운다.
  if(!hand){
   lost+=dt;W.halt();W.release();U.pad('','');U.idle('')
   U.badge('손목 인식 대기 중','warn')
   if(lost>1&&sub!=='lost'){sub='lost';found=0;show()}
   return
  }
  if(sub==='lost'){
   // 다시 보이고 1초 가만히 있으면 그 자리를 처음 위치로 삼는다.
   found=hand.speed<.3?found+dt:0;U.badge(name+' 인식 중','wait')
   if(found>=1){W.reanchor(hand);sub='found';found=t;chime(660);show()}
   return
  }
  if(sub==='found'){U.badge(name+' 인식 완료');if(t-found>2500){sub='';show()}return}
  lost=0;U.badge(name+' 인식 중')
  W.control(hand,dt)
  const c=W.ctl,shown=c.latched||c.preview
  U.pad(shown,c.latched?'active':'preview',c.point)
  if(sanctuary.inside){
   U.idle('');U.guide(name+'을 앞으로 밀어주세요',m.id===5?'목탁 앞까지 걸어가요.':'문을 열고 밖으로 나가요.')
   if(c.fire==='F')indoors()
   return
  }
  if(c.fire&&c.fire!=='F')W.fire(c.fire)
  W.drive(dt);W.survey()
  idle=shown||W.busy()?0:idle+dt
  U.idle(idle>2.5?'이동 정지　·　처음 위치로 돌아왔어요':'',name+'을 '+say[suggest()][0])
  if(W.mv.stuck>1)U.guide('길이 막혔어요','방향을 바꾸거나 자동 걷기를 눌러주세요.')
  else{const key=shown||suggest();U.guide(name+'을 '+say[key][0],say[key][1])}
  if(c.latched==='F'&&W.arriving())approach()
 }
 function drawLost(){
  U.panel(`<h3>손이 보이지 않아 멈췄어요</h3><div class="rz-two"><div class="rz-camslot"></div><div class="rz-left">
<p class="rz-big">${handName()}을 탁자 위 처음 위치에 놓아주세요.</p><p>인식되면 처음 위치를 확인하고 다시 시작합니다.</p>
<button data-act="auto">자동 걷기</button></div></div>${escNote}`,{auto:toggleAuto})
 }
 function drawFound(){
  U.panel(`<h3>${handName()}을 다시 찾았어요</h3><div class="rz-two"><div class="rz-camslot"></div><div class="rz-left">
<p class="rz-big gold">처음 위치 확인 완료</p><p>새 방향을 입력할 때까지 멈춰요.</p>
<button class="gold" data-act="go">산책 계속하기</button></div></div>${escNote}`,{go(){sub='';show()}})
 }

 // ── 도착과 두 손 준비 ──
 // navigation.js 의 approachMission 이 걸어서 도착했을 때 부른다. true 를 돌려주면 기존 미션 시작 대신 재활 화면이 이어받는다.
 function arrive(j){
  if(!on||state!=='walk'||!dest)return false
  auto=false
  // 목탁은 법당 안에 있으므로 계단을 올라 문을 지나 목탁 앞까지 간 뒤(reached) 도착으로 친다.
  if(j.m===9){sanctuary.arrive(9);return true}
  // 문 열기와 일출은 미션을 시작할 때 장면을 바꾼다 (일출은 장면을 켜는 순간부터 해가 뜨기 시작하므로).
  if(j.m!==10&&j.m!==4)startPlay(j.m)
  here(dest);return true
 }
 function reached(){if(on&&state==='walk'&&dest)here(dest);else sanctuary.drum()}
 function here(m){
  if(!save.visited.includes(m.id)){save.visited.push(m.id);store()}
  R.visit(m.id)
  W.setDest(null);W.halt();W.release();auto=queued=false;through=false;sub=''
  place=dest=m;joined=0
  arriveMode=m.id===save.mission&&!doneToday(m.id)?'prep':'visit'
  state='arrive';update();chime(660);show()
 }
 function drawArrive(){
  const m=place,shape=D.shapes[m.shape]
  if(arriveMode==='prep')U.panel(`<h3>${m.at} 도착했어요</h3>
${shapeCards(m.shape)}
<div class="rz-two"><div class="rz-camslot"></div><div class="rz-left">
<p class="rz-big gold">${shape.ask}</p><p>${shape.how}</p>
<p class="rz-small">${m.name}　·　${sev().name} 레벨 ${save.level+1}　·　${repsOf(m)}회</p>
<button class="gold rz-fill" data-act="start">미션 시작하기</button></div></div>
<p class="rz-small">두 손을 모은 채 2초 기다리면 시작해요. 마비된 손부터 움직여 보고 건강한 손으로 필요한 만큼만 도와주세요.</p>
<div class="rz-actions"><button data-act="walk">미션 없이 산책 계속하기</button></div>`,{start:startMission,walk:onward})
  else U.panel(`<h3>${m.at} 도착했어요</h3><p class="rz-big">방문 장소로 기록했어요　${save.visited.length} / 6곳</p>
<p>${doneToday(m.id)?'이곳의 미션 ‘'+m.name+'’은 오늘 한 세트를 마쳤어요.':'오늘 고른 미션은 ‘'+planned().name+'’이고, 이곳의 미션은 ‘'+m.name+'’이에요.'}</p>
<div class="rz-actions"><button data-act="try">${doneToday(m.id)?'한 세트 더 하기':'여기 미션 하기'}</button><button class="gold" data-act="walk">산책 계속하기</button></div>`,
   {try(){arriveMode='prep';joined=0;show()},walk:onward})
 }
 function tickArrive(pose,live,dt){
  if(arriveMode!=='prep'){U.badge(handName()+' 인식 중');return}
  const ok=live&&!!pose.both&&pose.gap<D.shapes[place.shape].gap
  joined=ok?joined+dt:0
  U.badge(ok?'두 손 준비 완료':'두 손 준비 중',ok?'ok':'wait')
  U.card.querySelector('.rz-fill')?.style.setProperty('--p',Math.min(1,joined/2))
  if(joined>=2)startMission()
 }
 // 다음에 갈 곳: 오늘의 미션을 아직 안 했으면 그 장소, 했으면 추천 순서에서 아직 안 가 본 곳
 function nextPlace(){
  const p=planned(),from=place?place.id:0
  if(!doneToday(p.id)&&p!==place)return p
  for(let i=0;i<6;i++){const m=missionOf((from+i)%6+1);if(!save.visited.includes(m.id))return m}
  return missionOf(from%6+1)
 }
 function onward(){stroll(nextPlace())}

 // ── 두 손 미션 ──
 function startMission(){
  if(state!=='arrive')return
  state='mission';paused=false;doneAt=0
  U.closePanel();S.begin(place,save.level,save.severity,missionOptions());show()
 }
 function tickMission(pose,live,t,dt){
  const r=S.run,m=r.mission
  S.tick(pose,live,t,dt,W.cal.tilt,paused)
  U.mission(true,m.name,[D.severities[r.severity].name+' 레벨 '+(r.level+1),'손 모양: '+m.shape],r.count,r.total,m.id)
  const [main,small]=S.words();U.prompt(main,small)
  U.badge(r.why==='lost'?'인식 대기 중':r.why==='apart'?'두 손을 모아주세요':r.phase==='enter'?'잠시 기다려 주세요':'두 손 함께 인식 중',r.why==='lost'?'warn':r.why||r.phase==='enter'?'wait':'ok')
  if(!r.done)return
  if(!doneAt)doneAt=t
  else if(t-doneAt>1100&&S.settled()){
   logSet(true)
   state='done';update();show()
  }
 }
 function drawPause(){
  const r=S.run
  U.panel(`<h3>잠시 쉬고 있어요</h3><p class="rz-big">양팔을 탁자에 받치고 편하게 쉬세요.</p>
<p>함께 한 횟수 ${r.count} / ${r.total}회는 그대로예요. ${r.mission.care}</p>
<div class="rz-actions"><button data-act="quit">세트 끝내고 산책으로</button><button data-act="again">거리 다시 재기</button><button class="gold" data-act="go">이어서 하기</button></div>`,
  {go(){paused=false;S.resume();show()},again(){paused=false;S.resume(true);show()},
   quit(){logSet(false);toReturn()}})
 }

 // ── 세트 완료, 휴식, 산책 복귀 ──
 function drawDone(){
  const r=doneSets().at(-1)
  U.panel(`<h3>${missionOf(r.id).short} 미션을 완료했어요</h3><p class="rz-label">함께 한 횟수</p><p class="rz-huge">${r.count} / ${r.total}회</p>
<p>${D.severities[r.severity].name} 레벨 ${r.level+1} 한 세트 완료</p>
<div class="rz-actions"><button data-act="result">오늘의 결과</button><button class="gold" data-act="rest">쉬기</button></div>`,
  {result:showResults,rest(){state='rest';restEnd=performance.now()+1000*sev().rest;restRang=false;show()}})
 }
 function drawRest(){
  U.panel(`<h3>편하게 쉬세요</h3><p class="rz-big">양팔을 탁자에 받치고 쉬어주세요.</p><p class="rz-huge rz-clock"></p><p class="rz-note"></p>
<div class="rz-actions"><button data-act="result">오늘의 결과</button><button class="gold" data-act="walk">산책으로 돌아가기</button></div>`,{result:showResults,walk:toReturn})
  tickRest()
 }
 // 휴식이 끝나도 자동으로 운동을 시작하지 않는다.
 function tickRest(){
  const left=Math.max(0,Math.ceil((restEnd-performance.now())/1000)),clock=U.card.querySelector('.rz-clock')
  if(!left&&!restRang){restRang=true;chime(660)}
  if(!clock)return
  clock.textContent=String(Math.floor(left/60)).padStart(2,'0')+' : '+String(left%60).padStart(2,'0')
  U.card.querySelector('.rz-note').textContent=left?sev().name+' 세트 사이 휴식 / 더 쉬어도 괜찮아요.':'쉬는 시간이 끝났어요. 더 쉬어도 괜찮아요.'
 }
 function toReturn(){
  S.exit();if(mode)playExit()
  state='return';apart=0;returned=false;paused=false;show()
 }
 function drawReturn(){
  U.panel(`<h3>다시 한 손으로 산책하기</h3><div class="rz-two"><div class="rz-camslot"></div><div class="rz-left">
<p class="rz-big gold">두 손을 따로 놓아주세요</p><p>마비된 팔은 탁자에 편히 받쳐주세요.</p>
<button class="gold" data-act="walk">산책 계속하기</button></div></div>${escNote}
<div class="rz-actions"><button data-act="result">오늘의 결과</button></div>`,{walk:onward,result:showResults})
 }
 // 두 손을 떼고 건강한 손이 1초 가만히 있으면 그 자리를 산책의 처음 위치로 다시 잡는다.
 function tickReturn(pose,hand,dt){
  if(!returned){
   apart=hand&&pose.gap>.75&&hand.speed<.3?apart+dt:0
   if(apart>=1){returned=true;W.reanchor(hand);W.anchorCursor(null);chime(660)}
  }
  U.badge(handName()+(returned?' 인식 완료':' 인식 중'),returned?'ok':'wait')
 }

 // ── 즉시 멈춤과 오늘의 결과 ──
 function stop(){
  if(!on||over==='stop')return
  over='stop';if(journey)stopWalk();auto=queued=false;W.halt();W.release();show()
 }
 function resume(){
  over='';W.release()
  if(state==='walk'){sub='';lost=0}
  if(state==='mission'&&!paused)S.resume()
  show()
 }
 function drawStop(){
  U.panel(`<h3>즉시 멈춤</h3><p class="rz-big">모든 움직임을 멈췄어요.</p>
<ul class="rz-list">${D.stopWhen.map(line=>'<li>'+line+'</li>').join('')}</ul>
<div class="rz-actions"><button data-act="end">재활 산책 끝내기</button><button data-act="result">오늘의 결과</button><button class="gold" data-act="go">계속하기</button></div>`,
  {go:resume,result(){over='result';show()},end})
 }
 function showResults(){
  if(!on)return
  over='result';if(journey)stopWalk();auto=false;W.halt();W.release();show()
 }
 function drawResult(){
  const sets=doneSets(),last=sets.at(-1),p=planned(),n=sets.length
  const label=s=>missionOf(s.id).name+'　　'+D.severities[s.severity].name+' / 레벨 '+(s.level+1)
  U.panel(`<h3>오늘의 재활 기록</h3><p class="rz-big">${last?label(last):label({id:p.id,severity:save.severity,level:save.level})}</p>
<div class="rz-stats"><div><label>방문 장소</label><b>${save.visited.length} / 6곳</b></div><div><label>오늘의 미션</label><b>${n} / ${Math.max(1,n)}개</b></div>
<div><label>함께 한 횟수</label><b>${last?last.count+' / '+last.total:'0 / '+repsOf(p)}회</b></div></div>
${n>1?'<p class="rz-small">'+sets.map(s=>label(s)+'　'+s.count+' / '+s.total+'회').join('<br>')+'</p>':''}
<p>${n?'오늘 계획한 미션을 모두 마쳤어요.':'오늘의 미션이 아직 남아 있어요.'}</p>
${memo()}<p class="rz-small">‘함께 한 횟수’는 두 손이 함께 움직인 횟수예요. 스스로 움직인 정도는 보호자나 치료사가 확인해 주세요.${R.patient?' 오늘 기록은 ‘'+esc(R.patient.name)+'’ 이름으로 저장했어요.':''}</p>
<div class="rz-actions"><button data-act="back">돌아가기</button><button class="gold" data-act="end">산책 끝내기</button></div>`,{back:resume,end})
 }

 // ── 켜기, 끄기, 화면 전환 ──
 function begin(){
  if(on)return
  if(sanctuary.active){msg('법당에서 나온 뒤에 시작해 주세요');return}
  if(dlg.open)dlg.close()
  if(mode)playExit()
  stopWalk()
  on=true;over='';state='patient';dest=place=null
  R.select('');load();picked=R.last;whoNote=''
  camState=K.ready&&K.camera?'ready':''
  U.show(true);update();show()
  if(camState!=='ready')openCamera()
 }
 function end(){
  if(!on)return
  // 하던 세트가 있으면 여기까지의 기록을 남기고 세션을 닫는다.
  if(S.run.on&&!S.run.logged)logSet(S.run.done)
  R.close()
  S.exit();if(mode)playExit();if(journey)stopWalk()
  W.setDest(null);W.halt();W.release();K.stop()
  on=false;state='off';over='';dest=place=null
  U.closePanel();U.stage(null);U.show(false);update();msg('재활 산책을 마쳤어요. 수고하셨습니다')
 }
 function show(){
  if(!on)return
  U.hud(state==='walk');if(state!=='mission')U.mission(false)
  U.top(state==='walk'&&!over&&!sub,true)
  W.anchorCursor(null)
  if(over==='stop')return drawStop()
  if(over==='result')return drawResult()
  ;({patient:drawPatient,setup:drawSetup,calib:drawCalib,select:drawSelect,arrive:drawArrive,done:drawDone,rest:drawRest,return:drawReturn,
   walk(){sub==='lost'?drawLost():sub==='found'?drawFound():U.closePanel()},
   mission(){paused?drawPause():U.closePanel()}})[state]?.()
 }
 // 메뉴에서는 건강한 손으로 커서를 옮긴다. 두 손을 모으고 있는 동안에는 커서를 쓰지 않는다.
 function pointer(pose,hand,dt){
  const allowed=U.panelOpen&&W.calibrated()&&(over||state==='select'||state==='done'||state==='rest'||state==='arrive'||state==='return'&&returned||state==='mission'&&paused)
  if(!allowed||!hand||pose.gap<.7){W.anchorCursor(null);U.cursor(null);return}
  U.cursor(W.cursorPoint(hand,U.card.getBoundingClientRect(),dt))
 }
 function before(t,dt){
  if(!on)return
  K.tick(t)
  const pose=K.pose,live=K.live,hand=live&&pose[healthy()]?.ok?pose[healthy()]:null
  const seen=()=>U.badge(hand?handName()+' 인식 중':'손목 인식 대기 중',hand?'ok':'warn')
  if(over){if(S.run.on)S.tick(pose,live,t,dt,W.cal.tilt,true);if(W.calibrated())seen()}
  else if(state==='patient')U.badge(camState==='ready'?'카메라 준비 완료':camState==='error'?'카메라 꺼짐':'카메라 준비 중',camState==='ready'?'ok':camState==='error'?'warn':'wait')
  else if(state==='setup')setupBadge()
  else if(state==='calib')tickCalib(hand,dt,t)
  else if(state==='select')seen()
  else if(state==='walk')tickWalk(pose,hand,t,dt)
  else if(state==='arrive')tickArrive(pose,live,dt)
  else if(state==='mission')tickMission(pose,live,t,dt)
  else if(state==='done'||state==='rest'){S.tick(pose,live,t,dt,W.cal.tilt,true);seen();if(state==='rest')tickRest()}
  else if(state==='return')tickReturn(pose,hand,dt)
  pointer(pose,hand,dt)
 }
 function after(t){
  if(!on)return
  if(state==='walk'&&!over)W.drawGuide(t)
  S.frame()
  U.drawCam(!over&&(state==='mission'&&!paused||state==='arrive'&&arriveMode==='prep')?'both':healthy())
 }
 U.on({
  stop,
  menu(){if(state!=='walk'||over)return;if(journey)stopWalk();auto=false;W.halt();state='select';show()},
  other(){if(state==='walk'&&!over&&!sanctuary.busy)stroll(missionOf(dest.id%6+1))},
  auto:toggleAuto,
  pause(){if(state==='mission'&&!over&&!S.run.done){paused=true;show()}}
 })
 // Esc 는 어디서나 즉시 멈춤이다. 재활 모드에서는 기존 게임의 단축키(방향키, E, Space 등)를 끈다.
 document.addEventListener('keydown',e=>{
  if(!on)return
  if(e.key==='Escape'){e.preventDefault();stop()}
  // 이름을 적고 Enter 를 누르면 추가한다.
  if(e.key==='Enter'&&e.target.id==='rzName'&&!e.isComposing){e.preventDefault();addPatient()}
  e.stopImmediatePropagation()
 },true)
 // 창을 닫거나 다른 곳으로 옮겨 갈 때 하던 세트의 기록을 남긴다.
 addEventListener('pagehide',()=>{if(!on)return;if(S.run.on&&!S.run.logged)logSet(S.run.done);R.close()})
 // 미니맵에 그릴 여섯 장소 (hud.js 의 drawmap 이 쓴다)
 const spots={1:[4.7,-5.7],2:[-3.47,2],3:[0,-1.65],4:[-2,-6.3],5:[-2,-10],6:[9,7.65]}
 return {
  get on(){return on},get state(){return state},get over(){return over},get sub(){return sub},get save(){return save},get dest(){return dest},get paused(){return paused},get patient(){return R.patient},
  begin,end,stop,resume,before,after,arrive,reached,showResults,
  logText:()=>'산책 기록 <b>'+save.visited.length+' / 6</b>',
  mapMarks:()=>D.missions.map(m=>({x:spots[m.id][0],z:spots[m.id][1],label:m.id,done:save.visited.includes(m.id),hot:dest===m&&state==='walk'})),
  mapKey:()=>save.visited.join()+'|'+(dest?dest.id:0)+state,
  get guide(){return W.nav.guide}
 }
})()
