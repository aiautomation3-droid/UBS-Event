import { Platform } from "react-native";
import { axiosClient } from "../api/axiosClient.js";

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return globalThis.btoa(binary);
}

/**
 * Fetches an authenticated, server-decrypted document into memory for preview.
 */
export async function fetchProtectedDocumentPreview(url, params = {}) {
  const res = await axiosClient.get(url, {
    params,
    responseType: "arraybuffer"
  });

  const mimeType =
    res.headers?.["content-type"]?.split(";")[0]?.trim() || "application/octet-stream";
  const isPdf = mimeType === "application/pdf";

  if (Platform.OS === "web" && isPdf && typeof URL !== "undefined" && typeof Blob !== "undefined") {
    const pdfBlobUrl = URL.createObjectURL(new Blob([res.data], { type: mimeType }));
    return { mimeType, isPdf: true, uri: pdfBlobUrl, revokeOnClose: true };
  }

  const base64 = arrayBufferToBase64(res.data);
  return {
    mimeType,
    isPdf,
    uri: `data:${mimeType};base64,${base64}`,
    revokeOnClose: false
  };
}
