# 연타! 도루왕 (TURBO STEAL) — D15-01

버튼을 빠르게 연타해서 달리는 야구 달리기 게임. 서버를 쓰지 않고, 기록은 기기에만 저장한다 (localStorage 앞머리 `steal.`).

- 화면 3가지 (주소 뒤 `?v=a|b|c`, 첫 화면에서도 바꿀 수 있음)
  - `a` 도루 대결: 왼발·오른발 번갈아 연타 + 슬라이딩. 포수가 던진 공보다 먼저 베이스에 닿으면 세이프. 2루 → 3루 → 홈, 쓰리 아웃이면 끝.
  - `b` 달리기 대회: 화면 아무 데나 연타. 상대 팀 캐릭터 3마리와 40m 경주, 예선 → 준결승 → 결승.
  - `c` 둘이서 대결: 한 화면을 반씩 나눠 마주 앉아 연타 대결(3판 2선승). 혼자면 컴퓨터와.
- 팀 바꾸기: `config.js` 한 파일만 고치면 된다 (팀 이름, 캐릭터 이름, 색, 상대 캐릭터, 난이도, 그림 경로, 나가기 주소).
  그림을 바꿀 때는 `assets/` 의 같은 이름 파일과 `atlas.json` 을 함께 바꾼다 (`dev/build_sprites.py`).
- 고친 뒤: `games/steal` 에서 `sh dev/build.sh` → `version.json` 번호가 새로 만들어진다.
  `index.html` 이 `version.json` 을 먼저 읽어 그 번호로 파일을 받으므로, 번호가 바뀌면 사용자도 바로 새 판을 받는다.
- 시험: 주소 뒤 `?debug` 를 붙이면 `window.__steal` 이 열린다 (`start()`, `auto(초당 횟수)` 자동 연타). 캡처는 `node dev/shots.js`.
- 소리는 파일 없이 코드로 만든다 (`sound.js`). 글꼴은 Russo One, Black Han Sans (둘 다 OFL, `assets/fonts/`). 한글 글꼴은 게임에 나오는 글자만 담았으므로 글을 고치면 `python3 dev/build_font.py <BlackHanSans-Regular.ttf>` 를 다시 돌린다.
- 그림: 부캉이 달리기·슬라이딩은 베이스 대시(games/dash) 것을 그대로 쓰고, 낮 야구장 배경·상대 팀 캐릭터·준비/세이프/아웃 자세·첫 화면 그림은 힉스필드로 새로 뽑았다.
