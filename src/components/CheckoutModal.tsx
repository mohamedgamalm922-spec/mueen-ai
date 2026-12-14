import React, { useState } from 'react';
import { KeyRound, Lock, Send, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface CheckoutModalProps {
  planInfo: { name: string; price: string; reason?: string };
  onClose: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function CheckoutModal({ planInfo, onClose, showToast }: CheckoutModalProps) {
  const { teacher, activatePlanCode } = useAuth();
  const [senderPhone, setSenderPhone] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [isActivating, setIsActivating] = useState(false);

  const VODAFONE_CASH_NUMBER = '01068309704';
  const WHATSAPP_RECEIPT_NUMBER = '01125402973';

  const senderLine = senderPhone.trim()
    ? `الرقم المحوّل منه: ${senderPhone.trim()}`
    : 'الرقم المحوّل منه: (اكتب الرقم الذي حوّلت منه هنا)';

  const whatsappMessage = encodeURIComponent(
    `السلام عليكم فريق منصة مُعِين\nأرغب في تفعيل اشتراك: *${planInfo.name}* (${planInfo.price})\nالبريد الإلكتروني المسجّل: ${teacher?.email || ''}\nالاسم: ${teacher?.title || 'أستاذ'} / ${teacher?.fullName || ''}\nطريقة التحويل: فودافون كاش (${VODAFONE_CASH_NUMBER})\n${senderLine}\n(مرفق صورة إيصال التحويل)`
  );

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher) {
      showToast('يرجى تسجيل الدخول إلى حسابك أولاً قبل إدخال كود التفعيل.', 'error');
      return;
    }
    setIsActivating(true);
    try {
      const res = await activatePlanCode(codeInput);
      showToast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) onClose();
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col"
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="font-black text-base sm:text-lg text-[#1E3A8A]">
              تفعيل الاشتراك عبر فودافون كاش
            </h3>
            <p className="text-xs text-slate-500">
              {planInfo.name} — القيمة: <strong className="text-slate-900">{planInfo.price}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {planInfo.reason && (
            <div className="flex items-center gap-2.5 bg-blue-50 border border-blue-300 rounded-xl p-3 text-xs font-extrabold text-[#1E3A8A]">
              <Lock className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span>{planInfo.reason}</span>
            </div>
          )}

          <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-4 space-y-3 text-sm">
            <div className="font-black text-rose-700 text-xs">
              الخطوة الأولى: التحويل عبر فودافون كاش (Vodafone Cash)
            </div>
            <div className="font-bold text-slate-800 text-xs sm:text-sm">
              ١. حوّل مبلغ <span className="text-rose-600 font-black">{planInfo.price}</span> إلى
              رقم فودافون كاش التالي:
            </div>
            <div
              dir="ltr"
              className="bg-white border-2 border-rose-300 rounded-xl p-2.5 text-center font-mono text-xl font-black text-[#1E3A8A] tracking-wider select-all"
            >
              {VODAFONE_CASH_NUMBER}
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-extrabold text-slate-800">
                الرقم الذي قمت بالتحويل منه (لمطابقة الإيصال):
              </label>
              <input
                type="tel"
                dir="ltr"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="w-full px-3.5 py-2 rounded-xl border border-rose-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              ٢. ابعت <strong>صورة إيصال التحويل + الرقم المحوّل منه</strong> على واتساب رقم{' '}
              <strong dir="ltr" className="font-mono text-slate-900">
                {WHATSAPP_RECEIPT_NUMBER}
              </strong>{' '}
              لاستلام <strong>كود تفعيل صالح لمرة واحدة</strong>.
            </p>
            <a
              href={`https://wa.me/2${WHATSAPP_RECEIPT_NUMBER}?text=${whatsappMessage}`}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-center gap-2 bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black py-3 px-4 rounded-xl text-xs sm:text-sm shadow-sm transition-all"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الإيصال والرقم المحوّل منه عبر واتساب ({WHATSAPP_RECEIPT_NUMBER})</span>
            </a>
          </div>

          <form
            onSubmit={handleCodeSubmit}
            className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center gap-1.5 text-xs font-black text-[#1E3A8A]">
              <KeyRound className="w-4 h-4 text-[#10B981]" />
              <span>
                الخطوة الثانية: أدخل كود التفعيل ({teacher?.email || 'سجّل الدخول أولاً'})
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="PRO-MONTH-2026"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left uppercase focus:border-[#1E3A8A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isActivating}
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs cursor-pointer shrink-0 disabled:opacity-60"
              >
                {isActivating ? 'جاري التفعيل...' : 'تفعيل الآن'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}