// 가계부 계산 (화면과 무관한 순수 함수). 한 달은 월급날부터 다음 월급날 전날까지.
(function (root) {
'use strict';
const CATS = [['식비','🍚'],['동백전','🟠'],['쿠팡','📦'],['카카오페이','💬'],['교통','🚌'],['경조·송금','💌'],['쇼핑','🛍️'],['생활','🧴'],['비상금','🛟'],['기타','•']];
const RULES = [[/동백전/,'동백전'],[/쿠팡(?!이츠)/,'쿠팡'],[/카카오/,'카카오페이'],[/택시|버스|지하철|주유|교통/,'교통'],[/축의|부의|조의|선물|용돈|송금|회비|곗돈/,'경조·송금'],
  [/점심|저녁|아침|야식|밥|커피|카페|치킨|피자|분식|배달|편의점|맥도날드|버거|쿠팡이츠|술|간식/,'식비'],[/모임/,'경조·송금'],[/옷|신발|화장품|올리브영|무신사|다이소/,'쇼핑'],[/병원|약국|약값|(^|\s)약(\s|$)|미용|헤어|세제|휴지/,'생활']];
const guess = s => (RULES.find(r => r[0].test(s)) || [0, '기타'])[1];
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
// date가 속한 주기 {start, end(포함)}. shift=-1이면 이전 주기
function cycle(date, payday, shift = 0) {
  const [y, m, d] = date.split('-').map(Number);
  const s = m - 1 - (d < payday ? 1 : 0) + shift;
  return { start: iso(y, s, payday), end: iso(y, s + 1, payday - 1) };
}
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const mine = t => t.amount - (t.split || []).reduce((a, p) => a + p.amount, 0);
function summary(state, date, today) {
  const c = cycle(date, state.settings.payday);
  const list = state.tx.filter(t => t.date >= c.start && t.date <= c.end).sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
  const budget = state.settings.override[c.start] ?? state.settings.budget;
  const spent = list.reduce((a, t) => a + mine(t), 0), left = budget - spent;
  const rest = today >= c.start && today <= c.end ? days(today, c.end) + 1 : 0;
  return { ...c, list, budget, spent, left, rest, daily: rest && left > 0 ? Math.floor(left / rest / 100) * 100 : 0 };
}
// 이번 주기에 나갈 고정비. every(개월)가 있으면 first(YYYY-MM)부터 그 간격으로만
function fixedIn(fixed, c, payday) {
  return fixed.map(f => {
    let [y, m] = c.start.split('-').map(Number);
    if (f.day < payday) m++;
    const date = iso(y, m - 1, f.day);
    if (f.first) { // 시작하는 달 이전에는 나오지 않는다
      const [fy, fm] = f.first.split('-').map(Number), gap = (+date.slice(0, 4) - fy) * 12 + +date.slice(5, 7) - fm;
      if (gap < 0 || (f.every && gap % f.every)) return null;
    }
    return { ...f, date };
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
}
// "점심 9천", "커피 4,500", "옷 3만5천", "저녁 48000 4명"
function parse(s) {
  s = String(s).replace(/\s+/g, ' ').trim();
  let people = 1;
  const p = s.match(/(\d+)\s*(?:명|이서)\s*(?:정산|나눠)?/);
  if (p) { people = +p[1]; s = s.replace(p[0], ' '); }
  const m = s.match(/(\d+(?:\.\d+)?)\s*만\s*(?:(\d+(?:\.\d+)?)\s*천)?\s*(\d[\d,]*)?\s*원?|(\d+(?:\.\d+)?)\s*천\s*(\d[\d,]*)?\s*원?|(\d[\d,]*)\s*원?/);
  if (!m) return null;
  const n = v => Number(String(v || 0).replace(/,/g, ''));
  const amount = Math.round(m[1] != null ? m[1] * 1e4 + n(m[2]) * 1e3 + n(m[3]) : m[4] != null ? m[4] * 1e3 + n(m[5]) : n(m[6]));
  if (!amount) return null;
  const memo = s.replace(m[0], ' ').replace(/정산|나눠/g, '').replace(/\s+/g, ' ').trim();
  return { memo, amount, cat: guess(memo), people };
}
const split = (amount, n) => Array.from({ length: Math.max(0, n - 1) }, (_, i) => ({ name: '친구' + (i + 1), amount: Math.floor(amount / n), paid: false }));
// 메뉴 글자 → [{name, price, qty}]. 이름과 가격이 줄이 나뉘어 있어도 붙인다
function menu(text) {
  const out = []; let name = '';
  for (let line of String(text).split('\n')) {
    let qty = 1;
    line = line.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1,'); // 사진에서 콤마가 점으로 읽히는 경우
    const q = line.match(/[x×*]\s*(\d{1,2})(?!\d)|(\d{1,2})\s*(?:개|인분|병|잔)/i);
    if (q) { qty = +(q[1] || q[2]) || 1; line = line.replace(q[0], ' '); }
    const nums = [...line.matchAll(/\d[\d,]*/g)].filter(m => +m[0].replace(/,/g, '') >= 100);
    const p = nums[nums.length - 1];
    const word = (p ? line.slice(0, p.index) : line).replace(/[₩원.·…:\-\s]+$/, '').replace(/^[\s₩]+/, '').replace(/\s+/g, ' ');
    if (!p) { name = word; continue; }
    out.push({ name: word || name || '메뉴', price: +p[0].replace(/,/g, ''), qty }); name = '';
  }
  return out;
}
// 먹은 사람끼리 나눈다. names[0]은 나. 원 단위 나머지는 내가 낸다
function bill(names, items) {
  const sum = names.map(() => 0); let total = 0;
  for (const it of items) {
    const eaters = names.map((_, i) => i).filter(i => it.who[i]), cost = it.price * it.qty;
    if (!eaters.length) continue;
    total += cost; eaters.forEach(i => sum[i] += cost / eaters.length);
  }
  const share = sum.map(v => Math.floor(v + 1e-6));
  share[0] = total - share.slice(1).reduce((a, b) => a + b, 0);
  return { total, share };
}
// 은행 알림을 쌓은 글 → {items, bad}. "출금 1원\n홍*동님 01/01 09:40 계좌 받는곳 적요 금액\n잔액N"
function alerts(text, today) {
  const items = []; let bad = 0;
  for (const chunk of String(text).replace(/\r/g, '').split(/^(?=\s*(?:입금|출금)\s*[\d,]+\s*원)/m)) {
    const head = chunk.match(/^\s*(입금|출금)\s*([\d,]+)\s*원/);
    if (!head) continue;
    const m = chunk.match(/(\S+?)님\s+(\d\d)\/(\d\d)\s+(\d\d:\d\d)\s+([\d*-]+)\s+([\s\S]*?)\s*잔액\s*([\d,]+)/);
    if (!m) { bad++; continue; }
    const [, owner, mm, dd, time, account, rest, balance] = m;
    const words = rest.replace(/\s+/g, ' ').replace(/\s*[\d,]+$/, '').split(' ');
    const kind = words.pop(), who = words.join(' ') || kind;
    let year = +today.slice(0, 4);
    if (`${mm}-${dd}` > today.slice(5)) year--;
    const self = new RegExp('^' + [...owner].map(c => c === '*' ? '.' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('') + '$').test(who);
    items.push({ out: head[1] === '출금', amount: +head[2].replace(/,/g, ''), date: `${year}-${mm}-${dd}`, time, tail: account.slice(-3), who, kind, self,
      key: [year, mm, dd, time, account, head[1], head[2], balance].join('|') });
  }
  return { items, bad };
}
// 동백전·카카오페이 알림 → 어디에 썼는지. 생활비에서는 빼지 않는다(KB 출금에서 이미 빠짐)
function usage(text, today) {
  const t = String(text).replace(/\r/g, ''), out = [], num = s => +s.replace(/,/g, '');
  // 푸시 문구가 조금 달라도 읽는다. 재원·잔액·날짜는 없어도 된다
  const heads = [...t.matchAll(/([^\n\].]+?)에서\s*([\d,]+)\s*원\s*(?:\([^)]*\)\s*)?(?:을|를)?\s*(?:결제\s*(?:했습니다|하였습니다|되었습니다|완료))/g)];
  heads.forEach((m, i) => {
    const tail = t.slice(m.index + m[0].length, Math.min(heads[i + 1]?.index ?? t.length, m.index + m[0].length + 120));
    const d = tail.match(/(\d\d)\/(\d\d)\s+(\d\d:\d\d)/), bal = tail.match(/잔액은?\s*([\d,]+)\s*원/);
    const date = d ? `${+today.slice(0, 4) - (`${d[1]}-${d[2]}` > today.slice(5) ? 1 : 0)}-${d[1]}-${d[2]}` : today;
    const who = m[1].trim(), amount = num(m[2]), time = d ? d[3] : '';
    out.push({ app: '동백전', date, time, who, amount, balance: bal ? num(bal[1]) : null, kind: '결제', undated: !d, key: ['d', date, time, who, amount].join('|') });
  });
  // 카카오페이 알림에는 날짜가 없어 단축어가 앞에 적어 준 '현재 날짜'를 쓴다
  let stamp = null;
  for (const line of t.split('\n')) {
    const d = line.match(/(20\d\d)\s*[년.\/-]\s*(\d{1,2})\s*[월.\/-]\s*(\d{1,2})/);
    if (d) stamp = { date: `${d[1]}-${pad(d[2])}-${pad(d[3])}`, raw: line.trim() };
    const m = line.match(/^(?:.*?\d:\d\d\s+)?(.+?)(?:에서|\s*계좌로)\s+([\d,]+)원을\s*(결제|송금)했어요/);
    if (!m) continue;
    const who = m[1].trim(), amount = num(m[2]);
    out.push({ app: '카카오페이', date: stamp?.date || today, time: '', who, amount, kind: m[3], undated: !stamp, key: ['k', stamp?.raw || '', who, amount].join('|') });
    stamp = null;
  }
  return out;
}
const api = { usage, alerts, menu, bill, CATS, guess, cycle, summary, fixedIn, parse, split, mine };
if (typeof module !== 'undefined') module.exports = api; else root.L = api;
})(this);
