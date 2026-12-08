// [D37-01] 홈런 더비 3D 팀 설정 — 이 파일만 바꾸면 다른 팀 게임이 됩니다 (게임 코드는 여기 값만 읽음)
//   선수는 등번호만 씀 (공개 사이트라 이름 · 사진은 넣지 않음). 대연초 5학년 등번호는 cheer-songs.json(공개 응원가 목록)의 grade 5 기준
window.HR3_CONFIG = {
  team: { name: '대연초 야구부', short: '대연초', en: 'DAEYEON' },
  colors: { jersey: '#c8102e', sleeve: '#111111', pants: '#eceef2', helmet: '#0c0c10', number: '#ffffff', numberEdge: '#111111', main: '#ff2e88', sub: '#36e6ff', gold: '#ffd23f' },
  grade: 5,                                   // 화면에 「5학년」으로 보임
  // 타자 명단: 등번호 · 치는 손(R 오른손 · L 왼손). 모두 같은 능력치(팀 순위 공정) — 번호 · 손만 다름
  batters: [
    { no: 2, bats: 'R' }, { no: 5, bats: 'R' }, { no: 8, bats: 'R' }, { no: 10, bats: 'R' }, { no: 13, bats: 'R' },
    { no: 14, bats: 'R' }, { no: 18, bats: 'R' }, { no: 21, bats: 'R' }, { no: 23, bats: 'R' }, { no: 26, bats: 'R' },
    { no: 29, bats: 'R' }, { no: 30, bats: 'R' }, { no: 37, bats: 'R' }, { no: 47, bats: 'R' },
  ],
  // 투수 명단 (⚠️ 시제품용 임시 배정 — 실제 투수 등번호 · 좌우 · 주무기를 받으면 바꿈)
  //   hand: R 우완 · L 좌완 / velo: 구속 배율 / mix: 구종별 나오는 비율 (구종 이름은 game.js PITCH)
  pitchers: [
    { no: 13, hand: 'R', ko: '우완 정통파', velo: 1.00, mix: { four: 4, slider: 2, curve: 2, change: 1 } },
    { no: 30, hand: 'L', ko: '좌완 기교파', velo: 0.96, mix: { four: 3, curve: 3, change: 3, cutter: 1 } },
    { no: 2,  hand: 'R', ko: '파이어볼러', velo: 1.06, mix: { four: 6, slider: 3, fork: 2 } },
    { no: 8,  hand: 'R', ko: '싱커볼러', velo: 0.97, mix: { sinker: 4, two: 3, slider: 2, change: 1 } },
    { no: 21, hand: 'L', ko: '좌완 파워', velo: 1.02, mix: { four: 4, sweeper: 3, fork: 1, curve: 1 } },
    { no: 47, hand: 'R', ko: '너클볼러', velo: 0.88, mix: { knuckle: 6, four: 2, eephus: 1 } },
  ],
  field: { line: 98, center: 122, wall: 3.0, standSlope: 0.55 },  // 담장까지 거리(m) · 높이
  outs: 10,                                   // 아웃 10개면 끝 (홈런이 아니면 아웃, 볼을 골라내면 아웃 아님)
  pace: 0.74,                                 // 공이 오는 빠르기 배율 (1 = 실제 시간). 낮을수록 천천히
  ko3: 3,                                     // 연속 홈런 이 수만큼 맞으면 「투수 강판!」 자동 교체
  storagePrefix: 'hr3.',
  home: '../',
  v: 'a',                                     // 시안 기본값 (?v=a|b|c)
  // 팀 소리 (사이트 sfx/): crowd 홈런 함성 · fight 시작 「파이팅」 · so 1:1 삼진 · clap 홈런 뒤 박수
  sfx: { crowd: '../../sfx/cheer.mp3', fight: '../../sfx/fighting.mp3', so: '../../sfx/strikeout.mp3', clap: '../../sfx/clap.mp3' },
  // 배경음악 = 대연초 야구부 앱 「응원 소리」와 같은 곡 (아보카도 CDN). songs: 선수 주제곡 목록 → 타자 등장곡(후렴)
  music: {
    base: 'https://cdn.abocado.ai/ai/audio/google_a7d80a06/mcp_google_a7d80a06_',
    bgm: '20261111144952_iu8ad4_0.mp3',       // 🔄 공수 교대 (2분 30초, 계속 돔)
    hr: '20261111144949_pbu6ri_0.mp3',        // 💥 홈런!
    end: '20261111144950_o97m30_0.mp3',       // 🎉 득점 축하 (경기 끝)
    songs: '../../cheer-songs.json',
  },
};
