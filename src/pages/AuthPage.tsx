import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  GraduationCap,
  KeyRound,
  LogIn,
  MailCheck,
  Send,
  UserPlus
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

interface AuthPageProps {
  onSuccess: () => void;
  onBack: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

type AuthMode = 'register' | 'login' | 'center_login' | 'forgot';

function formatAuthError(message: string, isCenterLogin = false): string {
  const lower = message.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
    return 'تم تجاوز الحد المسموح لإرسال الرسائل حالياً، يرجى المحاولة بعد قليل.';
  }
  if (lower.includes('already registered')) {
    return 'هذا البريد الإلكتروني مسجّل بالفعل! انتقل إلى تبويب "تسجيل الدخول".';
  }
  if (lower.includes('invalid login credentials')) {
    return isCenterLogin
      ? 'كود المدرس أو الرقم السري غير صحيح.'
      : 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  return message;
}

export function AuthPage({ onSuccess, onBack, showToast }: AuthPageProps) {
  const { refreshCloudData } = useAuth();
  const [authMode, setAuthMode] = useState<AuthMode>('register');
  const [email, setEmail] = useState('');
  const [teacherCode, setTeacherCode] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [authError, setAuthError] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [resetSentEmail, setResetSentEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleResendVerification = async () => {
    if (!pendingEmail) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: pendingEmail,
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) {
        const msg = formatAuthError(error.message);
        setAuthError(msg);
        showToast(msg, 'error');
      } else {
        showToast('تم إعادة إرسال رابط التأكيد إلى بريدك الإلكتروني!');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      const msg = 'يرجى إدخال بريدك الإلكتروني المسجّل أولاً.';
      setAuthError(msg);
      showToast(msg, 'error');
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: window.location.origin
      });

      if (error) {
        const msg = formatAuthError(error.message);
        setAuthError(msg);
        showToast(msg, 'error');
        return;
      }

      setResetSentEmail(normalizedEmail);
      showToast('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني!');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const trimmedPassword = password.trim();

    // --- دخول مدرس السنتر بالكود والرقم السري ---
    if (authMode === 'center_login') {
      const cleanCode = teacherCode.trim().toLowerCase();
      if (!cleanCode || !trimmedPassword) {
        const msg = 'يرجى إدخال كود المدرس والرقم السري.';
        setAuthError(msg);
        showToast(msg, 'error');
        return;
      }

      setIsLoading(true);
      try {
        const internalEmail = cleanCode.includes('@')
          ? cleanCode
          : `${cleanCode}@center.mueen.app`;

        const { data, error } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password: trimmedPassword
        });

        if (error) {
          const msg = formatAuthError(error.message, true);
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }

        if (data.user) {
          await refreshCloudData();
          showToast('تم تسجيل دخولك إلى حساب السنتر بنجاح!');
          onSuccess();
        }
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // --- تسجيل حساب جديد أو دخول بالإيميل ---
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !trimmedPassword) {
      const msg = 'يرجى إدخال البريد الإلكتروني وكلمة المرور.';
      setAuthError(msg);
      showToast(msg, 'error');
      return;
    }

