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
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { useAdminAlerts } from "../hooks/useAdminAlerts.js";
import { useAdminSchools } from "../hooks/useAdminOverview.js";

export default function AdminAlertsScreen() {
  const { showToast } = useToast();
  const [segment, setSegment] = useState("names");

  const {
    nameAlertsQuery,
    rejectedQuery,
    absentQuery,
    approveNameMutation,
    revertNameMutation,
    restoreMutation
  } = useAdminAlerts();

  const { schoolsQuery, applySpellingMutation } = useAdminSchools({ spellingStatus: "flagged" });

  const nameAlerts = useMemo(() => nameAlertsQuery.data || [], [nameAlertsQuery.data]);
  const flaggedSchools = useMemo(() => schoolsQuery.data || [], [schoolsQuery.data]);
  const rejectedList = useMemo(() => rejectedQuery.data || [], [rejectedQuery.data]);
  const absentList = useMemo(() => absentQuery.data || [], [absentQuery.data]);

  const activeData = useMemo(() => {
    if (segment === "names") return nameAlerts;
    if (segment === "spelling") return flaggedSchools;
    if (segment === "rejected") return rejectedList;
    return absentList;
  }, [segment, nameAlerts, flaggedSchools, rejectedList, absentList]);

  const isLoading =
    (segment === "names" && nameAlertsQuery.isLoading) ||
    (segment === "spelling" && schoolsQuery.isLoading) ||
    (segment === "rejected" && rejectedQuery.isLoading) ||
    (segment === "absent" && absentQuery.isLoading);

  function refreshAll() {
    nameAlertsQuery.refetch();
    schoolsQuery.refetch();
    rejectedQuery.refetch();
    absentQuery.refetch();
  }

  async function handleApproveName(uid) {
    try {
      await approveNameMutation.mutateAsync(uid);
      showToast("Name update approved.", "success");
    } catch (err) {
      showToast(err?.response?.data?.message || "Approve failed", "error");
    }
  }

  async function handleRevertName(uid) {
    try {
      await revertNameMutation.mutateAsync(uid);
      showToast("Name reverted to original registration.", "info");
    } catch (err) {
      showToast(err?.response?.data?.message || "Revert failed", "error");
    }
  }

  async function handleRestore(uid) {
    try {
      await restoreMutation.mutateAsync(uid);
      showToast("Athlete restored to pending review.", "success");
    } catch (err) {
      showToast(err?.response?.data?.message || "Restore failed", "error");
    }
  }

  async function handleApproveSpelling(school) {
    try {
      await applySpellingMutation.mutateAsync({
        schoolId: school.id,
        name: school.correctedName || school.name
      });
      showToast("School spelling updated.", "success");
    } catch (err) {
      showToast(err?.response?.data?.message || "Spelling update failed", "error");
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.segmentScroll}
        contentContainerStyle={styles.segmentRow}
      >
        {[
          { key: "names", label: `Name Edits (${nameAlerts.length})` },
          { key: "spelling", label: `School Spelling (${flaggedSchools.length})` },
          { key: "rejected", label: `Rejected (${rejectedList.length})` },
          { key: "absent", label: `Not Coming (${absentList.length})` }
        ].map((tab) => {
          const active = segment === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => setSegment(tab.key)}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={activeData}
        keyExtractor={(item, idx) => item.uid || item.id || String(idx)}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={refreshAll} tintColor={COLORS.primary} />
        }
        renderItem={({ item }) => {
          if (segment === "names") {
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.sub}>Original: {item.originalName}</Text>
                    <Text style={styles.title}>Changed to: {item.name}</Text>
                    <Text style={styles.sub}>
                      {item.school?.name || "-"} • {item.nameSimilarity}% match
                    </Text>
                  </View>
                  <EventIdChip studentId={item.studentId} />
                </View>

                {!item.nameChangeResolved ? (
                  <View style={styles.actionRow}>
                    <Pressable
                      style={styles.approveBtn}
                      onPress={() => handleApproveName(item.uid)}
                    >
                      <Text style={styles.approveText}>Approve New Name</Text>
                    </Pressable>
                    <Pressable
                      style={styles.revertBtn}
                      onPress={() => handleRevertName(item.uid)}
                    >
                      <Text style={styles.revertText}>Revert</Text>
                    </Pressable>
                  </View>
                ) : (
                  <StatusBadge label="Resolved" tone="success" />
                )}
              </View>
            );
          }

          if (segment === "spelling") {
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.code}>{item.code}</Text>
                  <StatusBadge label="Spelling Flagged" tone="warning" />
                </View>
                <Text style={styles.sub}>
                  Original: {item.originalName || item.name}
                </Text>
                <Text style={styles.title}>
                  Changed to: {item.correctedName || item.name}
                </Text>
                {item.spellingNote ? <Text style={styles.sub}>Note: {item.spellingNote}</Text> : null}
                <Pressable style={styles.approveBtn} onPress={() => handleApproveSpelling(item)}>
                  <Text style={styles.approveText}>Apply Spelling Update</Text>
                </Pressable>
              </View>
            );
          }

          if (segment === "rejected") {
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{item.name}</Text>
                    <Text style={styles.sub}>{item.school?.name || "-"}</Text>
                  </View>
                  <EventIdChip studentId={item.studentId} />
                </View>
                <StatusBadge label={`Reason: ${item.rejectReason || "-"}`} tone="danger" />
                {item.rejectNotes ? <Text style={styles.sub}>{item.rejectNotes}</Text> : null}
                <Pressable style={styles.approveBtn} onPress={() => handleRestore(item.uid)}>
                  <Text style={styles.approveText}>Restore to Pending</Text>
                </Pressable>
              </View>
            );
          }

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{item.name}</Text>
                  <Text style={styles.sub}>{item.school?.name || "-"}</Text>
                </View>
                <EventIdChip studentId={item.studentId} />
              </View>
              <StatusBadge label={`Reason: ${item.absentReason || "-"}`} tone="warning" />
              {item.absentNotes ? <Text style={styles.sub}>{item.absentNotes}</Text> : null}
            </View>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={COLORS.primary} />
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Nothing to review here</Text>
              <Text style={styles.sub}>All alerts in this queue are clear.</Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  segmentScroll: {
    flexGrow: 0,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  segmentRow: { padding: 12, gap: 8 },
  segmentBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceAlt
  },
  segmentBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  segmentText: { fontSize: 12, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  segmentTextActive: { color: "#ffffff" },
  listContent: { padding: 14, paddingBottom: 28 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 8
  },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  code: { fontSize: 11, fontFamily: FONTS.extrabold, color: COLORS.primary },
  title: { fontSize: 14, fontFamily: FONTS.extrabold, color: COLORS.text },
  sub: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.textSecondary },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  approveBtn: {
    flex: 1,
    backgroundColor: COLORS.success,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center"
  },
  approveText: { fontSize: 12, fontFamily: FONTS.extrabold, color: "#ffffff" },
  revertBtn: {
    paddingHorizontal: 14,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center"
  },
  revertText: { fontSize: 12, fontFamily: FONTS.extrabold, color: COLORS.danger },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 26,
    alignItems: "center",
    gap: 6
  },
  emptyTitle: { fontSize: 14, fontFamily: FONTS.bold, color: COLORS.text }
});
