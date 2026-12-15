import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBadge from "../../../shared/components/StatusBadge.jsx";
import { useToast } from "../../../shared/components/ToastContext.jsx";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";

function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BulkUploadStudentsModal({
  visible,
  initialSchoolId = null,
  onClose,
  bulkImportMutation
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <BulkUploadForm
          initialSchoolId={initialSchoolId}
          onClose={onClose}
          bulkImportMutation={bulkImportMutation}
        />
      ) : null}
    </Modal>
  );
}

function BulkUploadForm({
  initialSchoolId,
  onClose,
  bulkImportMutation
}) {
  const { showToast } = useToast();
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);

  async function handlePickSpreadsheet() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "text/csv",
          "application/csv",
          "application/vnd.ms-excel",
          "*/*"
        ],
        copyToCacheDirectory: true
      });
      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const fileName = String(asset.name || asset.fileName || "").trim();
      const lower = fileName.toLowerCase();

      if (lower.endsWith(".xls")) {
        showToast(
          "Old .xls files are not supported. Please save your Excel file as .xlsx or .csv.",
          "error"
        );
        return;
      }
      if (!lower.endsWith(".xlsx") && !lower.endsWith(".csv")) {
        showToast("Please select an Excel (.xlsx) or CSV (.csv) file.", "error");
        return;
      }

      setSelectedAsset({ ...asset, name: fileName });
      setUploadResult(null);
    } catch (err) {
      showToast(err?.message || "Could not pick spreadsheet file", "error");
    }
  }

  async function handleUpload() {
    if (!selectedAsset) {
      showToast("Please select an Excel (.xlsx) or CSV (.csv) file first.", "error");
      return;
    }

    try {
      const summary = await bulkImportMutation.mutateAsync({
        asset: selectedAsset,
        schoolId: initialSchoolId || ""
      });
      setUploadResult(summary);
      if (summary.addedCount > 0) {
        showToast(`${summary.addedCount} new students added!`, "success");
      } else {
        showToast("No new students were added. Check skipped rows below.", "info");
      }
    } catch (err) {
      showToast(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          "Bulk student upload failed",
        "error"
      );
    }
  }

  const isUploading = bulkImportMutation.isPending;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bulk Upload Students</Text>
        <Pressable
          style={styles.closeBtn}
          onPress={onClose}
          disabled={isUploading}
        >
          <Ionicons name="close" size={22} color={COLORS.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.field}>
          <Text style={styles.label}>Select Spreadsheet File (.xlsx or .csv)</Text>
          {selectedAsset ? (
            <View style={styles.fileCard}>
              <View style={styles.fileIconWrap}>
                <Ionicons name="grid-outline" size={20} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {selectedAsset.name}
                </Text>
                <Text style={styles.fileMeta}>
                  {formatBytes(selectedAsset.size) || "Ready to upload"}
                </Text>
              </View>
              <Pressable
                style={styles.changeFileBtn}
                onPress={handlePickSpreadsheet}
                disabled={isUploading}
              >
                <Text style={styles.changeFileText}>Change</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.dropzone, pressed && styles.dropzonePressed]}
              onPress={handlePickSpreadsheet}
              disabled={isUploading}
            >
              <Ionicons name="cloud-upload-outline" size={28} color={COLORS.primary} />
              <Text style={styles.dropzoneTitle}>Tap to Choose Excel (.xlsx) or CSV</Text>
              <Text style={styles.dropzoneSub}>Supports up to 10 MB spreadsheet files</Text>
            </Pressable>
          )}
        </View>

        {uploadResult ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Import Summary</Text>
            <View style={styles.resultBadges}>
              <StatusBadge label={`✓ ${uploadResult.addedCount} Added`} tone="success" />
              {uploadResult.skippedCount > 0 ? (
                <StatusBadge label={`${uploadResult.skippedCount} Skipped`} tone="warning" />
              ) : null}
              {uploadResult.createdSchoolsCount > 0 ? (
                <StatusBadge
                  label={`${uploadResult.createdSchoolsCount} New Schools`}
                  tone="info"
                />
              ) : null}
            </View>

            {uploadResult.skippedRows?.length > 0 ? (
              <View style={styles.skippedBox}>
                <Text style={styles.skippedHeader}>Skipped / Invalid Rows:</Text>
                {uploadResult.skippedRows.map((row, idx) => (
                  <Text key={`${row.rowNumber}-${idx}`} style={styles.skippedLine}>
                    • Row {row.rowNumber} ({row.bibNo} • {row.name}): {row.reason}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={styles.cancelBtn}
          onPress={onClose}
          disabled={isUploading}
        >
          <Text style={styles.cancelText}>{uploadResult ? "Done" : "Cancel"}</Text>
        </Pressable>
        <Pressable
          style={[
            styles.saveBtn,
            (!selectedAsset || isUploading) && { opacity: 0.6 }
          ]}
          onPress={handleUpload}
          disabled={!selectedAsset || isUploading}
        >
          {isUploading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#ffffff" size="small" />
              <Text style={styles.saveText}>Uploading & Adding...</Text>
            </View>
          ) : (
            <Text style={styles.saveText}>
              {uploadResult ? "Re-Upload File" : "Upload & Add Students"}
            </Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  headerTitle: { fontSize: 17, fontFamily: FONTS.extrabold, color: COLORS.text },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  body: { padding: 16, gap: 14 },
  field: { gap: 6 },
  label: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary,
    textTransform: "uppercase"
  },
  dropzone: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.primary,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    paddingVertical: 26,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 6
  },
  dropzonePressed: { backgroundColor: COLORS.primarySoft },
  dropzoneTitle: { fontSize: 14, fontFamily: FONTS.bold, color: COLORS.text, marginTop: 4 },
  dropzoneSub: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.textMuted },
  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    padding: 12
  },
  fileIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  fileName: { fontSize: 13.5, fontFamily: FONTS.bold, color: COLORS.text },
  fileMeta: { fontSize: 11.5, fontFamily: FONTS.regular, color: COLORS.textSecondary, marginTop: 2 },
  changeFileBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.primarySoft
  },
  changeFileText: { fontSize: 12, fontFamily: FONTS.bold, color: COLORS.primary },
  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 13,
    gap: 10
  },
  resultTitle: { fontSize: 13.5, fontFamily: FONTS.extrabold, color: COLORS.text },
  resultBadges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  skippedBox: {
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 10,
    padding: 10,
    gap: 4
  },
  skippedHeader: { fontSize: 12, fontFamily: FONTS.bold, color: "#92400e", marginBottom: 2 },
  skippedLine: { fontSize: 11.5, fontFamily: FONTS.regular, color: "#78350f", lineHeight: 16 },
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
    backgroundColor: COLORS.surfaceAlt
  },
  cancelText: { fontSize: 14, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  saveBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  saveText: { fontSize: 14, fontFamily: FONTS.extrabold, color: "#ffffff" }
});
