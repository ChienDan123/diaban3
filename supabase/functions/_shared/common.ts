// YÊU CẦU (KPI2): tiện ích dùng chung cho các Edge Function (CORS, chuẩn hóa tên đăng nhập, kiểm tra mật khẩu, xác định người gọi). KPI2-MARK:20
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

export const PROFILE_TABLE = "profiles";
export const PROFILE_ID_COL = "id";
export const FAKE_DOMAIN = "kpi.local";
export const ROLES = ["admin", "leader", "deputy", "member"] as const;

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

// Chữ thường, không dấu, 3-30 ký tự gồm a-z, 0-9, dấu chấm, gạch dưới, gạch ngang.
export function normalizeUsername(raw: unknown): string | null {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return /^[a-z0-9._-]{3,30}$/.test(s) ? s : null;
}

export function toFakeEmail(username: string): string {
  return `${username}@${FAKE_DOMAIN}`;
}

// Trả về thông báo lỗi tiếng Việt, hoặc null nếu mật khẩu hợp lệ.
export function checkPassword(pw: unknown, username: string): string | null {
  const p = String(pw ?? "");
  if (p.length < 8) return "Mật khẩu tối thiểu 8 ký tự";
  if (!/[A-Z]/.test(p)) return "Mật khẩu cần có chữ hoa";
  if (!/[a-z]/.test(p)) return "Mật khẩu cần có chữ thường";
  if (!/[0-9]/.test(p)) return "Mật khẩu cần có chữ số";
  if (!/[^A-Za-z0-9]/.test(p)) return "Mật khẩu cần có ký tự đặc biệt";
  if (p.toLowerCase() === username.toLowerCase()) return "Mật khẩu không được trùng tên đăng nhập";
  return null;
}

export function makeAdminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("missing_env");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Xác định người gọi bằng JWT trong header Authorization.
export async function getCaller(
  req: Request,
  admin: SupabaseClient,
): Promise<{ id: string; role: string | null } | null> {
  const h = req.headers.get("Authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: prof } = await admin
    .from(PROFILE_TABLE)
    .select("role")
    .eq(PROFILE_ID_COL, data.user.id)
    .maybeSingle();
  return { id: data.user.id, role: (prof as { role?: string } | null)?.role ?? null };
}

export async function countAdmins(admin: SupabaseClient): Promise<number> {
  const { count } = await admin
    .from(PROFILE_TABLE)
    .select(PROFILE_ID_COL, { count: "exact", head: true })
    .eq("role", "admin");
  return count ?? 0;
}
