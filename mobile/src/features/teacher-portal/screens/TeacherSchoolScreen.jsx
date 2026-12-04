import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import SchoolPickerModal from "../components/SchoolPickerModal.jsx";
import { useTeacherSchool, useTeacherSchoolsList } from "../hooks/useTeacherSchool.js";

export default function TeacherSchoolScreen({ selectedSchoolId, onSelectSchoolId }) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const isCoordinator = !user?.school;

  const [pickerVisible, setPickerVisible] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [correctedName, setCorrectedName] = useState("");
  const [spellingNote, setSpellingNote] = useState("");

  const schoolsListQuery = useTeacherSchoolsList();
  const schools = useMemo(() => schoolsListQuery.data || [], [schoolsListQuery.data]);

  useEffect(() => {
    if (isCoordinator && !selectedSchoolId && schools.length > 0) {
      onSelectSchoolId?.(schools[0].id);
    }
  }, [isCoordinator, selectedSchoolId, schools, onSelectSchoolId]);

  const activeSchoolId = isCoordinator ? selectedSchoolId || schools[0]?.id || null : null;
  const { schoolQuery, verifyMutation, flagMutation } = useTeacherSchool(activeSchoolId);

  const school = schoolQuery.data?.school;
  const stats = schoolQuery.data?.stats || { total: 0, reviewed: 0, pending: 0 };

  async function handleVerifySpelling() {
    try {
      await verifyMutation.mutateAsync();
      setFlagMode(false);
      showToast("School spelling confirmed.", "success");
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to confirm spelling", "error");
    }
  }

  async function handleSubmitFlag() {
    if (!correctedName.trim()) {
      showToast("Please enter the corrected school name.", "error");
      return;
    }
    try {
      await flagMutation.mutateAsync({
        correctedName: correctedName.trim(),
        spellingNote: spellingNote.trim()
      });
      setFlagMode(false);
      showToast("Spelling correction sent to Admin.", "warning");
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to submit correction", "error");
    }
  }

  const spellingTone =
    school?.spellingStatus === "verified"
      ? "success"
      : school?.spellingStatus === "flagged"
      ? "warning"
      : "info";

  const spellingLabel =
    school?.spellingStatus === "verified"
      ? "Spelling Verified"
      : school?.spellingStatus === "flagged"
      ? "Correction Sent to Admin"
      : "Pending Spelling Check";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable
        style={styles.schoolCard}
        onPress={() => isCoordinator && setPickerVisible(true)}
        disabled={!isCoordinator}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>ASSIGNED SCHOOL</Text>
          <Text style={styles.schoolName}>{school?.name || "Loading school..."}</Text>
          <Text style={styles.schoolMeta}>
            {school?.code || "-"}
            {school?.area ? ` • ${school.area}` : ""}
          </Text>
        </View>
        {isCoordinator && (
          <View style={styles.switchBtn}>
            <Ionicons name="swap-horizontal" size={16} color={COLORS.primary} />
            <Text style={styles.switchBtnText}>Switch</Text>
          </View>
        )}
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Verification Workflow</Text>
        <StepRow
          num="1"
          done
          title="Assigned School"
          subtitle={school?.name || "Active school selected"}
        />
        <StepRow
          num="2"
          done={school?.spellingStatus === "verified"}
          active={school?.spellingStatus !== "verified"}
          title="Verify School Spelling"
          subtitle={spellingLabel}
        />
        <StepRow
          num="3"
          done={stats.total > 0 && stats.pending === 0}
          title="Verify & Submit Athletes"
          subtitle={`${stats.reviewed} of ${stats.total} reviewed`}
        />
      </View>

      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <Text style={styles.cardTitle}>School Spelling Check</Text>
          <StatusBadge label={spellingLabel} tone={spellingTone} />
        </View>

        <Text style={styles.helperText}>
          Confirm the registered spelling matches official school records, or report a correction
          before finalizing athletes.
        </Text>

        {school?.spellingStatus === "flagged" && school?.correctedName ? (
          <View style={styles.flagBanner}>
            <Text style={styles.flagBannerTitle}>Submitted Correction: {school.correctedName}</Text>
            {school.spellingNote ? (
              <Text style={styles.flagBannerSub}>Note: {school.spellingNote}</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actionRow}>
          <Pressable
            style={[styles.verifyBtn, verifyMutation.isPending && { opacity: 0.65 }]}
            onPress={handleVerifySpelling}
            disabled={verifyMutation.isPending}
          >
            {verifyMutation.isPending ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={16} color="#ffffff" />
                <Text style={styles.verifyBtnText}>Spelling Correct</Text>
              </>
            )}
          </Pressable>

          <Pressable
            style={styles.reportBtn}
            onPress={() => {
              if (!flagMode && school) {
                setCorrectedName(school.correctedName || school.name || "");
                setSpellingNote(school.spellingNote || "");
              }
              setFlagMode((prev) => !prev);
            }}
          >
            <Ionicons name="create-outline" size={16} color={COLORS.text} />
            <Text style={styles.reportBtnText}>Fix Spelling</Text>
          </Pressable>
        </View>

        {flagMode && (
          <View style={styles.flagForm}>
            <Text style={styles.label}>Corrected School Name</Text>
            <TextInput
              style={styles.input}
              value={correctedName}
              onChangeText={setCorrectedName}
              placeholder="Enter exact official school name"
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.label}>Correction Note (optional)</Text>
            <TextInput
              style={styles.input}
              value={spellingNote}
              onChangeText={setSpellingNote}
              placeholder="e.g. Updated trust name spelling"
              placeholderTextColor={COLORS.textMuted}
            />
            <Pressable
              style={[styles.submitFlagBtn, flagMutation.isPending && { opacity: 0.65 }]}
              onPress={handleSubmitFlag}
              disabled={flagMutation.isPending}
            >
              {flagMutation.isPending ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitFlagText}>Send Correction to Admin</Text>
              )}
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Signed-in Teacher Account</Text>
        <Text style={styles.accountName}>{user?.name}</Text>
        <Text style={styles.accountEmail}>{user?.email}</Text>
        <Pressable style={styles.logoutBtn} onPress={logout}>
          <Ionicons name="log-out-outline" size={16} color={COLORS.danger} />
          <Text style={styles.logoutBtnText}>Sign Out</Text>
        </Pressable>
      </View>

      <SchoolPickerModal
        visible={pickerVisible}
        schools={schools}
        selectedSchoolId={activeSchoolId}
        onSelect={(id) => onSelectSchoolId?.(id)}
        onClose={() => setPickerVisible(false)}
      />
    </ScrollView>
  );
}

