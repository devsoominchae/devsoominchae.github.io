// Outlook 좌석 조회, 예약, 취소
async function loadRooms() {
  if (DEMO) {
    state.rooms = SEATS.filter((s, i) => i % 11 !== 5).map(s => ({ id: s.id, displayName: 'Seat ' + s.id, emailAddress: 'demo-' + s.id.toLowerCase() + '@x' }));
  } else if (CFG.seats && CFG.seats.length) {
    state.rooms = CFG.seats.map(id => ({ id, displayName: CFG.displayFormat.replace('{id}', id), emailAddress: CFG.emailFormat.replace('{id}', id) }));
  } else {
    const lists = await gAll('/places/microsoft.graph.roomlist');
    const L = lists.find(l => (l.displayName || '').toLowerCase().includes(CFG.roomListName.toLowerCase()));
    if (!L) throw new Error('룸 목록 "' + CFG.roomListName + '"을 찾지 못했습니다. 보이는 목록: ' + lists.map(l => l.displayName).join(', '));
    const rooms = await gAll('/places/' + encodeURIComponent(L.emailAddress) + '/microsoft.graph.roomlist/rooms');
    state.rooms = rooms.map(r => ({ ...r, id: seatId(r) || r.displayName }));
  }
  state.byEmail = Object.fromEntries(state.rooms.map(r => [(r.emailAddress || '').toLowerCase(), r]));
}
// getSchedule 응답 시각을 설정 시간대(서울) 문자열로 통일
const localTime = t => t.timeZone === 'UTC' ? new Date(Date.parse(t.dateTime.slice(0, 19) + 'Z') + 9 * 36e5).toISOString().slice(0, 19) : t.dateTime.slice(0, 19);
async function fetchSchedule(from, to, chunk, signal) {
  return g('/me/calendar/getSchedule', { signal, method: 'POST', body: JSON.stringify({ schedules: chunk, startTime: { dateTime: from + 'T' + SLOTS.all.s + ':00', timeZone: CFG.timeZone }, endTime: { dateTime: to + 'T' + SLOTS.all.e + ':00', timeZone: CFG.timeZone }, availabilityViewInterval: 30 }) });
}
// getSchedule 대상(좌석 + Flex Room)을 20개씩 나눔
function scheduleChunks() {
  const emails = state.rooms.map(r => r.emailAddress).filter(Boolean).concat(FLEX ? [FLEX.email] : []);
  const out = [];
  for (let i = 0; i < emails.length; i += 20) out.push(emails.slice(i, i + 20));
  return out;
}
function toItems(res) {
  const items = {};
  res.forEach(r => (r.value || []).forEach(s => {
    const email = (s.scheduleId || '').toLowerCase();
    const room = FLEX && email === FLEX.email ? FLEX : state.byEmail[email]; if (!room) return;
    items[room.id] = (s.scheduleItems || []).filter(it => it.status !== 'free').map(it => {
      const x = EXT_LOC.exec(it.location || '');
      return { s: localTime(it.start), e: localTime(it.end), n: x ? EXT : it.isPrivate ? '' : (it.subject || ''), x: x ? x[1] : undefined };
    });
  }));
  return items;
}
async function fetchMine(signal) {
  const a = fmt(new Date()) + 'T00:00:00', b = fmt(new Date(Date.now() + 14 * 864e5)) + 'T23:59:59';
  const ev = await gAll('/me/calendarView?startDateTime=' + a + '&endDateTime=' + b + '&$select=id,subject,start,end,attendees,location&$top=100', { signal });
  const mine = [], flex = [], ext = [];
  ev.forEach(e => {
    if (FLEX && (e.attendees || []).some(x => (x.emailAddress.address || '').toLowerCase() === FLEX.email)) flex.push({ id: e.id, seat: FLEX.id, s: e.start.dateTime.slice(0, 19), e: e.end.dateTime.slice(0, 19) });
    const at = (e.attendees || []).find(x => state.byEmail[(x.emailAddress.address || '').toLowerCase()]);
    if (at) (isExtEvent(e) ? ext : mine).push({ id: e.id, seat: state.byEmail[at.emailAddress.address.toLowerCase()].id, s: e.start.dateTime.slice(0, 19), e: e.end.dateTime.slice(0, 19) });
  });
  return PREVIEW ? { mine: [], flex: [], ext: [] } : { mine, flex, ext };
}
// ---------- 데모용 가상 예약자 (실존 인물 아님) ----------
// 날짜마다 같은 결과가 나오도록 날짜로 정해지는 난수 사용. 한글·영문·괄호 표기를 섞어 이름 검색을 체험할 수 있게 함
const DEMO_PEOPLE = ['Minji Kim', '이서준', 'Jenny (Jiyoung) Lee', 'Daniel Choi', '박하은', 'Seoyeon Jung', 'Hyunwoo Park', '최유나', 'Michael Yoon', 'Jiho Lim', '한지민', 'Sarah (Soyeon) Kang', 'Taeyang Shin', '오민석', 'Kevin Moon', 'Yerin Han', '정다은', 'Junho Seo', 'Emily (Eunji) Ahn', 'Dohyun Jang', '윤채원', 'Chris Baek', 'Haneul Song', '강민호'];
function demoItems(date) {
  let x = [...date].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => (x = (x * 1103515245 + 12345) >>> 0) / 4294967296;
  const people = DEMO_PEOPLE.slice().sort(() => rnd() - .5).slice(0, 10 + Math.floor(rnd() * 5));
  const seats = state.rooms.map(r => r.id).sort(() => rnd() - .5), items = {};
  people.forEach((n, i) => {
    const r = rnd(), slot = r < .7 ? SLOTS.all : r < .85 ? SLOTS.am : SLOTS.pm;
    items[seats[i]] = [{ s: date + 'T' + slot.s + ':00', e: date + 'T' + slot.e + ':00', n }];
  });
  return items;
}
// 내가 예약한 좌석과 겹치는 가상 예약은 지움 (데모에서 좌석이 이중 예약돼 보이지 않게)
function demoDay(date) {
  const items = demoItems(date), mine = JSON.parse(localStorage.getItem('demoMine') || '[]');
  Object.keys(items).forEach(id => { items[id] = items[id].filter(it => !mine.some(m => m.seat === id && overlap(m, it))) });
  return items;
}
async function loadStatus(signal) {
  if (LINK) { state.mine = []; state.busy = {}; state.busyKnown = true; return }
  if (DEMO) {
    applyDay(demoDay(state.date));
    state.mine = JSON.parse(localStorage.getItem('demoMine') || '[]');
    state.mineLoaded = true;
    return;
  }
  const date = state.date, now = Date.now();
  const needDay = !dayCache[date] || now - dayCache[date].t >= DAY_TTL;
  const needMine = now - mineAt >= MINE_TTL;
  const res = [], jobs = [];
  let mine = null;
  if (needMine) jobs.push(async () => { mine = await fetchMine(signal) });
  if (needDay) {
    scheduleChunks().forEach(c => jobs.push(async () => { res.push(await fetchSchedule(date, date, c, signal)) }));
  }
  // 동시에 3개까지만 호출 (Outlook 사서함 동시 요청 제한 4개)
  let next = 0;
  await Promise.all([0, 1, 2].map(async () => { while (next < jobs.length) await jobs[next++]() }));
  if (signal) signal.throwIfAborted();
  if (mine) { state.mine = mine.mine; state.flexMine = mine.flex; state.myExt = mine.ext; state.mineLoaded = true; mineAt = now; if (!PREVIEW) store('seatMine', mine.mine) }
  if (needDay) {
    const items = toItems(res);
    dayCache[date] = { t: now, items };
    // 예약자 이름은 브라우저에 저장하지 않음
    store('seatDay:' + date, Object.fromEntries(Object.entries(items).map(([id, list]) => [id, list.map(({ s, e }) => ({ s, e }))])));
  }
  applyDay(dayCache[date].items);
}
const myNow = () => { const w = win(); return state.mine.find(m => overlap(w, m)) };

