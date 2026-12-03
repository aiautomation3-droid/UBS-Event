import { useEffect, useState } from "react";
import { CreditCard, Upload } from "lucide-react";
import { fetchStudentDocumentBlob } from "../api/teacherApi.js";

export default function DocumentUploadBox({
  uid,
  schoolId,
  docType,
  title,
  subtitle,
  docMeta,
  pendingFile,
  autoUpdateBanner,
  isBusy,
  onSelectFile,
  onRemove
}) {
  const [previewUrl, setPreviewUrl] = useState("");
  const inputId = `doc-upload-${docType}`;

  const isImage =
    pendingFile?.type?.startsWith("image/") ||
    docMeta?.mimeType?.startsWith("image/");

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    async function loadPreview() {
      if (pendingFile && pendingFile.type.startsWith("image/")) {
        objectUrl = URL.createObjectURL(pendingFile);
        setPreviewUrl(objectUrl);
        return;
      }

      if (uid && docMeta && docMeta.mimeType?.startsWith("image/")) {
        try {
          const blob = await fetchStudentDocumentBlob(uid, docType, schoolId);
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setPreviewUrl(objectUrl);
        } catch {
          if (active) setPreviewUrl("");
        }
        return;
      }

      setPreviewUrl("");
    }

    loadPreview();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [uid, schoolId, docType, docMeta, pendingFile]);

  const hasFile = Boolean(pendingFile || docMeta);
  const displayName = pendingFile?.name || docMeta?.fileName || "";

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    onSelectFile(file);
  }

  return (
    <div className={`upload-box ${hasFile ? "has-file" : ""}`}>
      <label className="field-label">{title}</label>

      <label className="file-drop-label" htmlFor={inputId}>
        {docType === "aadhaar" ? (
          <Upload size={20} color="#4f46e5" />
        ) : (
          <CreditCard size={20} color="#4f46e5" />
        )}
        <div>
          <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text)" }}>
            {isBusy ? "Uploading..." : `Click to upload ${docType === "aadhaar" ? "Aadhaar Card" : "School ID"}`}
          </div>
          <div className="muted" style={{ fontSize: "11px" }}>
            {subtitle}
          </div>
        </div>
        <input
          id={inputId}
          type="file"
          accept="image/*,.pdf"
          disabled={isBusy}
          onChange={handleFileChange}
        />
      </label>

      {autoUpdateBanner && <div className="ocr-banner">{autoUpdateBanner}</div>}

      {hasFile && (
        <div className="upload-preview">
          {isImage && previewUrl ? (
            <img src={previewUrl} alt={`${title} preview`} />
          ) : (
            <span className="badge badge-info">PDF/Doc</span>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: "12.5px",
                fontWeight: 600,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap"
              }}
            >
              {displayName}
            </div>
            <div className="muted" style={{ fontSize: "11px" }}>
              {docType === "aadhaar"
                ? docMeta?.detectedYob
                  ? `Detected YOB: ${docMeta.detectedYob}`
                  : "Aadhaar attached"
                : "School ID attached"}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={isBusy}
            onClick={onRemove}
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
