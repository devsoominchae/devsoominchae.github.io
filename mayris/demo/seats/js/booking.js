// 좌석 예약과 취소 흐름
// 예약: 요청 → 바로 '확인 중' 표시 → 뒤에서 룸 수락 확인
async function reserve(seat) {
  if (state.pending) return;
  const date = state.date, changed = !!myNow();
  const done = changed ? `예약이 변경되었습니다 (${seat})` : `예약이 완료되었습니다 (${seat})`;
  state.pending = { seat, date, slot: state.slot };
  render();
  let msg = done;
  try {
    const b = await book(seat);
    if (b) { // 데모 모드는 확인 절차 없음
      await confirmBooking(b);
      state.mine = state.mine.filter(m => !(b.old && m.id === b.old.id) && m.id !== b.id).concat({ id: b.id, seat, s: b.s, e: b.e });
      track('reservation', { s: seat, d: date, eid: b.id });
    }
    if (state.sel === seat) state.sel = null;
  } catch (e) { msg = e.message }
  invalidateCache();
  await refresh();
  state.pending = null;
  toast(msg);
  refreshLater();
}
// 취소: 바로 '취소 중' 표시 → 삭제 → 다시 조회
async function cancelBooking(m) {
  if (state.pending || !m) return;
  state.pending = { cancel: true, seat: m.seat, date: state.date };
  render();
  let msg = '예약을 취소했어요';
  try {
    await cancel(m);
    state.mine = state.mine.filter(x => x.id !== m.id);
    state.flexMine = state.flexMine.filter(x => x.id !== m.id);
    state.flexSel = null;
    if (state.sel === m.seat) state.sel = null;
  } catch (e) { msg = e.message }
  invalidateCache();
  await refresh();
  state.pending = null;
  toast(msg);
  refreshLater();
}
