// 외부 인력용 예약
// ---------- 외부 인력용 예약 ----------
// 룸이 제목을 예약자 이름으로 바꾸므로, 장소에 'External (만든 사람)'을 적어 다른 사람이 알아볼 수 있게 함
const EXT = 'External', EXT_LOC = /^External \(([\w.+'-]+@example\.com)\)/i;
const EXT_DAYS = 14, EXT_SEATS = 3; // 오늘부터 최대 2주, 1인당 3석
const isExtEvent = e => /^External /.test(e.subject || '');
const extMax = () => fmt(new Date(Date.now() + (EXT_DAYS - 1) * 864e5));
function weekdays(from, to) {
  const out = [];
  for (let d = from; d <= to; d = nextDay(d)) if (new Date(d + 'T00:00:00').getDay() % 6) out.push(d);
  return out;
}
const md = d => d.slice(5, 10).replace('-', '/');
async function reserveExt(seat, end) {
  if (state.pending) return;
  const room = state.rooms.find(r => r.id === seat), date = state.date, me = account && account.username;
  if (!room || !me) return;
  if (!end || end < date || end > extMax()) return toast('종료일은 ' + md(date) + '–' + md(extMax()) + ' 사이로 골라 주세요');
  const seats = new Set(state.myExt.map(m => m.seat).concat(seat));
  if (seats.size > EXT_SEATS) return toast('외부 인력용은 1인당 ' + EXT_SEATS + '석까지예요');
  state.pending = { seat, date, time: '외부 인력용 ' + md(date) + '–' + md(end) };
  state.extFor = null;
  render();
  const days = weekdays(date, end), failed = [];
  let next = 0, done = 0;
  const one = async d => {
    const s = d + 'T00:00:00', e = nextDay(d) + 'T00:00:00';
    const ev = await g('/me/events', {
      method: 'POST', body: JSON.stringify({
        subject: EXT + ' ' + seat, isAllDay: true, start: { dateTime: s, timeZone: CFG.timeZone }, end: { dateTime: e, timeZone: CFG.timeZone },
        location: { displayName: EXT + ' (' + me + ')' },
        attendees: [{ type: 'resource', emailAddress: { address: room.emailAddress, name: room.displayName } }]
      })
    });
    await confirmBooking({ id: ev.id, seat, room, flex: true }); // 거절되면 삭제 후 오류
    await g('/me/events/' + ev.id, { method: 'PATCH', body: JSON.stringify({ showAs: 'free' }) }).catch(e => console.warn('약속 없음 설정 실패:', e));
    state.myExt = state.myExt.concat({ id: ev.id, seat, s, e });
    done++;
  };
  // 동시에 2일씩 (Outlook 사서함 동시 요청 제한)
  await Promise.all([0, 1].map(async () => { while (next < days.length) { const d = days[next++]; try { await one(d) } catch (err) { console.warn(d, err); failed.push(d) } } }));
  const msg = `외부 인력용 예약 ${done}일 완료` + (failed.length ? ` · 실패: ${failed.sort().map(md).join(', ')}` : '');
  invalidateCache();
  await refresh();
  state.pending = null;
  toast(msg);
  refreshLater();
}
async function cancelExt(list) {
  if (state.pending || !list.length) return;
  state.pending = { cancel: true, seat: list[0].seat, date: state.date };
  render();
  let msg = `외부 인력용 예약 ${list.length}일을 해제했어요`;
  try {
    for (const m of list) { await cancel(m); state.myExt = state.myExt.filter(x => x.id !== m.id) }
  } catch (e) { msg = e.message }
  invalidateCache();
  await refresh();
  state.pending = null;
  toast(msg);
  refreshLater();
}
// 종료일 고르기: 위쪽 날짜 버튼과 같은 모양, 포함되는 날이 모두 칠해짐
function extForm(sel) {
  const end = state.extEnd || state.date;
  const btns = weekdays(state.date, extMax()).map(d => `<button class="xday ${d <= end ? 'on' : ''}" data-end="${d}">${Number(d.slice(5, 7))}/${Number(d.slice(8))}<small>${wd[new Date(d + 'T00:00:00').getDay()]}</small></button>`).join('');
  const n = weekdays(state.date, end).length;
  const range = md(state.date) + (end === state.date ? '' : '–' + md(end));
  return `<h2>${esc(sel)} · 외부 인력용</h2><p>마지막 날을 누르세요 (평일만 예약)</p><div class="xdays">${btns}</div><div class="row"><button class="sub" id="extBack">뒤로</button><button class="main" id="extBook">${range} · ${n}일 예약</button></div>`;
}
// 외부 인력용 자리: 만든 사람은 해제, 다른 사람은 해제 요청 메일
function extSheet(sel) {
  const w = win(), here = state.myExt.filter(m => m.seat === sel).sort((a, b) => a.s.localeCompare(b.s));
  const today = here.find(m => overlap(w, m)), owner = state.ext[sel];
  const isOwner = !PREVIEW && (!!today || (!!account && String(account.username).toLowerCase() === owner.toLowerCase()));
  let h = `<h2>${esc(sel)}</h2><p>${md(state.date)} · 외부 인력용 예약 (External) · ${isOwner ? '내가 만든 예약' : '만든 사람: ' + esc(owner)}</p><div class="row"><button class="sub" id="close">닫기</button>`;
  if (isOwner) {
    const rest = here.filter(m => m.s.slice(0, 10) >= state.date);
    h += `<button class="main danger" id="extCancel" ${today ? '' : 'disabled'}>이 날 해제</button>`;
    if (rest.length > 1) h += `<button class="main danger" id="extCancelAll">이후 ${rest.length}일 모두 해제</button>`;
  } else {
    const url = 'mailto:' + owner + '?subject=' + encodeURIComponent('외부 인력용 예약 해제 요청') + '&body=' + encodeURIComponent('날짜: ' + state.date + '\n자리: ' + sel);
    h += `<a class="main mail" href="${esc(url)}">해제 요청하기</a>`;
  }
  return h + '</div>';
}
