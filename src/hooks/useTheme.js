// YÊU CẦU (KPI): chế độ sáng/tối, lưu localStorage, tôn trọng prefers-color-scheme KPI-MARK:37
import { useCallback, useEffect, useState } from 'react';

const KEY = 'theme';

function apply(theme) {
  const root = document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
}

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem(KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => { apply(theme); }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (_) { /* bỏ qua */ }
      return next;
    });
  }, []);

  return { theme, dark: theme === 'dark', toggle };
}
