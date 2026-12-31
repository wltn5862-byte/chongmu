(() => {
'use strict';
const C = Core, KEY = 'chongmu-v1', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const man = n => Math.abs(n) >= 10000 ? (Math.round(n / 1000) / 10).toLocaleString('ko-KR') + '만' : won(n);
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fresh = () => ({ tx: [], settings: { owner: '', budget: 1000000, yearGoal: 15000000, rules: [], limits: {} }, chat: [] });
let S = fresh();
try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw) S = { ...S, ...raw, settings: { ...S.settings, ...raw.settings } }; }
catch (e) { alert('저장된 데이터를 읽지 못했어요. 백업 파일이 있으면 설정에서 복원해 주세요.'); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('저장 공간이 부족해요. 백업해 주세요.'); } };
let tab = 'home', month = null, query = '', catFilter = '';
const months = () => [...new Set(S.tx.map(t => t.date.slice(0, 7)))].sort().reverse();
const curMonth = () => month || today().slice(0, 7);
const byId = id => S.tx.find(t => t.id === id);
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
const say = (who, html) => { S.chat.push({ who, html, day: today() }); S.chat = S.chat.slice(-60); };
const add = txs => { const r = C.merge(S.tx, txs.map(t => ({ ...t, cat: t.cat || C.classify(t, S.settings) }))); S.tx = r.list; return r; };
const reclassify = () => S.tx.forEach(t => { if (!t.locked) t.cat = C.classify(t, S.settings); });
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('복사했어요. 카톡에 붙여넣으세요'); }
  catch (e) { open_(`<h3>아래 문구를 길게 눌러 복사하세요</h3><textarea readonly>${esc(text)}</textarea><button class="btn" data-act="close">닫기</button>`); }
}

/* ---------- 공통 조각 ---------- */
const row = t => {
  const mine = C.myAmount(t);
  return `<button class="row" data-act="edit" data-id="${esc(t.id)}"><span class="ic">${C.catOf(t.cat)[2]}</span><span class="g"><b>${esc(t.who)}${t.memo && t.memo !== '직접 입력' && t.memo !== t.who ? ' · ' + esc(t.memo) : ''}</b><small>${esc(t.cat)} · ${t.date.slice(5).replace('-', '.')}${t.split ? ' · 정산, 내 몫 ' + won(mine) : ''}</small></span><b class="${t.amount > 0 ? 'plus' : ''}">${t.amount > 0 ? '+' : '-'}${won(Math.abs(t.amount))}</b></button>`;
};
const bar = (name, val, ratio, over) => `<div class="br"><span>${esc(name)}</span><i><u class="${over ? 'over' : ''}" style="width:${Math.max(0, Math.min(100, ratio * 100))}%"></u></i><b>${val}</b></div>`;
function budgetInfo(m) {
  const s = C.summary(S.tx, m), budget = S.settings.budget, left = budget - s.spend;
  const [y, mo] = m.split('-').map(Number), last = new Date(y, mo, 0).getDate();
  const isNow = m === today().slice(0, 7), days = isNow ? last - +today().slice(8) + 1 : 0;
  return { ...s, budget, left, days, daily: days ? Math.max(0, Math.floor(left / days / 100) * 100) : 0, ratio: budget ? s.spend / budget : 0 };
}
function report(m) {
  const s = budgetInfo(m);
  const spend = C.CATS.filter(c => c[1] === 'spend' && s.byCat[c[0]] > 0).map(c => [c[0], s.byCat[c[0]]]).sort((a, b) => b[1] - a[1]);
  const max = spend[0]?.[1] || 1;
  return `<small>${+m.slice(5)}월 생활비 ${won(s.spend)} · 목표 ${s.left < 0 ? '초과 ' + won(-s.left) : '까지 ' + won(s.left)}</small>` +
    (spend.map(([n, v]) => { const lim = S.settings.limits[n]; return bar(n, man(v), lim ? v / lim : v / max, lim && v >= lim * 0.8); }).join('') || '<p>아직 지출이 없어요.</p>');
}
function compare(m) {
  const [y, mo] = m.split('-').map(Number), p = new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7);
  const a = C.summary(S.tx, m), b = C.summary(S.tx, p);
  if (!S.tx.some(t => t.date.startsWith(p))) return '지난달 내역이 없어서 비교할 수 없어요.';
  const d = C.CATS.filter(c => c[1] === 'spend').map(c => [c[0], (a.byCat[c[0]] || 0) - (b.byCat[c[0]] || 0)]).filter(x => x[1]).sort((x, y) => y[1] - x[1]);
  const line = ([n, v]) => `<br>${v > 0 ? '▲' : '▼'} ${esc(n)} ${won(Math.abs(v))}`;
  return `<b>${+p.slice(5)}월보다 생활비 ${won(Math.abs(a.spend - b.spend))} ${a.spend > b.spend ? '늘었어요' : '줄었어요'}</b>${d.map(line).join('')}`;
}
function savings(m) {
  const y = m.slice(0, 4), goal = S.settings.yearGoal, per = goal / 12;
  const now = C.summary(S.tx, m).saving, year = S.tx.filter(t => t.date.startsWith(y) && t.date.slice(0, 7) <= m && t.cat === '저축').reduce((a, t) => a - t.amount, 0);
  return `<small>${y}년 저축 목표 ${man(goal)} 원</small><b>${+m.slice(5)}월 ${man(now)} / ${man(per)} · ${now >= per ? '달성!' : man(per - now) + ' 부족'}</b>${bar(y + '년', Math.round(year / goal * 100 || 0) + '%', year / goal)}<small>올해 모은 돈 ${won(year)}</small>`;
}
function fixedList(m) {
  const list = C.schedule(S.tx, m);
  if (!list.length) return '<p>지난달 내역이 있어야 예정표를 만들 수 있어요.</p>';
  return list.map(x => `<div class="row"><span class="ic">${x.done ? '✅' : C.catOf(x.cat)[2]}</span><span class="g"><b>${esc(x.who)}</b><small>${x.day}일 · ${esc(x.cat)} · ${x.done ? '나감' : '예정'}</small></span><b>${won(x.amount)}</b></div>`).join('');
}

