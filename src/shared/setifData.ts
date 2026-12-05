export type ReportCategory = 'pothole' | 'streetlight' | 'transport' | 'water_leak';
export type ReportStatus = 'جديد' | 'قيد الإصلاح' | 'تصلح';

export interface CityReport {
  id: string;
  trackingNumber: string;
  category: ReportCategory;
  summary: string;
  neighborhood: string;
  lat: number;
  lng: number;
  severity: number;
  reports_count: number;
  score: number;
  nearSchoolOrHospital: boolean;
  nearestFacilityName: string;
  status: ReportStatus;
  hasPhoto: boolean;
  isSimulated: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface NeighborhoodOption {
  id: string;
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
}

export interface CivicFacility {
  id: string;
  name: string;
  type: 'school' | 'hospital';
  neighborhood: string;
  lat: number;
  lng: number;
}

export interface BusStop {
  id: string;
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
}

export interface BusLine {
  id: string;
  lineNumber: string;
  name: string;
  startHour: number;
  endHour: number;
  operatingHoursLabel: string;
  frequencyMinutes: number;
  stops: BusStop[];
}

export const SETIF_CENTER = { lat: 36.1911, lng: 5.4137 };

export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  pothole: 'حفرة في الطريق',
  streetlight: 'إنارة عمومية',
  transport: 'مشكل نقل',
  water_leak: 'تسرب مياه',
};

export const STATUS_OPTIONS: ReportStatus[] = ['جديد', 'قيد الإصلاح', 'تصلح'];

export const NEIGHBORHOODS: NeighborhoodOption[] = [
  {
    id: 'ain-el-fouara',
    name: 'وسط المدينة (عين الفوارة)',
    aliases: ['عين الفوارة', 'وسط المدينة', 'centre', 'fouara', '3in el fouara', 'ain el fouara', 'wast el mdina'],
    lat: 36.1911,
    lng: 5.4137,
  },
  {
    id: 'plateau',
    name: 'حي الهضاب',
    aliases: ['الهضاب', 'حي الهضاب', 'plateau', 'hidab', 'el hidhab'],
    lat: 36.1985,
    lng: 5.4262,
  },
  {
    id: '1014',
    name: 'حي 1014 مسكن',
    aliases: ['1014', 'حي 1014', '1014 مسكن', '1014 logts'],
    lat: 36.1835,
    lng: 5.4228,
  },
  {
    id: 'bouaroua',
    name: 'حي بوعروة',
    aliases: ['بوعروة', 'حي بوعروة', 'bouaroua', 'bou3roua'],
    lat: 36.1862,
    lng: 5.3985,
  },
  {
    id: 'el-bez',
    name: 'حي الباز (القطب الجامعي)',
    aliases: ['الباز', 'حي الباز', 'جامعة', 'الجامعة', 'el bez', 'bez', 'universite', 'fac'],
    lat: 36.1972,
    lng: 5.3678,
  },
  {
    id: 'chouf-lekdad',
    name: 'حي شوف الكداد',
    aliases: ['شوف الكداد', 'حي شوف الكداد', 'chouf lekdad', 'chouf el kedad'],
    lat: 36.2055,
    lng: 5.4080,
  },
  {
    id: 'tanger',
    name: 'حي طانجة',
    aliases: ['طانجة', 'حي طانجة', 'tanger', 'tanja'],
    lat: 36.1945,
    lng: 5.4175,
  },
  {
    id: 'lhachachna',
    name: 'حي لحشاشنة',
    aliases: ['لحشاشنة', 'حي لحشاشنة', 'lhachachna', 'hachachna', 'gare', 'المحطة'],
    lat: 36.1782,
    lng: 5.4095,
  },
];

