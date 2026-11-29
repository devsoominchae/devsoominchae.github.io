// 사용량 집계와 앱 시작
// ---------- 익명 사용량 집계 (이름/이메일 없음, 기기별 임의 ID만) ----------
function track(e, o = {}) {   // Outlook 캘린더 예약 성공 건수만 익명 기록 (좌석, 예약 날짜). 개인/기기 식별 정보 없음
  if (DEMO) return;
  try { navigator.sendBeacon('/__track', new Blob([JSON.stringify({ e, ...o })], { type: 'text/plain' })) } catch (_) { }
}
// ---------- 시작 ----------
(async () => {
  try {
    const ok = await initAuth();
    if (!ok) { $app.innerHTML = `<div class="login"><h1>🪑 모바일 좌석 예약</h1><p>회사 계정(Outlook)으로 로그인하면 좌석을 확인하고 예약할 수 있어요.</p><button id="li">Microsoft로 로그인</button><a href="?link=1" style="color:var(--mute)">로그인 없이 Outlook으로 예약 (임시)</a></div>`; document.getElementById('li').onclick = login; return }
    await loadRooms(); await loadLatestStatus();
    syncPastReservations().catch(e => console.warn('과거 예약 동기화 실패:', e));
  } catch (e) {
    state.loading = false;
    const m = String(e && (e.errorMessage || e.message) || e);
    if (/access_denied|consent|AADSTS65001|AADSTS90094|admin/i.test(m)) {
      history.replaceState(null, '', location.pathname);
      $app.innerHTML = `<div class="login"><h1>🪑 모바일 좌석 예약</h1>
  <div class="msg err" style="text-align:left"><b>로그인이 거부됐어요 (access_denied)</b><br>이 앱은 Outlook 캘린더 접근에 대한 <b>관리자 승인</b>이 아직 없어서 로그인할 수 없어요. 승인이 완료되면 아래 버튼으로 다시 로그인하세요.</div>
  <button id="li">다시 로그인</button><a href="?link=1" style="color:var(--mute)">로그인 없이 Outlook으로 예약 (임시)</a></div>`;
      document.getElementById('li').onclick = login; return;
    }
    if (isInternalOutlookLimitError(e)) {
      state.loading = false;
      state.err = null;
      render();
    } else {
      state.err = m;
      render();
    }
  }
})();

async function syncPastReservations() {
  if (DEMO || LINK || PREVIEW) return;
  // 기기·계정별로 하루 1번만 실행
  const key = 'seatSync:' + ((account && account.homeAccountId) || ''), today = fmt(new Date());
  try { if (localStorage.getItem(key) === today) return } catch (_) { }
  const from = fmt(new Date(Date.now() - 365 * 864e5)) + 'T00:00:00';
  const to = fmt(new Date()) + 'T23:59:59';
  const ev = await gAll('/me/calendarView?startDateTime=' + from + '&endDateTime=' + to + '&$select=id,start,subject,attendees,location&$top=100');
  ev.forEach(e => {
    const at = (e.attendees || []).find(x => state.byEmail[(x.emailAddress.address || '').toLowerCase()]);
    if (!at || isExtEvent(e)) return;
    const room = state.byEmail[at.emailAddress.address.toLowerCase()];
    if (!room) return;
    const d = (e.start.dateTime || '').slice(0, 10);
    track('reservation', { s: room.id, d, eid: e.id });
  });
  try { localStorage.setItem(key, today) } catch (_) { }
}

function isInternalOutlookLimitError(e) {
  const m = String(e && (e.errorMessage || e.message) || e);
  return /MailboxConcurrency|application.*busy|temporarily unavailable|too many requests|graph 429|graph 503/i.test(m);
}