/* ---------- 화면 ---------- */
const views = {
  home() {
    if (!S.tx.length) return `<div class="bb">안녕하세요, 총무예요 👋<br>처음 한 번만 아래 두 가지를 해주세요.</div><div class="card"><b>1. 내 설정 파일</b><small>내설정.json (분류 규칙·목표)</small><input type="file" data-file="settings" accept=".json"></div><div class="card"><b>2. KB 거래내역 엑셀</b><small>계좌가 여러 개면 한 번에 모두 골라주세요</small><input type="file" data-file="xls" accept=".xls,.xlsx" multiple></div>` + chatHtml();
    const now = today().slice(0, 7), m = S.tx.some(t => t.date.startsWith(now)) || !months().length ? now : months()[0];
    const s = budgetInfo(m), pct = Math.round(s.ratio * 100);
    let h = `<div class="pin"><div><small>${+m.slice(5)}월 ${s.left < 0 ? '예산 초과' : '남은 생활비'}${s.days ? ` · ${s.days}일 남음` : ''}</small><b>${won(Math.abs(s.left))}</b></div><div class="ring" style="background:conic-gradient(${s.left < 0 ? '#ff6b4a' : '#ffdf4d'} ${Math.min(100, pct)}%,#ffffff40 0)"><span>${pct}%</span></div></div>`;
    h += `<div class="bb">${!s.days ? `${+m.slice(5)}월 마감 결과예요.` : s.left < 0 ? '이번 달 예산을 넘었어요. 남은 날은 꼭 필요한 것만!' : `오늘은 <b>${won(s.daily)}</b>까지 괜찮아요.`}</div>`;
    const over = Object.entries(S.settings.limits).filter(([n, l]) => l && (s.byCat[n] || 0) >= l * 0.8);
    if (over.length) h += `<div class="bb">⚠️ ${over.map(([n, l]) => `<b>${esc(n)}</b> 한도의 ${Math.round(s.byCat[n] / l * 100)}%`).join(', ')}</div>`;
    if (m === now) {
      const next = C.schedule(S.tx, m).filter(x => !x.done && x.day >= +today().slice(8));
      if (next.length) { const d = next[0].day, same = next.filter(x => x.day === d); h += `<div class="bb">📅 ${d}일에 고정비·저축 <b>${won(same.reduce((a, x) => a + x.amount, 0))}</b>이 나갈 예정이에요.</div>`; }
    }
    const due = pending().reduce((a, x) => a + x.p.amount, 0);
    if (due) h += `<div class="bb">아직 못 받은 정산이 <b>${won(due)}</b> 있어요.</div>`;
    return h + chatHtml();
  },
  list() {
    const ms = months(), m = month && ms.includes(month) ? month : ms[0];
    return `<div class="filters"><select data-change="month">${ms.map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${x.replace('-', '.')}</option>`).join('')}</select><select data-change="cat"><option value="">전체 분류</option>${C.CATS.map(c => `<option ${c[0] === catFilter ? 'selected' : ''}>${c[0]}</option>`).join('')}</select><input data-input="q" placeholder="검색" value="${esc(query)}"></div><div class="card" id="results">${results()}</div>`;
  },
  split() {
    const due = pending(), all = S.tx.filter(t => t.split);
    return `<div class="pin"><div><small>받을 돈</small><b>${won(due.reduce((a, x) => a + x.p.amount, 0))}</b></div></div><div class="bb">결제 내역을 누르고 <b>정산하기</b>를 고르거나, 아래에 <b>“저녁 48,000 4명 정산”</b>처럼 적어주세요.</div>` +
      all.map(t => `<div class="card"><b>${t.date.slice(5).replace('-', '/')} ${esc(t.who)} ${won(Math.abs(t.amount))}</b><small>내 몫 ${won(C.myAmount(t))}만 지출로 계산</small>${t.split.people.map((p, i) => `<div class="row"><span class="ic">${p.paid ? '✅' : '🙂'}</span><span class="g"><b>${esc(p.name)}</b><small>${p.paid ? '받음' : '아직 안 받음'}</small></span><b>${won(p.amount)}</b><button class="btn alt" style="width:auto;margin:0" data-act="paid" data-id="${esc(t.id)}" data-i="${i}">${p.paid ? '취소' : '받음'}</button></div>`).join('')}<button class="btn" data-act="copy" data-id="${esc(t.id)}">요청 문구 복사</button><button class="btn alt" data-act="splitEdit" data-id="${esc(t.id)}">이름·금액 수정</button></div>`).join('');
  },
  stat() {
    const ms = months(), m = month && ms.includes(month) ? month : ms[0];
    if (!m) return '<div class="bb">내역을 먼저 가져와 주세요.</div>';
    const s = C.summary(S.tx, m), last3 = ms.slice(0, 6).reverse(), vals = last3.map(x => C.summary(S.tx, x).spend), max = Math.max(S.settings.budget, ...vals, 1);
    return `<div class="filters"><select data-change="month" style="flex:1">${ms.map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>${x.replace('-', '.')}</option>`).join('')}</select></div>
    <div class="card">${report(m)}</div><div class="bb wide">${compare(m)}</div>
    <div class="card"><b>월별 생활비</b><small>목표 ${won(S.settings.budget)} · 주황색은 초과</small>${last3.map((x, i) => bar(x.slice(2).replace('-', '.'), man(vals[i]), vals[i] / max, vals[i] > S.settings.budget)).join('')}</div>
    <div class="card">${savings(m)}</div>
    <div class="card"><b>한 달 흐름</b>${[['수입', s.income], ['생활비', s.spend], ['고정비', s.fixed], ['저축', s.saving]].map(([n, v]) => `<div class="row"><span class="g">${n}</span><b>${won(v)}</b></div>`).join('')}<div class="row"><span class="g"><b>수입 − 지출 − 저축</b></span><b>${won(s.income - s.spend - s.fixed - s.saving)}</b></div></div>
    <div class="card"><b>고정비 달력</b><small>지난달 기준 예정표</small>${fixedList(m)}</div>`;
  },
  set() {
    const s = S.settings;
    return `<div class="card"><b>KB 거래내역 가져오기</b><small>같은 파일을 다시 넣어도 중복되지 않아요</small><input type="file" data-file="xls" accept=".xls,.xlsx" multiple></div>
    <div class="card"><b>결제 문자 가져오기</b><textarea id="sms" placeholder="문자를 붙여넣으세요 (여러 건 가능)"></textarea><button class="btn" data-act="sms">붙여넣은 문자 읽기</button><small>또는 단축어가 모아둔 텍스트 파일 고르기</small><input type="file" data-file="smsfile" accept=".txt"></div>
    <div class="card"><b>목표</b><label>한 달 생활비<input id="budget" inputmode="numeric" value="${s.budget}"></label><label>1년 저축 목표<input id="goal" inputmode="numeric" value="${s.yearGoal}"></label><b style="display:block;margin-top:12px">분류별 한도 (비우면 없음)</b>${C.CATS.filter(c => c[1] === 'spend').map(c => `<label>${c[0]}<input data-limit="${c[0]}" inputmode="numeric" value="${s.limits[c[0]] || ''}"></label>`).join('')}<button class="btn" data-act="goals">저장</button></div>
    <div class="card"><b>백업</b><small>데이터는 이 기기 안에만 있어요. 가끔 백업 파일을 저장해 두세요. 휴대폰↔PC도 이 파일로 옮겨요.</small><button class="btn" data-act="backup">백업 파일 저장</button><small style="margin-top:10px">복원 (지금 데이터를 대체해요)</small><input type="file" data-file="restore" accept=".json"></div>
    <div class="card"><b>내 설정 파일</b><small>분류 규칙 ${s.rules.length}개</small><input type="file" data-file="settings" accept=".json"></div>
    <button class="btn red" data-act="wipe">이 기기의 데이터 모두 지우기</button>`;
  }
};
const chatHtml = () => S.chat.map((c, i) => (i === 0 || S.chat[i - 1].day !== c.day ? `<div class="day">${c.day.slice(5).replace('-', '.')}</div>` : '') + `<div class="bb ${c.who === 'me' ? 'me' : ''} ${c.html.includes('class="br"') ? 'wide' : ''}">${c.html}</div>`).join('');
const pending = () => S.tx.flatMap(t => (t.split?.people || []).filter(p => !p.paid).map(p => ({ t, p })));
function results() {
  const ms = months(), m = month && ms.includes(month) ? month : ms[0];
  if (!m) return '<p>아직 내역이 없어요. ⚙️에서 가져오세요.</p>';
  const q = query.trim();
  const l = S.tx.filter(t => (q ? (t.who + t.cat + (t.memo || '') + Math.abs(t.amount)).includes(q) : t.date.startsWith(m)) && (!catFilter || t.cat === catFilter));
  return (q ? `<small>전체 기간 검색 ${l.length}건</small>` : `<small>${l.length}건</small>`) + l.slice(0, 300).map(row).join('');
}
function render(toBottom) {
  $('#view').innerHTML = views[tab]();
  document.querySelectorAll('nav [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#composer').hidden = !(tab === 'home' || tab === 'split');
  const chips = tab === 'split' ? ['저녁 48,000 4명 정산', '정산 현황'] : ['점심 9,000', '커피 4,500', '어디에 많이 썼어?', '지난달 비교', '고정비', '저축 현황', '문자 가져오기'];
  $('#chips').innerHTML = chips.map(c => `<button data-chip="${c}">${c}</button>`).join('');
  $('#view').scrollTop = toBottom ? 1e9 : 0;
}

