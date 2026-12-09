# 홈런 더비 3D (games/hr3d) — 시제품 [D37-01]

three.js(r187) 로 만든 3D 홈런 더비. 아직 **게임 목록(games/index.html)에는 없음** — 시안을 고른 뒤 등록.

## 시안 (주소 뒤 `?v=` 또는 `#`)
- `?v=a` 실사 야간 중계 (포수 뒤 시점, 조명탑, 빨간 추적선)
- `?v=b` 카툰 3D 낮경기 (뼈에 도형을 붙인 카툰 몸, 외곽선)
- `?v=c` 심판 시점 · 투구 추적 (궤적선, 스트라이크존 9칸, 회전수)

## 파일
- `config.js` 팀 · 색 · 5학년 타자 등번호 · 좌우(팀 앱 명단 기준) · 5학년 투수 8명 · 구장 크기 · 아웃 수
- `phys.js` 공 물리 (중력 · 공기 저항 · 마그누스, 1/240초 RK2). 투구는 목표점으로 여러 번 쏴 보며 맞춤, 타구는 담장 · 관중석 · 바운드까지
- `field.js` 구장 (잔디 · 흙 · 담장 광고 · 관중석 · 조명탑 · 전광판), 시안별 조명 `LOOK`
- `rig.js` 선수 (GLB 로드, 등 · 가슴 번호 데칼, 왼손 = 거울, 카툰 몸, 팔다리 IK, 스윙 키프레임)
- `game.js` 진행 (투구 → 스윙 판정 → 타구 카메라 → 결과), 교체 창, 결과 화면
- `assets/batter.glb · pitcher.glb` 힉스필드 Meshy(v7 image→3D, 리깅) + 동작(투구 393 · 달리기 14). `dev/pack-glb.mjs` 로 줄임(위치는 float 그대로 — 번호 데칼 계산용)
- `assets/ground_grass · clay · track.jpg` 바닥 결 타일 (힉스필드 사진 → `dev/make_ground_tex.py`, 평균 대비 비율 0.5 = 1배). `field.js groundDetail` 이 mask(빨강 흙 · 초록 트랙)로 골라 세 크기로 겹쳐 곱함
- `assets/sfx/*.mp3` 효과음 17개 (힉스필드 Mirelo 생성 → `dev/make_sfx.py`: 잘라 내기 · A 가중 음량 −20dBA 로 맞춤 · 앞보기 리미터). 타격음은 맞은 자리로 5가지 — 한가운데 `crack_hr`(알루미늄 `ping`) · 보통 `crack` · 손잡이 쪽 먹힘 `crack_jam` · 끝 `crack` 높게 · 스침 `tip` (알루미늄 빗맞음 `ping_weak`). 팀 소리는 사이트 `sfx/`, 배경음악 · 등장곡은 `config.js music` (아보카도 CDN · `cheer-songs.json`)
- `assets/ball.jpg · ball_h.jpg` 공 가죽 · 빨간 실밥(108땀 V자) 색 · 높이 그림 (`dev/make_ball_tex.py`, 실밥 곡선 = 테니스공 이음매 식). 구종마다 회전축이 실제처럼 (`PITCH` 의 eff · dx · dy · seam)
- 바닥 디테일 (`field.js`): 내야 흙 · 잔디 경계는 그림이 아니라 수식(`gdInf`)으로 칼같이 또렷하게, 파울선 · 타석 · 코치 박스는 분필 가루(`chalkTex` · `chalkStroke`), 타석 발 구멍 · 지워진 선, 마운드 디딤 · 착지 구멍(`moundTexture`), 홈플레이트 · 베이스 · 투수판 흙먼지(`dustTex`)
- 포수 미트 받기: 포수 모델은 뼈가 없어 셰이더로 팔을 어깨(S) 축으로 돌려 미트(M)를 공 지나는 자리로 (`makeCatcher` · `crewTick` · `MITT`)
- `../vendor/three/three.min.js` `dev/three-entry.mjs` 를 esbuild 로 묶은 것 (GLTFLoader · SkeletonUtils · RoomEnvironment · DecalGeometry 포함)

