// [D14-01] 나이스 캐치! — 팀 설정 파일
// 다른 팀(베이스톡 등)에 넣을 때는 이 파일과 assets/ 의 캐릭터 그림만 바꾸면 됩니다.
// 게임 코드(game.js)는 서버를 부르지 않고, 기록은 기기 안에만 저장합니다.
window.CATCH_CONFIG = {
  storagePrefix: 'dyc.',            // 기기 저장 이름 앞 글자 (팀마다 다르게)
  backUrl: '../',                   // 「게임 모음」으로 돌아가는 주소
  team: {
    name: '대연초 야구부',
    short: '부산대연',
    mascot: '부캉이',               // 우리 편 캐릭터 이름 (잡으면 안 되는 친구)
  },
  title: { ko: '나이스 캐치!', en: 'NICE CATCH', sub: '튀어나오는 공을 글러브로 톡!' },
  // 모드: a = 60초 캐치(구멍 9칸), c = 9이닝 도전(오락실 기계). (b = 포수 미트는 시안 때 만든 것, 넣으려면 modes 에 'b' 추가)
  // modes = 타이틀에서 고를 수 있는 모드와 순서. 하나만 남기면 고르는 칸이 사라집니다.
  modes: ['a', 'c'],
  defaultView: 'a',                 // 처음 온 사람에게 보여 줄 모드 (그 뒤로는 지난번에 고른 모드)
  preview: false,                   // true 면 시안 때처럼 a·b·c 를 모두 고를 수 있음
  // 팀 캐릭터 그림 (투명 배경, 허리 위 그림은 아래가 구멍에 가려짐)
  sprites: {
    peek: 'assets/bk-peek.webp',    // 구멍에서 나올 때 (허리 위)
    ouch: 'assets/bk-ouch.webp',    // 잘못 잡았을 때 (허리 위)
    proud: 'assets/bk-catch.webp',  // 결과·안내 (온몸)
  },
  // 공·글러브·구멍 그림 (팀과 상관없이 같이 써도 됨)
  art: {
    ball: 'assets/ball.webp', gold: 'assets/gold.webp', fire: 'assets/fire.webp', iron: 'assets/iron.webp', clock: 'assets/clock.webp', bomb: 'assets/bomb.webp',
    glove: ['assets/glove0.webp', 'assets/glove1.webp', 'assets/glove2.webp'],   // 벌림 · 공 들어옴 · 꽉 쥠
    mitt: ['assets/mitt0.webp', 'assets/mitt1.webp'],                            // 포수 미트 벌림 · 잡음
    pitcher: ['assets/pit0.webp', 'assets/pit1.webp', 'assets/pit2.webp'],       // 투수 준비 · 와인드업 · 던짐
    mound: 'assets/mound.webp', chrome: 'assets/chrome.webp', panel: 'assets/c-panel.jpg',
  },
  // 구멍 그림 안에서 어두운 입구(타원)가 있는 자리 — dev/build_assets.py 가 계산해 준 값 (그림 크기 대비 비율)
  holeMeta: {
    mound: { w: 520, h: 288, cx: 0.4962, cy: 0.2674, rx: 0.2308, ry: 0.191 },
    chrome: { w: 460, h: 295, cx: 0.4967, cy: 0.4525, rx: 0.3511, ry: 0.3203 },
  },
  // 배경 사진 (t = 세로 화면, w = 가로 화면). grass = 잔디가 시작되는 높이, mound = 투수 마운드 자리 (사진 대비 비율)
  photos: {
    a: { t: 'assets/a-bg-t.jpg', w: 'assets/a-bg-w.jpg', grassT: 0.225, grassW: 0.25 },
    b: { t: 'assets/b-bg-t.jpg', w: 'assets/b-bg-w.jpg', moundT: [0.5, 0.415], moundW: [0.5, 0.47] },
    c: { t: 'assets/c-bg-t.jpg', w: 'assets/c-bg-w.jpg' },
    titleT: 'assets/title-t.jpg', titleW: 'assets/title-w.jpg',
  },
  // 화면 색
  colors: { cyan: '#36e6ff', pink: '#ff2e88', yellow: '#ffd23f', bg: '#070b22' },
  // 배경 음악 — 코드로 만드는 음악(저작권 걱정 없음). bgmUrl 에 mp3 주소를 넣으면 그 파일을 대신 틉니다.
  music: {
    bgmUrl: '',
    bpm: 132,
    roots: [0, 5, 7, 5],            // 마디마다 으뜸음(반음, 0 = 도) — 4마디 반복
    lead: [12, 16, 19, 16, 12, 16, 19, 24, 17, 21, 24, 21, 19, 16, 14, 12],
  },
  // [D36-01] 친구랑 60초 대결 (폰 여러 대로 2~6명 · 연결은 ../net.js, 켜기·끄기 · 방 만들 수 있는 사람은 앱 관리 탭 「🤝 친구랑 대결」)
  net: {
    on: true,          // 첫 화면에 「친구랑 60초 대결」 버튼 보이기 (false 여도 주소에 ?vs 를 붙이면 보임 · modes 에 'a' 가 있어야 함)
    max: 6,            // 한 방 최대 인원 (2~8, 슈퍼관리자 설정이 더 작으면 그쪽을 따름)
    bkPenalty: 30,     // 대결 때 부캉이를 치면 깎이는 점수 (혼자 할 때의 -3초 대신 — 대결은 모두 같은 60초)
  },
  // 게임 규칙
  rules: {
    a: { time: 60, feverAt: 10, feverSec: 6, trap: 0.2, trapFrom: 2 },             // 60초 동안 많이 잡기, 10연속이면 피버. trap = 잡으면 안 되는 친구가 나올 비율(0~1), trapFrom = 몇 초 뒤부터
    b: { outs: 3, levelEvery: 6, bomb: 0.16, bombFrom: 3 },                       // 3번 놓치면 끝, 6개 잡을 때마다 공이 빨라지고 아웃 하나 지움. bomb = 폭탄 공 비율, bombFrom = 몇 번째 공 뒤부터
    c: { innSec: 20, targets: [6, 8, 10, 12, 14, 16, 18, 20, 22], trap: 0.18 },    // 이닝마다 20초, 목표 개수. trap = 잡으면 안 되는 친구 비율
    points: { ball: 10, gold: 50, fire: 30, iron: 40, perfect: 30, good: 10, dodge: 10 },      // dodge = 잡으면 안 되는 것을 잘 참았을 때
  },
};
