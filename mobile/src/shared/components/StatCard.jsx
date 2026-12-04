import { StyleSheet, Text, View } from "react-native";
import { COLORS, FONTS } from "../constants/theme.js";

export default function StatCard({ label, value, color = COLORS.text, sub }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.value, { color }]}>{value}</Text>
      {sub ? (
        <Text style={styles.sub} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: "46%",
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12
  },
  label: {
    fontSize: 10.5,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
    textTransform: "uppercase"
  },
  value: {
    fontSize: 22,
    fontFamily: FONTS.extrabold,
    marginTop: 4
  },
  sub: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    marginTop: 2
  }
});