/* ---------- 대화 ---------- */
function send(text) {
  const t = text.trim(); if (!t) return;
  say('me', esc(t));
  const m = S.tx.some(x => x.date.startsWith(today().slice(0, 7))) || !months().length ? today().slice(0, 7) : months()[0];
  const got = pending().find(x => new RegExp('^' + x.p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*(이|한테서|에게)?\\s*(받음|받았어|입금)').test(t));
  const p = C.parseInput(t);
  if (got) { got.p.paid = true; say('bot', `✅ 체크했어요. 남은 받을 돈 <b>${won(pending().reduce((a, x) => a + x.p.amount, 0))}</b>`); }
  else if (/어디|많이|분석|리포트/.test(t)) say('bot', report(m));
  else if (/비교|지난달/.test(t)) say('bot', compare(m));
  else if (/고정비/.test(t)) say('bot', fixedList(m));
  else if (/저축 ?현황|저축 ?목표/.test(t)) say('bot', savings(m));
  else if (/정산 ?현황|받을 ?돈/.test(t)) say('bot', pending().map(x => `${esc(x.p.name)} · ${esc(x.t.who)} ${won(x.p.amount)}`).join('<br>') || '받을 돈이 없어요. 👌');
  else if (/문자/.test(t)) { tab = 'set'; save(); render(); return; }
  else if (p) {
    const tx = { id: 'm' + Date.now() + Math.random().toString(36).slice(2, 6), date: today(), time: new Date().toTimeString().slice(0, 8), who: p.who, method: '직접', amount: -p.amount, src: 'manual' };
    tx.cat = C.classify(tx, S.settings);
    if (p.split) { const n = Math.max(2, p.people); tx.split = { people: C.shares(p.amount, n).map((a, i) => ({ name: '친구' + (i + 1), amount: a, paid: false })) }; }
    add([tx]);
    const b = budgetInfo(today().slice(0, 7));
    say('bot', `<small>${C.catOf(tx.cat)[2]} ${esc(tx.cat)}(으)로 적었어요</small><span class="big">-${won(p.amount)}</span>${tx.split ? `<small>1/N · 내 몫 ${won(C.myAmount(tx))}, 받을 돈 ${won(p.amount - C.myAmount(tx))}</small>` : ''}<small>이번 달 남은 생활비 ${won(b.left)}</small><span class="links"><button data-act="edit" data-id="${tx.id}">분류 바꾸기</button>${tx.split ? `<button data-act="splitEdit" data-id="${tx.id}">이름 넣기</button><button data-act="copy" data-id="${tx.id}">요청 문구 복사</button>` : ''}<button data-act="del" data-id="${tx.id}">취소</button></span>`);
  } else say('bot', '잘 못 알아들었어요. <b>“점심 9천”</b>, <b>“48,000 4명 정산”</b>, <b>“어디에 많이 썼어?”</b>처럼 적어주세요.');
  save(); render(true);
}

/* ---------- 창(시트) ---------- */
const sheet = $('#sheet');
const open_ = html => { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); };
const catSelect = v => `<select id="f-cat">${C.CATS.map(c => `<option ${c[0] === v ? 'selected' : ''}>${c[0]}</option>`).join('')}</select>`;
function editSheet(t) {
  open_(`<h3>${esc(t.who)}</h3><small>${t.date} ${t.time.slice(0, 5)} · ${t.amount > 0 ? '+' : '-'}${won(Math.abs(t.amount))}</small><label>분류${catSelect(t.cat)}</label><label class="check"><input type="checkbox" id="f-all" checked>같은 이름의 내역에도 적용</label><button class="btn" data-act="setCat" data-id="${esc(t.id)}">저장</button>${t.amount < 0 ? `<button class="btn alt" data-act="splitEdit" data-id="${esc(t.id)}">${t.split ? '정산 수정' : '정산하기'}</button>` : ''}<button class="btn red" data-act="del" data-id="${esc(t.id)}">삭제</button><button class="btn alt" data-act="close">닫기</button>`);
}
const splitRow = (p = { name: '', amount: '' }) => `<div class="filters sp" style="margin-top:6px"><input class="n" placeholder="이름" value="${esc(p.name)}" data-paid="${p.paid ? 1 : ''}" style="border:1px solid #ddd8f0;width:55%"><input class="a" inputmode="numeric" placeholder="금액" value="${p.amount}" style="border:1px solid #ddd8f0;width:45%"></div>`;
function splitSheet(t) {
  const people = t.split?.people || [{ name: '', amount: C.shares(-t.amount, 2)[0] }];
  open_(`<h3>정산 · ${won(-t.amount)}</h3><small>나를 뺀 사람들을 적어주세요. 남는 금액이 내 몫이에요.</small><div id="people">${people.map(splitRow).join('')}</div><button class="btn alt" data-act="more" data-id="${esc(t.id)}">＋ 사람 추가</button><button class="btn alt" data-act="even" data-id="${esc(t.id)}">나 포함 똑같이 나누기</button><button class="btn" data-act="saveSplit" data-id="${esc(t.id)}">저장</button>${t.split ? `<button class="btn red" data-act="unsplit" data-id="${esc(t.id)}">정산 없애기</button>` : ''}<button class="btn alt" data-act="close">닫기</button>`);
}
function newSheet() {
  open_(`<h3>직접 입력</h3><label>내용<input id="n-who" placeholder="예: 점심"></label><label>금액<input id="n-amt" inputmode="numeric"></label><label>날짜<input id="n-date" type="date" value="${today()}"></label><label>분류<select id="f-cat"><option value="">자동</option>${C.CATS.map(c => `<option>${c[0]}</option>`).join('')}</select></label><button class="btn" data-act="saveNew">저장</button><button class="btn alt" data-act="close">닫기</button>`);
}
const num = v => Number(String(v).replace(/[^0-9]/g, '')) || 0;

const acts = {
  close: () => sheet.close(),
  edit: t => editSheet(t),
  splitEdit: t => splitSheet(t),
  setCat: t => {
    const cat = $('#f-cat').value, all = $('#f-all').checked;
    t.cat = cat; t.locked = true;
    if (all) {
      // 같은 이름 + 같은 입출금 방향에 적용하고, 앞으로도 기억한다
      const dir = t.amount > 0 ? 'in' : 'out';
      // 본인 이름 송금은 용도가 금액마다 달라서 금액까지 같을 때만 적용
      const amounts = t.who === S.settings.owner ? [Math.abs(t.amount)] : undefined;
      S.settings.rules = [{ match: t.who, cat, dir, amounts }, ...S.settings.rules.filter(r => !(r.match === t.who && r.dir === dir && !r.amounts))];
      S.tx.filter(x => x.who === t.who && (x.amount > 0) === (t.amount > 0) && !x.locked && (!amounts || x.amount === t.amount)).forEach(x => x.cat = cat);
    }
    sheet.close(); toast('바꿨어요');
  },
  del: t => { if (confirm('이 내역을 지울까요?')) { S.tx = S.tx.filter(x => x !== t); sheet.close(); toast('지웠어요'); } },
  more: () => $('#people').insertAdjacentHTML('beforeend', splitRow()),
  even: t => { const a = [...document.querySelectorAll('.sp .a')], each = C.shares(-t.amount, a.length + 1)[0]; a.forEach(i => i.value = each); },
  saveSplit: t => {
    const people = [...document.querySelectorAll('.sp')].map((r, i) => ({ name: r.querySelector('.n').value.trim() || '친구' + (i + 1), amount: num(r.querySelector('.a').value), paid: !!r.querySelector('.n').dataset.paid })).filter(p => p.amount);
    if (!people.length) return toast('금액을 넣어주세요');
    if (people.reduce((a, p) => a + p.amount, 0) > -t.amount) return toast('받을 돈이 결제 금액보다 커요');
    t.split = { people }; sheet.close(); toast('정산을 저장했어요');
  },
  unsplit: t => { delete t.split; sheet.close(); },
  paid: (t, el) => { const p = t.split.people[+el.dataset.i]; p.paid = !p.paid; },
  copy: t => {
    const who = t.split.people.filter(p => !p.paid);
    if (!who.length) return toast('모두 받았어요');
    copy(`${t.date.slice(5).replace('-', '/')} ${t.who} ${won(-t.amount)} 정산 부탁해!\n` + who.map(p => `${p.name} ${won(p.amount)}`).join('\n'));
  },
  saveNew: () => {
    const who = $('#n-who').value.trim() || '직접 입력', amt = num($('#n-amt').value), date = $('#n-date').value || today(), cat = $('#f-cat').value;
    if (!amt) return toast('금액을 넣어주세요');
    add([{ id: 'm' + Date.now(), date, time: '00:00:00', who, method: '직접', amount: C.catOf(cat)[1] === 'income' ? amt : -amt, src: 'manual', cat: cat || undefined, locked: !!cat }]);
    sheet.close(); toast('적었어요');
  },
  sms: () => importSMS($('#sms').value),
  goals: () => {
    S.settings.budget = num($('#budget').value); S.settings.yearGoal = num($('#goal').value);
    document.querySelectorAll('[data-limit]').forEach(i => S.settings.limits[i.dataset.limit] = num(i.value));
    toast('저장했어요');
  },
  backup: async () => {
    const file = new File([JSON.stringify({ type: 'chongmu-backup', ...S })], `총무백업_${today()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad/.test(navigator.userAgent)) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  wipe: () => { if (confirm('정말 모두 지울까요? 되돌릴 수 없어요.')) { S = fresh(); toast('지웠어요'); } }
};
function importSMS(text) {
  const { list, failed } = C.parseSMS(text, today());
  if (!list.length) return toast('읽을 수 있는 결제 문자가 없어요');
  const r = add(list);
  say('bot', `문자에서 <b>${r.added}건</b> 추가했어요${r.matched ? `, ${r.matched}건은 이미 있었어요` : ''}${failed.length ? `. ${failed.length}건은 못 읽었어요` : ''}.<br><small>금액과 가게 이름이 맞는지 확인해 주세요.</small>` + list.slice(0, 8).map(x => row(S.tx.find(t => t.id === x.id) || { ...x, cat: C.classify(x, S.settings) })).join(''));
  tab = 'home'; save(); render(true);
}
async function onFile(input) {
  const files = [...input.files], kind = input.dataset.file;
  try {
    if (kind === 'xls') {
      let added = 0, matched = 0;
      for (const f of files) {
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const r = add(C.parseKB(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' })));
        added += r.added; matched += r.matched;
      }
      say('bot', `KB 내역 <b>${added}건</b>을 새로 담았어요${matched ? `. 직접 적은 ${matched}건과는 합쳤어요` : ''}. 👌`);
    } else if (kind === 'smsfile') return importSMS(await files[0].text());
    else {
      const d = JSON.parse(await files[0].text());
      if (kind === 'settings') {
        if (d.type !== 'chongmu-settings') throw new Error('설정 파일이 아니에요');
        const { type, ...rest } = d; S.settings = { ...S.settings, ...rest }; reclassify(); toast('설정을 적용했어요');
      } else {
        if (d.type !== 'chongmu-backup' || !Array.isArray(d.tx)) throw new Error('백업 파일이 아니에요');
        if (S.tx.length && !confirm('지금 데이터를 백업 내용으로 바꿀까요?')) return;
        const { type, ...rest } = d; S = { ...fresh(), ...rest }; toast('복원했어요');
      }
    }
    save(); render(tab === 'home');
  } catch (e) { toast('가져오지 못했어요: ' + e.message); }
  finally { input.value = ''; }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act],[data-tab],[data-chip],#plus'); if (!b) return;
  if (b.id === 'plus') return newSheet();
  if (b.dataset.tab) { tab = b.dataset.tab; return render(tab === 'home'); }
  if (b.dataset.chip) return send(b.dataset.chip);
  const act = b.dataset.act, t = b.dataset.id ? byId(b.dataset.id) : null;
  if (b.dataset.id && !t) return toast('이미 지워졌거나 은행 내역과 합쳐졌어요');
  acts[act](t, b);
  save();
  if (!['edit', 'splitEdit', 'more', 'even', 'close', 'copy', 'sms'].includes(act)) render(tab === 'home');
});
document.addEventListener('change', e => {
  if (e.target.dataset.file) return onFile(e.target);
  if (e.target.dataset.change === 'month') { month = e.target.value; render(); }
  if (e.target.dataset.change === 'cat') { catFilter = e.target.value; render(); }
});
document.addEventListener('input', e => { if (e.target.dataset.input === 'q') { query = e.target.value; $('#results').innerHTML = results(); } });
$('#form').addEventListener('submit', e => { e.preventDefault(); const i = $('#text'); send(i.value); i.value = ''; });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
render(true);
})();
