import React from 'react';
import { GraduationCap } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { TeacherProfile } from '../types';

interface ExamHeaderProps {
  profile: Partial<TeacherProfile>;
  exam: { id: string; title: string; gradeLevel: string };
  modelLetter: string;
}

export function ExamHeaderRender({ profile, exam, modelLetter }: ExamHeaderProps) {
  const teacherDisplay = profile.fullName
    ? `${profile.title || 'أستاذ'} / ${profile.fullName}`
    : 'بيانات المدرس';
  const subjectDisplay = profile.subject || 'المادة الدراسية';
  const qrValue = `${window.location.origin}/grade/${exam.id}?m=${modelLetter}`;

  // ١. التصميم الكلاسيكي الرسمي
  if (profile.headerStyle === 'classic') {
    return (
      <div dir="rtl" className="w-full border-2 border-slate-900 bg-white text-slate-900 overflow-hidden">
        <div className="grid grid-cols-12 border-b-2 border-slate-900">
          <div className="col-span-5 p-3 border-l-2 border-slate-900 flex flex-col justify-center space-y-1 text-right min-w-0">
            {profile.centerName && (
              <div className="text-xs font-extrabold text-slate-700 break-words">
                {profile.centerName}
              </div>
            )}
            <div className="text-xs sm:text-sm font-black text-slate-950 break-words leading-snug">
              {teacherDisplay}
            </div>
            <div className="text-xs font-bold text-slate-800">المادة: {subjectDisplay}</div>
            {profile.phone && (
              <div className="text-[11px] font-mono font-bold text-slate-700" dir="ltr">
                {profile.phone}
              </div>
            )}
          </div>

          <div className="col-span-4 p-3 border-l-2 border-slate-900 flex flex-col items-center justify-center text-center space-y-1.5 min-w-0">
            <div className="text-xs sm:text-sm font-black underline decoration-2 underline-offset-4 break-words">
              {exam.title}
            </div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-700">{exam.gradeLevel}</div>
            <span className="px-2.5 py-0.5 border-2 border-slate-900 font-black text-xs whitespace-nowrap">
              نموذج ({modelLetter})
            </span>
          </div>

          <div className="col-span-3 p-2.5 flex flex-wrap items-center justify-center gap-1.5">
            {profile.logoUrl && (
              <img src={profile.logoUrl} alt="Logo" className="w-10 h-10 object-contain shrink-0" />
            )}
            <div className="bg-white p-1 border border-slate-300 rounded shrink-0">
              <QRCodeSVG value={qrValue} size={48} fgColor="#0F172A" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-900 text-xs font-bold bg-slate-50">
          <div className="p-2.5 flex items-center gap-2">
            <span className="shrink-0">اسم الطالب:</span>
            <span className="flex-1 border-b border-dotted border-slate-700 h-4" />
          </div>
          <div className="p-2.5 flex items-center gap-2">
            <span className="shrink-0">المجموعة / الفصل:</span>
            <span className="flex-1 border-b border-dotted border-slate-700 h-4" />
          </div>
        </div>
      </div>
    );
  }

  // ٢. التصميم الموفر للحبر
  if (profile.headerStyle === 'minimal') {
    return (
      <div dir="rtl" className="w-full pb-4 border-b-2 border-slate-800 bg-white text-slate-900 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {profile.logoUrl && (
              <img
                src={profile.logoUrl}
                alt="Logo"
                className="w-11 h-11 object-contain grayscale shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm sm:text-base font-black text-slate-900 break-words leading-snug">
                {teacherDisplay}{' '}
                <span className="text-xs font-bold text-slate-600">— مادة {subjectDisplay}</span>
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                {profile.centerName && <span>{profile.centerName}</span>}
                {profile.centerName && profile.phone && <span>•</span>}
                {profile.phone && (
                  <span dir="ltr" className="font-mono">
                    {profile.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 border border-slate-800 rounded text-xs font-black whitespace-nowrap">
              نموذج ({modelLetter})
            </span>
            <div className="bg-white p-1 border border-slate-300 rounded">
              <QRCodeSVG value={qrValue} size={48} fgColor="#0F172A" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-300 text-xs items-center">
          <div className="sm:col-span-5 font-black text-sm">
            {exam.title} ({exam.gradeLevel})
          </div>
          <div className="sm:col-span-7 font-bold text-slate-700 flex items-center gap-2">
            <span className="shrink-0">اسم الطالب:</span>
            <span className="flex-1 border-b border-dotted border-slate-500 h-4" />
          </div>
        </div>
      </div>
    );
  }

  // ٣. التصميم العصري المؤطّر (الافتراضي)
  return (
    <div dir="rtl" className="w-full rounded-2xl border-2 border-[#1E3A8A] overflow-hidden bg-white shadow-2xs">
      {/* الشريط العلوي */}
      <div className="bg-gradient-to-l from-[#1E3A8A] to-blue-800 text-white px-4 py-2 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="truncate">{profile.centerName || 'ورقة اختبار وتقييم'}</span>
        <span className="truncate">
          {subjectDisplay} • {exam.gradeLevel}
        </span>
      </div>

      {/* بيانات المعلم + شارة النموذج + QR */}
      <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 bg-blue-50/30 border-b border-blue-100">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {profile.logoUrl ? (
            <img
              src={profile.logoUrl}
              alt="Logo"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-xl border border-slate-200 bg-white p-1 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center font-black text-sm shrink-0 border border-blue-200">
              <GraduationCap className="w-6 h-6" />
            </div>
          )}
          <div className="min-w-0 flex-1 text-right">
            <div className="text-sm sm:text-lg font-black text-[#1E3A8A] break-words leading-snug">
              {teacherDisplay}
            </div>
            <div className="text-xs font-bold text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
              <span>مادة: {subjectDisplay}</span>
              {profile.phone && (
                <>
                  <span>•</span>
                  <span dir="ltr" className="font-mono text-slate-800">
                    {profile.phone}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-[#10B981] text-slate-950 font-black text-xs sm:text-sm shadow-2xs whitespace-nowrap">
            نموذج ({modelLetter})
          </div>
          <div className="bg-white p-1 border border-slate-300 rounded-lg">
            <QRCodeSVG value={qrValue} size={50} fgColor="#0F172A" />
          </div>
        </div>
      </div>

      {/* عنوان الامتحان وخانات الطالب بخطوط مرنة */}
      <div className="p-3.5 space-y-2.5 bg-white">
        <div className="text-center font-black text-sm sm:text-base text-slate-900">
          {exam.title}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-bold text-slate-700 pt-1">
          <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 flex items-center gap-2">
            <span className="shrink-0">اسم الطالب:</span>
            <span className="flex-1 border-b border-dotted border-slate-500 h-4" />
          </div>
          <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 flex items-center gap-2">
            <span className="shrink-0">المجموعة / الهاتف:</span>
            <span className="flex-1 border-b border-dotted border-slate-500 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
}