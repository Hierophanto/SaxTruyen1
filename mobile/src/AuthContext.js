import { createContext, useContext, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);
const LOGGED_OUT = { user: null, token: null };

// ponytail: token kept in memory only (spec) — lost on app restart; persisting it would need AsyncStorage.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(LOGGED_OUT);

  async function login(username, password) {
    const { user, token } = await api('/api/auth/login', { method: 'POST', body: { username, password } });
    setSession({ user, token });
  }

  async function logout() {
    await api('/api/auth/logout', { method: 'POST', token: session.token }).catch(() => {});
    setSession(LOGGED_OUT);
  }

  // Server says the token is no longer valid (401): forget it locally.
  const expire = () => setSession(LOGGED_OUT);

  return <AuthContext.Provider value={{ ...session, login, logout, expire }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
