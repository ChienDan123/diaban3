// YÊU CẦU (KPI2): bảng "Kiểm tra hệ thống" cho trang Quản trị; nhận client supabase qua props, màu sẽ đổi theo token ở nhánh G. KPI2-MARK:42
import { useState } from "react";
// YÊU CẦU (KPI2): healthCheck.js xuất toPlainText, không có exportText KPI2-MARK:43
import { runHealthCheck, summarize, toPlainText as exportText } from "../lib/healthCheck.js";

export default function SystemCheckPanel({ supabase, guideBaseUrl = "" }) {
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function run() {
    setBusy(true);
    setMsg("");
    try {
      const res = await runHealthCheck({
        supabase,
        env: import.meta.env,
        // YÊU CẦU (KPI2): healthCheck đọc tham số location (origin + pathname), không phải origin KPI2-MARK:43
        location: window.location,
      });
      setItems(res);
    } finally {
      setBusy(false);
    }
  }

  async function copy(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      setMsg(okMsg);
    } catch {
      setMsg("Không sao chép tự động được, hãy chọn và sao chép thủ công.");
    }
  }

  const sum = items ? summarize(items) : null;
  const btn = "min-h-[44px] rounded-lg border px-4 py-2 font-medium disabled:opacity-60";

  return (
    <section aria-labelledby="syscheck-title" className="rounded-xl border bg-white p-4">
      <h2 id="syscheck-title" className="text-xl font-bold">Kiểm tra hệ thống</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={run} disabled={busy}>
          {busy ? "Đang kiểm tra..." : "Kiểm tra hệ thống"}
        </button>
        {items && (
          <button type="button" className={btn} onClick={() => copy(exportText(items), "Đã sao chép kết quả (không chứa khóa, mật khẩu hay email).")}>
            Xuất kết quả ra văn bản
          </button>
        )}
      </div>
      {sum && <p className="mt-3 font-semibold" role="status">{sum.text}</p>}
      {msg && <p className="mt-1 text-sm" role="status">{msg}</p>}
      {items && (
        <ul className="mt-3 space-y-3">
          {items.map((it, idx) => (
            <li key={idx} className="rounded-lg border p-3">
              <p className="font-medium">
                <span aria-hidden="true">{it.ok ? "✓" : "✗"}</span>{" "}
                <span className="sr-only">{it.ok ? "Đạt: " : "Chưa đạt: "}</span>
                {it.name}
              </p>
              {!it.ok && it.hint && <p className="mt-1 text-sm">{it.hint}</p>}
              {!it.ok && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {it.fix && (
                    <button type="button" className={btn} onClick={() => copy(it.fix, "Đã sao chép lệnh sửa.")}>
                      Sao chép lệnh sửa
                    </button>
                  )}
                  {it.step && guideBaseUrl && (
                    <a className={`${btn} inline-flex items-center`} href={`${guideBaseUrl}#${it.step}`} target="_blank" rel="noreferrer">
                      Xem bước hướng dẫn
                    </a>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
