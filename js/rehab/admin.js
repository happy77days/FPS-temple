// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 관리자 모드 (치료사용 화면). 모양은 index.html 의 "관리자 모드" CSS.
//   시작 화면의 "관리자 모드" 버튼과, 재활 산책의 "누가 운동하나요?" 화면에서 연다 (rehabAdmin.show). 마우스와 키보드로 쓴다.
//   · 로그인(drawGate): 열 때마다 직원 ID 와 패스워드를 묻는다. 등록된 계정이 없으면 첫 계정을 만든다. 닫으면 로그아웃된다.
//       계정 저장과 패스워드 확인은 js/rehab/staff.js. 로그인한 뒤 "직원 계정"(staffView)에서 계정 추가, 패스워드 바꾸기, 삭제를 한다.
//   · 왼쪽(drawSide): 환자 목록, 새 환자 추가, 전체 백업과 불러오기
//   · 오른쪽(drawMain): 고른 환자의 두 탭
//       기록과 피드백(logView)  최근 세션 요약(tiles), 세션별 추이 그래프(trends, chart)와 같은 값의 표(sessions), 방향별 운동 범위(ranges), 관찰 요약과 환자에게 전할 말(feedback), 세트별 기록 표(table)
//       운동 설정(planView)     마비된 쪽, 난이도, 레벨, 오늘의 미션, 세트당 횟수, 목표 거리 비율, 운동 가능 범위 상한, 보상동작 민감도, 잠금
//   · 버튼은 data-do 이름으로 actions 에서 받는다. 저장과 집계는 js/rehab/records.js 가 한다.
//   거리(cm)는 화면에서 잰 값을 어깨 너비 설정으로 바꾼 추정치다. 화면 안에도 그렇게 적는다.
// ═══════════════════════════════════════════════════════════════
window.rehabAdmin=(()=>{
 const R=rehabRecords,D=rehabData,S=rehabStaff
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const root=document.createElement('div')
 root.id='admin';root.hidden=true
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','관리자 모드')
 root.innerHTML=`<div class="ad-top"><div><h2>관리자 모드</h2><p>치료사용 · 환자별 운동 설정과 기록</p></div><div class="ad-user"><span></span><button data-do="staff">직원 계정</button><button data-do="close">닫기</button></div></div>
<div class="ad-gate"></div>
<div class="ad-body"><div class="ad-side"></div><div class="ad-main"></div></div><div class="ad-tip" hidden></div>`
 document.body.append(root)
 const side=root.querySelector('.ad-side'),main=root.querySelector('.ad-main'),tip=root.querySelector('.ad-tip')
 const gate=root.querySelector('.ad-gate'),body=root.querySelector('.ad-body'),userEl=root.querySelector('.ad-user span'),staffButton=root.querySelector('[data-do=staff]'),closeButton=root.querySelector('[data-do=close]')
 // user: 로그인한 직원 ID (비어 있으면 로그인 화면), view: 'patient' 환자 화면 | 'staff' 직원 계정 화면, busy: 패스워드를 계산하는 중
 let chosen='',tab='log',after=null,flash='',asking=false
 let user='',view='patient',busy=false,askingStaff=''

 // ── 날짜와 숫자 ──
 const two=n=>String(n).padStart(2,'0')
 const clock=iso=>{const d=new Date(iso);return two(d.getHours())+':'+two(d.getMinutes())}
 const day=iso=>{const d=new Date(iso);return (d.getMonth()+1)+'월 '+d.getDate()+'일'}
 const when=iso=>day(iso)+' '+clock(iso)
 const short=iso=>{const d=new Date(iso);return (d.getMonth()+1)+'/'+d.getDate()}
 const pct=v=>v==null?'–':Math.round(100*v)+'%'
 const span=secs=>secs>=60?Math.floor(secs/60)+'분 '+Math.round(secs%60)+'초':Math.round(secs)+'초'
 const sideName={L:'왼쪽',R:'오른쪽'}
 const acts={reach:'닿기',wipe:'닦기',carry:'잡아 옮기기'}
 const hues={forward:'a',side:'b',up:'c'}

 // ── 왼쪽: 환자 목록 ──
 function drawSide(){
  const list=R.list()
  side.innerHTML=`<h3>환자 목록<span>${list.length}명</span></h3>
<div class="ad-people">${list.map(p=>{const t=R.totals(p);return '<button data-do="pick" data-v="'+p.id+'"'+(p.id===chosen&&view==='patient'?' class="on" aria-current="true"':'')+'><b>'+esc(p.name)+'</b><span>'+(t.sessions?'세션 '+t.sessions+'회 · 최근 '+day(t.last):'기록 없음')+'</span></button>'}).join('')||'<p class="ad-empty">아직 등록된 환자가 없습니다.</p>'}</div>
<div class="ad-add"><input name="newName" maxlength="20" autocomplete="off" placeholder="이름 또는 별명" aria-label="새 환자의 이름 또는 별명"><button data-do="add">추가</button></div>
<div class="ad-files"><button data-do="backup"${list.length?'':' disabled'}>전체 백업</button><button data-do="restore">백업 불러오기</button><input type="file" accept=".json,application/json" hidden></div>
<p class="ad-hint">기록은 이 기기의 이 브라우저에만 저장됩니다. 다른 기기로 옮기거나 보관하려면 백업 파일(JSON)을 쓰세요.</p>`
 }

 // ── 오른쪽 ──
 function drawMain(){
  if(view==='staff'){main.innerHTML=staffView();flash='';return}
  const p=R.find(chosen)
  if(!p){
   main.innerHTML=`<div class="ad-blank"><h3>환자를 고르거나 새로 추가하세요</h3>
<p>왼쪽에서 이름을 누르면 운동 설정과 기록이 보입니다. 환자가 재활 산책을 시작할 때 같은 이름을 고르면 기록이 그 이름으로 쌓입니다.</p>${flash?'<p class="ad-flash" role="status">'+flash+'</p>':''}</div>`
   flash='';return
  }
  const t=R.totals(p),pl=R.plan(p)
  main.innerHTML=`<div class="ad-head"><div><h3>${esc(p.name)}</h3><p>등록 ${day(p.created)} · 세션 ${t.sessions}회 · 세트 ${t.sets}개${pl.side?' · 마비된 쪽 '+sideName[pl.side]:''}</p></div>
<div class="ad-tabs" role="tablist">${[['log','기록과 피드백'],['plan','운동 설정']].map(([k,name])=>'<button role="tab" data-do="tab" data-v="'+k+'" aria-selected="'+(tab===k)+'">'+name+'</button>').join('')}</div></div>
${flash?'<p class="ad-flash" role="status">'+flash+'</p>':''}${tab==='plan'?planView(p,pl):logView(p)}`
  flash=''
 }
 // 로그인하기 전에는 로그인 화면만 보이고, 환자 목록과 기록은 화면에 만들지 않는다.
 function draw(){
  gate.hidden=!!user;body.hidden=staffButton.hidden=!user
  userEl.textContent=user?user+' 님':'';closeButton.textContent=user?'로그아웃하고 닫기':'닫기'
  if(!user){side.innerHTML=main.innerHTML='';drawGate();return}
  gate.innerHTML='';drawSide();drawMain()
 }

 // ── 로그인 ──
 // note: 틀렸을 때 보여 줄 말, id: 다시 그릴 때 남겨 둘 직원 ID
 function drawGate(note='',id=''){
  if(!S.usable){
   gate.innerHTML=`<div class="ad-card ad-login"><h3>관리자 모드를 열 수 없습니다</h3><p>이 주소에서는 패스워드를 확인하는 기능을 쓸 수 없습니다. https 주소나 127.0.0.1 로 열어 주세요.</p></div>`
   return
  }
  const first=!S.count
  gate.innerHTML=`<div class="ad-card ad-login"><h3>${first?'관리자 계정 만들기':'직원 로그인'}</h3>
<p>${first?'이 기기에 등록된 직원 계정이 없습니다. 처음 쓸 계정을 만들어 주세요.<br>직원 ID는 띄어쓰기 없이 3~20자, 패스워드는 8자 이상입니다.':'직원 ID와 패스워드를 입력하면 관리자 모드를 쓸 수 있습니다.'}</p>
${field('직원 ID','<input name="staffId" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(id)+'">')}
${field('패스워드','<input type="password" name="staffPw" maxlength="64" autocomplete="'+(first?'new-password':'off')+'">')}
${first?field('패스워드 확인','<input type="password" name="staffPw2" maxlength="64" autocomplete="new-password">'):''}
${note?'<p class="ad-flash" role="alert">'+note+'</p>':''}
<div class="ad-actions"><button class="ad-primary" data-do="${first?'signup':'login'}">${first?'계정 만들고 시작':'로그인'}</button></div>
<p class="ad-hint">${first?'':'패스워드를 잊었으면 다른 직원 계정으로 로그인해 새로 정해 주세요. '}계정은 이 기기의 이 브라우저에만 저장됩니다. 환자나 다른 사람이 이 화면을 열지 못하게 하는 잠금이며, 기기 자체는 치료사가 관리해 주세요.</p></div>`
  gate.querySelector(id?'[name=staffPw]':'[name=staffId]').focus()
 }
 const typed=(scope,name)=>scope.querySelector('[name="'+name+'"]')?.value??''
 function enter(id){user=id.trim();view='patient';flash='';asking=false;askingStaff='';draw();closeButton.focus()}
 // 패스워드 계산은 0.1초쯤 걸린다. 그동안 버튼을 다시 눌러도 한 번만 처리한다.
 async function once(work){if(busy)return;busy=true;try{await work()}finally{busy=false}}
 const login=()=>once(async()=>{
  const id=typed(gate,'staffId'),result=await S.verify(id,typed(gate,'staffPw'))
  if(root.hidden)return
  if(result.ok)enter(id)
  else drawGate(result.wait?'여러 번 틀려서 잠겼습니다. '+result.wait+'초 뒤에 다시 시도해 주세요.':'직원 ID 또는 패스워드가 맞지 않습니다. '+result.left+'번 더 틀리면 30초 동안 잠깁니다.',id.trim())
 })
 const signup=()=>once(async()=>{
  const id=typed(gate,'staffId'),why=S.count?'이미 계정이 있습니다. 로그인해 주세요.':await S.create(id,typed(gate,'staffPw'),typed(gate,'staffPw2'))
  if(root.hidden)return
  if(why)drawGate(why,id.trim());else enter(id)
 })

 // ── 직원 계정 ──
 function staffView(){
  const list=S.list()
  return `<div class="ad-head"><div><h3>직원 계정</h3><p>관리자 모드에 로그인할 수 있는 계정입니다 · 지금 로그인한 계정 ${esc(user)}</p></div><button data-do="staff">환자 화면으로</button></div>
${flash?'<p class="ad-flash" role="status">'+flash+'</p>':''}
<div class="ad-card"><h5>등록된 계정</h5><div class="ad-scroll"><table class="ad-table ad-staff"><thead><tr><th>직원 ID</th><th>만든 날</th><th></th></tr></thead><tbody>
${list.map(a=>'<tr><th>'+esc(a.id)+(a.id===user?' <i>(나)</i>':'')+'</th><td>'+day(a.created)+'</td><td>'+(a.id===user?'':askingStaff===a.id?'<button class="ad-danger" data-do="staffDelYes" data-v="'+esc(a.id)+'">삭제</button> <button data-do="staffDelNo">취소</button>':'<button data-do="staffDel" data-v="'+esc(a.id)+'">삭제</button>')+'</td></tr>').join('')}
</tbody></table></div><p class="ad-hint">로그인한 계정은 지울 수 없습니다. 계정을 지워도 환자 기록은 그대로 남습니다.</p></div>
<div class="ad-card"><h5>새 계정 추가</h5><div class="ad-grid">
${field('직원 ID','<input name="newId" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false">','띄어쓰기 없이 3~20자')}
${field('패스워드','<input type="password" name="newPw" maxlength="64" autocomplete="new-password">','8자 이상')}
${field('패스워드 확인','<input type="password" name="newPw2" maxlength="64" autocomplete="new-password">')}
</div><div class="ad-actions"><button class="ad-primary" data-do="staffAdd">계정 추가</button></div></div>
<div class="ad-card"><h5>패스워드 바꾸기</h5><p>다른 직원이 패스워드를 잊었을 때도 여기서 새로 정해 줄 수 있습니다.</p><div class="ad-grid">
${field('바꿀 계정',choose('pwId',user,list.map(a=>[esc(a.id),esc(a.id)+(a.id===user?' (나)':'')])))}
${field('새 패스워드','<input type="password" name="pwNew" maxlength="64" autocomplete="new-password">','8자 이상')}
${field('새 패스워드 확인','<input type="password" name="pwNew2" maxlength="64" autocomplete="new-password">')}
${field('내 현재 패스워드','<input type="password" name="pwNow" maxlength="64" autocomplete="off">','본인 확인을 위해 로그인한 계정('+esc(user)+')의 패스워드를 입력합니다.')}
</div><div class="ad-actions"><button class="ad-primary" data-do="staffPw">패스워드 바꾸기</button></div></div>`
 }
 const staffAdd=()=>once(async()=>{
  const id=typed(main,'newId').trim(),why=await S.create(id,typed(main,'newPw'),typed(main,'newPw2'))
  if(root.hidden||view!=='staff')return
  flash=why||'직원 계정 ‘'+esc(id)+'’을(를) 추가했습니다.';drawMain()
 })
 const staffPw=()=>once(async()=>{
  const id=typed(main,'pwId'),fresh=typed(main,'pwNew'),again=typed(main,'pwNew2')
  const check=S.rules(id,fresh,again)
  // 먼저 새 패스워드가 규칙에 맞는지 보고, 맞을 때만 본인 확인을 한다 (틀린 횟수를 헛되이 늘리지 않는다).
  let why=check
  if(!why){
   const me=await S.verify(user,typed(main,'pwNow'))
   why=me.ok?await S.setPassword(id,fresh,again):me.wait?'여러 번 틀려서 잠겼습니다. '+me.wait+'초 뒤에 다시 시도해 주세요.':'내 현재 패스워드가 맞지 않습니다.'
  }
  if(root.hidden||view!=='staff')return
  flash=why||'‘'+esc(id)+'’의 패스워드를 바꿨습니다.';drawMain()
 })

 // ── 운동 설정 ──
 const field=(label,control,hint='')=>'<label class="ad-field"><span>'+label+'</span>'+control+(hint?'<small>'+hint+'</small>':'')+'</label>'
 const choose=(name,value,options)=>'<select name="'+name+'">'+options.map(([v,text])=>'<option value="'+v+'"'+(String(value)===String(v)?' selected':'')+'>'+text+'</option>').join('')+'</select>'
 const number=(name,value,min,max,hold,step=1)=>'<input type="number" inputmode="decimal" name="'+name+'" value="'+value+'" min="'+min+'" max="'+max+'" step="'+step+'" placeholder="'+hold+'">'
 function planView(p,pl){
  const free=['','환자 화면에서 고름'],sv=D.severities
  return `<div class="ad-form">
<fieldset><legend>환자</legend><div class="ad-grid">
${field('이름 또는 별명','<input name="name" maxlength="20" autocomplete="off" value="'+esc(p.name)+'">')}
${field('마비된 쪽',choose('side',pl.side,[free,['L','왼쪽'],['R','오른쪽']]),'반대쪽 손이 이동용 손이 됩니다.')}
</div></fieldset>
<fieldset><legend>난이도</legend><div class="ad-grid">
${field('난이도',choose('severity',pl.severity,[free,...Object.entries(sv).map(([k,s])=>[k,s.name+' (목표 '+Math.round(100*s.frac[0])+'~'+Math.round(100*s.frac[2])+'%, 한 방향 '+s.pace+', 휴식 '+s.rest/60+'분)'])]))}
${field('레벨',choose('level',pl.level,[free,...D.levels.map((name,i)=>[i,'레벨 '+(i+1)+' · '+name])]))}
${field('오늘의 미션',choose('mission',pl.mission,[free,...D.missions.map(m=>[m.id,m.id+'. '+m.name+' ('+m.shape+')'])]),'시작할 때 이 미션이 골라져 있습니다.')}
${field('세트당 횟수',number('reps',pl.reps,1,30,'기본값'),'비워 두면 미션 표의 횟수(3~8회)를 씁니다.')}
${field('목표 거리 비율 (%)',number('goal',pl.goal,20,100,'기본값'),'연습에서 편하게 닿은 거리의 몇 %를 목표로 할지 정합니다. 비워 두면 난이도의 값을 씁니다.')}
</div>
<label class="ad-check"><input type="checkbox" name="lock"${pl.lock?' checked':''}><span>환자 화면에서 바꾸지 못하게 잠그기<small>위에서 정한 난이도, 레벨, 마비된 쪽이 환자 화면에 고정됩니다. "환자 화면에서 고름"으로 둔 항목은 잠기지 않습니다.</small></span></label>
</fieldset>
<fieldset><legend>운동 가능 범위</legend>
<p class="ad-hint">처음 자리에서 두 손을 움직이는 거리의 상한입니다. 정해 두면 목표를 이보다 멀리 잡지 않고, 연습에서 넘으면 환자에게 알려 줍니다. 비워 두면 제한하지 않습니다.</p>
<div class="ad-grid">
${field('앞으로 뻗기 상한 (cm)',number('forward',pl.limit.forward,3,80,'제한 없음'))}
${field('옆으로 밀기 · 닦기 상한 (cm)',number('sideways',pl.limit.side,3,80,'제한 없음'))}
${field('위로 올리기 상한 (cm)',number('up',pl.limit.up,3,80,'제한 없음'))}
${field('어깨 너비 (cm)',number('shoulder',pl.shoulder,25,55,'35',.5),'양쪽 어깨 관절 사이의 거리입니다. 화면에서 잰 거리를 cm로 바꾸는 데 씁니다.')}
</div></fieldset>
<fieldset><legend>보상동작 기록</legend><div class="ad-grid">
${field('민감도',choose('sens',pl.sens,[['high','높음 (작은 움직임도 기록)'],['mid','보통'],['low','낮음 (큰 움직임만 기록)']]))}
</div>
<p class="ad-hint">세트를 시작할 때의 자세와 견주어 0.4초 넘게 이어지면 한 번으로 셉니다 (보통 기준).<br>
· 몸통 옆 기울임: 어깨선이 약 8° 넘게 기울어짐. 한쪽 어깨만 올려도 여기에 잡힙니다.<br>
· 어깨 으쓱: 귀와 어깨 사이가 어깨 너비의 10% 넘게 줄어듦.<br>
· 몸통 숙임·이동: 어깨 가운데가 어깨 너비의 25% 넘게 옮겨 가거나, 카메라 쪽으로 다가와 어깨가 13% 넘게 넓어 보임.<br>
웹캠 영상으로 추정한 값이고 환자를 대상으로 검증한 기준이 아닙니다. 직접 관찰한 내용과 함께 보세요.</p>
</fieldset>
<div class="ad-actions"><span>저장한 설정은 이 환자가 다음에 시작할 때부터 적용됩니다.${pl.at?' 마지막 저장 '+when(pl.at)+(pl.by?' · '+esc(pl.by):'')+'.':''}</span><button class="ad-primary" data-do="savePlan">설정 저장</button></div>
<fieldset class="ad-manage"><legend>자료 관리</legend>
<div class="ad-row"><button data-do="csv"${R.totals(p).sets?'':' disabled'}>세트별 기록 내보내기 (CSV)</button>${asking?'<span>기록까지 모두 지워지고 되돌릴 수 없습니다.</span><button class="ad-danger" data-do="delYes">삭제</button><button data-do="delNo">취소</button>':'<button data-do="del">이 환자 삭제</button>'}</div>
</fieldset></div>`
 }

 // ── 기록과 피드백 ──
 function logView(p){
  const list=R.withSets(p)
  if(!p.sessions.length)return `<div class="ad-blank"><h3>아직 기록이 없습니다</h3><p>환자가 재활 산책을 시작할 때 ‘${esc(p.name)}’을(를) 고르고 운동하면 세트마다 기록이 쌓입니다.</p></div>${feedback(p,[])}`
  return (list.length?tiles(p,list)+trends(p,list)+sessions(p,list)+ranges(p,list.at(-1)):'')+feedback(p,R.notes(p))+table(p)
 }
 // 최근 세션의 핵심 숫자 네 개. 아래 줄에 이전 세션 값을 함께 적는다.
 function tiles(p,list){
  const s=list.at(-1),a=R.sum(s),b=list.length>1?R.sum(list.at(-2)):null
  const was=text=>b?' · 이전 '+text:''
  const tile=(label,value,sub)=>'<div class="ad-tile"><span>'+label+'</span><b>'+value+'</b><small>'+sub+'</small></div>'
  const comp=Object.keys(R.kinds).map(k=>R.kinds[k].replace('몸통 ','')+' '+a.comp[k][0]).join(' · ')
  return `<h4>최근 세션<span>${when(s.start)}</span></h4><div class="ad-tiles">
${tile('성공률',pct(a.rate),'시도 '+a.tries+'번 가운데 '+a.reps+'번'+was(pct(b?.rate)))}
${tile('함께 한 횟수',a.reps+' / '+a.total+'회','세트 '+a.sets+'개'+was(b?b.reps+' / '+b.total+'회':''))}
${tile('보상동작',a.compN+'회',comp+was(b?b.compN+'회':''))}
${tile('움직인 시간',span(a.secs),'쉬거나 멈춘 시간 제외'+was(b?span(b.secs):''))}
</div>`
 }
 // 세션별 추이 그래프 두 개 (가장 최근 12세션). 값은 아래 세트별 기록 표에도 있다.
 function trends(p,list){
  const shown=list.slice(-12),sums=shown.map(R.sum),labels=shown.map(s=>short(s.start))
  const rate=[{name:'성공률',hue:'a',values:sums.map(a=>a.rate==null?null:Math.round(100*a.rate))}]
  const range=Object.keys(R.dirs).map(d=>({name:R.dirs[d],hue:hues[d],values:sums.map(a=>a.range[d]?.n?R.cm(a.range[d].max,p):null)})).filter(s=>s.values.some(v=>v!=null))
  const tips=series=>shown.map((s,i)=>when(s.start)+'\n'+series.filter(x=>x.values[i]!=null).map(x=>x.name+' '+x.values[i]+series.unit).join('\n'))
  rate.unit='%';range.unit='cm'
  const peak=Math.max(4,...range.flatMap(s=>s.values.filter(v=>v!=null)))
  const step=[1,2,5,10,20,25,50].find(n=>n*4>=peak)||Math.ceil(peak/4)
  return `<div class="ad-charts">
<div class="ad-card"><h5>성공률 추이</h5><p>세션별로 목표에 닿고 돌아온 시도의 비율 (%)</p>${chart(labels,tips(rate),rate,100,'%','세션별 성공률 추이')}</div>
<div class="ad-card"><h5>운동 범위 추이</h5><p>세션별로 처음 자리에서 가장 멀리 간 거리 (cm, 추정)</p>${range.length?chart(labels,tips(range),range,step*4,'','세션별 방향별 운동 범위 추이')+(range.length>1?'<div class="ad-legend">'+range.map(s=>'<span><i class="ad-key '+s.hue+'"></i>'+s.name+'</span>').join('')+'</div>':'<div class="ad-legend"><span>'+range[0].name+' 방향</span></div>'):'<p class="ad-empty">운동 범위 기록이 없습니다.</p>'}</div>
</div>`
 }
 // 선 그래프 (SVG). series: [{name,hue,values}] 값이 없는 세션은 건너뛰고 잇는다. 세션마다 넓은 칸(ad-col)이 마우스를 받아 값을 보여 준다.
 function chart(labels,tips,series,top,unit,title){
  const W=520,H=196,x0=40,x1=W-16,y0=12,y1=H-28,n=labels.length
  const X=i=>n>1?x0+(x1-x0)*i/(n-1):(x0+x1)/2,Y=v=>y1-(y1-y0)*v/top
  const every=Math.ceil(n/6),band=n>1?(x1-x0)/(n-1):x1-x0
  let out='<svg class="ad-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+title+'">'
  for(let k=0;k<=4;k++){
   const v=top*k/4,y=Y(v).toFixed(1)
   out+='<line class="'+(k?'grid':'axis')+'" x1="'+x0+'" x2="'+x1+'" y1="'+y+'" y2="'+y+'"/><text class="tick" x="'+(x0-7)+'" y="'+y+'" dy=".32em" text-anchor="end">'+v+unit+'</text>'
  }
  labels.forEach((text,i)=>{if(i%every===0||i===n-1&&i%every>every/2)out+='<text class="tick" x="'+X(i).toFixed(1)+'" y="'+(H-9)+'" text-anchor="middle">'+text+'</text>'})
  for(const s of series){
   const d=s.values.map((v,i)=>v==null?'':X(i).toFixed(1)+' '+Y(v).toFixed(1)).filter(Boolean)
   if(d.length>1)out+='<path class="line '+s.hue+'" d="M'+d.join('L')+'"/>'
  }
  for(let i=0;i<n;i++){
   const x=X(i).toFixed(1)
   out+='<g class="ad-col" data-tip="'+esc(tips[i])+'"><rect x="'+(X(i)-band/2).toFixed(1)+'" y="0" width="'+band.toFixed(1)+'" height="'+H+'"/><line class="cross" x1="'+x+'" x2="'+x+'" y1="'+y0+'" y2="'+y1+'"/>'
    +series.map(s=>s.values[i]==null?'':'<circle class="dot '+s.hue+'" cx="'+x+'" cy="'+Y(s.values[i]).toFixed(1)+'" r="4"/>').join('')+'</g>'
  }
  return out+'</svg>'
 }
 // 세션별 요약 표. 위 그래프의 값을 숫자로 다시 보여 준다 (최근 것부터).
 function sessions(p,list){
  const cm=r=>r?.n?R.cm(r.max,p)+'cm':'–'
  return `<div class="ad-card"><h5>세션별 요약</h5><p>그래프에 그린 값입니다. 운동 범위는 그 세션에서 가장 멀리 간 거리(cm, 추정)입니다.</p>
<div class="ad-scroll"><table class="ad-table"><thead><tr><th>세션</th><th>세트</th><th>함께 한 횟수</th><th>성공률</th><th>보상동작</th><th>범위 앞</th><th>범위 옆</th><th>범위 위</th><th>움직인 시간</th></tr></thead><tbody>
${list.slice().reverse().map(s=>{const a=R.sum(s);return '<tr><th>'+when(s.start)+'</th><td>'+a.sets+'개</td><td>'+a.reps+' / '+a.total+'회</td><td>'+pct(a.rate)+'</td><td>'+a.compN+'회</td><td>'+cm(a.range.forward)+'</td><td>'+cm(a.range.side)+'</td><td>'+cm(a.range.up)+'</td><td>'+span(a.secs)+'</td></tr>'}).join('')}
</tbody></table></div></div>`
 }
 // 최근 세션의 방향별 운동 범위와 설정한 상한
 function ranges(p,s){
  const a=R.sum(s),pl=R.plan(p),rows=Object.keys(R.dirs).filter(d=>a.range[d])
  if(!rows.length)return ''
  const cm=v=>v?R.cm(v,p)+'cm':'–'
  return `<div class="ad-card"><h5>방향별 운동 범위 · 최근 세션</h5><p>두 손이 처음 자리에서 움직인 거리 (화면에서 잰 값을 어깨 너비 ${pl.shoulder}cm로 바꾼 추정치)</p>
<div class="ad-scroll"><table class="ad-table"><thead><tr><th>방향</th><th>연습에서 편하게 닿은 거리</th><th>실제 평균</th><th>실제 최대</th><th>설정한 상한</th></tr></thead><tbody>
${rows.map(d=>{const r=a.range[d];return '<tr><th>'+R.dirs[d]+'</th><td>'+cm(r.reach)+'</td><td>'+(r.n?cm(r.sum/r.n):'–')+'</td><td>'+(r.n?cm(r.max):'–')+'</td><td>'+(pl.limit[d]?pl.limit[d]+'cm':'없음')+'</td></tr>'}).join('')}
</tbody></table></div></div>`
 }
 // 관찰 요약(자동)과 환자에게 전할 말
 function feedback(p,lines){
  return `<div class="ad-card ad-feedback"><h5>피드백</h5>
${lines.length?'<p>최근 세션 관찰 요약 (기록으로 자동 작성)</p><ul>'+lines.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ul>':''}
<label class="ad-field"><span>환자에게 전할 말</span><textarea name="note" rows="3" maxlength="400" placeholder="예: 지난번보다 팔이 더 멀리 나갔어요. 어깨에 힘을 빼고 천천히 해 보세요.">${esc(p.note)}</textarea>
<small>저장하면 이 환자의 시작 설정 화면과 오늘의 결과 화면에 ‘치료사 선생님의 한마디’로 보입니다.${p.noteAt?' 마지막 저장 '+when(p.noteAt)+(p.noteBy?' · '+esc(p.noteBy):'')+'.':''}</small></label>
<div class="ad-actions">${lines.length?'<button data-do="useNotes">요약을 아래 칸에 넣기</button>':''}<button class="ad-primary" data-do="saveNote">피드백 저장</button></div></div>`
 }
 // 세트별 기록 표. 세션마다 머리줄을 두고 최근 것부터 보여 준다.
 function table(p){
  const cm=v=>v==null?'–':R.cm(v,p)
  const walk=w=>w?' · 이동용 손 범위 '+[['F','앞'],['L','왼'],['R','오른'],['B','몸 쪽']].map(([k,name])=>name+' '+(w[k]==null?'건너뜀':R.cm(w[k],p)+'cm')).join(' / '):''
  const body=p.sessions.slice().reverse().map(s=>{
   const head='<tr class="ad-session"><th colspan="10">'+when(s.start)+' ~ '+clock(s.end)+(s.side?' · 마비된 쪽 '+sideName[s.side]:'')+' · 방문 '+s.visited.length+'곳'+walk(s.walk)+'</th></tr>'
   if(!s.sets.length)return head+'<tr><td colspan="10" class="ad-none">두 손 미션 기록 없음 (산책만 함)</td></tr>'
   return head+s.sets.map(x=>{
    const tries=Math.max(x.tries||0,x.count),c=k=>x.comp?.[k]?.[0]||0
    const comp=Object.keys(R.kinds).filter(c).map(k=>R.kinds[k]+' '+c(k)+'회').join(', ')||'없음'
    const etc=[['apart','두 손 떨어짐'],['lost','인식 끊김'],['fast','빠름']].filter(([k])=>x[k]).map(([k,name])=>name+' '+x[k]).join(', ')||'–'
    return '<tr><td>'+clock(x.at)+'</td><th>'+esc(D.missions[x.id-1]?.name||x.id)+'</th><td>'+(D.severities[x.severity]?.name||'')+' '+(x.level+1)+'</td><td>'+(acts[x.kind]||'')+' · '+(R.dirs[R.dirOf(x)]||'')+'</td>'
     +'<td>'+x.count+' / '+x.total+(x.complete?'':' <i>도중에 끝냄</i>')+'</td><td>'+(tries?Math.round(100*x.count/tries)+'% <i>('+x.count+'/'+tries+')</i>':'–')+'</td>'
     +'<td>'+cm(x.reach)+' → '+cm(x.goal)+(x.capped?' <i>상한</i>':'')+'</td><td>'+(x.range?cm(x.range.mean)+' / '+cm(x.range.max):'–')+'</td><td>'+comp+'</td><td>'+etc+' · '+span(x.secs||0)+'</td></tr>'
   }).join('')
  }).join('')
  return `<div class="ad-card"><h5>세트별 기록</h5><p>거리는 cm 추정치입니다. 성공률은 목표 거리의 40% 넘게 움직인 시도 가운데 목표에 닿고 돌아온 비율입니다.</p>
<div class="ad-scroll"><table class="ad-table ad-sets"><thead><tr><th>시각</th><th>미션</th><th>난이도·레벨</th><th>동작·방향</th><th>수행 횟수</th><th>성공률</th><th>편한 거리 → 목표</th><th>실제 범위 평균 / 최대</th><th>보상동작</th><th>기타 · 움직인 시간</th></tr></thead><tbody>${body}</tbody></table></div></div>`
 }

 // ── 버튼 ──
 const value=name=>main.querySelector('[name="'+name+'"]')?.value??''
 function download(name,text,type){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type}))
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const stamp=()=>{const d=new Date();return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())}
 const saved=ok=>ok?'저장했습니다.':'이 브라우저에 저장하지 못했습니다. 저장 공간이나 사생활 보호 모드를 확인해 주세요.'
 function addPatient(){
  const input=side.querySelector('[name=newName]'),count=R.list().length,p=R.add(input.value)
  if(!p){input.focus();return}
  // 이미 있는 이름이면 새로 만들지 않고 그 환자를 연다.
  const made=R.list().length>count
  chosen=p.id;view='patient';asking=false;if(made)tab='plan'
  flash=R.failed?saved(false):made?'‘'+esc(p.name)+'’을(를) 추가했습니다. 운동 설정을 확인해 주세요.':'‘'+esc(p.name)+'’은(는) 이미 있는 이름이라 그 환자를 열었습니다.';draw()
 }
 const actions={
  close,login,signup,staffAdd,staffPw,
  staff(){view=view==='staff'?'patient':'staff';flash='';asking=false;askingStaff='';draw();main.scrollTop=0},
  staffDel(b){askingStaff=b.dataset.v;drawMain()},
  staffDelNo(){askingStaff='';drawMain()},
  staffDelYes(b){const id=b.dataset.v;askingStaff='';flash=id!==user&&S.remove(id)?'직원 계정 ‘'+esc(id)+'’을(를) 삭제했습니다.':'계정을 삭제하지 못했습니다.';drawMain()},
  pick(b){chosen=b.dataset.v;view='patient';asking=false;draw();main.scrollTop=0},
  add:addPatient,
  tab(b){tab=b.dataset.v;asking=false;drawMain()},
  savePlan(){
   const p=R.find(chosen);if(!p)return
   const name=value('name').trim(),renamed=name===p.name||R.rename(p.id,name)
   const ok=R.setPlan(p.id,{side:value('side'),severity:value('severity'),level:value('level'),mission:value('mission'),reps:value('reps'),goal:value('goal'),
    limit:{forward:value('forward'),side:value('sideways'),up:value('up')},shoulder:value('shoulder'),sens:value('sens'),lock:main.querySelector('[name=lock]').checked},user)
   flash=!ok?saved(false):renamed?'설정을 저장했습니다.':'설정은 저장했지만 이름은 바꾸지 못했습니다. 비어 있거나 다른 환자가 쓰는 이름입니다.'
   draw()
  },
  saveNote(){flash=R.setNote(chosen,value('note'),user)?(value('note').trim()?'피드백을 저장했습니다. 환자 화면에 보입니다.':'피드백을 지웠습니다.'):saved(false);drawMain()},
  useNotes(){const p=R.find(chosen),box=main.querySelector('[name=note]');if(!p||!box)return;box.value=R.notes(p).join(' ').slice(0,400);box.focus()},
  csv(){const p=R.find(chosen);if(p)download('재활기록_'+p.name.replace(/[\\/:*?"<>|]/g,'_')+'_'+stamp()+'.csv',R.csv(p),'text/csv;charset=utf-8')},
  backup(){download('재활기록_전체백업_'+stamp()+'.json',R.backup(),'application/json')},
  restore(){side.querySelector('input[type=file]').click()},
  del(){asking=true;drawMain()},
  delNo(){asking=false;drawMain()},
  delYes(){const p=R.find(chosen);if(!p)return;R.remove(p.id);asking=false;chosen='';flash='‘'+esc(p.name)+'’의 설정과 기록을 삭제했습니다.';draw()}
 }
 root.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)actions[b.dataset.do]?.(b)})
 root.addEventListener('change',e=>{
  if(e.target.type!=='file'||!e.target.files[0])return
  e.target.files[0].text().then(text=>{
   const n=R.restore(text)
   flash=n<0?'백업 파일을 읽지 못했습니다. 이 화면에서 만든 JSON 파일인지 확인해 주세요.':R.failed?saved(false):'환자 '+n+'명의 자료를 불러왔습니다.'
   draw()
  })
 })
 // 그래프 위에 마우스를 올리면 그 세션의 값을 보여 준다.
 root.addEventListener('pointermove',e=>{
  const col=e.target.closest?.('[data-tip]')
  tip.hidden=!col;if(!col)return
  tip.textContent=col.dataset.tip
  const w=tip.offsetWidth,h=tip.offsetHeight
  tip.style.left=Math.max(8,Math.min(innerWidth-w-8,e.clientX+14))+'px';tip.style.top=Math.max(8,e.clientY-h-12)+'px'
 })
 root.addEventListener('pointerleave',()=>{tip.hidden=true})
 // 열려 있는 동안 키 입력이 게임이나 재활 산책으로 넘어가지 않게 한다. Esc 는 닫기, 새 이름 칸의 Enter 는 추가.
 addEventListener('keydown',e=>{
  if(root.hidden)return
  e.stopImmediatePropagation()
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.key!=='Enter'||e.isComposing)return
  else if(e.target.name==='newName'){e.preventDefault();addPatient()}
  else if(e.target.closest?.('.ad-login')&&e.target.tagName==='INPUT'){e.preventDefault();gate.querySelector('.ad-primary')?.click()}
 },true)

 // done: 닫을 때 부를 함수, pick: 로그인한 뒤 처음에 보여 줄 환자 id. 열 때마다 로그인부터 한다.
 function show(done,pick){
  after=done||null;asking=false;flash='';user='';view='patient';askingStaff=''
  if(R.find(pick))chosen=pick
  else if(!R.find(chosen))chosen=R.last||R.list()[0]?.id||''
  root.hidden=false;draw()
 }
 // 닫으면 로그아웃하고, 화면에 만들어 둔 기록과 입력한 값을 지운다.
 function close(){
  if(root.hidden)return
  root.hidden=true;tip.hidden=true;user=''
  side.innerHTML=main.innerHTML=gate.innerHTML=''
  const done=after;after=null;done?.()
 }
 return {show,close,get open(){return !root.hidden},get user(){return user}}
})()
