import { Platform, StyleSheet, Text, View } from "react-native";

export default function EventIdChip({ studentId, large = false }) {
  return (
    <View style={[styles.chip, large && styles.chipLarge]}>
      <Text style={[styles.text, large && styles.textLarge]}>
        {`Bib no. : ${studentId}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    backgroundColor: "#eef2ff",
    borderColor: "#c7d2fe",
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start"
  },
  chipLarge: {
    paddingHorizontal: 11,
    paddingVertical: 5
  },
  text: {
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
    fontWeight: "800",
    fontSize: 12.5,
    color: "#3730a3"
  },
  textLarge: {
    fontSize: 15.5
  }
});
