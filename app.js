(() => {
'use strict';
const KEY = 'gagyebu-v1', $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const num = v => Number(String(v).replace(/[^0-9]/g, '')) || 0;
const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const icon = c => (L.CATS.find(x => x[0] === c) || L.CATS[9])[1];
const fresh = () => ({ tx: [], usage: [], seen: [], rules: {}, fixed: [], checked: {}, goal: { name: '휴대폰', target: 1000000, saved: 0 }, settings: { payday: 25, budget: 600000, override: {} } });
let S = fresh(), tab = 'home', shift = 0, draft = null, filt = '';
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) S = { ...S, ...d, settings: { ...S.settings, ...d.settings } }; }
catch (e) { alert('저장된 내용을 읽지 못했어요. 백업 파일이 있으면 설정에서 복원하세요.'); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('저장하지 못했어요'); } };
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); try { t.hidePopover(); t.showPopover(); } catch (e) {} clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); };
const sheet = $('#sheet');
const open = html => { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); formatAll(); };
// 금액 칸은 치는 동안 천 단위 콤마를 붙인다. 커서 뒤의 숫자 개수를 유지해 위치를 지킨다
const MONEY = '#g-add,#g-target,#s-budget,#s-over,#f-amt,.sp .a,#text';
function commas(el) {
  const v = el.value, out = el.id === 'text'
    ? v.replace(/\d[\d,]*/g, m => m.replace(/,/g, '').replace(/\B(?=(\d{3})+$)/g, ','))
    : v.replace(/\D/g, '').replace(/\B(?=(\d{3})+$)/g, ',');
  if (out === v) return;
  let after = v.slice(el.selectionEnd ?? v.length).replace(/,/g, '').length, pos = out.length;
  while (after > 0 && pos > 0) if (out[--pos] !== ',') after--;
  el.value = out;
  if (document.activeElement === el) el.setSelectionRange(pos, pos);
}
const formatAll = () => $$(MONEY).forEach(commas);
document.addEventListener('input', e => { if (e.target.matches(MONEY) && !e.isComposing) commas(e.target); });
const viewDate = () => shift ? L.cycle(today(), S.settings.payday, shift).start : today();
const pending = () => S.tx.flatMap(t => (t.split || []).map((p, i) => ({ t, p, i })).filter(x => !x.p.paid));

