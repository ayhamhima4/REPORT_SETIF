import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  LocateFixed,
  MapPin,
  PhoneCall,
  RotateCcw,
  SendHorizontal,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  NEIGHBORHOODS,
  resolveNeighborhoodName,
  type CityReport,
  type ReportCategory,
} from '../shared/setifData';
import { CategoryIcon } from './CategoryMeta';

interface ChatLocation {
  lat: number;
  lng: number;
  neighborhood: string;
  source: 'gps' | 'neighborhood';
}

interface ReportToolResult {
  success: boolean;
  action: 'created' | 'merged';
  trackingNumber: string;
  category: ReportCategory;
  neighborhood: string;
  severity: number;
  reports_count: number;
  score: number;
  nearSchoolOrHospital?: boolean;
  nearestFacilityName?: string;
  distanceMeters?: number;
}

interface TransportOptionItem {
  lineNumber: string;
  lineName: string;
  fromStop: string;
  toStop: string;
  stopsBetween: number;
  distanceKm: number;
  operatingHours: string;
  frequencyMinutes: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  imagePreview?: string;
  location?: ChatLocation | null;
  reportResult?: ReportToolResult | null;
  transportOptions?: TransportOptionItem[] | null;
}

interface ChatPageProps {
  reports: CityReport[];
  onNavigate: (tab: 'chat' | 'map' | 'dashboard') => void;
}

const INITIAL_GREETING: ChatMessage = {
  id: 'welcome',
  role: 'model',
  text: 'مرحبا بيك في بلّغ سطيف! واش المشكل اللي شفتو في حومتك اليوم؟ تقدر تكتبلي بالدارجة ولا العرنسية، وتبعث تصويرة ولا موقعك.',
};

const QUICK_PROMPTS = [
  'كاين حفرة كبيرة فالهضاب',
  'البوطو تاع الضو طافي فطانجة',
  'الماء راهو يسيل قدام السبيطار',
  'kayen bus men 3in el fouara l el bez 3la 10h?',
];

