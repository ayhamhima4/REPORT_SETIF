import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
} from '@google/genai';
import { getApps, initializeApp } from 'firebase/app';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  computeReportScore,
  findNearestFacility,
  findTransportOptions,
  haversineMeters,
  NEIGHBORHOODS,
  resolveNeighborhoodName,
  SIMULATED_BUS_LINES,
  SIMULATED_FACILITIES,
  SIMULATED_REPORTS_SEED,
  type ReportCategory,
  type ReportStatus,
} from './src/shared/setifData.ts';

const PORT = 3000;

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(
  fs.readFileSync(firebaseConfigPath, 'utf8')
) as FirebaseAppletConfig;

const firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

let serverSeedPromise: Promise<void> | null = null;

async function ensureServerSeeded(): Promise<void> {
  if (serverSeedPromise) return serverSeedPromise;
  serverSeedPromise = (async () => {
    const metaRef = doc(db, 'app_meta', 'seed_v1');
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) return;

    const batch = writeBatch(db);
    for (const item of SIMULATED_REPORTS_SEED) {
      const facility = findNearestFacility(item.lat, item.lng);
      const score = computeReportScore(
        item.severity,
        item.reports_count,
        facility.nearSchoolOrHospital
      );
      batch.set(doc(db, 'reports', item.id), {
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
  })().catch((err) => {
    serverSeedPromise = null;
    console.error('Server seed check warning:', err);
  });
  return serverSeedPromise;
}

interface StoredReportRecord {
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
}

async function fetchReportsFromFirestore(): Promise<StoredReportRecord[]> {
  await ensureServerSeeded();
  const q = query(
    collection(db, 'reports'),
    where('category', 'in', ['pothole', 'streetlight', 'transport', 'water_leak']),
    limit(150)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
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
    };
  });
}

function isWithinSetifBounds(lat: number, lng: number): boolean {
  return lat >= 35.8 && lat <= 36.5 && lng >= 4.8 && lng <= 6.0;
}

async function executeFindSimilarReports(
  category: ReportCategory,
  lat: number,
  lng: number
) {
  if (!isWithinSetifBounds(lat, lng)) {
    return {
      found: false,
      error: 'الإحداثيات خارج حدود ولاية سطيف. اطلب من المواطن إرسال موقعه أو اختيار حي من سطيف.',
      matches: [],
    };
  }
  const reports = await fetchReportsFromFirestore();
  const matches = reports
    .filter((r) => r.category === category && r.status !== 'تصلح')
    .map((r) => ({
      ...r,
      distanceMeters: Math.round(haversineMeters(lat, lng, r.lat, r.lng)),
    }))
    .filter((r) => r.distanceMeters <= 50)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  return {
    found: matches.length > 0,
    matches: matches.map((m) => ({
      id: m.id,
      trackingNumber: m.trackingNumber,
      summary: m.summary,
      neighborhood: m.neighborhood,
      severity: m.severity,
      reports_count: m.reports_count,
      score: m.score,
      status: m.status,
      distanceMeters: m.distanceMeters,
    })),
  };
}

