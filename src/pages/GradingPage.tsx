import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Crown,
  FileSpreadsheet,
  Keyboard,
  Lock,
  QrCode,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  downloadStudentsTemplateExcel,
  ImportedStudentRecord,
  parseStudentsFromExcel
} from '../lib/exporters';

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
  const isPro = plan !== 'free';
  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0] || null;

  const rosterStorageKey = `mueen_student_roster_${teacher?.id || 'default'}`;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownWrapperRef = useRef<HTMLDivElement | null>(null);

  const [modelLetter, setModelLetter] = useState('أ');
  const [studentName, setStudentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [essayScoreInput, setEssayScoreInput] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);

  // قائمة الطلاب المستوردة من Excel (محفوظة للمعلم)
  const [studentRoster, setStudentRoster] = useState<ImportedStudentRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`mueen_student_roster_${teacher?.id || 'default'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(rosterStorageKey);
      setStudentRoster(saved ? JSON.parse(saved) : []);
    } catch {
      setStudentRoster([]);
    }
  }, [rosterStorageKey]);

  // إغلاق قائمة الطلاب المنسدلة عند الضغط خارجها
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownWrapperRef.current &&
        !dropdownWrapperRef.current.contains(e.target as Node)
      ) {
        setShowStudentDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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

  const examSubmissions = useMemo(
    () => (currentExam ? submissions.filter((s) => s.examId === currentExam.id) : []),
    [currentExam, submissions]
  );

  const gradedStudentNames = useMemo(
    () => new Set(examSubmissions.map((s) => s.studentName.trim())),
    [examSubmissions]
  );

  const filteredRoster = useMemo(() => {
    if (!isPro || studentRoster.length === 0) return [];
    const q = studentName.trim().toLowerCase();
    if (!q) return studentRoster;
    return studentRoster.filter(
      (st) =>
        st.name.toLowerCase().includes(q) ||
        (st.parentPhone && st.parentPhone.includes(q))
    );
  }, [isPro, studentRoster, studentName]);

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

  const handleTriggerImportExcel = () => {
    if (!isPro) {
      const msg =
        'استيراد قائمة الطلاب وأرقام أولياء الأمور من Excel متاح في الباقة الشهرية وباقة الترم (Pro).';
      showToast(msg, 'error');
      onUpgradeRequest(msg);
      return;
    }
    fileInputRef.current?.click();
  };

  const handleExcelFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const imported = await parseStudentsFromExcel(file);
      if (imported.length === 0) {
        showToast(
          'لم يتم العثور على بيانات طلاب صالحة. تأكد من وجود عمود (اسم الطالب) وعمود (رقم ولي الأمر).',
          'error'
        );
        return;
      }

      // دمج القائمة الجديدة مع القائمة المحفوظة وتحديث الأرقام دون تكرار الأسماء
      const mergedMap = new Map<string, ImportedStudentRecord>();
      studentRoster.forEach((st) => mergedMap.set(st.name, st));
      imported.forEach((st) => {
        const existing = mergedMap.get(st.name);
        mergedMap.set(st.name, {
          name: st.name,
          parentPhone: st.parentPhone || existing?.parentPhone || ''
        });
      });

      const updatedRoster = Array.from(mergedMap.values());
      setStudentRoster(updatedRoster);
      localStorage.setItem(rosterStorageKey, JSON.stringify(updatedRoster));
      showToast(`تم استيراد ${imported.length} طالب بنجاح! اكتب أول حرف من اسم الطالب للاختيار الفوري.`);
      setShowStudentDropdown(true);
    } catch {
      showToast('تعذر قراءة ملف Excel. تأكد أن الملف بصيغة .xlsx أو .xls أو .csv.', 'error');
    }
  };

  const handleClearRoster = () => {
    setStudentRoster([]);
    localStorage.removeItem(rosterStorageKey);
    showToast('تم مسح قائمة الطلاب المحفوظة.');
  };

  const handlePickStudentFromRoster = (student: ImportedStudentRecord) => {
    setStudentName(student.name);
    setParentPhone(student.parentPhone || '');
    setShowStudentDropdown(false);
  };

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
      liveObjectiveScore += q.points || 1;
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
        // حفظ الطالب الجديد تلقائياً في القائمة للمشتركين في Pro لسهولة استخدامه في الامتحانات القادمة
        if (isPro) {
          const trimmedName = studentName.trim();
          const trimmedPhone = parentPhone.trim();
          const exists = studentRoster.some((st) => st.name === trimmedName);
          if (!exists) {
            const nextRoster = [
              ...studentRoster,
              { name: trimmedName, parentPhone: trimmedPhone }
            ];
            setStudentRoster(nextRoster);
            localStorage.setItem(rosterStorageKey, JSON.stringify(nextRoster));
          }
        }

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
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-extrabold bg-white"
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

        {/* شريط استيراد قائمة الطلاب من Excel (ميزة Pro) */}
        <div className="bg-gradient-to-l from-emerald-50/90 via-white to-blue-50/70 rounded-2xl p-4 border border-emerald-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1E3A8A] text-amber-300 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-xs sm:text-sm text-[#1E3A8A]">
                  قاعدة بيانات طلاب المعلم (تعبئة تلقائية)
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-black text-[10px]">
                  <Crown className="w-3 h-3 text-amber-600" />
                  <span>PRO</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isPro && studentRoster.length > 0 ? (
                  <>
                    تم تحميل <strong className="text-emerald-800">{studentRoster.length}</strong>{' '}
                    طالب — ابدأ بكتابة اسم الطالب بالأسفل ليظهر رقمه تلقائياً.
                  </>
                ) : (
                  'ارفع ملف Excel بأسماء طلابك وأرقام أولياء أمورهم مرة واحدة لتختارهم بضغطة زر.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelFileSelected}
              className="hidden"
            />

            <button
              type="button"
              onClick={handleTriggerImportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs shadow-2xs cursor-pointer transition-colors"
            >
              {!isPro ? <Lock className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
              <span>استيراد طلاب من Excel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isPro) {
                  handleTriggerImportExcel();
                  return;
                }
                downloadStudentsTemplateExcel();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-[#1E3A8A] border border-slate-300 font-extrabold text-xs cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>نموذج Excel</span>
            </button>

            {isPro && studentRoster.length > 0 && (
              <button
                type="button"
                onClick={handleClearRoster}
                title="مسح القائمة المحفوظة"
                className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSaveStudentResult}
          className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-visible"
        >
          <div className="bg-slate-50 border-b border-slate-200 p-5 rounded-t-3xl grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div ref={dropdownWrapperRef} className="sm:col-span-5 relative">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-extrabold text-slate-700">
                  اسم الطالب *
                </label>
                {isPro && studentRoster.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowStudentDropdown((prev) => !prev)}
                    className="text-[11px] font-black text-[#1E3A8A] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>اختر من القائمة ({studentRoster.length})</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <input
                type="text"
                required
                autoComplete="off"
                value={studentName}
                onFocus={() => {
                  if (isPro && studentRoster.length > 0) setShowStudentDropdown(true);
                }}
                onChange={(e) => {
                  setStudentName(e.target.value);
                  if (isPro && studentRoster.length > 0) setShowStudentDropdown(true);
                }}
                placeholder={
                  isPro && studentRoster.length > 0
                    ? 'اكتب أول حرفين أو اختر من القائمة...'
                    : 'اكتب اسم الطالب ثلاثياً'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-white focus:border-[#1E3A8A] focus:outline-none"
              />

              {/* القائمة المنسدلة للإكمال التلقائي لطلاب المعلم */}
              {isPro && showStudentDropdown && filteredRoster.length > 0 && (
                <div className="absolute z-30 right-0 left-0 mt-1.5 max-h-60 overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl divide-y divide-slate-100">
                  {filteredRoster.slice(0, 40).map((st, index) => {
                    const alreadyGraded = gradedStudentNames.has(st.name);
                    return (
                      <button
                        type="button"
                        key={`${st.name}-${index}`}
                        onClick={() => handlePickStudentFromRoster(st)}
                        className="w-full px-3.5 py-2.5 text-right hover:bg-blue-50 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                            <span>{st.name}</span>
                            {alreadyGraded && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>تم رصده</span>
                              </span>
                            )}
                          </div>
                          {st.parentPhone && (
                            <div
                              dir="ltr"
                              className="text-[11px] font-mono text-slate-500 text-right"
                            >
                              {st.parentPhone}
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] font-black text-[#1E3A8A] shrink-0">
                          اختيار
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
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
                    key={q.id || qIdx}
                    className="p-3.5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:border-blue-300 transition-colors"
                  >
                    <div className="text-xs sm:text-sm font-bold text-slate-800">
                      <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">
                        {(q as any).displayNumber ?? qIdx + 1}.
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