// ═══════════════════════════════════════════════════════════════
// 시작 화면 (#dawnBoot)
//   로딩 진행률, "게임 시작" 버튼, "웹캠 재활 산책" 버튼(second, js/rehab/flow.js 의 rehab.begin 을 부른다),
//   "관리자 모드" 버튼(third, js/rehab/admin.js 의 rehabAdmin.show 를 부른다. 시작 화면 위에 뜨고 닫으면 시작 화면으로 돌아온다), 실패 시 "다시 시도".
//   dawn.reserve()/complete()  장면 준비 작업 수를 세고 완료를 알린다.
//   dawn.models()/fetched()    모델 파일 다운로드 수를 센다.
//   dawn.seal()                모든 작업 등록이 끝났음을 알린다 (main.js에서 호출).
//   화면 모양(CSS, 해안 실루엣 SVG)은 index.html에 있다.
// ═══════════════════════════════════════════════════════════════
const dawn=(()=>{
 const screen=document.getElementById('dawnBoot'),track=screen.querySelector('.track'),label=screen.querySelector('span'),button=screen.querySelector('button'),second=screen.querySelector('#rehabStart'),third=screen.querySelector('#adminStart')
 let total=1,done=0,sealed=false,failed=false,warming=false,timer
 let fetched=0,files=0
 const reserve=(n=1)=>{total+=n}
 function show(value,text){
   screen.querySelector('b').textContent=value+'%'
   track.setAttribute('aria-valuenow',value)
   track.firstElementChild.style.transform='scaleX('+value/100+')'
   if(label.textContent!==text)label.textContent=text
 }
 function fail(){
   if(failed||!screen.isConnected)return
   failed=true;clearTimeout(timer)
   label.textContent='불러오지 못했습니다'
   button.textContent='다시 시도';button.onclick=()=>location.reload();button.disabled=false
   if(second)second.disabled=true
   if(third)third.disabled=true
 }
 function watch(){clearTimeout(timer);timer=setTimeout(fail,90000)}
 function update(){
   if(!sealed||failed||warming)return
   watch()
   const value=Math.floor(98*(done+fetched)/(total+files-1))
   const stage=done===total-1?'첫 장면을 준비하는 중':fetched<files?'모델 불러오는 중 · '+fetched+' / '+files:'사찰과 법당을 배치하는 중'
   show(value,stage)
   if(done!==total-1)return
   warming=true
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(failed)return
     try{
       if(!window.sceneReady||!window.coastReady||!window.rigDone||!window.temple||!window.budai||!sanctuary.ready)throw Error('Incomplete scene')
       move(0);initDetails();hud();animateCoast(performance.now())
       // 반사와 그림자 렌더링 다음 프레임에 본 장면을 그려 진행 표시를 갱신한다.
       show(99,'첫 장면을 그리는 중')
       requestAnimationFrame(()=>{
        if(failed)return
        gpu.render(world,cam)
        // 미션 도중 화면이 멈추지 않도록 나중에 쓸 셰이더를 지금 만들어 둔다 (main.js).
        try{prepareShaders()}catch(e){console.warn(e)}
       if(gpu.getContext().isContextLost())throw Error('WebGL context lost')
       clearTimeout(timer);show(100,'산책 준비 완료')
       const start=()=>{
         if(failed)return false
         window.removeEventListener('error',fail)
         window.removeEventListener('unhandledrejection',fail)
         document.removeEventListener('keydown',lock,true)
         screen.remove();last=performance.now();requestAnimationFrame(frame)
         return true
       }
       button.onclick=start
       button.disabled=false
       if(second&&window.rehab){second.onclick=()=>{if(start())rehab.begin()};second.disabled=false}
       if(third&&window.rehabAdmin){third.onclick=()=>rehabAdmin.show();third.disabled=false}
       })
     }catch(e){console.error(e);fail()}
   }))
 }
 function lock(e){
   const usable=[button,second,third].filter(b=>b&&!b.disabled)
   if(e.key==='Tab'){e.preventDefault();if(usable.length)usable[(usable.indexOf(document.activeElement)+1)%usable.length].focus()}
   if(!usable.includes(e.target))e.preventDefault()
   e.stopImmediatePropagation()
 }
 document.addEventListener('keydown',lock,true)
 window.addEventListener('error',fail)
 window.addEventListener('unhandledrejection',fail)
 // 스크립트 파일 하나라도 받지 못하면 그 기능만 빠진 채 시작될 수 있으므로 바로 실패로 처리한다.
 // 파일을 받지 못한 오류는 창까지 올라오지 않아 캡처 단계에서 잡는다.
 window.addEventListener('error',e=>{if(e.target instanceof HTMLScriptElement)fail()},true)
 watch()
 return {reserve,models(n){files+=n},fetched(){fetched++;update()},complete(){done++;update()},seal(){sealed=true;update()},fail,get active(){return screen.isConnected}}
})()
