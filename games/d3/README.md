# 게임 3D 공통 바탕 1세대 (games/d3) — [D53]

> 지금은 「홈런 한 방」(games/homerun)만 이 바탕을 씁니다. 나머지 게임은 [`../d3x`](../d3x/README.md) 입니다. 2D ↔ 3D 스위치는 [`../sw3d.js`](../sw3d.js), 속도 지킴이는 [`../d3x/pace.js`](../d3x/pace.js) 를 같이 씁니다.

게임은 예전 그대로(2D) 먼저 뜨고, 3D 묶음을 뒤에서 받아 준비되면 화면만 갈아 끼웁니다.
**판정 · 점수 · 저장 · 순위 · 조작은 각 게임 `game.js` 그대로**이고, 3D 는 보이는 것만 맡습니다. 그래서 3D 를 끄거나 못 켜면 언제든 예전 화면으로 돌아갑니다.

| 파일 | 하는 일 |
|---|---|
| `boot.js` | 켜기 스크립트. 게임 `index.html` 맨 끝에 `<script src="../d3/boot.js?v=4" data-view="view3d.js?v=1"></script>` |
| `d3.js` | 카메라(z=0 이 게임 좌표와 꼭 맞음) · 빛 · 재질 · 야구공 · DOM 거울 · 효과 · 화질 자동 조절 |
| `chars.js` | 3D 부캉이와 동물 친구들 · 아이, 움직임 17가지 |
| `world.js` | 3D 야구장(관중석 · 전광판 · 조명탑), 흐린 배경, 옆으로 달리는 구장(`D3.strand`), 2D 그림의 베이스 자리에 꼭 맞춘 구장(`D3.park`), 타자 시점 사진 자리에 맞춘 카메라(`D3.plateCam` — 퀴즈 · 홈런 한 방) |
| `props.js` | 야구 물건 25종, 판 받침, 비스듬히 내려다본 바닥(`D3.slope`), 세우기(`D3.stand`), 투명 사진(`D3.photos`), 이어 붙인 조각(`D3.poly`), 여러 개 한 번에 그리기(`D3.many`), 창 그림(`D3.snap`) |
| `pz3.js` | pzkit 게임용 (첫 화면 · 배경 · 효과) |
| `dev/view.html` | 확인용 화면 `?w=chars|poses|world|back|props` |
| `../<게임>/view3d.js` | 게임마다 다른 3D 화면 |

- 고칠 때: d3 파일을 고치면 `boot.js` 안의 `V` 와 각 `index.html` 의 `boot.js?v=` 를 같이 올립니다. `../vendor/three/three.min.js?v=r187` 은 다른 화면과 같이 쓰므로 건드리지 않습니다.
- 주소: `?3d=0` 끄기 · `?3d=1` 켜기 · `?3dq=0|1|2` 화질 고정 · `?3dfreeze` 시험(저절로 안 그림, `D3.step(초)`)
- 2D · 3D 고르기와 저장(`dy3d.g` 게임별 · `dy3d.all` 모든 게임)은 `../sw3d.js`. 「3D 를 가볍게」 지키는 법(크기 칸 · 120장 · 2D 로 되돌리기)과 확인용 주소(`?3dlv=` `?3dfps`)는 `../d3x/README.md` 의 「빠르게」.
- 멈춤 때 판을 가리는 게임(`visibility:hidden`)은 3D 거울도 같이 가려집니다.

- 팔 구부리기(사인 게임): `char.flex()` 뒤 `char.reach = { R: [손 xyz, 팔꿈치 xyz], L: … }`
