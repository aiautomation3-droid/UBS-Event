import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import {
  ALL_18_CATEGORIES,
  EVENT_YEAR,
  getEffectiveCategoryInfo
} from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import {
  downloadConfirmedRejectedExcel,
  fetchAdminStudentDocument,
  listAdminDirectory,
  listAllAdminFilteredStudents,
  listAllAdminSchoolStudents
} from "../api/adminApi.js";
import BulkUploadStudentsModal from "../components/BulkUploadStudentsModal.jsx";
import EditAdminStudentModal from "../components/EditAdminStudentModal.jsx";
import {
  useAdminOverview,
  useAdminSchools,
  useBulkImportAdminStudents,
  useDeleteAdminStudent,
  useUpdateAdminStudent
} from "../hooks/useAdminOverview.js";

function sortByNameAsc(a, b) {
  return String(a?.name || "").localeCompare(String(b?.name || ""), undefined, {
    sensitivity: "base"
  });
}

function getConfirmationMeta(status) {
  if (status === "confirmed") return { label: "Confirmed ✓", tone: "success" };
  if (status === "rejected") return { label: "Rejected", tone: "danger" };
  if (status === "absent") return { label: "Not Coming", tone: "warning" };
  return { label: "Pending", tone: "neutral" };
}

function isStudentReplaced(item) {
  return Boolean(item?.isReplaced);
}

function hasStudentChanges(item) {
  if (isStudentReplaced(item)) return false;
  const nameChanged = Boolean(item?.originalName && item.originalName !== item.name);
  const yobChanged = Boolean(item?.originalYob && item.originalYob !== item.yob);
  const bibChanged = Boolean(item?.originalStudentId && item.originalStudentId !== item.studentId);
  return nameChanged || yobChanged || bibChanged;
}

function matchesStudentFilter(st, queryText, kpiFilter, includeSchool = false) {
  if (
    kpiFilter === "confirmed" &&
    (st.status !== "confirmed" || hasStudentChanges(st) || isStudentReplaced(st))
  ) {
    return false;
  }
  if (kpiFilter === "rejected" && st.status !== "rejected") return false;
  if (kpiFilter === "changed" && !hasStudentChanges(st)) return false;
  if (kpiFilter === "replaced" && !isStudentReplaced(st)) return false;

  const q = String(queryText || "").trim().toLowerCase();
  if (!q) return true;

  return [
    st?.name,
    st?.originalName,
    st?.studentId,
    st?.originalStudentId,
    st?.uid,
    String(st?.yob || ""),
    ...(includeSchool ? [st?.school?.name, st?.school?.code] : [])
  ]
    .filter(Boolean)
    .some((val) => String(val).toLowerCase().includes(q));
}

