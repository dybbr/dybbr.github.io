# 게임 3D 바탕 2세대 (games/d3x) — [D56]

「다른 게임도 3D 품질이 너무 낮다」는 의견으로 처음부터 다시 만든 바탕입니다. 게임을 켜고 끄는 법 · 화질 단계 · 주소 옵션은 [games/d3/README.md](../d3/README.md) 와 같습니다.
**판정 · 점수 · 저장 · 순위 · 조작은 각 게임 `game.js` 그대로**이고 3D 는 보이는 것만 맡습니다. (`games/d3` 는 「홈런 한 방」만 씁니다)

| 파일 | 하는 일 |
|---|---|
| `boot.js` | 켜기 스크립트. `<script src="../d3x/boot.js?v=1" data-view="view3d.js?v=2" data-chars="dog kid_lo"></script>` (data-chars = 켜지기 전에 미리 받을 친구 모델) |
| `d3.js` | 카메라 · 빛 · 반사 그림(조명탑이 헬멧에 비침) · 야구공 · 진짜 글러브 · 효과 · 흙먼지(`D3.puffMat`) |
| `chars.js` | 조각해서 만든 부캉이 · 친구 6종 · 어린이 선수. `D3.partGeo` = 조각 파일에서 물건 하나 꺼내기 |
| `world.js` | 3D 야구장(`D3.stadium`), 달리는 구장(`D3.strand`), 위에서 보는 구장(`D3.park`), 큰 캐릭터 하나 뒤에 살아 있는 구장(`D3.arena`), 판 게임 뒤 배경(`D3.backdrop`) |
| `props.js` | 야구 물건 20여 가지, 기울인 바닥(`D3.slope`, `.push(s)` = 화면 자리는 그대로 두고 바닥만 뒤로), `D3.grain` = 가죽 · 천 결 |
| `post.js` | 마무리: 구석 그늘(AO) · 화면 안 광선 반사(SSR) · 빛 번짐 · 초점 흐림(`D3.post.dof = { z, r, max }`) |
| `pz3.js` | pzkit 게임용 (첫 화면 · 배경 · 효과) |
| `assets/` | `char/*.bin.gz` 모델, `tex/*.webp` 잔디 · 흙 · 관중 · 하늘 · 광선 추적으로 찍은 구장 |
| `dev/view.html` | 확인용 화면 `?w=chars\|poses\|world\|back\|props` |
| `dev/sculpt/` | 모델 만드는 파이썬 (`sdf.py` 모양 식, `build.py` 메시로 뽑기, `kinds.py` 캐릭터, `props.py` 물건) |
| `dev/world/` | 블렌더(Cycles, 광선 추적)로 잔디 · 흙 · 관중 · 구장 · 반사 그림 찍기 |

- **레이트레이싱**: 브라우저에는 아직 전용 기능이 없습니다(2026-12 확인). 그래서 오래 걸리는 빛 계산은 미리 해서 그림으로 담고, 움직이는 것의 그늘 · 반사만 실시간으로 합니다.
- **고칠 때**: d3x 파일을 고치면 `boot.js` 안의 `V` 와 각 `index.html`(+ `basetalk-runner/game/index.html`)의 `boot.js?v=` 를 같이 올립니다. `view3d.js` 만 고치면 그 게임의 `data-view` 숫자만 올립니다.
- **화질**: 0(약한 폰: 그림자 · 마무리 없음, `_lo` 모델) · 1 · 2. 느리면 저절로 내려가고, 그래도 느리면 2D 로 바뀝니다. 0 에서는 `grass_n` · `dirt_n` 을 안 받으므로 새 재질은 없을 때도 확인합니다.
- **난수**: 씨앗을 쓰는 효과는 3D 여도 똑같이 써야 2D · 3D 결과가 같습니다.
