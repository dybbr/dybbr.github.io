// [D8-01] 부캉이 홈인! — 팀 설정 파일
// 다른 팀(베이스톡 등)에 넣을 때는 이 파일과 assets/ 그림만 바꾸면 됩니다.
// 게임 코드(game.js)는 서버를 부르지 않고, 기록은 기기 안에만 저장합니다.
window.CROSSING_CONFIG = {
  storagePrefix: 'dyx.',            // 기기 저장 이름 앞 글자 (팀마다 다르게)
  backUrl: '../',                   // 「게임 모음」으로 돌아가는 주소
  team: {
    name: '대연초 야구부',
    short: '부산대연',
    mascot: '부캉이',               // 주인공 이름
  },
  title: { ko: '부캉이 홈인!', en: 'BUKANG HOME IN', sub: '주자와 공을 피해서 홈까지!' },
  // 주인공 그림 (투명 배경, 발이 그림 맨 아래에 오도록 여백을 자른 그림)
  sprites: {
    front: 'assets/bk-idle.webp',   // 앞모습 (서 있기·아래로)
    back: 'assets/bk-back.webp',    // 뒷모습 (위로 갈 때)
    side: 'assets/bk-side.webp',    // 옆모습 (오른쪽을 보는 그림, 왼쪽은 뒤집어 씀)
    hit: 'assets/bk-hit.webp',      // 부딪혔을 때
    win: 'assets/bk-win.webp',      // 베이스·홈 도착
    slide: 'assets/bk-slide.webp',  // 홈 슬라이딩
    sad: 'assets/bk-sad.webp',      // 게임 끝
    cheer: 'assets/bk-cheer.webp',  // 신기록
    mega: 'assets/bk-mega.webp',    // 안내
  },
  // 장애물·아이템·바닥 그림 (팀과 상관없이 같이 써도 됨)
  art: {
    runners: ['assets/runner-0.webp', 'assets/runner-1.webp', 'assets/runner-2.webp', 'assets/runner-3.webp'], // 4칸짜리 달리기 그림, 상대 팀 색별
    cart: 'assets/cart.webp', ball: 'assets/ball.webp', fast: 'assets/fast.webp',
    gold: 'assets/gold.webp', glove: 'assets/glove.webp', base: 'assets/base.webp', plate: 'assets/plate.webp',
    grass: 'assets/t-grass.jpg', dirt: 'assets/t-dirt.jpg', track: 'assets/t-track.jpg', mat: 'assets/t-mat.jpg',
    sky: 'assets/sky.jpg',
  },
  // 타이틀·결과 화면 배경 (w = 가로 화면, t = 세로 화면)
  photos: { titleW: 'assets/title-w.jpg', titleT: 'assets/title-t.jpg' },
  // 화면 색 (네온)
  colors: { cyan: '#36e6ff', pink: '#ff2e88', yellow: '#ffd23f', bg: '#070b22' },
  // 배경 음악 — 코드로 만드는 음악(저작권 걱정 없음). bgmUrl 에 mp3 주소를 넣으면 그 파일을 대신 틉니다.
  music: {
    bgmUrl: '',
    bpm: 140,
    roots: [0, -4, 3, -2],          // 마디마다 으뜸음(반음, 0 = 라) — 4마디 반복
    lead: [12, 0, 7, 12, 15, 12, 7, 12, 14, 0, 7, 14, 12, 10, 7, 3],
  },
  // 화면 구성: a = 한 화면 이닝, b = 따라 올라가기, c = 입체 구장
  defaultView: 'c',
  // 휴대폰 조작: swipe = 톡·밀기, zone = 칸 터치, hold = 꾹 달리기, split = 양손 버튼 (설정에서 바꿀 수 있음)
  control: 'swipe',
  // 게임 규칙
  rules: { outs: 3, segTime: 30, hopMs: 105 },
};
