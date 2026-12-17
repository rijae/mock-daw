# 모의DAW

드럼 시퀀서, 라이브 건반, 원샷 LP를 한 화면에서 가지고 노는 작은 음악 놀이터. 빌드 없이 그대로 돌아가는 정적 웹 앱이다.

- iPhone Safari로 열고 공유 → "홈 화면에 추가"하면 앱처럼 설치된다(오프라인에서도 열림).
- 드럼 재생 줄의 마이크 단추를 켜면 주변에서 틀어 둔 음악을 듣고 템포와 박을 찾아 드럼을 거기에 맞춘다. 멈춰 있을 때 재생을 누르면 다음 박에서 시작한다.
- 화면 왼쪽 가장자리를 누른 채 폰을 기울이면 물이 차오르며 모든 소리에 로우패스 필터가 걸린다. 처음 한 번 동작 센서 권한을 묻는다.

## 파일 구성
- `index.html`: 화면의 뼈대. 아래 파일들을 차례대로 불러온다(순서가 곧 실행 순서).
- `css/`: 모양. 번호 순서대로 겹친다. `01-base`~`05-keys` 기본, `06-aero` 프루티거 에어로 옷, `07-dark-keys` 밤 테마 건반, `08-refine` 유리 다듬기, `09-flow` 하늘·언덕·풀밭과 떠 있는 재생 막대, `10-graded` 색 보정, `11-legible` 글자 가독성, `12-tide` 물 차오르기, `13-mic` 마이크 싱크 단추.
- `js/`: 동작. 일반 `<script>`들이라 맨 바깥의 `const`/`let`은 서로 함께 쓴다.
  - `gfilter` 전역 로우패스, `theme` 낮·밤
  - `core` 드럼 패턴 상태·저장·그리기, `drums` 드럼 소리와 재생 시계, 탭 템포
  - `keys-synth` 건반 오디오와 녹음 샘플, `keys-voices` 음색들(FELT 펠트 피아노, EP 일렉 피아노 등), `keys-play` 건반 누르기, `keys-dial` 음색 다이얼, `keys-fx` 효과 띠와 피치 휠, `keys-tempo` 박자 맞추기, `mic-sync` 마이크로 템포·박 찾아 드럼 맞추기(`mic-worklet`은 그 오디오 처리기)
  - `fold` 접기, `keyboard-shortcuts`, `oneshot` 원샷 LP, `boot` 시작
  - `moon` 달 사진 위치, `fruits` 복셀 과일, `sky-hdr` 하늘, `flow` 재생 막대·되돌리기, `parallax`, `grade` 색 보정, `tide` 물 차오르기, `sw-register` 오프라인 설치
- `assets/`: 글꼴, 사진, 건반 샘플(`felt-*.m4a`, `brss-*.m4a`), 원샷 녹음(`gunload.wav`, `soda.wav`).
- `sw.js`: 오프라인 캐시. 코드는 늘 새로 받고, `assets/`를 바꿀 때만 `VERSION`을 올린다.

## 라이선스
- 코드: MIT (`LICENSE`)
- 소리·글꼴·사진 등 외부 소재는 각자의 라이선스를 따른다: `THIRD_PARTY_NOTICES.md`, 글꼴 라이선스 전문은 `OFL-*.txt`
