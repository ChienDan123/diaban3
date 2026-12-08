// YÊU CẦU (KPI): hộp cảnh báo nội dung không mật, bắt tick xác nhận, có tùy chọn không hiện lại trong phiên KPI-MARK:52
import { useEffect, useState } from 'react';

const SESSION_KEY = 'kpi_notice_hidden';

export function noticeHiddenThisSession() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch (e) {
    return false;
  }
}

export function hideNoticeThisSession() {
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch (e) {}
}

/**
 * @param {{open:boolean, onConfirm:()=>void, onCancel:()=>void}} props
 */
export default function ConfirmNotice({ open, onConfirm, onCancel }) {
  const [checked, setChecked] = useState(false);
  const [hideAgain, setHideAgain] = useState(false);

  useEffect(() => {
    if (open) {
      setChecked(false);
      setHideAgain(false);
    }
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="notice-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800">
        <h2 id="notice-title" className="text-base font-semibold text-brand-700 dark:text-brand-100">
          Trước khi lưu nội dung
        </h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
          Chỉ nhập nội dung không mật, không chứa thông tin cá nhân hay tài liệu nội bộ nhạy cảm.
        </p>
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            aria-required="true"
          />
          <span>Tôi đã đọc và xác nhận nội dung nhập là không mật.</span>
        </label>
        <label className="mt-2 flex items-start gap-3 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" className="mt-0.5 h-5 w-5" checked={hideAgain} onChange={(e) => setHideAgain(e.target.checked)} />
          <span>Không hiện lại trong phiên làm việc này</span>
        </label>
        <div className="mt-5 flex gap-3">
          <button type="button" className="min-h-touch flex-1 rounded-xl border border-slate-300 px-4 text-sm dark:border-slate-600" onClick={onCancel}>
            Hủy
          </button>
          <button
            type="button"
            disabled={!checked}
            className="min-h-touch flex-1 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white disabled:opacity-50"
            onClick={() => {
              if (hideAgain) hideNoticeThisSession();
              onConfirm();
            }}
          >
            Xác nhận và lưu
          </button>
        </div>
      </div>
    </div>
  );
}
