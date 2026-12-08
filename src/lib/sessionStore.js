// YÊU CẦU (KPI2): ghi nhớ đăng nhập thì lưu lâu dài, không thì chỉ lưu trong thẻ đang mở. KPI2-MARK:36
const FLAG = 'kpi_remember';

export function setRemember(value, env = globalThis) {
  try {
    env.localStorage.setItem(FLAG, value ? '1' : '0');
  } catch (e) {}
}

export function createAuthStorage(env = globalThis) {
  const remembered = () => env.localStorage.getItem(FLAG) !== '0';
  return {
    getItem(key) {
      try {
        return (remembered() ? env.localStorage : env.sessionStorage).getItem(key);
      } catch (e) {
        return null;
      }
    },
    setItem(key, value) {
      try {
        const keep = remembered();
        (keep ? env.sessionStorage : env.localStorage).removeItem(key);
        (keep ? env.localStorage : env.sessionStorage).setItem(key, value);
      } catch (e) {}
    },
    removeItem(key) {
      try {
        env.localStorage.removeItem(key);
        env.sessionStorage.removeItem(key);
      } catch (e) {}
    }
  };
}
