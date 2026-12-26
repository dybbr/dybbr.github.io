// [D7-01] 홈런 더비 팀 설정 — 이 파일 하나만 바꾸면 다른 팀 게임이 됩니다 (베이스톡 이전 대비)
//   게임 코드(game.js)는 서버·팀 정보를 직접 알지 않고, 여기 값만 읽습니다.
//   베이스톡(Firebase)으로 옮길 때: 팀마다 이 객체를 만들어 window.HR_CONFIG 로 넣어 주면 끝.
window.HR_CONFIG = {
  team: {
    name: '대연초 야구부',          // 화면에 나오는 팀 이름
    short: '대연초',
    en: 'DAEYEON',                  // 전광판 영어 이름
  },
  colors: {                         // 네온 색 (전광판·버튼)
    main: '#ff2e88', sub: '#36e6ff', gold: '#ffd23f', team: '#e0262f',
  },
  mascot: {                         // 팀 캐릭터 (없으면 null) — 투명 배경 그림
    name: '부캉이',
    cheer: 'assets/bk-megaphone.webp',
    wow: 'assets/bk-surprise.webp',
    love: 'assets/bk-heart.webp',
  },
  music: {                          // 응원가 (없으면 null → 효과음만)
    index: '../../basetalk-runner/songs/index.json',     // 곡 id 목록
    meta: id => `../../basetalk-runner/songs/${id}/meta.json`,   // { player, title, bpm, audioUrl, highlightStartSec ... }
    chart: (id, lv) => `../../basetalk-runner/charts/${id}/4k-${lv}.json`, // 리듬 모드 박자 (notes[].t ms, lv = easy|normal|hard)
    offsetKeys: ['brm.offset', 'br.offset'],   // 리듬게임에서 맞춘 싱크 보정값 같이 쓰기
    lyrics: id => `../../basetalk-runner/songs/${id}/lyrics.lrc`,
  },
  sfx: { crowd: '../../sfx/cheer.mp3' },
  storagePrefix: 'hr.',             // 기기 저장 이름 앞글자 (팀마다 다르게)
  home: '../',                      // 「게임 목록」 버튼이 가는 곳
  tz: 'b',                          // [D7-10] 치는 방식: 'a' 도착 지점 원 · 'b' 공 따라가는 원(하코 선택) · 'c' 정타 원 · 'off' 아무 데나 톡(예전)
  hc: 'c',                          // [D7-08] 홈런 카메라 연출: 'a' 중계 3컷 · 'b' 타격 순간만 · 'c' 시네마틱 4컷(하코 선택) · 'off' 고정 카메라
  look: 'night',                    // 3D 구장 분위기: 'night' 밤 경기 · 'dusk' 노을 · 'dome' 돔 구장 · 'day' 맑은 낮 (주소 ?look= 로 미리 보기)
  vs: true,                         // [D32-02] 「🤝 친구랑 대결」 버튼 보이기 (12-05 공개. false 로 두면 주소에 ?vs 를 붙여야만 보임)
  vb: 'b',                          // [D32-02] 대결 점수판 자리: 'a' 위 띠 · 'b' 옆 목록 · 'c' 아래 띠
  duel: true,                       // [D32-04] 「⚾ 투수 vs 타자」 버튼 보이기 (12-05 공개. false 면 주소에 ?vs 를 붙여야만 보임)
  vp: 'a',                          // [D32-04] 투수가 공 고르는 화면(하코 선택 a): 'a' 한 화면 + 던지기 버튼 · 'b' 큰 표적판(누르면 바로 던짐) · 'c' 두 단계 큰 카드
  duelAB: 5,                        // [D32-04] 한 사람이 치는 타석 수 (2~9)
};
