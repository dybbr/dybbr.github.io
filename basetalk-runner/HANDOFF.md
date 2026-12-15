# 베이스톡 러너 인계 문서 (HANDOFF, BR-인계-01)

- 작성: 2026-12-03
- 이 파일은 배포 저장소에 `basetalk-runner/HANDOFF.md`로 올라갑니다. **공개 저장소**이므로 개인 정보, 토큰, 외부 계약 이야기는 넣지 않습니다.
- 경로 읽는 법
  - `basetalk-runner/...` = 배포된 폴더 (웹에 올라간 것: `game/`, `songs/`(meta·lrc만), `charts/`, `m/`, `index.html`)
  - `D:\클로드\base-runner\...` = **원본 개발 폴더** (로컬 git). `tools/`, `prep_songs.py`, `make_web.py`, `make_package.py`, `SPEC.md`, mp3는 여기에만 있음
  - 이 문서에서 앞에 아무것도 없는 `game/`, `tools/` 같은 경로는 원본 개발 폴더 기준이고, `game/`·`songs/`·`charts/`는 배포 폴더에도 같은 이름으로 있음
- 기준 커밋(인수인계 시점의 마지막 커밋): `34030bed` `[BR-엔진-44·45] 폰 모드 UI 최적화 + 터치 진단(?m&touchdebug)`. 본문의 `main.js` 줄 번호는 그 직전 `3b27e697` 기준이라 조금 어긋날 수 있으니, 안 맞으면 함수 이름으로 찾으세요.
- 이 문서 하나만 읽고 베이스톡 러너를 이어서 개발하고 bstalk Firebase로 옮길 수 있게 썼습니다.
- 인수인계 시점에 원래 계정 쪽 작업은 모두 멈췄고, `game/`에 커밋 안 된 변경은 없습니다. 이 저장소의 `basetalk-runner/`가 최종본입니다.
- 원본 개발 폴더의 `SPEC.md`, `tools/`, `prep_songs.py`, `make_web.py`, `make_package.py`, `package/`, `design/`도 `basetalk-runner/dev/`에 같이 올렸습니다(mp3와 `grid.json`은 제외). 같이 볼 문서: `SETUP.md`(개발 환경·규칙), `skills/`(쓰던 스킬 복사본).

---

## 1. 개요

| 항목 | 내용 |
|---|---|
| 이름 | **베이스톡 러너 (BASETALK RUNNER)**. 폴더 이름 `base-runner`는 그대로 둠 |
| 무엇 | 대연초 야구부 응원곡 리듬 게임. EZ2DJ 계열 세로 낙하형이지만 디자인은 독자적임. 턴테이블 없음 |
| 곡 | **381곡** (2~6학년 선수 등장곡, 롱 버전, 추가곡). `songs/index.json` |
| 키 모드 | 4키, 5키, 6키, 8키. 키 모드마다 스킨이 다름 (5절) |
| 난이도 | 쉬움, 보통, 어려움 (노트 난이도) + 판정 EASY, NORMAL, HARD (따로 고름) |
| 판정 | HOMERUN / HIT / BUNT / OUT |
| 그래픽 | **실사풍** 지향 (만화풍 아님). 실사 배경 이미지는 아직 없음 (12절) |
| 기록 | 지금은 기기 안 localStorage에만 있음. 공용 랭킹은 bstalk 이전 때 Firestore로 만듦 (10, 11절) |

### 1.1 PC·태블릿용과 폰용의 차이

같은 `game/` 코드 하나를 주소로 나눠 씁니다. 기기를 자동으로 판별하지 않습니다.

| | PC·태블릿 `/basetalk-runner/` (→ `game/`) | 폰 `/basetalk-runner/m/` (→ `game/?m`) |
|---|---|---|
| 키 모드 | 4·5·6·8키 고름 | **4키 고정**, 키 모드 버튼 없음 |
| 조작 | 키보드 + 마우스, 터치도 됨. 모든 동작에 화면 버튼도 있음 | 터치만. 레인 아래 글자 없는 터치 패드 4개 |
| 화면 | 가로. 곡 선택은 휠(기본·리스트·다이얼), 오른쪽 패널 | **세로** 기본(가로도 깨지지 않음). 큰 카드 목록 + 아래 바(난이도·설정·시작), 나머지 설정은 아래에서 올라오는 시트 |
| 플레이 화면 | 스킨별 레인 + 옆 패널(가사, 점수, 라이프 캡슐) | 위쪽 얇은 띠(가사·점수·라이프·일시정지) + 레인이 화면 폭과 맨 아래까지 |
| 안내 문구 | 키 안내(Enter, Esc, 키캡 글자) 있음 | **키보드 안내 없음**. 타이틀은 'TOUCH START · 화면을 터치하세요' |
| 저장 | localStorage `br.` 접두어 | `brm.` 접두어 (설정과 기록이 PC와 따로) |
| 그 밖 | | 스크롤·확대·길게 누르기 메뉴·당겨서 새로고침 막기, 안전 영역 피하기, 버튼 44px 이상, 시작 때 전체 화면 요청, 홈 화면 추가(`manifest.webmanifest`), FPS가 낮으면 이펙트 줄임 |

둘 다 Wake Lock(플레이 중 화면 꺼짐 방지), 음원 받기, 싱크 보정은 같습니다.

---

## 2. 현재 상태와 주소

| 무엇 | 주소, 위치 |
|---|---|
| 태블릿, PC (4·5·6·8키) | https://dybbr.github.io/basetalk-runner/ → `game/`으로 넘어감 |
| 스마트폰 (4키 전용, 세로) | https://dybbr.github.io/basetalk-runner/m/ → `game/?m`으로 넘어감 (기기 자동 판별 없음, 주소로만 나눔) |
| PC 오프라인 zip | `python make_package.py` → `D:\클로드\배포\BASETALK_RUNNER_YYYYMMDD.zip` (mp3 포함, `START_GAME.bat` 더블클릭으로 실행) |
| 소스 | `D:\클로드\base-runner` 로컬 git. **원격 저장소 없음** |
| 원본 음원, 엑셀 | `D:\클로드\대연초_응원곡` (`응원곡_목록.xlsx`에 CDN 주소 열이 있음, `_분석/곡분석.csv`) |
| 화면 시안 캔버스 | https://claude.ai/artifact/MQs4EUMxjgCTeFWNZmfaG8 (화면 시안) |
| 난이도, 휠, 음원 받기 시안 | https://claude.ai/artifact/UrNwEfVoKjzG7rjjXiSsyn |
| 로컬 시안 | `design/Main.dc.html`, `Dugout.dc.html`, `Diamond.dc.html`, `Records.dc.html`, `design/배경_프롬프트.md` |

로컬 실행
```
cd D:\클로드\base-runner
python -m http.server 8080
```
→ http://localhost:8080/game/ (폰 모드는 `/game/?m`)

확인용 주소 꼬리표 (`game/main.js` 55~58줄, 193줄)

| 꼬리표 | 하는 일 |
|---|---|
| `?m` | 스마트폰 4키 전용 모드. 설정과 기록은 `brm.` 접두어로 PC와 따로 저장 |
| `?auto`, `?auto=8` | 자동 플레이, 숫자만큼 처음 노트를 일부러 놓침 |
| `?web` | 로컬 mp3가 있어도 받기 모드로 (음원 받기 확인용) |
| `?touchdebug` | 탭한 곳, 인식된 레인, 판정 오차를 화면에 점으로 |
| `?build` | 로컬에서도 빌드번호 꼬리표 방식으로 모듈을 읽음 |

