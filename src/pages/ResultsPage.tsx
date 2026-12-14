import React, { useState } from 'react';
import {
  Award,
  FileSpreadsheet,
  Lock,
  Printer,
  Send,
  Sparkles,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { exportSubmissionsToExcel } from '../lib/exporters';
import { Submission } from '../types';

interface ResultsPageProps {
  selectedExamId: string | null;
  onSelectExamId: (id: string) => void;
  onOpenGrading: () => void;
  onUpgradeRequest: (reason?: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function ResultsPage({
  selectedExamId,
  onSelectExamId,
  onOpenGrading,
  onUpgradeRequest,
  showToast
}: ResultsPageProps) {
  const { teacher, exams, submissions, updateEssayScore } = useAuth();
  const plan = teacher?.plan || 'free';
  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const [certificateStudent, setCertificateStudent] = useState<Submission | null>(null);

  if (!currentExam) {
    return (
      <div className="w-full px-4 sm:px-8 py-16 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-lg w-full p-8 border border-slate-200 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#1E3A8A]">لا توجد درجات مرصودة حتى الآن</h2>
          <p className="text-sm text-slate-600">
            ابدأ بتصحيح أوراق الطلاب من شاشة التصحيح الذكي لتظهر هنا النتائج والتقارير.
          </p>
          <button
            type="button"
            onClick={onOpenGrading}
            className="w-full py-3.5 px-6 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm cursor-pointer"
          >
            الذهاب لشاشة التصحيح
          </button>
        </div>
      </div>
    );
  }

  const examSubmissions = submissions.filter((s) => s.examId === currentExam.id);

  const handleExportExcel = () => {
    if (examSubmissions.length === 0) {
      showToast('لا توجد درجات لتصديرها حالياً.', 'error');
      return;
    }
    exportSubmissionsToExcel(currentExam, examSubmissions);
    showToast('تم تحميل شيت الدرجات Excel (.xlsx) بنجاح!');
  };

  const handleSendWhatsApp = (sub: Submission) => {
    if (plan === 'free') {
      const msg =
        'إرسال النتيجة لولي الأمر عبر واتساب متاح في الباقة الشهرية وباقة الترم.';
      showToast(msg, 'error');
      onUpgradeRequest(msg);
      return;
    }

    const total = sub.objectiveScore + sub.essayScore;
    const maxTotal = sub.maxObjectiveScore + sub.maxEssayScore;
    const pct = maxTotal > 0 ? Math.round((total / maxTotal) * 100) : 0;
    const weakLine = sub.weakTopics.length
      ? `\nنقاط تحتاج لمراجعة: ${sub.weakTopics.join('، ')}`
      : '\nتقييم المعلم: مستوى ممتاز ومتميز، بارك الله فيه.';

    const text = encodeURIComponent(
      `السلام عليكم ولي أمر الطالب/ة: *${sub.studentName}*\nنحيطكم علماً بنتيجة (${currentExam.title}) في مادة (${
        teacher?.subject || 'المادة الدراسية'
      }):\nالدرجة: *${total} من ${maxTotal}* (${pct}%)${weakLine}\nمع تحيات: ${
        teacher?.title || 'أستاذ'
      } / ${teacher?.fullName || ''}`
    );

    const cleanPhone = sub.parentPhone.replace(/\D/g, '');
    const waPhone = cleanPhone.startsWith('0') ? `2${cleanPhone}` : cleanPhone;
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenCertificate = (sub: Submission) => {
    if (plan === 'free') {
      const msg =
        'إصدار شهادات التفوق والتقدير للطلاب متاح في الباقة الشهرية وباقة الترم.';
      showToast(msg, 'error');
      onUpgradeRequest(msg);
      return;
    }
    setCertificateStudent(sub);
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4 print:hidden">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#1E3A8A]">
              كشف الدرجات وتحليل مستوى الطلاب
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              عدد الطلاب المرصودين: <strong>{examSubmissions.length}</strong> طالب
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {exams.length > 1 && (
              <select
                value={currentExam.id}
                onChange={(e) => onSelectExamId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-extrabold"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={onOpenGrading}
              className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs cursor-pointer"
            >
              + رصد طالب جديد
            </button>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden print:hidden">
          {examSubmissions.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500 space-y-3">
              <p>لم يتم رصد درجات أي طالب في هذا الامتحان بعد.</p>
              <button
                type="button"
                onClick={onOpenGrading}
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] text-white font-bold text-xs cursor-pointer"
              >
                ابدأ التصحيح الآن
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-black text-[#1E3A8A]">
                    <th className="p-4">م</th>
                    <th className="p-4">اسم الطالب</th>
                    <th className="p-4">النموذج</th>
                    <th className="p-4">الموضوعي</th>
                    <th className="p-4">المقالي</th>
                    <th className="p-4">المجموع</th>
                    <th className="p-4">نقاط الضعف</th>
                    <th className="p-4 text-center">إجراءات ذكية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {examSubmissions.map((sub, idx) => {
                    const total = sub.objectiveScore + sub.essayScore;
                    const maxTotal = sub.maxObjectiveScore + sub.maxEssayScore;
                    const isTop = maxTotal > 0 && total / maxTotal >= 0.85;

                    return (
                      <tr key={sub.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="p-4 font-bold text-slate-500">{idx + 1}</td>
                        <td className="p-4 font-extrabold text-slate-900">
                          {sub.studentName}
                          {sub.parentPhone && (
                            <div dir="ltr" className="text-[11px] font-mono text-slate-500 text-right">
                              {sub.parentPhone}
                            </div>
                          )}
                        </td>
                        <td className="p-4">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-black text-xs text-[#1E3A8A]">
                            ({sub.modelLetter})
                          </span>
                        </td>
                        <td className="p-4 font-bold">
                          {sub.objectiveScore} / {sub.maxObjectiveScore}
                        </td>
                        <td className="p-4">
                          {sub.maxEssayScore > 0 ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={sub.maxEssayScore}
                                step="0.5"
                                value={sub.essayScore}
                                onChange={(e) =>
                                  updateEssayScore(
                                    sub.id,
                                    Math.max(
                                      0,
                                      Math.min(sub.maxEssayScore, Number(e.target.value) || 0)
                                    )
                                  )
                                }
                                className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-center font-mono font-bold text-xs"
                              />
                              <span className="text-xs text-slate-500">/ {sub.maxEssayScore}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-3 py-1 rounded-xl font-black text-xs ${
                              isTop
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-blue-50 text-[#1E3A8A]'
                            }`}
                          >
                            {total} / {maxTotal}
                          </span>
                        </td>
                        <td className="p-4 text-xs text-slate-600 max-w-xs">
                          {sub.weakTopics.length > 0 ? (
                            sub.weakTopics.join('، ')
                          ) : (
                            <span className="text-emerald-700 font-bold">ممتاز - لا يوجد</span>
                          )}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSendWhatsApp(sub)}
                              title="إرسال النتيجة لولي الأمر واتساب"
                              className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              {plan === 'free' ? (
                                <Lock className="w-3 h-3 text-amber-600" />
                              ) : (
                                <Send className="w-3 h-3" />
                              )}
                              <span>واتساب</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenCertificate(sub)}
                              title="إصدار شهادة تقدير وتفوق"
                              className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              {plan === 'free' ? (
                                <Lock className="w-3 h-3 text-amber-600" />
                              ) : (
                                <Award className="w-3 h-3" />
                              )}
                              <span>شهادة</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* نافذة شهادة التفوق القابلة للطباعة */}
        {certificateStudent && (
          <div
            onClick={() => setCertificateStudent(null)}
            className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between print:hidden">
                <h3 className="font-black text-base text-[#1E3A8A] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#10B981]" />
                  <span>شهادة تقدير وتفوق</span>
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة / حفظ PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCertificateStudent(null)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                id="printable-exam-sheet"
                className="border-8 border-double border-[#1E3A8A] rounded-2xl p-8 text-center space-y-5 bg-gradient-to-b from-amber-50/40 via-white to-blue-50/30"
              >
                {teacher?.logoUrl && (
                  <img
                    src={teacher.logoUrl}
                    alt="Logo"
                    className="w-16 h-16 object-contain mx-auto"
                  />
                )}
                <div className="text-xs font-extrabold text-slate-600">
                  {teacher?.centerName || 'منصة مُعِين التعليمية'}
                </div>
                <h2 className="text-3xl font-black text-[#1E3A8A]">شهادة تقدير وتفوق</h2>
                <p className="text-sm text-slate-700">
                  يتقدم <strong>{teacher?.title || 'أستاذ'} / {teacher?.fullName}</strong> بخالص
                  التهنئة والتقدير إلى الطالب/ة المتفوق/ة:
                </p>
                <div className="text-2xl sm:text-3xl font-black text-emerald-700 py-2 border-y-2 border-amber-300">
                  {certificateStudent.studentName}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  وذلك لحصوله/ها على درجة{' '}
                  <strong>
                    {certificateStudent.objectiveScore + certificateStudent.essayScore} من{' '}
                    {certificateStudent.maxObjectiveScore + certificateStudent.maxEssayScore}
                  </strong>{' '}
                  في <strong>{currentExam.title}</strong> — مادة{' '}
                  <strong>{teacher?.subject || 'المادة الدراسية'}</strong>.
                </p>
                <div className="pt-4 flex items-center justify-between text-xs font-extrabold text-slate-700 px-4">
                  <div>التاريخ: {new Date().toLocaleDateString('ar-EG')}</div>
                  <div>
                    توقيع المعلم: {teacher?.title || 'أستاذ'} / {teacher?.fullName}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}