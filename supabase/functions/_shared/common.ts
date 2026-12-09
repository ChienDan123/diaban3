// YÊU CẦU (KPI2): tiện ích dùng chung cho Edge Function (CORS, ping, kiểm quyền bằng JWT). KPI2-MARK:20
import { createClient } from "npm:@supabase/supabase-js@2";

export const ROLES = ["admin", "leader", "deputy", "member"];

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export const fail = (error: string, status = 400) => json({ ok: false, error }, status);

export function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Người gọi: lấy từ JWT trong header Authorization; khóa anon không phải người dùng nên trả null.
export async function getCaller(req: Request, admin: ReturnType<typeof adminClient>) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: prof } = await admin.from("profiles").select("role, username").eq("id", data.user.id).maybeSingle();
  return { id: data.user.id, role: (prof?.role ?? null) as string | null, username: (prof?.username ?? null) as string | null };
}

// Cập nhật hồ sơ; nếu trigger chưa tạo dòng thì thêm mới.
export async function saveProfile(admin: ReturnType<typeof adminClient>, id: string, fields: Record<string, unknown>) {
  const { data, error } = await admin.from("profiles").update(fields).eq("id", id).select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    const r = await admin.from("profiles").insert({ id, ...fields });
    if (r.error) throw r.error;
  }
}

// Khung chung: CORS, chỉ nhận POST, chế độ ping, bắt lỗi. KHÔNG ghi log nội dung yêu cầu (có mật khẩu/email).
export function serveFn(name: string, run: (body: any, req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (req.method !== "POST") return fail("Phương thức không hợp lệ", 405);
    let body: any = {};
    try { body = await req.json(); } catch { body = {}; }
    if (body && body.ping === true) return json({ ok: true, ping: name });
    try {
      return await run(body ?? {}, req);
    } catch (e) {
      console.error(name, (e as Error)?.name ?? "error");
      return fail("Lỗi máy chủ. Vui lòng thử lại.", 500);
    }
  });
}