---

## 3. 구조

```
base-runner/
├─ SPEC.md              공통 규격 v1~v12 (팀장 작성)
├─ songs/               곡 381개: index.json, <id>/song.mp3(로컬만), meta.json, lyrics.lrc
├─ charts/<id>/         {4,5,6,8}k-{easy,normal,hard}.json (곡마다 12개), grid.json, sections.json
├─ game/                HTML/JS 게임 (빌드 도구 없음, ES 모듈 그대로)
├─ tools/               Python 채보 생성, 검사, 레벨, LRC
├─ package/             zip용 실행 파일 (START_GAME.bat, server.ps1, 읽어주세요.txt)
├─ design/              시안과 배경 프롬프트 (미커밋)
├─ prep_songs.py        원본 음원과 엑셀 → songs/
├─ make_web.py          웹 배포 폴더 (mp3 제외)
└─ make_package.py      PC 오프라인 zip (mp3 포함)
```

### 3.1 game/ 파일

| 파일 | 줄 | 역할, 주요 함수 |
|---|---|---|
| `index.html` | | 모든 화면(타이틀, 곡 선택, 플레이, 결과, 싱크, 키 설정, 가사 편집기, 받기 창, 저장 공간), CSS, 개발자 칸 `#devBox`. 끝부분 스크립트가 `version.js`를 읽고 importmap으로 모듈 주소에 `?v=빌드번호`를 붙임 |
| `main.js` | 1,647 | 화면, 입력, 소리, 그리기 전부. `MODES`(15), `SKINS`(24), `setMode`(40), `store`(60, 접두어 `SP`), 오디오 잠금 해제(133~142), Wake Lock(149), `fitScreen`(163), `loadSongs`(188), 받기 창 `renderDlSetup`(278), 저장 공간 `renderDlSet`(324), `requestStart`(536), `perfFrame`(672), 전곡 오토 `batchNext`/`batchEnd`(697~), `homerunSound`(742), `hitSound`(761), `loadChart`(847), `loadBuffer`(855), `startGame`(875), `outLat`(915), `songNow`(916), `handle`(918), `onDeath`(952), `frame`(996), `autoPlay`(1025), `draw`(1204), `drawLife`(1371), `evLag`(1490), `lanePress`(1491), `laneRelease`(1507), 터치(1511), `endGame`(1532), `renderRank`(1571), `syncTap`(1664) |
| `engine.js` | 200 | 판정, 점수, 라이프의 순수 모듈 (화면 없음, Node에서도 돌아감). 4절 |
| `fx.js` | 256 | 판정 이펙트. 입자 풀 300, `judgeFx`, `tickFx`, `chordFx`, `holdSpark`, `holdEndFx`, `drawFx`, `drawJudge`, `drawMilestone`, `resetFx` |
| `capsule.js` | 158 | 라이프 유리 캡슐 `createCapsule().draw(...)`, `lifeColor()` |
| `bg.js` | 91 | 곡 선택 배경. `songs/<id>/bg.mp4`가 있으면 영상, 없으면 BPM에 맞춘 절차적 배경, `genreHue()` |
| `title.js` | 293 | 타이틀 인트로 `startTitle({full, tickerText, unlock, done})`, 전광판(곡별 1위) |
| `lrc.js` | 86 | `parseLrc`, `lyricAt`, `fmtLrcTime`, `toLrc`, `lyricTexts` (단어 타이밍 포함) |
| `lyrics.js` | 163 | `loadLrc`, `karaoke`(노래방 와이프), `lyricEditor`(가사 타이밍 편집기, 저장은 lrc 파일 내려받기) |
| `audiostore.js` | 119 | 음원 받기와 IndexedDB 저장. 8절 |
| `version.js` | 3 | `window.BR_BUILD` 빌드번호 (`make_web.py`가 자동으로 바꿈) |
| `manifest.webmanifest`, `icons/` | | 폰 홈 화면 추가용 (start_url `../game/?m`, 아이콘 192·512). 서비스워커는 없음 |
| `test-chart.json` | | 채보가 없을 때 쓰는 16박 테스트 패턴 (6키만) |
| `tests/engine.test.js` | | Node 테스트 (`node game/tests/engine.test.js`) |
| `tests/lrc.test.js` | | LRC 테스트 |
| `tests/human-bot.js` | | 사람 경로 봇. 브라우저에서 `runHumanBot({jitter: 30})` |

### 3.2 SPEC.md 버전 요약

| 버전 | 내용 |
|---|---|
| v1 | 기본 규격: 폴더, 채보 JSON, 판정 4단계, 점수 100만, 결과 객체 |
| v2 | 판정 시간창을 EZ2 계열 수준으로(NORMAL ±40, HARD ±22), 점수 비율 1 / 0.5 / 0.15 / 0 |
| v3 | 롱노트 홀드 틱(콤보와 점수), 끝에는 판정 없음 |
| v4 | 배속 1~8배 0.5 단위, 1배속 = 2,000ms 낙하 |
| v5 | 키 모드 4·6·8키와 모드별 스킨, 랭킹은 곡 × 모드 × 난이도 |
| v6 | 라이프 0~100(시작 60), 탈락 연출, 위기 상태, 연습 모드, 피버(콤보 100) |
| v7 | 5키(ZSXDC 지그재그), 모든 모드 키 배치 변경 |
| v8 | 등급 9단계 SSS~F, PERFECT / FULL COMBO 배지 |
| v9 | 노래방 가사(LRC), 가사 타이밍 편집기 |
| v10 | 연타 어뷰징 방지 (누른 레인만 판정, 너무 이른 누름은 OUT 소모, 공타 라이프 −2, 난타 잠금, 전체 동시 누름 반복은 공타) |
| v11 | 롱노트 틱 8분 → 16분 |
| v12 | 곡마다 다른 밀도와 복잡도, 레벨 쉬움 1~3, 보통 4~6, 어려움 7~10 (백분위) |

---

## 4. 엔진 핵심

### 4.1 시계와 지연 보정

- 판정 시계: `songNow() = (ctx.currentTime - G.startAt) * 1000 - G.lat + opt.offset` (`main.js:916`). 기준은 `AudioContext.currentTime`입니다.
- 출력 지연: `outLat()`(`main.js:915`) = `ctx.outputLatency || ctx.baseLatency`. **판이 시작될 때 한 번 재서** `G.lat`에 넣습니다. 이걸 빼야 귀에 들리는 박자에 맞습니다(커밋 `4f4c19e2`, BR-엔진-22). 빼기 전에는 블루투스 이어폰 같은 기기에서 사람이 늦게 친 것으로 판정됐고, 공타와 OUT을 같이 받아 탈락까지 갔습니다.
- 사용자 싱크 오프셋: 싱크 화면 `syncTap()`(100BPM 박에 탭, 원을 탭해도 됨) → `opt.offset`(localStorage `offset`). 결과 화면의 '싱크 보정에 반영' 버튼은 10개 넘게 맞히고 평균 오차가 5ms 넘게 치우쳤을 때만 켜집니다(오토 판 제외).
- 폰 오디오 잠금 해제(`main.js:133~142`, `3b27e697`): 폰 브라우저, 특히 아이폰 Safari는 손가락을 **뗄 때**만 소리를 켜 줍니다. `touchend`, `pointerup`, `click`, `keydown`마다 오디오가 꺼져 있으면 다시 켜고, 처음에 무음을 한 번 재생합니다. 오디오가 꺼진 채로 있으면 판정 시계가 멈춰 노트가 안 움직입니다. **실제 아이폰에서는 아직 확인하지 않았습니다.**

