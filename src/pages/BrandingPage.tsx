import React, { useState, useEffect } from 'react';
import { CheckCircle2, ChevronDown, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { compressLogoImage } from '../lib/fileParser';
import { ExamHeaderRender } from '../components/ExamHeaderRender';
import { HeaderStyleType } from '../types';

interface BrandingPageProps {
  onSaved: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function BrandingPage({ onSaved, showToast }: BrandingPageProps) {
  const { teacher, updateTeacherProfile } = useAuth();
  const [title, setTitle] = useState('أستاذ');
  const [fullName, setFullName] = useState('');
  const [subject, setSubject] = useState('');
  const [centerName, setCenterName] = useState('');
  const [phone, setPhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [headerStyle, setHeaderStyle] = useState<HeaderStyleType>('modern');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (teacher) {
      setTitle(teacher.title || 'أستاذ');
      setFullName(teacher.fullName || '');
      setSubject(teacher.subject || '');
      setCenterName(teacher.centerName || '');
      setPhone(teacher.phone || '');
      setLogoUrl(teacher.logoUrl || '');
      setHeaderStyle((teacher.headerStyle as HeaderStyleType) || 'modern');
    }
  }, [teacher]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoImage(file, 250, 0.82);
      setLogoUrl(compressed);
    } catch {
      showToast('تعذر قراءة ملف الصورة. تأكد أنها بصيغة PNG أو JPG.', 'error');
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const ok = await updateTeacherProfile({
        title,
        fullName,
        subject,
        centerName,
        phone,
        logoUrl,
        headerStyle
      });
      if (ok) {
        showToast('تم حفظ بيانات المدرس في السحابة بنجاح! ستظهر تلقائياً في كل امتحان.');
        onSaved();
      } else {
        showToast('حدث خطأ أثناء حفظ البيانات في السحابة.', 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const inputBaseClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 focus:outline-none transition-colors';

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-[#1E3A8A]">
          هوية المدرس وبيانات ورقة الامتحان
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          أدخل بياناتك الشخصية ولوجو السنتر (اختياري) واختر شكل رأس ورقة الامتحان المناسب لك.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* نموذج بيانات المدرس */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">اللقب</label>
              <div className="relative">
                <select
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="appearance-none w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 focus:outline-none cursor-pointer"
                >
                  <option value="أستاذ" className="bg-white text-slate-900">أستاذ</option>
                  <option value="مستر" className="bg-white text-slate-900">مستر</option>
                  <option value="دكتور" className="bg-white text-slate-900">دكتور</option>
                  <option value="مهندس" className="bg-white text-slate-900">مهندس</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                اسم المدرس بالكامل
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="اكتب اسمك كما سيظهر في الورقة"
                className={`${inputBaseClass} font-bold`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                المادة الدراسية
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="مثال: الأحياء / الفيزياء"
                className={`${inputBaseClass} font-semibold`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                اسم السنتر أو المدرسة (اختياري)
              </label>
              <input
                type="text"
                value={centerName}
                onChange={(e) => setCenterName(e.target.value)}
                placeholder="اتركه فارغاً أو اكتب اسم السنتر"
                className={`${inputBaseClass} font-semibold`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              رقم الهاتف / واتساب المدرس (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="010XXXXXXXX"
              className={`${inputBaseClass} font-mono font-bold text-left`}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              شعار المدرس أو لوجو السنتر (PNG / JPG)
            </label>
            <div className="flex items-center gap-4">
              <label className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#1E3A8A] rounded-xl p-4 cursor-pointer bg-slate-50 transition-colors">
                <Upload className="w-5 h-5 text-[#1E3A8A]" />
                <span className="text-xs font-bold text-slate-700">
                  {logoUrl ? 'تغيير الشعار المرفوع' : 'اضغط لرفع لوجو المدرس أو السنتر'}
                </span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="p-3 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                >
                  حذف
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              اختر شكل تصميم رأس ورقة الامتحان:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'modern' as const, name: 'عصري مؤطّر', desc: 'إطار أزرق مزدوج وشريط عنوان بارز' },
                { id: 'classic' as const, name: 'كلاسيكي رسمي', desc: 'جدول رسمي متناظر مثل امتحانات الوزارة' },
                { id: 'minimal' as const, name: 'موفر للحبر', desc: 'خط فاصل بسيط بدون خلفيات ملونة' }
              ].map((style) => (
                <button
                  type="button"
                  key={style.id}
                  onClick={() => setHeaderStyle(style.id)}
                  className={`p-3.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                    headerStyle === style.id
                      ? 'border-[#1E3A8A] bg-blue-50/70 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-[#1E3A8A]">{style.name}</span>
                    {headerStyle === style.id && (
                      <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{style.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="w-full py-3.5 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-all cursor-pointer disabled:opacity-60"
          >
            {isSaving ? 'جاري الحفظ...' : 'حفظ بيانات المدرس وتطبيقها على كل الامتحانات'}
          </button>
        </div>

        {/* المعاينة الحية لرأس الورقة */}
        <div className="lg:col-span-6 space-y-3">
          <div className="text-xs font-extrabold text-slate-600">
            معاينة حية لشكل رأس الورقة (
            {headerStyle === 'modern'
              ? 'عصري مؤطّر'
              : headerStyle === 'classic'
              ? 'كلاسيكي رسمي'
              : 'موفر للحبر'}
            ):
          </div>
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <ExamHeaderRender
              profile={{ title, fullName, subject, centerName, phone, logoUrl, headerStyle }}
              exam={{ id: '101', title: 'اختبار الشهر الأول', gradeLevel: 'الصف الأول الثانوي' }}
              modelLetter="أ"
            />
          </div>
        </div>
      </div>
    </div>
  );
}