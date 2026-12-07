# 스피드 계산 타석 (games/quiz)

투수가 던지는 동안 전광판 문제(구구단 · 사칙연산 · 야구 상식)를 풀고, 아래 야구공 3개 중 정답을 톡!
빨리 맞힐수록 안타 → 2루타 → 3루타 → 홈런. 3회까지, 쓰리 아웃이면 체인지.

- 완성판: `index.html` + `style.css` + `config.js` + `quiz-data.js` + `game.js` (D25-02, 하코 선택 시안 A 「세 개 중 고르기」)
- 시안 4가지: `proto.html?v=a|b|c|d` + `proto.css` + `proto.js` (D25-01, 그대로 둠)
- 팀 순위: `../rank.js` (게임 이름 `quiz`, 모드 `a`). 서버 `server/Code.js` 의 `GR_GAMES` 에 `quiz` 가 있어야 저장됨 (v2.57.0)
- 그림: 다른 게임 것을 고치지 않고 불러 씀 — `../homerun/assets/` (야간 구장 arena_w/t, 투수 pv_over, 타자 swing), `../catch/assets/ball.webp`
- 소리: 코드로 만든 효과음 + `../../sfx/cheer.mp3` (관중 함성)
- 글꼴: Jua · Black Han Sans · Gothic A1 (모두 OFL, `assets/*-OFL.txt`). 한글 문구나 문제를 바꾸면
  `python3 dev/subset_font.py <Jua-Regular.ttf> <BlackHanSans-Regular.ttf> <GothicA1-Black.ttf>` 다시 돌리고 css 의 `?v=` 숫자 올리기

## 공평하게 (하코 규칙)
- 난이도 · 민감도 같은 개인 설정 없음. 이닝 · 타순이 갈수록 모두 똑같이 빨라지고 어려워짐
- 설정 창은 효과음 · 함성 · 진동뿐 (점수에 영향 없음)
- 시험용 주소(`?seed=` `?demo=` …)로 한 판은 팀 순위에 안 올라감

## 슈퍼관리자 옵션 (`config.js`, 모두에게 같은 값)
- `cats` 문제 종류와 차례 (구구단 · 계산 · 야구 상식 켜기 · 끄기)
- `innings` 이닝 수 · `batters` 한 이닝 최대 타자 수
- `time` 제한 시간 배율 (0.6 ~ 1.6)
- `hideTrivia` 야구 상식 문제 숨기기 (번호) · `addTrivia` 문제 더하기
- 바꾼 날에는 순위판 「관리」에서 「새 시즌」을 눌러 점수 비교를 새로 시작
- 팀 순위 켜기 · 끄기 · 이름 가림 · 시즌 · 숨김은 rank.js 순위판 아래 「관리」(대표님 · 개발자)

## 점검
- `?seed=N` 같은 문제 순서 · `?demo=play&inn=1~3&bat=1~9` 차려 놓은 장면 · `?demo=result` 결과 화면
- `window.__q.start()` · `__q.solve(true|false)` · `__q.state()` · `__q.pause()` · `__q.resume()`
- 고칠 때는 `index.html` 의 css · js `?v=` 숫자를 올리기 (sw.js 가 옛 파일을 보여 줄 수 있음)

## 🤝 친구랑 퀴즈 배틀 (D36-01)
- 첫 화면 「친구랑 퀴즈 배틀」 → 방 번호 · QR 로 2~6명 (연결 `../net.js`, 슈퍼관리자 설정은 앱 관리 탭 「🤝 친구랑 대결」)
- 방장 씨앗으로 모든 폰에 같은 10문제(`config.js net.rounds`). 각자 폰이 잰 「문제가 뜬 뒤 누른 시간」을 방장에게 보내고, 정답 중 가장 빠른 사람만 안타
- 방장 폰이 판정 · 점수표를 보냄(안타 점수 + 득점 ×300). 한 문제에 한 번만 고름 · 못 고른 친구는 공이 닿고 1.5초 뒤 판정
- 팀 순위 · 기기 최고 기록에는 넣지 않음. 시험: 같은 브라우저 탭 두 개에 `?net=local` · 콘솔 `__q.NB`
