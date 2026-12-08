# 홈런 더비 3D (games/hr3d) — 시제품 [D37-01]

three.js(r187) 로 만든 3D 홈런 더비. 아직 **게임 목록(games/index.html)에는 없음** — 시안을 고른 뒤 등록.

## 시안 (주소 뒤 `?v=` 또는 `#`)
- `?v=a` 실사 야간 중계 (포수 뒤 시점, 조명탑, 빨간 추적선)
- `?v=b` 카툰 3D 낮경기 (뼈에 도형을 붙인 카툰 몸, 외곽선)
- `?v=c` 심판 시점 · 투구 추적 (궤적선, 스트라이크존 9칸, 회전수)

## 파일
- `config.js` 팀 · 색 · 5학년 타자 등번호 · 투수(임시) · 구장 크기 · 아웃 수
- `phys.js` 공 물리 (중력 · 공기 저항 · 마그누스, 1/240초 RK2). 투구는 목표점으로 여러 번 쏴 보며 맞춤, 타구는 담장 · 관중석 · 바운드까지
- `field.js` 구장 (잔디 · 흙 · 담장 광고 · 관중석 · 조명탑 · 전광판), 시안별 조명 `LOOK`
- `rig.js` 선수 (GLB 로드, 등 · 가슴 번호 데칼, 왼손 = 거울, 카툰 몸, 팔다리 IK, 스윙 키프레임)
- `game.js` 진행 (투구 → 스윙 판정 → 타구 카메라 → 결과), 교체 창, 결과 화면
- `assets/batter.glb · pitcher.glb` 힉스필드 Meshy(v7 image→3D, 리깅) + 동작(투구 393 · 달리기 14). `dev/pack-glb.mjs` 로 줄임(위치는 float 그대로 — 번호 데칼 계산용)
- `assets/ground_grass · clay · track.jpg` 바닥 결 타일 (힉스필드 사진 → `dev/make_ground_tex.py`, 평균 대비 비율 0.5 = 1배). `field.js groundDetail` 이 mask(빨강 흙 · 초록 트랙)로 골라 세 크기로 겹쳐 곱함
- `assets/sfx/*.mp3` 효과음 15개 (힉스필드 Mirelo 생성 → `dev/make_sfx.py`). 팀 소리는 사이트 `sfx/`, 배경음악 · 등장곡은 `config.js music` (아보카도 CDN · `cheer-songs.json`)
- `../vendor/three/three.min.js` `dev/three-entry.mjs` 를 esbuild 로 묶은 것 (GLTFLoader · SkeletonUtils · RoomEnvironment · DecalGeometry 포함)

## 확인용
- `?play` 바로 시작, `?auto` 자동 타격, `?seed=123` 같은 공 순서, `?lo` 저화질
- 콘솔 `HR3.freeze(true)` · `HR3.step(1/60)` · `HR3.scene0('pitch'|'swing'|'hr', {dt})`
- 밸런스(시험): 타이밍 · 조준 아주 정확 95% · 잘함 60% · 보통 27% · 서툼 14% 홈런

## 다음 (시안 고른 뒤)
- 실제 투수 등번호 · 던지는 손, 왼손 타자 반영
- 친구랑 대결(games/net.js), 팀 순위(games/rank.js · server GR_GAMES), 게임 목록 등록
