// 노래방 가사 표시 + 가사 타이밍 편집기 (SPEC v9). 시간은 게임과 같은 오디오 시계 + 싱크 오프셋.
import { parseLrc, lyricAt, fmtLrcTime, toLrc, lyricTexts, shiftWords } from './lrc.js';
import { fillNames } from './names.js';

export async function loadLrc(song) {
  try {
    const r = await fetch(`../songs/${song.id}/lyrics.lrc`, { cache: 'no-store' });
    return r.ok ? parseLrc(fillNames(await r.text(), song), song.durationSec * 1000) : null; // 🔒 {N} {G} {F} → 이름 (names.js)
  } catch { return null; }
}

// 현재 줄(크게, 왼쪽부터 색이 차오름) + 다음 줄(작게). 글자 단위 span + 걸친 글자는 그라디언트 클리핑으로 부드럽게
export function karaoke(curEl, nextEl) {
  let key = '', chars = [], filled = -1;
  return (lines, ms) => {
    const { cur, p, next } = lyricAt(lines, ms), k = `${cur}|${next}`;
    if (k !== key) {
      key = k; filled = -1; curEl.textContent = '';
      chars = [...(cur >= 0 ? lines[cur].text : '')].map(ch => { const s = document.createElement('span'); s.textContent = ch; curEl.append(s); return s; });
      nextEl.textContent = next >= 0 ? lines[next].text : '';
    }
    const f = Math.min(chars.length, lyricAt(lines, ms).fill), n = Math.min(chars.length, Math.floor(f));
    if (n !== filled) { chars.forEach((c, i) => (c.className = i < n ? 'on' : i === n ? 'part' : '')); filled = n; }
    chars[n]?.style.setProperty('--k', ((f - n) * 100).toFixed(1) + '%');
  };
}

// 플레이 화면 왼쪽 패널: 지난 줄 2개(흐리게) + 현재 줄(크게, 칠하기) + 다음 줄 4개(작게), 줄 바뀌면 위로 부드럽게 스크롤
export function karaokeList(box, lines, top = false, { lead = 0, shown = 2, fx = 0 } = {}) { // top: 폰 위쪽 띠 — 지난 줄 lead개 + 지금 줄(크게) + 다음 줄, 합쳐 shown줄만 보임 [D6-02]
  box.innerHTML = '<div class="ktrack"></div>';
  const track = box.firstChild, rows = lines.map(l => { const d = document.createElement('div'); d.className = 'kline'; d.textContent = l.text; track.append(d); return d; });
  let cur = -2, anchor = -2, chars = [], filled = -1, H = 0;
  // 지금 줄(또는 다음에 부를 줄)을 칸 세로 가운데에 둠
  const center = () => {
    const r = rows[anchor]; if (!r || !H) return;
    if (top) { // 긴 줄은 글자를 줄여 칸 안에 (잘리지 않게)
      rows.forEach(x => x !== r && x.style.fontSize && (x.style.fontSize = ''));
      r.style.fontSize = ''; let fs = parseFloat(getComputedStyle(r).fontSize);
      while (r.offsetHeight > H * (shown > 2 ? 0.42 : 0.66) && fs > 14) r.style.fontSize = (fs -= 1) + 'px';
    }
    const ref = top ? rows[Math.max(0, anchor - lead)] : r;
    track.style.transform = `translateY(${Math.round(top ? 4 - ref.offsetTop : H / 2 - r.offsetTop - r.offsetHeight / 2)}px)`;
  };
  // 칸 크기에 맞춰 글자 크기: 다음 줄들 ≈ 칸 높이 1/18, 지금 줄은 1.7배 (칸 폭을 넘지 않게 폭으로도 제한)
  const fit = () => {
    const h = box.clientHeight, w = box.clientWidth;
    if (!h) return;
    const f = top ? Math.max(15, Math.min(h * 0.2, w / 24, shown > 3 ? 16 : 18)) : Math.max(14, Math.min(h / 18, w / 20));
    box.style.setProperty('--kf', f.toFixed(1) + 'px');
    box.style.setProperty('--kc', (top ? Math.max(18, Math.min(h * (shown > 2 ? 0.26 : 0.44), w / (shown > 2 ? 15 : 12))) : Math.max(20, Math.min(f * 1.7, w / 13))).toFixed(1) + 'px');
    H = h; center();
  };
  box._ro?.disconnect(); box._ro = new ResizeObserver(fit); box._ro.observe(box); fit();
  return ms => {
    const a = lyricAt(lines, ms), an = a.cur >= 0 ? a.cur : a.next >= 0 ? a.next : lines.length - 1;
    if (a.cur !== cur || an !== anchor) {
      if (fx === 3 && cur >= 0) { // 지난 줄은 복사본이 위로 흩어지며 사라짐
        const r = rows[cur], g = r.cloneNode(true), b = box.getBoundingClientRect(), q = r.getBoundingClientRect();
        g.className = 'kline cur kcur kghost'; g.style.cssText += `;position:absolute;left:${q.left - b.left}px;top:${q.top - b.top}px;width:${q.width}px;margin:0`;
        g.querySelectorAll('span').forEach(x => (x.className = 'on')); box.append(g); g.addEventListener('animationend', () => g.remove());
      }
      if (cur >= 0) rows[cur].textContent = lines[cur].text;
      cur = a.cur; anchor = an; filled = -1;
      chars = cur >= 0 ? [...lines[cur].text].map(ch => { const s = document.createElement('span'); s.textContent = ch; return s; }) : [];
      if (cur >= 0) { rows[cur].textContent = ''; rows[cur].append(...chars); }
      rows.forEach((r, i) => { const d = i - anchor; r.className = 'kline ' + (i === cur ? 'cur kcur' : d < -3 ? 'gone' : d < 0 ? 'prev' : 'next') + (top && (d < -lead || d >= shown - lead) ? ' hid' : ''); }); // 아래 줄은 칸이 허락하는 만큼 보임 (폰 띠는 shown줄만)
      center();
      if (fx === 3 && cur >= 0) { rows[cur].classList.remove('kin'); void rows[cur].offsetWidth; rows[cur].classList.add('kin'); } // 새 줄은 흐릿하게 아래에서 떠오름
    }
    const f = Math.min(chars.length, a.fill), n = Math.floor(f);
    if (n !== filled) { chars.forEach((c, i) => (c.className = i < n ? 'on' : i === n ? 'part' : '')); filled = n; }
    chars[n]?.style.setProperty('--k', ((f - n) * 100).toFixed(1) + '%');
  };
}

