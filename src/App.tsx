import React, { useState, useCallback, useEffect } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { supabase } from './lib/supabase';
import { PLAN_LIMITS } from './lib/variantBuilder';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { BrandingPage } from './pages/BrandingPage';
import { GeneratorPage } from './pages/GeneratorPage';
import { PreviewPage } from './pages/PreviewPage';
import { GradingPage } from './pages/GradingPage';
import { ResultsPage } from './pages/ResultsPage';
import StudentsPage from './pages/StudentsPage';
import AttendancePage from './pages/AttendancePage';
import ParentPortalPage from './pages/ParentPortalPage';
import QuestionBankPage from './pages/QuestionBankPage';
import CenterTeamPage from './pages/CenterTeamPage';
import { OnlineExamPage } from './pages/OnlineExamPage';
import { CenterBadge } from './components/CenterBadge';
import { CheckoutModal } from './components/CheckoutModal';
import { AdminActivationModal } from './components/AdminActivationModal';
import { ProFeatureLock } from './components/ProFeatureLock';

type ViewName =
  | 'landing'
  | 'auth'
  | 'branding'
  | 'generator'
  | 'preview'
  | 'grading'
  | 'results'
  | 'students'
  | 'attendance'
  | 'question-bank'
  | 'center-team'
  | 'parent';

const VALID_VIEWS: ViewName[] = [
  'landing',
  'auth',
  'branding',
  'generator',
  'preview',
  'grading',
  'results',
  'students',
  'attendance',
  'question-bank',
  'center-team',
  'parent'
];

