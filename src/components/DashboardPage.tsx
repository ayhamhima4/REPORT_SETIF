import { useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import {
  CATEGORY_LABELS,
  STATUS_OPTIONS,
  type CityReport,
  type ReportCategory,
  type ReportStatus,
} from '../shared/setifData';
import { updateReportStatus } from '../lib/firebase';
import { CategoryIcon, getPriorityStyle } from './CategoryMeta';

interface DashboardPageProps {
  reports: CityReport[];
  loading: boolean;
}

export function DashboardPage({ reports, loading }: DashboardPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ReportCategory>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const sortedAndFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...reports]
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
        if (q) {
          return (
            r.trackingNumber.toLowerCase().includes(q) ||
            r.neighborhood.toLowerCase().includes(q) ||
            r.summary.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.score - a.score || b.updatedAtMs - a.updatedAtMs);
  }, [reports, searchQuery, statusFilter, categoryFilter]);

  const stats = useMemo(() => {
    const total = reports.length;
    const newCount = reports.filter((r) => r.status === 'جديد').length;
    const inProgress = reports.filter((r) => r.status === 'قيد الإصلاح').length;
    const fixed = reports.filter((r) => r.status === 'تصلح').length;
    return { total, newCount, inProgress, fixed };
  }, [reports]);

  async function handleStatusChange(reportId: string, nextStatus: ReportStatus) {
    setStatusError(null);
    setUpdatingId(reportId);
    try {
      await updateReportStatus(reportId, nextStatus);
    } catch (err) {
      setStatusError(
        err instanceof Error ? 'تعذّر تحديث الحالة في قاعدة البيانات.' : 'حدث خطأ أثناء التحديث'
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-24 md:pb-8 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              لوحة متابعة الأولويات
            </h1>
            <span className="text-xs text-slate-500">بيانات تجريبية</span>
          </div>
          <p className="text-xs text-slate-600">
            مرتبة تنازلياً حسب النقاط: (الخطورة × 10) + (عدد البلاغات × 5) + (15 قرب مدرسة أو مستشفى)
          </p>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">إجمالي البلاغات</div>
          <div className="mt-1 text-2xl font-bold font-mono-nums text-slate-900">
            {stats.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">جديد</div>
          <div className="mt-1 text-2xl font-bold font-mono-nums text-red-700">
            {stats.newCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">قيد الإصلاح</div>
          <div className="mt-1 text-2xl font-bold font-mono-nums text-amber-700">
            {stats.inProgress}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">تصلح</div>
          <div className="mt-1 text-2xl font-bold font-mono-nums text-emerald-700">
            {stats.fixed}
          </div>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث برقم التتبع (STF-...) أو الحي أو الوصف..."
              className="w-full min-h-[42px] pr-9 pl-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(['all', ...STATUS_OPTIONS] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'كل الحالات' : st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: 'كل الفئات' },
              { id: 'pothole', label: CATEGORY_LABELS.pothole },
              { id: 'streetlight', label: CATEGORY_LABELS.streetlight },
              { id: 'transport', label: CATEGORY_LABELS.transport },
              { id: 'water_leak', label: CATEGORY_LABELS.water_leak },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {statusError && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs font-medium">
          {statusError}
        </div>
      )}

      {/* Reports List sorted by Score */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          جاري تحميل البلاغات...
        </div>
      ) : sortedAndFiltered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          لا توجد بلاغات مطابقة لخيارات البحث الحالية.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {sortedAndFiltered.map((report, index) => {
            const priority = getPriorityStyle(report.severity, report.status);
            const isUpdating = updatingId === report.id;

            return (
              <article
                key={report.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {/* Rank & Score Column */}
                  <div className="w-14 shrink-0 text-center">
                    <div className="text-[11px] text-slate-400 font-mono-nums">
                      #{index + 1}
                    </div>
                    <div className="text-xl font-extrabold font-mono-nums text-slate-900 leading-tight">
                      {report.score}
                    </div>
                    <div className={`text-[11px] font-semibold ${priority.textClass}`}>
                      {priority.label}
                    </div>
                  </div>

                  {/* Report Content */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-bold text-sm text-slate-900">
                        <CategoryIcon category={report.category} className="w-4 h-4 text-teal-700" />
                        {CATEGORY_LABELS[report.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums text-slate-700" dir="ltr">
                        {report.trackingNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {report.neighborhood}
                      </span>
                      {report.isSimulated && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>بيانات تجريبية</span>
                        </>
                      )}
                    </div>

                    <p className="text-sm text-slate-800 leading-relaxed">{report.summary}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="tabular-nums">
                        الخطورة: <strong className="text-slate-800">{report.severity}/5</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        التكرار: <strong className="text-slate-800">{report.reports_count}</strong>
                      </span>
                      {report.nearSchoolOrHospital && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-teal-800 font-medium">
                            +15 نقطة (قريب من {report.nearestFacilityName})
                          </span>
                        </>
                      )}
                      {report.hasPhoto && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>مرفق بصورة</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Status Segmented Control */}
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start lg:self-center shrink-0">
                  {STATUS_OPTIONS.map((statusOption) => {
                    const isActive = report.status === statusOption;
                    let activeStyle = 'bg-white text-slate-900 shadow-sm';
                    if (isActive && statusOption === 'جديد') {
                      activeStyle = 'bg-red-700 text-white shadow-sm';
                    } else if (isActive && statusOption === 'قيد الإصلاح') {
                      activeStyle = 'bg-amber-600 text-white shadow-sm';
                    } else if (isActive && statusOption === 'تصلح') {
                      activeStyle = 'bg-emerald-700 text-white shadow-sm';
                    }

                    return (
                      <button
                        key={statusOption}
                        type="button"
                        disabled={isUpdating || isActive}
                        onClick={() => void handleStatusChange(report.id, statusOption)}
                        className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:cursor-default ${
                          isActive
                            ? activeStyle
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                        }`}
                      >
                        {statusOption}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
