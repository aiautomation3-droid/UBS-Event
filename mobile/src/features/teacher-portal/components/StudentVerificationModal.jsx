import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import {
  EVENT_YEAR,
  generateStudentId,
  getCategoryInfo
} from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { classifyNameChange } from "../../../shared/utils/levenshtein.js";
import { fetchTeacherStudentDocument } from "../api/teacherApi.js";
import ReplaceStudentModal from "./ReplaceStudentModal.jsx";

const INITIAL_YOB = "2014";

export default function StudentVerificationModal({
  visible,
  student,
  schoolId,
  defaultGender = "Girl",
  defaultYob = INITIAL_YOB,
  onClose,
  createWalkInMutation,
  updateStudentMutation,
  uploadDocMutation,
  deleteDocMutation,
  replaceStudentMutation
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <StudentVerificationContent
          key={student?.uid || `walkin-${defaultGender}-${defaultYob}`}
          student={student}
          schoolId={schoolId}
          defaultGender={defaultGender}
          defaultYob={defaultYob}
          onClose={onClose}
          createWalkInMutation={createWalkInMutation}
          updateStudentMutation={updateStudentMutation}
          uploadDocMutation={uploadDocMutation}
          deleteDocMutation={deleteDocMutation}
          replaceStudentMutation={replaceStudentMutation}
        />
      ) : null}
    </Modal>
  );
}