const money = n => `${Math.round(n).toLocaleString('ko-KR')}<i>원</i>`;
const bar = pct => `<div class="bar"><i style="width:${pct}%"></i></div>`;
const TINT = { 식비: '#ffefe0', 동백전: '#fff3d6', 쿠팡: '#e8eefc', 카카오페이: '#fff8c2', 교통: '#e1f3ea', '경조·송금': '#fde8ee', 쇼핑: '#f0eafd', 생활: '#e0f2f7' };
const tint = c => TINT[c] || '#f0f1f3';
const views = {
  home() {
    const s = L.summary(S, viewDate(), today()), pct = s.budget ? Math.max(0, Math.min(100, s.left / s.budget * 100)) : 0;
    const cats = [...new Set(s.list.map(t => t.cat))];
    if (filt && !cats.includes(filt)) filt = '';
    let h = `<header><b>내 가계부</b><button class="round" data-act="prev" aria-label="이전 달">‹</button><span>${md(s.start)} ~ ${md(s.end)}</span><button class="round" data-act="next" aria-label="다음 달" ${shift >= 0 ? 'disabled' : ''}>›</button></header>
    <section class="bank ${s.left < 0 ? 'neg' : ''}"><small>${shift ? '그 달에 남은 생활비' : '남은 생활비'}</small><h1>${money(s.left)}</h1>${bar(pct)}
    <div class="two"><span>${won(s.spent)} 씀 / ${won(s.budget)}</span><span>${s.rest ? `D-${s.rest}` : ''}</span></div>${s.rest ? `<div class="two"><span>하루에 ${won(s.daily)}</span></div>` : ''}
    <div class="act"><button data-act="add">적기</button><button data-act="bell">가져오기</button></div></section>${!shift && I?.rows.length ? `<button class="btn news" data-act="review">새 출금 ${I.rows.length}건 확인하기</button>` : ''}<section class="sheet"><h3>최근 내역</h3>`;
    if (!s.list.length) return h + '<p class="empty">아직 적은 내역이 없어요.<br>“적기”를 누르거나 아래에 “점심 9000”처럼 써보세요.</p></section>';
    if (cats.length > 1) h += `<div class="chips filter">${['', ...cats].map(c => `<button data-act="filter" data-v="${c}" class="${c === filt ? 'on' : ''}">${c || '전체'}</button>`).join('')}</div>`;
    const list = filt ? s.list.filter(t => t.cat === filt) : s.list;
    let day = '';
    for (const t of list) {
      if (t.date !== day) { day = t.date; h += `<div class="day"><span>${day === today() ? '오늘' : `${md(day)} ${'일월화수목금토'[new Date(day).getUTCDay()]}`}</span><span>${won(list.filter(x => x.date === day).reduce((a, x) => a + L.mine(x), 0))}</span></div>`; }
      h += `<button class="row" data-act="edit" data-id="${t.id}"><span class="ic" style="--bg:${tint(t.cat)}">${icon(t.cat)}</span><span class="g"><b>${esc(t.memo || t.cat)}</b><small>${esc(t.cat)}${t.split ? ` · ${won(t.amount)} 중 내 몫` : ''}</small></span><b>-${won(L.mine(t))}</b></button>`;
    }
    return h + '</section>';
  },
  fixed() {
    const c = L.cycle(today(), S.settings.payday), list = L.fixedIn(S.fixed, c, S.settings.payday), done = S.checked[c.start] || [];
    const left = list.filter(f => !done.includes(f.id));
    return `<h2>고정비 체크</h2><small>${md(c.start)} ~ ${md(c.end)} · 나간 것을 눌러 표시하세요</small><div class="bank"><small>아직 확인 안 한 금액 · ${left.length}건</small><h1>${money(left.reduce((a, f) => a + f.amount, 0))}</h1></div>` +
      (list.map(f => `<div class="row ${done.includes(f.id) ? 'done' : ''}"><button class="ic" data-act="check" data-id="${f.id}" aria-label="${esc(f.name)} 확인">${done.includes(f.id) ? '✓' : '○'}</button><button class="g" data-act="fixedEdit" data-id="${f.id}" style="text-align:left"><b>${esc(f.name)}</b><small class="${!done.includes(f.id) && f.date < today() ? 'over' : ''}">${md(f.date)}${f.every ? ` · ${f.every}개월마다` : ''}${done.includes(f.id) ? ' · 확인함' : f.date < today() ? ' · 날짜 지남, 통장 확인' : f.date === today() ? ' · 오늘' : ''}</small></button><b>${won(f.amount)}</b></div>`).join('') || '<p class="empty">설정에서 내 설정 파일을 불러오거나<br>아래 버튼으로 추가하세요.</p>') +
      '<button class="btn alt" data-act="fixedNew">＋ 고정비 추가</button>';
  },
  split() {
    const due = pending(), all = S.tx.filter(t => t.split).sort((a, b) => b.date.localeCompare(a.date));
    return `<h2>정산</h2><div class="bank"><small>아직 받을 돈</small><h1>${money(due.reduce((a, x) => a + x.p.amount, 0))}</h1></div><button class="btn" data-act="bill">🍽️ 메뉴로 나눠 내기</button>` +
      (all.map(t => `<div class="day"><span>${md(t.date)} ${esc(t.memo || t.cat)} · ${won(t.amount)}</span><span>내 몫 ${won(L.mine(t))}</span></div>${t.split.map((p, i) => `<div class="row ${p.paid ? 'done' : ''}"><span class="g"><b>${esc(p.name)}</b><small>${p.paid ? '받음' : '안 받음'}</small></span><b>${won(p.amount)}</b><button class="mini" data-act="paid" data-id="${t.id}" data-i="${i}">${p.paid ? '취소' : '받음'}</button></div>`).join('')}<div class="pair"><button class="mini" data-act="copy" data-id="${t.id}">요청 문구 복사</button><button class="mini" data-act="edit" data-id="${t.id}">이름·금액 수정</button></div>`).join('') || '<p class="empty">메뉴별로 나누려면 위 버튼,<br>똑같이 나누려면 ＋에서 인원을 고르세요.</p>');
  },
  goal() {
    const g = S.goal, rest = Math.max(0, g.target - g.saved), pct = g.target ? Math.min(100, g.saved / g.target * 100) : 0;
    return `<h2>${esc(g.name)} 모으기</h2><section class="bank"><small>지금까지 모은 돈</small><h1>${money(g.saved)}</h1>${bar(pct)}<div class="two"><span>목표 ${won(g.target)} · ${Math.round(pct)}%</span><span>${rest ? won(rest) + ' 남음' : '다 모았어요!'}</span></div></section>
    ${rest ? `<small style="margin-top:8px">월 5만 원이면 ${Math.ceil(rest / 50000)}개월, 10만 원이면 ${Math.ceil(rest / 100000)}개월</small>` : ''}
    <label>이번에 넣은 금액<input id="g-add" inputmode="numeric"></label><button class="btn" data-act="deposit">넣기</button><button class="btn alt" data-act="withdraw">빼기</button>
    <label>목표 이름<input id="g-name" value="${esc(g.name)}"></label><label>목표 금액<input id="g-target" inputmode="numeric" value="${g.target}"></label><button class="btn alt" data-act="goalSave">목표 저장</button>`;
  },
  set() {
    const s = S.settings, c = L.cycle(today(), s.payday);
    return `<h2>설정</h2><label>월급날 (1~28일)<input id="s-pay" inputmode="numeric" value="${s.payday}"></label><label>한 달 생활비<input id="s-budget" inputmode="numeric" value="${s.budget}"></label><label>이번 달(${md(c.start)}~)만 다른 금액 (비우면 위 금액)<input id="s-over" inputmode="numeric" value="${s.override[c.start] ?? ''}"></label><label>생활비 통장 계좌번호 끝 3자리 (알림 가져오기용)<input id="s-acct" inputmode="numeric" maxlength="3" value="${esc(s.account || '')}"></label><label>자동 가져오기 주소 (비우면 끔)<input id="s-feed" value="${esc(s.feed || '')}" placeholder="https://script.google.com/macros/s/…/exec" autocapitalize="off" autocorrect="off"></label><label>열쇠<input id="s-key" type="password" value="${esc(s.feedKey || '')}" autocomplete="off"></label><button class="btn" data-act="setSave">저장</button>
    <label>내 설정 파일 (고정비·목표·예산)<input type="file" data-file="setup" accept=".json"></label>
    <label style="margin-top:24px">백업 — 내용은 이 휴대폰에만 있어요</label><button class="btn alt" data-act="backup">백업 파일 저장</button><label>백업에서 복원 (지금 내용을 바꿔요)<input type="file" data-file="restore" accept=".json"></label>
    <button class="btn red" data-act="wipe">모두 지우기</button>`;
  }
};
function render() {
  $('#view').innerHTML = views[tab]();
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#bar').hidden = !(tab === 'home' || tab === 'split');
  $('#plus').hidden = tab === 'home';
  formatAll();
}

