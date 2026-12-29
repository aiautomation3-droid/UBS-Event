import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { EVENT_YEAR, getCategoryInfo } from "../../../shared/constants/categories.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";

export default function ReplaceStudentModal({
  visible,
  student,
  schoolId,
  onClose,
  onReplaced,
  replaceStudentMutation
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!replaceStudentMutation?.isPending) onClose();
      }}
    >
      {visible && student ? (
        <ReplaceStudentDialog
          key={`${student.uid}-${student.updatedAt || ""}`}
          student={student}
          schoolId={schoolId}
          onClose={onClose}
          onReplaced={onReplaced}
          replaceStudentMutation={replaceStudentMutation}
        />
      ) : null}
    </Modal>
  );
}

function ReplaceStudentDialog({
  student,
  schoolId,
  onClose,
  onReplaced,
  replaceStudentMutation
}) {
  const { showToast } = useToast();
  const [reason, setReason] = useState(student?.replacementReason || "");
  const [replaceName, setReplaceName] = useState("");
  const [replaceGender, setReplaceGender] = useState(
    student?.gender === "Boy" ? "Boy" : "Girl"
  );
  const [replaceYobText, setReplaceYobText] = useState(String(student?.yob || ""));
  const [aadhaarAsset, setAadhaarAsset] = useState(null);
  const [errorText, setErrorText] = useState("");

  const parsedYob = Number(replaceYobText);
  const categoryInfo = useMemo(
    () =>
      getCategoryInfo(
        replaceGender,
        Number.isFinite(parsedYob) ? parsedYob : 0,
        EVENT_YEAR
      ),
    [replaceGender, parsedYob]
  );

  const isSaving = Boolean(replaceStudentMutation?.isPending);

  async function handlePickAadhaar() {
    setErrorText("");
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/*", "application/pdf"],
        copyToCacheDirectory: true
      });
      if (result.canceled || !result.assets?.length) return;
      setAadhaarAsset(result.assets[0]);
    } catch (err) {
      setErrorText(err?.message || "Could not select Aadhaar file");
    }
  }

  async function handleTakeAadhaarPhoto() {
    setErrorText("");
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrorText("Camera permission is required to capture Aadhaar photo.");
          return;
        }
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.8
      });
      if (result.canceled || !result.assets?.length) return;
      setAadhaarAsset(result.assets[0]);
    } catch (err) {
      setErrorText(err?.message || "Could not capture Aadhaar photo");
    }
  }

  async function handleSubmit() {
    setErrorText("");
    const trimmedReason = reason.trim();
    const trimmedName = replaceName.trim();

    if (!trimmedReason) {
      setErrorText("Please enter or select a Replacement Reason.");
      return;
    }
    if (!trimmedName) {
      setErrorText("Please enter the Replacement Name.");
      return;
    }
    if (!Number.isInteger(parsedYob) || replaceYobText.trim().length !== 4) {
      setErrorText("Please enter a valid 4-digit Replacement YOB.");
      return;
    }
    if (!categoryInfo.valid) {
      setErrorText(
        `Replacement athlete age must be 7–15 yrs (YOB ${EVENT_YEAR - 15}–${EVENT_YEAR - 7}).`
      );
      return;
    }
    if (!aadhaarAsset) {
      setErrorText("Please upload the replacement athlete's Aadhaar Card.");
      return;
    }

    try {
      const res = await replaceStudentMutation.mutateAsync({
        uid: student.uid,
        schoolId,
        reason: trimmedReason,
        name: trimmedName,
        gender: replaceGender,
        yob: parsedYob,
        asset: aadhaarAsset
      });

      const verStatus = res?.verification?.status;
      if (verStatus === "matched") {
        showToast("Athlete replaced & Aadhaar verified ✓", "success");
      } else {
        showToast("Athlete replaced & confirmed ✓", "success");
      }
      onReplaced(res);
    } catch (err) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Could not replace athlete";
      setErrorText(msg);
      showToast(msg, "error");
    }
  }

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>Replace Athlete</Text>
            <EventIdChip studentId={student.studentId} />
          </View>
          <Pressable
            style={styles.closeBtn}
            onPress={onClose}
            disabled={isSaving}
            accessibilityLabel="Close Replace Athlete popup"
          >
            <Ionicons name="close" size={20} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.slotBanner}>
            <Text style={styles.slotLabel}>CURRENT ATHLETE ON THIS BIB</Text>
            <Text style={styles.slotValue}>
              {student.originalName || student.name} • {student.gender} • YOB{" "}
              {student.originalYob || student.yob}
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Replacement Reason *</Text>
            <TextInput
              style={styles.input}
              value={reason}
              onChangeText={(txt) => {
                setErrorText("");
                setReason(txt);
              }}
              placeholder="Enter replacement reason..."
              placeholderTextColor={COLORS.textMuted}
              editable={!isSaving}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Replacement Name *</Text>
            <TextInput
              style={styles.input}
              value={replaceName}
              onChangeText={(txt) => {
                setErrorText("");
                setReplaceName(txt);
              }}
              placeholder="Enter replacement student's full name"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="words"
              editable={!isSaving}
            />
          </View>

          <View style={styles.rowTwo}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Gender *</Text>
              <View style={styles.segmented}>
                {["Girl", "Boy"].map((g) => {
                  const active = replaceGender === g;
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
                      onPress={() => {
                        setErrorText("");
                        setReplaceGender(g);
                      }}
                      disabled={isSaving}
                    >
                      <Text style={[styles.segmentText, active && { color: "#ffffff" }]}>
                        {g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.field, { width: 148 }]}>
              <Text style={styles.label} numberOfLines={1}>
                Replacement YOB *
              </Text>
              <TextInput
                style={styles.input}
                value={replaceYobText}
                onChangeText={(txt) => {
                  setErrorText("");
                  setReplaceYobText(txt.replace(/[^0-9]/g, "").slice(0, 4));
                }}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="e.g. 2015"
                placeholderTextColor={COLORS.textMuted}
                editable={!isSaving}
              />
            </View>
          </View>

          {replaceYobText.length === 4 ? (
            <View style={styles.yobLabelRow}>
              <StatusBadge
                label={
                  categoryInfo.valid
                    ? `Eligible • ${categoryInfo.categoryLabel}`
                    : "Out of Range (7–15 yrs)"
                }
                tone={categoryInfo.valid ? "success" : "danger"}
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Replace Aadhaar *</Text>
            {aadhaarAsset ? (
              <View style={styles.fileCard}>
                <Ionicons name="document-text-outline" size={20} color={COLORS.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {aadhaarAsset.name || aadhaarAsset.fileName || "Aadhaar selected"}
                  </Text>
                  <Text style={styles.fileSub}>Ready to upload ✓</Text>
                </View>
                <Pressable
                  style={styles.changeBtn}
                  onPress={handlePickAadhaar}
                  disabled={isSaving}
                >
                  <Text style={styles.changeBtnText}>Change</Text>
                </Pressable>
                <Pressable
                  style={styles.removeBtn}
                  onPress={() => setAadhaarAsset(null)}
                  disabled={isSaving}
                >
                  <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.uploadRow}>
                <Pressable
                  style={[styles.uploadBtn, { flex: 1 }]}
                  onPress={handlePickAadhaar}
                  disabled={isSaving}
                >
                  <Ionicons name="cloud-upload-outline" size={18} color={COLORS.primary} />
                  <Text style={styles.uploadBtnText}>Upload Aadhaar</Text>
                </Pressable>
                <Pressable
                  style={styles.cameraBtn}
                  onPress={handleTakeAadhaarPhoto}
                  disabled={isSaving}
                  accessibilityLabel="Take photo of Replacement Aadhaar"
                >
                  <Ionicons name="camera-outline" size={18} color={COLORS.info} />
                  <Text style={styles.cameraBtnText}>Camera</Text>
                </Pressable>
              </View>
            )}
          </View>

          {errorText ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={COLORS.dangerDark} />
              <Text style={styles.errorText}>{errorText}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable style={styles.cancelBtn} onPress={onClose} disabled={isSaving}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={[styles.saveBtn, isSaving && { opacity: 0.65 }]}
            onPress={handleSubmit}
            disabled={isSaving}
          >
            {isSaving ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color="#ffffff" />
                <Text style={styles.saveText}>Saving...</Text>
              </View>
            ) : (
              <Text style={styles.saveText}>Save Replacement</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  card: {
    width: "100%",
    maxWidth: 460,
    maxHeight: "90%",
    backgroundColor: COLORS.bg,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    flexWrap: "wrap"
  },
  title: {
    fontSize: 16.5,
    fontFamily: FONTS.extrabold,
    color: COLORS.text
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  body: {
    padding: 16,
    gap: 14
  },
  slotBanner: {
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 10,
    padding: 10,
    gap: 2
  },
  slotLabel: {
    fontSize: 10,
    fontFamily: FONTS.extrabold,
    color: "#92400e",
    letterSpacing: 0.4
  },
  slotValue: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: "#78350f"
  },
  field: {
    gap: 6
  },
  label: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  yobLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    flexWrap: "wrap"
  },
  rowTwo: {
    flexDirection: "row",
    gap: 10
  },
  segmented: {
    flexDirection: "row",
    gap: 8
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: "center"
  },
  segmentText: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  uploadRow: {
    flexDirection: "row",
    gap: 8
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft
  },
  uploadBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.primary
  },
  cameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#bae6fd",
    backgroundColor: COLORS.infoSoft
  },
  cameraBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.info
  },
  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    padding: 10
  },
  fileName: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  fileSub: {
    fontSize: 11,
    fontFamily: FONTS.semiBold,
    color: COLORS.success
  },
  changeBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.primarySoft
  },
  changeBtnText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.primary
  },
  removeBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.dangerSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 10,
    padding: 10
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.dangerDark
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  cancelText: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: "#d97706",
    alignItems: "center",
    justifyContent: "center"
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  saveText: {
    fontSize: 13.5,
    fontFamily: FONTS.extrabold,
    color: "#ffffff"
  }
});
