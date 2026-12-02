// LRC 가사 (SPEC v9) 순수 함수: 파싱·현재 줄 찾기·시각 표기·LRC 텍스트 만들기. 화면·오디오 없음.
const TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const WTAG = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g; // 확장 LRC 단어 타이밍 <mm:ss.xx>

// "[mm:ss.xx]" → ms. 소수부는 자리수대로 (xx = 1/100초, xxx = 1/1000초)
function tagMs(m, s, f = '') {
  return (+m * 60 + +s) * 1000 + (f ? Math.round(+f * 10 ** (3 - f.length)) : 0);
}

// 줄 본문의 <mm:ss.xx> 단어 태그 → { text: 태그 뺀 글자, words: [{ t, c0 }] | null } (c0 = 그 단어가 시작하는 글자 번호)
function parseWords(raw) {
  const words = [];
  let text = '', pos = 0, m;
  WTAG.lastIndex = 0;
  while ((m = WTAG.exec(raw))) { text += raw.slice(pos, m.index); words.push({ t: tagMs(m[1], m[2], m[3]), c0: [...text].length }); pos = WTAG.lastIndex; }
  text += raw.slice(pos);
  return { text, words: words.length ? words : null };
}

// 텍스트 → [{ t, end, text, words?, raw? }] (가사 있는 줄만, 시간순). 단어 태그가 있으면 words(칠하기용)·raw(원문 보존용). end = 다음 시각 태그(가사 줄이든 빈 줄이든), 마지막 줄은 endMs.
// [ar:..] 같은 메타 태그·시각 없는 줄은 무시. 한 줄에 시각 여러 개([00:01.00][00:20.00]후렴)면 각각 한 줄.
export function parseLrc(text, endMs = Infinity) {
  const stamps = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const times = [];
    let m, last = 0;
    TAG.lastIndex = 0;
    while ((m = TAG.exec(raw)) && m.index === last) { times.push(tagMs(m[1], m[2], m[3])); last = TAG.lastIndex; }
    if (!times.length) continue;
    const words = raw.slice(last).trim();
    const { text: plain, words: w } = parseWords(words);
    const lead = plain.length - plain.trimStart().length; // 앞 공백을 지우는 만큼 단어 위치도 당김
    const ws = w && w.map(x => ({ t: x.t, c0: Math.max(0, x.c0 - lead) }));
    for (const t of times) stamps.push({ t, text: plain.trim(), ...(ws && { words: ws, raw: words }) });
  }
  stamps.sort((a, b) => a.t - b.t);
  const lines = [];
  stamps.forEach((s, i) => { if (s.text) lines.push({ t: s.t, end: i + 1 < stamps.length ? stamps[i + 1].t : endMs, text: s.text, ...(s.words && { words: s.words, raw: s.raw }) }); });
  return lines;
}

// 그 줄에서 ms 시점까지 칠할 글자 수(소수, 걸친 글자는 비율). 단어 태그가 있으면 단어 시간대대로, 없으면 줄 시작~끝 균등
export function charFill(line, ms) {
  const n = [...line.text].length, W = line.words, clamp = v => Math.min(1, Math.max(0, v));
  const endOf = l => Math.min(l.end, l.t + 60000);
  if (!W) return n * clamp((ms - line.t) / Math.max(1, endOf(line) - line.t));
  if (ms < W[0].t) return W[0].c0 * clamp((ms - line.t) / Math.max(1, W[0].t - line.t)); // 첫 태그 앞 글자
  for (let k = 0; k < W.length; k++) {
    const end = k + 1 < W.length ? W[k + 1].t : endOf(line), c1 = k + 1 < W.length ? W[k + 1].c0 : n;
    if (ms < end) return Math.min(n, W[k].c0 + (c1 - W[k].c0) * clamp((ms - W[k].t) / Math.max(1, end - W[k].t)));
  }
  return n;
}

// raw 안의 단어 태그를 모두 d ms만큼 옮김 (편집기에서 줄 시작을 다시 찍을 때 단어 간격 유지)
export const shiftWords = (raw, d) => raw.replace(WTAG, (_, m, s, f) => `<${fmtLrcTime(tagMs(m, s, f) + d)}>`);

// ms 시점의 현재 줄 번호(없으면 -1)와 진행률 0~1, 칠할 글자 수 fill, 다음 줄 번호
export function lyricAt(lines, ms) {
  let i = -1;
  for (let k = 0; k < lines.length && lines[k].t <= ms; k++) i = k;
  const cur = i >= 0 && ms < lines[i].end ? i : -1;
  const p = cur >= 0 ? Math.min(1, (ms - lines[cur].t) / Math.max(1, Math.min(lines[cur].end, lines[cur].t + 60000) - lines[cur].t)) : 0;
  return { cur, p, fill: cur >= 0 ? charFill(lines[cur], ms) : 0, next: i + 1 < lines.length ? i + 1 : -1 };
}

// ms → "mm:ss.xx" (1/100초 반올림)
export function fmtLrcTime(ms) {
  const cs = Math.max(0, Math.round(ms / 10)), m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

// [{ t, text, end? }] → LRC 텍스트. 시각 없는 줄(t == null)은 빼고, end가 있고 다음 줄 시작보다 앞이면 빈 줄 [end] 추가
export function toLrc(lines) {
  const timed = lines.filter(l => l.t != null).sort((a, b) => a.t - b.t);
  const out = [];
  timed.forEach((l, i) => {
    out.push(`[${fmtLrcTime(l.t)}]${l.raw ?? l.text}`); // 단어 태그 원문 보존
    const nextT = i + 1 < timed.length ? timed[i + 1].t : Infinity;
    if (l.end != null && l.end > l.t && l.end < nextT) out.push(`[${fmtLrcTime(l.end)}]`);
  });
  return out.join('\n') + '\n';
}

// meta.json 가사(구간 태그·빈 줄 포함) → 가사 줄 텍스트 목록 (편집기 초안용)
export const lyricTexts = s => String(s).split(/\r?\n/).map(x => x.trim()).filter(x => x && !/^\[[^\]]*\]$/.test(x));
