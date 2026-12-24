import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Plus,
  Search,
  Trash2,
  Shuffle,
  Printer,
  CheckSquare,
  Square,
  X,
  KeyRound,
  AlertCircle,
} from 'lucide-react';
import type {
  Center,
  QuestionBankItem,
  BankQuestionType,
  DifficultyLevel,
} from '../types';
import {
  fetchQuestionBank,
  saveQuestionsToBank,
  deleteQuestionFromBank,
} from '../services/mueenApi';

interface QuestionBankPageProps {
  teacherId: string;
  center?: Center | null;
  onBack?: () => void;
}

type VariantLetter = 'أ' | 'ب' | 'ج';

interface ShuffledQuestion extends QuestionBankItem {
  displayOptions?: string[];
  displayAnswerIndex?: number;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildExamVariant(items: QuestionBankItem[]): ShuffledQuestion[] {
  return shuffleArray(items).map((item) => {
    if (item.q_type === 'mcq' && item.options && item.options.length > 0) {
      const correctText = (item.correct_answer || '').trim();
      const shuffledOptions = shuffleArray(item.options);
      const ansIdx = shuffledOptions.findIndex(
        (opt) => opt.trim() === correctText
      );
      return {
        ...item,
        displayOptions: shuffledOptions,
        displayAnswerIndex: ansIdx >= 0 ? ansIdx : undefined,
      };
    }
    return { ...item };
  });
}

const OPTION_LABELS = ['أ', 'ب', 'ج', 'د', 'هـ'];

const TYPE_LABELS: Record<BankQuestionType, string> = {
  mcq: 'اختيار من متعدد',
  tf: 'صح أم خطأ',
  essay: 'مقالي',
};

const DIFF_LABELS: Record<DifficultyLevel, string> = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'صعب',
};

