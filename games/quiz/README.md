# 스피드 계산 타석 (games/quiz) — D25

구구단 · 사칙연산 · 야구 상식 퀴즈를 타석에서 푸는 게임. 지금은 **시안 시제품** 단계 (게임 목록 · 팀 순위에 아직 안 넣음).

- `proto.html?v=a` 세 개 중 고르기 · `?v=b` 맞다 틀리다(스윙 · 참기) · `?v=c` 숫자판 직접 입력 · `?v=d` 이닝마다 방식 섞기
- `quiz-data.js` 문제 은행. 야구 상식을 고치거나 늘릴 때는 이 파일만 바꾸면 됨. 난이도는 이닝 · 타순에 따라 모두 같게 올라감 (개인 설정 없음).
- `proto.js` 게임 · `proto.css` 화면. 실사 그림은 다른 게임 것을 그대로 불러 씀 (고치지 않음):
  `../homerun/assets` 투수(pv_over) · 타자(swing) · 구장(arena), `../catch/assets` 구장(b-bg) · 야구공, `../brick/assets` 노을 구장 · 배트.
- 글꼴: Jua · Black Han Sans · Gothic A1(연산 기호만) — 모두 OFL 무료, 게임에 나오는 글자만 담음. 문구 · 문제를 바꾸면
  `python3 dev/subset_font.py <Jua-Regular.ttf> <BlackHanSans-Regular.ttf> <GothicA1-Black.ttf>` 다시.
- 확인용 주소: `?seed=N` 같은 문제, `?demo=play|result` 차려 놓은 장면(`&inn=1~3&bat=1~3&u=0~1`), `window.__q.solve(true|false)` 자동 풀기.
