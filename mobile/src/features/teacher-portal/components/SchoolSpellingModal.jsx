import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { useTeacherSchool } from "../hooks/useTeacherSchool.js";

export default function SchoolSpellingModal({
  visible,
  school,
  onClose,
  onVerified
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      {visible && school ? (
        <View style={styles.backdrop}>
          <SchoolSpellingCard
            key={school.id}
            school={school}
            onClose={onClose}
            onVerified={onVerified}
          />
        </View>
      ) : null}
    </Modal>
  );
}

export function SchoolSpellingCard({
  school,
  onClose,
  onVerified,
  showClose = true
}) {
  const { showToast } = useToast();
  const [editMode, setEditMode] = useState(school.spellingStatus === "flagged");
  const [correctedName, setCorrectedName] = useState(
    school.correctedName || school.name || ""
  );

  const { verifyMutation, flagMutation } = useTeacherSchool(school?.id || null);

  const isBusy = verifyMutation.isPending || flagMutation.isPending;

  async function handleConfirmCorrect() {
    try {
      const data = await verifyMutation.mutateAsync();
      showToast("School spelling confirmed.", "success");
      onVerified?.(data?.school || { ...school, spellingStatus: "verified" });
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        "Failed to verify spelling";
      showToast(msg, "error");
    }
  }

  async function handleSaveCorrection() {
    const trimmed = correctedName.trim();
    if (!trimmed) {
      showToast("Please enter the corrected school name.", "error");
      return;
    }

    try {
      const data = await flagMutation.mutateAsync({
        correctedName: trimmed
      });
      showToast("School spelling correction saved & sent to Admin.", "warning");
      onVerified?.(
        data?.school || {
          ...school,
          spellingStatus: "flagged",
          correctedName: trimmed
        }
      );
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        "Failed to submit spelling correction";
      showToast(msg, "error");
    }
  }

  const bodyContent = (
    <>
      <View style={styles.schoolSummary}>
        <View style={styles.badgeRow}>
          <Text style={styles.codePill}>{school.code}</Text>
        </View>
        <Text style={styles.schoolName}>{school.name}</Text>
        <Text style={styles.schoolMeta}>
          {school.area || "Pune"} • {school.studentCount ?? 0} registered athletes
        </Text>
      </View>

      {editMode && (
        <View style={styles.editCard}>
          <Text style={styles.label}>Corrected School Name</Text>
          <TextInput
            style={styles.input}
            value={correctedName}
            onChangeText={setCorrectedName}
            placeholder="Enter exact official school spelling"
            placeholderTextColor={COLORS.textMuted}
          />
          <Pressable
            style={[styles.saveCorrectionBtn, isBusy && { opacity: 0.65 }]}
            onPress={handleSaveCorrection}
            disabled={isBusy}
          >
            {flagMutation.isPending ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Ionicons name="save-outline" size={16} color="#ffffff" />
                <Text style={styles.saveCorrectionText}>
                  Save Correction & Continue
                </Text>
              </>
            )}
          </Pressable>
        </View>
      )}
    </>
  );

  return (
    <View style={styles.dialog}>
      <View style={styles.header}>
        <View style={styles.iconCircle}>
          <Ionicons name="school" size={20} color={COLORS.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Verify School Name</Text>
        </View>
        {showClose ? (
          <Pressable style={styles.closeBtn} onPress={onClose} disabled={isBusy}>
            <Ionicons name="close" size={20} color={COLORS.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {showClose ? (
        <ScrollView
          style={{ maxHeight: 420 }}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          {bodyContent}
        </ScrollView>
      ) : (
        <View style={styles.body}>{bodyContent}</View>
      )}

      <View style={styles.actions}>
        <Pressable
          style={styles.editToggleBtn}
          onPress={() => setEditMode((prev) => !prev)}
          disabled={isBusy}
        >
          <Ionicons name="create-outline" size={16} color={COLORS.text} />
          <Text style={styles.editToggleText}>
            {editMode ? "Hide Edit" : "Edit Spelling"}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.confirmBtn, isBusy && { opacity: 0.65 }]}
          onPress={handleConfirmCorrect}
          disabled={isBusy}
        >
          {verifyMutation.isPending ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={17} color="#ffffff" />
              <Text style={styles.confirmText}>Spelling Correct</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.62)",
    justifyContent: "center",
    padding: 18
  },
  dialog: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  title: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  body: {
    padding: 16,
    gap: 12
  },
  schoolSummary: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 6
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  },
  codePill: {
    fontSize: 11,
    fontFamily: FONTS.extrabold,
    color: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  schoolName: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  schoolMeta: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary
  },
  editCard: {
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 12,
    padding: 12,
    gap: 8
  },
  label: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: "#92400e",
    textTransform: "uppercase"
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  saveCorrectionBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.warning,
    borderRadius: 10,
    paddingVertical: 11
  },
  saveCorrectionText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    padding: 14,
    backgroundColor: COLORS.bg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  editToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  editToggleText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  confirmBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.success
  },
  confirmText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  }
});