export default function QuestionBankPage({
  teacherId,
  center,
  onBack,
}: QuestionBankPageProps) {
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // الفلاتر
  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<BankQuestionType | ''>('');
  const [diffFilter, setDiffFilter] = useState<DifficultyLevel | ''>('');

  // نموذج إضافة سؤال
  const [showAddForm, setShowAddForm] = useState(false);
  const [qSubject, setQSubject] = useState('');
  const [qGrade, setQGrade] = useState('');
  const [qTopic, setQTopic] = useState('');
  const [qType, setQType] = useState<BankQuestionType>('mcq');
  const [qDiff, setQDiff] = useState<DifficultyLevel>('medium');
  const [qText, setQText] = useState('');
  const [qOptions, setQOptions] = useState(['', '', '', '']);
  const [qCorrect, setQCorrect] = useState('');

  // التحديد وتوليد النماذج (أ، ب، ج) بدون AI
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [examTitle, setExamTitle] = useState('اختبار من بنك الأسئلة');
  const [variants, setVariants] = useState<Record<
    VariantLetter,
    ShuffledQuestion[]
  > | null>(null);
  const [activeVariant, setActiveVariant] = useState<VariantLetter | 'key'>('أ');

  const centerId = center?.id || null;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const loadBank = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchQuestionBank({
        teacherId,
        centerId,
        subject: subjectFilter || undefined,
        gradeLevel: gradeFilter || undefined,
        qType: typeFilter || undefined,
        difficulty: diffFilter || undefined,
      });
      setQuestions(data);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل بنك الأسئلة.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (teacherId) loadBank();
  }, [teacherId, centerId, subjectFilter, gradeFilter, typeFilter, diffFilter]);

  const subjects = useMemo(() => {
    const s = new Set<string>();
    questions.forEach((q) => q.subject?.trim() && s.add(q.subject.trim()));
    return Array.from(s);
  }, [questions]);

  const grades = useMemo(() => {
    const g = new Set<string>();
    questions.forEach((q) => q.grade_level?.trim() && g.add(q.grade_level.trim()));
    return Array.from(g);
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return questions.filter((q) => {
      if (!needle) return true;
      return (
        q.question_text.toLowerCase().includes(needle) ||
        (q.topic || '').toLowerCase().includes(needle) ||
        (q.subject || '').toLowerCase().includes(needle)
      );
    });
  }, [questions, searchTerm]);

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText.trim() || !qSubject.trim()) {
      setError('برجاء إدخال المادة ونص السؤال.');
      return;
    }

    const cleanOptions =
      qType === 'mcq' ? qOptions.map((o) => o.trim()).filter(Boolean) : [];

    if (qType === 'mcq' && cleanOptions.length < 2) {
      setError('برجاء إدخال اختيارين على الأقل لسؤال الاختيار من متعدد.');
      return;
    }

    const finalCorrect =
      qType === 'mcq'
        ? qCorrect || cleanOptions[0]
        : qType === 'tf'
        ? qCorrect || 'صح'
        : qCorrect.trim();

    try {
      setSaving(true);
      setError('');
      const saved = await saveQuestionsToBank([
        {
          center_id: centerId,
          teacher_id: teacherId,
          subject: qSubject.trim(),
          grade_level: qGrade.trim(),
          topic: qTopic.trim(),
          q_type: qType,
          difficulty: qDiff,
          question_text: qText.trim(),
          options: cleanOptions,
          correct_answer: finalCorrect,
          is_shared_in_center: Boolean(centerId),
        },
      ]);

      if (saved.length > 0) {
        setQuestions((prev) => [...saved, ...prev]);
        setQText('');
        setQTopic('');
        setQOptions(['', '', '', '']);
        setQCorrect('');
        setShowAddForm(false);
        showToast('تمت إضافة السؤال إلى البنك');
      }
    } catch (err: any) {
      setError(err?.message || 'تعذر حفظ السؤال.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا السؤال؟')) return;
    try {
      await deleteQuestionFromBank(id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      setSelectedIds((prev) => prev.filter((sid) => sid !== id));
      showToast('تم حذف السؤال');
    } catch (err: any) {
      setError(err?.message || 'تعذر حذف السؤال.');
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredQuestions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredQuestions.map((q) => q.id));
    }
  };

  const handleGenerateVariants = () => {
    const picked = questions.filter((q) => selectedIds.includes(q.id));
    if (picked.length === 0) {
      setError('اختر سؤالاً واحداً على الأقل لتوليد النماذج.');
      return;
    }
    setVariants({
      أ: buildExamVariant(picked),
      ب: buildExamVariant(picked),
      ج: buildExamVariant(picked),
    });
    setActiveVariant('أ');
    setError('');
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-[#0F172A] p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* الهيدر */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 print:hidden">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                رجوع
              </button>
            )}
            <div>
              <h1 className="text-xl font-black text-[#1E3A8A] flex items-center gap-2">
                <BookMarked className="w-5 h-5 text-[#10B981]" />
                بنك الأسئلة وتوليد النماذج (بدون AI)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                إجمالي الأسئلة: {questions.length} • المحدد: {selectedIds.length}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleGenerateVariants}
              disabled={selectedIds.length === 0}
              className="inline-flex items-center gap-2 bg-[#10B981] hover:bg-emerald-500 text-slate-950 px-4 py-2 rounded-lg text-sm font-black disabled:opacity-50 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              توليد نماذج (أ، ب، ج)
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-2 bg-[#1E3A8A] hover:bg-blue-900 text-white px-4 py-2 rounded-lg text-sm font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showAddForm ? 'إغلاق' : 'سؤال جديد'}
            </button>
          </div>
        </div>

        {/* التنبيهات */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg px-4 py-3 flex items-center justify-between print:hidden">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button type="button" onClick={() => setError('')}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-5 left-5 z-50 bg-slate-900 text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-lg print:hidden">
            {toast}
          </div>
        )}

        {/* نموذج إضافة سؤال جديد */}
        {showAddForm && (
          <form
            onSubmit={handleAddQuestion}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 print:hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  المادة *
                </label>
                <input
                  type="text"
                  value={qSubject}
                  onChange={(e) => setQSubject(e.target.value)}
                  placeholder="مثال: الفيزياء"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  الصف الدراسي
                </label>
                <input
                  type="text"
                  value={qGrade}
                  onChange={(e) => setQGrade(e.target.value)}
                  placeholder="مثال: الثالث الثانوي"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  نوع السؤال
                </label>
                <select
                  value={qType}
                  onChange={(e) => {
                    const nextType = e.target.value as BankQuestionType;
                    setQType(nextType);
                    setQCorrect(nextType === 'tf' ? 'صح' : '');
                  }}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="mcq">اختيار من متعدد</option>
                  <option value="tf">صح أم خطأ</option>
                  <option value="essay">مقالي</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  الصعوبة
                </label>
                <select
                  value={qDiff}
                  onChange={(e) => setQDiff(e.target.value as DifficultyLevel)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="easy">سهل</option>
                  <option value="medium">متوسط</option>
                  <option value="hard">صعب</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                نص السؤال *
              </label>
              <textarea
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                rows={2}
                placeholder="اكتب نص السؤال هنا..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                required
              />
            </div>

            {qType === 'mcq' && (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {qOptions.map((opt, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const copy = [...qOptions];
                        copy[idx] = e.target.value;
                        setQOptions(copy);
                      }}
                      placeholder={`الاختيار ${OPTION_LABELS[idx]}`}
                      className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    />
                  ))}
                </div>
                <select
                  value={qCorrect}
                  onChange={(e) => setQCorrect(e.target.value)}
                  className="w-full sm:w-1/2 border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="">اختر الإجابة الصحيحة...</option>
                  {qOptions
                    .map((o) => o.trim())
                    .filter(Boolean)
                    .map((o, idx) => (
                      <option key={idx} value={o}>
                        {o}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {qType === 'tf' && (
              <div className="flex gap-3">
                {['صح', 'خطأ'].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setQCorrect(val)}
                    className={`px-4 py-2 rounded-lg text-sm font-bold border cursor-pointer ${
                      qCorrect === val
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            )}

            {qType === 'essay' && (
              <input
                type="text"
                value={qCorrect}
                onChange={(e) => setQCorrect(e.target.value)}
                placeholder="الإجابة النموذجية (اختياري)"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
              />
            )}

            <div className="flex items-center justify-between gap-3">
              <input
                type="text"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                placeholder="اسم الدرس / الجزئية (اختياري)"
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm flex-1 max-w-xs focus:border-[#1E3A8A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 bg-[#1E3A8A] hover:bg-blue-900 text-white rounded-lg text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ السؤال'}
              </button>
            </div>
          </form>
        )}

        {/* شريط البحث والفلترة */}
        <div className="bg-white border border-slate-200 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 print:hidden">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث في نص السؤال أو الدرس..."
              className="w-full border border-slate-300 rounded-lg pr-9 pl-3 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-2.5 py-2 text-sm bg-white"
          >
            <option value="">كل المواد</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as BankQuestionType | '')}
            className="border border-slate-300 rounded-lg px-2.5 py-2 text-sm bg-white"
          >
            <option value="">كل الأنواع</option>
            <option value="mcq">اختيار من متعدد</option>
            <option value="tf">صح أم خطأ</option>
            <option value="essay">مقالي</option>
          </select>
          <select
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value as DifficultyLevel | '')}
            className="border border-slate-300 rounded-lg px-2.5 py-2 text-sm bg-white"
          >
            <option value="">كل المستويات</option>
            <option value="easy">سهل</option>
            <option value="medium">متوسط</option>
            <option value="hard">صعب</option>
          </select>
        </div>

        {/* قائمة الأسئلة */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 text-[#1E3A8A] cursor-pointer"
            >
              {selectedIds.length > 0 &&
              selectedIds.length === filteredQuestions.length ? (
                <CheckSquare className="w-4 h-4 text-[#10B981]" />
              ) : (
                <Square className="w-4 h-4" />
              )}
              تحديد الكل ({filteredQuestions.length})
            </button>
            <input
              type="text"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="عنوان الامتحان عند التوليد"
              className="border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-normal bg-white w-48 sm:w-64"
            />
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              جاري تحميل بنك الأسئلة...
            </div>
          ) : filteredQuestions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              لا توجد أسئلة محفوظة مطابقة للفلتر الحالي.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredQuestions.map((q) => {
                const isSelected = selectedIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    className={`p-4 flex items-start justify-between gap-3 transition ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelect(q.id)}
                      className="mt-0.5 text-[#1E3A8A] shrink-0 cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-5 h-5 text-[#10B981]" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-400" />
                      )}
                    </button>

                    <div className="flex-1 space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span className="bg-[#1E3A8A]/10 text-[#1E3A8A] px-2 py-0.5 rounded">
                          {q.subject}
                        </span>
                        {q.grade_level && (
                          <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                            {q.grade_level}
                          </span>
                        )}
                        <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded">
                          {TYPE_LABELS[q.q_type]}
                        </span>
                        <span className="border border-slate-200 text-slate-600 px-2 py-0.5 rounded">
                          {DIFF_LABELS[q.difficulty]}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        {q.question_text}
                      </p>
                      {q.options && q.options.length > 0 && (
                        <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                          {q.options.map((opt, idx) => (
                            <span
                              key={idx}
                              className={`px-2 py-0.5 rounded border ${
                                opt.trim() === (q.correct_answer || '').trim()
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-bold'
                                  : 'border-slate-200'
                              }`}
                            >
                              {OPTION_LABELS[idx]}) {opt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(q.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0"
                      title="حذف السؤال"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* معاينة وطباعة النماذج المولّدة (أ، ب، ج) + مفتاح التصحيح */}
        {variants && (
          <div className="bg-white border-2 border-[#1E3A8A] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
              <div className="flex flex-wrap gap-1.5">
                {(['أ', 'ب', 'ج'] as VariantLetter[]).map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => setActiveVariant(letter)}
                    className={`px-4 py-1.5 rounded-lg text-sm font-black cursor-pointer ${
                      activeVariant === letter
                        ? 'bg-[#1E3A8A] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    نموذج ({letter})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveVariant('key')}
                  className={`px-4 py-1.5 rounded-lg text-sm font-black inline-flex items-center gap-1.5 cursor-pointer ${
                    activeVariant === 'key'
                      ? 'bg-[#10B981] text-slate-950'
                      : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <KeyRound className="w-4 h-4" />
                  مفتاح التصحيح
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-[#1E3A8A] text-white px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#10B981]" />
                  طباعة النموذج
                </button>
                <button
                  type="button"
                  onClick={() => setVariants(null)}
                  className="p-1.5 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activeVariant !== 'key' ? (
              <div className="space-y-4">
                <div className="text-center border-b border-slate-200 pb-3">
                  <div className="text-xs font-bold text-slate-500">
                    {center?.name || 'منصة مُعِين'}
                  </div>
                  <h2 className="text-lg font-black text-[#1E3A8A]">
                    {examTitle} — نموذج ({activeVariant})
                  </h2>
                </div>
                <ol className="space-y-4 list-decimal list-inside">
                  {variants[activeVariant].map((q, idx) => (
                    <li key={`${q.id}-${idx}`} className="text-sm space-y-2">
                      <span className="font-bold">{q.question_text}</span>
                      {q.q_type === 'mcq' && q.displayOptions && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-5 text-xs text-slate-700">
                          {q.displayOptions.map((opt, oi) => (
                            <div key={oi}>
                              {OPTION_LABELS[oi]}) {opt}
                            </div>
                          ))}
                        </div>
                      )}
                      {q.q_type === 'tf' && (
                        <div className="pr-5 text-xs text-slate-600">
                          ( &nbsp; ) صح &nbsp;&nbsp;&nbsp; ( &nbsp; ) خطأ
                        </div>
                      )}
                      {q.q_type === 'essay' && (
                        <div className="pr-5 pt-4 border-b border-dashed border-slate-300" />
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-lg font-black text-[#1E3A8A] text-center border-b border-slate-200 pb-2">
                  مفتاح التصحيح — {examTitle}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(['أ', 'ب', 'ج'] as VariantLetter[]).map((letter) => (
                    <div
                      key={letter}
                      className="border border-slate-200 rounded-xl p-3 space-y-2"
                    >
                      <div className="font-black text-center text-sm bg-slate-100 rounded-lg py-1">
                        نموذج ({letter})
                      </div>
                      <ol className="text-xs space-y-1 list-decimal list-inside">
                        {variants[letter].map((q, i) => (
                          <li key={i}>
                            <span className="font-bold text-emerald-800">
                              {q.q_type === 'mcq' && q.displayAnswerIndex !== undefined
                                ? `${OPTION_LABELS[q.displayAnswerIndex]}) ${q.correct_answer}`
                                : q.correct_answer || 'تقديري'}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}