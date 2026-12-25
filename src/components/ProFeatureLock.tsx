import React from 'react';
import { Lock, Sparkles } from 'lucide-react';

interface ProFeatureLockProps {
  featureName: string;
  description?: string;
  onUpgrade: () => void;
  onBack?: () => void;
}

export function ProFeatureLock({
  featureName,
  description = 'هذه الميزة متاحة حصرياً لمشتركي الباقات المدفوعة (Pro).',
  onUpgrade,
  onBack,
}: ProFeatureLockProps) {
  return (
    <div dir="rtl" className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="bg-white border-2 border-slate-200 rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>

        <h2 className="text-xl font-black text-[#1E3A8A]">
          {featureName} — ميزة Pro
        </h2>

        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 font-bold">
          اشترك في الباقة المدفوعة لفتح نظام الحضور والسلوك ومتابعة ولي الأمر بالكامل.
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="button"
            onClick={onUpgrade}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black py-2.5 px-4 rounded-xl text-sm cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            ترقية الباقة الآن
          </button>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              رجوع
            </button>
          )}
        </div>
      </div>
    </div>
  );
}