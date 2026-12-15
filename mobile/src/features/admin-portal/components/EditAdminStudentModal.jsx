import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import {
  EVENT_YEAR,
  getEffectiveCategoryInfo
} from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import SchoolPickerModal from "../../teacher-portal/components/SchoolPickerModal.jsx";

const STATUS_OPTIONS = [
  { key: "confirmed", label: "Confirmed" },
  { key: "pending", label: "Pending" },
  { key: "rejected", label: "Rejected" },
  { key: "absent", label: "Not Coming" }
];

export default function EditAdminStudentModal({
  visible,
  student,
  schools = [],
  onClose,
  updateStudentMutation
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible && student ? (
        <EditAdminStudentForm
          key={student.uid}
          student={student}
          schools={schools}
          onClose={onClose}
          updateStudentMutation={updateStudentMutation}
        />
      ) : null}
    </Modal>
  );
}

function EditAdminStudentForm({
  student,
  schools,
  onClose,
  updateStudentMutation
}) {
  const { showToast } = useToast();
  const [schoolId, setSchoolId] = useState(
    () => student.school?.id || student.schoolId || ""
  );
  const [schoolPickerOpen, setSchoolPickerOpen] = useState(false);
  const [name, setName] = useState(() => String(student.name || ""));
  const [gender, setGender] = useState(() => (student.gender === "Boy" ? "Boy" : "Girl"));
  const [yobText, setYobText] = useState(() => String(student.yob || "2014"));
  const [status, setStatus] = useState(() => student.status || "pending");
  const [rejectReason, setRejectReason] = useState(() => String(student.rejectReason || ""));

  const selectedSchool = useMemo(
    () => schools.find((s) => s.id === schoolId) || student.school || null,
    [schools, schoolId, student.school]
  );

  const parsedYob = Number(yobText);
  const category = useMemo(
    () =>
      getEffectiveCategoryInfo(
        {
          gender,
          yob: Number.isFinite(parsedYob) ? parsedYob : 0,
          csvCategory: student.csvCategory
        },
        EVENT_YEAR
      ),
    [gender, parsedYob, student.csvCategory]
  );

  async function handleSave() {
    if (!name.trim()) {
      showToast("Athlete name is required.", "error");
      return;
    }
    if (!Number.isInteger(parsedYob) || parsedYob < 2005 || parsedYob > 2025) {
      showToast("Year of Birth must be between 2005 and 2025.", "error");
      return;
    }

    try {
      await updateStudentMutation.mutateAsync({
        uid: student.uid,
        payload: {
          schoolId: schoolId || undefined,
          name: name.trim(),
          gender,
          yob: parsedYob,
          status,
          ...(status === "rejected"
            ? { rejectReason: rejectReason.trim() || "Rejected by Admin" }
            : {})
        }
      });
      showToast("Athlete updated.", "success");
      onClose();
    } catch (err) {
      showToast(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          "Could not update athlete",
        "error"
      );
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={styles.headerTitle}>Edit Athlete</Text>
          <EventIdChip studentId={student.studentId} />
        </View>
        <Pressable style={styles.closeBtn} onPress={onClose}>
          <Ionicons name="close" size={22} color={COLORS.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={[styles.banner, category.valid ? styles.bannerValid : styles.bannerInvalid]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerKicker}>ASSIGNED CATEGORY</Text>
            <Text style={styles.bannerValue}>{category.categoryLabel}</Text>
          </View>
          <StatusBadge
            label={category.valid ? "Eligible" : "Out of Range"}
            tone={category.valid ? "success" : "danger"}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>School</Text>
          <Pressable style={styles.schoolSelector} onPress={() => setSchoolPickerOpen(true)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.schoolSelectorTitle} numberOfLines={1}>
                {selectedSchool ? selectedSchool.name : "Select a school..."}
              </Text>
              {selectedSchool?.code ? (
                <Text style={styles.schoolSelectorSub}>
                  {selectedSchool.code} {selectedSchool.area ? `• ${selectedSchool.area}` : ""}
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-down" size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Athlete Full Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter athlete name"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.rowTwo}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Gender</Text>
            <View style={styles.segmented}>
              {["Girl", "Boy"].map((g) => {
                const active = gender === g;
                return (
                  <Pressable
                    key={g}
                    style={[
                      styles.segmentBtn,
                      active && {
                        backgroundColor: g === "Girl" ? "#ec4899" : "#2563eb",
                        borderColor: g === "Girl" ? "#ec4899" : "#2563eb"
                      }
                    ]}
                    onPress={() => setGender(g)}
                  >
                    <Text style={[styles.segmentText, active && { color: "#ffffff" }]}>{g}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.field, { width: 120 }]}>
            <Text style={styles.label}>Year of Birth</Text>
            <TextInput
              style={styles.input}
              value={yobText}
              onChangeText={(txt) => setYobText(txt.replace(/[^0-9]/g, "").slice(0, 4))}
              keyboardType="number-pad"
              maxLength={4}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Verification Status</Text>
          <View style={styles.statusGrid}>
            {STATUS_OPTIONS.map((opt) => {
              const active = status === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  style={[styles.statusChip, active && styles.statusChipActive]}
                  onPress={() => setStatus(opt.key)}
                >
                  <Text style={[styles.statusChipText, active && styles.statusChipTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {status === "rejected" ? (
          <View style={styles.field}>
            <Text style={styles.label}>Rejection Reason</Text>
            <TextInput
              style={styles.input}
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="Enter rejection reason (optional)"
              placeholderTextColor={COLORS.textMuted}
            />
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={styles.cancelBtn} onPress={onClose}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Pressable
          style={[styles.saveBtn, updateStudentMutation.isPending && { opacity: 0.65 }]}
          onPress={handleSave}
          disabled={updateStudentMutation.isPending}
        >
          {updateStudentMutation.isPending ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.saveText}>Save Changes</Text>
          )}
        </Pressable>
      </View>

      <SchoolPickerModal
        visible={schoolPickerOpen}
        schools={schools}
        selectedSchoolId={schoolId}
        onSelect={(id) => setSchoolId(id)}
        onClose={() => setSchoolPickerOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  headerTitle: { fontSize: 17, fontFamily: FONTS.extrabold, color: COLORS.text },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  body: { padding: 16, gap: 14 },
  field: { gap: 6 },
  label: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary,
    textTransform: "uppercase"
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  schoolSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11
  },
  schoolSelectorTitle: { fontSize: 14, fontFamily: FONTS.bold, color: COLORS.text },
  schoolSelectorSub: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  rowTwo: { flexDirection: "row", gap: 12 },
  segmented: { flexDirection: "row", gap: 8 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: "center"
  },
  segmentText: { fontSize: 14, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  statusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  statusChip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface
  },
  statusChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary
  },
  statusChipText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  statusChipTextActive: {
    color: COLORS.primary
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1
  },
  bannerValid: { backgroundColor: COLORS.primarySoft, borderColor: "#c7d2fe" },
  bannerInvalid: { backgroundColor: COLORS.dangerSoft, borderColor: "#fecaca" },
  bannerKicker: { fontSize: 10, fontFamily: FONTS.extrabold, color: COLORS.textSecondary },
  bannerValue: { fontSize: 14, fontFamily: FONTS.extrabold, color: COLORS.primaryDark, marginTop: 2 },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center"
  },
  cancelText: { fontSize: 14, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  saveBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center"
  },
  saveText: { fontSize: 14, fontFamily: FONTS.extrabold, color: "#ffffff" }
});
