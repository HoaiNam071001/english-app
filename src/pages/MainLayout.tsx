import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Suspense, lazy, useEffect, useState } from "react";

import { AdminRoute } from "@/components/Auth/AdminRoute";
import EmailEntry from "@/components/Auth/EmailEntry";
import { ProtectedRoute } from "@/components/Auth/ProtectedRoute";
import { StatusGuard } from "@/components/Auth/StatusGuard";
import { ROUTES } from "@/constants";
import { useAuth } from "@/hooks/useAuth";
import { SkeletonBox } from "@/components/ui/skeleton";
import { appShellSkeleton } from "@/lib/skeleton";
import { useAppSelector } from "@/store/hooks";
import { AppLayout } from "./AppLayout";

import HomePage from "./home";
const LandingPage = lazy(() => import("./landing"));
const NotePage = lazy(() => import("./note"));
const GamesPage = lazy(() => import("./games"));
const SharedPage = lazy(() => import("./shared"));
const ProfilePage = lazy(() => import("./profile"));
const UsersPage = lazy(() => import("@/pages/admin/UsersPage"));

const PageLoader = () => (
  <SkeletonBox
    instance={appShellSkeleton}
    className="h-screen overflow-hidden mx-auto max-w-7xl"
  />
);

export const MainLayout = () => {
  const { loading } = useAuth();
  const { isFirebaseReady } = useAppSelector((state) => state.auth);

  const [isDelaying, setIsDelaying] = useState(true);

  useEffect(() => {
    if (!isFirebaseReady) return;

    const timer = setTimeout(() => {
      setIsDelaying(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, [isFirebaseReady]);

  if (loading || isDelaying) {
    return <PageLoader />;
  }

  return (
    <BrowserRouter>
      <StatusGuard>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path={ROUTES.LANDING} element={<LandingPage />} />
            <Route path={ROUTES.LOGIN} element={<EmailEntry />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path={ROUTES.HOME} element={<HomePage />} />
                <Route path={ROUTES.SHARED} element={<SharedPage />} />
                <Route path={ROUTES.NOTE} element={<NotePage />} />
                <Route path={ROUTES.GAMES} element={<GamesPage />} />
                <Route path={ROUTES.PROFILE} element={<ProfilePage />} />

                <Route path={ROUTES.ADMIN.ROOT} element={<AdminRoute />}>
                  <Route
                    path={ROUTES.ADMIN.USERS}
                    element={<UsersPage />}
                  />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </StatusGuard>
    </BrowserRouter>
  );
};