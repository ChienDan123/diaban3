// YÊU CẦU (KPI2): tiện ích dùng chung cho Edge Function (CORS, ping, kiểm quyền bằng JWT). KPI2-MARK:20
import { createClient } from "npm:@supabase/supabase-js@2";

// YÊU CẦU (KPI2): vai trò là giá trị thật của bảng profiles; quyền admin là cờ is_admin, không phải vai trò. KPI2-MARK:20
export const ROLES = ["member", "lead", "deputy", "manager"];

export type Admin = ReturnType<typeof adminClient>;

// Trả các cột vai trò để ghi vào profiles; chỉ đụng is_admin khi người gọi nói rõ.
export function roleFields(role: string, isAdmin?: boolean): Record<string, unknown> {
  const fields: Record<string, unknown> = { role: ROLES.includes(role) ? role : "member" };
  if (typeof isAdmin === "boolean") fields.is_admin = isAdmin;
  return fields;
}

// YÊU CẦU (KPI2): tên đăng nhập 3–30 ký tự chữ thường không dấu, số, dấu chấm, gạch dưới; chỉ lưu ở profiles.username. KPI2-MARK:20
export const USERNAME_RE = /^[a-z0-9._]{3,30}$/;

export function normalizeUsername(value: unknown): string | null {
  const s = String(value ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  return USERNAME_RE.test(s) ? s : null;
}

// Trả null nếu đạt, ngược lại trả danh sách điều còn thiếu.
export function passwordProblem(password: string, username: string | null): string | null {
  const miss: string[] = [];
  if (password.length < 8) miss.push("tối thiểu 8 ký tự");
  if (!/[a-z]/.test(password)) miss.push("chữ thường");
  if (!/[A-Z]/.test(password)) miss.push("chữ hoa");
  if (!/[0-9]/.test(password)) miss.push("chữ số");
  if (!/[^A-Za-z0-9]/.test(password)) miss.push("ký tự đặc biệt");
  if (username && password.toLowerCase() === username.toLowerCase()) miss.push("khác tên đăng nhập");
  return miss.length ? miss.join(", ") : null;
}

// Email giả duy nhất, không suy ra từ tên đăng nhập nên đổi tên không làm trùng email.
export const makeAppEmail = (): string => "u" + crypto.randomUUID().replace(/-/g, "") + "@app.invalid";

export function profileRow(id: string, username: string, fields: Record<string, unknown>, fullName: string): Record<string, unknown> {
  return { id, username, full_name: fullName, active: true, disabled: false, must_change_password: true, ...fields };
}

// Đếm admin theo cờ is_admin; onlyActive=false đếm cả tài khoản bị khóa.
export async function countAdmins(admin: Admin, onlyActive = true): Promise<number> {
  let q = admin.from("profiles").select("id", { count: "exact", head: true }).eq("is_admin", true);
  if (onlyActive) q = q.eq("active", true).eq("disabled", false);
  const { count, error } = await q;
  if (error) throw new Error("count_admins_failed");
  return count ?? 0;
}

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
export async function getCaller(req: Request, admin: Admin) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: p } = await admin.from("profiles").select("role, username, is_admin, active, disabled, must_change_password").eq("id", data.user.id).maybeSingle();
  // YÊU CẦU (KPI2): không có hồ sơ, bị khóa hoặc chưa kích hoạt thì không phải người gọi hợp lệ; admin là cờ is_admin. KPI2-MARK:20
  if (!p || p.active === false || p.disabled === true) return null;
  return { id: data.user.id, role: String(p.role ?? ""), username: (p.username ?? null) as string | null, isAdmin: Boolean(p.is_admin) };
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
// YÊU CẦU (KPI2): body là Record<string, unknown>, không dùng any. KPI2-MARK:20
export function serveFn(name: string, run: (body: Record<string, unknown>, req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (req.method !== "POST") return fail("Phương thức không hợp lệ", 405);
    // YÊU CẦU (KPI2): chỉ nhận body là object; ping trả lời trước khi kiểm quyền. KPI2-MARK:25
    let body: Record<string, unknown> = {};
    try {
      const parsed = await req.json();
      body = parsed && typeof parsed === "object" ? parsed : {};
    } catch { body = {}; }
    // YÊU CẦU (KPI2): ping trả { ok: true, ping: true, name }, khớp README-functions và Kiểm tra hệ thống (chỉ đọc data.ok). KPI2-MARK:25
    if (body.ping === true) return json({ ok: true, ping: true, name });
    try {
      return await run(body, req);
    } catch (e) {
      console.error(name, (e as Error)?.name ?? "error");
      return fail("Lỗi máy chủ. Vui lòng thử lại.", 500);
    }
  });
}
