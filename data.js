// family-trip-planner 시드 데이터
// 원칙: 학사일정 예시(sample:true)는 반드시 각 학교 공지로 교체할 것.
// 공휴일은 2026년 기준 내장(대체공휴일 포함), 설정에서 수정 가능.

const GRADE_NAMES = ['', '초1', '초2', '초3', '초4', '초5', '초6', '중1', '중2', '중3', '고1', '고2', '고3'];

const SEED_CHILDREN = [
  { id: 'c1', name: '첫째', gradeIdx: 10, color: '#e11d48', fieldTripDays: 5 },  // 고1
  { id: 'c2', name: '둘째', gradeIdx: 8,  color: '#7c3aed', fieldTripDays: 5 },  // 중2
  { id: 'c3', name: '셋째', gradeIdx: 5,  color: '#059669', fieldTripDays: 10 }, // 초5
];

// 교외체험학습 허용 일수는 학교 학칙마다 다름 — 설정에서 반드시 확인·수정.

// ── 공휴일 (2026 확정 + 2027 초 예상) ─────────────────────
// 대체공휴일 포함. type: 'holiday'
const SEED_HOLIDAYS = [
  { date: '2026-01-01', name: '신정' },
  { date: '2026-02-16', name: '설 연휴' },
  { date: '2026-02-17', name: '설날' },
  { date: '2026-02-18', name: '설 연휴' },
  { date: '2026-03-01', name: '삼일절' },
  { date: '2026-03-02', name: '대체공휴일(삼일절)' },
  { date: '2026-05-05', name: '어린이날' },
  { date: '2026-05-24', name: '부처님오신날' },
  { date: '2026-05-25', name: '대체공휴일(부처님오신날)' },
  { date: '2026-06-03', name: '지방선거일' },
  { date: '2026-06-06', name: '현충일' },
  { date: '2026-08-15', name: '광복절' },
  { date: '2026-08-17', name: '대체공휴일(광복절)' },
  { date: '2026-09-24', name: '추석 연휴' },
  { date: '2026-09-25', name: '추석' },
  { date: '2026-09-26', name: '추석 연휴' },
  { date: '2026-09-28', name: '대체공휴일(추석)' },
  { date: '2026-10-03', name: '개천절' },
  { date: '2026-10-05', name: '대체공휴일(개천절)' },
  { date: '2026-10-09', name: '한글날' },
  { date: '2026-12-25', name: '성탄절' },
  { date: '2027-01-01', name: '신정' },
  // 2027 설날 등은 확정 발표 후 설정에서 추가
];

// ── 학사일정 ────────────────────────────────────────────────
// type: 'vacation'(방학·휴업일 = 등교 안 함) | 'exam'(시험기간) | 'dayoff'(재량휴업일) | 'busy'(학원·일정)
// 둘째(정화중)·셋째(대구경동초): NEIS 학사일정 실데이터 (조회일 2026-07-08).
// 첫째(고1): 학교 미지정 — 예시(sample:true) 유지, 학교 정해지면 교체.
// 정화중 2학기 시험은 NEIS 미등록이라 추정치(sample:true) — 학교 공지 후 수정.
const SEED_EVENTS = [
  // 첫째 (고1) — 예시
  { id: 'e1',  childId: 'c1', type: 'exam',     name: '1학기 기말고사', start: '2026-07-06', end: '2026-07-10', sample: true },
  { id: 'e2',  childId: 'c1', type: 'vacation', name: '여름방학',       start: '2026-07-17', end: '2026-08-16', sample: true },
  { id: 'e3',  childId: 'c1', type: 'exam',     name: '2학기 중간고사', start: '2026-10-12', end: '2026-10-16', sample: true },
  { id: 'e4',  childId: 'c1', type: 'exam',     name: '2학기 기말고사', start: '2026-12-14', end: '2026-12-18', sample: true },
  { id: 'e5',  childId: 'c1', type: 'vacation', name: '겨울방학',       start: '2026-12-24', end: '2027-01-28', sample: true },
  // 둘째 (중2, 정화중) — NEIS 실데이터
  { id: 'e5b', childId: 'c2', type: 'dayoff',   name: '재량휴업일',     start: '2026-05-04', end: '2026-05-04' },
  { id: 'e6',  childId: 'c2', type: 'exam',     name: '1학기 기말시험', start: '2026-07-01', end: '2026-07-03' },
  { id: 'e7',  childId: 'c2', type: 'vacation', name: '여름방학',       start: '2026-07-21', end: '2026-08-12' },
  { id: 'e8',  childId: 'c2', type: 'dayoff',   name: '재량휴업일',     start: '2026-10-08', end: '2026-10-08' },
  { id: 'e9',  childId: 'c2', type: 'dayoff',   name: '재량휴업일',     start: '2026-11-19', end: '2026-11-19' },
  { id: 'e10', childId: 'c2', type: 'exam',     name: '2학기 중간시험(추정)', start: '2026-10-14', end: '2026-10-16', sample: true },
  { id: 'e11', childId: 'c2', type: 'exam',     name: '2학기 기말시험(추정)', start: '2026-12-16', end: '2026-12-18', sample: true },
  { id: 'e12', childId: 'c2', type: 'vacation', name: '겨울방학',       start: '2026-12-31', end: '2027-02-28' },
  // 셋째 (초5, 대구경동초) — NEIS 실데이터 (지필시험 없음)
  { id: 'e13', childId: 'c3', type: 'dayoff',   name: '재량휴업일',     start: '2026-05-04', end: '2026-05-04' },
  { id: 'e14', childId: 'c3', type: 'vacation', name: '여름방학',       start: '2026-07-28', end: '2026-08-31' },
  { id: 'e15', childId: 'c3', type: 'vacation', name: '겨울방학',       start: '2026-12-28', end: '2027-01-25' },
  { id: 'e16', childId: 'c3', type: 'vacation', name: '봄방학',         start: '2027-02-15', end: '2027-02-26' },
];

