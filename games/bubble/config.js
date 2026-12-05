// [D10-01] 야구공 버블 게임 설정 — 팀이 바뀌면 이 파일(과 assets 그림)만 바꾸면 됩니다.
// 게임 코드(game.js)는 서버를 부르지 않고, 점수는 기기에만 저장합니다. 다른 앱(베이스톡 등)에 넣을 때는 이 폴더를 통째로 복사한 뒤 이 파일만 고치세요.
window.BUBBLE_CONFIG = {
  // 게임 이름
  title: { en: 'STRIKE POP', ko: '야구공 팡팡팡' },
  // 팀 정보 (화면 글자)
  team: { name: '대연초 야구부', short: '대연', mascot: '부캉이', initials: 'DYB' },
  // 나가기 버튼이 가는 곳
  homeUrl: '../',
  // 기기 저장 이름 앞머리 (팀·앱마다 다르게)
  storagePrefix: 'dybubble.',
  // 기본 화면 시안: a = 네온 야구장, b = 오락실 게임기, c = 낮 경기
  variant: 'a',
  // 조작 방식: default = aim(겨누고 손 떼기) · pad(레버와 버튼) · sling(당겼다 놓기), 비우면 화면 시안에 맞춤. choose 를 true 로 하면 설정에서 고를 수 있음
  controls: { default: '', choose: false },
  // 착지 예상 위치(점선 원) 표시: 1~ringInnings회는 끝까지, 그 뒤 이닝은 처음 ringShots발까지, 끝없이 모드는 처음 endlessShots발까지. 모두 같은 조건(개인 설정 없음)
  // 공 바꾸기: false = 다음 공만 보여 주고 바꿀 수 없음(하코 결정 12-05). 팀 설정에서만 바꿈
  allowSwap: false,
  // 불꽃 강속구(스트라이크 3개) 조건: streak true = 못 터뜨리거나 파울이면 스트라이크 0으로. minPop = 이 개수 이상 터뜨리거나 공을 떨어뜨려야 스트라이크
  fireRule: { streak: true, minPop: 3 },
  assist: { ringInnings: 2, ringShots: 3, endlessShots: 5, fireGuide: 220 }, // fireGuide: 불꽃 강속구 조준선 길이(화면 점 단위, 짧을수록 어려움)
  // 팀 색 (화면 강조색)
  colors: { main: '#ff2e88', sub: '#36e6ff', point: '#ffd23f', team: '#e0263c' },
  // 팀 캐릭터 그림 (투명 배경, 세로 400px 안팎)
  character: {
    idle: 'assets/bk/idle.webp', windup: 'assets/bk/windup.webp', throw: 'assets/bk/throw.webp',
    win: 'assets/bk/win.webp', sad: 'assets/bk/sad.webp', cheer: 'assets/bk/cheer.webp', surprise: 'assets/bk/surprise.webp',
  },
  // 공 그림 (앞에서부터 쉬운 단계에 먼저 나옴)
  balls: [
    { id: 'red', img: 'assets/balls/red.webp', glow: '#ff4b5c' },
    { id: 'blue', img: 'assets/balls/blue.webp', glow: '#3b8bff' },
    { id: 'yellow', img: 'assets/balls/yellow.webp', glow: '#ffd23f' },
    { id: 'green', img: 'assets/balls/green.webp', glow: '#35d06f' },
    { id: 'white', img: 'assets/balls/white.webp', glow: '#e8f0ff' },
    { id: 'purple', img: 'assets/balls/purple.webp', glow: '#a45cff' },
    { id: 'orange', img: 'assets/balls/orange.webp', glow: '#ff8a2a' },
  ],
  // 배경 사진 (세로 9:16)
  backgrounds: {
    night: 'assets/bg/night.jpg', sunset: 'assets/bg/sunset.jpg', day: 'assets/bg/day.jpg',
    fireworks: 'assets/bg/fireworks.jpg', keyart: 'assets/bg/keyart.jpg', keyartWide: 'assets/bg/keyart_w.jpg', wide: 'assets/bg/night_w.jpg', arcade: 'assets/bg/arcade.jpg',
  },
  // 음악·효과음: 파일을 넣으면 그 파일을 쓰고, 비워 두면 게임 안에서 만든 소리를 씁니다.
  music: { bgm: '', volume: 0.5 },
};
