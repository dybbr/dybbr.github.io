// [D9-01] 블록 퍼즐 설정 파일 — 팀 이름·캐릭터·색·배경·음악을 여기 한 곳에서만 바꾸면 됩니다.
// 서버를 쓰지 않는 독립 게임이라, 이 폴더(games/blocks)를 통째로 다른 앱(예: 베이스톡)에 옮기고 이 파일만 고치면 됩니다.
window.BLOCKS_CONFIG = {
  team: {
    name: '대연초 야구부',      // 화면 아래·결과 화면에 나오는 팀 이름
    mascotName: '부캉이',       // 응원 말풍선에 나오는 캐릭터 이름
  },
  colors: {                      // 화면 색 (네온 오락실 느낌)
    bg: '#070b22', ink: '#eef2ff', sub: '#a9b3d9',
    main: '#36e6ff', accent: '#ff2e88', gold: '#ffd23f',
  },
  mascot: {                      // 캐릭터 그림 3장 (평소 / 기쁨 / 깜짝). 없으면 null
    normal: 'assets/mascot/megaphone.webp',
    happy: 'assets/mascot/heart.webp',
    wow: 'assets/mascot/surprise.webp',
  },
  bg: { wide: 'assets/bg_w.jpg', tall: 'assets/bg_t.jpg' },   // 배경 사진 (가로 화면 / 세로 화면)
  icons: 'assets/items/',        // 블록 그림 폴더 (ball.webp, glove.webp …)
  music: null,                   // 배경 음악 파일 주소 (없으면 효과음만)
  home: { href: '../', label: '게임 모음' },   // 뒤로 가기 버튼
  storage: 'dyblocks.',          // 기기 저장 이름 앞 글자 (팀마다 다르게)
  defaultMode: 'a',              // 기본 규칙 (시안 고르기 전: ?v=a|b|c 로 바꿔 볼 수 있음)
};
