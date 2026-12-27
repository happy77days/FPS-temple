# 해동용궁사 · 새벽의 소원

[게임 실행](https://happy77days.github.io/FPS-temple/) · [게임 코드](js/) · [3D 모델과 텍스처](assets/)

부산 해동용궁사를 모티브로 만든 Three.js 1인칭 산책 게임입니다. 시작 화면이 100%가 되면 **게임 시작**을 누릅니다. 화면을 끌어 시선을 바꾸고 바닥을 눌러 걷습니다. 산책 기록이나 미니맵의 번호를 누르면 해당 장소로 이동합니다.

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
| 손 모델과 손 자세, 손목에서 이어지는 팔(방향·굵기·팔꿈치 자리) | `js/core/hands.js` | `fitHands`, `soften`, `armGLSL`, `armAxes`, `armCuts`, `armSwell`, `armLead`, `updateArms` |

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

`js/vendor/three-bundle.js`(Three.js, GLTF 로더, Meshopt 디코더)와 `js/data/`(효과음, 연등 모델 데이터)는 고칠 일이 없는 파일입니다. 한 줄이 매우 길어 편집기에서 열거나 자동 정렬하지 않는 편이 좋습니다.

### 파일을 나눌 때 지킨 규칙

- 모든 파일은 일반 스크립트이고 전역 변수와 함수를 함께 씁니다. `index.html` 끝의 파일 목록 순서대로 실행되므로, 파일을 불러오는 즉시 실행되는 문장은 앞 파일에 정의된 것만 쓸 수 있습니다. 함수 안에서 나중에 실행되는 코드는 뒤 파일의 것도 쓸 수 있습니다.
- 풍경 배치는 시드 난수 `rnd()`의 호출 순서로 정해집니다. `rnd()`를 쓰는 문장의 순서를 바꾸거나 사이에 끼워 넣으면 바위와 자갈의 모양이 달라집니다.
- `box()`, `col()`, `rock()`, `line()`으로 등록한 조각은 `js/scenes/courtyard-lanterns.js` 끝에서 한꺼번에 만들어지므로 그보다 앞 파일에서만 부릅니다.
- 새 파일을 추가하면 `index.html` 끝의 파일 목록에도 넣습니다.
- `index.html`은 각 파일을 실행하기 전에 서버에 변경 여부를 확인합니다. 그래서 배포 직후 새로고침해도 새 코드가 바로 실행되고, 버전 번호를 따로 올릴 필요가 없습니다. 배포가 없는 동안에는 파일을 다시 받지 않습니다. GitHub Pages는 배포할 때마다 모든 파일을 새것으로 알리므로 배포 직후 첫 접속에서는 스크립트 전체(약 1.4MB)를 한 번 다시 받습니다.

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
