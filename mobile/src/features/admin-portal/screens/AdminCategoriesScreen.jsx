import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View
} from "react-native";
import StatCard from "../../../shared/components/StatCard.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { useAdminCategories } from "../hooks/useAdminOverview.js";

export default function AdminCategoriesScreen() {
  const [genderFilter, setGenderFilter] = useState("all");
  const categoriesQuery = useAdminCategories();

  const categories = useMemo(
    () => categoriesQuery.data?.categories || [],
    [categoriesQuery.data]
  );
  const girls = useMemo(() => categoriesQuery.data?.girls || [], [categoriesQuery.data]);
  const boys = useMemo(() => categoriesQuery.data?.boys || [], [categoriesQuery.data]);

  const filtered = useMemo(() => {
    if (genderFilter === "Girl") return girls;
    if (genderFilter === "Boy") return boys;
    return categories;
  }, [genderFilter, categories, girls, boys]);

  const totalGirls = useMemo(() => girls.reduce((s, c) => s + (c.total || 0), 0), [girls]);
  const totalBoys = useMemo(() => boys.reduce((s, c) => s + (c.total || 0), 0), [boys]);

  const refreshing = categoriesQuery.isFetching && !categoriesQuery.isLoading;

  return (
    <View style={styles.screen}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => categoriesQuery.refetch()}
            tintColor={COLORS.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <View style={styles.summaryRow}>
              <View style={{ flex: 1 }}>
                <StatCard label="Girls Brackets (9)" value={totalGirls} color="#db2777" />
              </View>
              <View style={{ flex: 1 }}>
                <StatCard label="Boys Brackets (9)" value={totalBoys} color="#2563eb" />
              </View>
            </View>

            <View style={styles.segmentRow}>
              {[
                { key: "all", label: `All 18 (${totalGirls + totalBoys})` },
                { key: "Girl", label: `Girls (${totalGirls})` },
                { key: "Boy", label: `Boys (${totalBoys})` }
              ].map((tab) => {
                const active = genderFilter === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => setGenderFilter(tab.key)}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <StatusBadge
                label={item.label}
                tone={item.gender === "Girl" ? "girl" : "boy"}
              />
              <Text style={styles.pctText}>{item.confirmedPercent || 0}% confirmed</Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, Math.max(0, item.confirmedPercent || 0))}%`,
                    backgroundColor: item.gender === "Girl" ? "#ec4899" : "#2563eb"
                  }
                ]}
              />
            </View>

            <View style={styles.countsRow}>
              <Text style={styles.countText}>Total: {item.total}</Text>
              <Text style={[styles.countText, { color: COLORS.success }]}>
                Confirmed: {item.confirmed}
              </Text>
              <Text style={[styles.countText, { color: COLORS.info }]}>
                Pending: {item.pending}
              </Text>
              <Text style={[styles.countText, { color: COLORS.danger }]}>
                Rej: {item.rejected}
              </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          categoriesQuery.isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={COLORS.primary} />
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 14, paddingBottom: 28 },
  headerStack: { gap: 12, marginBottom: 12 },
  summaryRow: { flexDirection: "row", gap: 10 },
  segmentRow: { flexDirection: "row", gap: 8 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: "center"
  },
  segmentBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  segmentText: { fontSize: 12, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  segmentTextActive: { color: "#ffffff" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 9
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pctText: { fontSize: 12, fontFamily: FONTS.extrabold, color: COLORS.text },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceAlt,
    overflow: "hidden"
  },
  progressFill: { height: "100%", borderRadius: 999 },
  countsRow: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
  countText: { fontSize: 12, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  emptyBox: { padding: 30, alignItems: "center" }
});