async function compressImageToBase64(file: File): Promise<{
  base64: string;
  mimeType: string;
  previewUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذّر قراءة الصورة'));
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onerror = () => reject(new Error('صيغة الصورة غير مدعومة'));
      img.onload = () => {
        const maxSide = 1024;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذّر تجهيز الصورة'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        const base64 = compressed.split(',')[1] || '';
        resolve({
          base64,
          mimeType: 'image/jpeg',
          previewUrl: compressed,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ChatPage({ reports, onNavigate }: ChatPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [activeLocation, setActiveLocation] = useState<ChatLocation | null>(null);
  const [showNeighborhoodPicker, setShowNeighborhoodPicker] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  async function sendMessage(overrideText?: string, overrideLocation?: ChatLocation | null) {
    const textToSend = (overrideText ?? input).trim();
    const locToUse = overrideLocation ?? activeLocation;

    if (!textToSend && !pendingImage && !locToUse) return;
    if (isSending) return;

    setErrorMsg(null);
    const userMessage: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: textToSend || (pendingImage ? 'بعثتلك تصويرة للمشكل' : `موقعي: ${locToUse?.neighborhood}`),
      imagePreview: pendingImage?.previewUrl,
      location: locToUse,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    if (!overrideText) setInput('');
    const imgPayload = pendingImage;
    setPendingImage(null);
    setIsSending(true);

    try {
      const apiMessages = nextMessages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({
          role: m.role,
          text: m.text,
          location: m.location
            ? { lat: m.location.lat, lng: m.location.lng, neighborhood: m.location.neighborhood }
            : null,
          hasImage: Boolean(m.imagePreview),
        }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          userLocation: locToUse
            ? { lat: locToUse.lat, lng: locToUse.lng, neighborhood: locToUse.neighborhood }
            : null,
          imageBase64: imgPayload?.base64 ?? null,
          imageMimeType: imgPayload?.mimeType ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذّر إرسال الرسالة');
      }

      const transportOptions =
        data.transportResult && Array.isArray(data.transportResult.options) && data.transportResult.options.length > 0
          ? (data.transportResult.options as TransportOptionItem[])
          : null;

      const modelMessage: ChatMessage = {
        id: `m_${Date.now()}`,
        role: 'model',
        text: data.reply || 'راني نسمع فيك، كمللي التفاصيل.',
        reportResult: data.reportResult ?? null,
        transportOptions,
      };
      setMessages((prev) => [...prev, modelMessage]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر الاتصال بالمساعد الذكي.');
    } finally {
      setIsSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage();
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageToBase64(file);
      setPendingImage(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر تحميل الصورة');
    } finally {
      e.target.value = '';
    }
  }

  function handleSendMyLocation() {
    setErrorMsg(null);
    setLocationNotice(null);

    if (!navigator.geolocation) {
      setLocationNotice('المتصفح لا يدعم تحديد الموقع، اختر الحي من القائمة.');
      setShowNeighborhoodPicker(true);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude } = pos.coords;
        const inSetif = latitude >= 35.8 && latitude <= 36.5 && longitude >= 4.8 && longitude <= 6.0;
        if (!inSetif) {
          setLocationNotice('إحداثيات جهازك خارج ولاية سطيف، اختر الحي من القائمة للمتابعة.');
          setShowNeighborhoodPicker(true);
          return;
        }
        const neighborhood = resolveNeighborhoodName(latitude, longitude);
        const loc: ChatLocation = {
          lat: latitude,
          lng: longitude,
          neighborhood,
          source: 'gps',
        };
        setActiveLocation(loc);
        setShowNeighborhoodPicker(false);
        if (!input.trim() && !pendingImage) {
          void sendMessage(`موقعي الحالي: ${neighborhood}`, loc);
        }
      },
      () => {
        setIsLocating(false);
        setLocationNotice('تعذّر الوصول إلى GPS، اختر الحي في سطيف من القائمة.');
        setShowNeighborhoodPicker(true);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }

  function handleSelectNeighborhood(nId: string) {
    const n = NEIGHBORHOODS.find((item) => item.id === nId);
    if (!n) return;
    const loc: ChatLocation = {
      lat: n.lat,
      lng: n.lng,
      neighborhood: n.name,
      source: 'neighborhood',
    };
    setActiveLocation(loc);
    setShowNeighborhoodPicker(false);
    setLocationNotice(null);
    if (!input.trim() && !pendingImage) {
      void sendMessage(`الموقع: ${n.name}`, loc);
    }
  }

  function handleResetChat() {
    setMessages([INITIAL_GREETING]);
    setInput('');
    setPendingImage(null);
    setActiveLocation(null);
    setLocationNotice(null);
    setErrorMsg(null);
    setShowNeighborhoodPicker(false);
  }

  const activeCount = reports.filter((r) => r.status !== 'تصلح').length;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 pb-20 md:pb-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        {/* Main Chat Container */}
        <section
          aria-label="محادثة التبليغ الذكية"
          className="bg-white border border-slate-200 rounded-2xl flex flex-col h-[calc(100dvh-132px)] md:h-[calc(100dvh-112px)] min-h-[460px] overflow-hidden"
        >
          {/* Chat Sub-header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-white shrink-0">
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                المساعد الذكي للتبليغ — ولاية سطيف
              </h1>
              <p className="text-xs text-slate-500 truncate">
                يدعم الدارجة السطايفية والعرنسية · سؤال واحد في كل مرة
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetChat}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>محادثة جديدة</span>
            </button>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50/60">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-teal-700 text-white rounded-tr-sm'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-tl-sm'
                    }`}
                  >
                    {msg.imagePreview && (
                      <div className="mb-2.5 overflow-hidden rounded-xl border border-white/20">
                        <img
                          src={msg.imagePreview}
                          alt="صورة مرفقة للبلاغ"
                          className="max-h-52 w-full object-cover"
                        />
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    {msg.location && (
                      <div
                        className={`mt-2 pt-2 border-t text-xs flex items-center gap-1.5 ${
                          isUser
                            ? 'border-teal-600 text-teal-100'
                            : 'border-slate-100 text-slate-500'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{msg.location.neighborhood}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-nums" dir="ltr">
                          {msg.location.lat.toFixed(4)}, {msg.location.lng.toFixed(4)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Transport Tool Result Card */}
                  {msg.transportOptions && msg.transportOptions.length > 0 && (
                    <div className="mt-2 max-w-[88%] sm:max-w-[78%] bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900">خيارات النقل المتوفرة</span>
                        <span>بيانات تجريبية</span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {msg.transportOptions.map((opt) => (
                          <div key={opt.lineNumber} className="py-2 first:pt-0 last:pb-0 space-y-1">
                            <div className="text-xs font-bold text-teal-800">{opt.lineName}</div>
                            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span>
                                {opt.fromStop} ← {opt.toStop}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{opt.stopsBetween} محطات</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{opt.distanceKm} كم</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-nums" dir="ltr">
                                {opt.operatingHours}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Report Created / Merged Confirmation Card */}
                  {msg.reportResult && (
                    <div className="mt-2 max-w-[88%] sm:max-w-[78%] bg-white border border-teal-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-teal-800 font-bold text-sm">
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            {msg.reportResult.action === 'merged'
                              ? `تم الدمج مع بلاغ قريب (${msg.reportResult.distanceMeters ?? 0}م)`
                              : 'تم تسجيل بلاغك بنجاح'}
                          </span>
                        </div>
                        <span className="font-mono-nums text-xs font-semibold text-slate-900" dir="ltr">
                          {msg.reportResult.trackingNumber}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                          <CategoryIcon category={msg.reportResult.category} className="w-3.5 h-3.5" />
                          {CATEGORY_LABELS[msg.reportResult.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{msg.reportResult.neighborhood}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">عدد البلاغات: {msg.reportResult.reports_count}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-semibold text-slate-900">
                          الأولوية: {msg.reportResult.score}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onNavigate('map')}
                          className="min-h-[40px] px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors"
                        >
                          عرض على الخريطة
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('dashboard')}
                          className="min-h-[40px] px-3 py-1.5 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          لوحة المتابعة
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {messages.length === 1 && (
              <div className="pt-2">
                <p className="text-xs text-slate-500 mb-2">أمثلة سريعة للتجربة:</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="min-h-[40px] px-3 py-2 bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 text-xs text-slate-700 rounded-xl transition-colors text-right"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isSending && (
              <div className="flex items-end justify-end">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 text-xs text-slate-500">
                  المساعد يكتب الرد...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Neighborhood Fallback Picker Drawer */}
          {showNeighborhoodPicker && (
            <div className="border-t border-slate-200 bg-slate-50 p-3 space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  اختر الحي في سطيف
                </span>
                <button
                  type="button"
                  onClick={() => setShowNeighborhoodPicker(false)}
                  aria-label="إغلاق قائمة الأحياء"
                  className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {locationNotice && (
                <p className="text-xs text-amber-800">{locationNotice}</p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {NEIGHBORHOODS.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleSelectNeighborhood(n.id)}
                    className={`min-h-[40px] px-2.5 py-1.5 text-xs rounded-lg border text-right truncate transition-colors ${
                      activeLocation?.neighborhood === n.name
                        ? 'bg-teal-700 text-white border-teal-700 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-teal-600'
                    }`}
                  >
                    {n.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Error & Attachment Preview Strip */}
          {(errorMsg || pendingImage || activeLocation) && (
            <div className="px-3 py-2 border-t border-slate-100 bg-white flex flex-wrap items-center gap-3 shrink-0">
              {errorMsg && (
                <p className="text-xs text-red-700 font-medium w-full">{errorMsg}</p>
              )}
              {pendingImage && (
                <div className="flex items-center gap-2 bg-slate-100 rounded-lg p-1.5">
                  <img
                    src={pendingImage.previewUrl}
                    alt="معاينة الصورة المرفقة"
                    className="w-10 h-10 rounded object-cover"
                  />
                  <span className="text-xs text-slate-700">صورة جاهزة للإرسال</span>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    aria-label="إزالة الصورة"
                    className="p-1 text-slate-500 hover:text-slate-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {activeLocation && (
                <div className="flex items-center gap-1.5 text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeLocation.neighborhood}</span>
                  <button
                    type="button"
                    onClick={() => setActiveLocation(null)}
                    aria-label="مسح الموقع المحدد"
                    className="p-0.5 text-teal-700 hover:text-teal-950"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Action & Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="p-3 border-t border-slate-200 bg-white space-y-2 shrink-0"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>إرفاق صورة</span>
              </button>

              <button
                type="button"
                onClick={handleSendMyLocation}
                disabled={isLocating}
                className="min-h-[42px] px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              >
                <LocateFixed className="w-4 h-4" aria-hidden="true" />
                <span>{isLocating ? 'جاري التحديد...' : 'أرسل موقعي'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNeighborhoodPicker((prev) => !prev)}
                className="min-h-[42px] px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors flex items-center gap-1 whitespace-nowrap"
              >
                <span>اختر الحي</span>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="اكتب مشكلتك هنا (مثال: كاين حفرة فالهضاب)..."
                disabled={isSending}
                className="flex-1 min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white text-slate-900 placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={isSending || (!input.trim() && !pendingImage && !activeLocation)}
                aria-label="إرسال الرسالة"
                className="min-h-[44px] min-w-[48px] px-4 bg-teal-700 text-white rounded-xl hover:bg-teal-800 disabled:opacity-40 transition-colors flex items-center justify-center shrink-0"
              >
                <SendHorizontal className="w-5 h-5 rotate-180" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        {/* Desktop Context Sidebar */}
        <aside className="hidden lg:block space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">دليل التبليغ السريع</h2>
              <span className="text-xs text-slate-500">بيانات تجريبية</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              تُرتّب البلاغات تلقائياً حسب درجة الخطورة، تكرار البلاغات في محيط 50 متراً، والقرب من المدارس والمستشفى الجامعي.
            </p>
            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">البلاغات النشطة حالياً</span>
                <span className="font-mono-nums font-bold text-slate-900">{activeCount}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">دمج البلاغات المتشابهة</span>
                <span className="font-mono-nums font-semibold text-slate-800">≤ 50 م</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">مكافأة قرب مدرسة/مستشفى</span>
                <span className="font-mono-nums font-semibold text-teal-700">+15 نقطة</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
              <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>أرقام الطوارئ في سطيف</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              في حالة الخطر الفوري (أسلاك كهربائية مكشوفة، انهيار طريق، أو تسرب غاز/مياه جسيم) ابتعد عن المكان واتصل فوراً:
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between">
                <span className="text-slate-700">الحماية المدنية</span>
                <span className="font-mono-nums font-bold text-slate-900">14 / 1021</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between">
                <span className="text-slate-700">الأمن الوطني</span>
                <span className="font-mono-nums font-bold text-slate-900">1548</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