const nextDay = date => { const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() + 1); return fmt(d) };
async function book(seatKey) {
  const room = state.rooms.find(r => r.id === seatKey), w = win(), old = myNow();
  if (DEMO) { const m = JSON.parse(localStorage.getItem('demoMine') || '[]').filter(x => !(old && x.id === old.id)); m.push({ id: 'd' + Date.now(), seat: seatKey, s: w.s, e: w.e }); localStorage.setItem('demoMine', JSON.stringify(m)); return }
  const s = state.date + 'T00:00:00', e = nextDay(state.date) + 'T00:00:00'; // 온종일 일정
  const ev = await g('/me/events', {
    method: 'POST', body: JSON.stringify({
      subject: 'Hotdesk ' + seatKey, isAllDay: true, start: { dateTime: s, timeZone: CFG.timeZone }, end: { dateTime: e, timeZone: CFG.timeZone },
      location: { displayName: room.displayName, locationEmailAddress: room.emailAddress },
      attendees: [{ type: 'resource', emailAddress: { address: room.emailAddress, name: room.displayName } }]
    })
  });
  return { id: ev.id, seat: seatKey, room, old, s, e };
}
// 룸 자동 수락 확인 후 기존 예약 삭제 (화면을 막지 않고 뒤에서 실행)
async function confirmBooking({ id, seat, room, old, flex }) {
  let resp = 'none';
  for (let i = 0; i < 4; i++) {
    await new Promise(r => setTimeout(r, 1500));
    const e = await g('/me/events/' + id + '?$select=attendees');
    const a = (e.attendees || []).find(x => (x.emailAddress.address || '').toLowerCase() === (room.emailAddress || room.email).toLowerCase());
    resp = a && a.status ? a.status.response : 'none';
    if (resp === 'accepted' || resp === 'declined') break;
  }
  if (resp === 'declined') { await g('/me/events/' + id, { method: 'DELETE' }); throw new Error(flex ? '이미 선택된 시간입니다' : '이미 선택된 좌석입니다') }
  if (flex) return;
  // 내 캘린더에서만 '약속 없음'으로 변경 (실패해도 예약은 유지)
  await g('/me/events/' + id, { method: 'PATCH', body: JSON.stringify({ showAs: 'free' }) }).catch(e => console.warn('약속 없음 설정 실패:', e));
  if (old) await g('/me/events/' + old.id, { method: 'DELETE' });
}
async function cancel(m) {
  if (DEMO) { localStorage.setItem('demoMine', JSON.stringify(JSON.parse(localStorage.getItem('demoMine') || '[]').filter(x => x.id !== m.id))); return }
  await g('/me/events/' + m.id, { method: 'DELETE' });
}

// ---------- 임시 모드: Outlook 새 일정 딥링크 ----------
function linkUrl(id) {
  const w = win(), r = state.rooms.find(x => x.id === id) || { displayName: id, emailAddress: CFG.emailFormat.replace('{id}', id) };
  const q = new URLSearchParams({
    path: '/calendar/action/compose', rru: 'addevent', subject: 'Hotdesk ' + id, allday: 'true',
    startdt: state.date, enddt: nextDay(state.date), location: r.displayName, to: r.emailAddress
  });
  return 'https://outlook.office.com/calendar/0/deeplink/compose?' + q.toString();
}
