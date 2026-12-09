(trống, file mới)

THAY BẰNG:

```ts
// YÊU CẦU (KPI2): tiện ích dùng chung cho các Edge Function, không ghi log mật khẩu hay email. KPI2-MARK:20
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

export const ROLES = ["admin", "leader", "deputy", "member"] as const;

const corsHeaders = {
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

export function preflight(req: Request): Response | null {
  return req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders }) : null;
}

export async function readBody(req: Request): Promise<Record<string, any>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? b : {};
  } catch {
    return {};
  }
}

// Chữ thường, không dấu, 3–30 ký tự gồm a-z 0-9 . _ -
export function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return /^[a-z0-9._-]{3,30}$/.test(s) ? s : null;
}

export const usernameToEmail = (u: string): string => `${u}@kpi.local`;

export function validatePassword(pw: unknown, username?: string): string | null {
  if (typeof pw !== "string" || pw.length < 8) return "Mật khẩu tối thiểu 8 ký tự";
  if (!/[A-Z]/.test(pw)) return "Mật khẩu cần có chữ hoa";
  if (!/[a-z]/.test(pw)) return "Mật khẩu cần có chữ thường";
  if (!/[0-9]/.test(pw)) return "Mật khẩu cần có chữ số";
  if (!/[^A-Za-z0-9]/.test(pw)) return "Mật khẩu cần có ký tự đặc biệt";
  if (username && pw.toLowerCase() === username.toLowerCase()) return "Mật khẩu không được trùng tên đăng nhập";
  return null;
}

// Khóa service_role chỉ nằm ở đây (biến môi trường do Supabase cấp cho Edge Function)
export function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Xác định người gọi bằng JWT. Khóa anon hoặc JWT sai thì trả null.
export async function getCaller(req: Request, admin: ReturnType<typeof adminClient>) {
  const h = req.headers.get("Authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: p } = await admin.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return { id: data.user.id, role: String(p?.role ?? "") };
}
