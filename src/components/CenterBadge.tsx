import React from 'react';
import { GraduationCap } from 'lucide-react';
import type { Center } from '../types';

interface CenterBadgeProps {
  center?: Center | null;
  /** 'header' للهيدر المدمج، 'card' لعرضه كشارة أوضح داخل الصفحات */
  variant?: 'header' | 'card';
  showPrefix?: boolean;
}

export function CenterBadge({
  center,
  variant = 'header',
  showPrefix = false,
}: CenterBadgeProps) {
  const title = center?.name || 'مُعِين';
  const subtitle = center?.name ? "Mu'een AI" : "Mu'een AI";
  const prefix = center?.code_prefix;

  if (variant === 'card') {
    return (
      <div
        dir="rtl"
        className="inline-flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-2xs"
      >
        {center?.logo_url ? (
          <img
            src={center.logo_url}
            alt={title}
            className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-8 h-8 rounded-lg bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 text-[#10B981]" />
          </div>
        )}
        <div className="text-right leading-tight">
          <div className="font-black text-xs text-[#1E3A8A]">{title}</div>
          {showPrefix && prefix && (
            <div className="text-[10px] font-mono font-bold text-slate-500 mt-0.5">
              بادئة الكود: {prefix}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      {center?.logo_url ? (
        <img
          src={center.logo_url}
          alt={title}
          className="w-10 h-10 rounded-xl object-cover border border-slate-200 shadow-xs shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shadow-xs shrink-0">
          <GraduationCap className="w-6 h-6 text-[#10B981]" />
        </div>
      )}
      <div className="text-right">
        <div className="font-black text-lg text-[#1E3A8A] leading-none">
          {center?.name ? 'مُعِين' : title}
        </div>
        <div className="text-[10px] font-bold text-slate-500 mt-0.5">
          {center?.name || subtitle}
        </div>
      </div>
    </div>
  );
}

export default CenterBadge;