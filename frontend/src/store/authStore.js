import { create } from 'zustand';
import { authApi } from '../api/client';

export const useAuthStore = create((set, get) => ({
  user:  null,
  token: null,
  loading: true,

  init: async () => {
    const token = localStorage.getItem('grace_token');
    if (!token) { set({ loading: false }); return; }
    try {
      const { data } = await authApi.me();
      set({ user: data, token, loading: false });
    } catch {
      localStorage.removeItem('grace_token');
      set({ loading: false });
    }
  },

  /**
   * Password step. Returns null when signed in straight away (2FA switched off on the server),
   * otherwise the two-factor challenge: { two_factor: 'verify' | 'setup', challenge, … }.
   */
  login: async (email, password) => {
    const { data } = await authApi.login({ email, password });
    if (data.token) { get().signIn(data); return null; }
    return data;
  },

  /** Store the API token from a completed login (password, or password + authenticator code). */
  signIn: ({ token, user }) => {
    localStorage.setItem('grace_token', token);
    set({ user, token });
  },

  logout: async () => {
    try { await authApi.logout(); } catch {}
    localStorage.removeItem('grace_token');
    set({ user: null, token: null });
  },

  hasPermission: (key) => {
    const { user } = get();
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return user.permissions?.includes(key) || user.permissions?.includes('*');
  },

  hasRole: (...roles) => {
    const { user } = get();
    return user && roles.includes(user.role);
  },
}));
