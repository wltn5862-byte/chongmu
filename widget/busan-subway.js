// 부산 2호선 냉정 ↔ 화명 열차 위치 위젯 (Scriptable)
// 데이터: 네이버 지도의 비공식 주소라 예고 없이 바뀌거나 막힐 수 있음

// 장산(0) → 양산 순서. 네이버 응답의 stationSeq와 같음
const STATIONS = ['장산','중동','해운대','동백','벡스코','센텀시티','민락','수영','광안','금련산','남천','경성대·부경대','대연','못골','지게골','문현','국제금융센터·부산은행','전포','서면','부암','가야','동의대','개금','냉정','주례','감전','사상','덕포','모덕','모라','구남','구명','덕천','수정','화명','율리','동원','금곡','호포','증산','부산대양산캠퍼스','남양산','양산'];

const ROUTES = [
  { from: '냉정', to: '화명', direction: 0 }, // 양산 방면
  { from: '화명', to: '냉정', direction: 1 }, // 장산 방면
];

// 네이버 응답 한 건 → { index, status, dest }
// 2027-01-02 실측 순서: N역 접근(statusCd 0) → 도착(1, moving 1) → 출발(moving 2~4 또는 statusCd 2) → N+1역 접근
function parseTrain(e) {
  const code = String(e.statusCd);
  const moving = String(e.movingStatus);
  let status = code === '0' ? '접근' : '도착';
  if (code === '2' || ['2', '3', '4'].includes(moving)) status = '출발';
  return { index: Number(e.stationSeq), status, dest: String(e.heading || '') };
}

// 행선지가 내릴 역까지 가는지. 행선지를 못 알아보면 포함한다
function reaches(dest, route) {
  const name = dest.replace(/(행|방면)$/, '').trim();
  const end = STATIONS.indexOf(name);
  if (end < 0) return true;
  const to = STATIONS.indexOf(route.to);
  return route.direction === 0 ? end >= to : end <= to;
}

// 탈 역으로 오고 있는 열차를 가까운 순서로
function upcoming(list, route) {
  const here = STATIONS.indexOf(route.from);
  return list
    .filter((e) => e.operatingStatus !== 'END')
    .map(parseTrain)
    .map((t) => ({ ...t, away: route.direction === 0 ? here - t.index : t.index - here }))
    .filter((t) => t.away >= 0 && !(t.away === 0 && t.status === '출발'))
    .filter((t) => reaches(t.dest, route))
    .sort((a, b) => a.away - b.away);
}

function label(t) {
  if (t.away === 0) return t.status === '도착' ? '지금 도착' : '진입 중';
  if (t.away === 1 && t.status === '출발') return '전 역 출발';
  return `${t.away}정거장 전`;
}

async function load(route) {
  const url = 'https://pts.map.naver.com/end-subway/api/realtime/location/subway/integrated'
    + `?direction=${route.direction}&routeId=70002&caller=pc_web&lang=ko`;
  const req = new Request(url);
  req.headers = { 'User-Agent': 'Mozilla/5.0' };
  req.timeoutInterval = 10;
  const json = await req.loadJSON();
  if (!Array.isArray(json)) throw new Error('응답 형식이 달라졌어요');
  return upcoming(json, route);
}

async function buildWidget() {
  const results = await Promise.all(ROUTES.map((r) =>
    load(r).then((trains) => ({ r, trains })).catch(() => ({ r, error: true }))));

  const w = new ListWidget();
  w.backgroundColor = Color.dynamic(new Color('#ffffff'), new Color('#1c1c1e'));
  w.setPadding(12, 14, 12, 14);
  const add = (text, size, color, bold) => {
    const t = w.addText(text);
    t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
    if (color) t.textColor = color;
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.7;
  };
  const green = new Color('#33a23d'); // 2호선

  results.forEach(({ r, trains, error }, i) => {
    if (i) w.addSpacer(8);
    add(`${r.from} → ${r.to}`, 12, green, true);
    if (error) add('불러오지 못했어요', 14);
    else if (!trains.length) add('오는 열차 없음', 14);
    else {
      add(label(trains[0]), 20, null, true);
      if (trains[1]) add(`다음 ${label(trains[1])}`, 12, Color.gray());
    }
  });

  w.addSpacer();
  const now = new Date();
  add(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')} 기준`, 10, Color.gray());
  w.refreshAfterDate = new Date(Date.now() + 60 * 1000); // 실제 주기는 iOS가 정함
  return w;
}

if (typeof config !== 'undefined') {
  const widget = await buildWidget();
  if (config.runsInWidget) Script.setWidget(widget);
  else await widget.presentLarge();
  Script.complete();
} else {
  module.exports = { STATIONS, ROUTES, parseTrain, upcoming, label };
}
