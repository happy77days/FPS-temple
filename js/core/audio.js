// ═══════════════════════════════════════════════════════════════
// 소리
//   · 야외: 파도와 폭포 소리 makeWaterAudio(), 위치에 따른 음량 mixWater()
//   · 법당: 천수경 playSutra(), 직접 고른 음원 pickPrayer()/playPrayer(),
//           문·목탁 효과음 hallEffect(), 실내외 전환 setHallMix()
//   · 알림음 chime(), 소리 켜기/끄기 waves(), 첫 입력에서 재생 권한 확보 unlockSound(),
//           화면이 숨겨지면 일시 정지 (visibilitychange)
//   효과음 데이터는 js/data/hall-sounds.js, 천수경은 assets/chunsu02.mp3.
// ═══════════════════════════════════════════════════════════════
// 야외 물소리와 법당의 낭송, 타격음, 문 소리를 따로 조절한다.
const hallBuffers={}
let chantLevel,hallLevel
function initHallAudio(){
  hallLevel=audio.createGain();hallLevel.connect(audio.destination)
  chantLevel=audio.createGain();chantLevel.gain.value=quietHall?1:0;chantLevel.connect(hallLevel)
  for(const [key,encoded] of Object.entries(hallPCM)){
    if(key==='prayer')continue
    const bytes=atob(encoded),buf=audio.createBuffer(1,bytes.length/2,24000)
    const samples=buf.getChannelData(0)
    for(let i=0;i<samples.length;i++){
      const u=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8)
      samples[i]=((u<<16)>>16)/32768
    }
    hallBuffers[key]=buf
  }
  // 첫 사용자 입력에서 미디어 재생 권한을 확보하고 실내에서만 재생한다.
  sutra=new Audio('assets/chunsu02.mp3')
  sutra.loop=true
  // 천수경 음량. 음원을 바꾸면 녹음 크기에 맞춰 이 값을 조절한다 (이전 음원은 .34, 지금 음원은 3.7dB 작게 녹음되어 .52).
  const level=audio.createGain();level.gain.value=.52
  audio.createMediaElementSource(sutra).connect(level).connect(chantLevel)
  playSutra()
}
let sutra
function playSutra(){
  if(!sutra||recitation)return
  sutra.play().then(()=>{if(!quietHall||recitation||!playing)sutra.pause()})
    .catch(e=>{if(e.name!=='AbortError')console.warn('천수경 재생 대기',e)})
}
let recitation
function pickPrayer(){
  const input=document.createElement('input')
  input.type='file';input.accept='audio/*'
  input.onchange=async()=>{
    const file=input.files[0]
    if(!file)return
    if(!playing)waves(false)
    dlg.close()
    try{
      const buf=await audio.decodeAudioData(await file.arrayBuffer())
      playPrayer(buf,.23)
      msg('법당 안에서 선택한 음원이 반복됩니다 · 이번 실행만 적용')
    }catch{msg('재생할 수 없는 음원입니다')}
  }
  input.click()
}
function playPrayer(buffer,volume=1){
  sutra.pause()
  if(recitation){recitation.stop();recitation.disconnect()}
  recitation=audio.createBufferSource()
  recitation.buffer=buffer;recitation.loop=true
  const level=audio.createGain();level.gain.value=volume
  recitation.connect(level);level.connect(chantLevel);recitation.start()
  // 짧은 잔향을 더하되 법당에서 나가면 원음과 함께 줄인다.
  const echo=audio.createDelay(),wet=audio.createGain()
  echo.delayTime.value=.094;wet.gain.value=.16
  level.connect(echo).connect(wet).connect(chantLevel)
}
function hallEffect(key){
  if(!playing)return
  const src=audio.createBufferSource()
  src.buffer=hallBuffers[key]
  if(key==='mok')src.playbackRate.value=.89+Math.random()*.04
  src.connect(hallLevel);src.start()
}
function unlockSound(e){
 if(dawn.active&&e.target.closest?.('#dawnBoot button:enabled')==null)return
  if(e.target.closest?.('#sound')||!window.AudioContext)return
  if(!audio)waves(false)
  else if(playing&&audio.state!=='running')audio.resume()
  if(playing&&quietHall&&sutra?.paused&&!recitation)playSutra()
}
for(const type of ['pointerdown','touchend','keydown','click'])document.addEventListener(type,unlockSound,true)
// 다른 앱이나 탭으로 넘어가면 소리를 멈추고, 돌아오면 이어서 재생한다.
// (Android Chrome 은 그대로 두면 화면이 꺼지거나 앱을 바꿔도 물소리와 천수경이 계속 난다.)
// 브라우저가 돌아온 직후의 재생을 막으면 다음 터치에서 unlockSound 가 다시 켠다.
document.addEventListener('visibilitychange',()=>{
 if(!audio||!playing)return
 if(document.hidden){sutra.pause();audio.suspend()}
 else{audio.resume().catch(()=>{});if(quietHall)playSutra()}
})
let coastLevel,fallLevel,quietHall=false,lastMix=-1
function chime(f){
 if(!playing)return
 const o=audio.createOscillator(),g=audio.createGain()
 // 법당 안에서는 야외 출력(gain)이 꺼져 있으므로 법당 출력으로 보낸다.
 o.frequency.value=f;o.connect(g).connect(quietHall?hallLevel:gain)
 g.gain.value=.075;g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+2)
 o.start();o.stop(audio.currentTime+2)
}
function makeWaterAudio(){
 audio=new AudioContext()
 gain=audio.createGain();gain.gain.value=quietHall?0:1;gain.connect(audio.destination)
 initHallAudio()
 function channel(){
   const level=audio.createGain()
   level.gain.value=0;level.connect(gain);return level
 }
 coastLevel=channel();fallLevel=channel()
 function noiseBand(bus,lo,hi,base,swell,rate,duration){
   const src=audio.createBufferSource()
   const buf=audio.createBuffer(1,Math.round(audio.sampleRate*duration),audio.sampleRate)
   const data=buf.getChannelData(0)
   for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
   src.buffer=buf;src.loop=true
   const high=audio.createBiquadFilter(),low=audio.createBiquadFilter(),volume=audio.createGain()
   high.type='highpass';high.frequency.value=lo;low.type='lowpass';low.frequency.value=hi
   high.Q.value=low.Q.value=-3
   volume.gain.value=base
   const motion=audio.createOscillator(),depth=audio.createGain()
   motion.frequency.value=rate;depth.gain.value=swell
   motion.connect(depth).connect(volume.gain);motion.start()
   src.connect(high).connect(low).connect(volume).connect(bus);src.start()
 }
 // 파도는 낮은 물결과 포말이 엇갈리며 밀려오고, 폭포는 물살과 물보라가 계속 이어진다.
 noiseBand(coastLevel,48,630,.212,.134,.127,7.3)
 noiseBand(coastLevel,470,3080,.052,.044,.143,5.9)
 noiseBand(fallLevel,110,1150,.165,.016,.38,6.7)
 noiseBand(fallLevel,920,5550,.067,.006,.83,5.1)
}
function mixWater(){
 if(!playing||quietHall)return
 const now=audio.currentTime
 if(now-lastMix<.045)return
 lastMix=now
 const {x,z}=cam.position
 const facingEast=-cam.matrixWorld.elements[8]
 const shore=Math.max(0,10.63-x)
 const cascade=Math.hypot(x+9.23,z-2)
 const pond=Math.hypot(x+5.8,z-2)
 const seaVolume=(.65+.35*facingEast)/(1+(shore/4.8)**2)
 const fallVolume=.83/(1+(cascade/4.4)**2)+.17/(1+(pond/3.9)**2)
 coastLevel.gain.setTargetAtTime(seaVolume,now,.23)
 fallLevel.gain.setTargetAtTime(fallVolume,now,.23)
}
function setHallMix(silent){
 if(quietHall===silent)return
 quietHall=silent
 if(!audio)return
 const now=audio.currentTime
 chantLevel.gain.cancelScheduledValues(now)
 chantLevel.gain.setValueAtTime(chantLevel.gain.value,now)
 if(silent){
   if(playing)playSutra()
   chantLevel.gain.linearRampToValueAtTime(1,now+.6)
 }else{
   chantLevel.gain.setValueAtTime(0,now)
   sutra.pause()
 }
 gain.gain.cancelScheduledValues(now)
 gain.gain.setValueAtTime(gain.gain.value,now)
 gain.gain.linearRampToValueAtTime(silent?0:1,now+(silent?.12:.54))
 lastMix=-1
}
function waves(notify=true){
 // 소리 기능이 없는 브라우저에서는 버튼을 눌러도 오류 대신 안내만 한다.
 if(!window.AudioContext){if(notify)msg('이 브라우저에서는 소리를 재생할 수 없습니다');return}
 if(!audio)makeWaterAudio()
 playing=!playing
 if(playing){audio.resume();if(quietHall)playSutra();lastMix=-1;mixWater()}else{sutra.pause();audio.suspend()}
 $('#sound').innerHTML=icon(playing?8:6)
 $('#sound').title=playing?'소리 끄기':'소리 켜기'
 if(notify)msg(playing?'소리 켜짐':'소리 꺼짐')
}
