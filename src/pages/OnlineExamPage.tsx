import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  GraduationCap,
  Send,
  XCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface OnlineQuestion {
  id: string;
  displayNumber: number;
  text: string;
  type: string;
  options: string[];
  points: number;
}

interface OnlineExamData {
  id: string;
  title: string;
  grade_level: string;
  time_limit: number;
  show_answers_after_submit: boolean;
  teacher_name: string;
  subject: string;
  center_name: string;
  objectiveQuestions: OnlineQuestion[];
  essayQuestions: Array<{
    id: string;
    displayNumber: number;
    text: string;
    points: number;
  }>;
}

interface SubmitResult {
  student_name: string;
  objective_score: number;
  max_objective_score: number;
  max_essay_score: number;
  weak_topics: string[];
  show_answers: boolean;
  review: Array<{
    id: string;
    text: string;
    isCorrect: boolean;
    correctIndex: number;
    studentIndex: number;
    options: string[];
  }>;
}

export function OnlineExamPage({ examId }: { examId: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exam, setExam] = useState<OnlineExamData | null>(null);

  const [started, setStarted] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [essayAnswers, setEssayAnswers] = useState<Record<string, string>>({});
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      setError('');
      const { data, error: rpcErr } = await supabase.rpc('get_online_exam', {
        p_exam_id: examId
      });
      if (!mounted) return;
      if (rpcErr || !data?.ok) {
        setError(data?.error || rpcErr?.message || 'تعذر تحميل الامتحان.');
      } else {
        setExam(data.exam);
      }
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [examId]);

  const handleSubmit = async (auto = false) => {
    if (!exam || submitting || result) return;
    if (!auto && !studentName.trim() && !studentCode.trim()) {
      setError('يرجى إدخال اسم الطالب أو كود الطالب.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const { data, error: rpcErr } = await supabase.rpc('submit_online_exam', {
        p_exam_id: exam.id,
        p_student_name: studentName.trim(),
        p_parent_phone: parentPhone.trim(),
        p_student_code: studentCode.trim(),
        p_answers: answers,
        p_essay_answers: essayAnswers
      });

      if (rpcErr || !data?.ok) {
        setError(data?.error || rpcErr?.message || 'حدث خطأ أثناء تسليم الامتحان.');
        return;
      }
      setResult(data);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!started || result || timeLeftSec === null) return;
    if (timeLeftSec <= 0) {
      handleSubmit(true);
      return;
    }
    const timer = setTimeout(() => setTimeLeftSec((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, timeLeftSec, result]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex items-center justify-center font-black text-[#1E3A8A]">
        جاري تحميل الامتحان...
      </div>
    );
  }

  if (error && !exam) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 border border-rose-200 text-center space-y-3 shadow-sm">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-lg font-black text-slate-900">الامتحان غير متاح</h1>
          <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
        </div>
      </div>
    );
  }

  if (!exam) return null;

  if (result) {
    const pct =
      result.max_objective_score > 0
        ? Math.round((result.objective_score / result.max_objective_score) * 100)
        : 0;

    return (
      <div dir="rtl" className="min-h-screen bg-[#F8FAFC] py-10 px-4">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-md text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h1 className="text-2xl font-black text-[#1E3A8A]">تم تسليم الامتحان بنجاح!</h1>
            <p className="text-sm font-bold text-slate-600">الطالب: {result.student_name}</p>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex items-center justify-around gap-4">
              <div>
                <div className="text-xs font-bold text-slate-500">درجة الأسئلة الموضوعية</div>
                <div className="text-3xl font-black text-[#1E3A8A] mt-1">
                  {result.objective_score} / {result.max_objective_score}
                </div>
              </div>
              <div className="h-12 w-px bg-slate-200" />
              <div>
                <div className="text-xs font-bold text-slate-500">النسبة المئوية</div>
                <div className="text-3xl font-black text-[#10B981] mt-1">{pct}%</div>
              </div>
            </div>

            {result.max_essay_score > 0 && (
              <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                تم تسجيل إجاباتك بنجاح. الأسئلة المقالية ({result.max_essay_score} درجة) سيتم تصحيحها من المعلم.
              </p>
            )}

            {result.weak_topics && result.weak_topics.length > 0 && (
              <div className="text-right bg-rose-50/70 border border-rose-200 rounded-xl p-3 text-xs text-rose-900">
                <strong>نقاط تحتاج مراجعة: </strong>
                {result.weak_topics.join(' • ')}
              </div>
            )}
          </div>

          {result.show_answers && result.review.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
              <h2 className="font-black text-base text-[#1E3A8A]">مراجعة الإجابات</h2>
              {result.review.map((r, i) => (
                <div
                  key={r.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    r.isCorrect ? 'bg-emerald-50/60 border-emerald-200' : 'bg-rose-50/60 border-rose-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 font-bold text-slate-900">
                    <span>
                      {i + 1}. {r.text}
                    </span>
                    {r.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    )}
                  </div>
                  <div className="text-slate-700">
                    الإجابة الصحيحة:{' '}
                    <strong className="text-emerald-800">
                      {r.options[r.correctIndex] ?? '—'}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-[#10B981]" />
            </div>
            <div>
              <h1 className="font-black text-base sm:text-lg text-[#1E3A8A]">{exam.title}</h1>
              <p className="text-xs font-bold text-slate-500">
                {[exam.teacher_name, exam.subject, exam.grade_level].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>

          {started && timeLeftSec !== null && (
            <div className={`px-4 py-2 rounded-xl font-mono font-black text-sm flex items-center gap-1.5 ${
              timeLeftSec < 60 ? 'bg-rose-100 text-rose-700' : 'bg-blue-50 text-[#1E3A8A]'
            }`}>
              <Clock className="w-4 h-4" />
              <span>{formatTime(timeLeftSec)}</span>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs font-bold">
            {error}
          </div>
        )}

        {!started ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!studentName.trim() && !studentCode.trim()) {
                setError('يرجى كتابة اسمك أو كود الطالب لبدء الامتحان.');
                return;
              }
              setError('');
              setStarted(true);
              if (exam.time_limit > 0) setTimeLeftSec(exam.time_limit * 60);
            }}
            className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4"
          >
            <h2 className="font-black text-base text-[#1E3A8A]">بيانات الطالب قبل بدء الامتحان</h2>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                اسم الطالب ثلاثي (أو أدخل الكود بالأسفل) *
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="مثال: أحمد محمد علي"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  كود الطالب (إن وجد)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="NR-1001"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  رقم ولي الأمر (اختياري)
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="010..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            </div>

            {exam.time_limit > 0 && (
              <div className="text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1E3A8A]" />
                <span>مدة الامتحان: {exam.time_limit} دقيقة</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-sm cursor-pointer"
            >
              ابدأ الامتحان الآن
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {exam.objectiveQuestions.map((q) => {
              const optLabels = ['أ', 'ب', 'ج', 'د'];
              return (
                <div
                  key={q.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3"
                >
                  <div className="font-bold text-sm text-slate-900 leading-relaxed">
                    <span className="ml-1.5 font-black text-[#1E3A8A]">{q.displayNumber}.</span>
                    {q.text}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, idx) => {
                      const selected = answers[q.id] === idx;
                      return (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                          className={`text-right px-3.5 py-2.5 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
                            selected
                              ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                              : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <strong className="ml-1.5">({optLabels[idx] || idx + 1})</strong>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {exam.essayQuestions.map((eq) => (
              <div
                key={eq.id}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-sm text-slate-900">
                    <span className="ml-1.5 font-black text-[#1E3A8A]">{eq.displayNumber}.</span>
                    {eq.text}
                  </div>
                  <span className="text-[11px] font-black text-[#1E3A8A] bg-blue-50 px-2 py-0.5 rounded shrink-0">
                    {eq.points} درجات
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={essayAnswers[eq.id] || ''}
                  onChange={(e) =>
                    setEssayAnswers((prev) => ({ ...prev, [eq.id]: e.target.value }))
                  }
                  placeholder="اكتب إجابتك هنا..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            ))}

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              className="w-full py-4 rounded-2xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'جاري التسليم والتصحيح...' : 'تسليم الامتحان وإظهار النتيجة'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}