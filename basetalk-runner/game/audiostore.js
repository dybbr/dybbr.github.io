// 음원 저장소 (BR-엔진-37)
// 시작할 때 한 번: 로컬 ../songs/<id>/song.mp3가 있으면(PC·zip 배포) 지금처럼 그대로 쓰고 받기 화면은 없음.
// 없으면(웹 배포) 받기 모드: meta.audioUrl에서 받아 IndexedDB(basetalk-runner)에 저장, 다음부터는 인터넷 없이 바로.
// Cache Storage는 안 씀: dybbr.github.io 전체의 서비스워커가 업데이트 때마다 자기 것 아닌 캐시를 지움 (BR-엔진-39)
const OLD_CACHE = 'br-audio-v1'; // 예전(BR-엔진-37) 저장 위치 → 한 번 옮기고 지움
const sleep = ms => new Promise(r => setTimeout(r, ms));
const idbReq = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const openDb = () => new Promise((ok, no) => { const r = indexedDB.open('basetalk-runner', 1); r.onupgradeneeded = () => r.result.createObjectStore('audio'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const st = mode => db.transaction('audio', mode).objectStore('audio'); // 곡 id → 음원 Blob
const idb = { get: id => idbReq(st('readonly').get(id)), put: (id, b) => idbReq(st('readwrite').put(b, id)), del: id => idbReq(st('readwrite').delete(id)), keys: () => idbReq(st('readonly').getAllKeys()) };
async function moveOldCache() {
  if (!self.caches || !(await caches.has(OLD_CACHE))) return;
  const c = await caches.open(OLD_CACHE);
  for (const req of await c.keys()) {
    const m = /br-audio\/(.+)\.mp3$/.exec(req.url), id = m && decodeURIComponent(m[1]), res = id && await c.match(req);
    if (res) await idb.put(id, await res.blob());
  }
  await caches.delete(OLD_CACHE);
}

export const DL = {
  web: false,           // 받기 모드인지
  saved: new Set(),     // 저장된 곡 id
  prog: new Map(),      // 받는 중·실패: id → { got, total, fail }
  queue: [],            // 뒤에서 차례로 받을 곡 id (학년별·전체)
  paused: false,        // 게임 중엔 뒤에서 받기 멈춤
  onChange: () => {},   // 곡 하나의 상태가 바뀔 때 (id, 없으면 전체)
};
let db = null, persisted = false, running = false;
const byId = new Map(), inflight = new Map();

export async function initAudioStore(songs, forceWeb = false) {
  songs.forEach(s => byId.set(s.id, s));
  if (!forceWeb && songs.length) {
    const r = await fetch(`../songs/${songs[0].id}/song.mp3`, { method: 'HEAD', cache: 'no-store' }).catch(() => null);
    if (r?.ok) return DL; // 로컬 파일 있음 → 지금 방식 그대로
  }
  DL.web = true;
  db = self.indexedDB ? await openDb().catch(() => null) : null; // shortcut: IndexedDB를 못 쓰면 저장 없이 매번 받음
  if (db) {
    await moveOldCache().catch(() => {});
    for (const id of await idb.keys()) if (byId.has(id)) DL.saved.add(id);
  }
  addEventListener('online', () => { pump(); DL.onChange(); });
  addEventListener('offline', () => DL.onChange());
  return DL;
}

// 디코딩 전 음원 바이트: 로컬 모드는 로컬 파일, 받기 모드는 저장된 것 또는 지금 받아서 저장
export async function songData(song) {
  if (!DL.web) return (await fetch(`../songs/${song.id}/song.mp3`)).arrayBuffer();
  const hit = db && await idb.get(song.id).catch(() => null);
  if (hit) return hit.arrayBuffer();
  return (await download(song)).arrayBuffer();
}

// 한 곡 받기 (같은 곡을 동시에 두 번 받지 않음, 실패하면 2번 더 시도)
export function download(song) {
  if (inflight.has(song.id)) return inflight.get(song.id);
  const p = (async () => {
    for (let n = 0; ; n++) {
      try {
        const blob = await fetchWithProgress(song);
        if (db) await idb.put(song.id, blob);
        DL.saved.add(song.id); DL.prog.delete(song.id);
        if (!persisted && navigator.storage?.persist) { persisted = true; navigator.storage.persist().catch(() => {}); } // 브라우저가 마음대로 지우지 않게
        DL.onChange(song.id);
        return blob;
      } catch (e) {
        if (n >= 2 || !navigator.onLine) { DL.prog.set(song.id, { got: 0, total: song.sizeBytes || 0, fail: true }); DL.onChange(song.id); throw e; }
        await sleep(1000 * (n + 1));
      }
    }
  })().finally(() => inflight.delete(song.id));
  inflight.set(song.id, p);
  return p;
}

async function fetchWithProgress(song) {
  const res = await fetch(song.audioUrl);
  if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
  const total = +res.headers.get('content-length') || song.sizeBytes || 0, rd = res.body.getReader(), parts = [];
  let got = 0, last = 0;
  DL.prog.set(song.id, { got, total }); DL.onChange(song.id);
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); got += value.length;
    const t = performance.now();
    if (t - last > 120) { last = t; DL.prog.set(song.id, { got, total }); DL.onChange(song.id); }
  }
  return new Blob(parts, { type: 'audio/mpeg' });
}

// 뒤에서 차례로 받기 (한 번에 한 곡, 게임 중·인터넷 없을 땐 멈춤)
export function enqueue(ids) {
  for (const id of ids) if (!DL.saved.has(id) && !DL.queue.includes(id)) DL.queue.push(id);
  DL.onChange(); pump();
}
export function dequeue(pred = () => true) { DL.queue = DL.queue.filter(id => !pred(id)); DL.onChange(); }
export function setPaused(p) { DL.paused = p; if (!p) pump(); }
async function pump() {
  if (running || DL.paused || !DL.web || !navigator.onLine) return;
  const id = DL.queue.find(x => !DL.saved.has(x));
  if (!id) { DL.queue = []; return; }
  running = true;
  try { await download(byId.get(id)); } catch {}
  DL.queue = DL.queue.filter(x => x !== id); // 실패한 곡은 빼고 넘어감 (곡을 고르면 다시 받음)
  running = false;
  DL.onChange();
  setTimeout(pump, 30);
}

export async function removeSongs(ids) {
  dequeue(id => ids.includes(id));
  for (const id of ids) { if (db) await idb.del(id).catch(() => {}); DL.saved.delete(id); DL.prog.delete(id); }
  DL.onChange();
}
export const freeSpace = async () => { const e = await navigator.storage?.estimate?.().catch(() => null); return e?.quota ? e.quota - e.usage : null; };
