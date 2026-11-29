// 하단 패널과 Flex Room 시간표
function sheetHtml(cur) {
  const p = state.pending;
  if (p && p.cancel && (!state.sel || state.sel === p.seat)) return `<h2>${esc(p.seat)}</h2><p role="status">${p.date.slice(5).replace('-', '/')} · 예약 취소 확인 중…</p><div class="row"><button class="main" disabled>취소 중…</button></div>`;
  if (p && (!state.sel || state.sel === p.seat)) return `<h2>${esc(p.seat)}</h2><p role="status">${p.date.slice(5).replace('-', '/')} ${p.time || SLOTS[p.slot].l} · 예약 확인 중… 완료될 때까지 화면을 닫지 마세요</p><div class="row"><button class="main" disabled>확인 중…</button></div>`;
  const dl = state.date.slice(5).replace('-', '/') + ' ' + SLOTS[state.slot].l;
  const sel = state.sel;
  if (FLEX && sel === FLEX.id) return flexHtml();
  if (!sel) return cur ? `<h2>내 좌석: ${cur.seat}</h2><p>${dl} 예약됨 · 다른 좌석을 누르면 변경할 수 있어요</p><div class="row"><button class="main danger" id="cancelMine">예약 취소</button></div>`
    : `<h2>좌석을 선택하세요</h2><p>${dl}</p>`;
  if (seatState(sel) === 'taken' && state.ext[sel]) return extSheet(sel);
  if (state.extFor === sel && seatState(sel) === 'free') return extForm(sel);
  const st = seatState(sel), meta = BYID[sel] ? `${TYPE[BYID[sel].type].l} · ${MONK[BYID[sel].mon]}` : '';
  const stText = st === 'loading' ? '예약 현황 확인 중…' : st === 'mine' ? '내가 예약한 좌석' : st === 'taken' ? (state.names[sel] ? '예약자: ' + esc(state.names[sel]) : '') : st === 'na' ? 'Outlook에 없는 좌석' : '예약 가능';
  let h = `<h2>${esc(sel)}</h2><p>${dl}${meta ? ' · ' + meta : ''}${stText ? ' · ' + stText : ''}</p><div class="row"><button class="sub" id="close">닫기</button>`;
  if (st === 'loading') h += `<button class="main" disabled>확인 중…</button>`;
  else if (st === 'mine') h += `<button class="main danger" id="cancelSel">예약 취소</button>`;
  else if (st === 'free') h += `<button class="main" id="book">${LINK ? 'Outlook에서 예약하기' : cur ? cur.seat + ' → ' + sel + ' 변경' : '이 좌석 예약'}</button>`;
  else h += `<button class="main" disabled>예약 불가</button>`;
  if (st === 'free' && !LINK && !DEMO) {
    h += `<button class="sub" id="extOpen">외부 인력용</button>`;
  }
  return h + '</div>';
}
// 30분 칸 하나의 상태: mine / taken / past / free
function flexSlot(i) {
  const t = FLEX_SLOTS[i], w = { s: state.date + 'T' + t.from + ':00', e: state.date + 'T' + t.to + ':00' };
  const mine = state.flexMine.find(m => overlap(w, m));
  if (mine) return { st: 'mine', mine };
  const hits = state.flexItems.filter(it => overlap(w, it));
  if (hits.length) return { st: 'taken', name: [...new Set(hits.map(it => it.n).filter(Boolean))].join(', ') };
  return { st: new Date(w.e) <= new Date() ? 'past' : 'free' };
}
function flexHtml() {
  const wait = state.loading || !!state.pending, sel = state.flexSel;
  const cells = FLEX_SLOTS.map((t, i) => {
    const x = flexSlot(i), on = sel && (sel.mine ? x.mine && x.mine.id === sel.mine.id : i >= sel.from && i <= sel.to);
    const label = x.st === 'mine' ? '내 예약' : x.st === 'taken' ? (x.name || '예약됨') : '';
    return `<button class="fs ${x.st} ${on ? 'on' : ''}" data-fi="${i}" title="${t.from}–${t.to} ${esc(label)}" ${wait || x.st === 'taken' || x.st === 'past' ? 'disabled' : ''}>${t.from}<small>~${t.to}</small>${label ? `<small class="nm">${esc(label)}</small>` : ''}</button>`;
  }).join('');
  let info = '시작 시간과 끝 시간을 차례로 누르세요', action = '';
  if (sel && sel.mine) {
    info = '내 예약 ' + sel.mine.s.slice(11, 16) + '–' + sel.mine.e.slice(11, 16);
    action = `<button class="main danger" id="flexCancel" ${wait ? 'disabled' : ''}>예약 취소</button>`;
  } else if (sel) {
    info = '선택 ' + FLEX_SLOTS[sel.from].from + '–' + FLEX_SLOTS[sel.to].to;
    action = `<button class="main" id="flexBook" ${wait ? 'disabled' : ''}>예약</button>`;
  }
  return `<h2>${FLEX.id} Flex Room</h2><p>${state.date.slice(5).replace('-', '/')} · ${state.loading ? '불러오는 중…' : info}</p><div class="fgrid">${cells}</div><div class="row"><button class="sub" id="close">닫기</button>${action}</div>`;
}
function pickSlot(i) {
  const x = flexSlot(i), sel = state.flexSel;
  if (x.st === 'mine') state.flexSel = { mine: x.mine };
  else if (x.st !== 'free') return;
  else if (sel && !sel.mine && sel.from === sel.to && i > sel.from && FLEX_SLOTS.slice(sel.from, i + 1).every((_, k) => flexSlot(sel.from + k).st === 'free')) state.flexSel = { from: sel.from, to: i };
  else state.flexSel = { from: i, to: i };
  render();
}
