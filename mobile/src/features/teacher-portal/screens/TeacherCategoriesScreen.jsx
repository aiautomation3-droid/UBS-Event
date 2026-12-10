import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import {
  AGE_BRACKETS,
  EVENT_YEAR,
  getEffectiveCategoryInfo
} from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { useTeacherSchool } from "../hooks/useTeacherSchool.js";
import { useTeacherStudents } from "../hooks/useTeacherStudents.js";

function formatShortCode(gender, ageKey) {
  const prefix = gender === "Girl" ? "G" : "B";
  return `${prefix}${String(ageKey).padStart(2, "0")}`;
}

export default function TeacherCategoriesScreen({ route, navigation }) {
  const { schoolId, school: initialSchool } = route.params || {};
  const [thankYouVisible, setThankYouVisible] = useState(false);

  const { schoolQuery } = useTeacherSchool(schoolId);
  const { studentsQuery } = useTeacherStudents({
    schoolId,
    status: "all",
    categoryId: "all",
    search: ""
  });

  const school = schoolQuery.data?.school || initialSchool;

  const schoolProgress = useMemo(() => {
    const students = studentsQuery.data?.students || [];
    let confirmed = 0;
    let pending = 0;
    let rejected = 0;
    for (const s of students) {
      if (s.status === "confirmed") confirmed += 1;
      else if (s.status === "pending") pending += 1;
      else if (s.status === "rejected") rejected += 1;
    }
    return {
      total: students.length,
      confirmed,
      pending,
      rejected,
      allDone: !studentsQuery.isLoading && students.length > 0 && pending === 0
    };
  }, [studentsQuery.data, studentsQuery.isLoading]);

  // Compute live per-category counts for the selected school, keeping only non-empty categories
  const activeCategoryRows = useMemo(() => {
    const students = studentsQuery.data?.students || [];
    const countsByCat = new Map();
    for (const s of students) {
      const info = getEffectiveCategoryInfo(s, EVENT_YEAR);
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

        {!studentsQuery.isLoading && schoolProgress.total > 0 ? (
          <View style={styles.submitSection}>
            <Pressable
              style={({ pressed }) => [
                styles.submitBtn,
                !schoolProgress.allDone && styles.submitBtnDisabled,
                pressed && schoolProgress.allDone && styles.submitBtnPressed
              ]}
              onPress={() => setThankYouVisible(true)}
              disabled={!schoolProgress.allDone}
            >
              <Ionicons
                name={schoolProgress.allDone ? "checkmark-done-circle" : "lock-closed-outline"}
                size={19}
                color="#ffffff"
              />
              <Text style={styles.submitBtnText}>Submit Application</Text>
            </Pressable>
            {!schoolProgress.allDone ? (
              <Text style={styles.submitHint}>
                Complete verification for all remaining {schoolProgress.pending} pending athlete
                {schoolProgress.pending === 1 ? "" : "s"} to submit.
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <Modal
        visible={thankYouVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setThankYouVisible(false)}
      >
        <View style={styles.thankBackdrop}>
          <View style={styles.thankCard}>
            <View style={styles.thankIconCircle}>
              <Ionicons name="checkmark-circle" size={44} color="#059669" />
            </View>
            <Text style={styles.thankTitle}>Thank You!</Text>
            <Text style={styles.thankSubtitle}>
              Your application for {school?.name || "your school"} has been submitted successfully.
            </Text>

            <View style={styles.thankSummaryBox}>
              <View style={styles.thankStatItem}>
                <Text style={styles.thankStatVal}>{schoolProgress.total}</Text>
                <Text style={styles.thankStatLabel}>Total</Text>
              </View>
              <View style={styles.thankStatDivider} />
              <View style={styles.thankStatItem}>
                <Text style={[styles.thankStatVal, { color: COLORS.success }]}>
                  {schoolProgress.confirmed}
                </Text>
                <Text style={styles.thankStatLabel}>Confirmed</Text>
              </View>
              {schoolProgress.rejected > 0 ? (
                <>
                  <View style={styles.thankStatDivider} />
                  <View style={styles.thankStatItem}>
                    <Text style={[styles.thankStatVal, { color: COLORS.danger }]}>
                      {schoolProgress.rejected}
                    </Text>
                    <Text style={styles.thankStatLabel}>Rejected</Text>
                  </View>
                </>
              ) : null}
            </View>

            <Pressable
              style={styles.thankDoneBtn}
              onPress={() => setThankYouVisible(false)}
            >
              <Text style={styles.thankDoneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  },
  submitSection: {
    marginTop: 8,
    gap: 6
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16
  },
  submitBtnDisabled: {
    backgroundColor: "#94a3b8",
    opacity: 0.75
  },
  submitBtnPressed: {
    opacity: 0.9
  },
  submitBtnText: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  },
  submitHint: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: COLORS.textSecondary,
    textAlign: "center"
  },
  thankBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20
  },
  thankCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    alignItems: "center",
    gap: 12
  },
  thankIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#dcfce7",
    alignItems: "center",
    justifyContent: "center"
  },
  thankTitle: {
    fontSize: 21,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  thankSubtitle: {
    fontSize: 13.5,
    fontFamily: FONTS.medium,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20
  },
  thankSummaryBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    width: "100%",
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    marginTop: 4
  },
  thankStatItem: {
    alignItems: "center",
    gap: 2,
    flex: 1
  },
  thankStatVal: {
    fontSize: 18,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  thankStatLabel: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted
  },
  thankStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.border
  },
  thankDoneBtn: {
    width: "100%",
    marginTop: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center"
  },
  thankDoneText: {
    fontSize: 14.5,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  }
});
