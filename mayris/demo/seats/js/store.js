// 화면 상태와 캐시
// ---------- 데이터 ----------
const state = { date: fmt(new Date()), slot: 'all', sel: null, q: '', filter: 'all', zoom: (innerWidth > 700 ? 1 : 2.2), rooms: [], byEmail: {}, busy: {}, mine: [], loading: true, err: null, toast: null, pending: null, mineLoaded: false, busyKnown: false, names: {}, flexItems: [], flexMine: [], flexSel: null, ext: {}, myExt: [], extFor: null, extEnd: '' };
// 좌석 현황은 하루치(09–18)를 받아 1분간, 내 일정은 5분간 재사용
const DAY_TTL = 60e3, MINE_TTL = 5 * 60e3;
let dayCache = {}, mineAt = 0;
// 이름 검색용: 화면에 보이는 모든 날짜의 예약 (메모리에만 보관)
let range = null, rangeBusy = false, cacheGen = 0;
const invalidateCache = () => { dayCache = {}; mineAt = 0; range = null; cacheGen++ };
const stored = key => { try { return JSON.parse(localStorage.getItem(key) || 'null') } catch (_) { return null } };
const store = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch (_) { } };
function applyDay(items) {
  const w = win();
  state.busy = Object.fromEntries(Object.entries(items).filter(([, list]) => list.some(it => overlap(w, it))).map(([id]) => [id, true]));
  state.names = Object.fromEntries(Object.entries(items).map(([id, list]) => [id, [...new Set(list.filter(it => overlap(w, it)).map(it => it.n).filter(Boolean))].join(', ')]));
  state.ext = Object.fromEntries(Object.entries(items).map(([id, list]) => [id, (list.find(it => it.x && overlap(w, it)) || {}).x]).filter(([, x]) => x));
  Object.keys(state.ext).forEach(id => state.names[id] = EXT);
  if (FLEX) state.flexItems = items[FLEX.id] || [];
  state.busyKnown = true;
}
// 조회 전에 저장해 둔 값을 먼저 표시. 없으면 '확인 중' (다른 날짜의 상태를 보여주지 않음)
function applyStatusCache() {
  if (!state.mineLoaded) state.mine = PREVIEW ? [] : stored('seatMine') || [];
  const items = (dayCache[state.date] || {}).items || stored('seatDay:' + state.date);
  if (items) return applyDay(items);
  state.busy = {};
  state.names = {};
  state.ext = {};
  state.flexItems = [];
  state.busyKnown = false;
}
const win = () => { const s = SLOTS[state.slot]; return { s: state.date + 'T' + s.s + ':00', e: state.date + 'T' + s.e + ':00' } };
const overlap = (a, b) => a.s < b.e && b.s < a.e;
