// 가계부 계산 (화면과 무관한 순수 함수). 한 달은 월급날부터 다음 월급날 전날까지.
(function (root) {
'use strict';
const CATS = [['식비','🍚'],['동백전','🟠'],['쿠팡','📦'],['카카오페이','💬'],['교통','🚌'],['경조·송금','💌'],['쇼핑','🛍️'],['생활','🧴'],['비상금','🛟'],['기타','•']];
const RULES = [[/동백전/,'동백전'],[/쿠팡(?!이츠)/,'쿠팡'],[/카카오/,'카카오페이'],[/택시|버스|지하철|주유|교통/,'교통'],[/축의|부의|조의|선물|용돈|송금|회비|곗돈/,'경조·송금'],
  [/점심|저녁|아침|야식|밥|커피|카페|치킨|피자|분식|배달|편의점|맥도날드|버거|쿠팡이츠|술|간식/,'식비'],[/모임/,'경조·송금'],[/옷|신발|화장품|올리브영|무신사|다이소/,'쇼핑'],[/병원|약|미용|헤어|세제|휴지/,'생활']];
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
const api = { CATS, guess, cycle, summary, fixedIn, parse, split, mine };
if (typeof module !== 'undefined') module.exports = api; else root.L = api;
})(this);