    setIsLoading(true);
    try {
      if (authMode === 'register') {
        if (!name.trim() || !subject.trim()) {
          const msg = 'يرجى إدخال اسم المعلم والمادة الدراسية لإتمام إنشاء الحساب.';
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }

        if (trimmedPassword.length < 6) {
          const msg = 'كلمة المرور يجب أن تتكون من 6 أحرف أو أرقام على الأقل.';
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: trimmedPassword,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: name.trim(),
              subject: subject.trim()
            }
          }
        });

        if (error) {
          const msg = formatAuthError(error.message);
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }

        if (data.user && !data.session) {
          setPendingEmail(normalizedEmail);
          showToast('تم إرسال رسالة تأكيد إلى بريدك الإلكتروني! يرجى فتح بريدك والضغط على الرابط.');
          return;
        }

        if (data.user && data.session) {
          await refreshCloudData();
          showToast(`أهلاً بك يا ${name.trim()}! تم إنشاء حسابك بنجاح.`);
          onSuccess();
        }
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password: trimmedPassword
      });

      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setPendingEmail(normalizedEmail);
          const msg =
            'لم يتم تأكيد بريدك الإلكتروني بعد! افتح رسالة التأكيد في بريدك أو اضغط إعادة إرسال الرابط.';
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }
        const msg = formatAuthError(error.message);
        setAuthError(msg);
        showToast(msg, 'error');
        return;
      }

      if (data.user) {
        await refreshCloudData();
        showToast('تم تسجيل دخولك بنجاح!');
        onSuccess();
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (resetSentEmail) {
    return (
      <div className="w-full px-4 py-12 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-md w-full p-7 border border-slate-200 shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mx-auto border border-blue-200">
            <KeyRound className="w-8 h-8 text-[#10B981]" />
          </div>
          <h2 className="text-xl font-black text-[#1E3A8A]">
            تحقق من بريدك لإعادة تعيين كلمة المرور
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            أرسلنا رابط تعيين كلمة مرور جديدة إلى البريد التالي:
            <br />
            <strong dir="ltr" className="font-mono text-slate-900">
              {resetSentEmail}
            </strong>
            <br />
            افتح الرسالة (وتفقد مجلد Spam إن لم تجدها في الوارد) واضغط على الرابط لإدخال كلمة المرور الجديدة.
          </p>
          <button
            type="button"
            onClick={() => {
              setResetSentEmail('');
              setAuthMode('login');
              setAuthError('');
            }}
            className="w-full py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs sm:text-sm cursor-pointer"
          >
            العودة إلى تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  if (pendingEmail) {
    return (
      <div className="w-full px-4 py-12 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-md w-full p-7 border border-slate-200 shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto border border-emerald-200">
            <MailCheck className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-[#1E3A8A]">تحقق من بريدك الإلكتروني لتفعيل الحساب</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            أرسلنا رابط تأكيد الحساب إلى البريد التالي:
            <br />
            <strong dir="ltr" className="font-mono text-slate-900">
              {pendingEmail}
            </strong>
            <br />
            افتح بريدك (وتفقد مجلد الرسائل غير المرغوب فيها Spam إن لم تجدها في الوارد) واضغط على
            رابط التفعيل، ثم سجل دخولك.
          </p>
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] font-black text-xs cursor-pointer"
            >
              {isLoading ? 'جاري الإرسال...' : 'إعادة إرسال رابط التأكيد'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingEmail('');
                setAuthMode('login');
                setAuthError('');
              }}
              className="w-full py-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm cursor-pointer"
            >
              تم التأكيد — الانتقال لتسجيل الدخول
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-12 flex items-center justify-center">
      <div className="bg-white rounded-3xl max-w-md w-full p-7 border border-slate-200 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#1E3A8A] text-white flex items-center justify-center mx-auto shadow-md">
            {authMode === 'center_login' ? (
              <Building2 className="w-6 h-6 text-[#10B981]" />
            ) : (
              <GraduationCap className="w-6 h-6 text-[#10B981]" />
            )}
          </div>
          <h1 className="text-2xl font-black text-[#1E3A8A]">
            {authMode === 'register'
              ? 'إنشاء حساب معلم مجاني'
              : authMode === 'center_login'
              ? 'دخول مدرس سنتر'
              : authMode === 'forgot'
              ? 'استعادة كلمة المرور'
              : 'تسجيل الدخول إلى مُعِين'}
          </h1>
          <p className="text-xs text-slate-500">
            {authMode === 'register'
              ? 'أنشئ حسابك السحابي لحفظ امتحاناتك وباقتك والوصول إليها من الموبايل واللابتوب'
              : authMode === 'center_login'
              ? 'أدخل كود المدرس والرقم السري المُستلَم من إدارة السنتر'
              : authMode === 'forgot'
              ? 'أدخل بريدك الإلكتروني المسجّل وسنرسل لك رابطاً لتعيين كلمة مرور جديدة'
              : 'أدخل البريد الإلكتروني وكلمة المرور الخاصة بحسابك المسجّل'}
          </p>
        </div>

        {authMode !== 'forgot' && (
          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`py-2 rounded-lg text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer ${
                authMode === 'register' ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
              }`}
            >
              حساب جديد
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`py-2 rounded-lg text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer ${
                authMode === 'login' ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
              }`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('center_login');
                setAuthError('');
              }}
              className={`py-2 rounded-lg text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer ${
                authMode === 'center_login'
                  ? 'bg-white text-[#1E3A8A] shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              مدرس سنتر
            </button>
          </div>
        )}

        {authError && (
          <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-xl p-3 text-xs font-extrabold flex items-start gap-2 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {authMode === 'forgot' ? (
          <form onSubmit={handleSendResetEmail} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                البريد الإلكتروني المسجّل *
              </label>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4 text-[#10B981]" />
              <span>{isLoading ? 'جاري الإرسال...' : 'إرسال رابط استعادة كلمة المرور'}</span>
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className="text-xs font-extrabold text-[#1E3A8A] hover:underline cursor-pointer"
              >
                العودة لتسجيل الدخول
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {authMode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    اسم المعلم بالكامل *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: محمد جمال"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    المادة الدراسية *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="مثال: الأحياء / الفيزياء / اللغة العربية"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </>
            )}

            {authMode === 'center_login' ? (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  كود المدرس *
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={teacherCode}
                  onChange={(e) => setTeacherCode(e.target.value.toUpperCase())}
                  placeholder="CN-101"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left uppercase focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  البريد الإلكتروني *
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-left focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  {authMode === 'center_login' ? 'الرقم السري *' : 'كلمة المرور *'}
                </label>
                {authMode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('forgot');
                      setAuthError('');
                    }}
                    className="text-xs font-extrabold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    نسيت كلمة المرور؟
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
              {authMode === 'center_login' && (
                <p className="text-[11px] text-slate-500 mt-1.5">
                  لو نسيت الرقم السري، اطلب من صاحب السنتر تعيين رقم سري جديد لك.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {authMode === 'register' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>
                {isLoading
                  ? 'جاري المعالجة...'
                  : authMode === 'register'
                  ? 'إنشاء الحساب والدخول فوراً'
                  : authMode === 'center_login'
                  ? 'دخول بحساب السنتر'
                  : 'تسجيل الدخول'}
              </span>
            </button>
          </form>
        )}

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-bold text-slate-500 hover:text-[#1E3A8A] cursor-pointer"
          >
            رجوع
          </button>
        </div>
      </div>
    </div>
  );
}