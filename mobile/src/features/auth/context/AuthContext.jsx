import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setAccessToken, setAuthFailureHandler } from "../../../shared/api/axiosClient.js";
import {
  clearRefreshToken,
  loadRefreshToken,
  saveRefreshToken
} from "../../../shared/utils/tokenStorage.js";
import { loginRequest, logoutRequest, refreshRequest } from "../api/authApi.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      try {
        const storedRefresh = await loadRefreshToken();
        if (!storedRefresh) {
          if (active) setIsInitializing(false);
          return;
        }
        const data = await refreshRequest(storedRefresh);
        if (!active) return;
        setAccessToken(data.accessToken);
        setUser(data.user);
      } catch {
        if (!active) return;
        setAccessToken(null);
        await clearRefreshToken();
        setUser(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    }

    bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setAuthFailureHandler(() => {
      setUser(null);
      queryClient.clear();
    });
    return () => setAuthFailureHandler(null);
  }, [queryClient]);

  const login = useCallback(
    async (credentials) => {
      queryClient.clear();
      const data = await loginRequest(credentials);
      setAccessToken(data.accessToken);
      if (data.refreshToken) {
        await saveRefreshToken(data.refreshToken);
      }
      setUser(data.user);
      return data.user;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    await queryClient.cancelQueries();
    setAccessToken(null);
    await clearRefreshToken();
    setUser(null);
    queryClient.clear();
    try {
      await logoutRequest();
    } catch {
      // Ignore network errors on logout
    }
  }, [queryClient]);

  const updateUserSchool = useCallback((schoolPatch) => {
    setUser((prev) => {
      if (!prev || !prev.school) return prev;
      return { ...prev, school: { ...prev.school, ...schoolPatch } };
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      logout,
      updateUserSchool
    }),
    [user, isInitializing, login, logout, updateUserSchool]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
