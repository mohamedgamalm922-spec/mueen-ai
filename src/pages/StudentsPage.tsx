import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Search,
  QrCode,
  Trash2,
  X,
  Printer,
  Users,
  Phone,
  Copy,
  Check,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Student, Center } from '../types';
import {
  fetchStudents,
  generateNextStudentCode,
  createStudent,
  deleteStudent,
} from '../services/mueenApi';

interface StudentsPageProps {
  teacherId: string;
  center?: Center | null;
  onBack?: () => void;
}

export default function StudentsPage({
  teacherId,
  center,
  onBack,
}: StudentsPageProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // البحث والفلترة
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('all');

  // نموذج إضافة طالب
  const [showAddForm, setShowAddForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [groupName, setGroupName] = useState('');

  // كارت QR
  const [qrStudent, setQrStudent] = useState<Student | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const centerId = center?.id || null;
  const codePrefix = center?.code_prefix || 'ST';
  const centerLabel = center?.name || 'مُعِين';

  const loadStudents = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchStudents(teacherId, centerId);
      setStudents(data);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل قائمة الطلاب.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (teacherId) {
      loadStudents();
    }
  }, [teacherId, centerId]);

  const groups = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.group_name?.trim()) set.add(s.group_name.trim());
    });
    return Array.from(set);
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchGroup =
        selectedGroup === 'all' || (s.group_name || '').trim() === selectedGroup;
      const matchSearch =
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.student_code.toLowerCase().includes(q) ||
        (s.parent_phone || '').includes(q);
      return matchGroup && matchSearch;
    });
  }, [students, searchTerm, selectedGroup]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !parentPhone.trim()) {
      setError('برجاء إدخال اسم الطالب ورقم ولي الأمر.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const nextCode = await generateNextStudentCode(
        teacherId,
        codePrefix,
        centerId
      );
      const created = await createStudent({
        teacher_id: teacherId,
        center_id: centerId,
        student_code: nextCode,
        full_name: fullName.trim(),
        parent_phone: parentPhone.trim(),
        grade_level: gradeLevel.trim(),
        group_name: groupName.trim(),
      });

      if (created) {
        setStudents((prev) => [created, ...prev]);
        setFullName('');
        setParentPhone('');
        setGradeLevel('');
        setGroupName('');
        setShowAddForm(false);
        setQrStudent(created); // فتح كارت الطالب تلقائياً بعد الإضافة
      }
    } catch (err: any) {
      setError(err?.message || 'حدث خطأ أثناء إضافة الطالب.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (student: Student) => {
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف الطالب "${student.full_name}" (${student.student_code})؟`
    );
    if (!confirmed) return;

    try {
      await deleteStudent(student.id);
      setStudents((prev) => prev.filter((s) => s.id !== student.id));
    } catch (err: any) {
      setError(err?.message || 'تعذر حذف الطالب.');
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {
      // تجاهل خطأ النسخ في المتصفحات المقيدة
    }
  };

  const handlePrintCard = () => {
    window.print();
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
                <Users className="w-5 h-5" />
                إدارة الطلاب والأكواد
              </h1>
              <p className="text-xs text-neutral-500 mt-0.5">
                {centerLabel} • إجمالي الطلاب: {students.length} • بادئة الكود:{' '}
                <span className="font-mono font-semibold">{codePrefix}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-800 transition"
          >
            <UserPlus className="w-4 h-4" />
            {showAddForm ? 'إغلاق النموذج' : 'إضافة طالب جديد'}
          </button>
        </div>

        {/* رسالة الخطأ */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* نموذج إضافة طالب */}
        {showAddForm && (
          <form
            onSubmit={handleAddStudent}
            className="bg-white border border-neutral-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                اسم الطالب *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: أحمد محمد علي"
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                رقم موبايل ولي الأمر *
              </label>
              <input
                type="tel"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                dir="ltr"
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm text-right focus:outline-none focus:border-neutral-900"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                الصف الدراسي
              </label>
              <input
                type="text"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                placeholder="مثال: الثالث الإعدادي"
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                اسم المجموعة
              </label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="مثال: السبت والثلاثاء 4م"
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-sm border border-neutral-300 rounded-lg hover:bg-neutral-100"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-50"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ وتوليد الكود'}
              </button>
            </div>
          </form>
        )}

        {/* البحث والفلترة */}
        <div className="bg-white border border-neutral-200 rounded-xl p-3 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث بالاسم، الكود (مثل ST-1001)، أو رقم ولي الأمر..."
              className="w-full border border-neutral-300 rounded-lg pr-9 pl-3 py-2 text-sm focus:outline-none focus:border-neutral-900"
            />
          </div>

          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="border border-neutral-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-neutral-900"
          >
            <option value="all">كل المجموعات</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {/* جدول الطلاب */}
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-neutral-500">
              جاري تحميل الطلاب...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-500">
              لا يوجد طلاب مطابقون للبحث حالياً.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-neutral-100 text-neutral-700 border-b border-neutral-200">
                  <tr>
                    <th className="py-3 px-4 font-semibold">الكود</th>
                    <th className="py-3 px-4 font-semibold">اسم الطالب</th>
                    <th className="py-3 px-4 font-semibold">الصف</th>
                    <th className="py-3 px-4 font-semibold">المجموعة</th>
                    <th className="py-3 px-4 font-semibold">رقم ولي الأمر</th>
                    <th className="py-3 px-4 font-semibold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span>{student.student_code}</span>
                          <button
                            onClick={() => handleCopyCode(student.student_code)}
                            title="نسخ الكود"
                            className="text-neutral-400 hover:text-neutral-900"
                          >
                            {copiedCode === student.student_code ? (
                              <Check className="w-3.5 h-3.5 text-green-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium">{student.full_name}</td>
                      <td className="py-3 px-4 text-neutral-600">
                        {student.grade_level || '—'}
                      </td>
                      <td className="py-3 px-4 text-neutral-600">
                        {student.group_name || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-neutral-700" dir="ltr">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Phone className="w-3.5 h-3.5 text-neutral-400" />
                          {student.parent_phone}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setQrStudent(student)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-neutral-300 rounded-lg hover:bg-neutral-900 hover:text-white transition"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            كارت QR
                          </button>
                          <button
                            onClick={() => handleDelete(student)}
                            className="p-1.5 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                            title="حذف الطالب"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* نافذة كارت QR للطالب */}
      {qrStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between print:hidden">
              <h2 className="font-bold text-base">كارت الطالب</h2>
              <button
                onClick={() => setQrStudent(null)}
                className="p-1 rounded-lg hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border-2 border-neutral-900 rounded-xl p-5 text-center space-y-3">
              <div className="text-xs font-semibold text-neutral-500">
                {centerLabel}
              </div>
              <div className="font-bold text-lg">{qrStudent.full_name}</div>
              <div className="flex justify-center py-2">
                <QRCodeSVG
                  value={qrStudent.student_code}
                  size={150}
                  level="M"
                />
              </div>
              <div className="font-mono text-xl font-bold tracking-wider">
                {qrStudent.student_code}
              </div>
              <div className="text-xs text-neutral-600">
                {[qrStudent.grade_level, qrStudent.group_name]
                  .filter(Boolean)
                  .join(' • ') || 'طالب مسجل'}
              </div>
            </div>

            <div className="flex gap-2 print:hidden">
              <button
                onClick={handlePrintCard}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-neutral-900 text-white py-2 rounded-lg text-sm font-medium hover:bg-neutral-800"
              >
                <Printer className="w-4 h-4" />
                طباعة الكارت
              </button>
              <button
                onClick={() => setQrStudent(null)}
                className="px-4 py-2 border border-neutral-300 rounded-lg text-sm hover:bg-neutral-100"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}