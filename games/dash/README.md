# 베이스 대시 (BASE DASH) — D11-01

부캉이가 베이스를 돌아 홈까지 달리는 달리기 점프 게임. 서버를 쓰지 않고, 점수는 기기에만 저장한다.

- 하코 선택: A안 (세로 화면 가득, 터치 하나로 점프). `?v=b` 조작판 2버튼, `?v=c` 가로 쓸어 넘기기도 남아 있다.
- 팀 바꾸기: `config.js` 한 파일만 고치면 된다 (팀 이름, 캐릭터 이름, 색, 담장 글자, 그림 경로, 순위 기준, 나가기 주소).
  그림을 바꿀 때는 `assets/` 의 같은 이름 파일과 `atlas.json` 을 함께 바꾼다 (`dev/build_sprites.py`).
- 고친 뒤: `games/dash` 에서 `sh dev/build.sh` → `dash.js` 묶음과 `version.json` 번호가 새로 만들어진다.
  `index.html` 이 `version.json` 을 먼저 읽어 그 번호로 파일을 받으므로, 번호가 바뀌면 사용자도 바로 새 판을 받는다.
- 원본을 묶지 않고 바로 보기: `?dev`, 코스 통과 검사: `node dev/sim.mjs`.
- 소리는 파일 없이 코드로 만든다 (`src/audio.js`). 글꼴은 Russo One, Black Han Sans (둘 다 OFL, `assets/fonts/`).

- [D11-02] 튜토리얼: 처음 「게임 시작」을 누르면 연습 4단계(점프 → 2단 점프 → 베이스 터치 → 공·피버·아웃 설명)가 먼저 나온다. 장애물 앞에서 화면이 멈추고, 누르면 다시 달린다. 끝나거나 「건너뛰기」하면 기기에 `dash.tut` 로 기억. 첫 화면 「튜토리얼」, 게임 방법 안 「직접 따라 해 보기」로 다시 할 수 있다. 코드는 `src/main.js` 의 startTut·tutTick, 코스는 `src/game.js` 의 buildTutLeg.
