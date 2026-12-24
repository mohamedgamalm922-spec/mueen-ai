import React, { useState } from 'react';
import { Printer, X, Copy, Check } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Center, Student } from '../types';

interface QrCodeCardProps {
  student: Student;
  center?: Center | null;
  onClose?: () => void;
  /** لو true يظهر كنافذة منبثقة (Modal) مع خلفية شفافة */
  asModal?: boolean;
}

export function QrCodeCard({
  student,
  center,
  onClose,
  asModal = true,
}: QrCodeCardProps) {
  const [copied, setCopied] = useState(false);

  const centerName = center?.name || 'منصة مُعِين';
  const metaLine = [student.grade_level, student.group_name]
    .filter(Boolean)
    .join(' • ');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(student.student_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // تجاهل في حال تقييد الحافظة
    }
  };

  const cardBody = (
    <div
      dir="rtl"
      className={`bg-white rounded-2xl w-full max-w-sm p-5 space-y-4 ${
        asModal ? 'shadow-2xl border border-slate-200' : 'border border-slate-200'
      }`}
    >
      {/* شريط العنوان (يختفي عند الطباعة) */}
      <div className="flex items-center justify-between print:hidden">
        <h2 className="font-black text-base text-[#1E3A8A]">كارت الطالب</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* تصميم الكارت الفعلي للعرض والطباعة */}
      <div className="border-2 border-[#1E3A8A] rounded-2xl overflow-hidden text-center bg-white">
        <div className="bg-[#1E3A8A] text-white py-2.5 px-4">
          <div className="text-xs font-extrabold tracking-wide text-[#10B981]">
            {centerName}
          </div>
          <div className="text-[10px] text-blue-100 mt-0.5">
            بطاقة حضور ومتابعة الطالب
          </div>
        </div>

        <div className="p-5 space-y-3">
          <div className="font-black text-lg text-slate-900 leading-snug">
            {student.full_name}
          </div>

          <div className="flex justify-center py-1">
            <div className="p-2.5 border border-slate-200 rounded-xl bg-white inline-block">
              <QRCodeSVG
                value={student.student_code}
                size={150}
                level="M"
                fgColor="#0F172A"
              />
            </div>
          </div>

          <div className="inline-flex items-center gap-2 bg-slate-100 px-3.5 py-1.5 rounded-xl">
            <span className="font-mono text-lg font-black tracking-wider text-[#1E3A8A]">
              {student.student_code}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="text-slate-400 hover:text-[#1E3A8A] print:hidden cursor-pointer"
              title="نسخ الكود"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#10B981]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="text-xs font-semibold text-slate-600">
            {metaLine || 'طالب مسجل بالسنتر'}
          </div>
        </div>
      </div>

      {/* أزرار التحكم (تختفي عند الطباعة) */}
      <div className="flex gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-[#1E3A8A] hover:bg-blue-900 text-white py-2.5 rounded-xl text-sm font-bold transition cursor-pointer"
        >
          <Printer className="w-4 h-4 text-[#10B981]" />
          طباعة الكارت
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            إغلاق
          </button>
        )}
      </div>
    </div>
  );

  if (!asModal) return cardBody;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4 print:bg-white print:p-0">
      {cardBody}
    </div>
  );
}

export default QrCodeCard;