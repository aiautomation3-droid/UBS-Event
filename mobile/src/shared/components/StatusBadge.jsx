import { StyleSheet, Text, View } from "react-native";
import { COLORS, FONTS } from "../constants/theme.js";

const TONE_STYLES = {
  success: { bg: COLORS.successSoft, text: "#065f46" },
  warning: { bg: COLORS.warningSoft, text: "#92400e" },
  danger: { bg: COLORS.dangerSoft, text: "#991b1b" },
  info: { bg: COLORS.infoSoft, text: "#075985" },
  girl: { bg: COLORS.girlBg, text: COLORS.girlText },
  boy: { bg: COLORS.boyBg, text: COLORS.boyText },
  replaced: { bg: "#ede9fe", text: "#6d28d9" },
  neutral: { bg: "#f1f5f9", text: "#475569" }
};

export default function StatusBadge({ label, tone = "neutral" }) {
  const palette = TONE_STYLES[tone] || TONE_STYLES.neutral;
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: "flex-start"
  },
  text: {
    fontSize: 11,
    fontFamily: FONTS.bold
  }
});
