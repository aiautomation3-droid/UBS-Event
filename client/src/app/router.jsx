import { Suspense, lazy } from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";
import { useAuth } from "../features/auth/context/AuthContext.jsx";
import LoginPage, { getHomePathForRole } from "../features/auth/pages/LoginPage.jsx";
import ProtectedRoute from "../shared/components/ProtectedRoute.jsx";
import UnauthorizedPage from "../shared/components/UnauthorizedPage.jsx";
import AdminLayout from "./AdminLayout.jsx";
import TeacherLayout from "./TeacherLayout.jsx";

const TeacherDashboardPage = lazy(() =>
  import("../features/teacher-portal/pages/TeacherDashboardPage.jsx")
);
const AdminDashboardPage = lazy(() =>
  import("../features/admin-portal/pages/AdminDashboardPage.jsx")
);

function RoleRootRedirect() {
  const { user, isAuthenticated, isInitializing } = useAuth();
  if (isInitializing) {
    return <div className="loading-screen">Loading portal...</div>;
  }
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

function LazyWrapper({ children }) {
  return <Suspense fallback={<div className="loading-screen">Loading view...</div>}>{children}</Suspense>;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RoleRootRedirect />
  },
  {
    path: "/login",
    element: <LoginPage />
  },
  {
    path: "/unauthorized",
    element: <UnauthorizedPage />
  },
  {
    element: <ProtectedRoute allowedRoles={["teacher"]} />,
    children: [
      {
        path: "/teacher",
        element: <TeacherLayout />,
        children: [
          {
            index: true,
            element: (
              <LazyWrapper>
                <TeacherDashboardPage />
              </LazyWrapper>
            )
          }
        ]
      }
    ]
  },
  {
    element: <ProtectedRoute allowedRoles={["admin"]} />,
    children: [
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          {
            index: true,
            element: (
              <LazyWrapper>
                <AdminDashboardPage />
              </LazyWrapper>
            )
          },
          {
            path: ":tab",
            element: (
              <LazyWrapper>
                <AdminDashboardPage />
              </LazyWrapper>
            )
          }
        ]
      }
    ]
  },
  {
    path: "*",
    element: <Navigate to="/" replace />
  }
]);
