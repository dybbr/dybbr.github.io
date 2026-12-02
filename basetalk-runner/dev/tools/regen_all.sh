#!/bin/bash
# 전곡 채보 다시 만들기 (v12 생성기, gen 3). 학년별 25곡씩 채보 → (가사 없는 곡만 LRC → 후렴 반영해 채보 다시) → 검사 → 커밋.
# 끊겨도 다시 실행하면 grid.json에 "gen": 3이 없는 곡부터 이어서 함. 끝에 levels.py로 전곡 레벨.
# 실행: bash tools/regen_all.sh [로그 파일]
cd "$(dirname "$0")/.."
LOG="${1:-regen.log}"
commit() { git -c user.name=msparkzon -c user.email=msparkzon@users.noreply.github.com commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git log --oneline -1 >> "$LOG"; }
for g in 2 3 4 5 6; do
  read -a ALL < <(python -I -X utf8 -c "
import json, pathlib
for s in json.load(open('songs/index.json', encoding='utf-8')):
    p = pathlib.Path(f'charts/{s}/grid.json')
    if json.load(open(f'songs/{s}/meta.json', encoding='utf-8')).get('grade') == $g and not (p.exists() and json.load(open(p)).get('gen') == 3): print(s, end=' ')")
  for ((i=0; i<${#ALL[@]}; i+=25)); do
    ids=("${ALL[@]:i:25}")
    echo "== ${g}학년: ${ids[0]} ~ ${ids[-1]} (${#ids[@]}곡)" >> "$LOG"
    nolrc=(); for s in "${ids[@]}"; do [ -f "songs/$s/lyrics.lrc" ] || nolrc+=("$s"); done
    python -I -X utf8 tools/make_charts.py "${ids[@]}" 2>&1 | grep -E "곡 세기|Error|Traceback" >> "$LOG"
    if [ ${#nolrc[@]} -gt 0 ]; then
      for s in "${nolrc[@]}"; do python -I -X utf8 tools/make_lrc.py "$s" 2>&1 | grep -E "가사|Error" | sed "s/^/  lrc $s /" >> "$LOG"; done
      python -I -X utf8 tools/make_charts.py "${nolrc[@]}" 2>&1 | grep -E "Error|Traceback" >> "$LOG"
    fi
    python -I -X utf8 tools/check_charts.py "${ids[@]}" 2>&1 | grep -E "^  |OK|Error|assert" >> "$LOG"
    for s in "${ids[@]}"; do git add "charts/$s" 2>/dev/null; git add "songs/$s/lyrics.lrc" 2>/dev/null; done
    commit "[BR-채보-15] ${g}학년 채보 다시 만들기 (${ids[0]} ~ ${ids[-1]}, ${#ids[@]}곡)"
  done
done
python -I -X utf8 tools/levels.py && git add charts && commit "[BR-채보-15] 전곡 레벨 (키 모드·난이도별 백분위)"
echo "== 끝" >> "$LOG"
