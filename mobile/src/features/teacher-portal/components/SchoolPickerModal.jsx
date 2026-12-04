import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";

export default function SchoolPickerModal({
  visible,
  schools = [],
  selectedSchoolId,
  onSelect,
  onClose
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      (sc) =>
        sc.name.toLowerCase().includes(q) ||
        sc.code.toLowerCase().includes(q) ||
        sc.area.toLowerCase().includes(q)
    );
  }, [schools, search]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Select School ({filtered.length})</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search school name or code (SCH-001)..."
            placeholderTextColor="#94a3b8"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => {
            const isSelected = item.id === selectedSchoolId;
            return (
              <Pressable
                style={[styles.schoolCard, isSelected && styles.schoolCardActive]}
                onPress={() => {
                  onSelect(item.id);
                  onClose();
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.schoolName}>{item.name}</Text>
                  <Text style={styles.schoolMeta}>
                    {item.code} • {item.area} • {item.studentCount} students
                  </Text>
                </View>
                <StatusBadge
                  label={
                    item.spellingStatus === "verified"
                      ? "Verified"
                      : item.spellingStatus === "flagged"
                        ? "Flagged"
                        : "Pending"
                  }
                  tone={
                    item.spellingStatus === "verified"
                      ? "success"
                      : item.spellingStatus === "flagged"
                        ? "warning"
                        : "neutral"
                  }
                />
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  title: { fontSize: 17, fontFamily: FONTS.extrabold, color: COLORS.text },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  closeText: { fontSize: 13, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    margin: 14,
    marginBottom: 4,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    height: 44,
    gap: 8
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: FONTS.regular, color: COLORS.text },
  schoolCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  schoolCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft
  },
  schoolName: { fontSize: 14.5, fontFamily: FONTS.bold, color: COLORS.text },
  schoolMeta: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.textMuted, marginTop: 3 }
});
