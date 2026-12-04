import { Platform } from "react-native";

/**
 * Resolves the Express backend base URL across Expo Web, Android Emulator, iOS Simulator,
 * or physical devices via EXPO_PUBLIC_API_URL.
 */
export function getApiBaseUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, "");
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:5000/api";
  }
  return "http://localhost:5000/api";
}