### 4.2 판정, 점수, 등급 (`engine.js`)

| 무엇 | 이름 | 값 |
|---|---|---|
| 판정 시간창 | `WINDOWS`, `judgeDelta(delta, level)` | EASY ±60/110/160/200, NORMAL ±40/85/130/170, HARD ±22/55/90/120 ms (HOMERUN/HIT/BUNT/OUT). 배속과 상관없음 |
| 점수 | `WEIGHT`, `calcScore(c, total)` | 1,000,000 ÷ 전체 노트 수(틱 포함) × (1 / 0.5 / 0.15 / 0). **합계에서 한 번만 반올림**(노트마다 반올림하면 만점이 어긋남). 서버도 같은 방식이어야 함 |
| 등급 9단계 | `GRADES`, `grade(score, failed)` | SSS = 1,000,000 / SS ≥ 980,000 / S ≥ 950,000 / A ≥ 900,000 / B ≥ 800,000 / C ≥ 700,000 / D ≥ 600,000 / E ≥ 500,000 / F. 탈락하면 F. 화면은 저장된 grade 대신 다시 계산 |
| 배지 | `badge({counts, failed})` | OUT 0 → FULL COMBO, 전부 HOMERUN → PERFECT |
| 라이프 | `LIFE`, `LIFE_START=60`, `LIFE_MUL`, `lifeAfter()` | HOMERUN +0.8, HIT +0.4, BUNT −1, OUT −6, 틱 +0.2, 공타 −2. 콤보 50마다 +5. EASY ×0.7, HARD ×1.3 |
| 탈락 | `createPlay(..., {noFail})`, `main.js` `onDeath()` | 라이프 0이면 탈락. 0~1.5초 감속(playbackRate 1→0.3, 소리 줄임, 회색 화면), 'OUT! 경기 종료', 결과에 '탈락 · 곡 진행 xx%'. 탈락 판과 연습 모드 판은 TOP10 제외 |
| 위기 | `main.js` `lifeState()`, `heartbeat()` | 20 이하: 붉은 맥박, 심장 박동음, 900Hz 저역 통과. 30 넘게 회복하면 '반격!' |
| 피버 | `FEVER_COMBO = 100` | 콤보 100 이상이면 배경이 강해짐, 끊기면 해제 |

### 4.3 연타 방지 v10, 롱노트 v11, 레벨 v12

- 연타 방지 (`createPlay()` 안 상수 `MASH_N=3, MASH_MS=200, LOCK_MS=300, CHORD_MS=30, CHORD_N=4, CHORD_REPEAT_MS=1000`)
  - 누른 레인의 노트만 판정합니다.
  - BUNT 범위 밖이지만 OUT 범위 안에서 누르면 그 노트는 OUT으로 소모됩니다.
  - 그 레인에 노트가 없을 때 누르면 공타: 라이프 −2, 콤보 유지, 결과에 '공타 n회'.
  - 같은 레인을 200ms 안에 3번 누르면 300ms 동안 그 레인을 판정하지 않습니다(롱노트를 누르고 있는 레인은 예외).
  - 4개 이상 동시 누름이 1초에 2번 넘으면 공타입니다.
- 롱노트 v11: `tickInterval(bpm) = 60000 / bpm / 4`(16분), `tickCount(len, bpm) = floor(len ÷ 간격)`. 틱마다 콤보 +1, 점수는 HOMERUN 1개. 일찍 떼면 남은 틱은 전부 OUT입니다.
- 레벨 v12: 채보 JSON의 `level`을 그대로 표시합니다(없으면 옛 계산). 7.2절.

### 4.4 입력

- 키보드와 터치 모두 `evLag(e) = min(250, performance.now() - e.timeStamp)`(`main.js:1490`)만큼 당겨서 **실제로 누른 순간**으로 판정합니다(`21a8352a`). 메인 스레드가 밀려도 늦게 판정되지 않습니다.
- `lanePress(l, lag)`(1491) → `G.P.press(l, songNow() - lag)` → `handle(evs)`(918). 뗄 때 `laneRelease`(1507).
- 터치: 캔버스 `pointerdown`(1511)에서 `pointerId`마다 레인을 기억하고 `pointerup`/`pointercancel`에서 뗍니다. 손가락마다 따로 판정합니다.
- `keydown`의 `e.repeat`은 무시합니다. 키보드로만 되던 동작은 모두 화면 버튼으로도 됩니다(`fa40a4eb`, 휴대폰은 누르는 곳 44px 이상).

### 4.5 보기 효과, 표시, 디버그, 오토

| 무엇 | 위치 | 설명 |
|---|---|---|
| 배속 | `engine.noteY()`, `clampSpeed()`, `main.js` `setSpeed()` | 1~8배 0.5 단위, ↑↓와 숫자 1~8, 플레이 중 −/+ 버튼. 판정에 영향 없음 |
| 보기 효과 (`bbb20c5a`) | `MODS = ['accel','hidden','sudden']`, `renderMods()` | 가속 ACC(화면 배속 0.5배 → 2배), 히든 HID(판정선 쪽 30%에서 가려짐), 서든 SUD(위쪽 30% 가림). 판정과 시계는 그대로. 기록에 `mods`, TOP10에서 빼지 않고 배지만 표시 |
| FPS 표시 | `perfFrame(now)`(672), 개발자 칸 `devFps` | 최근 0.5초 FPS, 3초 안 최저, 가장 긴 프레임. 폰은 FPS가 2초 넘게 50 아래면 입자와 빛 번짐을 줄임 |
| 디버그 모드 (`12377fa4`) | 개발자 칸 | 실시간 입력 로그(곡ms, 키, 가까운 노트 차이, 판정, 처리 경로), 노트마다 판정 범위 띠, 결과에서 입력 로그 CSV 받기. 디버그 판은 기록 안 함 |
| 오토 | `engine.autoStep(P, from, now, skip)`, `main.js` `autoPlay()` | 지난 노트를 노트 시각까지 진행하고 노트 시각에 정확히 누름. 화면에 AUTO, 기록 안 함 |
| 전곡 오토 (`1dcf04d4`) | `batchNext()`, `batchEnd()` | index.json 순서로 지금 키 모드·난이도·판정으로 오토, 결과 3초 뒤 다음 곡, Esc로 중단, 요약표(점수, 등급, OUT, 공타, 완주/탈락) |
| 개발자 칸 열기 | Ctrl+Shift+D, 또는 곡 선택 제목을 1초 길게 누르기 | 오토, 놓칠 개수, FPS, 디버그, 전곡 오토 |
| 사람 경로 봇 | `game/tests/human-bot.js` | 진짜 KeyboardEvent로 입력부터 판정까지 전부 거침. `window.__br`, `window.__lastResult`로 확인 |
| 타격음 | `hitSound()`(761), `homerunSound(lv)`(742) | 부드러운 '톡'(사인 330→150Hz, 3ms 어택, 2.2kHz 저역 통과). 설정 켜기/끄기·볼륨. 연속 HOMERUN 단계별 소리 |

