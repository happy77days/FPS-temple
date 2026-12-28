# 해동용궁사 · 새벽의 소원

[게임 실행](https://happy77days.github.io/FPS-temple/) · [게임 코드](js/) · [3D 모델과 텍스처](assets/)

부산 해동용궁사를 모티브로 만든 Three.js 1인칭 산책 게임입니다. 시작 화면이 100%가 되면 **게임 시작**을 누릅니다. 화면을 끌어 시선을 바꾸고 바닥을 눌러 걷습니다. 산책 기록이나 미니맵의 번호를 누르면 해당 장소로 이동합니다.

시작 화면에서 **웹캠 재활 산책**을 누르면 같은 사찰을 웹캠 앞에서 팔을 움직여 걷고, 두 손을 함께 움직이는 재활 미션 6가지를 합니다. 자세한 내용은 아래 [웹캠 재활 산책](#웹캠-재활-산책)을 봅니다.

## 실행과 배포

저장소 루트에서 `python -m http.server 8000 --bind 127.0.0.1`을 실행하고 [로컬 게임](http://127.0.0.1:8000/)을 엽니다. 별도 빌드 없이 `index.html`, `js/`, `assets/`를 그대로 제공합니다. 스크립트와 모델을 상대 경로로 요청하므로 `index.html`만 복사해 열면 실행되지 않습니다.

`main` 브랜치를 GitHub Pages로 배포합니다. 모델을 교체할 때는 새 파일 이름과 코드의 참조를 함께 커밋해야 브라우저 캐시에 남은 이전 모델과 섞이지 않습니다.

## 코드 찾기

코드는 장면과 미션별로 `js/` 아래에 나뉘어 있습니다. 고치려는 대상을 아래 표에서 찾아 해당 파일을 엽니다. 각 파일 맨 위 주석에 그 파일의 내용과 주요 함수가 적혀 있습니다.

### 눈에 보이는 장면

| 고치려는 것 | 파일 | 주요 함수와 객체 |
| --- | --- | --- |
| 시작 화면(로딩 진행률, 게임 시작 버튼) | `js/core/boot.js`, 모양은 `index.html`의 `#dawnBoot` | `dawn` |
| 하늘, 해, 바다, 안개, 햇빛, 바닥과 연못의 반사 | `js/scenes/sky-sea.js` | `sky`, `sea`, `waveLib`, `sunLight`, `animateCoast` |
| 마당 돌바닥 | `js/scenes/courtyard.js` | `groundMat`, `paving` |
| 연못, 비단잉어, 폭포, 물안개, 다리 높이 | `js/scenes/pond.js` | `swimKoi`, `fall`, `mist`, `bridge` |
| 대웅전 지붕 | `js/scenes/daeungjeon.js` | `loadDaeung` |
| 마당 위 연등 줄(모양, 색, 바람에 흔들리는 세기) | `js/scenes/courtyard-lanterns.js` | `lamp`, `colors`, `lanternSwayGLSL`, `hung` |
| 바위, 절벽, 소나무, 난간, 돌그릇, 거북 | `js/scenes/nature.js` | `loadNature`, `pineSprays`, `pineMaterial` |
| 바람에 흔들리는 소나무, 거치대 연등, 소원 종이 | `js/scenes/nature.js`, `js/missions/2-lantern.js` | `pineSwayGLSL`, `swayLanterns`, `flutterTags` |
| 미션 도중 화면 멈춤 방지(셰이더·텍스처를 시작 화면에서 미리 준비) | `js/main.js` | `prepareShaders` |
| 휴대폰 화질(화질 단계별 해상도, 계단 현상 방지) | `js/core/engine.js` | `size`, `mobileFrame` |
| 법당 절하는 동작(마루에 얹는 손 자세와 손 그림자 포함), 방석에 앉기와 일어서기, 나가기 버튼 | `js/missions/7-9-sanctuary.js` | `pray`, `restPalm`, `palmShadows`, `sit`, `riseThen`, `leave`, `tick` 의 `bow` · `sit` · `rise` |
| 십이지신 석상, 돌다리 모델 | `js/missions/3-zodiac.js` | `installScene`, `rawModels` |
| 대웅전 정면(기단, 계단, 문, 처마)과 법당 내부 | `js/missions/7-9-sanctuary.js` | `sanctuary`, `loadRoom`, `furnish` |
| 손 모델과 손 자세 | `js/core/hands.js` | `fitHands`, `soften` |

### 미션

| 번호 | 미션 | 파일 |
| --- | --- | --- |
| 공통 | 미션 시작과 종료, 시작 위치, 안내 문구, 버튼 | `js/missions/flow.js` (`startPlay`, `resetMode`, `playClick`, `handMotion`) |
| 1 | 동전 던지기 | `js/missions/1-coin.js` |
| 2 | 연등 달기 | `js/missions/2-lantern.js` |
| 3 | 12지신 찾기 | `js/missions/3-zodiac.js` |
| 4 | 일출 보기 | `js/missions/4-sunrise.js` |
| 5, 6 | 포대화상 배 문지르기, 복전함 공양하기 | `js/missions/5-6-budai.js` |
| 7, 8, 9 | 법당 절하기, 향 올리기, 목탁 치기 (방석에 앉기 포함) | `js/missions/7-9-sanctuary.js` |

### 웹캠 재활 산책

| 고치려는 것 | 파일 | 주요 함수와 객체 |
| --- | --- | --- |
| 미션별 횟수, 목표 거리 비율, 머무는 시간, 휴식 시간, 안내 문구 | `js/rehab/data.js` | `rehabData` (`severities`, `shapes`, `missions`) |
| 웹캠 켜기, MediaPipe Pose 불러오기, 손목 좌표 계산과 떨림 줄이기, 미리보기 그리기 | `js/rehab/tracker.js` | `rehabTracker` (`start`, `tick`, `pose`, `draw`, `feed`) |
| 재활 화면 요소(패널, 방향판, 미션 카드, 목표 고리, 손 커서)와 2초 머물러 누르기 | `js/rehab/ui.js`, 모양은 `index.html`의 "재활 모드" CSS | `rehabUI` (`panel`, `pad`, `stage`, `cursor`) |
| 기준 재기, 한 손 방향 판별(20% · 40%), 걷는 속도, 30° 회전, 후진, 바닥 길 안내 | `js/rehab/walk.js` | `rehabWalk` (`calibTick`, `control`, `drive`, `setDest`, `cursorPoint`) |
| 두 손 미션의 횟수 세기(닿기, 닦기, 잡아 옮기기), 미션별 장면 연결 | `js/rehab/stages.js` | `rehabStage` (`begin`, `tick`, `frame`, `stages`) |
| 화면 순서(설정 → 기준 재기 → 미션 선택 → 산책 → 도착 → 미션 → 휴식 → 결과), 즉시 멈춤, 오늘의 기록 | `js/rehab/flow.js` | `rehab` (`begin`, `end`, `before`, `after`, `arrive`) |
| 문 열기 미션의 문 앞 자세, 목탁 미션 연결 | `js/missions/7-9-sanctuary.js` | `tick` 의 `latch`, `forRehab` |

### 조작, 화면 표시, 기반

| 고치려는 것 | 파일 | 주요 함수와 객체 |
| --- | --- | --- |
| 걷기, 충돌 범위, 길찾기, 미션 도착 위치, 클릭한 물체 판별 | `js/core/navigation.js` | `can`, `pathTo`, `visitMission`, `approachMission`, `clickWalk`, `move` |
| 미션 표식, 미니맵, 이름 말풍선 | `js/core/hud.js` | `hud`, `drawmap`, `marks`, `showMissionTip` |
| 터치, 마우스, 키보드, 조작 안내 창 | `js/core/input.js` | `look`, `helpWalk`, `homeWalk` |
| 미션 완료 상태, 산책 기록 창, 초기화, 대화상자, 소원 저장 | `js/core/state.js` | `done`, `count`, `update`, `journal`, `modal`, `restoreWishes` |
| 물소리, 천수경, 문과 목탁 효과음, 알림음 | `js/core/audio.js` | `mixWater`, `setHallMix`, `hallEffect`, `pickPrayer`, `chime` |
| 모델과 텍스처 내려받기, 렌더러, 모바일 해상도와 프레임, 거리별 정밀도 | `js/core/engine.js` | `modelBytes`, `takeModel`, `sceneTexture`, `size`, `mobileFrame`, `updateDetails` |
| 여러 장면이 함께 쓰는 돌 재질과 인스턴스 조각 | `js/core/materials.js` | `grain`, `stoneFinish`, `piece` |
| 프레임 루프 | `js/main.js` | `frame` |
| 화면 배치와 색(CSS), 버튼과 대화상자의 뼈대 | `index.html` | |

`js/vendor/three-bundle.js`(Three.js, GLTF 로더, Meshopt 디코더), `js/vendor/mediapipe/`(MediaPipe Tasks Vision 1.5.0 과 포즈 모델, Apache 2.0)와 `js/data/`(효과음, 연등 모델 데이터)는 고칠 일이 없는 파일입니다. 한 줄이 매우 길어 편집기에서 열거나 자동 정렬하지 않는 편이 좋습니다.

### 파일을 나눌 때 지킨 규칙

- 모든 파일은 일반 스크립트이고 전역 변수와 함수를 함께 씁니다. `index.html` 끝의 파일 목록 순서대로 실행되므로, 파일을 불러오는 즉시 실행되는 문장은 앞 파일에 정의된 것만 쓸 수 있습니다. 함수 안에서 나중에 실행되는 코드는 뒤 파일의 것도 쓸 수 있습니다.
- 풍경 배치는 시드 난수 `rnd()`의 호출 순서로 정해집니다. `rnd()`를 쓰는 문장의 순서를 바꾸거나 사이에 끼워 넣으면 바위와 자갈의 모양이 달라집니다.
- `box()`, `col()`, `rock()`, `line()`으로 등록한 조각은 `js/scenes/courtyard-lanterns.js` 끝에서 한꺼번에 만들어지므로 그보다 앞 파일에서만 부릅니다.
- 새 파일을 추가하면 `index.html` 끝의 파일 목록에도 넣습니다.
- `index.html`은 각 파일을 실행하기 전에 서버에 변경 여부를 확인합니다. 그래서 배포 직후 새로고침해도 새 코드가 바로 실행되고, 버전 번호를 따로 올릴 필요가 없습니다. 배포가 없는 동안에는 파일을 다시 받지 않습니다. GitHub Pages는 배포할 때마다 모든 파일을 새것으로 알리므로 배포 직후 첫 접속에서는 스크립트 전체(약 1.4MB)를 한 번 다시 받습니다.

## 웹캠 재활 산책

한쪽 팔이 불편한 분이 탁자 앞에 앉아서 하는 상지 재활용 모드입니다. 기존 게임의 장면과 미션 장소를 그대로 쓰고, 조작만 웹캠 동작 인식으로 바꿉니다. 시작 화면의 **웹캠 재활 산책** 또는 산책 화면 오른쪽 위의 **웹캠 재활**로 켜고, **오늘의 결과 → 산책 끝내기**나 **즉시 멈춤 → 재활 산책 끝내기**로 끕니다. 끄면 원래 게임으로 돌아갑니다.

- **준비**: 웹캠이 상체와 탁자 위의 두 손을 함께 비추게 놓습니다. 모니터 위에서 살짝 내려다보는 위치가 좋습니다. 카메라는 `https` 주소나 `127.0.0.1`에서만 켜집니다. 영상은 브라우저 안에서만 처리하고 저장하거나 전송하지 않습니다. 모델 파일(약 20MB)은 재활 모드를 처음 켤 때 받습니다.
- **시작 설정**: 난이도(중등도, 경도)와 마비된 쪽을 고르면 반대쪽 손이 이동용 손이 됩니다. 편한 자세를 2초 확인한 뒤 건강한 손을 앞, 왼쪽, 오른쪽, 몸 쪽으로 한 번씩 움직여 방향별 범위를 잽니다. 움직이기 어려운 방향은 건너뛸 수 있습니다.
- **한 손 산책**: 앞으로 밀고 있는 동안 걷고, 처음 위치로 돌아오면 멈춥니다. 왼쪽이나 오른쪽으로 한 번 밀면 30° 돌고, 몸 쪽으로 당기면 한 구간 뒤로 갑니다. 잰 범위의 20% 안은 정지, 40% 이상이면 입력입니다. 바닥의 금빛 화살표가 다음 목적지를 가리키고, 가까이 가면 나머지는 자동으로 걸어 도착합니다. **자동 걷기**는 목적지까지 대신 걸어 줍니다. 법당 안은 좁아서 앞으로 밀면 정해진 자리까지 걸어갑니다.
- **메뉴**: 패널이 열리면 건강한 손으로 커서를 옮겨 버튼 위에 2초 머물면 눌립니다. 마우스나 터치로 눌러도 됩니다. **즉시 멈춤** 버튼과 `Esc` 는 언제나 모든 움직임을 멈춥니다.
- **두 손 미션**: 도착하면 손 모양(포개기, 받치기, 감싸기)을 안내하고, 두 손을 모은 채 2초 있으면 시작합니다. 방향마다 처음 한 번은 편하게 닿는 거리를 재는 연습이고, 그 거리의 50~55%(중등도) 또는 60~65%(경도)가 목표가 됩니다. 목표에 닿고 처음 자리로 돌아오면 한 번입니다. 두 손이 떨어지거나 화면에서 사라지거나 몸이 기울면 실패가 아니라 잠시 멈춥니다. 시간 제한은 없습니다.
- **기록**: 방문 장소(n/6), 오늘의 미션, 함께 한 횟수를 보여 줍니다. 난이도, 마비된 쪽, 고른 미션과 오늘의 기록은 `FPS-temple:rehab:v1` 키로 `localStorage`에 남고 날짜가 바뀌면 오늘 기록만 비웁니다. 기준 자세와 닿는 거리는 카메라 위치에 따라 달라지므로 접속할 때마다 다시 잽니다.

| 번호 | 재활 미션 | 장소(기존 미션) | 손 모양 | 레벨 1 · 2 · 3 |
| --- | --- | --- | --- | --- |
| 1 | 포대화상 배 닦기 | 포대화상(5) | 포개기 | 수건에 닿기 · 좌우로 닦기 · 수건을 바구니로 옮기기 |
| 2 | 소원 동전 넣기 | 연못의 다리(1) | 포개기 | 동전에 닿기 · 그릇 쪽으로 밀기 · 그릇에 넣기 |
| 3 | 연등 달기 | 연등 거치대(2) | 받치기 | 연등에 닿기 · 줄 높이로 올리기 · 줄에 걸기 |
| 4 | 대웅전 문 열기 | 대웅전 문 앞 | 포개기 | 빗장에 닿기 · 옆으로 밀기 · 끝까지 밀기 (세트를 마치면 법당으로 들어감) |
| 5 | 목탁 울리기 | 법당 안 목탁(9) | 감싸기 | 목탁에 닿기 · 들었다 내리기 · 목탁채 옮기기 |
| 6 | 일출 맞이하기 | 동쪽 난간(4) | 감싸기 | 해에 닿기 · 해 올리기 · 구름 위에 놓기 (횟수만큼 해가 뜸) |

횟수와 거리 비율은 설계 문서의 첫 주 값이며 `js/rehab/data.js`에서 바꿉니다. 판정 기준(20%, 40%, 30°, 걷는 속도)은 `js/rehab/walk.js` 맨 위에 모여 있습니다. 실제 환자에게 쓰기 전에 치료사와 함께 값을 맞춰야 합니다.

### 재활 모드 다시 확인하기

```sh
node tests/rehab.cjs          # 가짜 손목 좌표로 기준 재기, 한 손 산책, 여섯 미션, 결과 화면까지 진행 (약 4분)
node tests/rehab-model.cjs    # Chrome 의 가짜 카메라로 MediaPipe 모델이 뜨는지 확인
```

`tests/rehab.cjs`는 카메라 없이 `rehabTracker.feed()`로 좌표를 넣어 판정과 화면 흐름을 검사합니다. `SHOTS=폴더`를 주면 장면마다 화면을 저장하고 `VIEW=390x844`로 화면 크기를 바꿉니다. `tests/rehab-model.cjs`에 `CAM=사람이 찍힌 .y4m 영상 경로`를 주면 실제 모델이 어깨와 손목을 찾는지도 확인합니다. 실제 사람이 웹캠 앞에서 움직일 때의 인식 정확도와 조작감은 직접 해 봐야 압니다.

## 미션별 완료 기준

| 번호 | 미션 | 완료 기준 | 코드에서 찾을 이름 |
| --- | --- | --- | --- |
| 1 | 동전 던지기 | 눈금이 금빛 영역에 있을 때 던져 3회 성공 | `coinMotion`, `heldPower`, `syncBowlCoins`, `coinDone` |
| 2 | 연등 달기 | 빈자리에 20자 이내 소원을 작성해 걸기 | `wishInput`, `putWish`, `wishColumns`, `showWish` |
| 3 | 12지신 찾기 | 서로 다른 석상 12개 기록 | `recordGuardian`, `found` |
| 4 | 일출 보기 | 일출을 11초간 감상. 합장은 선택 사항 | `sunriseMotion`, `sun` |
| 5 | 포대화상 배 문지르기 | 금빛 영역 안에서 누른 채 충분한 거리만큼 문지르기 | `rubPointer`, `finishShrine` |
| 6 | 복전함 공양하기 | 가상 동전 넣기 동작 완료 | `giveCoin`, `offered` |
| 7 | 법당 절하기 | 법당에서 절(큰절 한 번) 동작 완료 | `pray`, `hallBow` |
| 8 | 향 올리기 | 향로에 향 한 자루 꽂기 | `light`, `hallIncense` |
| 9 | 목탁 치기 | 첫 타격으로 완료, 횟수 제한 없이 계속 친 뒤 내려놓기 | `beat`, `drumTick`, `mokCount` |

## 진행률과 저장 방식

- 시작 화면의 0~98%는 모델 파일 수신과 장면 준비 작업을 기준으로 계산합니다. 다운로드 바이트 비율이나 남은 시간의 비율과는 다릅니다. 반사와 그림자를 준비한 뒤 99%, 첫 장면을 그린 뒤 100%가 됩니다.
- 새로고침과 재접속 때는 산책 기록이 0/9로 초기화됩니다. 연등 14칸은 `FPS-temple:lantern:v2:0`부터 `FPS-temple:lantern:v2:13`까지의 키로 `localStorage`에 보관합니다. 기기나 브라우저 간 동기화는 없습니다.
- **산책 기록만 초기화**는 연등과 소원을 보존합니다. **연등까지 모두 초기화**는 확인 후 같은 브라우저에 저장된 소원도 삭제합니다.
- 다리 모델이나 위치를 바꿀 때는 `installScene` 안의 다리 보행 높이 표도 다시 측정해야 합니다. 현재 표는 7cm 간격의 101개 값입니다.

## 모바일 모델 최적화

- GLB 21개의 내장 WebP 텍스처를 2048픽셀에서 1280 또는 1536픽셀로 조정했습니다. 근거리 삼각형과 UV는 그대로 유지합니다.
- 바위, 절벽, 소나무, 난간은 3단계, 십이지신 중 11종은 2단계로 표시합니다. 별도 보정한 말 석상은 원본 정밀도를 유지합니다.
- `outdoorModel`은 GLB의 `meshes[0].extras.lodViews`에 지정된 Meshopt 인덱스를 읽고 정점과 재질을 공유합니다. 해당 정보가 없는 모델과 데스크톱은 원본 형상을 사용합니다.
- `initDetails`에서 각 조형물의 중심과 전환 거리를 계산합니다. `updateDetails`는 카메라가 20cm 이상 이동할 때만 거리를 확인하며, 접근과 이탈 경계에 각각 6% 여유를 둡니다.

## 모바일 동작 다시 확인하기

[모바일 테스트](tests/mobile.cjs)는 Chrome과 Node.js에서 실행합니다. 게임 자체에는 테스트 패키지가 필요하지 않습니다. 로컬 서버를 실행한 후 저장소 루트에서 다음 명령을 사용합니다.

```sh
npm install --no-save --package-lock=false playwright-core
node tests/mobile.cjs
```

배포본은 `node tests/mobile.cjs https://happy77days.github.io/FPS-temple/`로 확인합니다. 브라우저 세션을 별도로 만들어 기존 사용자의 소원과 산책 기록을 건드리지 않습니다.

테스트는 25Mbps, 지연 50ms 조건에서 세로 390×844와 가로 844×390 화면을 사용합니다. 첫 방문과 재방문에 시작 버튼이 표시된 시간을 기록하고, 9개 미션 완료 후 재방문 시 기록은 0/9로 돌아가고 소원만 유지되는지 확인합니다. 동전은 눈금 위치에 맞춰 클릭하고 십이지신은 각 석상의 화면 좌표를 계산해 터치합니다. 동전 미션에서는 도착할 때 시점이 끊기지 않는지와 **다시 도전** 후에도 완료 기록이 남는지를, 포대화상에서는 1px 미만의 느린 문지르기도 누적되는지를 함께 확인합니다. 체감 난이도, 실기기 발열과 배터리 소모는 별도 확인이 필요합니다.
