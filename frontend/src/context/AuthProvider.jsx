import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AuthContext } from './authContext';
import { getErrorMessage, setUnauthorizedHandler } from '../services/api';
import { fetchProfile, loginUser, registerUser } from '../services/authService';
import { TOKEN_STORAGE_KEY } from '../utils/constants';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [isInitializing, setIsInitializing] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));
  const [authRestoreError, setAuthRestoreError] = useState('');
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const hasShownExpiryToast = useRef(false);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setAuthRestoreError('');
  }, []);

  const retryAuthRestore = useCallback(() => {
    setAuthRestoreError('');
    setIsInitializing(true);
    setRestoreAttempt((attempt) => attempt + 1);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    hasShownExpiryToast.current = false;
    setAuthRestoreError('');
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  // Logout is client-side because the backend uses stateless JWTs without a logout endpoint
  const logout = useCallback(
    (message) => {
      clearSession();
      if (message) {
        toast.success(message);
      }
    },
    [clearSession]
  );

  // Register global 401 handler so expired tokens clear session and inform the user once
  useEffect(() => {
    setUnauthorizedHandler((message) => {
      clearSession();
      if (!hasShownExpiryToast.current) {
        hasShownExpiryToast.current = true;
        toast.error(message);
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore user session on page refresh using the saved token and GET /api/auth/profile
  useEffect(() => {
    let isCancelled = false;

    const initializeAuth = async () => {
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!savedToken) {
        setIsInitializing(false);
        return;
      }

      try {
        const result = await fetchProfile();
        if (!isCancelled) {
          setUser(result.user);
          setToken(savedToken);
        }
      } catch (error) {
        if (!isCancelled) {
          if (error?.response?.status === 401) {
            clearSession();
          } else {
            setUser(null);
            setAuthRestoreError(
              getErrorMessage(error, 'Could not verify your session. Please try again.')
            );
          }
        }
      } finally {
        if (!isCancelled) {
          setIsInitializing(false);
        }
      }
    };

    initializeAuth();
    return () => {
      isCancelled = true;
    };
  }, [clearSession, restoreAttempt]);

  const login = useCallback(
    async (credentials) => {
      const result = await loginUser(credentials);
      persistSession(result.token, result.user);
      return result.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const result = await registerUser(payload);
      persistSession(result.token, result.user);
      return result.user;
    },
    [persistSession]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isInitializing,
      authRestoreError,
      login,
      register,
      logout,
      retryAuthRestore,
      setUser,
    }),
    [user, token, isInitializing, authRestoreError, login, register, logout, retryAuthRestore]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
