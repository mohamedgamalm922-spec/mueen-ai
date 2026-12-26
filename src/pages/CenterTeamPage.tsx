import React, { useEffect, useState, useCallback } from 'react';
import {
  Users,
  UserPlus,
  Copy,
  Check,
  ShieldCheck,
  BookOpen,
  X,
  MessageCircle,
  Power
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

interface CenterMemberRow {
  id: string;
  user_id: string;
  teacher_code: string;
  teacher_name: string;
  subject: string;
  students_quota: number;
  exams_quota: number;
  is_active: boolean;
}

const PLAN_TOTALS: Record<string, { students: number; exams: number; label: string }> = {
  small_center: { students: 600, exams: 120, label: 'السنتر الصغير' },
  large_center: { students: 2000, exams: 350, label: 'السنتر الكبير' },
};

export default function CenterTeamPage({ onBack }: { onBack?: () => void }) {
  const { teacher, center } = useAuth();
  const planInfo = PLAN_TOTALS[teacher?.plan || ''] || null;

  const [members, setMembers] = useState<CenterMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{ code: string; password: string; name: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // فورم إضافة مدرس
  const [fullName, setFullName] = useState('');
  const [subject, setSubject] = useState('');
  const [password, setPassword] = useState('');
  const [studentsQuota, setStudentsQuota] = useState(50);
  const [examsQuota, setExamsQuota] = useState(10);

  const loadMembers = useCallback(async () => {
    if (!center?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('center_members')
      .select('*')
      .eq('center_id', center.id)
      .eq('role', 'teacher')
      .order('created_at', { ascending: false });
    setMembers((data || []) as CenterMemberRow[]);
    setLoading(false);
  }, [center?.id]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  if (!planInfo) {
    return (
      <div className="max-w-lg mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-3">
        <ShieldCheck className="w-10 h-10 text-[#1E3A8A] mx-auto" />
        <h2 className="font-black text-lg text-[#1E3A8A]">ميزة خاصة بباقات السناتر</h2>
        <p className="text-sm text-slate-600">
          إضافة المدرسين وتوزيع حصص الطلاب والامتحانات متاح في باقة السنتر الصغير والكبير.
        </p>
      </div>
    );
  }

  const usedStudents = members.reduce((sum, m) => sum + (Number(m.students_quota) || 0), 0);
  const usedExams = members.reduce((sum, m) => sum + (Number(m.exams_quota) || 0), 0);
  const remainingStudents = Math.max(0, planInfo.students - usedStudents);
  const remainingExams = Math.max(0, planInfo.exams - usedExams);

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(null);

    if (studentsQuota > remainingStudents) {
      setError(`المتبقي من رصيد الطلاب ${remainingStudents} فقط.`);
      return;
    }
    if (examsQuota > remainingExams) {
      setError(`المتبقي من رصيد الامتحانات ${remainingExams} فقط.`);
      return;
    }

    setSaving(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('create-center-teacher', {
        body: {
          action: 'create',
          fullName,
          subject,
          password,
          studentsQuota,
          examsQuota,
        },
      });
      if (fnErr || data?.error) {
        setError(data?.error || fnErr?.message || 'تعذر إضافة المدرس.');
        return;
      }
      setSuccess({ code: data.teacherCode, password: data.password, name: fullName });
      setFullName('');
      setSubject('');
      setPassword('');
      await loadMembers();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (m: CenterMemberRow) => {
    const { data, error: fnErr } = await supabase.functions.invoke('create-center-teacher', {
      body: { action: 'update', memberId: m.id, isActive: !m.is_active },
    });
    if (!fnErr && !data?.error) loadMembers();
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 1500);
  };

  const shareOnWhatsApp = (name: string, code: string, pass: string) => {
    const msg = `مرحباً أستاذ ${name}\nتم إنشاء حسابك في منصة مُعِين ضمن ${center?.name || 'السنتر'}\n\nكود الدخول: ${code}\nالرقم السري: ${pass}\n\nسجّل الدخول من تبويب (دخول مدرس سنتر).`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div dir="rtl" className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200">
        <div>
          <h1 className="text-xl font-black text-[#1E3A8A] flex items-center gap-2">
            <Users className="w-6 h-6 text-[#10B981]" />
            إدارة مدرسي السنتر والحصص
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {planInfo.label} • وزّع رصيد الطلاب والامتحانات على مدرسيك وأعطِ كل مدرس كود دخول خاص به
          </p>
        </div>
        {onBack && (
          <button onClick={onBack} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold hover:bg-slate-100 cursor-pointer">
            رجوع
          </button>
        )}
      </div>

      {/* شريط الرصيد */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
            <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-[#1E3A8A]" />رصيد الطلاب</span>
            <span className="text-emerald-700">متبقي {remainingStudents}</span>
          </div>
          <div className="text-2xl font-black text-[#1E3A8A]">
            {usedStudents} <span className="text-sm text-slate-400">/ {planInfo.students}</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#10B981] transition-all"
              style={{ width: `${Math.min(100, (usedStudents / planInfo.students) * 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
            <span className="flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-[#1E3A8A]" />رصيد الامتحانات الشهري</span>
            <span className="text-emerald-700">متبقي {remainingExams}</span>
          </div>
          <div className="text-2xl font-black text-[#1E3A8A]">
            {usedExams} <span className="text-sm text-slate-400">/ {planInfo.exams}</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1E3A8A] transition-all"
              style={{ width: `${Math.min(100, (usedExams / planInfo.exams) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-bold flex justify-between items-center">
          <span>{error}</span>
          <button onClick={() => setError('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-4 rounded-2xl space-y-2">
          <div className="font-black text-sm">تم إنشاء حساب الأستاذ {success.name} بنجاح</div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span className="bg-white px-3 py-1.5 rounded-lg border border-emerald-200">الكود: <b>{success.code}</b></span>
            <span className="bg-white px-3 py-1.5 rounded-lg border border-emerald-200">الرقم السري: <b>{success.password}</b></span>
            <button
              onClick={() => shareOnWhatsApp(success.name, success.code, success.password)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981] text-slate-950 font-sans font-black cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" /> إرسال واتساب
            </button>
          </div>
        </div>
      )}

      {/* نموذج إضافة مدرس */}
      <form onSubmit={handleCreateTeacher} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
        <h2 className="font-black text-sm text-[#1E3A8A] flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#10B981]" /> إضافة مدرس جديد
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="اسم المدرس"
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
          />
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="المادة"
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
          />
          <input
            type="number"
            min={1}
            max={remainingStudents}
            required
            value={studentsQuota}
            onChange={(e) => setStudentsQuota(Number(e.target.value))}
            placeholder="حصة الطلاب"
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
          />
          <input
            type="number"
            min={1}
            max={remainingExams}
            required
            value={examsQuota}
            onChange={(e) => setExamsQuota(Number(e.target.value))}
            placeholder="حصة الامتحانات"
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
          />
          <input
            type="text"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="الرقم السري (6+)"
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm cursor-pointer disabled:opacity-60"
        >
          {saving ? 'جاري الإنشاء...' : 'إنشاء حساب المدرس وتوليد الكود'}
        </button>
      </form>

      {/* جدول المدرسين */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">جاري تحميل المدرسين...</div>
        ) : members.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">لم يتم إضافة أي مدرسين بعد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-700">
                <tr>
                  <th className="py-3 px-4">الكود</th>
                  <th className="py-3 px-4">اسم المدرس</th>
                  <th className="py-3 px-4">المادة</th>
                  <th className="py-3 px-4">حصة الطلاب</th>
                  <th className="py-3 px-4">حصة الامتحانات</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4 text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-black text-[#1E3A8A]">
                      <div className="inline-flex items-center gap-1.5">
                        <span>{m.teacher_code}</span>
                        <button onClick={() => handleCopy(m.teacher_code)} className="text-slate-400 hover:text-[#1E3A8A] cursor-pointer">
                          {copied === m.teacher_code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-bold">{m.teacher_name}</td>
                    <td className="py-3 px-4 text-slate-600">{m.subject || '—'}</td>
                    <td className="py-3 px-4 font-bold">{m.students_quota} طالب</td>
                    <td className="py-3 px-4 font-bold">{m.exams_quota} امتحان</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-black ${m.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {m.is_active ? 'مفعّل' : 'موقوف'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => handleToggleActive(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold hover:bg-slate-100 cursor-pointer"
                      >
                        <Power className="w-3.5 h-3.5" />
                        {m.is_active ? 'إيقاف' : 'تفعيل'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}