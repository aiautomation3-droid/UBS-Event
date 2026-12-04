import { Platform, StyleSheet, View } from "react-native";
import { COLORS } from "../constants/theme.js";

/**
 * Keeps the app strictly in a mobile-phone frame (max 440px) even when previewed on desktop web.
 */
export default function MobileFrame({ children }) {
  if (Platform.OS !== "web") {
    return <View style={styles.nativeContainer}>{children}</View>;
  }

  return (
    <View style={styles.webBackdrop}>
      <View style={styles.mobileShell}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  nativeContainer: {
    flex: 1,
    backgroundColor: COLORS.bg
  },
  webBackdrop: {
    flex: 1,
    backgroundColor: "#0f172a",
    alignItems: "center",
    justifyContent: "center"
  },
  mobileShell: {
    flex: 1,
    width: "100%",
    maxWidth: 440,
    backgroundColor: COLORS.bg,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "#1e293b",
    overflow: "hidden"
  }
});