---

## 5. 키 모드와 스킨

| 모드 | 기본 키 | 스킨 | 흰/파랑 |
|---|---|---|---|
| 4키 | D F J K | 더그아웃 | 흰 파 \| 파 흰 |
| 5키 | Z S X D C | 더그아웃 (지그재그: 아래 흰 Z X C, 위 파랑 S D) | 흰 파 흰 파 흰 |
| 6키 | S D F J K L | 아레나 (키캡 크기 차등 `SIZE6`) | 흰 파 흰 \| 흰 파 흰 |
| 8키 | A S D F J K L ; | 다이아몬드 (원근 `persp(y)`, `PX()`, `quad()`) | 파 흰 파 흰 \| 흰 파 흰 파 |

- 정의: `main.js` `MODES`(15), `SKINS`(24), `setMode(k)`(40). 스킨은 배경, 레인, 노트, 판정선, 키캡만 다르고 나머지는 공용입니다.
- 키 배치 변경: 곡 선택 '키 설정' → `br.keymap.<k>`에 저장, '기본값으로'. Esc, Enter, ↑↓, 숫자 1~8은 예약 키라 거부. 동시 입력 테스트(노트북 키보드 고스팅 확인)가 있습니다.
- **폰(`?m`)은 4키 터치 전용**: 키 모드 숨김, 세로 화면, 버튼 중심, 키보드 안내 없음, 터치 패드에 글자 없음, 레인과 패드가 화면 맨 아래(안전 영역 위)까지. 곡 선택은 큰 카드 목록 + 아래 바(난이도, 설정, 시작), 나머지 설정은 아래에서 올라오는 시트. 플레이 중 화면 꺼짐 방지(Wake Lock), 시작 때 전체 화면 요청.

---

## 6. 데이터 형식

### 6.1 `songs/index.json`
곡 id 배열 381개. id 규칙: `<등번호>_entry`(등장곡 숏), `<등번호>_long`, `<등번호>_ex<n>`(추가곡), 시제품 3곡은 `<등번호>_proto_<곡>`(예: `03_proto_jiljoo`).

### 6.2 `songs/<id>/meta.json`
```json
{ "id": "02_entry", "no": 2, "player": "(선수 이름)", "grade": 5, "version": "숏(등장곡)",
  "title": "(곡 제목)", "genre": "신스팝", "bpm": 160.0, "measuredBpm": 161.5,
  "firstBeatSec": 0.604, "durationSec": 106.5, "highlightStartSec": 41.15,
  "lyrics": "[Intro]\n...", "audioUrl": "https://(CDN 주소)/....mp3", "sizeBytes": 3410014 }
```
- `bpm`은 엑셀 값(정확), `measuredBpm`은 분석 값(참고). `highlightStartSec`는 곡 선택 미리듣기 시작점(20초 루프).
- `audioUrl`, `sizeBytes`는 웹 받기용. **bstalk 이전 때는 `audioUrl`만 바꾸면 됩니다** (10절).

### 6.3 채보 `charts/<id>/<keys>k-<diff>.json`
```json
{ "version": 1, "song": "02_entry", "keys": 4, "difficulty": "easy", "bpm": 165.978, "level": 2,
  "notes": [{ "t": 1342, "lane": 0 }, { "t": 2000, "lane": 3, "len": 450 }] }
```
- `t`는 음원 시작부터 ms(정수, 오름차순), `lane`은 0부터, `len`이 있으면 롱노트. 같은 `t` = 동시치기, 같은 레인 겹침 금지.
- 엔진은 레인 수를 `keys`에서 읽습니다(코드에 고정 금지). 롱노트 틱은 채보의 `bpm`을 씁니다.
- 같은 폴더의 `grid.json` = `{bpm, beatsMs, shuffle?, gen: 3}`(보정된 박 격자, 검사와 레벨 계산에 씀), `sections.json` = 곡 구조.

### 6.4 `songs/<id>/lyrics.lrc` (단어 타이밍 확장)
```
[00:10.33]<00:10.33>첫째 <00:11.14>단어 <00:11.96>셋째
```
- 줄 시작 `[mm:ss.xx]`, 단어 시작 `<mm:ss.xx>`(enhanced LRC). 줄 끝은 다음 줄 시작 또는 빈 줄 `[mm:ss.xx]`. `[Verse]` 같은 태그 줄은 넣지 않습니다.
- 플레이 화면에 지금 줄(단어마다 색이 차오름) + 다음 줄. 편집기에서 고친 뒤 내려받은 lrc를 사람이 `songs/<id>/`에 덮어씁니다.

### 6.5 기록 JSON (localStorage `br.rank.<song>.<keys>k.<diff>`, 폰은 `brm.` 접두어)
```json
{ "song": "02_entry", "keys": 4, "difficulty": "normal", "judge": "NORMAL",
  "score": 912345, "grade": "A", "maxCombo": 312,
  "counts": { "homerun": 0, "hit": 0, "bunt": 0, "out": 0 },
  "empty": 0, "errMean": -3, "errN": 280, "outWhy": { "early": 0, "late": 0, "miss": 0 },
  "playedAt": "2026-12-02T12:00:00Z", "nickname": "",
  "failed": false, "progress": 100, "practice": false, "mods": ["hidden"] }
```
- 만드는 곳: `main.js` `endGame()`(1532). `counts` 합 = 노트 수 + 틱 수. 오토와 디버그 판은 저장 안 함.
- 그 밖의 localStorage 키(`br.` 또는 `brm.` 뒤): `offset`, `speed`, `nick`, `song`, `diff`, `judge`, `keys`, `keymap.<k>`, `mods`, `practice`, `sfxOn`, `sfxVol`, `showMs`, `fps`, `tab`, `wstyle`(휠 모양), `dlMode`, `dlAsked`, `dlGrades`.

---

## 7. 채보 생성 파이프라인 (`tools/`, Python + librosa + numpy + openpyxl)

| 순서 | 파일 | 하는 일 |
|---|---|---|
| 0 | `prep_songs.py` | `D:\클로드\대연초_응원곡`의 `응원곡_목록.xlsx`와 `_분석/곡분석.csv` → `songs/<id>/song.mp3`, `meta.json`, `index.json`. 전 학년 전곡(2026-12-02 결정) |
| 1 | `tools/make_charts.py` | **생성기 v3** (`gen: 3`). `fit_beats()`로 박 격자를 음원에 맞추고, `intensity()`로 곡 세기(BPM, 센 온셋, 장르)를 재서 초당 노트, 동시치기, 엇박, 롱노트를 곡마다 다르게 정함. 2초 칸마다 구간 세기(음량 순위 + 후렴)에 비례해 노트를 나눔. **칸마다 노트 몫 상한 = 그 칸의 온셋 수 + 1**(소리 없는 자리 노트 줄임, 넘친 몫은 다른 칸으로, `efc5dfae`). `DIFF` 표(난이도별 초당 노트), `MODES` 표(4키 0.8배, 동시치기 상한 2). `SHUFFLE`(셋잇단 곡), `STRUCTURED`(보컬 리듬을 따르는 채보) |
| 2 | `tools/make_structured.py` | 곡 구조(전주, 절, 후렴) 나누기, 보컬 리듬 채보 |
| 3 | `tools/make_lrc.py` | 가사가 없는 곡의 LRC 초안(구간 + 보컬 에너지) |
| 4 | `tools/levels.py` | 레벨 v12. 점수 = 평균 초당 노트 + 가장 빽빽한 4초×0.6 + 동시치기 비율×3 + 엇박 비율×3 + 롱노트 잡고 다른 키×2. 키 모드·난이도별 백분위로 쉬움 1~3, 보통 4~6, 어려움 7~10 |
| 5 | `tools/check_charts.py` | 검사. **오류(멈춤)**: 격자에서 3ms 넘게 벗어난 노트, 초당 노트 범위 밖, 동시치기 상한, 쉬움 같은 레인 연타, 양손 비율 40~60% 밖, 어려움 동시치기 묶음 25% 초과. **경고(통과 처리)**: 강한 온셋과의 평균 차이 > 15ms(어려움 40ms, 구조 채보 25ms) |
| 전곡 | `tools/regen_all.sh [로그]` | 학년별 25곡씩 채보 → LRC 없는 곡 LRC → 검사 → 커밋. 끊겨도 다시 실행하면 `grid.json`에 `gen: 3`이 없는 곡부터 이어서. 끝에 `levels.py` |
| 확인 | `tools/preview.py` | 채보 미리보기 |

