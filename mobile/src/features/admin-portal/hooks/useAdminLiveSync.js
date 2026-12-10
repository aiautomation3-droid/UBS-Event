import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import { getAdminSyncVersion } from "../api/adminApi.js";

const SYNC_POLL_MS = 3000;

function isWebTabVisible() {
  if (Platform.OS !== "web" || typeof document === "undefined") {
    return true;
  }
  return document.visibilityState !== "hidden";
}

/**
 * Watches the server's lightweight sync version every 3 seconds while the Admin Portal
 * is visible and invalidates Admin queries immediately when teachers or admins mutate data.
 */
export function useAdminLiveSync() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const isAdmin = isAuthenticated && user?.role === "admin";
  const [isForeground, setIsForeground] = useState(
    () => AppState.currentState === "active" && isWebTabVisible()
  );
  const lastVersionRef = useRef(null);

  useEffect(() => {
    if (!isAdmin) {
      lastVersionRef.current = null;
      return undefined;
    }

    const syncVisibility = () => {
      const active = AppState.currentState === "active" && isWebTabVisible();
      setIsForeground(active);
      if (active) {
        queryClient.invalidateQueries({ queryKey: ["admin-sync-version"] });
      }
    };

    const appStateSub = AppState.addEventListener("change", syncVisibility);

    if (Platform.OS === "web" && typeof document !== "undefined" && typeof window !== "undefined") {
      document.addEventListener("visibilitychange", syncVisibility);
      window.addEventListener("focus", syncVisibility);
      return () => {
        appStateSub.remove();
        document.removeEventListener("visibilitychange", syncVisibility);
        window.removeEventListener("focus", syncVisibility);
      };
    }

    return () => {
      appStateSub.remove();
    };
  }, [isAdmin, queryClient]);

  const syncQuery = useQuery({
    queryKey: ["admin-sync-version"],
    queryFn: getAdminSyncVersion,
    enabled: isAdmin && isForeground,
    staleTime: 0,
    refetchInterval: isAdmin && isForeground ? SYNC_POLL_MS : false,
    refetchIntervalInBackground: false
  });

  useEffect(() => {
    const nextVersion = syncQuery.data;
    if (nextVersion == null) return;

    if (lastVersionRef.current === null) {
      lastVersionRef.current = nextVersion;
      return;
    }

    if (lastVersionRef.current !== nextVersion) {
      lastVersionRef.current = nextVersion;
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    }
  }, [syncQuery.data, queryClient]);
}
