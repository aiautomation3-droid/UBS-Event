import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const REFRESH_KEY = "event_portal_refresh_token";

export async function saveRefreshToken(token) {
  if (!token) return;
  if (Platform.OS === "web") {
    try {
      window.localStorage.setItem(REFRESH_KEY, token);
    } catch {
      // Ignore storage errors
    }
    return;
  }
  await SecureStore.setItemAsync(REFRESH_KEY, token);
}

export async function loadRefreshToken() {
  if (Platform.OS === "web") {
    try {
      return window.localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function clearRefreshToken() {
  if (Platform.OS === "web") {
    try {
      window.localStorage.removeItem(REFRESH_KEY);
    } catch {
      // Ignore
    }
    return;
  }
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}