실행 예: `python -I -X utf8 tools/make_charts.py 02_entry` → `python -I tools/levels.py` → `python -I tools/check_charts.py`

### 7.1 새 곡 1곡 추가 절차 (원본 개발 폴더 `D:\클로드\base-runner`에서)

필요한 것: Python 3 + `librosa`, `numpy`, `openpyxl`. 원본 음원 폴더 `D:\클로드\대연초_응원곡`.

1. **엑셀에 행 추가**: `D:\클로드\대연초_응원곡\응원곡_목록.xlsx`에 한 줄. 쓰는 열: 배번, 이름, 학년/나이, 버전(`숏`이면 id `<배번>_entry`, `롱`이면 `_long`, `추가 n`이면 `_ex<n>`), 곡 제목, 장르, BPM, 가사(`[Verse]`, `[Chorus]` 태그 포함), 파일 이름(13번째 열), **CDN 주소**(웹 받기용).
   mp3는 `D:\클로드\대연초_응원곡\<배번_이름 폴더>\<파일 이름>`에 둡니다(`prep_songs.py`가 파일 이름 앞부분으로 폴더를 찾음).
2. **분석 값 추가**: `D:\클로드\대연초_응원곡\_분석\곡분석.csv`에 그 파일의 `파일, 실측BPM, 첫박초, 길이초, 하이라이트시작` 행이 있어야 합니다. 없으면 `prep_songs.py`가 멈춥니다. (BPM은 엑셀 값을 먼저 씀. **박자가 일정한 곡**이어야 채보가 맞음)
3. `python -I -X utf8 prep_songs.py` → `songs/<id>/song.mp3`, `meta.json`(audioUrl, sizeBytes 포함), `songs/index.json`을 만듭니다. **전곡을 다시 쓰므로** 다른 곡의 meta를 손으로 고쳐 둔 게 있으면 먼저 확인하세요. 끝나면 `git diff songs/`로 새 곡만 바뀌었는지 봅니다.
4. **가사 타이밍(LRC)**: `python -I -X utf8 tools/make_lrc.py <id>` → `songs/<id>/lyrics.lrc`(단어 타이밍) + `charts/<id>/sections.json`(후렴 위치). 후렴 위치가 채보 밀도에 쓰이므로 채보보다 먼저 합니다.
5. **채보 생성**: `python -I -X utf8 tools/make_charts.py <id>` → `charts/<id>/grid.json` + 4·5·6·8키 × 쉬움·보통·어려움 12개. 출력의 "엑셀 bpm → 음원 bpm, 첫 박" 줄이 엑셀 BPM과 크게 다르면 엑셀 BPM이나 첫박초를 고치고 3번부터 다시.
6. **레벨**: `python -I tools/levels.py` (곡 id를 주지 말고 **전곡**으로 돌려야 백분위가 맞음. 다른 곡 레벨이 조금 바뀔 수 있음)
7. **검사**: `python -I tools/check_charts.py` → `OK: 모든 채보 통과`가 나와야 함. 온셋 경고는 통과 처리지만 그 곡은 들어 보고 확인.
8. **플레이 확인**: `python -m http.server 8080` → http://localhost:8080/game/ 에서 새 곡을 오토(`?auto`)와 손으로 한 판씩. 가사가 어긋나면 게임 안 '가사 타이밍 편집기'로 고치고 내려받은 lrc를 `songs/<id>/`에 덮어씀.
9. **커밋**: `songs/<id>/meta.json`, `lyrics.lrc`, `songs/index.json`, `charts/<id>/`, 바뀐 레벨. mp3는 커밋 대상이 아님(원본 폴더 git에만 있고 GitHub에는 절대 올리지 않음).
10. **배포**: `python make_web.py <출력폴더>` → 9절 절차로 `basetalk-runner/`에 올림. 웹 사용자는 새 곡을 `audioUrl`에서 받음.

여러 곡이면 `bash tools/regen_all.sh`가 4~7번을 학년별로 이어서 해 줍니다(새 곡은 `grid.json`에 `gen: 3`이 없으니 자동으로 포함).

---

## 8. 음원 정책과 받기

- **MP3는 어떤 GitHub에도 올리지 않습니다.** `make_web.py`는 mp3, wav, mp4가 하나라도 있으면 assert로 멈춥니다. 로컬과 zip에만 mp3가 있습니다.
- 웹은 `meta.audioUrl`(지금은 AI 음악 서비스 CDN)에서 받아 **IndexedDB**(DB `basetalk-runner`, 저장소 `audio`, 곡 id → Blob)에 저장합니다. 한 번 받으면 인터넷 없이 플레이됩니다.

`game/audiostore.js` 함수

| 함수 | 하는 일 |
|---|---|
| `initAudioStore(songs, forceWeb)` | 로컬 `../songs/<id>/song.mp3`가 있으면 로컬 모드(받기 화면 없음), 없으면 받기 모드 |
| `songData(song)` | 디코딩 전 음원 바이트. 저장본이 있으면 그것, 없으면 지금 받아서 저장 |
| `download(song)`, `fetchWithProgress()` | 같은 곡 중복 받기 방지, 실패하면 2번 더, 진행률 |
| `enqueue`, `dequeue`, `setPaused`, `pump` | 뒤에서 한 곡씩 차례로 받기, 게임 중엔 멈춤 |
| `removeSongs`, `freeSpace` | 지우기, 남은 공간 |
| `DL` | 상태 (`web`, `saved`, `prog`, `queue`, `paused`, `onChange`) |

받는 방법 3가지 (처음 켰을 때 고름, 사용자 결정)
1. **한 곡씩 (추천)**: 고른 곡만 그 자리에서 받고, 받는 동안 PLAY 버튼에 원형 % 게이지. '나중에'를 누르면 이것.
2. **학년별**: 고른 학년을 뒤에서 차례로.
3. **전체**: 381곡 전부 뒤에서 차례로.
- 진행은 곡 선택 **오른쪽 위 막대**('저장된 곡 n/381')로만 보여 줍니다. 큰 진행 화면은 없습니다.
- 저장 공간 화면(SYSTEM › 저장 공간): 쓴 용량, 받는 방법, 학년별 받기·지우기, 모두 지우기(두 번 눌러야). 기록과 설정은 지우지 않습니다.
- 인터넷이 없으면 안 받은 곡은 흐리게, 시작을 막음. 다시 연결되면 고른 곡을 다시 받습니다.