// 2 simulated schools + 1 simulated hospital in Setif
export const SIMULATED_FACILITIES: CivicFacility[] = [
  {
    id: 'school_1',
    name: 'ثانوية محمد القيرواني',
    type: 'school',
    neighborhood: 'حي طانجة',
    lat: 36.1932,
    lng: 5.4165,
  },
  {
    id: 'school_2',
    name: 'متوسطة عقبة بن نافع',
    type: 'school',
    neighborhood: 'حي الهضاب',
    lat: 36.1982,
    lng: 5.4255,
  },
  {
    id: 'hospital_1',
    name: 'المستشفى الجامعي سعادنة عبد النور',
    type: 'hospital',
    neighborhood: 'وسط المدينة',
    lat: 36.1885,
    lng: 5.4092,
  },
];

// 4 simulated bus lines with stops in Setif
export const SIMULATED_BUS_LINES: BusLine[] = [
  {
    id: 'line_01',
    lineNumber: '01',
    name: 'الخط 01: عين الفوارة ↔ حي الهضاب',
    startHour: 6,
    endHour: 21,
    operatingHoursLabel: '06:00 - 21:00',
    frequencyMinutes: 15,
    stops: [
      { id: 's1_1', name: 'عين الفوارة', aliases: ['عين الفوارة', 'وسط المدينة', 'fouara', '3in el fouara', 'centre'], lat: 36.1911, lng: 5.4137 },
      { id: 's1_2', name: 'ساحة الاستقلال', aliases: ['ساحة الاستقلال', 'الاستقلال', 'place de lindependance'], lat: 36.1928, lng: 5.4160 },
      { id: 's1_3', name: 'ثانوية محمد القيرواني', aliases: ['ثانوية القيرواني', 'القيرواني', 'حي طانجة', 'طانجة', 'lycee', 'tanger'], lat: 36.1934, lng: 5.4170 },
      { id: 's1_4', name: 'حي 1014 مسكن (مدخل الهضاب)', aliases: ['1014', 'حي 1014', '1014 مسكن'], lat: 36.1855, lng: 5.4215 },
      { id: 's1_5', name: 'حي الهضاب', aliases: ['الهضاب', 'حي الهضاب', 'plateau', 'hidab', 'متوسطة عقبة'], lat: 36.1985, lng: 5.4262 },
    ],
  },
  {
    id: 'line_02',
    lineNumber: '02',
    name: 'الخط 02: وسط المدينة ↔ جامعة سطيف 1 (الباز)',
    startHour: 6.5,
    endHour: 20.5,
    operatingHoursLabel: '06:30 - 20:30',
    frequencyMinutes: 12,
    stops: [
      { id: 's2_1', name: 'عين الفوارة', aliases: ['عين الفوارة', 'وسط المدينة', 'fouara', '3in el fouara', 'centre'], lat: 36.1911, lng: 5.4137 },
      { id: 's2_2', name: 'المستشفى الجامعي (CHU)', aliases: ['المستشفى', 'المستشفى الجامعي', 'سعادنة عبد النور', 'chu', 'sbitar', 'hopital'], lat: 36.1885, lng: 5.4092 },
      { id: 's2_3', name: 'حي بوعروة', aliases: ['بوعروة', 'حي بوعروة', 'bouaroua', 'bou3roua'], lat: 36.1862, lng: 5.3985 },
      { id: 's2_4', name: 'جامعة سطيف 1 (الباز)', aliases: ['الباز', 'حي الباز', 'الجامعة', 'جامعة سطيف', 'el bez', 'bez', 'universite', 'fac'], lat: 36.1972, lng: 5.3678 },
    ],
  },
  {
    id: 'line_03',
    lineNumber: '03',
    name: 'الخط 03: المحطة البرية ↔ حي شوف الكداد',
    startHour: 6.5,
    endHour: 19.5,
    operatingHoursLabel: '06:30 - 19:30',
    frequencyMinutes: 20,
    stops: [
      { id: 's3_1', name: 'المحطة البرية سطيف', aliases: ['المحطة البرية', 'المحطة', 'gare routiere', 'gare'], lat: 36.1805, lng: 5.4088 },
      { id: 's3_2', name: 'حي لحشاشنة', aliases: ['لحشاشنة', 'حي لحشاشنة', 'lhachachna', 'hachachna'], lat: 36.1782, lng: 5.4095 },
      { id: 's3_3', name: 'المستشفى الجامعي (CHU)', aliases: ['المستشفى', 'المستشفى الجامعي', 'chu', 'sbitar', 'hopital'], lat: 36.1885, lng: 5.4092 },
      { id: 's3_4', name: 'حي طانجة', aliases: ['طانجة', 'حي طانجة', 'tanger', 'tanja'], lat: 36.1945, lng: 5.4175 },
      { id: 's3_5', name: 'حي شوف الكداد', aliases: ['شوف الكداد', 'حي شوف الكداد', 'chouf lekdad', 'chouf el kedad'], lat: 36.2055, lng: 5.4080 },
    ],
  },
  {
    id: 'line_04',
    lineNumber: '04',
    name: 'الخط 04: حي 1014 مسكن ↔ حي بوعروة',
    startHour: 7,
    endHour: 19,
    operatingHoursLabel: '07:00 - 19:00',
    frequencyMinutes: 25,
    stops: [
      { id: 's4_1', name: 'حي 1014 مسكن', aliases: ['1014', 'حي 1014', '1014 مسكن', '1014 logts'], lat: 36.1835, lng: 5.4228 },
      { id: 's4_2', name: 'المستشفى الجامعي (CHU)', aliases: ['المستشفى', 'المستشفى الجامعي', 'chu', 'sbitar', 'hopital'], lat: 36.1885, lng: 5.4092 },
      { id: 's4_3', name: 'حي بوعروة', aliases: ['بوعروة', 'حي بوعروة', 'bouaroua', 'bou3roua'], lat: 36.1862, lng: 5.3985 },
      { id: 's4_4', name: 'المحطة البرية سطيف', aliases: ['المحطة البرية', 'المحطة', 'gare routiere', 'gare'], lat: 36.1805, lng: 5.4088 },
    ],
  },
];

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findNearestFacility(lat: number, lng: number): {
  nearSchoolOrHospital: boolean;
  nearestFacilityName: string;
  distanceMeters: number;
} {
  let closest: CivicFacility | null = null;
  let minDistance = Infinity;
  for (const facility of SIMULATED_FACILITIES) {
    const dist = haversineMeters(lat, lng, facility.lat, facility.lng);
    if (dist < minDistance) {
      minDistance = dist;
      closest = facility;
    }
  }
  const near = minDistance <= 250;
  return {
    nearSchoolOrHospital: near,
    nearestFacilityName: near && closest ? closest.name : '',
    distanceMeters: Math.round(minDistance),
  };
}

