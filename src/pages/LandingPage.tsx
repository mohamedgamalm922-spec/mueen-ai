import React from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  GraduationCap,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PLAN_LIMITS } from '../lib/variantBuilder';

interface LandingPageProps {
  onStart: () => void;
  onOpenGrading: () => void;
  onSelectPlan: (planInfo: { name: string; price: string }) => void;
}

export function LandingPage({ onStart, onOpenGrading, onSelectPlan }: LandingPageProps) {
  const { teacher } = useAuth();
  const plan = teacher?.plan || 'free';
  const maxExams = teacher?.examsLimit || PLAN_LIMITS[plan]?.maxExams || 3;
  const createdCount = teacher?.examsCreatedCount || 0;
  const remaining = Math.max(0, maxExams - createdCount);

  return (
    <div className="w-full space-y-16 pb-12">
      {/* قسم الهيرو */}
      <section className="relative w-full overflow-hidden bg-gradient-to-b from-[#1E3A8A] via-[#1E3A8A] to-blue-950 text-white pt-14 pb-20">
        <div className="w-full px-4 sm:px-8 lg:px-14 relative z-10">
          <div className="max-w-5xl mx-auto text-center space-y-6">
            {teacher && (
              <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs sm:text-sm font-extrabold">
                <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                <span>
                  مرحباً بك يا {teacher.fullName}
                  {teacher.isAdmin && ' (مدير النظام)'} • باقتك الحالية:{' '}
                  <strong className="text-white">
                    {PLAN_LIMITS[plan]?.label} (متبقي {remaining} من {maxExams} امتحان)
                  </strong>
                </span>
              </div>
            )}

            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-emerald-300 text-xs sm:text-sm font-bold">
              <Sparkles className="w-4 h-4" />
              <span>
                منصة إدارة السناتر التعليمية والامتحانات الذكية في مصر والوطن العربي
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-black leading-tight tracking-tight">
              من الامتحانات الذكية <span className="text-[#10B981]">(نماذج أ، ب، ج)</span> ➔ لإدارة
              الطلاب بالـ QR والحضور والسلوك ➔ حتى بوابة ولي الأمر
            </h1>

            <p className="text-base sm:text-xl text-blue-100 max-w-3xl mx-auto leading-relaxed font-medium">
              منصة <strong className="text-white">مُعِين</strong> تجمع لك توليد الامتحانات من ملفات{' '}
              PDF أو Word أو صور، وبنك أسئلة فوري بدون AI، وتصحيح وتقارير Excel، وإدارة كاملة
              لحضور وغياب وسلوك طلابك في مكان واحد.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <button
                onClick={onStart}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 font-black text-base sm:text-lg shadow-lg shadow-emerald-950/30 flex items-center justify-center gap-2.5 transition-all cursor-pointer"
              >
                <Zap className="w-5 h-5" />
                <span>ابدأ وصمّم امتحانك الآن</span>
              </button>
              <button
                onClick={onOpenGrading}
                className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/25 font-bold text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <QrCode className="w-5 h-5 text-[#10B981]" />
                <span>الذهاب للتصحيح الذكي</span>
              </button>
            </div>
          </div>

          {/* خطوات العمل */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-16">
            {[
              {
                step: '١',
                title: 'ارفع الدرس أو بنك أسئلتك',
                desc: 'ملف PDF أو Word أو صورة للتوليد بالـ AI، أو اسحب من بنك أسئلتك (Word / Excel / PDF) مجاناً بدون AI.',
                icon: Upload
              },
              {
                step: '٢',
                title: 'نماذج منع الغش (أ، ب، ج)',
                desc: 'توليد تلقائي لـ ٣ نماذج بترتيب مبعثر للأسئلة والاختيارات مع توجيهات مخصصة للذكاء الاصطناعي.',
                icon: ShieldCheck
              },
              {
                step: '٣',
                title: 'طباعة Word وأكواد QR',
                desc: 'ورقة امتحان منسّقة باسمك ولوجو السنتر وكود QR لكل طالب جاهزة للطباعة الفورية.',
                icon: Printer
              },
              {
                step: '٤',
                title: 'تصحيح + حضور وبوابة ولي الأمر',
                desc: 'ارصد الدرجات والحضور والسلوك، وصدّر شيت Excel وأرسل التقارير وشهادات التفوق لولي الأمر.',
                icon: FileSpreadsheet
              }
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.step}
                  className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-6 text-right hover:bg-white/15 transition-all"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-2xl font-black text-white/30">0{card.step}</span>
                  </div>
                  <h3 className="font-extrabold text-lg text-white mb-2">{card.title}</h3>
                  <p className="text-sm text-blue-100 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* قسم الميزات الأساسية */}
      <section className="w-full px-4 sm:px-8 lg:px-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: 'بنك أسئلة محلي بدون AI',
              desc: 'ارفع ملف Word أو Excel أو PDF نصي واسحب العدد المطلوب واطبع ٣ نماذج فوراً دون استهلاك رصيد الذكاء الاصطناعي.',
              icon: Cpu,
              badge: 'توفير 100%'
            },
            {
              title: 'إدارة طلاب وحضور وسلوك',
              desc: 'ملف متكامل لكل طالب بكود وQR خاص به لتسجيل الحضور والغياب وملاحظات السلوك والدرجات أولاً بأول.',
              icon: Users,
              badge: 'نظام سنتر'
            },
            {
              title: 'بوابة ولي الأمر وشهادات التفوق',
              desc: 'إشعارات مباشرة لولي الأمر عبر واتساب بدرجات الطالب وحالته، مع إصدار شهادات تقدير جاهزة للطباعة.',
              icon: GraduationCap,
              badge: 'متابعة ذكية'
            }
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {feat.badge}
                  </span>
                </div>
                <h3 className="font-black text-lg text-slate-900">{feat.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* قسم الباقات والتسعير */}
      <section className="w-full px-4 sm:px-8 lg:px-14">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-100 text-[#1E3A8A]">
            باقات مصممة للأستاذ والسناتر التعليمية
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-[#1E3A8A]">
            اختر الباقة المناسبة لحجم عملك
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            ابدأ بالتجربة المجانية بدون بطاقة بنكية، واشترك بسهولة عبر فودافون كاش في دقائق
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {/* 1. باقة الأستاذ (فردي) */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-[#1E3A8A]">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>للمدرس الفردي</span>
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">باقة الأستاذ (فردي)</h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-[#1E3A8A]">250</span>
                  <span className="text-base font-bold text-slate-600">جنيه / شهر</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 font-semibold">
                  مدرس واحد • حتى 150 طالب
                </p>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-5">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>30 امتحان AI</strong> شهرياً (PDF / Word / صور)
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    بنك أسئلة <strong>غير محدود بدون AI</strong> (Word / Excel / PDF)
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    حتى <strong>150 طالب</strong> بأكواد وQR Code + حضور وسلوك
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    توليد <strong>٣ نماذج منع الغش (أ، ب، ج)</strong> + تحميل Word
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>بوابة ولي الأمر</strong> + إشعارات واتساب وشهادات تفوق
                  </span>
                </li>
              </ul>
            </div>
            <button
              onClick={() =>
                onSelectPlan({ name: 'باقة الأستاذ (فردي)', price: '250 جنيه / شهر' })
              }
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1E3A8A] font-extrabold text-sm transition-colors cursor-pointer"
            >
              اشترك الآن (فودافون كاش)
            </button>
          </div>

          {/* 2. باقة السنتر الصغير */}
          <div className="bg-white rounded-3xl p-8 border-2 border-[#1E3A8A] shadow-xl relative flex flex-col justify-between">
            <div className="absolute -top-3.5 right-8 bg-[#1E3A8A] text-white text-xs font-extrabold px-4 py-1 rounded-full">
              الأكثر طلباً للسناتر
            </div>
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-[#1E3A8A]">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>حتى 5 مدرسين (~160 ج / مدرس)</span>
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">باقة السنتر الصغير</h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-[#1E3A8A]">800</span>
                  <span className="text-base font-bold text-slate-600">جنيه / شهر</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 font-semibold">
                  حتى 5 مدرسين • حتى 600 طالب
                </p>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-5">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>120 امتحان AI</strong> شهرياً (رصيد مشترك للسنتر)
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>بنك أسئلة مشترك</strong> وغير محدود بدون AI بين المدرسين
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    إدارة حتى <strong>600 طالب</strong> بالـ QR والحضور والسلوك
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>لوحة تحكم السنتر</strong> + توجيهات مخصصة للـ AI + Word قابل للتعديل
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>بوابة ولي الأمر</strong> + تقارير واتساب وشهادات تفوق
                  </span>
                </li>
              </ul>
            </div>
            <button
              onClick={() =>
                onSelectPlan({ name: 'باقة السنتر الصغير', price: '800 جنيه / شهر' })
              }
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-sm shadow-md transition-colors cursor-pointer"
            >
              اشترك في باقة السنتر الصغير
            </button>
          </div>

          {/* 3. باقة السنتر الكبير */}
          <div className="bg-gradient-to-b from-emerald-50/80 to-white rounded-3xl p-8 border-2 border-[#10B981] shadow-lg relative flex flex-col justify-between">
            <div className="absolute -top-3.5 right-8 bg-[#10B981] text-slate-950 text-xs font-black px-4 py-1 rounded-full">
              أفضل قيمة للمدرس (~133 ج / مدرس)
            </div>
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-900">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>حتى 15 مدرس • جنيه واحد لكل طالب</span>
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">باقة السنتر الكبير</h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-emerald-700">2,000</span>
                  <span className="text-base font-bold text-slate-700">جنيه / شهر</span>
                </div>
                <p className="text-xs text-slate-600 mt-1 font-semibold">
                  حتى 15 مدرس • حتى 2,000 طالب
                </p>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-emerald-100 pt-5">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>350 امتحان AI</strong> شهرياً (رصيد مشترك ضخم)
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>بنك أسئلة مشترك</strong> وغير محدود (Word / Excel / PDF)
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    إدارة حتى <strong>2,000 طالب</strong> بالـ QR والحضور والسلوك
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>تقارير شاملة للسنتر</strong> + Word قابل للتعديل + PDF بدون علامة مائية
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>أولوية الدعم الفني</strong> + بوابة ولي الأمر وشهادات تفوق
                  </span>
                </li>
              </ul>
            </div>
            <button
              onClick={() =>
                onSelectPlan({ name: 'باقة السنتر الكبير', price: '2,000 جنيه / شهر' })
              }
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-colors cursor-pointer"
            >
              اشترك في باقة السنتر الكبير
            </button>
          </div>
        </div>

        {/* شريط التجربة المجانية */}
        <div className="mt-8 bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-right space-y-1">
            <div className="font-black text-sm text-[#1E3A8A]">
              حابب تجرّب المنصة الأول قبل الاشتراك؟
            </div>
            <p className="text-xs text-slate-600">
              التجربة المجانية متاحة الآن (امتحانات تجريبية + حتى 15 طالب) بدون أي بطاقة بنكية.
            </p>
          </div>
          <button
            onClick={onStart}
            className="px-6 py-3 rounded-xl bg-white border-2 border-[#1E3A8A] text-[#1E3A8A] hover:bg-blue-50 font-extrabold text-xs shrink-0 transition-colors cursor-pointer"
          >
            ابدأ التجربة المجانية الآن
          </button>
        </div>
      </section>
    </div>
  );
}