// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 환자별 기록 저장소 (관리자 모드 js/rehab/admin.js 와 진행 js/rehab/flow.js 가 함께 쓴다)
//   localStorage 의 KEY 한 곳에 모든 환자를 저장한다. 서버로 보내지 않으므로 이 기기의 이 브라우저에서만 보인다.
//   · 환자: {id, name, created, plan, note, noteAt, save, sessions}
//       plan   치료사가 정한 운동 설정 (blank 가 기본값). 빈 문자열은 "정하지 않음"이다.
//                side 마비된 쪽, severity 난이도, level 레벨(0~2), mission 오늘의 미션, reps 세트당 횟수, goal 목표 거리 비율(%),
//                limit 운동 가능 범위 상한(cm, 앞·옆·위), shoulder 어깨 너비(cm, 거리 추정에 쓴다), sens 보상동작 민감도, lock 환자 화면에서 못 바꾸게
//       note   환자에게 전할 말 (환자의 시작 설정과 결과 화면에 보인다)
//       plan.by · plan.at, noteBy · noteAt  마지막으로 저장한 직원 ID 와 시각 (관리자 모드에 로그인한 계정, js/rehab/staff.js)
//       save   환자 화면이 기억하는 값 (난이도, 마비된 쪽, 고른 미션, 오늘 방문한 곳과 마친 세트). flow.js 의 save 그대로다.
//       sessions 재활 산책 한 번이 한 세션. {id, start, end, side, walk, visited, sets}
//                walk 는 기준 재기에서 잰 건강한 손의 방향별 범위, sets 는 두 손 미션 세트별 기록 (js/rehab/stages.js 의 report)
//   · 거리는 모두 "어깨 너비 = 1" 단위로 저장하고, 볼 때 plan.shoulder 를 곱해 cm 로 바꾼다 (cm).
//     영상 위의 거리라 카메라 위치에 따라 달라지는 추정치다. 같은 카메라 배치에서의 변화를 보는 데 쓴다.
//   · select(), open(), visit(), log(), close(): 진행 중인 세션에 기록한다. 세트가 끝날 때마다 바로 저장한다.
//   · sum(), totals(), notes(): 관리자 화면에 보여 줄 집계와 관찰 요약
//   · csv(), backup(), restore(): 내보내기와 불러오기
// ═══════════════════════════════════════════════════════════════
const rehabRecords=(()=>{
 const KEY='FPS-temple:rehab:patients:v1'
 const blank={side:'',severity:'',level:'',mission:'',reps:'',goal:'',limit:{forward:'',side:'',up:''},shoulder:35,sens:'mid',lock:false}
 const db={last:'',patients:[]}
 let current='',live=null,failed=false
 const tidy=p=>{
  if(!p||typeof p.id!=='string'||typeof p.name!=='string')return null
  p.sessions=(Array.isArray(p.sessions)?p.sessions:[]).filter(s=>s&&Array.isArray(s.sets))
  for(const s of p.sessions)s.visited=Array.isArray(s.visited)?s.visited:[]
  return p
 }
 try{
  const saved=JSON.parse(localStorage.getItem(KEY)||'null')
  if(saved&&Array.isArray(saved.patients)){db.patients=saved.patients.map(tidy).filter(Boolean);db.last=saved.last||''}
 }catch{}
 const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(db));failed=false}catch{failed=true}return !failed}
 const now=()=>new Date().toISOString()
 let serial=0
 const uid=prefix=>prefix+Date.now().toString(36)+(serial++).toString(36)
 const find=id=>db.patients.find(p=>p.id===id)||null
 const clean=name=>String(name??'').replace(/\s+/g,' ').trim().slice(0,20)

 // ── 환자 ──
 function add(name){
  name=clean(name);if(!name)return null
  let p=db.patients.find(q=>q.name===name)
  if(!p){p={id:uid('p'),name,created:now(),plan:null,note:'',noteAt:'',save:null,sessions:[]};db.patients.push(p);persist()}
  return p
 }
 function rename(id,name){
  const p=find(id);name=clean(name)
  if(!p||!name||db.patients.some(q=>q!==p&&q.name===name))return false
  p.name=name;persist();return true
 }
 function remove(id){
  db.patients=db.patients.filter(p=>p.id!==id)
  if(db.last===id)db.last=''
  if(current===id){current='';live=null}
  persist()
 }
 function select(id){current=find(id)?id:'';live=null;if(current){db.last=current;persist()}}
 const planOf=p=>({...blank,...(p?.plan||{}),limit:{...blank.limit,...(p?.plan?.limit||{})}})
 // 폼에서 온 값을 범위 안의 숫자로 맞춘다. 비어 있거나 숫자가 아니면 "정하지 않음".
 function setPlan(id,raw,by=''){
  const p=find(id);if(!p)return false
  const num=(v,lo,hi,whole)=>{if(v===''||v==null)return '';const n=whole?Math.round(+v):+v;return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):''}
  const pick=(v,list)=>list.includes(v)?v:''
  const limit=raw.limit||{}
  p.plan={
   side:pick(raw.side,['L','R']),severity:pick(raw.severity,['mod','mild']),
   level:num(raw.level,0,2,true),mission:num(raw.mission,1,6,true),
   reps:num(raw.reps,1,30,true),goal:num(raw.goal,20,100,true),
   limit:{forward:num(limit.forward,3,80),side:num(limit.side,3,80),up:num(limit.up,3,80)},
   shoulder:num(raw.shoulder,25,55)||blank.shoulder,sens:pick(raw.sens,['high','mid','low'])||'mid',lock:!!raw.lock,by:String(by),at:now()
  }
  return persist()
 }
 function setNote(id,text,by=''){
  const p=find(id);if(!p)return false
  p.note=String(text??'').trim().slice(0,400);p.noteAt=p.note?now():'';p.noteBy=p.note?String(by):''
  return persist()
 }
 function keep(save){const p=find(current);if(!p)return;p.save=JSON.parse(JSON.stringify(save));persist()}

 // ── 진행 중인 세션 ──
 // 기준 재기를 마치면 세션을 만든다. 같은 산책에서 다시 재면 범위만 고친다.
 function open(info){
  const p=find(current);if(!p)return
  if(!live){live={id:uid('s'),start:now(),end:now(),side:info.side,walk:info.walk,visited:[],sets:[]};p.sessions.push(live)}
  else Object.assign(live,info,{end:now()})
  persist()
 }
 function visit(id){if(live&&!live.visited.includes(id)){live.visited.push(id);live.end=now();persist()}}
 function log(set){
  if(!find(current))return
  if(!live)open({side:'',walk:null})
  live.sets.push({at:now(),...set});live.end=now();persist()
 }
 function close(){if(live){live.end=now();persist()}live=null}

 // ── 집계 ──
 const kinds={lean:'몸통 옆 기울임',hike:'어깨 으쓱',shift:'몸통 숙임·이동'}
 const dirs={forward:'앞',side:'옆',up:'위'}
 const dirOf=set=>set.dir==='wipe'?'side':set.dir
 const cm=(units,p)=>units==null?null:Math.round(units*planOf(p).shoulder)
 const tried=set=>Math.max(set.tries||0,set.count||0)
 // 세션 하나: 횟수, 시도, 성공률(0~1), 움직인 시간, 보상동작 횟수, 방향별 운동 범위(어깨 너비 단위)
 function sum(session){
  const out={sets:session.sets.length,reps:0,total:0,tries:0,secs:0,fast:0,apart:0,lost:0,comp:{lean:[0,0],hike:[0,0],shift:[0,0]},compN:0,range:{}}
  for(const s of session.sets){
   out.reps+=s.count;out.total+=s.total;out.tries+=tried(s);out.secs+=s.secs||0
   out.fast+=s.fast||0;out.apart+=s.apart||0;out.lost+=s.lost||0
   for(const k in out.comp){const c=s.comp?.[k]||[0,0];out.comp[k][0]+=c[0];out.comp[k][1]+=c[1];out.compN+=c[0]}
   if(s.range||s.reach!=null){
    const r=out.range[dirOf(s)]||={max:0,sum:0,n:0,reach:0}
    if(s.range){r.max=Math.max(r.max,s.range.max);r.sum+=s.range.mean;r.n++}
    r.reach=Math.max(r.reach,s.reach||0)
   }
  }
  out.rate=out.tries?out.reps/out.tries:null
  return out
 }
 const withSets=p=>p.sessions.filter(s=>s.sets.length)
 function totals(p){
  const used=p.sessions,last=used.at(-1)
  return {sessions:used.length,sets:used.reduce((n,s)=>n+s.sets.length,0),last:last?last.start:''}
 }
 // 관찰 요약: 가장 최근 세션을 그 앞 세션과 견줘 문장으로 만든다. 치료사가 고쳐서 환자에게 전할 말로 쓸 수 있다.
 function notes(p){
  const list=withSets(p),s=list.at(-1);if(!s)return []
  const a=sum(s),b=list.length>1?sum(list.at(-2)):null,lines=[]
  const pct=v=>Math.round(100*v)
  lines.push('두 손 미션 '+a.sets+'세트, 함께 한 횟수 '+a.reps+' / '+a.total+'회'+(a.rate!=null?', 성공률 '+pct(a.rate)+'%'+(b&&b.rate!=null?' (이전 세션 '+pct(b.rate)+'%)':''):'')+'.')
  for(const d in dirs){
   const r=a.range[d];if(!r||!r.n)continue
   const was=b?.range[d],diff=was&&was.n?cm(r.max,p)-cm(was.max,p):null
   lines.push(dirs[d]+' 방향 운동 범위는 최대 약 '+cm(r.max,p)+'cm'+(diff==null?'':diff?' (이전 세션보다 '+(diff>0?'+':'')+diff+'cm)':' (이전 세션과 같음)')+'.')
  }
  const comp=Object.keys(kinds).filter(k=>a.comp[k][0]).map(k=>kinds[k]+' '+a.comp[k][0]+'회(약 '+Math.max(1,Math.round(a.comp[k][1]))+'초)')
  lines.push(comp.length?'보상동작으로 보이는 움직임: '+comp.join(', ')+'.':'보상동작으로 보이는 움직임은 기록되지 않았습니다.')
  if(a.fast)lines.push('한 방향을 1.2초 안에 빠르게 움직인 횟수 '+a.fast+'회.')
  if(a.apart)lines.push('두 손이 떨어져 잠시 멈춘 횟수 '+a.apart+'회.')
  if(a.rate!=null&&a.rate<.6)lines.push('목표에 닿지 못하고 돌아온 시도가 많습니다. 목표 거리 비율이나 범위 상한을 낮출지 검토해 보세요.')
  else if(a.rate!=null&&a.rate>=.9&&!a.compN&&a.reps>=a.total)lines.push('모든 세트를 보상동작 기록 없이 마쳤습니다. 레벨이나 횟수를 올릴 수 있는지 검토해 보세요.')
  return lines
 }

 // ── 내보내기와 불러오기 ──
 function csv(p){
  const head=['환자','세션 시작','세트 끝난 시각','미션','난이도','레벨','동작','방향','수행 횟수','목표 횟수','세트 완료','시도 횟수','성공률(%)',
   '편하게 닿은 거리(cm 추정)','목표 거리(cm 추정)','범위 상한 적용','운동 범위 평균(cm 추정)','운동 범위 최대(cm 추정)',
   '몸통 옆 기울임(회)','몸통 옆 기울임(초)','어깨 으쓱(회)','어깨 으쓱(초)','몸통 숙임·이동(회)','몸통 숙임·이동(초)',
   '두 손 떨어짐(회)','인식 끊김(회)','빠른 움직임(회)','움직인 시간(초)','어깨 너비 설정(cm)']
  const rows=[head],local=iso=>iso?new Date(iso).toLocaleString('ko-KR',{hour12:false}):''
  const acts={reach:'닿기',wipe:'닦기',carry:'잡아 옮기기'}
  for(const s of p.sessions)for(const x of s.sets){
   const c=k=>x.comp?.[k]||[0,0],t=tried(x)
   rows.push([p.name,local(s.start),local(x.at),rehabData.missions[x.id-1]?.name||x.id,rehabData.severities[x.severity]?.name||x.severity,x.level+1,acts[x.kind]||x.kind,dirs[dirOf(x)]||x.dir,
    x.count,x.total,x.complete?'예':'아니오',t,t?Math.round(100*x.count/t):'',cm(x.reach,p)??'',cm(x.goal,p)??'',x.capped?'예':'',
    x.range?cm(x.range.mean,p):'',x.range?cm(x.range.max,p):'',
    c('lean')[0],c('lean')[1].toFixed(1),c('hike')[0],c('hike')[1].toFixed(1),c('shift')[0],c('shift')[1].toFixed(1),
    x.apart||0,x.lost||0,x.fast||0,x.secs||0,planOf(p).shoulder])
  }
  // 엑셀이 한글을 깨뜨리지 않게 BOM 을 붙인다.
  return '\ufeff'+rows.map(r=>r.map(v=>{v=String(v??'');return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(',')).join('\r\n')
 }
 const backup=()=>JSON.stringify({app:'FPS-temple rehab',version:1,exported:now(),patients:db.patients},null,1)
 // 백업 파일의 환자를 합친다. 같은 id 는 파일의 것으로 바꾸고, 새 id 는 더한다. 반환: 불러온 환자 수 (형식이 다르면 -1)
 function restore(text){
  let data;try{data=JSON.parse(text)}catch{return -1}
  if(!data||!Array.isArray(data.patients))return -1
  const incoming=data.patients.map(tidy).filter(Boolean)
  for(const p of incoming){const i=db.patients.findIndex(q=>q.id===p.id);if(i<0)db.patients.push(p);else db.patients[i]=p}
  // 진행 중인 세션이 바뀐 환자 객체를 가리키지 않게 끊는다.
  live=null
  persist();return incoming.length
 }
 return {
  list:()=>db.patients.slice(),find,add,rename,remove,select,
  get patient(){return find(current)},get last(){return find(db.last)?db.last:''},get failed(){return failed},
  plan:p=>planOf(p===undefined?find(current):p),setPlan,setNote,keep,open,visit,log,close,
  kinds,dirs,dirOf,cm,sum,totals,withSets,notes,csv,backup,restore
 }
})()
