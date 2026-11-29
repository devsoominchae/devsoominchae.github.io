// 화면 그리기
function render() {
  const who = account ? account.name : (DEMO ? '데모 모드' : LINK ? '임시 모드(로그인 없음)' : '');
  const days = visibleDays(), found = foundDates();
  const free = SEATS.filter(s => seatState(s.id) === 'free').length;
  const cur = myNow();
  const extras = state.rooms.filter(r => !BYID[r.id]);
  let h = `<header><div class="top"><h1>🪑 모바일 좌석 예약</h1><span class="acts"><button class="who" id="who">${esc(who)}${account ? ' · 로그아웃' : ''}</button></span></div>
<div class="days">${days.map(([k, d, i], n) => `${n && d.getDay() < days[n - 1][1].getDay() ? '<span class="wk" aria-hidden="true"></span>' : ''}<button class="day ${k === state.date ? 'on' : ''} ${found.has(k) ? 'found' : ''} ${!PREVIEW && state.mineLoaded && !state.mine.some(m => m.s.slice(0, 10) === k) ? 'empty' : ''}" data-d="${k}">${d.getMonth() + 1}/${d.getDate()}<small>${i == 0 ? '오늘' : wd[d.getDay()]}</small></button>`).join('')}</div></header>
`;
  const filters = `${[['all', '전체'], ['W32', 'W32'], ['D27', 'D27'], ['D24', 'D24']].map(([k, l]) => `<button class="chip ${state.filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}`;
  const legend = `<span><i style="background:var(--free);border:1.5px solid var(--line)"></i>빈 좌석</span><span><i style="background:var(--taken)"></i>예약됨</span><span><i style="background:var(--mine)"></i>내 좌석</span>
<span class="count">${state.loading ? '불러오는 중…' : free + ' / ' + SEATS.length + ' 좌석'}<button class="reload" id="reload" aria-label="새로고침" title="새로고침" ${state.loading ? 'disabled' : ''}>↻</button></span>`;
  let sub = sugHtml();
  if (PREVIEW) sub += `<div class="note" style="margin:0 16px;padding-bottom:8px">👀 <b>미리보기</b>: 다른 사람에게 보이는 화면 · 예약·취소 불가 · <a href="${location.pathname}" style="color:var(--mine)">나가기</a></div>`;
  if (state.err) sub += `<div class="msg err">${esc(state.err)}</div>`;
  const top = h; h = '';
  if (extras.length) h += `<div class="extra"><h3>도면에 없는 좌석</h3><div class="grid">${extras.map(r => { const st = seatState(r.id); return `<button class="${st === 'taken' ? 'taken' : st === 'mine' ? 'mine' : ''} ${state.sel === r.id ? 'sel' : ''}" data-x="${esc(r.id)}">${esc(r.id)}</button>` }).join('')}</div></div>`;
  if (LINK) h += `<div class="msg">⚠️ <b>임시 모드</b>: 빈 좌석/예약 현황은 이 화면에 표시되지 않아요. 좌석을 고르면 Outlook 일정이 열리니 <b>저장</b>을 누르세요. 이미 예약된 좌석이면 룸이 거절 메일을 보내요. Outlook 룸 찾기에서 현황을 확인할 수 있어요.</div>`;
  h += `<div class="note" style="margin:8px 16px 0"><b>W32</b> 32인치 와이드 커브드 모니터 · <b>D27</b> 27인치 듀얼 모니터 · <b>D24</b> 24인치 듀얼 모니터</div>`;
  h += `<p class="note">좌석 유형 색상: 🔴 보안(W32) · 🔵 오픈 협업(W32/D27) · 🟢 포커스(D24).</p>`;
  h += `<div class="sheet">${sheetHtml(cur)}</div>`;
  if (state.toast) h += `<div class="toast" role="status" aria-live="polite">${esc(state.toast)}</div>`;
  const dl = (() => { const d = $app.querySelector('.days'); return d ? d.scrollLeft : 0 })();
  const xl = (() => { const d = $app.querySelector('.xdays'); return d ? d.scrollLeft : 0 })();
  if (!$app.querySelector('#top')) { $app.innerHTML = `<div id="stick"><div id="top"></div><div class="tools"><div class="bar"><input id="q" placeholder="이름 검색 (한글·영문, 2글자 이상)" value="${esc(state.q)}" autocomplete="off" autocapitalize="off"></div><div class="chips" id="filters"></div><div class="legend" id="legend"></div></div><div id="top2"></div></div><div id="mapmount"></div><div id="bottom"></div>`; $app.querySelector('#mapmount').appendChild(getMap()) }
  $app.querySelector('#top').innerHTML = top;
  $app.querySelector('#filters').innerHTML = filters;
  $app.querySelector('#legend').innerHTML = legend;
  $app.querySelector('#top2').innerHTML = sub;
  $app.querySelector('#bottom').innerHTML = h;
  updateMap(); bind(); ensureRange();
  const dy = $app.querySelector('.days'); if (dy) dy.scrollLeft = dl;
  const xd = $app.querySelector('.xdays'); if (xd) xd.scrollLeft = xl;
  // 검색창 길이를 날짜 버튼 줄과 같게 (화면보다 길면 화면 폭까지)
  const ds = $app.querySelectorAll('.day'), bar = $app.querySelector('.tools .bar');
  if (bar && ds.length) { const last = ds[ds.length - 1]; bar.style.width = (last.offsetLeft + last.offsetWidth - ds[0].offsetLeft) + 'px' }
}
