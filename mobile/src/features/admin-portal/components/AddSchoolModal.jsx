import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";

export default function AddSchoolModal({ visible, onClose, createSchoolMutation }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <AddSchoolForm onClose={onClose} createSchoolMutation={createSchoolMutation} />
      ) : null}
    </Modal>
  );
}

function AddSchoolForm({ onClose, createSchoolMutation }) {
  const { showToast } = useToast();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [area, setArea] = useState("Pune");
  const [withTeacher, setWithTeacher] = useState(false);
  const [teacherName, setTeacherName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");

  async function handleSubmit() {
    if (!code.trim() || !name.trim() || !area.trim()) {
      showToast("School code, name, and area are required.", "error");
      return;
    }
    if (withTeacher && (!teacherEmail.trim() || !teacherPassword)) {
      showToast("Teacher email and password are required.", "error");
      return;
    }

    try {
      await createSchoolMutation.mutateAsync({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        area: area.trim(),
        ...(withTeacher
          ? {
              teacherName: teacherName.trim() || `${name.trim()} Coordinator`,
              teacherEmail: teacherEmail.trim().toLowerCase(),
              teacherPassword
            }
          : {})
      });
      showToast("School created successfully.", "success");
      onClose();
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to create school", "error");
    }
  }

  return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Add New School</Text>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.field}>
            <Text style={styles.label}>School Code</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              placeholder="e.g. SCH-143"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>School Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Enter official school name"
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Area / City</Text>
            <TextInput
              style={styles.input}
              value={area}
              onChangeText={setArea}
              placeholder="e.g. Pune"
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Also Create School Teacher Login</Text>
              <Text style={styles.switchSub}>Lock a teacher coordinator account to this school</Text>
            </View>
            <Switch
              value={withTeacher}
              onValueChange={setWithTeacher}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.primary }}
            />
          </View>

          {withTeacher && (
            <View style={styles.teacherCard}>
              <View style={styles.field}>
                <Text style={styles.label}>Teacher Name</Text>
                <TextInput
                  style={styles.input}
                  value={teacherName}
                  onChangeText={setTeacherName}
                  placeholder="Coordinator name"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Teacher Email</Text>
                <TextInput
                  style={styles.input}
                  value={teacherEmail}
                  onChangeText={setTeacherEmail}
                  placeholder="teacher@school.in"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  value={teacherPassword}
                  onChangeText={setTeacherPassword}
                  placeholder="Minimum 8 characters"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry
                />
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={[styles.saveBtn, createSchoolMutation.isPending && { opacity: 0.65 }]}
            onPress={handleSubmit}
            disabled={createSchoolMutation.isPending}
          >
            {createSchoolMutation.isPending ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.saveText}>Create School</Text>
            )}
          </Pressable>
        </View>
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
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12
  },
  switchTitle: { fontSize: 13, fontFamily: FONTS.bold, color: COLORS.text },
  switchSub: { fontSize: 11, fontFamily: FONTS.regular, color: COLORS.textSecondary, marginTop: 2 },
  teacherCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 12
  },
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
