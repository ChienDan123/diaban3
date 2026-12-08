// YÊU CẦU (KPI): Supabase client cho dữ liệu thật; trả null nếu thiếu khóa để data.js dùng chế độ mẫu KPI-MARK:20
import { createClient } from '@supabase/supabase-js';
// YÊU CẦU (KPI2): nơi lưu phiên theo lựa chọn ghi nhớ KPI2-MARK:36
import { createAuthStorage } from './sessionStore.js';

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
        flowType: 'pkce',
        // YÊU CẦU (KPI2): lưu phiên theo lựa chọn ghi nhớ KPI2-MARK:36
        storage: createAuthStorage()
      }
    });
  }
  return client;
}

export const supabase = getSupabase();
