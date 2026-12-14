import React from 'react';
import {
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Upload,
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
                مصمم خصيصاً للمعلمين ومدرسي السناتر والدروس الخصوصية في مصر والوطن العربي
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black leading-tight tracking-tight">
              ارفع الدرس ➔ اطبع الامتحان بلوجو السنتر{' '}
              <span className="text-[#10B981]">(نماذج أ، ب، ج)</span> ➔ صحح بالـ QR Code وصدّر شيت
              Excel
            </h1>

            <p className="text-base sm:text-xl text-blue-100 max-w-3xl mx-auto leading-relaxed font-medium">
              وفّر ساعات من الكتابة والتنسيق والتصحيح اليدوي. منصة{' '}
              <strong className="text-white">مُعِين</strong> تحوّل مذكرتك (PDF أو Word) أو كتاب
              المدرسة إلى امتحان احترافي منسّق للطباعة في ٣٠ ثانية فقط دون أي سؤال من خارج المنهج.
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-16">
            {[
              {
                step: '١',
                title: 'ارفع الدرس (PDF أو Word)',
                desc: 'ملف PDF (حتى ١٥ صفحة مجاناً و٣٠ للمشتركين) أو ملف Word أو نص الدرس.',
                icon: Upload
              },
              {
                step: '٢',
                title: 'اختر القالب ونماذج الغش',
                desc: 'توليد تلقائي لـ ٣ نماذج (أ، ب، ج) بترتيب مبعثر للأسئلة والاختيارات + توجيهات ذكية للـ AI.',
                icon: ShieldCheck
              },
              {
                step: '٣',
                title: 'اطبع Word ببياناتك',
                desc: 'ورقة امتحان احترافية باسمك ولوجو السنتر وكود QR جاهزة للطباعة الفورية.',
                icon: Printer
              },
              {
                step: '٤',
                title: 'تصحيح وشهادات تفوق',
                desc: 'ارصد درجات الطلاب وأصدر شهادة تقدير للمتفوقين وأرسل النتيجة لولي الأمر عبر واتساب.',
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

      <section className="w-full px-4 sm:px-8 lg:px-14">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-100 text-[#1E3A8A]">
            باقات مرنة تناسب كل معلم وسنتر
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-[#1E3A8A]">
            اختر الباقة المناسبة لعدد طلابك
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            ابدأ مجاناً بدون بطاقة بنكية، واشترك بسهولة عبر فودافون كاش في دقائق
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="space-y-5">
              <div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                  للتجربة والاستكشاف
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">التجربة المجانية</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-4xl font-black text-[#1E3A8A]">0</span>
                  <span className="text-base font-bold text-slate-500">جنيه مصري</span>
                </div>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-5">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>٣ امتحانات</strong> مجانية (بحد أقصى ١٥ سؤال)
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    رفع ملفات PDF حتى <strong>١٥ صفحة</strong> أو ملف Word
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>نموذج (أ) فقط</strong> بدون نماذج منع الغش
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    تصحيح آلي بحد أقصى <strong>١٥ طالب</strong> لكل امتحان
                  </span>
                </li>
              </ul>
            </div>
            <button
              onClick={onStart}
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1E3A8A] font-extrabold text-sm transition-colors cursor-pointer"
            >
              ابدأ التجربة المجانية الآن
            </button>
          </div>

          <div className="bg-white rounded-3xl p-8 border-2 border-[#1E3A8A] shadow-xl relative flex flex-col justify-between">
            <div className="absolute -top-3.5 right-8 bg-[#1E3A8A] text-white text-xs font-extrabold px-4 py-1 rounded-full">
              الأكثر طلباً للمعلمين
            </div>
            <div className="space-y-5">
              <div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-[#1E3A8A]">
                  اشتراك شهري
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">الباقة الشهرية</h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-[#1E3A8A]">200</span>
                  <span className="text-base font-bold text-slate-600">جنيه / شهر</span>
                </div>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-5">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>٣٥ امتحان</strong> شهرياً من ملفاتك ومذكراتك
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>توجيهات مخصصة للـ AI</strong> للتركيز على جزئيات أو إضافة معلومات
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    رفع ملفات PDF حتى <strong>٣٠ صفحة</strong> + حتى <strong>60 سؤال</strong> في
                    الامتحان
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    توليد حتى <strong>٣ نماذج منع الغش (أ، ب، ج)</strong> + تحميل Word (.docx)
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>إرسال النتيجة لولي الأمر واتساب + إصدار شهادات تفوق</strong> للدرجة
                    النهائية
                  </span>
                </li>
              </ul>
            </div>
            <button
              onClick={() => onSelectPlan({ name: 'الباقة الشهرية', price: '200 جنيه / شهر' })}
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-sm shadow-md transition-colors cursor-pointer"
            >
              اشترك الآن (فودافون كاش)
            </button>
          </div>

          <div className="bg-gradient-to-b from-emerald-50/80 to-white rounded-3xl p-8 border-2 border-[#10B981] shadow-lg relative flex flex-col justify-between">
            <div className="absolute -top-3.5 right-8 bg-[#10B981] text-slate-950 text-xs font-black px-4 py-1 rounded-full">
              وفّر 200 جنيه (شهر مجاني)
            </div>
            <div className="space-y-5">
              <div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-900">
                  توفير الفصل الدراسي
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">باقة الترم (٤ شهور)</h3>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-4xl font-black text-emerald-700">600</span>
                  <span className="text-base font-bold text-slate-700">جنيه</span>
                  <span className="text-sm line-through text-slate-400 font-bold">بدلاً من 800</span>
                </div>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-emerald-100 pt-5">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>١٥٠ امتحان</strong> طوال الترم الدراسي
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>توجيهات مخصصة للـ AI</strong> للتركيز على جزئيات أو إضافة معلومات
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    رفع ملفات PDF حتى <strong>٣٠ صفحة</strong> + حتى <strong>60 سؤال</strong> في
                    الامتحان
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>تحميل Word (.docx) قابل للتعديل + PDF بدون علامة مائية</strong>
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    <strong>إرسال النتيجة لولي الأمر واتساب + إصدار شهادات تفوق</strong> للدرجة
                    النهائية
                  </span>
                </li>
              </ul>
            </div>
            <button
              onClick={() => onSelectPlan({ name: 'باقة الترم (٤ شهور)', price: '600 جنيه' })}
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-colors cursor-pointer"
            >
              اشترك في باقة الترم الآن
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}