function StepRow({ num, done, active, title, subtitle }) {
  return (
    <View style={styles.stepRow}>
      <View
        style={[
          styles.stepBadge,
          done ? styles.stepBadgeDone : active ? styles.stepBadgeActive : styles.stepBadgeIdle
        ]}
      >
        <Text
          style={[
            styles.stepBadgeText,
            (done || active) && { color: "#ffffff" }
          ]}
        >
          {done ? "✓" : num}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepSub}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 28
  },
  schoolCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14
  },
  kicker: {
    fontSize: 10,
    fontFamily: FONTS.extrabold,
    color: COLORS.primary,
    letterSpacing: 0.6
  },
  schoolName: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
    color: COLORS.text,
    marginTop: 2
  },
  schoolMeta: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    marginTop: 3
  },
  switchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10
  },
  switchBtnText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.primary
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap"
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  helperText: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    lineHeight: 18
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  stepBadgeDone: {
    backgroundColor: COLORS.success
  },
  stepBadgeActive: {
    backgroundColor: COLORS.primary
  },
  stepBadgeIdle: {
    backgroundColor: COLORS.surfaceAlt
  },
  stepBadgeText: {
    fontSize: 12,
    fontFamily: FONTS.extrabold,
    color: COLORS.textSecondary
  },
  stepTitle: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  stepSub: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary
  },
  flagBanner: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: 10,
    padding: 10,
    gap: 2
  },
  flagBannerTitle: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: "#92400e"
  },
  flagBannerSub: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: "#92400e"
  },
  actionRow: {
    flexDirection: "row",
    gap: 8
  },
  verifyBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.success,
    paddingVertical: 11,
    borderRadius: 11
  },
  verifyBtnText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  },
  reportBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 11,
    borderRadius: 11
  },
  reportBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  flagForm: {
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  label: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary,
    textTransform: "uppercase"
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  submitFlagBtn: {
    backgroundColor: COLORS.warning,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: "center"
  },
  submitFlagText: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  },
  accountName: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  accountEmail: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary
  },
  logoutBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.dangerSoft
  },
  logoutBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.danger
  }
});
