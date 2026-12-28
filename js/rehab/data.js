// ═══════════════════════════════════════════════════════════════
// 재활 모드 · 미션 표와 문구 (설계 문서 "두 손으로 함께 하는 미션 6가지"를 옮긴 것)
//   · severities: 중등도/경도별 목표 거리 비율, 머무는 시간, 속도 안내, 휴식 시간
//   · shapes: 손 모양 세 가지(포개기, 받치기, 감싸기)와 두 손목이 붙었다고 보는 거리
//   · missions: 여섯 미션. reps 는 레벨 1/2/3 의 첫 주 횟수, steps 는 레벨별 동작
//       kind  reach 닿았다 돌아오기 / wipe 좌우로 닦기 / carry 잡아 옮기기(잡기 1초, 놓기 1초)
//       dir   두 손이 움직이는 방향. forward 앞, side 옆, up 위, wipe 좌우
//       scale 목표 거리를 더 줄일 때 (일출 레벨 1: 손 한 두께만큼)
//   숫자를 바꾸려면 이 파일만 고치면 된다. 치료사가 환자마다 정해야 하는 값이다.
// ═══════════════════════════════════════════════════════════════
const rehabData=(()=>{
 const levels=['닿기','밀기 · 닦기 · 올리기','잡아 옮기기']
 const severities={
  mod:{name:'중등도',pace:'3~4초',rest:120,frac:[.5,.55,.55],hold:[0,0,1],help:'건강한 손으로 처음부터 끝까지 받쳐 함께 움직여요.'},
  mild:{name:'경도',pace:'2~3초',rest:60,frac:[.6,.65,.65],hold:[0,1,1],help:'건강한 손은 가볍게 대고, 막힐 때만 더 도와요.'}
 }
 const shapes={
  포개기:{ask:'두 손을 포개주세요',how:'마비된 손등 위에 건강한 손을 얹어요.',uses:'배 닦기 · 동전 넣기 · 문 열기',gap:.62},
  받치기:{ask:'아래팔을 받쳐주세요',how:'건강한 손으로 손목과 아래팔을 아래에서 받쳐요.',uses:'연등 달기',gap:.88},
  감싸기:{ask:'두 손을 감싸주세요',how:'마비된 손과 손목을 건강한 손으로 감싸요.',uses:'목탁 울리기 · 일출 맞이하기',gap:.62}
 }
 // 방향별 연습 안내 (두 손으로 편하게 닿는 거리를 잴 때)
 const practice={
  forward:'두 손을 편하게 닿는 데까지 앞으로 뻗었다가 돌아오세요',
  side:'두 손을 편하게 닿는 데까지 옆으로 밀었다가 돌아오세요',
  up:'두 손을 편한 높이까지 들었다가 천천히 내려오세요',
  wipe:'두 손을 왼쪽과 오른쪽으로 한 번씩 편하게 움직이고 가운데로 돌아오세요'
 }
 // game: 기존 게임의 미션 번호 (10 은 대웅전 문 앞). 도착 위치와 장면은 그 번호의 것을 그대로 쓴다.
 const missions=[
  {id:1,name:'포대화상 배 닦기',short:'배 닦기',shape:'포개기',game:5,to:'포대화상 앞으로',at:'포대화상 앞에',
   reps:{mod:[5,5,3],mild:[8,8,5]},
   steps:[
    {kind:'reach',dir:'forward',ask:'두 손을 수건 위로 옮겨주세요',goal:'수건'},
    {kind:'wipe',dir:'wipe',ask:'배를 좌우로 닦아주세요'},
    {kind:'carry',dir:'side',ask:'수건을 바구니까지 밀어주세요',thing:'수건',goal:'바구니'}],
   once:'가운데에서 좌우를 닦고 돌아오면 한 번이에요.',care:'어깨가 올라가거나 몸이 기울면 잠시 멈추고 편히 쉬세요.'},
  {id:2,name:'소원 동전 넣기',short:'동전 넣기',shape:'포개기',game:1,to:'연못의 다리로',at:'연못의 다리에',
   reps:{mod:[5,5,3],mild:[8,8,5]},
   steps:[
    {kind:'reach',dir:'forward',ask:'두 손을 동전에 대주세요',goal:'동전'},
    {kind:'reach',dir:'side',ask:'동전을 그릇 쪽으로 밀어주세요',goal:'그릇 옆'},
    {kind:'carry',dir:'side',ask:'동전을 그릇까지 밀어 넣어주세요',thing:'동전',goal:'그릇'}],
   once:'동전을 그릇 쪽으로 밀고 처음 위치로 돌아오면 한 번이에요.',care:'손 아래에 수건을 깔면 덜 뻑뻑해요.'},
  {id:3,name:'연등 달기',short:'연등 달기',shape:'받치기',game:2,to:'연등이 걸린 마당으로',at:'연등 마당에',
   reps:{mod:[5,5,3],mild:[8,8,5]},
   steps:[
    {kind:'reach',dir:'forward',ask:'두 손을 연등에 대주세요',goal:'연등'},
    {kind:'reach',dir:'up',ask:'아래팔을 받쳐 줄까지 올려주세요',goal:'줄'},
    {kind:'carry',dir:'up',ask:'연등을 줄에 걸어주세요',thing:'연등',goal:'줄'}],
   once:'연등을 줄까지 올린 뒤 시작 높이로 내리면 한 번이에요.',care:'손목만 잡고 들어 올리지 않아요. 어깨가 귀 쪽으로 올라가면 쉬어요.'},
  {id:4,name:'대웅전 문 열기',short:'문 열기',shape:'포개기',game:10,to:'대웅전 문 앞으로',at:'대웅전 문 앞에',
   reps:{mod:[5,4,3],mild:[6,6,4]},
   steps:[
    {kind:'reach',dir:'forward',ask:'두 손을 빗장에 대주세요',goal:'빗장'},
    {kind:'reach',dir:'side',ask:'빗장을 옆으로 밀어주세요',goal:'여기까지'},
    {kind:'carry',dir:'side',ask:'빗장을 끝까지 밀어주세요',thing:'빗장',goal:'끝'}],
   once:'빗장을 옆으로 밀었다가 시작 위치로 되돌리면 한 번이에요.',care:'몸이 옆으로 기울면 미는 거리를 줄여요.'},
  {id:5,name:'목탁 울리기',short:'목탁 울리기',shape:'감싸기',game:9,to:'법당 안 목탁 앞으로',at:'목탁 앞에',
   reps:{mod:[5,5,3],mild:[8,8,5]},
   steps:[
    {kind:'reach',dir:'forward',ask:'두 손을 목탁에 대주세요',goal:'목탁'},
    {kind:'reach',dir:'up',ask:'두 손을 들었다가 천천히 내려주세요',goal:'여기까지'},
    {kind:'carry',dir:{mod:'side',mild:'up'},ask:'목탁채를 목탁 위로 옮겨주세요',thing:'목탁채',goal:'목탁'}],
   once:'두 손을 들어 올린 뒤 천천히 내려 목탁이 울리면 한 번이에요.',care:'팔을 떨어뜨리거나 세게 치지 않아요.'},
  {id:6,name:'일출 맞이하기',short:'일출 맞이하기',shape:'감싸기',game:4,to:'바다가 보이는 곳으로',at:'바다가 보이는 곳에',
   reps:{mod:[5,4,3],mild:[6,6,4]},
   steps:[
    {kind:'reach',dir:'up',scale:{mod:.4,mild:.6},ask:'두 손을 살짝 들어 해에 대주세요',goal:'해'},
    {kind:'reach',dir:'up',ask:'해를 배 높이까지 올려주세요',goal:'여기까지'},
    {kind:'carry',dir:'side',ask:'해를 구름 위에 놓아주세요',thing:'해',goal:'구름'}],
   once:'해를 띄운 뒤 두 손을 처음 높이로 내리면 한 번이에요.',care:'두 손을 가슴보다 높이 올리지 않아요.'}
 ]
 // 즉시 멈춤 화면에 보이는 "멈출 때" 기준
 const stopWhen=[
  '어깨나 팔이 새로 아프거나 더 아프면 오늘은 여기까지 해요.',
  '몸이 기울거나 어깨가 올라가면 쉬고, 다음에는 거리를 줄여요.',
  '어지럽거나 식은땀이 나거나 숨이 많이 차면 보호자를 불러요.',
  '가슴 통증, 새로운 마비, 말 어눌함, 얼굴 처짐이 있으면 바로 119에 연락해요.'
 ]
 const step=(mission,level,severity)=>{
  const s=mission.steps[level]
  return {...s,dir:typeof s.dir==='string'?s.dir:s.dir[severity],scale:s.scale?s.scale[severity]:1}
 }
 return {levels,severities,shapes,practice,missions,stopWhen,step}
})()
