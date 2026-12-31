// 총무: 거래 분류·계산 (화면과 무관한 순수 함수)
(function (root) {
'use strict';
// [이름, 종류, 아이콘]  종류: spend=생활비(예산), fixed=고정비, saving=저축, move=내 계좌 이동, income=수입
const CATS = [
  ['식비','spend','🍚'],['동백전','spend','🟠'],['쿠팡','spend','📦'],['카카오페이','spend','💬'],['쇼핑','spend','🛍️'],
  ['생활','spend','🧴'],['교통','spend','🚌'],['의료','spend','🏥'],['송금','spend','💸'],['기타','spend','❓'],
  ['대출상환','fixed','🏦'],['이자','fixed','📑'],['보험','fixed','🛡️'],['통신·구독','fixed','📱'],['후원','fixed','🤝'],['계·모임','fixed','👥'],
  ['저축','saving','🐷'],['내계좌이동','move','🔁'],['급여','income','💰'],['기타수입','income','➕']
];
const catOf = n => CATS.find(c => c[0] === n) || CATS[9];
// 누구에게나 쓸 수 있는 기본 규칙. 사람 이름은 넣지 않는다(개인 설정 파일에서 불러옴).
const BASE = [
  [/동백전/,'동백전'],[/쿠팡이츠|우아한형제|배달의민족|배민|요기요|맥도날드|버거킹|KFC|롯데리아|커피|카페|스타벅스|씨유|CU|GS25|지에스|편의점|아이스크림|밥|식당|점심|저녁|아침|야식|치킨|피자|분식|반점/i,'식비'],
  [/쿠팡/,'쿠팡'],[/카카오페이/,'카카오페이'],[/무신사|올리브영|다이소|네이버페이|인터넷상거래/,'쇼핑'],
  [/롯데마트|롯데쇼핑|이마트|홈플러스|헤어|미용|탁구|영화|노래/,'생활'],[/티머니|택시|버스|지하철|주유|스피드메이트|코레일/,'교통'],
  [/병원|약국|의원|치과/,'의료'],[/하나손|DB손|현대해|동양|보험|생명|화재/,'보험'],[/유튜브|넷플릭스|스테이지파이브|비자해외승인|통신|SKT|LGU/i,'통신·구독'],
  [/굿네이버스|복지재단|유니세프|월드비전/,'후원'],[/모임/,'계·모임'],[/적금|저축|청약/,'저축']
];
const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
function classify(tx, settings) {
  const who = norm(tx.who), text = who + ' ' + norm(tx.method), income = tx.amount > 0;
  for (const r of (settings.rules || [])) {
    if (!r.match || !text.includes(r.match)) continue;
    if (r.dir && r.dir !== (income ? 'in' : 'out')) continue;
    if (r.amounts && !r.amounts.includes(Math.abs(tx.amount))) continue;
    return r.cat;
  }
  if (settings.owner && who === settings.owner) return '내계좌이동';
  if (income) return /급여/.test(tx.method) ? '급여' : '기타수입';
  for (const [re, cat] of BASE) if (re.test(text)) return cat;
  if (/스마트출금|전자금융|송금|이체/.test(tx.method || '')) return '송금';
  return '기타';
}
const num = v => Number(String(v == null ? '' : v).replace(/[^0-9.-]/g, '')) || 0;
// KB 거래내역 엑셀을 2차원 배열로 읽은 결과 → 거래 목록
function parseKB(rows) {
  const head = rows.findIndex(r => String(r[0]).trim() === '거래일시');
  if (head < 0) throw new Error('KB 거래내역 파일이 아니에요 (거래일시 열이 없어요)');
  const col = n => rows[head].findIndex(c => String(c).trim() === n);
  const I = { m: col('적요'), w: col('보낸분/받는분'), o: col('출금액'), i: col('입금액'), b: col('잔액'), k: col('구분') };
  if (Object.values(I).slice(0, 5).some(x => x < 0)) throw new Error('필요한 열이 빠져 있어요');
  const acct = String((rows.find(r => String(r[0]).trim() === '계좌번호') || [])[1] || '').slice(-4);
  const out = [];
  for (const r of rows.slice(head + 1)) {
    const m = String(r[0]).match(/^(\d{4})\.(\d\d)\.(\d\d) (\d\d:\d\d:\d\d)/);
    if (!m || String(r[I.k] || '').includes('취소')) continue;
    const amount = num(r[I.i]) - num(r[I.o]);
    if (!amount) continue;
    out.push({ id: ['kb', acct, m[0], amount, num(r[I.b])].join('|'), date: `${m[1]}-${m[2]}-${m[3]}`, time: m[4], who: norm(r[I.w]), method: norm(r[I.m]), amount, src: 'bank' });
  }
  return out;
}
// 결제 문자 여러 건. KB 문자 원문 형식은 확인 전이라 느슨하게 읽는다.
function parseSMS(text, today) {
  const blocks = String(text).split(/(?=\[Web발신\]|\[KB)|\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const out = [], failed = [];
  for (const b of blocks) {
    if (/^\[Web발신\]$/.test(b)) continue;
    const clean = b.replace(/(잔액|누적)\s*:?\s*[\d,]+\s*원?/g, ' ');
    const amt = clean.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/) || clean.match(/(?:출금|입금|승인|결제)\s*\n?\s*(\d{1,3}(?:,\d{3})+|\d+)/);
    if (!amt || /광고|인증번호/.test(b)) { failed.push(b); continue; }
    const d = b.match(/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}:\d{2})/);
    let date = today, time = '00:00';
    if (d) {
      let y = +today.slice(0, 4);
      date = `${y}-${d[1].padStart(2,'0')}-${d[2].padStart(2,'0')}`;
      if (date > today) date = (y - 1) + date.slice(4);
      time = d[3];
    }
    const income = /입금/.test(b) && !/출금/.test(b);
    const lines = clean.split('\n').map(norm).filter(l => l && !/Web발신|KB|국민|\d\/\d|^[\d,]+\s*원?$|^(출금|입금|승인|결제|체크|취소)|님|\*/.test(l));
    const who = lines.length ? lines[lines.length - 1].replace(/[\d,]+원.*$/, '').trim() || '문자 결제' : '문자 결제';
    const v = num(amt[1]);
    if (/취소/.test(b)) { failed.push(b); continue; }
    out.push({ id: ['sms', date, time, v, who].join('|'), date, time, who, method: '문자', amount: income ? v : -v, src: 'sms' });
  }
  return { list: out, failed };
}
// "점심 9천", "커피 4,500원", "옷 3만5천", "배민 47700 셋이 정산"
function parseInput(s) {
  s = norm(s);
  let people = 0;
  const p = s.match(/(\d+)\s*(?:명|인|이서)(?:이)?\s*(?:정산|나눠|더치)?/) || s.match(/(둘|셋|넷|다섯|여섯)이(?:서)?/);
  if (p) { people = { 둘:2, 셋:3, 넷:4, 다섯:5, 여섯:6 }[p[1]] || +p[1]; s = s.replace(p[0], ' '); }
  const split = /정산|나눠|더치|n빵/i.test(s) || people > 1;
  s = s.replace(/정산(해)?|나눠|더치페이|더치|n빵/gi, ' ');
  const m = s.match(/(?:(\d+(?:\.\d+)?)\s*만)\s*(?:(\d+(?:\.\d+)?)\s*천)?\s*(\d[\d,]*)?\s*원?|(\d+(?:\.\d+)?)\s*천\s*(\d[\d,]*)?\s*원?|(\d[\d,]*)\s*원?/);
  if (!m) return null;
  const amount = Math.round(m[1] != null ? m[1] * 1e4 + (m[2] || 0) * 1e3 + num(m[3]) : m[4] != null ? m[4] * 1e3 + num(m[5]) : num(m[6]));
  if (!amount) return null;
  const who = norm(s.replace(m[0], ' ')) || '직접 입력';
  return { who, amount, split, people: people || (split ? 2 : 0) };
}
// 1/N: 나를 포함해 n명. 남들 몫 배열(나머지 원 단위는 내가 부담)
function shares(total, n) { const each = Math.floor(total / n); return Array(n - 1).fill(each); }
const myAmount = t => t.amount < 0 ? Math.abs(t.amount) - (t.split ? t.split.people.reduce((a, p) => a + p.amount, 0) : 0) : t.amount;
// 새 거래 합치기: 같은 id는 건너뛰고, 은행 내역이 오면 같은 금액(±1일)의 직접/문자 입력과 합친다
function merge(old, add) {
  const list = old.slice(), ids = new Set(list.flatMap(t => [t.id, t.aka]).filter(Boolean));
  let added = 0, matched = 0;
  const day = d => Date.parse(d) / 864e5;
  for (const t of add) {
    if (ids.has(t.id)) continue;
    const near = x => x.amount === t.amount && Math.abs(day(x.date) - day(t.date)) <= 1;
    if (t.src === 'bank') {
      const i = list.findIndex(x => x.src !== 'bank' && near(x));
      if (i >= 0) { const x = list[i]; list[i] = { ...t, cat: x.locked || ['기타','송금','카카오페이','쿠팡'].includes(t.cat) ? x.cat : t.cat, locked: x.locked, split: x.split, memo: x.who, aka: x.id }; ids.add(t.id); matched++; continue; }
    } else if (t.src === 'sms' && list.some(x => x.src === 'bank' && near(x))) { matched++; continue; }
    list.push(t); ids.add(t.id); added++;
  }
  list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  return { list, added, matched };
}
function summary(list, month) {
  const s = { spend: 0, fixed: 0, saving: 0, income: 0, byCat: {} };
  for (const t of list) {
    if (!t.date.startsWith(month)) continue;
    const kind = catOf(t.cat)[1];
    if (kind === 'move') continue;
    if (kind === 'income') { if (t.amount > 0) s.income += t.amount; continue; }
    // 지출 분류에 들어온 입금(환불 등)은 지출에서 뺀다
    const v = t.amount < 0 ? myAmount(t) : -t.amount;
    s[kind] += v; s.byCat[t.cat] = (s.byCat[t.cat] || 0) + v;
  }
  return s;
}
// 지난달의 고정비·저축을 바탕으로 이번 달 예정표를 만든다
function schedule(list, month) {
  const [y, m] = month.split('-').map(Number), prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const fixed = t => t.amount < 0 && ['fixed','saving'].includes(catOf(t.cat)[1]);
  const now = list.filter(t => t.date.startsWith(month) && fixed(t)), used = new Set();
  return list.filter(t => t.date.startsWith(prev) && fixed(t)).map(t => {
    const hit = now.find(x => !used.has(x.id) && x.cat === t.cat && x.who.replace(/\d|[, ]/g, '') === t.who.replace(/\d|[, ]/g, '') && Math.abs(x.amount - t.amount) <= Math.abs(t.amount) * 0.1);
    if (hit) used.add(hit.id);
    return { day: +(hit || t).date.slice(8), who: t.who, cat: t.cat, amount: Math.abs((hit || t).amount), done: !!hit };
  }).sort((a, b) => a.day - b.day);
}
const api = { CATS, catOf, classify, parseKB, parseSMS, parseInput, shares, myAmount, merge, summary, schedule };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
