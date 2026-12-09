// 🔒 선수 이름 채우기 (대연초 앱 v2.217.0 개인정보 A안)
// 공개 곡 파일(songs/*/meta.json · lyrics.lrc)에는 아이 이름이 없고, 이름 자리에 표시가 있음:
//   {N} 이름 전체 · {G} 성을 뺀 이름 · {F} 성 (띄어 쓴 이름은 앞 · 뒤 낱말)
// 이 기기에서 대연초 앱에 로그인한 적이 있으면 앱이 저장해 둔 명단(localStorage daeyeon_snap)의 이름으로 채우고,
// 아니면 「3번」처럼 배번으로 보여 줌. 배번이 같아도 nk(이름 확인 글자 2개)가 다르면 다른 아이라 이름을 안 붙임.
// nk 계산은 사이트의 cheer-songs.js cheerNameKey · tools/strip-names.py 와 같음 (바꾸면 셋 다 같이)
export function nameKey(name) {
  const s = String(name || '').replace(/\s+/g, '');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  const n = h % 1296, d = '0123456789abcdefghijklmnopqrstuvwxyz';
  return d[Math.floor(n / 36)] + d[n % 36];
}

let ROSTER = null;
function roster() {
  if (ROSTER) return ROSTER;
  ROSTER = new Map();
  try {
    const s = JSON.parse(localStorage.getItem('daeyeon_snap') || 'null');
    (s && s.data && Array.isArray(s.data.players) ? s.data.players : []).forEach(p => {
      const no = parseInt(p && p.no, 10), nm = String((p && p.name) || '').trim();
      if (no > 0 && nm) { const a = ROSTER.get(no) || []; a.push(nm); ROSTER.set(no, a); }
    });
  } catch { /* 저장본이 없거나 깨졌으면 배번으로 */ }
  return ROSTER;
}

// 이 곡의 선수 이름 (모르면 '')
export function playerName(song) {
  if (!song) return '';
  if (song.player) return String(song.player);   // 예전 형식 (이름이 파일에 있던 때)
  const c = roster().get(Number(song.no)) || [];
  return c.find(n => !song.nk || nameKey(n) === song.nk) || '';
}

function parts(name) {
  const n = String(name || '').trim(), sp = n.split(/\s+/);
  if (sp.length > 1) return { N: n, F: sp[0], G: sp[sp.length - 1] };
  const two = n.length >= 4 && /^(남궁|제갈|선우|황보|독고|사공|서문|동방|어금|망절|강전|소봉)/.test(n);
  return { N: n, F: n.slice(0, two ? 2 : 1), G: n.length >= 3 ? n.slice(two ? 2 : 1) : n };
}

// 글자 속 {N} {G} {F} 채우기 (이름을 모르면 「3번」)
export function fillNames(text, song) {
  if (typeof text !== 'string' || text.indexOf('{') < 0) return text;
  const nm = playerName(song), p = nm ? parts(nm) : null, alt = `${song && song.no}번`;
  return text.replace(/\{([NGF])\}/g, (m, k) => (p ? p[k] : alt) || alt);
}

// 곡 정보 한 덩어리를 화면용으로: player(표시 이름) 채우고, 가사 · 제목의 표시도 채움
export function withNames(song) {
  if (!song || song._named) return song;
  const nm = playerName(song);
  for (const k of Object.keys(song)) if (typeof song[k] === 'string' && k !== 'id') song[k] = fillNames(song[k], song);
  song.player = nm || `${song.no}번`;
  song._named = true;
  return song;
}
