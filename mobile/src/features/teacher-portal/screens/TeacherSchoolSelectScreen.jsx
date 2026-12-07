import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { getInitials } from "../../../shared/utils/initials.js";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import SchoolSpellingModal, { SchoolSpellingCard } from "../components/SchoolSpellingModal.jsx";
import { useTeacherSchoolsList } from "../hooks/useTeacherSchool.js";

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getDisplayFirstName(fullName) {
  const trimmed = String(fullName || "").trim();
  if (!trimmed || /coordinator/i.test(trimmed)) {
    return "Teacher";
  }
  return trimmed.split(/\s+/)[0];
}

export default function TeacherSchoolSelectScreen({ navigation }) {
  const { user } = useAuth();
  const [searchText, setSearchText] = useState("");
  const [activeSchool, setActiveSchool] = useState(null);
  const [spellingModalOpen, setSpellingModalOpen] = useState(false);

  const schoolsQuery = useTeacherSchoolsList();

  const schoolProgress = useMemo(() => {
    const allSchools = schoolsQuery.data || [];
    const total = allSchools.length;
    let verified = 0;
    let flagged = 0;
    for (const sc of allSchools) {
      if (sc.spellingStatus === "verified") verified += 1;
      else if (sc.spellingStatus === "flagged") flagged += 1;
    }
    const toCheck = Math.max(0, total - verified - flagged);
    const percent = total ? Math.round((verified / total) * 100) : 0;
    return { total, verified, toCheck, percent };
  }, [schoolsQuery.data]);

  const filteredSchools = useMemo(() => {
    const allSchools = schoolsQuery.data || [];
    const q = searchText.trim().toLowerCase();
    if (!q) return allSchools;
    return allSchools.filter(
      (sc) =>
        sc.name.toLowerCase().includes(q) ||
        sc.code.toLowerCase().includes(q) ||
        (sc.area || "").toLowerCase().includes(q)
    );
  }, [schoolsQuery.data, searchText]);

  const greeting = getTimeGreeting();
  const firstName = getDisplayFirstName(user?.name);
  const avatarInitials = firstName === "Teacher" ? "T" : getInitials(user?.name);
  const isSchoolLocked = Boolean(user?.school);
  const lockedSchool = isSchoolLocked ? (schoolsQuery.data?.[0] || null) : null;
  const resolvedActiveSchool = useMemo(() => {
    if (!activeSchool) return null;
    return (schoolsQuery.data || []).find((s) => s.id === activeSchool.id) || activeSchool;
  }, [activeSchool, schoolsQuery.data]);

  function handleSelectSchool(school) {
    setActiveSchool(school);
    setSpellingModalOpen(true);
  }

  function handleSpellingVerified(verifiedSchool) {
    setActiveSchool(verifiedSchool);
    setSpellingModalOpen(false);
    navigation.navigate("TeacherCategories", {
      schoolId: verifiedSchool.id,
      school: verifiedSchool
    });
  }

  const refreshing = schoolsQuery.isFetching && !schoolsQuery.isLoading;

  return (
    <View style={styles.screen}>
      <FlatList
        data={isSchoolLocked ? [] : filteredSchools}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => schoolsQuery.refetch()}
            tintColor={COLORS.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.introCard}>
              <View style={styles.introRowTop}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitials}>{avatarInitials}</Text>
                </View>
                <View style={styles.introTextCol}>
                  <Text style={styles.welcomeTitle}>
                    {greeting}, {firstName}
                  </Text>
                  {schoolsQuery.isLoading ? (
                    <Text style={styles.welcomeSub}>Loading your schools...</Text>
                  ) : schoolProgress.toCheck > 0 ? (
                    <Text style={styles.welcomeSub}>
                      {schoolProgress.toCheck === 1
                        ? "1 school still needs a name check"
                        : `${schoolProgress.toCheck} schools still need a name check`}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>

            {!isSchoolLocked ? (
              <>
                <View style={styles.searchBox}>
                  <Ionicons name="search" size={16} color={COLORS.textMuted} />
                  <TextInput
                    style={styles.searchInput}
                    value={searchText}
                    onChangeText={setSearchText}
                    placeholder="Search school name, code (SCH-001) or area..."
                    placeholderTextColor={COLORS.textMuted}
                  />
                  {searchText ? (
                    <Pressable onPress={() => setSearchText("")}>
                      <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
                    </Pressable>
                  ) : null}
                </View>

                <Text style={styles.countLabel}>
                  Available Schools ({filteredSchools.length})
                </Text>
              </>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.schoolCard, pressed && styles.schoolCardPressed]}
            onPress={() => handleSelectSchool(item)}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.schoolCode}>{item.code}</Text>
              <Text style={styles.schoolName}>{item.name}</Text>
              <Text style={styles.schoolMeta}>
                {item.area || "Pune"} • {item.studentCount ?? 0} athletes
              </Text>
            </View>
            <View style={styles.arrowCircle}>
              <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          schoolsQuery.isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.emptyText}>Loading schools...</Text>
            </View>
          ) : isSchoolLocked ? (
            lockedSchool ? (
              <SchoolSpellingCard
                key={lockedSchool.id}
                school={lockedSchool}
                showClose={false}
                onVerified={handleSpellingVerified}
              />
            ) : (
              <View style={styles.emptyBox}>
                <Ionicons name="school-outline" size={32} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>School unavailable</Text>
                <Text style={styles.emptyText}>Pull down to refresh your school.</Text>
              </View>
            )
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="school-outline" size={32} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No matching schools</Text>
              <Text style={styles.emptyText}>Try a different school name or code.</Text>
            </View>
          )
        }
      />

      <SchoolSpellingModal
        visible={spellingModalOpen}
        school={resolvedActiveSchool}
        onClose={() => setSpellingModalOpen(false)}
        onVerified={handleSpellingVerified}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 14, paddingBottom: 28 },
  headerBlock: { gap: 11, marginBottom: 12 },
  introCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 14,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 2
  },
  introRowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarInitials: {
    fontSize: 17,
    fontFamily: FONTS.bold,
    color: COLORS.primaryDeep
  },
  introTextCol: {
    flex: 1,
    gap: 2
  },
  welcomeTitle: {
    fontSize: 17,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  welcomeSub: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted2
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 13, fontFamily: FONTS.regular, color: COLORS.text },
  countLabel: { fontSize: 13, fontFamily: FONTS.extrabold, color: COLORS.text },
  schoolCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13
  },
  schoolCardPressed: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary
  },
  cardTopRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  schoolCode: { fontSize: 11, fontFamily: FONTS.extrabold, color: COLORS.primary },
  schoolName: { fontSize: 14, fontFamily: FONTS.extrabold, color: COLORS.text },
  schoolMeta: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.textSecondary },
  arrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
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
  emptyText: { fontSize: 13, fontFamily: FONTS.regular, color: COLORS.textSecondary }
});
