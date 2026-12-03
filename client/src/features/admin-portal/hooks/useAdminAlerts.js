import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  applySchoolSpelling,
  approveNameAlert,
  createAdminSchool,
  createSchoolTeacher,
  getAbsentStudents,
  getAdminSchools,
  getNameAlerts,
  getRejectedStudents,
  restoreRejectedStudent,
  revertNameAlert
} from "../api/adminApi.js";

export function useAdminAlerts({
  enableAlerts = true,
  enableRejected = false,
  enableAbsent = false,
  enableSchools = false,
  schoolFilters = {}
} = {}) {
  const queryClient = useQueryClient();

  function invalidateAdminAll() {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
  }

  const nameAlertsQuery = useQuery({
    queryKey: ["admin", "name-alerts"],
    queryFn: getNameAlerts,
    enabled: enableAlerts
  });

  const rejectedQuery = useQuery({
    queryKey: ["admin", "rejected"],
    queryFn: getRejectedStudents,
    enabled: enableRejected
  });

  const absentQuery = useQuery({
    queryKey: ["admin", "absent"],
    queryFn: getAbsentStudents,
    enabled: enableAbsent
  });

  const schoolsQuery = useQuery({
    queryKey: ["admin", "schools", schoolFilters],
    queryFn: () => getAdminSchools(schoolFilters),
    enabled: enableSchools
  });

  const approveNameMutation = useMutation({
    mutationFn: approveNameAlert,
    onSuccess: invalidateAdminAll
  });

  const revertNameMutation = useMutation({
    mutationFn: revertNameAlert,
    onSuccess: invalidateAdminAll
  });

  const restoreRejectedMutation = useMutation({
    mutationFn: restoreRejectedStudent,
    onSuccess: invalidateAdminAll
  });

  const createSchoolMutation = useMutation({
    mutationFn: createAdminSchool,
    onSuccess: invalidateAdminAll
  });

  const createTeacherMutation = useMutation({
    mutationFn: ({ schoolId, payload }) => createSchoolTeacher(schoolId, payload),
    onSuccess: invalidateAdminAll
  });

  const applySpellingMutation = useMutation({
    mutationFn: ({ schoolId, approvedName }) => applySchoolSpelling(schoolId, approvedName),
    onSuccess: invalidateAdminAll
  });

  return {
    nameAlertsQuery,
    rejectedQuery,
    absentQuery,
    schoolsQuery,
    approveNameMutation,
    revertNameMutation,
    restoreRejectedMutation,
    createSchoolMutation,
    createTeacherMutation,
    applySpellingMutation
  };
}
