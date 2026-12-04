import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import {
  approveNameChange,
  listAbsentStudents,
  listNameChangeAlerts,
  listRejectedStudents,
  restoreRejectedStudent,
  revertNameChange
} from "../api/adminApi.js";

export function useAdminAlerts() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const isAdmin = isAuthenticated && user?.role === "admin";

  const nameAlertsQuery = useQuery({
    queryKey: ["admin", "alerts", "name-changes"],
    queryFn: listNameChangeAlerts,
    enabled: isAdmin
  });

  const rejectedQuery = useQuery({
    queryKey: ["admin", "alerts", "rejected"],
    queryFn: listRejectedStudents,
    enabled: isAdmin
  });

  const absentQuery = useQuery({
    queryKey: ["admin", "alerts", "absent"],
    queryFn: listAbsentStudents,
    enabled: isAdmin
  });

  function syncAlerts() {
    queryClient.invalidateQueries({ queryKey: ["admin", "alerts"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "students"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
  }

  const approveNameMutation = useMutation({
    mutationFn: approveNameChange,
    onSuccess: syncAlerts
  });

  const revertNameMutation = useMutation({
    mutationFn: revertNameChange,
    onSuccess: syncAlerts
  });

  const restoreMutation = useMutation({
    mutationFn: restoreRejectedStudent,
    onSuccess: syncAlerts
  });

  return {
    nameAlertsQuery,
    rejectedQuery,
    absentQuery,
    approveNameMutation,
    revertNameMutation,
    restoreMutation
  };
}
