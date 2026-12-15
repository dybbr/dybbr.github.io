# -*- coding: utf-8 -*-
"""공개 파일에서 선수 이름 빼기 (개인정보 A안, v2.217.0)

GitHub Pages 에 올라가는 곡 파일에는 아이 이름을 두지 않습니다.
이름 자리는 표시({N} {G} {F})로 바꾸고, 앱이 로그인 뒤 받은 명단의 이름으로 화면에서 채웁니다.

  {N} = 이름 전체 (예: 홍길동)   {G} = 성을 뺀 이름 (예: 길동)   {F} = 성만 (띄어 쓴 이름만)
  nk  = 이름 확인 글자 2개. 배번이 새 선수에게 넘어가면 옛 곡이 붙지 않게 하는 용도
        (1296 가지뿐이라 이것만으로는 이름을 알아낼 수 없음)

쓰는 법 (저장소 맨 위 폴더에서):
  python3 tools/strip-names.py          # 이름이 남은 곳을 찾아 바꿈
  python3 tools/strip-names.py --check  # 바꾸지 않고 이름이 남았는지만 검사 (남았으면 실패)

새 곡을 넣을 때는 예전처럼 name(이름)을 적어 넣고 이 스크립트를 한 번 돌린 뒤 올리면 됩니다.
  · cheer-songs.json      곡 덩어리의 name → nk, 가사 · 제목의 이름 → 표시
  · player-videos.json    선수 덩어리의 name → nk
  · announce/list.json    이름으로 찾던 안내 방송 파일 → 배번으로 찾게 (nk 함께)
  · basetalk-runner/songs/*/meta.json · lyrics.lrc   player → nk, 가사의 이름 → 표시
  · family-songs.json     (v2.217.0) 우리 가족 노래: name 줄을 빼고, 그 아이 이름 → {N} {G}, 다른 가족 이름 → {f2.N} {f2.G} 꼴
                          빠진 이름은 키 → 이름으로 화면에 찍어 줌 → 스크립트 속성 DEV_FAMILY 의 songs 에 넣기 (저장소에는 안 올림)
                          새 가족 곡의 key 는 f1 · f2 … 처럼 이름과 상관없는 글자로
이름 목록 파일을 따로 주면(--names 파일, 한 줄에 한 명) 그 이름이 어디든 남았는지도 검사합니다.
그 파일은 저장소에 올리지 마세요.
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TWO_SURNAMES = {'남궁', '제갈', '선우', '황보', '독고', '사공', '서문', '동방', '어금', '망절', '강전', '소봉'}
SKIP_KEYS = {'src', 'key', 'use', 'nk', 'no', 'grade', 'id'}


def name_key(name):
    """앱(cheer-songs.js · basetalk-runner/game/names.js)과 똑같은 계산"""
    s = re.sub(r'\s+', '', str(name or ''))
    h = 5381
    b = s.encode('utf-16-le')
    for i in range(0, len(b), 2):
        h = ((h * 33) ^ (b[i] | (b[i + 1] << 8))) & 0xFFFFFFFF
    n = h % 1296
    d = '0123456789abcdefghijklmnopqrstuvwxyz'
    return d[n // 36] + d[n % 36]


def aliases(name):
    """이름 → [(글자, 표시)] 긴 것부터"""
    name = str(name or '').strip()
    if not name:
        return []
    if ' ' in name:
        parts = name.split()
        out = [(name, '{N}'), (name.replace(' ', ''), '{N}'), (parts[0], '{F}'), (parts[-1], '{G}')]
    else:
        out = [(name, '{N}')]
        if len(name) >= 4 and name[:2] in TWO_SURNAMES:
            out.append((name[2:], '{G}'))
        elif len(name) >= 3:
            out.append((name[1:], '{G}'))
    out = [a for a in out if len(a[0]) >= 2]
    return sorted(out, key=lambda a: -len(a[0]))


def tok_text(s, al):
    for a, t in al:
        s = s.replace(a, t)
    return s


def tok_obj(o, al, key=None):
    if isinstance(o, str):
        return o if key in SKIP_KEYS else tok_text(o, al)
    if isinstance(o, list):
        return [tok_obj(x, al, key) for x in o]
    if isinstance(o, dict):
        return {k: tok_obj(v, al, k) for k, v in o.items()}
    return o


def tok_json_text(t, al):
    """JSON 글자에서 "src" 줄(주소)은 빼고 이름만 표시로"""
    return ''.join(line if re.match(r'\s*"(src|key|use|id)":', line) else tok_text(line, al) for line in t.splitlines(True))


def strip_blocks(t, head_re, names, no_of):
    """「"no": N, "name": "이름",」 로 시작하는 덩어리마다: name 줄 → nk 줄, 덩어리 안 이름 → 표시"""
    ms = list(re.finditer(head_re, t, re.M))
    if not ms:
        return t
    out = [t[:ms[0].start()]]
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(t)
        nm = m.group(3).strip()
        names.add(nm)
        no_of.setdefault(nm, set()).add(int(m.group(2)))
        ind = m.group(1)
        out.append(ind + '"no": ' + m.group(2) + ',\n' + ind + '"nk": "' + name_key(nm) + '",\n')
        out.append(tok_json_text(t[m.end():end], aliases(nm)))
    return ''.join(out)


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def save(p, data, indent):
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, indent=indent)
        f.write('\n')


def strip_song(s):
    """곡 덩어리 하나: name 이 있으면 표시로 바꾸고 nk 를 붙임 (바뀌었으면 True)"""
    nm = str(s.get('name') or '').strip()
    if not nm:
        return s, False
    al = aliases(nm)
    out = {}
    for k, v in s.items():
        if k == 'name':
            out['nk'] = name_key(nm)
            continue
        out[k] = v if k in SKIP_KEYS else tok_obj(v, al, k)
    return out, True


def strip_family(t, names):
    """family-songs.json 글자: 「"key": "f1", "name": "이름",」 덩어리마다 name 줄을 빼고 이름 → 표시 (줄 모양 그대로)
    돌려주는 값: (새 글자, {키: 이름})"""
    head = r'^( *)"key": "([^"]*)",\n\1"name": "([^"]*)",\n'
    ms = list(re.finditer(head, t, re.M))
    if not ms:
        return t, {}
    got = {m.group(2): m.group(3).strip() for m in ms}
    names.update(got.values())
    out = [t[:ms[0].start()]]
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(t)
        k, nm = m.group(2), m.group(3).strip()
        al = list(aliases(nm))
        for k2, nm2 in got.items():
            if k2 != k:
                al += [(a, '{' + k2 + '.' + tok[1:]) for a, tok in aliases(nm2)]
        al.sort(key=lambda a: -len(a[0]))
        out.append(m.group(1) + '"key": "' + k + '",\n')
        out.append(tok_json_text(t[m.end():end], al))
    return ''.join(out), got


def main():
    check = '--check' in sys.argv
    extra = []
    if '--names' in sys.argv:
        p = sys.argv[sys.argv.index('--names') + 1]
        extra = [x.strip() for x in open(p, encoding='utf-8') if x.strip()]
    os.chdir(ROOT)
    names = set(extra)   # 이번에 찾은 이름 (검사용)
    no_of = {}           # 이름 → 배번들 (안내 방송 목록 바꾸기용)
    changed = []

    # 1) cheer-songs.json — 글자 그대로 고침 (줄 모양 · 숫자 모양 그대로)
    p = 'cheer-songs.json'
    t = open(p, encoding='utf-8').read()
    t2 = strip_blocks(t, r'^( *)"no": (\d+),\n\1"name": "([^"]*)",\n', names, no_of)
    if t2 != t:
        changed.append(p)
        if not check:
            open(p, 'w', encoding='utf-8', newline='').write(t2)

    # 2) player-videos.json
    p = 'player-videos.json'
    if os.path.exists(p):
        t = open(p, encoding='utf-8').read()
        t2 = strip_blocks(t, r'^( *)"no": (\d+),\n\1"name": "([^"]*)",\n', names, no_of)
        if t2 != t:
            changed.append(p)
            if not check:
                open(p, 'w', encoding='utf-8', newline='').write(t2)

    # 3) basetalk-runner 곡 정보 · 가사
    for mp in sorted(glob.glob('basetalk-runner/songs/*/meta.json')):
        t = open(mp, encoding='utf-8').read()
        m = re.search(r'^( *)"no": (\d+),\n\1"player": "([^"]*)",\n', t, re.M)
        if not m:
            continue
        nm = m.group(3).strip()
        names.add(nm)
        no_of.setdefault(nm, set()).add(int(m.group(2)))
        al = aliases(nm)
        t2 = tok_json_text(t[:m.start()], al) + m.group(1) + '"no": ' + m.group(2) + ',\n' + m.group(1) + '"nk": "' + name_key(nm) + '",\n' + tok_json_text(t[m.end():], al)
        changed.append(mp)
        if not check:
            open(mp, 'w', encoding='utf-8', newline='').write(t2)
        lp = os.path.join(os.path.dirname(mp), 'lyrics.lrc')
        if os.path.exists(lp):
            t = open(lp, encoding='utf-8').read()
            t2 = tok_text(t, al)
            if t2 != t:
                changed.append(lp)
                if not check:
                    open(lp, 'w', encoding='utf-8', newline='').write(t2)

    # 4) announce/list.json (이름 → 배번)
    p = 'announce/list.json'
    if os.path.exists(p):
        j = load(p)
        if any(not re.fullmatch(r'\d+', k) for k in list((j.get('name') or {}).keys()) + list((j.get('full') or {}).keys())):
            nm_map, full_map, nk_map = {}, {}, {}
            miss = []
            for nm, f in (j.get('name') or {}).items():
                if re.fullmatch(r'\d+', nm):
                    nm_map[nm] = f
                    continue
                names.add(nm)
                nos = sorted(no_of.get(nm, []))
                if not nos:
                    miss.append(nm)
                for no in nos:
                    nm_map[str(no)] = f
                    nk_map[str(no)] = name_key(nm)
            for nm, f in (j.get('full') or {}).items():
                if re.fullmatch(r'\d+', nm):
                    full_map[nm] = f
                    continue
                for no in sorted(no_of.get(nm, [])):
                    full_map[str(no)] = f
            if miss:
                print('⚠️ 안내 방송 목록에 배번을 모르는 이름이 %d명 있어 그 파일은 빠집니다' % len(miss))
            j['name'] = dict(sorted(nm_map.items(), key=lambda a: int(a[0])))
            j['full'] = dict(sorted(full_map.items(), key=lambda a: int(a[0])))
            j['nk'] = dict(sorted(nk_map.items(), key=lambda a: int(a[0])))
            changed.append(p)
            if not check:
                with open(p, 'w', encoding='utf-8', newline='\n') as f:
                    json.dump(j, f, ensure_ascii=False, separators=(',', ':'))

    # 4-1) family-songs.json (v2.217.0 우리 가족 노래)
    p = 'family-songs.json'
    if os.path.exists(p):
        t = open(p, encoding='utf-8').read()
        t2, got = strip_family(t, names)
        if t2 != t:
            changed.append(p)
            if not check:
                open(p, 'w', encoding='utf-8', newline='').write(t2)
                print('🔑 스크립트 속성 DEV_FAMILY 의 songs 에 넣을 이름 (저장소에 올리지 마세요):')
                print('   ' + json.dumps(got, ensure_ascii=False))

    # 5) 남은 이름 검사 (공개 곡 파일 전체)
    left = []
    if names:
        pat = re.compile('|'.join(re.escape(n) for n in sorted(names, key=len, reverse=True)))
        files = ['cheer-songs.json', 'player-videos.json', 'announce/list.json', 'family-songs.json', 'basetalk-runner/songs/all.json']
        files += glob.glob('basetalk-runner/songs/*/meta.json') + glob.glob('basetalk-runner/songs/*/lyrics.lrc')
        for f in files:
            if os.path.exists(f) and pat.search(open(f, encoding='utf-8').read()):
                left.append(f)

    if check:
        bad = sorted(set(changed + left))
        if bad:
            print('❌ 이름이 남은 파일 %d개: %s' % (len(bad), ', '.join(bad[:8])))
            sys.exit(1)
        print('✅ 공개 곡 파일에 이름 없음')
        return
    print('바꾼 파일 %d개' % len(set(changed)))
    if left:
        print('⚠️ 아직 이름이 남은 파일 %d개 (직접 확인): %s' % (len(left), ', '.join(left[:8])))
        sys.exit(1)


if __name__ == '__main__':
    main()
