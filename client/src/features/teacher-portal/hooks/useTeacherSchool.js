import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import {
  flagSchoolSpelling,
  getTeacherSchool,
  listTeacherSchools,
  verifySchoolSpelling
} from "../api/teacherApi.js";

export function useTeacherSchoolsList() {
  return useQuery({
    queryKey: ["teacher", "schools-list"],
    queryFn: () => listTeacherSchools("")
  });
}

export function useTeacherSchool(selectedSchoolId = null) {
  const queryClient = useQueryClient();
  const { updateUserSchool } = useAuth();

  const schoolQuery = useQuery({
    queryKey: ["teacher", "school", selectedSchoolId],
    queryFn: () => getTeacherSchool(selectedSchoolId)
  });

  function syncAfterSpelling(data) {
    queryClient.setQueryData(["teacher", "school", selectedSchoolId], data);
    queryClient.invalidateQueries({ queryKey: ["teacher", "schools-list"] });
    if (data?.school) {
      updateUserSchool({
        name: data.school.name,
        spellingStatus: data.school.spellingStatus
      });
    }
  }

  const verifyMutation = useMutation({
    mutationFn: () => verifySchoolSpelling(selectedSchoolId),
    onSuccess: syncAfterSpelling
  });

  const flagMutation = useMutation({
    mutationFn: (payload) => flagSchoolSpelling({ ...payload, schoolId: selectedSchoolId }),
    onSuccess: syncAfterSpelling
  });

  return {
    schoolQuery,
    verifyMutation,
    flagMutation
  };
}
