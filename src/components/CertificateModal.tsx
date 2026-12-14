import React from 'react';
import { Award, Printer, Sparkles, X } from 'lucide-react';

interface CertificateModalProps {
  studentName: string;
  score: number;
  maxScore: number;
  examTitle: string;
  subject?: string;
  teacherName: string;
  teacherTitle?: string;
  centerName?: string;
  logoUrl?: string;
  dateStr?: string;
  onClose: () => void;
}

export function CertificateModal({
  studentName,
  score,
  maxScore,
  examTitle,
  subject,
  teacherName,
  teacherTitle = 'أستاذ',
  centerName,
  logoUrl,
  dateStr,
  onClose
}: CertificateModalProps) {
  const formattedDate =
    dateStr ||
    new Date().toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      dir="rtl"
    >
      {/* تنسيقات الطباعة لضمان خروج الشهادة بالعرض وبدون أي أزرار */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #mueen-certificate-sheet,
          #mueen-certificate-sheet * {
            visibility: visible !important;
          }
          #mueen-certificate-sheet {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: A4 landscape;
            margin: 8mm;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-200 my-auto">
        {/* شريط التحكم العلوي (يختفي عند الطباعة) */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2 text-[#1E3A8A] font-black text-sm sm:text-base">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>معاينة شهادة التقدير والتفوق</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / حفظ PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* جسم الشهادة القابل للطباعة */}
        <div className="p-4 sm:p-8 bg-slate-100/70">
          <div
            id="mueen-certificate-sheet"
            className="relative bg-gradient-to-br from-[#FFFDF7] via-white to-[#FEF9EC] p-4 sm:p-7 rounded-2xl shadow-lg overflow-hidden"
          >
            {/* علامة مائية خفيفة في الخلفية */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.035]">
              <Award className="w-96 h-96 text-[#1E3A8A]" />
            </div>

            {/* الإطار الخارجي الكحلي والذهبي */}
            <div className="relative border-[4px] border-[#1E3A8A] p-1.5 sm:p-2 rounded-xl">
              <div className="relative border-[2px] border-amber-500 px-5 py-7 sm:px-12 sm:py-10 rounded-lg text-center space-y-5">
                {/* زخارف الزوايا الأربع */}
                <CornerOrnament className="top-2 right-2" />
                <CornerOrnament className="top-2 left-2 -scale-x-100" />
                <CornerOrnament className="bottom-2 right-2 -scale-y-100" />
                <CornerOrnament className="bottom-2 left-2 -scale-x-100 -scale-y-100" />

                {/* الترويسة: شعار السنتر واسمه */}
                <div className="flex flex-col items-center justify-center gap-2">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="شعار"
                      className="w-16 h-16 object-contain rounded-full border-2 border-amber-400 bg-white p-1 shadow-xs"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#1E3A8A] to-blue-800 text-amber-300 flex items-center justify-center border-2 border-amber-400 shadow-sm">
                      <Award className="w-7 h-7" />
                    </div>
                  )}

                  {centerName && (
                    <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-50 border border-amber-300/80 text-amber-900 font-black text-xs sm:text-sm tracking-wide">
                      <span>✦</span>
                      <span>{centerName}</span>
                      <span>✦</span>
                    </div>
                  )}
                </div>

                {/* عنوان الشهادة الرئيسي */}
                <div className="space-y-1.5">
                  <h2
                    className="text-3xl sm:text-5xl font-black text-[#1E3A8A] tracking-tight"
                    style={{ fontFamily: "'Amiri', 'Cairo', serif" }}
                  >
                    شهادة تقدير وتفوق
                  </h2>
                  <div className="flex items-center justify-center gap-2">
                    <span className="h-[2px] w-16 sm:w-28 bg-gradient-to-l from-amber-500 to-transparent" />
                    <span className="w-2.5 h-2.5 rotate-45 bg-amber-500 inline-block" />
                    <span className="h-[2px] w-16 sm:w-28 bg-gradient-to-r from-amber-500 to-transparent" />
                  </div>
                </div>

                {/* نص الإهداء */}
                <p className="text-sm sm:text-lg text-slate-700 font-bold leading-relaxed max-w-2xl mx-auto">
                  يتقدم{' '}
                  <span className="text-[#1E3A8A] font-black">
                    {teacherTitle} / {teacherName}
                  </span>{' '}
                  بخالص التهنئة والتقدير إلى الطالب/ة المتفوق/ة:
                </p>

                {/* اسم الطالب المكرّم */}
                <div className="py-2 sm:py-3 px-6 mx-auto max-w-xl relative">
                  <div className="border-y-2 border-amber-400/90 bg-gradient-to-r from-transparent via-amber-50/90 to-transparent py-3 px-4">
                    <div
                      className="text-2xl sm:text-4xl font-black text-emerald-800"
                      style={{ fontFamily: "'Amiri', 'Cairo', serif" }}
                    >
                      {studentName}
                    </div>
                  </div>
                </div>

                {/* تفاصيل الدرجة والامتحان */}
                <div className="space-y-2 text-sm sm:text-base text-slate-700 font-bold">
                  <p>
                    وذلك لتفوقه/ها العلمي وحصوله/ها على درجة{' '}
                    <span className="inline-block px-3 py-0.5 mx-1 rounded-lg bg-[#1E3A8A] text-amber-300 font-black font-mono text-base sm:text-lg shadow-2xs">
                      {score} من {maxScore} ({percentage}%)
                    </span>
                  </p>
                  <p>
                    في <span className="font-black text-slate-900">{examTitle}</span>
                    {subject ? (
                      <>
                        {' '}
                        — مادة <span className="font-black text-[#1E3A8A]">{subject}</span>
                      </>
                    ) : null}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 pt-1">
                    مع أطيب التمنيات بدوام التوفيق والنجاح الباهر
                  </p>
                </div>

                {/* التذييل: التاريخ + الختم الذهبي + توقيع المعلم */}
                <div className="pt-5 sm:pt-7 grid grid-cols-3 items-end gap-2 text-xs sm:text-sm">
                  {/* التاريخ */}
                  <div className="text-right space-y-1.5">
                    <div className="text-slate-500 font-bold">تاريخ الإصدار</div>
                    <div className="font-extrabold text-slate-800 border-b border-dashed border-slate-300 pb-1 inline-block">
                      {formattedDate}
                    </div>
                  </div>

                  {/* ختم التميز الذهبي */}
                  <div className="flex justify-center">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-dashed border-amber-500 bg-gradient-to-br from-amber-50 to-amber-100/80 flex flex-col items-center justify-center text-center p-1 shadow-inner rotate-[-6deg]">
                      <span className="text-[9px] sm:text-[10px] font-black text-amber-800">
                        ختم التميز
                      </span>
                      <Award className="w-5 h-5 sm:w-6 sm:h-6 text-amber-600 my-0.5" />
                      <span className="text-[9px] sm:text-[10px] font-extrabold text-[#1E3A8A]">
                        مُعِين التعليمي
                      </span>
                    </div>
                  </div>

                  {/* توقيع المعلم */}
                  <div className="text-left space-y-1.5">
                    <div className="text-slate-500 font-bold">توقيع المعلم</div>
                    <div className="font-black text-[#1E3A8A] border-b border-dashed border-slate-300 pb-1 inline-block">
                      {teacherTitle} / {teacherName}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CornerOrnament({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-10 h-10 sm:w-14 sm:h-14 text-amber-500/90 absolute pointer-events-none ${className}`}
      fill="none"
    >
      <path
        d="M4 4H44C26 4 18 12 18 28V44C18 24 12 18 4 18V4Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path
        d="M4 4H52M4 4V52M12 12H36M12 12V36"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="3" fill="#1E3A8A" />
    </svg>
  );
}