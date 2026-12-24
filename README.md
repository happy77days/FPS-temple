# 해동용궁사 · 새벽의 소원

[게임 실행](https://happy77days.github.io/FPS-temple/) · [게임 코드](index.html) · [3D 모델과 텍스처](assets/)

부산 해동용궁사를 모티브로 만든 Three.js 1인칭 산책 게임입니다. 시작 화면이 100%가 되면 **게임 시작**을 누릅니다. 화면을 끌어 시선을 바꾸고 바닥을 눌러 걷습니다. 산책 기록이나 미니맵의 번호를 누르면 해당 장소로 이동합니다.

## 실행과 배포

저장소 루트에서 `python -m http.server 8000 --bind 127.0.0.1`을 실행하고 [로컬 게임](http://127.0.0.1:8000/)을 엽니다. 별도 빌드 없이 HTML과 에셋을 함께 제공합니다. 공개 버전은 상대 경로로 모델을 요청하므로 `index.html`만 복사해 열면 에셋이 로드되지 않습니다.

`main` 브랜치를 GitHub Pages로 배포합니다. 모델을 교체할 때는 새 파일 이름과 HTML 참조를 함께 커밋해야 브라우저 캐시에 남은 이전 모델과 섞이지 않습니다.

## 코드 찾기

`index.html`에서 다음 함수명을 검색하면 해당 기능으로 이동할 수 있습니다. Three.js 라이브러리와 인라인 데이터가 포함되어 있으므로 전체 파일 자동 정렬은 피하는 편이 좋습니다.

| 영역 | 주요 함수와 객체 | 역할 |
| --- | --- | --- |
| 시작 화면 | `dawn`, `registerModels`, `modelBytes`, `takeModel`, `sceneTexture` | 파일 수신, 이미지 준비, 모델 배치 및 첫 화면 렌더링을 추적합니다. 실패 시 재시도를 표시합니다. |
| 사찰과 자연 | `loadDaeung`, `installScene`, `loadNature`, `animateCoast`, `swimKoi` | 대웅전, 다리, 석상, 연못, 폭포, 해안과 물 반사를 배치하고 갱신합니다. |
| 입력과 이동 | `clickWalk`, `visitMission`, `pathTo`, `followPath`, `approachMission` | 터치한 물체를 판별하고 장애물을 피해 걸어간 뒤 체험을 시작합니다. |
| 화면과 성능 | `frame`, `mobileFrame`, `size`, `hud`, `drawmap` | 모바일에서는 초당 최대 30프레임을 목표로 렌더링 해상도를 조정합니다. 미니맵 변경이 없으면 이전 그림을 그대로 사용합니다. |
| 야외 체험 | `startPlay`, `playClick`, `handMotion`, `fitHands` | 미션 상태와 손동작, 소품 위치 및 판정을 관리합니다. |
| 법당 | `sanctuary.prepare`, `loadRoom`, `sanctuary.tick`, `sanctuary.render` | 내부를 미리 준비하고 계단, 문, 체험 동작을 처리합니다. 모바일에서 문이 닫힌 동안 야외 장면을 생략합니다. |
| 소리 | `mixWater`, `setHallMix`, `hallEffect`, `pickPrayer` | 위치와 방향에 따른 물소리, 문과 목탁 효과음, 법당 안에서만 반복되는 천수경(assets/cheonsugyeong.mp3)을 처리합니다. 직접 다른 파일을 선택하면 해당 음원은 현재 실행에만 적용됩니다. |
| 기록 | `done`, `count`, `update`, `restoreWishes` | 미션별 완료 여부와 진행도를 현재 산책에 반영하고 연등 소원만 브라우저에 저장합니다. |

## 미션별 완료 기준

| 번호 | 미션 | 완료 기준 | 코드에서 찾을 이름 |
| --- | --- | --- | --- |
| 1 | 동전 던지기 | 눈금이 금빛 영역에 있을 때 던져 3회 성공 | `heldPower`, `syncBowlCoins`, `coinDone` |
| 2 | 연등 달기 | 빈자리에 20자 이내 소원을 작성해 걸기 | `wishInput`, `putWish`, `wishColumns`, `showWish` |
| 3 | 12지신 찾기 | 서로 다른 석상 12개 기록 | `recordGuardian`, `found` |
| 4 | 일출 보기 | 일출을 11초간 감상. 합장은 선택 사항 | `handMotion`, `sun` |
| 5 | 포대화상 배 문지르기 | 금빛 영역 안에서 누른 채 충분한 거리만큼 문지르기 | `rubPointer`, `finishShrine` |
| 6 | 복전함 공양하기 | 가상 동전 넣기 동작 완료 | `giveCoin`, `offered` |
| 7 | 법당 합장하기 | 법당에서 합장 동작 완료 | `pray`, `hallBow` |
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

테스트는 25Mbps, 지연 50ms 조건에서 세로 390×844와 가로 844×390 화면을 사용합니다. 첫 방문과 재방문에 시작 버튼이 표시된 시간을 기록하고, 9개 미션 완료 후 재방문 시 기록은 0/9로 돌아가고 소원만 유지되는지 확인합니다. 동전은 눈금 위치에 맞춰 클릭하고 십이지신은 각 석상의 화면 좌표를 계산해 터치합니다. 체감 난이도, 실기기 발열과 배터리 소모는 별도 확인이 필요합니다.
