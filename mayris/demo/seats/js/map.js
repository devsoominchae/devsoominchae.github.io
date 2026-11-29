// 좌석 도면
let MAPEL = null;
// 지도의 자리를 직접 누르거나 닫으면 검색을 끝냄 (하이라이트도 해제)
function clearSearch() {
  state.q = '';
  const q = $app.querySelector('#q'); if (q) q.value = '';
}
function getMap() {
  if (MAPEL) return MAPEL;
  let m = `<div class="map" id="mapbox"><svg width="${state.zoom * 100}%" viewBox="${BOUNDS.x} ${BOUNDS.y} ${BOUNDS.w} ${BOUNDS.h}" id="svg"><image href="data/arch.svg" x="${FLOOR.img.x}" y="${FLOOR.img.y}" width="${FLOOR.img.w}" height="${FLOOR.img.h}" opacity=".85"/>`;
  if (SHOW_ROOMS) FLOOR.rooms.forEach(d => m += `<path d="${d}" fill="#e9edf2" fill-opacity=".55" stroke="#aab4c0" stroke-width="1.5"/>`);
  if (SHOW_ROOMS) m += LABELS.map(l => `<text x="${l.x}" y="${l.y}"${l.m ? ' text-anchor="middle"' : ''} font-size="${l.fs}" fill="${l.n ? '#7b8794' : '#44505e'}"${l.n ? '' : ' font-weight="600"'}>${l.t}</text>`).join('');
  SEATS.forEach(s => {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    m += `<g class="seat" data-id="${s.id}"><path class="b" d="${s.d}" stroke-linejoin="round"/><circle cx="${s.x + 8}" cy="${s.y + 8}" r="4" fill="${TYPE[s.type].c}"/><text class="id" x="${cx}" y="${cy + 3}" text-anchor="middle">${s.id}</text><text class="mon" x="${cx}" y="${cy + 16}" text-anchor="middle">${s.mon}</text></g>`
  });
  if (FLEX) {
    const [x, y, w, h] = FLEX.rect;
    m += `<g class="flex"><rect x="${x}" y="${y}" width="${w}" height="${h}"/><text class="id" x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle">${FLEX.id}</text><text class="sub2" x="${x + w / 2}" y="${y + h / 2 + 18}" text-anchor="middle">Flex Room</text></g>`;
  }
  m += '</svg></div>';
  const t = document.createElement('div'); t.innerHTML = m; MAPEL = t.firstElementChild;
  MAPEL.addEventListener('click', e => {
    if (e.target.closest('.flex')) { clearSearch(); state.sel = FLEX.id; state.flexSel = null; render(); return }
    const g = e.target.closest('.seat');
    if (g) { clearSearch(); state.sel = g.dataset.id; render() }
  });
  return MAPEL;
}
// 좌석 폭에 맞게 이름 줄이기 (한글은 글자 크기만큼, 그 외는 약 0.55배)
const NAME_SIZE = 7; // 좌석 안 예약자 이름 글자 크기(px) — 여기만 바꾸면 됨
const textWidth = (t, size) => [...t].reduce((w, ch) => w + (/[\u3131-\uD79D]/.test(ch) ? size : size * .55), 0);
function fitName(name, max, size) {
  if (textWidth(name, size) <= max) return name;
  let out = '';
  for (const ch of name) { if (textWidth(out + ch + '…', size) > max) break; out += ch }
  return out.trimEnd() + '…';
}
// 한 줄에 안 들어가면 글씨를 1px 줄여 두 줄로, 그래도 길면 …
function nameLines(name, max) {
  if (textWidth(name, NAME_SIZE) <= max) return { size: NAME_SIZE, lines: [name] };
  const size = NAME_SIZE - 1;
  if (textWidth(name, size) <= max) return { size, lines: [name] };
  let cut = 0;
  for (let i = 1; i < name.length; i++) {
    if (textWidth(name.slice(0, i).trimEnd(), size) > max) break;
    if (name[i] === ' ' || name[i] === '(' || name[i - 1] === ')') cut = i; // 단어 경계에서 나눔
  }
  if (!cut) while (textWidth(name.slice(0, cut + 1), size) <= max) cut++;
  return { size, lines: [name.slice(0, cut).trim(), fitName(name.slice(cut).trim(), max, size)] };
}
// 지도는 한 번만 만들고, 좌석 상태(클래스)만 갱신 → 배경 도면이 깜빡이지 않음
function updateMap() {
  const svg = MAPEL.querySelector('svg'), found = new Set(nameHits().map(x => x.id));
  SEATS.forEach(s => {
    const g = svg.querySelector(`.seat[data-id="${s.id}"]`);
    const st = seatState(s.id), dim = state.filter !== 'all' && state.filter !== s.type && state.filter !== s.mon;
    const sel = state.sel === s.id, hit = found.has(s.id);
    // 예약된 좌석은 모니터 표시 자리에 예약자 이름
    const name = st === 'taken' && state.names[s.id];
    g.setAttribute('class', ['seat', st, 't-' + s.type, sel ? 'sel' : '', hit ? 'hit' : '', dim ? 'dim' : ''].join(' '));
    const mon = g.querySelector('.mon');
    const n = name ? nameLines(name, s.w - 12) : null; // 좌우 6px 여백
    mon.innerHTML = !n ? s.mon : n.lines.length === 1 ? esc(n.lines[0])
      : n.lines.map((line, i) => `<tspan x="${s.x + s.w / 2}" y="${s.y + s.h / 2 + 13 + i * (n.size + 1)}">${esc(line)}</tspan>`).join('');
    if (mon.style) mon.style.fontSize = n ? n.size + 'px' : '';
  });
  const flex = FLEX && svg.querySelector('.flex');
  if (flex) {
    const all = FLEX_SLOTS.map((_, i) => flexSlot(i).st);
    const st = state.loading && !state.busyKnown ? '' : all.includes('mine') ? 'mine' : all.includes('free') ? 'free' : 'taken';
    flex.setAttribute('class', ['flex', st, state.sel === FLEX.id ? 'sel' : '', state.filter !== 'all' ? 'dim' : ''].join(' '));
  }
  // 겹치는 도형에서는 예약된 좌석보다 빈 좌석의 테두리를 위에 표시
  SEATS.slice().sort((a, b) => {
    const rank = s => {
      const st = seatState(s.id), sel = state.sel === s.id, hit = found.has(s.id);
      if (sel || hit) return 4;
      if (st === 'mine') return 3;
      if (st === 'free') return 2;
      if (st === 'na') return 1;
      return 0; // taken
    };
    return rank(a) - rank(b);
  }).forEach(s => svg.appendChild(svg.querySelector(`.seat[data-id="${s.id}"]`)));
}
