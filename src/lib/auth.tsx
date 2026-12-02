'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  clearAccessToken,
  refreshAccessToken,
  setAccessToken,
} from '@/lib/api';
import type { AuthTokensResponse } from '@/types/api';

interface AuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, senha: string) => Promise<void>;
  cadastrar: (nome: string, email: string, senha: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const token = await refreshAccessToken();
    const ok = Boolean(token);
    setIsAuthenticated(ok);
    return ok;
  }, []);

  useEffect(() => {
    let active = true;
    refreshAccessToken()
      .then((token) => {
        if (active) {
          setIsAuthenticated(Boolean(token));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, senha: string) => {
    const res = await apiFetch<AuthTokensResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
      skipAuthRefresh: true,
    });

    setAccessToken(res.access_token);
    setIsAuthenticated(true);
  }, []);

  const cadastrar = useCallback(async (nome: string, email: string, senha: string) => {
    const res = await apiFetch<AuthTokensResponse>('/auth/cadastro', {
      method: 'POST',
      body: JSON.stringify({ nome, email, senha }),
      skipAuthRefresh: true,
    });

    setAccessToken(res.access_token);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch<void>('/auth/logout', {
        method: 'POST',
      });
    } catch {
      // Even if token already expired, clear local auth state
    } finally {
      clearAccessToken();
      setIsAuthenticated(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        login,
        cadastrar,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider');
  }
  return ctx;
}