/* 키패드 입력·수정 창. draft를 고친 뒤 저장할 때만 S에 반영 */
function entry(t) {
  draft = t ? JSON.parse(JSON.stringify(t)) : { id: '', date: today(), amount: 0, cat: '식비', memo: '' };
  draft.typedCat = !!t;
  drawEntry();
}
function drawEntry() {
  const d = draft, n = 1 + (d.split?.length || 0);
  open(`<div id="amt">${won(d.amount)}</div><div class="chips">${L.CATS.map(c => `<button data-act="cat" data-v="${c[0]}" class="${c[0] === d.cat ? 'on' : ''}">${c[1]} ${c[0]}</button>`).join('')}</div>
  ${d.cat === '동백전' ? '<small>충전한 금액만 적으세요. 동백전으로 결제한 건은 따로 적지 않아요.</small>' : ''}
  <div class="pad">${['1','2','3','4','5','6','7','8','9','00','0','⌫'].map(k => `<button data-act="key" data-v="${k}">${k}</button>`).join('')}</div>
  <div class="pair"><input class="field" id="e-memo" placeholder="메모 (선택)" value="${esc(d.memo)}"><input class="field" id="e-date" type="date" value="${d.date}"></div>
  <label>나눠 내기 (나 포함 인원)<select id="e-people">${[1,2,3,4,5,6,7,8].map(i => `<option value="${i}" ${i === n ? 'selected' : ''}>${i === 1 ? '안 나눔' : i + '명'}</option>`).join('')}</select></label>
  ${(d.split || []).map((p, i) => `<div class="pair sp"><input class="field n" value="${esc(p.name)}" aria-label="이름"><input class="field a" inputmode="numeric" value="${p.amount}" aria-label="금액"></div>`).join('')}
  <button class="btn" data-act="saveEntry">저장</button>${d.id ? '<button class="btn red" data-act="delEntry">삭제</button>' : ''}<button class="btn alt" data-act="close">닫기</button>`);
}
// 창을 다시 그리기 전에 손으로 친 값을 draft에 옮긴다
function keep() {
  if (!$('#e-memo')) return;
  draft.memo = $('#e-memo').value.trim(); draft.date = $('#e-date').value || today();
  $$('.sp').forEach((r, i) => Object.assign(draft.split[i], { name: r.querySelector('.n').value.trim() || '친구' + (i + 1), amount: num(r.querySelector('.a').value) }));
}
const even = n => n > 1 ? L.split(draft.amount, n).map((p, i) => ({ ...p, name: draft.split?.[i]?.name || p.name, paid: !!draft.split?.[i]?.paid })) : undefined;
function fixedSheet(f) {
  f = f || { id: '', name: '', amount: '', day: S.settings.payday };
  open(`<h2>고정비</h2><label>이름<input id="f-name" value="${esc(f.name)}"></label><label>금액<input id="f-amt" inputmode="numeric" value="${f.amount}"></label><label>나가는 날 (1~28)<input id="f-day" inputmode="numeric" value="${f.day}"></label><label>주기<select id="f-every">${[[0,'매달'],[2,'2개월마다'],[3,'3개월마다'],[6,'6개월마다'],[12,'1년마다']].map(([v, n]) => `<option value="${v}" ${v === (f.every || 0) ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>처음 나가는 달<input id="f-first" type="month" value="${f.first || today().slice(0, 7)}"></label><button class="btn" data-act="fixedSave" data-id="${f.id}">저장</button>${f.id ? `<button class="btn red" data-act="fixedDel" data-id="${f.id}">삭제</button>` : ''}<button class="btn alt" data-act="close">닫기</button>`);
}
/* 메뉴로 나눠 내기 */
// 사진 글자 읽기. 모두 휴대폰 안에서 처리하고 처음 쓸 때만 인식 파일을 받는다
let ocrWorker = null;
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error()); }; document.head.append(s); });
async function readPhoto(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 2000 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
  cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  const g = cv.getContext('2d'); g.filter = 'grayscale(1) contrast(1.3)'; g.drawImage(img, 0, 0, cv.width, cv.height);
  if (!ocrWorker) {
    if (!window.Tesseract) await loadScript('ocr/tesseract.min.js');
    const base = new URL('ocr/', location.href).href;
    ocrWorker = await Tesseract.createWorker('kor', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, workerBlobURL: false, errorHandler: () => {} });
    await ocrWorker.setParameters({ preserve_interword_spaces: '1' });
  }
  const { data } = await ocrWorker.recognize(cv);
  return data.text.split('\n').map(l => l.trim()).filter(Boolean).join('\n');
}
async function photo(input) {
  const file = input.files[0], bill = B, status = $('#b-status');
  if (!file) return;
  input.disabled = true; status.textContent = '사진을 읽는 중이에요… 처음에는 시간이 더 걸려요';
  let text = '';
  try { text = await readPhoto(file); }
  catch (e) { ocrWorker = null; }
  if (B !== bill || !status.isConnected) return; // 그사이 창을 닫았으면 버린다
  keepBill();
  if (text) B.text = [B.text.trim(), text].filter(Boolean).join('\n');
  drawBill();
  $('#b-status').textContent = text ? '읽었어요. 틀린 글자와 가격을 고치고, 안 시킨 줄은 지운 뒤 “메뉴 읽기”를 누르세요' : '사진을 읽지 못했어요. 인터넷 연결을 확인하거나 더 밝고 반듯하게 찍어주세요';
}
let B = null;
function drawBill() {
  const top = sheet.scrollTop;
  open(`<h2>메뉴로 나눠 내기</h2>
  <label>같이 먹은 사람 (나 빼고, 쉼표로 구분)<input id="b-names" value="${esc(B.people)}" placeholder="민수, 지영"></label>
  <label class="btn alt file">📷 메뉴판·영수증 사진 넣기<input type="file" id="b-photo" accept="image/*"></label><small id="b-status">사진은 휴대폰 안에서만 읽어요</small>
  <label>메뉴와 가격 (한 줄에 하나)<textarea class="field" id="b-text" rows="4" placeholder="삼겹살 14,000 x3&#10;냉면 8,000&#10;소주 5,000 2병">${esc(B.text)}</textarea></label>
  <small>메뉴판·영수증 사진에서 글자를 길게 눌러 복사한 뒤 붙여넣어도 돼요. 잘못 읽힌 곳은 고쳐 주세요.</small>
  <button class="btn alt" data-act="billRead">메뉴 읽기</button>
  ${B.items.map((it, n) => `<div class="item"><div class="pair"><b class="g">${esc(it.name)}</b><span>${won(it.price)}</span></div><div class="chips"><button data-act="billQty" data-n="${n}" data-d="-1" aria-label="수량 줄이기">－</button><button class="qty" tabindex="-1">${it.qty}개</button><button data-act="billQty" data-n="${n}" data-d="1" aria-label="수량 늘리기">＋</button>${B.names.map((name, i) => `<button data-act="billWho" data-n="${n}" data-i="${i}" class="${it.who[i] ? 'on' : ''}">${esc(name)}</button>`).join('')}</div></div>`).join('')}
  ${B.items.length ? billTotal() : ''}
  <button class="btn alt" data-act="close">닫기</button>`);
  sheet.scrollTop = top;
}
function billTotal() {
  const r = L.bill(B.names, B.items), none = B.items.filter(it => !it.who.some(Boolean)).length;
  return `<div class="day"><span>합계</span><span>${won(r.total)}</span></div>${B.names.map((n, i) => `<div class="row"><span class="g">${esc(n)}</span><b>${won(r.share[i])}</b></div>`).join('')}${none ? `<small class="over">먹은 사람이 없는 메뉴 ${none}개는 합계에서 빠졌어요</small>` : ''}<input class="field" id="b-memo" placeholder="가게 이름 (선택)" value="${esc(B.memo)}" style="margin-top:8px"><button class="btn" data-act="billSave">내가 계산했어요 · 저장</button>`;
}
// 입력칸 값을 B에 옮긴다
function keepBill() {
  B.people = $('#b-names').value; B.text = $('#b-text').value; B.memo = $('#b-memo')?.value.trim() || B.memo;
}
/* 은행 알림 파일 가져오기. 고른 대로만 반영하고, 한 번 처리한 알림은 다시 안 보인다 */
let I = null;
function plan(items) {
  const used = new Set();
  return items.map(a => {
    const c = L.cycle(a.date, S.settings.payday), fixed = L.fixedIn(S.fixed, c, S.settings.payday);
    const done = S.checked[c.start] || [], rule = S.rules[a.who];
    const cat = L.guess(a.who + ' ' + a.kind);
    let choice = 'cat:' + cat, note = '';
    // 금액만 같다고 고정비로 보지 않는다. 생활비가 분명한 곳(동백전·쿠팡 등)은 빼고, 나가는 날 앞뒤 3일만
    const same = cat === '기타' && fixed.find(f => f.amount === a.amount && !done.includes(f.id) && !used.has(f.id) && Math.abs(Date.parse(f.date) - Date.parse(a.date)) <= 3 * 864e5);
    if (S.settings.account && a.tail !== S.settings.account) { choice = 'skip'; note = '생활비 통장이 아니에요'; }
    else if (same) { choice = 'fix:' + same.id; note = '금액이 같아 고정비로 골랐어요'; }
    else if (a.self) { choice = 'skip'; note = '내 계좌로 보낸 돈'; }
    else if (rule && (!rule.startsWith('fix:') || fixed.some(f => 'fix:' + f.id === rule))) choice = rule;
    else if (S.tx.some(t => t.date === a.date && t.amount === a.amount && (cat === '기타' || t.cat === cat))) { choice = 'skip'; note = '같은 날 같은 금액이 이미 있어요'; }
    if (choice.startsWith('fix:')) used.add(choice.slice(4));
    return { ...a, choice, first: choice, note, fixed };
  });
}
function drawImport() {
  const opt = (v, label, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
  open(`<h2>알림 가져오기</h2><small>출금 ${I.rows.length}건 · 어디로 넣을지 확인하세요${I.income ? ` · 입금 ${I.income}건은 넣지 않아요` : ''}${I.bad ? ` · 못 읽은 알림 ${I.bad}건` : ''}</small>
  ${I.rows.map((r, n) => `<div class="item"><div class="pair"><b class="g">${esc(r.who)}</b><b>${won(r.amount)}</b></div><small>${md(r.date)} ${r.time} · ${esc(r.kind)} · 계좌 끝 ${esc(r.tail)}${r.note ? ' · ' + r.note : ''}</small><select class="field pick" data-n="${n}" aria-label="넣을 곳">${opt('skip', '넣지 않기', r.choice)}<optgroup label="생활비">${L.CATS.map(c => opt('cat:' + c[0], c[0], r.choice)).join('')}</optgroup><optgroup label="고정비 확인 표시">${r.fixed.map(f => opt('fix:' + f.id, f.name, r.choice)).join('')}</optgroup></select></div>`).join('')}
  <button class="btn" data-act="importSave">이대로 반영</button><button class="btn alt" data-act="close">닫기</button>`);
  sheet.scrollTop = 0;
}
// 알림 글들을 읽어 사용 내역은 바로 넣고, KB 출금은 확인할 목록(I)으로 만든다
function ingest(parts) {
  const seen = new Set(S.seen), have = new Set(S.usage.map(u => u.key)), out = [], used = [];
  let found = 0, income = 0, bad = 0;
  for (const p of parts) {
    const r = L.alerts(p.text, today()), u = L.usage(p.text, p.date);
    found += r.items.length + u.length; bad += r.bad;
    for (const a of r.items) if (!seen.has(a.key)) { seen.add(a.key); if (a.out) out.push(a); else income++; }
    for (const x of u) if (!have.has(x.key)) { have.add(x.key); used.push({ ...x, id: uid() }); }
  }
  if (used.length) { S.usage = [...S.usage, ...used].slice(-3000); save(); }
  out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  I = out.length ? { rows: plan(out), income, bad } : null;
  return { used, found };
}
async function importFile(input) {
  try {
    const text = await input.files[0].text(); sheet.close();
    const { used, found } = ingest([{ text, date: today() }]);
    render();
    if (I) return drawImport();
    if (used.length) return toast(`사용 내역 ${used.length}건 넣었어요 (생활비에서는 안 빼요)${used.some(u => u.undated) ? ' · 날짜 없는 건은 오늘로 적었어요' : ''}`);
    if (found) return toast('이미 다 넣은 내용이에요');
    // 못 읽으면 내용을 보여준다. 고치려면 실제 문구가 필요하다
    open(`<h2>알림을 읽지 못했어요</h2><small>아래 화면을 캡처해 보내주세요. 이름과 계좌번호는 가려도 돼요.</small><textarea class="field" rows="12" readonly>${esc(text.slice(-1500) || '(파일이 비어 있어요)')}</textarea><button class="btn alt" data-act="close">닫기</button>`);
  } catch (e) { toast('파일을 읽지 못했어요'); }
  finally { input.value = ''; }
}
// 구글 시트에 쌓인 알림을 앱을 열 때 받아온다. 주소를 설정하지 않으면 아무것도 보내지 않는다
let syncing = false;
async function sync(loud) {
  const { feed, feedKey } = S.settings;
  if (!feed || syncing) { if (loud && !feed) toast('설정에서 자동 가져오기 주소를 넣어주세요'); return; }
  syncing = true;
  try {
    const d = await (await fetch(`${feed}?key=${encodeURIComponent(feedKey || '')}`, { cache: 'no-store' })).json();
    if (!d.ok) throw new Error();
    const local = at => { const t = new Date(at); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
    if (sheet.open) return;
    const { used } = ingest(d.items.map(x => ({ text: x.text, date: local(x.at) })));
    render();
    if (loud) toast(I ? `새 출금 ${I.rows.length}건` : used.length ? `사용 내역 ${used.length}건 넣었어요` : '새 알림이 없어요');
  } catch (e) { if (loud) toast('가져오지 못했어요. 주소와 열쇠, 인터넷을 확인해주세요'); }
  finally { syncing = false; }
}
function drawUsage() {
  const c = L.cycle(viewDate(), S.settings.payday);
  const list = S.usage.filter(u => u.date >= c.start && u.date <= c.end).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const bal = [...S.usage].filter(u => u.app === '동백전').sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];
  open(`<h2>동백전·카카오페이 사용</h2><small>${md(c.start)} ~ ${md(c.end)} · 생활비에서는 빼지 않고 어디에 썼는지만 보여줘요</small>` +
    ['동백전', '카카오페이'].map(a => { const l = list.filter(u => u.app === a); return l.length ? `<div class="day"><span>${a} ${l.length}건${a === '동백전' && bal?.balance != null ? ` · 잔액 ${won(bal.balance)}` : ''}</span><span>${won(l.reduce((s, u) => s + u.amount, 0))}</span></div>` + l.map(u => `<div class="row"><span class="g"><b>${esc(u.who)}</b><small>${md(u.date)} ${u.time} ${u.kind}</small></span><b>${won(u.amount)}</b><button class="mini" data-act="usageDel" data-id="${u.id}" aria-label="삭제">✕</button></div>`).join('') : ''; }).join('') +
    (list.length ? '' : '<p class="empty">아직 가져온 사용 내역이 없어요.</p>') + '<button class="btn alt" data-act="close">닫기</button>');
}
const byId = id => S.tx.find(t => t.id === id);
const acts = {
  close: () => sheet.close(),
  filter: b => { filt = b.dataset.v; },
  add: () => entry(),
  review: () => drawImport(),
  sync: () => { sheet.close(); sync(true); },
  bell: () => open(`<h2>알림 가져오기</h2><small>자동 가져오기를 설정했거나, 단축어가 쌓아 둔 파일을 고르세요</small>${S.settings.feed ? '<button class="btn" data-act="sync">지금 새 알림 받기</button>' : ''}<label class="btn alt file">은행·페이 알림 파일 고르기<input type="file" id="alerts"></label><button class="btn alt" data-act="usage">동백전·카카오페이 사용 내역</button><button class="btn alt" data-act="close">닫기</button>`),
  usage: () => { drawUsage(); sheet.scrollTop = 0; },
  usageDel: b => { if (confirm('이 사용 내역을 지울까요?')) { S.usage = S.usage.filter(u => u.id !== b.dataset.id); drawUsage(); } },
  importSave: () => {
    let added = 0, fixed = 0;
    for (const r of I.rows) {
      const v = r.choice;
      if (v !== r.first && !r.self) S.rules[r.who] = v; // 바꾼 선택은 다음에도 쓴다
      if (v.startsWith('cat:')) { S.tx.push({ id: uid(), date: r.date, amount: r.amount, cat: v.slice(4), memo: r.who }); added++; }
      if (v.startsWith('fix:')) {
        const k = L.cycle(r.date, S.settings.payday).start, l = S.checked[k] || [];
        if (!l.includes(v.slice(4))) S.checked[k] = [...l, v.slice(4)];
        fixed++;
      }
      S.seen.push(r.key);
    }
    S.seen = S.seen.slice(-2000); I = null;
    sheet.close(); shift = 0; toast(`생활비 ${added}건, 고정비 ${fixed}건 반영했어요`);
  },
  bill: () => { B = { people: '', text: '', memo: '', names: ['나'], items: [] }; drawBill(); sheet.scrollTop = 0; },
  billRead: () => {
    keepBill();
    const names = ['나', ...B.people.split(/[,，、]/).map(s => s.trim()).filter(Boolean)], items = L.menu(B.text);
    if (names.length < 2) return toast('같이 먹은 사람을 적어주세요');
    if (!items.length) return toast('“냉면 8,000”처럼 가격을 같이 적어주세요');
    B.names = names; B.items = items.map(it => ({ ...it, who: names.map(() => true) })); drawBill();
    toast('처음엔 모두 선택(공통)이에요. 안 먹은 사람을 눌러 빼세요');
  },
  billWho: b => { keepBill(); const w = B.items[+b.dataset.n].who; w[+b.dataset.i] = !w[+b.dataset.i]; drawBill(); },
  billQty: b => { keepBill(); const it = B.items[+b.dataset.n]; it.qty = Math.max(1, it.qty + +b.dataset.d); drawBill(); },
  billSave: () => {
    keepBill();
    const r = L.bill(B.names, B.items);
    if (!r.total) return toast('나눌 금액이 없어요');
    const split = B.names.slice(1).map((name, i) => ({ name, amount: r.share[i + 1], paid: false })).filter(p => p.amount);
    S.tx.push({ id: uid(), date: today(), amount: r.total, cat: '식비', memo: B.memo || '함께 먹기', ...(split.length && { split }) });
    sheet.close(); shift = 0; toast(`내 몫 ${won(r.share[0])}만 적었어요`);
  },
  prev: () => shift--, next: () => shift = Math.min(0, shift + 1),
  edit: b => entry(byId(b.dataset.id)),
  cat: b => { keep(); draft.cat = b.dataset.v; draft.typedCat = true; drawEntry(); },
  key: b => {
    const k = b.dataset.v, s = String(draft.amount || '');
    draft.amount = k === '⌫' ? Number(s.slice(0, -1)) : Math.min(99999999, Number(s + k));
    $('#amt').textContent = won(draft.amount);
    if (draft.split) { const e = even(draft.split.length + 1); $$('.sp .a').forEach((i, x) => i.value = e[x].amount); formatAll(); }
  },
  saveEntry: () => {
    keep();
    if (!draft.amount) return toast('금액을 눌러주세요');
    if ((draft.split || []).reduce((a, p) => a + p.amount, 0) > draft.amount) return toast('받을 돈이 결제 금액보다 커요');
    const { typedCat, ...t } = draft;
    if (!typedCat && t.memo) t.cat = L.guess(t.memo);
    if (t.id) S.tx[S.tx.findIndex(x => x.id === t.id)] = t; else S.tx.push({ ...t, id: uid() });
    sheet.close(); shift = 0; toast('적었어요');
  },
  delEntry: () => { if (confirm('이 내역을 지울까요?')) { S.tx = S.tx.filter(t => t.id !== draft.id); sheet.close(); } },
  check: b => { const k = L.cycle(today(), S.settings.payday).start, l = S.checked[k] || []; S.checked[k] = l.includes(b.dataset.id) ? l.filter(x => x !== b.dataset.id) : [...l, b.dataset.id]; },
  fixedNew: () => fixedSheet(), fixedEdit: b => fixedSheet(S.fixed.find(f => f.id === b.dataset.id)),
  fixedSave: b => {
    const every = +$('#f-every').value, f = { id: b.dataset.id || uid(), name: $('#f-name').value.trim(), amount: num($('#f-amt').value), day: Math.min(28, Math.max(1, num($('#f-day').value) || 1)) };
    if (!f.name || !f.amount) return toast('이름과 금액을 넣어주세요');
    if (every) f.every = every;
    const old = S.fixed.find(x => x.id === f.id);
    if (every || old?.first) f.first = $('#f-first').value || today().slice(0, 7);
    const i = S.fixed.findIndex(x => x.id === f.id); if (i < 0) S.fixed.push(f); else S.fixed[i] = f;
    sheet.close();
  },
  fixedDel: b => { if (confirm('이 고정비를 지울까요?')) { S.fixed = S.fixed.filter(f => f.id !== b.dataset.id); sheet.close(); } },
  paid: b => { const p = byId(b.dataset.id).split[+b.dataset.i]; p.paid = !p.paid; },
  copy: async b => {
    const t = byId(b.dataset.id), due = t.split.filter(p => !p.paid);
    if (!due.length) return toast('모두 받았어요');
    const text = `${md(t.date)} ${t.memo || t.cat} ${won(t.amount)} 정산 부탁해!\n` + due.map(p => `${p.name} ${won(p.amount)}`).join('\n');
    try { await navigator.clipboard.writeText(text); toast('복사했어요'); }
    catch (e) { open(`<label>길게 눌러 복사하세요</label><textarea class="field" rows="6" readonly>${esc(text)}</textarea><button class="btn alt" data-act="close">닫기</button>`); }
  },
  deposit: () => { const v = num($('#g-add').value); if (v) S.goal.saved += v; },
  withdraw: () => { const v = num($('#g-add').value); if (v) S.goal.saved = Math.max(0, S.goal.saved - v); },
  goalSave: () => { S.goal.name = $('#g-name').value.trim() || '목표'; S.goal.target = num($('#g-target').value); toast('저장했어요'); },
  setSave: () => {
    S.settings.payday = Math.min(28, Math.max(1, num($('#s-pay').value) || 25));
    S.settings.budget = num($('#s-budget').value);
    S.settings.account = $('#s-acct').value.replace(/\D/g, '');
    const feed = $('#s-feed').value.trim();
    if (feed && !/^https:\/\/script\.google\.com\//.test(feed)) return toast('주소는 https://script.google.com/ 으로 시작해야 해요');
    S.settings.feed = feed; S.settings.feedKey = $('#s-key').value.trim(); setTimeout(() => sync(true), 300);
    const k = L.cycle(today(), S.settings.payday).start, v = $('#s-over').value.trim();
    if (v) S.settings.override[k] = num(v); else delete S.settings.override[k];
    toast('저장했어요');
  },
  backup: async () => {
    const file = new File([JSON.stringify({ type: 'gagyebu-backup', ...S, settings: { ...S.settings, feed: undefined, feedKey: undefined } })], `가계부백업_${today()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad/.test(navigator.userAgent)) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  wipe: () => { if (confirm('정말 모두 지울까요? 되돌릴 수 없어요.')) { S = fresh(); toast('지웠어요'); } }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'plus') return entry();
  if (b.dataset.tab) { tab = b.dataset.tab; render(); $('#view').scrollTop = 0; return; }
  const act = b.dataset.act; if (!act) return;
  acts[act](b); save();
  if (!['key', 'cat', 'edit', 'fixedNew', 'fixedEdit', 'copy', 'bill', 'billRead', 'billWho', 'billQty', 'usage', 'usageDel', 'bell', 'add', 'review', 'sync'].includes(act)) render();
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.classList.contains('pick')) { I.rows[+el.dataset.n].choice = el.value; return; }
  if (el.id === 'alerts') return importFile(el);
  if (el.id === 'b-photo') return photo(el);
  if (el.id === 'e-people') { keep(); draft.split = even(+el.value); return drawEntry(); }
  if (!el.dataset.file) return;
  try {
    const d = JSON.parse(await el.files[0].text()), { type, ...rest } = d;
    if (el.dataset.file === 'setup') {
      if (type !== 'gagyebu-setup') throw new Error();
      // 고정비·목표·예산만 채운다. 이미 모은 금액은 덮어쓰지 않는다
      S.fixed = rest.fixed; S.settings = { ...S.settings, ...rest.settings, override: { ...rest.settings.override, ...S.settings.override } };
      if (!S.goal.saved) S.goal = rest.goal;
    } else {
      if (type !== 'gagyebu-backup' || !Array.isArray(rest.tx)) throw new Error();
      if (S.tx.length && !confirm('지금 내용을 백업으로 바꿀까요?')) return;
      const { feed, feedKey } = S.settings; S = { ...fresh(), ...rest }; Object.assign(S.settings, { feed, feedKey });
    }
    save(); toast('불러왔어요'); tab = 'home'; render();
  } catch (err) { toast('맞는 파일이 아니에요'); }
  finally { el.value = ''; }
});
$('#quick').addEventListener('submit', e => {
  e.preventDefault();
  const r = L.parse($('#text').value);
  if (!r) return toast('“점심 9000”처럼 금액을 같이 적어주세요');
  const t = { id: uid(), date: today(), amount: r.amount, cat: r.cat, memo: r.memo };
  if (r.people > 1) t.split = L.split(r.amount, r.people);
  S.tx.push(t); save(); $('#text').value = ''; $('#text').blur(); shift = 0; tab = 'home'; render();
  toast(`${r.cat} ${won(r.amount)} 적었어요 · 눌러서 수정`);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); sync(); } });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
render();
sync();
})();