## 확인용
- `?play` 바로 시작, `?auto` 자동 타격, `?seed=123` 같은 공 순서, `?lo` 저화질
- 콘솔 `HR3.freeze(true)` · `HR3.step(1/60)` · `HR3.until(조건, 초, 최대)`(그림 없이 빨리 돌림) · `HR3.scene0('pitch'|'swing'|'hr', {dt})` · `HR3.eyeRect()`(타자 눈 화면 자리)
- 밸런스(시험): 타이밍 · 조준 아주 정확 95% · 잘함 60% · 보통 27% · 서툼 14% 홈런

## 다음 (시안 고른 뒤)
- 실제 투수 등번호 · 던지는 손, 왼손 타자 반영
- 친구랑 대결(games/net.js), 팀 순위(games/rank.js · server GR_GAMES), 게임 목록 등록

## 모션캡처 타자 스윙 (12-09, [D37-03])
- 원본: Mixamo(Adobe) FBX 「Without Skin · 30fps」 26개 — 부장님 Adobe 계정으로 받음, 프로젝트 파일 hr3d-proto/mixamo/ 에 보관 (저장소에는 원본을 넣지 않음)
- 지금 쓰는 것: Baseball Idle(준비 자세, 반복) · Baseball Strike(다리 들기 → 스윙 → 피니시, 0~1.6초) → `dev/make_mocap.mjs` → `assets/mocap.json`
- rig.js `moInit · moSample · moApply · moPose`: 맞는 순간 = 배트가 투수 방향과 직각이 되는 때(약 1.17초). 누르고 0.07초(LAG) 뒤에 그 장면이 오도록 앞부분을 빠르게 재생
- 남은 후보: 투수(Baseball Pitching 2종) · 포수 · 심판 · 수비(송구 · 점프 캐치) · 주루 · 슬라이딩 · 환호 동작도 같은 방법으로 옮겨 붙일 수 있음

## 홈런 리플레이 (12-09, [D37-04])
- 홈런이면 맞는 순간을 기록(`rpRecord`: 투구 길 · 타구 길 · 스윙 시작 시각 · 투수 동작 시각) → `rpPose(tt)` 로 아무 시각이나 다시 그림. 판정 · 점수와는 상관없음
- 시안 3가지: A 순간 멈춤(불릿타임, 공 비행 전에 끼어듦) · B 중계 4컷 · C 분할 화면 3칸(가위 영역 `rpRects`). 기본 A+B(`ab`: A 다음 B 는 정면 컷 빼고 3컷). ⚙ `opt.hrfx`, 주소 `?hrfx=ab|a|b|c|off`
- 리플레이 중 `G.st = 'rp'`, 경기 시간은 멈춤. `CAMS.cur = 'rp'` 라 포수가 반투명이 아님. 분할 화면은 칸마다 공 크기를 다시 맞춤
- 점검: `HR3.perfect()` = 다음 공을 딱 맞게 침, `HR3.rp` · `HR3.endReplay()`

## 팔꿈치 (12-09, [D37-05])
- 배트 잡는 팔 IK 뒤 `armIK`: 위팔을 제 축으로 돌려 팔꿈치 경첩 축(`this.hinge`, 쉬는 자세의 위팔 방향 × 몸 앞)이 굽힌 면과 맞게 → 반대로 꺾이지 않음
- 모션캡처 배트 자리는 우리 팔 길이로 옮김(`_dl` = FK 손 가운데 − 잡을 자리, 맞는 순간은 `mo.dct`). 조준은 손잡이 축으로 최대 30°만 기울이고 나머지는 손을 옮김. 손이 못 닿으면 엉덩이 이동 + 상체 숙임
- 12-09 [D37-06] 몸쪽 공: 팔은 끝까지 펴지 않음(IK 최대 0.993 ≈ 14°), 거의 편 팔(60° 아래)이 반대로 굽으면 위팔을 돌리지 않고 팔꿈치를 반대편으로(pole 뒤집어 IK 다시)
