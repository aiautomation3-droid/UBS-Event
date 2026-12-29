import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { EVENT_YEAR } from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import StudentCard from "../components/StudentCard.jsx";
import StudentVerificationModal from "../components/StudentVerificationModal.jsx";
import { useTeacherStudents } from "../hooks/useTeacherStudents.js";

const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "pending", label: "Pending" },
  { key: "absent", label: "Not Coming" },
  { key: "rejected", label: "Rejected" }
];

export default function TeacherRosterScreen({ route, navigation }) {
  const {
    schoolId = null,
    categoryId = "all",
    categoryCode = "ALL",
    gender: categoryGender = null,
    bracketKey = null
  } = route?.params || {};

  const [statusFilter, setStatusFilter] = useState("all");
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUid, setEditingUid] = useState(null);

  const {
    studentsQuery,
    createWalkInMutation,
    updateStudentMutation,
    uploadDocMutation,
    deleteDocMutation,
    replaceStudentMutation
  } = useTeacherStudents({
    schoolId,
    status: "all",
    categoryId,
    search: ""
  });

  const allCategoryStudents = useMemo(
    () => studentsQuery.data?.students || [],
    [studentsQuery.data]
  );

  const editingStudent = useMemo(
    () => (editingUid ? allCategoryStudents.find((s) => s.uid === editingUid) || null : null),
    [allCategoryStudents, editingUid]
  );

  const filteredStudents = useMemo(() => {
    if (statusFilter === "all") return allCategoryStudents;
    return allCategoryStudents.filter((s) => s.status === statusFilter);
  }, [allCategoryStudents, statusFilter]);

  const defaultWalkInYob = useMemo(() => {
    const age = Number(bracketKey);
    if (Number.isInteger(age) && age >= 7 && age <= 15) {
      return String(EVENT_YEAR - age);
    }
    return "2014";
  }, [bracketKey]);

  function openEditStudent(student) {
    setEditingUid(student.uid);
    setModalVisible(true);
  }

  const isRefreshing = studentsQuery.isFetching && !studentsQuery.isLoading;

  return (
    <View style={styles.screen}>
      <FlatList
        data={filteredStudents}
        keyExtractor={(item) => item.uid}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => studentsQuery.refetch()}
            tintColor={COLORS.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {STATUS_FILTERS.map((item) => {
                const active = statusFilter === item.key;
                return (
                  <Pressable
                    key={item.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setStatusFilter(item.key)}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.listHeaderRow}>
              <Text style={styles.listTitle}>
                {categoryCode} Athletes ({filteredStudents.length})
              </Text>
              {statusFilter !== "all" && (
                <Pressable onPress={() => setStatusFilter("all")}>
                  <Text style={styles.resetFiltersText}>Reset</Text>
                </Pressable>
              )}
            </View>
          </View>
        }
        renderItem={({ item }) => <StudentCard student={item} onPress={openEditStudent} />}
        ListEmptyComponent={
          studentsQuery.isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.emptyText}>Loading category athletes...</Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="people-outline" size={32} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No athletes in {categoryCode}</Text>
              <Text style={styles.emptyText}>
                Go back to select another category box.
              </Text>
            </View>
          )
        }
      />

      <StudentVerificationModal
        visible={modalVisible}
        student={editingStudent}
        schoolId={schoolId}
        defaultGender={categoryGender || "Girl"}
        defaultYob={defaultWalkInYob}
        onClose={() => {
          setModalVisible(false);
          setEditingUid(null);
        }}
        createWalkInMutation={createWalkInMutation}
        updateStudentMutation={updateStudentMutation}
        uploadDocMutation={uploadDocMutation}
        deleteDocMutation={deleteDocMutation}
        replaceStudentMutation={replaceStudentMutation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 14, paddingBottom: 28 },
  headerStack: { gap: 11, marginBottom: 12 },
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
  listHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  listTitle: { fontSize: 14, fontFamily: FONTS.extrabold, color: COLORS.text },
  resetFiltersText: { fontSize: 12, fontFamily: FONTS.bold, color: COLORS.primary },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 28,
    alignItems: "center",
    gap: 8
  },
  emptyTitle: { fontSize: 15, fontFamily: FONTS.bold, color: COLORS.text },
  emptyText: { fontSize: 13, fontFamily: FONTS.regular, color: COLORS.textSecondary, textAlign: "center" }
});
