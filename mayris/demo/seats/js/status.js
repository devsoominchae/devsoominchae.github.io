// 새로고침, 좌석 상태, 날짜별 검색 조회
// ---------- UI ----------
let toastTimer;
function toast(t) { clearTimeout(toastTimer); state.toast = t; render(); toastTimer = setTimeout(() => { state.toast = null; render() }, 3200) }
// 새 조회를 시작하면 이전 조회는 중단하고 결과를 버림
let statusAbort;
async function loadLatestStatus() {
  if (statusAbort) statusAbort.abort();
  const ctl = statusAbort = new AbortController();
  applyStatusCache();
  state.loading = true;
  render();
  try { await loadStatus(ctl.signal) }
  catch (e) {
    if (ctl !== statusAbort) return;
    ctl.abort(); // 병렬로 남은 호출 중단
    state.loading = false;
    throw e;
  }
  if (ctl !== statusAbort) return;
  state.loading = false;
  render();
}
async function refresh() {
  try { await loadLatestStatus() }
  catch (e) { if (!isInternalOutlookLimitError(e)) state.err = e.message; render() }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function seatState(id) {
  const has = state.rooms.some(r => r.id === id);
  if (!has) return 'na';
  const m = myNow();
  if (m && m.seat === id) return 'mine';
  if (state.loading && !state.busyKnown) return 'loading';
  return state.busy[id] ? 'taken' : 'free';
}
// 화면에 보이는 날짜: 오늘부터 10일 중 평일
function visibleDays() {
  const days = []; for (let i = 0; i < 10; i++) { const d = new Date(); d.setDate(d.getDate() + i); if (d.getDay() % 6 == 0) continue; days.push([fmt(d), d, i]) }
  return days;
}
// 이름을 검색 중이면 보이는 날짜 전체를 한 번에 조회 (1분간 재사용, 실패해도 1분 뒤에 재시도)
async function ensureRange() {
  // 데모: 보이는 날짜 전체의 가상 예약을 바로 만들어 다른 날짜도 검색되게 함
  if (DEMO && nameKey(state.q).length >= 2 && !(range && Date.now() - range.t < DAY_TTL)) {
    const items = {};
    visibleDays().forEach(([k]) => Object.entries(demoDay(k)).forEach(([id, list]) => (items[id] = items[id] || []).push(...list)));
    range = { t: Date.now(), items };
    return render();
  }
  if (DEMO || LINK || rangeBusy || state.loading || !state.rooms.length || nameKey(state.q).length < 2) return;
  if (range && Date.now() - range.t < DAY_TTL) return;
  rangeBusy = true;
  const gen = cacheGen, days = visibleDays(), res = [];
  let items = null;
  try {
    // 하루치 조회와 겹칠 수 있어 한 번에 하나씩 호출
    for (const c of scheduleChunks()) res.push(await fetchSchedule(days[0][0], days[days.length - 1][0], c));
    items = toItems(res);
  } catch (e) { console.warn('다른 날짜 검색 실패:', e) }
  rangeBusy = false;
  if (gen === cacheGen) {
    range = { t: Date.now(), items };
    if (items) cacheDays(range, days);
  }
  render();
}
// 한 번에 받은 결과를 날짜별 캐시에도 넣어, 날짜를 누르면 다시 조회하지 않고 바로 표시
function cacheDays({ t, items }, days) {
  days.forEach(([k]) => {
    const day = { s: k + 'T' + SLOTS.all.s + ':00', e: k + 'T' + SLOTS.all.e + ':00' };
    dayCache[k] = { t, items: Object.fromEntries(Object.entries(items).map(([id, list]) => [id, list.filter(it => overlap(day, it))])) };
  });
}
// 검색한 사람의 예약이 있는 날짜
function foundDates() {
  const out = new Set(), has = nameMatcher();
  if (!has) return out;
  if (nameHits().length) out.add(state.date);
  if (!range || !range.items) return out;
  const lists = SEATS.map(s => range.items[s.id]).concat(FLEX ? [range.items[FLEX.id]] : []);
  const hits = lists.flatMap(list => (list || []).filter(it => has(it.n)));
  const slot = SLOTS[state.slot];
  visibleDays().forEach(([k]) => {
    if (k === state.date) return; // 선택한 날짜는 지도에 표시된 최신 값 기준
    const w = { s: k + 'T' + slot.s + ':00', e: k + 'T' + slot.e + ':00' };
    if (hits.some(it => overlap(w, it))) out.add(k);
  });
  return out;
}
