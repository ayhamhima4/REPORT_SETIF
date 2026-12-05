import { useCallback, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { Building2, Bus, GraduationCap, List, Map as MapIcon, MapPin } from 'lucide-react';
import {
  CATEGORY_LABELS,
  SETIF_CENTER,
  SIMULATED_BUS_LINES,
  SIMULATED_FACILITIES,
  type CityReport,
  type ReportCategory,
} from '../shared/setifData';
import { CategoryIcon, getPriorityStyle } from './CategoryMeta';

interface MapPageProps {
  reports: CityReport[];
  loading: boolean;
  quotaExceeded: boolean;
}

type CategoryFilter = 'all' | ReportCategory;

const FILTER_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'pothole', label: 'حفر الطرق' },
  { id: 'streetlight', label: 'الإنارة' },
  { id: 'transport', label: 'النقل' },
  { id: 'water_leak', label: 'تسرب المياه' },
];

function ReportAdvancedMarker({
  report,
  isSelected,
  onSelect,
  onClose,
}: {
  report: CityReport;
  isSelected: boolean;
  onSelect: (report: CityReport) => void;
  onClose: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const priority = getPriorityStyle(report.severity, report.status);

  const handleClick = useCallback(() => {
    onSelect(report);
  }, [onSelect, report]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: report.lat, lng: report.lng }}
        onClick={handleClick}
        title={`${CATEGORY_LABELS[report.category]} - ${report.neighborhood}`}
        zIndex={isSelected ? 50 : report.score}
      >
        <div
          style={{
            backgroundColor: priority.markerBg,
            borderColor: priority.markerBorder,
          }}
          className="relative w-9 h-9 rounded-full border-2 text-white flex items-center justify-center shadow-md cursor-pointer transition-transform hover:scale-110"
        >
          <CategoryIcon category={report.category} className="w-4 h-4" />
          {report.reports_count > 1 && (
            <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-900 text-white text-[10px] font-mono-nums font-bold flex items-center justify-center border border-white">
              {report.reports_count}
            </span>
          )}
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={280}>
          <div className="p-1 text-right space-y-1.5 min-w-[210px]" dir="rtl">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900">
                {CATEGORY_LABELS[report.category]}
              </span>
              <span className="font-mono-nums text-slate-500" dir="ltr">
                {report.trackingNumber}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{report.summary}</p>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 pt-1 border-t border-slate-100">
              <span>{report.neighborhood}</span>
              <span>·</span>
              <span className={`font-semibold ${priority.textClass}`}>{priority.label}</span>
              <span>·</span>
              <span className="tabular-nums font-semibold text-slate-900">
                النقاط: {report.score}
              </span>
              <span>·</span>
              <span>{report.status}</span>
            </div>
            {report.nearSchoolOrHospital && (
              <p className="text-[11px] text-teal-800 font-medium">
                قريب من: {report.nearestFacilityName}
              </p>
            )}
            {report.isSimulated && (
              <p className="text-[10px] text-slate-400">بيانات تجريبية</p>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function MapsCanvas({
  reports,
  showReferenceLayer,
  onMapsUnavailable,
}: {
  reports: CityReport[];
  showReferenceLayer: boolean;
  onMapsUnavailable: () => void;
}) {
  const status = useApiLoadingStatus();
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const uniqueBusStops = useMemo(() => {
    const seen: Record<string, { id: string; name: string; lat: number; lng: number }> = {};
    for (const line of SIMULATED_BUS_LINES) {
      for (const stop of line.stops) {
        if (!seen[stop.name]) {
          seen[stop.name] = stop;
        }
      }
    }
    return Object.values(seen);
  }, []);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="p-6 text-center space-y-3 bg-slate-50 rounded-2xl border border-slate-200">
        <p className="text-sm font-semibold text-slate-900">
          تعذّر تحميل خرائط جوجل حالياً — يتم عرض القائمة البديلة
        </p>
        <button
          type="button"
          onClick={onMapsUnavailable}
          className="min-h-[40px] px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl"
        >
          التبديل إلى عرض القائمة
        </button>
      </div>
    );
  }

  return (
    <div className="w-full h-[460px] lg:h-[600px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={SETIF_CENTER}
        defaultZoom={13}
        gestureHandling="greedy"
        disableDefaultUI={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {reports.map((report) => (
          <ReportAdvancedMarker
            key={report.id}
            report={report}
            isSelected={selectedReportId === report.id}
            onSelect={(r) => setSelectedReportId(r.id)}
            onClose={() => setSelectedReportId(null)}
          />
        ))}

        {showReferenceLayer &&
          SIMULATED_FACILITIES.map((fac) => (
            <AdvancedMarker
              key={fac.id}
              position={{ lat: fac.lat, lng: fac.lng }}
              title={`${fac.name} (بيانات تجريبية)`}
              zIndex={10}
            >
              <div className="px-2 py-1 rounded-lg bg-white border border-slate-300 shadow-sm text-[11px] font-semibold text-slate-800 flex items-center gap-1">
                {fac.type === 'hospital' ? (
                  <Building2 className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                ) : (
                  <GraduationCap className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                )}
                <span className="max-w-[120px] truncate">{fac.name}</span>
              </div>
            </AdvancedMarker>
          ))}

        {showReferenceLayer &&
          uniqueBusStops.map((stop) => (
            <AdvancedMarker
              key={stop.id}
              position={{ lat: stop.lat, lng: stop.lng }}
              title={`موقف حافلات: ${stop.name} (بيانات تجريبية)`}
              zIndex={5}
            >
              <div className="w-6 h-6 rounded-md bg-slate-800 text-white border border-white shadow flex items-center justify-center">
                <Bus className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
            </AdvancedMarker>
          ))}
      </GoogleMap>
    </div>
  );
}

function ReportsFallbackList({
  reports,
  reasonNote,
}: {
  reports: CityReport[];
  reasonNote?: string;
}) {
  if (reports.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        لا توجد بلاغات مطابقة لهذا التصنيف حالياً.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reasonNote && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600">
          {reasonNote}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {reports.map((report) => {
          const priority = getPriorityStyle(report.severity, report.status);
          return (
            <article
              key={report.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    style={{ backgroundColor: priority.markerBg }}
                    className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                  >
                    <CategoryIcon category={report.category} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {CATEGORY_LABELS[report.category]}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{report.neighborhood}</span>
                    </div>
                  </div>
                </div>
                <div className="text-left shrink-0">
                  <div className="font-mono-nums text-sm font-bold text-slate-900">
                    {report.score}
                  </div>
                  <div className={`text-[11px] font-semibold ${priority.textClass}`}>
                    {priority.label}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{report.summary}</p>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-mono-nums text-slate-700" dir="ltr">
                  {report.trackingNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">بلاغات: {report.reports_count}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-800">{report.status}</span>
                {report.nearSchoolOrHospital && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-teal-700 font-medium">
                      قريب من {report.nearestFacilityName}
                    </span>
                  </>
                )}
                {report.isSimulated && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>بيانات تجريبية</span>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function MapPage({ reports, loading, quotaExceeded }: MapPageProps) {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const hasMapsKey = Boolean(mapsApiKey && mapsApiKey.trim().length > 0 && !quotaExceeded);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [viewMode, setViewMode] = useState<'map' | 'list'>(hasMapsKey ? 'map' : 'list');
  const [showReferenceLayer, setShowReferenceLayer] = useState(true);
  const [mapsErrorFallback, setMapsErrorFallback] = useState(false);

  const filteredReports = useMemo(() => {
    if (categoryFilter === 'all') return reports;
    return reports.filter((r) => r.category === categoryFilter);
  }, [reports, categoryFilter]);

  const effectiveShowMap = hasMapsKey && !mapsErrorFallback && viewMode === 'map';

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-24 md:pb-8 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              خريطة بلاغات سطيف
            </h1>
            <span className="text-xs text-slate-500">بيانات تجريبية</span>
          </div>
          <p className="text-xs text-slate-600">
            تظهر الأيقونات حسب نوع المشكل والألوان حسب الأولوية ({filteredReports.length} بلاغ)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasMapsKey && !mapsErrorFallback && (
            <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'map'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>الخريطة</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>قائمة</span>
              </button>
            </div>
          )}

          {effectiveShowMap && (
            <button
              type="button"
              onClick={() => setShowReferenceLayer((prev) => !prev)}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
                showReferenceLayer
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {showReferenceLayer ? 'إخفاء المدارس والمستشفى والحافلات' : 'إظهار المدارس والمستشفى والحافلات'}
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTER_TABS.map((tab) => {
          const count =
            tab.id === 'all'
              ? reports.length
              : reports.filter((r) => r.category === tab.id).length;
          const active = categoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                active
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono-nums text-[11px] ${
                  active ? 'text-teal-100' : 'text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Priority Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 px-1">
        <span className="font-semibold text-slate-800">دليل الأولوية:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" aria-hidden="true" />
          حرج جداً (5)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-600" aria-hidden="true" />
          عالي (4)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-600" aria-hidden="true" />
          متوسط (3)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-700" aria-hidden="true" />
          عادي (1-2)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
          تصلح
        </span>
      </div>

      {/* Map or Fallback List */}
      {loading ? (
        <div className="h-[460px] bg-white border border-slate-200 rounded-2xl flex items-center justify-center text-sm text-slate-500">
          جاري تحميل البلاغات من قاعدة البيانات...
        </div>
      ) : effectiveShowMap && mapsApiKey ? (
        <APIProvider apiKey={mapsApiKey} libraries={['marker']} language="ar" region="DZ">
          <MapsCanvas
            reports={filteredReports}
            showReferenceLayer={showReferenceLayer}
            onMapsUnavailable={() => setMapsErrorFallback(true)}
          />
        </APIProvider>
      ) : (
        <ReportsFallbackList
          reports={filteredReports}
          reasonNote={
            !hasMapsKey || mapsErrorFallback
              ? 'خريطة جوجل غير متوفرة حالياً — تم التبديل تلقائياً إلى عرض القائمة الكاملة بدون انقطاع.'
              : undefined
          }
        />
      )}

      {/* Simulated Facilities & Bus Lines Summary */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            المرافق المرجعية وخطوط الحافلات في سطيف
          </h2>
          <span className="text-xs text-slate-500">بيانات تجريبية</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-700">المدارس والمستشفى (+15 نقطة أولوية)</h3>
            <ul className="divide-y divide-slate-100">
              {SIMULATED_FACILITIES.map((f) => (
                <li key={f.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800">{f.name}</span>
                  <span className="text-slate-500">{f.neighborhood}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-700">خطوط الحافلات المحاكاة (4 خطوط)</h3>
            <ul className="divide-y divide-slate-100">
              {SIMULATED_BUS_LINES.map((line) => (
                <li key={line.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800">{line.name}</span>
                  <span className="font-mono-nums text-slate-500" dir="ltr">
                    {line.operatingHoursLabel}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
