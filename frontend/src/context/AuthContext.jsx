import { createContext, useMemo, useState } from 'react';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('userInfo') || 'null');
    } catch {
      return null;
    }
  });

  const value = useMemo(() => ({
    user,
    login(userData) {
      setUser(userData);
      localStorage.setItem('userInfo', JSON.stringify(userData));
    },
    logout() {
      setUser(null);
      localStorage.removeItem('userInfo');
    }
  }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
