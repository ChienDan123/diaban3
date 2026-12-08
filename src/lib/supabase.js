// YÊU CẦU (KPI): Supabase client cho dữ liệu thật; trả null nếu thiếu khóa để data.js dùng chế độ mẫu KPI-MARK:20
import { createClient } from '@supabase/supabase-js';

// YÊU CẦU (KPI): đọc khóa theo dạng Vite thay được KPI-MARK:20
const env = import.meta.env || {};
const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;

let client = null;

/** Trả về client dùng chung; nếu thiếu khóa thì trả null. */
export function getSupabase() {
  if (!url || !anonKey) return null;
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      }
    });
  }
  return client;
}

export const supabase = getSupabase();