export function computeReportScore(
  severity: number,
  reportsCount: number,
  nearSchoolOrHospital: boolean
): number {
  return severity * 10 + reportsCount * 5 + (nearSchoolOrHospital ? 15 : 0);
}

export function resolveNeighborhoodName(lat: number, lng: number): string {
  let closest = NEIGHBORHOODS[0];
  let minDistance = Infinity;
  for (const n of NEIGHBORHOODS) {
    const dist = haversineMeters(lat, lng, n.lat, n.lng);
    if (dist < minDistance) {
      minDistance = dist;
      closest = n;
    }
  }
  return closest.name;
}

export interface TransportOption {
  lineNumber: string;
  lineName: string;
  fromStop: string;
  toStop: string;
  stopsBetween: number;
  distanceKm: number;
  operatingHours: string;
  frequencyMinutes: number;
}

export interface TransportSearchResult {
  available: boolean;
  requestedTime: string;
  options: TransportOption[];
  outOfServiceMatches: TransportOption[];
  message: string;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/['’\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchStopIndex(stops: BusStop[], query: string): number {
  const q = normalizeText(query);
  if (!q) return -1;
  return stops.findIndex((stop) => {
    const nameNorm = normalizeText(stop.name);
    if (nameNorm.includes(q) || q.includes(nameNorm)) return true;
    return stop.aliases.some((alias) => {
      const a = normalizeText(alias);
      return a.includes(q) || q.includes(a);
    });
  });
}

function parseRequestedHour(timeStr: string): number | null {
  const t = normalizeText(timeStr);
  if (!t) return null;
  const hhmm = t.match(/(\d{1,2})\s*[:hHس]\s*(\d{0,2})/);
  if (hhmm) {
    const h = parseInt(hhmm[1], 10);
    const m = hhmm[2] ? parseInt(hhmm[2], 10) : 0;
    if (h >= 0 && h <= 23) {
      return h + m / 60;
    }
  }
  const numOnly = t.match(/\b(\d{1,2})\b/);
  if (numOnly) {
    let h = parseInt(numOnly[1], 10);
    if (h >= 1 && h <= 11 && (t.includes('مساء') || t.includes('عشيه') || t.includes('ليل') || t.includes('pm'))) {
      h += 12;
    }
    if (h >= 0 && h <= 23) return h;
  }
  if (t.includes('ليل') || t.includes('lil')) return 22;
  if (t.includes('فجر') || t.includes('fjer')) return 5;
  if (t.includes('صباح') || t.includes('sbah')) return 8;
  if (t.includes('ظهر') || t.includes('dhor')) return 12.5;
  if (t.includes('عصر') || t.includes('3asr')) return 16;
  if (t.includes('عشيه') || t.includes('3chiya') || t.includes('مساء')) return 18;
  return null;
}

export function findTransportOptions(from: string, to: string, time: string): TransportSearchResult {
  const reqHour = parseRequestedHour(time);
  const options: TransportOption[] = [];
  const outOfServiceMatches: TransportOption[] = [];

  for (const line of SIMULATED_BUS_LINES) {
    const fromIdx = matchStopIndex(line.stops, from);
    const toIdx = matchStopIndex(line.stops, to);
    if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
      const start = Math.min(fromIdx, toIdx);
      const end = Math.max(fromIdx, toIdx);
      let meters = 0;
      for (let i = start; i < end; i++) {
        meters += haversineMeters(
          line.stops[i].lat,
          line.stops[i].lng,
          line.stops[i + 1].lat,
          line.stops[i + 1].lng
        );
      }
      const option: TransportOption = {
        lineNumber: line.lineNumber,
        lineName: line.name,
        fromStop: line.stops[fromIdx].name,
        toStop: line.stops[toIdx].name,
        stopsBetween: end - start,
        distanceKm: Math.round((meters / 1000) * 10) / 10,
        operatingHours: line.operatingHoursLabel,
        frequencyMinutes: line.frequencyMinutes,
      };

      const isWithinHours =
        reqHour === null || (reqHour >= line.startHour && reqHour <= line.endHour);
      if (isWithinHours) {
        options.push(option);
      } else {
        outOfServiceMatches.push(option);
      }
    }
  }

