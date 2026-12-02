"""[D6-02] 대연초 사이트 cheer-songs.json 의 노래방 시간표(단어 단위, 받아쓰기로 맞춘 것)를
베이스톡 러너 songs/<id>/lyrics.lrc 로 바꿔 씀. 곡 짝은 음원 주소(meta.audioUrl == 사이트 src)로 맞춤.

times 한 줄 = [줄 시작초, 줄 끝초, [단어1 시작, 단어1 끝, 단어2 시작, ...]] (단어 값은 줄 시작에서 잰 0.1초)
LRC: [줄시작]<단어 시작>단어<단어 끝> <다음 단어 시작>... (끝 태그 뒤 공백은 쉬는 동안 칠하기 멈춤)
줄 끝 뒤 다음 줄까지 0.3초 넘게 비면 빈 줄 [줄끝]을 넣어 그 줄 칠하기를 줄 끝에서 마침.

실행 (저장소 루트): python3 -I basetalk-runner/dev/tools/site_lrc.py [--dry]
"""
import ast, glob, json, os, sys

ROOT = os.getcwd()
SITE = os.path.join(ROOT, 'cheer-songs.json')
SONGS = os.path.join(ROOT, 'basetalk-runner', 'songs')


def fmt(sec):
    cs = max(0, round(sec * 100))
    return f'{cs // 6000:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}'


def as_list(v):
    if isinstance(v, str):
        try:
            return ast.literal_eval(v)
        except Exception:
            try:
                return json.loads(v)
            except Exception:
                return v.split('\n')
    return v or []


def entries():
    for p in json.load(open(SITE, encoding='utf-8'))['songs']:
        es = [p]
        if isinstance(p.get('long'), dict):
            es.append(p['long'])
        es += [m for m in as_list(p.get('more')) if isinstance(m, dict)]
        for e in es:
            if e.get('src'):
                yield e


def build(e):
    lines = [x.strip() for x in as_list(e.get('lyrics')) if x.strip() and not x.strip().startswith('[')]
    times = as_list(e.get('times'))
    if not times or len(times) != len(lines):
        return None, 'times 없음 또는 줄 수 다름'
    out, plain = [], 0
    pairs = [(x, t) for x, t in zip(lines, times) if t]  # 시간이 없는 줄(null)은 뺌
    lines, times = [x for x, _ in pairs], [t for _, t in pairs]
    plain = len([t for t in as_list(e.get('times')) if not t])
    for i, (text, t) in enumerate(zip(lines, times)):
        st, en = max(0.0, float(t[0])), float(t[1])
        ws = text.split()
        w = t[2] if len(t) > 2 else []
        if w and len(w) == 2 * len(ws):
            parts, last = [], st
            for k, word in enumerate(ws):
                a, b = st + w[2 * k] / 10, st + w[2 * k + 1] / 10
                a = max(a, last)  # 단어 시각이 뒤로 가지 않게 (받아쓰기가 겹친 곳)
                b = max(a + 0.05, b); last = b
                parts.append(f'<{fmt(a)}>{word}<{fmt(min(b, en if en > a else b))}>')
            body = ' '.join(parts)
        else:
            body, plain = text, plain + 1
        out.append(f'[{fmt(st)}]{body}')
        nxt = max(0.0, float(times[i + 1][0])) if i + 1 < len(times) else None
        if nxt is None or nxt - en > 0.3:
            out.append(f'[{fmt(en)}]')
    return '\n'.join(out) + '\n', plain


def main():
    dry = '--dry' in sys.argv
    by_src = {e['src']: e for e in entries()}
    done = skipped = plain_lines = 0
    for f in sorted(glob.glob(os.path.join(SONGS, '*', 'meta.json'))):
        meta = json.load(open(f, encoding='utf-8'))
        e = by_src.get(meta.get('audioUrl'))
        if not e:
            print('짝 없음(그대로 둠):', meta['id']); skipped += 1; continue
        lrc, info = build(e)
        if lrc is None:
            print('건너뜀:', meta['id'], info); skipped += 1; continue
        plain_lines += info
        if not dry:
            open(os.path.join(os.path.dirname(f), 'lyrics.lrc'), 'w', encoding='utf-8', newline='\n').write(lrc)
        done += 1
    print(f'바꿈 {done}곡 · 그대로 {skipped}곡 · 단어 시간 없는 줄 또는 빠진 줄 {plain_lines}줄')


if __name__ == '__main__':
    main()
