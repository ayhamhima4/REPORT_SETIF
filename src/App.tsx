import { useEffect, useState } from 'react';
import { LayoutDashboard, Map as MapIcon, MessageSquarePlus } from 'lucide-react';
import {
  ensureSimulatedReportsSeeded,
  subscribeToReports,
  testConnection,
} from './lib/firebase';
import type { CityReport } from './shared/setifData';
import { ChatPage } from './components/ChatPage';
import { DashboardPage } from './components/DashboardPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MapPage } from './components/MapPage';

type ActiveTab = 'chat' | 'map' | 'dashboard';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');
  const [reports, setReports] = useState<CityReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let active = true;

    async function initFirestore() {
      try {
        const connected = await testConnection();
        if (!connected && active) {
          setFirestoreError('تعذّر الاتصال بقاعدة بيانات Firestore.');
        }
        await ensureSimulatedReportsSeeded();
        if (!active) return;
        unsubscribe = subscribeToReports(
          (list) => {
            if (!active) return;
            setReports(list);
            setLoadingReports(false);
            setFirestoreError(null);
          },
          (err) => {
            if (!active) return;
            console.error(err);
            setFirestoreError('حدث خطأ أثناء تحميل البلاغات من Firestore.');
            setLoadingReports(false);
          }
        );
      } catch (err) {
        if (!active) return;
        console.error(err);
        setFirestoreError('تعذّر تهيئة قاعدة البيانات.');
        setLoadingReports(false);
      }
    }

    void initFirestore();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col" dir="rtl">
        {/* Google Maps Platform Quota Exceeded Notice (Case A) */}
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Top Bar Contract: 3 zones (Wordmark | Nav Links | Primary Action) */}
        <header className="sticky top-0 z-40 h-12 md:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
            <a
              href="#chat"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('chat');
              }}
              className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              بلّغ سطيف
            </a>

            <nav
              aria-label="التنقل الرئيسي"
              className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600"
            >
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === 'chat'
                    ? 'text-teal-800 border-teal-700'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                المحادثة
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('map')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === 'map'
                    ? 'text-teal-800 border-teal-700'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                الخريطة
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === 'dashboard'
                    ? 'text-teal-800 border-teal-700'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                لوحة المتابعة
              </button>
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className="min-h-[36px] md:min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                بلاغ جديد
              </button>
            </div>
          </div>
        </header>

        {firestoreError && (
          <div className="max-w-7xl mx-auto w-full px-4 pt-3">
            <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl px-4 py-2.5">
              {firestoreError}
            </div>
          </div>
        )}

        {/* Active Page Viewport */}
        <main className="flex-1">
          {activeTab === 'chat' && (
            <ChatPage reports={reports} onNavigate={setActiveTab} />
          )}
          {activeTab === 'map' && (
            <MapPage
              reports={reports}
              loading={loadingReports}
              quotaExceeded={quotaExceeded}
            />
          )}
          {activeTab === 'dashboard' && (
            <DashboardPage reports={reports} loading={loadingReports} />
          )}
        </main>

        {/* Mobile Fixed Bottom Tab Bar */}
        <nav
          aria-label="شريط التنقل السفلي"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3 items-center"
        >
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              activeTab === 'chat' ? 'text-teal-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <MessageSquarePlus className="w-5 h-5" aria-hidden="true" />
            <span>المحادثة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              activeTab === 'map' ? 'text-teal-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <MapIcon className="w-5 h-5" aria-hidden="true" />
            <span>الخريطة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              activeTab === 'dashboard' ? 'text-teal-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" aria-hidden="true" />
            <span>لوحة المتابعة</span>
          </button>
        </nav>
      </div>
    </ErrorBoundary>
  );
}