  if (options.length > 0) {
    return {
      available: true,
      requestedTime: time,
      options,
      outOfServiceMatches,
      message: `تم العثور على ${options.length} خط حافلات متاح في التوقيت المطلوب.`,
    };
  }

  if (outOfServiceMatches.length > 0) {
    return {
      available: false,
      requestedTime: time,
      options: [],
      outOfServiceMatches,
      message: 'الخطوط الموجودة لا تعمل في التوقيت المطلوب.',
    };
  }

  return {
    available: false,
    requestedTime: time,
    options: [],
    outOfServiceMatches: [],
    message: 'لا يوجد خط حافلات مباشر مسجل بين هاتين النقطتين.',
  };
}

// 8 pre-built simulated reports in Setif ("بيانات تجريبية")
export const SIMULATED_REPORTS_SEED: Array<Omit<CityReport, 'createdAtMs' | 'updatedAtMs' | 'score' | 'nearSchoolOrHospital' | 'nearestFacilityName'>> = [
  {
    id: 'rep_sim_01',
    trackingNumber: 'STF-2026-1001',
    category: 'pothole',
    summary: 'حفرة عميقة في وسط الطريق أمام متوسطة عقبة بن نافع تشكل خطراً على التلاميذ والسيارات.',
    neighborhood: 'حي الهضاب',
    lat: 36.1984,
    lng: 5.4261,
    severity: 5,
    reports_count: 3,
    status: 'جديد',
    hasPhoto: true,
    isSimulated: true,
  },
  {
    id: 'rep_sim_02',
    trackingNumber: 'STF-2026-1002',
    category: 'water_leak',
    summary: 'انفجار أنبوب ماء شروب وتسرب كميات كبيرة قرب المستشفى الجامعي سعادنة عبد النور.',
    neighborhood: 'وسط المدينة (عين الفوارة)',
    lat: 36.1889,
    lng: 5.4095,
    severity: 5,
    reports_count: 2,
    status: 'قيد الإصلاح',
    hasPhoto: true,
    isSimulated: true,
  },
  {
    id: 'rep_sim_03',
    trackingNumber: 'STF-2026-1003',
    category: 'streetlight',
    summary: 'انقطاع كلي للإنارة العمومية في ممر المشاة المحاذي لثانوية محمد القيرواني.',
    neighborhood: 'حي طانجة',
    lat: 36.1936,
    lng: 5.4169,
    severity: 4,
    reports_count: 2,
    status: 'جديد',
    hasPhoto: false,
    isSimulated: true,
  },
  {
    id: 'rep_sim_04',
    trackingNumber: 'STF-2026-1004',
    category: 'transport',
    summary: 'تأخر كبير ونقص الحافلات المتجهة نحو جامعة سطيف 1 الباز في الفترة الصباحية.',
    neighborhood: 'حي الباز (القطب الجامعي)',
    lat: 36.1972,
    lng: 5.3678,
    severity: 4,
    reports_count: 4,
    status: 'جديد',
    hasPhoto: false,
    isSimulated: true,
  },
  {
    id: 'rep_sim_05',
    trackingNumber: 'STF-2026-1005',
    category: 'pothole',
    summary: 'تآكل الإسفلت ووجود تشققات في المنحدر الرئيسي بحي بوعروة.',
    neighborhood: 'حي بوعروة',
    lat: 36.1862,
    lng: 5.3985,
    severity: 3,
    reports_count: 2,
    status: 'قيد الإصلاح',
    hasPhoto: true,
    isSimulated: true,
  },
  {
    id: 'rep_sim_06',
    trackingNumber: 'STF-2026-1006',
    category: 'water_leak',
    summary: 'تسرب مياه مستمر من بالوعة مكسورة في الشارع الرئيسي بحي 1014 مسكن.',
    neighborhood: 'حي 1014 مسكن',
    lat: 36.1835,
    lng: 5.4228,
    severity: 3,
    reports_count: 1,
    status: 'جديد',
    hasPhoto: false,
    isSimulated: true,
  },
  {
    id: 'rep_sim_07',
    trackingNumber: 'STF-2026-1007',
    category: 'streetlight',
    summary: 'عمود إنارة مائل ومطفأ بالقرب من موقف الحافلات في حي شوف الكداد.',
    neighborhood: 'حي شوف الكداد',
    lat: 36.2055,
    lng: 5.4080,
    severity: 4,
    reports_count: 1,
    status: 'جديد',
    hasPhoto: true,
    isSimulated: true,
  },
  {
    id: 'rep_sim_08',
    trackingNumber: 'STF-2026-1008',
    category: 'pothole',
    summary: 'حفرة متوسطة تم ترقيعها وتصليحها بالكامل في مدخل حي لحشاشنة.',
    neighborhood: 'حي لحشاشنة',
    lat: 36.1782,
    lng: 5.4095,
    severity: 2,
    reports_count: 1,
    status: 'تصلح',
    hasPhoto: false,
    isSimulated: true,
  },
];
