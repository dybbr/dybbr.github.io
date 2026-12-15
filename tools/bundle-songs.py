# -*- coding: utf-8 -*-
"""리듬게임 곡 정보 한 파일로 묶기 (첫 화면 속도, v2.233.0)

basetalk-runner/songs/index.json 순서대로 songs/<id>/meta.json 을 모아 songs/all.json 하나로 만듭니다.
게임은 all.json 하나만 받고(예전: 곡마다 하나씩 417번), all.json 에 없는 곡만 따로 받습니다.

  python3 tools/bundle-songs.py          # all.json 다시 만들기 (곡 정보를 고쳤으면 꼭)
  python3 tools/bundle-songs.py --check  # all.json 이 meta.json 들과 같은지 + 곡 id 규칙 검사 (다르면 실패)
리듬게임 dev/make_web.py 로 내보내면 자동으로 만들어집니다.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'basetalk-runner', 'songs')


def build():
    ids = json.load(open(os.path.join(D, 'index.json'), encoding='utf-8'))
    arr = []
    for i in ids:
        p = os.path.join(D, i, 'meta.json')
        if os.path.exists(p):
            arr.append(json.load(open(p, encoding='utf-8')))
    return json.dumps(arr, ensure_ascii=False, separators=(',', ':')) + '\n'


# v2.236.4: 곡 id(폴더 이름)는 공개 주소에 그대로 나오므로 사람 이름(영문 포함)을 넣지 않음
ID_RE = re.compile(r'\d{2}_(entry|long|ex\d+|proto_[a-z]+)')


def bad_ids():
    ids = json.load(open(os.path.join(D, 'index.json'), encoding='utf-8'))
    return [i for i in ids if not ID_RE.fullmatch(i)]


def main():
    out = os.path.join(D, 'all.json')
    s = build()
    if '--check' in sys.argv:
        bad = bad_ids()
        if bad:
            print('❌ 곡 id 규칙(등번호_entry · _long · _ex숫자 · _proto_곡)에 안 맞는 id: %s → 이름이 들어가지 않게 바꿔 주세요' % ', '.join(bad))
            sys.exit(1)
        cur = open(out, encoding='utf-8').read() if os.path.exists(out) else ''
        if cur != s:
            print('❌ basetalk-runner/songs/all.json 이 곡 정보(meta.json)와 다릅니다 → python3 tools/bundle-songs.py')
            sys.exit(1)
        print('✅ all.json 이 곡 정보와 같음')
        return
    open(out, 'w', encoding='utf-8', newline='\n').write(s)
    print('all.json %d곡 · %.0fKB' % (s.count('"id":'), len(s.encode()) / 1024))


if __name__ == '__main__':
    main()
