import { Platform } from "react-native";

const PRODUCTION_API_URL = "https://ubs-event.onrender.com/api";

/**
 * Resolves the Express backend base URL across Expo Web, Android Emulator, iOS Simulator,
 * or physical devices via EXPO_PUBLIC_API_URL, falling back to the live Render API on deployed web origins.
 */
export function getApiBaseUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, "");
  }
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const hostname = String(window.location?.hostname || "").toLowerCase();
    if (hostname && hostname !== "localhost" && hostname !== "127.0.0.1") {
      return PRODUCTION_API_URL;
    }
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:5000/api";
  }
  return "http://localhost:5000/api";
}
