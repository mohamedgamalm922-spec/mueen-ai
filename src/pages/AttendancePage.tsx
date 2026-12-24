import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Users,
  Calendar,
  X,
} from 'lucide-react';
import type {
  Center,
  Student,
  Session,
  AttendanceLog,
  AttendanceStatus,
  EngagementLevel,
} from '../types';
import {
  fetchStudents,
  fetchSessions,
  createSession,
  fetchAttendanceBySession,
  upsertAttendanceLog,
  bulkMarkAttendance,
} from '../services/mueenApi';

interface AttendancePageProps {
  teacherId: string;
  center?: Center | null;
  onBack?: () => void;
}

const QUICK_NOTES = [
  'ممتاز ومشارك في الحصة',
  'لم يحضر الواجب',
  'تشتت أثناء الشرح',
  'حديث جانبي يحتاج تنبيه',
  'تحسن ملحوظ اليوم',
];

function formatWhatsAppPhone(phone: string) {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return `20${digits}`;
}

export default function AttendancePage({
  teacherId,
  center,
  onBack,
}: AttendancePageProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [logsMap, setLogsMap] = useState<Record<string, AttendanceLog>>({});

  const [loading, setLoading] = useState(true);
  const [savingAll, setSavingAll] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // إنشاء حصة جديدة
  const [showNewSession, setShowNewSession] = useState(false);
  const [newGroup, setNewGroup] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  // التحضير السريع بالكود والبحث
  const [codeInput, setCodeInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [noteStudent, setNoteStudent] = useState<Student | null>(null);
  const [customNote, setCustomNote] = useState('');

  const centerId = center?.id || null;
  const centerLabel = center?.name || 'مُعِين';

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  useEffect(() => {
    if (!teacherId) return;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const [studentsData, sessionsData] = await Promise.all([
          fetchStudents(teacherId, centerId),
          fetchSessions(teacherId, centerId),
        ]);
        setStudents(studentsData);
        setSessions(sessionsData);
        if (sessionsData.length > 0) {
          setActiveSession(sessionsData[0]);
        }
      } catch (err: any) {
        setError(err?.message || 'تعذر تحميل بيانات الحصص والطلاب.');
      } finally {
        setLoading(false);
      }
    })();
  }, [teacherId, centerId]);

  useEffect(() => {
    if (!activeSession) {
      setLogsMap({});
      return;
    }
    (async () => {
      try {
        const data = await fetchAttendanceBySession(activeSession.id);
        const map: Record<string, AttendanceLog> = {};
        data.forEach((l) => {
          map[l.student_id] = l;
        });
        setLogsMap(map);
      } catch (err: any) {
        setError(err?.message || 'تعذر تحميل سجل حضور هذه الحصة.');
      }
    })();
  }, [activeSession?.id]);

  const groups = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.group_name?.trim()) set.add(s.group_name.trim());
    });
    return Array.from(set);
  }, [students]);

  // الطلاب التابعون لمجموعة الحصة الحالية
  const sessionStudents = useMemo(() => {
    const groupFilter = activeSession?.group_name?.trim();
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchGroup =
        !groupFilter ||
        groupFilter === 'all' ||
        (s.group_name || '').trim() === groupFilter;
      const matchSearch =
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.student_code.toLowerCase().includes(q);
      return matchGroup && matchSearch;
    });
  }, [students, activeSession?.group_name, searchTerm]);

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    sessionStudents.forEach((s) => {
      const status = logsMap[s.id]?.status;
      if (status === 'present') present++;
      else if (status === 'absent') absent++;
      else if (status === 'late') late++;
    });
    return { total: sessionStudents.length, present, absent, late };
  }, [sessionStudents, logsMap]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      const created = await createSession({
        teacher_id: teacherId,
        center_id: centerId,
        group_name: newGroup.trim() || 'all',
        title: newTitle.trim(),
        session_date: newDate,
      });
      if (created) {
        setSessions((prev) => [created, ...prev]);
        setActiveSession(created);
        setShowNewSession(false);
        setNewTitle('');
        showToast('تم إنشاء الحصة بنجاح');
      }
    } catch (err: any) {
      setError(err?.message || 'تعذر إنشاء الحصة.');
    }
  };

  const updateStudentLog = async (
    student: Student,
    patch: Partial<{
      status: AttendanceStatus;
      engagement: EngagementLevel;
      behavior_note: string;
    }>
  ) => {
    if (!activeSession) return;
    const current = logsMap[student.id];
    const nextPayload = {
      session_id: activeSession.id,
      student_id: student.id,
      center_id: centerId,
      status: (patch.status ?? current?.status ?? 'present') as AttendanceStatus,
      engagement: (patch.engagement ??
        current?.engagement ??
        'normal') as EngagementLevel,
      behavior_note: patch.behavior_note ?? current?.behavior_note ?? '',
    };

    // تحديث فوري للواجهة (Optimistic UI)
    setLogsMap((prev) => ({ ...prev, [student.id]: nextPayload }));

    try {
      await upsertAttendanceLog(nextPayload);
    } catch (err: any) {
      setError(err?.message || 'تعذر حفظ حالة الطالب.');
    }
  };

  const handleBulkMarkPresent = async () => {
    if (!activeSession || sessionStudents.length === 0) return;
    try {
      setSavingAll(true);
      const payloads = sessionStudents.map((s) => ({
        session_id: activeSession.id,
        student_id: s.id,
        center_id: centerId,
        status: (logsMap[s.id]?.status ?? 'present') as AttendanceStatus,
        engagement: (logsMap[s.id]?.engagement ?? 'normal') as EngagementLevel,
        behavior_note: logsMap[s.id]?.behavior_note ?? '',
      }));
      await bulkMarkAttendance(payloads);
      const nextMap = { ...logsMap };
      payloads.forEach((p) => {
        nextMap[p.student_id] = p;
      });
      setLogsMap(nextMap);
      showToast('تم تحضير جميع الطلاب كـ حاضر');
    } catch (err: any) {
      setError(err?.message || 'تعذر التحضير الجماعي.');
    } finally {
      setSavingAll(false);
    }
  };

  const handleQuickCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !codeInput.trim()) return;
    const needle = codeInput.trim().toLowerCase();
    const student = sessionStudents.find(
      (s) =>
        s.student_code.toLowerCase() === needle ||
        s.student_code.toLowerCase().endsWith(`-${needle}`) ||
        s.student_code.toLowerCase().endsWith(needle)
    );

    if (!student) {
      setError(`لم يتم العثور على طالب بالكود "${codeInput.trim()}" في هذه المجموعة.`);
      return;
    }

    await updateStudentLog(student, { status: 'present' });
    setCodeInput('');
    setError('');
    showToast(`تم تسجيل حضور: ${student.full_name}`);
  };

  const handleOpenWhatsApp = (student: Student) => {
    const phone = formatWhatsAppPhone(student.parent_phone);
    if (!phone) {
      setError('لا يوجد رقم موبايل مسجل لولي الأمر.');
      return;
    }
    const log = logsMap[student.id];
    const statusText =
      log?.status === 'absent'
        ? 'غائب'
        : log?.status === 'late'
        ? 'متأخر'
        : 'حاضر';
    const engagementText =
      log?.engagement === 'excellent'
        ? 'ممتاز'
        : log?.engagement === 'weak'
        ? 'يحتاج متابعة'
        : 'عادي';
    const dateText = activeSession?.session_date || new Date().toISOString().slice(0, 10);

    const lines = [
      `ولي أمر الطالب/ة: ${student.full_name} (${student.student_code})`,
      `تحية طيبة من ${centerLabel}`,
      `تقرير حصة يوم ${dateText}${activeSession?.title ? ` — ${activeSession.title}` : ''}:`,
      `• الحالة: ${statusText}`,
      ...(log?.status !== 'absent' ? [`• التفاعل: ${engagementText}`] : []),
      ...(log?.behavior_note ? [`• ملاحظة المدرس: ${log.behavior_note}`] : []),
    ];

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSaveNoteModal = async () => {
    if (!noteStudent) return;
    await updateStudentLog(noteStudent, { behavior_note: customNote.trim() });
    setNoteStudent(null);
    setCustomNote('');
    showToast('تم حفظ الملاحظة');
  };

  return (
    <div dir="rtl" className="min-h-screen bg-neutral-50 text-neutral-900 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* الهيدر */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-neutral-200 rounded-xl p-4">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                onClick={onBack}
                className="px-3 py-1.5 text-sm border border-neutral-300 rounded-lg hover:bg-neutral-100 transition"
              >
                رجوع
              </button>
            )}
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                تسجيل الحضور والسلوك
              </h1>
              <p className="text-xs text-neutral-500 mt-0.5">
                {centerLabel} • نظام الاستثناءات السريع وإشعار ولي الأمر
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowNewSession((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-800 transition"
          >
            <Plus className="w-4 h-4" />
            حصة جديدة
          </button>
        </div>

        {/* التنبيهات */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-5 left-5 z-50 bg-neutral-900 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg">
            {toast}
          </div>
        )}

        {/* نموذج إنشاء حصة جديدة */}
        {showNewSession && (
          <form
            onSubmit={handleCreateSession}
            className="bg-white border border-neutral-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                المجموعة
              </label>
              <select
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value)}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-neutral-900"
              >
                <option value="">كل الطلاب</option>
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                عنوان الحصة (اختياري)
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثال: مراجعة الفصل الأول"
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                تاريخ الحصة
              </label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
              />
            </div>

            <div className="sm:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewSession(false)}
                className="px-4 py-2 text-sm border border-neutral-300 rounded-lg hover:bg-neutral-100"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm bg-neutral-900 text-white rounded-lg hover:bg-neutral-800"
              >
                بدء الحصة
              </button>
            </div>
          </form>
        )}

        {/* اختيار الحصة + الإحصائيات + التحضير الجماعي */}
        <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
            <div className="flex-1">
              <label className="block text-xs text-neutral-500 mb-1">
                الحصة النشطة
              </label>
              <select
                value={activeSession?.id || ''}
                onChange={(e) => {
                  const found = sessions.find((s) => s.id === e.target.value) || null;
                  setActiveSession(found);
                }}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-neutral-900"
              >
                {sessions.length === 0 && <option value="">لا توجد حصص بعد</option>}
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.session_date} — {s.group_name === 'all' ? 'كل الطلاب' : s.group_name}
                    {s.title ? ` (${s.title})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-4 md:pt-0">
              <span className="px-3 py-1.5 rounded-lg bg-neutral-100 text-xs font-medium inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> الإجمالي: {stats.total}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-green-50 text-green-700 text-xs font-medium">
                حاضر: {stats.present}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-medium">
                غائب: {stats.absent}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-xs font-medium">
                متأخر: {stats.late}
              </span>
            </div>
          </div>

          {activeSession && (
            <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-neutral-100">
              <form onSubmit={handleQuickCodeSubmit} className="flex gap-2 flex-1">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="ادخل كود الطالب أو آخر رقم (مثال: 1001) واضغط Enter..."
                  className="flex-1 border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-neutral-900 text-white rounded-lg text-sm hover:bg-neutral-800 whitespace-nowrap"
                >
                  تحضير بالكود
                </button>
              </form>

              <button
                onClick={handleBulkMarkPresent}
                disabled={savingAll || sessionStudents.length === 0}
                className="px-4 py-2 border border-neutral-900 text-neutral-900 rounded-lg text-sm font-medium hover:bg-neutral-900 hover:text-white transition disabled:opacity-50 whitespace-nowrap"
              >
                {savingAll ? 'جاري التحضير...' : 'تحضير الكل كـ حاضر'}
              </button>
            </div>
          )}
        </div>

        {/* البحث داخل الحصة */}
        {activeSession && (
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="فلترة الطلاب بالاسم أو الكود..."
              className="w-full bg-white border border-neutral-200 rounded-xl pr-9 pl-3 py-2.5 text-sm focus:outline-none focus:border-neutral-900"
            />
          </div>
        )}

        {/* قائمة الطلاب */}
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-neutral-500">
              جاري تحميل البيانات...
            </div>
          ) : !activeSession ? (
            <div className="p-8 text-center text-sm text-neutral-500 space-y-2">
              <p>مفيش حصة نشطة حالياً. اضغط على «حصة جديدة» عشان تبدأ تسجل الحضور.</p>
            </div>
          ) : sessionStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-500">
              لا يوجد طلاب في هذه المجموعة.
            </div>
          ) : (
            <div className="divide-y divide-neutral-200">
              {sessionStudents.map((student) => {
                const log = logsMap[student.id];
                const status = log?.status;
                const engagement = log?.engagement || 'normal';

                return (
                  <div
                    key={student.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 hover:bg-neutral-50"
                  >
                    {/* بيانات الطالب */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs bg-neutral-100 px-2 py-0.5 rounded font-semibold">
                          {student.student_code}
                        </span>
                        <span className="font-semibold text-sm">
                          {student.full_name}
                        </span>
                        {log?.behavior_note && (
                          <span className="text-xs bg-neutral-100 text-neutral-700 px-2 py-0.5 rounded-full">
                            {log.behavior_note}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* أزرار الحالة والتفاعل والملاحظة والواتساب */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* الحالة */}
                      <div className="inline-flex rounded-lg border border-neutral-200 overflow-hidden text-xs">
                        <button
                          onClick={() => updateStudentLog(student, { status: 'present' })}
                          className={`px-2.5 py-1.5 inline-flex items-center gap-1 transition ${
                            status === 'present'
                              ? 'bg-green-600 text-white'
                              : 'bg-white text-neutral-700 hover:bg-neutral-100'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> حاضر
                        </button>
                        <button
                          onClick={() => updateStudentLog(student, { status: 'late' })}
                          className={`px-2.5 py-1.5 inline-flex items-center gap-1 border-r border-neutral-200 transition ${
                            status === 'late'
                              ? 'bg-amber-500 text-white'
                              : 'bg-white text-neutral-700 hover:bg-neutral-100'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" /> متأخر
                        </button>
                        <button
                          onClick={() => updateStudentLog(student, { status: 'absent' })}
                          className={`px-2.5 py-1.5 inline-flex items-center gap-1 border-r border-neutral-200 transition ${
                            status === 'absent'
                              ? 'bg-red-600 text-white'
                              : 'bg-white text-neutral-700 hover:bg-neutral-100'
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5" /> غائب
                        </button>
                      </div>

                      {/* التفاعل */}
                      <select
                        value={engagement}
                        onChange={(e) =>
                          updateStudentLog(student, {
                            engagement: e.target.value as EngagementLevel,
                          })
                        }
                        className="border border-neutral-200 rounded-lg px-2 py-1.5 text-xs bg-white focus:outline-none focus:border-neutral-900"
                      >
                        <option value="excellent">تفاعل: ممتاز</option>
                        <option value="normal">تفاعل: عادي</option>
                        <option value="weak">تفاعل: ضعيف</option>
                      </select>

                      {/* ملاحظة */}
                      <button
                        onClick={() => {
                          setNoteStudent(student);
                          setCustomNote(log?.behavior_note || '');
                        }}
                        className="px-2.5 py-1.5 text-xs border border-neutral-300 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        ملاحظة
                      </button>

                      {/* واتساب ولي الأمر */}
                      <button
                        onClick={() => handleOpenWhatsApp(student)}
                        className="px-2.5 py-1.5 text-xs bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 inline-flex items-center gap-1"
                        title="إرسال تقرير عبر واتساب لولي الأمر"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        واتساب
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* نافذة الملاحظات الجاهزة */}
      {noteStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">
                ملاحظة للطالب: {noteStudent.full_name}
              </h2>
              <button
                onClick={() => setNoteStudent(null)}
                className="p-1 rounded-lg hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_NOTES.map((note) => (
                <button
                  key={note}
                  type="button"
                  onClick={() => setCustomNote(note)}
                  className={`px-3 py-1.5 text-xs rounded-full border transition ${
                    customNote === note
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {note}
                </button>
              ))}
            </div>

            <textarea
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              rows={3}
              placeholder="أو اكتب ملاحظة مخصصة لولي الأمر..."
              className="w-full border border-neutral-300 rounded-lg p-3 text-sm focus:outline-none focus:border-neutral-900"
            />

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setNoteStudent(null)}
                className="px-4 py-2 text-sm border border-neutral-300 rounded-lg hover:bg-neutral-100"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveNoteModal}
                className="px-5 py-2 text-sm bg-neutral-900 text-white rounded-lg hover:bg-neutral-800"
              >
                حفظ الملاحظة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}