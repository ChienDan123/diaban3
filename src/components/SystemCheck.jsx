// YÊU CẦU (KPI2): nút "Kiểm tra hệ thống" cho trang Quản trị (nhận supabase qua props). KPI2-MARK:42
import { useState } from 'react';
import { runChecks, summarize, formatReport } from '../lib/systemCheck.js';

const MARK = { ok: '✓', fail: '✗', warn: '!' };
const COLOR = { ok: 'text-green-800', fail: 'text-red-700', warn: 'text-amber-700' };

export default function SystemCheck({ supabase, readmeBase }) {
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function run() {
    setBusy(true);
    setNote('');
    try {
      const res = await runChecks({
        supabase,
        env: import.meta.env,
        origin: window.location.origin,
        basePath: window.location.pathname,
      });
      setItems(res);
    } catch (e) {
      setNote('Không chạy được phần kiểm tra. Hãy thử lại.');
    }
    setBusy(false);
  }

  async function copy(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      setNote(okMsg);
    } catch (e) {
      setNote('Không sao chép được. Hãy chọn và sao chép thủ công.');
    }
  }

  function download() {
    const text = formatReport(items, new Date().toLocaleString('vi-VN'));
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bao-cao-kiem-tra-he-thong.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  const sum = items ? summarize(items) : null;
  const btn = 'min-h-[44px] rounded-lg px-4 py-2 font-semibold border border-green-300 bg-white text-green-900 hover:bg-green-50';

  return (
    <section className="rounded-xl border border-green-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={run} disabled={busy} className="min-h-[44px] rounded-lg bg-green-600 px-5 py-2 font-semibold text-white hover:bg-green-700 disabled:opacity-60">
          {busy ? 'Đang kiểm tra...' : 'Kiểm tra hệ thống'}
        </button>
        {sum && <span className="font-semibold text-green-900">{sum.text}</span>}
      </div>

      {note && <p role="status" className="mt-2 text-sm text-green-900">{note}</p>}

      {items && (
        <>
          <ul className="mt-4 space-y-3">
            {items.map((it, idx) => (
              <li key={idx} className="rounded-lg border border-green-100 p-3">
                <div className={'font-semibold ' + COLOR[it.status]}>
                  <span aria-hidden="true">{MARK[it.status]}</span> {it.name}
                </div>
                {it.hint && <p className="mt-1 text-sm text-green-900">{it.hint}</p>}
                {it.status !== 'ok' && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {it.fix && (
                      <button type="button" className={btn} onClick={() => copy(it.fix, 'Đã sao chép lệnh sửa.')}>
                        Sao chép lệnh sửa
                      </button>
                    )}
                    {readmeBase ? (
                      <a className={btn + ' inline-flex items-center'} href={readmeBase + '#' + it.anchor} target="_blank" rel="noreferrer">
                        Xem bước hướng dẫn
                      </a>
                    ) : (
                      <span className="text-sm text-green-800">Xem bước "{it.anchor}" trong tệp docs/KPI2-HUONG-DAN.md</span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => copy(formatReport(items, new Date().toLocaleString('vi-VN')), 'Đã sao chép báo cáo (không chứa khóa, mật khẩu, email).')}>
              Sao chép báo cáo
            </button>
            <button type="button" className={btn} onClick={download}>Tải báo cáo (.txt)</button>
          </div>
        </>
      )}
    </section>
  );
}
