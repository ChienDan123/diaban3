// YÊU CẦU (KPI2): hàm dùng chung cho Edge Function (tên đăng nhập, mật khẩu, kiểm tra người gọi). KPI2-MARK:20
// Quy tắc chuẩn hóa giữ GIỐNG src/lib/authUtils.js.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';

export type Svc = SupabaseClient;
export const FAKE_DOMAIN = 'kpi.local';
export const ROLES = ['admin', 'leader', 'deputy', 'member'];

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

export function preflight(req: Request): Response | null {
  return req.method === 'OPTIONS' ? new Response('ok', { headers: corsHeaders }) : null;
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function serviceClient(): Svc {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
  return /^[a-z0-9._-]{3,30}$/.test(s) ? s : null;
}

export function usernameToEmail(raw: unknown): string | null {
  const u = normalizeUsername(raw);
  return u ? `${u}@${FAKE_DOMAIN}` : null;
}

// Trả về chuỗi lỗi, hoặc null nếu hợp lệ.
export function validatePassword(pw: unknown, username: string): string | null {
  if (typeof pw !== 'string' || pw.length < 8) return 'Mật khẩu tối thiểu 8 ký tự';
  if (!/[A-Z]/.test(pw)) return 'Mật khẩu cần có chữ hoa';
  if (!/[a-z]/.test(pw)) return 'Mật khẩu cần có chữ thường';
  if (!/[0-9]/.test(pw)) return 'Mật khẩu cần có chữ số';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Mật khẩu cần có ký tự đặc biệt';
  if (pw.toLowerCase() === String(username || '').trim().toLowerCase()) return 'Mật khẩu không được trùng tên đăng nhập';
  return null;
}

// Xác thực người gọi bằng JWT trong header Authorization. Khóa anon không phải người dùng nên trả null.
export async function getCaller(req: Request, service: Svc): Promise<{ id: string; role: string } | null> {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await service.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: prof } = await service
    .from('profiles')
    .select('role, is_locked')
    .eq('id', data.user.id)
    .maybeSingle();
  if (!prof || prof.is_locked) return null;
  return { id: data.user.id, role: String(prof.role) };
}
