// 가족여행 플래너 — 학사일정 기반 여행 가능일 탐색 + 여행 계획
// 정적 PWA, localStorage 저장, 서버 없음.

const STORE_KEY = 'ftp_state_v1';

// ── 상태 ────────────────────────────────────────────────
let state = loadState();

function defaultState() {
  return {
    children: JSON.parse(JSON.stringify(SEED_CHILDREN)),
    events: JSON.parse(JSON.stringify(SEED_EVENTS)),
    holidays: JSON.parse(JSON.stringify(SEED_HOLIDAYS)),
    trips: [],
    settings: { examBuffer: 7, minTripDays: 2, useFieldTrip: false, scanDays: 420 },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.children && s.settings) return s;
    }
  } catch (e) { /* 손상된 저장분은 무시하고 초기화 */ }
  return defaultState();
}

function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

function uid() { return 'id' + Math.random().toString(36).slice(2, 9); }

// ── 날짜 유틸 (ISO yyyy-mm-dd 문자열, 사전순 비교 가능) ──
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function toDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function toStr(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function addDays(s, n) { const d = toDate(s); d.setDate(d.getDate() + n); return toStr(d); }
function dayOfWeek(s) { return toDate(s).getDay(); } // 0=일
function isWeekend(s) { const w = dayOfWeek(s); return w === 0 || w === 6; }
function diffDays(a, b) { return Math.round((toDate(b) - toDate(a)) / 86400000); }
function fmtK(s) {
  const d = toDate(s);
  const w = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()}(${w})`;
}
function fmtKFull(s) {
  const d = toDate(s);
  const w = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}(${w})`;
}

// ── 상태 계산: 아이별 날짜 상태 ─────────────────────────
// 'exam' 시험기간 / 'buffer' 시험 전 준비기간 / 'free' 방학·휴일 / 'school' 등교일
function holidayMap() {
  const m = new Map();
  state.holidays.forEach(h => m.set(h.date, h.name));
  return m;
}

function childStatus(childId, dateStr, hmap) {
  const evs = state.events.filter(e => e.childId === childId);
  for (const e of evs) {
    if (e.type === 'exam' && dateStr >= e.start && dateStr <= e.end) return 'exam';
  }
  const buf = state.settings.examBuffer;
  for (const e of evs) {
    if (e.type === 'exam') {
      const bufStart = addDays(e.start, -buf);
      if (dateStr >= bufStart && dateStr < e.start) return 'buffer';
    }
  }
  for (const e of evs) {
    if (e.type === 'busy' && dateStr >= e.start && dateStr <= e.end) return 'busy';
  }
  for (const e of evs) {
    if ((e.type === 'vacation' || e.type === 'dayoff') && dateStr >= e.start && dateStr <= e.end) return 'free';
  }
  if (hmap.has(dateStr) || isWeekend(dateStr)) return 'free';
  return 'school';
}