// 편집기: Space 다음 줄 시작 찍기 · Enter 지금 줄 끝 · Backspace 되돌리기 · ←→ 2초 이동 · P 재생/정지 · 저장 = lyrics.lrc 내려받기
export function lyricEditor({ $, audio, loadBuffer, offset, onBack }) {
  const S = { song: null, lines: [], idx: 0, undo: [], buf: null, src: null, pos: 0, startCtx: 0, playing: false, raf: 0 };
  const kara = karaoke($('leCur'), $('leNext'));
  const audioPos = () => (S.playing ? (audio().currentTime - S.startCtx) * 1000 + S.pos : S.pos); // 음원 위치(ms)
  const now = () => audioPos() + offset(); // 게임과 같은 기준 (판정 시계 = 음원 + 오프셋)

  function stop() { if (S.src) { try { S.src.stop(); } catch {} S.src = null; } if (S.playing) S.pos = audioPos(); S.playing = false; }
  function play(fromMs = S.pos) {
    stop();
    const ctx = audio(); ctx.resume();
    S.pos = Math.max(0, Math.min(fromMs, S.buf.duration * 1000 - 50));
    S.src = ctx.createBufferSource(); S.src.buffer = S.buf; S.src.connect(ctx.destination);
    S.startCtx = ctx.currentTime; S.src.start(0, S.pos / 1000); S.playing = true;
    S.src.onended = () => { if (S.src && audioPos() >= S.buf.duration * 1000 - 100) { S.pos = S.buf.duration * 1000; S.playing = false; S.src = null; } };
  }
  const seek = d => (S.playing ? play(audioPos() + d) : (S.pos = Math.max(0, S.pos + d)), render());

  function render() {
    $('leList').innerHTML = '';
    S.lines.forEach((l, i) => {
      const li = document.createElement('li');
      li.className = (i === S.idx ? 'cur ' : '') + (l.t != null ? 'done' : '');
      li.innerHTML = `<code>${l.t != null ? fmtLrcTime(l.t) : '--:--.--'}</code><span></span><code class="end">${l.end != null ? '~' + fmtLrcTime(l.end) : ''}</code>`;
      li.querySelector('span').textContent = l.text;
      li.onclick = () => { S.idx = i; if (l.t != null) seek(l.t - offset() - 2000 - audioPos()); render(); };
      $('leList').append(li);
    });
    $('leList').children[S.idx]?.scrollIntoView({ block: 'center' });
    $('lePlay').textContent = S.playing ? '정지 (P)' : '재생 (P)';
  }
  function tick() {
    if (!$('lrced').classList.contains('on')) return;
    $('leTime').textContent = fmtLrcTime(audioPos());
    const timed = S.lines.filter(l => l.t != null).map((l, i, a) => ({ ...l, end: l.end ?? a[i + 1]?.t ?? S.song.durationSec * 1000 })).sort((a, b) => a.t - b.t);
    kara(timed, now());
    S.raf = requestAnimationFrame(tick);
  }

  function mark() { // 지금 줄 시작
    if (S.idx >= S.lines.length) return;
    const t = Math.round(now()), l = S.lines[S.idx], prev = S.lines[S.idx - 1];
    S.undo.push({ idx: S.idx, t: l.t, end: l.end, raw: l.raw, prevEnd: prev?.end });
    if (l.raw && l.t != null) l.raw = shiftWords(l.raw, t - l.t);
    l.t = t; if (l.end != null && l.end <= t) l.end = null;
    if (prev?.end != null && prev.end > t) prev.end = null;
    S.idx++; render();
  }
  function markEnd() { // 방금 줄 끝 (빈 줄)
    const l = S.lines[S.idx - 1];
    if (!l || l.t == null) return;
    const t = Math.round(now());
    if (t <= l.t) return;
    S.undo.push({ idx: S.idx, endOf: S.idx - 1, end: l.end });
    l.end = t; render();
  }
  function undo() {
    const u = S.undo.pop();
    if (!u) return;
    if (u.endOf != null) S.lines[u.endOf].end = u.end;
    else { const l = S.lines[u.idx]; l.t = u.t; l.end = u.end; l.raw = u.raw; if (S.lines[u.idx - 1]) S.lines[u.idx - 1].end = u.prevEnd; S.idx = u.idx; }
    render();
  }
  function save() {
    const text = toLrc(S.lines), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = 'lyrics.lrc'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    $('leMsg').textContent = `lyrics.lrc를 내려받았습니다 → songs/${S.song.id}/lyrics.lrc 에 덮어써 주세요`;
  }

  $('lePlay').onclick = () => { S.playing ? stop() : play(); render(); };
  $('leRewind').onclick = () => { stop(); S.pos = 0; render(); };
  $('lePreview').onclick = () => { const last = S.lines.slice(0, S.idx).reverse().find(l => l.t != null); play(last ? last.t - offset() - 3000 : 0); render(); };
  $('leSave').onclick = save;
  $('leBack').onclick = () => { stop(); cancelAnimationFrame(S.raf); onBack(); };

  return {
    async open(song) {
      stop(); S.song = song; S.idx = 0; S.undo = []; S.pos = 0;
      $('leSong').textContent = `No.${song.no} ${song.player} · ${song.title}`;
      $('leMsg').textContent = '불러오는 중…';
      const [buf, lrc] = await Promise.all([loadBuffer(song), loadLrc(song)]);
      S.buf = buf;
      // 초안 lrc가 있으면 그 시각·끝을 그대로, 없으면 meta 가사 줄만(시각 비어 있음)
      S.lines = lrc?.length ? lrc.map((l, i) => ({ text: l.text, raw: l.raw, t: l.t, end: l.end !== (lrc[i + 1]?.t ?? song.durationSec * 1000) ? l.end : null }))
        : lyricTexts(song.lyrics).map(text => ({ text, t: null, end: null }));
      $('leMsg').textContent = lrc?.length ? '초안 lyrics.lrc를 불러왔습니다. 처음부터 다시 찍으려면 첫 줄을 누르고 재생하세요' : 'lyrics.lrc가 없어 meta 가사로 시작합니다';
      render(); cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(tick);
    },
    key(e) {
      const k = e.code;
      if (['Space', 'Enter', 'Backspace', 'ArrowLeft', 'ArrowRight', 'KeyP', 'Escape'].includes(k)) e.preventDefault();
      if (e.repeat && k !== 'ArrowLeft' && k !== 'ArrowRight') return;
      if (k === 'Space') mark();
      else if (k === 'Enter') markEnd();
      else if (k === 'Backspace') undo();
      else if (k === 'ArrowLeft') seek(-2000);
      else if (k === 'ArrowRight') seek(2000);
      else if (k === 'KeyP') $('lePlay').click();
      else if (k === 'Escape') $('leBack').click();
    },
  };
}