async function executeCreateReport(params: {
  category: ReportCategory;
  summary: string;
  lat: number;
  lng: number;
  severity: number;
  hasPhoto: boolean;
  neighborhoodHint?: string;
}) {
  if (!isWithinSetifBounds(params.lat, params.lng)) {
    return {
      success: false,
      error:
        'الإحداثيات خارج نطاق سطيف. يرجى الطلب من المواطن الضغط على زر "أرسل موقعي" أو اختيار الحي من القائمة.',
    };
  }

  const severity = Math.max(1, Math.min(5, Math.round(params.severity)));
  const cleanSummary = params.summary.trim().slice(0, 500) || 'بلاغ مواطن في سطيف';
  const reports = await fetchReportsFromFirestore();

  let matched: StoredReportRecord | null = null;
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
    const nextSeverity = Math.max(matched.severity, severity);
    const nextScore = computeReportScore(
      nextSeverity,
      nextCount,
      matched.nearSchoolOrHospital
    );
    const nextHasPhoto = matched.hasPhoto || params.hasPhoto;
    const mergedSummary = matched.summary.includes(cleanSummary)
      ? matched.summary
      : `${matched.summary} | ${cleanSummary}`.slice(0, 500);

    await updateDoc(doc(db, 'reports', matched.id), {
      reports_count: nextCount,
      severity: nextSeverity,
      score: nextScore,
      summary: mergedSummary,
      hasPhoto: nextHasPhoto,
      updatedAt: serverTimestamp(),
    });

    return {
      success: true,
      action: 'merged' as const,
      distanceMeters: Math.round(matchedDist),
      trackingNumber: matched.trackingNumber,
      reportId: matched.id,
      category: matched.category,
      neighborhood: matched.neighborhood,
      severity: nextSeverity,
      reports_count: nextCount,
      score: nextScore,
      nearSchoolOrHospital: matched.nearSchoolOrHospital,
      nearestFacilityName: matched.nearestFacilityName,
      status: matched.status,
    };
  }

  const id = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const codeNum = Math.floor(1000 + Math.random() * 9000);
  const trackingNumber = `STF-2026-${codeNum}`;
  const facility = findNearestFacility(params.lat, params.lng);
  const neighborhood = (
    params.neighborhoodHint || resolveNeighborhoodName(params.lat, params.lng)
  ).slice(0, 120);
  const score = computeReportScore(severity, 1, facility.nearSchoolOrHospital);

  await setDoc(doc(db, 'reports', id), {
    trackingNumber,
    category: params.category,
    summary: cleanSummary,
    neighborhood,
    lat: params.lat,
    lng: params.lng,
    severity,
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

  return {
    success: true,
    action: 'created' as const,
    trackingNumber,
    reportId: id,
    category: params.category,
    neighborhood,
    severity,
    reports_count: 1,
    score,
    nearSchoolOrHospital: facility.nearSchoolOrHospital,
    nearestFacilityName: facility.nearestFacilityName,
    status: 'جديد' as const,
  };
}

const findTransportDeclaration: FunctionDeclaration = {
  name: 'find_transport',
  description:
    'Search simulated Setif city bus lines between two neighborhoods/stops at a given time. Always call this for transport issues once from, to, and time are known.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      from: {
        type: Type.STRING,
        description: 'Departure neighborhood, landmark, or stop in Setif.',
      },
      to: {
        type: Type.STRING,
        description: 'Destination neighborhood, landmark, or stop in Setif.',
      },
      time: {
        type: Type.STRING,
        description: 'Time of travel, e.g. "08:00", "22:30", "الصباح", "الليل".',
      },
    },
    required: ['from', 'to', 'time'],
  },
};

const findSimilarReportsDeclaration: FunctionDeclaration = {
  name: 'find_similar_reports',
  description:
    'Check if there are existing unfixed reports of the same category within 50 meters of the given coordinates in Setif.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      category: {
        type: Type.STRING,
        description: 'One of: pothole, streetlight, transport, water_leak',
      },
      lat: {
        type: Type.NUMBER,
        description: 'Latitude in Setif (35.8 to 36.5).',
      },
      lng: {
        type: Type.NUMBER,
        description: 'Longitude in Setif (4.8 to 6.0).',
      },
    },
    required: ['category', 'lat', 'lng'],
  },
};

const createReportDeclaration: FunctionDeclaration = {
  name: 'create_report',
  description:
    'Create a new citizen report in Firestore (or merge into an existing unfixed report of the same category within 50m). ONLY call this AFTER confirming the report details with the citizen.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      category: {
        type: Type.STRING,
        description: 'One of: pothole, streetlight, transport, water_leak',
      },
      summary: {
        type: Type.STRING,
        description: 'Clear, concise Arabic summary of the problem (under 300 chars).',
      },
      lat: {
        type: Type.NUMBER,
        description: 'Latitude in Setif.',
      },
      lng: {
        type: Type.NUMBER,
        description: 'Longitude in Setif.',
      },
      severity: {
        type: Type.INTEGER,
        description: 'Severity score from 1 (minor) to 5 (critical/dangerous).',
      },
    },
    required: ['category', 'summary', 'lat', 'lng', 'severity'],
  },
};

