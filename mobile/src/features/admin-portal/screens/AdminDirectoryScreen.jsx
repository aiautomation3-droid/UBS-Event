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
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import {
  downloadConfirmedRejectedExcel,
  fetchAdminStudentDocument,
  listAdminDirectory,
  listAllAdminSchoolStudents
} from "../api/adminApi.js";
import { useAdminOverview, useAdminSchools } from "../hooks/useAdminOverview.js";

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

function hasStudentChanges(item) {
  const nameChanged = Boolean(item?.originalName && item.originalName !== item.name);
  const yobChanged = Boolean(item?.originalYob && item.originalYob !== item.yob);
  const bibChanged = Boolean(item?.originalStudentId && item.originalStudentId !== item.studentId);
  return nameChanged || yobChanged || bibChanged;
}

export default function AdminDirectoryScreen() {
  const { showToast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [schoolSearchText, setSchoolSearchText] = useState("");
  const [schoolStudentFilter, setSchoolStudentFilter] = useState("all");
  const [loadingDocKey, setLoadingDocKey] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  const overviewQuery = useAdminOverview();
  const { schoolsQuery } = useAdminSchools({});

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

  const globalStudentSearchQuery = useQuery({
    queryKey: ["admin", "students", "quick-search", debouncedSearch],
    queryFn: () =>
      listAdminDirectory({
        page: 1,
        limit: 40,
        search: debouncedSearch
      }),
    enabled: !selectedSchool && debouncedSearch.length > 0
  });

  const schoolStudentsQuery = useQuery({
    queryKey: ["admin", "school-students", selectedSchool?.id],
    queryFn: () => listAllAdminSchoolStudents(selectedSchool.id),
    enabled: Boolean(selectedSchool?.id)
  });

  const overview = overviewQuery.data || {
    totalStudents: 0,
    confirmed: 0,
    rejected: 0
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

  const sortedSchoolStudents = useMemo(() => {
    const q = schoolSearchText.trim().toLowerCase();
    return allSchoolStudents.filter((st) => {
      if (schoolStudentFilter === "changed" && !hasStudentChanges(st)) {
        return false;
      }
      if (!q) return true;
      return [st?.name, st?.originalName, st?.studentId, st?.originalStudentId, st?.uid, String(st?.yob || "")]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [allSchoolStudents, schoolSearchText, schoolStudentFilter]);

  const globalSearchResults = useMemo(
    () => [...(globalStudentSearchQuery.data?.students || [])].sort(sortByNameAsc),
    [globalStudentSearchQuery.data]
  );

  const refreshing = selectedSchool
    ? schoolStudentsQuery.isFetching && !schoolStudentsQuery.isLoading
    : (overviewQuery.isFetching || schoolsQuery.isFetching) &&
      !overviewQuery.isLoading &&
      !schoolsQuery.isLoading;

  async function handleExportExcel() {
    if (Platform.OS !== "web") {
      showToast("Excel export download is supported in mobile web browser.", "info");
      return;
    }

    setIsExporting(true);
    try {
      const { blob, fileName } = await downloadConfirmedRejectedExcel();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast("Export downloaded (Confirmed, Changed & Rejected).", "success");
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        "Could not download Excel file";
      showToast(msg, "error");
    } finally {
      setIsExporting(false);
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
    setSchoolStudentFilter("all");
    setSelectedSchool(school);
  }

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
              if (selectedSchool) {
                schoolStudentsQuery.refetch();
              }
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              Total Athletes
            </Text>
            <Text style={[styles.kpiValue, { color: COLORS.text }]}>
              {overview.totalStudents}
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              Confirmed
            </Text>
            <Text style={[styles.kpiValue, { color: COLORS.success }]}>
              {overview.confirmed}
            </Text>
          </View>
        </View>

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

              <Pressable
                style={({ pressed }) => [
                  styles.exportBtn,
                  pressed && styles.exportBtnPressed,
                  isExporting && styles.exportBtnDisabled
                ]}
                onPress={handleExportExcel}
                disabled={isExporting}
              >
                {isExporting ? (
                  <ActivityIndicator size="small" color={COLORS.surface} />
                ) : (
                  <Ionicons name="download-outline" size={15} color={COLORS.surface} />
                )}
                <Text style={styles.exportBtnText}>
                  {isExporting ? "Exporting..." : "Export Excel"}
                </Text>
              </Pressable>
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
                {changedInSchoolCount > 0 ? ` • ${changedInSchoolCount} Changed` : ""} (A–Z)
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

            {changedInSchoolCount > 0 ? (
              <View style={styles.filterPillsRow}>
                <Pressable
                  style={[
                    styles.filterPill,
                    schoolStudentFilter === "all" && styles.filterPillActive
                  ]}
                  onPress={() => setSchoolStudentFilter("all")}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      schoolStudentFilter === "all" && styles.filterPillTextActive
                    ]}
                  >
                    All ({allSchoolStudents.length})
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.filterPill,
                    schoolStudentFilter === "changed" && styles.filterPillActive
                  ]}
                  onPress={() => setSchoolStudentFilter("changed")}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      schoolStudentFilter === "changed" && styles.filterPillTextActive
                    ]}
                  >
                    Changed ({changedInSchoolCount})
                  </Text>
                </Pressable>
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
                <Pressable
                  style={({ pressed }) => [
                    styles.exportBtn,
                    pressed && styles.exportBtnPressed,
                    isExporting && styles.exportBtnDisabled
                  ]}
                  onPress={handleExportExcel}
                  disabled={isExporting}
                >
                  {isExporting ? (
                    <ActivityIndicator size="small" color={COLORS.surface} />
                  ) : (
                    <Ionicons name="download-outline" size={15} color={COLORS.surface} />
                  )}
                  <Text style={styles.exportBtnText}>
                    {isExporting ? "Exporting..." : "Export Excel"}
                  </Text>
                </Pressable>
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
    </>
  );
}

function AdminStudentDetailCard({
  item,
  index,
  showSchool = false,
  loadingDocKey,
  onViewDoc
}) {
  const hasNameChange = Boolean(item.originalName && item.originalName !== item.name);
  const hasYobChange = Boolean(item.originalYob && item.originalYob !== item.yob);
  const hasBibChange = Boolean(item.originalStudentId && item.originalStudentId !== item.studentId);
  const anyChange = hasNameChange || hasYobChange || hasBibChange;
  const confMeta = getConfirmationMeta(item.status);
  const aadhaarDoc = item.documents?.aadhaar;
  const idCardDoc = item.documents?.idCard;
  const isLoadingAadhaar = loadingDocKey === `${item.uid}:aadhaar`;
  const isLoadingIdCard = loadingDocKey === `${item.uid}:idCard`;

  const cardToneStyle =
    item.status === "rejected"
      ? styles.studentCardRejected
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

      {anyChange ? (
        <View style={styles.diffBox}>
          {hasNameChange ? (
            <>
              <View style={styles.diffRow}>
                <Text style={styles.diffLabel}>Original</Text>
                <Text style={styles.diffOriginal}>{item.originalName}</Text>
              </View>
              <View style={styles.diffRow}>
                <Text style={styles.diffLabel}>Changed</Text>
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
        {anyChange ? <StatusBadge label="Changed" tone="warning" /> : null}
      </View>

      {item.status === "rejected" && item.rejectReason ? (
        <Text style={styles.rejectReasonText}>
          Rejected Reason: {item.rejectReason}
          {item.rejectNotes ? ` — ${item.rejectNotes}` : ""}
        </Text>
      ) : null}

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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 14, paddingBottom: 32, gap: 16 },
  kpiRow: {
    flexDirection: "row",
    gap: 8
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    paddingHorizontal: 10
  },
  kpiLabel: {
    fontSize: 10.5,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
    textTransform: "uppercase"
  },
  kpiValue: {
    fontSize: 22,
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
    gap: 10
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
    gap: 8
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
  }
});
