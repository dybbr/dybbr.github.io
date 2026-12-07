// [D13-01] 벽돌 홈런 (야구 벽돌 깨기) 설정 — 팀이 바뀌면 이 파일(과 assets 그림)만 바꾸면 됩니다.
// 게임 코드(game.js)는 서버를 부르지 않고, 점수는 기기에만 저장합니다.
// 다른 앱(베이스톡 등)에 넣을 때는 이 폴더를 통째로 복사한 뒤 이 파일만 고치세요.
window.BRICK_CONFIG = {
  // 게임 이름
  title: { en: 'BRICK HOMERUN', ko: '벽돌 홈런' },
  // 팀 정보 (화면 글자)
  team: { name: '대연초 야구부', short: '부산대연', mascot: '부캉이' },
  // 나가기 버튼이 가는 곳
  homeUrl: '../',
  // 기기 저장 이름 앞머리 (팀·앱마다 다르게)
  storagePrefix: 'dybrick.',
  // 게임 방식: b = 풀스윙(끌어서 이동 + 손 떼면 스윙, 하코 선택 12-03), a = 스윙 없는 정통 방식, c = 연속 투구(밀어서 조준)
  variant: 'b',
  // 첫 화면 이름 아래 한 줄
  subtitle: '딱! 스윙으로 벽돌을 깨는 9이닝 승부',
  // 화면 강조색
  colors: { main: '#36e6ff', sub: '#ff2e88', point: '#ffd23f', team: '#e0263c' },
  // 벽돌 색 (위에서부터 줄 색 1~7번)
  brickColors: ['#ff4b5c', '#ff8a2a', '#ffd23f', '#35d06f', '#36c8ff', '#4d6bff', '#b45cff'],
  // 팀 캐릭터 그림 (투명 배경)
  character: {
    hold: 'assets/bk-hold.webp',     // 두 팔을 위로 든 모습 (배트를 받치는 모습)
    swing: 'assets/bk-swing.webp',   // 스윙하는 모습 (첫 화면)
    windup: 'assets/bk-windup.webp', // 던지기 준비 (시안 C)
    throw: 'assets/bk-throw.webp',   // 던지는 모습 (시안 C)
    win: 'assets/bk-win.webp', sad: 'assets/bk-sad.webp', cheer: 'assets/bk-cheer.webp',
  },
  // 게임 그림 (팀과 상관없이 같이 써도 됨)
  art: {
    ball: 'assets/ball.webp', bat: 'assets/bat.webp',
    brick: 'assets/brick-white.webp',   // 흰 가죽 벽돌 (색은 코드가 입힘)
    hard: 'assets/brick-hard.webp',     // 단단한 벽돌 (두 번 맞혀야 깨짐)
    gold: 'assets/brick-gold.webp',     // 황금 벽돌 (아이템이 나옴)
    bomb: 'assets/brick-bomb.webp',     // 폭죽 벽돌 (주변까지 터짐)
    steel: 'assets/brick-steel.webp',   // 강철 벽돌 (안 깨짐)
    items: {
      glove: 'assets/item-glove.webp', multi: 'assets/item-multi.webp', fire: 'assets/item-fire.webp',
      big: 'assets/item-big.webp', slow: 'assets/item-slow.webp', life: 'assets/item-life.webp',
    },
  },
  // 배경 사진 (세로 9:16) — 시안마다 하나
  backgrounds: { a: 'assets/bg-night.jpg', b: 'assets/bg-sunset.jpg', c: 'assets/bg-wall.jpg' },
  // 음악: 파일 주소를 넣으면 그 파일을 틀고, 비워 두면 게임 안에서 만든 음악을 씁니다.
  music: { bgm: '', volume: 0.5 },
  // 규칙: 한 이닝에 아웃 몇 개면 끝나는지
  rules: { outs: 3 },
  // [D36-03] 🤝 친구랑 같은 판 대결 (../net.js): on = 첫 화면에 버튼, max = 한 방 최대 인원, time = 대결 시간(초, 30~600)
  //   모든 폰에 같은 벽돌판 · 같은 아이템 · 같은 출발 각도. 쓰리 아웃이면 공수 교대, 시간이 끝나면 점수 순위
  net: { on: true, max: 6, time: 180 },
  // 게임이 끝났을 때 점수를 받아 갈 곳 (베이스톡에 넣을 때 점수 저장용). 예: function (r) { ... }  r = { variant, score, stage, won, grade }
  onResult: null,
};
