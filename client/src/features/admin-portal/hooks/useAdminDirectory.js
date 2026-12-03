import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminCreateStudent,
  exportStudentsCsvBlob,
  getAdminDirectory,
  triggerBlobDownload
} from "../api/adminApi.js";

export function useAdminDirectory(filters, enabled = true) {
  const queryClient = useQueryClient();

  const directoryQuery = useQuery({
    queryKey: ["admin", "directory", filters],
    queryFn: () => getAdminDirectory(filters),
    enabled,
    placeholderData: (prev) => prev
  });

  const createStudentMutation = useMutation({
    mutationFn: adminCreateStudent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    }
  });

  async function downloadCsv(exportFilters = {}) {
    const blob = await exportStudentsCsvBlob(exportFilters);
    triggerBlobDownload(blob, "event_students.csv");
  }

  return {
    directoryQuery,
    createStudentMutation,
    downloadCsv
  };
}