// ── 여행 가능 창(window) 탐색 ───────────────────────────
function findWindows() {
  const hmap = holidayMap();
  const start = todayStr();
  const N = state.settings.scanDays;
  const days = []; // {date, statuses:{childId:status}, blocked, allFree}
  for (let i = 0; i < N; i++) {
    const date = addDays(start, i);
    const statuses = {};
    let blocked = false, allFree = true;
    for (const c of activeChildren()) {
      const st = childStatus(c.id, date, hmap);
      statuses[c.id] = st;
      if (st === 'exam' || st === 'buffer' || st === 'busy') blocked = true;
      if (st !== 'free') allFree = false;
    }
    days.push({ date, statuses, blocked, allFree });
  }

  // 1단계: 전원 자유(allFree) 연속 구간
  const freeWindows = [];
  let run = null;
  for (const d of days) {
    if (d.allFree && !d.blocked) {
      if (!run) run = { start: d.date, end: d.date };
      else run.end = d.date;
    } else {
      if (run) { freeWindows.push(run); run = null; }
    }
  }
  if (run) freeWindows.push(run);

  const minLen = state.settings.minTripDays;
  const result = freeWindows
    .map(w => ({ ...w, len: diffDays(w.start, w.end) + 1, fieldTrip: {} }))
    .filter(w => w.len >= minLen);

  // 2단계: 교외체험학습 활용 시 확장
  if (state.settings.useFieldTrip) {
    const idxOf = new Map(days.map((d, i) => [d.date, i]));
    for (const w of result) {
      const cost = {}; activeChildren().forEach(c => cost[c.id] = 0);
      let s = idxOf.get(w.start), e = idxOf.get(w.end);
      // 양방향 그리디 확장: 하루씩, 초과하는 아이가 생기면 중단
      let extended = true;
      while (extended) {
        extended = false;
        for (const dir of [-1, 1]) {
          const ni = dir === -1 ? s - 1 : e + 1;
          if (ni < 0 || ni >= days.length) continue;
          const d = days[ni];
          if (d.blocked) continue;
          const trial = { ...cost };
          let ok = true;
          for (const c of activeChildren()) {
            if (d.statuses[c.id] === 'school') trial[c.id]++;
            if (trial[c.id] > (c.fieldTripDays || 0)) ok = false;
          }
          if (ok) {
            Object.assign(cost, trial);
            if (dir === -1) s = ni; else e = ni;
            extended = true;
          }
        }
      }
      w.extStart = days[s].date; w.extEnd = days[e].date;
      w.extLen = diffDays(w.extStart, w.extEnd) + 1;
      w.fieldTrip = cost;
    }
    // 같은 범위로 확장된 창은 기본 창이 가장 긴 것 하나만 남김
    const best = new Map();
    for (const w of result) {
      const key = w.extStart + '~' + w.extEnd;
      if (!best.has(key) || best.get(key).len < w.len) best.set(key, w);
    }
    result.length = 0;
    result.push(...best.values());
  }

  result.sort((a, b) => a.start < b.start ? -1 : 1);
  return { windows: result, days };
}

// ── 렌더링 공통 ─────────────────────────────────────────
const $ = sel => document.querySelector(sel);
let view = 'windows';
let calMonth = null; // 'yyyy-mm'

function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function childName(id) { const c = state.children.find(c => c.id === id); return c ? c.name : '?'; }
function gradeLabel(c) { return GRADE_NAMES[c.gradeIdx] || ''; }
// 여행일 계산에 포함되는 아이들 (excluded 토글은 설정 탭)
function activeChildren() { return state.children.filter(c => !c.excluded); }

function hasSample() { return state.events.some(e => e.sample); }

function render() {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
  const banner = hasSample()
    ? `<div class="banner">⚠️ 학사일정이 <b>예시 데이터</b>입니다. 설정 탭에서 각 학교 공지대로 수정하세요.
       <button class="linkbtn" onclick="clearSampleFlags()">확인 완료(표시 제거)</button></div>`
    : '';
  const main = $('#main');
  if (view === 'windows') main.innerHTML = banner + renderWindows();
  else if (view === 'calendar') main.innerHTML = banner + renderCalendar();
  else if (view === 'trips') main.innerHTML = renderTrips();
  else main.innerHTML = renderSettings();
}

function clearSampleFlags() { state.events.forEach(e => delete e.sample); save(); render(); }

