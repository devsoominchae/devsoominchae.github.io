// Flex Room 예약
async function reserveFlex() {
  const sel = state.flexSel;
  if (state.pending || !sel || sel.mine) return;
  const date = state.date, from = FLEX_SLOTS[sel.from].from, to = FLEX_SLOTS[sel.to].to;
  const s = date + 'T' + from + ':00', e = date + 'T' + to + ':00';
  state.pending = { seat: FLEX.id, date, time: from + '–' + to };
  state.flexSel = null;
  render();
  let msg = `예약이 완료되었습니다 (Flex Room ${from}–${to})`;
  try {
    const ev = await g('/me/events', {
      method: 'POST', body: JSON.stringify({
        subject: 'Flex Room ' + FLEX.id, showAs: 'busy', start: { dateTime: s, timeZone: CFG.timeZone }, end: { dateTime: e, timeZone: CFG.timeZone },
        location: { displayName: FLEX.displayName, locationEmailAddress: FLEX.email },
        attendees: [{ type: 'resource', emailAddress: { address: FLEX.email, name: FLEX.displayName } }]
      })
    });
    await confirmBooking({ id: ev.id, seat: FLEX.id, room: FLEX, flex: true });
    state.flexMine = state.flexMine.concat({ id: ev.id, seat: FLEX.id, s, e });
  } catch (err) { msg = err.message }
  invalidateCache();
  await refresh();
  state.pending = null;
  toast(msg);
  refreshLater();
}
// 룸 캘린더 반영이 늦을 수 있어 예약·취소 5초 뒤 한 번 더 조회
let laterTimer;
function refreshLater() {
  clearTimeout(laterTimer);
  laterTimer = setTimeout(() => { if (!state.pending) { invalidateCache(); refresh() } }, 5000);
}
