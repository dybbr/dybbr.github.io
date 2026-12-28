// ==========================================================
// ⚾ 대연초 야구부 관리 시스템 통합 백엔드 API (v2.83.0)
// ==========================================================
// ★ API_KEY 는 코드에 적지 않고 「프로젝트 설정 → 스크립트 속성」의 API_KEY 에 넣어 둡니다 (v2.36.0~).
//   값은 index.html / player.html 의 API_KEY 와 "같은 값"이어야 합니다. 속성이 비어 있으면 모든 요청을 거절합니다.
var API_KEY = PropertiesService.getScriptProperties().getProperty("API_KEY") || null;

var ALLOWED_POST_ACTIONS = ["login", "logout", "uploadPhoto", "deletePhoto", "submitOrder", "cancelOrder", "registerContact", "setUniformActive", "setGamesOn", "setRankPub", "setPopCfg", "setVsCfg", "setDeployCheck", "setJerseyColors", "changeAdminPw", "updatePlayerInfo", "setHiddenSongs", "songPlays", "bkaMiss", "saveEvents", "deleteEvent", "saveNotice", "deleteNotice", "saveVenue", "deleteVenue", "saveGameRecord", "changeJerseyNo", "setNoChgCfg", "saveAttend", "saveCarplan", "saveRoll", "saveHw", "savePoll", "saveFee"];   // v2.14.0: 실시간 접속 알림(presence) 없앰 · v2.15.0: 보안 활동 로그(logActivity) 없앰 · v2.20.0: 공지 읽음(viewNotice) 없앰
var ALLOWED_ORDER_ITEMS = ["모자", "바지 (허리)", "바지 (기장)", "유니폼상의", "여름훈련티", "겨울훈련티", "바람막이", "풀오버", "겨울점퍼", "응원복"];   // v2.41.0: 📣 응원복 (학부모 응원용)

// ★ 1. 드라이브 권한 및 폴더 생성 테스트 함수
function testDriveAuth() {
  DriveApp.getRootFolder();
  var folderName = "대연초_선수사진";
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  Logger.log("✅ 드라이브 연동 정상 동작 확인!");
}

// ★ 2. GID로 시트 찾기 헬퍼
function getSheetByGid(ss, gid) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (String(sheets[i].getSheetId()) === String(gid)) return sheets[i];
  }
  return null;
}

// ★ 3. 선수 명단 시트 스마트 탐색 (GID: 1653839889)
function getRosterSheet(ss) {
  return getSheetByGid(ss, "1653839889") ||
         ss.getSheetByName("명단") ||
         ss.getSheetByName("선수명단") ||
         ss.getSheetByName("대연초 야구부 명단 데이터") ||
         ss.getSheets()[0];
}

// ★ 4. 유니폼 시트 스마트 탐색 (GID: 1881893260)
function getUniformSheet(ss) {
  return getSheetByGid(ss, "1881893260") ||
         ss.getSheetByName("유니폼 의류 신청정보") ||
         ss.getSheetByName("유니폼_주문접수") ||
         ss.getSheetByName("유니폼의류신청정보") ||
         (ss.getSheets().length >= 2 ? ss.getSheets()[1] : null);
}

// ★ 5. 비상연락망 시트 스마트 탐색 (GID: 812608822)
function getContactSheet(ss) {
  return getSheetByGid(ss, "812608822") ||
         ss.getSheetByName("학부모 비상연락망") ||
         ss.getSheetByName("학부모비상연락망") ||
         (ss.getSheets().length >= 3 ? ss.getSheets()[2] : null);
}

// ★ 6. 헤더 컬럼 유연 매칭 (띄어쓰기 무시)
function findColIdx(headers, targetNames) {
  if (!Array.isArray(targetNames)) targetNames = [targetNames];
  for (var i = 0; i < headers.length; i++) {
    var cleanHeader = String(headers[i] || '').replace(/\s+/g, '');
    for (var j = 0; j < targetNames.length; j++) {
      var cleanTarget = String(targetNames[j] || '').replace(/\s+/g, '');
      if (cleanHeader === cleanTarget) return i;
    }
  }
  return -1;
}

// ★ 7. 공통 헬퍼
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 🔢 v2.23.0: 묶음(명단 · 일정 · 공지)마다 「번호」 = 보내는 내용으로 만든 지문 (한 글자만 바뀌어도 번호가 바뀜)
//   사이트가 기기에 저장해 둔 묶음의 번호(vr · vs · vn)를 보내고, 지금 번호와 같으면 그 묶음은 보내지 않고 same 에 이름만 넣음
//   → 바뀐 것이 없으면 수십 KB 대신 몇백 바이트 · 역할마다 걸러진 내용으로 만들어서 다른 사람 저장본과 섞이지 않음
function dataVer(o) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(o), Utilities.Charset.UTF_8), s = "";
  for (var i = 0; i < 8; i++) { var b = (d[i] + 256) % 256; s += (b < 16 ? "0" : "") + b.toString(16); }
  return s;
}
// 🔒 v2.24.0: 일정 · 공지는 보호자 · 관리자만 (일반 열람자는 명단만 — 사이트에서도 탭이 안 보임)
function canSeeBoard(role) { return !!role && role !== "guest"; }
function verGroup(out, p, name, param, payload) {
  var v = dataVer(payload);
  out.ver[name] = v;
  if (p && p[param] && String(p[param]) === v) { out.same.push(name); return true; }
  for (var k in payload) out[k] = payload[k];
  return false;
}

// 시트에 쓰기 전 사용자 입력 정리 (길이 제한 + 수식 주입 방지)
function cleanText(v, maxLen) {
  var s = String(v == null ? "" : v).replace(/[\r\n\t]+/g, " ").trim();
  if (s.length > (maxLen || 100)) s = s.substring(0, maxLen || 100);
  // "-5cm" 같은 신체치수 표기는 수식이 아니므로 그대로 둔다
  if (/^[+\-]\d+(\.\d+)?cm/i.test(s)) return s;
  // 수식 주입 방지: 선행 = + - @ (및 그 사이 공백)을 모두 제거해 "+=1+1" 같은 우회를 막는다
  while (/^[=+\-@\s]/.test(s)) s = s.replace(/^[=+\-@\s]+/, "");
  return s;
}

// ID 전용 정리: 영문/숫자/_/- 만 허용 → onclick 등에 끼워 넣어도 안전 (XSS/주입 차단)
function cleanId(v, maxLen) {
  return String(v == null ? "" : v).replace(/[^A-Za-z0-9_\-]/g, "").substring(0, maxLen || 30);
}

// 생년월일을 숫자만 추출 (날짜형 셀도 처리). "2015.09.18" / "20150918" / Date → "20150918"
function birthDigits(v) {
  if (v && typeof v.getFullYear === "function") return Utilities.formatDate(v, "Asia/Seoul", "yyyyMMdd");
  return String(v == null ? "" : v).replace(/[^0-9]/g, "");
}

function digitsOnly(v, maxLen) {
  return String(v == null ? "" : v).replace(/[^0-9.]/g, "").substring(0, maxLen || 6);
}

function getUniformActive() {
  return PropertiesService.getScriptProperties().getProperty("UNIFORM_ACTIVE") !== "false";
}

function setUniformActive(active) {
  PropertiesService.getScriptProperties().setProperty("UNIFORM_ACTIVE", active ? "true" : "false");
}

// 🎮 v2.54.0: 사이트 아래 「게임」 탭 (모든 학부모) 켜기 · 끄기 — 속성 GAMES_ON 없으면 켜짐, 대표님 · 개발자만 변경
function getGamesOn() {
  return PropertiesService.getScriptProperties().getProperty("GAMES_ON") !== "false";
}
function setGamesOn(active) {
  PropertiesService.getScriptProperties().setProperty("GAMES_ON", active ? "true" : "false");
}

// 🤝 v2.60.0 (D32-02): 게임 「친구랑 대결」(여러 폰이 방 번호로 만나 함께 하기) 설정 — 속성 VS_CFG(JSON) 없으면 기본값, 대표님 · 개발자만 변경
//   on 켜기 · max 한 방 최대 인원 2~6 · who 방 만들 수 있는 사람(all 모두 / member 로그인한 회원 / admin 운영진) · guest 로그인 안 한 손님 입장 · quiet [시작 시, 끝 시] 쉬는 시간(없으면 null) · emo 응원 이모티콘
//   앱이 getSettings 로 받아 기기에 저장 → 게임은 그 값만 읽음 (게임에서 서버를 따로 부르지 않음). 폰끼리 연결은 서버를 거치지 않음
function getVsCfg() {
  var d = { on: true, max: 6, who: "member", guest: true, quiet: null, emo: true };
  try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty("VS_CFG") || "null"); if (v) {
    if (typeof v.on === "boolean") d.on = v.on;
    var m = parseInt(v.max, 10); if (m >= 2 && m <= 6) d.max = m;
    if (["all", "member", "admin"].indexOf(v.who) !== -1) d.who = v.who;
    if (typeof v.guest === "boolean") d.guest = v.guest;
    if (typeof v.emo === "boolean") d.emo = v.emo;
    if (v.quiet && v.quiet.length === 2) { var a = parseInt(v.quiet[0], 10), b = parseInt(v.quiet[1], 10); if (a >= 0 && a <= 23 && b >= 0 && b <= 23 && a !== b) d.quiet = [a, b]; }
  } } catch (e) {}
  return d;
}
function setVsCfg(v) {
  v = v || {}; if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { v = {}; } }
  var b = function (x) { return x === true || x === "true"; };
  var o = { on: b(v.on), max: parseInt(v.max, 10), who: String(v.who || ""), guest: b(v.guest), emo: b(v.emo), quiet: (v.quiet && v.quiet.length === 2) ? [parseInt(v.quiet[0], 10), parseInt(v.quiet[1], 10)] : null };
  PropertiesService.getScriptProperties().setProperty("VS_CFG", JSON.stringify(o));
  return getVsCfg();
}

// 🏅 v2.56.0 (D20-02): 학부모 · 선수 화면 「이번 시즌 1위」 띠 · 순위판 — 속성 RANK_PUB(JSON) 없으면 켜짐 · TOP 3 · 8부문 모두, 대표님 · 개발자만 변경
var RANK_CATS = ["avg", "hrAll", "rbi", "h", "obp", "sb", "ops", "r"];
function getRankPub() {
  var d = { on: true, top: 3, cats: RANK_CATS.slice() };
  try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty("RANK_PUB") || "null"); if (v) {
    if (typeof v.on === "boolean") d.on = v.on;
    if ([1, 3, 5].indexOf(v.top) !== -1) d.top = v.top;
    if (Array.isArray(v.cats)) d.cats = v.cats.filter(function (c) { return RANK_CATS.indexOf(c) !== -1; });
  } } catch (e) {}
  return d;
}
function setRankPub(v) {
  v = v || {}; if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { v = {}; } }
  var top = parseInt(v.top, 10);
  var o = { on: v.on === true || v.on === "true", top: [1, 3, 5].indexOf(top) !== -1 ? top : 3, cats: (Array.isArray(v.cats) ? v.cats : []).filter(function (c) { return RANK_CATS.indexOf(c) !== -1; }) };
  PropertiesService.getScriptProperties().setProperty("RANK_PUB", JSON.stringify(o));
  return getRankPub();
}

// 👕 학년별·코치진·감독님 유니폼(등번호 배지) 색 — v2.4.5 (감독님 head 추가). Script Properties "JERSEY_COLORS" 에 JSON으로 저장, 대표님·개발자만 변경
//   값은 "#rrggbb" (예전 red/navy/sky/white 도 받아서 색 코드로 바꿈). 키: "6"~"1" 학년, "staff" 코치진
var JERSEY_NAMED = { red: "#e0202a", navy: "#0b2240", sky: "#29a8e0", white: "#ffffff" };
var JERSEY_COLORS_DEFAULT = { "6": "#e0202a", "5": "#29a8e0", "4": "#ffffff", "3": "#ffffff", "2": "#ffffff", "1": "#ffffff", "staff": "#0b2240", "head": "#0b2240" };   // v2.4.5: head = 감독님
function normJerseyColor(v) {
  v = String(v == null ? "" : v).trim().toLowerCase();
  if (JERSEY_NAMED[v]) return JERSEY_NAMED[v];
  return /^#[0-9a-f]{6}$/.test(v) ? v : "";
}
function getJerseyColors() {
  var out = {}; for (var k in JERSEY_COLORS_DEFAULT) out[k] = JERSEY_COLORS_DEFAULT[k];
  try {
    var raw = PropertiesService.getScriptProperties().getProperty("JERSEY_COLORS");
    if (raw) { var o = JSON.parse(raw); for (var g in out) { var c = normJerseyColor(o && o[g]); if (c) out[g] = c; } }
  } catch (e) {}
  return out;
}
function setJerseyColors(colors) {
  var cur = getJerseyColors();
  if (colors && typeof colors === "object") for (var g in cur) { var c = normJerseyColor(colors[g]); if (c) cur[g] = c; }
  PropertiesService.getScriptProperties().setProperty("JERSEY_COLORS", JSON.stringify(cur));
  return cur;
}

// 관리자(최고/보조/일반) 비밀번호. Script Properties(서버)에 저장되어 모든 기기에 동일하게 적용된다.
// 🔒 v2.38.0: 코드에 적힌 기본값을 없앰 (저장소가 공개라 누구나 볼 수 있었음) — 속성이 비어 있으면 그 역할로는 로그인 안 됨.
//   "비밀번호 관리"에서 바꾸면 그 즉시 여기 값이 바뀐다.
function getAdminPasswords() {
  var props = PropertiesService.getScriptProperties();
  return {
    super: props.getProperty("ADMIN_PW_SUPER") || "",
    sub: props.getProperty("ADMIN_PW_SUB") || "",
    general: props.getProperty("ADMIN_PW_GENERAL") || "",
    // v2.27.0: 부대표님 · 부총무님 — 기본값 없음. 대표님(또는 개발자)이 「비밀번호 관리」에서 넣어야 로그인할 수 있다.
    vsuper: props.getProperty("ADMIN_PW_VSUPER") || "",
    vgeneral: props.getProperty("ADMIN_PW_VGENERAL") || ""
  };
}

// 🔒 v2.38.0: 날짜로 만드는 개발자 코드는 없앰 (규칙이 공개 저장소에 있어 누구나 알 수 있었음)
//   개발자 로그인은 스크립트 속성 ADMIN_PW_DEV 하나만 — 저장소에는 값이 없음. 비어 있으면 개발자 로그인 안 됨.
function devPassword() { return PropertiesService.getScriptProperties().getProperty("ADMIN_PW_DEV") || ""; }

// 🎵 v2.53.0: 음악 듣기 전용 코드 (하코 요청: 아이들이 노래만 듣게)
//   · 값은 스크립트 속성 MUSIC_CODE 에만 (저장소 · 시트 · 사이트에 없음) — 비어 있으면 꺼짐
//   · MUSIC_VER: 코드를 바꾸거나 끌 때마다 1씩 올라감 → 그 전에 받은 로그인 · 기기 확인표는 더는 안 통함
//   · 이 코드로 들어온 로그인은 서버에서 일반 열람자(guest)와 똑같이 다룸 (명단만 · 일정 · 공지 · 연락처 없음)
//   · 정하기 · 바꾸기 · 끄기는 개발자만 (action=musicCode)
function musicCode() { return PropertiesService.getScriptProperties().getProperty("MUSIC_CODE") || ""; }
function musicVer() { return PropertiesService.getScriptProperties().getProperty("MUSIC_VER") || "0"; }
// 🔒 v2.62.0 (사이트 v2.217.0): 개발자 가족 이름 · 생일 — 공개 저장소 · 사이트 파일에 두지 않고 스크립트 속성 「DEV_FAMILY」(JSON)에만
//   { "dev": { "name", "b": [년, 월, 일] }, "wife": { 같은 꼴 }, "son1": { "name", "grade", "no" },
//     "kids": [{ "name", "age", "y", "ord" }, …], "songs": { "f1": "이름", … } }   ← songs 는 family-songs.json 의 가족 곡 키 → 이름
//   · 부캉이 가족 답변(dev · wife · son1 · kids): 로그인한 보호자 · 운영진에게 bootstrap 으로 (일반 열람자 · 음악 듣기에는 안 보냄)
//   · 우리 가족 노래 이름(songs): 개발자 · 음악 듣기 전용 코드로 들어온 사람에게만 (action=famSongs)
//   · 속성이 비어 있으면 둘 다 안 보냄 → 사이트는 가족 답변 · 가족 노래 카드를 안 보여 줌
function devFamily() {
  try { var o = JSON.parse(PropertiesService.getScriptProperties().getProperty("DEV_FAMILY") || "null"); return o && typeof o === "object" ? o : null; } catch (e) { return null; }
}
function devFamPublic(role) {
  if (!canSeeBoard(role)) return null;
  var f = devFamily(); if (!f || !f.dev) return null;
  return { dev: f.dev, wife: f.wife || null, son1: f.son1 || null, kids: Array.isArray(f.kids) ? f.kids : [] };
}
function handleFamSongs(session) {
  if (!session || !(session.role === "dev" || session.music)) return json({ result: "error", message: "개발자만 볼 수 있어요." });
  var f = devFamily();
  return json({ result: "success", names: (f && f.songs && typeof f.songs === "object") ? f.songs : {} });
}
function musicTicketRole() { return "music" + musicVer(); }   // 확인표 아이디 「rmusicN」
function handleMusicCode(role, p) {
  if (role !== "dev") return json({ result: "error", message: "개발자만 바꿀 수 있어요." });
  var props = PropertiesService.getScriptProperties();
  var op = String(p.op || "get");
  if (op === "get") return json({ result: "success", on: !!musicCode() });
  var bump = function () { props.setProperty("MUSIC_VER", String((parseInt(musicVer(), 10) || 0) + 1)); };
  if (op === "off") { props.deleteProperty("MUSIC_CODE"); bump(); return json({ result: "success", on: false }); }
  if (op !== "set") return json({ result: "error", message: "알 수 없는 요청이에요." });
  var v = String(p.code || "").trim();
  if (v.length < 4 || v.length > 12 || /\s/.test(v)) return json({ result: "error", message: "코드는 띄어쓰기 없이 4~12자로 정해 주세요." });
  if (/^[0-9]+$/.test(v) && v.length >= 8) return json({ result: "error", message: "숫자만 8자리 넘게 쓰면 휴대폰 번호와 헷갈려요. 7자리까지로 정해 주세요." });
  var pws = getAdminPasswords(), taken = [devPassword(), pws.super, pws.sub, pws.general, pws.vsuper, pws.vgeneral, props.getProperty("GUEST_CODE") || ""];
  if (taken.indexOf(v) !== -1) return json({ result: "error", message: "다른 로그인에 쓰는 번호라 쓸 수 없어요. 다른 코드로 정해 주세요." });
  props.setProperty("MUSIC_CODE", v); bump();
  return json({ result: "success", on: true });
}
// 앱을 다시 열었는데 로그인 시간이 다 됐을 때: 음악 코드로 받은 기기 확인표가 아직 맞으면 코드 없이 다시 열어 줌
function handleMusicResume(p) {
  var tid = ""; try { tid = ticketId(p.ticket); } catch (e) {}
  if (!musicCode() || tid !== "r" + musicTicketRole()) return json({ result: "error", music: false, message: "음악 듣기 코드를 다시 넣어 주세요." });
  return issueSession("guest", "음악 듣기", [], { music: 1 });
}

// ==========================================================
// 🔐 세션 토큰 (로그인 후 서버가 발급 → CacheService 에 저장)
//   - 모든 읽기/쓰기는 이 토큰이 있어야 하고, 토큰에 담긴 역할(role)/자녀범위(scope)로 서버가 직접 권한을 검사한다.
//   - 토큰은 추측 불가능한 UUID. 만료되면 캐시에서 자동 삭제된다(최대 6시간).
// ==========================================================
function sessionCache() { return CacheService.getScriptCache(); }
function roleName(r) { return ({ dev: "개발자", super: "대표님", sub: "코치진", general: "총무님", vsuper: "부대표님", vgeneral: "부총무님", parent: "보호자", guest: "일반 열람자" })[r] || r; }
function roleTtl(r) { return ({ dev: 18000, super: 18000, sub: 18000, general: 18000, vsuper: 18000, vgeneral: 18000, parent: 18000, guest: 1800 })[r] || 600; } // 초 단위 (캐시 최대 21600=6h) · v2.18.0: 일반 10분 · 보호자 · 코치진 1시간 · 총무님 · 대표님 · 개발자 5시간
// v2.26.0: 일반 30분 · 보호자 · 코치진 · 총무님 · 대표님 · 개발자 5시간 (최대 한도) — 그 안에서는 사이트가 「10분 안 쓰면 잠금」(쓰는 동안 자동 연장)
function isAdminRole(r) { return r === "super" || r === "dev" || r === "sub" || r === "general"; }
function canEditScheduleRole(r) { return r === "super" || r === "dev" || r === "general"; }
// v2.27.0: 👥 부대표님 · 부총무님 — 비상연락망 보기 + 본인 비밀번호 변경만 (나머지는 보호자처럼: 일정 · 공지 · 구장 보기, 숨긴 정보는 안 보임)
function isContactOnlyRole(r) { return r === "vsuper" || r === "vgeneral"; }
function canSeeContactsRole(r) { return r === "super" || r === "dev" || r === "general" || isContactOnlyRole(r); }
function canChangePwRole(r) { return isAdminRole(r) || isContactOnlyRole(r); }

function issueSession(role, name, scope, extra) {
  var token = Utilities.getUuid();
  var ttl = (extra && extra.music) ? 21600 : roleTtl(role);   // 🎵 v2.53.0: 음악 듣기 전용은 6시간 (캐시 최대) · 다 되면 사이트가 기기 확인표로 조용히 다시 받음
  var obj = { role: role, name: name || roleName(role), scope: scope || [], exp: Date.now() + ttl * 1000 };
  if (extra && extra.music) { obj.music = 1; obj.mv = musicVer(); }   // 서버 안에서는 일반 열람자(guest)와 똑같이 막힘 — 코드를 바꾸거나 끄면 mv 가 달라져 바로 풀림
  if (extra && extra.rel) obj.rel = extra.rel;   // v2.11.0: 접속 알림에 「김OO 아버님」
  if (extra && extra.phone) obj.phone = String(extra.phone);   // v2.40.0: 수정할 때 등록 확인(노란 칸) 여부를 다시 보려고
  sessionCache().put("S_" + token, JSON.stringify(obj), ttl);
  var out = { result: "success", token: token, role: role, name: obj.name, scope: obj.scope, exp: obj.exp };
  if (extra) for (var k in extra) out[k] = extra[k];
  if (obj.music) { out.role = "music"; delete out.music; }   // 사이트에는 「음악 듣기 전용」이라고 알려 줌
  return json(out);
}
function resolveSession(token) {
  token = String(token || "");
  if (!token) return null;
  var raw = sessionCache().get("S_" + token);
  if (!raw) return null;
  try {
    var o = JSON.parse(raw); if (o.exp && Date.now() > o.exp) return null;
    if (o.music && (!musicCode() || String(o.mv) !== String(musicVer()))) { dropSession(token); return null; }   // 🎵 코드를 바꾸거나 껐으면 그 코드로 받은 로그인은 끝
    return o;
  } catch (e) { return null; }
}
function dropSession(token) { if (token) sessionCache().remove("S_" + String(token)); }

// ⚡ v2.13.0: 시트에서 읽은 결과를 캐시에 보관 (명단 · 졸업생 · 일정 · 구장 · 공지)
//   - v2.16.0: 보관 시간 1분 → 10분 (1분이 지나면 다음 사람이 시트를 다시 읽느라 서버에서만 4~6초 걸렸음 · 보관본이 있으면 1초 남짓)
//   - 앱에서 저장 · 삭제하면 바뀐 부분만 바로 비움 (DATA_DROP) · 시트 화면에서 칸을 직접 고쳐도 그 탭만 바로 비움 (아래 onEdit)
//   - 줄 넣기 · 지우기처럼 칸 값이 아닌 변경은 최대 10분 뒤에 보임
//   - 캐시 한 칸은 100KB 한도 → 3만 자씩 나눠 담고 「_n」 칸에 몇 조각인지 적음
//   - v2.20.0: 공지 조회수 · 읽은 사람 기능을 없앰 (조회수 칸 C_NVIEWS 도 없음)
var DATA_CACHE_TTL = 600;
var DATA_TTL = {};   // 칸마다 따로 정한 보관 시간 (초) — 없으면 DATA_CACHE_TTL
var DATA_KEYS = ["C_ROSTER", "C_GRADS", "C_EVENTS", "C_VENUES", "C_NOTICES", "C_OFFICERS", "C_DUTY"];   // v2.28.0: 📞 집행부 번호 (C_OFFICERS) · v2.31.0: 🧹 청소 당번 (C_DUTY)
var DATA_DROP = {   // (구장 이름을 바꿔 일정 장소까지 바뀌면 handleSaveVenue 가 일정 칸도 따로 비움)
  uploadPhoto: ["C_ROSTER", "C_GRADS"], deletePhoto: ["C_ROSTER", "C_GRADS"], updatePlayerInfo: ["C_ROSTER", "C_DUTY"], setHiddenSongs: ["C_ROSTER"], registerContact: ["C_ROSTER", "C_OFFICERS", "C_DUTY"],
  saveEvents: ["C_EVENTS"], deleteEvent: ["C_EVENTS"], saveVenue: ["C_VENUES"], deleteVenue: ["C_VENUES"],
  saveNotice: ["C_NOTICES"], deleteNotice: ["C_NOTICES"],
  saveGameRecord: ["C_EVENTS"]   // ⚾ v2.46.0: 일정의 「결과」 칸도 같이 바뀜
};
function cacheGetBig(key) {
  try {
    var c = sessionCache(), n = Number(c.get(key + "_n") || 0);
    if (!n) return null;
    var keys = [];
    for (var i = 0; i < n; i++) keys.push(key + "_" + i);
    var parts = c.getAll(keys) || {}, s = "";
    for (var j = 0; j < n; j++) { var p = parts[key + "_" + j]; if (p == null) return null; s += p; }
    return JSON.parse(s);
  } catch (e) { return null; }
}
function cachePutBig(key, obj, ttl) {
  try {
    var s = JSON.stringify(obj), size = 30000, n = Math.max(1, Math.ceil(s.length / size)), o = {};
    if (n > 30) return;
    for (var i = 0; i < n; i++) o[key + "_" + i] = s.substr(i * size, size);
    o[key + "_n"] = String(n);
    sessionCache().putAll(o, ttl);
  } catch (e) {}
}
// v2.16.0: 이번 요청에 필요한 보관본을 한꺼번에 꺼내 둠 (예전엔 칸마다 두 번씩 → 앱을 켤 때 캐시를 12번 물었음 → 이제 2번)
//   _dataMemo[k]: 꺼낸 값 · null 이면 「보관본 없음」(시트에서 읽어야 함) · 요청마다 doGet/doPost 맨 앞에서 비움
var _dataMemo = null;
function prefetchData(keys) {
  _dataMemo = _dataMemo || {};
  try {
    var c = sessionCache(), ns = c.getAll(keys.map(function (k) { return k + "_n"; })) || {}, want = [], plan = {};
    keys.forEach(function (k) {
      var n = Number(ns[k + "_n"] || 0);
      if (n > 0 && n <= 30) { plan[k] = n; for (var i = 0; i < n; i++) want.push(k + "_" + i); }
      else _dataMemo[k] = null;
    });
    var parts = want.length ? (c.getAll(want) || {}) : {};
    Object.keys(plan).forEach(function (k) {
      var s = "";
      for (var i = 0; i < plan[k]; i++) { var p = parts[k + "_" + i]; if (p == null) { s = null; break; } s += p; }
      try { _dataMemo[k] = s === null ? null : JSON.parse(s); } catch (e) { _dataMemo[k] = null; }
    });
  } catch (e) { _dataMemo = null; }
}
var _refreshed = null;   // 🔥 v2.42.0: 「늘 데워 두기」(keepWarm)가 도는 동안만 — 보관본을 안 보고 시트에서 새로 읽어 여기에 모음 (다 읽은 뒤 한꺼번에 보관)
function cachedData(key, producer) {
  var v;
  if (_refreshed) {
    if (Object.prototype.hasOwnProperty.call(_refreshed, key)) return _refreshed[key];
    v = producer();
    _refreshed[key] = v;
    return v;
  }
  if (_dataMemo && Object.prototype.hasOwnProperty.call(_dataMemo, key)) v = _dataMemo[key];   // 미리 꺼내 둔 것 (null = 없음 확인됨)
  else v = cacheGetBig(key);
  if (v !== null && v !== undefined) return v;
  v = producer();
  cachePutBig(key, v, DATA_TTL[key] || DATA_CACHE_TTL);
  if (_dataMemo) _dataMemo[key] = v;
  return v;
}
// v2.42.0: 비울 때마다 「D_EP」(비운 번호)를 바꿈 → keepWarm 이 읽는 사이에 누가 고쳤으면 옛 내용을 보관하지 않게
//          집행부 번호(C_OFFICERS)를 비우면 로그인용 연락처 색인(C_CONTACTS)도 같이 (둘 다 비상연락망 시트에서 나옴)
function dropDataCache(keys) {
  if (!keys || !keys.length) return;
  if (keys.indexOf("C_OFFICERS") !== -1 && keys.indexOf("C_CONTACTS") === -1) keys = keys.concat(["C_CONTACTS"]);
  if (_dataMemo) keys.forEach(function (k) { delete _dataMemo[k]; });
  if (_refreshed) keys.forEach(function (k) { delete _refreshed[k]; });
  try { var c = sessionCache(); c.removeAll(keys.map(function (k) { return k + "_n"; })); c.put("D_EP", String(Date.now()) + "." + Math.floor(Math.random() * 1e6), 21600); } catch (e) {}
}

// 🔥 v2.42.0: 늘 데워 두기 — 시간 예약(10분마다)이 부름. 명단 · 일정 · 공지 · 당번 · 연락처 색인을 시트에서 새로 읽어 25분짜리 보관본으로 바꿔 둠
//   → 「10분 동안 아무도 안 들어온 뒤 첫 사람」도 시트 읽기(4~6초)를 기다리지 않음. 보관본을 지우지 않고 덮어쓰므로 그 사이 들어온 요청은 옛 보관본을 그대로 씀
//   · 읽는 사이에 앱 저장 · 시트 직접 수정으로 보관본이 비워졌으면(D_EP 가 바뀜) 이번 것은 버림 (다음 요청이 새로 읽음)
//   · 새벽 1~5시는 쉼 (예약 실행 시간 아끼기) · 예약이 없으면 지금까지와 똑같이 동작 (10분 보관)
//   · 켜기: 스크립트 편집기 「트리거」에서 keepWarm 을 시간 기반 · 10분마다로 추가 (끄기: 그 트리거 삭제)
//     ※ 코드에서 예약을 만들지 않음 — ScriptApp 을 쓰면 새 권한 승인이 필요해져, 승인 전까지 운영 웹앱 전체가 멈출 수 있어서
var KEEP_WARM_TTL = 1500;   // 25분 (예약은 10분마다 → 한두 번 걸러도 안 식음)
var KEEP_WARM_KEYS = ["C_ROSTER", "C_GRADS", "C_OFFICERS", "C_CONTACTS", "C_EVENTS", "C_VENUES", "C_NOTICES", "C_DUTY", "C_POP"];
function keepWarm() {
  var hour = Number(Utilities.formatDate(new Date(), "Asia/Seoul", "H"));
  if (hour >= 1 && hour < 6) return { result: "skip" };
  var ss = SpreadsheetApp.getActiveSpreadsheet(), c = sessionCache(), ep0 = "";
  try { ep0 = c.get("D_EP") || ""; } catch (e0) {}
  _dataMemo = null; _refreshed = {};
  var got;
  try {
    try { readRosterRaw(ss); } catch (e1) {}
    try { readGradRaw(ss); } catch (e2) {}
    try { readOfficers(ss); } catch (e3) {}
    try { readContactIndex(ss); } catch (e4) {}
    try { readEvents(ss); } catch (e5) {}
    try { readVenues(ss); } catch (e6) {}
    try { readNotices(ss); } catch (e7) {}
    try { readDuty(ss); } catch (e8) {}
    try { songPopList(ss); } catch (e8b) {}   // 📊 v2.44.0: 인기곡
    got = _refreshed;
  } finally { _refreshed = null; }
  var ep1 = "";
  try { ep1 = c.get("D_EP") || ""; } catch (e9) {}
  if (ep0 !== ep1) return { result: "changed" };   // 읽는 사이에 바뀜 → 이번 것은 버림
  var n = 0;
  KEEP_WARM_KEYS.forEach(function (k) { if (got && got[k] !== null && got[k] !== undefined) { cachePutBig(k, got[k], KEEP_WARM_TTL); n++; } });
  return { result: "success", warmed: n };
}

// 🔥 v2.16.0: 로그인 화면에서 앱이 미리 부름 — 비번을 치는 동안 명단 · 일정 · 공지를 시트에서 읽어 보관만 함 (데이터는 안 돌려줌 · 이미 있으면 바로 끝)
//   v2.17.0: 6칸을 한 번에 읽으면 7초 넘게 걸려서(로그인이 그보다 빠르면 소용없음) 앱이 세 묶음(part)으로 나눠 동시에 부름 → 2~3초
//            읽는 동안은 「W_칸이름」 표시를 남겨, 그 사이 들어온 명단 요청이 같은 시트를 또 읽지 않고 기다렸다 씀 (waitForWarm)
var WARM_PARTS = { roster: ["C_ROSTER", "C_GRADS", "C_OFFICERS", "C_CONTACTS"], sched: ["C_EVENTS", "C_VENUES", "C_DUTY"], notice: ["C_NOTICES"] };

// 🔎 v2.19.0: 로그인 화면에서 먼저 하나만 물어봄 — 「어느 묶음이 비어 있나」만 캐시에서 한 번에 확인하고 바로 답함 (시트는 안 읽음)
//   앱은 비어 있는 묶음만 나눠서 미리 읽게 함 → 보관본이 다 있으면(사람이 많을 때 대부분) 요청 3개 → 1개
//   다른 사람이 이미 읽는 중인 묶음(W_ 표시)은 비어 있어도 빼서, 같은 시트를 여럿이 동시에 읽지 않게 함
var WARM_CHECK = { roster: ["C_ROSTER", "C_GRADS", "C_OFFICERS", "C_CONTACTS"], sched: ["C_EVENTS", "C_VENUES", "C_DUTY"], notice: ["C_NOTICES"] };
function warmCheck() {
  var keys = [];
  Object.keys(WARM_CHECK).forEach(function (p) { keys = keys.concat(WARM_CHECK[p]); });
  var got = {};
  try { got = sessionCache().getAll(keys.map(function (k) { return k + "_n"; }).concat(keys.map(function (k) { return "W_" + k; }))) || {}; } catch (e) {}
  var cold = Object.keys(WARM_CHECK).filter(function (p) {
    return WARM_CHECK[p].some(function (k) { return !got[k + "_n"] && !got["W_" + k]; });
  });
  return { result: "success", warmed: 0, cold: cold };
}
function warmData(ss, part) {
  var keys = WARM_PARTS[part] || DATA_KEYS;
  prefetchData(keys);
  var miss = keys.filter(function (k) { return !_dataMemo || _dataMemo[k] == null; });
  if (!miss.length) return { result: "success", warmed: 0 };
  var c = sessionCache(), flags = {};
  miss.forEach(function (k) { flags["W_" + k] = "1"; });
  try { c.putAll(flags, 30); } catch (e0) {}
  try {
    var has = function (k) { return miss.indexOf(k) !== -1; };
    if (has("C_ROSTER")) { try { readRosterRaw(ss); } catch (e1) {} }
    if (has("C_GRADS")) { try { readGradRaw(ss); } catch (e2) {} }
    if (has("C_EVENTS")) { try { readEvents(ss); } catch (e3) {} }
    if (has("C_VENUES")) { try { readVenues(ss); } catch (e4) {} }
    if (has("C_NOTICES")) { try { readNotices(ss); } catch (e5) {} }
    if (has("C_OFFICERS")) { try { readOfficers(ss); } catch (e7) {} }
    if (has("C_CONTACTS")) { try { readContactIndex(ss); } catch (e9) {} }   // 🔑 v2.42.0: 보호자 로그인용 연락처 색인
    if (has("C_DUTY")) { try { readDuty(ss); } catch (e8) {} }   // 🧹 v2.31.0
  } finally { try { c.removeAll(Object.keys(flags)); } catch (e6) {} }
  return { result: "success", warmed: miss.length };
}

// ⏳ v2.17.0: 미리 데우기가 지금 그 칸을 읽는 중이면(로그인을 빨리 한 경우) 같은 시트를 처음부터 또 읽지 말고
//   끝날 때까지 기다렸다가 그 결과를 씀 (최대 8초 · 0.25초마다 확인 · 미리 데우기가 없으면 바로 넘어감)
function waitForWarm(keys) {
  if (!_dataMemo) return;
  var miss = keys.filter(function (k) { return _dataMemo[k] == null; });
  if (!miss.length) return;
  try {
    var c = sessionCache();
    var flagKeys = miss.map(function (k) { return "W_" + k; });
    var f0 = c.getAll(flagKeys) || {};
    if (!flagKeys.some(function (fk) { return !!f0[fk]; })) return;
    var until = Date.now() + 8000;
    while (Date.now() < until) {
      Utilities.sleep(250);
      var got = c.getAll(miss.map(function (k) { return k + "_n"; }).concat(flagKeys)) || {};
      var waiting = miss.some(function (k) { return !got[k + "_n"] && !!got["W_" + k]; });
      if (!waiting) break;
    }
    miss.forEach(function (k) { delete _dataMemo[k]; });
    prefetchData(miss);
  } catch (e) {}
}

// ✏️ v2.16.0: 시트 화면에서 칸 내용을 직접 고치면 그 탭의 보관본을 바로 비움 → 앱에 바로 보임
//   (구글 시트가 알아서 부르는 함수 · 줄 넣기 · 지우기는 이 신호가 안 와서 최대 10분 뒤에 보임)
function onEdit(e) {
  try {
    var sh = e && e.range ? e.range.getSheet() : null;
    if (!sh) return;
    var name = sh.getName(), keys = [];
    if (String(sh.getSheetId()) === "1653839889") keys = ["C_ROSTER", "C_DUTY"];   // v2.31.0: 이름 · 학년이 바뀌면 청소 당번도
    else if (name === GRAD_ROSTER_SHEET) keys = ["C_GRADS"];
    else if (name === SCHEDULE_SHEET_NAME) keys = ["C_EVENTS"];
    else if (name === VENUE_SHEET_NAME) keys = ["C_VENUES"];
    else if (name === NOTICE_SHEET_NAME) keys = ["C_NOTICES"];
    else if (String(sh.getSheetId()) === "812608822") keys = ["C_OFFICERS", "C_DUTY"];   // v2.28.0: 비상연락망에서 번호를 고치면 집행부 단축 버튼도 바로 · v2.32.0: 청소 당번 가족(형제) 묶기도
    else if (name === DUTY_SHEET_NAME || String(sh.getSheetId()) === String(DUTY_SHEET_GID)) keys = ["C_DUTY"];   // 🧹 v2.31.0: 「당번」 탭
    if (keys.length) dropDataCache(keys);
  } catch (err) {}
}

// 📞 v2.28.0: 집행부 단축 버튼 — 헤더 유니폼 버튼 양옆 (왼쪽 대표님 · 부대표님 / 오른쪽 총무님 · 부총무님)
//   번호는 「학부모 비상연락망」 시트에서 선수 이름(없으면 배번) + 아버님 · 어머님 칸으로 찾음 → 시트 번호가 바뀌면 버튼도 따라감
//   보호자 · 관리자에게만 보냄 (일반 열람자에게는 안 보냄) · 집행부가 바뀌면 Script Properties 「OFFICERS」(JSON)로 덮어쓰기 가능
var OFFICERS_DEFAULT = [];   // 🔒 v2.217.0: 예전 기본값(집행부 자녀 이름)은 공개 저장소라 뺌 — 맡는 분은 관리 탭에서 저장(스크립트 속성 「OFFICERS」)
// v2.29.0: 대표님 · 개발자가 관리 탭에서 바꿈 → Script Properties 「OFFICERS」(맡는 분) · 「OFFICERS_AT」(언제 · 누가 · 어느 자리)
//   자리는 늘 넷 (대표님 · 부대표님 · 총무님 · 부총무님) · 비워 두면 그 버튼만 숨김
//   선수 이름이 맞아야 찾음 (같은 이름이 둘이면 배번으로 가림) — 졸업 등으로 이름이 없어지면 「못 찾음」 (배번만으로는 안 찾음: 새 선수가 같은 번호를 받을 수 있어서)
var OFFICER_SLOTS = [["super", "대표님"], ["vsuper", "부대표님"], ["general", "총무님"], ["vgeneral", "부총무님"]];
var OFFICER_RELS = ["아버님", "어머님", "기타"];
function officerConfig() {
  var list = OFFICERS_DEFAULT;
  try { var raw = PropertiesService.getScriptProperties().getProperty("OFFICERS"); if (raw) { var o = JSON.parse(raw); if (Array.isArray(o) && o.length) list = o; } } catch (e) {}
  var byKey = {};
  list.forEach(function (o) { if (o && o.key) byKey[o.key] = o; });
  return OFFICER_SLOTS.map(function (sl) {
    var o = byKey[sl[0]] || { empty: true };
    var empty = !!o.empty || !o.player;
    return { key: sl[0], label: sl[1], player: empty ? "" : String(o.player), no: empty ? 0 : (Number(o.no) || 0), rel: empty ? "" : String(o.rel || ""), empty: empty };
  });
}
function fmtPhone(d) {
  d = String(d || "").replace(/[^0-9]/g, "");
  if (/^1[0-9]{9}$/.test(d)) d = "0" + d;   // 시트가 숫자로 저장해 앞 0이 빠진 경우
  if (d.length === 11) return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7);
  if (d.length === 10) return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
  return d;
}
function okPhone(p) { return String(p || "").replace(/[^0-9]/g, "").length >= 9; }
function officerSheetData(ss) {
  var cSheet = getContactSheet(ss);
  if (!cSheet) return null;
  var v = cSheet.getDataRange().getValues();
  var H = v[0].map(function (h) { return String(h).trim(); });
  return { v: v, noCol: findColIdx(H, ["배번", "등번호", "번호"]), nameCol: findColIdx(H, ["선수이름", "이름", "선수명"]), gradeCol: findColIdx(H, ["학년", "구분"]),
           rel: { "아버님": findColIdx(H, ["아버님", "아버지"]), "어머님": findColIdx(H, ["어머님", "어머니"]), "기타": findColIdx(H, ["기타연락처", "기타", "추가연락처"]) } };
}
function officerRow(d, o) {
  var v = d.v, name = String(o.player || "").trim(), no = Number(o.no) || 0, i;
  if (!name || d.nameCol === -1) return -1;
  var nm = function (r) { return String(v[r][d.nameCol] || "").trim() === name; };
  var nb = function (r) { return d.noCol !== -1 && no > 0 && (parseInt(v[r][d.noCol], 10) || 0) === no; };
  for (i = 1; i < v.length; i++) if (nm(i) && nb(i)) return i;   // 이름 + 배번
  for (i = 1; i < v.length; i++) if (nm(i)) return i;            // 이름만
  return -1;
}
function officerPhone(d, o) {
  if (!d || !o || o.empty) return "";
  var col = d.rel[o.rel]; if (col === undefined || col === -1) return "";
  var row = officerRow(d, o); if (row === -1) return "";
  var p = fmtPhone(d.v[row][col]);
  return okPhone(p) ? p : "";
}
function readOfficers(ss) {
  return cachedData("C_OFFICERS", function () {
    var d = officerSheetData(ss);
    if (!d) return [];
    var out = [];
    officerConfig().forEach(function (o) { var ph = officerPhone(d, o); if (ph) out.push({ key: o.key, label: o.label, phone: ph }); });
    return out;
  });
}
// 관리 탭 화면용 (대표님 · 개발자만): 자리 넷의 상태 + 고를 수 있는 선수 · 보호자 번호 + 마지막 변경
function officerAdminView(ss) {
  var d = officerSheetData(ss);
  var slots = officerConfig().map(function (o) {
    var ph = d ? officerPhone(d, o) : "";
    return { key: o.key, label: o.label, player: o.player, no: o.no, rel: o.rel, phone: ph, status: o.empty ? "empty" : (ph ? "ok" : "missing") };
  });
  var cand = [];
  if (d && d.nameCol !== -1) for (var i = 1; i < d.v.length; i++) {
    var name = String(d.v[i][d.nameCol] || "").trim(); if (!name) continue;
    var phones = {};
    OFFICER_RELS.forEach(function (r) { var c = d.rel[r]; if (c !== undefined && c !== -1) { var p = fmtPhone(d.v[i][c]); if (okPhone(p)) phones[r] = p; } });
    cand.push({ no: d.noCol !== -1 ? (parseInt(d.v[i][d.noCol], 10) || 0) : 0, name: name, grade: d.gradeCol !== -1 ? String(d.v[i][d.gradeCol] || "").trim() : "", phones: phones });
  }
  var at = null;
  try { at = JSON.parse(PropertiesService.getScriptProperties().getProperty("OFFICERS_AT") || "null"); } catch (e) {}
  return { result: "success", slots: slots, candidates: cand, changed: at };
}
function saveOfficer(ss, session, p) {
  var key = String(p.slot || ""), slot = null;
  OFFICER_SLOTS.forEach(function (sl) { if (sl[0] === key) slot = sl; });
  if (!slot) return { result: "error", message: "바꿀 자리를 모르겠어요." };
  var next;
  if (String(p.empty || "") === "1") next = { key: key, label: slot[1], empty: true };
  else {
    var rel = String(p.rel || "");
    if (OFFICER_RELS.indexOf(rel) === -1) return { result: "error", message: "아버님 · 어머님 · 기타 중에서 골라 주세요." };
    var player = cleanText(p.player, 30), no = parseInt(p.no, 10) || 0;
    if (!player) return { result: "error", message: "선수를 골라 주세요." };
    next = { key: key, label: slot[1], player: player, no: no, rel: rel };
    if (!officerPhone(officerSheetData(ss), next)) return { result: "error", message: "비상연락망에서 그 분 번호를 못 찾았어요. 시트에 번호가 있는지 확인해 주세요." };
  }
  var out = officerConfig().map(function (o) {
    if (o.key === key) return next;
    return o.empty ? { key: o.key, label: o.label, empty: true } : { key: o.key, label: o.label, player: o.player, no: o.no, rel: o.rel };
  });
  var props = PropertiesService.getScriptProperties();
  props.setProperty("OFFICERS", JSON.stringify(out));
  props.setProperty("OFFICERS_AT", JSON.stringify({ at: Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm"), by: roleName(session.role), slot: slot[1] }));
  dropDataCache(["C_OFFICERS"]);
  dropJoinInfo();   // 🌐 v2.52.0: 모집 페이지 「학부모 대표」 번호도 바로
  var view = officerAdminView(ss);
  view.officers = readOfficers(ss);
  return view;
}

// 🌐 v2.52.0: 신입 모집 공개 페이지(/join/) 연락처 · 연도 — 하코 11-28
//   · 학부모 대표 = 집행부 「대표님」 자리 번호 그대로 (인수인계 때 그 자리만 바꾸면 모집 페이지도 따라감)
//   · 감독님 번호 · 연도 바뀌는 달(cut: 이 달부터 「다음 해」 신입 모집) = Script Properties 「JOIN_CFG」 (대표님 · 개발자가 관리 탭에서)
//   · joinInfo 는 로그인 없이 부름 → 모집 페이지에 이미 공개된 두 번호 + 기준 달만 보냄 (10분 보관본)
var JOIN_DEFAULT = { coach: "010-3835-3052", cut: 11 };
var JOIN_CACHE_KEY = "JOIN_INFO_V1";
function joinCfg() {
  var c = { coach: JOIN_DEFAULT.coach, cut: JOIN_DEFAULT.cut, at: null };
  try {
    var raw = PropertiesService.getScriptProperties().getProperty("JOIN_CFG");
    if (raw) {
      var o = JSON.parse(raw);
      if (o && okPhone(o.coach)) c.coach = fmtPhone(o.coach);
      var n = parseInt(o && o.cut, 10); if (n >= 1 && n <= 12) c.cut = n;
      if (o && o.at) c.at = { at: o.at, by: o.by || "" };
    }
  } catch (e) {}
  return c;
}
function joinRepPhone(ss) {
  var rep = "";
  try { (readOfficers(ss) || []).forEach(function (o) { if (o.key === "super" && o.phone) rep = o.phone; }); } catch (e) {}
  return rep;
}
function joinInfo(ss) {
  var ch = null;
  try { ch = CacheService.getScriptCache(); var h = ch.get(JOIN_CACHE_KEY); if (h) return JSON.parse(h); } catch (e) {}
  var c = joinCfg();
  var out = { result: "success", coach: c.coach, rep: joinRepPhone(ss), cut: c.cut };
  try { if (ch) ch.put(JOIN_CACHE_KEY, JSON.stringify(out), 600); } catch (e2) {}
  return out;
}
// 🩺 v2.77.0 (D1-21): 배포 점검 창구 — 하코 12-19 「배포 뒤 Claude 도 볼 수 있게」. 비밀번호 대신 개인정보 없는 숫자만 돌려줌
//   · 서버 버전 · 명단 선수 수(노출 / 전체) · 「이전배번」 칸 있는지 · 옛 배번 적힌 선수 수 · 주요 탭 줄 수 · 스크립트 속성 「있는지」만(값은 절대 안 보냄)
//   · 10분에 30번까지 (rateOk) · 시트 · 속성 쓰기 없음
var SERVER_VERSION = "v2.83.0";   // ★ 첫 줄 버전 주석을 올릴 때 이것도 같이 올리기 (deployCheck 가 보여 줌)
function getDeployCheckOn() { return PropertiesService.getScriptProperties().getProperty("DEPLOY_CHECK") !== "false"; }   // 기본 켜짐
function setDeployCheckOn(on) { PropertiesService.getScriptProperties().setProperty("DEPLOY_CHECK", on ? "true" : "false"); }
function deployCheck(ss) {
  var out = { result: "success", version: SERVER_VERSION, at: Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss") };
  try {
    var raw = readRosterRaw(ss), vis = 0, withPrev = 0;
    raw.forEach(function (r) { if (r.visible !== false) vis++; if (r.prev && r.prev.length) withPrev++; });
    out.roster = { total: raw.length, visible: vis, withPrev: withPrev };
  } catch (e) { out.roster = { error: true }; }
  try {   // v2.77.1: 실제 명단 탭(gid로 찾음)의 머리줄에서 「이전배번」 칸 찾기
    var rs = getRosterSheet(ss), H = rs.getRange(1, 1, 1, rs.getLastColumn()).getValues()[0];
    out.prevCol = findColIdx(H, PREV_NO_COLS) !== -1;
  } catch (e2) { out.prevCol = null; }
  var tabs = {}, cnt = function (t) { return t ? Math.max(0, t.getLastRow() - 1) : -1; };   // 시트를 새로 만들지 않고 읽기만
  try { tabs["선수정보"] = cnt(getRosterSheet(ss)); } catch (e3) { tabs["선수정보"] = null; }
  try { tabs["비상연락망"] = cnt(getContactSheet(ss)); } catch (e3) { tabs["비상연락망"] = null; }
  [["일정", SCHEDULE_SHEET_NAME], ["공지", NOTICE_SHEET_NAME], ["경기기록", GAMEREC_SHEET_NAME], ["경기기록 이전판", GAMEREC_OLD_SHEET]].forEach(function (x) {
    try { tabs[x[0]] = cnt(ss.getSheetByName(x[1])); } catch (e3) { tabs[x[0]] = null; }
  });
  out.tabs = tabs;   // -1 = 탭 없음
  try {
    var pr = PropertiesService.getScriptProperties();
    out.props = {};
    ["API_KEY", "GUEST_CODE", "ADMIN_PW_DEV", "DEV_FAMILY"].forEach(function (k) { out.props[k] = !!pr.getProperty(k); });   // 있는지만
  } catch (e4) {}
  return out;
}
function dropJoinInfo() { try { CacheService.getScriptCache().remove(JOIN_CACHE_KEY); } catch (e) {} }
function joinAdminView(ss) {
  var c = joinCfg(), sup = null;
  try { officerConfig().forEach(function (o) { if (o.key === "super") sup = o; }); } catch (e) {}
  return { result: "success", coach: c.coach, cut: c.cut, rep: joinRepPhone(ss), repWho: sup && !sup.empty ? (sup.player + " " + sup.rel) : "", changed: c.at };
}
function saveJoinCfg(ss, session, p) {
  var coach = fmtPhone(p.coach), cut = parseInt(p.cut, 10);
  if (!/^01[016789]-\d{3,4}-\d{4}$/.test(coach)) return { result: "error", message: "감독님 휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)" };
  if (!(cut >= 1 && cut <= 12)) return { result: "error", message: "연도가 바뀌는 달을 골라 주세요." };
  PropertiesService.getScriptProperties().setProperty("JOIN_CFG", JSON.stringify({ coach: coach, cut: cut, at: Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm"), by: roleName(session.role) }));
  dropJoinInfo();
  return joinAdminView(ss);
}

// 토큰의 자녀범위(scope)에 해당 선수가 있는지 (대표/개발자는 항상 true)
function scopeHasPlayer(session, no, name) {
  if (!session) return false;
  if (session.role === "super" || session.role === "dev") return true;
  var list = session.scope || [];
  no = canonNo(no, name);   // 🔢 v2.76.0: 옛 배번 기록도 우리 아이로
  for (var i = 0; i < list.length; i++) {
    var c = list[i], cn = canonNo(c.no, c.name || name);
    if (no > 0 && cn > 0) { if (cn === no && !(name && c.name && rollNm(c.name) !== rollNm(name) && isGradKid(cn, c.name))) return true; }   // 🎓 v2.81.0: 졸업한 아이 번호를 받은 신입은 졸업생 보호자의 우리 아이가 아님
    else if (name && String(c.name) === String(name)) return true;
  }
  return false;
}

// 🎓 v2.81.0 (D44-01): 「졸업생 명단」 탭에 이 배번 + 이름이 있는지 (명단 보관본 · 한 번 실행하는 동안 기억)
var _gradKeys = null;
function isGradKid(no, name) {
  if (!_gradKeys) { _gradKeys = {}; try { readGradRaw(SpreadsheetApp.getActiveSpreadsheet()).forEach(function (g) { _gradKeys[(parseInt(g.no, 10) || 0) + "|" + rollNm(g.name)] = 1; }); } catch (e) {} }
  return !!_gradKeys[(parseInt(no, 10) || 0) + "|" + rollNm(name)];
}

// v2.75.0: 배번과 이름이 모두 같은 우리 아이인지 (명단에 없는 졸업생 기록용 — 배번만 같은 새 선수 가족에게 안 보이게)
function scopeHasKidExact(session, no, name) {
  if (!session) return false;
  if (session.role === "super" || session.role === "dev") return true;
  return (session.scope || []).some(function (c) { return rollSame({ no: parseInt(c.no, 10) || 0, name: String(c.name || "") }, no, name); });
}

// 간단 레이트리밋 (bucket 기준 windowSec 안에 max 회 초과 시 false)
function rateOk(bucket, max, windowSec) {
  try {
    var c = sessionCache(), k = "R_" + bucket;
    var n = Number(c.get(k) || 0) + 1;
    c.put(k, String(n), windowSec);
    return n <= max;
  } catch (e) { return true; }
}

// ==========================================================
// 🔐 로그인 (관리자 비번 / 개발자 비번 / 익명코드 / 학부모 휴대폰)
//   - 비번은 서버(Script Properties)에만 있고, 성공해야만 토큰을 돌려준다.
//   - 휴대폰 로그인: 최소 8자리 + 뒷자리 일치. (끝 4자리 추측 로그인 차단)
//   - 기기(clientId · 기기 확인표) 기준 + 전체 실패 기준(v2.40.0 보호 모드)으로 비번/번호 대입을 막는다.
// ==========================================================
// 로그인 "실패" 횟수 제한: 같은 기기에서 첫 실패 후 10분 안에 10번 틀리면 남은 시간 동안 잠금.
//   - 성공한 로그인은 횟수에 안 들어가고, 성공하면 바로 초기화된다.
//   - 잠금은 첫 실패 시점부터 정확히 10분 뒤 자동 해제 (계속 눌러도 시간이 늘어나지 않음).
var LOGIN_FAIL_MAX = 10, LOGIN_FAIL_WINDOW = 600;
// 🔒 v2.40.0: 기기 번호(clientId)는 앱이 보내는 값이라 바꿔 가며 시도하면 위 제한을 피할 수 있음 → 기기와 상관없이 「전체」 실패로 막음
//   - 10분 동안 전체 실패가 40번이 되면 「보호 모드」 3시간: 처음 보는 기기는 비밀번호 · 휴대폰 번호를 아예 확인하지 않음 (시트도 안 읽음)
//   - 전에 로그인에 성공한 기기는 「기기 확인표」(서버 서명, 180일)를 갖고 있어 보호 모드에서도 그대로 로그인 — 학부모 · 집행부는 평소처럼
//     (확인표마다 10분 10번 실패 제한 · 기기 번호를 바꿔도 확인표는 하나라 소용없음)
//   - 일반 열람(손님) 코드는 구글 플레이 심사에도 쓰여 보호 모드에서도 그대로 (확인표는 안 줌)
//   - 예전(v2.38.0)의 「전체 60번이면 비밀번호만 멈추고 휴대폰 번호는 계속 확인」은 휴대폰 번호를 끝없이 대입할 수 있어 바꿈
var LOGIN_GFAIL_MAX = 40, LOGIN_GUARD_SEC = 10800, LOGIN_TICKET_DAYS = 180;
function loginGlobalState() {
  try { var o = JSON.parse(sessionCache().get("LFG") || "null"); if (o && Date.now() < o.until) return o; } catch (e) {}
  return null;
}
function loginGlobalAdd() {
  try {
    var o = loginGlobalState() || { n: 0, until: Date.now() + LOGIN_FAIL_WINDOW * 1000 };
    o.n++;
    sessionCache().put("LFG", JSON.stringify(o), Math.max(1, Math.ceil((o.until - Date.now()) / 1000)));
    if (o.n >= LOGIN_GFAIL_MAX && !loginGuardUntil()) sessionCache().put("LGUARD", String(Date.now() + LOGIN_GUARD_SEC * 1000), LOGIN_GUARD_SEC);
  } catch (e) {}
}
function loginGuardUntil() {
  try { var t = Number(sessionCache().get("LGUARD") || 0); return (t && Date.now() < t) ? t : 0; } catch (e) { return 0; }
}

// 🎫 기기 확인표: "아이디.만료.서명" — 서명 열쇠는 스크립트 속성 LOGIN_TICKET_KEY (없으면 처음 한 번 자동으로 만듦 · 공개 코드에 없음)
//   아이디는 보호자면 휴대폰 번호를 섞은 값(번호 자체는 안 들어감), 관리자면 역할 이름
function ticketKey() {
  var props = PropertiesService.getScriptProperties();
  var k = props.getProperty("LOGIN_TICKET_KEY");
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); props.setProperty("LOGIN_TICKET_KEY", k); }
  return k;
}
function b64url(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ""); }
function ticketSign(body) { return b64url(Utilities.computeHmacSha256Signature(body, ticketKey())).slice(0, 32); }
function makeTicket(role, phone) {
  var id = role === "parent" ? "p" + b64url(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, "dy-ph-" + String(phone || ""))).slice(0, 12) : "r" + role;
  var body = id + "." + (Date.now() + LOGIN_TICKET_DAYS * 86400000).toString(36);
  return body + "." + ticketSign(body);
}
function ticketId(t) {   // 맞는 확인표면 아이디, 아니면 ""
  var m = String(t || "").match(/^([A-Za-z0-9_-]{2,20})\.([0-9a-z]{6,12})\.([A-Za-z0-9_-]{32})$/);
  if (!m || parseInt(m[2], 36) < Date.now()) return "";
  return ticketSign(m[1] + "." + m[2]) === m[3] ? m[1] : "";
}

function loginFailState(clientId) {
  try { var o = JSON.parse(sessionCache().get("LF2_" + clientId) || "null"); if (o && Date.now() < o.until) return o; } catch (e) {}
  return null;
}
function loginFailAdd(clientId) {
  var o = loginFailState(clientId) || { n: 0, until: Date.now() + LOGIN_FAIL_WINDOW * 1000 };
  o.n++;
  var left = Math.max(1, Math.ceil((o.until - Date.now()) / 1000));
  sessionCache().put("LF2_" + clientId, JSON.stringify(o), left);
}
function loginFailClear(clientId) { sessionCache().remove("LF2_" + clientId); }

function handleLogin(ss, data) {
  var clientId = cleanText(data.clientId, 40) || "-";
  var tid = "";
  try { tid = ticketId(data.ticket); } catch (eT) {}
  var failKey = tid ? "T_" + tid : clientId;   // 확인표가 있으면 확인표 단위로, 없으면 기기 번호 단위로 셈
  var fs = loginFailState(failKey);
  if (fs && fs.n >= LOGIN_FAIL_MAX) {
    var mins = Math.max(1, Math.ceil((fs.until - Date.now()) / 60000));
    return json({ result: "error", locked: true, message: "로그인을 " + LOGIN_FAIL_MAX + "번 틀려 잠시 잠겼습니다. 약 " + mins + "분 뒤 다시 시도해 주세요." });
  }
  var guard = loginGuardUntil();
  if (guard && !tid) {
    var props0 = PropertiesService.getScriptProperties();
    var gc0 = props0.getProperty("GUEST_CODE") || "";   // 🔒 v2.217.0: 손님 코드는 스크립트 속성에만 (비어 있으면 손님 로그인 꺼짐)
    if (gc0 && String(data.code || "").trim() === gc0) return issueSession("guest", "일반 열람자", []);
    var gm = Math.max(1, Math.ceil((guard - Date.now()) / 60000));
    return json({ result: "error", locked: true, message: "잘못된 로그인 시도가 많아 처음 로그인하는 기기는 약 " + (gm >= 60 ? Math.ceil(gm / 60) + "시간" : gm + "분") + " 동안 막아 두었어요. 전에 이 기기로 로그인했다면 그대로 됩니다. 급하면 대표님 · 총무님께 문의해 주세요." });
  }
  var res = handleLoginInner(ss, data);
  try {
    var body = JSON.parse(res.getContent ? res.getContent() : JSON.stringify(res));
    if (body && body.result === "success") {
      loginFailClear(failKey);
      if (body.role !== "guest") {   // 🎫 성공한 기기에 확인표 (일반 열람자 제외)
        body.ticket = makeTicket(body.role === "music" ? musicTicketRole() : body.role, body.phone);   // 🎵 음악 코드는 「rmusicN」
        return json(body);
      }
    } else if (!body.grad) {
      loginFailAdd(failKey);
      loginGlobalAdd();
    }
  } catch (e) {}
  return res;
}

function handleLoginInner(ss, data) {
  var code = String(data.code || "").trim();
  if (!code) return json({ result: "error", message: "입력값이 없습니다." });

  var props = PropertiesService.getScriptProperties();
  var pws = getAdminPasswords();
  var devPw = devPassword();   // 🔒 v2.38.0: 개발자는 스크립트 속성 ADMIN_PW_DEV 만 (날짜 코드 없음)

  var role = null;
  if (devPw && code === devPw) role = "dev";
  else if (pws.super && code === pws.super) role = "super";
  else if (pws.sub && code === pws.sub) role = "sub";
  else if (pws.general && code === pws.general) role = "general";
  else if (pws.vsuper && code === pws.vsuper) role = "vsuper";       // v2.27.0: 부대표님
  else if (pws.vgeneral && code === pws.vgeneral) role = "vgeneral"; // v2.27.0: 부총무님
  if (role) return issueSession(role, roleName(role), []);

  var mCode = musicCode();
  if (mCode && code === mCode) return issueSession("guest", "음악 듣기", [], { music: 1 });   // 🎵 v2.53.0

  var guestCode = props.getProperty("GUEST_CODE") || "";   // 🔒 v2.217.0: 기본값 없음 — 스크립트 속성 GUEST_CODE 에만 (MUSIC_CODE 와 같은 방식)
  if (guestCode && code === guestCode) return issueSession("guest", "일반 열람자", []);

  var digits = code.replace(/[^0-9]/g, "");
  if (digits.length >= 8) {
    var m = matchParents(ss, digits);
    if (m) return issueSession("parent", m.name, m.scope, { phone: m.phone, rel: m.role });   // v2.11.0: rel = 아버님 · 어머님 · 기타 · 학생
    if (isGradParentPhone(ss, digits)) return json({ result: "error", grad: true, message: "🎓 졸업한 선수의 보호자 번호예요. 졸업 처리가 끝나 더 이상 들어올 수 없어요. 그동안 함께해 주셔서 고마워요!" });   // v2.9.0
  }
  return json({ result: "error", message: "등록된 휴대폰 번호 또는 비밀번호가 아닙니다." });
}

// 🔑 v2.42.0: 보호자 로그인용 연락처 색인 — 비상연락망 시트를 로그인할 때마다 통째로 두 번(값 · 배경색) 읽던 것을 보관본으로
//   한 줄 = [시트 줄, 배번, 선수이름, 관계, 번호(숫자만), 노란 칸이면 1] · 시트 순서 그대로 (줄 → 아버님 · 어머님 · 기타 · 학생 순)
//   비상연락망을 앱(최초 등록 · 새 학년도) · 시트에서 고치면 바로 비움 (dropDataCache: C_OFFICERS 와 같이)
//   배경색만 지운 것(관리자 확인)은 신호가 안 와서 최대 10분 뒤에 반영 — 그 사이에도 사진 · 정보 수정은 contactPending 이 시트를 직접 보고 판단
function readContactIndex(ss) {
  return cachedData("C_CONTACTS", function () {
    var cSheet = getContactSheet(ss);
    if (!cSheet) return [];
    var rg = cSheet.getDataRange(), v = rg.getValues(), bg = null;
    try { bg = rg.getBackgrounds(); } catch (eBg) {}
    var H = v[0].map(function (h) { return String(h).trim(); });
    var noCol = findColIdx(H, ["배번", "등번호", "번호"]);
    var nameCol = findColIdx(H, ["선수이름", "이름", "선수명"]);
    var cols = [[findColIdx(H, ["아버님", "아버지"]), "아버님"], [findColIdx(H, ["어머님", "어머니"]), "어머님"],
                [findColIdx(H, ["기타연락처", "기타", "추가연락처"]), "기타"], [findColIdx(H, ["학생연락처", "선수연락처"]), "학생"]];
    var out = [];
    for (var i = 1; i < v.length; i++) {
      for (var j = 0; j < cols.length; j++) {
        var col = cols[j][0]; if (col === -1) continue;
        var d = String(v[i][col] || "").replace(/[^0-9]/g, "");
        if (d && d.length >= 8) out.push([i, noCol !== -1 ? (parseInt(v[i][noCol], 10) || 0) : 0, nameCol !== -1 ? String(v[i][nameCol] || "").trim() : "", cols[j][1], d, (bg && isPendingBg(bg[i] && bg[i][col])) ? 1 : 0]);
      }
    }
    return out;
  });
}
// 휴대폰 뒷자리로 비상연락망에서 학부모(및 형제자매) 찾기 — 한 줄에서는 먼저 맞는 칸 하나만 (v2.42.0: 색인에서 찾음 · 결과는 예전과 같음)
function matchParents(ss, digits) {
  var idx = readContactIndex(ss) || [];
  var matches = [], lastRow = -1;
  for (var k = 0; k < idx.length; k++) {
    var e = idx[k];
    if (e[0] === lastRow) continue;
    if (e[4].slice(-digits.length) === digits) { matches.push({ no: e[1], name: e[2], role: e[3], phone: e[4], pending: !!e[5] }); lastRow = e[0]; }
  }
  if (!matches.length) return null;
  var primary = matches[0];
  var sibs = matches.filter(function (m) { return m.phone === primary.phone; });
  // 🔒 v2.40.0: 웹으로 처음 등록해 아직 노란 칸(관리자 확인 전)인 자녀는 pending — 보기는 되지만 사진 · 정보 수정은 막음
  return { name: sibs.map(function (s) { return s.name; }).join("·"), role: primary.role, phone: primary.phone,
           scope: sibs.map(function (s) { var o = { no: s.no, name: s.name }; if (s.pending) o.pending = true; return o; }) };
}

// 🟨 v2.40.0: 최초 등록 미확인 표시 = 노란 배경(#fef9c3, handleRegisterContact 가 칠함) — 관리자가 배경색을 지우면 확인된 것
var PENDING_BG = "#fef9c3";
function isPendingBg(c) { return String(c || "").toLowerCase() === PENDING_BG; }
// 지금 시트 기준으로 그 보호자 번호가 그 선수 줄에서 아직 노란 칸인지 (수정할 때만 읽음 · 번호를 못 찾으면 막음)
//   phone 이 없으면(v2.40.0 전에 받은 로그인) 그 선수 줄에 노란 칸이 하나라도 있으면 막음
function contactPending(ss, phone, no, name) {
  phone = String(phone || "").replace(/[^0-9]/g, "");
  var cSheet = getContactSheet(ss);
  if (!cSheet) return true;
  var rg = cSheet.getDataRange(), v = rg.getValues(), bg = rg.getBackgrounds();
  var H = v[0].map(function (h) { return String(h).trim(); });
  var noCol = findColIdx(H, ["배번", "등번호", "번호"]);
  var nameCol = findColIdx(H, ["선수이름", "이름", "선수명"]);
  var cols = [findColIdx(H, ["아버님", "아버지"]), findColIdx(H, ["어머님", "어머니"]), findColIdx(H, ["기타연락처", "기타", "추가연락처"]), findColIdx(H, ["학생연락처", "선수연락처"])];
  for (var i = 1; i < v.length; i++) {
    var rNo = noCol !== -1 ? (parseInt(v[i][noCol], 10) || 0) : 0;
    var rName = nameCol !== -1 ? String(v[i][nameCol] || "").trim() : "";
    if (!((no > 0 && rNo > 0) ? rNo === no : rName === name)) continue;
    for (var j = 0; j < cols.length; j++) {
      if (cols[j] === -1) continue;
      var d = String(v[i][cols[j]] || "").replace(/[^0-9]/g, "");
      if (!phone) { if (d && isPendingBg(bg[i][cols[j]])) return true; continue; }
      if (d && d === phone) return isPendingBg(bg[i][cols[j]]);
    }
    if (!phone) return false;
  }
  return true;
}

// 역할에 맞게 걸러낸 선수 명단 (비공개 항목/숨김 선수/비공개 사진 서버에서 차단)
// ⚡ v2.13.0: 명단 시트를 읽고 정리한 결과(누가 보든 같은 부분)는 캐시 → 역할 · 자녀범위에 맞게 거르는 것만 매번
function readRosterRaw(ss) {
  return cachedData("C_ROSTER", function () {
    var pSheet = getRosterSheet(ss);
    var vals = pSheet.getDataRange().getValues();
    var H = vals[0];
    var c = {
      seq: findColIdx(H, ["순번"]), no: findColIdx(H, ["배번", "등번호", "번호"]), name: findColIdx(H, ["이름", "선수이름", "성명", "지도자명"]),
      grade: findColIdx(H, ["구분", "학년", "직책"]), pos: findColIdx(H, ["포지션", "역할"]), bt: findColIdx(H, ["투타", "투/타"]),
      birth: findColIdx(H, ["생년월일", "생일"]), height: findColIdx(H, ["키", "신장"]), weight: findColIdx(H, ["몸무게", "체중"]),
      visible: findColIdx(H, ["노출여부"]), photo: findColIdx(H, ["사진공개", "사진노출"]), birthOpen: findColIdx(H, ["생년월일공개", "생일공개"]),
      heightOpen: findColIdx(H, ["키공개"]), weightOpen: findColIdx(H, ["몸무게공개"]), link: findColIdx(H, ["사진링크", "드라이브사진", "사진URL"]),
      songs: findColIdx(H, [SONG_HIDE_COL]),   // 🔒 v2.43.0: 보호자가 모든 분 목록에서 숨긴 주제곡 (칸이 없으면 빈 목록)
      prev: findColIdx(H, PREV_NO_COLS)   // 🔢 v2.76.0: 예전에 달았던 배번 (칸이 없으면 빈 목록)
    };
    var g = function (row, idx, fb) { var t = idx !== -1 ? idx : fb; return (t !== undefined && t < row.length) ? String(row[t] || "").trim() : ""; };
    var off = function (val) { val = String(val || "").toUpperCase().trim(); return val === "OFF" || val === "비공개"; };
    var out = [];
    for (var i = 1; i < vals.length; i++) {
      var row = vals[i];
      var name = g(row, c.name, 2); if (!name) continue;
      var no = parseInt(g(row, c.no, 1), 10); no = (!isNaN(no) && no > 0) ? no : 0;
      var birthIdx = c.birth !== -1 ? c.birth : 6;
      var birthCell = birthIdx < row.length ? row[birthIdx] : "";
      var birth = (birthCell && typeof birthCell.getFullYear === "function") ? Utilities.formatDate(birthCell, "Asia/Seoul", "yyyy-MM-dd") : String(birthCell || "").trim();
      out.push({ id: parseInt(g(row, c.seq, 0), 10) || i, no: no, name: name, grade: g(row, c.grade, 3), pos: g(row, c.pos, 4) || "-",
                 bt: g(row, c.bt, 5) || "-", birth: birth, height: g(row, c.height, 7), weight: g(row, c.weight, 8),
                 visible: g(row, c.visible, 9).toUpperCase() !== "OFF",
                 hidePhoto: off(g(row, c.photo, 10)), hideBirth: off(g(row, c.birthOpen, 11)), hideHeight: off(g(row, c.heightOpen, 12)), hideWeight: off(g(row, c.weightOpen, 13)),
                 photoLink: g(row, c.link, 14), hideSongs: c.songs !== -1 ? parseSongKeys(row[c.songs]) : [], prev: c.prev !== -1 ? parsePrevNos(row[c.prev], no) : [] });
    }
    return out;
  });
}
function buildRosterPayload(ss, session) {
  var role = session ? session.role : "guest";
  var admin = isAdminRole(role);
  var canPhoto = (role === "sub" || role === "general" || role === "super" || role === "dev");
  var raw = readRosterRaw(ss), out = [];
  for (var i = 0; i < raw.length; i++) {
    var r = raw[i];
    if (!r.visible && !(role === "super" || role === "dev")) continue;   // 숨김 선수는 대표/개발자만
    var mine = admin || scopeHasPlayer(session, r.no, r.name);   // 관리자 또는 본인 자녀면 원본 값 제공(수정화면용)
    var birth = r.birth, height = r.height, weight = r.weight, link = r.photoLink;
    var hB = r.hideBirth, hH = r.hideHeight, hW = r.hideWeight;
    if (role === "guest") { hB = hH = hW = true; }   // 🔒 v2.25.0: 일반 열람자에게는 생년월일 · 키 · 몸무게를 늘 비공개 (선수별 공개 설정과 상관없이)
    if (!mine) { if (hB) birth = ""; if (hH) height = ""; if (hW) weight = ""; }
    if (r.hidePhoto && !canPhoto) link = "";   // 비공개 사진 링크는 열람권자만
    out.push({ id: r.id, no: r.no, name: r.name, grade: r.grade, pos: r.pos,
               bt: r.bt, birth: birth, height: height, weight: weight, visible: r.visible,
               hidePhoto: r.hidePhoto, hideBirth: hB, hideHeight: hH, hideWeight: hW, photoLink: link, hideSongs: r.hideSongs || [], prev: r.prev || [] });
  }
  return out;
}

// 🔢 v2.76.0 (D40-02 · 하코 A안): 옛 배번 연결 — 「선수정보」 탭 「이전배번」 칸에 예전 배번을 적어 두면 (예: "8" · 여러 번 바뀌었으면 "8,12")
//   그 배번 + 같은 이름으로 남은 기록(출석 · 숙제 · 회비 · 투표 · 가족 범위)을 지금 배번의 선수로 봄. 기록 원본은 그대로 둠
//   · 이름도 같아야 연결 (예: 같은 이름의 8번 · 15번은 다른 아이) · 지금 그 배번+이름을 단 선수가 따로 있으면 연결 안 함
//   · 사이트도 같은 칸(prev)으로 경기 기록 · 선수 기록 · 주제곡을 합쳐 보여 줌 (사이트 v2.237.0)
//   · 칸이 없으면 아무 일도 없음 — 대표님이 시트에 「이전배번」 머리줄을 만들고 배번을 바꿀 때 옛 번호를 적으면 됨
var PREV_NO_COLS = ["이전배번", "예전배번", "옛배번"];
function parsePrevNos(v, cur) {
  var out = [];
  String(v == null ? "" : v).split(/[^0-9]+/).forEach(function (t) { var n = parseInt(t, 10); if (n > 0 && n < 1000 && n !== cur && out.indexOf(n) < 0) out.push(n); });
  return out.slice(0, 10);
}
var _noAlias = null;   // 한 번 실행하는 동안만 기억 (명단 캐시에서 만듦)
function noAliasMap() {
  if (_noAlias) return _noAlias;
  var m = {}, have = {};
  try {
    var raw = readRosterRaw(SpreadsheetApp.getActiveSpreadsheet());
    raw.forEach(function (p) { if (p.no > 0) have[rollNm(p.name) + "|" + p.no] = 1; });
    raw.forEach(function (p) { (p.prev || []).forEach(function (o) { var k = rollNm(p.name) + "|" + o; if (p.no > 0 && !have[k]) m[k] = p.no; }); });
  } catch (e) {}
  _noAlias = m;
  return m;
}
function canonNo(no, name) {   // 예전 배번이면 지금 배번으로 (이름이 없거나 연결 안 된 번호는 그대로)
  no = parseInt(no, 10) || 0;
  if (!(no > 0) || !name) return no;
  var m = noAliasMap(), k = rollNm(name) + "|" + no;
  return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : no;
}

// 🔢 v2.78.0 (D40-03 · 하코 12-19 「시트에서 수동 말고 앱 안에서 대표·관리자가 고치고 보기」): 앱에서 배번 바꾸기
//   · 선수정보 탭 배번 칸을 새 번호로, 「이전배번」 칸에 옛 번호를 더함 (칸이 없으면 머리줄을 만듦)
//   · 비상연락망 탭에서 같은 옛 배번 + 같은 선수 이름 줄의 배번도 같이 바꿈 (보호자 로그인 · 우리 아이 연결)
//   · 경기 기록 · 출석 · 숙제 · 회비 · 주제곡 원본은 그대로 — 「이전배번」으로 이어짐 (v2.76.0 canonNo · 사이트 PS.canonRecs)
//   · 🔢 v2.80.0 (D43 전수 점검): 청소 당번 순서표 · 「지정」 칸, 참석 응답 · 차량 배정, 출석 · 숙제 · 회비 · 급식당번 줄, 투표 응답 가정 열쇠,
//     재생 통계 곡 id, 유니폼 신청 찾기도 읽을 때 canonNo 로 지금 배번에 맞춤 (시트 원본은 그대로 · 새로 쓰는 줄은 새 배번)
//   · 「배번변경기록」 탭에 한 줄씩 남김 (언제 · 누구 · 옛 → 새 · 바꾼 분 · 메모 · 연락망 줄 수) → 앱의 배번 관리 화면에서 봄
//   · 슈퍼관리자 설정 NOCHG_CFG: who 바꿀 수 있는 사람(top 대표님 · 개발자 / admin 운영진) · view 기록 보는 사람(admin / top) · dup 다른 선수가 쓰는 번호 허용
var NOLOG_SHEET_NAME = "배번변경기록";
var NOLOG_HEADERS = ["일시", "선수", "학년", "옛배번", "새배번", "바꾼분", "메모", "연락망줄"];
function getNoChgCfg() {
  var d = { who: "top", view: "admin", dup: false };
  try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty("NOCHG_CFG") || "null"); if (v) {
    if (v.who === "top" || v.who === "admin") d.who = v.who;
    if (v.view === "top" || v.view === "admin") d.view = v.view;
    if (typeof v.dup === "boolean") d.dup = v.dup;
  } } catch (e) {}
  return d;
}
function setNoChgCfg(v) {
  v = v || {}; if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { v = {}; } }
  var o = { who: v.who === "admin" ? "admin" : "top", view: v.view === "top" ? "top" : "admin", dup: v.dup === true || v.dup === "true" };
  PropertiesService.getScriptProperties().setProperty("NOCHG_CFG", JSON.stringify(o));
  return getNoChgCfg();
}
function canChangeNoRole(r) { return r === "super" || r === "dev" || (getNoChgCfg().who === "admin" && isAdminRole(r)); }
function canViewNoLogRole(r) { return r === "super" || r === "dev" || (getNoChgCfg().view === "admin" && isAdminRole(r)); }
function readNoLog(ss, max) {
  var sh = ss.getSheetByName(NOLOG_SHEET_NAME), out = [];
  if (!sh || sh.getLastRow() < 2) return out;
  var n = sh.getLastRow() - 1, from = Math.max(0, n - (max || 200));
  var v = sh.getRange(2 + from, 1, n - from, NOLOG_HEADERS.length).getValues();
  for (var i = v.length - 1; i >= 0; i--) {
    var at = v[i][0]; at = (at && typeof at.getFullYear === "function") ? Utilities.formatDate(at, "Asia/Seoul", "yyyy-MM-dd HH:mm") : String(at || "");
    out.push({ at: at, name: String(v[i][1] || ""), grade: String(v[i][2] || ""), from: parseInt(v[i][3], 10) || 0, to: parseInt(v[i][4], 10) || 0, by: String(v[i][5] || ""), memo: String(v[i][6] || ""), cn: parseInt(v[i][7], 10) || 0 });
  }
  return out;
}
// 명단 줄 찾기 · 쓰기 도우미 (D40-03 · D41 명단 고치기도 같이 씀)
//   rosterRowOf(ss, no, name) → { sh, v, H, row(0부터 · 머리줄 0), col:{ no, name, grade, prev } } — 배번 + 이름이 둘 다 맞는 줄 (못 찾으면 row -1)
//   rosterSet(R, colIdx, value, text) → 그 줄 한 칸 쓰기 (text 면 글자 형식) · rosterChanged() → 명단 · 연락망 보관본 비우기 + 옛 배번 표 다시
function rosterRowOf(ss, no, name) {
  var sh = getRosterSheet(ss), v = sh.getDataRange().getValues(), H = v[0];
  var col = { no: findColIdx(H, ["배번", "등번호", "번호"]), name: findColIdx(H, ROSTER_NAME_COLS), grade: findColIdx(H, ["구분", "학년", "직책"]), prev: findColIdx(H, PREV_NO_COLS) };
  var row = -1; no = parseInt(no, 10) || 0;
  if (col.name !== -1) for (var i = 1; i < v.length; i++) {
    var rNo = col.no !== -1 ? (parseInt(v[i][col.no], 10) || 0) : 0;
    if (rNo === no && rollNm(v[i][col.name]) === rollNm(name)) { row = i; break; }
  }
  return { sh: sh, v: v, H: H, row: row, col: col };
}
function rosterSet(R, c, value, text) {
  if (R.row < 1 || c < 0) return;
  var rg = R.sh.getRange(R.row + 1, c + 1); if (text) rg.setNumberFormat("@"); rg.setValue(value);
}
function rosterChanged() { dropDataCache(["C_ROSTER", "C_CONTACTS", "C_DUTY", "C_OFFICERS", "C_POP", "C_STAT_7", "C_STAT_30", "C_STAT_365"]); _noAlias = null; }   // 🔢 v2.80.0 (D43): 인기곡 · 재생 통계도 새 배번 열쇠로 다시
function handleChangeJerseyNo(ss, data, session) {
  var oldNo = parseInt(data.playerNo, 10) || 0, name = cleanText(data.playerName, 30), newNo = parseInt(data.newNo, 10) || 0;
  var memo = cleanText(data.memo, 60), cfg = getNoChgCfg();
  if (!name || !(oldNo > 0)) return json({ result: "error", message: "선수를 다시 골라 주세요." });
  if (!(newNo > 0 && newNo < 1000)) return json({ result: "error", message: "새 배번은 1~999 숫자로 넣어 주세요." });
  if (newNo === oldNo) return json({ result: "error", message: "지금과 같은 배번이에요." });
  var R = rosterRowOf(ss, oldNo, name), pv = R.v;
  if (R.col.no === -1 || R.col.name === -1) return json({ result: "error", message: "선수정보 탭에서 배번 · 이름 칸을 못 찾았어요." });
  if (R.row === -1) return json({ result: "error", message: "명단에서 " + oldNo + "번 " + name + " 선수를 못 찾았어요. 새로고침 뒤 다시 해 주세요." });
  var dupWho = "";
  for (var i = 1; i < pv.length; i++) if (i !== R.row && (parseInt(pv[i][R.col.no], 10) || 0) === newNo && String(pv[i][R.col.name] || "").trim()) { dupWho = String(pv[i][R.col.name]).trim(); break; }
  if (dupWho && !cfg.dup) return json({ result: "error", dup: dupWho, message: newNo + "번은 " + dupWho + " 선수가 쓰고 있어요." });
  if (R.col.prev === -1) { R.col.prev = R.sh.getLastColumn(); R.sh.getRange(1, R.col.prev + 1).setValue(PREV_NO_COLS[0]); }
  var prev = parsePrevNos(R.col.prev < pv[R.row].length ? pv[R.row][R.col.prev] : "", newNo);
  if (prev.indexOf(oldNo) === -1) prev.push(oldNo);
  rosterSet(R, R.col.no, newNo);
  rosterSet(R, R.col.prev, prev.join(","), true);
  var cn = 0;   // 비상연락망: 옛 배번 + 같은 이름 줄
  try {
    var cs = getContactSheet(ss);
    if (cs) {
      var cv = cs.getDataRange().getValues(), CH = cv[0].map(function (h) { return String(h).trim(); });
      var cNo = findColIdx(CH, ["배번", "등번호", "번호"]), cNm = findColIdx(CH, ["선수이름", "이름", "선수명"]);
      if (cNo !== -1 && cNm !== -1) for (var j = 1; j < cv.length; j++) {
        if ((parseInt(cv[j][cNo], 10) || 0) === oldNo && rollNm(cv[j][cNm]) === rollNm(name)) { cs.getRange(j + 1, cNo + 1).setValue(newNo); cn++; }
      }
    }
  } catch (eC) {}
  var grade = R.col.grade !== -1 ? String(pv[R.row][R.col.grade] || "").trim() : "";
  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm");
  var ls = ensureSheet(ss, NOLOG_SHEET_NAME, NOLOG_HEADERS);
  writeRow(ls, ls.getLastRow() + 1, [stamp, name, grade, String(oldNo), String(newNo), roleName(session ? session.role : ""), memo + (dupWho ? (memo ? " / " : "") + "겹침 " + dupWho : ""), String(cn)]);
  rosterChanged();
  return json({ result: "success", name: name, from: oldNo, to: newNo, prev: prev, contacts: cn, at: stamp });
}

// 👥 v2.79.0 (D41-01 · 하코 12-19 「구글 시트는 DB, 사람이 시트를 고치는 건 문제 생겼을 때 확인용 · 모든 기능은 관리 탭에서」): 선수 · 가족 관리
//   · famAdmin(GET): 숨긴 선수까지 전체 명단 + (비상연락망 볼 수 있는 분만) 보호자 칸 · 노란 칸(웹 최초 등록 미확인) · 최근 변경 기록 · 설정
//   · famSave(GET · 잠금 안에서 쓰고 새 내용을 답에 실어 보냄) — op:
//       edit    이름 · 학년 · 포지션 · 투타 · 생년월일 · 명단에 보이기 · 사진 공개 / 배번이 빈 선수에게 첫 배번 (배번 바꾸기는 「🔢 배번 관리」)
//               이름 · 학년 · 첫 배번이 바뀌면 비상연락망 그 선수 줄도 같이
//       add     신입 추가 (생년월일 필수 — 보호자 최초 등록 때 본인 확인에 씀) · 순번은 맨 끝 다음 번호
//       confirm 노란 칸 확인 (배경색 · 메모 지움) · reject 노란 칸 번호 지우기 · phone 번호 넣기 · 고치기 · 지우기 (연락망 줄이 없으면 새로)
//       ctext   비상연락망의 다른 칸 (통학 · 비고 등 · 순번 · 배번 · 이름 · 학년 · 번호 칸 제외)
//       cfg     슈퍼관리자 설정 (대표님 · 개발자)
//   · 「명단변경기록」 탭에 한 줄씩 (언제 · 작업 · 선수 · 배번 · 내용 · 바꾼 분 — 번호는 가운데를 가림) · 명단 · 연락망 보관본은 바로 비움
//   · 지우기는 없음 — 그만둔 선수는 「명단에 보이기」를 끔 (되돌릴 수 있게)
//   · 슈퍼관리자 설정 FAM_CFG: edit 선수 정보 고치는 분(top 대표님 · 개발자 / gen +총무님 / admin +코치진) · fam 보호자 번호 고치는 분(top / gen) · add 신입 추가 켜기 · 끄기
var FAMLOG_SHEET_NAME = "명단변경기록";
var FAMLOG_HEADERS = ["일시", "작업", "선수", "배번", "내용", "바꾼분"];
var FAM_SLOTS = [["아버님", ["아버님", "아버지"]], ["어머님", ["어머님", "어머니"]], ["기타", ["기타연락처", "기타", "추가연락처"]], ["학생", ["학생연락처", "선수연락처"]]];
var FAM_KEY_COLS = ["순번", "No", "배번", "등번호", "번호", "선수이름", "이름", "선수명", "학년", "구분"];
function getFamCfg() {
  var d = { edit: "gen", fam: "gen", add: true };
  try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty("FAM_CFG") || "null"); if (v) {
    if (v.edit === "top" || v.edit === "gen" || v.edit === "admin") d.edit = v.edit;
    if (v.fam === "top" || v.fam === "gen") d.fam = v.fam;
    if (typeof v.add === "boolean") d.add = v.add;
  } } catch (e) {}
  return d;
}
function setFamCfg(v) {
  var o = { edit: (v.edit === "top" || v.edit === "admin") ? v.edit : "gen", fam: v.fam === "top" ? "top" : "gen", add: !(v.add === false || v.add === "false" || v.add === "0") };
  PropertiesService.getScriptProperties().setProperty("FAM_CFG", JSON.stringify(o));
  return getFamCfg();
}
function famLevelOk(r, lv) {
  if (r === "super" || r === "dev") return true;
  if (lv === "gen") return r === "general";
  if (lv === "admin") return r === "general" || r === "sub";
  return false;
}
function famCan(r) {
  var c = getFamCfg(), ed = famLevelOk(r, c.edit);
  return { view: isAdminRole(r) || isContactOnlyRole(r), edit: ed, add: ed && c.add, seeFam: canSeeContactsRole(r), fam: canSeeContactsRole(r) && famLevelOk(r, c.fam), cfg: r === "super" || r === "dev" };
}
function famCell(v) {
  if (v && typeof v.getFullYear === "function") return Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd");
  return String(v == null ? "" : v).trim();
}
function famRosterCols(H) {
  return { seq: findColIdx(H, ["순번"]), no: findColIdx(H, ["배번", "등번호", "번호"]), name: findColIdx(H, ROSTER_NAME_COLS), grade: findColIdx(H, ["구분", "학년", "직책"]),
           pos: findColIdx(H, ["포지션", "역할"]), bt: findColIdx(H, ["투타", "투/타"]), birth: findColIdx(H, ["생년월일", "생일"]),
           vis: findColIdx(H, ["노출여부"]), photo: findColIdx(H, ["사진공개", "사진노출"]), prev: findColIdx(H, PREV_NO_COLS),
           bOpen: findColIdx(H, ["생년월일공개", "생일공개"]), hOpen: findColIdx(H, ["키공개"]), wOpen: findColIdx(H, ["몸무게공개"]) };
}
function famOff(v) { v = String(v || "").toUpperCase().trim(); return v === "OFF" || v === "비공개"; }
function famMask(d) { d = String(d || "").replace(/[^0-9]/g, ""); return d.length >= 8 ? d.slice(0, 3) + "-****-" + d.slice(-4) : (d ? "****" : ""); }
function famPhoneFmt(d) { return d.length === 11 ? d.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3") : d.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3"); }
function famBirth(v) {   // "2016.3.4" · "20160304" · "2016-03-04" → "2016-03-04" (모르면 "")
  var s = String(v == null ? "" : v).trim(), m = s.match(/^(\d{4})\D*(\d{1,2})\D*(\d{1,2})$/);
  if (!m && /^\d{8}$/.test(s)) m = [s, s.slice(0, 4), s.slice(4, 6), s.slice(6, 8)];
  if (!m) return "";
  var y = +m[1], mo = +m[2], d = +m[3];
  if (y < 1950 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return "";
  return y + "-" + (mo < 10 ? "0" : "") + mo + "-" + (d < 10 ? "0" : "") + d;
}
function famGradeNo(g) { var d = String(g || "").replace(/[^0-9]/g, ""); return d.length === 1 ? d : ""; }
function readFamLog(ss, max) {
  var sh = ss.getSheetByName(FAMLOG_SHEET_NAME), out = [];
  if (!sh || sh.getLastRow() < 2) return out;
  var n = sh.getLastRow() - 1, from = Math.max(0, n - (max || 40));
  var v = sh.getRange(2 + from, 1, n - from, FAMLOG_HEADERS.length).getValues();
  for (var i = v.length - 1; i >= 0; i--) {
    out.push({ at: famCell(v[i][0]), op: String(v[i][1] || ""), name: String(v[i][2] || ""), no: String(v[i][3] || ""), what: String(v[i][4] || ""), by: String(v[i][5] || "") });
  }
  return out;
}
function famLog(ss, session, op, name, no, what) {
  var ls = ensureSheet(ss, FAMLOG_SHEET_NAME, FAMLOG_HEADERS);
  writeRow(ls, ls.getLastRow() + 1, [Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm"), op, name, no ? String(no) : "", String(what || "").substring(0, 300), roleName(session ? session.role : "")]);
}
// 비상연락망: 머리줄 · 칸 찾기 · 선수 줄 찾기 (배번이 둘 다 있으면 배번 + 이름, 한쪽이 비었으면 이름)
function famContactSheet(ss, withBg) {
  var cs = getContactSheet(ss); if (!cs) return null;
  var rg = cs.getDataRange(), cv = rg.getValues(), bg = null;
  if (withBg) { try { bg = rg.getBackgrounds(); } catch (e) {} }
  var CH = cv[0].map(function (h) { return String(h).trim(); });
  var C = { sh: cs, v: cv, bg: bg, H: CH, seq: findColIdx(CH, ["순번", "No"]), no: findColIdx(CH, ["배번", "등번호", "번호"]), name: findColIdx(CH, ["선수이름", "이름", "선수명"]), grade: findColIdx(CH, ["학년", "구분"]),
            slots: FAM_SLOTS.map(function (s) { return findColIdx(CH, s[1]); }), extra: [] };
  var keys = FAM_KEY_COLS.map(function (k) { return k.replace(/\s+/g, ""); });
  CH.forEach(function (h, j) { if (!h || keys.indexOf(h.replace(/\s+/g, "")) !== -1 || C.slots.indexOf(j) !== -1) return; C.extra.push(j); });
  return C;
}
function famContactRow(C, no, name) {
  if (C.name === -1) return -1;
  var nm = rollNm(name), loose = -1;
  for (var i = 1; i < C.v.length; i++) {
    if (rollNm(C.v[i][C.name]) !== nm) continue;
    var cNo = C.no !== -1 ? (parseInt(C.v[i][C.no], 10) || 0) : 0;
    if (no > 0 && cNo > 0) { if (cNo === no) return i; continue; }
    if (loose === -1) loose = i;
  }
  return loose;
}
function famPayload(ss, session) {
  var role = session ? session.role : "", can = famCan(role), top = role === "super" || role === "dev";
  var sh = getRosterSheet(ss), v = sh.getDataRange().getValues(), c = famRosterCols(v[0]), players = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i], name = c.name !== -1 ? famCell(r[c.name]) : ""; if (!name) continue;
    var vis = c.vis === -1 || String(r[c.vis] || "").toUpperCase().trim() !== "OFF";
    if (!vis && !(can.edit || top)) continue;
    var no = c.no !== -1 ? (parseInt(r[c.no], 10) || 0) : 0;
    var o = { seq: c.seq !== -1 ? (parseInt(r[c.seq], 10) || 0) : i, no: no, name: name, grade: c.grade !== -1 ? famCell(r[c.grade]) : "", pos: c.pos !== -1 ? famCell(r[c.pos]) : "",
              bt: c.bt !== -1 ? famCell(r[c.bt]) : "", vis: vis, photo: c.photo === -1 || !famOff(r[c.photo]), prev: c.prev !== -1 ? parsePrevNos(r[c.prev], no) : [] };
    if (can.edit) o.birth = c.birth !== -1 ? famBirth(famCell(r[c.birth])) || famCell(r[c.birth]) : "";
    players.push(o);
  }
  var out = { result: "success", can: can, cfg: getFamCfg(), dup: getNoChgCfg().dup, players: players, cols: { vis: c.vis !== -1, photo: c.photo !== -1, birth: c.birth !== -1, pos: c.pos !== -1, bt: c.bt !== -1 } };
  if (can.seeFam) {
    var C = famContactSheet(ss, true);
    if (C) {
      var rows = [];
      for (var j = 1; j < C.v.length; j++) {
        var cn = C.name !== -1 ? famCell(C.v[j][C.name]) : "", cno = C.no !== -1 ? (parseInt(C.v[j][C.no], 10) || 0) : 0;
        if (!cn && !cno) continue;
        rows.push({ no: cno, name: cn, grade: C.grade !== -1 ? famCell(C.v[j][C.grade]) : "",
                    s: C.slots.map(function (col) { if (col === -1) return null; var t = famCell(C.v[j][col]); return [t, (t && C.bg && isPendingBg(C.bg[j] && C.bg[j][col])) ? 1 : 0]; }),
                    x: C.extra.map(function (col) { return famCell(C.v[j][col]); }) });
      }
      out.fam = { slots: FAM_SLOTS.map(function (s) { return s[0]; }), has: C.slots.map(function (col) { return col !== -1; }), extra: C.extra.map(function (col) { return C.H[col]; }), rows: rows };
    }
  }
  if (can.view) out.grad = gradAdminInfo(ss, role);   // 🎓 v2.81.0 (D44-01): 졸업생 목록 · 졸업 처리 권한 · 설정
  if (can.view) out.log = readFamLog(ss, 40).filter(function (x) { return can.seeFam || !/^(보호자|연락망)/.test(x.op); });   // 코치진에게는 연락망 기록 빼고
  return out;
}
function handleFamSave(ss, p, session) {
  var role = session ? session.role : "", can = famCan(role), op = String(p.op || "");
  var err = function (m) { return { result: "error", message: m }; };
  var no = parseInt(p.no, 10) || 0, name = cleanText(p.name, 30), done = "";
  if (op === "cfg") {
    if (!can.cfg) return err("대표님 · 개발자만 바꿀 수 있어요.");
    var nc = setFamCfg({ edit: p.edit, fam: p.fam, add: p.add });
    var lvN = { top: "대표님 · 개발자", gen: "+총무님", admin: "+총무님 · 코치진" };
    famLog(ss, session, "설정", "", "", "정보 고치기 " + lvN[nc.edit] + " / 보호자 번호 " + lvN[nc.fam] + " / 신입 추가 " + (nc.add ? "켬" : "끔"));
    done = "설정을 저장했어요.";
  } else if (op === "edit" || op === "add") {
    if (!(op === "add" ? can.add : can.edit)) return err(op === "add" ? "신입 추가 권한이 없어요." : "선수 정보를 고칠 권한이 없어요.");
    var cfgDup = getNoChgCfg().dup;
    var sh = getRosterSheet(ss), v = sh.getDataRange().getValues(), H = v[0], c = famRosterCols(H);
    if (c.name === -1) return err("선수정보 탭에서 이름 칸을 못 찾았어요.");
    var dupOf = function (n, skip) { if (!(n > 0) || c.no === -1) return ""; for (var i = 1; i < v.length; i++) if (i !== skip && (parseInt(v[i][c.no], 10) || 0) === n && famCell(v[i][c.name])) return famCell(v[i][c.name]); return ""; };
    if (op === "add") {
      var aName = cleanText(p.nname, 30), aGrade = cleanText(p.grade, 10), aBirth = famBirth(p.birth), aNo = parseInt(p.newNo, 10) || 0;
      if (!aName) return err("이름을 넣어 주세요.");
      if (!aGrade) return err("학년(또는 감독 · 코치)을 넣어 주세요.");
      if (!aBirth && famGradeNo(aGrade)) return err("생년월일을 넣어 주세요. 보호자가 처음 등록할 때 본인 확인에 써요.");
      if (aNo && !(aNo > 0 && aNo < 1000)) return err("배번은 1~999 숫자로 넣어 주세요.");
      for (var k = 1; k < v.length; k++) if (rollNm(v[k][c.name]) === rollNm(aName) && (c.no === -1 || (parseInt(v[k][c.no], 10) || 0) === aNo)) return err("같은 이름 · 배번의 선수가 이미 있어요.");
      var dA = dupOf(aNo, -1); if (dA && !cfgDup) return err(aNo + "번은 " + dA + " 선수가 쓰고 있어요.");
      var row = H.map(function () { return ""; }), seq = 0;
      if (c.seq !== -1) for (var q = 1; q < v.length; q++) seq = Math.max(seq, parseInt(v[q][c.seq], 10) || 0);
      if (c.seq !== -1) row[c.seq] = seq + 1;
      if (c.no !== -1 && aNo) row[c.no] = aNo;
      row[c.name] = aName;
      if (c.grade !== -1) row[c.grade] = aGrade;
      if (c.pos !== -1) row[c.pos] = cleanText(p.pos, 20);
      if (c.bt !== -1) row[c.bt] = cleanText(p.bt, 10);
      if (c.vis !== -1) row[c.vis] = "ON";
      if (c.photo !== -1) row[c.photo] = p.photo === "0" ? "OFF" : "ON";
      if (c.bOpen !== -1) row[c.bOpen] = "OFF"; if (c.hOpen !== -1) row[c.hOpen] = "OFF"; if (c.wOpen !== -1) row[c.wOpen] = "OFF";   // 생일 · 키 · 몸무게는 처음엔 비공개 (보호자가 바꿈)
      var rn = sh.getLastRow() + 1;
      sh.getRange(rn, 1, 1, row.length).setValues([row]);
      if (c.birth !== -1 && aBirth) sh.getRange(rn, c.birth + 1).setNumberFormat("@").setValue(aBirth);
      famLog(ss, session, "신입", aName, aNo, aGrade + (aBirth ? " · 생일 있음" : "") + (dA ? " · 겹침 " + dA : ""));
      done = aName + (famGradeNo(aGrade) ? " 선수를" : " 님을") + " 명단에 넣었어요.";
    } else {
      var R = rosterRowOf(ss, no, name);
      if (R.row === -1) return err("명단에서 " + (no ? no + "번 " : "") + name + " 선수를 못 찾았어요. 새로 불러온 뒤 다시 해 주세요.");
      var cur = R.v[R.row], ch = [], newName = name, newNo = no, gradeTo = null;
      var put = function (label, col, val, text) {
        if (val === undefined || val === null || col === -1) return false;
        var was = famCell(cur[col]); if (was === val) return false;
        rosterSet(R, col, val, text); ch.push(label + " " + (was || "빈칸") + "→" + (val || "빈칸")); return true;
      };
      if (p.nname !== undefined) { var nn = cleanText(p.nname, 30); if (!nn) return err("이름을 비울 수 없어요."); if (put("이름", c.name, nn)) newName = nn; }
      if (p.grade !== undefined) { var g = cleanText(p.grade, 10); if (!g) return err("학년을 비울 수 없어요."); if (put("학년", c.grade, g)) gradeTo = g; }
      if (p.pos !== undefined) put("포지션", c.pos, cleanText(p.pos, 20));
      if (p.bt !== undefined) put("투타", c.bt, cleanText(p.bt, 10));
      if (p.birth !== undefined) { var b = p.birth === "" ? "" : famBirth(p.birth); if (p.birth !== "" && !b) return err("생년월일은 2016-03-04 처럼 넣어 주세요."); if (famBirth(famCell(cur[c.birth])) !== b) put("생년월일", c.birth, b, true); }
      if (p.vis !== undefined) put("명단에 보이기", c.vis, p.vis === "0" ? "OFF" : "ON");
      if (p.photo !== undefined) put("사진 공개", c.photo, p.photo === "0" ? "OFF" : "ON");
      if (p.newNo !== undefined && String(p.newNo) !== "") {
        var nNo = parseInt(p.newNo, 10) || 0;
        if (no > 0) return err("배번 바꾸기는 「🔢 배번 관리」에서 해 주세요. (예전 기록을 이어 주려고요)");
        if (!(nNo > 0 && nNo < 1000)) return err("배번은 1~999 숫자로 넣어 주세요.");
        if (c.no === -1) return err("선수정보 탭에서 배번 칸을 못 찾았어요.");
        var dE = dupOf(nNo, R.row); if (dE && !cfgDup) return err(nNo + "번은 " + dE + " 선수가 쓰고 있어요.");
        rosterSet(R, c.no, nNo); newNo = nNo; ch.push("첫 배번 " + nNo + (dE ? " (겹침 " + dE + ")" : ""));
      }
      if (!ch.length) return err("바뀐 것이 없어요.");
      var cnt = 0;   // 비상연락망 그 선수 줄도 같이 (이름 · 학년 · 첫 배번)
      if (newName !== name || newNo !== no || gradeTo !== null) {
        try {
          var C = famContactSheet(ss, false), ci = C ? famContactRow(C, no, name) : -1;
          if (ci > 0) {
            if (newName !== name && C.name !== -1) C.sh.getRange(ci + 1, C.name + 1).setValue(newName);
            if (newNo !== no && C.no !== -1) C.sh.getRange(ci + 1, C.no + 1).setValue(newNo);
            if (gradeTo !== null && C.grade !== -1 && famGradeNo(gradeTo)) C.sh.getRange(ci + 1, C.grade + 1).setValue(famGradeNo(gradeTo));
            cnt = 1;
          }
        } catch (eC) {}
      }
      famLog(ss, session, "정보", newName, newNo, ch.join(" · ") + (cnt ? " · 연락망 같이" : ""));
      done = newName + " 선수 정보를 고쳤어요." + (cnt ? " 비상연락망도 같이 바꿨어요." : "");
    }
  } else if (op === "confirm" || op === "reject" || op === "phone" || op === "ctext") {
    if (!can.fam) return err("보호자 번호를 고칠 권한이 없어요.");
    var C2 = famContactSheet(ss, true);
    if (!C2) return err("비상연락망 탭을 못 찾았어요.");
    if (C2.name === -1) return err("비상연락망에서 선수이름 칸을 못 찾았어요.");
    var ri = famContactRow(C2, no, name), col = -1, label = "";
    if (op === "ctext") {
      var hn = String(p.col || "").trim();
      C2.extra.forEach(function (j) { if (C2.H[j] === hn) col = j; });
      if (col === -1) return err("고칠 수 없는 칸이에요.");
      label = hn;
    } else {
      var si = -1; FAM_SLOTS.forEach(function (s, k) { if (s[0] === p.slot) si = k; });
      if (si === -1) return err("보호자 관계를 다시 골라 주세요.");
      col = C2.slots[si]; label = FAM_SLOTS[si][0];
      if (col === -1) return err("비상연락망에 " + label + " 칸이 없어요.");
    }
    if (ri === -1) {
      if (op !== "phone" && op !== "ctext") return err("비상연락망에서 " + name + " 선수 줄을 못 찾았어요.");
      var Rr = rosterRowOf(ss, no, name); if (Rr.row === -1) return err("명단에 없는 선수예요.");
      var nr = C2.H.map(function () { return ""; });
      if (C2.seq !== -1) { var mx = 0; for (var s1 = 1; s1 < C2.v.length; s1++) mx = Math.max(mx, parseInt(C2.v[s1][C2.seq], 10) || 0); nr[C2.seq] = mx + 1; }
      if (C2.no !== -1 && no > 0) nr[C2.no] = no;
      nr[C2.name] = famCell(Rr.v[Rr.row][Rr.col.name]);
      if (C2.grade !== -1 && Rr.col.grade !== -1) nr[C2.grade] = famGradeNo(Rr.v[Rr.row][Rr.col.grade]);
      C2.sh.appendRow(nr); ri = C2.sh.getLastRow() - 1; C2.v.push(nr); if (C2.bg) C2.bg.push(nr.map(function () { return "#ffffff"; }));
    }
    var cell = C2.sh.getRange(ri + 1, col + 1), was = famCell(C2.v[ri][col]), pend = C2.bg && isPendingBg(C2.bg[ri] && C2.bg[ri][col]);
    if (op === "confirm") {
      if (!was) return err("번호가 없는 칸이에요.");
      if (!pend) done = "이미 확인된 번호예요.";
      else { cell.setBackground(null); cell.clearNote(); famLog(ss, session, "보호자 확인", name, no, label + " " + famMask(was)); done = name + " " + label + " 번호를 확인했어요."; }
    } else if (op === "reject") {
      if (!was) return err("번호가 없는 칸이에요.");
      cell.setValue(""); cell.setBackground(null); cell.clearNote();
      famLog(ss, session, "보호자 지움", name, no, label + " " + famMask(was) + (pend ? " (확인 전)" : ""));
      done = name + " " + label + " 번호를 지웠어요.";
    } else if (op === "phone") {
      var dg = String(p.phone || "").replace(/[^0-9]/g, "");
      if (dg && dg.length !== 10 && dg.length !== 11) return err("휴대폰 번호는 숫자 10~11자리로 넣어 주세요.");
      var fm = dg ? famPhoneFmt(dg) : "";
      if (fm === was && !pend) return err("바뀐 것이 없어요.");
      cell.setNumberFormat("@").setValue(fm); cell.setBackground(null); cell.clearNote();
      famLog(ss, session, dg ? "보호자 번호" : "보호자 지움", name, no, label + " " + (famMask(was) || "빈칸") + "→" + (famMask(fm) || "빈칸"));
      done = name + " " + label + (dg ? " 번호를 저장했어요." : " 번호를 지웠어요.");
    } else {
      var tv = cleanText(p.val, 60);
      if (tv === was) return err("바뀐 것이 없어요.");
      cell.setNumberFormat("@").setValue(tv);
      famLog(ss, session, "연락망", name, no, label + " " + (was || "빈칸") + "→" + (tv || "빈칸"));
      done = name + " " + label + " 칸을 저장했어요.";
    }
  } else if (op === "grad" || op === "ungrad" || op === "gcfg") {   // 🎓 v2.81.0 (D44-01): 졸업 처리 · 되돌리기 · 설정
    var gr = handleGradOp(ss, p, session, op);
    if (gr.error) return err(gr.error);
    done = gr.done;
  } else return err("모르는 작업이에요.");
  rosterChanged();
  var out = famPayload(ss, session); out.done = done;
  return out;
}

// 🎓 v2.81.0 (D44-01 · 대표님 12-19 「6학년 졸업생을 명단에서 숨기고(삭제는 싫음) 번호를 비워 신입에게」): 졸업 처리
//   · 새 학년도 넘기기(2월)를 기다리지 않고, 6학년을 지금 「졸업생 명단」 탭으로 옮김 (넘기기 ②단계와 같은 곳 · 같은 졸업연도)
//     → 선수정보 탭에서 빠지니 배번이 바로 비어 신입이 그 번호를 쓸 수 있음 · 학년은 그대로 (학년 +1 은 넘기기 때)
//   · 졸업생은 명단 탭 「🎓 졸업생」에서 봄 · 경기 기록 · 주제곡 원본은 그대로 (기록 열쇠가 「배번|이름」이라 같은 번호 신입과 안 섞임)
//   · 비상연락망은 그대로 둠 → 졸업생 보호자는 넘기기 때까지 로그인됨 (scopeHasPlayer 가 같은 번호 신입을 우리 아이로 보지 않게 막음)
//   · 되돌리기(ungrad): 졸업생 명단 → 선수정보 맨 끝 (그 번호를 다른 선수가 쓰고 있으면 멈춤)
//   · 「명단변경기록」 탭에 「졸업」 · 「졸업 취소」로 남김 · 시트 줄은 칸 이름으로 맞춰 옮김 (졸업생 탭에 없는 칸은 새로 만듦)
//   · 슈퍼관리자 설정 GRAD_CFG: who 졸업 처리하는 분(top 대표님 · 개발자 / gen +총무님) · ob 졸업생 목록 보는 분(all 로그인한 모두 / admin 운영진)
//                              music 음악 탭에 졸업생 주제곡 남기기(true/false)
function getGradCfg() {
  var d = { who: "top", ob: "all", music: true };
  try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty("GRAD_CFG") || "null"); if (v) {
    if (v.who === "top" || v.who === "gen") d.who = v.who;
    if (v.ob === "all" || v.ob === "admin") d.ob = v.ob;
    if (typeof v.music === "boolean") d.music = v.music;
  } } catch (e) {}
  return d;
}
function setGradCfg(v) {
  var o = { who: v.who === "gen" ? "gen" : "top", ob: v.ob === "admin" ? "admin" : "all", music: !(v.music === false || v.music === "false" || v.music === "0") };
  PropertiesService.getScriptProperties().setProperty("GRAD_CFG", JSON.stringify(o));
  return getGradCfg();
}
function canGradRole(r) { return r === "super" || r === "dev" || (r === "general" && getGradCfg().who === "gen"); }
function gradYearNow() { return seasonCurrent() + 1; }   // 12월이면 다음 해 2월 졸업 · 넘기기를 이미 했으면 그다음 해
function gradAdminInfo(ss, role) {
  var list = [];
  try { list = readGradRaw(ss).map(function (g) { return { no: g.no, name: g.name, pos: g.pos, gradYear: g.gradYear, vis: g.visible }; }); } catch (e) {}
  return { can: canGradRole(role), cfg: getGradCfg(), year: gradYearNow(), list: list };
}
// 졸업생 탭 준비: 머리줄이 없으면 명단 머리줄 + 졸업연도 · 명단에만 있는 칸은 뒤에 더함 → { sh, H }
function gradSheet(ss, srcH) {
  var sh = ss.getSheetByName(GRAD_ROSTER_SHEET);
  if (!sh) {
    sh = ss.insertSheet(GRAD_ROSTER_SHEET, ss.getSheets().length);
    sh.getRange(1, 1, 1, srcH.length + 1).setValues([srcH.concat(["졸업연도"])]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  var w = Math.max(1, sh.getLastColumn()), H = sh.getRange(1, 1, 1, w).getValues()[0].map(function (h) { return String(h).trim(); });
  srcH.concat(["졸업연도"]).forEach(function (h) {
    if (!h || H.indexOf(h) !== -1) return;
    H.push(h); sh.getRange(1, H.length).setValue(h).setFontWeight("bold");
  });
  return { sh: sh, H: H };
}
function gradRowNm(v, H) { var c = findColIdx(H, ROSTER_NAME_COLS); return c !== -1 ? String(v[c] == null ? "" : v[c]).trim() : ""; }
function gradRowNo(v, H) { var c = findColIdx(H, ["배번", "등번호", "번호"]); return c !== -1 ? (parseInt(v[c], 10) || 0) : 0; }
function handleGradOp(ss, p, session, op) {
  var role = session ? session.role : "";
  if (op === "gcfg") {
    if (!(role === "super" || role === "dev")) return { error: "대표님 · 개발자만 바꿀 수 있어요." };
    var nc = setGradCfg({ who: p.who, ob: p.ob, music: p.music });
    famLog(ss, session, "설정", "", "", "졸업 처리 " + (nc.who === "gen" ? "+총무님" : "대표님 · 개발자") + " / 졸업생 목록 " + (nc.ob === "admin" ? "운영진만" : "로그인한 모두") + " / 음악 탭 졸업생 곡 " + (nc.music ? "남김" : "뺌"));
    dropDataCache(["C_GRADS"]);
    return { done: "졸업 설정을 저장했어요." };
  }
  if (!canGradRole(role)) return { error: "졸업 처리 권한이 없어요." };
  var rs = getRosterSheet(ss), rv = rs.getDataRange().getValues(), RH = rv[0].map(function (h) { return String(h).trim(); });
  var rc = famRosterCols(RH);
  if (rc.name === -1) return { error: "선수정보 탭에서 이름 칸을 못 찾았어요." };
  var year = String(gradYearNow());
  if (op === "grad") {
    var want = String(p.list || "").split(";").map(function (t) { var i = t.indexOf("|"); return i < 0 ? null : { no: parseInt(t.slice(0, i), 10) || 0, name: cleanText(t.slice(i + 1), 30) }; })
      .filter(function (x) { return x && x.name; }).slice(0, 30);
    if (!want.length) return { error: "졸업할 선수를 골라 주세요." };
    var rows = [], miss = [];
    want.forEach(function (w) {
      var hit = -1;
      for (var i = 1; i < rv.length; i++) {
        if (rollNm(rv[i][rc.name]) !== rollNm(w.name)) continue;
        if ((rc.no !== -1 ? (parseInt(rv[i][rc.no], 10) || 0) : 0) !== w.no) continue;
        hit = i; break;
      }
      if (hit === -1) { miss.push(w.name); return; }
      if (rc.grade !== -1 && famGradeNo(rv[hit][rc.grade]) !== "6") { miss.push(w.name + "(6학년 아님)"); return; }
      if (rows.indexOf(hit) === -1) rows.push(hit);
    });
    if (miss.length) return { error: "명단에서 못 찾았거나 6학년이 아니에요: " + miss.join(", ") + ". 새로 불러온 뒤 다시 해 주세요." };
    var feeN = 0;   // 회비: 다 안 낸 회비는 「회비납부」에 낼 금액 줄로 남김 (명단에서 빠져도 총무님 목록에 미납으로 보이게 · 넘기기와 같은 방식)
    try { feeN = seasonFeeKeepWrite(ss, rows.map(function (r) { return { no: rc.no !== -1 ? (parseInt(rv[r][rc.no], 10) || 0) : 0, name: String(rv[r][rc.name] || "").trim() }; }), year, "졸업 처리", "졸업 처리"); } catch (eF) {}
    var G = gradSheet(ss, RH), gv = G.sh.getDataRange().getValues(), have = {};
    var key = function (no, name, y) { return no + "|" + rollNm(name) + "|" + y; };
    var gy = G.H.indexOf("졸업연도");
    for (var k = 1; k < gv.length; k++) have[key(gradRowNo(gv[k], G.H), gradRowNm(gv[k], G.H), String(gv[k][gy] || "").trim())] = 1;
    var add = [], names = [];
    rows.forEach(function (r) {
      var nm = String(rv[r][rc.name] || "").trim(), no = rc.no !== -1 ? (parseInt(rv[r][rc.no], 10) || 0) : 0;
      names.push((no ? no + " " : "") + nm);
      if (have[key(no, nm, year)]) return;   // 이미 옮긴 줄 (중간에 멈췄다 다시 누른 경우)
      add.push(G.H.map(function (h) { if (h === "졸업연도") return year; var j = RH.indexOf(h); return j !== -1 && h ? rv[r][j] : ""; }));
    });
    if (add.length) G.sh.getRange(G.sh.getLastRow() + 1, 1, add.length, G.H.length).setValues(add);
    rows.slice().sort(function (a, b) { return b - a; }).forEach(function (r) { safeDeleteRows(rs, r + 1, 1); });
    rows.forEach(function (r) {
      var nm = String(rv[r][rc.name] || "").trim(), no = rc.no !== -1 ? (parseInt(rv[r][rc.no], 10) || 0) : 0;
      famLog(ss, session, "졸업", nm, no, year + "년 졸업 · 「졸업생 명단」 탭으로" + (no ? " · " + no + "번 비움" : ""));
    });
    dropDataCache(["C_GRADS"]);
    return { done: rows.length + "명을 졸업생으로 옮겼어요" + (names.length ? " (" + names.join(", ") + ")" : "") + ". 배번이 비었어요." + (feeN ? " 다 안 낸 회비 " + feeN + "건은 미납으로 남겼어요." : "") };
  }
  // ungrad: 졸업생 명단 → 선수정보 맨 끝
  var gs = ss.getSheetByName(GRAD_ROSTER_SHEET);
  if (!gs || gs.getLastRow() < 2) return { error: "졸업생 명단 탭이 비어 있어요." };
  var gv2 = gs.getDataRange().getValues(), GH = gv2[0].map(function (h) { return String(h).trim(); }), gyc = GH.indexOf("졸업연도");
  var uNo = parseInt(p.no, 10) || 0, uName = cleanText(p.name, 30), uYear = String(p.year || "").trim(), at = -1;
  for (var q = 1; q < gv2.length; q++) {
    if (rollNm(gradRowNm(gv2[q], GH)) !== rollNm(uName) || gradRowNo(gv2[q], GH) !== uNo) continue;
    if (uYear && gyc !== -1 && String(gv2[q][gyc] || "").trim() !== uYear) continue;
    at = q; break;
  }
  if (at === -1) return { error: "졸업생 명단에서 " + (uNo ? uNo + "번 " : "") + uName + " 선수를 못 찾았어요." };
  if (uNo > 0 && rc.no !== -1) for (var t = 1; t < rv.length; t++) {
    if ((parseInt(rv[t][rc.no], 10) || 0) === uNo && String(rv[t][rc.name] || "").trim())
      return { error: uNo + "번은 지금 " + String(rv[t][rc.name]).trim() + " 선수가 쓰고 있어요. 그 선수 배번을 먼저 바꾸거나, 되돌린 뒤 쓸 번호를 정해 주세요." };
  }
  var seqUsed = {}, mx = 0;
  if (rc.seq !== -1) for (var s2 = 1; s2 < rv.length; s2++) { var sq = parseInt(rv[s2][rc.seq], 10) || 0; seqUsed[sq] = 1; mx = Math.max(mx, sq); }
  var nr = RH.map(function (h) { var j = GH.indexOf(h); return j !== -1 && h ? gv2[at][j] : ""; });
  if (rc.seq !== -1) { var os = parseInt(nr[rc.seq], 10) || 0; nr[rc.seq] = (os > 0 && !seqUsed[os]) ? os : mx + 1; }
  rs.getRange(rs.getLastRow() + 1, 1, 1, nr.length).setValues([nr]);
  safeDeleteRows(gs, at + 1, 1);
  famLog(ss, session, "졸업 취소", uName, uNo, "졸업생 명단 → 선수정보로 되돌림");
  dropDataCache(["C_GRADS"]);
  return { done: uName + " 선수를 다시 명단에 넣었어요." };
}

// 🔒 v2.43.0: 주제곡 숨기기 — 「선수정보」 탭 「숨긴주제곡」 칸에 곡 키를 쉼표로 (예: "l,m1")
//   곡 키: cheer-songs.json 의 m0 · m1 … (추가 곡) · s (숏) · l (롱) — 사이트 cheerVersions 와 같음
//   숨긴 곡은 사이트가 다른 분 목록 · 재생에서 빼고, 그 선수 보호자 · 운영진에게만 「숨김」으로 보여 줌 (명단 데이터는 모두에게 같이 감)
var SONG_HIDE_COL = "숨긴주제곡";
function parseSongKeys(v) {
  var out = [];
  String(v || "").split(/[,\s]+/).forEach(function (k) { k = k.trim(); if (/^(m\d{1,2}|s|l)$/.test(k) && out.indexOf(k) < 0) out.push(k); });
  return out.slice(0, 20);
}
function handleSetHiddenSongs(ss, data) {
  var no = parseInt(data.playerNo, 10) || 0;
  var name = cleanText(data.playerName, 30);
  if (!name) return json({ result: "error", message: "선수 이름이 없습니다." });
  var keys = parseSongKeys(Array.isArray(data.keys) ? data.keys.join(",") : data.keys);
  var pSheet = getRosterSheet(ss);
  var pValues = pSheet.getDataRange().getValues();
  var headers = pValues[0];
  var rowIdx = findPlayerRow(pValues, findColIdx(headers, ["배번", "등번호", "번호"]), findColIdx(headers, ["이름", "선수이름", "성명"]), no, name);
  if (rowIdx === -1) return json({ result: "error", message: "명단에 없는 선수입니다." });
  var col = findColIdx(headers, [SONG_HIDE_COL]);
  if (col === -1) {   // 칸이 없으면 맨 오른쪽에 머리줄만 만듦 (다른 칸 · 값은 그대로)
    col = pSheet.getLastColumn();
    pSheet.getRange(1, col + 1).setValue(SONG_HIDE_COL);
  }
  pSheet.getRange(rowIdx + 1, col + 1).setNumberFormat("@").setValue(keys.join(","));
  return json({ result: "success", hideSongs: keys });
}

// ==========================================================
// 📊 v2.44.0: 주제곡 재생 통계 — 「재생통계」 탭 (날짜 · 곡 · 재생 · 가족 · 타석 · 시간대)
//   · 사이트가 휴대폰에 「어느 곡을 몇 번」만 모았다가 6시간에 한 번 묶어 보냄 (songPlays) — 이름 · 전화번호 · 기기 번호는 안 받음
//   · 곡 칸: 「배번/이름/곡키」(사이트 음악 탭과 같음) · 특별 줄: (기기) = 그날 들은 기기 수 · (시간대) = 0~23시 재생 수(쉼표)
//   · 같은 날 · 같은 곡이 두 줄이 돼도 합쳐서 셈 (아래 꼬리 줄만 고쳐 씀 → 시트를 다 읽지 않음)
//   · 학부모 화면 인기곡(pop): 최근 7일 「가족 수」 순 · 숨긴 곡 · 숨긴 선수 빼고 · 선수당 2곡 · 30곡 → bootstrap 에 실음 (추가 호출 없음)
//   · 운영진 통계(songStats): 대표 · 총무 · 코치 · 개발자만 · 기간 7 · 30 · 365일 · 10분 보관
// ==========================================================
var PLAY_SHEET = "재생통계";
var PLAY_HEAD = ["날짜", "곡", "재생", "가족", "타석", "시간대"];
var PLAY_TAIL = 900;         // 고쳐 쓸 때 읽는 꼬리 줄 수 (최근 3일치)
var PLAY_POP_TTL = 1500;     // 인기곡 보관 25분
var PLAY_STAT_TTL = 600;     // 통계 보관 10분
var PLAY_ID_RE = /^\d{1,3}\/[^\/]{1,20}\/(m\d{1,2}|s|l)$/;
function playToday(offsetDays) {
  return Utilities.formatDate(new Date(Date.now() + (offsetDays || 0) * 86400000), "Asia/Seoul", "yyyy-MM-dd");
}
function playSheet(ss, create) {
  var sh = ss.getSheetByName(PLAY_SHEET);
  if (!sh && create) {
    sh = ss.insertSheet(PLAY_SHEET);
    sh.getRange(1, 1, 1, PLAY_HEAD.length).setValues([PLAY_HEAD]).setFontWeight("bold");
    sh.getRange("A:B").setNumberFormat("@"); sh.getRange("F:F").setNumberFormat("@");
    sh.setFrozenRows(1);
  }
  return sh;
}
function playInt(v, max) { v = parseInt(v, 10); return isNaN(v) || v < 0 ? 0 : Math.min(v, max); }
function playDay(v) {
  if (v && typeof v.getFullYear === "function") return Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd");
  return String(v || "").trim();
}

// 사이트 → 묶음 받기 (토큰 없이도 받음: 잠금 화면에서 노래만 듣다가 로그인이 끝난 분 것도 세려고) · 값은 모두 상한으로 자름
function handleSongPlays(ss, data) {
  if (!rateOk("plays", 600, 3600)) return json({ result: "error", message: "busy" });
  var days = Array.isArray(data.d) ? data.d.slice(0, 4) : [];
  var lo = playToday(-3), hi = playToday(1), add = {}, n = 0;
  var bump = function (day, song, p, f, b, h) {
    var k = day + "|" + song, o = add[k] || (add[k] = { day: day, song: song, p: 0, f: 0, b: 0, h: null });
    o.p += p; o.f += f; o.b += b;
    if (h) { o.h = o.h || []; for (var i = 0; i < 24; i++) o.h[i] = (o.h[i] || 0) + h[i]; }
  };
  days.forEach(function (d) {
    var day = String(d && d.day || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < lo || day > hi) return;
    var s = d.s && typeof d.s === "object" ? d.s : {}, ids = Object.keys(s).slice(0, 160), tot = 0;
    ids.forEach(function (id) {
      if (!PLAY_ID_RE.test(id)) return;
      var v = Array.isArray(s[id]) ? s[id] : [];
      var p = playInt(v[0], 30), f = playInt(v[1], 1), b = playInt(v[2], 20);
      if (!p && !f && !b) return;
      bump(day, id, p, f, b, null); tot += p; n++;
    });
    if (playInt(d.f, 1)) bump(day, "(기기)", 0, 1, 0, null);
    if (Array.isArray(d.h) && d.h.length === 24) {
      var h = d.h.map(function (x) { return playInt(x, 60); });
      bump(day, "(시간대)", 0, 0, 0, h);
    }
  });
  var keys = Object.keys(add);
  if (!keys.length) return json({ result: "success", n: 0 });
  var sh = playSheet(ss, true), last = sh.getLastRow(), start = Math.max(2, last - PLAY_TAIL + 1);
  var tail = last >= start ? sh.getRange(start, 1, last - start + 1, PLAY_HEAD.length).getValues() : [];
  var at = {};
  tail.forEach(function (r, i) { at[playDay(r[0]) + "|" + String(r[1])] = i; });
  var fresh = [], touched = false;
  keys.forEach(function (k) {
    var o = add[k], hs = o.h ? o.h.join(",") : "";
    if (Object.prototype.hasOwnProperty.call(at, k)) {
      var r = tail[at[k]];
      r[2] = playInt(r[2], 1e9) + o.p; r[3] = playInt(r[3], 1e9) + o.f; r[4] = playInt(r[4], 1e9) + o.b;
      if (o.h) { var old = String(r[5] || "").split(","); r[5] = o.h.map(function (x, i) { return x + playInt(old[i], 1e9); }).join(","); }
      touched = true;
    } else fresh.push([o.day, o.song, o.p, o.f, o.b, hs]);
  });
  if (touched) sh.getRange(start, 1, tail.length, PLAY_HEAD.length).setValues(tail);
  if (fresh.length) sh.getRange(last + 1, 1, fresh.length, PLAY_HEAD.length).setNumberFormat("@").setValues(fresh);
  return json({ result: "success", n: n });
}

// 기간 안의 줄 읽기 — 7일 이하면 꼬리만, 그 넘으면 시트 전체
function readPlayRows(ss, days) {
  var sh = playSheet(ss, false); if (!sh) return [];
  var last = sh.getLastRow(); if (last < 2) return [];
  var start = days <= 8 ? Math.max(2, last - 2999) : 2;
  var cut = playToday(-(days - 1)), out = [];
  sh.getRange(start, 1, last - start + 1, PLAY_HEAD.length).getValues().forEach(function (r) {
    var d = playDay(r[0]); if (d >= cut) out.push([d, String(r[1] || ""), playInt(r[2], 1e9), playInt(r[3], 1e9), playInt(r[4], 1e9), String(r[5] || "")]);
  });
  return out;
}
// 🔢 v2.80.0 (D43): 곡 id 「8/(이름)/s」 → 지금 배번 「1/(이름)/s」 (배번이 바뀌어도 옛 재생 수 · 인기곡이 이어짐)
function playIdCanon(id) {
  var m = String(id).match(/^(\d{1,3})\/([^\/]+)\/(.+)$/);
  if (!m) return id;
  var c = canonNo(m[1], m[2]);
  return c === parseInt(m[1], 10) ? id : c + "/" + m[2] + "/" + m[3];
}
function playAggregate(rows) {
  var by = {}, hours = [], dev = {}, plays = 0, bat = 0, dayset = {};
  for (var i = 0; i < 24; i++) hours.push(0);
  rows.forEach(function (r) {
    var d = r[0], id = playIdCanon(r[1]);
    if (id === "(기기)") { dev[d] = (dev[d] || 0) + r[3]; return; }
    if (id === "(시간대)") { r[5].split(",").forEach(function (x, i) { if (i < 24) hours[i] += playInt(x, 1e9); }); return; }
    var o = by[id] || (by[id] = [id, 0, 0, 0]);
    o[1] += r[2]; o[2] += r[3]; o[3] += r[4]; plays += r[2]; bat += r[4]; dayset[d] = 1;
  });
  var devDays = Object.keys(dev), devSum = devDays.reduce(function (a, d) { return a + dev[d]; }, 0);
  var songs = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b[1] - a[1] || b[2] - a[2]; });
  return { plays: plays, bat: bat, hours: hours, songs: songs, days: Object.keys(dayset).length, famAvg: devDays.length ? Math.round(devSum / devDays.length * 10) / 10 : 0, famMax: devDays.reduce(function (a, d) { return Math.max(a, dev[d]); }, 0) };
}
// 🔥 v2.58.0 (D28-01 하코 12-05): 인기 점수 = 들은 가족 수 w% + 재생 「등수」 점수 (100-w)%
//   · 재생은 몇 번을 들어도 그대로 셈(상한 없음). 다만 점수에는 「몇 번」 대신 「몇 등」으로 넣어, 한 기기 반복 재생이 순위를 독차지하지 않게
//   · 가족 수: 사이트 v2.194.0 부터 같은 휴대폰은 한 곡을 7일에 한 번만 「가족 1」로 보냄 → 7일 합계 ≈ 서로 다른 기기 수
//   · 설정(속성 POP_CFG, 대표님 · 개발자): on 켜기 · w 가족 비율 50~100 · days 7/14/30 · per 선수당 곡 수 1~3
function getPopCfg() {
  var d = { on: true, w: 70, days: 7, per: 2 };
  try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty("POP_CFG") || "null"); if (v) {
    if (typeof v.on === "boolean") d.on = v.on;
    var w = parseInt(v.w, 10); if (w >= 50 && w <= 100) d.w = Math.round(w / 10) * 10;
    if ([7, 14, 30].indexOf(v.days) !== -1) d.days = v.days;
    if ([1, 2, 3].indexOf(v.per) !== -1) d.per = v.per;
  } } catch (e) {}
  return d;
}
function setPopCfg(v) {
  v = v || {}; if (typeof v === "string") { try { v = JSON.parse(v); } catch (e) { v = {}; } }
  var o = { on: v.on === true || v.on === "true", w: parseInt(v.w, 10), days: parseInt(v.days, 10), per: parseInt(v.per, 10) };
  PropertiesService.getScriptProperties().setProperty("POP_CFG", JSON.stringify(o));
  dropDataCache(["C_POP", "C_STAT_7", "C_STAT_30", "C_STAT_365"]);
  return getPopCfg();
}
// songs([id, 재생, 가족, 타석]) 에 점수(0~100)를 붙임 → [id, 재생, 가족, 타석, 점수]
function popScore(songs, w) {
  var heard = songs.filter(function (s) { return s[1] > 0; }), n = heard.length || 1;
  var fMax = Math.max(1, Math.max.apply(null, songs.map(function (s) { return s[2]; }).concat([0])));
  var ps = heard.map(function (s) { return s[1]; }).sort(function (a, b) { return a - b; });
  var rankOf = function (p) { if (p <= 0) return 0; var lo = 0, hi = ps.length; while (lo < hi) { var m = (lo + hi) >> 1; if (ps[m] <= p) lo = m + 1; else hi = m; } return lo / n; };
  return songs.map(function (s) { return [s[0], s[1], s[2], s[3], Math.round((w * s[2] / fMax + (100 - w) * rankOf(s[1])) * 10) / 10]; });
}
// 학부모 화면 인기곡 — 곡 id 순서만 (숫자는 보내지 않음)
function songPopList(ss) {
  return cachedData("C_POP", function () {
    var cfg = getPopCfg(); if (!cfg.on) return [];
    var a = playAggregate(readPlayRows(ss, cfg.days));
    var hide = {}, live = {};
    try { readRosterRaw(ss).forEach(function (p) { var pid = (p.no || 0) + "/" + p.name; if (p.visible === false) return; live[pid] = 1; (p.hideSongs || []).forEach(function (k) { hide[pid + "/" + k] = 1; }); }); } catch (e) {}
    var per = {}, out = [];
    popScore(a.songs, cfg.w).sort(function (x, y) { return y[4] - x[4] || y[2] - x[2] || y[1] - x[1]; }).forEach(function (s) {
      if (out.length >= 30 || s[1] < 1) return;
      var pid = s[0].replace(/\/[^\/]+$/, "");
      if (!live[pid] || hide[s[0]] || (per[pid] || 0) >= cfg.per) return;
      per[pid] = (per[pid] || 0) + 1; out.push(s[0]);
    });
    return out;
  });
}
DATA_TTL.C_POP = PLAY_POP_TTL;
// 운영진 통계 — 지금 기간 + 바로 앞 기간 재생 수(늘었나 줄었나)
function songStatsData(ss, days) {
  days = [7, 30, 365].indexOf(days) >= 0 ? days : 30;
  var key = "C_STAT_" + days;
  return cachedData(key, function () {
    var rows = readPlayRows(ss, days * 2), cut = playToday(-(days - 1));
    var now = [], prev = [];
    rows.forEach(function (r) { (r[0] >= cut ? now : prev).push(r); });
    var a = playAggregate(now), b = playAggregate(prev), cfg = getPopCfg(), rep = {};
    now.forEach(function (r) { if (r[2] >= 30 && r[1].charAt(0) !== "(") rep[playIdCanon(r[1])] = 1; });   // 🔁 v2.58.0: 하루 30회 넘게 재생된 곡 (반복 재생 의심 표시 · 운영진만)
    a.songs = popScore(a.songs, cfg.w).map(function (s) { s.push(rep[s[0]] ? 1 : 0); return s; }).sort(function (x, y) { return y[4] - x[4] || y[1] - x[1]; });
    return { result: "success", popCfg: cfg, days: days, from: cut, to: playToday(0), plays: a.plays, prevPlays: b.plays, bat: a.bat, hours: a.hours, songs: a.songs, dataDays: a.days, famAvg: a.famAvg, famMax: a.famMax, at: Date.now() };
  });
}
DATA_TTL.C_STAT_7 = PLAY_STAT_TTL; DATA_TTL.C_STAT_30 = PLAY_STAT_TTL; DATA_TTL.C_STAT_365 = PLAY_STAT_TTL;

// 명단/연락망 시트에서 선수 행 찾기 (배번 우선, 없으면 이름)
function findPlayerRow(values, noCol, nameCol, no, name) {
  for (var i = 1; i < values.length; i++) {
    var rNo = noCol !== -1 ? (parseInt(values[i][noCol], 10) || 0) : 0;
    var rName = nameCol !== -1 ? String(values[i][nameCol] || '').trim() : '';
    if ((no > 0 && rNo === no) || (no === 0 && rName === name)) return i;
  }
  return -1;
}


// ==========================================================
// 🦉 v2.45.0: 부캉이가 못 알아들은 말 모으기 — 「부캉이 못 알아들은 말」 탭 (말 · 횟수 · 기기 · 처음 · 마지막 · 앱 버전)
//   · 사이트가 휴대폰에 적어 두었다가 하루에 한 번 묶어 보냄 (bkaMiss) — 로그인한 사람만 · 누가 보냈는지는 안 적음
//   · 선수 이름은 사이트가 ○○○ 로 가려서 보냄 · 여기서도 긴 숫자(3자리 넘게) · 비밀번호 같은 낱말이 든 말은 버림
//   · 한글 · 영문 · 숫자 · 몇 가지 문장 부호만 남김 (수식 · 그림 글자 막기) · 2,000줄까지 (넘으면 새 말은 안 받고 횟수만 더함)
//   · 모인 말을 보고 부캉이 사전(bukang-data.js)을 늘림 → 모든 사람의 부캉이가 같이 똑똑해짐
// ==========================================================
var BKA_SHEET = "부캉이 못 알아들은 말";
var BKA_HEAD = ["말", "횟수", "기기", "처음", "마지막", "앱 버전"];
var BKA_MAX = 2000;
function bkaKey(s) { return String(s || "").replace(/[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ○]/g, "").toLowerCase(); }
function bkaClean(v) {
  var q = String(v == null ? "" : v).replace(/[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ ○.,?!~%+\-]/g, " ").replace(/\s+/g, " ").replace(/^[+\-.,?!~% ]+/, "").trim().slice(0, 40);
  var k = bkaKey(q);
  if (k.length < 2 || /\d{3,}/.test(q) || /비밀번호|비번|암호|패스워드|인증번호|로그인코드|계좌/.test(k)) return "";
  return q;
}
function bkaSheet(ss, create) {
  var sh = ss.getSheetByName(BKA_SHEET);
  if (!sh && create) {
    sh = ss.insertSheet(BKA_SHEET);
    sh.getRange(1, 1, 1, BKA_HEAD.length).setValues([BKA_HEAD]).setFontWeight("bold");
    sh.getRange("A:A").setNumberFormat("@"); sh.getRange("D:F").setNumberFormat("@");
    sh.setFrozenRows(1);
  }
  return sh;
}
function handleBkaMiss(ss, data, session) {
  if (!session) return json({ result: "error", message: "login" });
  if (!rateOk("bkamiss", 300, 3600)) return json({ result: "error", message: "busy" });
  var rows = Array.isArray(data.d) ? data.d.slice(0, 30) : [], add = {}, keys = [];
  rows.forEach(function (r) {
    if (!Array.isArray(r)) return;
    var q = bkaClean(r[0]); if (!q) return;
    var k = bkaKey(q), n = playInt(r[1], 20) || 1;
    if (add[k]) add[k].n += n; else { add[k] = { q: q, n: n }; keys.push(k); }
  });
  if (!keys.length) return json({ result: "success", n: 0 });
  var ver = /^[0-9.]{1,12}$/.test(String(data.v || "")) ? String(data.v) : "";
  var day = playToday(0);
  var sh = bkaSheet(ss, true), last = sh.getLastRow();
  var body = last >= 2 ? sh.getRange(2, 1, last - 1, BKA_HEAD.length).getValues() : [];
  var at = {};
  body.forEach(function (r, i) { at[bkaKey(r[0])] = i; });
  var fresh = [], touched = false, n = 0;
  keys.forEach(function (k) {
    var o = add[k];
    if (Object.prototype.hasOwnProperty.call(at, k)) {
      var r = body[at[k]];
      r[1] = playInt(r[1], 1e9) + o.n; r[2] = playInt(r[2], 1e9) + 1; r[3] = playDay(r[3]); r[4] = day; if (ver) r[5] = ver; else r[5] = String(r[5] || "");
      touched = true; n++;
    } else if (body.length + fresh.length < BKA_MAX) { fresh.push([o.q, o.n, 1, day, day, ver]); n++; }
  });
  if (touched) sh.getRange(2, 1, body.length, BKA_HEAD.length).setValues(body);
  if (fresh.length) {
    var rg = sh.getRange(last + 1, 1, fresh.length, BKA_HEAD.length);
    rg.setNumberFormat("@"); rg.setValues(fresh);
    sh.getRange(last + 1, 2, fresh.length, 2).setNumberFormat("0");
  }
  return json({ result: "success", n: n });
}

// ==========================================================
// 🚀 [POST 요청 처리]
// ==========================================================
function doPost(e) {
  _dataMemo = null;
  // 없어진 기능을 예전 앱이 보내면 잠금 없이 바로 끝냄 (실시간 접속 · 활동 로그 · 공지 읽음) — 사진 · 일정 저장을 막지 않게
  try {
    var pd = JSON.parse(e && e.postData ? e.postData.contents : "{}");
    if (pd && pd.action === "presence") return json({ result: "success" });   // v2.14.0: 실시간 접속 알림 없앰 — 예전 앱이 보내도 잠금 없이 바로 끝냄
    if (pd && pd.action === "logActivity") return json({ result: "success" });   // v2.15.0: 보안 활동 로그 없앰 — 예전 앱이 보내도 시트에 안 쓰고 바로 끝냄
    if (pd && pd.action === "viewNotice") return json({ result: "success" });   // v2.20.0: 공지 조회수 · 읽은 사람 없앰 — 예전 앱이 보내도 시트에 안 쓰고 바로 끝냄
  } catch (err0) {}

  var lock = LockService.getScriptLock();
  var locked = lock.tryLock(30000);

  try {
    if (!locked) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 시도해 주세요." });

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var data = JSON.parse(e.postData ? e.postData.contents : "{}");

    if (data.key !== API_KEY) return json({ result: "error", message: "unauthorized" });
    if (ALLOWED_POST_ACTIONS.indexOf(data.action) === -1) return json({ result: "error", message: "unknown action" });
    if (data.action === "songPlays") return handleSongPlays(ss, data);   // 📊 v2.44.0: 주제곡 재생 묶음 (토큰 없이도 · 값은 상한으로 자름)

    // ---- 로그인/로그아웃: 토큰 발급·폐기 ----
    if (data.action === "login")  return handleLogin(ss, data);
    if (data.action === "logout") { dropSession(data.token); return json({ result: "success" }); }

    // ---- 그 외 모든 쓰기 요청: 토큰(세션)으로 역할·자녀범위를 서버에서 직접 검사 ----
    var session = resolveSession(data.token);
    var role = session ? session.role : null;
    var a = data.action;

    if (a === "bkaMiss") return handleBkaMiss(ss, data, session);   // 🦉 v2.45.0: 부캉이가 못 알아들은 말 묶음 (로그인한 사람만 · 누가 보냈는지는 안 적음)

    if (a === "saveEvents" || a === "deleteEvent" || a === "saveNotice" || a === "deleteNotice") {
      if (!canEditScheduleRole(role)) return json({ result: "error", message: "일정/공지를 수정할 권한이 없습니다." });
    } else if (a === "saveVenue" || a === "deleteVenue") {   // v2.7.0: 🏟️ 구장 정보는 대표님 · 개발자만
      if (!(role === "super" || role === "dev")) return json({ result: "error", message: "구장 정보는 대표님만 수정할 수 있습니다." });
    } else if (a === "saveAttend") {   // 🙋 v2.49.0: 참석 · 이동 응답 — 학부모는 내 아이만(handleSaveAttend 가 검사), 운영진은 대신 입력 가능
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 응답할 수 있어요." });
    } else if (a === "saveRoll") {   // 📋 v2.71.0: 출석 부르기는 운영진만 (대표님 · 개발자 · 코치진 · 총무님)
      if (!isAdminRole(role)) return json({ result: "error", message: "출석은 운영진만 부를 수 있어요." });
    } else if (a === "saveHw") {   // 🏠 v2.72.0: 집 숙제 내기 · 고치기 · 지우기는 운영진만
      if (!isAdminRole(role)) return json({ result: "error", message: "집 숙제는 운영진만 낼 수 있어요." });
    } else if (a === "saveFee") {   // 💰 v2.74.0: 회비 · 장부는 총무님 · 대표님 · 개발자만 (코치진도 안 됨)
      if (!canMoneyRole(role)) return json({ result: "error", message: "회비 · 장부는 총무님 · 대표님만 고칠 수 있어요." });
    } else if (a === "savePoll") {   // 🗳 v2.73.0: 투표 만들기 · 마감 · 지우기는 운영진만
      if (!isAdminRole(role)) return json({ result: "error", message: "투표는 운영진만 만들 수 있어요." });
    } else if (a === "saveCarplan") {   // 🚗 v2.49.0: 차량 배정은 운영진만
      if (!isAdminRole(role)) return json({ result: "error", message: "차량 배정은 운영진만 할 수 있어요." });
    } else if (a === "saveGameRecord") {   // ⚾ v2.46.0: 경기 기록은 대표님 · 개발자만
      if (!(role === "super" || role === "dev")) return json({ result: "error", message: "경기 기록은 대표님만 저장할 수 있습니다." });
    } else if (a === "changeJerseyNo") {   // 🔢 v2.78.0 (D40-03): 배번 바꾸기 — 누가 바꿀 수 있는지는 NOCHG_CFG.who
      if (!canChangeNoRole(role)) return json({ result: "error", message: "배번은 대표님만 바꿀 수 있어요." });
    } else if (a === "setUniformActive" || a === "setGamesOn" || a === "setRankPub" || a === "setPopCfg" || a === "setVsCfg" || a === "setDeployCheck" || a === "setJerseyColors" || a === "setNoChgCfg") {
      if (!(role === "super" || role === "dev")) return json({ result: "error", message: "권한이 없습니다." });
    } else if (a === "setHiddenSongs" && (role === "sub" || role === "general")) {
      // 🔒 v2.43.0: 코치진 · 총무님은 모든 선수 곡을 숨기고 되돌릴 수 있음 (대표 · 개발자는 아래 scopeHasPlayer 가 허용)
    } else if (a === "uploadPhoto" || a === "deletePhoto" || a === "updatePlayerInfo" || a === "setHiddenSongs") {
      var _no = parseInt(data.playerNo, 10) || 0, _nm = cleanText(data.playerName, 30);
      if (!scopeHasPlayer(session, _no, _nm)) return json({ result: "error", message: "본인 자녀 정보만 수정할 수 있습니다." });
      // 🔒 v2.40.0: 웹으로 처음 등록하고 아직 대표님 · 총무님 확인 전(비상연락망 노란 칸)이면 수정 막음 — 관리자는 그대로
      if (role === "parent") {
        if (contactPending(ss, session.phone, _no, _nm)) return json({ result: "error", pending: true, message: "대표님 · 총무님이 등록을 확인한 뒤에 사진 · 정보를 고칠 수 있어요." });
      }
    } else if (a === "submitOrder" || a === "cancelOrder") {
      if (!session) return json({ result: "error", message: "인증이 필요합니다." });   // 권한 · 자녀 범위 · 마감은 handleSubmitOrder / handleCancelOrder 가 세션으로 직접 검사 (v2.41.0)
    } else if (a === "changeAdminPw") {
      if (!canChangePwRole(role)) return json({ result: "error", message: "권한이 없습니다." });
    } else if (a === "registerContact") {
      if (!rateOk("reg_" + cleanText(data.clientId, 40), 10, 600)) return json({ result: "error", message: "잠시 후 다시 시도해 주세요." });
    }

    var _res = (function () { switch (data.action) {
      case "uploadPhoto":       return handleUploadPhoto(ss, data);
      case "deletePhoto":       return handleDeletePhoto(ss, data);
      case "updatePlayerInfo":  return handleUpdatePlayerInfo(ss, data);
      case "setHiddenSongs":    return handleSetHiddenSongs(ss, data);   // 🔒 v2.43.0
      case "saveEvents":        return handleSaveEvents(ss, data, session);   // 🔔 v2.70.0: 바뀐 일정 기록에 역할 이름
      case "deleteEvent":       return handleDeleteEvent(ss, data);
      case "saveVenue":         return handleSaveVenue(ss, data);     // v2.6.0: 📍 구장 등록/수정
      case "deleteVenue":       return handleDeleteVenue(ss, data);
      case "saveGameRecord":    return handleSaveGameRecord(ss, data);   // ⚾ v2.46.0
      case "changeJerseyNo":    return handleChangeJerseyNo(ss, data, session);   // 🔢 v2.78.0
      case "setNoChgCfg":       return json({ result: "success", noChgCfg: setNoChgCfg(data.cfg) });   // 🔢 v2.78.0
      case "saveAttend":        return handleSaveAttend(ss, data, session);   // 🙋 v2.49.0
      case "saveCarplan":       return handleSaveCarplan(ss, data);           // 🚗 v2.49.0
      case "saveRoll":          return handleSaveRoll(ss, data, session);     // 📋 v2.71.0
      case "saveHw":            return handleSaveHw(ss, data, session);       // 🏠 v2.72.0
      case "savePoll":          return handleSavePoll(ss, data, session);     // 🗳 v2.73.0
      case "saveFee":           return handleSaveFee(ss, data, session);      // 💰 v2.74.0
      case "saveNotice":        return handleSaveNotice(ss, data);
      case "deleteNotice":      return handleDeleteNotice(ss, data);
      case "submitOrder":       return handleSubmitOrder(ss, data, session);
      case "cancelOrder":       return handleCancelOrder(ss, data, session);
      case "registerContact":   return handleRegisterContact(ss, data);
      case "setUniformActive":
        setUniformActive(data.active === true || data.active === "true");
        return json({ result: "success", uniformActive: getUniformActive() });
      case "setGamesOn":   // 🎮 v2.54.0
        setGamesOn(data.active === true || data.active === "true");
        return json({ result: "success", gamesOn: getGamesOn() });
      case "setRankPub":   // 🏅 v2.56.0
        return json({ result: "success", rankPub: setRankPub(data.cfg) });
      case "setPopCfg":    // 🔥 v2.58.0 (D28-01)
        return json({ result: "success", popCfg: setPopCfg(data.cfg) });
      case "setVsCfg":     // 🤝 v2.60.0 (D32-02)
        return json({ result: "success", vsCfg: setVsCfg(data.cfg) });
      case "setDeployCheck":   // 🩺 v2.77.1: 배포 점검 창구 켜기 · 끄기 (대표님 · 개발자)
        setDeployCheckOn(data.active === true || data.active === "true");
        return json({ result: "success", deployCheck: getDeployCheckOn() });
      case "setJerseyColors":
        return json({ result: "success", jerseyColors: setJerseyColors(data.colors) });
      case "verifyAdminPw":       return handleVerifyAdminPw(ss, data);
      case "changeAdminPw":       return handleChangeAdminPw(ss, data);
    }
    return json({ result: "error", message: "unhandled" }); })();
    dropDataCache(DATA_DROP[data.action] || []);   // ⚡ v2.13.0: 바뀐 부분만 캐시 비움
    return _res;
  } catch (err) {
    return json({ result: "error", message: err.toString() });
  } finally {
    if (locked) lock.releaseLock();
  }
}

// v2.11.1 — 줄 지우기 (안전하게)
//   구글 시트는 고정 줄(맨 위 제목 줄)만 남기고 나머지 줄을 전부 지우는 걸 막는다 (「고정되지 않은 행을 모두 삭제할 수 없습니다」)
//   → 탭이 빈 줄 없이 꽉 찬 상태에서 남은 줄을 다 지우면 전체 삭제가 거절됐음
//   → 그렇게 될 때만 맨 아래에 빈 줄 하나를 먼저 붙여 두고 지운다
function safeDeleteRows(sh, start, count) {
  if (!(count > 0)) return;
  var max = sh.getMaxRows(), frozen = sh.getFrozenRows();
  if (max - count <= frozen) sh.insertRowsAfter(max, 1);
  sh.deleteRows(start, count);
}

// [2] 사진 업로드 (1MB 이하 JPEG만)
function handleUploadPhoto(ss, data) {
  var no = parseInt(data.playerNo, 10) || 0;
  var name = cleanText(data.playerName, 30);
  if (!name) return json({ result: "error", message: "선수 이름이 없습니다." });

  var b64 = String(data.base64Data || "");
  if (!b64 || b64.length > 1400000) return json({ result: "error", message: "사진 용량이 너무 큽니다. (1MB 이하)" });

  var bytes;
  try { bytes = Utilities.base64Decode(b64); }
  catch (e1) { return json({ result: "error", message: "사진 데이터 형식 오류" }); }
  // JPEG 시그니처 (FF D8) - Apps Script 바이트는 부호 있는 값
  if (bytes.length < 4 || bytes[0] !== -1 || bytes[1] !== -40) {
    return json({ result: "error", message: "JPEG 사진만 등록할 수 있습니다." });
  }

  var pSheet = getRosterSheet(ss);
  var pValues = pSheet.getDataRange().getValues();
  var headers = pValues[0];
  var noCol = findColIdx(headers, ["배번", "등번호", "번호"]);
  var nameCol = findColIdx(headers, ["이름", "선수이름", "성명"]);
  var linkCol = findColIdx(headers, ["사진링크", "드라이브사진", "사진URL"]);

  var rowIdx = findPlayerRow(pValues, noCol, nameCol, no, name);
  if (rowIdx === -1) return json({ result: "error", message: "명단에 없는 선수입니다." });

  var folderName = "대연초_선수사진";
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var filename = "No_" + no + "_" + name + ".jpg";
  var blob = Utilities.newBlob(bytes, "image/jpeg", filename);
  var oldFiles = folder.getFilesByName(filename);
  while (oldFiles.hasNext()) oldFiles.next().setTrashed(true);

  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var directUrl = "https://lh3.googleusercontent.com/d/" + file.getId();

  if (linkCol === -1) {
    linkCol = headers.length;
    pSheet.getRange(1, linkCol + 1).setValue("사진링크");
  }
  pSheet.getRange(rowIdx + 1, linkCol + 1).setValue(directUrl);

  return json({ result: "success", url: directUrl });
}

// [3] 사진 삭제 (기본 이미지 복원)
function handleDeletePhoto(ss, data) {
  var no = parseInt(data.playerNo, 10) || 0;
  var name = cleanText(data.playerName, 30);
  if (!name) return json({ result: "error", message: "선수 이름이 없습니다." });

  var folders = DriveApp.getFoldersByName("대연초_선수사진");
  if (folders.hasNext()) {
    var folder = folders.next();
    var oldFiles = folder.getFilesByName("No_" + no + "_" + name + ".jpg");
    while (oldFiles.hasNext()) oldFiles.next().setTrashed(true);
  }

  var pSheet = getRosterSheet(ss);
  var pValues = pSheet.getDataRange().getValues();
  var headers = pValues[0];
  var noCol = findColIdx(headers, ["배번", "등번호", "번호"]);
  var nameCol = findColIdx(headers, ["이름", "선수이름", "성명"]);
  var linkCol = findColIdx(headers, ["사진링크", "드라이브사진", "사진URL"]);

  if (linkCol !== -1) {
    var rowIdx = findPlayerRow(pValues, noCol, nameCol, no, name);
    if (rowIdx !== -1) pSheet.getRange(rowIdx + 1, linkCol + 1).setValue("");
  }
  return json({ result: "success" });
}

// [3-1] 학부모 본인 선수 정보 수정 (투타/생년월일/키(신장)/몸무게 + 공개여부)
//   ⚠️ uploadPhoto/deletePhoto와 동일한 보안 모델: 서버는 "진짜 그 선수의 학부모인지"를
//   구분할 방법이 없고, API_KEY만 맞으면 누구나 호출 가능하다. 클라이언트(index.html/player.html)에서
//   isParentOfPlayer() 로 화면상 접근을 막아 두었을 뿐이니, 참고할 것.
function handleUpdatePlayerInfo(ss, data) {
  var no = parseInt(data.playerNo, 10) || 0;
  var name = cleanText(data.playerName, 30);
  if (!name) return json({ result: "error", message: "선수 이름이 없습니다." });

  var pSheet = getRosterSheet(ss);
  var pValues = pSheet.getDataRange().getValues();
  var headers = pValues[0];
  var noCol = findColIdx(headers, ["배번", "등번호", "번호"]);
  var nameCol = findColIdx(headers, ["이름", "선수이름", "성명"]);

  var rowIdx = findPlayerRow(pValues, noCol, nameCol, no, name);
  if (rowIdx === -1) return json({ result: "error", message: "명단에 없는 선수입니다." });

  var btCol = findColIdx(headers, ["투타", "투/타"]);
  var birthCol = findColIdx(headers, ["생년월일", "생일"]);
  var heightCol = findColIdx(headers, ["키", "신장"]);
  var weightCol = findColIdx(headers, ["몸무게", "체중"]);
  var birthOpenCol = findColIdx(headers, ["생년월일공개", "생일공개"]);
  var heightOpenCol = findColIdx(headers, ["키공개"]);
  var weightOpenCol = findColIdx(headers, ["몸무게공개"]);

  var sheetRow = rowIdx + 1;
  var bt = cleanText(data.bt, 10);
  var birth = cleanText(data.birth, 20);
  var height = digitsOnly(data.height, 6);
  var weight = digitsOnly(data.weight, 6);

  if (btCol !== -1) pSheet.getRange(sheetRow, btCol + 1).setNumberFormat("@").setValue(bt);
  if (birthCol !== -1) pSheet.getRange(sheetRow, birthCol + 1).setNumberFormat("@").setValue(birth);
  if (heightCol !== -1) pSheet.getRange(sheetRow, heightCol + 1).setValue(height);
  if (weightCol !== -1) pSheet.getRange(sheetRow, weightCol + 1).setValue(weight);
  if (birthOpenCol !== -1) pSheet.getRange(sheetRow, birthOpenCol + 1).setValue(data.hideBirth === true || data.hideBirth === "true" ? "OFF" : "ON");
  if (heightOpenCol !== -1) pSheet.getRange(sheetRow, heightOpenCol + 1).setValue(data.hideHeight === true || data.hideHeight === "true" ? "OFF" : "ON");
  if (weightOpenCol !== -1) pSheet.getRange(sheetRow, weightOpenCol + 1).setValue(data.hideWeight === true || data.hideWeight === "true" ? "OFF" : "ON");

  return json({ result: "success" });
}

// [4] 👕 유니폼 주문 접수 · 수정 · 취소 (v2.41.0)
//   - 선수 1명 = 시트 1줄. 동명이인은 배번 우선, 배번이 없으면 이름+학년으로 줄을 찾음
//   - v2.41.0: 앱이 답을 읽을 수 있게 GET 으로도 받음(myOrder · submitOrder · cancelOrder) — 예전 POST 는 실패해도 「완료」로 보였음
//   - v2.41.0: 「화면 그대로 바꾸기」(replace) — 체크를 푼 품목은 칸을 비움 (예전엔 건너뛰어 품목을 뺄 수 없었음)
//   - v2.41.0: 보호자는 내 자녀만 · 접수 기간에만 (마감 뒤 수정 · 취소는 대표님 · 개발자만)
//   - v2.41.0: 시트 맨 오른쪽에 「응원복」 · 「신청자」 · 「상태」 칸이 없으면 머리줄만 만들어 씀 (기존 칸 · 값은 그대로)
//   - v2.41.0: 신청 · 수정 · 취소마다 「유니폼 변경기록」 탭에 이전 → 새 내용을 한 줄 남김 (빠진 품목도 되살릴 수 있게)
var ORDER_EXTRA_COLS = ["응원복", "신청자", "상태"];

function orderSheetInfo(ss) {
  var sh = getUniformSheet(ss);
  if (!sh) return null;
  var values = sh.getDataRange().getValues();
  var headers = values[0].map(function (h) { return String(h).trim(); });
  return {
    sheet: sh, values: values, headers: headers,
    nameIdx: findColIdx(headers, ["선수이름", "이름", "성명"]),
    noIdx: findColIdx(headers, ["배번", "등번호", "번호"]),
    gradeIdx: findColIdx(headers, ["학년", "구분"]),
    hIdx: findColIdx(headers, ["키", "신장"]),
    wIdx: findColIdx(headers, ["몸무게", "체중"]),
    dateIdx: findColIdx(headers, ["신청날짜", "접수일자"]),
    byIdx: findColIdx(headers, ["신청자"]),
    stIdx: findColIdx(headers, ["상태"])
  };
}

// 쓰기 전에만 부름: 없는 칸(응원복 · 신청자 · 상태)의 머리줄을 맨 오른쪽에 만듦
function ensureOrderCols(info) {
  var made = false;
  ORDER_EXTRA_COLS.forEach(function (name) {
    if (findColIdx(info.headers, name) !== -1) return;
    var col = info.headers.length + 1;
    info.sheet.getRange(1, col).setValue(name);
    info.headers.push(name);
    made = true;
  });
  if (made) {
    info.byIdx = findColIdx(info.headers, ["신청자"]);
    info.stIdx = findColIdx(info.headers, ["상태"]);
  }
}

// 🧾 변경 기록: 신청 · 수정 · 취소를 「유니폼 변경기록」 탭에 한 줄씩 쌓음 (지워진 품목도 여기 남음 · 탭이 없으면 만듦)
//   기록을 못 써도 접수는 그대로 진행 (같은 요청 안에서 쓰므로 앱이 서버를 더 부르지 않음)
var ORDER_LOG_SHEET = "유니폼 변경기록";
function orderItemsText(items) {
  var out = [];
  ALLOWED_ORDER_ITEMS.forEach(function (k) { if (items && items[k]) out.push(k + " " + items[k]); });
  return out.join(" / ");
}
function logOrderChange(ss, kind, no, name, by, beforeItems, afterItems, dateStr) {
  try {
    var sh = ss.getSheetByName(ORDER_LOG_SHEET);
    if (!sh) {
      sh = ss.insertSheet(ORDER_LOG_SHEET, ss.getSheets().length);
      sh.appendRow(["시각", "배번", "선수이름", "구분", "신청자", "이전 내용", "새 내용"]);
      sh.setFrozenRows(1);
    }
    sh.appendRow([dateStr, no > 0 ? no : "", name, kind, by || "", orderItemsText(beforeItems), orderItemsText(afterItems)]);
  } catch (eLog) {}
}

function findOrderRow(info, reqNo, reqName, reqGrade) {
  var v = info.values;
  for (var i = 1; i < v.length; i++) {
    var rName = info.nameIdx !== -1 ? String(v[i][info.nameIdx] || '').trim() : '';
    var rNo = info.noIdx !== -1 ? (parseInt(v[i][info.noIdx], 10) || 0) : 0;
    var rGrade = info.gradeIdx !== -1 ? String(v[i][info.gradeIdx] || '').replace(/[^0-9]/g, '') : '';
    if (reqNo > 0 && rNo > 0) { if (canonNo(reqNo, reqName) === canonNo(rNo, rName || reqName)) return i; }   // 🔢 v2.80.0 (D43): 배번이 바뀐 뒤에도 옛 배번으로 낸 신청을 우리 아이 것으로 (새 줄이 하나 더 생기지 않게)
    else if (rName === reqName) { if (!reqGrade || !rGrade || reqGrade === rGrade) return i; }
  }
  return -1;
}

function orderItemsOfRow(info, row) {
  var items = {}, has = false;
  ALLOWED_ORDER_ITEMS.forEach(function (k) {
    var c = findColIdx(info.headers, k);
    var val = (c !== -1 && row) ? String(row[c] == null ? '' : row[c]).trim() : '';
    if (val && val !== '-' && val !== '0') { items[k] = val; has = true; }
  });
  return { items: items, has: has };
}

// 보호자 · 관리자 확인 — 통과하면 null, 막히면 이유
function orderDeny(ss, session, no, name, write) {
  if (!session || session.role === "guest") return "학부모 인증 후 이용할 수 있어요.";
  var admin = session.role === "super" || session.role === "dev";
  if (admin) return null;
  if (session.role === "parent") {
    if (!scopeHasPlayer(session, no, name)) return "본인 자녀만 신청할 수 있어요.";
    if (write) {
      var sc = (session.scope || []).filter(function (c) { return (no > 0 && c.no > 0) ? Number(c.no) === no : String(c.name) === name; })[0];
      // 로그인할 때 노란 칸(확인 전)이었던 자녀만 지금 시트를 다시 봄 → 그 사이 확인됐으면 통과 (대부분은 시트를 더 읽지 않음)
      if (sc && sc.pending && contactPending(ss, session.phone, no, name)) return "대표님 · 총무님이 등록을 확인한 뒤에 신청할 수 있어요.";
    }
    return null;
  }
  return null;   // 코치진 · 총무님 등은 예전처럼 신청 가능 (마감 뒤는 아래에서 막음)
}

function orderApplicant(session) {
  if (!session) return "";
  if (session.role === "parent") return cleanText(String(session.name || "") + (session.rel ? " " + session.rel : ""), 40);
  return roleName(session.role);
}

function orderSnapshot(info, rowIdx) {
  var row = rowIdx > 0 ? info.values[rowIdx] : null;
  var it = orderItemsOfRow(info, row);
  var cell = function (idx) { return (row && idx !== -1) ? String(row[idx] == null ? '' : row[idx]).trim() : ''; };
  var date = cell(info.dateIdx);
  if (date && Object.prototype.toString.call(row[info.dateIdx]) === "[object Date]") date = Utilities.formatDate(row[info.dateIdx], "Asia/Seoul", "yyyy. MM. dd. HH:mm");
  return { found: rowIdx > 0, items: it.items, hasOrder: it.has, date: date, status: cell(info.stIdx),
           height: cell(info.hIdx), weight: cell(info.wIdx) };
}

// 📋 내 신청 내역 (읽기만)
function handleMyOrder(ss, session, p) {
  var reqNo = parseInt(p.playerNo, 10) || 0, reqName = cleanText(p.playerName, 30);
  var deny = orderDeny(ss, session, reqNo, reqName, false);
  if (deny) return json({ result: "error", message: deny });
  var info = orderSheetInfo(ss);
  if (!info) return json({ result: "error", message: "유니폼 시트를 찾을 수 없습니다." });
  var r = findOrderRow(info, reqNo, reqName, String(p.playerGrade || '').replace(/[^0-9]/g, ''));
  var out = orderSnapshot(info, r);
  out.result = "success"; out.uniformActive = getUniformActive();
  return json(out);
}

// ✍️ 신청 · 수정 (data.replace 가 true 면 체크 안 한 품목은 칸을 비움)
function handleSubmitOrder(ss, data, session) {
  var admin = !!session && (session.role === "super" || session.role === "dev");
  if (!getUniformActive() && !admin) {
    return json({ result: "error", closed: true, message: "현재는 유니폼 접수 기간이 아닙니다. 바꿀 게 있으면 대표님께 말씀해 주세요." });
  }
  var reqNo = parseInt(data.playerNo, 10) || 0;
  var reqName = cleanText(data.playerName, 30);
  var reqGrade = String(data.playerGrade || '').replace(/[^0-9]/g, '');
  if (!reqName) return json({ result: "error", message: "선수 이름이 없습니다." });
  var deny = orderDeny(ss, session, reqNo, reqName, true);
  if (deny) return json({ result: "error", message: deny });

  var info = orderSheetInfo(ss);
  if (!info) return json({ result: "error", message: "유니폼 시트를 찾을 수 없습니다." });
  ensureOrderCols(info);

  var height = digitsOnly(data.height, 5);
  var weight = digitsOnly(data.weight, 5);
  var replace = data.replace === true || data.replace === "true" || data.replace === "1";

  // 허용된 품목만 통과 (응원복은 여러 사이즈를 「100 (1벌), 90 (1벌)」처럼 한 칸에)
  var rawItems = data.items || {};
  if (typeof rawItems === "string") { try { rawItems = JSON.parse(rawItems); } catch (eI) { rawItems = {}; } }
  var items = {}, count = 0;
  for (var k in rawItems) {
    if (ALLOWED_ORDER_ITEMS.indexOf(k) === -1) continue;
    var v = cleanText(rawItems[k], k === "응원복" ? 80 : 40);
    if (v && v !== "-") { items[k] = v; count++; }
  }
  if (replace && count === 0) return json({ result: "error", message: "품목을 1개 이상 골라 주세요. 모두 빼려면 「신청 취소」를 눌러 주세요." });

  var dateStr = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy. MM. dd. HH:mm");
  var rowIdx = findOrderRow(info, reqNo, reqName, reqGrade);
  var before = rowIdx > 0 ? orderItemsOfRow(info, info.values[rowIdx]) : { has: false, items: {} };
  var statusStr = (before.has ? "수정 " : "신청 ") + dateStr;
  var by = orderApplicant(session) || cleanText(data.applicant, 40);

  if (rowIdx > 0) {
    var sr = rowIdx + 1, sh = info.sheet;
    if (height && info.hIdx !== -1) sh.getRange(sr, info.hIdx + 1).setValue(height);
    if (weight && info.wIdx !== -1) sh.getRange(sr, info.wIdx + 1).setValue(weight);
    ALLOWED_ORDER_ITEMS.forEach(function (key) {
      var c = findColIdx(info.headers, key);
      if (c === -1) return;
      if (items[key]) sh.getRange(sr, c + 1).setValue(items[key]);
      else if (replace) sh.getRange(sr, c + 1).setValue("");
    });
    if (info.dateIdx !== -1) sh.getRange(sr, info.dateIdx + 1).setValue(dateStr);
    if (info.byIdx !== -1) sh.getRange(sr, info.byIdx + 1).setValue(by);
    if (info.stIdx !== -1) sh.getRange(sr, info.stIdx + 1).setValue(statusStr);
  } else {
    var newRow = new Array(info.headers.length);
    for (var c2 = 0; c2 < info.headers.length; c2++) newRow[c2] = "";
    var seqIdx = findColIdx(info.headers, ["순번", "No"]);
    if (seqIdx !== -1) newRow[seqIdx] = info.values.length;
    if (info.noIdx !== -1) newRow[info.noIdx] = reqNo > 0 ? reqNo : "-";
    if (info.nameIdx !== -1) newRow[info.nameIdx] = reqName;
    if (info.gradeIdx !== -1) newRow[info.gradeIdx] = reqGrade || "-";
    if (info.hIdx !== -1) newRow[info.hIdx] = height || "";
    if (info.wIdx !== -1) newRow[info.wIdx] = weight || "";
    for (var key2 in items) { var ci = findColIdx(info.headers, key2); if (ci !== -1) newRow[ci] = items[key2]; }
    if (info.dateIdx !== -1) newRow[info.dateIdx] = dateStr;
    if (info.byIdx !== -1) newRow[info.byIdx] = by;
    if (info.stIdx !== -1) newRow[info.stIdx] = statusStr;
    info.sheet.appendRow(newRow);
  }

  // 기록에 남길 「새 내용」: 화면 그대로 바꾸기면 보낸 품목, 예전 방식(합치기)이면 이전 + 보낸 품목
  var afterItems = {};
  if (!replace) for (var bk in before.items) afterItems[bk] = before.items[bk];
  for (var ak in items) afterItems[ak] = items[ak];
  logOrderChange(ss, before.has ? "수정" : "신청", reqNo, reqName, by, before.items, afterItems, dateStr);

  return json({ result: "success", edited: before.has, items: items, date: dateStr, status: statusStr, uniformActive: getUniformActive() });
}

// ❌ 신청 취소 — 줄은 지우지 않고 품목 칸만 비움 + 상태 「취소 (날짜)」 (키 · 몸무게는 그대로)
function handleCancelOrder(ss, data, session) {
  var admin = !!session && (session.role === "super" || session.role === "dev");
  if (!getUniformActive() && !admin) {
    return json({ result: "error", closed: true, message: "접수가 마감돼서 취소는 대표님께 말씀해 주세요." });
  }
  var reqNo = parseInt(data.playerNo, 10) || 0, reqName = cleanText(data.playerName, 30);
  var deny = orderDeny(ss, session, reqNo, reqName, true);
  if (deny) return json({ result: "error", message: deny });
  var info = orderSheetInfo(ss);
  if (!info) return json({ result: "error", message: "유니폼 시트를 찾을 수 없습니다." });
  var rowIdx = findOrderRow(info, reqNo, reqName, String(data.playerGrade || '').replace(/[^0-9]/g, ''));
  var beforeC = rowIdx > 0 ? orderItemsOfRow(info, info.values[rowIdx]) : { has: false, items: {} };
  if (!beforeC.has) return json({ result: "error", message: "취소할 신청이 없어요." });
  ensureOrderCols(info);
  var sr = rowIdx + 1, sh = info.sheet;
  ALLOWED_ORDER_ITEMS.forEach(function (key) { var c = findColIdx(info.headers, key); if (c !== -1) sh.getRange(sr, c + 1).setValue(""); });
  var dateStr = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy. MM. dd. HH:mm");
  if (info.byIdx !== -1) sh.getRange(sr, info.byIdx + 1).setValue(orderApplicant(session));
  if (info.stIdx !== -1) sh.getRange(sr, info.stIdx + 1).setValue("취소 " + dateStr);
  logOrderChange(ss, "취소", reqNo, reqName, orderApplicant(session), beforeC.items, {}, dateStr);
  return json({ result: "success", cancelled: true, status: "취소 " + dateStr, uniformActive: getUniformActive() });
}

// [5] 최초 등록 → 학부모 비상연락망 시트에 저장
//   - 공식 명단에 있는 선수만 허용
//   - 해당 관계(아버님/어머님/기타) 칸이 비어 있을 때만 기록 (기존 번호는 덮어쓰지 않음)
//   - 웹으로 등록된 칸은 노란 배경 + 메모로 표시 (관리자가 확인 후 배경색 제거)
function handleRegisterContact(ss, data) {
  var slotMap = {
    "아버님": ["아버님", "아버지"],
    "어머님": ["어머님", "어머니"],
    "기타": ["기타연락처", "기타", "추가연락처"],
    "학생": ["학생연락처", "선수연락처"]
  };
  var role = String(data.role || "");
  var slot = slotMap[role];
  if (!slot) return json({ result: "error", message: "보호자 관계 오류" });

  var digits = String(data.phone || "").replace(/[^0-9]/g, "");
  if (digits.length !== 10 && digits.length !== 11) return json({ result: "error", message: "휴대폰 번호 오류" });
  var formatted = digits.length === 11
    ? digits.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3")
    : digits.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");

  var reqNo = parseInt(data.playerNo, 10) || 0;
  var reqName = cleanText(data.playerName, 30);

  // 공식 명단 대조
  var rSheet = getRosterSheet(ss);
  var rValues = rSheet.getDataRange().getValues();
  var rHeaders = rValues[0];
  var rNoCol = findColIdx(rHeaders, ["배번", "등번호", "번호"]);
  var rNameCol = findColIdx(rHeaders, ["이름", "선수이름", "성명"]);
  var rGradeCol = findColIdx(rHeaders, ["구분", "학년", "직책"]);
  var rIdx = findPlayerRow(rValues, rNoCol, rNameCol, reqNo, reqName);
  var nsp = function (x) { return String(x || "").replace(/\s+/g, ""); };   // v2.30.0: 띄어쓰기는 무시 (「홍 길동」 = 「홍길동」)
  if (rIdx === -1 && reqNo === 0 && rNameCol !== -1) for (var ri = 1; ri < rValues.length; ri++) if (nsp(rValues[ri][rNameCol]) === nsp(reqName)) { rIdx = ri; break; }
  if (rIdx === -1) return json({ result: "error", message: isGradPlayer(ss, reqNo, reqName) ? "🎓 졸업한 선수라 새로 등록할 수 없어요." : "명단에 없는 선수입니다." });   // v2.9.0

  var rGrade = rGradeCol !== -1 ? String(rValues[rIdx][rGradeCol] || "").replace(/[^0-9]/g, "") : "";
  var rNo = rNoCol !== -1 ? (parseInt(rValues[rIdx][rNoCol], 10) || 0) : 0;
  var rName = String(rValues[rIdx][rNameCol] || "").trim();

  // ✅ 본인 확인: 이름뿐 아니라 "생년월일"도 명단과 일치해야 등록 허용 (학부모 아닌 사람의 무단 등록 차단)
  //   - 입력/명단 모두 숫자만 뽑아 비교하므로 "20150918" 과 "2015.09.18"(점·하이픈) 어느 쪽이든 통과된다.
  //   - 명단 칸이 날짜형으로 자동 변환돼 저장돼 있어도 정확히 비교한다.
  var rBirthCol = findColIdx(rHeaders, ["생년월일", "생일"]);
  var rBirth = birthDigits(rBirthCol !== -1 ? rValues[rIdx][rBirthCol] : "");
  var reqBirth = birthDigits(data.birth);
  if (!rBirth) return json({ result: "error", message: "명단에 생년월일이 없어 자동 등록이 어렵습니다. 관리자에게 문의해 주세요." });
  // 🔒 v2.30.0: 선수마다 확인 실패를 셈 — 5번 틀리면 1시간 동안 그 선수는 등록 막음 (기기 바꿔 가며 생년월일 맞히기 차단)
  var failKey = "RGF_" + (rNo > 0 ? "n" + rNo : "m" + nsp(rName)), fCache = sessionCache(), fails = 0;
  try { fails = Number(fCache.get(failKey) || 0); } catch (eF) {}
  if (fails >= 5) return json({ result: "error", message: "확인이 여러 번 틀려서 이 선수는 1시간 동안 등록할 수 없어요. 대표님 · 총무님께 문의해 주세요." });
  // v2.30.0: 배번으로 찾았어도 이름이 다르면 거절 (예전엔 배번이 있으면 이름을 안 봤음)
  if (reqBirth.length < 6 || reqBirth !== rBirth || (reqName && nsp(reqName) !== nsp(rName))) {
    try { fCache.put(failKey, String(fails + 1), 3600); } catch (eF2) {}
    return json({ result: "error", message: "이름 또는 생년월일이 명단과 일치하지 않습니다." });
  }
  try { fCache.remove(failKey); } catch (eF3) {}

  var cSheet = getContactSheet(ss);
  if (!cSheet) return json({ result: "error", message: "비상연락망 시트를 찾을 수 없습니다." });

  var cValues = cSheet.getDataRange().getValues();
  var cHeaders = cValues[0].map(function (h) { return String(h).trim(); });
  var cSeqCol = findColIdx(cHeaders, ["순번", "No"]);
  var cNoCol = findColIdx(cHeaders, ["배번", "등번호", "번호"]);
  var cNameCol = findColIdx(cHeaders, ["선수이름", "이름", "선수명"]);
  var cGradeCol = findColIdx(cHeaders, ["학년", "구분"]);
  var cSlotCol = findColIdx(cHeaders, slot);
  if (cSlotCol === -1) return json({ result: "error", message: "연락처 열을 찾을 수 없습니다." });

  var row = -1;
  for (var i = 1; i < cValues.length; i++) {
    var cNo = cNoCol !== -1 ? (parseInt(cValues[i][cNoCol], 10) || 0) : 0;
    var cName = cNameCol !== -1 ? String(cValues[i][cNameCol] || "").trim() : "";
    var cGrade = cGradeCol !== -1 ? String(cValues[i][cGradeCol] || "").replace(/[^0-9]/g, "") : "";

    var match = false;
    if (rNo > 0 && cNo > 0) match = (cNo === rNo);
    else if (cName === rName) match = (!rGrade || !cGrade || rGrade === cGrade);

    if (match) { row = i + 1; break; }
  }

  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy. MM. dd. HH:mm");

  if (row === -1) {
    var newRow = new Array(cHeaders.length);
    for (var c = 0; c < cHeaders.length; c++) newRow[c] = "";
    if (cSeqCol !== -1) newRow[cSeqCol] = cValues.length;
    if (cNoCol !== -1 && rNo > 0) newRow[cNoCol] = rNo;
    if (cNameCol !== -1) newRow[cNameCol] = rName;
    if (cGradeCol !== -1 && rGrade) newRow[cGradeCol] = rGrade;
    cSheet.appendRow(newRow);
    row = cSheet.getLastRow();
  } else {
    var curDigits = String(cSheet.getRange(row, cSlotCol + 1).getValue() || "").replace(/[^0-9]/g, "");
    if (curDigits === digits) return json({ result: "success", note: "already" });
    if (curDigits) return json({ result: "exists", message: "이미 다른 번호가 등록되어 있습니다." });
  }

  cSheet.getRange(row, cSlotCol + 1)
        .setNumberFormat("@")
        .setValue(formatted)
        .setBackground("#fef9c3")
        .setNote("웹 최초등록 " + stamp + " (확인 후 배경색 제거)");

  return json({ result: "success" });
}

// [6] 관리자 비밀번호 검증
//   - 입력값을 최고/보조/일반 비밀번호와 대조해 일치하는 등급만 돌려준다.
//   - verifyAdminPw 자체는 역할(role)만 돌려주고 값은 내려보내지 않는다.
//     (단, "getAdminPasswordsRaw" 액션은 예외로 값을 그대로 반환한다 — doGet의 [0-2] 참고)
function handleVerifyAdminPw(ss, data) {
  var pw = String(data.password || "");
  if (!pw) return json({ result: "error" });

  var pws = getAdminPasswords();
  var role = null;
  if (pw === pws.super) role = "super";
  else if (pw === pws.sub) role = "sub";
  else if (pw === pws.general) role = "general";
  else if (pws.vsuper && pw === pws.vsuper) role = "vsuper";
  else if (pws.vgeneral && pw === pws.vgeneral) role = "vgeneral";

  if (!role) return json({ result: "error" });
  return json({ result: "success", role: role });
}

// [7] 관리자 비밀번호 변경
//   - 반드시 "현재 대표님 비밀번호"를 함께 보내야 하고, 이게 일치할 때만 변경을 허용한다.
//     (총무님 · 부대표님 · 부총무님은 본인 현재 비밀번호로 본인 비밀번호만 — v2.27.0)
//   - Script Properties(서버)에 저장되므로 저장 즉시 모든 기기에 동일하게 적용된다.
function handleChangeAdminPw(ss, data) {
  var pws = getAdminPasswords();
  var curPw = String(data.currentPw || "");
  var updates = data.updates || {};
  // 대표님 비밀번호: 모든 등급 변경 가능 / 총무님 · 부대표님 · 부총무님 비밀번호: 본인 비밀번호만 변경 가능
  var roleKeys = { super: "ADMIN_PW_SUPER", sub: "ADMIN_PW_SUB", general: "ADMIN_PW_GENERAL", vsuper: "ADMIN_PW_VSUPER", vgeneral: "ADMIN_PW_VGENERAL" };
  if (!curPw) return json({ result: "error", message: "현재 비밀번호가 일치하지 않습니다." });
  if (!pws.super || curPw !== pws.super) {
    var owner = (pws.general && curPw === pws.general) ? "general" : (pws.vsuper && curPw === pws.vsuper) ? "vsuper" : (pws.vgeneral && curPw === pws.vgeneral) ? "vgeneral" : null;
    if (!owner) return json({ result: "error", message: "현재 비밀번호가 일치하지 않습니다." });
    for (var uk in roleKeys) {
      if (uk !== owner && (uk in updates) && updates[uk]) {
        return json({ result: "error", message: roleName(owner) + "은 " + roleName(owner) + " 비밀번호만 변경할 수 있습니다." });
      }
    }
  }

  var props = PropertiesService.getScriptProperties();
  var changed = [];

  // v2.4.6 — 바꾼 뒤의 최종 비밀번호들을 먼저 계산해서 "겹치는 번호"가 있으면 저장하지 않는다.
  //   로그인은 개발자 → 대표님 → 코치진 → 총무님 → 부대표님 → 부총무님 → 일반 열람용 → 학부모 휴대폰 순서로 확인하므로,
  //   번호가 겹치면 뒤쪽 역할(예: 일반 열람용)로는 영영 로그인이 안 된다.
  var finalPws = { super: pws.super, sub: pws.sub, general: pws.general, vsuper: pws.vsuper, vgeneral: pws.vgeneral };
  for (var role in roleKeys) {
    if (!(role in updates)) continue;
    var v = String(updates[role] || "").trim();
    if (!v) continue;
    if (v.length < 6 || v.length > 20) {   // 🔒 v2.38.0: 최소 4자 → 6자 (이미 쓰는 비밀번호는 그대로 로그인됨)
      return json({ result: "error", message: roleName(role) + " 비밀번호는 6~20자로 입력해 주세요." });
    }
    finalPws[role] = v;
    changed.push(role);
  }
  if (changed.length === 0) return json({ result: "error", message: "변경할 비밀번호를 입력해 주세요." });

  var others = [];   // [표시 이름, 값]
  var guestCode = props.getProperty("GUEST_CODE") || "";   // 로그인과 같음 (v2.217.0~ 기본값 없음)
  var devPw = devPassword();
  for (var i = 0; i < changed.length; i++) {
    var r = changed[i], val = finalPws[r];
    for (var r2 in finalPws) {
      if (r2 !== r && finalPws[r2] === val) {
        return json({ result: "error", message: roleName(r) + " 비밀번호가 " + roleName(r2) + " 비밀번호와 같습니다. 역할마다 다른 번호로 정해 주세요." });
      }
    }
    if (guestCode && val === guestCode) {
      return json({ result: "error", message: roleName(r) + " 비밀번호가 일반 열람용 비밀번호와 같습니다. 이대로면 열람용으로 로그인이 안 되니 다른 번호로 정해 주세요." });
    }
    if (musicCode() && val === musicCode()) {
      return json({ result: "error", message: roleName(r) + " 비밀번호로 쓸 수 없는 번호입니다. 다른 번호로 정해 주세요." });
    }
    if (devPw && val === devPw) {
      return json({ result: "error", message: roleName(r) + " 비밀번호로 쓸 수 없는 번호입니다. 다른 번호로 정해 주세요." });
    }
  }
  for (var j = 0; j < changed.length; j++) props.setProperty(roleKeys[changed[j]], finalPws[changed[j]]);

  return json({ result: "success", changed: changed });
}


// ==========================================================
// 🚀 [GET 요청 처리] - 설정, 비상연락망, 유니폼 접수 조회
// ==========================================================
function doGet(e) {
  _dataMemo = null;
  try {
    var p = (e && e.parameter) ? e.parameter : {};
    if (p.key !== API_KEY) return json({ error: "unauthorized" });

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (p.action === "warm") return json(p.part === "check" ? warmCheck() : warmData(ss, String(p.part || "")));   // 🔥 v2.16.0: 로그인 화면에서 미리 데워 두기 (v2.17.0: 세 묶음으로 나눠 동시에)

    // 🔐 로그인/로그아웃: GET으로 호출된다(앱스 스크립트는 읽을 수 있는 응답이 GET에서 안정적이라서).
    if (p.action === "login")  return handleLogin(ss, { code: p.code, clientId: p.clientId, ticket: p.ticket });   // v2.40.0: 🎫 기기 확인표
    if (p.action === "logout") { dropSession(p.token); return json({ result: "success" }); }
    if (p.action === "musicResume") return handleMusicResume(p);   // 🎵 v2.53.0: 음악 듣기 기기 확인표로 다시 열기

    // ✍️ v2.30.0: 최초 등록을 GET 으로도 받음 → 앱이 결과(성공 · 이름/생년월일 불일치 · 이미 다른 번호)를 읽고 그대로 안내
    //   (예전 POST 는 앱이 답을 못 읽어서, 이미 연락망에 있는 번호면 생년월일이 틀려도 로그인돼 「등록 완료」처럼 보였음)
    if (p.action === "registerContact") {
      if (!rateOk("reg_" + cleanText(p.clientId, 40), 10, 600)) return json({ result: "error", message: "잠시 후 다시 시도해 주세요." });
      var rgLock = LockService.getScriptLock();
      if (!rgLock.tryLock(20000)) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 시도해 주세요." });
      try { var rgOut = handleRegisterContact(ss, p); dropDataCache(DATA_DROP.registerContact || []); return rgOut; } finally { rgLock.releaseLock(); }
    }

    // 🌐 v2.52.0: 신입 모집 페이지(/join/) — 로그인 없이: 감독님 · 학부모 대표 번호 + 연도 바뀌는 달만
    if (p.action === "joinInfo") return json(joinInfo(ss));

    // 🩺 v2.77.0 (D1-21 하코): 배포 점검 — 로그인 없이 숫자 · 예/아니오만 (이름 · 번호 · 기록 내용은 안 보냄)
    if (p.action === "deployCheck") {
      if (!getDeployCheckOn()) return json({ result: "error", message: "off" });   // v2.77.1: 슈퍼관리자가 끌 수 있음
      if (!rateOk("dchk", 30, 600)) return json({ result: "error", message: "busy" });
      return json(deployCheck(ss));
    }

    // 🔐 토큰(세션)으로 역할 확인 — 아래 모든 조회는 로그인(토큰)이 있어야 하고 역할에 따라 걸러진다.
    var session = resolveSession(p.token);
    var role = session ? session.role : null;

    // [0] 공용 설정 (유니폼 접수 ON/OFF) — 로그인한 사람만
    if (p.action === "getSettings") {
      if (!session) return json({ error: "auth", uniformActive: false });
      return json({ uniformActive: getUniformActive(), jerseyColors: getJerseyColors(), joinCut: joinCfg().cut, gamesOn: getGamesOn(), rankPub: getRankPub(), popCfg: getPopCfg(), vsCfg: getVsCfg(), deployCheck: getDeployCheckOn(), noChgCfg: getNoChgCfg() });
    }

    // [0-0] 👕 v2.41.0: 유니폼 내 신청 조회 · 신청/수정 · 취소 — 앱이 답을 읽도록 GET 으로 받음 (쓰기는 잠금)
    if (p.action === "myOrder") return handleMyOrder(ss, session, p);
    if (p.action === "submitOrder" || p.action === "cancelOrder") {
      if (!session) return json({ result: "error", auth: true, message: "로그인이 풀렸어요. 다시 로그인한 뒤 신청해 주세요." });
      var oLock = LockService.getScriptLock();
      if (!oLock.tryLock(20000)) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 시도해 주세요." });
      try { return p.action === "cancelOrder" ? handleCancelOrder(ss, p, session) : handleSubmitOrder(ss, p, session); } finally { oLock.releaseLock(); }
    }

    // [0-1] 관리자 비밀번호 변경 (로그인한 관리자만. 현재 비번도 서버에서 재확인)
    if (p.action === "changeAdminPw") {
      if (!canChangePwRole(role)) return json({ result: "error", message: "권한이 없습니다." });
      var pwUpdates = {};
      if (p.newSuper) pwUpdates.super = p.newSuper;
      if (p.newSub) pwUpdates.sub = p.newSub;
      if (p.newGeneral) pwUpdates.general = p.newGeneral;
      if (p.newVsuper) pwUpdates.vsuper = p.newVsuper;       // v2.27.0: 부대표님
      if (p.newVgeneral) pwUpdates.vgeneral = p.newVgeneral; // v2.27.0: 부총무님
      return handleChangeAdminPw(ss, { currentPw: p.currentPw, updates: pwUpdates });
    }

    // 🎵 v2.53.0: 음악 듣기 전용 코드 — 개발자만 (켜짐 여부만 알려 주고 값은 안 보냄)
    if (p.action === "musicCode") return handleMusicCode(role, p);
    if (p.action === "famSongs") return handleFamSongs(session);   // 🔒 v2.62.0: 우리 가족 노래 이름 (개발자 · 음악 듣기만)

    // [0-1b] 현재 관리자 비밀번호 보기 — 로그인 토큰의 역할을 서버가 확인
    //   개발자: 대표님·코치진·총무님·부대표님·부총무님 전부 / 대표님: 대표님 빼고 전부 / 그 외: 불가
    //   (부대표님 · 부총무님은 아직 안 정했으면 "" — 사이트가 「아직 없음」으로 표시)
    if (p.action === "getAdminPwView") {
      var curPws = getAdminPasswords();
      if (role === "dev") return json({ result: "success", super: curPws.super, sub: curPws.sub, general: curPws.general, vsuper: curPws.vsuper, vgeneral: curPws.vgeneral });
      if (role === "super") return json({ result: "success", sub: curPws.sub, general: curPws.general, vsuper: curPws.vsuper, vgeneral: curPws.vgeneral });
      return json({ result: "error", message: "권한이 없습니다." });
    }

    // [0-2] 👥 선수 명단 (역할에 맞게 서버에서 걸러서 제공)
    if (p.action === "getRoster") {
      if (!session) return json({ result: "error", message: "인증이 필요합니다." });
      prefetchData(["C_ROSTER", "C_GRADS"]); waitForWarm(["C_ROSTER", "C_GRADS"]);
      var ro = { result: "success", role: role, ver: {}, same: [] };
      verGroup(ro, p, "roster", "vr", { players: buildRosterPayload(ss, session), grads: buildGradPayload(ss, session), gradMusic: getGradCfg().music, season: seasonCurrent() });   // v2.9.0: 🎓 졸업생 · 학년도 · v2.23.0: 번호가 같으면 생략
      return json(ro);
    }

    // 📊 v2.44.0: 주제곡 재생 통계 — 대표 · 총무 · 코치 · 개발자만
    if (p.action === "songStats") {
      if (!session || !isAdminRole(role)) return json({ result: "error", message: "운영진만 볼 수 있어요." });
      return json(songStatsData(ss, parseInt(p.days, 10) || 30));
    }

    // [0-2b] 🚀 v2.12.0: 앱을 켤 때 한 번에 — 명단 · 졸업생 · 학년도 + 설정 + 일정 · 구장 + 공지 (요청 4개 → 1개)
    //   일정 · 공지를 못 읽어도 명단은 그대로 보냄 (빠진 것은 사이트가 따로 다시 받음)
    if (p.action === "bootstrap") {
      if (!session) return json({ result: "error", message: "인증이 필요합니다." });
      prefetchData(DATA_KEYS);   // ⚡ v2.16.0: 보관본 6칸을 한 번에
      waitForWarm(DATA_KEYS);    // ⏳ v2.17.0: 미리 데우기가 읽는 중이면 기다렸다 씀
      var bo = { result: "success", role: role, settings: { uniformActive: getUniformActive(), jerseyColors: getJerseyColors(), joinCut: joinCfg().cut, gamesOn: getGamesOn(), rankPub: getRankPub(), popCfg: getPopCfg(), vsCfg: getVsCfg(), noChgCfg: getNoChgCfg() }, ver: {}, same: [] };
      // 🔢 v2.23.0: 사이트 저장본과 번호가 같은 묶음은 빼고 보냄 (same)
      verGroup(bo, p, "roster", "vr", { players: buildRosterPayload(ss, session), grads: buildGradPayload(ss, session), gradMusic: getGradCfg().music, season: seasonCurrent() });
      if (canSeeBoard(role)) {   // 🔒 v2.24.0: 일반 열람자에게는 일정 · 공지를 보내지 않음
        try { verGroup(bo, p, "sched", "vs", { events: readEvents(ss), venues: readVenues(ss) }); } catch (eB1) {}
        try { verGroup(bo, p, "notice", "vn", { notices: readNotices(ss) }); } catch (eB2) {}
        try { bo.officers = readOfficers(ss); } catch (eB3) {}   // 📞 v2.28.0: 집행부 단축 버튼 (보호자 · 관리자만)
        try { bo.duty = dutyPublic(readDuty(ss)); } catch (eB4) {}   // 🧹 v2.31.0: 부실 청소 당번 (보호자 · 관리자만)
        try { bo.meal = mealPublic(mealCfg()); } catch (eB7) {}   // 🍱 v2.50.0: 급식당번 설정 (속성 한 칸 · 시트 안 읽음)
      }
      try { bo.pop = songPopList(ss); } catch (eB5) {}   // 📊 v2.44.0: 학부모 화면 인기곡 (곡 id 순서만)
      try { if (canSeeBoard(role)) { bo.gameRecs = gameRecIds(); bo.gameRecVer = PropertiesService.getScriptProperties().getProperty("GAME_REC_VER") || ""; } } catch (eB6) {}   // v2.47.0: 기록이 바뀌면 번호가 바뀜 → 사이트가 선수 기록을 다시 받음   // ⚾ v2.46.0: 기록표가 있는 경기(일정 ID) 목록 — 시트 안 읽음(속성 한 칸)
      try { var dfm = devFamPublic(role); if (dfm) bo.devFam = dfm; } catch (eB8) {}   // 🔒 v2.62.0: 부캉이 가족 답변 (속성 DEV_FAMILY · 보호자 · 운영진만)
      try { if (canSeeContactsRole(role)) { var fpN = 0; (readContactIndex(ss) || []).forEach(function (e) { if (e[5]) fpN++; }); bo.famPend = fpN; } } catch (eB9) {}   // 👥 v2.79.0 (D41-01): 확인 안 한 새 보호자 번호 수 (보관본에서 셈 · 시트 안 읽음)
      bo.bka = 1;   // 🦉 v2.45.0: 「못 알아들은 말 받기(bkaMiss)」를 아는 서버라는 표시 → 사이트가 이걸 본 뒤에만 보냄
      return json(bo);
    }

    // 👥 v2.79.0 (D41-01): 선수 · 가족 관리 — 읽기(famAdmin) · 쓰기(famSave, 잠금 안에서 쓰고 새 내용을 답에 실음)
    if (p.action === "famAdmin") {
      if (!session || !famCan(role).view) return json({ result: "error", message: "운영진만 볼 수 있어요." });
      return json(famPayload(ss, session));
    }
    if (p.action === "famSave") {
      if (!session) return json({ result: "error", auth: true, message: "로그인이 풀렸어요. 다시 로그인해 주세요." });
      var fmLock = LockService.getScriptLock();
      if (!fmLock.tryLock(20000)) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 해 주세요." });
      try { return json(handleFamSave(ss, p, session)); } finally { fmLock.releaseLock(); }
    }
    if (p.action === "jerseyLog") {   // 🔢 v2.78.0 (D40-03): 배번 변경 기록 — 보는 사람은 NOCHG_CFG.view
      if (!session || !canViewNoLogRole(role)) return json({ result: "error", message: "운영진만 볼 수 있어요." });
      return json({ result: "success", cfg: getNoChgCfg(), can: canChangeNoRole(role), rows: readNoLog(ss, 200) });
    }
    // ⚾ v2.46.0: 경기 기록 한 경기 읽기 — 로그인한 사람 모두 (학부모는 상대 팀 이름 없이)
    if (p.action === "oppTeams") {   // 상대 팀 선수 명단 — 대표님 · 개발자만 (다른 학교 아이들 이름이라 학부모 화면에는 안 보냄)
      if (!(role === "super" || role === "dev")) return json({ result: "error", message: "대표님만 볼 수 있어요." });
      return json({ result: "success", teams: readOppTeams(ss) });
    }
    // 📊 v2.47.0: 선수 기록(타율 등) 계산용 — 모든 경기의 우리 팀 타순 · 기록만 한 번에 (상대 팀 선수 이름은 안 보냄)
    if (p.action === "gameStats") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 볼 수 있어요." });
      return json({ result: "success", ver: PropertiesService.getScriptProperties().getProperty("GAME_REC_VER") || "", recs: readGameStats(ss) });
    }
    // 🙋 v2.49.0: 참석 체크 · 카풀 — 일정 상세를 열 때만 (여러 날 대회는 ids 로 한 번에)
    if (p.action === "attend") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 볼 수 있어요." });
      var aIds = String(p.ids || "").split(",").map(function (x) { return cleanId(x, 30); }).filter(String).slice(0, 7);
      if (!aIds.length) return json({ result: "error", message: "일정 ID가 없습니다." });
      return json({ result: "success", admin: isAdminRole(role), ev: readAttend(ss, aIds, session) });
    }
    // 📋 v2.71.0: 출석부 — roll(일정 상세 · 최대 7개) · rollStats(출석률 · 한 선수 기록)
    if (p.action === "roll" || p.action === "rollStats") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 볼 수 있어요." });
      if (p.action === "rollStats") return handleRollStats(ss, session, p);
      var rIds = String(p.ids || "").split(",").map(function (x) { return cleanId(x, 30); }).filter(String).slice(0, 7);
      if (!rIds.length) return json({ result: "error", message: "일정 ID가 없습니다." });
      return json({ result: "success", admin: isAdminRole(role), ev: readRoll(ss, rIds, session) });
    }
    // 🏠 v2.72.0: 집 숙제 — hw(숙제 · 체크 읽기) · hwCheck(우리 아이 하루 체크, 잠금 안에서 쓰고 답에 실어 보냄)
    if (p.action === "hw" || p.action === "hwCheck") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 볼 수 있어요." });
      if (p.action === "hwCheck") { var hwLock = LockService.getScriptLock(); if (!hwLock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요." }); try { return handleHwCheck(ss, session, p); } finally { hwLock.releaseLock(); } }
      return handleHw(ss, session, p);
    }
    // 💰 v2.74.0: 회비 · 지출 장부 — fee(읽기: 총무님 · 대표님 · 개발자는 전부, 그 밖은 우리 아이 회비 + 공개 지출) · feePay(납부 표시, 돈 권한만 · 잠금)
    if (p.action === "fee" || p.action === "feePay") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 볼 수 있어요." });
      if (p.action === "feePay") {
        if (!canMoneyRole(role)) return json({ result: "error", message: "납부 표시는 총무님 · 대표님만 할 수 있어요." });
        var fpLock = LockService.getScriptLock(); if (!fpLock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요." });
        try { return handleFeePay(ss, session, p); } finally { fpLock.releaseLock(); }
      }
      return json(readFee(ss, session));
    }
    // 🗳 v2.73.0: 투표 · 설문 — polls(읽기) · pollVote(가정마다 한 표, 잠금 안에서 쓰고 답에 실어 보냄)
    if (p.action === "polls" || p.action === "pollVote") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 볼 수 있어요." });
      if (p.action === "pollVote") { var pvLock = LockService.getScriptLock(); if (!pvLock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요." }); try { return handlePollVote(ss, session, p); } finally { pvLock.releaseLock(); } }
      return json({ result: "success", admin: isAdminRole(role), now: mealNow(), polls: readPolls(ss, session) });
    }
    // 🏆 v2.55.0 [D16-01]: 게임 팀 순위 — 로그인한 사람 누구나 (손님 포함) · 끝날 때 기록 1번 · 순위는 캐시
    if (p.action === "gameScore" || p.action === "gameRank" || p.action === "gameRankCfg") {
      if (!session) return json({ result: "error", auth: true, message: "로그인하면 팀 순위에 올라가요." });
      if (p.action === "gameScore") return handleGameScore(ss, session, p);
      if (p.action === "gameRankCfg") { var gcLock = LockService.getScriptLock(); if (!gcLock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요." }); try { return handleGameRankCfg(ss, session, p); } finally { gcLock.releaseLock(); } }
      return handleGameRank(ss, session, p);
    }
    // 🍱 v2.50.0: 동계훈련 급식당번 — 화면을 열 때 읽기 1번 · 누를 때 쓰기 1번 (답에 최신 칸을 실어 보냄)
    if (p.action === "mealBoard" || p.action === "mealApply" || p.action === "mealCancel" || p.action === "mealCfg") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", auth: true, message: "로그인한 뒤에 볼 수 있어요." });
      if (p.action === "mealCfg") return handleMealCfg(ss, session, p);
      var mc = mealCfg();
      if (!mc) return json({ result: "success", cfg: null, days: [], rows: [], now: mealNow(), phase: "off", admin: isAdminRole(role), edit: canEditScheduleRole(role) });
      if (p.action === "mealApply") return handleMealApply(ss, session, p);
      if (p.action === "mealCancel") return handleMealCancel(ss, session, p);
      return mealBoard(ss, session, mc, null);
    }
    if (p.action === "gameRecord") {
      if (!session || !canSeeBoard(role)) return json({ result: "error", message: "로그인한 뒤에 볼 수 있어요." });   // 학부모도 봄 (11-22 하코)
      var gr = readGameRecord(ss, cleanId(p.id, 40));
      if (gr.result === "success" && !isAdminRole(role)) {   // 학부모에게는 상대 팀 선수 이름을 빼고 배번만 (다른 학교 아이들 이름)
        try { var gj = JSON.parse(gr.json); ((gj.tm && gj.tm.them && gj.tm.them.ln) || []).forEach(function (sl) { (sl.ps || []).forEach(function (q) { q.name = ""; }); }); gr.json = JSON.stringify(gj); } catch (eG) { return json({ result: "none" }); }
      }
      return json(gr);
    }

    // [0-3] 📅 일정 / 📢 공지사항 조회 (로그인한 사람만)
    if (p.action === "getSchedule") {
      if (!session) return json({ result: "error", message: "인증이 필요합니다." });
      if (!canSeeBoard(role)) return json({ result: "error", message: "보호자 · 관리자만 볼 수 있습니다." });   // 🔒 v2.24.0
      prefetchData(["C_EVENTS", "C_VENUES", "C_DUTY", "C_ROSTER"]); waitForWarm(["C_EVENTS", "C_VENUES", "C_DUTY"]);
      var so = { result: "success", ver: {}, same: [] };
      verGroup(so, p, "sched", "vs", { events: readEvents(ss), venues: readVenues(ss) });   // v2.6.0: 구장 목록도 함께 · v2.23.0: 번호가 같으면 생략
      try { so.duty = dutyPublic(readDuty(ss)); } catch (eSD) {}   // 🧹 v2.31.0: 일정을 새로 받을 때 당번도 새로
      return json(so);
    }
    if (p.action === "getNotices") {
      if (!session) return json({ result: "error", message: "인증이 필요합니다." });
      if (!canSeeBoard(role)) return json({ result: "error", message: "보호자 · 관리자만 볼 수 있습니다." });   // 🔒 v2.24.0
      prefetchData(["C_NOTICES"]); waitForWarm(["C_NOTICES"]);
      var no = { result: "success", ver: {}, same: [] };
      verGroup(no, p, "notice", "vn", { notices: readNotices(ss) });   // v2.23.0: 번호가 같으면 생략
      return json(no);
    }
    // 📞 v2.29.0: 집행부(맡는 분) 보기 · 바꾸기 — 대표님 · 개발자만
    if (p.action === "getOfficerAdmin" || p.action === "saveOfficer") {
      if (!(role === "super" || role === "dev")) return json({ result: "error", message: "대표님만 바꿀 수 있습니다." });
      if (p.action === "getOfficerAdmin") return json(officerAdminView(ss));
      var oLock = LockService.getScriptLock();
      if (!oLock.tryLock(10000)) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 시도해 주세요." });
      try { return json(saveOfficer(ss, session, p)); } finally { oLock.releaseLock(); }
    }
    // 🌐 v2.52.0: 모집 페이지 연락처 · 연도 보기 · 바꾸기 — 대표님 · 개발자만
    if (p.action === "getJoinCfg" || p.action === "saveJoinCfg") {
      if (!(role === "super" || role === "dev")) return json({ result: "error", message: "대표님만 바꿀 수 있습니다." });
      if (p.action === "getJoinCfg") return json(joinAdminView(ss));
      var jLock = LockService.getScriptLock();
      if (!jLock.tryLock(10000)) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 시도해 주세요." });
      try { return json(saveJoinCfg(ss, session, p)); } finally { jLock.releaseLock(); }
    }
    if (p.action === "getOfficers") {   // 📞 v2.28.0: 집행부 단축 버튼 번호만 (앱이 저장본으로 켜져 bootstrap 을 건너뛴 경우)
      if (!session) return json({ result: "error", message: "인증이 필요합니다." });
      if (!canSeeBoard(role)) return json({ result: "error", message: "보호자 · 관리자만 볼 수 있습니다.", officers: [] });
      prefetchData(["C_OFFICERS"]);
      return json({ result: "success", officers: readOfficers(ss) });
    }
    // 🧹 v2.31.0: 부실 청소 당번 — 보기(보호자 · 관리자) · 관리(대표님 · 총무님 · 개발자: 쉬기 · 바꾸기)
    if (p.action === "getDuty") {
      if (!session) return json({ result: "error", message: "인증이 필요합니다." });
      if (!canSeeBoard(role)) return json({ result: "error", message: "보호자 · 관리자만 볼 수 있습니다." });
      prefetchData(["C_DUTY", "C_ROSTER"]);
      return json({ result: "success", duty: dutyPublic(readDuty(ss)) });
    }
    if (p.action === "getDutyAdmin" || p.action === "dutySkip" || p.action === "dutySwap" || p.action === "dutyOrder") {   // v2.32.0: 🔀 순서 · 가족 편집
      if (!canEditScheduleRole(role)) return json({ result: "error", message: "대표님 · 총무님만 바꿀 수 있습니다." });
      if (p.action !== "getDutyAdmin") {
        var dLock = LockService.getScriptLock();
        if (!dLock.tryLock(10000)) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 시도해 주세요." });
        var dRes;
        try { dRes = p.action === "dutySkip" ? dutySetSkip(ss, session, p) : p.action === "dutyOrder" ? dutySaveOrder(ss, session, p) : dutySwap(ss, session, p); }
        finally { dLock.releaseLock(); dropDataCache(["C_DUTY"]); }
        if (!dRes || dRes.result !== "success") return json(dRes || { result: "error", message: "저장에 실패했습니다." });
      }
      prefetchData(["C_DUTY", "C_ROSTER"]);
      var dv = readDuty(ss);
      return json({ result: "success", duty: dv, pub: dutyPublic(dv) });
    }
    if (p.action === "getNoticeReaders") return json({ result: "error", message: "읽은 사람 기능은 없어졌습니다.", readers: [] });   // v2.20.0

    // [0-4] 유니폼 신청 원본 행 (대표/개발자만) — 관리자 집계 화면용
    if (p.action === "getUniformRows") {
      if (!(role === "super" || role === "dev")) return json({ result: "error", rows: [] });
      var uSheet = getUniformSheet(ss);
      return json({ result: "success", rows: uSheet ? uSheet.getDataRange().getValues() : [] });
    }

    // v2.14.0: 🟢 실시간 접속 알림 없앰 — 예전 개발자 앱이 물어도 시트를 안 읽고 바로 끝냄
    if (p.action === "presenceFeed") return json({ result: "error", message: "실시간 접속 알림은 없어졌습니다." });

    // [0-5] 🎓 새 학년도 넘기기 (v2.9.0) — 대표님 · 개발자만 (미리보기 · 실행 · 졸업생 연락망 삭제)
    if (p.action === "seasonStatus" || p.action === "seasonPreview" || p.action === "seasonRollover" || p.action === "seasonPurge" || p.action === "seasonExCfg" || p.action === "seasonUnleave") {
      if (!(role === "super" || role === "dev")) return json({ result: "error", message: "권한이 없습니다." });
      if (p.action === "seasonStatus") return json(seasonStatus(ss));
      if (p.action === "seasonPreview") return json(seasonPreviewData(ss));
      if (p.action === "seasonExCfg") return json({ result: "success", exCfg: seasonExCfgSet(p) });   // ✋ v2.82.0: 슈퍼관리자 설정
      var sLock = LockService.getScriptLock();
      if (!sLock.tryLock(30000)) return json({ result: "error", message: "서버가 바쁩니다. 잠시 후 다시 시도해 주세요." });
      try {
        if (p.action === "seasonPurge") { var gi = seasonGradContactsInfo(ss, true); return json({ result: "success", deleted: gi.deleted, left: gi.total }); }
        if (p.action === "seasonUnleave") { var ul = seasonUnleave(ss, session, p); if (ul.result === "success") rosterChanged(); return json(ul); }
        return json(seasonRollover(ss, session, p));
      } finally { sLock.releaseLock(); dropDataCache(["C_ROSTER", "C_GRADS", "C_OFFICERS", "C_DUTY", "C_EVENTS"]); }   // ⚡ v2.13.0: 명단이 바뀌었으니 캐시 비움 (v2.31.0: 청소 당번도 · v2.75.0: 일정 대상 학년도)
    }

    // v2.15.0: 📜 보안 활동 로그 없앰 — 예전 개발자 앱이 물어도 시트를 안 읽고 바로 끝냄
    if (p.action === "getLogs" || p.action === "logs") return json({ logs: [] });
    if (p.action === "deleteLogs") return json({ result: "error", message: "보안 활동 로그는 없어졌습니다." });

    // [2] 학부모 비상연락망 — 대표/총무/부대표/부총무/개발자만 (v2.27.0: 부대표님 · 부총무님 추가)
    if (p.action === "getContacts" || p.action === "contacts") {
      if (!canSeeContactsRole(role)) return json({ error: "권한이 없습니다.", contacts: [] });
      var contactSheet = getContactSheet(ss);
      if (!contactSheet) return json({ contacts: [] });

      var cValues = contactSheet.getDataRange().getValues();
      var cHeaders = cValues[0].map(function (h) { return String(h).trim(); });
      var contacts = [];
      for (var r = 1; r < cValues.length; r++) {
        if (!cValues[r].join("").trim()) continue;
        var item = {};
        for (var j = 0; j < cHeaders.length; j++) {
          item[cHeaders[j]] = String(cValues[r][j] !== undefined && cValues[r][j] !== null ? cValues[r][j] : "").trim();
        }
        contacts.push(item);
      }
      return json({ headers: cHeaders, contacts: contacts });
    }

    // [3] 유니폼 주문 현황 (기본 동작) — 대표/개발자만
    if (!(role === "super" || role === "dev")) return json({ orders: [] });
    var ordSheet = getUniformSheet(ss);
    if (!ordSheet) return json({ orders: [] });

    var rows = ordSheet.getDataRange().getValues();
    var headers = rows[0].map(function (h) { return String(h).trim(); });

    var nameCol = findColIdx(headers, ["선수이름", "이름", "성명"]);
    var noCol = findColIdx(headers, ["배번", "등번호", "번호"]);
    var gradeCol = findColIdx(headers, ["학년", "구분"]);
    var hCol = findColIdx(headers, ["키", "신장"]);
    var wCol = findColIdx(headers, ["몸무게", "체중"]);
    var dateCol = findColIdx(headers, ["신청날짜", "접수일자"]);

    var orders = [];
    for (var o = 1; o < rows.length; o++) {
      var row = rows[o];
      var pName = nameCol !== -1 ? String(row[nameCol] || '').trim() : '';
      if (!pName) continue;

      var pNo = noCol !== -1 ? String(row[noCol] || '').trim() : '-';
      var pGrade = gradeCol !== -1 ? String(row[gradeCol] || '').trim() : '-';
      var pH = hCol !== -1 ? String(row[hCol] || '').trim() : '-';
      var pW = wCol !== -1 ? String(row[wCol] || '').trim() : '-';
      var pDate = dateCol !== -1 ? String(row[dateCol] || '').trim() : '';

      var rowItems = {};
      var hasOrder = false;
      for (var k = 0; k < ALLOWED_ORDER_ITEMS.length; k++) {
        var key = ALLOWED_ORDER_ITEMS[k];
        var cIdx = findColIdx(headers, key);
        var val = cIdx !== -1 ? String(row[cIdx] || '').trim() : '-';
        rowItems[key] = (val && val !== '-' && val !== '0') ? val : '-';
        if (rowItems[key] !== '-') hasOrder = true;
      }

      orders.push({
        id: o,
        playerNo: pNo,
        playerName: pName,
        playerGrade: pGrade,
        height: pH,
        weight: pW,
        items: rowItems,
        hasOrder: hasOrder,   // 날짜가 없어도 사이즈가 있으면 신청함
        date: pDate || (hasOrder ? "신청완료" : "-")
      });
    }
    return json({ orders: orders });
  } catch (err) {
    return json({ error: err.toString() });
  }
}


// ==========================================================
// 📅 일정 / 📢 공지사항 (v2.15.0)
// ==========================================================
// - 시트가 없으면 처음 조회할 때 자동으로 만들고, 카카오톡 공지방 내용으로 초기 데이터를 채운다.
// - 날짜/시간은 구글 시트가 자동으로 날짜형으로 바꾸지 않도록 "텍스트(@)" 서식으로 저장한다.
// - 보안 모델은 다른 기능과 동일: API_KEY 만 확인하고, 누가 수정할 수 있는지는 화면(index.html)에서 막는다.
//   (수정: 대표님·총무님·개발자 / 조회: 학부모 인증자·관리자)
var SCHEDULE_SHEET_NAME = "일정";
var SCHEDULE_HEADERS = ["ID", "날짜", "시작", "종료", "구분", "제목", "장소", "상대", "대상학년", "대상메모", "집합/출발", "복장", "메모", "수정일시", "결과", "수훈", "수훈메모", "취소", "취소사유", "변경", "등록일시"];   // v2.4.2: 결과(승/패/무 + 점수) — 사이트의 부캉이 표정·승리 축하에 씀 · v2.39.0: 수훈(「7 김대연」처럼 배번 + 이름) · 수훈메모(한 줄 활약) — 사이트 경기 결과 카드에 씀
var SCHEDULE_KEYS    = ["id", "date", "start", "end", "type", "title", "place", "opponent", "grades", "target", "meet", "dress", "memo", "updated", "result", "mvp", "mvpNote", "cancel", "cancelWhy", "chg", "created"];
var SCHEDULE_KEEP_IF_MISSING = ["mvp", "mvpNote", "cancel", "cancelWhy"];   // v2.70.0: 취소 · 취소사유도 (예전 앱이 고쳐도 취소가 풀리지 않게)
// 🔔 v2.70.0 [D48-02]: 바뀐 일정 표시 — 날짜 · 시간 · 장소 · 집합이 바뀌거나 취소/복구되면 서버가 「변경」 칸에 적음 (사이트가 7일 동안 주황 띠)
//   · 변경 = {"at":"2026-12-15 09:10","by":"총무님","f":{"start":["09:00","10:30"]},"x":1(취소)|-1(다시 열림)} · 7일 안에 또 바뀌면 처음 값 → 마지막 값으로 합침
//   · 등록일시 = 앱에서 새로 만든 때 (사이트 NEW 표시) · 예전 줄은 비어 있음 · 시트에서 직접 고친 것은 기록 안 됨
var SCHED_TRACK = ["date", "start", "end", "place", "meet"];
var SCHED_CHG_DAYS = 7;   // v2.39.0: 예전 앱처럼 이 칸을 안 보내면 시트에 있던 값 그대로 (결과만 고쳐도 수훈이 지워지지 않게)

var NOTICE_SHEET_NAME = "공지사항";
var NOTICE_HEADERS = ["ID", "고정", "분류", "제목", "내용", "작성자", "작성일시", "수정일시", "팝업"];   // v2.37.0: 팝업(Y/N) — Y 면 앱이 로그인 후 한 번 팝업으로 보여 줌
var NOTICE_KEYS    = ["id", "pinned", "category", "title", "body", "author", "created", "updated", "popup"];

function nowKst() { return Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm"); }

// 여러 줄 입력 정리 (줄바꿈은 유지, 수식 주입 방지)
function cleanMultiline(v, maxLen) {
  var s = String(v == null ? "" : v).replace(/\r\n?/g, "\n").replace(/\t/g, " ").trim();
  if (s.length > (maxLen || 3000)) s = s.substring(0, maxLen || 3000);
  s = s.replace(/^[=@+\-]+/, "");
  return s;
}

function cellToText(v, kind) {
  if (v instanceof Date) {
    if (kind === "date") return Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd");
    if (kind === "time") return Utilities.formatDate(v, "Asia/Seoul", "HH:mm");
    return Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd HH:mm");
  }
  return String(v == null ? "" : v);
}

function ensureSheet(ss, name, headers, seedRows) {
  var sh = ss.getSheetByName(name);
  if (sh) return sh;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sh = ss.getSheetByName(name);
    if (sh) return sh;
    sh = ss.insertSheet(name, ss.getSheets().length);
    sh.getRange(1, 1, Math.max(sh.getMaxRows(), 500), headers.length).setNumberFormat("@");
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setBackground("#0b2240").setFontColor("#ffffff").setFontWeight("bold");
    sh.setFrozenRows(1);
    if (typeof seedRows === "function") seedRows = seedRows();   // v2.13.0: 초기 데이터는 시트를 새로 만들 때만 계산
    if (seedRows && seedRows.length) sh.getRange(2, 1, seedRows.length, headers.length).setValues(seedRows);
    return sh;
  } finally {
    lock.releaseLock();
  }
}

function readTable(sh, keys, kinds) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, keys.length).getValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    if (!String(vals[i][0] || "").trim()) continue;
    var o = {};
    for (var k = 0; k < keys.length; k++) o[keys[k]] = cellToText(vals[i][k], kinds[keys[k]]);
    out.push(o);
  }
  return out;
}

function findRowById(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function writeRow(sh, rowNum, row) {
  var rng = sh.getRange(rowNum, 1, 1, row.length);
  rng.setNumberFormat("@");
  rng.setValues([row]);
}

// ==========================================================
// 🧹 v2.31.0: 부실 청소 당번 — 시트 「당번」 탭 (설정 1~5줄 · 7줄 머리글 · 순서표 A:F · 바뀐 날 H:L)
//   · 차례: 청소 횟수가 적은 가정부터, 같으면 순서 번호(입단 순서) 순 → 한 바퀴 돌면 다시 1번부터
//   · 날짜: 시작일부터 간격(주)마다 · 바뀐 날 표 — 「쉼」 그날 건너뜀(차례는 다음 회로) · 「옮김」 옮길 날짜로 · 「지정」 그날은 그 선수 가정
//   · 날짜가 지나면 그날 당번의 「청소 횟수 +1 · 마지막 청소 = 그날」을 서버가 시트에 적음
//     → 나중에 순서표를 고치거나 졸업으로 줄이 빠져도 지난 차례는 그대로 (Script Properties 「DUTY_UPTO」에 어디까지 적었는지도 남김)
//   · 선수 명단에 없는 이름(졸업 · 오타)과 비고에 「빼기」인 줄은 차례에서 빠짐
//   · v2.32.0: 가족 단위 — 비상연락망에서 아버님 · 어머님 번호가 같은 선수는 한 가족(형제)으로 묶음 · 한 가족은 한 줄만 차례에 들어감
//     관리 탭에서 순서 바꾸기 · 빼기 · 가족 추가 · 시작일 · 안내 문구 (dutyOrder) — 시트를 직접 안 고쳐도 됨
//   · 보호자 · 관리자에게만 보냄 (일반 열람자 X) · 쉬기 · 바꾸기는 대표님 · 총무님 · 개발자
//   · v2.33.0: 청소 날 = 매달 2 · 4번째 토요일과 그 다음 날 일요일을 한 칸(주말)으로 — 경기가 있으면 토 · 일 중 하루 편한 날
//     시작일은 「이 날부터」(그 뒤 첫 청소 주말부터 차례 시작) · 몇 번째 주말인지는 시트 「청소 주」 칸 (기본 2 · 4)
//     칸 열쇠는 그 주말 토요일 · 주말 일요일이 지나야 「청소함」으로 적음 · 바뀐 날 표에 일요일을 적어도 그 주말로 봄
//   · v2.34.0: 청소 주기 고르기 — 매주 · 격주(2·4 / 1·3) · 한 달에 한 번(1~4번째) · 시트 「청소 주」 드롭다운 = 관리 탭 편집 창
//     칸 글자에서 숫자(1~5)만 읽음 → 「격주 (2·4번째 주말)」 = 2 · 4번째 · 주기를 바꿔도 청소 횟수 적은 가족부터 이어서 돎
//   · v2.35.0: 관리 탭 「가족 추가」 때 배번도 늘 적음 (예전엔 같은 이름이 있을 때만)
// ==========================================================
var DUTY_SHEET_NAME = "당번";
var DUTY_SHEET_GID = 2026102;
var DUTY_MAX_UP = 60;   // 다가오는 차례는 최대 60회 (한 바퀴가 다 보일 때까지)
// 📅 v2.34.0: 청소 주기 고르기 (시트 드롭다운 글자와 똑같이 · 글자 안 숫자가 몇 번째 주말인지)
var DUTY_WK_PRESET = [
  { k: "1,2,3,4,5", t: "매주 (1·2·3·4·5번째 주말)" },
  { k: "2,4", t: "격주 (2·4번째 주말)" },
  { k: "1,3", t: "격주 (1·3번째 주말)" },
  { k: "1", t: "한 달에 한 번 (1번째 주말)" },
  { k: "2", t: "한 달에 한 번 (2번째 주말)" },
  { k: "3", t: "한 달에 한 번 (3번째 주말)" },
  { k: "4", t: "한 달에 한 번 (4번째 주말)" }
];
function dutyWkKey(v) { var o = {}; (String(v == null ? "" : v).match(/[1-5]/g) || []).forEach(function (x) { o[+x] = 1; }); return Object.keys(o).map(Number).sort(function (a, b) { return a - b; }).join(","); }

function dutySheet(ss) {
  var sh = ss.getSheetByName(DUTY_SHEET_NAME);
  if (sh) return sh;
  var all = ss.getSheets();
  for (var i = 0; i < all.length; i++) if (String(all[i].getSheetId()) === String(DUTY_SHEET_GID)) return all[i];
  return null;
}
function dutyTz(ss) { try { return ss.getSpreadsheetTimeZone() || "Asia/Seoul"; } catch (e) { return "Asia/Seoul"; } }
function dutyOkYmd(y, m, d) {
  y = +y; m = +m; d = +d;
  if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return "";
  var t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCMonth() !== m - 1) return "";
  return y + "-" + ("0" + m).slice(-2) + "-" + ("0" + d).slice(-2);
}
// 칸 값 → "yyyy-MM-dd" (날짜 칸은 시트 시간대 기준으로 보이는 날짜 · 글자는 숫자만 골라 읽음)
function dutyYmd(v, tz) {
  if (v instanceof Date) return isNaN(v.getTime()) ? "" : Utilities.formatDate(v, tz || "Asia/Seoul", "yyyy-MM-dd");
  var s = String(v == null ? "" : v).trim(), m;
  if (!s) return "";
  if ((m = s.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/))) return dutyOkYmd(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return dutyOkYmd(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{1,2})\D+(\d{1,2})\D+(\d{4})$/))) return dutyOkYmd(m[3], m[1], m[2]);
  return "";
}
function dutyAdd(ymd, days) {
  var a = String(ymd).split("-"), d = new Date(Date.UTC(+a[0], +a[1] - 1, +a[2]) + days * 86400000);
  return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
}
function dutyToday() { return Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd"); }
// 📅 v2.33.0: 주말 한 칸 — 요일 (0 일 ~ 6 토) · 일요일이면 앞 토요일로 · 토요일이면 다음 날 일요일이 끝
function dutyDow(ymd) { var a = String(ymd).split("-"); return new Date(Date.UTC(+a[0], +a[1] - 1, +a[2])).getUTCDay(); }
function dutySatKey(ymd) { return ymd && dutyDow(ymd) === 0 ? dutyAdd(ymd, -1) : ymd; }
function dutyWkEnd(ymd) { return ymd && dutyDow(ymd) === 6 ? dutyAdd(ymd, 1) : ""; }
function dutyNthOf(ymd) { return Math.floor((parseInt(String(ymd).slice(8), 10) - 1) / 7) + 1; }   // 그 달 몇 번째 같은 요일인지
// 청소 주말(토요일) 목록 — from 이후 (그 주말 일요일이 from 이상) · to 까지
function dutySlotDays(wk, from, to) {
  var out = [], a = String(from).split("-"), y = +a[0], m = +a[1];
  for (var k = 0; k < 40; k++) {
    var first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), sat1 = 1 + (6 - first + 7) % 7;
    for (var n = 1; n <= 5; n++) {
      if (wk.indexOf(n) === -1) continue;
      var day = sat1 + (n - 1) * 7, ymd = dutyOkYmd(y, m, day);
      if (!ymd) continue;
      if (ymd > to) return out;
      if (dutyAdd(ymd, 1) >= from) out.push(ymd);
    }
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}
function dutyIsSlot(cfg, ymd) {   // 이 날(토 · 일)이 청소 주말인가
  var s = dutySatKey(ymd);
  return !!s && dutyDow(s) === 6 && cfg.wk.indexOf(dutyNthOf(s)) !== -1 && (!cfg.start || dutyAdd(s, 1) >= cfg.start);
}
function dutyNsp(x) { return String(x || "").replace(/\s+/g, ""); }
function dutyWho(s) {   // 「이름」 또는 「이름(배번)」
  s = String(s || "").trim();
  var m = s.match(/^(.*?)\s*\((\d{1,3})\)\s*$/);
  return m ? { name: dutyNsp(m[1]), no: parseInt(m[2], 10) || 0 } : { name: dutyNsp(s), no: 0 };
}

// 탭 모양 (v2.31.0) — 위 1~5줄: 설정 (A열 이름 · C열 값) · 7줄: 머리글 (A:F 순서표 · H:L 바뀐 날) · 8줄부터 내용
//   (설정을 순서표와 다른 줄에 둬서, 순서표 줄을 지우거나 정렬해도 설정이 안 날아감 · 머리글 줄은 「순서」로 찾음)
function readDutySheet(ss) {
  var sh = dutySheet(ss);
  if (!sh) return null;
  var tz = dutyTz(ss), last = sh.getLastRow();
  var vals = last >= 1 ? sh.getRange(1, 1, last, 12).getValues() : [];
  var rows = [], ex = [], cfg = { start: "", weeks: 2, wk: [2, 4], per: 1, info: "" }, seen = {}, hdr = -1, cfgRow = {};
  for (var i = 0; i < vals.length; i++) {
    var a0 = String(vals[i][0] == null ? "" : vals[i][0]).replace(/\s+/g, "");
    if (a0 === "순서") { hdr = i; break; }
    var val = vals[i][2];
    if (/^시작/.test(a0) && !seen.s) { seen.s = 1; cfg.start = dutyYmd(val, tz); cfgRow.start = i + 1; }
    else if (/^간격/.test(a0) && !seen.w) { seen.w = 1; var w = parseInt(val, 10); if (w >= 1 && w <= 8) cfg.weeks = w; }
    else if (/^청소주/.test(a0) && !seen.k) {   // v2.33.0: 「청소 주」 — 매달 몇 번째 주말 (예: 2·4)
      seen.k = 1; cfgRow.wk = i + 1;
      var ks = {}; (String(val == null ? "" : val).match(/[1-5]/g) || []).forEach(function (x) { ks[+x] = 1; });
      var kl = Object.keys(ks).map(Number).sort(function (x, y) { return x - y; });
      if (kl.length) cfg.wk = kl;
    }
    else if (/^회당/.test(a0) && !seen.p) { seen.p = 1; var pp = parseInt(val, 10); if (pp >= 1 && pp <= 5) cfg.per = pp; }
    else if (/^안내/.test(a0) && !seen.i) { seen.i = 1; cfg.info = String(val == null ? "" : val).replace(/\s+/g, " ").trim().slice(0, 60); cfgRow.info = i + 1; }
  }
  if (hdr === -1) hdr = 6;   // 머리글을 못 찾으면 원래 자리(7줄)
  for (var j = hdr + 1; j < vals.length; j++) {
    var v = vals[j], name = String(v[1] || "").trim();
    if (name) {
      var ord = parseFloat(String(v[0]).replace(/[^\d.]/g, ""));
      rows.push({ r: j + 1, order: isFinite(ord) ? ord : null, name: name, no: canonNo(v[2], name),   // 🔢 v2.80.0 (D43): 순서표에 옛 배번이 적혀 있어도 지금 배번으로
                  note: String(v[3] || "").trim(),
                  count: Math.max(0, parseInt(v[4], 10) || 0), last: dutyYmd(v[5], tz) });
    }
    var exd = dutyYmd(v[7], tz), kind = String(v[8] || "").trim();
    if (exd && kind) ex.push({ r: j + 1, date: exd, kind: kind, to: dutyYmd(v[9], tz), who: String(v[10] || "").trim(), memo: String(v[11] || "").trim() });
  }
  return { sh: sh, gid: sh.getSheetId(), rows: rows, ex: ex, cfg: cfg, hdr: hdr + 1, cfgRow: cfgRow };
}

// 👨‍👩‍👧 v2.32.0: 가족 묶기 — 「학부모 비상연락망」에서 아버님 · 어머님 번호가 같은 선수끼리 한 가족 (형제)
//   번호는 서버 안에서만 씀 (앱에는 이름 · 학년 · 배번만 감) · 못 읽으면 선수마다 따로 한 가족
function dutyPk(p) { return (p.no || 0) + "|" + dutyNsp(p.name); }
function dutyFamilies(ss, roster) {
  var players = (roster || []).filter(function (p) { return /^[1-6]$/.test(String(p.grade).trim()); });
  var par = {}, find = function (x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  players.forEach(function (p) { par[dutyPk(p)] = dutyPk(p); });
  try {
    var d = officerSheetData(ss);
    if (d && d.nameCol !== -1) {
      var byPhone = {};
      for (var i = 1; i < d.v.length; i++) {
        var nm = dutyNsp(d.v[i][d.nameCol]);
        if (!nm) continue;
        var no = d.noCol !== -1 ? (parseInt(d.v[i][d.noCol], 10) || 0) : 0, p = null;
        players.forEach(function (x) { if (!p && dutyNsp(x.name) === nm && (!no || !x.no || x.no === no)) p = x; });
        if (!p) continue;
        ["아버님", "어머님"].forEach(function (rel) {
          var c = d.rel[rel];
          if (c === undefined || c === -1) return;
          var ph = String(d.v[i][c] || "").replace(/[^0-9]/g, "");
          if (ph.length < 9) return;
          if (byPhone[ph]) { var a = find(byPhone[ph]), b = find(dutyPk(p)); if (a !== b) par[b] = a; }
          else byPhone[ph] = dutyPk(p);
        });
      }
    }
  } catch (eF) {}
  var idOf = {}, mem = {};
  players.forEach(function (p) { var r = find(dutyPk(p)); idOf[dutyPk(p)] = r; (mem[r] = mem[r] || []).push(p); });
  return { idOf: idOf, mem: mem };
}

// 순수 계산 (시트를 안 건드림) — raw: readDutySheet 결과 · roster: readRosterRaw · today: "yyyy-MM-dd" · upto: 이미 적어 둔 마지막 날
function dutyCompute(raw, roster, today, upto, fam) {
  var cfg = raw.cfg;
  fam = fam || { idOf: {}, mem: {} };
  var fidOf = function (p) { return fam.idOf[dutyPk(p)] || dutyPk(p); };
  var memOf = function (p) { return fam.mem[fidOf(p)] || [p]; };
  var gnum = function (p) { return parseInt(String(p.grade).trim(), 10) || 9; };
  var sibOf = function (p) { return memOf(p).filter(function (x) { return dutyPk(x) !== dutyPk(p); }).map(function (x) { return { n: x.name, no: x.no, g: String(x.grade).trim() }; }); };
  var out = { ok: false, reason: "", today: today, start: cfg.start, weeks: cfg.weeks, wk: cfg.wk, per: cfg.per, info: cfg.info, gid: raw.gid,
              upcoming: [], recent: [], rows: [], notInList: [], cands: [], writes: [], newUpto: "" };
  // ① 순서표 줄마다 선수 명단에서 찾기 (1~6학년만)
  var byName = {};
  (roster || []).forEach(function (p) { if (/^[1-6]$/.test(String(p.grade).trim())) { var k = dutyNsp(p.name); (byName[k] = byName[k] || []).push(p); } });
  var used = {}, entries = [], famUsed = {}, covered = {};
  raw.rows.forEach(function (row) {
    var cands = byName[dutyNsp(row.name)] || [], p = null, st = "ok";
    if (row.no > 0) { cands.forEach(function (c) { if (!p && c.no === row.no) p = c; }); if (!p && cands.length === 1) p = cands[0]; if (!p && cands.length) st = "ambig"; }
    else if (cands.length === 1) p = cands[0];
    else if (cands.length > 1) st = "ambig";
    if (!p && st === "ok") st = "missing";
    var key = p ? dutyPk(p) : "", dupOf = "";
    if (p && used[key]) st = "dup";
    if (p && st === "ok") used[key] = true;
    if (st === "ok" && /빼기|제외|빠짐/.test(row.note)) st = "out";
    if (p && st === "ok") { var fid = fidOf(p); if (famUsed[fid]) { st = "famdup"; dupOf = famUsed[fid]; } else famUsed[fid] = p.name; }   // v2.32.0: 같은 가족은 한 줄만
    if (p) covered[fidOf(p)] = true;
    var e = { row: row, p: p, st: st, dupOf: dupOf, count: row.count, last: row.last, rc: row.count, rl: row.last, ord: row.order === null ? Infinity : row.order, fixAt: [] };   // rc · rl: 시트에 적힌(적을) 횟수 · 마지막 청소
    entries.push(e);
  });
  // 순서표에 없는 가족 — 막내를 대표로 (막내까지 6학년인 가족은 곧 졸업이라 「빠진 가족」 알림에서는 뺌 · 추가 목록에는 보임)
  var seenFam = {};
  (roster || []).forEach(function (p) {
    if (!/^[1-6]$/.test(String(p.grade).trim())) return;
    var fid = fidOf(p);
    if (covered[fid] || seenFam[fid]) return;
    seenFam[fid] = true;
    var ms = memOf(p).slice().sort(function (a, b) { return gnum(a) - gnum(b) || (a.no || 0) - (b.no || 0); }), main = ms[0];
    var c = { n: main.name, no: main.no, g: String(main.grade).trim(), sib: sibOf(main), six: gnum(main) >= 6 ? 1 : 0 };
    out.cands.push(c);
    if (!c.six) out.notInList.push(c);
  });
  out.cands.sort(function (a, b) { return a.six - b.six || (parseInt(b.g, 10) || 0) - (parseInt(a.g, 10) || 0) || (a.no || 0) - (b.no || 0); });
  var active = entries.filter(function (e) { return e.st === "ok"; });
  var view = function (e) { if (!e.p) return { n: e.row.name, no: e.row.no, g: "" }; var v = { n: e.p.name, no: e.p.no, g: String(e.p.grade).trim() }, sb = sibOf(e.p); if (sb.length) v.sib = sb; return v; };
  var finish = function () {
    out.rows = entries.map(function (e) { return { r: e.row.r, order: e.row.order, name: e.row.name, no: e.p ? e.p.no : e.row.no, g: e.p ? String(e.p.grade).trim() : "",
      note: e.row.note, st: e.st, dupOf: e.dupOf || "", sib: e.p ? sibOf(e.p) : [], count: e.rc, last: e.rl, next: e.next || "" }; });
    var byDate = {};
    entries.forEach(function (e) { if (e.rl && e.rl < today) (byDate[e.rl] = byDate[e.rl] || []).push(view(e)); });
    out.recent = Object.keys(byDate).sort().reverse().slice(0, 8).map(function (d) { var o = { d: d, p: byDate[d] }, e2 = dutyWkEnd(d); if (e2) o.e = e2; return o; });
    return out;
  };
  if (!cfg.start) { out.reason = "nostart"; return finish(); }
  if (!active.length) { out.reason = "empty"; return finish(); }
  out.ok = true;

  // ② 바뀐 날 (원래 청소 날 기준)
  var skip = {}, move = {}, fix = {};
  var findActive = function (who) {
    var w = dutyWho(who), hit = null;
    if (w.no) w.no = canonNo(w.no, w.name);   // 🔢 v2.80.0 (D43): 「지정」 칸 「김OO(8)」 옛 배번도
    active.forEach(function (e) { if (!hit && dutyNsp(e.p.name) === w.name && (!w.no || e.p.no === w.no)) hit = e; });
    return hit;
  };
  raw.ex.forEach(function (x) {
    var k = dutySatKey(x.date);   // v2.33.0: 일요일을 적어도 그 주말
    if (/^(쉼|쉬)/.test(x.kind)) skip[k] = x.memo || skip[k] || "";
    else if (/^옮/.test(x.kind) && x.to) move[k] = x.to;
    else if (/^지정/.test(x.kind) && x.who) { var e = findActive(x.who); if (e) (fix[k] = fix[k] || []).push(e); }
  });
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  // ③ 청소 날 목록 (v2.33.0: 시작일 뒤 매달 2 · 4번째 주말 · 오늘 + 800일까지) — 옮김이 토 · 일이면 그 주말 한 칸, 평일이면 그날 하루
  var end = dutyAdd(today, 800), slots = [];
  dutySlotDays(cfg.wk, cfg.start, end).forEach(function (o) {
    var d = has(move, o) ? dutySatKey(move[o]) : o;
    slots.push({ o: o, d: d, e: dutyWkEnd(d), skip: has(skip, o), memo: has(skip, o) ? skip[o] : "", fix: fix[o] || [] });
  });
  slots.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.o < b.o ? -1 : 1); });
  slots.forEach(function (s, i) { if (!s.skip) s.fix.forEach(function (e) { e.fixAt.push(i); }); });

  // ④ 이미 적어 둔 날까지는 지난 기록 — 마지막 청소 칸 중 오늘 전 날짜의 가장 늦은 날 · DUTY_UPTO 중 늦은 쪽
  var done = upto && upto < today ? upto : "";
  entries.forEach(function (e) { if (e.last && e.last < today && e.last > done) done = e.last; });

  var cmp = function (a, b) { return (a.count - b.count) || (a.ord - b.ord) || (a.row.r - b.row.r); };
  var wr = {}, nUp = 0, shown = {}, nShown = 0;
  for (var i = 0; i < slots.length; i++) {
    var s = slots[i], en = s.e || s.d;   // v2.33.0: 주말은 일요일까지 「다가오는」
    if (s.d <= done) continue;
    if (s.skip) {
      if (en >= today) out.upcoming.push({ d: s.d, e: s.e, o: s.o !== s.d ? s.o : "", s: 1, m: s.memo, p: [] });
      continue;
    }
    var ch = [];
    s.fix.forEach(function (e) { if (ch.length < cfg.per && ch.indexOf(e) === -1) ch.push(e); });
    var later = function (e) { return e.fixAt.some(function (j) { return j > i; }); };
    var cands = active.filter(function (e) { return ch.indexOf(e) === -1 && !later(e); }).sort(cmp);
    while (ch.length < cfg.per && cands.length) ch.push(cands.shift());
    ch.forEach(function (e) { e.count++; e.last = s.d; });
    if (en < today) {   // 날짜(주말이면 일요일)가 지남 → 시트에 적을 것 (마지막 청소 = 그 주말 토요일)
      ch.forEach(function (e) { e.rc = e.count; e.rl = s.d; wr[e.row.r] = { r: e.row.r, count: e.count, last: s.d }; });
      out.newUpto = s.d;
      continue;
    }
    out.upcoming.push({ d: s.d, e: s.e, o: s.o !== s.d ? s.o : "", f: s.fix.length ? 1 : 0, p: ch.map(view), rs: ch.map(function (e) { return e.row.r; }) });
    ch.forEach(function (e) { if (!e.next) e.next = s.d; if (!shown[e.row.r]) { shown[e.row.r] = 1; nShown++; } });
    nUp++;
    if (nUp >= DUTY_MAX_UP || (nUp >= 8 && nShown >= active.length)) break;
  }
  out.writes = Object.keys(wr).map(function (r) { return wr[r]; });
  return finish();
}

// 어디까지 적었나 — 시작일을 처음 보면(새로 정함 · 바꿈) 그날 기준으로 「어제까지는 지난 일」로 둠
//   → 시작일에 지난 날짜를 넣어도 지난 회를 한꺼번에 「청소함」으로 적지 않고, 다음 청소 날부터 차례가 시작됨
function dutyUpto(start, today, save) {
  var props = PropertiesService.getScriptProperties(), o = null;
  try { o = JSON.parse(props.getProperty("DUTY_UPTO") || "null"); } catch (e) {}
  if (o && o.start === start) return String(o.upto || "");
  if (!start) return "";
  var up = start < today ? dutyAdd(today, -1) : "";
  if (save) { try { props.setProperty("DUTY_UPTO", JSON.stringify({ start: start, upto: up, at: nowKst() })); } catch (e2) {} }
  return up;
}
function buildDuty(ss, today) {
  var raw = readDutySheet(ss);
  if (!raw) return { ok: false, reason: "nosheet", today: today, upcoming: [], recent: [], rows: [], notInList: [], cands: [] };
  var roster = readRosterRaw(ss), fam = dutyFamilies(ss, roster);
  var res = dutyCompute(raw, roster, today, dutyUpto(raw.cfg.start, today, true), fam);
  if (res.writes.length) {   // 지난 청소 날 → 시트에 적기 (여럿이 동시에 열어도 한 번만 · 잠금을 못 잡으면 이번엔 계산만)
    var lock = LockService.getScriptLock();
    if (lock.tryLock(5000)) {
      try {
        raw = readDutySheet(ss);
        res = dutyCompute(raw, roster, today, dutyUpto(raw.cfg.start, today, true), fam);
        res.writes.forEach(function (w) {
          raw.sh.getRange(w.r, 6).setNumberFormat("@");
          raw.sh.getRange(w.r, 5, 1, 2).setValues([[w.count, w.last]]);
        });
        if (res.newUpto) PropertiesService.getScriptProperties().setProperty("DUTY_UPTO", JSON.stringify({ start: raw.cfg.start, upto: res.newUpto, at: nowKst() }));
      } catch (eW) {
      } finally { lock.releaseLock(); }
    }
  }
  delete res.writes; delete res.newUpto;
  return res;
}
// 하루가 바뀌면 다시 계산 (어제 청소한 집을 적고 다음 차례로)
function readDuty(ss) {
  var today = dutyToday();
  var v = cachedData("C_DUTY", function () { return buildDuty(ss, today); });
  if (!v || v.today !== today) { dropDataCache(["C_DUTY"]); v = cachedData("C_DUTY", function () { return buildDuty(ss, today); }); }
  return v;
}
// 보호자 · 관리자에게 보내는 부분 (순서표 상태 · 시트 줄 번호는 관리자 화면에서만)
function dutyPublic(v) {
  if (!v) return null;
  return { ok: !!v.ok, reason: v.reason || "", today: v.today, start: v.start || "", weeks: v.weeks, wk: v.wk || [2, 4], per: v.per, info: v.info || "",
           upcoming: (v.upcoming || []).map(function (u) { var o = { d: u.d, o: u.o, p: u.p }; if (u.e) o.e = u.e; if (u.s) { o.s = 1; o.m = u.m || ""; } if (u.f) o.f = 1; return o; }),
           recent: v.recent || [] };
}

// 바뀐 날 표(H:L) 읽기 · 지우기 · 붙이기
function dutyExList(raw, tz) {
  var sh = raw.sh, last = sh.getLastRow(), from = raw.hdr + 1, out = [];
  if (last < from) return out;
  var v = sh.getRange(from, 8, last - from + 1, 5).getValues();
  for (var i = 0; i < v.length; i++) out.push({ r: from + i, date: dutyYmd(v[i][0], tz), kind: String(v[i][1] || "").trim(), who: String(v[i][3] || "").trim(), memo: String(v[i][4] || "").trim(), empty: !v[i].join("").trim() });
  return out;
}
function dutyExAdd(raw, tz, rows) {
  var list = dutyExList(raw, tz), free = list.filter(function (x) { return x.empty; }).map(function (x) { return x.r; }), next = Math.max(raw.sh.getLastRow(), raw.hdr) + 1;
  rows.forEach(function (row) {
    var r = free.length ? free.shift() : next++;
    raw.sh.getRange(r, 8, 1, 5).setValues([row]);
  });
}
function dutyActor(session) { return roleName(session && session.role); }

// 관리 — 쉬기 / 쉼 취소 (date: 원래 청소 날)
function dutySetSkip(ss, session, p) {
  var raw = readDutySheet(ss);
  if (!raw || !raw.cfg.start) return { result: "error", message: "「당번」 탭에 시작일이 없어요." };
  var tz = dutyTz(ss), date = dutySatKey(dutyYmd(p.date, tz)), today = dutyToday();
  if (!date || (dutyWkEnd(date) || date) < today) return { result: "error", message: "지난 날은 바꿀 수 없어요." };
  if (!dutyIsSlot(raw.cfg, date)) return { result: "error", message: "청소 주말이 아니에요." };   // v2.33.0
  var list = dutyExList(raw, tz), mine = list.filter(function (x) { return dutySatKey(x.date) === date && /^(쉼|쉬)/.test(x.kind); });
  if (String(p.on) === "1") {
    if (!mine.length) dutyExAdd(raw, tz, [[date, "쉼", "", "", cleanText(p.memo, 40) || ("앱에서 쉼 · " + dutyActor(session))]]);
  } else {
    mine.forEach(function (x) { raw.sh.getRange(x.r, 8, 1, 5).clearContent(); });
  }
  return { result: "success" };
}
// 관리 — 두 가정 바꾸기 (da · db: 원래 청소 날 · ra · rb: 그날 당번 줄 번호)
function dutySwap(ss, session, p) {
  dropDataCache(["C_DUTY"]);
  var raw = readDutySheet(ss);
  if (!raw || !raw.cfg.start) return { result: "error", message: "「당번」 탭에 시작일이 없어요." };
  var tz = dutyTz(ss), today = dutyToday();
  var roster = readRosterRaw(ss);
  var res = dutyCompute(raw, roster, today, dutyUpto(raw.cfg.start, today, false), dutyFamilies(ss, roster));
  var da = dutySatKey(dutyYmd(p.da, tz)), db = dutySatKey(dutyYmd(p.db, tz)), ra = parseInt(p.ra, 10) || 0, rb = parseInt(p.rb, 10) || 0;
  var slotOf = function (d) { var hit = null; res.upcoming.forEach(function (u) { if (!hit && !u.s && (u.o || u.d) === d) hit = u; }); return hit; };
  var A = slotOf(da), B = slotOf(db);
  if (!A || !B || da === db) return { result: "error", message: "바꿀 날을 다시 골라 주세요 (다가오는 청소 날만 돼요)." };
  if (A.rs.indexOf(ra) === -1 || B.rs.indexOf(rb) === -1) return { result: "error", message: "그사이 순서가 바뀌었어요. 새로 불러온 뒤 다시 해 주세요." };
  var nameOf = function (r) {
    var row = null; raw.rows.forEach(function (x) { if (x.r === r) row = x; });
    var e = null; res.rows.forEach(function (x) { if (x.r === r) e = x; });
    if (!row || !e) return "";
    var same = res.rows.filter(function (x) { return x.st === "ok" && dutyNsp(x.name) === dutyNsp(e.name); }).length > 1;
    return String(row.name).trim() + (same && e.no ? "(" + e.no + ")" : "");
  };
  var na = nameOf(ra), nb = nameOf(rb);
  if (!na || !nb) return { result: "error", message: "선수를 찾지 못했어요." };
  // 두 날짜에 있던 예전 「지정」은 지우고, 그날 나머지 가정(회당 2가정 이상일 때)은 그대로 지정해 둠
  var list = dutyExList(raw, tz);
  list.forEach(function (x) { var k = dutySatKey(x.date); if ((k === da || k === db) && /^지정/.test(x.kind)) raw.sh.getRange(x.r, 8, 1, 5).clearContent(); });
  var memo = "교환 " + da + " ↔ " + db + " · " + dutyActor(session), add = [];
  add.push([da, "지정", "", nb, memo]); add.push([db, "지정", "", na, memo]);
  A.rs.forEach(function (r) { if (r !== ra) { var n = nameOf(r); if (n) add.push([da, "지정", "", n, memo]); } });
  B.rs.forEach(function (r) { if (r !== rb) { var n = nameOf(r); if (n) add.push([db, "지정", "", n, memo]); } });
  dutyExAdd(raw, tz, add);
  return { result: "success" };
}

// 🔀 v2.32.0: 관리 — 순서 · 빼기 · 가족 추가 · 시작일 · 안내 문구 한 번에 저장
//   order: [{r: 시트 줄}, {n: 이름, no: 배번} (새 가족) ...] 위에서부터 차례 순서 · out: 빼기할 시트 줄 (새 가족은 item.out) · wk: 청소 주기 (v2.34.0)
//   지금 순서표 줄이 그대로여야 저장 (그사이 누가 시트를 고쳤으면 다시 불러오게) · 청소 횟수 · 마지막 청소는 그 줄 그대로 (지난 기록 유지)
function dutySaveOrder(ss, session, p) {
  var raw = readDutySheet(ss);
  if (!raw) return { result: "error", message: "시트에 「당번」 탭이 없어요." };
  var sh = raw.sh, order;
  try { order = JSON.parse(String(p.order || "[]")); } catch (e) { return { result: "error", message: "순서를 읽지 못했어요." }; }
  if (!Array.isArray(order) || order.length > 120) return { result: "error", message: "순서를 읽지 못했어요." };
  var num = function (a, b) { return a - b; };
  var have = raw.rows.map(function (x) { return x.r; }).sort(num).join(",");
  var want = order.filter(function (o) { return o && parseInt(o.r, 10) > 0; }).map(function (o) { return parseInt(o.r, 10); }).sort(num).join(",");
  if (have !== want) return { result: "error", message: "그사이 순서표가 바뀌었어요. 새로 불러온 뒤 다시 해 주세요." };
  var roster = readRosterRaw(ss), players = roster.filter(function (x) { return /^[1-6]$/.test(String(x.grade).trim()); });
  // 새로 넣을 수 있는 건 순서표에 아직 없는 가족만 (형제가 이미 있으면 안 됨)
  var res = dutyCompute(raw, roster, dutyToday(), "", dutyFamilies(ss, roster)), allowed = {};
  res.cands.forEach(function (c) { allowed[dutyNsp(c.n) + "|" + (c.no || 0)] = true; });
  var stRaw = p.start === undefined ? null : String(p.start || "").trim(), stYmd = stRaw ? dutyYmd(stRaw, dutyTz(ss)) : "";
  if (stRaw && !stYmd) return { result: "error", message: "시작일을 다시 확인해 주세요." };
  var wkHit = null;   // v2.34.0: 청소 주기 (보낸 때만 · 고르기 목록에 있는 것만)
  if (p.wk !== undefined) {
    var wkK = dutyWkKey(p.wk);
    DUTY_WK_PRESET.forEach(function (x) { if (x.k === wkK) wkHit = x; });
    if (!wkHit) return { result: "error", message: "청소 주기를 다시 골라 주세요." };
    if (!raw.cfgRow.wk) return { result: "error", message: "시트에 「청소 주」 칸이 없어요." };
  }
  var news = [];
  for (var i = 0; i < order.length; i++) {
    var o = order[i];
    if (parseInt(o.r, 10) > 0) continue;
    var hit = null, want2 = parseInt(o.no, 10) || 0;
    players.forEach(function (x) { if (!hit && dutyNsp(x.name) === dutyNsp(o.n) && (!want2 || x.no === want2)) hit = x; });
    if (!hit) return { result: "error", message: "선수 명단에 없는 이름이 있어요: " + cleanText(o.n, 20) };
    var same = players.filter(function (x) { return dutyNsp(x.name) === dutyNsp(hit.name); }).length > 1;
    if (!allowed[dutyNsp(hit.name) + "|" + (hit.no || 0)]) return { result: "error", message: hit.name + " 가족은 이미 순서표에 있어요." };
    news.push({ i: i, p: hit, same: same, out: !!o.out });
  }
  var outRows = {}; String(p.out || "").split(",").forEach(function (x) { var r = parseInt(x, 10); if (r > 0) outRows[r] = true; });
  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yy.M.d") + " 앱에서 추가 · " + dutyActor(session);
  var OUTRE = /\s*(빼기|제외|빠짐)\s*/g;
  // ① 지금 줄: 순서 번호 · 빼기
  raw.rows.forEach(function (row) {
    var idx = -1;
    for (var k = 0; k < order.length; k++) if (parseInt(order[k].r, 10) === row.r) { idx = k; break; }
    if (row.order !== idx + 1) sh.getRange(row.r, 1).setValue(idx + 1);
    var isOut = /빼기|제외|빠짐/.test(row.note), wantOut = !!outRows[row.r];
    if (isOut !== wantOut) sh.getRange(row.r, 4).setValue(wantOut ? ("빼기 " + row.note).trim() : row.note.replace(OUTRE, " ").replace(/\s+/g, " ").replace(/^[\s·]+|[\s·]+$/g, ""));
  });
  // ② 새 가족: 순서표 마지막 줄 아래에
  var lastList = raw.hdr; raw.rows.forEach(function (x) { if (x.r > lastList) lastList = x.r; });
  var r0 = lastList + 1;
  news.forEach(function (nw) {
    while (String(sh.getRange(r0, 2).getValue() || "").trim()) r0++;
    sh.getRange(r0, 1, 1, 4).setValues([[nw.i + 1, nw.p.name, nw.p.no || "", (nw.out ? "빼기 " : "") + stamp]]);   // v2.35.0: 배번은 늘 적음 (같은 이름이 나중에 와도 안 헷갈리게)
    r0++;
  });
  // ③ 설정 (보낸 것만)
  if (stRaw !== null && raw.cfgRow.start) sh.getRange(raw.cfgRow.start, 3).setValue(stYmd);
  if (p.info !== undefined && raw.cfgRow.info) sh.getRange(raw.cfgRow.info, 3).setValue(cleanText(p.info, 60));
  if (wkHit) sh.getRange(raw.cfgRow.wk, 3).setValue(wkHit.t);   // v2.34.0
  return { result: "success" };
}

// ---------- 일정 ----------
// 초기 데이터 버전 — 시트가 이미 만들어진 뒤 초기 데이터를 고치면 이 숫자를 올린다.
//   일정: ID가 "S"로 시작하는 초기 일정만 새 데이터로 교체 (관리자가 직접 추가한 "E..." 일정은 그대로 둠)
//   공지: 없는 초기 공지만 추가 (관리자가 고친 공지는 덮어쓰지 않음)
var SEED_VERSION = 3;   // v3: 2026년 공식 공지방 전체 일정 (PC 내보내기)

function applySeedUpgrade(sh, propKey, seedRows, replacePrefix) {
  var props = PropertiesService.getScriptProperties();
  if (Number(props.getProperty(propKey) || 0) >= SEED_VERSION) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (Number(props.getProperty(propKey) || 0) >= SEED_VERSION) return;
    if (typeof seedRows === "function") seedRows = seedRows();   // v2.13.0: 올릴 때만 계산
    var cols = Math.max(seedRows.length ? seedRows[0].length : 0, sh.getLastColumn());   // 뒤에 추가된 열(결과 등)까지 함께 읽고 씀
    var pad = function (r) { r = r.slice(); while (r.length < cols) r.push(""); return r; };
    var last = sh.getLastRow();
    var data = last >= 2 ? sh.getRange(2, 1, last - 1, cols).getValues() : [];
    var ids = data.map(function (r) { return String(r[0]); });
    var out;
    if (replacePrefix) {
      // 초기 데이터(ID가 prefix로 시작)는 빼고, 관리자가 추가한 행만 남긴 뒤 새 초기 데이터를 붙여 한 번에 다시 씀
      var kept = data.filter(function (r) { return String(r[0]).indexOf(replacePrefix) !== 0 && String(r[0]).trim() !== ""; })
                     .map(function (r) { return r.map(function (v, k) { return cellToText(v, k === 1 ? "date" : (k === 2 || k === 3) ? "time" : ""); }); });
      out = seedRows.map(pad).concat(kept.map(pad));
      if (last >= 2) sh.getRange(2, 1, last - 1, cols).clearContent();
      if (out.length) {
        var rng = sh.getRange(2, 1, out.length, cols);
        rng.setNumberFormat("@");
        rng.setValues(out);
      }
    } else {
      out = seedRows.filter(function (r) { return ids.indexOf(String(r[0])) === -1; }).map(pad);
      if (out.length) {
        var rng2 = sh.getRange(sh.getLastRow() + 1, 1, out.length, cols);
        rng2.setNumberFormat("@");
        rng2.setValues(out);
      }
    }
    props.setProperty(propKey, String(SEED_VERSION));
  } finally {
    lock.releaseLock();
  }
}

function getScheduleSheet(ss) {
  var existed = !!ss.getSheetByName(SCHEDULE_SHEET_NAME);
  var sh = ensureSheet(ss, SCHEDULE_SHEET_NAME, SCHEDULE_HEADERS, scheduleSeedRows);
  if (existed) applySeedUpgrade(sh, "SCHEDULE_SEED_VER", scheduleSeedRows, "S");
  else PropertiesService.getScriptProperties().setProperty("SCHEDULE_SEED_VER", String(SEED_VERSION));
  // v2.4.2: 예전에 만들어진 시트에는 "결과" 머리글이 없으므로 한 번 추가 · v2.39.0: 「수훈」 「수훈메모」도 같은 방식 (15열부터 빈 머리글만 채움)
  var hn = SCHEDULE_HEADERS.length;
  var head = sh.getRange(1, 1, 1, Math.min(sh.getMaxColumns(), hn)).getValues()[0];
  for (var hc = 15; hc <= hn; hc++) {
    if (String(head[hc - 1] || "") === SCHEDULE_HEADERS[hc - 1]) continue;
    if (sh.getMaxColumns() < hc) sh.insertColumnsAfter(sh.getMaxColumns(), hc - sh.getMaxColumns());
    sh.getRange(1, hc, sh.getMaxRows(), 1).setNumberFormat("@");
    sh.getRange(1, hc).setValue(SCHEDULE_HEADERS[hc - 1]).setBackground("#0b2240").setFontColor("#ffffff").setFontWeight("bold");
  }
  return sh;
}

function readEvents(ss) {   // ⚡ v2.13.0: 캐시 (v2.16.0: 10분)
  return cachedData("C_EVENTS", function () { return readTable(getScheduleSheet(ss), SCHEDULE_KEYS, { date: "date", start: "time", end: "time" }); });
}

function eventToRow(ev, prev, who) {
  var date = String(ev.date || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  var t = function (v) { v = String(v || "").trim(); return /^\d{1,2}:\d{2}$/.test(v) ? ("0" + v).slice(-5) : ""; };
  var grades = String(ev.grades || "").replace(/[^0-9,전체]/g, "");
  if (!grades) grades = "전체";
  var row = [
    cleanId(ev.id, 30) || ("E" + new Date().getTime().toString(36) + Math.floor(Math.random() * 1000)),
    date, t(ev.start), t(ev.end),
    cleanText(ev.type, 10) || "기타",
    cleanText(ev.title, 60),
    cleanText(ev.place, 60),
    cleanText(ev.opponent, 40),
    grades,
    cleanText(ev.target, 80),
    cleanText(ev.meet, 100),
    cleanText(ev.dress, 100),
    cleanMultiline(ev.memo, 1000),
    nowKst(),
    cleanText(ev.result, 20),   // "승 5:3" / "패 2:7" / "무" / ""
    keepOr(ev, prev, "mvp", function (v) { return cleanText(v, 30); }),        // v2.39.0: 「7 김대연」
    keepOr(ev, prev, "mvpNote", function (v) { return cleanText(v, 60); }),    // v2.39.0: 「3회 역전 2루타 · 3타점」
    keepOr(ev, prev, "cancel", function (v) { return (v === true || v === "Y") ? "Y" : ""; }),   // 🔔 v2.70.0: 「Y」 = 취소 (일정은 남기고 줄을 그어 보여 줌)
    keepOr(ev, prev, "cancelWhy", function (v) { return cleanText(v, 60); }),                    // 「비 예보」
    "", ""
  ];
  var ci = SCHEDULE_KEYS.indexOf("cancel");
  if (row[ci] !== "Y") row[ci + 1] = "";
  row[SCHEDULE_KEYS.indexOf("chg")] = schedChange(prev, row, who);
  var cr = SCHEDULE_KEYS.indexOf("created");
  row[cr] = prev ? cellToText(prev[cr]) : nowKst();
  return row;
}
// 🔔 v2.70.0: 고치기 전 줄(prev)과 새 줄(row)을 견줘 「변경」 칸 JSON — 바뀐 게 없으면 예전 값 그대로
function schedChange(prev, row, who) {
  if (!prev) return "";
  var K = SCHEDULE_KEYS, kinds = { date: "date", start: "time", end: "time" };
  var old = prev[K.indexOf("chg")]; old = old == null ? "" : String(old);
  var diff = {}, any = false;
  SCHED_TRACK.forEach(function (k) {
    var i = K.indexOf(k), a = cellToText(prev[i], kinds[k]).trim(), b = String(row[i] == null ? "" : row[i]).trim();
    if (a !== b) { diff[k] = [a, b]; any = true; }
  });
  var ci = K.indexOf("cancel"), pc = String(prev[ci] || "") === "Y", nc = row[ci] === "Y";
  if (pc !== nc) any = true;
  if (!any) return old;
  var o = null; try { o = old ? JSON.parse(old) : null; } catch (e) { o = null; }
  var fresh = !!(o && o.at && (Date.now() - schedKstMs(o.at)) < SCHED_CHG_DAYS * 864e5);
  var f = {}, k;
  if (fresh && o.f) for (k in o.f) f[k] = o.f[k];
  for (k in diff) f[k] = f[k] ? [f[k][0], diff[k][1]] : diff[k];
  for (k in f) if (String(f[k][0]) === String(f[k][1])) delete f[k];
  var out = { at: nowKst(), by: String(who || "").slice(0, 20), f: f };
  if (pc !== nc) { if (!(fresh && o.x === (nc ? -1 : 1))) out.x = nc ? 1 : -1; }   // 7일 안에 취소했다 다시 열면 둘 다 없던 일로
  else if (fresh && o.x && nc === (o.x === 1)) out.x = o.x;
  if (!Object.keys(f).length && !out.x) return "";
  return JSON.stringify(out);
}
function schedKstMs(s) { var m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5]) : 0; }
// v2.39.0: 앱이 그 칸을 보냈으면 정리한 값, 안 보냈으면(예전 앱) 시트에 있던 값
function keepOr(ev, prev, key, clean) {
  if (Object.prototype.hasOwnProperty.call(ev, key) && ev[key] != null) return clean(ev[key]);
  if (SCHEDULE_KEEP_IF_MISSING.indexOf(key) === -1 || !prev) return "";
  var v = prev[SCHEDULE_KEYS.indexOf(key)];
  return v == null ? "" : String(v);
}

// 한 건 또는 여러 건 저장 (ID가 같으면 수정, 없으면 추가)
function handleSaveEvents(ss, data, session) {
  var sh = getScheduleSheet(ss);
  var list = Array.isArray(data.events) ? data.events : [];
  if (list.length > 100) list = list.slice(0, 100);
  var saved = 0;
  for (var i = 0; i < list.length; i++) {
    var ev = list[i] || {};
    var r0 = ev.id ? findRowById(sh, cleanId(ev.id, 30)) : -1;
    var prev = r0 === -1 ? null : sh.getRange(r0, 1, 1, SCHEDULE_KEYS.length).getValues()[0];   // v2.39.0: 예전 앱이 안 보내는 칸(수훈)은 그대로 두려고
    var row = eventToRow(ev, prev, session ? (session.role === "dev" ? "개발자" : roleName(session.role)) : "");   // 🔔 v2.70.0: 누가 바꿨는지 (역할 이름만)
    if (!row) continue;
    var r = r0 !== -1 && String(row[0]) === String(cleanId(ev.id, 30)) ? r0 : findRowById(sh, row[0]);
    writeRow(sh, r === -1 ? sh.getLastRow() + 1 : r, row);
    saved++;
  }
  return json({ result: "success", saved: saved });
}

function handleDeleteEvent(ss, data) {
  var sh = getScheduleSheet(ss);
  var r = findRowById(sh, cleanId(data.id, 30));
  if (r !== -1) safeDeleteRows(sh, r, 1);
  return json({ result: "success" });
}

// ---------- 📍 구장 (v2.6.0 · v2.7.0: 별칭 · 구분 · 주차 · 편의시설 · 집합장소 · 메모, 수정은 대표님 · 개발자) ----------
// 일정의 「장소」 이름 → 주소 · 위치. 사이트 일정 상세에 지도 · 길찾기를 보여 줄 때 씀.
// - 이름(1열)이 같은 일정에 지도가 붙음 (사이트에서 「기장리틀구장 (3루측)」처럼 괄호가 붙어도 괄호 앞 이름으로 찾음)
// - 시트에서 직접 고쳐도 됨: 주소만 적어도 사이트가 주소로 위치를 찾음 (위도/경도는 비워도 됨)
var VENUE_SHEET_NAME = "구장";
var VENUE_HEADERS = ["이름", "주소", "지번주소", "위도", "경도", "카카오장소ID", "카카오장소명", "전화", "수정일시", "별칭", "구분", "주차", "편의시설", "집합장소", "메모", "즐겨찾기"];
var VENUE_KEYS    = ["name", "addr", "jibun", "lat", "lng", "kid", "kname", "phone", "updated", "aliases", "kind", "parking", "amenities", "meet", "memo", "fav"];

function getVenueSheet(ss) {
  var sh = ensureSheet(ss, VENUE_SHEET_NAME, VENUE_HEADERS, venueSeedRows);
  // v2.7.0: 예전에 만든 탭에는 별칭 ~ 메모 칸이 없으므로 머리글을 한 번 채움
  var n = VENUE_HEADERS.length;
  if (String(sh.getRange(1, n).getValue() || "") !== VENUE_HEADERS[n - 1]) {
    if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
    sh.getRange(1, 1, Math.max(sh.getMaxRows(), 500), n).setNumberFormat("@");
    sh.getRange(1, 1, 1, n).setValues([VENUE_HEADERS]).setBackground("#0b2240").setFontColor("#ffffff").setFontWeight("bold");
  }
  return sh;
}
function readVenues(ss) { return cachedData("C_VENUES", function () { return readTable(getVenueSheet(ss), VENUE_KEYS, {}); }); }   // ⚡ v2.13.0: 캐시 (v2.16.0: 10분)

function cleanCoord(v, min, max) {
  var n = parseFloat(v);
  return (isFinite(n) && n >= min && n <= max) ? String(Math.round(n * 1e7) / 1e7) : "";
}
// v2.7.0: 보낸 칸만 바꾸고 나머지는 그대로 (일정 수정 창에서 위치만 보내도 주차 · 메모가 지워지지 않게)
function venueToRow(v, cur) {
  var name = cleanText(v.name, 40);
  if (!name) return null;
  var has = function (k) { return Object.prototype.hasOwnProperty.call(v, k); };
  var f = function (i, k, val) { return has(k) ? val : (cur ? String(cur[i] == null ? "" : cur[i]) : ""); };
  return [name,
          f(1, "addr", cleanText(v.addr, 100)), f(2, "jibun", cleanText(v.jibun, 100)),
          f(3, "lat", cleanCoord(v.lat, 33, 39)), f(4, "lng", cleanCoord(v.lng, 124, 132)),
          f(5, "kid", cleanId(v.kid, 20)), f(6, "kname", cleanText(v.kname, 60)), f(7, "phone", cleanText(v.phone, 20)),
          nowKst(),
          f(9, "aliases", cleanText(v.aliases, 200)), f(10, "kind", cleanText(v.kind, 10)),
          f(11, "parking", cleanMultiline(v.parking, 300)), f(12, "amenities", cleanMultiline(v.amenities, 300)),
          f(13, "meet", cleanMultiline(v.meet, 300)), f(14, "memo", cleanMultiline(v.memo, 500)),
          f(15, "fav", (v.fav && String(v.fav) !== "0") ? "1" : "")];   // v2.8.0: ⭐ 즐겨쓰는 구장
}
// 이름이 같으면 수정, 없으면 추가 (oldName: 이름을 바꿀 때 예전 이름)
function handleSaveVenue(ss, data) {
  var v = data.venue || {};
  if (!cleanText(v.name, 40)) return json({ result: "error", message: "구장 이름이 없습니다." });
  var sh = getVenueSheet(ss);
  var r = -1, oldName = cleanText(v.oldName, 40);
  if (oldName) r = findRowById(sh, oldName);
  if (r === -1) r = findRowById(sh, cleanText(v.name, 40));
  var cur = r === -1 ? null : sh.getRange(r, 1, 1, VENUE_HEADERS.length).getValues()[0];
  // v2.21.0: 이미 있던 구장의 이름을 바꾸면 일정 「장소」 칸도 새 이름으로 같이 바꿈 (지난 일정 포함)
  // v2.22.0: 띄어쓰기만 바꿔도(「기장리틀구장」→「기장 리틀구장」) 바꿈 · 옛 이름 글자만이 아니라 그 구장으로 지도 연결돼 있던 일정을 모두
  //          (다른 이름 · 괄호 · 「구장/야구장」 차이로 연결된 것까지) — 그래서 이름을 바꾸기 「전」 구장 목록으로 찾아 둠
  var newName = cleanText(v.name, 40), renamed = 0;
  var before = (cur && oldName && cleanText(cur[0], 40) !== newName) ? venueListForMatch(sh, r) : null;
  writeRow(sh, r === -1 ? sh.getLastRow() + 1 : r, venueToRow(v, cur));
  if (before && before.self) {
    renamed = renameVenueInEvents(ss, before.list, before.self, newName);
    if (renamed) dropDataCache(["C_EVENTS"]);
  }
  return json({ result: "success", renamed: renamed });
}
// 구장 이름 비교용: 띄어쓰기 · 대소문자 무시 (사이트의 venueNorm 과 같음)
function venueKey(s) { return String(s || "").replace(/\s+/g, "").toLowerCase(); }
function venueBaseOf(s) { return String(s || "").replace(/\s*[\(（\[].*$/, "").trim(); }
function venueSfxOf(s) { return s.replace(/(야구장|구장|경기장|운동장)$/, ""); }
function venueNamesOf(v) { return [v && v.name].concat(String((v && v.aliases) || "").split(/[,，]/)).map(function (s) { return String(s || "").trim(); }).filter(Boolean); }
// 「구장」 탭 전체(바꾸기 전) + 지금 저장하는 구장(selfRow 행)
function venueListForMatch(sh, selfRow) {
  var last = sh.getLastRow(), list = [], self = null;
  if (last < 2) return { list: list, self: null };
  var vals = sh.getRange(2, 1, last - 1, VENUE_KEYS.length).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (!String(vals[i][0] || "").trim()) continue;
    var o = {};
    for (var k = 0; k < VENUE_KEYS.length; k++) o[VENUE_KEYS[k]] = String(vals[i][k] == null ? "" : vals[i][k]).trim();
    list.push(o);
    if (i + 2 === selfRow) self = o;
  }
  return { list: list, self: self };
}
// 장소 글자가 어느 구장에 「어떻게」 연결되는지 — 사이트의 venueMatch(지도 연결 규칙)와 똑같음
//   whole: 장소 전체가 그 구장 (이름 · 다른 이름 · 괄호 뺀 이름 · 끝의 구장/야구장 차이)
//   inner: 「거제 하청야구장 (하청스포츠타운)」처럼 괄호 안이 그 구장   base: 「기장리틀구장 (3루측)」처럼 괄호 앞이 그 구장
function venueMatch(full, venues) {
  full = String(full == null ? "" : full).trim();
  if (!full) return null;
  var list = venues.filter(function (v) { return v && (v.addr || (v.lat && v.lng)); });
  var keys = function (v) { return venueNamesOf(v).map(venueKey); };
  var by = function (key) { for (var i = 0; i < list.length; i++) if (keys(list[i]).indexOf(key) !== -1) return list[i]; return null; };
  var n1 = venueKey(full), n2 = venueKey(full.replace(/[\(（\)）\[\]]/g, "")), n3 = venueKey(venueBaseOf(full));
  var inner = (full.match(/[\(（]([^\)）]+)[\)）]/) || [])[1] || "", n4 = venueKey(inner);
  var v = by(n1) || by(n2);
  if (v) return { v: v, how: "whole" };
  if (n4.length >= 3) {
    v = by(n4);
    if (!v) for (var j = 0; j < list.length; j++) if (list[j].kname && venueKey(list[j].kname) === n4) { v = list[j]; break; }
    if (v) return { v: v, how: "inner" };
  }
  if (n3.length >= 3 && (v = by(n3))) return { v: v, how: "base" };
  var s2 = venueSfxOf(n2);
  if (s2.length >= 3) {
    var c = list.filter(function (x) { return keys(x).some(function (k) { return venueSfxOf(k) === s2; }); });
    if (c.length && c.every(function (x) { return (x.kid || x.addr) === (c[0].kid || c[0].addr); })) return { v: c[0], how: "whole" };
  }
  return null;
}
// 연결 방법에 맞춰 새 이름으로: whole → 새이름 · base → 새이름 + 「 (3루측)」 그대로 · inner → 괄호 안만
function placeRenamedTo(p, m, newName) {
  p = String(p == null ? "" : p).trim();
  if (m.how === "base") { var t = p.match(/^(.*?)(\s*[\(（\[].*)$/); return t ? newName + t[2] : newName; }
  if (m.how === "inner") return p.replace(/([\(（])([^\)）]+)([\)）])/, function (a, o, x, c) { return o + newName + c; });
  return newName;
}
function renameVenueInEvents(ss, venues, self, newName) {
  var sh = getScheduleSheet(ss);
  var last = sh.getLastRow();
  if (last < 2 || !newName || !self) return 0;
  var col = SCHEDULE_KEYS.indexOf("place") + 1;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  var rng = sh.getRange(2, col, last - 1, 1), vals = rng.getValues(), n = 0;
  for (var i = 0; i < vals.length; i++) {
    if (!String(ids[i][0] || "").trim()) continue;
    var m = venueMatch(vals[i][0], venues);
    if (!m || m.v !== self) continue;
    var np = placeRenamedTo(vals[i][0], m, newName);
    if (np && np !== String(vals[i][0])) { vals[i][0] = np; n++; }
  }
  if (n) { rng.setNumberFormat("@"); rng.setValues(vals); }
  return n;
}
function handleDeleteVenue(ss, data) {
  var sh = getVenueSheet(ss);
  var r = findRowById(sh, cleanText(data.name, 40));
  if (r !== -1) safeDeleteRows(sh, r, 1);
  return json({ result: "success" });
}
// 처음 「구장」 탭을 만들 때 넣는 자주 쓰는 곳 (카카오맵 검색 결과 · 2026-10-11)
function venueSeedRows() {
  var t = nowKst();
  return [["학교","부산 남구 진남로18번길 11","35.137342","129.092366","7819510","대연초등학교"],["기장리틀구장","부산 기장군 일광읍 체육공원2로 50","35.300506","129.242602","1157292274","리틀야구장 소프트볼경기장"],["기장소프트구장","부산 기장군 일광읍 체육공원1로 155","35.297391","129.241676","487346844","기장현대차드림볼파크"],["기장 공원구장","부산 기장군 일광읍 청광리 산 3","35.297306","129.241010","2093559108","기장현대차드림볼파크 공원야구장"],["을숙도야구장","부산 사하구 낙동남로1233번길 34","35.111209","128.947407","25575780","을숙도리틀야구장"],["을숙도구장","부산 사하구 낙동남로1233번길 34","35.111209","128.947407","25575780","을숙도리틀야구장"],["거제 하청구장","경남 거제시 하청면 연하해안로 1604","34.958531","128.645842","14701855","하청야구장"],["거제 하청야구장","경남 거제시 하청면 연하해안로 1604","34.958531","128.645842","14701855","하청야구장"],["삼락생태공원 성인야구장A","부산 사상구 삼락동 29-48","35.165058","128.971178","24025024","삼락생태공원 성인야구장A"],["부산중학교","부산 동구 초량로40번길 29","35.122228","129.036868","7898569","부산중학교"],["부산공고","부산 남구 수영로196번길 80","35.131195","129.087586","7898891","부산공업고등학교"],["대구강변리틀1야구장","대구 북구 서변동 1506","35.908164","128.588023","24025025","강변 리틀야구장"],["김해삼성초등학교","경남 김해시 인제로51번길 42","35.233838","128.900034","12490211","김해삼성초등학교"],["동일중앙초등학교","부산 동구 구봉로 46","35.124748","129.037118","7846942","동일중앙초등학교"],["밀양 선샤인구장","경남 밀양시 단장면 관광단지로 99","35.503417","128.835455","1728364829","스포츠파크"],["밀양 선샤인 리틀A구장","경남 밀양시 단장면 관광단지로 99","35.503417","128.835455","1728364829","스포츠파크"],["밀양 선샤인 리틀B구장","경남 밀양시 단장면 관광단지로 99","35.503417","128.835455","1728364829","스포츠파크"],["거제 하청스포츠타운","경남 거제시 하청면 사환2길 80","34.958568","128.651061","27432816","하청스포츠타운"]].map(function (r) { return [r[0], r[1], "", r[2], r[3], r[4], r[5], "", t, "", "", "", "", "", "", ""]; });
}
// 편집기에서 한 번 실행하면 「구장」 탭을 만듦 (이미 있으면 그대로)
function setupVenueSheet() { var sh = getVenueSheet(SpreadsheetApp.getActiveSpreadsheet()); Logger.log("구장 탭 행 수: " + (sh.getLastRow() - 1)); }

// ---------- 공지사항 ----------
function getNoticeSheet(ss) {
  var existed = !!ss.getSheetByName(NOTICE_SHEET_NAME);
  var sh = ensureSheet(ss, NOTICE_SHEET_NAME, NOTICE_HEADERS, noticeSeedRows);
  if (existed) applySeedUpgrade(sh, "NOTICE_SEED_VER", noticeSeedRows, null);
  else PropertiesService.getScriptProperties().setProperty("NOTICE_SEED_VER", String(SEED_VERSION));
  ensureNoticePopupCol(sh);
  return sh;
}

// 📢 v2.37.0: 예전에 만든 공지사항 탭에 「팝업」 머리글(I열)이 없으면 한 번만 붙임 (기존 공지는 빈칸 = 팝업 안 함)
function ensureNoticePopupCol(sh) {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty("NOTICE_POPUP_COL") === "1") return;
  var col = NOTICE_HEADERS.length;
  if (sh.getMaxColumns() < col) sh.insertColumnsAfter(sh.getMaxColumns(), col - sh.getMaxColumns());
  var h = sh.getRange(1, col);
  if (!String(h.getValue() || "").trim()) {
    h.setValue(NOTICE_HEADERS[col - 1]).setBackground("#0b2240").setFontColor("#ffffff").setFontWeight("bold");
    sh.getRange(2, col, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat("@");
  }
  props.setProperty("NOTICE_POPUP_COL", "1");
}

function readNotices(ss) {
  return cachedData("C_NOTICES", function () { return readTable(getNoticeSheet(ss), NOTICE_KEYS, {}); });   // ⚡ v2.13.0: 캐시 (v2.16.0: 10분) · v2.20.0: 조회수 없음
}

function handleSaveNotice(ss, data) {
  var sh = getNoticeSheet(ss);
  var n = data.notice || {};
  var title = cleanText(n.title, 80);
  if (!title) return json({ result: "error", message: "제목이 없습니다." });
  var id = cleanId(n.id, 30) || ("N" + new Date().getTime().toString(36));
  var r = findRowById(sh, id);
  var created = nowKst();
  if (r !== -1) created = cellToText(sh.getRange(r, 7).getValue()) || created;
  // 📢 v2.37.0: 팝업 — 예전 앱처럼 popup 을 안 보내면 시트에 있던 값 그대로 (고정만 바꿔도 팝업이 꺼지지 않게)
  var popup = (n.popup === true || n.popup === "Y") ? "Y" : (n.popup === false || n.popup === "N") ? "N"
            : (r !== -1 && String(sh.getRange(r, 9).getValue()).trim() === "Y") ? "Y" : "N";
  var row = [
    id,
    (n.pinned === true || n.pinned === "Y") ? "Y" : "N",
    cleanText(n.category, 10) || "일반",
    title,
    cleanMultiline(n.body, 5000),
    cleanText(n.author, 30),
    created,
    nowKst(),
    popup
  ];
  writeRow(sh, r === -1 ? sh.getLastRow() + 1 : r, row);
  return json({ result: "success", id: id });
}

function handleDeleteNotice(ss, data) {
  var sh = getNoticeSheet(ss);
  var r = findRowById(sh, cleanId(data.id, 30));
  if (r !== -1) safeDeleteRows(sh, r, 1);
  return json({ result: "success" });
}

// ---------- 초기 데이터 (카카오톡 "대연초 공식 공지방" 2026.8.24 ~ 9.28 공지 기준) ----------
function scheduleSeedRows() {
  // 🔒 v2.217.0 개인정보: 예전엔 2026년 공지방 일정 전체(아이 이름 · 차량지원 명단 포함)가 여기 있었음.
  //   이 파일은 공개 저장소라 뺌. 지금 시트에는 이미 들어가 있고(SEED_VERSION 3), 시트를 새로 만들 때만 쓰이던 값이라 동작은 그대로.
  return [];
}

function noticeSeedRows() {
  // 🔒 v2.217.0 개인정보: 예전엔 2026년 공지방 공지 전체(아이 이름 · 차량지원 명단 포함)가 여기 있었음.
  //   이 파일은 공개 저장소라 뺌. 지금 시트에는 이미 들어가 있고(SEED_VERSION 3), 시트를 새로 만들 때만 쓰이던 값이라 동작은 그대로.
  return [];
}

// ==========================================================
// 🎓 새 학년도 넘기기 (v2.9.0)
// ==========================================================
// - 1년에 한 번, 대표님 · 개발자가 관리 탭의 버튼으로 실행 (미리보기 → 확인 → 실행)
// - 실행하면: ① 스프레드시트 전체를 드라이브에 백업 복사
//            ② 선수정보: 6학년 → 「졸업생 명단」 탭으로 옮김(졸업연도 기록), 나머지 학년 +1 (감독 · 코치는 그대로)
//            ③ 비상연락망: 6학년 → 「졸업생 연락망」 탭으로 옮김(졸업연도 · 보관일 기록), 나머지 학년 +1
//            ④ 유니폼 신청: 지금 탭을 「유니폼 의류 신청정보 (학년도)」로 복사해 보관 → 비우고 새로 시작(또는 졸업생만 빼고 학년 +1)
// - 졸업생 연락망은 졸업한 해 3월 31일이 지나면 관리 탭에 「삭제」 알림 → 대표님이 눌러서 지움 (자동 삭제 안 함)
// - 졸업생 보호자 번호로는 로그인되지 않음 (연락망에서 빠지므로) — 안내 문구만 따로 보여 줌
var GRAD_ROSTER_SHEET = "졸업생 명단";
var GRAD_CONTACT_SHEET = "졸업생 연락망";
var ROSTER_GRADE_COLS = ["구분", "학년", "직책"];
var CONTACT_GRADE_COLS = ["학년", "구분"];
var ROSTER_NAME_COLS = ["이름", "선수이름", "성명", "지도자명"];
var CONTACT_NAME_COLS = ["선수이름", "이름", "선수명"];

// 학년 칸 값 → 1~6 (아니면 0). 5 · "5" · "5학년" · " 5 " 모두 5
function seasonGradeOf(v) {
  var m = String(v == null ? "" : v).trim().match(/^([1-6])\s*(학년)?$/);
  return m ? Number(m[1]) : 0;
}
function seasonIsStaff(v) { return /감독|코치|지도자/.test(String(v == null ? "" : v)); }

// 지금 날짜 기준 학년도: 3월 ~ 12월은 그 해, 1 · 2월은 지난해 (졸업은 다음 해 2월)
function seasonYears(d) {
  var y = Number(Utilities.formatDate(d, "Asia/Seoul", "yyyy")), m = Number(Utilities.formatDate(d, "Asia/Seoul", "M"));
  var season = m >= 3 ? y : y - 1;
  return { season: season, gradYear: season + 1 };
}
function seasonLast() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty("SEASON_LAST") || "null"); } catch (e) { return null; }
}
// 명단 화면 제목에 쓰는 학년도 (넘기기를 했으면 다음 학년도)
function seasonCurrent() {
  var yrs = seasonYears(new Date()), last = seasonLast();
  return last && Number(last.season) + 1 > yrs.season ? Number(last.season) + 1 : yrs.season;
}

// 시트 값(머리줄 포함)에서 졸업할 줄 · 학년 올릴 줄 · 학년을 알 수 없는 줄 고르기 — 시트를 건드리지 않는 계산만
function seasonPlan(values, gradeCol, nameCol, noCol) {
  var out = { grads: [], bumps: [], odd: [], from: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var name = nameCol !== -1 ? String(row[nameCol] == null ? "" : row[nameCol]).trim() : "";
    if (!name && !row.join("").trim()) continue;   // 빈 줄
    var raw = row[gradeCol], g = seasonGradeOf(raw);
    var no = noCol !== -1 ? (parseInt(row[noCol], 10) || 0) : 0;
    if (g === 6) out.grads.push({ row: i, name: name, no: no });
    else if (g >= 1) { out.bumps.push({ row: i, to: g + 1, num: typeof raw === "number", name: name, no: no }); out.from[g]++; }
    else if (!seasonIsStaff(raw)) out.odd.push({ row: i, name: name, grade: String(raw == null ? "" : raw).trim() });
  }
  return out;
}

function seasonSheetPlan(sh, gradeCols, nameCols) {
  if (!sh) return null;
  var values = sh.getDataRange().getValues();
  var H = values[0].map(function (h) { return String(h).trim(); });
  var gc = findColIdx(H, gradeCols);
  if (gc === -1) return { sheet: sh, values: values, H: H, error: "학년 칸을 찾을 수 없어요" };
  var nc = findColIdx(H, nameCols), noc = findColIdx(H, ["배번", "등번호", "번호"]);
  var plan = seasonPlan(values, gc, nc, noc);
  plan.sheet = sh; plan.values = values; plan.H = H; plan.gc = gc; plan.nc = nc; plan.noc = noc; plan.gradeCols = gradeCols; plan.nameCols = nameCols;
  return plan;
}

function seasonUniformArchiveName(season) { return "유니폼 의류 신청정보 (" + season + ")"; }

// 🛟 v2.75.0: 중간에 멈춘 넘기기 — 끝난 단계를 스크립트 속성 SEASON_WIP 에 하나씩 적어 둠
//   → 다시 누르면 백업 · 끝난 단계는 건너뛰고 남은 단계만 (예전엔 다시 누르면 학년이 한 번 더 올라 5학년이 졸업될 수 있었음)
//   · 모두 끝나면 SEASON_LAST 를 적고 SEASON_WIP 는 지움 · 「처음부터」(restart=1)는 백업본으로 시트를 되돌렸을 때만
function seasonWip() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty("SEASON_WIP") || "null"); } catch (e) { return null; } }
function seasonWipSave(w) { PropertiesService.getScriptProperties().setProperty("SEASON_WIP", JSON.stringify(w)); }
function seasonWipClear() { PropertiesService.getScriptProperties().deleteProperty("SEASON_WIP"); }
function seasonWipBrief(w) { return w ? { season: w.season, at: w.at, backupName: w.backupName, backupUrl: w.backupUrl || "", done: Object.keys(w.done || {}) } : null; }

// 🔢 v2.75.0: 학년이 적힌 다른 기록도 한 학년씩 — 「5,6」처럼 학년으로 고른 아이들을 넘긴 뒤에도 그대로 가리키게
//   keep7: 숙제 · 투표 · 회비는 6학년을 「7」(졸업생 — 지금 명단에 없어 아무도 안 걸림)로 남김 · 일정 · 급식당번은 7을 뺌
//   돌려줌: 바뀐 글 · 바뀔 게 없으면 null · 7을 빼고 나니 아무 학년도 안 남으면 ""
function seasonShiftGradeText(s, keep7) {
  s = String(s == null ? "" : s).trim();
  if (!s || s.indexOf("전체") !== -1) return null;
  var parts = s.split(",").map(function (x) { return String(x).replace(/[^0-9]/g, ""); }).filter(function (x) { return /^[1-9]$/.test(x); });
  if (!parts.length) return null;
  var out = [];
  parts.forEach(function (g) {
    var n = Math.min(Number(g) + 1, 7);
    if (n === 7 && !keep7) return;
    if (out.indexOf(String(n)) === -1) out.push(String(n));
  });
  var t = out.join(",");
  return t === parts.join(",") ? null : t;
}
// 지금 시트로 계산만 (시트를 바꾸지 않음) — 오늘 이후 일정 · 안 끝난 숙제 · 진행 중 투표 · 회비 전부 · 아직 안 끝난 급식당번
function seasonShiftPlan(ss, ex) {
  var today = hwToday(), now = mealNow();
  var P = { events: [], gradOnly: [], hw: [], polls: [], fees: [], meal: null, mealRows: [] };
  var es = ss.getSheetByName(SCHEDULE_SHEET_NAME);
  if (es && es.getLastRow() >= 2) {
    es.getRange(2, 1, es.getLastRow() - 1, 9).getValues().forEach(function (r, i) {
      if (!String(r[0] || "").trim()) return;
      var d = hwCell(r[1]); if (!d || d < today) return;
      var t = seasonShiftGradeText(r[8], false);
      if (t === null) return;
      (t === "" ? P.gradOnly : P.events).push({ r: i + 2, d: d, title: String(r[5] || ""), from: String(r[8]), to: t });
    });
  }
  hwPlans(ss).forEach(function (pl) {
    if (pl.end && pl.end < today) return;
    var t = seasonShiftGradeText(pl.grades, true);
    if (t) P.hw.push({ r: pl.r, title: pl.start + " ~ " + pl.end, from: pl.grades, to: t });
  });
  pollList(ss).forEach(function (pl) {
    if (!pollOpen(pl, now)) return;
    var t = seasonShiftGradeText(pl.grades, true);
    if (t) P.polls.push({ r: pl.r, title: pl.title, from: pl.grades, to: t });
  });
  feeCharges(ss).forEach(function (c) {
    var t = seasonShiftGradeText(c.grades, true);
    if (t) P.fees.push({ r: c.r, title: c.title, from: c.grades, to: t });
  });
  var mc = mealCfg();
  if (mc && mc.end >= today) {
    var mg = seasonShiftGradeText((mc.grades || []).join(","), false);
    if (mg) P.meal = { title: mc.title || "급식당번", from: (mc.grades || []).join(","), to: mg };
    mealRows(ss).forEach(function (x) {
      if (x.d < today) return;
      if (seasonExFind(ex, x.no, x.name)) return;   // ✋ v2.82.0: 예외 아이(학년 그대로 · 떠남)의 급식 신청 줄은 그대로
      var g = mealGrade(x.g);
      if (/^[1-6]$/.test(g)) P.mealRows.push({ r: x.r, from: x.g, to: g === "6" ? "졸업" : String(Number(g) + 1) });
    });
  }
  return P;
}
// 회비: 졸업하는 아이가 대상인데 다 내지 않은 회비 → 「회비납부」에 낼 금액만 적은 줄을 남김 (넘긴 뒤에도 총무님 목록에 미납으로 보이게)
function seasonFeeKeepPlan(ss, grads) {
  var out = [];
  if (!grads || !grads.length) return out;
  var pays = feePays(ss);
  feeCharges(ss).forEach(function (c) {
    if (!(c.grades === "전체" || c.grades.split(",").indexOf("6") !== -1)) return;
    grads.forEach(function (g) {
      var p = null; pays.forEach(function (x) { if (!p && x.id === c.id && rollSame(x, g.no, g.name)) p = x; });
      if (p && (p.amt > 0 || p.ex || p.owe > 0)) return;   // 이미 남는 줄 (낸 돈 · 면제 · 낼 금액)
      out.push({ cid: c.id, title: c.title, no: g.no, name: g.name, owe: c.amt, r: p ? p.r : 0 });
    });
  });
  return out;
}
// 회비 미납 줄 남기기 (넘기기 · 🎓 v2.81.0 졸업 처리 같이 씀) → 남긴 줄 수
function seasonFeeKeepWrite(ss, grads, gradYear, why, by) {
  var keep = seasonFeeKeepPlan(ss, grads);
  if (!keep.length) return 0;
  var fs = ensureSheet(ss, FEEP_SHEET_NAME, FEEP_HEADERS), now = mealNow(), memo = "졸업(" + gradYear + ") — " + why + " 때 남김";
  var mk = function (k) { return [k.cid, k.no ? String(k.no) : "", k.name, "", "", "", "", String(k.owe || ""), memo, by, now]; };
  keep.filter(function (k) { return k.r; }).forEach(function (k) { writeRow(fs, k.r, mk(k)); });
  var add = keep.filter(function (k) { return !k.r; }).map(mk);
  if (add.length) { var rg = fs.getRange(fs.getLastRow() + 1, 1, add.length, FEEP_HEADERS.length); rg.setNumberFormat("@"); rg.setValues(add); }
  return keep.length;
}
// 한 칸(열)을 한 번에 씀 — changes: [{ r: 시트 줄, to: 새 값 }] · 수식 칸은 그대로 두고 글자 칸으로
function seasonWriteCol(sh, col, changes) {
  if (!sh || !changes.length || sh.getLastRow() < 2) return 0;
  var n = sh.getLastRow() - 1, rg = sh.getRange(2, col, n, 1), v = rg.getValues(), f = rg.getFormulas(), k = 0;
  var out = v.map(function (row, i) { return [f[i][0] ? f[i][0] : row[0]]; });
  changes.forEach(function (c) { if (c.r >= 2 && c.r - 2 < n) { out[c.r - 2][0] = c.to; k++; } });
  rg.setNumberFormat("@");
  rg.setValues(out);
  return k;
}

// 미리보기 (아무것도 바꾸지 않음)
function seasonPreviewData(ss) {
  var yrs = seasonYears(new Date()), last = seasonLast(), wip = seasonWip();
  if (wip && Number(wip.season) !== yrs.season) wip = null;
  var R = seasonSheetPlan(getRosterSheet(ss), ROSTER_GRADE_COLS, ROSTER_NAME_COLS);
  var C = seasonSheetPlan(getContactSheet(ss), CONTACT_GRADE_COLS, CONTACT_NAME_COLS);
  var U = seasonSheetPlan(getUniformSheet(ss), CONTACT_GRADE_COLS, CONTACT_NAME_COLS);
  var brief = function (p) {
    if (!p) return null;
    if (p.error) return { error: p.error };
    return { grads: p.grads.map(function (x) { return { name: x.name, no: x.no }; }), from: p.from, bumps: p.bumps.length,
             odd: p.odd.map(function (x) { return { name: x.name, grade: x.grade }; }) };
  };
  var rNames = R && R.grads ? R.grads.map(function (x) { return x.name; }) : [];
  var cNames = C && C.grads ? C.grads.map(function (x) { return x.name; }) : [];
  var uRows = U && U.values ? U.values.slice(1).filter(function (r) { return r.join("").trim(); }).length : 0;
  var mon = Number(Utilities.formatDate(new Date(), "Asia/Seoul", "M"));
  var earlyNames = [];
  try { readGradRaw(ss).forEach(function (g) { if (String(g.gradYear) === String(yrs.gradYear)) earlyNames.push(rollNm(g.name)); }); } catch (eE) {}
  var kids = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };   // ✋ v2.82.0: 학년별 아이 (넘기기 창에서 예외 고르기)
  if (R && R.values && R.gc !== undefined) for (var ki = 1; ki < R.values.length; ki++) {
    var kr = R.values[ki], kg = seasonGradeOf(kr[R.gc]), kn = R.nc !== -1 ? String(kr[R.nc] == null ? "" : kr[R.nc]).trim() : "";
    if (kg && kn) kids[kg].push({ no: R.noc !== -1 ? (parseInt(kr[R.noc], 10) || 0) : 0, name: kn });
  }
  var out = {
    result: "success", season: yrs.season, gradYear: yrs.gradYear, last: last,
    kids: kids, exCfg: seasonExCfg(), wipEx: wip ? (wip.ex || []) : null,
    already: !wip && !!(last && Number(last.season) === yrs.season),
    late: mon >= 3 && mon <= 6 && !(last && Number(last.season) >= yrs.season - 1),   // 3월이 지났는데 지난 학년도를 아직 안 넘김 → 지금 넘기면 새 학년도로 적힘
    wip: seasonWipBrief(wip),
    roster: brief(R), contacts: brief(C),
    uniform: { rows: uRows, grads: U && U.grads ? U.grads.length : 0, archiveName: seasonUniformArchiveName(yrs.season),
               archiveExists: !!ss.getSheetByName(seasonUniformArchiveName(yrs.season)) },
    onlyRoster: wip ? [] : rNames.filter(function (n) { return cNames.indexOf(n) === -1; }),     // 명단엔 6학년인데 연락망엔 없음
    onlyContacts: wip ? [] : cNames.filter(function (n) { return rNames.indexOf(n) === -1 && earlyNames.indexOf(rollNm(n)) === -1; }),   // 연락망엔 6학년인데 명단엔 없음 (🎓 v2.81.0: 미리 졸업 처리한 아이 빼고)
    early: earlyNames.length   // 🎓 v2.81.0: 관리 탭 「졸업 처리」로 이미 옮긴 졸업생 수 (이번 졸업연도)
  };
  try {   // 🔢 학년이 적힌 다른 기록 (일정 · 숙제 · 투표 · 회비 · 급식당번)
    var S = seasonShiftPlan(ss, wip ? (wip.ex || []) : []), lite = function (x) { return { d: x.d || "", title: x.title, from: x.from, to: x.to }; };
    var gl = wip && wip.grads ? wip.grads : (R && R.grads ? R.grads : []);
    var done = wip ? (wip.done || {}) : {};
    out.shift = { events: done.events !== undefined ? [] : S.events.map(lite), gradOnly: S.gradOnly.map(lite), hw: done.hw !== undefined ? 0 : S.hw.length,
                  polls: done.polls !== undefined ? 0 : S.polls.length, fees: done.fees !== undefined ? [] : S.fees.map(lite),
                  feeKeep: done.feeKeep !== undefined ? 0 : seasonFeeKeepPlan(ss, gl).length,
                  meal: done.mealCfg !== undefined ? null : S.meal, mealRows: done.mealRows !== undefined ? 0 : S.mealRows.length };
  } catch (eS) { out.shift = { error: String(eS && eS.message || eS) }; }
  return out;
}

// 보관 탭 준비: 없으면 원본 머리줄 + 추가 칸으로 만들고, 추가 칸(졸업연도 등)의 위치를 돌려줌
function seasonArchiveSheet(ss, name, srcH, extras) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name, ss.getSheets().length);
    sh.getRange(1, 1, 1, srcH.length + extras.length).setValues([srcH.concat(extras)]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  var width = Math.max(1, sh.getLastColumn());
  var H = sh.getRange(1, 1, 1, width).getValues()[0].map(function (h) { return String(h).trim(); });
  var cols = extras.map(function (x) {
    var c = findColIdx(H, x);
    if (c === -1 || c < srcH.length) {   // 원본 칸 수가 늘어 겹치면 맨 뒤에 새로 만듦
      c = Math.max(H.length, srcH.length);
      sh.getRange(1, c + 1).setValue(x).setFontWeight("bold");
      H[c] = x;
    }
    return c;
  });
  return { sh: sh, cols: cols, H: H };
}

// v2.75.0: 한 탭 넘기기 — 다시 해도 안전한 순서로
//   ① 졸업할 줄을 보관 탭으로 복사 (서식 · 메모 포함 · 이미 같은 졸업연도로 옮긴 아이는 건너뜀)
//   ② 졸업할 줄 삭제 (아래부터)
//   ③ 시트를 다시 읽어 학년 칸을 한 번에 +1 (한 줄씩 쓰다 멈추면 일부만 오르던 것)
//   archiveName 이 없으면(유니폼 「졸업생만 빼기」) ①을 건너뜀
//   ✋ v2.82.0 (D45): X = { ex: 예외 목록, leave: 떠난 선수 보관 탭 이름(없으면 떠날 아이도 손대지 않음), at: 날짜 }
//     · 학년 그대로(keep): 졸업 · 학년 올림 둘 다 건너뜀 · 떠남(out): leave 탭으로 복사 후 삭제 (6학년이어도 졸업생 탭으로 안 감)
function seasonApplySheet(ss, plan, archiveName, extraVals, X) {
  var sh = plan.sheet, width = plan.H.length, moved = 0, ex = (X && X.ex) || [];
  var skip = function (no, name) { var e = seasonExFind(ex, no, name); return !!(e && (e.act === "keep" || !X.leave)); };
  var gradsAll = plan.grads;
  plan = Object.create(plan);
  plan.grads = gradsAll.filter(function (g) { return !seasonExFind(ex, g.no, g.name); });
  var outs = [];
  if (X && X.leave) {
    for (var oi = 1; oi < plan.values.length; oi++) {
      var onm = plan.nc !== -1 ? String(plan.values[oi][plan.nc] == null ? "" : plan.values[oi][plan.nc]).trim() : "";
      if (!onm) continue;
      var ono = plan.noc !== -1 ? (parseInt(plan.values[oi][plan.noc], 10) || 0) : 0, oe = seasonExFind(ex, ono, onm);
      if (oe && oe.act === "out") outs.push({ row: oi, name: onm, no: ono, why: oe.why || "" });
    }
    if (outs.length) {
      var L = seasonArchiveSheet(ss, X.leave, plan.H, ["떠난날", "사유"]);
      var lv = L.sh.getDataRange().getValues(), lnc = findColIdx(L.H, plan.nameCols || []), lno = findColIdx(L.H, ["배번", "등번호", "번호"]), have0 = {};
      var lk = function (no, name, d) { return (parseInt(no, 10) || 0) + "|" + rollNm(name) + "|" + String(d); };
      for (var li = 1; li < lv.length; li++) have0[lk(lno !== -1 ? lv[li][lno] : 0, lnc !== -1 ? lv[li][lnc] : "", lv[li][L.cols[0]])] = 1;
      var ld = L.sh.getLastRow() + 1;
      outs.forEach(function (o) {
        if (have0[lk(o.no, o.name, X.at)]) return;
        sh.getRange(o.row + 1, 1, 1, width).copyTo(L.sh.getRange(ld, 1));
        L.sh.getRange(ld, L.cols[0] + 1).setNumberFormat("@").setValue(String(X.at));
        L.sh.getRange(ld, L.cols[1] + 1).setNumberFormat("@").setValue(String(o.why || ""));
        ld++;
      });
    }
  }
  if (plan.grads.length && archiveName) {
    var extras = extraVals.map(function (e) { return e[0]; });
    var A = seasonArchiveSheet(ss, archiveName, plan.H, extras);
    var av = A.sh.getDataRange().getValues(), anc = findColIdx(A.H, plan.nameCols || []), ano = findColIdx(A.H, ["배번", "등번호", "번호"]), ay = A.cols[0];
    var have = {}, keyOf = function (no, name, y) { return (parseInt(no, 10) || 0) + "|" + String(name == null ? "" : name).replace(/\s+/g, "") + "|" + String(y); };
    for (var i = 1; i < av.length; i++) have[keyOf(ano !== -1 ? av[i][ano] : 0, anc !== -1 ? av[i][anc] : "", av[i][ay])] = 1;
    var dest = A.sh.getLastRow() + 1;
    plan.grads.forEach(function (g) {
      if (have[keyOf(g.no, g.name, extraVals[0][1])]) return;
      sh.getRange(g.row + 1, 1, 1, width).copyTo(A.sh.getRange(dest, 1));
      A.cols.forEach(function (c, j) { A.sh.getRange(dest, c + 1).setNumberFormat("@").setValue(String(extraVals[j][1])); });
      dest++; moved++;
    });
  }
  plan.grads.concat(outs).sort(function (a, b) { return b.row - a.row; }).forEach(function (g) { safeDeleteRows(sh, g.row + 1, 1); });
  // ③ 다시 읽어서 한 번에 (예외 아이는 건너뜀)
  var v = sh.getDataRange().getValues(), again = seasonPlan(v, plan.gc, plan.nc, plan.noc);
  again.grads = again.grads.filter(function (g) { return !skip(g.no, g.name); });
  again.bumps = again.bumps.filter(function (b) { return !skip(b.no, b.name); });
  if (again.grads.length) throw new Error(sh.getName() + ": 졸업할 줄이 남아 있어요");
  if (again.bumps.length) {
    var rg = sh.getRange(2, plan.gc + 1, v.length - 1, 1), f = rg.getFormulas();
    var col = v.slice(1).map(function (r, i) { return [f[i][0] ? f[i][0] : r[plan.gc]]; });
    again.bumps.forEach(function (b) { col[b.row - 1][0] = b.num ? b.to : String(b.to); });
    rg.setValues(col);
  }
  return { grads: plan.grads.length, moved: moved, bumped: again.bumps.length, left: outs.length };
}

function seasonRollover(ss, session, p) {
  var yrs = seasonYears(new Date()), last = seasonLast(), wip = seasonWip();
  if (wip && (String(p.restart) === "1" || Number(wip.season) !== yrs.season)) { seasonWipClear(); wip = null; }
  if (!wip && last && Number(last.season) === yrs.season && String(p.force) !== "1") {
    return { result: "error", code: "done", message: yrs.season + "학년도는 이미 넘겼어요 (" + last.at + ")" };
  }
  var R = seasonSheetPlan(getRosterSheet(ss), ROSTER_GRADE_COLS, ROSTER_NAME_COLS);
  var C = seasonSheetPlan(getContactSheet(ss), CONTACT_GRADE_COLS, CONTACT_NAME_COLS);
  var U = seasonSheetPlan(getUniformSheet(ss), CONTACT_GRADE_COLS, CONTACT_NAME_COLS);
  if (!R || R.error) return { result: "error", message: "선수정보 시트: " + (R ? R.error : "없음") };
  if (!C || C.error) return { result: "error", message: "비상연락망 시트: " + (C ? C.error : "없음") };
  var done0 = wip ? (wip.done || {}) : {};
  // ✋ v2.82.0 (D45): 예외 아이 — 처음 누를 때 받은 목록을 SEASON_WIP 에 적어 두고, 이어서 할 때도 같은 목록으로
  var ex = wip ? (wip.ex || []) : seasonExParse(p.ex);
  if (!wip && ex.error) return { result: "error", message: ex.error };
  if (!wip && ex.length) {
    var xc = seasonExCfg();
    if (!xc.on) return { result: "error", message: "예외 빼기가 꺼져 있어요 (새 학년도 설정)." };
    if (!xc.out && ex.some(function (e) { return e.act === "out"; })) return { result: "error", message: "「명단에서 빼기」가 꺼져 있어요 (새 학년도 설정)." };
    var miss = ex.filter(function (e) {
      return !R.values.some(function (row, i) { return i > 0 && seasonExSame(e, R.noc !== -1 ? (parseInt(row[R.noc], 10) || 0) : 0, R.nc !== -1 ? row[R.nc] : ""); });
    }).map(function (e) { return e.name; });
    if (miss.length) return { result: "error", code: "changed", message: "선수정보에서 못 찾은 예외 아이: " + miss.join(", ") + ". 미리보기를 다시 열어 주세요." };
  }
  // 미리보기와 숫자가 다르면(그사이 누가 시트를 고쳤으면) 멈춤 — 이어서 할 때는 아직 안 끝난 탭만 봄
  if ((done0.roster === undefined && String(p.expectR) !== String(R.grads.length)) || (done0.contacts === undefined && String(p.expectC) !== String(C.grads.length))) {
    return { result: "error", code: "changed", message: "미리보기 뒤에 시트가 바뀌었어요. 미리보기를 다시 열어 확인해 주세요." };
  }
  var resumed = !!wip;
  if (!wip) {
    // ① 백업 (원본과 같은 폴더)
    var stamp = nowKst();
    var file = DriveApp.getFileById(ss.getId());
    var parents = file.getParents();
    var folder = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
    var backupName = ss.getName() + " — 백업 (" + yrs.season + "학년도 넘기기 전 " + stamp + ")";
    var backup = file.makeCopy(backupName, folder);
    wip = { season: yrs.season, gradYear: yrs.gradYear, at: stamp, by: roleName(session.role), backupId: backup.getId(), backupName: backupName, backupUrl: backup.getUrl(),
            clearUniform: String(p.clearUniform) === "1", shift: String(p.shift) !== "0",
            grads: R.grads.filter(function (g) { return !seasonExFind(ex, g.no, g.name); }).map(function (g) { return { no: g.no, name: g.name }; }), ex: ex, done: {} };
    seasonWipSave(wip);
  }
  var step = function (k, fn) {
    if (wip.done[k] !== undefined) return wip.done[k];
    var v = fn();
    wip.done[k] = (v === undefined || v === null) ? 0 : v;
    seasonWipSave(wip);
    return wip.done[k];
  };

  // ② 선수정보 ③ 비상연락망
  var exAt = String(wip.at).slice(0, 10);
  var rR = step("roster", function () {
    var r0 = seasonApplySheet(ss, R, GRAD_ROSTER_SHEET, [["졸업연도", wip.gradYear]], { ex: ex, leave: LEAVE_ROSTER_SHEET, at: exAt });
    ex.forEach(function (e) { try { famLog(ss, session, e.act === "out" ? "떠남" : "학년 그대로", e.name, e.no, wip.season + "학년도 넘기기 — " + (e.act === "out" ? "「떠난 선수 명단」 탭으로" : "학년 안 올림") + (e.why ? " · " + e.why : "")); } catch (eL) {} });
    return r0;
  });
  var rC = step("contacts", function () { return seasonApplySheet(ss, C, GRAD_CONTACT_SHEET, [["졸업연도", wip.gradYear], ["보관일", exAt]], { ex: ex, leave: LEAVE_CONTACT_SHEET, at: exAt }); });

  // ④ 유니폼 신청
  var uMsg = "";
  if (U && !U.error) {
    uMsg = step("uniform", function () {
      var aName = seasonUniformArchiveName(wip.season), m;
      if (!ss.getSheetByName(aName)) {
        var copy = U.sheet.copyTo(ss);
        copy.setName(aName);
        ss.setActiveSheet(copy); ss.moveActiveSheet(ss.getSheets().length);
        m = "보관 「" + aName + "」";
      } else m = "보관 탭은 이미 있어서 그대로";
      if (wip.clearUniform) {
        var last2 = U.sheet.getLastRow(), w2 = Math.max(1, U.sheet.getLastColumn());
        if (last2 >= 2) { var clr = U.sheet.getRange(2, 1, last2 - 1, w2); clr.clearContent(); clr.clearNote(); }   // 줄은 남기고 내용만 지움 (서식 · 선택 목록 유지)
        return m + " · 비우고 새로 시작";
      }
      var ru = seasonApplySheet(ss, U, null, [], { ex: ex, leave: null });
      return m + " · 졸업생 " + ru.grads + "명 빼고 학년 +1";
    });
  }

  // ⑤ 학년이 적힌 다른 기록 (v2.75.0) — 회비 미납 줄을 먼저 남기고, 탭마다 한 번에 씀
  var sh = null;
  if (wip.shift) {
    var S = null, plan = function () { return S || (S = seasonShiftPlan(ss, ex)); };
    sh = {};
    sh.feeKeep = step("feeKeep", function () { return seasonFeeKeepWrite(ss, wip.grads, wip.gradYear, "새 학년도 넘기기", "새 학년도"); });
    sh.fees = step("fees", function () { return seasonWriteCol(ss.getSheetByName(FEE_SHEET_NAME), 5, plan().fees); });
    sh.events = step("events", function () { return seasonWriteCol(ss.getSheetByName(SCHEDULE_SHEET_NAME), 9, plan().events); });
    sh.hw = step("hw", function () { return seasonWriteCol(ss.getSheetByName(HW_SHEET_NAME), 4, plan().hw); });
    sh.polls = step("polls", function () { return seasonWriteCol(ss.getSheetByName(POLL_SHEET_NAME), 7, plan().polls); });
    sh.mealRows = step("mealRows", function () { return seasonWriteCol(ss.getSheetByName(MEAL_SHEET_NAME), 5, plan().mealRows); });
    sh.mealCfg = step("mealCfg", function () {
      var m = plan().meal, raw = null;
      if (!m) return "";
      try { raw = JSON.parse(PropertiesService.getScriptProperties().getProperty("MEAL_CFG") || "null"); } catch (e) {}
      if (!raw) return "";
      raw.grades = m.to.split(",");
      PropertiesService.getScriptProperties().setProperty("MEAL_CFG", JSON.stringify(raw));
      return m.from + " → " + m.to;
    });
    sh.gradOnly = plan().gradOnly.map(function (x) { return x.d + " " + x.title; });
  }

  var rec = { season: wip.season, gradYear: wip.gradYear, at: wip.at, by: wip.by,
              grads: (wip.grads || []).length || rR.grads, contacts: rC.grads, backupId: wip.backupId, backupName: wip.backupName,
              ex: ex.map(function (e) { return { no: e.no, name: e.name, act: e.act, why: e.why }; }) };
  PropertiesService.getScriptProperties().setProperty("SEASON_LAST", JSON.stringify(rec));
  seasonWipClear();
  return { result: "success", season: wip.season, gradYear: wip.gradYear, grads: rec.grads, contacts: rC.grads, resumed: resumed,
           bumped: rR.bumped, uniform: uMsg, shift: sh, backupName: wip.backupName, backupUrl: wip.backupUrl || "", ex: rec.ex };
}

// ==========================================================
// ✋ v2.82.0 (D45-02 · 하코 12-20 A안): 새 학년도 넘기기 때 예외 아이 빼기
//   · 넘기기 창에서 학년별 이름을 눌러 ⏸ 학년 그대로(유급 등) / 🚪 명단에서 빼기(전학 · 그만둠)를 고름 → seasonRollover 의 ex (JSON)
//   · 떠남: 선수정보 · 비상연락망 줄을 「떠난 선수 명단」 · 「떠난 선수 연락망」 탭으로 옮김 (떠난날 · 사유 칸) → 보호자 로그인 막힘
//     되돌리기(seasonUnleave): 떠난 선수 탭 → 선수정보 · 비상연락망 맨 끝 (그 배번을 다른 선수가 쓰면 멈춤)
//   · 슈퍼관리자 설정 SEASON_EX_CFG: on 예외 빼기 켜기 · out 「명단에서 빼기」 허용
// ==========================================================
var LEAVE_ROSTER_SHEET = "떠난 선수 명단";
var LEAVE_CONTACT_SHEET = "떠난 선수 연락망";
function seasonExCfg() {
  var d = { on: true, out: true };
  try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty("SEASON_EX_CFG") || "null"); if (v) { if (typeof v.on === "boolean") d.on = v.on; if (typeof v.out === "boolean") d.out = v.out; } } catch (e) {}
  return d;
}
function seasonExCfgSet(p) {
  var b = function (x, dv) { return x === undefined || x === "" ? dv : !(x === false || x === "false" || x === "0" || x === 0); };
  var c = seasonExCfg(), o = { on: b(p.on, c.on), out: b(p.out, c.out) };
  PropertiesService.getScriptProperties().setProperty("SEASON_EX_CFG", JSON.stringify(o));
  return o;
}
// "[{no,name,act,why}]" → 목록 (잘못된 줄은 버림 · 30명까지) · 글이 깨졌으면 { error }
function seasonExParse(s) {
  if (!s) return [];
  var a; try { a = JSON.parse(String(s)); } catch (e) { var r = []; r.error = "예외 목록을 못 읽었어요."; return r; }
  if (!Array.isArray(a)) return [];
  var out = [];
  a.slice(0, 30).forEach(function (x) {
    if (!x) return;
    var name = cleanText(x.name, 30), act = x.act === "out" ? "out" : x.act === "keep" ? "keep" : "";
    if (!name || !act) return;
    out.push({ no: parseInt(x.no, 10) || 0, name: name, act: act, why: cleanText(x.why, 40) });
  });
  return out;
}
function seasonExSame(e, no, name) {
  if (rollNm(e.name) !== rollNm(name)) return false;
  var n = parseInt(no, 10) || 0;
  return !(e.no && n && e.no !== n);   // 배번 칸이 없는 탭(연락망 등)은 이름으로
}
function seasonExFind(ex, no, name) {
  if (!ex || !ex.length) return null;
  for (var i = 0; i < ex.length; i++) if (seasonExSame(ex[i], no, name)) return ex[i];
  return null;
}
// 떠난 선수 목록 (관리 탭 「새 학년도」에서 되돌리기)
function seasonLeftList(ss) {
  var sh = ss.getSheetByName(LEAVE_ROSTER_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), H = v[0].map(function (h) { return String(h).trim(); });
  var c = { no: findColIdx(H, ["배번", "등번호", "번호"]), name: findColIdx(H, ROSTER_NAME_COLS), g: findColIdx(H, ROSTER_GRADE_COLS), d: findColIdx(H, ["떠난날"]), w: findColIdx(H, ["사유"]) };
  var g = function (row, i) { return i !== -1 ? String(row[i] == null ? "" : row[i]).trim() : ""; }, out = [];
  for (var i = 1; i < v.length; i++) { var nm = g(v[i], c.name); if (nm) out.push({ no: parseInt(g(v[i], c.no), 10) || 0, name: nm, grade: g(v[i], c.g), date: g(v[i], c.d), why: g(v[i], c.w) }); }
  return out.slice(-50);
}
// 떠난 선수 되돌리기: 떠난 선수 탭 → 원래 탭 맨 끝 (칸 이름으로 맞춤 · 떠난날 · 사유 칸은 버림)
function seasonUnleaveSheet(ss, leaveName, dest, nameCols, no, name, date) {
  var ls = ss.getSheetByName(leaveName);
  if (!ls || ls.getLastRow() < 2 || !dest) return 0;
  var lv = ls.getDataRange().getValues(), LH = lv[0].map(function (h) { return String(h).trim(); });
  var nc = findColIdx(LH, nameCols), noc = findColIdx(LH, ["배번", "등번호", "번호"]), dc = findColIdx(LH, ["떠난날"]), at = -1;
  for (var i = lv.length - 1; i >= 1; i--) {
    if (nc === -1 || rollNm(lv[i][nc]) !== rollNm(name)) continue;
    var rn = noc !== -1 ? (parseInt(lv[i][noc], 10) || 0) : 0;
    if (no && rn && rn !== no) continue;
    if (date && dc !== -1 && String(lv[i][dc] || "").trim() !== date) continue;
    at = i; break;
  }
  if (at === -1) return 0;
  var DH = dest.getRange(1, 1, 1, Math.max(1, dest.getLastColumn())).getValues()[0].map(function (h) { return String(h).trim(); });
  var nr = DH.map(function (h) { var j = LH.indexOf(h); return j !== -1 && h ? lv[at][j] : ""; });
  dest.getRange(dest.getLastRow() + 1, 1, 1, nr.length).setValues([nr]);
  safeDeleteRows(ls, at + 1, 1);
  return 1;
}
function seasonUnleave(ss, session, p) {
  var no = parseInt(p.no, 10) || 0, name = cleanText(p.name, 30), date = String(p.date || "").trim().slice(0, 10);
  if (!name) return { result: "error", message: "선수 이름이 없어요." };
  var rs = getRosterSheet(ss), rv = rs.getDataRange().getValues(), RH = rv[0].map(function (h) { return String(h).trim(); });
  var rnc = findColIdx(RH, ROSTER_NAME_COLS), rno = findColIdx(RH, ["배번", "등번호", "번호"]);
  if (no && rno !== -1) for (var t = 1; t < rv.length; t++) {
    if ((parseInt(rv[t][rno], 10) || 0) === no && String(rv[t][rnc] || "").trim())
      return { result: "error", message: no + "번은 지금 " + String(rv[t][rnc]).trim() + " 선수가 쓰고 있어요. 그 선수 배번을 먼저 바꿔 주세요." };
  }
  var a = seasonUnleaveSheet(ss, LEAVE_ROSTER_SHEET, rs, ROSTER_NAME_COLS, no, name, date);
  if (!a) return { result: "error", message: "떠난 선수 명단에서 " + name + " 선수를 못 찾았어요." };
  var b = seasonUnleaveSheet(ss, LEAVE_CONTACT_SHEET, getContactSheet(ss), CONTACT_NAME_COLS, no, name, date);
  try { famLog(ss, session, "떠남 취소", name, no, "떠난 선수 명단 → 선수정보로 되돌림" + (b ? " · 연락망도" : "")); } catch (e) {}
  return { result: "success", done: name + " 선수를 다시 명단에 넣었어요" + (b ? " (연락망도 되돌림)" : "") + ". 학년이 맞는지 선수·가족 관리에서 확인해 주세요." };
}

// 졸업생 연락망: 졸업한 해 3월 31일이 지난 줄
function seasonGradContactsInfo(ss, del) {
  var sh = ss.getSheetByName(GRAD_CONTACT_SHEET);
  if (!sh || sh.getLastRow() < 2) return { total: 0, due: 0, dueAfter: "" };
  var v = sh.getDataRange().getValues(), H = v[0].map(function (h) { return String(h).trim(); });
  var yc = findColIdx(H, ["졸업연도"]);
  var today = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");
  var total = 0, dueRows = [], next = "";
  for (var i = 1; i < v.length; i++) {
    if (!v[i].join("").trim()) continue;
    total++;
    var y = yc !== -1 ? parseInt(v[i][yc], 10) : 0;
    var limit = y ? (y + "-03-31") : "";
    if (limit && today > limit) dueRows.push(i + 1);
    else if (limit && (!next || limit < next)) next = limit;
  }
  if (del) dueRows.sort(function (a, b) { return b - a; }).forEach(function (r) { safeDeleteRows(sh, r, 1); });
  return { total: total - (del ? dueRows.length : 0), due: del ? 0 : dueRows.length, deleted: del ? dueRows.length : 0, dueAfter: next };
}

function seasonStatus(ss) {
  var w = seasonWip(); if (w && Number(w.season) !== seasonYears(new Date()).season) w = null;
  return { result: "success", season: seasonCurrent(), now: seasonYears(new Date()), last: seasonLast(), wip: seasonWipBrief(w), gradContacts: seasonGradContactsInfo(ss, false),   // v2.75.0: wip = 중간에 멈춘 넘기기
           left: seasonLeftList(ss), exCfg: seasonExCfg() };   // ✋ v2.82.0: 떠난 선수 (되돌리기) · 예외 설정
}

// 🎓 졸업생 명단 (OB) — 화면용: 이름 · 배번 · 포지션 · 투타 · 졸업연도 · 사진 (생년월일 · 키 · 몸무게는 안 내려보냄)
function readGradRaw(ss) {   // ⚡ v2.13.0: 졸업생 시트 읽은 결과도 캐시
  return cachedData("C_GRADS", function () {
    var sh = ss.getSheetByName(GRAD_ROSTER_SHEET);
    if (!sh || sh.getLastRow() < 2) return [];
    var v = sh.getDataRange().getValues(), H = v[0].map(function (h) { return String(h).trim(); });
    var c = { no: findColIdx(H, ["배번", "등번호", "번호"]), name: findColIdx(H, ROSTER_NAME_COLS), pos: findColIdx(H, ["포지션", "역할"]),
              bt: findColIdx(H, ["투타", "투/타"]), visible: findColIdx(H, ["노출여부"]), photo: findColIdx(H, ["사진공개", "사진노출"]),
              link: findColIdx(H, ["사진링크", "드라이브사진", "사진URL"]), year: findColIdx(H, ["졸업연도"]) };
    var g = function (row, idx) { return idx !== -1 && idx < row.length ? String(row[idx] == null ? "" : row[idx]).trim() : ""; };
    var off = function (val) { val = String(val || "").toUpperCase().trim(); return val === "OFF" || val === "비공개"; };
    var out = [];
    for (var i = 1; i < v.length; i++) {
      var name = g(v[i], c.name); if (!name) continue;
      var no = parseInt(g(v[i], c.no), 10);
      out.push({ no: (!isNaN(no) && no > 0) ? no : 0, name: name, pos: g(v[i], c.pos) || "-", bt: g(v[i], c.bt) || "-",
                 gradYear: g(v[i], c.year), visible: g(v[i], c.visible).toUpperCase() !== "OFF", hidePhoto: off(g(v[i], c.photo)), photoLink: g(v[i], c.link) });
    }
    return out;
  });
}
function buildGradPayload(ss, session) {
  var role = session ? session.role : "guest";
  if (role === "guest") return [];   // 🔒 v2.25.0: 일반 열람자에게는 졸업생 명단을 보내지 않음
  if (getGradCfg().ob === "admin" && !isAdminRole(role)) return [];   // 🎓 v2.81.0: 슈퍼관리자 설정 — 졸업생 목록은 운영진만
  var canPhoto = (role === "sub" || role === "general" || role === "super" || role === "dev");
  var raw = readGradRaw(ss), out = [];
  for (var i = 0; i < raw.length; i++) {
    var r = raw[i];
    if (!r.visible && !(role === "super" || role === "dev")) continue;
    out.push({ no: r.no, name: r.name, pos: r.pos, bt: r.bt,
               gradYear: r.gradYear, visible: r.visible, hidePhoto: r.hidePhoto, photoLink: (r.hidePhoto && !canPhoto) ? "" : r.photoLink });
  }
  return out;
}

// 졸업생 보호자 번호인지 (로그인 안내용)
function isGradParentPhone(ss, digits) {
  try {
    var sh = ss.getSheetByName(GRAD_CONTACT_SHEET);
    if (!sh || sh.getLastRow() < 2) return false;
    var v = sh.getDataRange().getValues(), H = v[0].map(function (h) { return String(h).trim(); });
    var cols = [findColIdx(H, ["아버님", "아버지"]), findColIdx(H, ["어머님", "어머니"]), findColIdx(H, ["기타연락처", "기타", "추가연락처"]), findColIdx(H, ["학생연락처", "선수연락처"])];
    for (var i = 1; i < v.length; i++) for (var j = 0; j < cols.length; j++) {
      if (cols[j] === -1) continue;
      var d = String(v[i][cols[j]] || "").replace(/[^0-9]/g, "");
      if (d && d.length >= 8 && d.slice(-digits.length) === digits) return true;
    }
  } catch (e) {}
  return false;
}
// 졸업생 명단에 있는 선수인지 (최초 등록 안내용)
function isGradPlayer(ss, no, name) {
  try {
    var sh = ss.getSheetByName(GRAD_ROSTER_SHEET);
    if (!sh || sh.getLastRow() < 2) return false;
    var v = sh.getDataRange().getValues(), H = v[0];
    return findPlayerRow(v, findColIdx(H, ["배번", "등번호", "번호"]), findColIdx(H, ROSTER_NAME_COLS), no, name) !== -1;
  } catch (e) { return false; }
}

// 편집기에서 직접 돌려 보는 미리보기 (시트를 바꾸지 않음) — 실행 로그에 결과가 나옴
function testSeasonPreview() {
  var pv = seasonPreviewData(SpreadsheetApp.getActiveSpreadsheet());
  Logger.log(JSON.stringify(pv));
}


// ==========================================================
// ⚾ v2.46.0: 경기 기록 — 시트 「경기기록」 탭 (한 경기 한 줄)
//   · 사이트는 경기 중에 휴대폰에만 저장하고, 끝난 뒤 「보내기」 한 번에 이 줄을 통째로 보냄 (같은 경기를 다시 보내면 덮어씀)
//   · 기록 칸은 JSON 글 (한 칸 5만 자 제한 → 4만 자씩 4칸까지 나눠 담음)
//   · 일정 ID가 있으면 그 일정의 「결과」 칸(예: 승 9:6)도 같이 채움 → 사이트의 경기 결과 카드가 그대로 뜸
// ==========================================================
var GAMEREC_SHEET_NAME = "경기기록";
var GAMEREC_HEADERS = ["경기ID", "일정ID", "날짜", "대회", "상대", "우리점수", "상대점수", "결과", "수정일시", "기록1", "기록2", "기록3", "기록4"];
function gameRecIds() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty("GAME_REC_IDS") || "[]"); } catch (e) { return []; }
}
function handleSaveGameRecord(ss, data) {
  var r = data.rec || {};
  var id = cleanId(r.id, 40);
  if (!id) return json({ result: "error", message: "경기 ID가 없습니다." });
  var body = String(r.json || "");
  if (body.length > 160000) return json({ result: "error", message: "기록이 너무 깁니다." });
  try { JSON.parse(body); } catch (e) { return json({ result: "error", message: "기록 형식이 올바르지 않습니다." }); }
  var sh = ensureSheet(ss, GAMEREC_SHEET_NAME, GAMEREC_HEADERS);
  var evId = cleanId(r.eventId, 30);
  var us = Math.max(0, Math.min(99, parseInt(r.us, 10) || 0)), them = Math.max(0, Math.min(99, parseInt(r.them, 10) || 0));
  var res = (us > them ? "승 " : us < them ? "패 " : "무 ") + us + ":" + them;
  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm");
  var row = [id, evId, cleanText(r.date, 10), cleanText(r.title, 60), cleanText(r.opp, 30), String(us), String(them), res, stamp];
  for (var i = 0; i < 4; i++) row.push(body.substring(i * 40000, (i + 1) * 40000));
  var at = findRowById(sh, id);
  if (at !== -1) { try { archiveGameRec(ss, sh, at, body); } catch (eA) {} }   // 🗂 v2.76.0: 덮어쓰기 전에 이전판 보관
  writeRow(sh, at === -1 ? sh.getLastRow() + 1 : at, row);
  PropertiesService.getScriptProperties().setProperty("GAME_REC_VER", stamp + "|" + id);   // v2.47.0: 선수 기록 다시 받기 신호
  if (evId) {
    var ids = gameRecIds();
    if (ids.indexOf(evId) === -1) { ids.push(evId); if (ids.length > 400) ids = ids.slice(ids.length - 400); PropertiesService.getScriptProperties().setProperty("GAME_REC_IDS", JSON.stringify(ids)); }
    if (r.setResult === true || r.setResult === "true") {   // 일정의 「결과」 칸만 고침 (다른 칸은 그대로)
      var es = getScheduleSheet(ss), er = findRowById(es, evId), col = SCHEDULE_KEYS.indexOf("result") + 1;
      if (er !== -1 && col > 0) { var c = es.getRange(er, col); c.setNumberFormat("@"); c.setValue(res); }
    }
  }
  try { if (r.oppTeam && r.oppTeam.name) saveOppTeam(ss, r.oppTeam, stamp); } catch (eO) {}
  return json({ result: "success", id: id, updated: stamp });
}
// 🗂 v2.76.0 (D40-02): 경기 기록 이전판 — 같은 경기를 다시 보내 덮어쓸 때, 덮어쓰기 전 줄을 「경기기록 이전판」 탭에 한 줄 남김
//   · 잘못 고쳐 보냈을 때 이 줄의 기록1~4 를 「경기기록」 탭 같은 경기 줄에 다시 붙이면 되돌아감 (지금은 개발자가 시트에서)
//   · 경기마다 최근 GAMEREC_KEEP 개(스크립트 속성, 기본 5 · 0 이면 안 남김 · 최대 20)만 두고 더 오래된 이전판은 지움
//   · 내용이 같으면(그대로 다시 보내기) 안 남김
var GAMEREC_OLD_SHEET = "경기기록 이전판";
var GAMEREC_OLD_HEADERS = ["경기ID", "보관일시", "그때수정일시", "날짜", "상대", "결과", "기록1", "기록2", "기록3", "기록4"];
function gameRecKeep() {
  var v = parseInt(PropertiesService.getScriptProperties().getProperty("GAMEREC_KEEP"), 10);
  return isNaN(v) ? 5 : Math.max(0, Math.min(20, v));
}
function archiveGameRec(ss, sh, at, newBody) {
  var keep = gameRecKeep();
  if (!keep) return;
  var old = sh.getRange(at, 1, 1, GAMEREC_HEADERS.length).getValues()[0].map(function (x) { return String(x == null ? "" : x); });
  var oldBody = old[9] + old[10] + old[11] + old[12];
  if (!oldBody || oldBody === newBody) return;
  var os = ensureSheet(ss, GAMEREC_OLD_SHEET, GAMEREC_OLD_HEADERS);
  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  var r = os.getLastRow() + 1, line = [old[0], stamp, old[8], old[2], old[4], old[7], old[9], old[10], old[11], old[12]];
  var rng = os.getRange(r, 1, 1, line.length); rng.setNumberFormat("@"); rng.setValues([line]);
  var ids = os.getRange(2, 1, os.getLastRow() - 1, 1).getValues(), mine = [];
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === old[0]) mine.push(i + 2);
  for (var k = mine.length - keep - 1; k >= 0; k--) os.deleteRow(mine[k]);   // 오래된 것부터 (아래에서 위로 지워 줄 번호가 안 밀리게)
}

// 상대 팀 선수 명단 — 시트 「상대팀」 탭 (팀 · 배번 · 이름 · 수비 · 수정일시). 한 팀을 보낼 때마다 그 팀 줄을 통째로 바꿈
var OPP_SHEET_NAME = "상대팀";
var OPP_HEADERS = ["팀", "배번", "이름", "수비", "수정일시"];
function saveOppTeam(ss, team, stamp) {
  var name = cleanText(team.name, 20), list = Array.isArray(team.players) ? team.players.slice(0, 40) : [];
  if (!name) return;
  var sh = ensureSheet(ss, OPP_SHEET_NAME, OPP_HEADERS);
  var last = sh.getLastRow(), keep = [];
  if (last >= 2) { var vals = sh.getRange(2, 1, last - 1, OPP_HEADERS.length).getValues(); for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) && String(vals[i][0]) !== name) keep.push(vals[i].map(String)); }
  for (var k = 0; k < list.length; k++) {
    var no = String(list[k].no == null ? "" : list[k].no).replace(/[^0-9]/g, "").substring(0, 3), nm = cleanText(list[k].name, 10);
    if (no || nm) keep.push([name, no, nm, cleanText(list[k].pos, 4), stamp]);
  }
  if (last >= 2) sh.getRange(2, 1, last - 1, OPP_HEADERS.length).clearContent();
  if (keep.length) { var rng = sh.getRange(2, 1, keep.length, OPP_HEADERS.length); rng.setNumberFormat("@"); rng.setValues(keep); }
}
function readOppTeams(ss) {
  var sh = ss.getSheetByName(OPP_SHEET_NAME), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
  for (var i = 0; i < vals.length; i++) { var t = String(vals[i][0] || "").trim(); if (!t) continue; (out[t] = out[t] || []).push({ no: String(vals[i][1] || ""), name: String(vals[i][2] || ""), pos: String(vals[i][3] || "") }); }
  return out;
}
function readGameStats(ss) {
  var sh = ss.getSheetByName(GAMEREC_SHEET_NAME), out = [];
  if (!sh || sh.getLastRow() < 2) return out;
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, GAMEREC_HEADERS.length).getValues();
  for (var i = 0; i < vals.length; i++) {
    try {
      var g = JSON.parse(String(vals[i][9]) + String(vals[i][10]) + String(vals[i][11]) + String(vals[i][12]));
      var ln = ((g.tm && g.tm.us && g.tm.us.ln) || []).map(function (sl) { return { ps: (sl.ps || []).map(function (q) { return { no: String(q.no || ""), name: String(q.name || "") }; }) }; });
      var pit = (g.pit || []).slice(0, 12).map(function (q) { return { no: String(q.no || ""), name: String(q.name || ""), outs: +q.outs || 0, bf: q.bf == null ? null : +q.bf, h: q.h == null ? null : +q.h, bb: q.bb == null ? null : +q.bb, k: q.k == null ? null : +q.k, r: +q.r || 0, ue: +q.ue || 0, pc: +q.pc || 0 }; });   // ⚾ v2.48.0 · v2.51.0 ue = 비자책 실점: 우리 투수 (투구 수는 비어 있을 수 있음)
      var log = (g.log || []).filter(function (e) { return e.t === "us" && e.y !== "end"; }).map(function (e) { var o = { y: e.y, i: e.i, s: e.s, p: e.p, k: e.k, d: e.d, r: e.r, w: e.w, n: e.n }; if (e.sc) o.sc = { s: e.sc.s, p: e.sc.p }; return o; });
      var fe = (g.log || []).filter(function (e) { return e.t === "them" && ((e.y === "pa" && e.k === "E" && e.ef) || e.y === "err"); }).map(function (e) { var f = e.y === "err" ? e : e.ef; return { no: String(f.no || ""), name: String(f.name || ""), pos: String(f.pos || "") }; });   // 🧤 v2.51.0: 우리 수비 실책한 선수
      out.push({ id: String(vals[i][0]), ev: String(vals[i][1]), date: String(vals[i][2]), title: String(vals[i][3]), opp: String(vals[i][4]), us: String(vals[i][5]), them: String(vals[i][6]), ln: ln, log: log, pit: pit, fe: fe });
    } catch (eS) {}
  }
  return out;
}
function readGameRecord(ss, id) {
  if (!id) return { result: "error", message: "경기 ID가 없습니다." };
  var sh = ss.getSheetByName(GAMEREC_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return { result: "none" };
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, GAMEREC_HEADERS.length).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][0]) === id || String(vals[i][1]) === id) {   // 경기 ID 또는 일정 ID로 찾음
      return { result: "success", id: String(vals[i][0]), updated: String(vals[i][8]), json: String(vals[i][9]) + String(vals[i][10]) + String(vals[i][11]) + String(vals[i][12]) };
    }
  }
  return { result: "none" };
}

// ==========================================================
// 🙋 v2.49.0: 일정 참석 체크 · 🚗 카풀(차량지원) 배정 (사이트 v2.159.0, 하코 11-26 A안 + C안 일부)
//   · 시트 「참석응답」 — 일정 · 선수마다 한 줄 (참석 ok · 늦게 late · 불참 no / 이동 car 제 차로 · ride 태워 주세요 · self 따로)
//   · 시트 「차량배정」 — 일정마다 한 줄 (운영진이 정한 차 · 아이 배정 JSON)
//   · 학부모: 내 아이 줄 + 인원 숫자 + 차량 모집 목록(단톡방 릴레이처럼 이름 · 자리 수) + 내 아이가 탄 차만
//     (불참 · 늦게 사유와 다른 아이 응답은 운영진만)
//   · 「일정」 탭은 건드리지 않음
// ==========================================================
var ATT_SHEET_NAME = "참석응답";
var ATT_HEADERS = ["일정ID", "배번", "이름", "참석", "메모", "이동", "좌석", "방향", "짐", "수정일시"];
var CAR_SHEET_NAME = "차량배정";
var CAR_HEADERS = ["일정ID", "배정", "수정일시"];
function attPick(v, list, def) { v = String(v == null ? "" : v); return list.indexOf(v) !== -1 ? v : def; }
function handleSaveAttend(ss, data, session) {
  var items = Array.isArray(data.items) ? data.items.slice(0, 30) : [];
  if (!items.length) return json({ result: "error", message: "보낼 응답이 없습니다." });
  var admin = isAdminRole(session && session.role);
  var sh = ensureSheet(ss, ATT_SHEET_NAME, ATT_HEADERS);
  var last = sh.getLastRow();
  var vals = last >= 2 ? sh.getRange(2, 1, last - 1, 3).getValues() : [];
  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm");
  var saved = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i] || {};
    var ev = cleanId(it.ev, 30), no = Math.max(0, Math.min(999, parseInt(it.no, 10) || 0)), nm = cleanText(it.name, 20);
    if (!ev || (!no && !nm)) continue;
    if (!admin && !scopeHasPlayer(session, no, nm)) continue;   // 학부모는 내 아이만
    var st = attPick(it.st, ["ok", "late", "no"], ""), mv = attPick(it.mv, ["car", "ride", "self"], "");
    var seats = mv === "car" ? String(Math.max(1, Math.min(9, parseInt(it.seats, 10) || 1))) : "";
    var dir = mv === "car" ? attPick(it.dir, ["both", "go", "back"], "both") : "";
    var row = [ev, no ? String(no) : "", nm, st, cleanText(it.memo, 40), st === "no" ? "" : mv, st === "no" ? "" : seats, st === "no" ? "" : dir, (mv === "car" && st !== "no" && (it.bag === true || it.bag === "true")) ? "Y" : "", stamp];
    var at = -1;
    for (var r = 0; r < vals.length; r++) {
      if (String(vals[r][0]) !== ev) continue;
      if (no ? rollSame({ no: parseInt(vals[r][1], 10) || 0, name: String(vals[r][2] || "") }, no, nm) : String(vals[r][2]) === nm) { at = r + 2; break; }   // 🔢 v2.80.0 (D43): 옛 배번 응답 줄을 고쳐 씀 (새 줄이 하나 더 생기지 않게)
    }
    if (at === -1) { at = sh.getLastRow() + 1; vals.push([ev, row[1], nm]); }
    writeRow(sh, at, row);
    saved++;
  }
  if (!saved) return json({ result: "error", message: "본인 자녀 응답만 보낼 수 있어요." });
  return json({ result: "success", saved: saved, updated: stamp });
}
// 🔢 v2.80.0 (D43): 저장된 차량 배정 안 아이 배번 · 운전 가족 열쇠(n8)를 지금 배번으로 (배번이 바뀐 아이가 「안 탄 아이」로 보이지 않게)
function carPlanCanon(body) {
  if (!body) return body;
  try {
    var pl = JSON.parse(body), ch = false;
    ["go", "back"].forEach(function (k) { (pl[k] || []).forEach(function (car) {
      (car.kids || []).forEach(function (kd) { var n = parseInt(kd.no, 10) || 0, c = canonNo(n, kd.name); if (c !== n) { kd.no = c; ch = true; } });
      var m = String(car.d || "").match(/^n(\d+)$/); if (m && car.dn) { var c2 = canonNo(m[1], car.dn); if (c2 !== parseInt(m[1], 10)) { car.d = "n" + c2; ch = true; } }
    }); });
    return ch ? JSON.stringify(pl) : body;
  } catch (e) { return body; }
}
function handleSaveCarplan(ss, data) {
  var ev = cleanId(data.ev, 30), body = String(data.plan || "");
  if (!ev) return json({ result: "error", message: "일정 ID가 없습니다." });
  if (body.length > 40000) return json({ result: "error", message: "배정이 너무 깁니다." });
  try { JSON.parse(body || "{}"); } catch (e) { return json({ result: "error", message: "배정 형식이 올바르지 않습니다." }); }
  var sh = ensureSheet(ss, CAR_SHEET_NAME, CAR_HEADERS);
  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm");
  var at = findRowById(sh, ev);
  writeRow(sh, at === -1 ? sh.getLastRow() + 1 : at, [ev, body, stamp]);
  return json({ result: "success", updated: stamp });
}
// GET attend&ids=a,b,c — 여러 날 대회도 한 번에 (최대 7개)
function readAttend(ss, ids, session) {
  var role = session && session.role, admin = isAdminRole(role), out = {};
  ids.forEach(function (id) { out[id] = { rows: [], cnt: { ok: 0, late: 0, no: 0 }, cars: [], plan: "", planAt: "" }; });
  var sh = ss.getSheetByName(ATT_SHEET_NAME);
  if (sh && sh.getLastRow() >= 2) {
    var vals = sh.getRange(2, 1, sh.getLastRow() - 1, ATT_HEADERS.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      var v = vals[i].map(String), o = out[v[0]];
      if (!o) continue;
      var row = { no: v[1] ? String(canonNo(v[1], v[2])) : v[1], name: v[2], st: v[3], memo: v[4], mv: v[5], seats: v[6], dir: v[7], bag: v[8] === "Y", at: v[9] };
      if (o.cnt[row.st] != null) o.cnt[row.st]++;
      var mine = scopeHasPlayer(session, parseInt(row.no, 10) || 0, row.name);
      if (admin || mine) o.rows.push(row);
      if (!admin && row.mv === "car" && row.st !== "no") o.cars.push({ no: row.no, name: row.name, seats: row.seats, dir: row.dir, bag: row.bag });   // 단톡방 릴레이처럼 이름 · 자리 수만
    }
  }
  var cs = ss.getSheetByName(CAR_SHEET_NAME);
  if (cs && cs.getLastRow() >= 2) {
    var cv = cs.getRange(2, 1, cs.getLastRow() - 1, CAR_HEADERS.length).getValues();
    for (var j = 0; j < cv.length; j++) { var oo = out[String(cv[j][0])]; if (oo) { oo.plan = carPlanCanon(String(cv[j][1] || "")); oo.planAt = String(cv[j][2] || ""); } }
  }
  if (!admin) {   // 학부모: 내 아이가 탄 차만 남김
    ids.forEach(function (id) {
      var o = out[id]; if (!o.plan) return;
      try {
        var pl = JSON.parse(o.plan), keep = { go: [], back: [] };
        ["go", "back"].forEach(function (k) { (pl[k] || []).forEach(function (car) { if ((car.kids || []).some(function (kd) { return scopeHasPlayer(session, parseInt(kd.no, 10) || 0, kd.name); })) keep[k].push(car); }); });
        keep.done = !!pl.done; o.plan = JSON.stringify(keep);
      } catch (e) { o.plan = ""; }
    });
  }
  return out;
}

// ==========================================================
// 📋 v2.71.0: 출석부 · 출석률 (사이트 v2.229.0, 하코 12-15 선택: 앱 개편 아이디어 4번)
//   · 시트 「출석」 — 일정 · 선수마다 한 줄 (출석 o · 지각 l · 결석 x · 공결 e = 미리 알린 결석 · 사유 · 기록자 · 기록일시)
//   · 출석 부르기(쓰기)는 운영진(대표님 · 개발자 · 코치진 · 총무님)만 — POST saveRoll (일정 하나 · 선수 여럿 한 번에, 잠금 안에서)
//   · 읽기: roll&ids= (일정 상세 · 최대 7개) — 운영진은 모두, 학부모는 내 아이 줄만
//           rollStats&y=2026 — 선수마다 출석 · 지각 · 결석 · 공결 수와 달마다 (운영진은 모두 / 학부모는 내 아이 + 팀 평균 출석률 숫자만)
//           rollStats&y=&no=&name= — 한 선수의 일정마다 기록 (학부모는 내 아이만)
//   · 출석률 = (출석 + 지각) ÷ (출석 + 지각 + 결석) — 공결은 빼고 셈
//   · 「일정」 · 「참석응답」 탭은 건드리지 않음
// ==========================================================
var ROLL_SHEET_NAME = "출석";
var ROLL_HEADERS = ["일정ID", "날짜", "구분", "배번", "이름", "출석", "사유", "기록자", "기록일시"];
var ROLL_ST = ["o", "l", "x", "e"];
function rollRows(ss) {
  var sh = ss.getSheetByName(ROLL_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, ROLL_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var id = String(v[i][0] || "").trim();
    if (!id) continue;
    var d = v[i][1] instanceof Date ? Utilities.formatDate(v[i][1], "Asia/Seoul", "yyyy-MM-dd") : String(v[i][1] || "").trim();
    out.push({ r: i + 2, ev: id, d: d, t: String(v[i][2] || ""), no: canonNo(v[i][3], String(v[i][4] || "").trim()), name: String(v[i][4] || "").trim(), s: String(v[i][5] || "").trim(), why: String(v[i][6] || ""), by: String(v[i][7] || ""), at: String(v[i][8] || "") });
  }
  return out;
}
// v2.75.0: 배번이 같아도 이름이 다르면 다른 아이 — 졸업생 배번을 새 선수가 받으면 졸업생의 출석 · 숙제 · 회비 기록이 새 선수에게 붙던 것 (이름은 띄어쓰기 무시)
function rollNm(s) { return String(s == null ? "" : s).replace(/\s+/g, ""); }
function rollSame(a, no, name) {
  var an = canonNo(a.no, a.name || name), bn = canonNo(no, name || a.name);   // 🔢 v2.76.0: 옛 배번 연결
  if (bn > 0 && an > 0) return an === bn && (!name || !a.name || rollNm(a.name) === rollNm(name));
  return !!name && rollNm(a.name) === rollNm(name);
}
function rollKey(no, name) { no = canonNo(no, name); return (no > 0 ? "n" + no + "|" : "m") + rollNm(name); }   // 🔢 v2.76.0: 옛 배번은 지금 배번 열쇠로
function handleSaveRoll(ss, data, session) {
  var ev = cleanId(data.ev, 30), d = mealYmd(data.date), t = cleanText(data.type, 10);
  var marks = Array.isArray(data.marks) ? data.marks.slice(0, 80) : [];
  if (!ev || !d) return json({ result: "error", message: "일정을 알 수 없어요." });
  if (!marks.length) return json({ result: "error", message: "보낼 출석이 없어요." });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요. 잠시 후 다시 해 주세요." });
  try {
    var sh = ensureSheet(ss, ROLL_SHEET_NAME, ROLL_HEADERS);
    var rows = rollRows(ss).filter(function (x) { return x.ev === ev; });
    var who = session.role === "dev" ? "개발자" : roleName(session.role), stamp = mealNow(), saved = 0, seen = {};
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i] || {};
      var no = Math.max(0, Math.min(999, parseInt(m.no, 10) || 0)), nm = cleanText(m.name, 20);
      if (!no && !nm) continue;
      var k = rollKey(no, nm); if (seen[k]) continue; seen[k] = 1;
      var st = ROLL_ST.indexOf(String(m.s)) !== -1 ? String(m.s) : "";
      var why = (st === "o" || !st) ? "" : cleanText(m.why, 40);
      var row = [ev, d, t, no ? String(no) : "", nm, st, why, who, stamp];
      var hit = null;
      for (var r = 0; r < rows.length; r++) if (rollSame(rows[r], no, nm)) { hit = rows[r]; break; }
      if (hit) {
        if (hit.s === st && hit.why === why && hit.d === d) continue;   // 그대로면 안 씀 (기록자 · 시각 유지)
        writeRow(sh, hit.r, row);
      } else {
        if (!st) continue;
        var at = sh.getLastRow() + 1;
        writeRow(sh, at, row);
        rows.push({ r: at, ev: ev, d: d, no: no, name: nm, s: st, why: why });
      }
      saved++;
    }
    return json({ result: "success", saved: saved, updated: stamp });
  } finally {
    lock.releaseLock();
  }
}
// GET roll&ids=a,b — 일정마다 { rows, cnt, by, at } (학부모: 내 아이 줄만, 인원 숫자 없음)
function readRoll(ss, ids, session) {
  var admin = isAdminRole(session && session.role), out = {};
  ids.forEach(function (id) { out[id] = { rows: [], cnt: { o: 0, l: 0, x: 0, e: 0 }, by: "", at: "" }; });
  rollRows(ss).forEach(function (x) {
    var o = out[x.ev];
    if (!o || !x.s) return;
    if (admin) {
      o.cnt[x.s] = (o.cnt[x.s] || 0) + 1;
      if (x.at > o.at) { o.at = x.at; o.by = x.by; }
      o.rows.push({ no: x.no, name: x.name, s: x.s, why: x.why });
    } else if (scopeHasPlayer(session, x.no, x.name)) o.rows.push({ no: x.no, name: x.name, s: x.s, why: x.why });
  });
  if (!admin) ids.forEach(function (id) { delete out[id].cnt; delete out[id].by; delete out[id].at; });
  return out;
}
function rollRate(x) { var n = x.o + x.l + x.x; return n ? (x.o + x.l) / n : -1; }
function handleRollStats(ss, session, p) {
  var admin = isAdminRole(session.role), y = /^\d{4}$/.test(String(p.y || "")) ? String(p.y) : "";
  var no = Math.max(0, Math.min(999, parseInt(p.no, 10) || 0)), nm = cleanText(p.name, 20);
  var rows = rollRows(ss).filter(function (r) { return ROLL_ST.indexOf(r.s) !== -1 && (!y || r.d.slice(0, 4) === y); });
  var P = {}, evs = {}, years = {};
  rollRows(ss).forEach(function (r) { if (/^\d{4}/.test(r.d)) years[r.d.slice(0, 4)] = 1; });
  rows.forEach(function (r) {
    evs[r.ev] = 1;
    var k = rollKey(r.no, r.name);
    var x = P[k] = P[k] || { no: canonNo(r.no, r.name), name: r.name, o: 0, l: 0, x: 0, e: 0, m: {}, last: "" };
    x[r.s]++;
    var mm = r.d.slice(0, 7);
    (x.m[mm] = x.m[mm] || [0, 0, 0, 0])[ROLL_ST.indexOf(r.s)]++;
    if (r.d > x.last) x.last = r.d;
  });
  var list = Object.keys(P).map(function (k) { return P[k]; });
  var rs = list.map(rollRate).filter(function (v) { return v >= 0; });
  var team = rs.length ? Math.round(rs.reduce(function (a, b) { return a + b; }, 0) / rs.length * 1000) / 1000 : -1;
  var out = { result: "success", y: y, years: Object.keys(years).sort(), n: Object.keys(evs).length, team: team, admin: admin };
  if (no || nm) {   // 한 선수 — 일정마다
    if (!admin && !scopeHasPlayer(session, no, nm)) return json({ result: "error", message: "우리 아이 기록만 볼 수 있어요." });
    out.hist = rows.filter(function (r) { return rollSame(r, no, nm); }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; })
      .map(function (r) { return { ev: r.ev, d: r.d, t: r.t, s: r.s, why: r.why }; });
    return json(out);
  }
  out.players = admin ? list : list.filter(function (x) { return scopeHasPlayer(session, x.no, x.name); });
  return json(out);
}

// ==========================================================
// 🏠 v2.72.0: 집 숙제 훈련 체크 (사이트 v2.230.0, 하코 12-15 선택: 앱 개편 아이디어 6번)
//   · 시트 「숙제」 — 숙제마다 한 줄 (ID · 시작 · 끝 · 학년 · 항목 JSON [{t 이름, d 설명}] 최대 6개 · 낸 사람 · 수정일시)
//     운영진(대표님 · 개발자 · 코치진 · 총무님)이 내기 · 고치기 · 지우기 (POST saveHw)
//   · 시트 「숙제체크」 — 날짜 · 아이마다 한 줄 (날짜 · 숙제ID · 배번 · 이름 · 한 항목 번호 「0,2」 · 수정일시)
//     보호자가 우리 아이 것만 오늘 · 어제 · 그제까지 체크 (GET hwCheck, 운영진은 대신 체크 가능)
//   · GET hw — 지금 · 최근 숙제 + 날짜마다 「다 한 아이 수」(이름 없음) + 우리 아이 체크(학부모) / 선수마다 다 한 날 수(운영진)
//     &all=1&no=&name= — 한 아이의 모든 체크 (성장 리포트, 학부모는 내 아이만)
// ==========================================================
var HW_SHEET_NAME = "숙제";
var HW_HEADERS = ["ID", "시작", "끝", "학년", "항목", "낸사람", "수정일시"];
var HWC_SHEET_NAME = "숙제체크";
var HWC_HEADERS = ["날짜", "숙제ID", "배번", "이름", "한것", "수정일시"];
function hwToday() { return Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd"); }
function hwShift(ymd, n) { var a = ymd.split("-").map(Number), d = new Date(Date.UTC(a[0], a[1] - 1, a[2])); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function hwCell(v) { return v instanceof Date ? Utilities.formatDate(v, "Asia/Seoul", "yyyy-MM-dd") : String(v == null ? "" : v).trim(); }
function hwPlans(ss) {
  var sh = ss.getSheetByName(HW_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, HW_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var id = String(v[i][0] || "").trim(); if (!id) continue;
    var items = []; try { items = JSON.parse(String(v[i][4] || "[]")); } catch (e) { items = []; }
    out.push({ r: i + 2, id: id, start: hwCell(v[i][1]), end: hwCell(v[i][2]), grades: String(v[i][3] || "전체"), items: Array.isArray(items) ? items : [], by: String(v[i][5] || ""), at: String(v[i][6] || "") });
  }
  return out.sort(function (a, b) { return a.start < b.start ? 1 : a.start > b.start ? -1 : 0; });
}
function hwChecks(ss) {
  var sh = ss.getSheetByName(HWC_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, HWC_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var d = hwCell(v[i][0]); if (!d) continue;
    out.push({ r: i + 2, d: d, id: String(v[i][1] || ""), no: canonNo(v[i][2], String(v[i][3] || "").trim()), name: String(v[i][3] || "").trim(), v: String(v[i][4] == null ? "" : v[i][4]) });
  }
  return out;
}
function hwDone(c, plan) { if (!plan || !plan.items.length) return false; var s = String(c.v).split(",").filter(String); return s.length >= plan.items.length; }
function hwPub(pl) { return { id: pl.id, start: pl.start, end: pl.end, grades: pl.grades, items: pl.items, by: pl.by, at: pl.at }; }
function handleHw(ss, session, p) {
  var admin = isAdminRole(session.role), t = hwToday();
  var plans = hwPlans(ss), checks = hwChecks(ss);
  if (String(p.all) === "1") {   // 한 아이 모든 체크 (성장 리포트)
    var no = Math.max(0, Math.min(999, parseInt(p.no, 10) || 0)), nm = cleanText(p.name, 20);
    if (!admin && !scopeHasPlayer(session, no, nm)) return json({ result: "error", message: "우리 아이 기록만 볼 수 있어요." });
    return json({ result: "success", today: t, plans: plans.map(hwPub), hist: checks.filter(function (c) { return rollSame(c, no, nm); }).map(function (c) { return { d: c.d, id: c.id, v: c.v }; }) });
  }
  var recent = plans.filter(function (pl) { return pl.end >= hwShift(t, -14) && pl.start <= hwShift(t, 14); }).slice(0, 4);
  var byId = {}; recent.forEach(function (pl) { byId[pl.id] = pl; });
  var cnt = {}, kids = {}, mine = [];
  checks.forEach(function (c) {
    var pl = byId[c.id]; if (!pl) return;
    if (hwDone(c, pl)) { cnt[c.id] = cnt[c.id] || {}; cnt[c.id][c.d] = (cnt[c.id][c.d] || 0) + 1; }
    if (admin) {
      var k = c.id + "|" + rollKey(c.no, c.name);
      var x = kids[k] = kids[k] || { id: c.id, no: canonNo(c.no, c.name), name: c.name, days: 0, any: 0, dates: [] };
      if (c.v !== "") x.any++;
      if (hwDone(c, pl)) { x.days++; x.dates.push(c.d); }
    } else if (scopeHasPlayer(session, c.no, c.name)) mine.push({ d: c.d, id: c.id, no: c.no, name: c.name, v: c.v });
  });
  var out = { result: "success", today: t, admin: admin, plans: recent.map(hwPub), cnt: cnt };
  if (admin) out.kids = Object.keys(kids).map(function (k) { return kids[k]; }); else out.mine = mine;
  return json(out);
}
// GET hwCheck&id=H…&d=2026-12-15&no=7&name=김부캉&v=0,2 — 오늘 · 어제 · 그제만, 숙제 기간 안에서만
function handleHwCheck(ss, session, p) {
  var id = cleanId(p.id, 30), d = mealYmd(p.d), no = Math.max(0, Math.min(999, parseInt(p.no, 10) || 0)), nm = cleanText(p.name, 20), t = hwToday();
  if (!id || !d || (!no && !nm)) return json({ result: "error", message: "잘못된 요청이에요." });
  if (!isAdminRole(session.role) && !scopeHasPlayer(session, no, nm)) return json({ result: "error", message: "우리 아이 것만 체크할 수 있어요." });
  if (d > t || d < hwShift(t, -2)) return json({ result: "error", message: "오늘 · 어제 · 그제 것만 체크할 수 있어요." });
  var pl = null; hwPlans(ss).forEach(function (x) { if (x.id === id) pl = x; });
  if (!pl) return json({ result: "error", message: "숙제를 찾지 못했어요. 새로 고쳐 주세요." });
  if (d < pl.start || d > pl.end) return json({ result: "error", message: "숙제 기간이 아니에요." });
  var seen = {}, v = String(p.v || "").split(",").map(function (x) { return parseInt(x, 10); })
    .filter(function (x) { if (isNaN(x) || x < 0 || x >= pl.items.length || seen[x]) return false; seen[x] = 1; return true; }).sort(function (a, b) { return a - b; }).join(",");
  var sh = ensureSheet(ss, HWC_SHEET_NAME, HWC_HEADERS), hit = null;
  hwChecks(ss).forEach(function (c) { if (!hit && c.d === d && c.id === id && rollSame(c, no, nm)) hit = c; });
  var row = [d, id, no ? String(no) : "", nm, v, mealNow()];
  if (hit) writeRow(sh, hit.r, row);
  else if (v !== "") writeRow(sh, sh.getLastRow() + 1, row);
  return json({ result: "success", d: d, id: id, v: v, done: v.split(",").filter(String).length >= pl.items.length });
}
// POST saveHw { plan:{ id?, start, end, grades, items:[{t,d}] } } · { del: id }
function handleSaveHw(ss, data, session) {
  var sh = ensureSheet(ss, HW_SHEET_NAME, HW_HEADERS), plans = hwPlans(ss), stamp = mealNow();
  var who = session.role === "dev" ? "개발자" : roleName(session.role);
  if (data.del) {
    var id0 = cleanId(data.del, 30), hit0 = null; plans.forEach(function (x) { if (x.id === id0) hit0 = x; });
    if (!hit0) return json({ result: "error", message: "숙제를 찾지 못했어요." });
    writeRow(sh, hit0.r, ["", "", "", "", "", who, stamp]);   // 줄은 그대로 두고 비움 (체크 기록은 남음)
    return json({ result: "success", deleted: id0 });
  }
  var pl = data.plan || {};
  var start = mealYmd(pl.start), end = mealYmd(pl.end);
  if (!start || !end || end < start) return json({ result: "error", message: "기간을 확인해 주세요." });
  if (hwShift(start, 62) < end) return json({ result: "error", message: "숙제 기간은 두 달까지예요." });
  var items = (Array.isArray(pl.items) ? pl.items : []).map(function (x) { return { t: cleanText(x && x.t, 30), d: cleanText(x && x.d, 60) }; }).filter(function (x) { return x.t; }).slice(0, 6);
  if (!items.length) return json({ result: "error", message: "숙제 항목을 하나 이상 적어 주세요." });
  var gs = String(pl.grades || "전체");
  var grades = gs.indexOf("전체") !== -1 ? "전체" : gs.split(",").map(function (g) { return String(g).replace(/[^0-9]/g, ""); }).filter(function (g, i, a) { return g.length === 1 && a.indexOf(g) === i; }).join(",") || "전체";
  var id = cleanId(pl.id, 30), hit = null;
  if (id) plans.forEach(function (x) { if (x.id === id) hit = x; });
  if (!hit) id = "H" + Utilities.formatDate(new Date(), "Asia/Seoul", "yyMMddHHmmss");
  var row = [id, start, end, grades, JSON.stringify(items), who, stamp];
  writeRow(sh, hit ? hit.r : sh.getLastRow() + 1, row);
  return json({ result: "success", id: id });
}

// ==========================================================
// 🗳 v2.73.0: 간단 투표 · 설문 (사이트 v2.231.0, 하코 12-15 선택: 앱 개편 아이디어 7번)
//   · 시트 「투표」 — 투표마다 한 줄 (ID · 제목 · 설명 · 보기 JSON · 여러개 · 마감 · 학년 · 결과공개 · 낸사람 · 만든일시 · 닫음)
//     운영진(대표님 · 개발자 · 코치진 · 총무님)이 만들기 · 고치기 · 마감 · 지우기 (POST savePoll)
//   · 시트 「투표응답」 — 가정마다 한 줄 (투표ID · 가정 · 아이 이름 · 고른 것 「0,2」 · 한마디 · 수정일시)
//     가정 = 로그인 정보의 우리 아이 묶음(엄마 · 아빠가 따로 들어와도 한 표, 나중 것이 바꿈)
//   · GET polls — 학부모: 우리 아이 학년 대상 투표 + 우리 집 응답 + (결과 공개면) 숫자만 · 운영진: 숫자 + 가정마다 응답 · 한마디
//   · GET pollVote&id=&v=0,2&memo= — 마감 전 · 대상 학년 가정만
// ==========================================================
var POLL_SHEET_NAME = "투표";
var POLL_HEADERS = ["ID", "제목", "설명", "보기", "여러개", "마감", "학년", "결과공개", "낸사람", "만든일시", "닫음"];
var POLLR_SHEET_NAME = "투표응답";
var POLLR_HEADERS = ["투표ID", "가정", "아이", "고른것", "한마디", "수정일시"];
function pollFamily(session) {
  var sc = (session && session.scope) || [];
  var keys = sc.map(function (c) { return rollKey(parseInt(c.no, 10) || 0, String(c.name || "")); }).sort();
  if (keys.length) return { k: keys.join(","), who: sc.map(function (c) { return String(c.name || ""); }).filter(String).join("·") };
  return session && session.phone ? { k: "p" + String(session.phone).slice(-4), who: String(session.name || "") } : null;
}
// 🔢 v2.80.0 (D43): 예전에 낸 응답의 가정 열쇠(「n8|(이름)」)를 지금 배번으로 — 배번이 바뀐 가정이 「안 냄」으로 보이거나 두 번 세지지 않게
function pollKeyCanon(k) {
  if (k.charAt(0) !== "n") return k;
  return k.split(",").map(function (x) { var m = x.match(/^n(\d+)\|(.*)$/); return m ? rollKey(parseInt(m[1], 10), m[2]) : x; }).sort().join(",");
}
function pollList(ss) {
  var sh = ss.getSheetByName(POLL_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, POLL_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var id = String(v[i][0] || "").trim(); if (!id) continue;
    var opts = []; try { opts = JSON.parse(String(v[i][3] || "[]")); } catch (e) { opts = []; }
    out.push({ r: i + 2, id: id, title: String(v[i][1] || ""), desc: String(v[i][2] || ""), opts: Array.isArray(opts) ? opts.map(String) : [], multi: String(v[i][4]) === "Y",
      until: String(v[i][5] || "").trim(), grades: String(v[i][6] || "전체") || "전체", pub: String(v[i][7]) === "Y", by: String(v[i][8] || ""), at: String(v[i][9] || ""), closed: String(v[i][10]) === "Y" });
  }
  return out.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
}
function pollAnswers(ss) {
  var sh = ss.getSheetByName(POLLR_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, POLLR_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) { var id = String(v[i][0] || "").trim(); if (!id || !String(v[i][1] || "")) continue; out.push({ r: i + 2, id: id, k: pollKeyCanon(String(v[i][1] || "")), who: String(v[i][2] || ""), v: String(v[i][3] == null ? "" : v[i][3]), memo: String(v[i][4] || ""), at: String(v[i][5] || "") }); }
  return out;
}
function pollOpen(pl, now) { return !pl.closed && (!pl.until || now < pl.until); }
function pollGrades(ss, session) {   // 우리 아이 학년들 (명단에서)
  var gs = [];
  ((session && session.scope) || []).forEach(function (c) { var r = mealFindPlayer(ss, parseInt(c.no, 10) || 0, String(c.name || "")); var g = r ? mealGrade(r.grade) : ""; if (g && gs.indexOf(g) === -1) gs.push(g); });
  return gs;
}
function pollFor(pl, grades) { if (!pl.grades || pl.grades === "전체") return true; var t = pl.grades.split(","); for (var i = 0; i < grades.length; i++) if (t.indexOf(grades[i]) !== -1) return true; return false; }
function readPolls(ss, session) {
  var admin = isAdminRole(session.role), now = mealNow(), cut = Utilities.formatDate(new Date(Date.now() - 45 * 864e5), "Asia/Seoul", "yyyy-MM-dd HH:mm");
  var fam = pollFamily(session), grades = admin ? [] : pollGrades(ss, session), ans = pollAnswers(ss);
  return pollList(ss).filter(function (pl) { return (pollOpen(pl, now) || (pl.until || pl.at) >= cut) && (admin || pollFor(pl, grades)); }).slice(0, 20).map(function (pl) {
    var mine = ans.filter(function (a) { return a.id === pl.id; }), cnt = pl.opts.map(function () { return 0; });
    mine.forEach(function (a) { String(a.v).split(",").filter(String).forEach(function (x) { var n = parseInt(x, 10); if (n >= 0 && n < cnt.length) cnt[n]++; }); });
    var my = fam ? mine.filter(function (a) { return a.k === fam.k; })[0] : null;
    var o = { id: pl.id, title: pl.title, desc: pl.desc, opts: pl.opts, multi: pl.multi, until: pl.until, grades: pl.grades, pub: pl.pub, by: pl.by, at: pl.at, open: pollOpen(pl, now), closed: pl.closed, n: mine.length };
    if (my) o.my = { v: my.v, memo: my.memo, who: my.who, at: my.at };
    if (admin || (pl.pub && (my || !o.open))) o.cnt = cnt;
    if (admin) o.ans = mine.map(function (a) { return { who: a.who, v: a.v, memo: a.memo, at: a.at, k: a.k }; });
    return o;
  });
}
function handlePollVote(ss, session, p) {
  var id = cleanId(p.id, 30), fam = pollFamily(session), now = mealNow(), pl = null;
  pollList(ss).forEach(function (x) { if (x.id === id) pl = x; });
  if (!pl) return json({ result: "error", message: "투표를 찾지 못했어요." });
  if (!fam) return json({ result: "error", message: "보호자로 로그인해야 투표할 수 있어요." });
  if (!pollOpen(pl, now)) return json({ result: "error", message: "마감된 투표예요." });
  if (!isAdminRole(session.role) && !pollFor(pl, pollGrades(ss, session))) return json({ result: "error", message: "우리 아이 학년 투표가 아니에요." });
  var seen = {}, v = String(p.v || "").split(",").map(function (x) { return parseInt(x, 10); })
    .filter(function (x) { if (isNaN(x) || x < 0 || x >= pl.opts.length || seen[x]) return false; seen[x] = 1; return true; }).sort(function (a, b) { return a - b; });
  if (!pl.multi) v = v.slice(0, 1);
  var vs = v.join(","), memo = cleanText(p.memo, 80);
  var sh = ensureSheet(ss, POLLR_SHEET_NAME, POLLR_HEADERS), hit = null;
  pollAnswers(ss).forEach(function (a) { if (!hit && a.id === id && a.k === fam.k) hit = a; });
  var row = [id, fam.k, fam.who, vs, memo, now];
  if (hit) writeRow(sh, hit.r, vs === "" ? ["", "", "", "", "", now] : row);   // 다 빼면 응답 취소 (빈 줄)
  else if (vs !== "") writeRow(sh, sh.getLastRow() + 1, row);
  else return json({ result: "error", message: "하나 이상 골라 주세요." });
  var poll = readPolls(ss, session).filter(function (x) { return x.id === id; })[0] || null;
  return json({ result: "success", poll: poll });
}
// POST savePoll { poll:{ id?, title, desc, opts[], multi, until, grades, pub } } · { close: id } · { reopen: id } · { del: id }
function handleSavePoll(ss, data, session) {
  var sh = ensureSheet(ss, POLL_SHEET_NAME, POLL_HEADERS), list = pollList(ss), now = mealNow();
  var who = session.role === "dev" ? "개발자" : roleName(session.role);
  var find = function (id) { id = cleanId(id, 30); var h = null; list.forEach(function (x) { if (x.id === id) h = x; }); return h; };
  if (data.close || data.reopen || data.del) {
    var h = find(data.close || data.reopen || data.del);
    if (!h) return json({ result: "error", message: "투표를 찾지 못했어요." });
    if (data.del) writeRow(sh, h.r, ["", "", "", "", "", "", "", "", who, now, ""]);
    else sh.getRange(h.r, 11).setValue(data.close ? "Y" : "");
    return json({ result: "success", id: h.id });
  }
  var pl = data.poll || {};
  var title = cleanText(pl.title, 60), desc = cleanText(pl.desc, 200);
  var opts = (Array.isArray(pl.opts) ? pl.opts : []).map(function (x) { return cleanText(x, 40); }).filter(String).slice(0, 8);
  if (!title) return json({ result: "error", message: "제목을 적어 주세요." });
  if (opts.length < 2) return json({ result: "error", message: "보기를 두 개 이상 적어 주세요." });
  var until = mealDt(pl.until);
  var gs = String(pl.grades || "전체");
  var grades = gs.indexOf("전체") !== -1 ? "전체" : gs.split(",").map(function (g) { return String(g).replace(/[^0-9]/g, ""); }).filter(function (g, i, a) { return g.length === 1 && a.indexOf(g) === i; }).join(",") || "전체";
  var hit = pl.id ? find(pl.id) : null;
  if (hit && pollAnswers(ss).some(function (a) { return a.id === hit.id; })) {   // 응답이 있으면 보기 순서가 바뀌면 안 됨 — 뒤에 더하기만
    for (var oi = 0; oi < hit.opts.length; oi++) if (opts[oi] !== hit.opts[oi]) return json({ result: "error", message: "이미 응답이 있어서 있던 보기는 고칠 수 없어요. 새 보기를 뒤에 더하는 것만 돼요." });
  }
  var id = hit ? hit.id : "P" + Utilities.formatDate(new Date(), "Asia/Seoul", "yyMMddHHmmss"), base = id, k = 0;
  while (!hit && find(id)) id = base + String.fromCharCode(97 + (k++));   // 같은 초에 두 개 만들어도 겹치지 않게
  var row = [id, title, desc, JSON.stringify(opts), pl.multi ? "Y" : "", until, grades, pl.pub ? "Y" : "", hit ? hit.by : who, hit ? hit.at : now, hit && hit.closed ? "Y" : ""];
  writeRow(sh, hit ? hit.r : sh.getLastRow() + 1, row);
  return json({ result: "success", id: id });
}

// ==========================================================
// 💰 v2.74.0: 회비 · 지출 장부 (사이트 v2.232.0, 하코 12-15 선택: 앱 개편 아이디어 8번)
//   · 돈 권한 = 총무님(general) · 대표님(super) · 개발자(dev) — 코치진(sub)도 못 봄 (하코 결정)
//   · 시트 「회비」 — 걷는 돈 한 건마다 한 줄 (ID · 항목 · 금액 · 기한 · 학년 · 메모 · 만든사람 · 만든일시)
//   · 시트 「회비납부」 — 아이 한 명 × 회비 한 건 = 한 줄 (낸금액 · 낸날 · 방법 · 면제 · 낼금액(형제 할인 등, 비우면 회비 금액) · 메모)
//   · 시트 「장부」 — 수입 · 지출 한 건마다 한 줄 (ID · 날짜 · 구분(수입/지출) · 분류 · 내용 · 금액 · 공개 · 기록자 · 기록일시)
//     잔액 = 장부 수입 + 회비 낸 돈 − 장부 지출
//   · 스크립트 속성 FEE_CFG — 입금 계좌(은행 · 번호 · 예금주) · 안내 한 줄 · 학부모에게 잔액 보이기
//   · GET fee — 돈 권한: 모든 회비 · 아이마다 납부 · 장부 전부 · 합계 / 그 밖(보호자 · 코치진): 우리 아이 회비만 + 공개 장부 + (켜면) 잔액
//   · GET feePay — 납부 표시 (돈 권한 · 잠금) / POST saveFee — 회비 · 장부 · 계좌 (돈 권한)
// ==========================================================
var FEE_SHEET_NAME = "회비";
var FEE_HEADERS = ["ID", "항목", "금액", "기한", "학년", "메모", "만든사람", "만든일시"];
var FEEP_SHEET_NAME = "회비납부";
var FEEP_HEADERS = ["회비ID", "배번", "이름", "낸금액", "낸날", "방법", "면제", "낼금액", "메모", "기록자", "수정일시"];
var BOOK_SHEET_NAME = "장부";
var BOOK_HEADERS = ["ID", "날짜", "구분", "분류", "내용", "금액", "공개", "기록자", "기록일시"];
function canMoneyRole(role) { return role === "general" || role === "super" || role === "dev"; }
function feeAmt(v) { var n = parseInt(String(v == null ? "" : v).replace(/[^0-9]/g, ""), 10); return isNaN(n) ? 0 : Math.min(n, 100000000); }
function feeCfg() { try { var c = JSON.parse(PropertiesService.getScriptProperties().getProperty("FEE_CFG") || "null"); return (c && typeof c === "object") ? c : {}; } catch (e) { return {}; } }
function feeWho(session) { return session.role === "dev" ? "개발자" : roleName(session.role); }
function feeGrades(g) {
  g = String(g || "전체");
  return g.indexOf("전체") !== -1 ? "전체" : g.split(",").map(function (x) { return String(x).replace(/[^0-9]/g, ""); }).filter(function (x, i, a) { return x.length === 1 && a.indexOf(x) === i; }).join(",") || "전체";
}
function feeCharges(ss) {
  var sh = ss.getSheetByName(FEE_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, FEE_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var id = String(v[i][0] || "").trim(); if (!id) continue;
    out.push({ r: i + 2, id: id, title: String(v[i][1] || ""), amt: feeAmt(v[i][2]), due: hwCell(v[i][3]), grades: feeGrades(v[i][4]), memo: String(v[i][5] || ""), by: String(v[i][6] || ""), at: String(v[i][7] || "") });
  }
  return out.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
}
function feePays(ss) {
  var sh = ss.getSheetByName(FEEP_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, FEEP_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var id = String(v[i][0] || "").trim(); if (!id) continue;
    out.push({ r: i + 2, id: id, no: canonNo(v[i][1], String(v[i][2] || "")), name: String(v[i][2] || ""), amt: feeAmt(v[i][3]), d: hwCell(v[i][4]), how: String(v[i][5] || ""), ex: String(v[i][6]) === "Y", owe: feeAmt(v[i][7]), memo: String(v[i][8] || ""), by: String(v[i][9] || ""), at: String(v[i][10] || "") });
  }
  return out;
}
function bookRows(ss) {
  var sh = ss.getSheetByName(BOOK_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, BOOK_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var id = String(v[i][0] || "").trim(); if (!id) continue;
    out.push({ r: i + 2, id: id, d: hwCell(v[i][1]), io: String(v[i][2]) === "수입" ? "in" : "out", cat: String(v[i][3] || ""), text: String(v[i][4] || ""), amt: feeAmt(v[i][5]), pub: String(v[i][6]) === "Y", by: String(v[i][7] || ""), at: String(v[i][8] || "") });
  }
  return out.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : (a.at < b.at ? 1 : -1); });
}
function feeTargets(ss, ch) {   // 그 회비를 낼 선수 (학년 · 숨김 · 지도자 빼고)
  var gs = ch.grades === "전체" ? null : ch.grades.split(",");
  return readRosterRaw(ss).filter(function (r) {
    if (!r.visible || /감독|코치|지도자/.test(String(r.grade || ""))) return false;
    return !gs || gs.indexOf(mealGrade(r.grade)) !== -1;
  });
}
function feeKids(ss, ch, pays) {   // 대상 선수 + 납부 줄이 있는 선수 → 아이마다 상태
  var mine = pays.filter(function (x) { return x.id === ch.id; }), out = [], seen = {};
  var put = function (no, name, pay, cur) {
    var k = rollKey(no, name); if (seen[k]) return; seen[k] = 1;
    var owe = pay && pay.owe > 0 ? pay.owe : ch.amt, paid = pay ? pay.amt : 0;
    var st = pay && pay.ex ? "ex" : paid >= owe && owe > 0 ? "ok" : paid > 0 ? "part" : "no";
    out.push({ no: no, name: name, owe: owe, amt: paid, d: pay ? pay.d : "", how: pay ? pay.how : "", ex: !!(pay && pay.ex), memo: pay ? pay.memo : "", st: st, cur: cur ? 1 : 0 });
  };
  feeTargets(ss, ch).forEach(function (r) { var pay = null; mine.forEach(function (x) { if (!pay && rollSame(x, r.no, r.name)) pay = x; }); put(r.no, r.name, pay, true); });
  mine.forEach(function (x) { if (x.amt > 0 || x.ex || x.owe > 0) put(x.no, x.name, x); });   // v2.75.0: 낼 금액만 적힌 줄(졸업생 미납)도 보임
  return out.sort(function (a, b) { return (a.no || 999) - (b.no || 999); });
}
function readFee(ss, session) {
  var full = canMoneyRole(session.role), cfg = feeCfg(), t = hwToday(), y = t.slice(0, 4);
  var charges = feeCharges(ss), pays = feePays(ss), book = bookRows(ss);
  var live = {}; charges.forEach(function (c) { live[c.id] = c; });
  var payIn = 0, duesY = 0, dues = {};
  pays.forEach(function (x) {
    if (!live[x.id] || !x.amt) return;
    payIn += x.amt; if (x.d.slice(0, 4) === y) duesY += x.amt;
    var m = (x.d || t).slice(0, 7), k = x.id + "|" + m, g = dues[k] = dues[k] || { id: x.id, title: live[x.id].title, m: m, amt: 0, n: 0, last: "" };
    g.amt += x.amt; g.n++; if ((x.d || t) > g.last) g.last = x.d || t;
  });
  var bin = 0, bout = 0, yin = 0, yout = 0;
  book.forEach(function (b) { if (b.io === "in") { bin += b.amt; if (b.d.slice(0, 4) === y) yin += b.amt; } else { bout += b.amt; if (b.d.slice(0, 4) === y) yout += b.amt; } });
  var sum = { bal: bin + payIn - bout, yIn: yin + duesY, yOut: yout, duesY: duesY };
  var pubCfg = { bank: cfg.bank || "", acct: cfg.acct || "", holder: cfg.holder || "", note: cfg.note || "", showBal: !!cfg.showBal };
  var strip = function (o) { var c = {}; for (var k in o) if (k !== "r") c[k] = o[k]; return c; };
  if (full) {
    return { result: "success", full: true, today: t, cfg: pubCfg, sum: sum,
      charges: charges.map(function (c) { var o = strip(c); o.kids = feeKids(ss, c, pays); return o; }),
      book: book.map(strip), dues: Object.keys(dues).map(function (k) { return dues[k]; }) };
  }
  // 보호자 · 코치진: 우리 아이 회비만 · 공개 장부만
  var cut = hwShift(t, -400), out = [];
  charges.forEach(function (c) {
    if (c.at.slice(0, 10) < cut && (!c.due || c.due < cut)) return;
    var ks = feeKids(ss, c, pays).filter(function (k) { return scopeHasPlayer(session, k.no, k.name) && (k.cur || scopeHasKidExact(session, k.no, k.name)); });   // v2.75.0: 명단에 없는 줄(졸업생)은 이름까지 같을 때만
    if (!ks.length) return;
    out.push({ id: c.id, title: c.title, amt: c.amt, due: c.due, memo: c.memo, kids: ks.map(function (k) { return { no: k.no, name: k.name, owe: k.owe, amt: k.amt, d: k.d, ex: k.ex, st: k.st }; }) });
  });
  var pubBook = book.filter(function (b) { return b.pub && b.d >= hwShift(t, -400); }).map(function (b) { return { d: b.d, io: b.io, cat: b.cat, text: b.text, amt: b.amt }; });
  var res = { result: "success", full: false, today: t, cfg: pubCfg, charges: out, book: pubBook };
  if (pubCfg.showBal) res.sum = sum;
  return res;
}
// GET feePay&cid=F…&no=7&name=김부캉&amt=20000&d=2026-12-15&how=계좌&ex=0&owe=&memo= · &clear=1 이면 줄을 비움(미납으로)
function handleFeePay(ss, session, p) {
  var cid = cleanId(p.cid, 30), no = Math.max(0, Math.min(999, parseInt(p.no, 10) || 0)), nm = cleanText(p.name, 20);
  if (!cid || (!no && !nm)) return json({ result: "error", message: "잘못된 요청이에요." });
  var ch = null; feeCharges(ss).forEach(function (c) { if (c.id === cid) ch = c; });
  if (!ch) return json({ result: "error", message: "회비를 찾지 못했어요. 새로 고쳐 주세요." });
  var sh = ensureSheet(ss, FEEP_SHEET_NAME, FEEP_HEADERS), hit = null;
  feePays(ss).forEach(function (x) { if (!hit && x.id === cid && rollSame(x, no, nm)) hit = x; });
  if (!hit && !mealFindPlayer(ss, no, nm)) return json({ result: "error", message: "명단에 없는 선수예요." });   // v2.75.0: 줄이 있으면(졸업생 미납) 명단에 없어도 됨
  var now = mealNow();
  if (String(p.clear) === "1") { if (hit) writeRow(sh, hit.r, ["", "", "", "", "", "", "", "", "", feeWho(session), now]); }
  else {
    var how = cleanText(p.how, 6); if (["계좌", "현금", "기타"].indexOf(how) === -1) how = "계좌";
    var ex = String(p.ex) === "1", amt = ex ? 0 : feeAmt(p.amt), d = mealYmd(p.d) || hwToday(), owe = feeAmt(p.owe);
    var row = [cid, no ? String(no) : "", nm, amt ? String(amt) : "", (amt || ex) ? d : "", amt ? how : "", ex ? "Y" : "", owe ? String(owe) : "", cleanText(p.memo, 60), feeWho(session), now];
    writeRow(sh, hit ? hit.r : sh.getLastRow() + 1, row);
  }
  var kid = feeKids(ss, ch, feePays(ss)).filter(function (k) { return rollSame(k, no, nm); })[0] || null;
  return json({ result: "success", cid: cid, kid: kid });
}
// POST saveFee { charge:{id?,title,amt,due,grades,memo} } · { delCharge:id } · { entry:{id?,d,io,cat,text,amt,pub} } · { delEntry:id } · { cfg:{bank,acct,holder,note,showBal} }
function handleSaveFee(ss, data, session) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요." });
  try {
    var now = mealNow(), who = feeWho(session);
    var newId = function (pre, list) { var id = pre + Utilities.formatDate(new Date(), "Asia/Seoul", "yyMMddHHmmss"), b = id, k = 0; while (list.some(function (x) { return x.id === id; })) id = b + String.fromCharCode(97 + (k++)); return id; };
    if (data.cfg) {
      var c = data.cfg;
      PropertiesService.getScriptProperties().setProperty("FEE_CFG", JSON.stringify({ bank: cleanText(c.bank, 20), acct: cleanText(c.acct, 30).replace(/[^0-9\- ]/g, ""), holder: cleanText(c.holder, 20), note: cleanText(c.note, 80), showBal: !!c.showBal }));
      return json({ result: "success" });
    }
    if (data.charge || data.delCharge) {
      var sh = ensureSheet(ss, FEE_SHEET_NAME, FEE_HEADERS), list = feeCharges(ss);
      var find = function (id) { id = cleanId(id, 30); var h = null; list.forEach(function (x) { if (x.id === id) h = x; }); return h; };
      if (data.delCharge) {
        var h = find(data.delCharge); if (!h) return json({ result: "error", message: "회비를 찾지 못했어요." });
        if (feePays(ss).some(function (x) { return x.id === h.id && x.amt > 0; })) return json({ result: "error", message: "이미 낸 돈이 있어서 지울 수 없어요. 납부 표시를 먼저 지워 주세요." });   // 장부 잔액이 몰래 바뀌지 않게
        writeRow(sh, h.r, ["", "", "", "", "", "", who, now]); return json({ result: "success", id: h.id }); }
      var ch = data.charge, title = cleanText(ch.title, 40), amt = feeAmt(ch.amt);
      if (!title) return json({ result: "error", message: "항목 이름을 적어 주세요." });
      if (!amt) return json({ result: "error", message: "금액을 적어 주세요." });
      var hit = ch.id ? find(ch.id) : null, id = hit ? hit.id : newId("F", list);
      writeRow(sh, hit ? hit.r : sh.getLastRow() + 1, [id, title, String(amt), mealYmd(ch.due), feeGrades(ch.grades), cleanText(ch.memo, 100), hit ? hit.by : who, hit ? hit.at : now]);
      return json({ result: "success", id: id });
    }
    if (data.entry || data.delEntry) {
      var bs = ensureSheet(ss, BOOK_SHEET_NAME, BOOK_HEADERS), bl = bookRows(ss);
      var bfind = function (id) { id = cleanId(id, 30); var h = null; bl.forEach(function (x) { if (x.id === id) h = x; }); return h; };
      if (data.delEntry) { var bh = bfind(data.delEntry); if (!bh) return json({ result: "error", message: "장부 줄을 찾지 못했어요." }); writeRow(bs, bh.r, ["", "", "", "", "", "", "", who, now]); return json({ result: "success", id: bh.id }); }
      var e = data.entry, d = mealYmd(e.d), bamt = feeAmt(e.amt), io = e.io === "in" ? "수입" : "지출", text = cleanText(e.text, 60), cat = cleanText(e.cat, 10);
      if (!d) return json({ result: "error", message: "날짜를 골라 주세요." });
      if (!bamt) return json({ result: "error", message: "금액을 적어 주세요." });
      if (!text && !cat) return json({ result: "error", message: "내용을 적어 주세요." });
      var eh = e.id ? bfind(e.id) : null, eid = eh ? eh.id : newId("B", bl);
      writeRow(bs, eh ? eh.r : bs.getLastRow() + 1, [eid, d, io, cat, text, String(bamt), e.pub ? "Y" : "", who, now]);
      return json({ result: "success", id: eid });
    }
    return json({ result: "error", message: "잘못된 요청이에요." });
  } finally { lock.releaseLock(); }
}

// ==========================================================
// 🍱 v2.50.0: 동계훈련 급식당번 (사이트 v2.162.0, 하코 11-28 A안 「공연장 좌석표」)
//   · 배식차가 오고 학부모 3팀이 배식을 도움 → 날짜마다 신청 칸 N개(기본 3) + 후보 칸(기본 1)
//   · 1팀 = 선수 1명의 학부모님 · 대상 학년만 (기본 5·4·3·2학년, 6학년 빼기)
//   · 설정은 스크립트 속성 MEAL_CFG 한 칸(JSON) → 앱을 켤 때(bootstrap) 시트를 안 읽고 같이 보냄
//   · 시트 「급식당번」 — 채운 칸마다 한 줄 (날짜 · 칸 1~N 또는 「후보」 · 배번 · 이름 · 학년 · 신청일시 · 넣은사람)
//   · 신청 · 취소는 GET (답을 읽어야 「방금 찼어요」를 알려 줌) + 스크립트 잠금으로 한 줄 세우기 → 먼저 온 신청만 들어감
//   · 신청 칸을 취소하면 그날 후보가 자동으로 그 칸에 올라감
//   · 「일정」 · 「당번」 탭은 건드리지 않음
// ==========================================================
var MEAL_SHEET_NAME = "급식당번";
var MEAL_HEADERS = ["날짜", "칸", "배번", "이름", "학년", "신청일시", "넣은사람"];
var MEAL_HOO = "후보";
function mealNow() { return Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm"); }
function mealYmd(s) { s = String(s || "").trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ""; }
function mealDt(s) { s = String(s || "").trim(); return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s) ? s : ""; }
function mealCfg() {
  try { var c = JSON.parse(PropertiesService.getScriptProperties().getProperty("MEAL_CFG") || "null"); return (c && c.start && c.end) ? c : null; } catch (e) { return null; }
}
function mealClean(d) {
  d = d || {};
  var n = function (v, lo, hi, def) { v = parseInt(v, 10); return isNaN(v) ? def : Math.max(lo, Math.min(hi, v)); };
  var start = mealYmd(d.start), end = mealYmd(d.end);
  if (!start || !end || end < start) return null;
  var grades = (Array.isArray(d.grades) ? d.grades : String(d.grades || "").split(",")).map(function (g) { return String(g).replace(/[^0-9]/g, ""); })
    .filter(function (g, i, a) { return g && g.length === 1 && a.indexOf(g) === i; });
  var off = (Array.isArray(d.off) ? d.off : []).map(mealYmd).filter(String).slice(0, 40);
  return {
    on: d.on !== false && d.on !== "false", title: cleanText(d.title, 30) || "동계훈련 급식당번",
    start: start, end: end, skipWe: d.skipWe !== false && d.skipWe !== "false", off: off,
    per: n(d.per, 1, 6, 3), hoo: n(d.hoo, 0, 2, 1), max: n(d.max, 1, 6, 2), hooMax: n(d.hooMax, 0, 6, 1), extraDays: n(d.extraDays, 0, 14, 3),
    open: mealDt(d.open), close: mealDt(d.close), gather: /^\d{1,2}:\d{2}$/.test(String(d.gather || "")) ? String(d.gather) : "",
    grades: grades.length ? grades : ["5", "4", "3", "2"], names: d.names !== false && d.names !== "false", info: cleanText(d.info, 80)
  };
}
function mealDays(c) {
  var out = [];
  if (!c) return out;
  var a = c.start.split("-").map(Number), b = c.end.split("-").map(Number);
  var d = new Date(a[0], a[1] - 1, a[2]), e = new Date(b[0], b[1] - 1, b[2]);
  for (var i = 0; d <= e && i < 92; i++) {
    var s = Utilities.formatDate(d, "Asia/Seoul", "yyyy-MM-dd"), w = d.getDay();
    if (!(c.skipWe && (w === 0 || w === 6)) && c.off.indexOf(s) === -1) out.push(s);
    d.setDate(d.getDate() + 1);
  }
  return out;
}
function mealExtraFrom(c) {   // 마감 N일 전부터 「한 번 더」 (남은 칸이 있을 때)
  if (!c || !c.close || !c.extraDays) return "";
  var p = c.close.split(/[- :]/).map(Number), d = new Date(p[0], p[1] - 1, p[2], p[3], p[4]);
  d.setDate(d.getDate() - c.extraDays);
  return Utilities.formatDate(d, "Asia/Seoul", "yyyy-MM-dd HH:mm");
}
function mealPhase(c, now) {
  if (!c || !c.on) return "off";
  if (c.open && now < c.open) return "soon";
  if (c.close && now >= c.close) return "closed";
  return "open";
}
function mealPublic(c) {   // bootstrap 에 얹는 가벼운 설정 (시트 안 읽음)
  if (!c) return null;
  var o = JSON.parse(JSON.stringify(c));
  o.extraFrom = mealExtraFrom(c);
  return o;
}
function mealRows(ss) {
  var sh = ss.getSheetByName(MEAL_SHEET_NAME);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, MEAL_HEADERS.length).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    var d = v[i][0] instanceof Date ? Utilities.formatDate(v[i][0], "Asia/Seoul", "yyyy-MM-dd") : String(v[i][0] || "").trim();
    if (!d) continue;
    out.push({ r: i + 2, d: d, s: String(v[i][1] || "").trim(), no: canonNo(v[i][2], String(v[i][3] || "")), name: String(v[i][3] || ""), g: String(v[i][4] || ""), at: String(v[i][5] || ""), by: String(v[i][6] || "") });
  }
  return out;
}
function mealBoard(ss, session, c, rows, extra) {
  var role = session && session.role, admin = isAdminRole(role), now = mealNow();
  rows = rows || mealRows(ss);
  var list = rows.map(function (x) {
    if (admin) return { d: x.d, s: x.s, no: x.no, name: x.name, g: x.g, at: x.at, by: x.by };
    var mine = scopeHasPlayer(session, x.no, x.name);
    if (c.names || mine) return { d: x.d, s: x.s, no: x.no, name: x.name, g: x.g, mine: mine };
    return { d: x.d, s: x.s, taken: true };
  });
  var out = { result: "success", cfg: mealPublic(c), days: mealDays(c), rows: list, now: now, phase: mealPhase(c, now), admin: admin, edit: canEditScheduleRole(role) };
  if (extra) for (var k in extra) out[k] = extra[k];
  return json(out);   // v2.57.1 [D3-03]: 예전엔 그냥 객체를 돌려줘서 doGet 응답이 비어 「저장하지 못했어요 · 인터넷 연결」로 보였음
}
function mealFindPlayer(ss, no, name) {
  var raw = readRosterRaw(ss);
  no = canonNo(no, name);   // 🔢 v2.80.0 (D43): 다시 로그인 전(옛 배번)이어도 찾음
  for (var i = 0; i < raw.length; i++) {
    var r = raw[i];
    if ((no > 0 && Number(r.no) > 0) ? Number(r.no) === no : (name && r.name === name)) return r;
  }
  return null;
}
function mealGrade(g) { return String(g || "").replace(/[^0-9]/g, "").slice(0, 1); }
// GET mealApply&d=2027-01-07&s=3|후보&no=30&name=김하늘 — 잠금 안에서 시트를 다시 읽고 빈 칸일 때만 씀
function handleMealApply(ss, session, p) {
  var c = mealCfg();
  if (!c) return json({ result: "error", message: "급식당번 신청이 아직 없어요." });
  var role = session.role, edit = canEditScheduleRole(role), now = mealNow(), ph = mealPhase(c, now);
  if (!edit && ph !== "open") return json({ result: "error", message: ph === "soon" ? "아직 신청 시작 전이에요." : "신청이 마감됐어요. 바꾸려면 운영진에게 말씀해 주세요." });
  var d = mealYmd(p.d), s = String(p.s || "").trim(), no = Math.max(0, Math.min(999, parseInt(p.no, 10) || 0)), nm = cleanText(p.name, 20);
  if (mealDays(c).indexOf(d) === -1) return json({ result: "error", message: "신청할 수 없는 날짜예요." });
  var isHoo = s === MEAL_HOO;
  if (isHoo ? c.hoo < 1 : !(parseInt(s, 10) >= 1 && parseInt(s, 10) <= c.per)) return json({ result: "error", message: "없는 칸이에요." });
  if (!isHoo) s = String(parseInt(s, 10));
  if (!edit && !scopeHasPlayer(session, no, nm)) return json({ result: "error", message: "우리 아이 이름으로만 신청할 수 있어요." });
  var pl = mealFindPlayer(ss, no, nm);
  if (!pl) return json({ result: "error", message: "명단에서 선수를 못 찾았어요." });
  var g = mealGrade(pl.grade);
  if (!edit && c.grades.indexOf(g) === -1) return json({ result: "error", message: c.grades.join("·") + "학년 학부모님만 신청할 수 있어요." });
  no = Number(pl.no) || 0; nm = pl.name;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json({ result: "error", message: "신청이 몰려 있어요. 잠시 후 다시 눌러 주세요." });
  try {
    var sh = ensureSheet(ss, MEAL_SHEET_NAME, MEAL_HEADERS);
    var rows = mealRows(ss), same = function (x) { return no > 0 && x.no > 0 ? x.no === no : x.name === nm; };
    var hoos = 0;   // 후보 칸 번호: 한 날에 후보가 2칸이면 「후보」 줄이 2개
    for (var i = 0; i < rows.length; i++) if (rows[i].d === d && rows[i].s === MEAL_HOO) hoos++;
    var taken = isHoo ? hoos >= c.hoo : rows.some(function (x) { return x.d === d && x.s === s; });
    if (taken) return mealBoard(ss, session, c, rows, { result: "taken", message: "방금 다른 가족이 먼저 신청했어요." });
    if (rows.some(function (x) { return x.d === d && same(x); })) return mealBoard(ss, session, c, rows, { result: "error", message: "이 날은 이미 신청했어요." });
    if (!edit) {
      var mineN = rows.filter(function (x) { return same(x) && x.s !== MEAL_HOO; }).length, hooN = rows.filter(function (x) { return same(x) && x.s === MEAL_HOO; }).length;
      var ef = mealExtraFrom(c), lim = c.max + (ef && now >= ef ? 1 : 0);
      if (isHoo && hooN >= c.hooMax) return mealBoard(ss, session, c, rows, { result: "error", message: "후보는 " + c.hooMax + "번까지예요." });
      if (!isHoo && mineN >= lim) return mealBoard(ss, session, c, rows, { result: "error", message: "신청은 " + lim + "번까지예요." + (ef && now < ef ? " 남은 칸은 " + ef.slice(5, 10).replace("-", "/") + "부터 1번 더 신청할 수 있어요." : "") });
    }
    var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
    var row = [d, s, no ? String(no) : "", nm, g, stamp, edit && !scopeHasPlayer({ role: "parent", scope: session.scope }, no, nm) ? roleName(role) : ""];
    writeRow(sh, sh.getLastRow() + 1, row);
    rows.push({ r: sh.getLastRow(), d: d, s: s, no: no, name: nm, g: g, at: stamp, by: row[6] });
    return mealBoard(ss, session, c, rows, { done: { d: d, s: s } });
  } finally { lock.releaseLock(); }
}
// GET mealCancel&d=...&s=...&no=... — 신청 칸을 비우면 그날 후보가 그 칸으로 올라감
function handleMealCancel(ss, session, p) {
  var c = mealCfg();
  if (!c) return json({ result: "error", message: "급식당번 신청이 아직 없어요." });
  var role = session.role, edit = canEditScheduleRole(role), now = mealNow();
  if (!edit && mealPhase(c, now) !== "open") return json({ result: "error", message: "마감 뒤에는 운영진에게 말씀해 주세요." });
  var d = mealYmd(p.d), s = String(p.s || "").trim(), no = Math.max(0, Math.min(999, parseInt(p.no, 10) || 0)), nm = cleanText(p.name, 20);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요. 잠시 후 다시 눌러 주세요." });
  try {
    var sh = ss.getSheetByName(MEAL_SHEET_NAME);
    var rows = sh ? mealRows(ss) : [];
    var hit = rows.filter(function (x) { return x.d === d && x.s === s && (no > 0 && x.no > 0 ? x.no === no : x.name === nm); })[0];
    if (!hit) return mealBoard(ss, session, c, rows, { result: "error", message: "이미 비어 있는 칸이에요." });
    if (!edit && !scopeHasPlayer(session, hit.no, hit.name)) return json({ result: "error", message: "우리 아이 칸만 취소할 수 있어요." });
    var up = null;
    if (s !== MEAL_HOO) {   // 후보 → 빈 신청 칸으로
      up = rows.filter(function (x) { return x.d === d && x.s === MEAL_HOO; }).sort(function (a, b) { return a.at < b.at ? -1 : 1; })[0] || null;
      if (up) sh.getRange(up.r, 2).setNumberFormat("@").setValue(s);
    }
    sh.deleteRow(hit.r);
    rows = mealRows(ss);
    return mealBoard(ss, session, c, rows, { done: { d: d, s: s, cancel: true }, promoted: up ? { d: d, s: s, no: up.no, name: up.name } : null });
  } finally { lock.releaseLock(); }
}
function handleMealCfg(ss, session, p) {
  if (!canEditScheduleRole(session && session.role)) return json({ result: "error", message: "대표님 · 총무님만 바꿀 수 있어요." });
  var d = null;
  try { d = JSON.parse(String(p.cfg || "")); } catch (e) {}
  if (p.op === "clear") { PropertiesService.getScriptProperties().deleteProperty("MEAL_CFG"); return json({ result: "success", cfg: null }); }
  var c = mealClean(d);
  if (!c) return json({ result: "error", message: "시작일 · 끝날을 확인해 주세요." });
  if (mealDays(c).length > 62) return json({ result: "error", message: "기간이 너무 길어요 (최대 62일)." });
  PropertiesService.getScriptProperties().setProperty("MEAL_CFG", JSON.stringify(c));
  return mealBoard(ss, session, c, null);
}

// ==========================================================
// 🏆 v2.55.0 [D16-01]: 게임 팀 순위 — 아홉 게임 공통 (games/rank.js)
//   · 게임이 끝날 때 한 번만 GET gameScore (답에 그 게임 순위를 실어 보냄 → 순위 보려고 다시 묻지 않음)
//   · 「게임기록」 탭 = 모든 판 한 줄씩 (지우지 않음) · 「게임순위」 탭 = 시즌 · 게임 · 모드 · 이름마다 최고 점수 한 줄 (그 자리에서 고쳐 씀)
//   · 순위 조회(gameRank)는 캐시(30분)에서 — 점수가 들어오면 잠금 안에서 캐시도 같이 고침 (시트를 다시 읽지 않음)
//   · 슈퍼관리자(대표님 · 개발자) 옵션 = 스크립트 속성: GRANK_ON(끄기) · GRANK_MASK(이름 가림) · GRANK_SEASON(시즌 = 기록 초기화) · GRANK_HIDE(숨긴 이름) · GRANK_CALC(전체 순위 방식)
//     속성이 없으면: 켜짐 · 이름 공개 · 시즌 1 · 숨긴 이름 없음 · 등수 점수(pts)
//   · 이름은 사이트가 로그인한 선수 이름을 기본으로 채우고 바꿀 수 있음 (학부모 · 선수 구분 불가) → 「로그인」 칸에 로그인한 사람 이름을 같이 적어 관리자가 확인
// ==========================================================
var GR_LOG = "게임기록", GR_LOG_HEAD = ["일시", "시즌", "게임", "모드", "이름", "점수", "로그인", "기기"];
var GR_BEST = "게임순위", GR_BEST_HEAD = ["시즌", "게임", "모드", "이름", "최고점수", "기록일", "판수"];
var GR_GAMES = ["runner", "homerun", "crossing", "blocks", "bubble", "dash", "brick", "catch", "steal", "quiz", "sign", "pento", "numbase", "basepath", "sumball", "hr3d", "count", "defense", "pixel", "basket", "dstep", "zone9", "stepswing", "glove", "teamdef", "owner", "readpitch", "roll", "doodle", "spot", "dungeon", "relay"];   // v2.57.0 [D25-02] quiz · sign, v2.59.0 [D31-01] pento 싹쓸이 펜토미노, v2.61.0 [D35-02] 퍼즐 3종 numbase · basepath · sumball · [D35-01] hr3d 홈런 더비 3D, v2.63.0 [D39-02] count 볼카운트 지킴이, v2.64.0 [D39-03] defense 수비 판단왕 · pixel 픽셀 그림 퍼즐 · basket 공 바구니 정리, v2.65.0 [D41] dstep 다이아몬드 스텝 · zone9 스윙 존 9 · stepswing 스텝 & 스윙, v2.66.0 [D42] glove 글러브 서바이벌 · teamdef 내 자리 지키기, v2.67.0 [D43] owner 꼬마 구단주 · readpitch 노림수 대결, v2.68.0 [D44] roll 데굴데굴 미트 · doodle 그림 사인 맞히기, v2.69.0 [D45] spot 틀린 그림 찾기, v2.83.0 [D58] dungeon 주루 던전 · relay 릴레이 송구
var GR_MAX = 99999999, GR_TOP = 30, GR_TTL = 1800, GR_KEY = "C_GRANK";
function grProps() { return PropertiesService.getScriptProperties(); }
function grCfg() {
  var pr = grProps().getProperties(), hide = [];
  try { hide = JSON.parse(pr.GRANK_HIDE || "[]"); } catch (e) {}
  return { on: pr.GRANK_ON !== "false", mask: pr.GRANK_MASK === "true", season: String(pr.GRANK_SEASON || "1"), hide: Array.isArray(hide) ? hide : [], calc: /^(pts|medal|pct)$/.test(pr.GRANK_CALC || "") ? pr.GRANK_CALC : "pts" };
}
function grIsSuper(session) { return !!session && (session.role === "super" || session.role === "dev"); }
// 이름: 한글 · 영문 · 숫자 · 띄어쓰기만 (이모지 · 기호 빼고) 1~8글자
function grName(v) { return String(v == null ? "" : v).replace(/[^가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 ]/g, "").replace(/\s+/g, " ").trim().substring(0, 8); }
function grMode(v) { return String(v == null ? "" : v).replace(/[^A-Za-z0-9_\-]/g, "").substring(0, 40) || "main"; }
function grMaskName(n) { n = String(n || ""); if (n.length <= 1) return n; if (n.length === 2) return n.charAt(0) + "*"; return n.charAt(0) + new Array(n.length - 1).join("*") + n.charAt(n.length - 1); }
function grSheet(ss, name, head) {
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold"); sh.setFrozenRows(1); }
  return sh;
}
// 이번 시즌 최고 기록 전부 { season, rows: [{g, m, n, s, d, k, r}] } — r = 「게임순위」 탭 줄 번호
function grBoard(ss, cfg) {
  var b = cacheGetBig(GR_KEY);
  if (b && b.season === cfg.season && Array.isArray(b.rows)) return b;
  var sh = ss.getSheetByName(GR_BEST), rows = [];
  if (sh && sh.getLastRow() > 1) {
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, GR_BEST_HEAD.length).getValues();
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][0]) !== cfg.season) continue;
      var d = v[i][5]; if (d && typeof d.getFullYear === "function") d = Utilities.formatDate(d, "Asia/Seoul", "yyyy-MM-dd");
      rows.push({ g: String(v[i][1]), m: String(v[i][2]), n: String(v[i][3]), s: Number(v[i][4]) || 0, d: String(d || ""), k: Number(v[i][6]) || 0, r: i + 2 });
    }
  }
  b = { season: cfg.season, rows: rows };
  cachePutBig(GR_KEY, b, GR_TTL);
  return b;
}
function grDrop() { try { var c = sessionCache(), n = Number(c.get(GR_KEY + "_n") || 0), ks = [GR_KEY + "_n"]; for (var i = 0; i < n; i++) ks.push(GR_KEY + "_" + i); c.removeAll(ks); } catch (e) {} }
// 한 게임 · 모드 순위 (점수 높은 순, 같은 점수는 같은 등수)
function grList(board, cfg, g, m) {
  var hide = {}; cfg.hide.forEach(function (x) { hide[x] = 1; });
  var a = board.rows.filter(function (x) { return x.g === g && x.m === m && !hide[x.n] && x.s > 0; })
    .sort(function (x, y) { return y.s - x.s || (x.d < y.d ? -1 : 1); });
  var rk = 0, prev = null;
  a.forEach(function (x, i) { if (x.s !== prev) { rk = i + 1; prev = x.s; } x.rk = rk; });
  return a;
}
function grOut(list, cfg, me, admin, limit) {
  return list.slice(0, limit || GR_TOP).map(function (x) {
    var o = { r: x.rk, n: (cfg.mask && !admin && x.n !== me) ? grMaskName(x.n) : x.n, s: x.s, d: x.d, k: x.k };
    if (me && x.n === me) o.me = 1;
    return o;
  });
}
function grMine(list, me) {
  if (!me) return null;
  for (var i = 0; i < list.length; i++) if (list[i].n === me) return { r: list[i].rk, s: list[i].s, of: list.length };
  return { r: 0, s: 0, of: list.length };
}
// 전체 순위 — 게임마다(모드 중 가장 좋은 것) 점수를 매겨 아홉 게임 합
//   pts: 1위 10점 … 10위 1점 · medal: 금 · 은 · 동 개수 순 · pct: 그 게임 1등 점수를 100으로 놓고 내 점수 비율
function grOverall(board, cfg, me, admin) {
  var modes = {}; board.rows.forEach(function (x) { modes[x.g + "|" + x.m] = [x.g, x.m]; });
  var per = {};   // 이름 → { 게임: 점수 }
  Object.keys(modes).forEach(function (k) {
    var g = modes[k][0], list = grList(board, cfg, g, modes[k][1]), top = list.length ? list[0].s : 0;
    list.forEach(function (x) {
      var v = cfg.calc === "pct" ? (top ? Math.round(x.s / top * 100) : 0) : cfg.calc === "medal" ? (x.rk <= 3 ? 4 - x.rk : 0) : Math.max(0, 11 - x.rk);
      var p = per[x.n] || (per[x.n] = {});
      if (!p[g] || v > p[g]) p[g] = v;
    });
  });
  var a = Object.keys(per).map(function (n) {
    var gs = per[n], t = 0, md = [0, 0, 0], cnt = 0;
    Object.keys(gs).forEach(function (g) { t += gs[g]; cnt++; if (cfg.calc === "medal" && gs[g]) md[3 - gs[g]]++; });
    return { n: n, t: t, md: md, c: cnt, gs: gs };
  });
  var key = function (x) { return cfg.calc === "medal" ? x.md[0] * 1e6 + x.md[1] * 1e3 + x.md[2] : x.t; };
  a = a.filter(function (x) { return key(x) > 0; }).sort(function (x, y) { return key(y) - key(x) || y.c - x.c; });
  var rk = 0, prev = null;
  a.forEach(function (x, i) { var kv = key(x); if (kv !== prev) { rk = i + 1; prev = kv; } x.rk = rk; });
  var mine = null;
  if (me) a.forEach(function (x) { if (x.n === me) mine = { r: x.rk, t: x.t, md: x.md, of: a.length }; });
  return { calc: cfg.calc, top: a.slice(0, GR_TOP).map(function (x) {
    var o = { r: x.rk, n: (cfg.mask && !admin && x.n !== me) ? grMaskName(x.n) : x.n, t: x.t, c: x.c, gs: x.gs };
    if (cfg.calc === "medal") o.md = x.md;
    if (me && x.n === me) o.me = 1;
    return o;
  }), my: mine, total: a.length };
}
function grCfgOut(cfg, admin) {
  var o = { on: cfg.on, mask: cfg.mask, season: cfg.season, calc: cfg.calc };
  if (admin) o.hide = cfg.hide;
  return o;
}
// GET gameRank&g=brick&m=a&me=김OO · g=all → 전체 순위 · g=modes → 이 게임에 기록이 있는 모드 목록
function handleGameRank(ss, session, p) {
  var cfg = grCfg(), admin = grIsSuper(session), me = grName(p.me);
  var out = { result: "success", cfg: grCfgOut(cfg, admin), admin: admin };
  if (!cfg.on && !admin) return json(out);
  var board = grBoard(ss, cfg), g = String(p.g || "");
  if (g === "all") { out.all = grOverall(board, cfg, me, admin); return json(out); }
  if (GR_GAMES.indexOf(g) < 0) return json({ result: "error", message: "게임 이름이 없어요." });
  var m = grMode(p.m), list = grList(board, cfg, g, m);
  out.g = g; out.m = m; out.top = grOut(list, cfg, me, admin); out.my = grMine(list, me); out.total = list.length;
  var ms = {}; board.rows.forEach(function (x) { if (x.g === g) ms[x.m] = 1; }); out.modes = Object.keys(ms);
  return json(out);
}
// GET gameScore&g=brick&m=a&n=김OO&s=12345&cid=DEV-XXXX (+ q=[[g,m,n,s,t], …] 못 보낸 기록 최대 5개)
function handleGameScore(ss, session, p) {
  var cfg = grCfg();
  if (!cfg.on) return json({ result: "success", cfg: grCfgOut(cfg, false), off: true });
  if (!rateOk("gs_" + String(p.token || "").substring(0, 12), 40, 600)) return json({ result: "error", message: "잠시 후 다시 보내 주세요." });
  // v2.61.0 [D35-01]: 사이트에 새 게임이 먼저 올라오고 서버가 아직 모르면 newGame 표시 → 사이트가 기록을 모아 두었다가 다음에 같이 보냄 (예전엔 그냥 버려짐)
  if (GR_GAMES.indexOf(String(p.g || "")) < 0) return json({ result: "error", message: "게임 이름이 없어요.", newGame: true });
  var items = [];
  var one = function (g, m, n, s, t) {
    g = String(g || ""); m = grMode(m); n = grName(n); s = Math.floor(Number(s) || 0);
    if (GR_GAMES.indexOf(g) < 0 || !n || s <= 0 || s > GR_MAX) return;
    var at = Number(t) || Date.now(); if (at > Date.now() + 60000 || at < Date.now() - 7 * 86400000) at = Date.now();
    items.push({ g: g, m: m, n: n, s: s, at: at });
  };
  one(p.g, p.m, p.n, p.s, 0);
  try { var q = JSON.parse(String(p.q || "[]")); if (Array.isArray(q)) q.slice(0, 5).forEach(function (x) { if (Array.isArray(x)) one(x[0], x[1], x[2], x[3], x[4]); }); } catch (e) {}
  if (!items.length) return json({ result: "error", message: "기록이 올바르지 않아요." });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json({ result: "error", message: "서버가 바빠요." });
  try {
    var who = cleanText((session.name || "") + " " + roleName(session.role), 40), cid = cleanText(p.cid, 20);
    var log = grSheet(ss, GR_LOG, GR_LOG_HEAD), best = grSheet(ss, GR_BEST, GR_BEST_HEAD);
    var board = grBoard(ss, cfg), lr = [];
    items.forEach(function (it) {
      var day = Utilities.formatDate(new Date(it.at), "Asia/Seoul", "yyyy-MM-dd");
      lr.push([Utilities.formatDate(new Date(it.at), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss"), cfg.season, it.g, it.m, it.n, it.s, who, cid]);
      var hit = null;
      for (var i = 0; i < board.rows.length; i++) { var x = board.rows[i]; if (x.g === it.g && x.m === it.m && x.n === it.n) { hit = x; break; } }
      if (hit) {
        hit.k++;
        if (it.s > hit.s) { hit.s = it.s; hit.d = day; it.nb = 1; }
        best.getRange(hit.r, 5, 1, 3).setValues([[hit.s, hit.d, hit.k]]);
      } else {
        var r = best.getLastRow() + 1;
        best.getRange(r, 1, 1, 4).setNumberFormat("@"); best.getRange(r, 6).setNumberFormat("@");
        best.getRange(r, 1, 1, GR_BEST_HEAD.length).setValues([[cfg.season, it.g, it.m, it.n, it.s, day, 1]]);
        board.rows.push({ g: it.g, m: it.m, n: it.n, s: it.s, d: day, k: 1, r: r }); it.nb = 1;
      }
    });
    log.getRange(log.getLastRow() + 1, 1, lr.length, GR_LOG_HEAD.length).setValues(lr);
    cachePutBig(GR_KEY, board, GR_TTL);
    var f = items[0], list = grList(board, cfg, f.g, f.m), hidden = cfg.hide.indexOf(f.n) >= 0;
    return json({ result: "success", cfg: grCfgOut(cfg, false), g: f.g, m: f.m, saved: items.length, nb: !!f.nb, hidden: hidden,
      top: grOut(list, cfg, f.n, grIsSuper(session)), my: hidden ? null : grMine(list, f.n), total: list.length });
  } finally { lock.releaseLock(); }
}
// GET gameRankCfg&op=on|off|mask|unmask|season|hide|unhide|calc&v=… — 대표님 · 개발자만
function handleGameRankCfg(ss, session, p) {
  if (!grIsSuper(session)) return json({ result: "error", message: "대표님 · 개발자만 바꿀 수 있어요." });
  var pr = grProps(), cfg = grCfg(), op = String(p.op || ""), v = grName(p.v);
  if (op === "on") pr.deleteProperty("GRANK_ON");
  else if (op === "off") pr.setProperty("GRANK_ON", "false");
  else if (op === "mask") pr.setProperty("GRANK_MASK", "true");
  else if (op === "unmask") pr.deleteProperty("GRANK_MASK");
  else if (op === "season") { pr.setProperty("GRANK_SEASON", String((parseInt(cfg.season, 10) || 1) + 1)); grDrop(); }   // 기록은 시트에 남고 순위만 새로 시작
  else if (op === "calc" && /^(pts|medal|pct)$/.test(String(p.v))) pr.setProperty("GRANK_CALC", String(p.v));
  else if ((op === "hide" || op === "unhide") && v) {
    var h = cfg.hide.filter(function (x) { return x !== v; });
    if (op === "hide") h.push(v);
    pr.setProperty("GRANK_HIDE", JSON.stringify(h.slice(-200)));
  } else return json({ result: "error", message: "모르는 설정이에요." });
  return json({ result: "success", cfg: grCfgOut(grCfg(), true) });
}