// ── 뷰: 여행 가능일 ─────────────────────────────────────
function renderWindows() {
  const { windows } = findWindows();
  const ft = state.settings.useFieldTrip;
  let html = `
    <div class="card controls">
      <label>최소 여행일수
        <input type="number" min="1" max="30" value="${state.settings.minTripDays}"
          onchange="setSetting('minTripDays', +this.value)"></label>
      <label>시험 전 버퍼(일)
        <input type="number" min="0" max="30" value="${state.settings.examBuffer}"
          onchange="setSetting('examBuffer', +this.value)"></label>
      <label class="chk"><input type="checkbox" ${ft ? 'checked' : ''}
        onchange="setSetting('useFieldTrip', this.checked)"> 교외체험학습 활용</label>
    </div>`;
  if (!activeChildren().length) {
    return html + `<div class="card empty">여행일 계산에 포함된 아이가 없습니다. 설정 탭에서 「여행일 계산 포함」을 켜 주세요.</div>`;
  }
  if (!windows.length) {
    return html + `<div class="card empty">조건에 맞는 여행 가능 기간이 없습니다. 최소 일수를 줄이거나 학사일정을 확인하세요.</div>`;
  }
  html += windows.map(w => {
    const ext = ft && w.extLen > w.len;
    const ftInfo = ext
      ? `<div class="ftinfo">🏫 체험학습 사용 시 <b>${fmtK(w.extStart)} ~ ${fmtK(w.extEnd)} (${w.extLen}일)</b>까지 확장<br>` +
        activeChildren().map(c => `${esc(c.name)} ${w.fieldTrip[c.id] || 0}일`).join(' · ') + `</div>`
      : '';
    const startForTrip = ext ? w.extStart : w.start;
    const endForTrip = ext ? w.extEnd : w.end;
    const needsFt = ext && Object.values(w.fieldTrip).some(v => v > 0);
    const effLen = ext ? w.extLen : w.len;
    const recs = recommendDest(startForTrip, effLen);
    const recHtml = recs.length ? `
      <details class="rec">
        <summary>🎯 추천 여행지 (${SEASON_LABEL[recs[0].season]} · ${effLen}일 기준)</summary>
        ${recs.map(d => `
          <div class="recrow">
            <div class="recinfo"><b>${esc(d.name)}</b> <span class="regchip">${esc(d.region)}</span>
              <span class="recdays">${d.minDays}~${d.maxDays}일</span><br>
              <span class="recdesc">${esc(d.desc)}</span></div>
            <button class="btn sm" onclick="createTripFromWindow('${startForTrip}','${endForTrip}',${needsFt},'${esc(d.name)}')">선택</button>
          </div>`).join('')}
      </details>` : '';
    return `
      <div class="card window">
        <div class="wdates"><b>${fmtKFull(w.start)} ~ ${fmtKFull(w.end)}</b>
          <span class="badge">${w.len}일</span>
          <span class="badge free">전원 방학·휴일</span></div>
        ${ftInfo}
        ${recHtml}
        <button class="btn" onclick="createTripFromWindow('${startForTrip}','${endForTrip}',${needsFt})">✈️ 이 날짜로 여행 만들기</button>
      </div>`;
  }).join('');
  return html;
}

function setSetting(key, val) { state.settings[key] = val; save(); render(); }

// ── 뷰: 달력 ────────────────────────────────────────────
function renderCalendar() {
  if (!calMonth) calMonth = todayStr().slice(0, 7);
  const [y, m] = calMonth.split('-').map(Number);
  const hmap = holidayMap();
  const first = `${y}-${String(m).padStart(2, '0')}-01`;
  const startDow = dayOfWeek(first);
  const daysInMonth = new Date(y, m, 0).getDate();

  let cells = '';
  for (let i = 0; i < startDow; i++) cells += '<div class="cell blank"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const hol = hmap.get(date);
    const dots = activeChildren().map(c => {
      const st = childStatus(c.id, date, hmap);
      return `<span class="dot ${st}" style="--c:${c.color}" title="${esc(c.name)}: ${stLabel(st)}"></span>`;
    }).join('');
    const isToday = date === todayStr();
    cells += `<div class="cell ${hol || dayOfWeek(date) === 0 ? 'sun' : ''} ${isToday ? 'today' : ''}">
      <div class="dnum">${d}</div>
      ${hol ? `<div class="hol">${esc(hol)}</div>` : ''}
      <div class="dots">${dots}</div></div>`;
  }
  const legend = activeChildren().map(c =>
    `<span class="lg"><span class="dot free" style="--c:${c.color}"></span>${esc(c.name)}(${gradeLabel(c)})</span>`).join('') +
    `<span class="lg"><span class="dot free" style="--c:#888"></span>휴일·방학</span>
     <span class="lg"><span class="dot school" style="--c:#888"></span>등교일</span>
     <span class="lg"><span class="dot buffer" style="--c:#888"></span>시험버퍼</span>
     <span class="lg"><span class="dot exam" style="--c:#888"></span>시험</span>
     <span class="lg"><span class="dot busy" style="--c:#888"></span>학원·일정</span>`;
  return `
    <div class="card">
      <div class="calhead">
        <button class="btn sm" onclick="moveMonth(-1)">◀</button>
        <b>${y}년 ${m}월</b>
        <button class="btn sm" onclick="moveMonth(1)">▶</button>
      </div>
      <div class="calgrid">
        ${['일', '월', '화', '수', '목', '금', '토'].map(w => `<div class="dow">${w}</div>`).join('')}
        ${cells}
      </div>
      <div class="legend">${legend}</div>
    </div>`;
}

