import { useQuery } from "@tanstack/react-query";
import { getAdminCategories, getAdminOverview } from "../api/adminApi.js";

export function useAdminOverview() {
  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: getAdminOverview
  });

  return { overviewQuery };
}

export function useAdminCategories(enabled = true) {
  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: getAdminCategories,
    enabled
  });

  return { categoriesQuery };
}