function MueenShell() {
  const { teacher, center, isLoading, isPasswordRecovery, signOut } = useAuth();
  const [view, setView] = useState<ViewName>('landing');
  const [viewHistory, setViewHistory] = useState<ViewName[]>([]);
  const [postAuthTarget, setPostAuthTarget] = useState<ViewName>('generator');
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [checkoutPlan, setCheckoutPlan] = useState<{
    name: string;
    price: string;
    reason?: string;
  } | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const onlineMatch = window.location.hash.match(/^#exam\/([a-zA-Z0-9-]+)$/);
  const onlineExamId = onlineMatch ? onlineMatch[1] : null;

  const goToView = useCallback(
    (nextView: ViewName, options?: { replace?: boolean }) => {
      setMobileMenuOpen(false);
      setView((current) => {
        if (current === nextView) return current;

        if (options?.replace) {
          window.history.replaceState({ view: nextView }, '', `#${nextView}`);
        } else {
          setViewHistory((prev) => [...prev, current]);
          window.history.pushState({ view: nextView }, '', `#${nextView}`);
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
        return nextView;
      });
    },
    []
  );

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPassword.trim();
    if (trimmed.length < 6) {
      showToast('كلمة المرور الجديدة يجب أن تكون 6 أحرف أو أرقام على الأقل.', 'error');
      return;
    }
    if (trimmed !== confirmNewPassword.trim()) {
      showToast('كلمتا المرور غير متطابقتين.', 'error');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: trimmed });
      if (error) {
        showToast(error.message, 'error');
        return;
      }

      await signOut();
      setNewPassword('');
      setConfirmNewPassword('');
      setPostAuthTarget('generator');
      goToView('auth', { replace: true });
      showToast('تم تغيير كلمة المرور بنجاح! سجّل الدخول الآن بكلمة المرور الجديدة.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  useEffect(() => {
    if (isPasswordRecovery || onlineExamId) return;

    const initialHash = window.location.hash.replace('#', '') as ViewName;
    const initialView: ViewName = VALID_VIEWS.includes(initialHash) ? initialHash : 'landing';

    window.history.replaceState({ view: initialView }, '', `#${initialView}`);
    if (initialView !== 'landing') {
      setView(initialView);
    }

    const handlePopState = (event: PopStateEvent) => {
      setMobileMenuOpen(false);
      setCheckoutPlan(null);
      setShowAdminModal(false);

      const stateView = event.state?.view as ViewName | undefined;
      if (stateView && VALID_VIEWS.includes(stateView)) {
        setView(stateView);
        setViewHistory((prev) => (prev.length > 0 ? prev.slice(0, -1) : []));
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setView((current) => {
        if (current !== 'landing') {
          window.history.pushState({ view: 'landing' }, '', '#landing');
          return 'landing';
        }
        return 'landing';
      });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isPasswordRecovery, onlineExamId]);

  const handleGoBack = () => {
    if (viewHistory.length > 0) {
      window.history.back();
    } else {
      goToView('landing', { replace: true });
    }
  };

  const navigateProtected = (target: ViewName) => {
    setMobileMenuOpen(false);
    if (!teacher) {
      setPostAuthTarget(target);
      goToView('auth');
      return;
    }
    goToView(target);
  };

  const handleUpgradeRequest = (reason?: string) => {
    setCheckoutPlan({
      name: 'الباقة الشهرية / باقة الترم',
      price: '200 ج شهرياً أو 600 ج للترم',
      reason
    });
  };

  if (onlineExamId) {
    return <OnlineExamPage examId={onlineExamId} />;
  }

  const rawPlan = teacher?.plan || 'free';
  const isPlanExpired = Boolean(
    rawPlan !== 'free' &&
      teacher?.planExpiresAt &&
      new Date(teacher.planExpiresAt).getTime() <= Date.now()
  );
  const isPro = Boolean(teacher && rawPlan !== 'free' && !isPlanExpired);
  const isCenterPlan = rawPlan === 'small_center' || rawPlan === 'large_center';
  const isCenterTeacherAccount = Boolean(
    teacher?.email?.toLowerCase().endsWith('@center.mueen.app')
  );
  const isCenterOwner = Boolean(
    teacher && isCenterPlan && !isPlanExpired && !isCenterTeacherAccount
  );
  const effectivePlan = isPro ? rawPlan : 'free';
  const limits = PLAN_LIMITS[effectivePlan] || PLAN_LIMITS.free;
  const maxAllowed = isPro ? teacher?.examsLimit || limits.maxExams : limits.maxExams;
  const createdCount = teacher?.examsCreatedCount || 0;
  const remainingExams = isPlanExpired ? 0 : Math.max(0, maxAllowed - createdCount);

  if (isLoading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-[#1E3A8A] font-black text-base"
      >
        جاري تحميل منصة مُعِين...
      </div>
    );
  }

  if (isPasswordRecovery) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
        {toast && (
          <div
            className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl shadow-xl font-extrabold text-xs sm:text-sm flex items-center gap-2 border ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>{toast.msg}</span>
          </div>
        )}

        <header className="bg-white border-b border-slate-200">
          <div className="w-full px-4 sm:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shadow-xs">
                <GraduationCap className="w-6 h-6 text-[#10B981]" />
              </div>
              <div className="text-right">
                <div className="font-black text-lg text-[#1E3A8A] leading-none">مُعِين</div>
                <div className="text-[10px] font-bold text-slate-500">Mu&apos;een AI</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 border border-slate-200 shadow-xl space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mx-auto border border-blue-200">
                <KeyRound className="w-7 h-7 text-[#10B981]" />
              </div>
              <h1 className="text-xl font-black text-[#1E3A8A]">تعيين كلمة مرور جديدة</h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                أدخل كلمة المرور الجديدة لحسابك، وبعد حفظها سيتم توجيهك لتسجيل الدخول بها
              </p>
            </div>

            <form onSubmit={handleSaveNewPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  كلمة المرور الجديدة (6 أحرف أو أرقام على الأقل) *
                </label>
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-left focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  تأكيد كلمة المرور الجديدة *
                </label>
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-left focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="w-full py-3.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {isUpdatingPassword ? 'جاري حفظ كلمة المرور...' : 'حفظ والانتقال لتسجيل الدخول'}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    goToView('auth', { replace: true });
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-[#1E3A8A] cursor-pointer"
                >
                  إلغاء والعودة لتسجيل الدخول
                </button>
              </div>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const navItems: Array<{
    id: ViewName;
    label: string;
    icon: any;
    isPublic?: boolean;
    proOnly?: boolean;
  }> = [
    ...(isCenterOwner
      ? [{ id: 'center-team' as ViewName, label: 'فريق السنتر', icon: Building2 }]
      : []),
    { id: 'students', label: 'الطلاب والأكواد', icon: Users, proOnly: true },
    { id: 'attendance', label: 'الحضور والسلوك', icon: Calendar, proOnly: true },
    { id: 'question-bank', label: 'بنك الأسئلة', icon: BookMarked },
    { id: 'generator', label: 'مولّد الامتحانات', icon: Sparkles },
    { id: 'preview', label: 'المعاينة والطباعة', icon: Printer },
    { id: 'grading', label: 'التصحيح الذكي', icon: QrCode },
    { id: 'results', label: 'كشف الدرجات', icon: FileSpreadsheet },
    { id: 'branding', label: 'هوية المدرس', icon: UserCheck },
    { id: 'parent', label: 'بوابة ولي الأمر', icon: BookOpen, isPublic: true, proOnly: true }
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {toast && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl shadow-xl font-extrabold text-xs sm:text-sm flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200 print:hidden">
        <div className="w-full px-4 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0">
            {view !== 'landing' && (
              <button
                type="button"
                onClick={handleGoBack}
                title="الرجوع للصفحة السابقة"
                className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1E3A8A] font-extrabold text-xs transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span className="hidden sm:inline">رجوع</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => goToView('landing')}
              className="cursor-pointer"
            >
              <CenterBadge center={center} variant="header" />
            </button>
          </div>

          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              const showLock = Boolean(item.proOnly && teacher && !isPro);
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() =>
                    item.isPublic ? goToView(item.id) : navigateProtected(item.id)
                  }
                  className={`px-2 py-2 rounded-xl text-[11px] font-extrabold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1E3A8A] text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#10B981]' : 'text-[#1E3A8A]'}`} />
                  <span>{item.label}</span>
                  {showLock && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                </button>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center gap-2 shrink-0">
            {teacher ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleUpgradeRequest(
                      isPlanExpired
                        ? 'انتهت مدة باقتك الحالية. جدّد الاشتراك لإعادة فتح جميع المميزات.'
                        : undefined
                    )
                  }
                  className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                    isPlanExpired
                      ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-800'
                      : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-900'
                  }`}
                >
                  {isPlanExpired
                    ? 'انتهى الاشتراك — جدّد الآن'
                    : `${limits.shortBadge} (${remainingExams}/${maxAllowed})`}
                </button>

                {teacher.isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowAdminModal(true)}
                    title="تفعيل اشتراك معلم"
                    className="p-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setViewHistory([]);
                    goToView('landing', { replace: true });
                    showToast('تم تسجيل الخروج بنجاح.');
                  }}
                  title="تسجيل الخروج"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPostAuthTarget('generator');
                  goToView('auth');
                }}
                className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer whitespace-nowrap"
              >
                تسجيل الدخول / حساب جديد
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden p-2 rounded-xl bg-slate-100 text-slate-800 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="xl:hidden bg-white border-t border-slate-200 p-4 space-y-2">
            {navItems.map((item) => {
              const showLock = Boolean(item.proOnly && teacher && !isPro);
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() =>
                    item.isPublic ? goToView(item.id) : navigateProtected(item.id)
                  }
                  className={`w-full text-right px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between ${
                    view === item.id
                      ? 'bg-blue-50 text-[#1E3A8A]'
                      : 'text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {showLock && <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                </button>
              );
            })}

            {teacher ? (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleUpgradeRequest(
                      isPlanExpired
                        ? 'انتهت مدة باقتك الحالية. جدّد الاشتراك لإعادة فتح جميع المميزات.'
                        : undefined
                    );
                  }}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-black ${
                    isPlanExpired
                      ? 'bg-rose-50 text-rose-800'
                      : 'bg-emerald-50 text-emerald-900'
                  }`}
                >
                  {isPlanExpired
                    ? 'انتهى الاشتراك — جدّد الآن'
                    : `الباقة: ${limits.shortBadge} (${remainingExams}/${maxAllowed})`}
                </button>
                {teacher.isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setShowAdminModal(true);
                    }}
                    className="px-3 py-2.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-black"
                  >
                    تفعيل معلم
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setMobileMenuOpen(false);
                    setViewHistory([]);
                    goToView('landing', { replace: true });
                  }}
                  className="px-3 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-black"
                >
                  خروج
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  goToView('auth');
                }}
                className="w-full py-3 rounded-xl bg-[#10B981] text-slate-950 font-black text-xs"
              >
                تسجيل الدخول / إنشاء حساب
              </button>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">
        {view === 'landing' && (
          <LandingPage
            onStart={() => navigateProtected('generator')}
            onOpenGrading={() => navigateProtected('grading')}
            onSelectPlan={(p) => setCheckoutPlan(p)}
          />
        )}

        {view === 'auth' && (
          <AuthPage
            onSuccess={() => goToView(postAuthTarget, { replace: true })}
            onBack={handleGoBack}
            showToast={showToast}
          />
        )}

        {view === 'branding' && (
          <BrandingPage
            onSaved={() => goToView('generator')}
            showToast={showToast}
          />
        )}

        {view === 'center-team' && teacher && (
          <CenterTeamPage onBack={handleGoBack} />
        )}

        {view === 'students' && teacher && (
          isPro ? (
            <StudentsPage
              teacherId={teacher.id}
              center={center}
              onBack={handleGoBack}
            />
          ) : (
            <ProFeatureLock
              featureName="إدارة الطلاب والأكواد"
              description={
                isPlanExpired
                  ? 'انتهت مدة اشتراكك الشهري. جدّد الباقة لإعادة فتح إدارة الطلاب والأكواد وجميع المميزات.'
                  : 'استورد كشوف الطلاب من Excel وأنشئ أكواداً فريدة وكروت QR جاهزة للطباعة عند الترقية لأي باقة مدفوعة.'
              }
              onUpgrade={() =>
                handleUpgradeRequest(
                  isPlanExpired
                    ? 'انتهى اشتراكك — جدّد لإعادة فتح إدارة الطلاب والأكواد'
                    : 'لفتح إدارة الطلاب والأكواد'
                )
              }
              onBack={handleGoBack}
            />
          )
        )}

        {view === 'attendance' && teacher && (
          isPro ? (
            <AttendancePage
              teacherId={teacher.id}
              center={center}
              onBack={handleGoBack}
            />
          ) : (
            <ProFeatureLock
              featureName="نظام الحضور والسلوك"
              description={
                isPlanExpired
                  ? 'انتهت مدة اشتراكك الشهري. جدّد الباقة لإعادة فتح تسجيل الحضور والسلوك وجميع المميزات.'
                  : 'سجّل حضور وغياب طلابك بالكود وأرسل تقارير واتساب لأولياء الأمور عند الترقية لأي باقة مدفوعة.'
              }
              onUpgrade={() =>
                handleUpgradeRequest(
                  isPlanExpired
                    ? 'انتهى اشتراكك — جدّد لإعادة فتح نظام الحضور والسلوك'
                    : 'لفتح نظام الحضور والسلوك'
                )
              }
              onBack={handleGoBack}
            />
          )
        )}

        {view === 'question-bank' && teacher && (
          <QuestionBankPage
            teacherId={teacher.id}
            center={center}
            onBack={handleGoBack}
          />
        )}

        {view === 'parent' && (
          teacher && !isPro ? (
            <ProFeatureLock
              featureName="بوابة متابعة ولي الأمر"
              description={
                isPlanExpired
                  ? 'انتهت مدة اشتراكك الشهري. جدّد الباقة لإعادة فتح بوابة متابعة ولي الأمر.'
                  : 'أتح لأولياء الأمور متابعة حضور ودرجات أبنائهم لحظة بلحظة بالكود ورقم الهاتف عند الاشتراك في الباقات المدفوعة.'
              }
              onUpgrade={() =>
                handleUpgradeRequest(
                  isPlanExpired
                    ? 'انتهى اشتراكك — جدّد لإعادة فتح بوابة ولي الأمر'
                    : 'لفتح بوابة متابعة ولي الأمر'
                )
              }
              onBack={handleGoBack}
            />
          ) : (
            <ParentPortalPage onBack={handleGoBack} />
          )
        )}

        {view === 'generator' && (
          <GeneratorPage
            onOpenBranding={() => goToView('branding')}
            onExamGenerated={(id) => {
              setSelectedExamId(id);
              goToView('preview');
            }}
            onUpgradeRequest={handleUpgradeRequest}
            showToast={showToast}
          />
        )}

        {view === 'preview' && (
          <PreviewPage
            selectedExamId={selectedExamId}
            onSelectExamId={setSelectedExamId}
            onGoToGenerator={() => goToView('generator')}
            onOpenBranding={() => goToView('branding')}
            onOpenGrading={() => goToView('grading')}
            onUpgradeRequest={handleUpgradeRequest}
            showToast={showToast}
          />
        )}

        {view === 'grading' && (
          <GradingPage
            selectedExamId={selectedExamId}
            onSelectExamId={setSelectedExamId}
            onGoToGenerator={() => goToView('generator')}
            onOpenResults={() => goToView('results')}
            onUpgradeRequest={handleUpgradeRequest}
            showToast={showToast}
          />
        )}

        {view === 'results' && (
          <ResultsPage
            selectedExamId={selectedExamId}
            onSelectExamId={setSelectedExamId}
            onOpenGrading={() => goToView('grading')}
            onUpgradeRequest={handleUpgradeRequest}
            showToast={showToast}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-6 px-4 text-center text-xs text-slate-500 print:hidden">
        <div className="font-extrabold text-[#1E3A8A]">
          مُعِين - Mu&apos;een AI • منصة المعلم والسنتر العربي لمتابعة الطلاب وإعداد وتصحيح الامتحانات
        </div>
        <div className="mt-1">© {new Date().getFullYear()} جميع الحقوق محفوظة</div>
      </footer>

      {checkoutPlan && (
        <CheckoutModal
          planInfo={checkoutPlan}
          onClose={() => setCheckoutPlan(null)}
          showToast={showToast}
        />
      )}

      {showAdminModal && (
        <AdminActivationModal
          onClose={() => setShowAdminModal(false)}
          showToast={showToast}
        />
      )}
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <MueenShell />
    </AuthProvider>
  );
}

export default App;