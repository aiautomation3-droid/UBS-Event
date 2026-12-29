import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import {
  createWalkInStudent,
  deleteStudentDocument,
  listTeacherStudents,
  replaceTeacherStudent,
  updateTeacherStudent,
  uploadStudentDocument
} from "../api/teacherApi.js";

export function useTeacherStudents(filters) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();

  const studentsQuery = useQuery({
    queryKey: ["teacher", "students", filters],
    queryFn: () => listTeacherStudents(filters),
    enabled: isAuthenticated && user?.role === "teacher",
    placeholderData: (prev) => prev
  });

  function syncAll() {
    queryClient.invalidateQueries({ queryKey: ["teacher", "students"] });
    queryClient.invalidateQueries({ queryKey: ["teacher", "school"] });
    queryClient.invalidateQueries({ queryKey: ["teacher", "schools-list"] });
  }

  const createWalkInMutation = useMutation({
    mutationFn: createWalkInStudent,
    onSuccess: syncAll
  });

  const updateStudentMutation = useMutation({
    mutationFn: ({ uid, payload, schoolId }) => updateTeacherStudent(uid, payload, schoolId),
    onSuccess: syncAll
  });

  const uploadDocMutation = useMutation({
    mutationFn: ({ uid, schoolId, docType, asset, detectedYob, candidateName }) =>
      uploadStudentDocument(uid, { schoolId, docType, asset, detectedYob, candidateName }),
    onSuccess: syncAll
  });

  const deleteDocMutation = useMutation({
    mutationFn: ({ uid, docType, schoolId }) => deleteStudentDocument(uid, docType, schoolId),
    onSuccess: syncAll
  });

  const replaceStudentMutation = useMutation({
    mutationFn: ({ uid, schoolId, reason, name, gender, yob, asset }) =>
      replaceTeacherStudent(uid, { schoolId, reason, name, gender, yob, asset }),
    onSuccess: syncAll
  });

  return {
    studentsQuery,
    createWalkInMutation,
    updateStudentMutation,
    uploadDocMutation,
    deleteDocMutation,
    replaceStudentMutation
  };
}
