import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getCurrentUser,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  STATE_SYNC_EVENT,
} from '../services/api';

const AuthContext = createContext(null);

export const ROLE_HOME_ROUTES = {
  donor: '/donor',
  ngo: '/ngo',
  volunteer: '/volunteer',
  shelter: '/shelter',
  admin: '/admin',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUser());

  useEffect(() => {
    const syncAuth = () => {
      setUser(getCurrentUser());
    };
    window.addEventListener('storage', syncAuth);
    window.addEventListener(STATE_SYNC_EVENT, syncAuth);
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener(STATE_SYNC_EVENT, syncAuth);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const loggedIn = await apiLogin(email, password);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(async (payload) => {
    const created = await apiRegister(payload);
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  const switchDemoAccount = useCallback(async (email, password = 'demo123') => {
    const loggedIn = await apiLogin(email, password);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        logout,
        switchDemoAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
