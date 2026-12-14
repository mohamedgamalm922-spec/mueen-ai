import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

interface AdminModalProps {
  onClose: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function AdminActivationModal({ onClose, showToast }: AdminModalProps) {
  const { teacher, refreshCloudData } = useAuth();
  const [targetEmail, setTargetEmail] = useState('');
  const [targetPlan, setTargetPlan] = useState<'monthly' | 'term'>('monthly');
  const [isLoading, setIsLoading] = useState(false);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase.rpc('admin_activate_teacher', {
        target_email: cleanEmail,
        plan_type: targetPlan
      });

      if (error || !data?.success) {
        showToast(data?.error || error?.message || 'فشل تفعيل الحساب', 'error');
        return;
      }

      showToast(data.message, 'success');
      if (cleanEmail === teacher?.email.toLowerCase()) {
        await refreshCloudData();
      }
      setTargetEmail('');
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleActivate}
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#10B981]" />
            <h3 className="font-black text-base text-[#1E3A8A]">تفعيل اشتراك معلم (من الموبايل)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            البريد الإلكتروني للمعلم:
          </label>
          <input
            type="email"
            required
            dir="ltr"
            value={targetEmail}
            onChange={(e) => setTargetEmail(e.target.value)}
            placeholder="teacher@example.com"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setTargetPlan('monthly')}
            className={`py-2.5 px-2 rounded-xl text-xs font-black border-2 transition-all cursor-pointer ${
              targetPlan === 'monthly'
                ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            الباقة الشهرية (35 امتحان)
          </button>
          <button
            type="button"
            onClick={() => setTargetPlan('term')}
            className={`py-2.5 px-2 rounded-xl text-xs font-black border-2 transition-all cursor-pointer ${
              targetPlan === 'term'
                ? 'border-[#10B981] bg-emerald-50 text-emerald-900'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            باقة الترم (150 امتحان)
          </button>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm shadow-sm cursor-pointer disabled:opacity-60"
        >
          {isLoading ? 'جاري التفعيل...' : 'تفعيل الباقة الآن فوراً'}
        </button>
      </form>
    </div>
  );
}