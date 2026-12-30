# FPS-temple 작업 안내

부산 해동용궁사 1인칭 산책 게임. Three.js, 빌드 없음. `main` 브랜치가 GitHub Pages로 바로 배포된다.

## 코드 위치

장면과 미션별로 `js/` 아래에 나뉘어 있다. 수정 요청을 받으면 README의 "코드 찾기" 표에서 파일을 고르고, 그 파일 맨 위 주석으로 함수를 찾는다.

- `js/scenes/` 눈에 보이는 풍경 (하늘·바다, 마당, 연못, 대웅전 지붕, 자연물)
- `js/missions/` 미션. 파일 이름 앞 숫자가 미션 번호다. `flow.js`는 미션 시작과 종료 공통 처리
- `js/core/` 이동, 입력, 화면 표식, 소리, 상태, 로더와 렌더러
- `js/rehab/` 웹캠 재활 산책 (MediaPipe 로 팔 움직임을 읽어 걷고 두 손 미션을 한다). 기존 파일과는 `window.rehab?.on` 으로 감싼 몇 줄로만 이어져 있고, 꺼져 있으면 기존 게임에 영향이 없어야 한다. `records.js` 는 환자별 설정과 기록 저장소, `admin.js` 는 치료사용 관리자 모드 화면, `staff.js` 는 관리자 모드 로그인에 쓰는 직원 계정이다
- `index.html` 화면 뼈대와 CSS, 맨 끝에 스크립트 파일 목록과 로더

`js/vendor/`와 `js/data/`는 열지 않는다. 한 줄이 수십만 자라 읽기 도구가 막힌다. `js/vendor/mediapipe/`는 MediaPipe Tasks Vision 1.5.0 배포 파일과 포즈 모델이다.

## 고칠 때 지킬 것

- 파일은 `index.html` 끝의 목록 순서대로 실행되고 전역을 공유한다. 새 파일은 그 목록에 넣는다. 불러오는 즉시 실행되는 문장은 앞 파일에 정의된 것만 쓸 수 있다.
- `rnd()`를 쓰는 문장의 순서를 바꾸거나 사이에 끼워 넣지 않는다. 풍경 배치가 달라진다.
- `box()`, `col()`, `rock()`, `line()`은 `js/scenes/courtyard-lanterns.js`보다 앞 파일에서만 부른다.
- 코드 전체를 자동 정렬하지 않는다. 요청받은 부분만 고친다.
- 커밋과 push는 요청받았을 때만 한다.

## 확인 방법

```sh
python -m http.server 8000 --bind 127.0.0.1     # 저장소 루트에서
node tests/mobile.cjs                           # Chrome과 playwright-core 필요
```

테스트는 모바일 화면으로 9개 미션을 끝까지 진행한다. 재활 모드를 고쳤으면 `node tests/rehab.cjs`(가짜 손목 좌표로 여섯 미션 진행, 약 4분)도 돌린다. 환자 기록, 치료사 설정, 관리자 모드와 직원 로그인(`js/rehab/records.js`, `admin.js`, `staff.js`, `stages.js` 의 기록 부분)을 고쳤으면 `node tests/rehab-admin.cjs`(약 1분)도 돌린다. 한 손 방향 판별(`js/rehab/walk.js`의 `control`, `calibTick`)이나 손목 추적(`js/rehab/tracker.js`)을 고쳤으면 `node tests/rehab-sim.cjs`(카메라 원근과 떨림을 흉내 낸 방향 인식 검사, 약 17분)도 돌린다. playwright-core는 저장소 밖에 설치하고 `NODE_PATH`로 지정하면 저장소에 `node_modules`가 생기지 않는다.
