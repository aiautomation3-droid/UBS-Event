import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS, FONTS } from "../constants/theme.js";

const ToastContext = createContext(null);

const BORDER_MAP = {
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
  error: "#ef4444",
  info: COLORS.primary
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "info") => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {children}
        {toast ? (
          <View
            pointerEvents="none"
            style={[
              styles.toastBox,
              { borderLeftColor: BORDER_MAP[toast.type] || COLORS.primary }
            ]}
          >
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

const styles = StyleSheet.create({
  toastBox: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 76,
    backgroundColor: "#0f172a",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 9999
  },
  toastText: {
    color: "#ffffff",
    fontSize: 13,
    fontFamily: FONTS.semibold
  }
});