**dybbr 사이트 서비스워커 충돌과 대응 (`87a3a838`, BR-엔진-39)**
- dybbr.github.io 루트의 `sw.js`는 사이트 전체 범위로 동작하고, 업데이트할 때 자기 것이 아닌 Cache Storage까지 지웠습니다. 처음(BR-엔진-37)에는 음원을 Cache Storage(`br-audio-v1`)에 뒀다가 받은 곡이 사라지는 문제가 있었습니다.
- 대응 1: 음원 저장을 **IndexedDB**로 옮김. 예전 캐시는 `moveOldCache()`가 시작할 때 한 번 옮기고 지웁니다.
- 대응 2: 같은 서비스워커가 옛 `.js`를 저장본부터 내주는 문제 → `index.html`이 `version.js`를 먼저 읽고 importmap으로 모듈 주소에 **`?v=빌드번호`**를 붙입니다. 새 배포면 새 주소라 새 파일을 받습니다. localhost는 매번 시각을 붙입니다.
- 베이스톡 러너 자체에는 서비스워커가 없습니다.

---

## 9. 배포

- `python make_web.py <출력폴더>` → `<출력폴더>/basetalk-runner/`
  - `game/` 복사(`tests`, `test-chart.json` 제외), `songs/index.json`, 곡마다 `meta.json`과 `lyrics.lrc`, 채보 JSON(이름이 숫자로 시작하는 것만, `grid.json`과 `sections.json`은 제외)
  - `version.js`의 `BR_BUILD`를 배포 시각 `YYYYMMDD-HHMM`으로 자동 변경 (`40748d47`)
  - 첫 주소 `index.html`(→ `game/`), 폰 주소 `m/index.html`(→ `../game/?m`) 생성 (`0656fd1e`)
  - mp3, wav, mp4가 있으면 멈춤. 끝에 곡 수, 채보 파일 수, 용량, `mp3 0` 출력
- 올리는 곳: GitHub 저장소 `dybbr/dybbr.github.io`의 **`basetalk-runner/` 폴더만**. 저장소 전체를 받지 않고 sparse 클론으로 그 폴더만 받아서 바꾼 뒤 푸시합니다.
  ```
  git clone --filter=blob:none --no-checkout --depth 1 https://github.com/dybbr/dybbr.github.io.git dybbr-site
  cd dybbr-site
  git sparse-checkout set basetalk-runner
  git checkout
  (make_web.py 출력의 basetalk-runner/ 내용으로 바꾸기)
  git add basetalk-runner && git commit && git push
  ```
  인증 토큰은 **환경 변수로만** 씁니다(예: 자격 증명 도우미나 `GH_TOKEN`). 토큰 값은 문서, 스크립트, 커밋 어디에도 적지 않습니다.
- PC 오프라인: `python make_package.py` → zip(mp3 포함, `package/START_GAME.bat`이 PowerShell 내장 서버 `server.ps1`을 띄움). zip은 GitHub에 올리지 않습니다.

---

## 10. bstalk Firebase 이전 설계 (새로 제안)

### 10.1 Hosting
- 경로: bstalk Hosting의 `/basetalk-runner/`(태블릿·PC), `/basetalk-runner/m/`(폰). `make_web.py` 출력을 bstalk 프로젝트의 `public/basetalk-runner/`에 그대로 둡니다. 게임은 상대 경로(`../songs`, `../charts`)만 쓰므로 고칠 곳이 없습니다.
- `firebase.json` headers: `**/index.html`, `**/version.js`는 `Cache-Control: no-cache`, 나머지 `.js`는 `?v=` 꼬리표가 있으니 길게 캐시해도 됩니다. 채보 JSON은 `max-age=3600` 정도.
- bstalk에 서비스워커를 둔다면 `basetalk-runner` 범위를 건드리지 않게 하고, 남의 Cache Storage를 지우지 않게 하세요. 그래도 음원은 IndexedDB라 안전합니다.

### 10.2 음원을 Storage로
- 구조상 **`meta.json`의 `audioUrl`만 바꾸면 됩니다.** 게임 코드는 그대로입니다.
- 방법: 로컬 `songs/<id>/song.mp3`를 Firebase Storage `audio/<id>.mp3`로 올리는 스크립트(Admin SDK 또는 `gsutil`)를 만들고, 올린 공개 다운로드 주소와 `sizeBytes`를 `meta.json`에 다시 씁니다. 원본 엑셀의 CDN 주소 열은 백업으로 남겨 둡니다.
- Storage CORS에 bstalk Hosting 도메인을 허용해야 `fetch`로 받을 수 있습니다.
- 이미 IndexedDB에 받은 곡은 곡 id로 저장돼 있어 주소가 바뀌어도 그대로 쓰입니다.

### 10.3 Firestore 랭킹 스키마 (곡 × 키 모드 × 난이도, 닉네임만)
- `plays/{playId}`: `uid, song, keys, difficulty, judge, inputs, score, grade, counts, maxCombo, failed, progress, practice, mods, build, offsetMs, startedAt, submittedAt, suspicious`
- `boards/{song}_{keys}k_{difficulty}/best/{uid}`: `nickname, score, grade, badge, mods, judge, at` (사용자마다 최고 점수 1개)
- TOP10 읽기: `orderBy('score','desc').limit(10)`. 내 순위: `count()` 집계(`score > 내 점수`).
- 판정 레벨을 섞어서 한 랭킹으로 둘지, 판정별로 나눌지는 결정 사항(14절). 나눈다면 문서 id에 `_{judge}`를 붙입니다.
- `users/{uid}`: `nickname`(2~10자, 서버 금칙어 검사). 랭킹에는 닉네임만, 실명은 넣지 않습니다.
- 탈락, 연습, 오토, 디버그 판은 `best`에 넣지 않습니다(지금 로컬 규칙과 같음).

### 10.4 서버 점수 검증 (engine.js 재사용)
- 원칙: 클라이언트가 보낸 점수는 믿지 않고, **입력 기록으로 서버가 다시 계산**합니다.
1. `startPlay({song, keys, difficulty, judge})` (Cloud Function callable): 인증 확인, `playId`와 서버 시각 반환, `plays`에 `open` 상태로 기록.
2. 플레이 중 클라이언트는 입력만 모읍니다: `[[lane, 'd'|'u', t], ...]`, `t = songNow() - lag`(정수 ms). 싱크 오프셋은 이미 들어 있으므로 서버는 다시 적용하지 않습니다.
3. `submitPlay({playId, inputs, offsetMs, build})`: 서버가 같은 `engine.js`를 Node에서 import해서 `createPlay(chart.notes, judge, chart.bpm, keys)`에 입력을 순서대로 `press/release`, 사이사이 `tick` → `calcScore`, `grade`, `badge`.
4. 검사: playId 소유자와 한 번만 제출(트랜잭션), 서버 경과 시간이 곡 길이 + 여유 안, 입력 시각 오름차순·곡 길이 안·레인 범위, 오프셋 ±300ms. 판정 오차 표준편차가 3ms 미만처럼 사람답지 않으면 `suspicious` 표시.
5. 통과하면 `best` 갱신, 응답으로 서버 점수와 순위를 돌려주고 결과 화면은 그 값으로 그립니다.
- 테스트 기준: `game/tests/engine.test.js`를 functions 쪽에서도 돌려, 같은 입력이면 클라이언트 점수 = 서버 점수인지 확인합니다.

