// [D15-01] 연타! 도루왕 설정 파일 (경기 방식 3가지)
// 다른 팀(베이스톡 등)에 넣을 때는 이 파일과 assets/ 그림만 바꾸면 됩니다. 서버 호출은 없습니다.
export default {
  // 저장 이름 앞머리 (기기 안 localStorage). 팀마다 다르게 주면 기록이 섞이지 않음
  storagePrefix: 'steal.',

  title: { en: 'TURBO STEAL', ko: '연타! 도루왕', tagline: '두 손으로 다다다닥! 공보다 빨리 달려라' },

  team: {
    name: '대연초 야구부',   // 결과 화면
    short: '대연초',
    en: 'DAEYEON',
    mascot: '부캉이',        // 우리 캐릭터 이름
  },

  // 경기 방식: 'a' 도루 대결 / 'b' 달리기 대회 / 'c' 둘이서 대결. 첫 화면에서 골라서 함
  // modes 에서 빼면 그 방식은 안 보임 (하나만 남기면 고르는 칸이 사라짐). 순서도 여기 적은 대로
  modes: ['a', 'b', 'c'],
  // 처음 온 사람에게 먼저 보이는 방식 (한 번 고르면 그 기기는 고른 방식을 기억, 주소 뒤 ?v=a|b|c 로도 바꿈)
  defaultView: 'a',

  // 연습: 경기 방식마다 처음 한 번 직접 눌러 보는 연습부터 (false 면 바로 경기, 「게임 방법」의 「연습 다시 하기」는 그대로)
  tutorial: true,

  // 색: 팀 색 + 강조(노랑) + 글자(남색)
  colors: { team: '#e8232e', gold: '#ffd23f', ink: '#0b2240', sky: '#2f8fff', rival: '#2f5bff' },

  // 그림 파일. atlas.json 에 각 그림의 자리(좌표)가 들어 있음
  assets: {
    atlas: 'assets/atlas.json',
    hero: 'assets/bk.webp',          // 우리 캐릭터 (달리기 6장 + 준비·슬라이딩·세이프·아웃)
    rivals: 'assets/rivals.webp',    // 상대 팀 캐릭터 3마리 달리기 + 수비 자세
    props: 'assets/props.webp',      // 베이스 · 공
    stands: 'assets/bg-stands.webp', // 관중석 (옆으로 이어 붙임)
    ground: 'assets/bg-ground.webp', // 흙길 (옆으로 이어 붙임)
    titleWide: 'assets/title-w.webp',
    titleTall: 'assets/title-t.webp',
  },

  // 상대 팀 캐릭터 (atlas 의 rv 묶음에서 이름 뒤에 0~5 가 붙은 달리기 그림을 씀)
  rivals: [
    { id: 'puppy', name: '멍멍이', color: '#2f5bff' },
    { id: 'cat', name: '야옹이', color: '#1c9c4a' },
    { id: 'rabbit', name: '깡총이', color: '#8a3ffc' },
  ],

  // 연타 → 속도 계산 (모든 화면 공통)
  tune: {
    acc: 1.25,      // 한 번 누를 때 붙는 속도 (m/s)
    drag: 1.6,      // 안 누르면 줄어드는 정도
    vmax: 10.5,     // 가장 빠른 속도 (m/s)
    sameBtn: 0.3,   // 양손 번갈아 누르기에서 같은 쪽을 또 눌렀을 때 (30% 만 인정)
  },

  // A 방식: 도루 대결 (공보다 먼저 베이스에)
  a: {
    lead: 2,            // 리드 거리 (m)
    dist: 20,           // 베이스까지 (m)
    baseT: 5.6,         // 첫 도루에서 공이 도착하는 시간 (초). 클수록 쉬움
    stepT: 0.2,         // 도루에 성공할 때마다 공이 이만큼 빨라짐
    minT: 2.7,          // 공이 가장 빠를 때
    pitchT: 1.1,        // 투수가 던진 공이 포수에게 가는 시간
    slideZone: 5.5,     // 베이스 몇 m 앞부터 슬라이딩 가능
    perfect: [1.8, 3.8], // 딱 좋은 슬라이딩 거리 (m)
    bonusPerfect: 0.22, // 딱 좋은 슬라이딩이면 이만큼 빨리 닿은 것으로 (초)
    bonusGood: 0.1,
    outs: 3,
    bases: ['2루', '3루', '홈'],
  },

  // B 방식: 달리기 대회 (4명이 한 줄씩)
  b: {
    dist: 40,
    rounds: [
      { name: '예선', pass: 2, speeds: [3.9, 4.3, 4.8] },
      { name: '준결승', pass: 2, speeds: [4.9, 5.5, 6.1] },
      { name: '결승', pass: 1, speeds: [6.0, 6.6, 7.1] },
    ],
    fouls: 2,           // 부정 출발 이만큼이면 실격
  },

  // [D32-03] 친구랑 달리기: 폰 여러 대로 2~4명이 같이 달림 (달리기 대회 안의 버튼, 연결은 ../net.js)
  net: {
    on: false,          // 버튼 보이기 (false 여도 주소에 ?vs 를 붙이면 보임 · modes 에 'b' 가 있어야 함)
    look: 'b',          // 친구 모습: 'a' 나만 부캉이 · 'b' 사람은 모두 부캉이, 컴퓨터는 동물 · 'c' 들어온 순서대로 캐릭터 (?vc= 로 비교)
    dist: 40,           // 달리는 거리 (m)
    max: 4,             // 한 방 최대 인원 (2~4, 슈퍼관리자 설정이 더 작으면 그쪽을 따름)
    cpu: [4.4, 5.6],    // 빈 자리 컴퓨터 속도 범위 (m/s)
    tapCap: 13,         // 1초에 인정하는 연타 수 (자동 연타 막기)
    penalty: 0.7,       // 부정 출발 벌칙 (초 동안 못 움직임, 두 번이면 그 판 실격)
  },

  // C 방식: 둘이서 대결 (한 화면을 반씩)
  c: {
    dist: 30,
    wins: 2,                       // 먼저 이만큼 이기면 끝 (3판 2선승)
    cpu: [4.6, 5.4, 6.2, 7.0, 7.8], // 혼자 할 때 컴퓨터 속도 (이길 때마다 다음 단계)
    penalty: 0.7,                  // 부정 출발 벌칙 (초 동안 못 움직임)
  },

  // 음악: 'synth' = 게임이 직접 연주(파일 없음). 파일을 쓰려면 { type: 'url', src: '...mp3' }
  music: { type: 'synth', bpm: 138 },

  // 나가기 버튼이 가는 곳
  links: { exit: '../' },

  // A 방식 랭크 기준 점수
  ranks: [['S', 12000], ['A', 7000], ['B', 3500], ['C', 1500], ['D', 0]],
};