function StudentVerificationContent({
  student,
  schoolId,
  defaultGender,
  defaultYob,
  onClose,
  createWalkInMutation,
  updateStudentMutation,
  uploadDocMutation,
  deleteDocMutation,
  replaceStudentMutation
}) {
  const { showToast } = useToast();
  const isEdit = Boolean(student);

  const [name, setName] = useState(student?.name || "");
  const [gender, setGender] = useState(student?.gender || defaultGender || "Girl");
  const [yobText, setYobText] = useState(
    String(student?.yob || defaultYob || INITIAL_YOB)
  );
  const [status, setStatus] = useState(
    student?.status === "rejected" ? "rejected" : "confirmed"
  );
  const [rejectNotes, setRejectNotes] = useState(student?.rejectNotes || "");
  const [uploadingDoc, setUploadingDoc] = useState(null);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [replaceModalVisible, setReplaceModalVisible] = useState(false);
  const [formError, setFormError] = useState("");
  const [docsState, setDocsState] = useState({
    aadhaar: student?.documents?.aadhaar || null,
    idCard: student?.documents?.idCard || null
  });

  const aadhaarDoc = docsState.aadhaar;
  const idCardDoc = docsState.idCard;
  const uploadedDocs = [aadhaarDoc, idCardDoc].filter(Boolean);
  const hasAnyDoc = uploadedDocs.length > 0;
  const invalidDoc = uploadedDocs.find((d) => d.verification?.status !== "matched");
  const hasMatchedDoc = uploadedDocs.some((d) => d.verification?.status === "matched");
  const nameEditedInModal =
    isEdit && name.trim().toLowerCase() !== String(student?.name || "").trim().toLowerCase();

  function reportError(msg) {
    setFormError(msg);
    showToast(msg, "error");
  }

  const parsedYob = Number(yobText);
  const categoryInfo = useMemo(
    () => getCategoryInfo(gender, Number.isFinite(parsedYob) ? parsedYob : 0, EVENT_YEAR),
    [gender, parsedYob]
  );

  const projectedBib = useMemo(() => {
    if (student?.studentId) return student.studentId;
    if (!categoryInfo.valid) return "OUT-OF-AGE";
    return `${generateStudentId(gender, parsedYob, 1, EVENT_YEAR).slice(0, 3)}**`;
  }, [categoryInfo.valid, student, gender, parsedYob]);

  const nameCheck = useMemo(() => {
    if (!student) return { severity: "none", similarity: 100 };
    return classifyNameChange(student.originalName || student.name, name);
  }, [student, name]);

  const isBusy =
    createWalkInMutation.isPending ||
    updateStudentMutation.isPending ||
    uploadDocMutation.isPending ||
    deleteDocMutation.isPending ||
    Boolean(replaceStudentMutation?.isPending);

  async function uploadAsset(docType, asset) {
    setFormError("");
    setUploadingDoc(docType);
    const res = await uploadDocMutation.mutateAsync({
      uid: student.uid,
      schoolId,
      docType,
      asset,
      candidateName: name.trim()
    });
    if (res?.student?.documents) {
      setDocsState({
        aadhaar: res.student.documents.aadhaar || null,
        idCard: res.student.documents.idCard || null
      });
    }
    if (res?.autoUpdated?.newYob) {
      setYobText(String(res.autoUpdated.newYob));
    }

    const docLabel = docType === "aadhaar" ? "Aadhaar" : "School ID";
    const docVerification =
      res?.verification || res?.student?.documents?.[docType]?.verification || null;

    if (docVerification && docVerification.status !== "matched") {
      reportError(
        docVerification.mismatchReason ||
          `${docLabel} name does not match this student. Please upload a clear ${docLabel} belonging to this student.`
      );
      showToast(`${docLabel} mismatch detected`, "danger");
      return;
    }

    showToast(`${docLabel} uploaded & matched ✓`, "success");
  }

  async function handlePickDocument(docType) {
    if (!student) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/*", "application/pdf"],
        copyToCacheDirectory: true
      });
      if (result.canceled || !result.assets?.length) return;
      await uploadAsset(docType, result.assets[0]);
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Document upload failed";
      reportError(msg);
    } finally {
      setUploadingDoc(null);
    }
  }

  async function handleTakePhoto(docType) {
    if (!student) return;
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          reportError("Camera permission is required to capture a photo.");
          return;
        }
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.8
      });
      if (result.canceled || !result.assets?.length) return;
      await uploadAsset(docType, result.assets[0]);
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Could not capture photo";
      reportError(msg);
    } finally {
      setUploadingDoc(null);
    }
  }

  async function handleRemoveDocument(docType) {
    if (!student) return;
    try {
      setFormError("");
      setUploadingDoc(docType);
      const res = await deleteDocMutation.mutateAsync({
        uid: student.uid,
        docType,
        schoolId
      });
      if (res?.student?.documents) {
        setDocsState({
          aadhaar: res.student.documents.aadhaar || null,
          idCard: res.student.documents.idCard || null
        });
      } else {
        setDocsState((prev) => ({ ...prev, [docType]: null }));
      }
      showToast(`${docType === "aadhaar" ? "Aadhaar" : "School ID"} removed.`, "info");
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to remove document";
      reportError(msg);
    } finally {
      setUploadingDoc(null);
    }
  }

  function closePreview() {
    if (previewDoc?.revokeOnClose && previewDoc?.uri && typeof URL !== "undefined") {
      URL.revokeObjectURL(previewDoc.uri);
    }
    setPreviewDoc(null);
  }

  async function handleViewDocument(docType) {
    if (!student) return;
    const docMeta = docsState[docType];
    if (!docMeta) return;
    const title = docType === "aadhaar" ? "Aadhaar Card" : "School ID Card";
    try {
      setFormError("");
      setViewingDoc(docType);
      const fetched = await fetchTeacherStudentDocument(student.uid, docType, schoolId);
      setPreviewDoc({
        title,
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
      reportError(msg);
    } finally {
      setViewingDoc(null);
    }
  }

  async function handleSave() {
    setFormError("");
    const trimmedName = name.trim();
    if (!trimmedName) {
      reportError("Please enter athlete full name.");
      return;
    }
    if (!Number.isInteger(parsedYob) || parsedYob < 2005 || parsedYob >= EVENT_YEAR) {
      reportError("Please enter a valid 4-digit Year of Birth (e.g. 2014).");
      return;
    }

    try {
      if (!isEdit) {
        if (!categoryInfo.valid) {
          reportError(`Walk-in athlete must be aged 7–15 years (YOB ${EVENT_YEAR - 15}–${EVENT_YEAR - 7}).`);
          return;
        }
        await createWalkInMutation.mutateAsync({
          ...(schoolId ? { schoolId } : {}),
          name: trimmedName,
          gender,
          yob: parsedYob
        });
        showToast("Walk-in athlete registered.", "success");
        onClose();
        return;
      }

      if (status === "confirmed" && !categoryInfo.valid) {
        reportError("Age outside 7–15 yrs. Fix YOB or choose Reject.");
        return;
      }

      if (status === "confirmed" && !hasAnyDoc) {
        reportError("Please upload either Aadhaar Card or School ID Card before confirming.");
        return;
      }

      const nameChangedInModal =
        trimmedName.toLowerCase() !== String(student.name || "").trim().toLowerCase();
      const nameChangedFromOriginal =
        trimmedName.toLowerCase() !==
        String(student.originalName || student.name || "").trim().toLowerCase();

      if (
        status === "confirmed" &&
        !hasMatchedDoc &&
        !nameChangedInModal &&
        !nameChangedFromOriginal
      ) {
        reportError(
          invalidDoc?.verification?.mismatchReason ||
            "Uploaded document does not match student details. Re-upload a clear matching Aadhaar Card or School ID Card before confirming."
        );
        return;
      }

      const payload = {
        name: trimmedName,
        gender,
        yob: parsedYob,
        status,
        attendance: "Present",
        ...(status === "rejected"
          ? {
              rejectReason: rejectNotes.trim() || "Rejected by teacher",
              rejectNotes: rejectNotes.trim()
            }
          : {})
      };

      await updateStudentMutation.mutateAsync({
        uid: student.uid,
        payload,
        schoolId
      });
      showToast("Athlete verification saved.", "success");
      onClose();
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Could not save athlete details";
      reportError(msg);
    }
  }

  return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {isEdit ? "Verify Athlete" : "Add Walk-in Athlete"}
            </Text>
          </View>
          <EventIdChip studentId={projectedBib} />
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
          <View
            style={[
              styles.categoryBanner,
              categoryInfo.valid ? styles.categoryBannerValid : styles.categoryBannerInvalid
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerLabel}>ASSIGNED CATEGORY</Text>
              <Text
                style={[
                  styles.bannerValue,
                  !categoryInfo.valid && { color: COLORS.danger }
                ]}
              >
                {categoryInfo.categoryLabel}
              </Text>
            </View>
            <StatusBadge
              label={categoryInfo.valid ? "Eligible" : "Out of Range"}
              tone={categoryInfo.valid ? "success" : "danger"}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Athlete Full Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(val) => {
                setFormError("");
                setName(val);
              }}
              placeholder="Enter athlete full name"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="words"
            />
            {isEdit && nameCheck.severity === "minor" && (
              <View style={[styles.warnBox, { backgroundColor: COLORS.infoSoft }]}>
                <Text style={[styles.warnText, { color: COLORS.info }]}>
                  Minor spelling edit ({nameCheck.similarity}% match with original &ldquo;{student.originalName}&rdquo;).
                </Text>
              </View>
            )}
            {isEdit && nameCheck.severity === "major" && (
              <View style={[styles.warnBox, { backgroundColor: COLORS.dangerSoft }]}>
                <Text style={[styles.warnText, { color: COLORS.danger }]}>
                  Major name change ({nameCheck.similarity}% match). Admin review alert will trigger.
                </Text>
              </View>
            )}
          </View>

          <View style={styles.rowTwo}>
            <View style={[styles.section, { flex: 1 }]}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.segmented}>
                {["Girl", "Boy"].map((g) => {
                  const active = gender === g;
                  return (
                    <Pressable
                      key={g}
                      style={[
                        styles.segmentBtn,
                        active && {
                          backgroundColor: g === "Girl" ? "#ec4899" : "#2563eb",
                          borderColor: g === "Girl" ? "#ec4899" : "#2563eb"
                        }
                      ]}
                      onPress={() => setGender(g)}
                    >
                      <Text style={[styles.segmentText, active && { color: "#ffffff" }]}>{g}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, { width: 120 }]}>
              <Text style={styles.label}>Year of Birth</Text>
              <TextInput
                style={styles.input}
                value={yobText}
                onChangeText={(txt) => setYobText(txt.replace(/[^0-9]/g, "").slice(0, 4))}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="2014"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
          </View>

          {isEdit && (
            <>
              <View style={styles.section}>
                <View style={styles.docSectionHeader}>
                  <Text style={styles.label}>Verification Documents *</Text>
                  <StatusBadge
                    label={
                      !hasAnyDoc
                        ? "Upload Any 1 Required"
                        : nameEditedInModal
                          ? "Save to Re-verify Name"
                          : invalidDoc || !hasMatchedDoc
                            ? "Name Mismatch • Fix Doc"
                            : "Verified & Ready ✓"
                    }
                    tone={
                      !hasAnyDoc || (!nameEditedInModal && (invalidDoc || !hasMatchedDoc))
                        ? "danger"
                        : nameEditedInModal
                          ? "info"
                          : "success"
                    }
                  />
                </View>
                <Text style={styles.docPrivacyNote}>
                  AES-256 encrypted • Private to school & admin
                </Text>
                <DocRow
                  title="Aadhaar Card"
                  doc={aadhaarDoc}
                  nameEditedInModal={nameEditedInModal}
                  editedName={name.trim()}
                  busy={uploadingDoc === "aadhaar"}
                  viewing={viewingDoc === "aadhaar"}
                  onView={() => handleViewDocument("aadhaar")}
                  onUpload={() => handlePickDocument("aadhaar")}
                  onCamera={() => handleTakePhoto("aadhaar")}
                  onRemove={() => handleRemoveDocument("aadhaar")}
                />
                <DocRow
                  title="School ID Card"
                  doc={idCardDoc}
                  nameEditedInModal={nameEditedInModal}
                  editedName={name.trim()}
                  busy={uploadingDoc === "idCard"}
                  viewing={viewingDoc === "idCard"}
                  onView={() => handleViewDocument("idCard")}
                  onUpload={() => handlePickDocument("idCard")}
                  onCamera={() => handleTakePhoto("idCard")}
                  onRemove={() => handleRemoveDocument("idCard")}
                />
              </View>

              <View style={styles.section}>
                <Text style={styles.label}>Verification Outcome</Text>
                <View style={styles.statusRow}>
                  <StatusChoice
                    label="Confirm"
                    icon="checkmark-circle"
                    active={status === "confirmed"}
                    color="#059669"
                    soft="#f0fdf4"
                    activeSoft="#dcfce7"
                    softBorder="#bbf7d0"
                    onPress={() => {
                      setFormError("");
                      setStatus("confirmed");
                    }}
                  />
                  <StatusChoice
                    label="Reject"
                    icon="close-circle"
                    active={status === "rejected"}
                    color="#dc2626"
                    soft="#fef2f2"
                    activeSoft="#fee2e2"
                    softBorder="#fecaca"
                    onPress={() => {
                      setFormError("");
                      setStatus("rejected");
                    }}
                  />
                  <StatusChoice
                    label="Replace"
                    icon="swap-horizontal"
                    active={Boolean(student?.isReplaced)}
                    color="#d97706"
                    soft="#fffbeb"
                    activeSoft="#fef3c7"
                    softBorder="#fde68a"
                    onPress={() => {
                      setFormError("");
                      setReplaceModalVisible(true);
                    }}
                  />
                </View>

                {student?.isReplaced && student?.replacementReason ? (
                  <View style={[styles.warnBox, { backgroundColor: "#fffbeb" }]}>
                    <Text style={[styles.warnText, { color: "#92400e" }]}>
                      Replaced ({student.replacementReason}). Tap Replace to update again.
                    </Text>
                  </View>
                ) : null}

                {status === "rejected" && (
                  <View style={styles.reasonBox}>
                    <Text style={styles.reasonTitle}>Rejection Note (Optional)</Text>
                    <TextInput
                      style={styles.input}
                      value={rejectNotes}
                      onChangeText={setRejectNotes}
                      placeholder="Optional rejection note for Admin..."
                      placeholderTextColor={COLORS.textMuted}
                    />
                  </View>
                )}
              </View>
            </>
          )}
        </ScrollView>

        {formError ? (
          <View style={styles.formErrorBanner}>
            <Ionicons name="alert-circle" size={18} color={COLORS.dangerDark} />
            <Text style={styles.formErrorText}>{formError}</Text>
          </View>
        ) : null}

        <View style={styles.footer}>
          <Pressable style={styles.cancelBtn} onPress={onClose} disabled={isBusy}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={[styles.saveBtn, isBusy && { opacity: 0.65 }]}
            onPress={handleSave}
            disabled={isBusy}
          >
            {isBusy ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.saveBtnText}>
                {isEdit ? "Save Verification" : "Register Walk-in"}
              </Text>
            )}
          </Pressable>
        </View>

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
                  <Text style={styles.previewTitle}>{previewDoc?.title}</Text>
                  <Text style={styles.previewSub} numberOfLines={1}>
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

        <ReplaceStudentModal
          visible={replaceModalVisible}
          student={student}
          schoolId={schoolId}
          onClose={() => setReplaceModalVisible(false)}
          onReplaced={() => {
            setReplaceModalVisible(false);
            onClose();
          }}
          replaceStudentMutation={replaceStudentMutation}
        />
      </SafeAreaView>
  );
}

function DocRow({
  title,
  doc,
  nameEditedInModal,
  editedName,
  busy,
  viewing,
  onView,
  onUpload,
  onCamera,
  onRemove
}) {
  const verStatus = doc?.verification?.status;
  const pendingReverify = Boolean(doc && nameEditedInModal);
  const badgeLabel = pendingReverify
    ? "Re-verify on Save"
    : verStatus === "matched"
      ? "Matched ✓"
      : verStatus === "mismatch"
        ? "Name Mismatch"
        : verStatus === "unreadable"
          ? "Unreadable Photo"
          : doc
            ? "Needs Re-verify"
            : null;
  const badgeTone = pendingReverify
    ? "info"
    : verStatus === "matched"
      ? "success"
      : "danger";

  return (
    <View
      style={[
        styles.docRow,
        doc && verStatus !== "matched" && !pendingReverify && styles.docRowError
      ]}
    >
      <View style={{ flex: 1 }}>
        <View style={styles.docTitleRow}>
          <Text style={styles.docTitle}>{title}</Text>
          {badgeLabel ? <StatusBadge label={badgeLabel} tone={badgeTone} /> : null}
        </View>
        {doc ? (
          <Text style={styles.docSub} numberOfLines={1}>
            {doc.fileName || "Uploaded ✓"}
          </Text>
        ) : null}
        {pendingReverify ? (
          <Text style={[styles.docSub, { color: COLORS.info }]}>
            Click Save Verification to match against &ldquo;{editedName}&rdquo;.
          </Text>
        ) : doc?.verification?.status && doc.verification.status !== "matched" && doc.verification.mismatchReason ? (
          <Text style={styles.docErrorText}>{doc.verification.mismatchReason}</Text>
        ) : null}
        {doc ? (
          <Pressable
            style={styles.docViewBtn}
            onPress={onView}
            disabled={viewing}
            accessibilityLabel={`View uploaded ${title}`}
          >
            {viewing ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Ionicons name="eye-outline" size={14} color={COLORS.primary} />
            )}
            <Text style={styles.docViewBtnText}>
              {viewing ? "Loading..." : "View Document"}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={COLORS.primary} />
      ) : (
        <View style={styles.docActions}>
          <Pressable
            style={styles.docIconBtn}
            onPress={onUpload}
            accessibilityLabel={`Upload ${title}`}
          >
            <Ionicons name="cloud-upload-outline" size={18} color={COLORS.primary} />
          </Pressable>
          <Pressable
            style={styles.docCameraBtn}
            onPress={onCamera}
            accessibilityLabel={`Take photo of ${title}`}
          >
            <Ionicons name="camera-outline" size={18} color={COLORS.info} />
          </Pressable>
          {doc && (
            <Pressable
              style={styles.docRemoveBtn}
              onPress={onRemove}
              accessibilityLabel={`Remove ${title}`}
            >
              <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

function StatusChoice({ label, icon, active, color, soft, activeSoft, softBorder, onPress }) {
  return (
    <Pressable
      style={[
        styles.statusChoice,
        {
          backgroundColor: active ? activeSoft : soft,
          borderColor: active ? color : softBorder,
          borderWidth: active ? 2 : 1.5
        }
      ]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[styles.statusChoiceText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  scrollBody: {
    padding: 16,
    gap: 16
  },
  categoryBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1
  },
  categoryBannerValid: {
    backgroundColor: COLORS.primarySoft,
    borderColor: "#c7d2fe"
  },
  categoryBannerInvalid: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: "#fecaca"
  },
  bannerLabel: {
    fontSize: 10,
    fontFamily: FONTS.extrabold,
    letterSpacing: 0.6,
    color: COLORS.textSecondary
  },
  bannerValue: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.primaryDark,
    marginTop: 2
  },
  section: {
    gap: 8
  },
  label: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  warnBox: {
    padding: 10,
    borderRadius: 10
  },
  warnText: {
    fontSize: 12,
    fontFamily: FONTS.semibold
  },
  rowTwo: {
    flexDirection: "row",
    gap: 12
  },
  segmented: {
    flexDirection: "row",
    gap: 8
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: "center"
  },
  segmentText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  docSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap"
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12
  },
  docRowError: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerSoft
  },
  docPrivacyNote: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    marginTop: -2,
    marginBottom: 4
  },
  docTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  },
  docTitle: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  docSub: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textSecondary,
    marginTop: 2
  },
  docErrorText: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: COLORS.danger,
    marginTop: 4,
    lineHeight: 16
  },
  docActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  docIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  docCameraBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.infoSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  docRemoveBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.dangerSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  statusRow: {
    flexDirection: "row",
    gap: 8
  },
  statusChoice: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface
  },
  statusChoiceText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  reasonBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 10
  },
  reasonTitle: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  formErrorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderTopWidth: 1,
    borderTopColor: "#fecaca",
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  formErrorText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.dangerDark
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  cancelBtnText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  saveBtnText: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  },
  docViewBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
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
