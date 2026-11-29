// 버튼과 입력 이벤트 연결
function bind() {
  const q = s => $app.querySelectorAll(s), one = s => $app.querySelector(s);
  q('.day').forEach(b => b.onclick = () => { state.date = b.dataset.d; state.sel = null; state.extFor = null; state.flexSel = null; refresh() });
  q('[data-fi]').forEach(b => b.onclick = () => pickSlot(Number(b.dataset.fi)));
  if (one('#flexBook')) one('#flexBook').onclick = reserveFlex;
  if (one('#flexCancel')) one('#flexCancel').onclick = () => cancelBooking(state.flexSel.mine);
  q('[data-f]').forEach(b => b.onclick = () => { state.filter = b.dataset.f; render() });
  q('[data-sg]').forEach(b => b.onclick = () => {
    const id = b.dataset.sg;
    state.sel = id; state.flexSel = null; render();
    const g = MAPEL.querySelector(id === (FLEX && FLEX.id) ? '.flex' : `.seat[data-id="${id}"]`);
    if (g && g.classList) g.classList.add('glow'); // 다음 다시 그리기 때 class가 새로 지정되며 사라짐
    if (g && g.scrollIntoView) g.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); // 하단 패널에 가리지 않게 가운데로
  });
  q('[data-x]').forEach(b => b.onclick = () => { state.sel = b.dataset.x; render() });
  one('#q').oninput = e => { state.q = e.target.value.trim(); render() };
  if (one('#close')) one('#close').onclick = () => { clearSearch(); state.extFor = null; state.sel = null; render() };
  if (one('#book') && LINK) one('#book').onclick = () => { window.open(linkUrl(state.sel), '_blank') };
  else if (one('#book')) one('#book').onclick = () => reserve(state.sel);
  if (state.pending) ['#book', '#cancelSel', '#cancelMine'].forEach(k => { if (one(k) && !(LINK && k === '#book')) one(k).disabled = true });
  if (one('#extOpen')) one('#extOpen').onclick = () => { state.extFor = state.sel; state.extEnd = state.date; render() };
  q('[data-end]').forEach(b => b.onclick = () => { state.extEnd = b.dataset.end; render() });
  if (one('#extBack')) one('#extBack').onclick = () => { state.extFor = null; render() };
  if (one('#extBook')) one('#extBook').onclick = () => reserveExt(state.sel, state.extEnd);
  const myExtHere = () => state.myExt.filter(m => m.seat === state.sel && m.s.slice(0, 10) >= state.date);
  if (one('#extCancel')) one('#extCancel').onclick = () => cancelExt(myExtHere().filter(m => overlap(win(), m)));
  if (one('#extCancelAll')) one('#extCancelAll').onclick = () => cancelExt(myExtHere());
  if (PREVIEW) ['#book', '#flexBook', '#extOpen'].forEach(k => { if (one(k)) one(k).disabled = true });
  if (state.pending) ['#extOpen', '#extBook', '#extCancel', '#extCancelAll'].forEach(k => { if (one(k)) one(k).disabled = true });
  if (one('#cancelSel')) one('#cancelSel').onclick = () => cancelBooking(myNow());
  if (one('#cancelMine')) one('#cancelMine').onclick = () => cancelBooking(myNow());
  one('#reload').onclick = () => { invalidateCache(); state.err = null; refresh() };
  one('#who').onclick = () => { if (account && confirm('로그아웃할까요?')) msalApp.logoutRedirect() };
}
