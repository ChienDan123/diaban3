// YÊU CẦU (KPI): đăng nhập Google qua Supabase, chờ cấp quyền nếu email chưa được mời KPI-MARK:30
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getSupabase, supabase } from '../lib/supabase.js';
import { resetSample } from '../lib/data.js';
// YÊU CẦU (KPI): kiểm trạng thái kích hoạt KPI-MARK:36
import { resolveAccess } from '../lib/access.js';
import { canManage } from '../lib/roles.js';

const AuthContext = createContext(null);

const SAMPLE_USER = {
  id: 'u-manager',
  email: 'quan.ly@vi-du.com',
  full_name: 'Nguyễn Quản Lý',
  role: 'manager',
  is_admin: true,
  avatar_url: '',
  active: true
};

export function AuthProvider({ children }) {
  const sb = getSupabase();
  const [loading, setLoading] = useState(!!sb);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(sb ? null : SAMPLE_USER);
  const [pending, setPending] = useState(false); // email chưa được mời

  useEffect(() => {
    if (!sb) {
      setLoading(false);
      return;
    }
    let alive = true;
    (async () => {
      const { data } = await sb.auth.getSession();
      if (!alive) return;
      setSession(data.session || null);
      if (data.session?.user) {
        await loadProfile(data.session.user);
      }
      setLoading(false);
    })();

    // YÊU CẦU (KPI): gọi Supabase ngoài callback để không treo khóa phiên KPI-MARK:36
    const { data: sub } = sb.auth.onAuthStateChange((_evt, s) => {
      setSession(s || null);
      if (s?.user) setTimeout(() => { if (alive) loadProfile(s.user); }, 0);
      else setProfile(null);
    });
    return () => {
      alive = false;
      sub?.subscription?.unsubscribe?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadProfile = async (user) => {
    try {
      const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (error) throw error;
      if (data) {
        // YÊU CẦU (KPI): hồ sơ active=false không được vào KPI-MARK:36
        const access = resolveAccess(data);
        setProfile(access.profile);
        setPending(access.pending);
        return;
      }
      // Chưa có hồ sơ: kiểm tra email có trong invites không.
      const { data: inv } = await sb
        .from('invites')
        .select('id')
        .eq('email', String(user.email || '').toLowerCase())
        .maybeSingle();
      if (inv) {
        // Có lời mời: trigger trong schema.sql sẽ tạo hồ sơ. Chờ một nhịp rồi đọc lại.
        await new Promise((r) => setTimeout(r, 600));
        const { data: p2 } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
        if (p2) {
          // YÊU CẦU (KPI): hồ sơ active=false không được vào KPI-MARK:36
          const access = resolveAccess(p2);
          setProfile(access.profile);
          setPending(access.pending);
          return;
        }
      }
      setProfile(null);
      setPending(true);
    } catch (e) {
      setProfile(null);
      setPending(true);
    }
  };

  const signInGoogle = async () => {
    if (!sb) return;
    const redirectTo = window.location.origin + import.meta.env.BASE_URL;
    await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  };

  const signOut = async () => {
    if (sb) await sb.auth.signOut();
    try {
      if ('caches' in window) await caches.delete('du-lieu-da-tai');
    } catch (e) {}
    setProfile(null);
    setPending(false);
    setSession(null);
    if (!sb) {
      resetSample();
      window.location.reload();
    }
  };

  const value = useMemo(
    () => ({ loading, session, profile, pending, signInGoogle, signOut, isManager: canManage(profile), isAdmin: Boolean(profile?.is_admin) }),
    [loading, session, profile, pending]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng trong AuthProvider');
  return ctx;
}
