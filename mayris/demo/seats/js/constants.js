// 설정값, 좌석 배치, 도면 라벨
const CFG = window.SEAT_CONFIG, DEMO = true, LINK = !DEMO && (new URLSearchParams(location.search).has('link') || !CFG.loginEnabled) && !new URLSearchParams(location.search).has('login');
const $app = document.getElementById('app');
const wd = '일월화수목금토';
const fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const SLOTS = { all: { l: '온종일', s: '09:00', e: '18:00' }, am: { l: '오전 09–13', s: '09:00', e: '13:00' }, pm: { l: '오후 13–18', s: '13:00', e: '18:00' } };
const MONK = { W32: '32인치 와이드 커브드 모니터', D27: '27인치 듀얼 모니터', D24: '24인치 듀얼 모니터' };
const TYPE = { sec: { l: '보안', c: 'var(--sec)' }, open: { l: '오픈', c: 'var(--open)' }, focus: { l: '포커스', c: 'var(--focus)' } };

// ---------- 좌석 배치 (데모용 가상 사무실) ----------
const SEATS = FLOOR.seats.map(s => ({ ...s }));
// ?preview : 다른 사람에게 보이는 화면 확인용. 내 예약을 남의 것처럼 보여주고 변경 요청은 막음
const PREVIEW = new URLSearchParams(location.search).has('preview');
const SHOW_ROOMS = new URLSearchParams(location.search).has('rooms');
const BYID = Object.fromEntries(SEATS.map(s => [s.id, s]));
const BOUNDS = { x: FLOOR.bounds[0], y: FLOOR.bounds[1], w: FLOOR.bounds[2], h: FLOOR.bounds[3] };
const TKO = { 'S-LOUNGE': '라운지', 'S-PHONE': '폰부스', 'S-COPY': '복사실', 'S-HEALTH': '헬스룸', 'S-BREAK': '휴게실', 'S-LOCKER': '사물함', 'S-TCHDWN': '티칭다운', 'S-STOR': '창고', 'S-CONF': '회의실', 'S-FLEX': 'Flex' };


// 라벨 겹침 방지: 중요 라벨부터 배치하고, 좌석/다른 라벨과 겹치면 자리를 옮기거나 숨김
const LABELS = (() => {
  const out = [], boxes = SEATS.map(s => ({ x: s.x - 3, y: s.y - 3, w: s.w + 6, h: s.h + 6 }));
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const items = FLOOR.labels.map(l => {
    if (l.c === 'k' || l.c === 't') return null;
    return { t: l.t, x: l.x, y: l.y, fs: 12, p: 1, n: 1, m: l.m }
  }).filter(Boolean).sort((a, b) => a.p - b.p);
  items.forEach(l => {
    const w = l.t.length * (/[가-힣]/.test(l.t) ? l.fs : l.fs * .62), h = l.fs;
    const tries = [[0, 0], [0, h], [0, -h], [w + 4, 0], [-w - 4, 0], [0, 2 * h], [0, -2 * h]];
    for (const [dx, dy] of tries) {
      const b = { x: l.x + dx - (l.m ? w / 2 : 0), y: l.y + dy - h, w: w, h: h + 2 };
      if (!boxes.some(o => hit(b, o))) { boxes.push(b); out.push({ ...l, x: l.x + dx, y: l.y + dy }); return }
    }
  });
  return out;
})();

// ---------- Flex Room (30분 단위, 좌석 예약과 분리) ----------
const FLEX = !DEMO && !LINK ? CFG.flexRoom : null;
const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const FLEX_SLOTS = FLEX ? Array.from({ length: (toMin(FLEX.to) - toMin(FLEX.from)) / 30 }, (_, i) => ({ from: toTime(toMin(FLEX.from) + i * 30), to: toTime(toMin(FLEX.from) + i * 30 + 30) })) : [];
