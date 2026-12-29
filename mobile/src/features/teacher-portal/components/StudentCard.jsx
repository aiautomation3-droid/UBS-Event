import { Pressable, StyleSheet, Text, View } from "react-native";
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";

export default function StudentCard({ student, onPress }) {
  let cardBg = COLORS.surface;
  let statusBadge = <StatusBadge label="Pending Review" tone="neutral" />;

  if (student.status === "confirmed") {
    cardBg = "#ecfdf5";
    statusBadge = <StatusBadge label="✓ Confirmed" tone="success" />;
  } else if (student.status === "absent") {
    cardBg = "#fffbeb";
    statusBadge = <StatusBadge label={`Not Coming: ${student.absentReason}`} tone="warning" />;
  } else if (student.status === "rejected") {
    cardBg = "#fef2f2";
    statusBadge = <StatusBadge label={`Rejected: ${student.rejectReason}`} tone="danger" />;
  }

  return (
    <Pressable style={[styles.card, { backgroundColor: cardBg }]} onPress={() => onPress(student)}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{student.name}</Text>
          {student.name !== student.originalName && (
            <Text style={styles.origText}>Original: {student.originalName}</Text>
          )}
        </View>
        <EventIdChip studentId={student.studentId} />
      </View>

      <View style={styles.badgesRow}>
        {statusBadge}
        <StatusBadge label={`YOB ${student.yob}`} tone="neutral" />
        <StatusBadge
          label={`${student.gender === "Girl" ? "Girls" : "Boys"} • Age ${student.age}`}
          tone={student.gender === "Girl" ? "girl" : "boy"}
        />
        {student.isReplaced ? (
          <StatusBadge
            label={
              student.replacementReason
                ? `Replaced: ${student.replacementReason}`
                : "Replaced"
            }
            tone="warning"
          />
        ) : student.nameChangeSeverity === "major" ? (
          <StatusBadge label="Name Replaced" tone="danger" />
        ) : null}
        {!student.isReplaced && student.nameChangeSeverity === "minor" && (
          <StatusBadge label="Spelling Fixed" tone="info" />
        )}
      </View>

      <View style={styles.footerRow}>
        <View style={styles.docsRow}>
          <StatusBadge
            label={student.documents?.aadhaar ? "Aadhaar ✓" : "No Aadhaar"}
            tone={student.documents?.aadhaar ? "success" : "neutral"}
          />
          <StatusBadge
            label={student.documents?.idCard ? "ID Card ✓" : "No ID"}
            tone={student.documents?.idCard ? "success" : "neutral"}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 10
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  name: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  origText: {
    fontSize: 11.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted
  },
  badgesRow: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 6
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(15, 23, 42, 0.06)"
  },
  docsRow: {
    flexDirection: "row",
    gap: 6
  }
});
