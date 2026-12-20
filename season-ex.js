// ✋ v2.242.0 (D45-02 · 하코 12-20 A안): 새 학년도 넘기기 — 예외 아이 빼기 (서버 v2.82.0)
//   넘기기 창에 학년별 이름을 모두 보여 주고, 예외인 아이 이름을 누르면
//     ⬆️ 그대로 올리기(기본) · ⏸ 학년 그대로(유급 등 · 6학년이면 졸업 안 함) · 🚪 명단에서 빼기(전학 · 그만둠 → 「떠난 선수」 탭) 중에 고름
//   · 고른 목록은 넘기기 때 seasonRollover 에 ex(JSON)로 같이 보냄 (중간에 멈추면 서버가 기억해 이어서 할 때도 같은 목록)
//   · 슈퍼관리자 설정(서버 SEASON_EX_CFG): 예외 빼기 켜기/끄기 · 「명단에서 빼기」 허용
//   · 관리 탭 「🎓 새 학년도」에 떠난 선수 목록 + 「되돌리기」
//   index.html 의 renderSeasonPreview · seasonGo · renderSeasonStatus 가 window.SEX 를 부름 (예전 서버면 kids 가 없어 예전 화면 그대로)
(function () {
  'use strict';
  let ex = {}, kidsG = null, cfg = { on: true, out: true }, locked = null;
  const esc = s => (typeof escapeHtml === 'function' ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const key = k => (k.no || 0) + '|' + String(k.name || '').replace(/\s+/g, '');
  const WHY = { keep: ['유급', '1년 쉬었다 복귀', '기타'], out: ['전학', '그만둠', '기타'] };

  function reset(r) {
    ex = {}; kidsG = r && r.kids ? r.kids : null; cfg = Object.assign({ on: true, out: true }, (r && r.exCfg) || {});
    locked = r && r.wipEx ? r.wipEx : null;   // 중간에 멈춘 넘기기 — 처음 고른 목록 그대로
    if (locked) locked.forEach(e => { ex[key(e)] = { no: e.no, name: e.name, act: e.act, why: e.why || '' }; });
  }
  function active(r) { return !!(r && r.kids && cfg.on); }
  function list() { return Object.keys(ex).map(k => ex[k]); }
  function json() { return locked ? '' : JSON.stringify(list().map(e => ({ no: e.no, name: e.name, act: e.act, why: e.why || '' }))); }
  function count(g) { return ((kidsG && kidsG[g]) || []).filter(k => !ex[key(k)]).length; }
  function gradeOf(k) { for (let g = 1; g <= 6; g++) if (((kidsG && kidsG[g]) || []).some(x => key(x) === key(k))) return g; return 0; }

  function tagHtml(e) {
    const g = gradeOf(e);
    return e.act === 'keep' ? `<span class="sx-tag sx-keep">⏸ ${g ? g + '학년 그대로' : '학년 그대로'}</span>` : `<span class="sx-tag sx-out">🚪 명단에서 빼기${e.why ? ' · ' + esc(e.why) : ''}</span>`;
  }
  function sumHtml() {
    const L = list();
    if (!L.length) return '';
    return `<div class="sx-sum">✋ 예외 ${L.length}명 — ${L.map(e => esc(e.name) + ' ' + tagHtml(e)).join(' · ')}<small>${locked ? '처음 넘길 때 고른 그대로 이어서 해요' : '이름을 다시 누르면 바꾸거나 되돌릴 수 있어요'}</small></div>`;
  }
  // 넘기기 창: 졸업 · 학년 올림 칸 대신
  function box(r) {
    const rows = [6, 5, 4, 3, 2, 1].filter(g => (r.kids[g] || []).length).map(g => {
      const lab = g === 6 ? `6학년 → 🎓 졸업<small>${count(6)}명</small>` : `${g} → ${g + 1}학년<small>${count(g)}명 올라감</small>`;
      const chips = r.kids[g].map(k => {
        const e = ex[key(k)], c = e ? e.act : '';
        return `<button type="button" class="sx-chip ${c}" ${locked ? 'disabled' : ''} data-no="${k.no || 0}" data-nm="${esc(k.name)}" onclick="SEX.pick(this)"><span class="no">${k.no || ''}</span>${esc(k.name)}${c === 'keep' ? ' ⏸' : c === 'out' ? ' 🚪' : ''}</button>`;
      }).join('');
      return `<div class="sx-row"><div class="sx-lab">${lab}</div><div class="sx-chips">${chips}</div></div>`;
    }).join('');
    return sumHtml() + `<div class="ss-box"><b>👥 누가 어디로 가나요?</b>
      <div class="sx-hint">${locked ? '예외는 처음 넘길 때 고른 대로예요.' : '예외인 아이만 이름을 눌러 주세요 (전학 · 유급 · 그만둠). 나머지는 그대로 한 학년씩 올라가요.'}</div>
      <div class="sx-rows">${rows || '<small>선수가 없어요</small>'}</div>
      <div class="sx-legend"><span><i></i>그대로 올라감</span><span><i class="k"></i>⏸ 학년 그대로</span>${cfg.out ? '<span><i class="o"></i>🚪 명단에서 빼기</span>' : ''}</div>
      <small class="ss-sub" style="margin-top:4px;">감독 · 코치님은 그대로예요 · 졸업생은 ${r.gradYear}년 졸업으로 기록</small>
      ${cfgHtml()}</div>`;
  }
  function cfgHtml() {
    return `<details class="sx-cfg"><summary>⚙️ 예외 빼기 설정 (슈퍼관리자)</summary>
      <label class="ss-opt"><input type="checkbox" ${cfg.on ? 'checked' : ''} onchange="SEX.setCfg('on', this.checked)"> 넘기기 창에서 예외 아이 고르기</label>
      <label class="ss-opt"><input type="checkbox" ${cfg.out ? 'checked' : ''} onchange="SEX.setCfg('out', this.checked)"> 「명단에서 빼기」(전학 · 그만둠)도 허용</label>
      <small class="ss-sub">끄면 예전처럼 모두 한 번에 넘겨요. 넘기기는 대표님 · 개발자만 할 수 있어요.</small></details>`;
  }
  function offHtml(r) {   // 설정으로 꺼 둔 경우: 예전 화면 + 켜기 안내
    return r && r.kids ? `<div class="ss-box"><small>✋ 예외 아이 고르기가 꺼져 있어요.</small>${cfgHtml()}</div>` : '';
  }
  async function setCfg(k, v) {
    try {
      const r = await apiGetJson(`action=seasonExCfg&${k}=${v ? 1 : 0}`);
      if (!r || r.result !== 'success') throw new Error((r && r.message) || '저장하지 못했어요');
      cfg = Object.assign(cfg, r.exCfg || {});
      if (!cfg.out) Object.keys(ex).forEach(x => { if (ex[x].act === 'out') delete ex[x]; });
      if (!cfg.on) ex = {};
      if (typeof seasonPv !== 'undefined' && seasonPv) seasonPv.exCfg = cfg;
      bkNotify('done', '예외 빼기 설정을 저장했캉 ✓');
      renderSeasonPreview();
    } catch (e) { bkNotify('fail', null, e.message); renderSeasonPreview(); }
  }

  // 이름을 누르면 뜨는 선택창
  let cur = null;
  function pick(btn) {
    if (locked) return;
    const k = { no: parseInt(btn.dataset.no, 10) || 0, name: btn.dataset.nm };
    const g = gradeOf(k), e = ex[key(k)];
    cur = { k, act: e ? e.act : 'up', why: e ? e.why : '' };
    document.querySelectorAll('.sx-ov').forEach(x => x.remove());
    const ov = document.createElement('div');
    ov.className = 'sx-ov';
    ov.onclick = ev => { if (ev.target === ov) close(); };
    ov.innerHTML = `<div class="sx-sheet" role="dialog" aria-modal="true" aria-label="예외 고르기"><div class="sx-grab"></div>
      <div class="sx-h">${k.no ? 'No.' + k.no + ' ' : ''}${esc(k.name)} · 지금 ${g}학년</div><div class="sx-s">이번 넘기기에서 이 아이는 어떻게 할까요?</div>
      <div id="sxOpts"></div><div class="sx-why" id="sxWhy"></div>
      <div class="sx-btns"><button type="button" class="c" onclick="SEX.close()">취소</button><button type="button" class="p" onclick="SEX.apply()">이렇게 할게요</button></div></div>`;
    document.body.appendChild(ov);
    drawSheet();
  }
  function drawSheet() {
    if (!cur) return;
    const g = gradeOf(cur.k);
    const opts = [
      ['up', '⬆️', g === 6 ? '그대로 졸업' : `그대로 올리기 (${g + 1}학년)`, '대부분의 아이 — 기본값'],
      ['keep', '⏸', `학년 그대로 (${g}학년 유지)`, g === 6 ? '이번에 졸업하지 않고 6학년으로 남아요' : '유급 · 1년 쉬었다 다시 · 학년을 늦게 시작'],
    ];
    if (cfg.out) opts.push(['out', '🚪', '명단에서 빼기', '전학 · 그만둠 — 「떠난 선수」 탭에 보관, 보호자 로그인 막힘, 관리 탭에서 되돌리기 가능']);
    document.getElementById('sxOpts').innerHTML = opts.map(o => `<button type="button" class="sx-opt ${cur.act === o[0] ? 'sel' : ''}" aria-pressed="${cur.act === o[0]}" onclick="SEX.choose('${o[0]}')"><span class="ic">${o[1]}</span><span><b>${o[2]}</b><small>${o[3]}</small></span></button>`).join('');
    const w = WHY[cur.act];
    document.getElementById('sxWhy').innerHTML = w ? w.map(x => `<button type="button" class="${cur.why === x ? 'sel' : ''}" onclick="SEX.why('${x}')">${x}</button>`).join('') : '';
  }
  function choose(a) { if (!cur) return; if (cur.act !== a) cur.why = ''; cur.act = a; drawSheet(); }
  function why(w) { if (!cur) return; cur.why = cur.why === w ? '' : w; drawSheet(); }
  function close() { cur = null; document.querySelectorAll('.sx-ov').forEach(x => x.remove()); }
  function apply() {
    if (!cur) return;
    const k = key(cur.k);
    if (cur.act === 'up') delete ex[k]; else ex[k] = { no: cur.k.no, name: cur.k.name, act: cur.act, why: cur.why || '' };
    close();
    renderSeasonPreview();
  }

  function confirmTxt() {
    const L = list();
    return L.length ? ` 예외 ${L.length}명(${L.map(e => e.name + (e.act === 'keep' ? ' 학년 그대로' : ' 명단에서 빼기')).join(', ')})은 따로 처리해요.` : '';
  }
  function gradN(r) { return locked ? null : count(6); }
  function exLine() {
    const L = list();
    return L.length ? `<li>✋ 예외 ${L.length}명: ${L.map(e => '<b>' + esc(e.name) + '</b> ' + (e.act === 'keep' ? (gradeOf(e) || '') + '학년 그대로' : '「떠난 선수」 탭으로') + (e.why ? ' (' + esc(e.why) + ')' : '')).join(' · ')} — 연락망 줄도 같이</li>` : '';
  }
  function resultTxt(L) {
    if (!L || !L.length) return '';
    return `<br>✋ 예외: ${L.map(e => esc(e.name) + ' ' + (e.act === 'keep' ? '학년 그대로' : '떠난 선수로')).join(' · ')}`;
  }

  // 관리 탭 「🎓 새 학년도」: 떠난 선수 + 되돌리기
  function leftHtml(L) {
    if (!L || !L.length) return '';
    return `<details class="sx-left"><summary>🚪 떠난 선수 ${L.length}명 (전학 · 그만둠)</summary>
      ${L.map(k => `<div class="sx-lrow"><span><b>${k.no ? 'No.' + k.no + ' ' : ''}${esc(k.name)}</b><small>${esc(k.grade ? k.grade + '학년 · ' : '')}${esc(k.date || '')}${k.why ? ' · ' + esc(k.why) : ''}</small></span><button type="button" data-no="${k.no || 0}" data-nm="${esc(k.name)}" data-d="${esc(k.date || '')}" onclick="SEX.unleave(this)">되돌리기</button></div>`).join('')}
      <small class="ss-sub">되돌리면 선수정보 · 비상연락망 맨 끝에 다시 들어가요 (학년은 떠날 때 그대로).</small></details>`;
  }
  async function unleave(b) {
    const nm = b.dataset.nm;
    const ok = await bkConfirm(`${nm} 선수를 다시 명단에 넣을까요?`, { sub: '「떠난 선수」 탭에서 선수정보 · 비상연락망으로 되돌려요. 보호자 로그인도 다시 돼요.', ok: '되돌리기' });
    if (!ok) return;
    bkNotify('saving', '되돌리는 중이캉');
    try {
      const r = await apiGetJson(`action=seasonUnleave&no=${encodeURIComponent(b.dataset.no)}&name=${encodeURIComponent(nm)}&date=${encodeURIComponent(b.dataset.d)}`);
      if (!r || r.result !== 'success') throw new Error((r && r.message) || '되돌리지 못했어요');
      bkNotify('done', r.done || '되돌렸캉 ✓');
      try { seasonStatusCache = null; } catch (e) {}
      refreshSeasonStatus(true);
      try { loadGoogleSheetData({ force: true }); } catch (e) {}
    } catch (e) { bkNotify('fail', null, e.message); }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur) close(); });

  window.SEX = { reset, active, box, offHtml, json, list, count, gradN, confirmTxt, exLine, resultTxt, leftHtml, pick, choose, why, close, apply, setCfg, unleave, isLocked: () => !!locked };
})();