function stLabel(st) { return { exam: '시험', buffer: '시험 전 버퍼', free: '휴일·방학', school: '등교일', busy: '학원·일정' }[st]; }

function moveMonth(n) {
  let [y, m] = calMonth.split('-').map(Number);
  m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
  calMonth = `${y}-${String(m).padStart(2, '0')}`;
  render();
}

// ── 뷰: 여행 계획 ───────────────────────────────────────
function createTripFromWindow(start, end, needsFt, dest = '') {
  const items = CHECKLIST_TEMPLATE.map(t => ({ text: t, done: false }));
  if (needsFt) {
    items.unshift({ text: FIELDTRIP_CHECK_ITEM, done: false });
    items.push({ text: FIELDTRIP_REPORT_ITEM, done: false });
  }
  state.trips.push({
    id: uid(), title: dest ? dest + ' 가족여행' : '새 가족여행', dest, start, end, memo: '',
    checklist: items, budget: [], rating: 0, review: '',
  });
  save(); view = 'trips'; render();
}

function renderTrips() {
  if (!state.trips.length) {
    return `<div class="card empty">아직 여행 계획이 없습니다.<br>「여행가능일」 탭에서 날짜를 골라 만들어 보세요.</div>`;
  }
  const today = todayStr();
  const upcoming = state.trips.filter(t => t.end >= today).sort((a, b) => a.start < b.start ? -1 : 1);
  const past = state.trips.filter(t => t.end < today).sort((a, b) => a.start > b.start ? -1 : 1);

  let html = upcoming.length
    ? `<h2 class="secTitle">🧳 다가오는 여행 (${upcoming.length})</h2>` + upcoming.map(renderTripCard).join('')
    : `<div class="card empty">다가오는 여행이 없습니다. 「여행가능일」에서 만들어 보세요.</div>`;

  if (past.length) {
    const totalDays = past.reduce((s, t) => s + diffDays(t.start, t.end) + 1, 0);
    html += `
      <h2 class="secTitle">📔 지난 여행 아카이브 (${past.length})</h2>
      <div class="card stats">지금까지 <b>${past.length}번</b>, 총 <b>${totalDays}일</b> 가족여행을 다녀왔어요.</div>` +
      past.map(renderArchiveCard).join('');
  }
  return html;
}

function renderArchiveCard(t) {
  const stars = [1, 2, 3, 4, 5].map(n =>
    `<span class="star ${n <= (t.rating || 0) ? 'on' : ''}" onclick="setRating('${t.id}',${n})">★</span>`).join('');
  return `
    <div class="card archive">
      <div class="atop"><b>${esc(t.title)}</b>${t.dest ? ` <span class="regchip">${esc(t.dest)}</span>` : ''}
        <span class="adate">${fmtKFull(t.start)} ~ ${fmtKFull(t.end)} · ${diffDays(t.start, t.end) + 1}일</span></div>
      <div class="stars">${stars}</div>
      <textarea class="reviewbox" placeholder="이번 여행의 기억 남기기 (아이들 반응, 다음에 갈 곳…)"
        onchange="upTrip('${t.id}','review',this.value)">${esc(t.review || '')}</textarea>
      <details><summary>상세 (체크리스트·예산 보기)</summary>${renderTripCard(t)}</details>
      <button class="btn danger sm" onclick="delTrip('${t.id}')">기록 삭제</button>
    </div>`;
}

function setRating(id, n) {
  const t = trip(id);
  t.rating = (t.rating === n) ? 0 : n; // 같은 별 다시 누르면 취소
  save(); render();
}

