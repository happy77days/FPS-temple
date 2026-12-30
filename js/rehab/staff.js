// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 직원 계정 (관리자 모드 js/rehab/admin.js 의 로그인에 쓴다)
//   서버가 없는 정적 페이지라 계정도 이 기기의 이 브라우저(localStorage 의 KEY)에만 저장한다.
//   패스워드는 저장하지 않고 PBKDF2-SHA256(계정마다 다른 salt, ITER 번 반복)으로 만든 값만 둔다.
//   환자나 다른 사람이 관리자 화면을 열지 못하게 하는 잠금이다. 환자 기록 자체는 암호화하지 않으므로
//   브라우저 개발자 도구를 쓸 줄 아는 사람까지 막지는 못한다. 기기를 치료사가 관리해야 한다.
//   · usable: 패스워드 계산(crypto.subtle)을 쓸 수 있는 주소인지. https 나 127.0.0.1 에서만 된다 (카메라와 같다).
//   · rules(id, password, again): 규칙에 맞으면 '', 아니면 보여 줄 까닭. ID 는 띄어쓰기 없이 3~20자, 패스워드는 8자 이상.
//   · create(), verify(), setPassword(), remove(): 계정 만들기, 로그인 확인, 패스워드 바꾸기, 지우기 (마지막 계정은 지우지 못한다)
//   · verify 는 MAX_FAILS 번 이어서 틀리면 LOCK 동안 받지 않는다. 틀린 횟수도 저장하므로 새로고침해도 풀리지 않는다.
//   패스워드를 모두 잊었으면 개발자 도구에서 localStorage.removeItem('FPS-temple:rehab:staff:v1') 로 계정만 지우고 새로 만든다 (환자 기록은 다른 키라 남는다).
// ═══════════════════════════════════════════════════════════════
const rehabStaff=(()=>{
 const KEY='FPS-temple:rehab:staff:v1',ITER=150000,MAX_FAILS=5,LOCK=30000
 const db={accounts:[],fails:0,until:0}
 try{
  const saved=JSON.parse(localStorage.getItem(KEY)||'null')
  if(saved&&Array.isArray(saved.accounts)){
   db.accounts=saved.accounts.filter(a=>a&&typeof a.id==='string'&&typeof a.salt==='string'&&typeof a.hash==='string')
   db.fails=+saved.fails||0;db.until=+saved.until||0
  }
 }catch{}
 const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch{return false}}
 const usable=!!(window.crypto&&crypto.subtle)
 const hex=bytes=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')
 const unhex=text=>new Uint8Array((text.match(/../g)||[]).map(h=>parseInt(h,16)))
 async function digest(password,salt,iterations){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits'])
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations},key,256))
 }
 const clean=id=>String(id??'').trim()
 const find=id=>db.accounts.find(a=>a.id===clean(id))||null
 function rules(id,password,again){
  id=clean(id)
  if(!/^\S{3,20}$/.test(id))return '직원 ID는 띄어쓰기 없이 3~20자로 정해 주세요.'
  return passwordRules(password,again)
 }
 function passwordRules(password,again){
  if(String(password??'').length<8)return '패스워드는 8자 이상으로 정해 주세요.'
  if(again!==undefined&&password!==again)return '패스워드와 패스워드 확인이 서로 다릅니다.'
  return ''
 }
 // 반환: '' 성공, 아니면 보여 줄 까닭
 async function create(id,password,again){
  const why=rules(id,password,again);if(why)return why
  if(find(id))return '이미 있는 직원 ID입니다.'
  const salt=crypto.getRandomValues(new Uint8Array(16))
  db.accounts.push({id:clean(id),salt:hex(salt),hash:await digest(password,salt,ITER),iter:ITER,created:new Date().toISOString()})
  return persist()?'':'이 브라우저에 저장하지 못했습니다.'
 }
 // 반환: {ok:true} | {ok:false, wait: 잠긴 시간(초), left: 잠기기까지 남은 횟수}
 async function verify(id,password){
  const now=Date.now()
  if(db.until>now)return {ok:false,wait:Math.ceil((db.until-now)/1000),left:0}
  const account=find(id)
  // 없는 ID 도 같은 계산을 해서 걸리는 시간으로 ID 가 있는지 알 수 없게 한다.
  const made=await digest(String(password??''),account?unhex(account.salt):new Uint8Array(16),account?account.iter||ITER:ITER)
  if(account&&made===account.hash){db.fails=0;db.until=0;persist();return {ok:true}}
  db.fails++
  if(db.fails>=MAX_FAILS){db.fails=0;db.until=Date.now()+LOCK}
  persist()
  return {ok:false,wait:db.until>Date.now()?Math.ceil(LOCK/1000):0,left:MAX_FAILS-db.fails}
 }
 async function setPassword(id,password,again){
  const account=find(id);if(!account)return '없는 직원 ID입니다.'
  const why=passwordRules(password,again);if(why)return why
  const salt=crypto.getRandomValues(new Uint8Array(16))
  Object.assign(account,{salt:hex(salt),hash:await digest(password,salt,ITER),iter:ITER})
  return persist()?'':'이 브라우저에 저장하지 못했습니다.'
 }
 function remove(id){
  if(db.accounts.length<2||!find(id))return false
  db.accounts=db.accounts.filter(a=>a.id!==clean(id))
  return persist()
 }
 return {usable,rules,create,verify,setPassword,remove,find:id=>!!find(id),
  get count(){return db.accounts.length},
  list:()=>db.accounts.map(a=>({id:a.id,created:a.created}))}
})()