export default function AdminDirectoryScreen() {
  const { showToast } = useToast();
  const [exportingKey, setExportingKey] = useState(null);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [kpiFilter, setKpiFilter] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [schoolSearchText, setSchoolSearchText] = useState("");
  const [loadingDocKey, setLoadingDocKey] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(null);

  const overviewQuery = useAdminOverview();
  const { schoolsQuery } = useAdminSchools({});
  const bulkImportMutation = useBulkImportAdminStudents();
  const updateStudentMutation = useUpdateAdminStudent();
  const deleteStudentMutation = useDeleteAdminStudent();

  useEffect(() => {
    const trimmed = searchText.trim();
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
    const params = new URLSearchParams(window.location.search || "");
    const uidParam = String(params.get("uid") || "").trim().toUpperCase();
    const docTypeParam = String(params.get("docType") || "").trim();
    if (!uidParam || !["aadhaar", "idCard"].includes(docTypeParam)) return undefined;

    let cancelled = false;
    window.history.replaceState({}, "", window.location.pathname || "/admin");

    (async () => {
      const title = docTypeParam === "aadhaar" ? "Aadhaar Card" : "School ID Card";
      try {
        setLoadingDocKey(`${uidParam}:${docTypeParam}`);
        const [dirRes, fetched] = await Promise.all([
          listAdminDirectory({ page: 1, limit: 5, search: uidParam }),
          fetchAdminStudentDocument(uidParam, docTypeParam)
        ]);
        if (cancelled) return;
        const matchedStudent = (dirRes?.students || []).find(
          (st) => String(st.uid || "").toUpperCase() === uidParam
        );
        const docMeta = matchedStudent?.documents?.[docTypeParam];
        setPreviewDoc({
          title,
          studentName: matchedStudent?.name || uidParam,
          studentId: matchedStudent?.studentId || uidParam,
          fileName: docMeta?.fileName || title,
          verification: docMeta?.verification || null,
          ...fetched
        });
      } catch (err) {
        if (cancelled) return;
        const msg =
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          `Could not load ${title}`;
        showToast(msg, "error");
      } finally {
        if (!cancelled) {
          setLoadingDocKey(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const selectedCategoryMeta = useMemo(
    () => ALL_18_CATEGORIES.find((cat) => cat.id === selectedCategoryId) || null,
    [selectedCategoryId]
  );

  const schoolsForModal = useMemo(
    () =>
      (schoolsQuery.data || []).map((sc) => ({
        ...sc,
        studentCount: sc?.stats?.total ?? sc?.studentCount ?? 0
      })),
    [schoolsQuery.data]
  );

  const globalStudentSearchQuery = useQuery({
    queryKey: ["admin", "students", "quick-search", debouncedSearch],
    queryFn: () =>
      listAdminDirectory({
        page: 1,
        limit: 40,
        search: debouncedSearch
      }),
    enabled: !selectedSchool && selectedCategoryId === "all" && debouncedSearch.length > 0,
    placeholderData: (prev) => prev
  });

  const schoolStudentsQuery = useQuery({
    queryKey: ["admin", "school-students", selectedSchool?.id],
    queryFn: () => listAllAdminSchoolStudents(selectedSchool.id),
    enabled: Boolean(selectedSchool?.id),
    placeholderData: (prev) => prev
  });

  const categoryStudentsQuery = useQuery({
    queryKey: ["admin", "category-students", selectedCategoryId],
    queryFn: () => listAllAdminFilteredStudents({ categoryId: selectedCategoryId }),
    enabled: !selectedSchool && selectedCategoryId !== "all",
    placeholderData: (prev) => prev
  });

  const kpiFilteredStudentsQuery = useQuery({
    queryKey: ["admin", "kpi-students", kpiFilter],
    queryFn: () =>
      listAllAdminFilteredStudents({
        status: kpiFilter === "changed" || kpiFilter === "replaced" ? "all" : kpiFilter,
        changedOnly: kpiFilter === "changed",
        replacedOnly: kpiFilter === "replaced",
        unchangedOnly: kpiFilter === "confirmed"
      }),
    enabled: !selectedSchool && selectedCategoryId === "all" && kpiFilter !== "all",
    placeholderData: (prev) => prev
  });

  const changedFallback = useMemo(
    () =>
      (schoolsQuery.data || []).reduce(
        (acc, sc) => acc + (sc?.stats?.changed || 0),
        0
      ),
    [schoolsQuery.data]
  );

  const replacedFallback = useMemo(
    () =>
      (schoolsQuery.data || []).reduce(
        (acc, sc) => acc + (sc?.stats?.replaced || 0),
        0
      ),
    [schoolsQuery.data]
  );

  const allCategoryStudents = useMemo(
    () => [...(categoryStudentsQuery.data || [])].sort(sortByNameAsc),
    [categoryStudentsQuery.data]
  );

  const categoryStats = useMemo(() => {
    let confirmed = 0;
    let rejected = 0;
    let changed = 0;
    let replaced = 0;
    for (const st of allCategoryStudents) {
      const studentReplaced = isStudentReplaced(st);
      const studentChanged = hasStudentChanges(st);
      if (st.status === "confirmed" && !studentChanged && !studentReplaced) confirmed += 1;
      else if (st.status === "rejected") rejected += 1;
      if (studentReplaced) replaced += 1;
      else if (studentChanged) changed += 1;
    }
    return {
      totalStudents: allCategoryStudents.length,
      confirmed,
      rejected,
      changed,
      replaced
    };
  }, [allCategoryStudents]);

  const needsReplacedFallback =
    Boolean(overviewQuery.data) && typeof overviewQuery.data.replaced !== "number";

  const replacedFallbackStudentsQuery = useQuery({
    queryKey: ["admin", "replaced-fallback"],
    queryFn: () => listAllAdminFilteredStudents({ status: "all", replacedOnly: true }),
    enabled: needsReplacedFallback,
    placeholderData: (prev) => prev
  });

  const clientReplacedCount = useMemo(
    () => (replacedFallbackStudentsQuery.data || []).filter(isStudentReplaced).length,
    [replacedFallbackStudentsQuery.data]
  );

  const isGlobalCategoryActive = !selectedSchool && selectedCategoryId !== "all";

  const overview = isGlobalCategoryActive
    ? categoryStats
    : {
        totalStudents: overviewQuery.data?.totalStudents || 0,
        confirmed: overviewQuery.data?.confirmed || 0,
        rejected: overviewQuery.data?.rejected || 0,
        changed:
          typeof overviewQuery.data?.replaced === "number"
            ? (overviewQuery.data?.changed ?? changedFallback)
            : Math.max(0, (overviewQuery.data?.changed ?? changedFallback) - clientReplacedCount),
        replaced:
          typeof overviewQuery.data?.replaced === "number"
            ? overviewQuery.data.replaced
            : clientReplacedCount || replacedFallback
      };

  const trimmedSchoolFilter = searchText.trim().toLowerCase();

  const sortedSchools = useMemo(() => {
    const list = [...(schoolsQuery.data || [])].sort(sortByNameAsc);
    if (!trimmedSchoolFilter) return list;
    return list.filter((sc) =>
      [sc?.name, sc?.code, sc?.area]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(trimmedSchoolFilter))
    );
  }, [schoolsQuery.data, trimmedSchoolFilter]);

  const allSchoolStudents = useMemo(
    () => [...(schoolStudentsQuery.data || [])].sort(sortByNameAsc),
    [schoolStudentsQuery.data]
  );

  const changedInSchoolCount = useMemo(
    () => allSchoolStudents.filter(hasStudentChanges).length,
    [allSchoolStudents]
  );

  const replacedInSchoolCount = useMemo(
    () => allSchoolStudents.filter(isStudentReplaced).length,
    [allSchoolStudents]
  );

  const sortedSchoolStudents = useMemo(() => {
    return allSchoolStudents.filter((st) => {
      if (
        selectedCategoryId !== "all" &&
        getEffectiveCategoryInfo(st, EVENT_YEAR)?.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      return matchesStudentFilter(st, schoolSearchText, kpiFilter, false);
    });
  }, [allSchoolStudents, schoolSearchText, kpiFilter, selectedCategoryId]);

  const sortedCategoryStudents = useMemo(
    () => allCategoryStudents.filter((st) => matchesStudentFilter(st, searchText, kpiFilter, true)),
    [allCategoryStudents, searchText, kpiFilter]
  );

  const sortedKpiStudents = useMemo(() => {
    const list = [...(kpiFilteredStudentsQuery.data || [])].sort(sortByNameAsc);
    return list.filter((st) => matchesStudentFilter(st, searchText, kpiFilter, true));
  }, [kpiFilteredStudentsQuery.data, searchText, kpiFilter]);

  const globalSearchResults = useMemo(
    () => [...(globalStudentSearchQuery.data?.students || [])].sort(sortByNameAsc),
    [globalStudentSearchQuery.data]
  );

  const refreshing = selectedSchool
    ? schoolStudentsQuery.isFetching && !schoolStudentsQuery.isLoading
    : selectedCategoryId !== "all"
      ? categoryStudentsQuery.isFetching && !categoryStudentsQuery.isLoading
      : kpiFilter !== "all"
        ? kpiFilteredStudentsQuery.isFetching && !kpiFilteredStudentsQuery.isLoading
        : (overviewQuery.isFetching || schoolsQuery.isFetching) &&
          !overviewQuery.isLoading &&
          !schoolsQuery.isLoading;

  const isExporting = Boolean(exportingKey);
  const categoryPrefix = selectedCategoryMeta ? `${selectedCategoryMeta.code} ` : "";
  const activeExportLabel =
    kpiFilter === "confirmed"
      ? `Export ${categoryPrefix}Confirmed`
      : kpiFilter === "rejected"
        ? `Export ${categoryPrefix}Rejected`
        : kpiFilter === "changed"
          ? `Export ${categoryPrefix}Changed`
          : kpiFilter === "replaced"
            ? `Export ${categoryPrefix}Replaced`
            : selectedCategoryMeta
              ? `Export ${selectedCategoryMeta.code}`
              : "Export Excel";

  async function handleExportExcel(
    exportFilter = kpiFilter,
    exportSchool = selectedSchool,
    triggerKey = "main",
    exportCategoryId = selectedCategoryId
  ) {
    if (Platform.OS !== "web") {
      showToast("Excel export download is supported in mobile web browser.", "info");
      return;
    }

    setExportingKey(triggerKey);
    try {
      const { blob, fileName } = await downloadConfirmedRejectedExcel({
        filter: exportFilter,
        schoolId: exportSchool?.id || null,
        categoryId: exportCategoryId
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Downloaded ${fileName}`, "success");
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        "Could not download Excel file";
      showToast(msg, "error");
    } finally {
      setExportingKey(null);
    }
  }

  async function handleConfirmDeleteStudent() {
    if (!deletingStudent) return;
    try {
      await deleteStudentMutation.mutateAsync(deletingStudent.uid);
      showToast(
        `Deleted ${deletingStudent.name} (${deletingStudent.studentId}).`,
        "success"
      );
      setDeletingStudent(null);
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Could not delete athlete";
      showToast(msg, "error");
    }
  }

  function closePreview() {
    if (previewDoc?.revokeOnClose && previewDoc?.uri && typeof URL !== "undefined") {
      URL.revokeObjectURL(previewDoc.uri);
    }
    setPreviewDoc(null);
  }

  async function handleViewDocument(student, docType) {
    const docMeta = student?.documents?.[docType];
    if (!docMeta) return;
    const title = docType === "aadhaar" ? "Aadhaar Card" : "School ID Card";
    const key = `${student.uid}:${docType}`;
    try {
      setLoadingDocKey(key);
      const fetched = await fetchAdminStudentDocument(student.uid, docType);
      setPreviewDoc({
        title,
        studentName: student.name,
        studentId: student.studentId,
        fileName: docMeta.fileName || title,
        verification: docMeta.verification || null,
        ...fetched
      });
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        `Could not load ${title}`;
      showToast(msg, "error");
    } finally {
      setLoadingDocKey(null);
    }
  }

  function handleSelectSchool(school) {
    setSchoolSearchText("");
    setKpiFilter("all");
    setSelectedSchool(school);
  }

  function handleToggleKpiFilter(nextKey) {
    setKpiFilter((prev) => (nextKey === "all" || prev === nextKey ? "all" : nextKey));
  }

  function handleSelectCategory(catId) {
    setSelectedCategoryId((prev) => (catId === "all" || prev === catId ? "all" : catId));
  }

  const displayedFlatStudents = isGlobalCategoryActive ? sortedCategoryStudents : sortedKpiStudents;
  const isFlatStudentsLoading = isGlobalCategoryActive
    ? categoryStudentsQuery.isLoading
    : kpiFilteredStudentsQuery.isLoading;

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              overviewQuery.refetch();
              schoolsQuery.refetch();
              if (needsReplacedFallback) {
                replacedFallbackStudentsQuery.refetch();
              }
              if (selectedSchool) {
                schoolStudentsQuery.refetch();
              } else if (selectedCategoryId !== "all") {
                categoryStudentsQuery.refetch();
              } else if (kpiFilter !== "all") {
                kpiFilteredStudentsQuery.refetch();
              }
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.kpiGrid}>
          <View style={styles.kpiTopCenterRow}>
            <KpiStatCard
              label="Total Athletes"
              value={overview.totalStudents}
              valueColor={COLORS.text}
              cardStyle={styles.kpiCardCentered}
              active={kpiFilter === "all"}
              activeStyle={styles.kpiCardActiveTotal}
              exporting={exportingKey === "card-all"}
              disabled={isExporting}
              onPress={() => handleToggleKpiFilter("all")}
              onExport={() =>
                handleExportExcel("all", selectedSchool, "card-all", selectedCategoryId)
              }
            />
          </View>

          <View style={styles.kpiRow}>
            <KpiStatCard
              label="Confirmed"
              value={overview.confirmed}
              valueColor={COLORS.success}
              cardStyle={styles.kpiCardFlex}
              active={kpiFilter === "confirmed"}
              activeStyle={styles.kpiCardActiveConfirmed}
              exporting={exportingKey === "card-confirmed"}
              disabled={isExporting}
              onPress={() => handleToggleKpiFilter("confirmed")}
              onExport={() =>
                handleExportExcel("confirmed", selectedSchool, "card-confirmed", selectedCategoryId)
              }
            />
            <KpiStatCard
              label="Rejected"
              value={overview.rejected}
              valueColor={COLORS.danger}
              cardStyle={styles.kpiCardFlex}
              active={kpiFilter === "rejected"}
              activeStyle={styles.kpiCardActiveRejected}
              exporting={exportingKey === "card-rejected"}
              disabled={isExporting}
              onPress={() => handleToggleKpiFilter("rejected")}
              onExport={() =>
                handleExportExcel("rejected", selectedSchool, "card-rejected", selectedCategoryId)
              }
            />
          </View>

          <View style={styles.kpiRow}>
            <KpiStatCard
              label="Changed"
              value={overview.changed}
              valueColor="#b45309"
              cardStyle={styles.kpiCardFlex}
              active={kpiFilter === "changed"}
              activeStyle={styles.kpiCardActiveChanged}
              exporting={exportingKey === "card-changed"}
              disabled={isExporting}
              onPress={() => handleToggleKpiFilter("changed")}
              onExport={() =>
                handleExportExcel("changed", selectedSchool, "card-changed", selectedCategoryId)
              }
            />
            <KpiStatCard
              label="Replaced"
              value={overview.replaced}
              valueColor="#7c3aed"
              cardStyle={styles.kpiCardFlex}
              active={kpiFilter === "replaced"}
              activeStyle={styles.kpiCardActiveReplaced}
              exporting={exportingKey === "card-replaced"}
              disabled={isExporting}
              onPress={() => handleToggleKpiFilter("replaced")}
              onExport={() =>
                handleExportExcel("replaced", selectedSchool, "card-replaced", selectedCategoryId)
              }
            />
          </View>
        </View>

        <CategoryFilterBar
          selectedCategoryId={selectedCategoryId}
          onSelect={handleSelectCategory}
        />

        {selectedSchool ? (
          <View style={styles.sectionBlock}>
            <View style={styles.schoolNavHeader}>
              <Pressable
                style={styles.backBtn}
                onPress={() => setSelectedSchool(null)}
                accessibilityLabel="Back to Schools"
              >
                <Ionicons name="arrow-back" size={16} color={COLORS.primary} />
                <Text style={styles.backBtnText}>All Schools</Text>
              </Pressable>

              <View style={styles.headerActions}>
                <AddStudentActionButton onPress={() => setAddModalVisible(true)} />
                <Pressable
                  style={({ pressed }) => [
                    styles.exportBtn,
                    pressed && styles.exportBtnPressed,
                    isExporting && styles.exportBtnDisabled
                  ]}
                  onPress={() => handleExportExcel(kpiFilter, selectedSchool, "main")}
                  disabled={isExporting}
                >
                  {isExporting ? (
                    <ActivityIndicator size="small" color={COLORS.surface} />
                  ) : (
                    <Ionicons name="download-outline" size={15} color={COLORS.surface} />
                  )}
                  <Text style={styles.exportBtnText}>
                    {isExporting ? "Exporting..." : activeExportLabel}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.selectedSchoolBanner}>
              <View style={styles.selectedSchoolTop}>
                <Text style={styles.selectedSchoolTitle}>{selectedSchool.name}</Text>
                <StatusBadge label={selectedSchool.code} tone="info" />
              </View>
              <Text style={styles.selectedSchoolMeta}>
                {selectedSchool.area ? `${selectedSchool.area} • ` : ""}
                {allSchoolStudents.length} Athlete
                {allSchoolStudents.length === 1 ? "" : "s"}
                {changedInSchoolCount > 0 ? ` • ${changedInSchoolCount} Changed` : ""}
                {replacedInSchoolCount > 0 ? ` • ${replacedInSchoolCount} Replaced` : ""} (A–Z)
              </Text>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={schoolSearchText}
                onChangeText={setSchoolSearchText}
                placeholder="Search student name, Bib no. or YOB..."
                placeholderTextColor={COLORS.textMuted}
                autoCorrect={false}
              />
              {schoolSearchText.length > 0 ? (
                <Pressable
                  style={styles.clearSearchBtn}
                  onPress={() => setSchoolSearchText("")}
                  accessibilityLabel="Clear school student search"
                >
                  <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {changedInSchoolCount > 0 || replacedInSchoolCount > 0 ? (
              <View style={styles.filterPillsRow}>
                <Pressable
                  style={[
                    styles.filterPill,
                    kpiFilter === "all" && styles.filterPillActive
                  ]}
                  onPress={() => setKpiFilter("all")}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      kpiFilter === "all" && styles.filterPillTextActive
                    ]}
                  >
                    All ({allSchoolStudents.length})
                  </Text>
                </Pressable>
                {changedInSchoolCount > 0 ? (
                  <Pressable
                    style={[
                      styles.filterPill,
                      kpiFilter === "changed" && styles.filterPillActive
                    ]}
                    onPress={() => setKpiFilter("changed")}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        kpiFilter === "changed" && styles.filterPillTextActive
                      ]}
                    >
                      Changed ({changedInSchoolCount})
                    </Text>
                  </Pressable>
                ) : null}
                {replacedInSchoolCount > 0 ? (
                  <Pressable
                    style={[
                      styles.filterPill,
                      kpiFilter === "replaced" && styles.filterPillActive
                    ]}
                    onPress={() => setKpiFilter("replaced")}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        kpiFilter === "replaced" && styles.filterPillTextActive
                      ]}
                    >
                      Replaced ({replacedInSchoolCount})
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {schoolStudentsQuery.isLoading ? (
              <View style={styles.emptyBox}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.emptyText}>Loading students for {selectedSchool.name}...</Text>
              </View>
            ) : sortedSchoolStudents.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="people-outline" size={24} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>
                  {schoolSearchText.trim()
                    ? `No students match “${schoolSearchText.trim()}”.`
                    : selectedCategoryMeta && kpiFilter !== "all"
                      ? `No ${kpiFilter} students in ${selectedCategoryMeta.code} for this school.`
                      : selectedCategoryMeta
                        ? `No ${selectedCategoryMeta.code} students in this school.`
                        : kpiFilter !== "all"
                          ? `No ${kpiFilter} students in this school.`
                          : "No students registered in this school."}
                </Text>
              </View>
            ) : (
              <View style={styles.listGap}>
                {sortedSchoolStudents.map((item, idx) => (
                  <AdminStudentDetailCard
                    key={item.uid}
                    item={item}
                    index={idx + 1}
                    loadingDocKey={loadingDocKey}
                    onViewDoc={handleViewDocument}
                    onEdit={setEditingStudent}
                    onDelete={setDeletingStudent}
                  />
                ))}
              </View>
            )}
          </View>
        ) : isGlobalCategoryActive || kpiFilter !== "all" ? (
          <View style={styles.sectionBlock}>
            <View style={styles.schoolNavHeader}>
              <Pressable
                style={styles.backBtn}
                onPress={() => {
                  setSelectedCategoryId("all");
                  setKpiFilter("all");
                }}
                accessibilityLabel="Back to Schools"
              >
                <Ionicons name="arrow-back" size={16} color={COLORS.primary} />
                <Text style={styles.backBtnText}>All Schools</Text>
              </Pressable>

              <View style={styles.headerActions}>
                <AddStudentActionButton onPress={() => setAddModalVisible(true)} />
                <Pressable
                  style={({ pressed }) => [
                    styles.exportBtn,
                    pressed && styles.exportBtnPressed,
                    isExporting && styles.exportBtnDisabled
                  ]}
                  onPress={() =>
                    handleExportExcel(kpiFilter, selectedSchool, "main", selectedCategoryId)
                  }
                  disabled={isExporting}
                >
                  {isExporting ? (
                    <ActivityIndicator size="small" color={COLORS.surface} />
                  ) : (
                    <Ionicons name="download-outline" size={15} color={COLORS.surface} />
                  )}
                  <Text style={styles.exportBtnText}>
                    {isExporting ? "Exporting..." : activeExportLabel}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={searchText}
                onChangeText={setSearchText}
                placeholder={
                  selectedCategoryMeta
                    ? `Search ${selectedCategoryMeta.code} student name, Bib no. or school...`
                    : `Search ${kpiFilter} student name, Bib no. or school...`
                }
                placeholderTextColor={COLORS.textMuted}
                autoCorrect={false}
              />
              {searchText.length > 0 ? (
                <Pressable
                  style={styles.clearSearchBtn}
                  onPress={() => setSearchText("")}
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {isGlobalCategoryActive ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterPillsRow}
              >
                {[
                  { key: "all", label: `All (${categoryStats.totalStudents})` },
                  { key: "confirmed", label: `Confirmed (${categoryStats.confirmed})` },
                  { key: "rejected", label: `Rejected (${categoryStats.rejected})` },
                  { key: "changed", label: `Changed (${categoryStats.changed})` },
                  { key: "replaced", label: `Replaced (${categoryStats.replaced})` }
                ].map((tab) => (
                  <Pressable
                    key={tab.key}
                    style={[
                      styles.filterPill,
                      kpiFilter === tab.key && styles.filterPillActive
                    ]}
                    onPress={() => setKpiFilter(tab.key)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        kpiFilter === tab.key && styles.filterPillTextActive
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <Text style={styles.sectionTitle}>
              {selectedCategoryMeta ? `${selectedCategoryMeta.code} • ` : ""}
              {kpiFilter === "confirmed"
                ? "Confirmed"
                : kpiFilter === "rejected"
                  ? "Rejected"
                  : kpiFilter === "changed"
                    ? "Changed"
                    : kpiFilter === "replaced"
                      ? "Replaced"
                      : "All"}{" "}
              Athletes ({isFlatStudentsLoading ? "..." : displayedFlatStudents.length}) • A–Z
            </Text>

            {isFlatStudentsLoading ? (
              <View style={styles.emptyBox}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.emptyText}>
                  Loading {selectedCategoryMeta ? `${selectedCategoryMeta.code} ` : ""}athletes...
                </Text>
              </View>
            ) : displayedFlatStudents.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="people-outline" size={24} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>
                  {trimmedSchoolFilter
                    ? `No matching athletes for “${searchText.trim()}”.`
                    : `No ${kpiFilter !== "all" ? `${kpiFilter} ` : ""}athletes found${
                        selectedCategoryMeta ? ` in ${selectedCategoryMeta.code}` : ""
                      }.`}
                </Text>
              </View>
            ) : (
              <View style={styles.listGap}>
                {displayedFlatStudents.map((item, idx) => (
                  <AdminStudentDetailCard
                    key={item.uid}
                    item={item}
                    index={idx + 1}
                    showSchool
                    loadingDocKey={loadingDocKey}
                    onViewDoc={handleViewDocument}
                    onEdit={setEditingStudent}
                    onDelete={setDeletingStudent}
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Search school name, student name or Bib no..."
                placeholderTextColor={COLORS.textMuted}
                autoCorrect={false}
              />
              {searchText.length > 0 ? (
                <Pressable
                  style={styles.clearSearchBtn}
                  onPress={() => setSearchText("")}
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  Schools ({sortedSchools.length}) • A–Z
                </Text>
                <View style={styles.headerActions}>
                  <AddStudentActionButton onPress={() => setAddModalVisible(true)} />
                  <Pressable
                    style={({ pressed }) => [
                      styles.exportBtn,
                      pressed && styles.exportBtnPressed,
                      isExporting && styles.exportBtnDisabled
                    ]}
                    onPress={() => handleExportExcel(kpiFilter, selectedSchool, "main")}
                    disabled={isExporting}
                  >
                    {isExporting ? (
                      <ActivityIndicator size="small" color={COLORS.surface} />
                    ) : (
                      <Ionicons name="download-outline" size={15} color={COLORS.surface} />
                    )}
                    <Text style={styles.exportBtnText}>
                      {isExporting ? "Exporting..." : activeExportLabel}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {schoolsQuery.isLoading ? (
                <View style={styles.emptyBox}>
                  <ActivityIndicator color={COLORS.primary} />
                  <Text style={styles.emptyText}>Loading schools...</Text>
                </View>
              ) : sortedSchools.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="school-outline" size={24} color={COLORS.textMuted} />
                  <Text style={styles.emptyText}>
                    {trimmedSchoolFilter
                      ? `No schools match “${searchText.trim()}”.`
                      : "No schools found."}
                  </Text>
                </View>
              ) : (
                <View style={styles.listGap}>
                  {sortedSchools.map((school, idx) => {
                    const stats = school.stats || {};
                    const total = stats.total || 0;
                    const confirmed = stats.confirmed || 0;
                    const pending = stats.pending || 0;
                    const rejected = stats.rejected || 0;
                    const changed = stats.changed || 0;
                    const replaced = stats.replaced || 0;

                    return (
                      <Pressable
                        key={school.id}
                        style={({ pressed }) => [
                          styles.schoolCard,
                          pressed && styles.schoolCardPressed
                        ]}
                        onPress={() => handleSelectSchool(school)}
                      >
                        <View style={styles.schoolCardTop}>
                          <View style={styles.schoolIndexBadge}>
                            <Text style={styles.schoolIndexText}>{idx + 1}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.schoolCardName}>{school.name}</Text>
                            <Text style={styles.schoolCardMeta} numberOfLines={1}>
                              {school.code}
                              {school.area ? ` • ${school.area}` : ""}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                        </View>

                        <View style={styles.schoolStatsRow}>
                          <StatusBadge label={`${total} Athletes`} tone="neutral" />
                          <StatusBadge label={`✓ ${confirmed} Confirmed`} tone="success" />
                          {pending > 0 ? (
                            <StatusBadge label={`${pending} Pending`} tone="info" />
                          ) : null}
                          {changed > 0 ? (
                            <StatusBadge label={`${changed} Changed`} tone="warning" />
                          ) : null}
                          {replaced > 0 ? (
                            <StatusBadge label={`${replaced} Replaced`} tone="replaced" />
                          ) : null}
                          {rejected > 0 ? (
                            <StatusBadge label={`${rejected} Rejected`} tone="danger" />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {debouncedSearch.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>
                  Matching Athletes ({globalStudentSearchQuery.isLoading ? "..." : globalSearchResults.length})
                </Text>
                {globalStudentSearchQuery.isLoading ? (
                  <View style={styles.emptyBox}>
                    <ActivityIndicator color={COLORS.primary} />
                    <Text style={styles.emptyText}>Searching athletes...</Text>
                  </View>
                ) : globalSearchResults.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="search-outline" size={24} color={COLORS.textMuted} />
                    <Text style={styles.emptyText}>No athletes match “{debouncedSearch}”.</Text>
                  </View>
                ) : (
                  <View style={styles.listGap}>
                    {globalSearchResults.map((item, idx) => (
                      <AdminStudentDetailCard
                        key={item.uid}
                        item={item}
                        index={idx + 1}
                        showSchool
                        loadingDocKey={loadingDocKey}
                        onViewDoc={handleViewDocument}
                        onEdit={setEditingStudent}
                        onDelete={setDeletingStudent}
                      />
                    ))}
                  </View>
                )}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <Modal
        visible={Boolean(previewDoc)}
        transparent
        animationType="fade"
        onRequestClose={closePreview}
      >
        <View style={styles.previewBackdrop}>
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.previewTitle}>
                  {previewDoc?.title} • {previewDoc?.studentName}
                </Text>
                <Text style={styles.previewSub} numberOfLines={1}>
                  {previewDoc?.studentId ? `${previewDoc.studentId} • ` : ""}
                  {previewDoc?.fileName}
                </Text>
              </View>
              {previewDoc?.verification?.status ? (
                <StatusBadge
                  label={
                    previewDoc.verification.status === "matched"
                      ? "Matched ✓"
                      : previewDoc.verification.status === "mismatch"
                        ? "Name Mismatch"
                        : "Unreadable"
                  }
                  tone={previewDoc.verification.status === "matched" ? "success" : "danger"}
                />
              ) : null}
              <Pressable
                style={styles.previewCloseBtn}
                onPress={closePreview}
                accessibilityLabel="Close document preview"
              >
                <Ionicons name="close" size={20} color={COLORS.text} />
              </Pressable>
            </View>

            <View style={styles.previewBody}>
              {previewDoc?.isPdf ? (
                Platform.OS === "web" ? (
                  <iframe
                    src={previewDoc.uri}
                    title={previewDoc.title || "Uploaded document"}
                    style={{ width: "100%", height: "100%", border: "none", borderRadius: 10 }}
                  />
                ) : (
                  <View style={styles.previewFallback}>
                    <Ionicons name="document-text-outline" size={40} color={COLORS.primary} />
                    <Text style={styles.previewFallbackText}>
                      PDF uploaded ({previewDoc.fileName}). Open the web portal to view PDF files inline.
                    </Text>
                  </View>
                )
              ) : previewDoc?.uri ? (
                <Image
                  source={{ uri: previewDoc.uri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
              ) : null}
            </View>
          </View>
        </View>
      </Modal>

      <BulkUploadStudentsModal
        visible={addModalVisible}
        initialSchoolId={selectedSchool?.id || null}
        onClose={() => setAddModalVisible(false)}
        bulkImportMutation={bulkImportMutation}
      />

      <EditAdminStudentModal
        visible={Boolean(editingStudent)}
        student={editingStudent}
        schools={schoolsForModal}
        onClose={() => setEditingStudent(null)}
        updateStudentMutation={updateStudentMutation}
      />

      <Modal
        visible={Boolean(deletingStudent)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleteStudentMutation.isPending) setDeletingStudent(null);
        }}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIconWrap}>
              <Ionicons name="trash-outline" size={24} color={COLORS.danger} />
            </View>
            <Text style={styles.confirmTitle}>Delete Athlete?</Text>
            <Text style={styles.confirmMessage}>
              Are you sure you want to delete{" "}
              <Text style={{ fontFamily: FONTS.bold, color: COLORS.text }}>
                {deletingStudent?.name}
              </Text>{" "}
              ({deletingStudent?.studentId})? This will permanently remove the record and any
              uploaded documents.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                style={styles.confirmCancelBtn}
                onPress={() => setDeletingStudent(null)}
                disabled={deleteStudentMutation.isPending}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.confirmDeleteBtn,
                  deleteStudentMutation.isPending && { opacity: 0.65 }
                ]}
                onPress={handleConfirmDeleteStudent}
                disabled={deleteStudentMutation.isPending}
              >
                {deleteStudentMutation.isPending ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmDeleteText}>Delete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function AddStudentActionButton({ onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.addStudentBtn, pressed && styles.addStudentBtnPressed]}
      onPress={onPress}
      accessibilityLabel="Upload Students Excel"
    >
      <Ionicons name="cloud-upload-outline" size={15} color={COLORS.primary} />
      <Text style={styles.addStudentBtnText}>Upload Excel</Text>
    </Pressable>
  );
}

function CategoryFilterBar({ selectedCategoryId, onSelect }) {
  return (
    <View style={styles.categoryFilterWrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryFilterRow}
      >
        <Pressable
          style={[
            styles.categoryChip,
            selectedCategoryId === "all" && styles.categoryChipActiveAll
          ]}
          onPress={() => onSelect("all")}
        >
          <Text
            style={[
              styles.categoryChipText,
              selectedCategoryId === "all" && styles.categoryChipTextActiveAll
            ]}
          >
            All Categories
          </Text>
        </Pressable>

        {ALL_18_CATEGORIES.map((cat) => {
          const isActive = selectedCategoryId === cat.id;
          const isGirl = cat.gender === "Girl";
          return (
            <Pressable
              key={cat.id}
              style={[
                styles.categoryChip,
                isGirl ? styles.categoryChipGirl : styles.categoryChipBoy,
                isActive &&
                  (isGirl ? styles.categoryChipActiveGirl : styles.categoryChipActiveBoy)
              ]}
              onPress={() => onSelect(cat.id)}
            >
              <Text
                style={[
                  styles.categoryChipText,
                  isGirl ? styles.categoryChipTextGirl : styles.categoryChipTextBoy,
                  isActive && styles.categoryChipTextActive
                ]}
              >
                {cat.code}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function KpiStatCard({
  label,
  value,
  valueColor,
  cardStyle,
  active,
  activeStyle,
  exporting,
  disabled,
  onPress,
  onExport
}) {
  return (
    <Pressable style={[styles.kpiCard, cardStyle, active && activeStyle]} onPress={onPress}>
      <View style={styles.kpiCardHeader}>
        <Text style={styles.kpiLabel} numberOfLines={1}>
          {label}
        </Text>
        <Pressable
          style={({ pressed }) => [
            styles.kpiDownloadBtn,
            pressed && { opacity: 0.75 }
          ]}
          onPress={(e) => {
            e?.stopPropagation?.();
            onExport();
          }}
          disabled={disabled}
          accessibilityLabel={`Download ${label} Excel`}
        >
          {exporting ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name="download-outline" size={13} color={COLORS.primary} />
          )}
        </Pressable>
      </View>
      <Text style={[styles.kpiValue, { color: valueColor }]}>{value}</Text>
    </Pressable>
  );
}

function AdminStudentDetailCard({
  item,
  index,
  showSchool = false,
  loadingDocKey,
  onViewDoc,
  onEdit,
  onDelete
}) {
  const hasNameChange = Boolean(item.originalName && item.originalName !== item.name);
  const hasYobChange = Boolean(item.originalYob && item.originalYob !== item.yob);
  const hasBibChange = Boolean(item.originalStudentId && item.originalStudentId !== item.studentId);
  const isReplaced = Boolean(item.isReplaced);
  const hasDiff = hasNameChange || hasYobChange || hasBibChange;
  const anyChange = !isReplaced && hasDiff;
  const confMeta = getConfirmationMeta(item.status);
  const aadhaarDoc = item.documents?.aadhaar;
  const idCardDoc = item.documents?.idCard;
  const isLoadingAadhaar = loadingDocKey === `${item.uid}:aadhaar`;
  const isLoadingIdCard = loadingDocKey === `${item.uid}:idCard`;

  const cardToneStyle =
    item.status === "rejected"
      ? styles.studentCardRejected
      : isReplaced
        ? styles.studentCardReplaced
        : item.status === "confirmed" && anyChange
          ? styles.studentCardChanged
          : item.status === "confirmed"
            ? styles.studentCardConfirmed
            : null;

  return (
    <View style={[styles.studentCard, cardToneStyle]}>
      <View style={styles.studentCardTop}>
        <View style={styles.studentIndexBadge}>
          <Text style={styles.studentIndexText}>{index}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.studentCardName}>{item.name}</Text>
          {showSchool && item.school?.name ? (
            <Text style={styles.studentSchoolSub} numberOfLines={1}>
              {item.school.name}
            </Text>
          ) : null}
        </View>
        <EventIdChip studentId={item.studentId} />
      </View>

      {hasDiff ? (
        <View style={styles.diffBox}>
          {hasNameChange ? (
            <>
              <View style={styles.diffRow}>
                <Text style={styles.diffLabel}>Original</Text>
                <Text style={styles.diffOriginal}>{item.originalName}</Text>
              </View>
              <View style={styles.diffRow}>
                <Text style={styles.diffLabel}>
                  {isReplaced ? "Replaced" : "Changed"}
                </Text>
                <Text style={styles.diffChanged}>{item.name}</Text>
              </View>
            </>
          ) : null}
          {hasYobChange ? (
            <View style={styles.diffRow}>
              <Text style={styles.diffLabel}>YOB Edit</Text>
              <Text style={styles.diffChanged}>
                {item.originalYob} → {item.yob}
              </Text>
            </View>
          ) : null}
          {hasBibChange ? (
            <View style={styles.diffRow}>
              <Text style={styles.diffLabel}>Bib Edit</Text>
              <Text style={styles.diffChanged}>
                {item.originalStudentId} → {item.studentId}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.metaPillsRow}>
        <StatusBadge
          label={item.gender || "—"}
          tone={item.gender === "Girl" ? "girl" : "boy"}
        />
        <StatusBadge
          label={hasYobChange ? `YOB ${item.yob} (was ${item.originalYob})` : `YOB ${item.yob}`}
          tone="neutral"
        />
        <StatusBadge label={confMeta.label} tone={confMeta.tone} />
        {isReplaced ? <StatusBadge label="Replaced" tone="replaced" /> : null}
        {anyChange ? <StatusBadge label="Changed" tone="warning" /> : null}
      </View>

      {isReplaced && item.replacementReason ? (
        <Text style={[styles.rejectReasonText, { color: "#6d28d9" }]}>
          Replacement Reason: {item.replacementReason}
        </Text>
      ) : null}

      {item.status === "rejected" && item.rejectReason ? (
        <Text style={styles.rejectReasonText}>
          Rejected Reason: {item.rejectReason}
          {item.rejectNotes ? ` — ${item.rejectNotes}` : ""}
        </Text>
      ) : null}

      <View style={styles.cardBottomRow}>
        <View style={styles.docButtonsRow}>
          {aadhaarDoc ? (
            <Pressable
              style={styles.docViewBtn}
              onPress={() => onViewDoc(item, "aadhaar")}
              disabled={isLoadingAadhaar}
            >
              {isLoadingAadhaar ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Ionicons name="eye-outline" size={14} color={COLORS.primary} />
              )}
              <Text style={styles.docViewBtnText}>
                {isLoadingAadhaar ? "Loading..." : "View Aadhaar"}
              </Text>
              {aadhaarDoc.verification?.status === "matched" ? (
                <Ionicons name="checkmark-circle" size={13} color={COLORS.success} />
              ) : aadhaarDoc.verification?.status ? (
                <Ionicons name="alert-circle" size={13} color={COLORS.danger} />
              ) : null}
            </Pressable>
          ) : null}

          {idCardDoc ? (
            <Pressable
              style={styles.docViewBtn}
              onPress={() => onViewDoc(item, "idCard")}
              disabled={isLoadingIdCard}
            >
              {isLoadingIdCard ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Ionicons name="eye-outline" size={14} color={COLORS.primary} />
              )}
              <Text style={styles.docViewBtnText}>
                {isLoadingIdCard ? "Loading..." : "View ID Card"}
              </Text>
              {idCardDoc.verification?.status === "matched" ? (
                <Ionicons name="checkmark-circle" size={13} color={COLORS.success} />
              ) : idCardDoc.verification?.status ? (
                <Ionicons name="alert-circle" size={13} color={COLORS.danger} />
              ) : null}
            </Pressable>
          ) : null}

          {!aadhaarDoc && !idCardDoc ? (
            <Text style={styles.noDocText}>No Aadhaar or ID Card uploaded</Text>
          ) : null}
        </View>

        <View style={styles.rowActions}>
          <Pressable
            style={({ pressed }) => [styles.editRowBtn, pressed && { opacity: 0.8 }]}
            onPress={() => onEdit(item)}
            accessibilityLabel={`Edit ${item.name}`}
          >
            <Ionicons name="create-outline" size={14} color={COLORS.primary} />
            <Text style={styles.editRowBtnText}>Edit</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.deleteRowBtn, pressed && { opacity: 0.8 }]}
            onPress={() => onDelete(item)}
            accessibilityLabel={`Delete ${item.name}`}
          >
            <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
            <Text style={styles.deleteRowBtnText}>Delete</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 14, paddingBottom: 32, gap: 16 },
  kpiGrid: {
    gap: 8
  },
  kpiTopCenterRow: {
    flexDirection: "row",
    justifyContent: "center"
  },
  kpiRow: {
    flexDirection: "row",
    gap: 6
  },
  kpiCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 8
  },
  kpiCardFlex: {
    flex: 1,
    minWidth: 0
  },
  kpiCardCentered: {
    width: "62%",
    minWidth: 185,
    maxWidth: 260,
    paddingVertical: 11,
    paddingHorizontal: 12
  },
  kpiCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 3
  },
  kpiDownloadBtn: {
    width: 21,
    height: 21,
    borderRadius: 6,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0
  },
  kpiCardActiveTotal: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
    backgroundColor: COLORS.primarySoft
  },
  kpiCardActiveConfirmed: {
    borderColor: COLORS.success,
    borderWidth: 1.5,
    backgroundColor: "#f0fdf4"
  },
  kpiCardActiveRejected: {
    borderColor: COLORS.danger,
    borderWidth: 1.5,
    backgroundColor: "#fef2f2"
  },
  kpiCardActiveChanged: {
    borderColor: "#d97706",
    borderWidth: 1.5,
    backgroundColor: "#fff7ed"
  },
  kpiCardActiveReplaced: {
    borderColor: "#7c3aed",
    borderWidth: 1.5,
    backgroundColor: "#f5f3ff"
  },
  kpiLabel: {
    flexShrink: 1,
    fontSize: 9,
    letterSpacing: -0.2,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
    textTransform: "uppercase"
  },
  kpiValue: {
    fontSize: 20,
    fontFamily: FONTS.extrabold,
    marginTop: 4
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
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13.5,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  clearSearchBtn: {
    padding: 2
  },
  sectionBlock: {
    gap: 10
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },
  addStudentBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 6.5,
    paddingHorizontal: 10
  },
  addStudentBtnPressed: {
    backgroundColor: COLORS.primarySoft
  },
  addStudentBtnText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.primary
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: FONTS.extrabold,
    color: COLORS.textSecondary
  },
  exportBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 12
  },
  exportBtnPressed: {
    opacity: 0.9
  },
  exportBtnDisabled: {
    opacity: 0.65
  },
  exportBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.surface
  },
  listGap: {
    gap: 8
  },
  schoolCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 9
  },
  schoolCardPressed: {
    opacity: 0.92,
    borderColor: COLORS.primary
  },
  schoolCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  schoolIndexBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  schoolIndexText: {
    fontSize: 11.5,
    fontFamily: FONTS.extrabold,
    color: COLORS.primary
  },
  schoolCardName: {
    fontSize: 14.5,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  schoolCardMeta: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  schoolStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6
  },
  filterPillsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  filterPillActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary
  },
  filterPillText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  filterPillTextActive: {
    color: COLORS.primary
  },
  schoolNavHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10
  },
  backBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.primary
  },
  selectedSchoolBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    gap: 4
  },
  selectedSchoolTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  selectedSchoolTitle: {
    flex: 1,
    fontSize: 15.5,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  selectedSchoolMeta: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: COLORS.textSecondary
  },
  studentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 9
  },
  studentCardConfirmed: {
    backgroundColor: "#dcfce7",
    borderColor: "#86efac",
    borderWidth: 1.5
  },
  studentCardChanged: {
    backgroundColor: "#ffedd5",
    borderColor: "#fdba74",
    borderWidth: 1.5
  },
  studentCardReplaced: {
    backgroundColor: "#f3e8ff",
    borderColor: "#c084fc",
    borderWidth: 1.5
  },
  studentCardRejected: {
    backgroundColor: "#fee2e2",
    borderColor: "#fca5a5",
    borderWidth: 1.5
  },
  studentCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9
  },
  studentIndexBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center"
  },
  studentIndexText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  studentCardName: {
    fontSize: 14.5,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  studentSchoolSub: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: COLORS.textSecondary,
    marginTop: 1
  },
  diffBox: {
    backgroundColor: "rgba(255, 255, 255, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    borderRadius: 10,
    padding: 10,
    gap: 5
  },
  diffRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8
  },
  diffLabel: {
    width: 62,
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted
  },
  diffOriginal: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONTS.medium,
    color: COLORS.textSecondary
  },
  diffChanged: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.primaryDark
  },
  metaPillsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6
  },
  rejectReasonText: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: COLORS.dangerDark
  },
  docButtonsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    flex: 1
  },
  cardBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 2
  },
  rowActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  editRowBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary
  },
  editRowBtnText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.primary
  },
  deleteRowBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca"
  },
  deleteRowBtnText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.danger
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20
  },
  confirmCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  confirmIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#fef2f2",
    alignItems: "center",
    justifyContent: "center"
  },
  confirmTitle: {
    fontSize: 17,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  confirmMessage: {
    fontSize: 13.5,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 6
  },
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center"
  },
  confirmCancelText: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  confirmDeleteBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: COLORS.danger,
    alignItems: "center"
  },
  confirmDeleteText: {
    fontSize: 13.5,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  },
  docViewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: "#c7d2fe"
  },
  docViewBtnText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.primary
  },
  noDocText: {
    fontSize: 11.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: "center",
    gap: 6
  },
  emptyText: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    textAlign: "center"
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  previewCard: {
    width: "100%",
    maxWidth: 560,
    height: "80%",
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface
  },
  previewTitle: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  previewSub: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  previewCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  previewBody: {
    flex: 1,
    padding: 12,
    backgroundColor: "#0f172a",
    justifyContent: "center",
    alignItems: "center"
  },
  previewImage: {
    width: "100%",
    height: "100%"
  },
  previewFallback: {
    padding: 20,
    alignItems: "center",
    gap: 12
  },
  previewFallbackText: {
    fontSize: 13,
    fontFamily: FONTS.semiBold,
    color: "#e2e8f0",
    textAlign: "center",
    lineHeight: 20
  },
  categoryFilterWrap: {
    marginTop: -4,
    marginBottom: -4
  },
  categoryFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 2
  },
  categoryChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface
  },
  categoryChipGirl: {
    borderColor: "#fbcfe8",
    backgroundColor: "#fdf2f8"
  },
  categoryChipBoy: {
    borderColor: "#bfdbfe",
    backgroundColor: "#eff6ff"
  },
  categoryChipActiveAll: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary
  },
  categoryChipActiveGirl: {
    borderColor: "#be185d",
    backgroundColor: "#be185d"
  },
  categoryChipActiveBoy: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary
  },
  categoryChipText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  categoryChipTextGirl: {
    color: "#9d174d"
  },
  categoryChipTextBoy: {
    color: "#1d4ed8"
  },
  categoryChipTextActiveAll: {
    color: COLORS.surface
  },
  categoryChipTextActive: {
    color: COLORS.surface
  }
});
