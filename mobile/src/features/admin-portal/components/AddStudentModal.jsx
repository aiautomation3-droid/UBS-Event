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
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { EVENT_YEAR, getCategoryInfo } from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import SchoolPickerModal from "../../teacher-portal/components/SchoolPickerModal.jsx";

export default function AddStudentModal({
  visible,
  schools = [],
  initialSchoolId = null,
  initialGender = "Girl",
  initialYob = "2014",
  onClose,
  createStudentMutation
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <AddStudentForm
          schools={schools}
          initialSchoolId={initialSchoolId}
          initialGender={initialGender}
          initialYob={initialYob}
          onClose={onClose}
          createStudentMutation={createStudentMutation}
        />
      ) : null}
    </Modal>
  );
}

function AddStudentForm({
  schools,
  initialSchoolId,
  initialGender,
  initialYob,
  onClose,
  createStudentMutation
}) {
  const { showToast } = useToast();
  const [schoolId, setSchoolId] = useState(() => initialSchoolId || schools[0]?.id || "");
  const [schoolPickerOpen, setSchoolPickerOpen] = useState(false);
  const [name, setName] = useState("");
  const [gender, setGender] = useState(() => (initialGender === "Boy" ? "Boy" : "Girl"));
  const [yobText, setYobText] = useState(() => String(initialYob || "2014"));

  const selectedSchool = useMemo(
    () => schools.find((s) => s.id === schoolId),
    [schools, schoolId]
  );

  const parsedYob = Number(yobText);
  const category = useMemo(
    () => getCategoryInfo(gender, Number.isFinite(parsedYob) ? parsedYob : 0, EVENT_YEAR),
    [gender, parsedYob]
  );

  async function handleCreate() {
    if (!schoolId) {
      showToast("Please select a school.", "error");
      return;
    }
    if (!name.trim()) {
      showToast("Athlete name is required.", "error");
      return;
    }
    if (!category.valid) {
      showToast(`Age must be 7–15 years (YOB ${EVENT_YEAR - 15}–${EVENT_YEAR - 7}).`, "error");
      return;
    }

    try {
      await createStudentMutation.mutateAsync({
        schoolId,
        name: name.trim(),
        gender,
        yob: parsedYob
      });
      showToast("Athlete added to directory.", "success");
      onClose();
    } catch (err) {
      showToast(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          "Could not add athlete",
        "error"
      );
    }
  }

  return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Add Athlete</Text>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.field}>
            <Text style={styles.label}>School</Text>
            <Pressable style={styles.schoolSelector} onPress={() => setSchoolPickerOpen(true)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.schoolSelectorTitle} numberOfLines={1}>
                  {selectedSchool ? selectedSchool.name : "Select a school..."}
                </Text>
                {selectedSchool ? (
                  <Text style={styles.schoolSelectorSub}>
                    {selectedSchool.code} • {selectedSchool.area}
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

          <View
            style={[
              styles.banner,
              category.valid ? styles.bannerValid : styles.bannerInvalid
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerKicker}>PROJECTED CATEGORY</Text>
              <Text style={styles.bannerValue}>{category.categoryLabel}</Text>
            </View>
            <StatusBadge
              label={category.valid ? "Eligible" : "Out of Range"}
              tone={category.valid ? "success" : "danger"}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={[styles.saveBtn, createStudentMutation.isPending && { opacity: 0.65 }]}
            onPress={handleCreate}
            disabled={createStudentMutation.isPending}
          >
            {createStudentMutation.isPending ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.saveText}>Create Athlete</Text>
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
  schoolSelectorSub: { fontSize: 11, fontFamily: FONTS.regular, color: COLORS.textSecondary, marginTop: 2 },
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
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt
  },
  cancelText: { fontSize: 14, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  saveBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center"
  },
  saveText: { fontSize: 14, fontFamily: FONTS.extrabold, color: "#ffffff" }
});
