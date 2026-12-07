// [D32-02] 친구랑 대결 공통 연결 모듈 — 여러 게임이 함께 씀 (games/net.js)
//   · 방장이 「방 만들기」 → 4자리 방 번호 + QR. 친구는 번호를 누르거나 QR 을 찍어 들어옴
//   · 연결: 처음 소개만 무료 공개 중계소(Trystero · nostr)가 해 주고, 그 뒤는 폰끼리 직접(WebRTC) — 우리 서버(구글 시트) 호출 0번
//   · 같은 와이파이가 아니어도 인터넷만 되면 됨. 단 같은 와이파이(같은 공유기)에 두 대 이상은 막히는 일이 많음 → 한 대만, 나머지는 5G·LTE·다른 와이파이 (12-05 실기기)
//   · 게임 쪽은 연결 방식을 몰라도 됨: DYNet.lobby({...}) 만 부르고, 시작되면 받은 ses 로 send / on
//   쓰는 법 (각 게임):
//     <script src="../net.js"></script>
//     DYNet.lobby({ game: 'homerun', title: '홈런 더비 대결', min: 2, max: 6, rules: '같은 공 10개…',
//                   setup: () => ({ seed: 123 }),          // 방장만: 한 판의 조건 (모두에게 그대로 전달)
//                   onStart: ses => { … },                 // 3·2·1 뒤 모두 같은 순간에 불림 (ses.setup, ses.players, ses.send, ses.on)
//                   onLobby: () => { … },                  // 「한 판 더」로 대기실에 돌아올 때 (게임 화면 정리)
//                   onExit: () => { … } });                // 대결을 나갔을 때
//   슈퍼관리자 옵션 (대표님 · 개발자, 앱 관리 탭 「🤝 친구랑 대결」): 켜기·끄기 / 한 방 최대 인원 / 방 만들 수 있는 사람 / 로그인 안 한 손님 입장 / 쉬는 시간 / 응원 이모티콘
//     → 앱이 열릴 때 이미 받는 설정에 얹혀 옴(localStorage daeyeon_games_vs). 게임에서 서버를 따로 부르지 않음
//   베이스톡으로 옮길 때: APP · KEYS · 설정 읽는 곳(cfg)만 바꾸고, 연결은 TRANSPORT 에 Firebase 방식을 하나 더 넣으면 됨. 방 번호 앞에 팀 코드를 붙여 팀 안에서만 만나게
(function () {
  'use strict';
  const APP = 'dybbr-games-vs1';             // 다른 앱과 섞이지 않게 하는 이름 (바꾸면 옛 버전과 못 만남)
  const PROTO = 1;                            // 주고받는 말의 버전
  const P = 'dynet.';                         // 기기 저장 이름 앞머리
  const K_CFG = 'daeyeon_games_vs';           // 슈퍼관리자 설정 (앱이 받아 저장)
  const DEF = { on: true, max: 6, who: 'member', guest: true, quiet: null, emo: true };
  const VENDOR = (document.currentScript && document.currentScript.src || '').replace(/net\.js.*$/, '') + 'vendor/';
  const VER = '1';
  const EMO = ['👏', '⚾', '🔥', '😆'];
  const QS = new URLSearchParams(location.search);

  // ---------- 기기 저장 · 로그인 ----------
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} }
  };
  const raw = k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const cleanName = v => String(v || '').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
  function token() { const exp = parseInt(raw('daeyeon_auth_expire'), 10); return exp && Date.now() < exp ? raw('daeyeon_token') : ''; }
  function loginKids() { try { const u = JSON.parse(raw('daeyeon_active_user') || 'null'); if (!u) return []; const c = Array.isArray(u.children) && u.children.length ? u.children : [{ name: u.name }]; return c.map(x => cleanName(x.name)).filter(Boolean); } catch (e) { return []; } }
  const isMember = () => !!token();
  const isAdmin = () => !!token() && !!raw('daeyeon_admin_role');
  // 이름은 팀 순위(rank.js)와 같은 것을 씀: 내가 바꾼 이름 > 로그인한 선수 이름
  function myName() { let n = ''; try { n = JSON.parse(localStorage.getItem('dyrank.name') || '""'); } catch (e) {} return cleanName(n) || loginKids()[0] || ''; }
  function setName(n) { n = cleanName(n); try { localStorage.setItem('dyrank.name', JSON.stringify(n)); } catch (e) {} return n; }

  // ---------- 슈퍼관리자 설정 ----------
  function cfg() {
    let c = null; try { c = JSON.parse(localStorage.getItem(K_CFG) || 'null'); } catch (e) {}
    const o = Object.assign({}, DEF, c && typeof c === 'object' ? c : {}, window.DYNET_CONFIG || {});
    o.max = Math.max(2, Math.min(8, parseInt(o.max, 10) || DEF.max));
    if (!/^(all|member|admin)$/.test(o.who)) o.who = DEF.who;
    if (!(Array.isArray(o.quiet) && o.quiet.length === 2 && o.quiet[0] !== o.quiet[1])) o.quiet = null;
    return o;
  }
  function inQuiet(q, h) { return !!q && (q[0] < q[1] ? h >= q[0] && h < q[1] : h >= q[0] || h < q[1]); }
  // 지금 함께하기를 쓸 수 있나 — { ok, why, msg }
  function available() {
    const c = cfg();
    if (!c.on) return { ok: false, why: 'off', msg: '지금은 친구랑 대결이 꺼져 있어요.' };
    if (inQuiet(c.quiet, new Date().getHours())) return { ok: false, why: 'quiet', msg: `친구랑 대결은 ${c.quiet[0]}시부터 ${c.quiet[1]}시까지 쉬어요.` };
    if (!window.RTCPeerConnection && !localMode()) return { ok: false, why: 'nortc', msg: '이 기기에서는 친구랑 대결을 쓸 수 없어요.' };
    return { ok: true };
  }
  function canHost() { const w = cfg().who; return w === 'all' || (w === 'member' && isMember()) || (w === 'admin' && isAdmin()); }
  function canJoin() { return cfg().guest || isMember(); }
  const hostWhy = () => cfg().who === 'admin' ? '방은 운영진만 만들 수 있어요. 방 번호를 받아서 들어가요.' : '방은 대연초 앱에 로그인한 사람만 만들 수 있어요. 방 번호를 받아서 들어가요.';

  // ---------- 연결 방식 (갈아 끼울 수 있게) ----------
  //   모두 같은 모양: { self(): Promise<id>, onJoin(fn(id)), onLeave(fn(id)), onMsg(fn(data, id)), send(data, to?), leave(), status(): 'wait'|'ok'|'fail' }
  const localMode = () => QS.get('net') === 'local' || DY.transport === 'local';
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load')); document.head.append(s); }); }
  const TRANSPORT = {
    // 무료 공개 중계소(nostr)로 소개받고 폰끼리 직접 연결
    async p2p(roomId, pass) {
      if (!window.DYTrystero) await loadScript(VENDOR + 'trystero-nostr.min.js?v=' + VER);
      const T = window.DYTrystero, extra = cfg().turn;   // turn: [{ urls, username, credential }] 을 넣으면 막힌 통신망에서 우회
      const room = T.joinRoom(Object.assign({ appId: APP, password: pass, identity: 'none' }, extra ? { turnConfig: extra } : {}), roomId);
      const act = room.makeAction('m');
      const E = {}; if (room.onError) room.onError(e => { const k = (e && e.code) || 'err'; E[k] = (E[k] || 0) + 1; }); // [D32-05] 어디서 막혔는지 (peer-connect-failed = 방은 찾았는데 폰끼리 직접 연결이 막힘)
      return {
        self: () => room.getSelf().then(s => s.peerId),
        onJoin: fn => room.onPeerJoin(c => fn(c.peerId)), onLeave: fn => room.onPeerLeave(c => fn(c.peerId)),
        onMsg: fn => act.onMessage((d, c) => fn(d, c.peerId)),
        send: (d, to) => act.send(d, to ? { target: to } : undefined).catch(() => {}),
        leave: () => { try { return room.leave(); } catch (e) {} },
        errs: () => E,
        relays: () => { try { const s = Object.values(T.getRelaySockets()); return s.filter(x => x.readyState === 1).length + '/' + s.length; } catch (e) { return '?'; } },
        status: () => { try { const s = Object.values(T.getRelaySockets()); if (s.some(x => x.readyState === 1)) return 'ok'; return s.length && s.every(x => x.readyState === 3) ? 'fail' : 'wait'; } catch (e) { return 'wait'; } }
      };
    },
    // 시험용: 같은 브라우저의 탭끼리 (주소에 ?net=local) — 클라우드 점검과 캡처에 씀
    async local(roomId) {
      const id = 'L' + Math.random().toString(36).slice(2, 10), ch = new BroadcastChannel('dynet-' + roomId), H = { join: [], leave: [], msg: [] }, seen = new Set();
      ch.onmessage = e => { const m = e.data; if (!m || m.from === id || (m.to && m.to !== id)) return;
        if (m.sys === 'hi' || m.sys === 'hi2') { if (!seen.has(m.from)) { seen.add(m.from); if (m.sys === 'hi') ch.postMessage({ sys: 'hi2', from: id, to: m.from }); H.join.forEach(f => f(m.from)); } }
        else if (m.sys === 'bye') { if (seen.delete(m.from)) H.leave.forEach(f => f(m.from)); }
        else if (seen.has(m.from)) H.msg.forEach(f => f(m.d, m.from)); };
      setTimeout(() => ch.postMessage({ sys: 'hi', from: id }), 30);
      const bye = () => { try { ch.postMessage({ sys: 'bye', from: id }); } catch (e) {} };
      addEventListener('pagehide', bye);
      return { self: () => Promise.resolve(id), onJoin: f => H.join.push(f), onLeave: f => H.leave.push(f), onMsg: f => H.msg.push(f),
        send: (d, to) => { try { ch.postMessage({ from: id, to: to || null, d }); } catch (e) {} }, leave: () => { bye(); try { ch.close(); } catch (e) {} }, status: () => 'ok' };
    }
  };

  // ---------- 화면 ----------
  const STYLE = `
#dynet{position:fixed;inset:0;z-index:9000;display:none;align-items:center;justify-content:center;background:#050819e6;color:#eef2ff;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;-webkit-tap-highlight-color:transparent;padding:max(10px,env(safe-area-inset-top)) 12px max(10px,env(safe-area-inset-bottom))}
#dynet.on{display:flex}
#dynet *{box-sizing:border-box}
#dynet .dn-card{width:min(520px,100%);max-height:100%;overflow:auto;background:linear-gradient(180deg,#141b4a,#0b1030);border:2px solid #36e6ff66;border-radius:20px;box-shadow:0 0 40px #36e6ff33,0 20px 60px #000a;padding:16px 16px 18px;display:flex;flex-direction:column;gap:12px}
#dynet .dn-top{display:flex;align-items:center;gap:10px}
#dynet .dn-top h2{flex:1;margin:0;font-size:20px;line-height:1.25}
#dynet .dn-top h2 small{display:block;font-size:13px;font-weight:500;color:#9fb0e6}
#dynet .dn-x{width:44px;height:44px;border-radius:12px;border:1px solid #ffffff33;background:#ffffff12;color:#fff;font-size:20px;cursor:pointer}
#dynet button{font:inherit;cursor:pointer}
#dynet .dn-big{min-height:60px;border:0;border-radius:16px;font-size:20px;font-weight:800;color:#fff;background:linear-gradient(180deg,#ff4fa0,#e0156f);box-shadow:0 6px 20px #ff2e8855}
#dynet .dn-big.alt{background:linear-gradient(180deg,#2bd4f0,#0e8fb5);box-shadow:0 6px 20px #36e6ff44;color:#031018}
#dynet .dn-big:disabled{filter:grayscale(1);opacity:.5;box-shadow:none}
#dynet .dn-big:active:not(:disabled){transform:scale(.98)}
#dynet .dn-sub{min-height:48px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff12;color:#fff;font-size:16px;font-weight:700;padding:0 14px}
#dynet .dn-row{display:flex;gap:10px;flex-wrap:wrap}
#dynet .dn-row>*{flex:1 1 140px}
#dynet .dn-note{margin:0;font-size:15px;line-height:1.55;color:#c9d3f7}
#dynet .dn-note b{color:#ffd23f}
#dynet .dn-warn{margin:0;padding:10px 12px;border-radius:12px;background:#ff3b5c22;border:1px solid #ff3b5c88;color:#ffd5dc;font-size:15px;line-height:1.5}
#dynet .dn-name{display:flex;align-items:center;gap:8px;font-size:16px}
#dynet .dn-name input{flex:1;min-width:0;height:48px;border-radius:12px;border:2px solid #36e6ff88;background:#060a22;color:#fff;font-size:18px;font-weight:700;padding:0 12px}
#dynet .dn-name b{font-size:18px;color:#fff}
#dynet .dn-code{display:flex;justify-content:center;gap:8px}
#dynet .dn-code i{width:58px;height:72px;border-radius:14px;background:#060a22;border:2px solid #36e6ff88;display:grid;place-items:center;font:900 40px/1 "BRGame","HRGame",ui-monospace,monospace;font-style:normal;color:#ffd23f}
#dynet .dn-code.small i{width:44px;height:54px;font-size:30px;border-radius:10px}
#dynet .dn-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#dynet .dn-pad button{min-height:58px;border-radius:14px;border:1px solid #ffffff2e;background:#ffffff14;color:#fff;font-size:26px;font-weight:800}
#dynet .dn-pad button:active{background:#36e6ff44}
#dynet .dn-room{display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap}
#dynet .dn-qr{width:118px;height:118px;border-radius:12px;overflow:hidden;background:#fff;flex:none}
#dynet .dn-qr svg{width:100%;height:100%;display:block}
#dynet .dn-roomno{text-align:center}
#dynet .dn-roomno small{display:block;font-size:14px;color:#9fb0e6;margin-bottom:6px}
#dynet .dn-st{margin:0;text-align:center;font-size:15px;color:#9ff3ff;min-height:22px}
#dynet .dn-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#dynet .dn-list li{position:relative;min-height:52px;border-radius:12px;background:#ffffff10;border:1px solid #ffffff22;display:flex;align-items:center;gap:8px;padding:6px 10px;font-size:17px;font-weight:700}
#dynet .dn-list li.me{border-color:#ffd23f;background:#ffd23f1c}
#dynet .dn-list li.empty{opacity:.4;font-weight:500;font-size:14px;border-style:dashed}
#dynet .dn-list li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#dynet .dn-list li em{font-style:normal;font-size:12px;font-weight:700;padding:2px 7px;border-radius:99px;background:#ff2e88;color:#fff}
#dynet .dn-list li u{position:absolute;right:6px;top:-14px;font-size:28px;text-decoration:none;animation:dnpop 1.6s ease-out forwards;pointer-events:none}
@keyframes dnpop{0%{transform:translateY(8px) scale(.4);opacity:0}15%{transform:translateY(0) scale(1.2);opacity:1}80%{opacity:1}100%{transform:translateY(-18px) scale(1);opacity:0}}
#dynet .dn-emo{display:flex;gap:8px;justify-content:center}
#dynet .dn-emo button{width:54px;height:48px;border-radius:12px;border:1px solid #ffffff2e;background:#ffffff14;font-size:24px}
#dynet .dn-count{font:900 clamp(120px,40vw,220px)/1 "BRGame","HRGame",sans-serif;color:#ffd23f;text-shadow:0 0 40px #ff2e88;text-align:center}
#dynet .dn-count small{display:block;font:800 22px "Noto Sans KR",sans-serif;color:#fff;text-shadow:none;margin-top:10px}
#dynet .dn-rec{margin:0;font-size:13px;color:#8f9ccc;text-align:center}
@media (max-height:560px){#dynet .dn-card{gap:8px;padding:10px 14px}#dynet .dn-code i{height:56px;font-size:32px}#dynet .dn-pad button{min-height:44px;font-size:22px}#dynet .dn-qr{width:92px;height:92px}}
@media (prefers-reduced-motion:reduce){#dynet .dn-list li u{animation-duration:.01s}}
`;
  let root = null;
  function mount() {
    if (root) return root;
    const st = document.createElement('style'); st.textContent = STYLE; document.head.append(st);
    root = document.createElement('div'); root.id = 'dynet'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    document.body.append(root);
    root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a, b); });
    return root;
  }
  const show = on => { mount().classList.toggle('on', !!on); };

  // ---------- 상태 ----------
  let O = null;        // lobby() 에 받은 옵션
  let R = null;        // 지금 방: { code, tr, me, host, hostId, players[], state:'join'|'lobby'|'count'|'play', lat, … }
  let view = 'menu', codeIn = '', msg = '', tick = 0, seq = 0;
  const now = () => performance.now();
  const H = {};        // 게임이 건 듣는 함수 (ses.on)
  const fire = (k, a, b) => (H[k] || []).slice().forEach(f => { try { f(a, b); } catch (e) { console.error(e); } });
  const newCode = () => String(1000 + Math.floor(Math.random() * 9000));
  const roomId = code => (O.game || 'game') + '-' + code;
  const record = game => LS.get('rec.' + game, { g: 0, w: 0 });

  // ---------- 그리기 ----------
  function head(sub) { return `<div class="dn-top"><h2>${esc(O.icon || '🤝')} ${esc(O.title || '친구랑 대결')}<small>${esc(sub || '')}</small></h2><button class="dn-x" data-a="close" aria-label="닫기">✕</button></div>`; }
  function nameRow() {
    const n = myName();
    return n && !R_nameEdit ? `<div class="dn-name">내 이름 <b>${esc(n)}</b><button class="dn-sub" style="flex:none;min-height:40px;font-size:14px" data-a="rename">바꾸기</button></div>`
      : `<label class="dn-name">내 이름 <input id="dnName" maxlength="8" value="${esc(n)}" placeholder="이름을 적어요" autocomplete="off" enterkeyhint="done"></label>`;
  }
  let R_nameEdit = false;
  function render() {
    if (!O) return; const el = mount(); let h = '';
    if (view === 'menu') {
      const av = available(), r = record(O.game);
      h = head('방을 만들거나, 받은 번호로 들어가요')
        + (av.ok ? '' : `<p class="dn-warn">${esc(av.msg)}</p>`)
        + (msg ? `<p class="dn-warn">${esc(msg)}</p>` : '')
        + nameRow()
        + `<div class="dn-row"><button class="dn-big" data-a="host" ${av.ok && canHost() ? '' : 'disabled'}>방 만들기</button><button class="dn-big alt" data-a="join" ${av.ok && canJoin() ? '' : 'disabled'}>번호로 들어가기</button></div>`
        + (av.ok && !canHost() ? `<p class="dn-note">${esc(hostWhy())}</p>` : '')
        + (av.ok && !canJoin() ? '<p class="dn-note">대연초 앱에 로그인한 뒤에 들어올 수 있어요.</p>' : '')
        + (O.rules ? `<p class="dn-note">${O.rules}</p>` : '')
        + '<p class="dn-note">📶 <b>같은 와이파이에는 한 대만!</b> 나머지 폰은 5G·LTE나 다른 집 와이파이로 들어와요. 인터넷만 되면 집에서도 같이 할 수 있어요.</p>' // [D35-02]
        + (r.g ? `<p class="dn-rec">이 기기 대결 전적 ${r.g}전 ${r.w}승</p>` : '');
    } else if (view === 'pad') {
      h = head('방장에게 받은 번호 4개를 눌러요')
        + (msg ? `<p class="dn-warn">${esc(msg)}</p>` : '')
        + `<div class="dn-code">${[0, 1, 2, 3].map(i => `<i>${esc(codeIn[i] || '')}</i>`).join('')}</div>`
        + `<div class="dn-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="k" data-k="${n}">${n}</button>`).join('')}<button data-a="back" style="font-size:16px">뒤로</button><button data-a="k" data-k="0">0</button><button data-a="del" aria-label="지우기">⌫</button></div>`;
    } else if (view === 'wait') {
      h = head('방 ' + R.code) + `<div class="dn-code small">${R.code.split('').map(c => `<i>${c}</i>`).join('')}</div><p class="dn-st" id="dnSt">${esc(stText())}</p><button class="dn-sub" data-a="leave">그만두기</button>`;
    } else if (view === 'room') {
      const c = cfg(), max = Math.min(O.max || 6, c.max), n = R.players.length, min = O.min || 2;
      const slots = R.players.map(p => `<li class="${p.me ? 'me' : ''}" data-id="${esc(p.id)}"><span>${esc(p.name)}</span>${p.host ? '<em>방장</em>' : ''}${p.me && !p.host ? '<em style="background:#ffd23f;color:#1a1300">나</em>' : ''}</li>`).join('')
        + Array.from({ length: Math.max(0, max - n) }, () => '<li class="empty">빈 자리</li>').join('');
      h = head(`${n}명 모였어요 (${min}~${max}명)`)
        + `<div class="dn-room"><div class="dn-roomno"><small>방 번호 · 친구에게 알려 줘요</small><div class="dn-code">${R.code.split('').map(ch => `<i>${ch}</i>`).join('')}</div></div><div class="dn-qr" id="dnQr" title="휴대폰 카메라로 찍으면 바로 들어와요"></div></div>`
        + `<p class="dn-st" id="dnSt">${esc(stText())}</p><ul class="dn-list" id="dnList">${slots}</ul>`
        + (c.emo ? `<div class="dn-emo">${EMO.map((e, i) => `<button data-a="emo" data-e="${i}" aria-label="응원 ${e}">${e}</button>`).join('')}</div>` : '')
        + (R.host ? `<button class="dn-big" data-a="start" ${n >= min ? '' : 'disabled'}>${n >= min ? '시작!' : `친구를 기다려요 (${min}명부터)`}</button>` : '<p class="dn-note" style="text-align:center">방장이 <b>시작</b>을 누르면 다 같이 출발해요</p>')
        + '<button class="dn-sub" data-a="leave">방 나가기</button>';
    } else if (view === 'count') {
      h = `<div class="dn-count" id="dnCount">3<small>${esc(O.countText || '준비!')}</small></div>`;
    }
    el.innerHTML = view === 'count' ? h : `<div class="dn-card">${h}</div>`;
    if (view === 'room') drawQr();
    const ni = el.querySelector('#dnName'); if (ni) ni.onchange = ni.onblur = () => { setName(ni.value); };
  }
  // [D32-05] 폰끼리 직접 연결이 막힌 경우 (회사·학교 와이파이의 기기 사이 막기, 일부 LTE) — 우회 통로(TURN)가 없으면 연결이 안 됨
  const BLOCK_MSG = '방은 찾았는데 두 폰이 서로 연결되지 않았어요. 와이파이가 막고 있을 수 있어요. 한 대(또는 둘 다)를 와이파이를 끄고 5G·LTE로 바꿔서 다시 해 보세요.'; // 12-05 하코 실기기: 같은 와이파이끼리 막힘, 와이파이+5G·5G끼리는 됨
  const blockedNow = r => { try { const e = r && r.tr && r.tr.errs ? r.tr.errs() : {}; return (e['peer-connect-failed'] || 0) > 0; } catch (x) { return false; } };
  function diagText() { try { if (!R || !R.tr || !R.tr.relays) return ''; const e = R.tr.errs(), k = Object.keys(e); return ` (중계소 ${R.tr.relays()}${k.length ? ' · ' + k.map(x => x.replace('peer-connect-failed', '직접연결 실패').replace('decrypt-failed', '암호 불일치') + ' ' + e[x]).join(', ') : ''} · ${Math.round((now() - R.t0) / 1000)}초)`; } catch (x) { return ''; } }
  function stText() {
    if (!R) return '';
    if (R.fail) return R.fail;
    const s = R.tr ? R.tr.status() : 'wait';
    if (s === 'fail') return '연결 도우미에 닿지 않아요. 인터넷을 확인해 주세요.';
    if (view === 'wait') return (blockedNow(R) ? '방장 폰을 찾았어요. 연결을 다시 시도하는 중…' : s === 'ok' ? '방을 찾는 중…' : '연결하는 중…') + diagText();
    if (s !== 'ok') return '연결하는 중… 잠깐만요';
    if (R.players.length < (O.min || 2)) return (blockedNow(R) ? '친구 폰이 들어오려 했지만 와이파이가 막았어요. 한 대를 5G·LTE로 바꿔 보세요.' : '친구가 번호를 누르면 여기에 이름이 떠요') + (Object.keys(R.tr && R.tr.errs ? R.tr.errs() : {}).length ? diagText() : '');
    return '모두 모였으면 시작해요!';
  }
  async function drawQr() {
    const box = root.querySelector('#dnQr'); if (!box) return;
    try { if (!window.DYQR) await loadScript(VENDOR + 'qr.min.js?v=' + VER); const u = new URL(location.href); u.search = '?room=' + R.code + (O.query ? '&' + O.query : ''); u.hash = ''; const b2 = root.querySelector('#dnQr'); if (b2) b2.innerHTML = window.DYQR(u.toString()); } catch (e) { box.style.display = 'none'; }
  }

  // ---------- 누르기 ----------
  function needName() { const i = root.querySelector('#dnName'); if (i) setName(i.value); if (myName()) { R_nameEdit = false; return false; } msg = '먼저 이름을 적어 주세요.'; R_nameEdit = true; render(); const j = root.querySelector('#dnName'); if (j) j.focus(); return true; }
  function act(a, b) {
    if (a === 'close') return closeAll();
    if (a === 'rename') { R_nameEdit = true; render(); const i = root.querySelector('#dnName'); if (i) { i.focus(); i.select(); } return; }
    if (a === 'host') { if (needName()) return; msg = ''; return openRoom(newCode(), true); }
    if (a === 'join') { if (needName()) return; msg = ''; codeIn = ''; view = 'pad'; return render(); }
    if (a === 'back') { msg = ''; view = 'menu'; return render(); }
    if (a === 'k') { if (codeIn.length < 4) codeIn += b.dataset.k; msg = ''; render(); if (codeIn.length === 4) { const c = codeIn; setTimeout(() => openRoom(c, false), 150); } return; }
    if (a === 'del') { codeIn = codeIn.slice(0, -1); return render(); }
    if (a === 'leave') { leaveRoom(); view = 'menu'; return render(); }
    if (a === 'emo') { const i = +b.dataset.e; if (now() - (R.emoAt || 0) < 700) return; R.emoAt = now(); R.tr.send({ t: 'emo', e: i }); return popEmo(R.me, i); }
    if (a === 'start') return hostStart();
  }
  function popEmo(id, i) { const li = root && root.querySelector(`#dnList li[data-id="${CSS.escape ? CSS.escape(id) : id}"]`); if (!li || !EMO[i]) return; const u = document.createElement('u'); u.textContent = EMO[i]; li.append(u); setTimeout(() => u.remove(), 1700); }

  // ---------- 방 ----------
  async function openRoom(code, asHost) {
    leaveRoom(true);
    const my = ++seq, room = R = { code, host: asHost, players: [], state: asHost ? 'lobby' : 'join', me: '', hostId: '', lat: 0, t0: now(), names: {} };
    view = asHost ? 'room' : 'wait'; render();
    let tr; try { tr = await (localMode() ? TRANSPORT.local : TRANSPORT.p2p)(roomId(code), 'dy' + code + (O.game || '')); } catch (e) { if (seq === my) { leaveRoom(true); msg = '연결 도우미를 불러오지 못했어요. 인터넷을 확인해 주세요.'; view = 'menu'; render(); } return; }
    if (seq !== my) { tr.leave(); return; }
    room.tr = tr; room.me = await tr.self();
    if (seq !== my) return;
    if (asHost) { room.hostId = room.me; room.players = [{ id: room.me, name: myName(), host: true, me: true }]; }
    tr.onJoin(id => { if (R !== room) return; tr.send({ t: 'hello', v: PROTO, game: O.game, name: myName(), host: room.host, state: room.state }, id); });
    tr.onLeave(id => { if (R === room) onLeave(id); });
    tr.onMsg((m, id) => { if (R === room && m && typeof m === 'object') onMsg(m, id); });
    clearInterval(tick); tick = setInterval(() => { if (R !== room) return clearInterval(tick);
      const st = root.querySelector('#dnSt'); if (st) st.textContent = stText();
      if (!room.host && room.hostId && room.state !== 'play') tr.send({ t: 'pi', x: now() }, room.hostId);
      if (!room.host && room.state === 'join' && now() - room.t0 > (localMode() ? 2500 : 25000)) { const blocked = blockedNow(room); leaveRoom(true); msg = blocked ? BLOCK_MSG : `${code}번 방을 찾지 못했어요. 번호를 다시 확인하고, 방장 화면이 켜져 있는지 봐 주세요.`; codeIn = ''; view = 'pad'; render(); }
    }, 1000);
    render();
  }
  function leaveRoom(quiet) {
    clearInterval(tick); const r = R; R = null; seq++;
    if (r && r.tr) { try { r.tr.send({ t: 'bye' }); } catch (e) {} setTimeout(() => { try { r.tr.leave(); } catch (e) {} }, 120); }
    if (r && r.state === 'play' && !quiet) fire('left', r.me);
  }
  function closeAll() { const playing = R && R.state === 'play'; leaveRoom(true); show(false); const o = O; if (!playing) O = null; if (o && o.onExit) try { o.onExit(); } catch (e) {} }
  const pub = () => R.players.map(p => ({ id: p.id, name: p.name, host: !!p.host }));
  const sendRoster = to => R.tr.send({ t: 'roster', players: pub(), state: R.state }, to);
  function setRoster(list) { R.players = list.map(p => ({ id: p.id, name: cleanName(p.name) || '친구', host: !!p.host, me: p.id === R.me })); }

  function onMsg(m, id) {
    const r = R;
    if (m.t === 'hello') {
      if (m.v !== PROTO || m.game !== O.game) return;
      if (r.host) {
        if (m.host) { // 같은 번호로 방을 만든 사람이 또 있음 → 한쪽이 번호를 바꿈
          if (r.players.length === 1 && r.me > id) openRoom(newCode(), true);
          return;
        }
        const max = Math.min(O.max || 6, cfg().max);
        if (r.state !== 'lobby') return r.tr.send({ t: 'no', why: '지금 경기 중이에요. 끝나면 다시 들어와 주세요.' }, id);
        if (!r.players.some(p => p.id === id)) {
          if (r.players.length >= max) return r.tr.send({ t: 'no', why: `방이 꽉 찼어요 (${max}명).` }, id);
          r.players.push({ id, name: cleanName(m.name) || '친구', host: false, me: false });
        }
        sendRoster(); if (view === 'room') render();
      } else if (m.host && !r.hostId) { r.hostId = id; }
    } else if (m.t === 'roster' && !r.host) {
      if (r.hostId && id !== r.hostId) return; r.hostId = id;
      setRoster(m.players || []);
      if (!r.players.some(p => p.me)) return;
      if (r.state === 'join') { r.state = 'lobby'; view = 'room'; }
      if (view === 'room') render();
    } else if (m.t === 'no' && !r.host && r.state === 'join') {
      leaveRoom(true); msg = String(m.why || '들어갈 수 없어요.').slice(0, 60); codeIn = ''; view = 'pad'; render();
    } else if (m.t === 'pi' && r.host) { r.tr.send({ t: 'po', x: m.x }, id);
    } else if (m.t === 'po' && !r.host) { const rt = (now() - m.x) / 2; r.lat = r.lat ? Math.min(r.lat * 1.15, rt) : rt;
    } else if (m.t === 'emo') { if (cfg().emo && view === 'room') popEmo(id, m.e | 0);
    } else if (m.t === 'start' && !r.host && id === r.hostId) {
      setRoster(m.players || []); beginCount(m.setup, Math.max(800, (m.in | 0) - Math.min(400, r.lat || 0)));
    } else if (m.t === 'lobby' && !r.host && id === r.hostId) { toLobby(true);
    } else if (m.t === 'bye') { onLeave(id);
    } else if (m.t === 'g' && r.state === 'play') { fire('g:' + m.k, m.d, id); }
  }
  function onLeave(id) {
    const r = R; if (!r) return;
    const p = r.players.find(x => x.id === id); if (!p || p.left) return;
    if (r.state === 'play' || r.state === 'count') { p.left = true; fire('left', id); if (id === r.hostId && !r.host) { r.hostGone = true; if (view === 'room' && root.classList.contains('on')) toLobby(false); } return; }
    if (id === r.hostId && !r.host) { leaveRoom(true); msg = '방장이 방을 나갔어요.'; view = 'menu'; show(true); return render(); }
    if (r.host) { r.players = r.players.filter(x => x.id !== id); sendRoster(); if (view === 'room') render(); }
  }

  // ---------- 시작 (모두 같은 순간에) ----------
  const COUNT_MS = 3600;
  function hostStart() {
    const r = R; if (!r || !r.host || r.players.length < (O.min || 2)) return;
    let setup = {}; try { setup = O.setup ? O.setup({ players: pub() }) || {} : {}; } catch (e) {}
    r.players = r.players.filter(p => !p.left);
    r.tr.send({ t: 'start', setup, in: COUNT_MS, players: pub() });
    beginCount(setup, COUNT_MS);
  }
  function beginCount(setup, ms) {
    const r = R; r.state = 'count'; r.setup = setup; view = 'count'; show(true); render();
    const t0 = now() + ms, el = () => root.querySelector('#dnCount');
    const step = () => { if (R !== r || r.state !== 'count') return; const left = t0 - now();
      if (left <= 0) return go();
      const n = Math.min(3, Math.ceil(left / 1000)), e = el(); if (e && e.firstChild && e.firstChild.nodeValue !== String(n)) { e.firstChild.nodeValue = String(n); try { if (O.onCount) O.onCount(n); } catch (er) {} }
      setTimeout(step, Math.min(100, left)); };
    const go = () => { r.state = 'play'; r.players.forEach(p => { p.left = !!p.left; }); for (const k in H) delete H[k]; show(false); try { O.onStart(session(r)); } catch (e) { console.error(e); } };
    try { if (O.onCount) O.onCount(3); } catch (e) {}
    step();
  }
  function toLobby(fromHost) {
    const r = R; if (!r) return;
    if (r.hostGone) { leaveRoom(true); msg = '방장이 방을 나갔어요.'; view = 'menu'; show(true); render(); if (O.onLobby) try { O.onLobby(); } catch (e) {} return; }
    if (r.host) { r.players = r.players.filter(p => !p.left); r.state = 'lobby'; r.tr.send({ t: 'lobby' }); sendRoster(); }
    else if (!fromHost && r.state === 'play') { r.wantLobby = true; }
    if (r.host || fromHost) { r.state = 'lobby'; r.players = r.players.filter(p => !p.left); }
    view = 'room'; show(true); render();
    if (O.onLobby) try { O.onLobby(); } catch (e) {}
  }
  // 게임에 건네는 것
  function session(r) {
    return {
      setup: r.setup, isHost: r.host, me: r.me, code: r.code,
      get players() { return r.players.map(p => ({ id: p.id, name: p.name, host: p.host, me: p.me, left: !!p.left })); },
      send(k, d) { if (R === r && r.state === 'play') r.tr.send({ t: 'g', k, d }); },
      on(k, f) { const key = k === 'left' ? 'left' : 'g:' + k; (H[key] = H[key] || []).push(f); },
      toLobby() { if (R === r) toLobby(false); },                    // 「한 판 더」: 방장이 누르면 모두 대기실로
      leave() { if (R === r) { leaveRoom(true); } show(false); const o = O; O = null; if (o && o.onExit) try { o.onExit(); } catch (e) {} },
      record(won) { const v = record(O ? O.game : ''); v.g++; if (won) v.w++; if (O) LS.set('rec.' + O.game, v); return v; },
      get hostGone() { return !!r.hostGone; }
    };
  }

  // ---------- 밖에서 부르는 것 ----------
  const DY = window.DYNet = {
    cfg, available, canHost, canJoin, myName, record,
    // 「친구랑 대결」 버튼을 보여도 되나 (슈퍼관리자가 껐으면 숨김)
    enabled() { return cfg().on; },
    // 주소에 ?room=1234 로 들어왔나 (QR)
    roomFromUrl() { const c = QS.get('room') || ''; return /^\d{4}$/.test(c) ? c : ''; },
    lobby(opts) {
      O = opts || {}; msg = ''; codeIn = ''; R_nameEdit = false; view = 'menu'; show(true); render();
      const c = O.join || ''; if (/^\d{4}$/.test(c) && available().ok && canJoin()) { if (myName()) openRoom(c, false); else { msg = '이름을 적고 「번호로 들어가기」를 눌러요.'; codeIn = c; render(); } }
    },
    close: closeAll,
    transport: '',
    _dbg: () => ({ view, R, O })
  };
})();
