import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Globe,
  Lock,
  Printer,
  QrCode,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { ExamHeaderRender } from '../components/ExamHeaderRender';
import { exportExamToDocx } from '../lib/exporters';

interface PreviewPageProps {
  selectedExamId: string | null;
  onSelectExamId: (id: string) => void;
  onGoToGenerator: () => void;
  onOpenBranding: () => void;
  onOpenGrading: () => void;
  onUpgradeRequest: (reason?: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function PreviewPage({
  selectedExamId,
  onSelectExamId,
  onGoToGenerator,
  onOpenBranding,
  onOpenGrading,
  onUpgradeRequest,
  showToast
}: PreviewPageProps) {
  const { teacher, exams, deleteExam } = useAuth();
  const rawPlan = teacher?.plan || 'free';
  const isPlanExpired = Boolean(
    rawPlan !== 'free' &&
      teacher?.planExpiresAt &&
      new Date(teacher.planExpiresAt).getTime() <= Date.now()
  );
  const isPro = Boolean(teacher && rawPlan !== 'free' && !isPlanExpired);
  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;

  const [previewModel, setPreviewModel] = useState('أ');
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [showOnlineModal, setShowOnlineModal] = useState(false);
  const [onlineEnabled, setOnlineEnabled] = useState(false);
  const [onlineTimeLimit, setOnlineTimeLimit] = useState(30);
  const [showAnswersAfterSubmit, setShowAnswersAfterSubmit] = useState(true);
  const [isSavingOnline, setIsSavingOnline] = useState(false);

  useEffect(() => {
    if (currentExam && !currentExam.variants[previewModel]) {
      setPreviewModel('أ');
    }
  }, [currentExam, previewModel]);

  if (!currentExam) {
    return (
      <div className="w-full px-4 sm:px-8 py-16 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-lg w-full p-8 border border-slate-200 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mx-auto">
            <Printer className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#1E3A8A]">
            لا يوجد امتحان جاهز للطباعة حالياً
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            قم بإعداد امتحان أولاً من خلال <strong>مولّد الامتحانات الذكي</strong>، وسيظهر هنا
            فوراً بتنسيق الطباعة الكامل وخيارات تحميل Word و PDF.
          </p>
          <button
            type="button"
            onClick={onGoToGenerator}
            className="w-full py-3.5 px-6 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>الانتقال إلى مولّد الامتحانات لإعداد امتحان</span>
          </button>
        </div>
      </div>
    );
  }

  const activeVariant = currentExam.variants[previewModel] || currentExam.variants['أ'];
  const onlineUrl = `${window.location.origin}${window.location.pathname}#exam/${currentExam.id}`;

  const handleOpenOnlineModal = async () => {
    if (!isPro) {
      const lockMsg = isPlanExpired
        ? 'انتهت مدة اشتراكك الشهري. جدّد الباقة لإعادة تفعيل الامتحان الإلكتروني للطلاب.'
        : 'ميزة إرسال الامتحان الإلكتروني للطلاب وظهور النتيجة فوراً متاحة في الباقات المدفوعة (Pro) فقط.';
      showToast(lockMsg, 'error');
      onUpgradeRequest(lockMsg);
      return;
    }

    const { data } = await supabase
      .from('exams')
      .select('is_online, online_time_limit, show_answers_after_submit')
      .eq('id', currentExam.id)
      .maybeSingle();

    if (data) {
      setOnlineEnabled(Boolean(data.is_online));
      setOnlineTimeLimit(Number(data.online_time_limit ?? 30));
      setShowAnswersAfterSubmit(Boolean(data.show_answers_after_submit));
    }
    setShowOnlineModal(true);
  };

  const handleSaveOnlineSettings = async (enable: boolean) => {
    setIsSavingOnline(true);
    try {
      const { data, error } = await supabase.rpc('publish_online_exam', {
        p_exam_id: currentExam.id,
        p_is_online: enable,
        p_time_limit: onlineTimeLimit,
        p_show_answers: showAnswersAfterSubmit
      });
      if (error || !data?.ok) {
        showToast(data?.error || error?.message || 'تعذر تحديث حالة الامتحان.', 'error');
        return;
      }
      setOnlineEnabled(enable);
      showToast(
        enable
          ? 'تم نشر الامتحان إلكترونياً! انسخ الرابط وأرسله لطلابك.'
          : 'تم إيقاف الامتحان الإلكتروني.'
      );
    } finally {
      setIsSavingOnline(false);
    }
  };

  const handleCopyOnlineLink = async () => {
    await navigator.clipboard.writeText(onlineUrl);
    showToast('تم نسخ رابط الامتحان الإلكتروني!');
  };

  const hasObjective = activeVariant.objectiveQuestions.length > 0;
  const hasEssay = activeVariant.essayQuestions.length > 0;
  const hasMcq = activeVariant.objectiveQuestions.some(
    (q) => q.type !== 'tf' && q.options.length > 2
  );
  const hasTf = activeVariant.objectiveQuestions.some(
    (q) => q.type === 'tf' || q.options.length === 2
  );

  const objectiveSectionTitle =
    hasMcq && hasTf
      ? 'القسم الأول: الأسئلة الموضوعية (اختر الإجابة الصحيحة / صح أم خطأ)'
      : hasTf
      ? 'القسم الأول: الأسئلة الموضوعية (ضع علامة صح أو خطأ)'
      : 'القسم الأول: الأسئلة الموضوعية (اختر الإجابة الصحيحة)';

  const essaySectionTitle = hasObjective
    ? 'القسم الثاني: الأسئلة المقالية'
    : 'القسم الأول: الأسئلة المقالية';

  const handleConfirmDeleteExam = async () => {
    setIsDeleting(true);
    try {
      const deletedTitle = currentExam.title;
      const deletedId = currentExam.id;
      const ok = await deleteExam(deletedId);

      if (!ok) {
        showToast('تعذر حذف الامتحان. تأكد من صلاحيات الحذف في قاعدة البيانات.', 'error');
        return;
      }

      const remaining = exams.filter((ex) => ex.id !== deletedId);
      onSelectExamId(remaining[0]?.id || '');
      setShowDeleteConfirm(false);
      showToast(`تم حذف امتحان "${deletedTitle}" نهائياً.`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDownloadWord = async (includeAnswerKey = false) => {
    if (!isPro) {
      const lockMsg = isPlanExpired
        ? 'انتهت مدة اشتراكك الشهري. جدّد الباقة لإعادة فتح تحميل ملفات Word.'
        : 'تحميل ملفات Word القابلة للتعديل بدون علامة مائية متاح في الباقات المدفوعة فقط.';
      showToast(lockMsg, 'error');
      onUpgradeRequest(lockMsg);
      return;
    }

    setIsExportingDocx(true);
    try {
      await exportExamToDocx(currentExam, activeVariant, teacher || {}, includeAnswerKey);
      showToast(`تم تحميل ملف Word (.docx) لنموذج (${activeVariant.modelLetter}) بنجاح!`);
    } catch {
      showToast('حدث خطأ أثناء إنشاء ملف Word.', 'error');
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              {exams.length > 1 ? (
                <select
                  value={currentExam.id}
                  onChange={(e) => onSelectExamId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-extrabold bg-white focus:border-[#1E3A8A] focus:outline-none"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-800">
                  {currentExam.title}
                </span>
              )}

              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                title="حذف هذا الامتحان"
                className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500 ml-1">النموذج:</span>
              {Object.keys(currentExam.variants).map((letter) => (
                <button
                  type="button"
                  key={letter}
                  onClick={() => setPreviewModel(letter)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    previewModel === letter
                      ? 'bg-[#1E3A8A] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  نموذج ({letter})
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenOnlineModal}
              className={`px-4 py-2 rounded-xl font-black text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all ${
                !isPro
                  ? 'bg-slate-100 hover:bg-amber-50 text-slate-600 border border-slate-300'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {!isPro ? (
                <Lock className="w-3.5 h-3.5 text-amber-600" />
              ) : (
                <Globe className="w-4 h-4" />
              )}
              <span>نشر إلكتروني للطلاب</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAnswerKey(!showAnswerKey)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                showAnswerKey
                  ? 'bg-emerald-50 border-[#10B981] text-emerald-900'
                  : 'bg-white border-slate-300 text-slate-700'
              }`}
            >
              {showAnswerKey ? 'إخفاء نموذج الإجابة' : 'إظهار نموذج الإجابة'}
            </button>

            <button
              type="button"
              onClick={() => handleDownloadWord(false)}
              disabled={isExportingDocx}
              className={`px-4 py-2 rounded-xl font-black text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all ${
                !isPro
                  ? 'bg-slate-100 hover:bg-amber-50 text-slate-600 border border-slate-300'
                  : 'bg-[#10B981] hover:bg-emerald-500 text-slate-950'
              }`}
            >
              {!isPro ? (
                <Lock className="w-3.5 h-3.5 text-amber-600" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>تحميل Word (.docx)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                showToast('جاري فتح نافذة الطابعة وحفظ PDF...');
                setTimeout(() => window.print(), 150);
              }}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#10B981]" />
              <span>طباعة / حفظ PDF</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadWord(true)}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer border transition-all ${
                !isPro
                  ? 'bg-slate-100 hover:bg-amber-50 text-slate-600 border-slate-300'
                  : 'bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] border-blue-200'
              }`}
            >
              {!isPro ? (
                <Lock className="w-3.5 h-3.5 text-amber-600" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-[#1E3A8A]" />
              )}
              <span>نموذج الإجابة Word</span>
            </button>

            <button
              type="button"
              onClick={onOpenBranding}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              تعديل بيانات المدرس
            </button>

            <button
              type="button"
              onClick={onOpenGrading}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#10B981]" />
              <span>التصحيح الذكي</span>
            </button>
          </div>
        </div>

        {/* نافذة إعدادات النشر الإلكتروني */}
        {showOnlineModal && (
          <div
            onClick={() => setShowOnlineModal(false)}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-5 h-5 text-[#10B981]" />
                  <h3 className="font-black text-base text-[#1E3A8A]">الامتحان الإلكتروني للطلاب</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOnlineModal(false)}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  مدة الامتحان بالدقائق (0 = بدون مؤقت)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={onlineTimeLimit}
                  onChange={(e) => setOnlineTimeLimit(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAnswersAfterSubmit}
                  onChange={(e) => setShowAnswersAfterSubmit(e.target.checked)}
                  className="w-4 h-4 accent-[#10B981]"
                />
                <span>إظهار الإجابات الصحيحة للطالب بعد التسليم</span>
              </label>

              {onlineEnabled && (
                <div className="space-y-2 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <div className="text-[11px] font-black text-emerald-900">
                    رابط الامتحان (مُفعّل حالياً):
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={onlineUrl}
                      className="flex-1 px-2.5 py-2 rounded-lg bg-white border border-emerald-200 text-[11px] font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleCopyOnlineLink}
                      className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSavingOnline}
                  onClick={() => handleSaveOnlineSettings(true)}
                  className="flex-1 py-3 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-60"
                >
                  {isSavingOnline
                    ? 'جاري الحفظ...'
                    : onlineEnabled
                    ? 'حفظ التعديلات'
                    : 'تفعيل ونشر الامتحان'}
                </button>
                {onlineEnabled && (
                  <button
                    type="button"
                    disabled={isSavingOnline}
                    onClick={() => handleSaveOnlineSettings(false)}
                    className="px-4 py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-black text-xs cursor-pointer"
                  >
                    إيقاف
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* نافذة تأكيد حذف الامتحان */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900">
                    تأكيد حذف الامتحان نهائياً
                  </h3>
                  <p className="text-xs text-slate-500">
                    سيتم مسح الامتحان وجميع نماذجه ونتائجه المسجلة
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-extrabold text-slate-800">
                الامتحان المحدد: <span className="text-[#1E3A8A]">{currentExam.title}</span>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 leading-relaxed">
                <strong>تنبيه:</strong> حذف الامتحان السابق يزيله من قائمتك فقط لتنظيم حسابك،{' '}
                <strong>ولا يُعيد النقطة المستهلكة إلى رصيد الباقة</strong>.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDeleteExam}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeleting ? 'جاري الحذف...' : 'نعم، احذف الامتحان'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div
          id="printable-exam-sheet"
          className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-300 shadow-md space-y-6"
        >
          <ExamHeaderRender
            profile={teacher || {}}
            exam={currentExam}
            modelLetter={activeVariant.modelLetter}
          />

          {hasObjective && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-slate-100 px-4 py-2 rounded-xl border-r-4 border-[#1E3A8A]">
                <h3 className="font-black text-sm text-[#1E3A8A]">{objectiveSectionTitle}</h3>
                <span className="text-xs font-extrabold text-slate-600">
                  ({activeVariant.totalObjectivePoints} درجات)
                </span>
              </div>

              <div className="space-y-4">
                {activeVariant.objectiveQuestions.map((q) => {
                  const optLabels = ['أ', 'ب', 'ج', 'د'];
                  return (
                    <div
                      key={q.id}
                      className="exam-question-card p-3.5 rounded-xl border border-slate-200/80 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-slate-900 leading-relaxed">
                          <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">
                            {q.displayNumber}.
                          </span>
                          {q.text}
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#1E3A8A] shrink-0">
                          {q.reference}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pr-4">
                        {q.options.map((opt, idx) => {
                          const isCorrect = idx === q.correctIndex;
                          return (
                            <div
                              key={idx}
                              className={`text-xs font-semibold px-3 py-2 rounded-lg border flex items-center justify-between ${
                                showAnswerKey && isCorrect
                                  ? 'bg-emerald-50 border-[#10B981] text-emerald-950 font-extrabold'
                                  : 'bg-slate-50/70 border-slate-200 text-slate-800'
                              }`}
                            >
                              <span>
                                <strong className="ml-1.5 text-[#1E3A8A]">
                                  ({optLabels[idx] || idx + 1})
                                </strong>
                                {opt}
                              </span>
                              {showAnswerKey && isCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {hasEssay && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between bg-slate-100 px-4 py-2 rounded-xl border-r-4 border-[#10B981]">
                <h3 className="font-black text-sm text-[#1E3A8A]">{essaySectionTitle}</h3>
                <span className="text-xs font-extrabold text-slate-600">
                  ({activeVariant.totalEssayPoints} درجات)
                </span>
              </div>

              <div className="space-y-4">
                {activeVariant.essayQuestions.map((eq) => (
                  <div
                    key={eq.id}
                    className="exam-question-card p-4 rounded-xl border border-slate-200 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="font-bold text-sm text-slate-900 leading-relaxed">
                        <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">
                          {eq.displayNumber}.
                        </span>
                        {eq.text}
                      </div>
                      <div className="px-3 py-1 rounded-lg border-2 border-[#1E3A8A] font-mono font-black text-xs text-[#1E3A8A] shrink-0 bg-blue-50/40">
                        [ &nbsp;&nbsp; / {eq.points} ]
                      </div>
                    </div>

                    {showAnswerKey ? (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-950 whitespace-pre-line">
                        <strong>الإجابة النموذجية: </strong>
                        {eq.modelAnswer}
                      </div>
                    ) : (
                      <div className="space-y-2.5 pt-1">
                        <div className="border-b border-dotted border-slate-400 h-4" />
                        <div className="border-b border-dotted border-slate-400 h-4" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isPro && (
            <div className="text-center text-[11px] text-slate-400 font-bold pt-4 border-t border-slate-200">
              تم الإعداد بواسطة منصة مُعِين - Mu&apos;een AI
            </div>
          )}
        </div>
      </div>
    </div>
  );
}