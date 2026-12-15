import React, { useState } from 'react';
import html2canvas from 'html2canvas';
import {
  Award,
  Download,
  GraduationCap,
  Printer,
  Send,
  Sparkles,
  X
} from 'lucide-react';

interface CertificateModalProps {
  studentName: string;
  parentPhone?: string;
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

function formatEgyptWhatsApp(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `20${digits}`;
  return digits;
}

export function CertificateModal({
  studentName,
  parentPhone,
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
  const [isExporting, setIsExporting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const formattedDate =
    dateStr ||
    new Date().toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

  const displayCenter = centerName || 'منصة مُعِين التعليمية';
  const waPhone = formatEgyptWhatsApp(parentPhone);

  // تحويل الشهادة إلى صورة PNG أفقية عالية الدقة دون تداخل الحروف العربية
  const generateCertificateBlob = async (): Promise<{ blob: Blob; fileName: string }> => {
    const element = document.getElementById('mueen-certificate-sheet');
    if (!element) throw new Error('تعذر العثور على قالب الشهادة.');

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const canvas = await html2canvas(element, {
      scale: 2.5,
      useCORS: true,
      backgroundColor: '#FCF9F0',
      width: 960,
      windowWidth: 1200,
      onclone: (clonedDoc) => {
        const clonedSheet = clonedDoc.getElementById('mueen-certificate-sheet');
        if (!clonedSheet) return;

        // تثبيت العرض الأفقي للشهادة عند التصدير من الموبايل أو الكمبيوتر
        clonedSheet.style.width = '960px';
        clonedSheet.style.maxWidth = '960px';
        clonedSheet.style.minWidth = '960px';
        clonedSheet.style.margin = '0';
        clonedSheet.style.borderRadius = '12px';

        // إظهار شريط الآية العلوي وعمود الآيات القرآنية في النسخة المصدّرة
        const banner = clonedSheet.querySelector('[data-cert-banner]') as HTMLElement | null;
        if (banner) {
          banner.style.display = 'flex';
        }

        const grid = clonedSheet.querySelector('[data-cert-grid]') as HTMLElement | null;
        if (grid) {
          grid.style.display = 'grid';
          grid.style.gridTemplateColumns = 'repeat(12, minmax(0, 1fr))';
          grid.style.gap = '20px';
        }

        const versesCol = clonedSheet.querySelector('[data-cert-verses]') as HTMLElement | null;
        if (versesCol) {
          versesCol.style.display = 'flex';
          versesCol.style.gridColumn = 'span 3 / span 3';
        }

        const mainCol = clonedSheet.querySelector('[data-cert-main]') as HTMLElement | null;
        if (mainCol) {
          mainCol.style.gridColumn = 'span 9 / span 9';
          mainCol.style.paddingLeft = '32px';
        }

        // منع تداخل الحروف العربية في html2canvas وإزالة أي قصّ للنصوص
        clonedSheet.querySelectorAll('*').forEach((node) => {
          const el = node as HTMLElement;
          el.style.letterSpacing = 'normal';
          if (el.classList.contains('truncate')) {
            el.style.overflow = 'visible';
            el.style.textOverflow = 'clip';
            el.style.whiteSpace = 'normal';
          }
        });
      }
    });

    const blob: Blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('فشل إنشاء صورة الشهادة.'));
      }, 'image/png');
    });

    const safeName = studentName.trim().replace(/\s+/g, '_');
    return { blob, fileName: `شهادة_تقدير_${safeName}.png` };
  };

  const triggerImageDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  };

  // زر حفظ الشهادة كصورة
  const handleDownloadImage = async () => {
    setIsExporting(true);
    setStatusNotice(null);
    try {
      const { blob, fileName } = await generateCertificateBlob();
      triggerImageDownload(blob, fileName);
      setStatusNotice('تم حفظ صورة الشهادة في الاستوديو / التنزيلات بنجاح.');
    } finally {
      setIsExporting(false);
    }
  };

  // زر إرسال الشهادة لولي الأمر مباشرة عبر واتساب برقم هاتفه المسجّل
  const handleShareWhatsApp = async () => {
    setIsExporting(true);
    setStatusNotice(null);
    try {
      const { blob, fileName } = await generateCertificateBlob();

      // 1. تنزيل صورة الشهادة تلقائياً على الجهاز لتكون جاهزة للإرفاق فوراً داخل شات ولي الأمر
      triggerImageDownload(blob, fileName);

      // 2. تجهيز رسالة التهنئة وفتح محادثة ولي الأمر مباشرة برقم هاتفه المسجّل
      const messageText = `تهنئة من ${displayCenter} (${teacherTitle} / ${teacherName}) 🎉\nنبارك للطالب/ة المتفوق/ة: *${studentName}*\nلحصوله/ها على الدرجة النهائية (${score}/${maxScore}) في ${examTitle}.`;

      const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(messageText)}`
        : `https://wa.me/?text=${encodeURIComponent(messageText)}`;

      setStatusNotice(
        waPhone
          ? 'تم حفظ صورة الشهادة وجاري فتح محادثة ولي الأمر مباشرة — أرفق الصورة من المعرض واضغط إرسال.'
          : 'تم حفظ صورة الشهادة وجاري فتح واتساب (لم يتم تسجيل رقم هاتف لولي أمر هذا الطالب).'
      );

      setTimeout(() => {
        window.location.assign(waUrl);
      }, 350);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs overflow-y-auto p-3 sm:p-6"
      dir="rtl"
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@700&display=swap');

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

      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full mx-auto overflow-hidden border border-slate-200 my-2"
      >
        {/* شريط التحكم العلوي */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2 text-[#1E3A8A] font-black text-sm sm:text-base">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>معاينة شهادة التقدير والتفوق</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>
                {isExporting
                  ? 'جاري التجهيز...'
                  : waPhone
                  ? 'إرسال لواتساب ولي الأمر'
                  : 'إرسال الشهادة واتساب'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>حفظ صورة</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / PDF</span>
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

        {statusNotice && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2.5 text-xs font-extrabold text-emerald-900 text-center print:hidden">
            {statusNotice}
          </div>
        )}

        {/* حاوية المعاينة */}
        <div className="p-3 sm:p-6 bg-slate-200/75 overflow-x-auto">
          <div
            id="mueen-certificate-sheet"
            className="relative bg-gradient-to-br from-[#FCF9F0] via-[#FFFDF7] to-[#F7F0DC] p-3 sm:p-5 rounded-xl shadow-xl overflow-hidden text-slate-900 select-none"
          >
            <div className="relative border-[3px] border-[#B88924] p-1 rounded-lg">
              <div className="relative border-[2px] border-[#1E3A8A] px-6 py-6 sm:px-12 sm:py-7 rounded-md overflow-hidden">
                <IslamicCorner className="top-0 right-0" />
                <IslamicCorner className="top-0 left-0 -scale-x-100" />
                <IslamicCorner className="bottom-0 right-0 -scale-y-100" />
                <IslamicCorner className="bottom-0 left-0 -scale-x-100 -scale-y-100" />

                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04]">
                  <Award className="w-80 h-80 text-[#B88924]" />
                </div>

                <div
                  data-cert-banner
                  className="hidden md:flex flex-col items-center absolute top-0 left-24 z-10"
                >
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

                <div
                  data-cert-grid
                  className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
                >
                  <div
                    data-cert-verses
                    className="hidden lg:flex lg:col-span-3 flex-col gap-3.5 justify-center pr-4"
                  >
                    <VerseCartouche
                      verse="﴿ وَقُلِ اعْمَلُوا فَسَيَرَى اللَّهُ عَمَلَكُمْ وَرَسُولُهُ وَالْمُؤْمِنُونَ ﴾"
                      surah="(التوبة: ١٠٥)"
                    />
                    <VerseCartouche
                      verse="﴿ يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ ﴾"
                      surah="(المجادلة: ١١)"
                    />
                  </div>

                  <div
                    data-cert-main
                    className="lg:col-span-9 flex flex-col items-center text-center space-y-3 sm:space-y-3.5 lg:pl-8"
                  >
                    <div className="flex flex-col items-center gap-1.5">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt="شعار"
                          crossOrigin="anonymous"
                          className="w-14 h-14 object-contain rounded-xl border border-amber-400/70 bg-white p-1 shadow-2xs"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-blue-800 text-amber-300 flex items-center justify-center border border-[#D4AF37] shadow-2xs">
                          <GraduationCap className="w-7 h-7" />
                        </div>
                      )}
                      <span className="text-xs sm:text-sm font-black text-[#1E3A8A] leading-normal">
                        {displayCenter}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div
                        className="text-2xl sm:text-3xl font-bold text-[#B88924] leading-none"
                        style={{ fontFamily: "'Amiri', serif" }}
                      >
                        شهادة
                      </div>
                      <h2
                        className="text-3xl sm:text-5xl font-bold text-[#1E3A8A] leading-tight"
                        style={{ fontFamily: "'Amiri', serif" }}
                      >
                        تقدير وتفوق
                      </h2>
                      <div className="flex items-center justify-center gap-2 pt-0.5">
                        <span className="h-[1.5px] w-16 sm:w-28 bg-gradient-to-l from-[#B88924] to-transparent" />
                        <span className="w-2 h-2 rotate-45 bg-[#B88924]" />
                        <span className="h-[1.5px] w-16 sm:w-28 bg-gradient-to-r from-[#B88924] to-transparent" />
                      </div>
                    </div>

                    <p className="text-xs sm:text-base text-slate-800 font-bold leading-relaxed max-w-xl">
                      تتقدم{' '}
                      <span className="text-[#1E3A8A] font-black">{displayCenter}</span>{' '}
                      بإشراف{' '}
                      <span className="text-[#134E3A] font-black">
                        {teacherTitle} / {teacherName}
                      </span>
                      <br />
                      بأسمى آيات التهنئة وخالص التقدير إلى الطالب/ة المتفوق/ة:
                    </p>

                    <div className="w-full max-w-lg my-1">
                      <div className="border-2 border-[#B88924] bg-gradient-to-r from-[#134E3A]/10 via-[#FFFDF7] to-[#134E3A]/10 py-3 px-6 rounded-2xl shadow-2xs flex items-center justify-between gap-3">
                        <span className="w-2.5 h-2.5 rotate-45 bg-[#134E3A] shrink-0" />
                        <span
                          className="text-2xl sm:text-4xl font-bold text-[#134E3A] leading-normal"
                          style={{ fontFamily: "'Amiri', serif" }}
                        >
                          {studentName}
                        </span>
                        <span className="w-2.5 h-2.5 rotate-45 bg-[#134E3A] shrink-0" />
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs sm:text-sm text-slate-800 font-bold max-w-xl leading-relaxed">
                      <p>
                        لحصوله/ها على الدرجة النهائية{' '}
                        <span className="inline-flex items-center justify-center px-3 py-0.5 mx-1 rounded-md bg-[#1E3A8A] text-amber-300 font-black text-xs sm:text-sm align-middle">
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

                    <div className="w-full pt-4 px-4 sm:px-8 grid grid-cols-3 items-end gap-3 text-xs">
                      <div className="text-right space-y-1 min-w-0">
                        <div className="text-slate-600 font-bold">التاريخ:</div>
                        <div
                          dir="ltr"
                          className="font-mono font-extrabold text-slate-900 text-right border-b border-dotted border-slate-400 pb-0.5 inline-block"
                        >
                          {formattedDate}
                        </div>
                        <div className="text-[10px] font-extrabold text-[#1E3A8A] leading-normal">
                          {displayCenter}
                        </div>
                      </div>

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
                        <div className="flex gap-1.5 -mt-2 z-0">
                          <span className="w-3.5 h-5 bg-[#134E3A] border border-[#D4AF37] rotate-12 [clip-path:polygon(0_0,100%_0,100%_100%,50%_75%,0_100%)]" />
                          <span className="w-3.5 h-5 bg-[#134E3A] border border-[#D4AF37] -rotate-12 [clip-path:polygon(0_0,100%_0,100%_100%,50%_75%,0_100%)]" />
                        </div>
                      </div>

                      <div className="text-left space-y-1 min-w-0">
                        <div className="text-slate-600 font-bold">توقيع المعلم:</div>
                        <div className="font-black text-[#1E3A8A] text-[11px] sm:text-xs border-b border-dotted border-slate-400 pb-0.5 leading-normal">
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

function IslamicCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 90 90"
      className={`w-12 h-12 sm:w-16 sm:h-16 absolute pointer-events-none ${className}`}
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