function renderTripCard(t) {
  const total = t.budget.reduce((s, b) => s + (+b.amount || 0), 0);
  const doneCnt = t.checklist.filter(i => i.done).length;
  return `
    <div class="card trip">
      <input class="ttitle" value="${esc(t.title)}" onchange="upTrip('${t.id}','title',this.value)">
      <div class="trow">
        <input placeholder="목적지" value="${esc(t.dest)}" onchange="upTrip('${t.id}','dest',this.value)">
        <input type="date" value="${t.start}" onchange="upTrip('${t.id}','start',this.value)">
        <span>~</span>
        <input type="date" value="${t.end}" onchange="upTrip('${t.id}','end',this.value)">
      </div>
      <div class="tmeta">${fmtKFull(t.start)} ~ ${fmtKFull(t.end)} · ${diffDays(t.start, t.end) + 1}일</div>
      <textarea placeholder="메모 (일정, 가고 싶은 곳…)" onchange="upTrip('${t.id}','memo',this.value)">${esc(t.memo)}</textarea>
      <details ${doneCnt < t.checklist.length ? 'open' : ''}>
        <summary>✅ 체크리스트 (${doneCnt}/${t.checklist.length})</summary>
        ${t.checklist.map((i, idx) => `
          <label class="chkitem"><input type="checkbox" ${i.done ? 'checked' : ''}
            onchange="toggleCheck('${t.id}',${idx},this.checked)">
            <span class="${i.done ? 'done' : ''}">${esc(i.text)}</span>
            <button class="xbtn" onclick="delCheck('${t.id}',${idx})">✕</button></label>`).join('')}
        <div class="addrow"><input id="ci-${t.id}" placeholder="항목 추가">
          <button class="btn sm" onclick="addCheck('${t.id}')">추가</button></div>
      </details>
      <details>
        <summary>💰 예산 (합계 ${total.toLocaleString()}원)</summary>
        ${t.budget.map((b, idx) => `
          <div class="brow">
            <input value="${esc(b.name)}" placeholder="항목" onchange="upBudget('${t.id}',${idx},'name',this.value)">
            <input type="number" value="${b.amount}" placeholder="금액" onchange="upBudget('${t.id}',${idx},'amount',+this.value)">
            <button class="xbtn" onclick="delBudget('${t.id}',${idx})">✕</button>
          </div>`).join('')}
        <button class="btn sm" onclick="addBudget('${t.id}')">+ 예산 항목</button>
      </details>
      <button class="btn danger sm" onclick="delTrip('${t.id}')">여행 삭제</button>
    </div>`;
}

function trip(id) { return state.trips.find(t => t.id === id); }
function upTrip(id, k, v) { trip(id)[k] = v; save(); render(); }
function toggleCheck(id, idx, v) { trip(id).checklist[idx].done = v; save(); render(); }
function delCheck(id, idx) { trip(id).checklist.splice(idx, 1); save(); render(); }
function addCheck(id) {
  const inp = document.getElementById('ci-' + id);
  if (inp.value.trim()) { trip(id).checklist.push({ text: inp.value.trim(), done: false }); save(); render(); }
}
function addBudget(id) { trip(id).budget.push({ name: '', amount: 0 }); save(); render(); }
function upBudget(id, idx, k, v) { trip(id).budget[idx][k] = v; save(); render(); }
function delBudget(id, idx) { trip(id).budget.splice(idx, 1); save(); render(); }
function delTrip(id) {
  if (confirm('이 여행 계획을 삭제할까요?')) {
    state.trips = state.trips.filter(t => t.id !== id); save(); render();
  }
}

// ── 뷰: 설정 (아이·학사일정·공휴일·데이터) ──────────────
const TYPE_LABEL = { vacation: '방학·휴업', exam: '시험기간', dayoff: '재량휴업일', busy: '학원·일정' };

