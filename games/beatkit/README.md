# 야구 리듬게임 공통 바탕 (beatkit) — [D41]

다이아몬드 스텝(`dstep`) · 스윙 존 9(`zone9`) · 스텝 & 스윙(`stepswing`)이 함께 쓰는 리듬게임 바탕입니다. 화면 틀 · 소리 · 창은 `pzkit` 위에 얹었습니다.

## 응원 리듬왕에서 그대로 불러 쓰는 것 (고치지 않음)
- `basetalk-runner/game/engine.js` — 판정(홈런 · 안타 · 번트 · 아웃) · 점수 100만 · 라이프 · 등급 · 연타 막기 · 자동 플레이
- `basetalk-runner/game/audiostore.js` — 음원 받기와 IndexedDB 저장 (같은 저장소라 리듬왕에서 받은 곡은 바로 됨)
- `basetalk-runner/game/names.js` — 🔒 선수 이름 채우기 (공개 파일엔 이름 없음, 로그인 안 한 기기는 「3번」처럼)
- `basetalk-runner/songs/index.json` · `songs/<id>/meta.json` · `charts/<id>/4k-<easy|normal|hard>.json` · `charts/levels.json`
- 「입문」은 리듬왕과 같은 규칙으로 쉬움 악보를 솎아 만듦

## 게임이 정하는 것 (`BK.boot`)
| 키 | 하는 일 |
|---|---|
| `build(notes, {bpm, diff})` | 4키 악보 → 그 게임의 레인(`keys`)으로 바꾸기. 줄을 합치면 `BK.tidy(notes, 110)`로 너무 붙은 노트를 뺌 (연타 막기 규칙 때문) |
| `mount(G, el)` | 손가락 자리 · 캐릭터 같은 화면 조각. `BK.bindPad(요소, 레인 또는 (e) => 레인)` |
| `draw(g, now, G)` | 360×640 캔버스에 노트 그리기 (now = 곡 시각 ms) |
| `judgeAt(lane)` | 판정 글자 자리 |
| `keys` | 키보드 코드 → 레인 |
| `onJudge` · `onPress` · `extra` | 효과 · 결과 창에 덧붙일 글 |

## 팀 순위
- 모드 = `<곡 id 24자>-<난이도>` (리듬왕과 같은 방식, 곡 × 난이도마다 순위)
- 연습 · 탈락 · `?auto` · `?demo` 판은 안 올림

## 확인용 주소 꼬리
- `?demo=1` 음원 없이 조용히 (화면 캡처 · 시험용) · `?auto` 자동 플레이 · `?song=<id>&diff=normal&play` 바로 시작
- 대표 그림: `dev/art.html` + `dev/make_art.js`
