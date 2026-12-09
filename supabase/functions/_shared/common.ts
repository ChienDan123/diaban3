// YÊU CẦU (KPI2): tiện ích dùng chung cho Edge Function; không ghi log mật khẩu/email. KPI2-MARK:20
import { createClient } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const ROLES = ["admin", "leader", "deputy", "member"];
export const FAKE_DOMAIN = "kpi.local";

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

export async function readBody(req: Request): Promise<Record<string, any>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? b : {};
  } catch (_e) {
    return {};
  }
}

// Chữ thường, không dấu, 3-30 ký tự gồm a-z 0-9 . _ -
export function normalizeUsername(raw: unknown): string | null {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return /^[a-z0-9._-]{3,30}$/.test(s) ? s : null;
}

export function usernameToEmail(username: string): string {
  return `${username}@${FAKE_DOMAIN}`;
}

// Trả về thông báo lỗi (tiếng Việt) hoặc null nếu hợp lệ
export function validatePassword(pw: unknown, username: string): string | null {
  const p = String(pw ?? "");
  if (p.length < 8) return "Mật khẩu tối thiểu 8 ký tự.";
  if (!/[A-Z]/.test(p)) return "Mật khẩu cần có chữ hoa.";
  if (!/[a-z]/.test(p)) return "Mật khẩu cần có chữ thường.";
  if (!/[0-9]/.test(p)) return "Mật khẩu cần có chữ số.";
  if (!/[^A-Za-z0-9]/.test(p)) return "Mật khẩu cần có ký tự đặc biệt.";
  if (p.toLowerCase() === String(username).toLowerCase()) return "Mật khẩu không được trùng tên đăng nhập.";
  return null;
}

// Xác thực người gọi bằng JWT, trả về { id, role } hoặc null
export async function getCaller(req: Request, admin: ReturnType<typeof adminClient>) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: p } = await admin.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return { id: data.user.id as string, role: (p?.role ?? null) as string | null };
}