### 10.5 오프라인과 IndexedDB 유지
- 음원 받기, IndexedDB 저장, 인터넷 없을 때 동작은 그대로 둡니다.
- 오프라인에서 친 판은 localStorage에 기록하고, 입력 기록과 함께 `pending` 목록에 넣었다가 온라인이 되면 제출합니다. `startPlay` 없이 친 판이므로 서버는 경과 시간 검사 대신 플레이 시각을 기록만 하고, 공용 랭킹 반영 여부는 결정 사항입니다(14절).
- 기존 localStorage 기록은 첫 로그인 때 "내 기록"으로만 올리고 공용 랭킹에는 넣지 않습니다(입력 기록이 없어 검증 불가).

### 10.6 보안 규칙 초안
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /boards/{board}/best/{uid} { allow read: if true; allow write: if false; }
    match /plays/{playId} { allow read: if request.auth != null && resource.data.uid == request.auth.uid; allow write: if false; }
    match /users/{uid} { allow read: if request.auth != null && request.auth.uid == uid; allow write: if false; }
  }
}
```
```
service firebase.storage {
  match /b/{bucket}/o {
    match /audio/{file} { allow read: if true; allow write: if false; }
  }
}
```
- 쓰기는 전부 Cloud Functions(Admin SDK)에서만. 닉네임 변경도 함수로.
- 서비스 계정 키와 토큰은 Secret Manager나 함수 환경 변수에만 두고 git에 넣지 않습니다.

---

## 11. 현재 한계

- 기록과 TOP10은 **기기 안 localStorage에만** 있습니다. 같은 기기 안에서만 순위가 보이고 공용 랭킹이 없습니다. 브라우저 데이터를 지우면 기록도 사라집니다.
- 원래 계획은 구글 시트 + 앱스 스크립트였지만, **이전할 때 Firestore로 바로 가는 것을 권장**합니다. 시트로는 서버 점수 검증과 동시 쓰기 처리가 어렵습니다.
- 닉네임은 `br.nick`에 기기별로만 있고 인증이 없습니다.
- 서버 점수 검증이 없습니다(지금은 기록을 고쳐 넣어도 막을 수 없음).
- 실제 폰(특히 아이폰)에서의 오디오 잠금 해제와 판정 정확도는 아직 확인하지 않았습니다.

---

## 12. 진행 중이거나 남은 일

| 일 | 상태 | 내용 |
|---|---|---|
| 폰 UI 최적화 (BR-엔진-43~45) | 끝 | 43(`d1178037`: 키보드 안내 제거, 글자 없는 터치 패드, 레인을 화면 끝까지), 44(`3b27e697`: 오디오 잠금 해제), 44·45(`34030bed`: 폰 메뉴·결과·일시정지 디자인, 가사 칸, 터치 진단 `?m&touchdebug`) |
| 폰 곡 선택 다듬기 | **시작 안 함 (다음 할 일 1순위)** | ① 손가락을 따라 움직이고 튕기면 관성으로 "따라라락" 지나가다 가장 가까운 곡에 딱 멈추는 스크롤(지금은 한 곡이나 한 페이지씩 툭툭 넘어감), 가운데를 지날 때 짧은 틱 소리와 진동(끌 수 있게), 381곡 가상 스크롤 60fps ② 맨 위 제목과 "저장된 곡 n/381" 막대가 겹침, "← 타이틀" 버튼이 곡 목록을 가림 ③ 가운데 선택 곡 제목이 "철벽 삼…"처럼 잘림 ④ 학년 탭 가로 스크롤 |
| 공용 랭킹 | 남음 | 지금 기록과 TOP10은 기기 안(localStorage)에만 있음. 10절 Firestore로 만드는 것을 권장 |
| 실사 배경 | 막힘 | `design/배경_프롬프트.md`(arena, dugout, diamond, title 4장, 16:9, 사람·글자·로고 없음, 가운데 어둡게). Higgsfield 커넥터 생성 도구가 있어야 만들 수 있음. 만들면 `game/assets/bg/`에 넣고 스킨 배경으로 연결 |
| 온셋 경고 곡 검수 | 남음 | 검사기 경고: 보통 128곡, 어려움 248곡(강한 온셋과의 평균 차이 초과). 격자 검사는 통과했으므로 플레이는 되지만, 사람이 들어 보고 박자가 어색한 곡을 골라 다시 만들어야 함 |
| 실제 폰 검증 | 남음 | 안드로이드 크롬, 아이폰 Safari에서 오디오, 판정 오차, FPS, 전체 화면, Wake Lock, 홈 화면 추가 |
| bstalk 이전 | 남음 | 10절 |

### 12.1 알려진 버그

- 폰 곡 선택 화면: 위 표의 ②③(겹침, 제목 잘림)은 실제 갤럭시(삼성 인터넷)에서 사용자가 확인한 문제
- 폰 판정: 실제 갤럭시에서 터치는 정상으로 확인됨. 판정 오차가 큰지는 `?m&touchdebug`로 아직 확인하지 않음(출력 지연 자동값이 24ms로 작게 잡힘, 블루투스 이어폰은 설정의 "탭 싱크 맞추기" 필요)
- 아이폰 Safari 오디오 잠금 해제(`3b27e697`)는 크롬에서만 확인, 실제 아이폰은 미확인
- `python -m http.server`로 열면 브라우저가 옛 `index.html`이나 모듈을 재검증 없이 띄울 때가 있음 → Ctrl+F5 (배포본은 `?v=` 꼬리표로 막음)

---

## 13. 하코가 원한 디자인과 느낌 / 하지 말라고 한 것

### 원한 것
- **실사풍** 그래픽 (야구장, 더그아웃, 다이아몬드를 실제처럼). 배경 프롬프트는 `design/배경_프롬프트.md`
- **EZ2DJ 느낌**의 세로 낙하 리듬 게임이지만 **디자인은 독자적으로**
- 판정 이름은 야구 용어: HOMERUN, HIT, BUNT, OUT
- **홈런 이펙트는 큰 글자보다 무지개 피버 느낌** (레인 무지개 물결, 날아가는 공, 빛줄기, 짧고 화려하게; `fx.js` `judgeFx`, BR-엔진-13·17)
- **타건음은 자연스럽게**: 귀에 거슬리지 않는 부드러운 '톡' (`hitSound()`, BR-엔진-19). 키캡도 실제 키보드처럼 살짝만 눌림
- **부드러운 관성 스크롤** ("따라라락" 넘어가는 느낌): 곡 선택 휠은 스프링·관성 + 살짝 튕김, 폰 목록도 손가락으로 밀면 관성으로 (폰 곡 선택은 아직 툭툭 넘어감, 12절 1순위)
- **메뉴, 결과, 일시정지 화면도 보기 좋게** (플레이 화면만큼 신경 쓸 것)
- 폰은 **버튼 중심**, 세로 화면, 4키
- PC·태블릿과 폰 주소를 분리
- 음원 받기는 한 곡씩(추천)·학년별·전체, 진행은 오른쪽 위 막대로만
- 랭킹은 키 모드별, TOP10 필수
- 접근성: `prefers-reduced-motion`이면 흔들림·깜빡임·플래시를 끔

### 하지 말라고 한 것
- 만화풍 그래픽
- 턴테이블
- 폰에 키보드 안내(Enter, Esc, 키캡 글자 등)
- **키보드로만 되는 기능** (모든 동작에 화면 버튼이 있어야 함, BR-엔진-41)
- MP3(음원)를 GitHub에 올리기
- 랭킹에 실명이나 개인 정보 표시 (**닉네임만**)
- 큰 진행 화면으로 음원 받기를 막기
- 다른 유명 리듬 게임의 그림이나 화면을 그대로 따라 하기

---

## 14. 사용자 결정 사항과 작업 규칙

### 14.1 이미 결정됨
- 이름은 베이스톡 러너(BASETALK RUNNER), 폴더 이름 `base-runner`는 유지.
- 턴테이블 없음.
- 랭킹은 키 모드별로 따로(곡 × 키 모드 × 난이도), TOP10 필수, **닉네임만 표시**.
- 그래픽은 만화풍이 아니라 **실사풍**.
- 판정 이름은 HOMERUN, HIT, BUNT, OUT.
- 웹은 태블릿·PC 주소와 스마트폰 주소를 분리. 폰은 4키, 세로 화면, 버튼 중심, 키보드 안내 없음.
- 음원 받기는 한 곡씩(추천), 학년별, 전체. 진행은 오른쪽 위 막대로만(큰 진행 화면 없음).
- 곡은 전 학년 전곡(2026-12-02).
- 원본 음원과 엑셀은 `D:\클로드\대연초_응원곡`.

### 14.2 아직 정할 것 (이전하면서)
1. 랭킹을 판정 레벨(EASY/NORMAL/HARD)별로 나눌지, 하나로 둘지
2. 보기 효과(가속, 히든, 서든) 판을 같은 랭킹에 둘지 (지금은 같은 TOP10에 배지만)
3. 오프라인에서 친 판을 공용 랭킹에 넣을지
4. bstalk 인증 방식과 닉네임을 어디서 받을지
5. TOP10 기간 탭(오늘, 이번 주, 역대)을 둘지

### 14.3 작업 규칙
- **MP3는 어떤 GitHub에도 올리지 않습니다.** (wav, mp4도)
- **토큰이나 비밀 값을 문서, 코드, 커밋에 적지 않습니다.** 환경 변수로만 씁니다.
- 하위 세션은 팀장과 사용자 허락을 받은 뒤에만 엽니다.
- 작업을 시작할 때와 끝낼 때 보고합니다(작업 코드, 예: `[BR-엔진-45]`, `[BR-채보-16]`).
- 커밋 메시지는 `[작업코드] 한 줄 요약` + 줄마다 바뀐 점, 끝에 `Co-Authored-By` 줄.
- 폴더 담당: `game/` 엔진 담당, `tools/`와 `charts/` 채보 담당, `songs/`와 `SPEC.md`는 팀장. 자기 폴더만 고칩니다.
- 외부 계약이나 거래처 이야기는 문서에 쓰지 않습니다.

---

## 15. 빠르게 찾기

| 기능 | 파일:함수 |
|---|---|
| 판정 시계 | `game/main.js:916` `songNow()` |
| 출력 지연 | `game/main.js:915` `outLat()` (판 시작 때 `G.lat`) |
| 싱크 보정 | `game/main.js:1664` `syncTap()`, 결과의 '싱크 보정에 반영' |
| 판정 시간창 | `game/engine.js` `WINDOWS`, `judgeDelta()` |
| 점수, 등급, 배지 | `game/engine.js` `calcScore()`, `grade()`, `badge()` |
| 한 판 진행, 연타 방지 | `game/engine.js` `createPlay()` (`press`, `release`, `tick`) |
| 라이프 | `game/engine.js` `lifeAfter()`, `LIFE`; `game/main.js` `onDeath()`, `drawLife()` |
| 롱노트 틱 | `game/engine.js` `tickInterval()`, `tickCount()` |
| 오토 | `game/engine.js` `autoStep()`; `game/main.js` `autoPlay()` |
| 전곡 오토 | `game/main.js` `batchNext()`, `batchEnd()` |
| 입력 시각 | `game/main.js:1490` `evLag()` |
| 키 누름, 뗌 | `game/main.js` `lanePress()`, `laneRelease()`, `handle()` |
| 터치 | `game/main.js:1511` 캔버스 `pointerdown`, `fingerUp` |
| 폰 오디오 잠금 해제 | `game/main.js:133~142` |
| 키 모드, 스킨 | `game/main.js` `MODES`, `SKINS`, `setMode()` |
| 키 배치 | `game/main.js` `keymap()`, `renderKeyset()`, `keysetKey()` |
| 배속, 보기 효과 | `game/engine.js` `noteY()`, `clampSpeed()`; `game/main.js` `setSpeed()`, `MODS`, `renderMods()` |
| 그리기 | `game/main.js` `frame()`, `draw()`, `drawNote()`, `drawDugout*()`, `drawDiamond*()` |
| 판정 이펙트 | `game/fx.js` `judgeFx()`, `drawFx()`, `drawJudge()` |
| 타격음 | `game/main.js` `hitSound()`, `homerunSound()` |
| FPS | `game/main.js:672` `perfFrame()` |
| 결과, 기록 저장 | `game/main.js:1532` `endGame()`, `renderRank()` |
| localStorage | `game/main.js:60` `store` (접두어 `br.` / 폰 `brm.`) |
| 가사 | `game/lrc.js` `parseLrc()`; `game/lyrics.js` `karaoke()`, `lyricEditor()` |
| 음원 받기, 저장 | `game/audiostore.js` `initAudioStore()`, `songData()`, `download()`, `enqueue()` |
| 받기 창, 저장 공간 | `game/main.js` `renderDlSetup()`, `renderDlSet()` |
| 빌드번호 꼬리표 | `game/index.html` 끝 importmap 스크립트, `game/version.js` |
| 채보 생성 | `tools/make_charts.py` `fit_beats()`, `intensity()`, `make()` |
| 레벨 | `tools/levels.py` `score()` |
| 채보 검사 | `tools/check_charts.py` |
| 전곡 다시 만들기 | `tools/regen_all.sh` |
| 곡 가져오기 | `prep_songs.py` |
| 웹 배포 | `make_web.py` |
| PC zip | `make_package.py` |
| 테스트 | `node game/tests/engine.test.js && node game/tests/lrc.test.js` |
| 사람 경로 봇 | `game/tests/human-bot.js` `runHumanBot()` |

주요 커밋 (`git show <해시>`로 이유를 볼 수 있음): `21a8352a` 프레임 밀림과 timeStamp 입력, `4f4c19e2` 출력 지연 보정, `12377fa4` 디버그 모드와 사람 경로 봇, `1dcf04d4` 전곡 오토, `5d9d4f28` 곡마다 다른 생성기, `efc5dfae` 칸별 온셋 상한, `80941aaf` 음원 받기, `87a3a838` IndexedDB와 빌드번호, `bbb20c5a` 보기 효과, `40748d47` 빌드번호 자동, `0656fd1e` m/ 주소, `9d7c775a` 폰 모드, `d1178037` 폰 다듬기, `3b27e697` 폰 오디오.
