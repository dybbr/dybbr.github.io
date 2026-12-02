# 곡을 base-runner/songs/<id>/ 로 복사하고 meta.json, index.json 생성
import sys, csv, json, shutil, os, openpyxl
sys.stdout.reconfigure(encoding='utf-8')
SRC = 'D:/클로드/대연초_응원곡'; DST = 'D:/클로드/base-runner/songs'
PICK = {'03_marsungmin_jiljoo': '03_마성민_숏(등장곡)_질주.mp3',
        '02_ohseunghwan_dawn': '02_오승환_롱_새벽의 공.mp3',
        '07_yeoseungwoo_strikeout': '07_여승우_추가 6_삼진 콜.mp3'}
ana = {r['파일']: r for r in csv.DictReader(open(f'{SRC}/_분석/곡분석.csv', encoding='utf-8-sig'))}
rows = list(openpyxl.load_workbook(f'{SRC}/응원곡_목록.xlsx', read_only=True).active.iter_rows(values_only=True))
xl = {r[12]: dict(zip(rows[0], r)) for r in rows[1:] if r[12]}
# 5학년 선수별 등장곡(숏) 1곡씩 추가 (2026-12-02 사용자 결정), id = 배번_entry
for r in rows[1:]:
    fn = r[12]
    if fn and r[2]:  # 전 학년 전곡 (2026-12-02 사용자 결정)
        v = str(r[4]); slug = 'entry' if '숏' in v else 'long' if v == '롱' else 'ex' + v.split()[-1] if v.startswith('추가') else None
        assert slug, v
        if fn not in PICK.values(): PICK[f"{int(r[0]):02d}_{slug}"] = fn  # 시제품 3곡과 중복 방지
index = []
for sid, fn in PICK.items():
    a, x = ana[fn], xl[fn]
    os.makedirs(f'{DST}/{sid}', exist_ok=True)
    shutil.copyfile(f'{SRC}/{fn[:fn.index("_", 3)]}/{fn}', f'{DST}/{sid}/song.mp3')
    meta = dict(id=sid, no=int(x['배번']), player=x['이름'], grade=x['학년/나이'], version=x['버전'], title=x['곡 제목'], genre=x['장르'],
                bpm=float(x['BPM'] or a['실측BPM']), measuredBpm=float(a['실측BPM']), firstBeatSec=float(a['첫박초']),
                durationSec=float(a['길이초']), highlightStartSec=float(a['하이라이트시작']), lyrics=x['가사'],
                audioUrl=x['CDN 주소'], sizeBytes=os.path.getsize(f'{DST}/{sid}/song.mp3'))
    json.dump(meta, open(f'{DST}/{sid}/meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    index.append(sid); print(sid, meta['title'], meta['bpm'], meta['durationSec'])
json.dump(index, open(f'{DST}/index.json', 'w', encoding='utf-8'), indent=2)
