import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { AGE_BRACKETS, EVENT_YEAR, getCategoryInfo } from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { useTeacherSchool } from "../hooks/useTeacherSchool.js";
import { useTeacherStudents } from "../hooks/useTeacherStudents.js";

function formatShortCode(gender, ageKey) {
  const prefix = gender === "Girl" ? "G" : "B";
  return `${prefix}${String(ageKey).padStart(2, "0")}`;
}

export default function TeacherCategoriesScreen({ route, navigation }) {
  const { schoolId, school: initialSchool } = route.params || {};

  const { schoolQuery } = useTeacherSchool(schoolId);
  const { studentsQuery } = useTeacherStudents({
    schoolId,
    status: "all",
    categoryId: "all",
    search: ""
  });

  const school = schoolQuery.data?.school || initialSchool;

  // Compute live per-category counts for the selected school, keeping only non-empty categories
  const activeCategoryRows = useMemo(() => {
    const students = studentsQuery.data?.students || [];
    const countsByCat = new Map();
    for (const s of students) {
      const info = getCategoryInfo(s.gender, s.yob, EVENT_YEAR);
      if (!info.valid) continue;
      if (!countsByCat.has(info.categoryId)) {
        countsByCat.set(info.categoryId, { total: 0, confirmed: 0, pending: 0 });
      }
      const entry = countsByCat.get(info.categoryId);
      entry.total += 1;
      if (s.status === "confirmed") entry.confirmed += 1;
      if (s.status === "pending") entry.pending += 1;
    }

    const nonEmpty = [];
    for (const bracket of AGE_BRACKETS) {
      for (const gender of ["Girl", "Boy"]) {
        const id = `${gender}-${bracket.key}`;
        const counts = countsByCat.get(id);
        if (!counts || counts.total === 0) continue;
        nonEmpty.push({
          id,
          code: formatShortCode(gender, bracket.key),
          yob: EVENT_YEAR - bracket.minAge,
          label: `${gender === "Girl" ? "Girls" : "Boys"} • ${bracket.label}`,
          gender,
          bracketKey: bracket.key,
          ...counts
        });
      }
    }

    const rows = [];
    for (let i = 0; i < nonEmpty.length; i += 2) {
      rows.push([nonEmpty[i], nonEmpty[i + 1] || null]);
    }
    return rows;
  }, [studentsQuery.data]);

  function openCategory(box) {
    navigation.navigate("TeacherRoster", {
      schoolId,
      school,
      categoryId: box.id,
      categoryCode: box.code,
      categoryLabel: box.label,
      gender: box.gender,
      bracketKey: box.bracketKey
    });
  }

  const refreshing = studentsQuery.isFetching && !studentsQuery.isLoading;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              schoolQuery.refetch();
              studentsQuery.refetch();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        <Text style={styles.gridHeading}>Tap a Category Box</Text>

        {studentsQuery.isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading school categories...</Text>
          </View>
        ) : activeCategoryRows.length === 0 ? (
          <View style={styles.loadingBox}>
            <Ionicons name="people-outline" size={30} color={COLORS.textMuted} />
            <Text style={styles.loadingText}>No athletes registered in this school yet.</Text>
          </View>
        ) : (
          <View style={styles.gridWrap}>
            {activeCategoryRows.map(([leftBox, rightBox]) => (
              <View key={leftBox.id} style={styles.pairRow}>
                <CategoryBoxCard box={leftBox} onPress={() => openCategory(leftBox)} />
                {rightBox ? (
                  <CategoryBoxCard box={rightBox} onPress={() => openCategory(rightBox)} />
                ) : (
                  <View style={{ flex: 1 }} />
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function CategoryBoxCard({ box, onPress }) {
  const isGirl = box.gender === "Girl";
  const hasStudents = box.total > 0;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.catBox,
        !hasStudents && styles.catBoxEmpty,
        pressed && styles.catBoxPressed
      ]}
      onPress={onPress}
    >
      <View style={styles.catBoxTop}>
        <View style={styles.codeGroup}>
          <View
            style={[
              styles.codeBadge,
              { backgroundColor: isGirl ? COLORS.girlBg : COLORS.boyBg }
            ]}
          >
            <Text
              style={[
                styles.codeBadgeText,
                { color: isGirl ? COLORS.girlText : COLORS.boyText }
              ]}
            >
              {box.code}
            </Text>
          </View>
          <StatusBadge label={`YOB ${box.yob}`} tone="neutral" />
        </View>
        <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
      </View>

      <Text style={styles.catLabel}>{box.label}</Text>

      <Text style={[styles.catCount, !hasStudents && { color: COLORS.textMuted }]}>
        {box.total} {box.total === 1 ? "Athlete" : "Athletes"}
      </Text>

      {hasStudents ? (
        box.pending === 0 ? (
          <View style={styles.miniRow}>
            <Text style={[styles.miniPill, { color: COLORS.success }]}>
              ✓ Confirmed
            </Text>
          </View>
        ) : (
          <View style={styles.miniRow}>
            <Text style={[styles.miniPill, { color: COLORS.success }]}>
              ✓ {box.confirmed}
            </Text>
            <Text style={[styles.miniPill, { color: COLORS.info }]}>
              Pending {box.pending}
            </Text>
          </View>
        )
      ) : (
        <Text style={styles.emptySlotText}>Tap to add walk-in</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  scrollContent: {
    padding: 14,
    gap: 12,
    paddingBottom: 28
  },
  gridHeading: { fontSize: 13, fontFamily: FONTS.extrabold, color: COLORS.text, marginTop: 2 },
  loadingBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 28,
    alignItems: "center",
    gap: 8
  },
  loadingText: { fontSize: 13, fontFamily: FONTS.regular, color: COLORS.textSecondary },
  gridWrap: { gap: 10 },
  pairRow: { flexDirection: "row", gap: 10 },
  catBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    gap: 6
  },
  catBoxEmpty: {
    backgroundColor: "#f8fafc",
    borderColor: COLORS.border,
    opacity: 0.78
  },
  catBoxPressed: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft
  },
  catBoxTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  codeGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  codeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8
  },
  codeBadgeText: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    letterSpacing: 0.4
  },
  catLabel: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  catCount: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  miniRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center"
  },
  miniPill: {
    fontSize: 11,
    fontFamily: FONTS.bold
  },
  emptySlotText: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted
  }
});
