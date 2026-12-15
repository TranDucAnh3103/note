import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Outlet } from "react-router-dom";
import { useThemeStore } from "@/store/themeStore";
import MainLayout from "@/layouts/MainLayout";
import LoadingScreen from "@/components/ui/LoadingScreen";

// Lazy load pages
const HomePage = lazy(() => import("@/pages/HomePage"));
const NotesPage = lazy(() => import("@/pages/NotesPage"));
const ArchivedPage = lazy(() => import("@/pages/ArchivedPage"));
const TrashPage = lazy(() => import("@/pages/TrashPage"));
const NoteDetailPage = lazy(() => import("@/pages/NoteDetailPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));
const StatisticsPage = lazy(() => import("@/pages/StatisticsPage"));
const TagPage = lazy(() => import("@/pages/TagPage"));
const AdminUsersPage = lazy(() => import("@/pages/AdminUsersPage"));

const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const PublicSharePage = lazy(() => import("@/pages/PublicSharePage"));
import ProtectedRoute from "@/components/layout/ProtectedRoute";

function App() {
  const { isDarkMode } = useThemeStore();

  useEffect(() => {
    // Apply dark mode class to document
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/s/:shareToken" element={<PublicSharePage />} />
        
        <Route element={<MainLayout><Outlet /></MainLayout>}>
          <Route path="/" element={<HomePage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/notes/:id" element={<NoteDetailPage />} />
            <Route path="/folder/:folderId" element={<NotesPage />} />
            <Route path="/archived" element={<ArchivedPage />} />
            <Route path="/trash" element={<TrashPage />} />
            <Route path="/tag/:tag" element={<TagPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/statistics" element={<StatisticsPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

export default App;