function renderSettings() {
  const kids = state.children.map(c => `
    <div class="krow">
      <input type="color" value="${c.color}" onchange="upChild('${c.id}','color',this.value)">
      <input value="${esc(c.name)}" onchange="upChild('${c.id}','name',this.value)">
      <select onchange="upChild('${c.id}','gradeIdx',+this.value)">
        ${GRADE_NAMES.map((g, i) => i ? `<option value="${i}" ${i === c.gradeIdx ? 'selected' : ''}>${g}</option>` : '').join('')}
      </select>
      <label class="ftlabel">체험학습 <input type="number" min="0" max="60" value="${c.fieldTripDays || 0}"
        onchange="upChild('${c.id}','fieldTripDays',+this.value)">일</label>
      <label class="ftlabel"><input type="checkbox" ${c.excluded ? '' : 'checked'}
        onchange="upChild('${c.id}','excluded',!this.checked)"> 여행일 계산 포함</label>
    </div>`).join('');

  const evRows = state.events
    .slice().sort((a, b) => a.start < b.start ? -1 : 1)
    .map(e => `
      <div class="erow">
        <span class="cchip" style="background:${state.children.find(c => c.id === e.childId)?.color || '#888'}">${esc(childName(e.childId))}</span>
        <span class="etype ${e.type}">${TYPE_LABEL[e.type]}</span>
        <span class="ename">${esc(e.name)}${e.sample ? ' <em class="sample">예시</em>' : ''}</span>
        <span class="edate">${fmtKFull(e.start)}~${fmtKFull(e.end)}</span>
        <button class="xbtn" onclick="delEvent('${e.id}')">✕</button>
      </div>`).join('');

  const holRows = state.holidays
    .slice().sort((a, b) => a.date < b.date ? -1 : 1)
    .map((h, i) => `
      <div class="erow">
        <span class="edate">${fmtKFull(h.date)}</span>
        <span class="ename">${esc(h.name)}</span>
        <button class="xbtn" onclick="delHoliday('${h.date}','${esc(h.name)}')">✕</button>
      </div>`).join('');

  return `
    <div class="card">
      <h3>👨‍👩‍👧‍👦 아이들</h3>
      ${kids}
      <p class="hint">교외체험학습 허용 일수는 학교 학칙마다 다릅니다 — 담임/학교 홈페이지에서 확인하세요.</p>
    </div>
    <div class="card">
      <h3>📚 학사일정</h3>
      <div class="addrow wrap">
        <select id="ne-child">${state.children.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
        <select id="ne-type">
          <option value="vacation">방학·휴업</option><option value="exam">시험기간</option><option value="dayoff">재량휴업일</option><option value="busy">학원·일정</option>
        </select>
        <input id="ne-name" placeholder="이름 (예: 여름방학)">
        <input id="ne-start" type="date"> <input id="ne-end" type="date">
        <button class="btn sm" onclick="addEvent()">추가</button>
      </div>
      ${evRows || '<p class="hint">등록된 일정이 없습니다.</p>'}
    </div>
    <div class="card">
      <h3>🎌 공휴일 <span class="hint">(2026년 내장 · 대체공휴일 포함 · 수정 가능)</span></h3>
      <div class="addrow">
        <input id="nh-date" type="date"><input id="nh-name" placeholder="이름">
        <button class="btn sm" onclick="addHoliday()">추가</button>
      </div>
      <details><summary>공휴일 목록 보기 (${state.holidays.length}개)</summary>${holRows}</details>
    </div>
    <div class="card">
      <h3>🔗 edu-pipeline 연동</h3>
      <p class="hint">edu-pipeline의 일정·D-day(특강·학원·캠프 등)를 「학원·일정」으로 가져와
      해당 날짜를 여행 가능일 계산에서 제외합니다. 가져온 일정은 다시 가져올 때 갱신됩니다.</p>
      <button class="btn sm" onclick="importEduLocal()">이 브라우저에서 가져오기</button>
      <button class="btn sm" onclick="document.getElementById('edufile').click()">백업 JSON에서 가져오기</button>
      <input type="file" id="edufile" accept=".json" hidden onchange="importEduFile(this)">
      <p class="hint">※ 「이 브라우저에서」는 두 앱이 같은 주소(도메인)에서 열릴 때만 동작합니다.
      로컬에서 포트가 다르면 edu-pipeline의 설정 → 내보내기 JSON 파일을 사용하세요.</p>
    </div>
    <div class="card">
      <h3>💾 데이터</h3>
      <button class="btn sm" onclick="exportData()">내보내기(JSON)</button>
      <button class="btn sm" onclick="document.getElementById('importfile').click()">가져오기</button>
      <button class="btn danger sm" onclick="resetData()">전체 초기화</button>
      <input type="file" id="importfile" accept=".json" hidden onchange="importData(this)">
    </div>`;
}

