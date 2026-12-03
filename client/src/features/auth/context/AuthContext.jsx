import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setAccessToken } from "../../../shared/api/axiosClient.js";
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
        const data = await refreshRequest();
        if (!active) return;
        setAccessToken(data.accessToken);
        setUser(data.user);
      } catch {
        if (!active) return;
        setAccessToken(null);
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

  const login = useCallback(
    async ({ email, password }) => {
      queryClient.clear();
      const data = await loginRequest({ email, password });
      setAccessToken(data.accessToken);
      setUser(data.user);
      return data.user;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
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
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
