import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import {
  applySchoolSpelling,
  bulkImportAdminStudents,
  createAdminSchool,
  createAdminStudent,
  createSchoolTeacher,
  deleteAdminStudent,
  getAdminCategories,
  getAdminOverview,
  listAdminSchools,
  updateAdminStudent
} from "../api/adminApi.js";

export function useAdminOverview() {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["admin", "overview"],
    queryFn: getAdminOverview,
    enabled: isAuthenticated && user?.role === "admin"
  });
}

export function useAdminCategories() {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["admin", "categories"],
    queryFn: getAdminCategories,
    enabled: isAuthenticated && user?.role === "admin"
  });
}

export function useCreateAdminStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminStudent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    }
  });
}

export function useBulkImportAdminStudents() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: bulkImportAdminStudents,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    }
  });
}

export function useUpdateAdminStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ uid, payload }) => updateAdminStudent(uid, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    }
  });
}

export function useDeleteAdminStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uid) => deleteAdminStudent(uid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    }
  });
}

export function useAdminSchools(filters = {}) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();

  const schoolsQuery = useQuery({
    queryKey: ["admin", "schools", filters],
    queryFn: () => listAdminSchools(filters),
    enabled: isAuthenticated && user?.role === "admin",
    placeholderData: (prev) => prev
  });

  function syncSchools() {
    queryClient.invalidateQueries({ queryKey: ["admin", "schools"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  }

  const createSchoolMutation = useMutation({
    mutationFn: createAdminSchool,
    onSuccess: syncSchools
  });

  const createTeacherMutation = useMutation({
    mutationFn: ({ schoolId, payload }) => createSchoolTeacher(schoolId, payload),
    onSuccess: syncSchools
  });

  const applySpellingMutation = useMutation({
    mutationFn: ({ schoolId, name }) => applySchoolSpelling(schoolId, name),
    onSuccess: syncSchools
  });

  return {
    schoolsQuery,
    createSchoolMutation,
    createTeacherMutation,
    applySpellingMutation
  };
}
