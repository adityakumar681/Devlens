import { Navigate, Outlet } from "react-router-dom";
import { useAuthValue as useAuth } from "../context/authContextValue";
import LoadingSpinner from "./LoadingSpinner";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center"><LoadingSpinner /></div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
