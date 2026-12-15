import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  Phone,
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

function normalizeDigits(str: string): string {
  return str
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function formatEgyptWhatsApp(phone?: string): string {
  if (!phone) return '';
  const ascii = normalizeDigits(phone);
  const digits = ascii.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0020')) return digits.slice(2);
  if (digits.startsWith('20') && digits.length >= 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `20${digits}`;
  return digits;
}

function wrapArabicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawIslamicCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scaleX: number,
  scaleY: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY);

  ctx.fillStyle = '#1E3A8A';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(115, 0);
  ctx.lineTo(90, 24);
  ctx.lineTo(24, 24);
  ctx.lineTo(24, 90);
  ctx.lineTo(0, 115);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(104, 0);
  ctx.lineTo(82, 21);
  ctx.lineTo(21, 21);
  ctx.lineTo(21, 82);
  ctx.lineTo(0, 104);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#134E3A';
  ctx.beginPath();
  ctx.moveTo(24, 24);
  ctx.lineTo(72, 24);
  ctx.lineTo(56, 40);
  ctx.lineTo(40, 40);
  ctx.lineTo(40, 56);
  ctx.lineTo(24, 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F3D98B';
  ctx.beginPath();
  ctx.arc(14, 14, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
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
  const [phoneInput, setPhoneInput] = useState(parentPhone || '');
  const [certDataUrl, setCertDataUrl] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    setPhoneInput(parentPhone || '');
  }, [parentPhone]);

  const formattedDate =
    dateStr ||
    new Date().toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

  const displayCenter = centerName || 'منصة مُعِين التعليمية';
  const waPhone = formatEgyptWhatsApp(phoneInput);

  // رسم الشهادة مباشرة عبر HTML5 Canvas بدقة 1400x990 لضمان عدم تداخل أي حرف عربي
  const renderCertificateCanvas = useCallback(async (): Promise<HTMLCanvasElement> => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const W = 1400;
    const H = 990;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // 1. الخلفية الكريمية الفاخرة
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#FCF9F0');
    bgGrad.addColorStop(0.5, '#FFFDF7');
    bgGrad.addColorStop(1, '#F6EED8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. الإطار الذهبي الخارجي والأزرق الداخلي
    ctx.strokeStyle = '#B88924';
    ctx.lineWidth = 6;
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 18);
    ctx.stroke();

    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 12);
    ctx.stroke();

    // 3. الزخارف الإسلامية في الأركان الأربعة
    drawIslamicCorner(ctx, 44, 44, 1, 1);
    drawIslamicCorner(ctx, W - 44, 44, -1, 1);
    drawIslamicCorner(ctx, 44, H - 44, 1, -1);
    drawIslamicCorner(ctx, W - 44, H - 44, -1, -1);

    // 4. الشريط الأخضر العلوي (وقل رب زدني علماً) في أعلى اليسار
    ctx.save();
    ctx.fillStyle = '#134E3A';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(155, 44);
    ctx.lineTo(275, 44);
    ctx.lineTo(275, 195);
    ctx.lineTo(215, 222);
    ctx.lineTo(155, 195);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(215, 118, 44, 0, Math.PI * 2);
    ctx.fillStyle = '#0D3528';
    ctx.fill();
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 18px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('وَقُل رَّبِّ', 215, 112);
    ctx.fillText('زِدْنِي عِلْمًا', 215, 136);
    ctx.font = 'bold 13px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillStyle = '#FCD34D';
    ctx.fillText('(طه: ١١٤)', 215, 184);
    ctx.restore();

    // 5. بطاقات الآيات القرآنية على اليمين
    const drawVerseBox = (yTop: number, verse: string, surah: string) => {
      const boxX = 1035;
      const boxW = 285;
      const boxH = 190;

      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = '#C89D3C';
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, boxX, yTop, boxW, boxH, 20);
      ctx.fill();
      ctx.stroke();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#B88924';
      ctx.font = 'bold 16px "Cairo", "Segoe UI", Tahoma, sans-serif';
      ctx.fillText('قال تعالى:', boxX + boxW / 2, yTop + 34);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 19px "Cairo", "Segoe UI", Tahoma, sans-serif';
      const lines = wrapArabicText(ctx, verse, boxW - 32);
      lines.forEach((line, idx) => {
        ctx.fillText(line, boxX + boxW / 2, yTop + 68 + idx * 30);
      });

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 15px "Cairo", "Segoe UI", Tahoma, sans-serif';
      ctx.fillText(surah, boxX + boxW / 2, yTop + boxH - 18);
      ctx.restore();
    };

    drawVerseBox(
      275,
      '﴿ وَقُلِ اعْمَلُوا فَسَيَرَى اللَّهُ عَمَلَكُمْ وَرَسُولُهُ وَالْمُؤْمِنُونَ ﴾',
      '(التوبة: ١٠٥)'
    );
    drawVerseBox(
      495,
      '﴿ يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ ﴾',
      '(المجادلة: ١١)'
    );

    // 6. العمود الرئيسي للشهادة (المركز = 550)
    const centerX = 555;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    // الشعار أو أيقونة التخرج
    let logoDrawn = false;
    if (logoUrl) {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej();
          img.src = logoUrl;
        });
        ctx.save();
        drawRoundedRect(ctx, centerX - 42, 82, 84, 84, 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.drawImage(img, centerX - 36, 88, 72, 72);
        ctx.restore();
        logoDrawn = true;
      } catch {
        logoDrawn = false;
      }
    }

    if (!logoDrawn) {
      ctx.save();
      drawRoundedRect(ctx, centerX - 38, 84, 76, 76, 18);
      ctx.fillStyle = '#1E3A8A';
      ctx.fill();
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FCD34D';
      ctx.font = 'bold 34px "Segoe UI", sans-serif';
      ctx.fillText('🎓', centerX, 134);
      ctx.restore();
    }

    // اسم المنصة أو السنتر
    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 22px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(displayCenter, centerX, 198);

    // عنوان الشهادة
    ctx.fillStyle = '#B88924';
    ctx.font = 'bold 42px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('شهادة', centerX, 258);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 64px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('تقدير وتفوق', centerX, 332);

    // خط فاصل ذهبي بمعين في المنتصف
    ctx.strokeStyle = '#B88924';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(centerX - 220, 358);
    ctx.lineTo(centerX - 18, 358);
    ctx.moveTo(centerX + 18, 358);
    ctx.lineTo(centerX + 220, 358);
    ctx.stroke();

    ctx.save();
    ctx.translate(centerX, 358);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#B88924';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();

    // نص التهنئة
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 23px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(
      `تتقدم ${displayCenter} بإشراف ${teacherTitle} / ${teacherName}`,
      centerX,
      412
    );
    ctx.fillText(
      'بأسمى آيات التهنئة وخالص التقدير إلى الطالب/ة المتفوق/ة:',
      centerX,
      452
    );

    // مستطيل اسم الطالب
    const boxW = 680;
    const boxH = 88;
    const boxX = centerX - boxW / 2;
    const boxY = 480;

    const nameGrad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY);
    nameGrad.addColorStop(0, 'rgba(19, 78, 58, 0.12)');
    nameGrad.addColorStop(0.5, '#FFFDF7');
    nameGrad.addColorStop(1, 'rgba(19, 78, 58, 0.12)');
    ctx.fillStyle = nameGrad;
    ctx.strokeStyle = '#B88924';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 20);
    ctx.fill();
    ctx.stroke();

    // معينان على جانبي اسم الطالب
    [boxX + 34, boxX + boxW - 34].forEach((dx) => {
      ctx.save();
      ctx.translate(dx, boxY + boxH / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#134E3A';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    });

    ctx.fillStyle = '#134E3A';
    ctx.font = 'bold 44px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(studentName, centerX, boxY + 58);

    // تفاصيل الدرجة والامتحان
    const scoreBadgeText = `(${score} من ${maxScore})`;
    const examLine = subject
      ? `لحصوله/ها على الدرجة النهائية ${scoreBadgeText} في ${examTitle} — مادة ${subject}`
      : `لحصوله/ها على الدرجة النهائية ${scoreBadgeText} في ${examTitle}`;

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px "Cairo", "Segoe UI", Tahoma, sans-serif';
    const examLines = wrapArabicText(ctx, examLine, 820);
    examLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, 616 + idx * 34);
    });

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 19px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(
      'متمنين له/ها دوام التوفيق والتفوق والتميز العلمي',
      centerX,
      616 + examLines.length * 34 + 12
    );

    // 7. التذييل: التاريخ + الختم الذهبي + توقيع المعلم
    const footerY = 815;

    // اليمين: التاريخ واسم المنصة
    ctx.textAlign = 'right';
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('التاريخ:', 930, footerY);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(formattedDate, 930, footerY + 32);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 17px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(displayCenter, 930, footerY + 62);

    // الوسط: ختم التفوق الذهبي
    const sealX = centerX;
    const sealY = footerY + 18;

    // شريطا الختم الأخضران
    ctx.fillStyle = '#134E3A';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sealX - 24, sealY + 38);
    ctx.lineTo(sealX - 6, sealY + 38);
    ctx.lineTo(sealX - 12, sealY + 76);
    ctx.lineTo(sealX - 20, sealY + 66);
    ctx.lineTo(sealX - 28, sealY + 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sealX + 6, sealY + 38);
    ctx.lineTo(sealX + 24, sealY + 38);
    ctx.lineTo(sealX + 28, sealY + 76);
    ctx.lineTo(sealX + 20, sealY + 66);
    ctx.lineTo(sealX + 12, sealY + 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const sealGrad = ctx.createLinearGradient(sealX - 52, sealY - 52, sealX + 52, sealY + 52);
    sealGrad.addColorStop(0, '#F3D98B');
    sealGrad.addColorStop(0.5, '#D4AF37');
    sealGrad.addColorStop(1, '#9E7818');

    ctx.beginPath();
    ctx.arc(sealX, sealY, 54, 0, Math.PI * 2);
    ctx.fillStyle = sealGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sealX, sealY, 45, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF5CC';
    ctx.fill();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#5C4308';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#4A3505';
    ctx.font = 'bold 18px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('ختم التفوق', sealX, sealY - 4);
    ctx.fillText('والتميز', sealX, sealY + 20);

    // اليسار: توقيع المعلم
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('توقيع المعلم:', 170, footerY);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 20px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(`${teacherTitle} / ${teacherName}`, 170, footerY + 32);

    ctx.fillStyle = '#134E3A';
    ctx.font = 'bold 16px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('معتمد إلكترونياً • مُعِين AI', 170, footerY + 62);

    return canvas;
  }, [
    studentName,
    score,
    maxScore,
    examTitle,
    subject,
    teacherName,
    teacherTitle,
    displayCenter,
    logoUrl,
    formattedDate
  ]);

  useEffect(() => {
    let active = true;
    renderCertificateCanvas().then((canvas) => {
      if (active) {
        setCertDataUrl(canvas.toDataURL('image/png'));
      }
    });
    return () => {
      active = false;
    };
  }, [renderCertificateCanvas]);

  const downloadDataUrl = (dataUrl: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // زر حفظ الشهادة كصورة
  const handleDownloadImage = async () => {
    setStatusNotice(null);
    const dataUrl = certDataUrl || (await renderCertificateCanvas()).toDataURL('image/png');
    const safeName = studentName.trim().replace(/\s+/g, '_');
    downloadDataUrl(dataUrl, `شهادة_تقدير_${safeName}.png`);
    setStatusNotice('تم حفظ صورة الشهادة في الاستوديو / التنزيلات بنجاح.');
  };

  // زر إرسال الشهادة لولي الأمر مباشرة عبر واتساب برقم هاتفه
  const handleShareWhatsApp = async () => {
    setStatusNotice(null);
    const dataUrl = certDataUrl || (await renderCertificateCanvas()).toDataURL('image/png');
    const safeName = studentName.trim().replace(/\s+/g, '_');

    // 1. تنزيل صورة الشهادة على الجهاز لتكون أول صورة جاهزة للإرفاق في الشات
    downloadDataUrl(dataUrl, `شهادة_تقدير_${safeName}.png`);

    // 2. تجهيز رسالة التهنئة وفتح محادثة ولي الأمر مباشرة برقم هاتفه
    const messageText = `تهنئة من ${displayCenter} (${teacherTitle} / ${teacherName}) 🎉\nنبارك للطالب/ة المتفوق/ة: *${studentName}*\nلحصوله/ها على الدرجة النهائية (${score}/${maxScore}) في ${examTitle}.`;

    if (!waPhone) {
      setStatusNotice('يرجى كتابة رقم هاتف ولي الأمر في الخانة أعلاه أولاً لفتح محادثته مباشرة.');
      return;
    }

    const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(messageText)}`;
    setStatusNotice('تم حفظ الشهادة وجاري فتح محادثة ولي الأمر — أرفق الصورة من المعرض واضغط إرسال.');
    window.location.href = waUrl;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs overflow-y-auto p-3 sm:p-6"
      dir="rtl"
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #mueen-certificate-print-img,
          #mueen-certificate-print-img * {
            visibility: visible !important;
          }
          #mueen-certificate-print-img {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            object-fit: contain !important;
            margin: 0 !important;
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
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2 text-[#1E3A8A] font-black text-sm sm:text-base">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>معاينة شهادة التقدير والتفوق</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* خانة رقم ولي الأمر للتأكد منه أو إدخاله مباشرة */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
              <Phone className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <input
                type="tel"
                dir="ltr"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="رقم ولي الأمر (010...)"
                className="w-32 sm:w-36 text-xs font-bold text-slate-900 text-left focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>إرسال لواتساب ولي الأمر</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadImage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-xs sm:text-sm transition-colors cursor-pointer"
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

        {/* معاينة صورة الشهادة النهائية بنفس الجودة والدقة */}
        <div className="p-3 sm:p-6 bg-slate-200/75 flex items-center justify-center">
          {certDataUrl ? (
            <img
              id="mueen-certificate-print-img"
              src={certDataUrl}
              alt={`شهادة تقدير ${studentName}`}
              className="w-full max-w-4xl h-auto rounded-xl shadow-xl border border-amber-300"
            />
          ) : (
            <div className="py-20 text-center text-sm font-extrabold text-[#1E3A8A]">
              جاري تجهيز الشهادة...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}