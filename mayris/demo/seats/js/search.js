// 이름 검색
// 예약자 이름 검색 (대소문자·공백 무시, 2글자부터)
const nameKey = t => t.toLowerCase().replace(/\s+/g, '');
// 한글 이름 → 영문 표기 찾기. 사람마다 표기가 달라 소리마다 흔한 표기를 모두 허용
const CHO = 'g|k,kk|gg,n,d|t,tt|dd,r|l,m,b|p,pp|bb,s|sh,ss|s,,j|ch,jj,ch,k,t,p,h'.split(',');
const JUNG = 'a|ah,ae|ai|a|e,ya,yae,eo|u|o|e,e|ei|ay,yeo|you|yu|yo,ye|yeh|e|ae,o|oh,wa,wae|we,oe|oi|we,yo,u|oo|woo,wo|weo,we,wi|wee|ui,yu|yoo|you,eu|u|e,ui|eui|ee|i,i|ee|yi'.split(',');
const JONG = ',k|g|ck,k,k,n,n,n,t|d,l|r,k,m,l,l,l,p,l,m,p|b,p,t|s,t,ng,t,t,k,t,p,t|h'.split(',');
const SURNAME = { 김: 'kim|gim', 이: 'lee|yi|rhee|i', 박: 'park|pak|bak', 최: 'choi|choe', 정: 'jung|jeong|chung|joung', 조: 'cho|jo|joe', 윤: 'yoon|yun', 임: 'lim|im|yim', 림: 'lim|rim', 오: 'oh|o', 서: 'seo|suh', 신: 'shin|sin', 안: 'ahn|an', 류: 'ryu|ryoo|yoo|yu', 유: 'yoo|yu|you|ryu', 노: 'noh|roh|no', 고: 'ko|koh|go', 문: 'moon|mun', 백: 'baek|paik|baik|back', 허: 'heo|hur|huh', 구: 'koo|ku|gu|goo', 심: 'shim|sim', 전: 'jeon|jun|chun', 손: 'son|sohn', 장: 'jang|chang', 엄: 'um|eom|uhm', 나: 'na|ra' };
function syllable(ch) {
  const c = ch.charCodeAt(0) - 0xAC00;
  return [CHO[Math.floor(c / 588)], JUNG[Math.floor(c / 28) % 21], JONG[c % 28]].map(a => a ? `(?:${a})` : '').join('');
}
function romanMatcher(q) {
  if (!/^[가-힣]{2,}$/.test(q)) return null;
  const spell = s => [...s].map(syllable).join('');
  const sur = SURNAME[q[0]] ? `(?:${SURNAME[q[0]]})` : syllable(q[0]), given = spell(q.slice(1));
  const full = new RegExp('^' + spell(q)), west = new RegExp('^' + given), last = new RegExp(`^${sur}$`), east = new RegExp(`^${sur}${given}`);
  // 단어 경계를 지켜 비교 (Choi 끝의 i 를 성 '이'로 보지 않음)
  return one => {
    const w = one.toLowerCase().replace(/[-']/g, '').split(/[\s._]+/).filter(Boolean);
    if (!w.length) return false;
    // 이름만·성+이름은 단어 시작부터 / 영문 순서는 마지막 단어가 성 (예: 조민 → Minki Cho)
    return w.some((_, i) => full.test(w.slice(i).join(''))) || east.test(w.join(''))
      || (w.length > 1 && last.test(w[w.length - 1]) && west.test(w.slice(0, -1).join('')));
  };
}
// 영어 이름은 발음 규칙으로 못 맞추므로 한글 표기별 철자를 직접 적어 둠
const ENGLISH = Object.fromEntries(('제니:jenny|jennie 제나:jenna 제니퍼:jennifer 제시카:jessica 제이:jay 제이슨:jason 제임스:james 제프:jeff 제레미:jeremy 존:john|jon 조이:joy|joey|zoe 조셉:joseph 조쉬:josh 조던:jordan 줄리:julie 줄리아:julia 준:june 주디:judy 재니스:janice 제인:jane 잭:jack|zach 데이빗:david 데이비드:david 다니엘:daniel 대니:danny 대니얼:daniel 데니스:dennis 다이애나:diana 데이지:daisy 마이클:michael 마이크:mike 마크:mark|marc 매튜:matthew 맷:matt 맥스:max 메리:mary 미셸:michelle 미아:mia 몰리:molly 스티브:steve 스티븐:steven|stephen 사라:sarah|sara 샘:sam 사무엘:samuel 소피:sophie 소피아:sophia|sofia 수잔:susan 션:sean|shawn 스텔라:stella 스테파니:stephanie 알렉스:alex 앨리스:alice 앤디:andy 앤드류:andrew 앤:ann|anne 안나:anna 애니:annie 애슐리:ashley 에이미:amy 에밀리:emily 에릭:eric|erik 에드워드:edward 엘리:ellie 올리비아:olivia 올리버:oliver 엠마:emma 유진:eugene 크리스:chris 크리스틴:christine|kristen 크리스티나:christina 캐빈:kevin 케빈:kevin 케이트:kate 캐서린:catherine|katherine 클레어:claire|clare 클로이:chloe 켈리:kelly 켄:ken 브라이언:brian|bryan 벤:ben 벤자민:benjamin 베키:becky 토니:tony 톰:tom 토마스:thomas 티나:tina 티파니:tiffany 폴:paul 피터:peter 패트릭:patrick 필립:philip|phillip 라이언:ryan 레이첼:rachel 리사:lisa 린다:linda 루시:lucy 루이스:louis|lewis 릴리:lily 로버트:robert 리차드:richard 해리:harry 헨리:henry 해나:hannah|hanna 한나:hannah|hanna 헬렌:helen 헤일리:hailey|haley 그레이스:grace 조지:george 가브리엘:gabriel 니콜:nicole 닉:nick 나탈리:natalie 낸시:nancy 네이슨:nathan 아담:adam 아론:aaron 이안:ian 이사벨:isabel|isabelle 아이린:irene 아이비:ivy 윌:will 윌리엄:william 웬디:wendy 빅터:victor 빅토리아:victoria 비비안:vivian 올리:ollie 찰스:charles 찰리:charlie 신디:cindy 캐롤:carol 레오:leo 루카스:lucas|lukas 노아:noah 에단:ethan 앨런:allen|alan')
  .split(' ').map(p => p.split(':')));
function englishMatcher(q) {
  const en = Object.hasOwn(ENGLISH, q) ? ENGLISH[q] : null;
  // 단어 단위로 비교 (앤 → Anne 은 찾고 Joanne 은 제외)
  return en ? new RegExp(`(^|[^a-z])(${en})($|[^a-z])`, 'i') : null;
}
// 비교할 조각: 괄호 안팎 각각 + 'Jenna (JaeEun) Lee'는 'JaeEun Lee', 'Jenna Lee'로도 비교
function nameParts(one) {
  const m = /^(.*?)[(（](.*?)[)）](.*)$/.exec(one);
  if (!m) return [one];
  const [, before, inner, after] = m, sur = (after.trim() || before.trim()).split(/\s+/).pop();
  return [before, inner, after, `${inner} ${sur}`, `${before} ${after}`];
}
function nameMatcher() {
  const q = nameKey(state.q); if (q.length < 2) return null;
  const re = romanMatcher(q), eng = englishMatcher(q);
  return n => !!n && (nameKey(n).includes(q) || (!!eng && eng.test(n)) || (!!re && n.split(',').some(one => nameParts(one).some(re))));
}
// 선택한 날짜의 검색 결과
function nameHits() {
  const has = nameMatcher(); if (!has) return [];
  const seats = SEATS.filter(s => has(state.names[s.id])).map(s => ({ id: s.id, label: state.names[s.id] + ' · ' + s.id }));
  const flex = FLEX ? state.flexItems.filter(it => has(it.n)).map(it => ({ id: FLEX.id, label: `${it.n} · ${FLEX.id} ${it.s.slice(11, 16)}–${it.e.slice(11, 16)}` })) : [];
  return seats.concat(flex);
}
function sugHtml() {
  if (!state.q) return '';
  const note = t => `<div class="note" style="margin:8px 16px 0">${t}</div>`;
  if (nameKey(state.q).length < 2) return note('이름은 2글자 이상 입력해 주세요');
  const people = nameHits(), others = [...foundDates()].some(d => d !== state.date);
  const searching = !DEMO && !LINK && (rangeBusy || !range), failed = !!range && !range.items;
  const extra = searching ? note('다른 날짜 확인 중…') : failed ? note('다른 날짜는 확인하지 못했어요') : '';
  if (people.length) return `<div class="chips" style="padding-top:8px">${people.map(x => `<button class="chip" data-sg="${x.id}">${esc(x.label)}</button>`).join('')}</div>` + extra;
  if (state.loading) return note('예약자 확인 중…');
  const day = md(state.date);
  if (others) return note(day + ' 예약은 없어요 · 위에 초록색 테두리 날짜를 눌러 보세요');
  return extra || note((range ? '표시된 날짜' : day) + ' 예약에서 찾을 수 없어요');
}
