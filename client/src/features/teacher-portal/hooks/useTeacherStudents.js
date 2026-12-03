import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createWalkInStudent,
  deleteStudentDocument,
  listTeacherStudents,
  updateTeacherStudent,
  uploadStudentDocument
} from "../api/teacherApi.js";

export function useTeacherStudents(filters) {
  const queryClient = useQueryClient();

  const studentsQuery = useQuery({
    queryKey: ["teacher", "students", filters],
    queryFn: () => listTeacherStudents(filters),
    placeholderData: (prev) => prev
  });

  function syncSchoolAndStudents() {
    queryClient.invalidateQueries({ queryKey: ["teacher", "students"] });
    queryClient.invalidateQueries({ queryKey: ["teacher", "school"] });
    queryClient.invalidateQueries({ queryKey: ["teacher", "schools-list"] });
  }

  const createWalkInMutation = useMutation({
    mutationFn: createWalkInStudent,
    onSuccess: syncSchoolAndStudents
  });

  const updateStudentMutation = useMutation({
    mutationFn: ({ uid, payload, schoolId }) => updateTeacherStudent(uid, payload, schoolId),
    onSuccess: syncSchoolAndStudents
  });

  const uploadDocMutation = useMutation({
    mutationFn: ({ uid, schoolId, docType, file, detectedYob }) =>
      uploadStudentDocument(uid, { schoolId, docType, file, detectedYob }),
    onSuccess: syncSchoolAndStudents
  });

  const deleteDocMutation = useMutation({
    mutationFn: ({ uid, docType, schoolId }) => deleteStudentDocument(uid, docType, schoolId),
    onSuccess: syncSchoolAndStudents
  });

  return {
    studentsQuery,
    createWalkInMutation,
    updateStudentMutation,
    uploadDocMutation,
    deleteDocMutation
  };
}
