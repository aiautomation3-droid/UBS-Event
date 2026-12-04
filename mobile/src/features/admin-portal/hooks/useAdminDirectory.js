import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createAdminStudent, listAdminDirectory } from "../api/adminApi.js";

export function useAdminDirectory(filters) {
  const queryClient = useQueryClient();

  const directoryQuery = useQuery({
    queryKey: ["admin", "students", filters],
    queryFn: () => listAdminDirectory(filters),
    placeholderData: (prev) => prev
  });

  const createStudentMutation = useMutation({
    mutationFn: createAdminStudent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "students"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "schools"] });
    }
  });

  return {
    directoryQuery,
    createStudentMutation
  };
}
