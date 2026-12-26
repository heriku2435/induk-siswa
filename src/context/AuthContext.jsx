import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { INTERNAL_ADMIN_DOMAIN, UNAUTHORIZED_MESSAGE } from '../lib/constants.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [allowedUser, setAllowedUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const verifyAllowedUser = useCallback(async (activeSession) => {
    if (!activeSession?.user?.email) {
      setAllowedUser(null);
      return null;
    }

    const email = activeSession.user.email.trim().toLowerCase();
    const { data, error } = await supabase
      .from('allowed_users')
      .select('id, email, full_name, role, is_active')
      .ilike('email', email)
      .maybeSingle();

    if (error || !data || !data.is_active) {
      await supabase.auth.signOut();
      setSession(null);
      setUser(null);
      setAllowedUser(null);
      setAuthError(UNAUTHORIZED_MESSAGE);
      return null;
    }

    setAllowedUser(data);
    setAuthError('');

    // Perbarui user_profiles secara diam-diam tanpa menghalangi login
    supabase
      .from('user_profiles')
      .upsert(
        {
          id: activeSession.user.id,
          email,
          full_name:
            data.full_name ||
            activeSession.user.user_metadata?.full_name ||
            activeSession.user.user_metadata?.name ||
            email.split('@')[0],
          avatar_url: activeSession.user.user_metadata?.avatar_url || '',
          last_login_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .then(() => {});

    return data;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    async function init() {
      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession();

        if (!isMounted) return;

        if (initialSession) {
          setSession(initialSession);
          setUser(initialSession.user);
          await verifyAllowedUser(initialSession);
        } else {
          setSession(null);
          setUser(null);
          setAllowedUser(null);
        }
      } catch (err) {
        console.error('Auth init error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT' || !nextSession) {
        setSession(null);
        setUser(null);
        setAllowedUser(null);
        setLoading(false);
        return;
      }

      setSession(nextSession);
      setUser(nextSession.user);
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        await verifyAllowedUser(nextSession);
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [verifyAllowedUser]);

  const signInWithGoogle = async () => {
    setAuthError('');
    if (!isSupabaseConfigured) {
      throw new Error('Konfigurasi Supabase (.env) belum diatur.');
    }

    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          hd: 'belajar.id',
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      setAuthError(error.message);
      throw error;
    }
  };

  const signInSuperAdmin = async (username, password) => {
    setAuthError('');
    if (!isSupabaseConfigured) {
      throw new Error('Konfigurasi Supabase (.env) belum diatur.');
    }

    const cleanUsername = String(username || '').trim().toLowerCase();
    if (!cleanUsername || !password) {
      throw new Error('Username dan password wajib diisi.');
    }

    // Petakan username tanpa '@' otomatis menjadi domain internal sekolah
    const mappedEmail = cleanUsername.includes('@')
      ? cleanUsername
      : `${cleanUsername}@${INTERNAL_ADMIN_DOMAIN}`;

    const { data, error } = await supabase.auth.signInWithPassword({
      email: mappedEmail,
      password,
    });

    if (error) {
      const msg = error.message === 'Invalid login credentials'
        ? 'Username atau password salah. Silakan periksa kembali.'
        : error.message;
      setAuthError(msg);
      throw new Error(msg);
    }

    const verified = await verifyAllowedUser(data.session);
    if (!verified) {
      throw new Error(UNAUTHORIZED_MESSAGE);
    }

    return verified;
  };

  const signOut = async () => {
    setAuthError('');
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setAllowedUser(null);
  };

  const clearAuthError = () => setAuthError('');

  const role = allowedUser?.role || null;
  const isSuperAdmin = role === 'super_admin';
  const isKepsek = role === 'kepsek';
  const isOperator = role === 'operator';

  const value = {
    session,
    user,
    allowedUser,
    role,
    isSuperAdmin,
    isKepsek,
    isOperator,
    loading,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInSuperAdmin,
    signOut,
    verifyAllowedUser,
    isConfigured: isSupabaseConfigured,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
