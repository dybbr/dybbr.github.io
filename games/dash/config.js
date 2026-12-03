// [D11-01] 베이스 대시 설정 파일
// 다른 팀(베이스톡 등)에 넣을 때는 이 파일과 assets/ 그림만 바꾸면 됩니다. 서버 호출은 없습니다.
export default {
  // 저장 이름 앞머리 (기기 안 localStorage). 팀마다 다르게 주면 기록이 섞이지 않음
  storagePrefix: 'dash.',

  title: { en: 'BASE DASH', ko: '베이스 대시', tagline: '부캉이와 홈까지 달려라!' },

  team: {
    name: '대연초 야구부',   // 전광판·결과 화면
    short: '대연초',
    en: 'DAEYEON',
    mascot: '부캉이',
  },

  // 색: 네온 두 가지 + 강조(금색) + 팀 색
  colors: { neonA: '#36e6ff', neonB: '#ff2e88', gold: '#ffd23f', team: '#e8232e', night: '#01133a' },

  // 외야 담장에 붙는 글자 (4개가 돌아가며 보임)
  wallAds: [
    { text: '대연초 야구부', color: '#ffffff', glow: '#36e6ff' },
    { text: 'GO! 부캉이', color: '#ffd23f', glow: '#ff2e88' },
    { text: 'DAEYEON', color: '#ffffff', glow: '#ff2e88' },
    { text: '홈까지 달려!', color: '#9ff3ff', glow: '#36e6ff' },
  ],

  // 그림 파일. atlas.json 에 각 그림의 자리(좌표)가 들어 있음
  assets: {
    atlas: 'assets/atlas.json',
    mascot: 'assets/mascot.webp',
    props: 'assets/props.webp',
    stands: 'assets/bg-stands.webp',
    wall: 'assets/bg-wall.webp',
    ground: 'assets/bg-ground.webp',
  },
  // 캐릭터 그림 한 장의 키 400px 을 게임 안 160 칸으로 그림
  mascotScale: 0.4,
  // 관중석 그림에서 조명탑 불빛 자리 (가로 비율들, 세로 비율)
  lights: { xs: [0.078, 0.288, 0.498, 0.711, 0.926], y: 0.275 },

  // 음악: 'synth' = 게임이 직접 연주(파일 없음). 파일을 쓰려면 { type: 'url', src: '...mp3' }
  music: { type: 'synth', bpm: 152 },

  // 나가기 버튼이 가는 곳
  links: { exit: '../' },

  // 랭크 기준 점수
  ranks: [['S', 30000], ['A', 18000], ['B', 9000], ['C', 4000], ['D', 0]],
};
