import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import AddSchoolModal from "../components/AddSchoolModal.jsx";
import { useAdminSchools } from "../hooks/useAdminOverview.js";

const SPELLING_FILTERS = [
  { key: "", label: "All Schools" },
  { key: "flagged", label: "Correction Sent" },
  { key: "pending", label: "Pending" },
  { key: "verified", label: "Verified" }
];

export default function AdminSchoolsScreen() {
  const { showToast } = useToast();
  const [spellingFilter, setSpellingFilter] = useState("");
  const [searchText, setSearchText] = useState("");
  const [addSchoolOpen, setAddSchoolOpen] = useState(false);
  const [teacherFormSchoolId, setTeacherFormSchoolId] = useState(null);
  const [teacherName, setTeacherName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");

  const {
    schoolsQuery,
    createSchoolMutation,
    createTeacherMutation,
    applySpellingMutation
  } = useAdminSchools({
    spellingStatus: spellingFilter,
    search: searchText.trim()
  });

  const schools = schoolsQuery.data || [];

  async function handleApproveSpelling(school) {
    try {
      await applySpellingMutation.mutateAsync({
        schoolId: school.id,
        name: school.correctedName || school.name
      });
      showToast("School spelling approved & updated.", "success");
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to approve spelling", "error");
    }
  }

  async function handleAddTeacher(schoolId) {
    if (!teacherEmail.trim() || !teacherPassword) {
      showToast("Teacher email and password are required.", "error");
      return;
    }
    try {
      await createTeacherMutation.mutateAsync({
        schoolId,
        payload: {
          name: teacherName.trim() || "School Coordinator",
          email: teacherEmail.trim().toLowerCase(),
          password: teacherPassword
        }
      });
      showToast("Teacher account linked to school.", "success");
      setTeacherFormSchoolId(null);
      setTeacherName("");
      setTeacherEmail("");
      setTeacherPassword("");
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not create teacher", "error");
    }
  }

  const refreshing = schoolsQuery.isFetching && !schoolsQuery.isLoading;

  return (
    <View style={styles.screen}>
      <FlatList
        data={schools}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => schoolsQuery.refetch()}
            tintColor={COLORS.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={16} color={COLORS.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder="Search school name, code or area..."
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
              <Pressable style={styles.addBtn} onPress={() => setAddSchoolOpen(true)}>
                <Ionicons name="add" size={18} color="#ffffff" />
                <Text style={styles.addBtnText}>School</Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {SPELLING_FILTERS.map((f) => {
                const active = spellingFilter === f.key;
                return (
                  <Pressable
                    key={f.key || "all"}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setSpellingFilter(f.key)}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.sectionTitle}>Participating Schools ({schools.length})</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isTeacherOpen = teacherFormSchoolId === item.id;
          const spellingTone =
            item.spellingStatus === "verified"
              ? "success"
              : item.spellingStatus === "flagged"
              ? "warning"
              : "neutral";
          const spellingLabel =
            item.spellingStatus === "verified"
              ? "Verified"
              : item.spellingStatus === "flagged"
              ? "Correction Sent"
              : "Pending Check";

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.schoolCode}>{item.code}</Text>
                <StatusBadge label={spellingLabel} tone={spellingTone} />
              </View>

              <Text style={styles.schoolName}>{item.name}</Text>
              {item.area ? <Text style={styles.schoolArea}>{item.area}</Text> : null}

              <View style={styles.statsRow}>
                <StatusBadge label={`Total: ${item.stats?.total || 0}`} tone="info" />
                <StatusBadge label={`Confirmed: ${item.stats?.confirmed || 0}`} tone="success" />
                <StatusBadge label={`Pending: ${item.stats?.pending || 0}`} tone="neutral" />
              </View>

              {item.spellingStatus === "flagged" && item.correctedName ? (
                <View style={styles.correctionBox}>
                  <Text style={styles.correctionTitle}>
                    Requested Name: {item.correctedName}
                  </Text>
                  {item.spellingNote ? (
                    <Text style={styles.correctionNote}>Note: {item.spellingNote}</Text>
                  ) : null}
                  <Pressable
                    style={styles.approveBtn}
                    onPress={() => handleApproveSpelling(item)}
                    disabled={applySpellingMutation.isPending}
                  >
                    <Text style={styles.approveBtnText}>Approve Spelling Update</Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.teacherFooter}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.teacherLabel}>
                    Linked Teachers ({item.teachers?.length || 0})
                  </Text>
                  {item.teachers?.length > 0 ? (
                    <Text style={styles.teacherEmails} numberOfLines={2}>
                      {item.teachers.map((t) => t.email).join(", ")}
                    </Text>
                  ) : (
                    <Text style={styles.teacherEmails}>Uses coordinator portal login</Text>
                  )}
                </View>

                <Pressable
                  style={styles.addTeacherBtn}
                  onPress={() => {
                    setTeacherFormSchoolId(isTeacherOpen ? null : item.id);
                    setTeacherName("");
                    setTeacherEmail("");
                    setTeacherPassword("");
                  }}
                >
                  <Ionicons name="person-add-outline" size={14} color={COLORS.primary} />
                  <Text style={styles.addTeacherText}>{isTeacherOpen ? "Close" : "Add Login"}</Text>
                </Pressable>
              </View>

              {isTeacherOpen && (
                <View style={styles.teacherForm}>
                  <TextInput
                    style={styles.input}
                    value={teacherName}
                    onChangeText={setTeacherName}
                    placeholder="Teacher Name"
                    placeholderTextColor={COLORS.textMuted}
                  />
                  <TextInput
                    style={styles.input}
                    value={teacherEmail}
                    onChangeText={setTeacherEmail}
                    placeholder="Teacher Email"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                  <TextInput
                    style={styles.input}
                    value={teacherPassword}
                    onChangeText={setTeacherPassword}
                    placeholder="Password (min 8 chars)"
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry
                  />
                  <Pressable
                    style={styles.createTeacherSubmit}
                    onPress={() => handleAddTeacher(item.id)}
                    disabled={createTeacherMutation.isPending}
                  >
                    {createTeacherMutation.isPending ? (
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <Text style={styles.createTeacherText}>Save Teacher Account</Text>
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          schoolsQuery.isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.emptyText}>Loading schools...</Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No schools match the current search.</Text>
            </View>
          )
        }
      />

      <AddSchoolModal
        visible={addSchoolOpen}
        onClose={() => setAddSchoolOpen(false)}
        createSchoolMutation={createSchoolMutation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 14, paddingBottom: 28 },
  headerStack: { gap: 10, marginBottom: 12 },
  searchRow: { flexDirection: "row", gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 11
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 13, fontFamily: FONTS.regular, color: COLORS.text },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 12
  },
  addBtnText: { fontSize: 13, fontFamily: FONTS.extrabold, color: "#ffffff" },
  chipRow: { gap: 7 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface
  },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterChipText: { fontSize: 12, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  filterChipTextActive: { color: "#ffffff" },
  sectionTitle: { fontSize: 14, fontFamily: FONTS.extrabold, color: COLORS.text },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 8
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  schoolCode: { fontSize: 11, fontFamily: FONTS.extrabold, color: COLORS.primary },
  schoolName: { fontSize: 15, fontFamily: FONTS.extrabold, color: COLORS.text },
  schoolArea: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.textSecondary },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  correctionBox: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: 10,
    padding: 10,
    gap: 6
  },
  correctionTitle: { fontSize: 12, fontFamily: FONTS.bold, color: "#92400e" },
  correctionNote: { fontSize: 12, fontFamily: FONTS.regular, color: "#92400e" },
  approveBtn: {
    backgroundColor: COLORS.success,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center"
  },
  approveBtnText: { fontSize: 12, fontFamily: FONTS.extrabold, color: "#ffffff" },
  teacherFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  teacherLabel: { fontSize: 11, fontFamily: FONTS.bold, color: COLORS.text },
  teacherEmails: { fontSize: 11, fontFamily: FONTS.regular, color: COLORS.textSecondary },
  addTeacherBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  addTeacherText: { fontSize: 11, fontFamily: FONTS.bold, color: COLORS.primary },
  teacherForm: { gap: 8, paddingTop: 6 },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  createTeacherSubmit: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center"
  },
  createTeacherText: { fontSize: 12, fontFamily: FONTS.extrabold, color: "#ffffff" },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: "center",
    gap: 8
  },
  emptyText: { fontSize: 13, fontFamily: FONTS.regular, color: COLORS.textSecondary }
});