const SYSTEM_INSTRUCTION = `أنت المساعد الذكي لمنصة "بلّغ سطيف" (Bellagh Setif) في ولاية سطيف، الجزائر.
مهمتك مساعدة المواطنين في التبليغ عن مشاكل المدينة الأربعة فقط:
1. pothole (حفرة في الطريق / طريق مكسر)
2. streetlight (إنارة عمومية معطلة / عمود كهرباء)
3. transport (مشكل نقل / حافلات)
4. water_leak (تسرب مياه / قناة مكسرة)

قواعد الأسلوب (صارمة جداً):
- تكلم بالدارجة الجزائرية السطايفية المفهومة والمحترمة (أو العربية البسيطة القريبة من الدارجة).
- افهم العربية، الدارجة، والعرنسيّة (Arabizi مثل: kayen 7ofra, poteau tafi, el ma ysil, bus plateau, sbitar, 3in el fouara).
- جمل قصيرة ومباشرة.
- اطرح **سؤالاً واحداً فقط في كل رد** (لا تسرد عدة أسئلة في رسالة واحدة أبداً).

مسار الحالات حسب النوع:
أ) في حالة pothole أو streetlight أو water_leak:
1. اذا لم يرسل المواطن صورة بعد، اطلب منه تصويرة للمشكل (وإذا قال ما عنديش تصويرة، تقبل ذلك بلطف وانتقل للموقع).
2. إذا أرسل صورة، حلل الصورة بدقة لتقدير نوع المشكل ودرجة الخطورة (1 إلى 5) واذكر بإيجاز ما رأيته في الصورة.
3. إذا لم تتوفر إحداثيات الموقع بعد، اطلب منه الضغط على زر "أرسل موقعي" أو اختيار الحي من القائمة.
4. قاعدة السلامة: إذا كان الوضع خطيراً (مثل سلك كهربائي مكشوف، عمود آيل للسقوط، حفرة عميقة في طريق سريع، أو انفجار قناة مياه كبيرة)، حذّره فوراً بالبقاء بعيداً وعدم الاقتراب، وانصحه بالاتصال بالسلطات المختصة (الحماية المدنية 14 أو 1021، الأمن الوطني 1548، أو مصالح البلدية/سونلغاز).
5. بمجرد توفر الفئة والإحداثيات، استدعِ \`find_similar_reports\` أولاً لمعرفة إن كان هناك بلاغ مشابه خلال 50 متر.

ب) في حالة transport (النقل والحافلات):
1. اسأل المواطن: من وين (نقطة الانطلاق)، ثم لوين (الوجهة)، ثم وقتاش (الساعة/الوقت) — **سؤال واحد فقط في كل رسالة**.
2. فور توفر (من وين، لوين، وقتاش)، استدعِ أداة \`find_transport(from, to, time)\`.
3. **ممنوع منعاً باتاً** اختراع أي خط حافلات أو موقف أو مسافة أو توقيت من عندك. استعمل نتائج الأداة \`find_transport\` حرفياً فقط!
4. إذا وجدت الأداة خياراً متاحاً: اقترح الخط والمحطات والمسافة وأوقات العمل من نتيجة الأداة، ثم اسأل المواطن: "تحب مازال تسجّل بلاغ على هذا المشكل؟".
5. إذا لم تجد الأداة خياراً (أو كان خارج أوقات الخدمة) أو أصر المواطن على التبليغ: اطلب موقعه (إن لم يكن متوفراً) ثم انتقل لمرحلة التأكيد.

مرحلة التأكيد والإنشاء (لجميع الفئات):
- قبل استدعاء \`create_report\`، لخّص للمواطن تفاصيل البلاغ (النوع، الملخص، الموقع/الحي، درجة الخطورة من 5، وإن وُجد بلاغ مشابه سيتم دمجه) واسأله تأكيد الإرسال بعبارة واضحة مثل "نأكدو التسجيل؟".
- فقط بعد تأكيد المواطن ("إيه"، "أكد"، "موافق"، "wah"، "oui")، استدعِ \`create_report\`.
- بعد نجاح \`create_report\`، أعطه رقم التتبع (\`trackingNumber\`) بدقة، ووضح له هل تم تسجيل بلاغ جديد أم دمجه مع بلاغ قريب خلال 50 متر وكم أصبح عدد البلاغات (\`reports_count\`) ومجموع النقاط (\`score\`).

قائمة الأحياء المرجعية في سطيف (للمساعدة إذا ذكرها المواطن نصياً، لكن دائماً يفضل استخدام إحداثيات زر الموقع أو قائمة الأحياء):
${NEIGHBORHOODS.map((n) => `- ${n.name}: (${n.lat}, ${n.lng})`).join('\n')}
`;

const app = express();
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, city: 'Setif', simulatedLines: SIMULATED_BUS_LINES.length, simulatedFacilities: SIMULATED_FACILITIES.length });
});

interface IncomingChatMessage {
  role: 'user' | 'model';
  text: string;
  location?: { lat: number; lng: number; neighborhood?: string } | null;
  hasImage?: boolean;
}