// ── 여행 체크리스트 기본 템플릿 ─────────────────────────────
const CHECKLIST_TEMPLATE = [
  '숙소 예약',
  '교통편 예약 (기차/항공/렌터카)',
  '신분증·여권 확인',
  '상비약 (해열제·멀미약·밴드)',
  '충전기·보조배터리',
  '아이별 옷·세면도구 챙기기',
  '여행자보험 (해외 시)',
  '집 점검 (가스·전기·쓰레기)',
];

const FIELDTRIP_CHECK_ITEM = '교외체험학습 신청서 제출 (보통 3~7일 전, 학교별 확인)';
const FIELDTRIP_REPORT_ITEM = '교외체험학습 보고서 제출 (다녀온 후)';

// ── 목적지 추천 데이터 (계절 × 기간, 초등~고등 동반 가족 기준) ──
// seasons: spring(3-5월) summer(6-8월) fall(9-11월) winter(12-2월)
// minDays~maxDays: 권장 여행일수
const SEASON_LABEL = { spring: '봄', summer: '여름', fall: '가을', winter: '겨울' };

const DESTINATIONS = [
  // 근교 1~2일
  { name: '가평·남이섬', region: '경기', seasons: ['spring', 'summer', 'fall'], minDays: 1, maxDays: 2, desc: '남이섬·쁘띠프랑스·짚라인 — 초등·중등 취향 두루' },
  { name: '용인 에버랜드 + 호캉스', region: '경기', seasons: ['spring', 'fall', 'winter'], minDays: 1, maxDays: 2, desc: '놀이공원과 숙소 휴식 조합, 셋 다 만족' },
  { name: '춘천', region: '강원', seasons: ['spring', 'summer', 'fall'], minDays: 1, maxDays: 2, desc: '레고랜드·닭갈비·의암호 — 당일~1박 부담 없음' },
  { name: '안면도·태안', region: '충남', seasons: ['spring', 'summer', 'fall'], minDays: 2, maxDays: 3, desc: '해수욕·갯벌체험 — 초등 아이 최애 코스' },
  { name: '단양', region: '충북', seasons: ['spring', 'summer', 'fall'], minDays: 2, maxDays: 3, desc: '패러글라이딩·만천하스카이워크·고수동굴' },
  { name: '평창·횡성', region: '강원', seasons: ['winter'], minDays: 2, maxDays: 4, desc: '스키·눈썰매 — 겨울방학 단골, 장비 렌탈 편리' },
  { name: '경주', region: '경북', seasons: ['spring', 'fall'], minDays: 2, maxDays: 3, desc: '벚꽃·불국사·황리단길 — 고1 한국사 공부와 연결' },
  { name: '전주·군산', region: '전북', seasons: ['spring', 'fall', 'winter'], minDays: 2, maxDays: 3, desc: '한옥마을·근대문화거리 — 먹거리 여행' },
  // 3~4일 국내
  { name: '강릉·속초', region: '강원', seasons: ['summer', 'winter'], minDays: 2, maxDays: 4, desc: '여름 해변·겨울 설악 설경, 카페거리' },
  { name: '양양·고성', region: '강원', seasons: ['summer'], minDays: 2, maxDays: 4, desc: '서핑 입문(중·고생 인기)·한적한 해변' },
  { name: '부산', region: '부산', seasons: ['spring', 'summer', 'fall'], minDays: 3, maxDays: 4, desc: '해운대·광안리·영도 — KTX로 이동 편리' },
  { name: '여수·순천', region: '전남', seasons: ['spring', 'summer', 'fall'], minDays: 3, maxDays: 4, desc: '여수 밤바다·순천만정원·아쿠아플라넷' },
  { name: '통영·거제', region: '경남', seasons: ['spring', 'summer'], minDays: 3, maxDays: 4, desc: '케이블카·외도·루지(초등 인기)' },
  { name: '남해', region: '경남', seasons: ['spring', 'summer'], minDays: 3, maxDays: 4, desc: '독일마을·다랭이마을 — 한적한 힐링' },
  { name: '울릉도·독도', region: '경북', seasons: ['summer'], minDays: 3, maxDays: 4, desc: '배편 날씨 변수 있음, 여름 성수기 예약 필수' },
  { name: '제주 (권역 나눠 집중)', region: '제주', seasons: ['spring', 'summer', 'fall', 'winter'], minDays: 3, maxDays: 7, desc: '사계절 가능 — 3박이면 동부/서부 한쪽만' },
  // 해외 (연휴·방학)
  { name: '오사카·교토 (일본)', region: '해외', seasons: ['spring', 'fall', 'winter'], minDays: 3, maxDays: 5, desc: '유니버설+역사 코스 — 첫 해외로 무난' },
  { name: '후쿠오카·유후인 (일본)', region: '해외', seasons: ['fall', 'winter'], minDays: 3, maxDays: 4, desc: '온천·료칸 체험, 비행 1시간대' },
  { name: '홋카이도 (일본)', region: '해외', seasons: ['winter', 'summer'], minDays: 4, maxDays: 6, desc: '겨울 눈축제·여름 라벤더밭' },
  { name: '다낭·호이안 (베트남)', region: '해외', seasons: ['winter', 'spring'], minDays: 4, maxDays: 6, desc: '리조트+바나힐 — 겨울에 따뜻한 휴양' },
  { name: '세부·보홀 (필리핀)', region: '해외', seasons: ['winter'], minDays: 4, maxDays: 6, desc: '스노클링·호핑투어 — 초등~고등 다 만족' },
  { name: '괌·사이판', region: '해외', seasons: ['winter', 'spring', 'summer'], minDays: 4, maxDays: 6, desc: '짧은 비행+리조트 — 가족 휴양 정석' },
  { name: '코타키나발루 (말레이시아)', region: '해외', seasons: ['winter'], minDays: 4, maxDays: 6, desc: '선셋·리조트 물놀이 — 가성비 휴양' },
  // 장기 (방학)
  { name: '제주 보름~한달살기', region: '제주', seasons: ['summer', 'winter'], minDays: 10, maxDays: 31, desc: '방학 장기 체류 — 숙소 월단위+렌터카' },
  { name: '유럽 (파리·런던 등)', region: '해외', seasons: ['summer'], minDays: 7, maxDays: 14, desc: '여름방학 장기 — 고1과 함께라면 지금이 적기' },
];

function seasonOfMonth(m) {
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'fall';
  return 'winter';
}

// 계절·기간에 맞는 추천 목적지 (점수순 상위 N)
function recommendDest(startStr, len, topN = 5) {
  const season = seasonOfMonth(+startStr.split('-')[1]);
  return DESTINATIONS
    .filter(d => d.seasons.includes(season) && d.minDays <= len)
    .map(d => {
      let score = 0;
      if (len <= d.maxDays) score += 3;                 // 기간이 권장 범위 안
      else if (len <= d.maxDays + 2) score += 1;        // 살짝 김
      score += Math.min(d.minDays, 7) / 7;              // 긴 여행지 우대(창이 길 때)
      return { ...d, score, season };
    })
    .sort((a, b) => b.score - a.score || b.minDays - a.minDays)
    .slice(0, topN);
}
