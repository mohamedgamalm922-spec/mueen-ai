import React, { useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  BookOpen,
  Calendar,
  ArrowRight,
  AlertCircle,
  LogOut,
} from 'lucide-react';
import type { ParentReportResponse } from '../types';
import { fetchParentReport } from '../services/mueenApi';

interface ParentPortalPageProps {
  onBack?: () => void;
}

export default function ParentPortalPage({ onBack }: ParentPortalPageProps) {
  const [studentCode, setStudentCode] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<ParentReportResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'attendance' | 'exams'>('attendance');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentCode.trim() || !parentPhone.trim()) {
      setError('برجاء إدخال كود الطالب ورقم موبايل ولي الأمر.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await fetchParentReport(studentCode, parentPhone);
      if (!res.ok) {
        setError(res.error || 'تأكد من صحة كود الطالب ورقم الموبايل.');
        setReport(null);
      } else {
        setReport(res);
      }
    } catch (err: any) {
      setError(err?.message || 'حدث خطأ أثناء جلب التقرير.');
    } finally {
      setLoading(false);
    }
  };

  const summary = useMemo(() => {
    const list = report?.attendance || [];
    const total = list.length;
    const present = list.filter((i) => i.status === 'present').length;
    const late = list.filter((i) => i.status === 'late').length;
    const absent = list.filter((i) => i.status === 'absent').length;
    const excellent = list.filter((i) => i.engagement === 'excellent').length;
    const attendanceRate =
      total > 0 ? Math.round(((present + late) / total) * 100) : 0;

    return { total, present, late, absent, excellent, attendanceRate };
  }, [report]);

  const handleReset = () => {
    setReport(null);
    setError('');
    setActiveTab('attendance');
  };

  return (
    <div dir="rtl" className="min-h-screen bg-neutral-50 text-neutral-900 p-4 md:p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* الهيدر */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onBack && !report && (
              <button
                onClick={onBack}
                className="p-2 border border-neutral-200 bg-white rounded-lg hover:bg-neutral-100 transition"
                title="رجوع"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <div>
              <h1 className="text-xl font-bold">بوابة ولي الأمر</h1>
              <p className="text-xs text-neutral-500">
                متابعة الحضور والتفاعل ودرجات الامتحانات لحظة بلحظة
              </p>
            </div>
          </div>

          {report && (
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              بحث عن طالب آخر
            </button>
          )}
        </div>

        {/* شاشة الدخول (قبل عرض التقرير) */}
        {!report?.ok && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-4 shadow-sm"
          >
            <div className="text-center space-y-1 pb-2">
              <div className="w-12 h-12 rounded-xl bg-neutral-900 text-white flex items-center justify-center mx-auto mb-2">
                <BookOpen className="w-6 h-6" />
              </div>
              <h2 className="font-bold text-lg">عرض تقرير الطالب</h2>
              <p className="text-xs text-neutral-500">
                أدخل كود الطالب ورقم الموبايل المسجّل لدى السنتر بدون الحاجة لإنشاء حساب
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  كود الطالب
                </label>
                <input
                  type="text"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="مثال: NR-1001"
                  dir="ltr"
                  className="w-full border border-neutral-300 rounded-lg px-3.5 py-2.5 text-sm font-mono text-right focus:outline-none focus:border-neutral-900"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  رقم موبايل ولي الأمر
                </label>
                <input
                  type="tel"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="01xxxxxxxxx"
                  dir="ltr"
                  className="w-full border border-neutral-300 rounded-lg px-3.5 py-2.5 text-sm font-mono text-right focus:outline-none focus:border-neutral-900"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 bg-neutral-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-neutral-800 disabled:opacity-50 transition"
            >
              <Search className="w-4 h-4" />
              {loading ? 'جاري جلب التقرير...' : 'عرض التقرير'}
            </button>
          </form>
        )}

        {/* عرض التقرير */}
        {report?.ok && report.student && (
          <div className="space-y-4">
            {/* بطاقة بيانات الطالب */}
            <div className="bg-neutral-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="text-xs text-neutral-300 mb-1">ملف الطالب</div>
                <h2 className="text-xl font-bold">{report.student.full_name}</h2>
                <p className="text-xs text-neutral-300 mt-1">
                  {[report.student.grade_level, report.student.group_name]
                    .filter(Boolean)
                    .join(' • ') || 'طالب مسجّل'}
                </p>
              </div>
              <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-center">
                <div className="text-[10px] text-neutral-300">كود الطالب</div>
                <div className="font-mono font-bold text-lg tracking-wider">
                  {report.student.student_code}
                </div>
              </div>
            </div>

            {/* الإحصائيات السريعة */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white border border-neutral-200 rounded-xl p-3.5 text-center">
                <div className="text-xs text-neutral-500">نسبة الحضور</div>
                <div className="text-2xl font-bold mt-1">{summary.attendanceRate}%</div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-xl p-3.5 text-center">
                <div className="text-xs text-neutral-500">حضور / تأخير</div>
                <div className="text-2xl font-bold text-green-700 mt-1">
                  {summary.present + summary.late}
                </div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-xl p-3.5 text-center">
                <div className="text-xs text-neutral-500">مرات الغياب</div>
                <div className="text-2xl font-bold text-red-600 mt-1">
                  {summary.absent}
                </div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-xl p-3.5 text-center">
                <div className="text-xs text-neutral-500">تفاعل ممتاز</div>
                <div className="text-2xl font-bold text-neutral-900 mt-1">
                  {summary.excellent}
                </div>
              </div>
            </div>

            {/* التبويبات */}
            <div className="bg-white border border-neutral-200 rounded-xl p-1 inline-flex w-full sm:w-auto">
              <button
                onClick={() => setActiveTab('attendance')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-1.5 transition ${
                  activeTab === 'attendance'
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                <Calendar className="w-4 h-4" />
                الحضور والسلوك ({report.attendance?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('exams')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-1.5 transition ${
                  activeTab === 'exams'
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                <Award className="w-4 h-4" />
                الامتحانات ({report.exams?.length || 0})
              </button>
            </div>

            {/* تبويب الحضور والسلوك */}
            {activeTab === 'attendance' && (
              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                {!report.attendance || report.attendance.length === 0 ? (
                  <div className="p-8 text-center text-sm text-neutral-500">
                    لا توجد سجلات حضور مسجلة حتى الآن.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-200">
                    {report.attendance.map((item, idx) => (
                      <div
                        key={`${item.session_date}-${idx}`}
                        className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-semibold text-neutral-700">
                              {item.session_date}
                            </span>
                            {item.title && (
                              <span className="text-sm font-medium text-neutral-900">
                                — {item.title}
                              </span>
                            )}
                          </div>
                          {item.behavior_note && (
                            <p className="text-xs text-neutral-600 bg-neutral-100 inline-block px-2.5 py-1 rounded-md">
                              ملاحظة: {item.behavior_note}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          {item.status === 'present' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-50 text-green-700 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" /> حاضر
                            </span>
                          )}
                          {item.status === 'late' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-medium">
                              <Clock className="w-3.5 h-3.5" /> متأخر
                            </span>
                          )}
                          {item.status === 'absent' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 font-medium">
                              <XCircle className="w-3.5 h-3.5" /> غائب
                            </span>
                          )}

                          {item.status !== 'absent' && (
                            <span className="px-2.5 py-1 rounded-full border border-neutral-200 text-neutral-700">
                              {item.engagement === 'excellent'
                                ? 'تفاعل: ممتاز'
                                : item.engagement === 'weak'
                                ? 'تفاعل: يحتاج متابعة'
                                : 'تفاعل: عادي'}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* تبويب الامتحانات */}
            {activeTab === 'exams' && (
              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                {!report.exams || report.exams.length === 0 ? (
                  <div className="p-8 text-center text-sm text-neutral-500">
                    لا توجد درجات امتحانات مسجلة حتى الآن.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-200">
                    {report.exams.map((exam, idx) => {
                      const totalScore =
                        (exam.objective_score || 0) + (exam.essay_score || 0);
                      const maxTotal =
                        (exam.max_objective_score || 0) +
                        (exam.max_essay_score || 0);
                      const pct =
                        maxTotal > 0 ? Math.round((totalScore / maxTotal) * 100) : 0;

                      return (
                        <div
                          key={`${exam.submitted_at}-${idx}`}
                          className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="text-xs font-mono text-neutral-500">
                              {exam.submitted_at
                                ? new Date(exam.submitted_at).toLocaleDateString('ar-EG')
                                : '—'}
                            </div>
                            <div className="text-sm font-medium">
                              درجة الاختياري: {exam.objective_score} /{' '}
                              {exam.max_objective_score}
                              {exam.max_essay_score > 0 && (
                                <span className="text-neutral-500">
                                  {' '}
                                  • المقالي: {exam.essay_score} / {exam.max_essay_score}
                                </span>
                              )}
                            </div>
                            {exam.weak_topics && exam.weak_topics.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                <span className="text-[11px] text-neutral-500">
                                  نقاط تحتاج مراجعة:
                                </span>
                                {exam.weak_topics.map((topic, i) => (
                                  <span
                                    key={i}
                                    className="text-[11px] bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full"
                                  >
                                    {topic}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="text-center sm:text-left">
                            <div className="text-lg font-bold">
                              {totalScore} / {maxTotal}
                            </div>
                            <div
                              className={`text-xs font-semibold ${
                                pct >= 85
                                  ? 'text-green-700'
                                  : pct >= 50
                                  ? 'text-neutral-700'
                                  : 'text-red-600'
                              }`}
                            >
                              {pct}%
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}