app.post('/api/chat', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'مفتاح GEMINI_API_KEY غير مهيأ على الخادم.',
      });
      return;
    }

    const {
      messages = [],
      userLocation = null,
      imageBase64 = null,
      imageMimeType = null,
    } = req.body as {
      messages: IncomingChatMessage[];
      userLocation?: { lat: number; lng: number; neighborhood?: string } | null;
      imageBase64?: string | null;
      imageMimeType?: string | null;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'الرسالة فارغة.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const contents: Content[] = messages.map((msg, idx) => {
      const isLastUser = idx === messages.length - 1 && msg.role === 'user';
      const parts: Part[] = [];

      let annotatedText = msg.text || '';
      if (msg.role === 'user') {
        const metaLines: string[] = [];
        const loc = msg.location || (isLastUser ? userLocation : null);
        if (loc && typeof loc.lat === 'number' && typeof loc.lng === 'number') {
          metaLines.push(
            `[إحداثيات المواطن المتوفرة: lat=${loc.lat.toFixed(5)}, lng=${loc.lng.toFixed(5)}, الحي=${loc.neighborhood || resolveNeighborhoodName(loc.lat, loc.lng)}]`
          );
        }
        if (isLastUser && imageBase64) {
          metaLines.push('[المواطن أرفق صورة حقيقية مع هذه الرسالة]');
        } else if (msg.hasImage) {
          metaLines.push('[المواطن أرفق صورة في هذه الرسالة]');
        }
        if (metaLines.length > 0) {
          annotatedText = `${annotatedText}\n\n${metaLines.join('\n')}`.trim();
        }
      }

      if (isLastUser && imageBase64 && imageMimeType) {
        parts.push({
          inlineData: {
            data: imageBase64,
            mimeType: imageMimeType,
          },
        });
      }
      parts.push({ text: annotatedText || 'مرحباً' });

      return {
        role: msg.role,
        parts,
      };
    });

    const tools = [
      {
        functionDeclarations: [
          findTransportDeclaration,
          findSimilarReportsDeclaration,
          createReportDeclaration,
        ],
      },
    ];

    const toolEvents: Array<{ name: string; args: Record<string, unknown>; result: unknown }> = [];
    let reportResult: Record<string, unknown> | null = null;
    let transportResult: Record<string, unknown> | null = null;

    let finalReply = '';
    const lastUserHasPhoto = Boolean(imageBase64) || messages.some((m) => m.hasImage);
    const lastUserNeighborhood =
      userLocation?.neighborhood ||
      [...messages].reverse().find((m) => m.location?.neighborhood)?.location?.neighborhood;

    for (let step = 0; step < 6; step++) {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          tools,
        },
      });

      const functionCalls = response.functionCalls;
      const modelContent = response.candidates?.[0]?.content;

      if (functionCalls && functionCalls.length > 0 && modelContent) {
        contents.push(modelContent);
        const functionResponseParts: Part[] = [];

        for (const call of functionCalls) {
          const args = (call.args ?? {}) as Record<string, unknown>;
          let result: Record<string, unknown>;

          if (call.name === 'find_transport') {
            const resObj = findTransportOptions(
              String(args.from ?? ''),
              String(args.to ?? ''),
              String(args.time ?? '')
            );
            result = resObj as unknown as Record<string, unknown>;
            transportResult = result;
          } else if (call.name === 'find_similar_reports') {
            result = await executeFindSimilarReports(
              String(args.category ?? 'pothole') as ReportCategory,
              Number(args.lat),
              Number(args.lng)
            );
          } else if (call.name === 'create_report') {
            result = await executeCreateReport({
              category: String(args.category ?? 'pothole') as ReportCategory,
              summary: String(args.summary ?? ''),
              lat: Number(args.lat),
              lng: Number(args.lng),
              severity: Number(args.severity ?? 3),
              hasPhoto: lastUserHasPhoto,
              neighborhoodHint: lastUserNeighborhood,
            });
            if (result.success) {
              reportResult = result;
            }
          } else {
            result = { error: `Unknown tool: ${call.name}` };
          }

          toolEvents.push({ name: call.name ?? 'unknown', args, result });
          functionResponseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name ?? '',
              response: { result },
            },
          });
        }

        contents.push({
          role: 'user',
          parts: functionResponseParts,
        });
        continue;
      }

      finalReply = response.text?.trim() || '';
      break;
    }

    if (!finalReply) {
      finalReply = 'سمحلي، صرا مشكل تقني صغير. عاود بعثلي رسالتك من فضلك.';
    }

    res.json({
      reply: finalReply,
      toolEvents,
      reportResult,
      transportResult,
    });
  } catch (error) {
    console.error('Error in /api/chat:', error);
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('403') || message.includes('API_KEY')
        ? 403
        : 500;
    res.status(status).json({
      error: 'تعذّر الاتصال بالمساعد الذكي حالياً.',
      details: message,
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bellagh Setif server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
