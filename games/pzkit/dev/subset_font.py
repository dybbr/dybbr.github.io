# [D35-02] 퍼즐 · 두뇌 게임 글꼴을 화면에 나오는 글자만 담아 작게 만든다.
#   제목: Black Han Sans · 글: Jua (둘 다 OFL — fonts/*-OFL.txt)
#   [D39-01] 시안 2탄(retro/brain2) 글자도 함께. 새 게임을 pzkit 로 만들면 GAMES 에 폴더 이름을 더하기
# 쓰는 법: python3 games/pzkit/dev/subset_font.py <BlackHanSans-Regular.ttf> <Jua-Regular.ttf>   (화면 글자를 바꾸면 다시 돌리기)
import sys, subprocess, pathlib
kit = pathlib.Path(__file__).resolve().parent.parent
games = kit.parent
GAMES = ('numbase', 'basepath', 'sumball', 'count', 'defense', 'pixel', 'basket', 'kids', 'dstep', 'zone9', 'stepswing', 'glove', 'teamdef', 'owner', 'readpitch', 'roll', 'doodle', 'spot', 'dungeon', 'relay')   # [D45] 틀린 그림 찾기 · [D41] 리듬게임 3종 · [D42] 로그라이크 · 팀 협동 · [D43] 꼬마 구단주 · 노림수 대결 · [D44] 데굴데굴 미트 · 그림 사인 맞히기 · [D58] 주루 던전 · 릴레이 송구
files = [kit / 'pzkit.js', kit / 'pzkit.css'] + [games / g / f for g in GAMES for f in ('index.html', 'game.js')] + [games / 'basepath' / 'stages.js']
files += [games / 'retro' / f for f in ('brain2.html', 'brain2.js', 'kids.html', 'kids.js')]   # [D40-01] 유아 시안
files += [games / 'beatkit' / f for f in ('beatkit.js', 'beatkit.css')]   # [D41-01] 리듬게임 공통 바탕
files += [games / 'roll' / 'levels.js', games / 'doodle' / 'drawings.js'] + [games / 'retro' / f for f in ('sketch.html', 'sketch.js', 'roll.html', 'roll.js', 'spot.html', 'spot.js')] + [games / 'spot' / 'scene.js']   # [D44] 단계 이름 · 그림 이름 · 시안 · [D45] 틀린 그림 장 이름
files += [games / g / 'view3d.js' for g in GAMES] + [games / 'sw3d.js']   # [D58] 3D 간판 글 · 2D/3D 스위치 안내 글
files = [f for f in files if f.exists()]
txt = ''.join(f.read_text(encoding='utf-8') for f in files)
# [D41-01] 리듬게임 곡 고르기에 나오는 곡 제목 · 판 이름 · 장르 (basetalk-runner/songs/*/meta.json · 이름은 공개 파일에 없음)
import json
for m in sorted((games.parent / 'basetalk-runner' / 'songs').glob('*/meta.json')):
    j = json.loads(m.read_text(encoding='utf-8')); txt += ''.join(str(j.get(k, '')) for k in ('title', 'version', 'genre'))
chars = sorted(set(c for c in txt if ord(c) > 0x7f)) + [chr(c) for c in range(0x20, 0x7f)]
for src, name in zip(sys.argv[1:3], ('bhs-pz', 'jua-pz')):
    out = kit / 'fonts' / (name + '.woff2')
    subprocess.check_call(['pyftsubset', src, '--text=' + ''.join(chars), '--flavor=woff2', '--output-file=' + str(out), '--layout-features=*'])
    print(name, len(chars), '글자', out.stat().st_size, 'bytes')