function upChild(id, k, v) { const c = state.children.find(c => c.id === id); c[k] = v; save(); render(); }
function addEvent() {
  const childId = $('#ne-child').value, type = $('#ne-type').value,
    name = $('#ne-name').value.trim(), start = $('#ne-start').value, end = $('#ne-end').value;
  if (!name || !start || !end) { alert('이름·시작일·종료일을 입력하세요.'); return; }
  if (end < start) { alert('종료일이 시작일보다 빠릅니다.'); return; }
  state.events.push({ id: uid(), childId, type, name, start, end });
  save(); render();
}
function delEvent(id) { state.events = state.events.filter(e => e.id !== id); save(); render(); }
function addHoliday() {
  const date = $('#nh-date').value, name = $('#nh-name').value.trim();
  if (!date || !name) { alert('날짜와 이름을 입력하세요.'); return; }
  state.holidays.push({ date, name }); save(); render();
}
function delHoliday(date, name) {
  state.holidays = state.holidays.filter(h => !(h.date === date && h.name === name)); save(); render();
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `family-trip-planner-${todayStr()}.json`;
  a.click();
}
function importData(input) {
  const f = input.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!s.children || !s.settings) throw new Error('형식 오류');
      state = s; save(); render();
      alert('가져오기 완료');
    } catch (e) { alert('가져오기 실패: 올바른 백업 파일이 아닙니다.'); }
  };
  r.readAsText(f);
}
function resetData() {
  if (confirm('모든 데이터를 초기화할까요? (여행 계획 포함)')) {
    state = defaultState(); save(); render();
  }
}

// ── edu-pipeline 연동 ───────────────────────────────────
function importEduLocal() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem('eduPipeline.v1')); } catch (e) { /* 무시 */ }
  if (!s || !s.ddays) {
    alert('이 브라우저에서 edu-pipeline 데이터를 찾지 못했습니다.\n(같은 주소에서 열렸을 때만 공유됩니다 — 백업 JSON 가져오기를 이용하세요.)');
    return;
  }
  applyEduData(s);
}

function importEduFile(input) {
  const f = input.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!s.ddays || !s.children) throw new Error('형식 불일치');
      applyEduData(s);
    } catch (e) { alert('edu-pipeline 백업 파일이 아닙니다.'); }
    input.value = '';
  };
  r.readAsText(f);
}

function applyEduData(edu) {
  // 아이 매칭: id 우선, 이름 보조
  const mapChild = eduChildId => {
    const eduChild = (edu.children || []).find(c => c.id === eduChildId);
    const byId = state.children.find(c => c.id === eduChildId);
    if (byId) return byId.id;
    if (eduChild) {
      const byName = state.children.find(c => c.name === eduChild.name);
      if (byName) return byName.id;
    }
    return null;
  };
  // 이전에 가져온 edu 일정은 지우고 새로 반영
  state.events = state.events.filter(e => e.src !== 'edu');
  let added = 0, skipped = 0;
  for (const d of edu.ddays) {
    const childId = mapChild(d.childId);
    if (!childId || !d.date) { skipped++; continue; }
    state.events.push({
      id: uid(), childId, type: 'busy', src: 'edu',
      name: '📌 ' + (d.title || '일정'),
      start: d.date, end: d.endDate || d.date,
    });
    added++;
  }
  save(); render();
  alert(`edu-pipeline 일정 ${added}건을 가져왔습니다.` + (skipped ? ` (매칭 실패 ${skipped}건 제외)` : ''));
}

// ── 초기화 ──────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(t =>
  t.addEventListener('click', () => { view = t.dataset.view; render(); }));
render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
