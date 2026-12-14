import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Keyboard,
  Lock,
  QrCode,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface GradingPageProps {
  selectedExamId: string | null;
  onSelectExamId: (id: string) => void;
  onGoToGenerator: () => void;
  onOpenResults: () => void;
  onUpgradeRequest: (reason?: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function GradingPage({
  selectedExamId,
  onSelectExamId,
  onGoToGenerator,
  onOpenResults,
  onUpgradeRequest,
  showToast
}: GradingPageProps) {
  const { teacher, exams, submissions, addSubmission } = useAuth();
  const plan = teacher?.plan || 'free';
  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;

  const [modelLetter, setModelLetter] = useState('أ');
  const [studentName, setStudentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [essayScoreInput, setEssayScoreInput] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);

  // قراءة حرف النموذج تلقائياً إذا فُتحت الصفحة عبر مسح كود QR
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const m = params.get('m');
    if (m && currentExam?.variants[m]) {
      setModelLetter(m);
    } else if (currentExam && !currentExam.variants[modelLetter]) {
      setModelLetter('أ');
    }
  }, [currentExam, modelLetter]);

  const activeVariant = currentExam
    ? currentExam.variants[modelLetter] || currentExam.variants['أ']
    : null;

  const examSubmissions = currentExam
    ? submissions.filter((s) => s.examId === currentExam.id)
    : [];

  const handleSelectOption = useCallback((qIdx: number, optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  }, []);

  // اختصارات لوحة المفاتيح السريعة (1, 2, 3, 4 أو أ، ب، ج، د)
  useEffect(() => {
    if (!activeVariant) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const keyMap: Record<string, number> = {
        '1': 0,
        '2': 1,
        '3': 2,
        '4': 3,
        أ: 0,
        ا: 0,
        ب: 1,
        ج: 2,
        د: 3
      };
      if (!(e.key in keyMap)) return;

      const nextUnansweredIdx = activeVariant.objectiveQuestions.findIndex(
        (_, idx) => answers[idx] === undefined
      );
      if (nextUnansweredIdx !== -1) {
        const q = activeVariant.objectiveQuestions[nextUnansweredIdx];
        const optIdx = keyMap[e.key];
        if (optIdx < q.options.length) {
          e.preventDefault();
          handleSelectOption(nextUnansweredIdx, optIdx);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeVariant, answers, handleSelectOption]);

  if (!currentExam || !activeVariant) {
    return (
      <div className="w-full px-4 sm:px-8 py-16 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-lg w-full p-8 border border-slate-200 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto">
            <QrCode className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#1E3A8A]">لا يوجد امتحان متاح للتصحيح حالياً</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            أنشئ امتحاناً أولاً من مولّد الامتحانات الذكي، ثم ارجع هنا لرصد درجات الطلاب وتحليل
            نقاط الضعف.
          </p>
          <button
            type="button"
            onClick={onGoToGenerator}
            className="w-full py-3.5 px-6 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>الذهاب لمولّد الامتحانات</span>
          </button>
        </div>
      </div>
    );
  }

  // حساب النتيجة الحية أثناء التصحيح
  let liveObjectiveScore = 0;
  const liveWeakTopics: string[] = [];

  activeVariant.objectiveQuestions.forEach((q, idx) => {
    const chosen = answers[idx];
    if (chosen === q.correctIndex) {
      liveObjectiveScore += q.points;
    } else if (chosen !== undefined && q.topic && !liveWeakTopics.includes(q.topic)) {
      liveWeakTopics.push(q.topic);
    }
  });

  const handleSaveStudentResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) {
      showToast('يرجى إدخال اسم الطالب أولاً.', 'error');
      return;
    }

    if (plan === 'free' && examSubmissions.length >= 15) {
      const msg =
        'التجربة المجانية تدعم تصحيح حتى 15 طالب لكل امتحان. قم بالترقية لتصحيح عدد غير محدود.';
      showToast(msg, 'error');
      onUpgradeRequest(msg);
      return;
    }

    setIsSaving(true);
    try {
      const safeEssay = Math.max(
        0,
        Math.min(activeVariant.totalEssayPoints, Number(essayScoreInput) || 0)
      );

      const ok = await addSubmission({
        examId: currentExam.id,
        studentName: studentName.trim(),
        parentPhone: parentPhone.trim(),
        modelLetter: activeVariant.modelLetter,
        objectiveScore: liveObjectiveScore,
        maxObjectiveScore: activeVariant.totalObjectivePoints,
        essayScore: safeEssay,
        maxEssayScore: activeVariant.totalEssayPoints,
        weakTopics: liveWeakTopics
      });

      if (ok) {
        showToast(
          `تم رصد درجة الطالب (${studentName.trim()}): ${
            liveObjectiveScore + safeEssay
          } / ${activeVariant.totalObjectivePoints + activeVariant.totalEssayPoints}`
        );
        setStudentName('');
        setParentPhone('');
        setAnswers({});
        setEssayScoreInput(0);
      } else {
        showToast('حدث خطأ أثناء حفظ درجة الطالب.', 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const optLabels = ['أ', 'ب', 'ج', 'د'];

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#1E3A8A] flex items-center gap-2">
              <QrCode className="w-6 h-6 text-[#10B981]" />
              <span>التصحيح السريع ورصد الدرجات</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              اختر إجابات الطالب أو استخدم الأرقام (1، 2، 3، 4) من لوحة المفاتيح للتصحيح الفائق
              السرعة
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={currentExam.id}
              onChange={(e) => {
                onSelectExamId(e.target.value);
                setAnswers({});
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-extrabold"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenResults}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs cursor-pointer"
            >
              كشف الدرجات ({examSubmissions.length})
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSaveStudentResult}
          className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden"
        >
          <div className="bg-slate-50 border-b border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                اسم الطالب *
              </label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="اكتب اسم الطالب ثلاثياً"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                واتساب ولي الأمر (اختياري)
              </label>
              <input
                type="tel"
                dir="ltr"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                نموذج الورقة:
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.keys(currentExam.variants).map((letter) => (
                  <button
                    type="button"
                    key={letter}
                    onClick={() => {
                      setModelLetter(letter);
                      setAnswers({});
                    }}
                    className={`py-2.5 rounded-xl font-black text-xs border transition-all cursor-pointer ${
                      modelLetter === letter
                        ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white'
                        : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    ({letter})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50/70 border border-blue-200 rounded-xl px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#1E3A8A]">
                <Keyboard className="w-4 h-4" />
                <span>تلميح: اضغط 1 أو 2 أو 3 أو 4 من الكيبورد للانتقال التلقائي بين الأسئلة</span>
              </div>
              <div className="font-black text-emerald-800">
                درجة الموضوعي الحالية: {liveObjectiveScore} / {activeVariant.totalObjectivePoints}
              </div>
            </div>

            <div className="space-y-3">
              {activeVariant.objectiveQuestions.map((q, qIdx) => {
                const selectedOpt = answers[qIdx];
                return (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:border-blue-300 transition-colors"
                  >
                    <div className="text-xs sm:text-sm font-bold text-slate-800">
                      <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">
                        {q.displayNumber}.
                      </span>
                      {q.text}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = selectedOpt === optIdx;
                        const isRight = optIdx === q.correctIndex;
                        let btnStyle =
                          'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200';
                        if (isPicked && isRight) {
                          btnStyle = 'bg-[#10B981] border-[#10B981] text-slate-950 font-black';
                        } else if (isPicked && !isRight) {
                          btnStyle = 'bg-rose-600 border-rose-600 text-white font-black';
                        }

                        return (
                          <button
                            type="button"
                            key={optIdx}
                            title={opt}
                            onClick={() => handleSelectOption(qIdx, optIdx)}
                            className={`px-3 py-2 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${btnStyle}`}
                          >
                            {q.type === 'tf' ? opt : optLabels[optIdx] || optIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {activeVariant.totalEssayPoints > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-black text-xs sm:text-sm text-amber-950">
                    إجمالي درجة الأسئلة المقالية (من {activeVariant.totalEssayPoints} درجات):
                  </div>
                  <p className="text-[11px] text-amber-800">
                    يمكنك إدخالها الآن أو تعديلها لاحقاً من كشف الدرجات.
                  </p>
                </div>
                <input
                  type="number"
                  min={0}
                  max={activeVariant.totalEssayPoints}
                  step="0.5"
                  value={essayScoreInput}
                  onChange={(e) => setEssayScoreInput(Number(e.target.value))}
                  className="w-28 px-3 py-2 rounded-xl border-2 border-amber-400 bg-white text-center font-mono font-black text-base text-slate-900"
                />
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100">
              <div className="text-sm font-black text-slate-800">
                المجموع الكلي للطالب:{' '}
                <span className="text-xl text-[#1E3A8A]">
                  {liveObjectiveScore + (Number(essayScoreInput) || 0)}
                </span>{' '}
                / {activeVariant.totalObjectivePoints + activeVariant.totalEssayPoints}
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {plan === 'free' && examSubmissions.length >= 15 ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  <UserCheck className="w-5 h-5" />
                )}
                <span>{isSaving ? 'جاري الحفظ...' : 'حفظ الدرجة والانتقال للطالب التالي'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}