import { initializeApp, getApps } from 'firebase/app';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  computeReportScore,
  findNearestFacility,
  haversineMeters,
  resolveNeighborhoodName,
  SIMULATED_REPORTS_SEED,
  type CityReport,
  type ReportCategory,
  type ReportStatus,
} from '../shared/setifData';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: true,
      tenantId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
      return false;
    }
    // Document may simply not exist; connectivity is fine
    return true;
  }
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function docToReport(id: string, data: Record<string, unknown>): CityReport {
  return {
    id,
    trackingNumber: String(data.trackingNumber ?? ''),
    category: data.category as ReportCategory,
    summary: String(data.summary ?? ''),
    neighborhood: String(data.neighborhood ?? ''),
    lat: Number(data.lat ?? 36.1911),
    lng: Number(data.lng ?? 5.4137),
    severity: Number(data.severity ?? 1),
    reports_count: Number(data.reports_count ?? 1),
    score: Number(data.score ?? 15),
    nearSchoolOrHospital: Boolean(data.nearSchoolOrHospital),
    nearestFacilityName: String(data.nearestFacilityName ?? ''),
    status: (data.status as ReportStatus) ?? 'جديد',
    hasPhoto: Boolean(data.hasPhoto),
    isSimulated: Boolean(data.isSimulated),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

let seedPromise: Promise<void> | null = null;

export async function ensureSimulatedReportsSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const metaRef = doc(db, 'app_meta', 'seed_v1');
    try {
      const metaSnap = await getDoc(metaRef);
      if (metaSnap.exists()) return;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'app_meta/seed_v1');
    }

    try {
      const batch = writeBatch(db);
      for (const item of SIMULATED_REPORTS_SEED) {
        const facility = findNearestFacility(item.lat, item.lng);
        const score = computeReportScore(item.severity, item.reports_count, facility.nearSchoolOrHospital);
        const ref = doc(db, 'reports', item.id);
        batch.set(ref, {
          trackingNumber: item.trackingNumber,
          category: item.category,
          summary: item.summary.slice(0, 500),
          neighborhood: item.neighborhood.slice(0, 120),
          lat: item.lat,
          lng: item.lng,
          severity: item.severity,
          reports_count: item.reports_count,
          score,
          nearSchoolOrHospital: facility.nearSchoolOrHospital,
          nearestFacilityName: facility.nearestFacilityName.slice(0, 150),
          status: item.status,
          hasPhoto: item.hasPhoto,
          isSimulated: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(metaRef, {
        seeded: true,
        version: 1,
        seededAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      // If another tab seeded simultaneously, ignore already-exists race after checking
      try {
        const checkSnap = await getDoc(metaRef);
        if (checkSnap.exists()) return;
      } catch {
        // fall through
      }
      handleFirestoreError(error, OperationType.WRITE, 'reports');
    }
  })();
  return seedPromise;
}

export function subscribeToReports(
  onData: (reports: CityReport[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'reports'),
    where('category', 'in', ['pothole', 'streetlight', 'transport', 'water_leak']),
    limit(150)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => docToReport(d.id, d.data() as Record<string, unknown>));
      list.sort((a, b) => b.score - a.score || b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'reports');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateReportStatus(reportId: string, status: ReportStatus): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listReportsOnce(): Promise<CityReport[]> {
  try {
    const q = query(
      collection(db, 'reports'),
      where('category', 'in', ['pothole', 'streetlight', 'transport', 'water_leak']),
      limit(150)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => docToReport(d.id, d.data() as Record<string, unknown>));
    list.sort((a, b) => b.score - a.score || b.updatedAtMs - a.updatedAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function createOrMergeReportInFirestore(params: {
  category: ReportCategory;
  summary: string;
  lat: number;
  lng: number;
  severity: number;
  hasPhoto: boolean;
  neighborhood?: string;
}): Promise<{
  action: 'merged' | 'created';
  report: CityReport;
  distanceMeters?: number;
}> {
  const clampedSeverity = Math.max(1, Math.min(5, Math.round(params.severity)));
  const cleanSummary = params.summary.trim().slice(0, 500) || 'بلاغ مواطن في سطيف';
  const reports = await listReportsOnce();

  // Check same category within 50m and not fixed ('تصلح')
  let matched: CityReport | null = null;
  let matchedDist = Infinity;
  for (const r of reports) {
    if (r.category === params.category && r.status !== 'تصلح') {
      const dist = haversineMeters(params.lat, params.lng, r.lat, r.lng);
      if (dist <= 50 && dist < matchedDist) {
        matched = r;
        matchedDist = dist;
      }
    }
  }

  if (matched) {
    const nextCount = matched.reports_count + 1;
    const nextSeverity = Math.max(matched.severity, clampedSeverity);
    const nextScore = computeReportScore(nextSeverity, nextCount, matched.nearSchoolOrHospital);
    const nextHasPhoto = matched.hasPhoto || params.hasPhoto;
    const mergedSummary = matched.summary.includes(cleanSummary)
      ? matched.summary
      : `${matched.summary} | ${cleanSummary}`.slice(0, 500);

    try {
      await updateDoc(doc(db, 'reports', matched.id), {
        reports_count: nextCount,
        severity: nextSeverity,
        score: nextScore,
        summary: mergedSummary,
        hasPhoto: nextHasPhoto,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reports/${matched.id}`);
    }

    return {
      action: 'merged',
      distanceMeters: Math.round(matchedDist),
      report: {
        ...matched,
        reports_count: nextCount,
        severity: nextSeverity,
        score: nextScore,
        summary: mergedSummary,
        hasPhoto: nextHasPhoto,
        updatedAtMs: Date.now(),
      },
    };
  }

  // Create new report
  const id = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const codeNum = Math.floor(1000 + Math.random() * 9000);
  const trackingNumber = `STF-2026-${codeNum}`;
  const facility = findNearestFacility(params.lat, params.lng);
  const neighborhood = (params.neighborhood || resolveNeighborhoodName(params.lat, params.lng)).slice(0, 120);
  const score = computeReportScore(clampedSeverity, 1, facility.nearSchoolOrHospital);

  try {
    await setDoc(doc(db, 'reports', id), {
      trackingNumber,
      category: params.category,
      summary: cleanSummary,
      neighborhood,
      lat: params.lat,
      lng: params.lng,
      severity: clampedSeverity,
      reports_count: 1,
      score,
      nearSchoolOrHospital: facility.nearSchoolOrHospital,
      nearestFacilityName: facility.nearestFacilityName.slice(0, 150),
      status: 'جديد',
      hasPhoto: params.hasPhoto,
      isSimulated: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }

  return {
    action: 'created',
    report: {
      id,
      trackingNumber,
      category: params.category,
      summary: cleanSummary,
      neighborhood,
      lat: params.lat,
      lng: params.lng,
      severity: clampedSeverity,
      reports_count: 1,
      score,
      nearSchoolOrHospital: facility.nearSchoolOrHospital,
      nearestFacilityName: facility.nearestFacilityName,
      status: 'جديد',
      hasPhoto: params.hasPhoto,
      isSimulated: false,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    },
  };
}
