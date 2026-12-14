import React from 'react';
import { Award, GraduationCap, Printer, Sparkles, X } from 'lucide-react';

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
      month: '2-digit',
      day: '2-digit'
    });

  const displayCenter = centerName || 'منصة مُعِين التعليمية';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      dir="rtl"
    >
      {/* تنسيقات الطباعة لضمان خروج الشهادة بالعرض A4 Landscape */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,700;1,700&display=swap');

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
            border-radius: 0 !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: A4 landscape;
            margin: 4mm;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full overflow-hidden border border-slate-200 my-auto">
        {/* شريط التحكم العلوي (يختفي عند الطباعة) */}
        <div className="flex items-center justify-between px-5 py-3 bg-slate-50 border-b border-slate-200 print:hidden">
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

        {/* حاوية المعاينة */}
        <div className="p-3 sm:p-6 bg-slate-200/70">
          <div
            id="mueen-certificate-sheet"
            className="relative bg-gradient-to-br from-[#FCF9F0] via-[#FFFDF7] to-[#F7F0DC] p-3 sm:p-5 rounded-xl shadow-xl overflow-hidden text-slate-900 select-none"
          >
            {/* الإطار الخارجي المزدوج (ذهبي + كحلي) */}
            <div className="relative border-[3px] border-[#B88924] p-1 rounded-lg">
              <div className="relative border-[2px] border-[#1E3A8A] px-4 py-5 sm:px-8 sm:py-6 rounded-md overflow-hidden">
                {/* زخارف هندسية في الزوايا الأربع */}
                <IslamicCorner className="top-0 right-0" />
                <IslamicCorner className="top-0 left-0 -scale-x-100" />
                <IslamicCorner className="bottom-0 right-0 -scale-y-100" />
                <IslamicCorner className="bottom-0 left-0 -scale-x-100 -scale-y-100" />

                {/* علامة مائية خفيفة في الخلفية */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04]">
                  <Award className="w-80 h-80 text-[#B88924]" />
                </div>

                {/* شريط التميز الأخضر المعلّق أعلى اليسار */}
                <div className="hidden sm:flex flex-col items-center absolute top-0 left-16 z-10">
                  <div className="w-24 bg-gradient-to-b from-[#134E3A] via-[#1B664C] to-[#0F3D2E] text-amber-200 pt-3 pb-5 px-2 text-center border-x-2 border-[#D4AF37] shadow-md [clip-path:polygon(0_0,100%_0,100%_84%,50%_100%,0_84%)]">
                    <div className="w-16 h-16 mx-auto rounded-full border border-[#D4AF37]/80 bg-[#0D3528]/70 flex flex-col items-center justify-center p-1">
                      <span
                        className="text-[11px] font-bold leading-tight text-amber-200"
                        style={{ fontFamily: "'Amiri', serif" }}
                      >
                        وَقُل رَّبِّ
                        <br />
                        زِدْنِي عِلْمًا
                      </span>
                    </div>
                    <span className="block text-[9px] text-amber-300/90 mt-1 font-bold">
                      (طه: ١١٤)
                    </span>
                  </div>
                </div>

                {/* المحتوى الرئيسي للشهادة (شبكة متوازنة) */}
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  {/* العمود الأيمن: الآيات القرآنية داخل إطارات مزخرفة */}
                  <div className="hidden lg:flex lg:col-span-3 flex-col gap-3.5 justify-center pr-2">
                    <VerseCartouche
                      verse="﴿ وَقُلِ اعْمَلُوا فَسَيَرَى اللَّهُ عَمَلَكُمْ وَرَسُولُهُ وَالْمُؤْمِنُونَ ﴾"
                      surah="(التوبة: ١٠٥)"
                    />
                    <VerseCartouche
                      verse="﴿ يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ ﴾"
                      surah="(المجادلة: ١١)"
                    />
                  </div>

                  {/* العمود الأوسط: الترويسة، العنوان، اسم الطالب، والدرجة */}
                  <div className="lg:col-span-9 flex flex-col items-center text-center space-y-3 sm:space-y-3.5 lg:pl-6">
                    {/* شعار السنتر / المنصة */}
                    <div className="flex flex-col items-center gap-1">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt="شعار"
                          className="w-14 h-14 object-contain rounded-xl border border-amber-400/70 bg-white p-1 shadow-2xs"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-blue-800 text-amber-300 flex items-center justify-center border border-[#D4AF37] shadow-2xs">
                          <GraduationCap className="w-7 h-7" />
                        </div>
                      )}
                      <span className="text-xs font-extrabold text-[#1E3A8A] tracking-wide">
                        {displayCenter}
                      </span>
                    </div>

                    {/* عنوان الشهادة المزخرف */}
                    <div className="space-y-0.5">
                      <div
                        className="text-2xl sm:text-3xl font-bold text-[#B88924] leading-none"
                        style={{ fontFamily: "'Amiri', serif" }}
                      >
                        شَهَادَةُ
                      </div>
                      <h2
                        className="text-4xl sm:text-5xl font-bold text-[#1E3A8A] tracking-normal leading-tight"
                        style={{ fontFamily: "'Amiri', serif" }}
                      >
                        تَقْدِيرٍ وَتَفَوُّقٍ
                      </h2>
                      <div className="flex items-center justify-center gap-2 pt-0.5">
                        <span className="h-[1.5px] w-16 sm:w-28 bg-gradient-to-l from-[#B88924] to-transparent" />
                        <span className="w-2 h-2 rotate-45 bg-[#B88924]" />
                        <span className="h-[1.5px] w-16 sm:w-28 bg-gradient-to-r from-[#B88924] to-transparent" />
                      </div>
                    </div>

                    {/* نص التقديم */}
                    <p className="text-xs sm:text-base text-slate-800 font-bold leading-relaxed max-w-2xl">
                      تتقدم{' '}
                      <span className="text-[#1E3A8A] font-black">{displayCenter}</span>{' '}
                      بإشراف{' '}
                      <span className="text-[#134E3A] font-black">
                        {teacherTitle} / {teacherName}
                      </span>
                      <br />
                      بأسمى آيات التهنئة وخالص التقدير إلى الطالب/ة المتفوق/ة:
                    </p>

                    {/* شريط اسم الطالب المزخرف بالأخضر والذهبي */}
                    <div className="w-full max-w-xl my-1">
                      <div className="relative flex items-center justify-center">
                        <div className="w-full border-y-2 border-[#B88924] bg-gradient-to-r from-[#134E3A]/10 via-[#FAF3DC] to-[#134E3A]/10 py-2.5 px-8 rounded-full shadow-2xs flex items-center justify-between">
                          <span className="text-[#134E3A] text-lg font-black">❧</span>
                          <span
                            className="text-2xl sm:text-4xl font-bold text-[#134E3A] px-3"
                            style={{ fontFamily: "'Amiri', serif" }}
                          >
                            {studentName}
                          </span>
                          <span className="text-[#134E3A] text-lg font-black -scale-x-100">❧</span>
                        </div>
                      </div>
                    </div>

                    {/* تفاصيل الدرجة والامتحان */}
                    <div className="space-y-1 text-xs sm:text-sm text-slate-800 font-bold max-w-xl">
                      <p>
                        لحصوله/ها على الدرجة النهائية{' '}
                        <span className="inline-block px-2.5 py-0.5 mx-0.5 rounded-md bg-[#1E3A8A] text-amber-300 font-black font-mono text-xs sm:text-sm">
                          ({score} من {maxScore})
                        </span>{' '}
                        في <span className="font-black text-slate-950">{examTitle}</span>
                        {subject ? (
                          <>
                            {' '}
                            — مادة <span className="font-black text-[#1E3A8A]">{subject}</span>
                          </>
                        ) : null}
                      </p>
                      <p className="text-[11px] sm:text-xs text-slate-600">
                        متمنين له/ها دوام التوفيق والتفوق والتميز العلمي
                      </p>
                    </div>

                    {/* التذييل: التاريخ + الوسام الذهبي + توقيع المعلم والختم */}
                    <div className="w-full pt-3 grid grid-cols-3 items-end gap-2 text-xs">
                      {/* يمين: التاريخ */}
                      <div className="text-right space-y-1">
                        <div className="text-slate-600 font-bold">التاريخ:</div>
                        <div
                          dir="ltr"
                          className="font-mono font-extrabold text-slate-900 text-right border-b border-dotted border-slate-400 pb-0.5 inline-block"
                        >
                          {formattedDate}
                        </div>
                        <div className="text-[10px] font-extrabold text-[#1E3A8A]">
                          {displayCenter}
                        </div>
                      </div>

                      {/* وسط: وسام التفوق الذهبي بشرائط خضراء */}
                      <div className="flex flex-col items-center justify-center relative">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-[#F3D98B] via-[#D4AF37] to-[#9E7818] p-1 shadow-md flex items-center justify-center relative z-10">
                          <div className="w-full h-full rounded-full border border-dashed border-[#5C4308] bg-gradient-to-b from-[#FFF2C2] to-[#E2BE5B] flex flex-col items-center justify-center text-center p-1">
                            <span
                              className="text-[10px] sm:text-xs font-bold text-[#4A3505] leading-tight"
                              style={{ fontFamily: "'Amiri', serif" }}
                            >
                              ختم التفوق
                              <br />
                              والتميز
                            </span>
                          </div>
                        </div>
                        {/* شريطا الوسام السفليان */}
                        <div className="flex gap-1.5 -mt-2 z-0">
                          <span className="w-3.5 h-5 bg-[#134E3A] border border-[#D4AF37] rotate-12 [clip-path:polygon(0_0,100%_0,100%_100%,50%_75%,0_100%)]" />
                          <span className="w-3.5 h-5 bg-[#134E3A] border border-[#D4AF37] -rotate-12 [clip-path:polygon(0_0,100%_0,100%_100%,50%_75%,0_100%)]" />
                        </div>
                      </div>

                      {/* يسار: توقيع المعلم */}
                      <div className="text-left space-y-1">
                        <div className="text-slate-600 font-bold">توقيع المعلم:</div>
                        <div className="font-black text-[#1E3A8A] text-xs sm:text-sm border-b border-dotted border-slate-400 pb-0.5 inline-block">
                          {teacherTitle} / {teacherName}
                        </div>
                        <div className="text-[10px] font-bold text-[#134E3A]">
                          معتمد إلكترونياً • مُعِين AI
                        </div>
                      </div>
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

/* إطار الآية القرآنية المزخرف */
function VerseCartouche({ verse, surah }: { verse: string; surah: string }) {
  return (
    <div className="relative bg-white/85 border-2 border-[#C89D3C] rounded-2xl px-3 py-3 text-center shadow-2xs">
      <div className="text-[10px] font-bold text-[#B88924] mb-0.5">قال تعالى:</div>
      <p
        className="text-sm font-bold text-slate-900 leading-relaxed"
        style={{ fontFamily: "'Amiri', serif" }}
      >
        {verse}
      </p>
      <div className="text-[10px] font-bold text-slate-600 mt-1">{surah}</div>
    </div>
  );
}

/* زخرفة الزاوية الهندسية الكحلية والذهبية */
function IslamicCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 90 90"
      className={`w-14 h-14 sm:w-20 sm:h-20 absolute pointer-events-none ${className}`}
      fill="none"
    >
      <path d="M0 0H84L66 18H18V66L0 84V0Z" fill="#1E3A8A" />
      <path d="M0 0H76L60 16H16V60L0 76V0Z" stroke="#D4AF37" strokeWidth="2.5" />
      <path
        d="M18 18H52L40 30H30V40L18 52V18Z"
        fill="#134E3A"
        stroke="#D4AF37"
        strokeWidth="1.5"
      />
      <circle cx="11" cy="11" r="3.5" fill="#F3D98B" />
    </svg>
  );
}