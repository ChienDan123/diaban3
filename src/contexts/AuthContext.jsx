// YÊU CẦU (KPI): AuthContext — phiên đăng nhập, hồ sơ, chờ cấp quyền, chế độ demo KPI-MARK:30
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, DEMO_MODE, demoStore, getOAuthRedirectTo } from '../lib/supabase.js';

const AuthContext = createContext(null);
const DEMO_SESSION_KEY = 'demo_session';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async (userId) => {
    if (DEMO_MODE) return demoStore.currentUser();
    const { data, error: err } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (err) throw err;
    return data;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (DEMO_MODE) {
        const saved = localStorage.getItem(DEMO_SESSION_KEY);
        if (saved === '1') {
          const p = demoStore.currentUser();
          setSession({ user: { id: p?.id, email: p?.email } });
          setProfile(p);
        } else {
          setSession(null);
          setProfile(null);
        }
        setLoading(false);
        return;
      }
      const { data: { session: s } } = await supabase.auth.getSession();
      setSession(s || null);
      if (s?.user) {
        setProfile(await loadProfile(s.user.id));
      } else {
        setProfile(null);
      }
    } catch (e) {
      console.error(e);
      setError(e.message || 'Có lỗi khi tải hồ sơ.');
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  useEffect(() => {
    refresh();
    if (DEMO_MODE) return;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s || null);
      if (s?.user) {
        loadProfile(s.user.id)
          .then(setProfile)
          .catch((e) => setError(e.message));
      } else {
        setProfile(null);
      }
    });
    return () => sub?.subscription?.unsubscribe();
  }, [refresh, loadProfile]);

  const signInWithGoogle = useCallback(async () => {
    setError('');
    if (DEMO_MODE) {
      localStorage.setItem(DEMO_SESSION_KEY, '1');
      const p = demoStore.currentUser();
      setSession({ user: { id: p?.id, email: p?.email } });
      setProfile(p);
      return;
    }
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: getOAuthRedirectTo() }
    });
    if (err) setError(err.message);
  }, []);

  const signOut = useCallback(async () => {
    if (DEMO_MODE) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      setSession(null);
      setProfile(null);
      return;
    }
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    // Xoá cache dữ liệu đã tải để không lộ dữ liệu giữa các phiên.
    try {
      if ('caches' in window) await caches.delete('du-lieu-da-tai');
    } catch (_) { /* bỏ qua */ }
  }, []);

  return (
    <AuthContext.Provider
      value={{ session, profile, loading, error, signInWithGoogle, signOut, refresh, isDemo: DEMO_MODE }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng trong AuthProvider');
  return ctx;
}
